"""Keyboard (e-piano) note onsets in the Solo, H.flash1 → H.peak (BRIEF v2 §4.9).

Source: data/audio_features.json spectrum (32 log bands 30-16k Hz, 60 fps, dB). Band 14-24 ≈ 470 Hz-4 kHz
(the keys' register, above the kick's 97-144 Hz body). Onset strength = mean positive spectral flux over
those bands. Peaks: local max, ≥ 1/16 note apart, above max(abs floor, k · local median).
Kick exclusion: an onset within ±2 frames of a kick hit (data/hits.json) is kept only if its flux is clearly
above the kick-only click level measured on kick frames in the same window.
Writes cues.json → keys[]: {t, frame, strength, status: "measured"} (only this array is touched).
Usage: python tools/detect_keys.py [--dry-run]
"""
import argparse
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
BANDS = range(14, 25)
LOCAL_K, ABS_PCT = 1.8, 60


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    feat = json.loads((ROOT / "data" / "audio_features.json").read_text(encoding="utf-8"))
    cues_path = ROOT / "data" / "cues.json"
    cues_txt = cues_path.read_text(encoding="utf-8")
    cues = json.loads(cues_txt)
    hits = json.loads((ROOT / "data" / "hits.json").read_text(encoding="utf-8"))
    fps = feat["meta"]["fps"]
    nb = feat["meta"]["spectrumBands"]
    beat = cues["meta"]["beat"]
    cue = {c["id"]: c for c in cues["cues"]}
    f0, f1 = cue["H.flash1"]["frame"], cue["H.peak"]["frame"]

    spec = np.asarray(feat["spectrum"], dtype=float).reshape(-1, nb) / 255.0 * 70.0
    sub = spec[:, list(BANDS)]
    flux = np.zeros(len(sub))
    flux[1:] = np.maximum(0.0, np.diff(sub, axis=0)).mean(axis=1)

    seg = flux[f0:f1 + 1]
    floor = np.percentile(seg, ABS_PCT)
    min_gap = max(1, int(round(beat / 4 * fps)) - 1)  # 1/16 note
    kick_frames = np.array([h["frame"] for h in hits["kick"] if f0 <= h["frame"] <= f1])
    kick_click = np.median([flux[k] for k in kick_frames]) if len(kick_frames) else 0.0

    keys, last = [], -10**9
    for f in range(f0 + 1, f1):
        v = flux[f]
        if not (v >= flux[f - 1] and v > flux[f + 1]):
            continue
        loc = np.median(flux[max(f0, f - 30):min(f1, f + 30) + 1])
        if v < max(floor, LOCAL_K * loc):
            continue
        near_kick = len(kick_frames) and np.min(np.abs(kick_frames - f)) <= 2
        if near_kick and v < 1.6 * kick_click:
            continue
        if f - last < min_gap:
            if keys and v > keys[-1]["_v"]:
                keys[-1] = {"frame": f, "_v": v}
                last = f
            continue
        keys.append({"frame": f, "_v": v})
        last = f

    vmax = np.percentile([k["_v"] for k in keys], 95) if keys else 1.0
    out = [{"t": round(k["frame"] / fps, 3), "frame": k["frame"], "strength": round(float(min(1.0, k["_v"] / vmax)), 2),
            "status": "measured"} for k in keys]

    print(f"[keys] H.flash1 f{f0} → H.peak f{f1}: {len(out)} onsets  (floor {floor:.2f}, kick click {kick_click:.2f})")
    bar_f = 4 * beat * fps
    for cell in range(4):
        ca, cb = f0 + cell * 2 * bar_f, f0 + (cell + 1) * 2 * bar_f
        n = len([k for k in out if ca <= k["frame"] < cb])
        print(f"  cell {cell + 1} (bars {131 + cell * 2}-{132 + cell * 2}): {n} onsets ({n / 2:.1f}/bar)")
    if a.dry_run:
        return

    # rewrite only the keys array, keeping the hand-formatted layout of the rest of the file
    lines = [" \"keys\": ["] + ["  " + json.dumps(k, ensure_ascii=False) + ("," if i < len(out) - 1 else "") for i, k in enumerate(out)] + [" ]"]
    block = "\n".join(lines)
    if '"keys": [' in cues_txt:
        start = cues_txt.index(' "keys": [')
        end = cues_txt.index("\n ]", start) + 3
        new_txt = cues_txt[:start] + block + cues_txt[end:]
    else:
        tail = cues_txt.rstrip()
        if not tail.endswith("]\n}") and not tail.endswith("]\r\n}") and not tail.endswith("}"):
            raise SystemExit("unexpected cues.json tail")
        cut = tail.rindex("}")
        new_txt = tail[:cut].rstrip() + ",\n" + block + "\n}\n"
    json.loads(new_txt)  # must stay valid
    check = json.loads(new_txt)
    if check["cues"] != cues["cues"] or check["lyrics"] != cues["lyrics"]:
        raise SystemExit("refusing to write: cues/lyrics would change")
    cues_path.write_text(new_txt, encoding="utf-8")
    print(f"  -> wrote keys[] ({len(out)}) into {cues_path}")


if __name__ == "__main__":
    main()
