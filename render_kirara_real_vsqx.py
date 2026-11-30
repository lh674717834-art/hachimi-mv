import os
import json
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
import numpy as np
import soundfile as sf
import librosa
from scipy import signal
from kirara_engine import DiffSingerEngine, SAMPLE_RATE, FRAME_SEC
import export_real_projects as erp

MODEL_DIR = r"models\kirara\qi3_liang2_liang2"
VSQX_OFFSET = -9.420  # audio_sec = vsqx_sec + VSQX_OFFSET (verified corr=0.9311!)

CHORUS_PIDS = {9, 10, 11, 12, 13, 14, 20, 21, 22, 23, 24, 29, 30, 31, 32, 33, 34}
BRIDGE_PIDS = {25, 26, 27, 28}


def build_vsqx_chunks():
    res, tempos, phrases_real = erp.build_real_syllable_notes()
    eng = DiffSingerEngine(MODEL_DIR, num_threads=2)

    chunks = []
    lrc_lines = []

    for pid, real in enumerate(phrases_real):
        text = erp.LYRICS[pid]
        chars = [c for c in text if not c.isspace()]
        assert len(chars) == len(real), f"L{pid}: {len(chars)} != {len(real)}"
        ph_lists = eng.text_to_phonemes(text)

        # Verify all phonemes exist
        for item, ch, phs in zip(real, chars, ph_lists):
            for p in phs:
                assert p in eng.aco_ph and p in eng.dur_ph and p in eng.pit_ph and p in eng.var_ph, (
                    f"Missing phoneme {p} in L{pid} ({ch})"
                )
            item["zh"] = ch
            item["phs"] = phs

        # Split long phrases (e.g., L25 ~19.4s, L27 ~15.2s) into <=13s sub-chunks at natural gaps or midpoint
        sub_groups = []
        if (real[-1]["sub_notes"][-1]["end_sec"] - real[0]["sub_notes"][0]["sec"]) > 14.0:
            cur = []
            t_cur_s = real[0]["sub_notes"][0]["sec"]
            for idx_r, item in enumerate(real):
                cur.append(item)
                t_e = item["sub_notes"][-1]["end_sec"]
                if (t_e - t_cur_s) >= 9.5 and idx_r + 1 < len(real):
                    next_s = real[idx_r + 1]["sub_notes"][0]["sec"]
                    if (next_s - t_e) >= 0.08 or (t_e - t_cur_s) >= 12.5:
                        sub_groups.append(cur)
                        cur = []
                        t_cur_s = next_s
            if cur:
                sub_groups.append(cur)
        else:
            sub_groups = [real]

        # Record LRC line at real audio timestamp
        t_audio_s = real[0]["sub_notes"][0]["sec"] + VSQX_OFFSET
        mm = int(max(0, t_audio_s) // 60)
        ss = max(0, t_audio_s) - mm * 60
        lrc_lines.append((t_audio_s, f"[{mm:02d}:{ss:05.2f}]{text}"))

        for si, grp in enumerate(sub_groups):
            t_first = grp[0]["sub_notes"][0]["sec"] + VSQX_OFFSET
            t_origin = t_first - 0.20

            def to_frame(t_abs):
                return max(1, int(round((t_abs - t_origin) / FRAME_SEC)))

            ds_notes = [{"lyric": "SP", "midi": 0, "dur_sec": 0.20, "end_frame": to_frame(t_first)}]
            cursor = t_first
            for item in grp:
                for ni, sn in enumerate(item["sub_notes"]):
                    t_s = sn["sec"] + VSQX_OFFSET
                    t_e = sn["end_sec"] + VSQX_OFFSET
                    gap = t_s - cursor
                    if gap >= 0.04:
                        ds_notes.append({
                            "lyric": "SP" if gap < 0.22 else "AP",
                            "midi": 0,
                            "dur_sec": gap,
                            "end_frame": to_frame(t_s),
                        })
                        cursor = t_s
                    ds_notes.append({
                        "phs": item["phs"],
                        "midi": int(sn["midi"]),
                        "dur_sec": max(0.02, t_e - cursor),
                        "end_frame": to_frame(t_e),
                        "slur": (ni > 0),
                    })
                    cursor = t_e

            t_tail = cursor + 0.25
            ds_notes.append({
                "lyric": "SP",
                "midi": 0,
                "dur_sec": 0.25,
                "end_frame": to_frame(t_tail),
            })

            chunks.append({
                "chunk_id": f"L{pid:02d}_{si}",
                "pid": pid,
                "is_chorus": pid in CHORUS_PIDS,
                "is_bridge": pid in BRIDGE_PIDS,
                "t_origin": round(t_origin, 4),
                "dur_sec": round(t_tail - t_origin, 3),
                "notes": ds_notes,
            })

    return chunks, lrc_lines


_ENG = None

def _worker(ch):
    global _ENG
    if _ENG is None:
        _ENG = DiffSingerEngine(MODEL_DIR, num_threads=3)
    os.makedirs("audio/kirara_chunks", exist_ok=True)
    out_p = f"audio/kirara_chunks/{ch['chunk_id']}.wav"
    t0 = time.time()
    wav = _ENG.synthesize_phrase(
        ch["notes"],
        pit_steps=16,
        var_steps=16,
        aco_steps=28,
        aco_depth=0.6,
        gender=-0.04 if ch["is_chorus"] else 0.0,
    )
    sf.write(out_p, wav, SAMPLE_RATE)
    return ch["chunk_id"], len(wav) / SAMPLE_RATE, time.time() - t0


def mix_master(chunks):
    print("\n=== Mixing Kirara (绮良良) Real-VSQx Vocals with off_vocal.wav ===", flush=True)
    off_wav, sr_off = sf.read("audio/off_vocal.wav", dtype="float32")
    off_L = librosa.resample(off_wav[:, 0], orig_sr=sr_off, target_sr=SAMPLE_RATE)
    off_R = librosa.resample(off_wav[:, 1], orig_sr=sr_off, target_sr=SAMPLE_RATE)
    total_s = len(off_L)

    vocal_dry = np.zeros(total_s, dtype=np.float32)
    vocal_wide = np.zeros((total_s, 2), dtype=np.float32)

    b_hp, a_hp = signal.butter(2, 140.0 / (SAMPLE_RATE / 2), btype="highpass")
    b_air, a_air = signal.butter(2, 2800.0 / (SAMPLE_RATE / 2), btype="highpass")

    for ch in chunks:
        wav, _ = sf.read(f"audio/kirara_chunks/{ch['chunk_id']}.wav", dtype="float32")
        if len(wav) == 0:
            continue
        v = signal.filtfilt(b_hp, a_hp, wav)
        v = v + 0.24 * signal.filtfilt(b_air, a_air, v)

        # Gentle compressor
        k_len = int(0.02 * SAMPLE_RATE)
        env = np.convolve(np.abs(v), np.ones(k_len) / k_len, mode="same")
        thresh = 0.13
        v = v * np.where(env > thresh, (thresh / (env + 1e-8)) ** 0.55, 1.0)

        active = v[np.abs(v) > 0.015]
        rms = float(np.sqrt(np.mean(active ** 2))) if len(active) > 100 else 0.08
        target_rms = 0.225 if ch["is_chorus"] else (0.155 if ch["is_bridge"] else 0.18)
        v = v * (target_rms / (rms + 1e-8))

        fade = min(int(0.025 * SAMPLE_RATE), len(v) // 4)
        v[:fade] *= np.linspace(0, 1, fade)
        v[-fade:] *= np.linspace(1, 0, fade)

        rev_L = v.copy()
        rev_R = v.copy()
        rev_sc = 1.25 if ch["is_bridge"] else (1.05 if ch["is_chorus"] else 0.85)
        for d_ms, g in [(27, 0.16), (43, 0.12), (67, 0.08), (103, 0.05)]:
            d = int(d_ms * SAMPLE_RATE / 1000)
            if d < len(v):
                rev_L[d:] += v[:-d] * (g * rev_sc)
        for d_ms, g in [(31, 0.16), (49, 0.12), (73, 0.08), (111, 0.05)]:
            d = int(d_ms * SAMPLE_RATE / 1000)
            if d < len(v):
                rev_R[d:] += v[:-d] * (g * rev_sc)
        if ch["is_chorus"]:
            d1, d2 = int(0.011 * SAMPLE_RATE), int(0.015 * SAMPLE_RATE)
            rev_L[d1:] += v[:-d1] * 0.15
            rev_R[d2:] += v[:-d2] * 0.15

        s0 = int(round(ch["t_origin"] * SAMPLE_RATE))
        if s0 < 0:
            trim = -s0
            s0 = 0
            v, rev_L, rev_R = v[trim:], rev_L[trim:], rev_R[trim:]
        s1 = min(total_s, s0 + len(v))
        n = s1 - s0
        if n > 0:
            vocal_dry[s0:s1] += v[:n]
            vocal_wide[s0:s1, 0] += rev_L[:n]
            vocal_wide[s0:s1, 1] += rev_R[:n]

    sf.write("audio/hachimi_kirara_vocal_stem.wav", vocal_dry, SAMPLE_RATE)

    k_duck = int(0.08 * SAMPLE_RATE)
    v_env_s = np.convolve(np.abs(vocal_dry), np.ones(k_duck) / k_duck, mode="same")
    duck = 1.0 - 0.18 * np.clip(v_env_s / 0.15, 0.0, 1.0)

    mix_L = off_L * 0.74 * duck + vocal_wide[:, 0]
    mix_R = off_R * 0.74 * duck + vocal_wide[:, 1]
    mix = np.tanh(np.stack([mix_L, mix_R], axis=1) * 1.08) * 0.94
    sf.write("hachimi_kirara_odds_and_ends.wav", mix.astype(np.float32), SAMPLE_RATE)
    print("Saved hachimi_kirara_odds_and_ends.wav")


if __name__ == "__main__":
    chunks, lrc_lines = build_vsqx_chunks()
    print(f"Validated {len(chunks)} real-VSQx chunks (total {sum(c['dur_sec'] for c in chunks):.1f}s)", flush=True)

    lrc_lines.sort(key=lambda x: x[0])
    with open("hachimi_kirara_synced.lrc", "w", encoding="utf-8") as f:
        f.write("[ti:哈基米.exe (ODDS&ENDS 真谱填词 · 绮良良猫娘声库)]\n")
        for _, line in lrc_lines:
            f.write(line + "\n")

    t0 = time.time()
    with ProcessPoolExecutor(max_workers=2) as ex:
        futs = [ex.submit(_worker, ch) for ch in chunks]
        done = 0
        for fut in as_completed(futs):
            cid, adur, dt = fut.result()
            done += 1
            print(f"  [{done:2d}/{len(chunks)}] {cid:6s}: {adur:5.2f}s in {dt:5.1f}s", flush=True)
    print(f"Rendered all {len(chunks)} chunks in {time.time()-t0:.1f}s!", flush=True)
    mix_master(chunks)
