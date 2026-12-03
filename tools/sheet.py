"""Contact-sheet QA renderer (BRIEF v2 §4.8).
Renders exact frames from index.html?mode=sheet in headless Edge and stitches a labelled grid.
Each tile also gets (BRIEF v2.1 §4.7): mean relative luminance Y, colorfulness C (Hasler-Süsstrunk),
core luminance Yc (90th percentile of Y in the central third) and max HSV saturation Smax.

Pick frames by any mix of:
  --cues   A.descend,A.descend-1,H.peak,C.verse+6     (cue id, optional ±frames)
  --frames 796,1592
  --times  13.3,20.0                                  (seconds, snapped to the frame grid)
Usage:
  python tools/sheet.py --cues A.boot+30,A.descend-1,A.descend --cols 3 --out out/qa_A.png [--scale 2]
"""
import argparse
import base64
import io
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8765/hachimi-mv/index.html?mode=sheet"
ARGS = ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=d3d11",
        "--disable-background-timer-throttling", "--disable-renderer-backgrounding"]


def frame_stats(img):
    a = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    lin = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    y = lin @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    mx, mn = a.max(axis=2), a.min(axis=2)
    s = np.where(mx > 1e-4, (mx - mn) / np.maximum(mx, 1e-4), 0)
    rg = a[..., 0] - a[..., 1]
    yb = 0.5 * (a[..., 0] + a[..., 1]) - a[..., 2]
    c = np.hypot(rg.std(), yb.std()) + 0.3 * np.hypot(rg.mean(), yb.mean())
    h, w = y.shape
    core = y[h // 3: 2 * h // 3, w // 3: 2 * w // 3]
    return float(y.mean()), float(np.percentile(s, 99.9)), float(c), float(np.percentile(core, 90))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cues", default="")
    ap.add_argument("--frames", default="")
    ap.add_argument("--times", default="")
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--tile-w", type=int, default=480)
    ap.add_argument("--scale", type=int, default=1, choices=[1, 2])
    ap.add_argument("--full", default="", help="also save each frame at full size into this folder")
    ap.add_argument("--out", default=r"F:\MV\hachimi-mv\out\qa_sheet.png")
    a = ap.parse_args()

    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge", headless=True, args=ARGS)
        vw, vh = 1920 * a.scale, 1080 * a.scale
        page = b.new_page(viewport={"width": vw, "height": vh})
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto(f"{BASE}&scale={a.scale}", wait_until="networkidle")
        page.wait_for_function("() => window.__mv && ('ready' in window.__mv)", timeout=60000)
        if not page.evaluate("() => window.__mv.ready"):
            raise SystemExit("engine failed: " + str(page.evaluate("() => window.__mv.error")))

        picks = []  # (frame, label)
        for tok in [x.strip() for x in a.cues.split(",") if x.strip()]:
            m = re.fullmatch(r"([A-Za-z]+\.[A-Za-z0-9]+)([+-]\d+)?", tok)
            if not m:
                raise SystemExit(f"bad cue token {tok}")
            f = page.evaluate("(id) => window.__mv.cueFrame(id)", m.group(1)) + int(m.group(2) or 0)
            picks.append((f, tok))
        for tok in [x.strip() for x in a.frames.split(",") if x.strip()]:
            picks.append((int(tok), f"f{tok}"))
        for tok in [x.strip() for x in a.times.split(",") if x.strip()]:
            picks.append((round(float(tok) * 60), f"{float(tok):.3f}s"))
        if not picks:
            raise SystemExit("nothing to render: pass --cues / --frames / --times")

        tw = a.tile_w
        th = tw * 9 // 16
        pad, lbl = 8, 40
        cols = min(a.cols, len(picks))
        rows = (len(picks) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * (tw + pad) + pad, rows * (th + lbl + pad) + pad), (18, 16, 30))
        dr = ImageDraw.Draw(sheet)
        try:
            font = ImageFont.truetype("msyh.ttc", 14)
        except OSError:
            font = ImageFont.load_default()
        full_dir = Path(a.full) if a.full else None
        if full_dir:
            full_dir.mkdir(parents=True, exist_ok=True)

        for k, (f, label) in enumerate(picks):
            info = page.evaluate("(f) => window.__mv.renderFrame(f)", f)
            url = page.evaluate("() => document.getElementById('mv').toDataURL('image/png')")
            img = Image.open(io.BytesIO(base64.b64decode(url.split(",", 1)[1]))).convert("RGB")
            ym, smax, cm, yc = frame_stats(img)
            if full_dir:
                img.save(full_dir / f"{label.replace('.', '_')}_f{f}.png")
            r, c = divmod(k, cols)
            x, y = pad + c * (tw + pad), pad + r * (th + lbl + pad)
            sheet.paste(img.resize((tw, th), Image.Resampling.LANCZOS), (x, y + lbl))
            dr.text((x + 4, y + 2), f"{label}   f{f}  {info['section']} bar {info['bar']}.{info['beat']}", fill=(243, 168, 238), font=font)
            dr.text((x + 4, y + 20), f"Y {ym:.3f}  C {cm:.3f}  Yc {yc:.3f}  Smax {smax:.2f}  {info['palette']}", fill=(170, 200, 255), font=font)
            print(f"  {label:16s} f{f:6d}  {info['section']}  bar {info['bar']}.{info['beat']}  Y {ym:.3f}  C {cm:.3f}  Yc {yc:.3f}  Smax {smax:.2f}")
        b.close()
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out)
    for e in errs:
        print("[pageerror]", e)
    print(f"[sheet] {len(picks)} frames -> {out} ({sheet.size[0]}x{sheet.size[1]}, scale {a.scale})")


if __name__ == "__main__":
    main()
