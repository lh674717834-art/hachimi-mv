# -*- coding: utf-8 -*-
"""Song structure analysis for INTERNET OVERDOSE.

Uses the fixed 163 BPM grid from data/lyrics.json and reports, per bar:
loudness, 6-band energy, a center-channel vocal proxy, stereo width,
kick/snare 16th-note patterns, hat density, vocal onset count, and
self-similarity novelty (section boundary candidates). Also aligns a vocal
onset to every LRC line and checks grid drift / downbeat phase.

Output: data/structure_analysis.json  (and a printed report)
Note: the vocal proxy is (mid - 1.2*side) in 300-3400 Hz. It is crude:
centered synths also leak in. Treat vocal onsets as candidates, not truth.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import stft, find_peaks
from scipy.ndimage import uniform_filter1d
import imageio_ffmpeg

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT.parent / "03 INTERNET OVERDOSE feat. KOTOKO.mp3"
LYR = json.loads((ROOT / "data" / "lyrics.json").read_text(encoding="utf-8"))
OUT = ROOT / "data" / "structure_analysis.json"

SR = 44100
BPM, T0 = float(LYR["bpm"]), float(LYR["t0"])
BEAT = 60.0 / BPM
BAR = BEAT * 4
SIX = BEAT / 4
HOP, NFFT = 512, 2048
FR = SR / HOP


def decode():
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    raw = subprocess.check_output([ff, "-v", "error", "-i", str(AUDIO), "-f", "f32le",
                                   "-acodec", "pcm_f32le", "-ac", "2", "-ar", str(SR), "pipe:1"])
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


st = decode()
mid = (st[:, 0] + st[:, 1]) * 0.5
side = (st[:, 0] - st[:, 1]) * 0.5
DUR = len(mid) / SR


def spec(x):
    f, t, Z = stft(x, fs=SR, nperseg=NFFT, noverlap=NFFT - HOP, boundary=None, padded=False)
    return f, t, np.abs(Z).astype(np.float32)


f, t, M = spec(mid)
_, _, S = spec(side)
V = np.maximum(M - 1.2 * S, 0.0)  # crude center (vocal-ish) magnitude


def sel(lo, hi):
    return (f >= lo) & (f < hi)


def energy(A, lo, hi):
    return np.sqrt((A[sel(lo, hi)] ** 2).sum(0))


def flux(A, lo, hi):
    X = np.log1p(100.0 * A[sel(lo, hi)])
    return np.maximum(0.0, np.diff(X, axis=1, prepend=X[:, :1])).mean(0)


def nrm(x, p=99.0):
    r = float(np.percentile(x, p))
    return x / (r if r > 0 else 1.0)


def pick(env, pct, sep, rel=1.25):
    e = nrm(env)
    loc = uniform_filter1d(e, size=max(3, int(0.4 * FR)))
    idx, _ = find_peaks(e, height=float(np.percentile(e, pct)), distance=max(1, int(sep * FR)))
    idx = np.array([i for i in idx if e[i] > rel * loc[i]], dtype=int)
    return t[idx], e[idx]


BANDS = {"sub": (20, 60), "low": (60, 150), "lowmid": (150, 500), "mid": (500, 2000),
         "himid": (2000, 6000), "high": (6000, 16000)}
E = {k: energy(M, *v) for k, v in BANDS.items()}
total = energy(M, 20, 16000)
voc_e = energy(V, 300, 3400)
side_e = energy(S, 300, 3400)
mid_e = energy(M, 300, 3400)
centroid = (f[:, None] * M).sum(0) / (M.sum(0) + 1e-9)

kick_t, kick_s = pick(flux(M, 30, 130), 80, 0.12)
snare_t, snare_s = pick(flux(M, 160, 300) + flux(M, 1500, 5000), 85, 0.10)
hat_t, _ = pick(flux(M, 8000, 16000), 80, 0.06, 1.15)
vox_t, vox_s = pick(flux(V, 300, 3400), 75, 0.08, 1.15)

# chroma (for harmonic self-similarity)
cs = sel(80, 5000)
pc = (np.round(12 * np.log2(f[cs] / 440.0)) + 69).astype(int) % 12
P2 = M[cs] ** 2
chroma = np.stack([P2[pc == k].sum(0) for k in range(12)])
chroma /= chroma.sum(0, keepdims=True) + 1e-9


def slots(times, bar_start):
    s = ""
    for k in range(16):
        c = bar_start + k * SIX
        s += "1" if times.size and np.min(np.abs(times - c)) < 0.035 else "0"
    return s


lines = LYR["lines"]
NB = int(np.ceil((DUR - T0) / BAR))
bars = []
for b in range(NB):
    a = T0 + b * BAR
    z = a + BAR
    m = (t >= a) & (t < z)
    if not m.any():
        continue
    r = {"bar": b + 1, "t": round(a, 3)}
    r["db"] = float(20 * np.log10(total[m].mean() + 1e-9))
    for k in BANDS:
        r[k] = float(20 * np.log10(E[k][m].mean() + 1e-9))
    r["voc"] = float(voc_e[m].mean() / (mid_e[m].mean() + 1e-9))
    r["width"] = float(side_e[m].mean() / (mid_e[m].mean() + 1e-9))
    r["cent"] = float(centroid[m].mean())
    r["chroma"] = [round(float(x), 4) for x in chroma[:, m].mean(1)]
    r["kick"] = slots(kick_t, a)
    r["snare"] = slots(snare_t, a)
    r["hat"] = slots(hat_t, a)
    r["voxOn"] = int(((vox_t >= a) & (vox_t < z)).sum())
    r["lrc"] = [ln["index"] for ln in lines if a - 0.1 <= ln["start"] < z - 0.1]
    bars.append(r)

# ---------- novelty (section boundaries) ----------
keys = list(BANDS) + ["voc", "width", "cent"]
F = np.array([[r[k] for k in keys]
              + [r["kick"].count("1"), r["snare"].count("1"), r["hat"].count("1"), r["voxOn"]]
              + [c * 3 for c in r["chroma"]] for r in bars], dtype=float)
F = (F - F.mean(0)) / (F.std(0) + 1e-9)


def novelty(F, k):
    Fn = F / (np.linalg.norm(F, axis=1, keepdims=True) + 1e-9)
    SSM = Fn @ Fn.T
    n = len(F)
    v = np.r_[-np.ones(k), np.ones(k)]
    w = np.hanning(2 * k + 2)[1:-1]
    g = np.outer(v, v) * np.outer(w, w)
    P = np.pad(SSM, k, mode="edge")
    nov = np.array([(P[i:i + 2 * k, i:i + 2 * k] * g).sum() for i in range(n)])
    return nov / (np.max(np.abs(nov)) + 1e-9)


nov4 = novelty(F, 4)
nov2 = novelty(F, 2)
pk, _ = find_peaks(nov4, distance=3, height=0.2)
peak_set = set(int(i) for i in pk)

# ---------- grid checks ----------
def off(times):
    return ((times - T0 + BEAT / 2) % BEAT) - BEAT / 2


drift = []
for w0 in range(0, len(bars), 16):
    a = T0 + w0 * BAR
    z = a + 16 * BAR
    kk = kick_t[(kick_t >= a) & (kick_t < z)]
    o = off(kk)
    o = o[np.abs(o) < 0.06]
    drift.append({"bars": f"{w0 + 1}-{w0 + 16}", "t": round(a, 2), "n": int(o.size),
                  "medianMs": round(float(np.median(o) * 1000), 1) if o.size else None})


def phase_hist(times):
    o = off(times)
    ok = np.abs(o) < 0.04
    ph = np.round((times[ok] - T0) / BEAT).astype(int) % 4
    return [int((ph == p).sum()) for p in range(4)]


# ---------- vocal onset per LRC line ----------
lrc_align = []
for ln in lines:
    s0 = float(ln["start"])
    w = (vox_t > s0 - 0.35) & (vox_t < s0 + 0.35)
    item = {"index": ln["index"], "lrc": s0, "snapHalf": ln["snapHalf"]}
    if w.any():
        cand, sc = vox_t[w], vox_s[w]
        j = int(np.argmax(sc - 0.5 * np.abs(cand - s0)))
        on = float(cand[j])
        g8 = T0 + round((on - T0) / (BEAT / 2)) * (BEAT / 2)
        item.update({"onset": round(on, 3), "dLrcMs": round((on - s0) * 1000),
                     "grid8": round(g8, 3), "dGridMs": round((on - g8) * 1000),
                     "strength": round(float(sc[j]), 2)})
    lrc_align.append(item)

# ---------- report ----------
mx = {k: max(r[k] for r in bars) for k in list(BANDS) + ["db"]}


def pat(r):
    out = ""
    for k in range(16):
        a, s = r["kick"][k] == "1", r["snare"][k] == "1"
        out += "X" if a and s else "K" if a else "S" if s else "."
        if k % 4 == 3 and k < 15:
            out += "|"
    return out


print(f"[audio] dur={DUR:.3f}s  bpm={BPM}  t0={T0}  beat={BEAT:.6f}  bar={BAR:.6f}  bars={len(bars)}")
print(f"[onsets] kick={kick_t.size} snare={snare_t.size} hat={hat_t.size} vox={vox_t.size}")
print(f"[downbeat] kick hits by beat phase 0..3 = {phase_hist(kick_t)}   snare = {phase_hist(snare_t)}")
print("[drift] kick offset vs grid per 16 bars (ms): " + "  ".join(
    f"{d['bars']}:{d['medianMs']}(n{d['n']})" for d in drift))
print()
print("bar    time    mm:ss    dB  " + " ".join(f"{k[:4]:>4}" for k in BANDS)
      + "  voc  wid nov4 nov2  pattern(K=kick S=snare X=both)  hat vox lrc")
for i, r in enumerate(bars):
    mmss = f"{int(r['t'] // 60)}:{r['t'] % 60:05.2f}"
    mark = "  <== boundary" if i in peak_set else ""
    print(f"{r['bar']:3d} {r['t']:7.3f} {mmss:>8} {r['db'] - mx['db']:5.1f} "
          + " ".join(f"{r[k] - mx[k]:4.0f}" for k in BANDS)
          + f" {r['voc'] * 100:4.0f} {r['width'] * 100:4.0f} {nov4[i]:4.2f} {nov2[i]:4.2f}  {pat(r)}"
          + f"  h{r['hat'].count('1'):2d} v{r['voxOn']:2d} {','.join(map(str, r['lrc']))}{mark}")

print("\n[boundaries] nov4 peaks: " + ", ".join(
    f"bar{bars[i]['bar']}@{bars[i]['t']:.2f}s({nov4[i]:.2f})" for i in pk))

print("\n[lrc vocal onsets] idx  lrc  onset  dLrc(ms)  grid8  dGrid(ms)  str")
for it in lrc_align:
    if "onset" in it:
        print(f"  {it['index']:2d} {it['lrc']:7.2f} {it['onset']:7.3f} {it['dLrcMs']:6d} "
              f"{it['grid8']:7.3f} {it['dGridMs']:6d} {it['strength']:5.2f}")
    else:
        print(f"  {it['index']:2d} {it['lrc']:7.2f}   (no vocal onset within +-350ms)")

out = {
    "meta": {"file": AUDIO.name, "duration": round(DUR, 4), "bpm": BPM, "t0": T0,
             "beat": round(BEAT, 6), "bar": round(BAR, 6), "hop": HOP, "nfft": NFFT,
             "note": "vocal proxy = mid-1.2*side, 300-3400Hz; onsets are candidates"},
    "downbeatPhase": {"kick": phase_hist(kick_t), "snare": phase_hist(snare_t)},
    "drift": drift,
    "bars": [{**r, "nov4": round(float(nov4[i]), 3), "nov2": round(float(nov2[i]), 3)}
             for i, r in enumerate(bars)],
    "boundaries": [{"bar": bars[i]["bar"], "t": bars[i]["t"], "nov4": round(float(nov4[i]), 3)}
                   for i in pk],
    "onsets": {
        "kick": [round(float(x), 3) for x in kick_t],
        "snare": [round(float(x), 3) for x in snare_t],
        "hat": [round(float(x), 3) for x in hat_t],
        "vox": [round(float(x), 3) for x in vox_t],
    },
    "lrcAlign": lrc_align,
}
OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"\n[out] {OUT} ({OUT.stat().st_size / 1e3:.0f} KB)")
