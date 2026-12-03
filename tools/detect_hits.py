"""Grid-snapped drum hits for beat-follow (BRIEF v2 §4.4).

Reads data/audio_features.json (60 fps low/mid/high band energy) and the grid in data/cues.json.
For every 1/8-note grid point g it takes the strongest positive flux of each band within g ± tol;
a grid point counts as a hit only if that flux clears both an absolute floor and a fraction of the
local (±2 bar) maximum. No detection within ±tol → no hit → no bump.
  kick  = low band (20-150 Hz)   snare = mid band (150-2500 Hz)   hat = high band (2.5-16 kHz)
The kick detector runs ~25 ms late (cues.json meta.gridNote); snapping to g cancels it.

Output data/hits.json: {meta, kick, snare, hat}: [{t (grid time), frame, s (0..1), dMs (detected - grid)}]
Usage: python tools/detect_hits.py [--tol-ms 40] [--report]
"""
import argparse
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
BANDS = {"kick": "low", "snare": "mid", "hat": "high"}
# (floor as fraction of the 99th-percentile grid strength, fraction of local ±2-bar max)
RULES = {"snare": (0.20, 0.50), "hat": (0.15, 0.40)}
# Kick: spectrum bands 6-7 (97-144 Hz, log-spaced 30-16k in analyze_audio.py), dB contrast thresholds
KICK_BANDS = [6, 7]
KICK_MIN_DB = 5.0     # peak must stand this far above both neighbouring troughs
KICK_FULL_DB = 14.0   # contrast that maps to s = 1
KICK_FLOOR_DB = 40.0  # ignore near-silence (spectrum is dB above a -70 dB floor)


def flux(x):
    x = np.asarray(x, dtype=float)
    ref = np.percentile(x[x > 0], 99) if np.any(x > 0) else 1.0
    c = np.log1p(20.0 * x / (ref + 1e-12))
    f = np.zeros_like(c)
    f[2:] = np.maximum(0.0, c[2:] - np.minimum(c[1:-1], c[:-2]))  # rise over up to 2 frames
    return f


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tol-ms", type=float, default=40.0)
    ap.add_argument("--report", action="store_true")
    ap.add_argument("--bars", default="", help="diagnostic: print raw per-1/8 strength for bar ranges, e.g. 19-20,47-50")
    args = ap.parse_args()
    raw = {}

    feat = json.loads((ROOT / "data" / "audio_features.json").read_text(encoding="utf-8"))
    cues = json.loads((ROOT / "data" / "cues.json").read_text(encoding="utf-8"))
    fps = feat["meta"]["fps"]
    t0, beat = cues["meta"]["t0"], cues["meta"]["beat"]
    dur = cues["meta"]["duration"]
    step = beat / 2
    tol = args.tol_ms / 1000.0
    grid = np.arange(t0, dur, step)
    n_frames = len(feat["low"])

    # Kick (rev 2): the low band (20-150 Hz) is dominated by the sidechained bass, which swells on the
    # offbeats. The kick shows up as a ~10 dB on-beat peak in spectrum bands b6+b7 (97-144 Hz). Kick
    # strength = peak level within g ± tol minus the higher of the two troughs on either side.
    nb = feat["meta"]["spectrumBands"]
    spec = np.asarray(feat["spectrum"], dtype=float).reshape(-1, nb) / 255.0 * 70.0  # dB above -70 floor
    kick_lvl = spec[:, KICK_BANDS].mean(axis=1)

    def kick_contrast(g):
        a = max(0, int(np.ceil((g - tol) * fps))); b = min(n_frames - 1, int(np.floor((g + tol) * fps)))
        if b < a:
            return 0.0, g, 0.0
        j = a + int(np.argmax(kick_lvl[a:b + 1]))
        pk = kick_lvl[j]
        pa = max(0, int(np.floor((g - step) * fps))); pb = min(n_frames - 1, int(np.ceil((g + step) * fps)))
        pre = kick_lvl[pa:j + 1].min() if j > pa else pk
        post = kick_lvl[j:pb + 1].min() if pb > j else pk
        return pk - max(pre, post), j / fps, pk

    out = {"meta": {"source": "tools/detect_hits.py", "grid": "1/8", "tolMs": args.tol_ms,
                    "bands": BANDS, "rules": RULES, "t0": t0, "beat": beat,
                    "kick": {"spectrumBands": KICK_BANDS, "minContrastDb": KICK_MIN_DB,
                             "fullContrastDb": KICK_FULL_DB, "minLevelDb": KICK_FLOOR_DB}}}
    kick_c = np.zeros(len(grid)); kick_pk = np.zeros(len(grid)); kick_lv = np.zeros(len(grid))
    for k, g in enumerate(grid):
        kick_c[k], kick_pk[k], kick_lv[k] = kick_contrast(g)
    raw["kick"] = kick_c / KICK_FULL_DB
    hits = []
    for k, g in enumerate(grid):
        # local peak on the 1/8 grid: the bass swell between two kicks never out-contrasts them
        left = kick_c[k - 1] if k > 0 else -1.0
        right = kick_c[k + 1] if k + 1 < len(grid) else -1.0
        if kick_c[k] >= KICK_MIN_DB and kick_lv[k] >= KICK_FLOOR_DB and kick_c[k] >= left and kick_c[k] >= right:
            s = 0.2 + 0.8 * min(1.0, (kick_c[k] - KICK_MIN_DB) / (KICK_FULL_DB - KICK_MIN_DB))
            hits.append({"t": round(float(g), 4), "frame": int(round(g * fps)), "s": round(float(s), 3),
                         "dMs": round((kick_pk[k] - g) * 1000), "dB": round(float(kick_c[k]), 1)})
    # strength: rescale by the 90th percentile of kept contrasts so s carries dynamics (not all 1.0)
    if hits:
        full = float(np.percentile([h["dB"] for h in hits], 90))
        out["meta"]["kick"]["fullContrastDb"] = round(full, 1)
        for h in hits:
            h["s"] = round(0.2 + 0.8 * min(1.0, max(0.0, (h["dB"] - KICK_MIN_DB) / (full - KICK_MIN_DB))), 3)
    out["kick"] = hits

    for kind, band in BANDS.items():
        if kind == "kick":
            continue
        fx = flux(feat[band])
        strength = np.zeros(len(grid))
        peak_t = np.zeros(len(grid))
        for k, g in enumerate(grid):
            a = max(0, int(np.ceil((g - tol) * fps)))
            b = min(n_frames - 1, int(np.floor((g + tol) * fps)))
            if b < a:
                continue
            w = fx[a:b + 1]
            j = int(np.argmax(w))
            strength[k] = w[j]
            peak_t[k] = (a + j) / fps
        p99 = np.percentile(strength, 99) or 1.0
        raw.setdefault(kind, strength / p99)
        floor_k, local_k = RULES[kind]
        win = 16  # ±2 bars of 1/8 points
        hits = []
        for k in range(len(grid)):
            s = strength[k]
            loc = strength[max(0, k - win):k + win + 1].max()
            if s >= floor_k * p99 and s >= local_k * loc:
                hits.append({"t": round(float(grid[k]), 4), "frame": int(round(grid[k] * fps)),
                             "s": round(float(min(1.0, s / p99)), 3),
                             "dMs": round((peak_t[k] - grid[k]) * 1000)})
        out[kind] = hits

    path = ROOT / "data" / "hits.json"
    lines = ["{", f' "meta": {json.dumps(out["meta"], ensure_ascii=False)},']
    kinds = list(BANDS)
    for ki, kind in enumerate(kinds):
        lines.append(f' "{kind}": [')
        arr = out[kind]
        for i, h in enumerate(arr):
            lines.append("  " + json.dumps(h) + ("," if i < len(arr) - 1 else ""))
        lines.append(" ]" + ("," if ki < len(kinds) - 1 else ""))
    lines.append("}")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"[hits] wrote {path}  " + "  ".join(f"{k}={len(out[k])}" for k in kinds))

    if args.bars:
        hitset = {k: {h["t"] for h in out[k]} for k in kinds}
        for rng_s in args.bars.split(","):
            b0, b1 = (int(x) for x in rng_s.split("-"))
            print(f"  raw strength (/p99), * = kept   bars {b0}-{b1}")
            for kind in kinds:
                cells = []
                for k, g in enumerate(grid):
                    bar = int((g - t0 + 1e-6) // (4 * beat)) + 1
                    if b0 <= bar <= b1:
                        mark = "*" if round(float(g), 4) in hitset[kind] else " "
                        sep = " |" if k % 8 == 0 else ""
                        cells.append(f"{sep}{raw[kind][k]:4.2f}{mark}")
                print(f"   {kind:5s}" + "".join(cells))

    if args.report:
        for kind in kinds:
            d = np.array([h["dMs"] for h in out[kind]])
            on_q = np.mean([abs(((h["t"] - t0) / beat) - round((h["t"] - t0) / beat)) < 1e-3 for h in out[kind]])
            print(f"  {kind:5s} dMs median {np.median(d):+.0f}  mean {d.mean():+.1f}  on-quarter {on_q:.0%}")
        print("  per-bar density by section (hits/bar, mean s):")
        print("   sec bars  " + "  ".join(f"{k:>13s}" for k in kinds))
        for sec in cues["sections"]:
            row = []
            for kind in kinds:
                hs = [h for h in out[kind] if sec["start"] - 1e-6 <= h["t"] < sec["end"] - 1e-6]
                ms = np.mean([h["s"] for h in hs]) if hs else 0
                row.append(f"{len(hs) / sec['bars']:5.2f} ({ms:.2f})")
            print(f"   {sec['id']:3s} {sec['bars']:4d}  " + "  ".join(f"{r:>13s}" for r in row))
        # G 87-93 (no drums) and D (no four-on-the-floor) sanity windows
        def dens(kind, b0, b1):
            a, b = t0 + (b0 - 1) * 4 * beat, t0 + b1 * 4 * beat
            return len([h for h in out[kind] if a <= h["t"] < b]) / (b1 - b0 + 1)
        print(f"  check: kick/bar bars 87-93 = {dens('kick', 87, 93):.2f} (expect ~0); "
              f"bars 35-46 (D) = {dens('kick', 35, 46):.2f} vs bars 47-62 (E) = {dens('kick', 47, 62):.2f}")


if __name__ == "__main__":
    main()
