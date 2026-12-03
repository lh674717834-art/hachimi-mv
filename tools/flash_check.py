"""Photosensitive-flash check on an exported video (BRIEF v2 §4.7, §7).

Decodes the video at 64x36 (ffmpeg), relative luminance Y per pixel (linear sRGB).
General flash: per pixel, a transition is a swing of ΔY ≥ 0.1 whose darker side is < 0.8
(same-direction moves merge). Two opposing transitions = one flash. A frame is in violation when, in the
1-second window ending there, ≥ 25 % of the frame area has more than 3 flashes.
Red flash: the same rule on the saturated-red state (R/(R+G+B) ≥ 0.8 and R ≥ 0.3) toggling.
Also writes per-frame style metrics (BRIEF v2.1 §4.7, at 64x36 so compare only within this tool):
mean Y, colorfulness C (Hasler-Süsstrunk) and core luminance Yc (p90 of Y in the central third).
C and Yc drive the H ratchet / H.peak / I checks; the flash rules use Y only.

Usage: python tools/flash_check.py out/render_f0-13258_s1.mp4 [--from N]
   (--from defaults to the N in render_fN-M_*.mp4 so frame numbers are global)
Output: out/flash_<video stem>.json; exit code 1 when anything fails.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

FFMPEG = r"F:\APP\B04-026626a\qa-tools\ffmpeg.exe"
W, H, FPS = 64, 36, 60
DY, DARK, AREA, MAXF = 0.1, 0.8, 0.25, 3


def decode(path):
    cmd = [FFMPEG, "-v", "error", "-i", str(path), "-vf", f"scale={W}:{H}:flags=area",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    a = np.frombuffer(raw, dtype=np.uint8).reshape(-1, H * W, 3).astype(np.float32) / 255.0
    return a


def transitions(v, dy, dark):
    """v: [frames, pixels] → bool [frames, pixels] where an opposing ΔY swing completes."""
    n, p = v.shape
    anchor = v[0].copy()
    direction = np.zeros(p, dtype=np.int8)
    out = np.zeros((n, p), dtype=bool)
    for i in range(1, n):
        x = v[i]
        ext = ((direction == 1) & (x > anchor)) | ((direction == -1) & (x < anchor))
        anchor = np.where(ext, x, anchor)
        lo_ok = np.minimum(x, anchor) < dark
        up = (x - anchor >= dy) & lo_ok & (direction != 1)
        down = (anchor - x >= dy) & lo_ok & (direction != -1)
        t = up | down
        out[i] = t
        direction = np.where(up, 1, np.where(down, -1, direction)).astype(np.int8)
        anchor = np.where(t, x, anchor)
    return out


def windows(tr):
    """fraction of area with > MAXF flashes in the 1 s window ending at each frame."""
    c = np.cumsum(tr, axis=0, dtype=np.int32)
    c = np.vstack([np.zeros((1, tr.shape[1]), np.int32), c])
    n = tr.shape[0]
    idx = np.arange(1, n + 1)
    win = c[idx] - c[np.maximum(0, idx - FPS)]
    return ((win // 2) > MAXF).mean(axis=1)


def ranges(mask, first):
    out, start = [], None
    for i, m in enumerate(mask):
        if m and start is None:
            start = i
        if not m and start is not None:
            out.append(start); out.append(i - 1); start = None
    if start is not None:
        out += [start, len(mask) - 1]
    return [{"from": first + a, "to": first + b, "t0": round((first + a) / FPS, 3), "t1": round((first + b) / FPS, 3)}
            for a, b in zip(out[::2], out[1::2])]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--from", dest="first", type=int, default=None)
    a = ap.parse_args()
    video = Path(a.video)
    first = a.first
    if first is None:
        m = re.search(r"render_f(\d+)-", video.name)
        first = int(m.group(1)) if m else 0

    rgb = decode(video)
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    Y = lin @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    s = rgb.sum(axis=2) + 1e-6
    red = ((rgb[..., 0] / s >= 0.8) & (rgb[..., 0] >= 0.3)).astype(np.float32)

    gen = windows(transitions(Y, DY, DARK))
    redw = windows(transitions(red, 0.5, 2.0))
    meanY = Y.mean(axis=1)
    rg = rgb[..., 0] - rgb[..., 1]
    yb = 0.5 * (rgb[..., 0] + rgb[..., 1]) - rgb[..., 2]
    meanC = np.hypot(rg.std(axis=1), yb.std(axis=1)) + 0.3 * np.hypot(rg.mean(axis=1), yb.mean(axis=1))
    core = Y.reshape(-1, H, W)[:, H // 3: 2 * H // 3, W // 3: 2 * W // 3].reshape(len(Y), -1)
    coreY = np.percentile(core, 90, axis=1)
    gv = ranges(gen >= AREA, first)
    rv = ranges(redw >= AREA, first)
    peak = int(np.argmax(meanY))
    peakC = int(np.argmax(meanC))
    peakYc = int(np.argmax(coreY))
    res = {
        "video": str(video), "firstFrame": first, "frames": int(len(Y)),
        "rule": {"dY": DY, "darkBelow": DARK, "area": AREA, "maxFlashesPerSecond": MAXF},
        "pass": not gv and not rv,
        "general": gv, "red": rv,
        "maxAreaFraction": round(float(gen.max()), 3), "maxRedAreaFraction": round(float(redw.max()), 3),
        "brightest": {"frame": first + peak, "t": round((first + peak) / FPS, 3), "Y": round(float(meanY[peak]), 4)},
        "mostColorful": {"frame": first + peakC, "t": round((first + peakC) / FPS, 3), "C": round(float(meanC[peakC]), 4)},
        "brightestCore": {"frame": first + peakYc, "t": round((first + peakYc) / FPS, 3), "Yc": round(float(coreY[peakYc]), 4)},
        "meanY": [round(float(v), 4) for v in meanY],
        "meanC": [round(float(v), 4) for v in meanC],
        "coreY": [round(float(v), 4) for v in coreY],
    }
    out = video.with_name(f"flash_{video.stem}.json")
    out.write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
    print(f"[flash] {video.name}: frames {first}-{first + len(Y) - 1}  "
          f"{'PASS' if res['pass'] else 'FAIL'}  maxArea {res['maxAreaFraction']:.3f} (limit {AREA})  "
          f"red {res['maxRedAreaFraction']:.3f}  brightest f{res['brightest']['frame']} Y {res['brightest']['Y']:.3f}  "
          f"maxC f{res['mostColorful']['frame']} C {res['mostColorful']['C']:.3f}  "
          f"maxYc f{res['brightestCore']['frame']} Yc {res['brightestCore']['Yc']:.3f}")
    for v in gv:
        print(f"  general violation f{v['from']}-{v['to']} ({v['t0']}-{v['t1']} s)")
    for v in rv:
        print(f"  red violation f{v['from']}-{v['to']} ({v['t0']}-{v['t1']} s)")
    print(f"  -> {out}")
    sys.exit(0 if res["pass"] else 1)


if __name__ == "__main__":
    main()
