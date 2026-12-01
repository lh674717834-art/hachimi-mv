import json
import subprocess
import numpy as np
from scipy.signal import stft
import imageio_ffmpeg
from pathlib import Path

AUDIO_PATH = Path(r"F:\MV\03 INTERNET OVERDOSE feat. KOTOKO.mp3")
OUT_JSON = Path(r"C:\Users\Administrator\.gemini\antigravity\brain\e2c6d05b-bb3a-481c-a577-8c0627695294\scratch\audio_features.json")

SR = 44100
FPS = 60
HOP = SR // FPS  # 735 samples exact @ 44100 Hz / 60 fps
N_FFT = 2048
N_BANDS = 32
BANDS_HZ = {"low": (20, 150), "mid": (150, 2500), "high": (2500, 16000)}

def norm01(x, pct=99.5):
    ref = float(np.percentile(x, pct)) or 1.0
    return np.clip(x / ref, 0.0, 1.0)

def r3(x):
    return [round(float(v), 3) for v in x]

def decode_mono_f32(path, sr=SR):
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ff, "-v", "error", "-i", str(path),
        "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", str(sr), "pipe:1"
    ]
    raw = subprocess.check_output(cmd)
    return np.frombuffer(raw, dtype=np.float32)

def main():
    y = decode_mono_f32(AUDIO_PATH, SR)
    dur = len(y) / SR
    n_frames = int(np.ceil(len(y) / HOP))
    print(f"[mp3] {AUDIO_PATH.name}  sr={SR}Hz  duration={dur:.4f}s  frames@60fps={n_frames}")

    # 1. Per-frame STFT (60fps)
    freqs, times, Zxx = stft(y, fs=SR, nperseg=N_FFT, noverlap=N_FFT - HOP, boundary="zeros", padded=True)
    S = np.abs(Zxx)[:, :n_frames]
    P = S ** 2

    # RMS per frame
    pad = N_FFT // 2
    yp = np.pad(y, (pad, pad))
    rms = np.array([
        np.sqrt(np.mean(yp[i * HOP : i * HOP + N_FFT] ** 2))
        for i in range(n_frames)
    ], dtype=np.float32)

    bands = {}
    for name, (lo, hi) in BANDS_HZ.items():
        sel = (freqs >= lo) & (freqs < hi)
        bands[name] = norm01(np.sqrt(P[sel].sum(axis=0)))

    # 32-band log-spaced spectrum (30 Hz .. 16000 Hz)
    edges = np.geomspace(30.0, 16000.0, N_BANDS + 1)
    spec_mat = np.zeros((N_BANDS, n_frames), dtype=np.float32)
    for b in range(N_BANDS):
        sel = (freqs >= edges[b]) & (freqs < edges[b + 1])
        if sel.any():
            spec_mat[b] = P[sel].mean(axis=0)
    ref_p = float(np.max(spec_mat)) or 1e-12
    spec_db = 10.0 * np.log10(np.maximum(spec_mat, 1e-12) / ref_p)
    spec_u8 = np.clip((spec_db + 70.0) / 70.0 * 255.0, 0, 255).astype(np.uint8).T

    # 2. High-res onset strength envelope (hop=256) for constant-tempo BPM + t0 grid search
    hop_b = 256
    _, env_t, Zb = stft(y, fs=SR, nperseg=1024, noverlap=1024 - hop_b, boundary="zeros", padded=True)
    Sb = np.log1p(10.0 * np.abs(Zb))
    flux = np.maximum(0.0, np.diff(Sb, axis=1, prepend=Sb[:, :1])).mean(axis=0)
    oenv = norm01(flux, pct=99.0)

    # Search constant BPM around 158..166 (coarse then fine)
    best = (-1.0, 162.0, 0.0)
    for bpm in np.arange(158.0, 166.01, 0.05):
        per = 60.0 / bpm
        for ph in np.arange(0.0, per, 0.01):
            pts = np.arange(ph, dur, per)
            sc = float(np.interp(pts, env_t, oenv).mean())
            if sc > best[0]:
                best = (sc, float(bpm), float(ph))

    # Fine search around coarse best
    _, c_bpm, c_ph = best
    best_fine = (-1.0, c_bpm, c_ph)
    for bpm in np.arange(c_bpm - 0.15, c_bpm + 0.151, 0.002):
        per = 60.0 / bpm
        for ph in np.arange(max(0.0, c_ph - 0.02), min(per, c_ph + 0.02), 0.001):
            pts = np.arange(ph, dur, per)
            sc = float(np.interp(pts, env_t, oenv).mean())
            if sc > best_fine[0]:
                best_fine = (sc, float(bpm), float(ph))

    score, g_bpm, g_t0 = best_fine
    period = 60.0 / g_bpm
    beats = np.arange(g_t0, dur, period)

    # Downbeat phase (mod 4) via low-band energy
    t_frames = np.arange(n_frames) / FPS
    low_at_beat = np.interp(beats, t_frames, bands["low"])
    phase_scores = [float(low_at_beat[p::4].mean()) for p in range(4)]
    phase = int(np.argmax(phase_scores))

    # Also check onset peaks
    thresh = np.percentile(oenv, 85)
    peaks = []
    for i in range(1, len(oenv) - 1):
        if oenv[i] > thresh and oenv[i] >= oenv[i - 1] and oenv[i] >= oenv[i + 1]:
            if not peaks or (env_t[i] - env_t[peaks[-1]]) > 0.06:
                peaks.append(i)
    on_t = env_t[peaks]
    on_s = oenv[peaks]

    print(f"[grid] BPM={g_bpm:.4f}  period={period:.6f}s  bar={period*4:.6f}s  t0={g_t0:.4f}s  score={score:.4f}")
    print(f"[phase] scores={[round(x, 4) for x in phase_scores]}  downbeatPhase={phase}  firstDownbeat={beats[phase]:.4f}s")
    print(f"[beats] total={len(beats)}  bars={len(beats)/4:.2f}")

    # Print bar timestamps and low/rms energy for key landmarks
    print("\n--- KEY BAR LANDMARKS (bar_idx 1-based from first downbeat) ---")
    first_db = beats[phase]
    bar_dur = period * 4
    # Check if there is a beat before first_db
    print(f"First 8 beats: {[round(float(b), 3) for b in beats[:8]]}")
    for b_idx in range(0, int((dur - first_db) / bar_dur) + 1):
        bt = first_db + b_idx * bar_dur
        if b_idx in [0, 1, 2, 4, 6, 8, 9, 10, 18, 22, 26, 30, 34, 42, 46, 50, 54, 58, 62, 70, 74, 78, 82, 86, 94, 102, 106, 110, 114, 118, 122, 130, 138, 146]:
            fi = min(n_frames - 1, int(round(bt * FPS)))
            lo_e = float(bands["low"][fi:min(n_frames, fi+30)].mean())
            rm_e = float(norm01(rms)[fi:min(n_frames, fi+30)].mean())
            print(f"  Bar {b_idx+1:3d}: {int(bt//60)}:{bt%60:06.3f} ({bt:7.3f}s) | rms={rm_e:.2f} low={lo_e:.2f}")

    out = {
        "meta": {
            "file": AUDIO_PATH.name, "sampleRate": SR, "channels": 1,
            "duration": round(dur, 4), "fps": FPS, "frames": n_frames,
            "nFft": N_FFT, "bandsHz": BANDS_HZ, "spectrumBands": N_BANDS,
        },
        "bpm": round(g_bpm, 3),
        "grid": {"bpm": round(g_bpm, 3), "t0": round(g_t0, 4), "period": round(period, 6)},
        "downbeatPhase": phase,
        "beats": r3(beats),
        "onsets": {"t": r3(on_t), "s": r3(on_s)},
        "rms": r3(norm01(rms)),
        "low": r3(bands["low"]),
        "mid": r3(bands["mid"]),
        "high": r3(bands["high"]),
        "spectrum": spec_u8.flatten().tolist(),
    }
    OUT_JSON.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    print(f"\n[out] Saved {OUT_JSON} ({OUT_JSON.stat().st_size / 1e6:.2f} MB)")

if __name__ == "__main__":
    main()
