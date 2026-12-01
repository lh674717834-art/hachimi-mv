"""Contact-sheet QA renderer (BRIEF.md §10).
Uses local Edge/Chrome via Playwright to render exact WebGL2 frames from index.html?mode=sheet
and stitches them into a labeled PNG grid for visual inspection.

Usage:
  python tools/sheet.py --times 0.05,1.52,3.0,13.28,13.45 --cols 3 --out out/qa_act1.png
"""
import argparse
import base64
import io
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8765/hachimi-mv/index.html?mode=sheet"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--times", required=True, help="Comma-separated timestamps in seconds")
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--tile-w", type=int, default=480)
    ap.add_argument("--out", default=r"F:\MV\hachimi-mv\out\qa_sheet.png")
    args = ap.parse_args()

    times = [float(x.strip()) for x in args.times.split(",") if x.strip()]
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    tw = args.tile_w
    th = int(tw * 9 / 16)
    pad = 8
    lbl_h = 24
    cols = args.cols
    rows = (len(times) + cols - 1) // cols

    sheet = Image.new("RGB", (cols * (tw + pad) + pad, rows * (th + lbl_h + pad) + pad), (18, 16, 30))
    draw = ImageDraw.Draw(sheet)

    gpu_args = [
        "--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=d3d11",
        "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    ]
    with sync_playwright() as p:
        browser = None
        for ch in ("msedge", "chrome", None):
            try:
                browser = p.chromium.launch(channel=ch, headless=True, args=gpu_args)
                break
            except Exception:
                continue
        if browser is None:
            raise RuntimeError("No Edge/Chrome found for Playwright")

        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.goto(URL, wait_until="networkidle")
        page.wait_for_function("() => window.__mv && window.__mv.ready", timeout=30000)

        for idx, t in enumerate(times):
            info = page.evaluate("(t) => window.__mv.renderAt(t)", t)
            data_url = page.evaluate("() => document.getElementById('mv').toDataURL('image/png')")
            raw = base64.b64decode(data_url.split(",", 1)[1])
            tile = Image.open(io.BytesIO(raw)).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)

            r, c = divmod(idx, cols)
            x = pad + c * (tw + pad)
            y = pad + r * (th + lbl_h + pad)
            sheet.paste(tile, (x, y + lbl_h))
            label = f"{info['id']} [{info['kind']}/{info['palette']}]  t={t:.3f}s"
            draw.text((x + 4, y + 4), label, fill=(243, 168, 238))

        browser.close()

    sheet.save(out_path)
    print(f"[sheet] Rendered {len(times)} frames -> {out_path} ({sheet.size[0]}x{sheet.size[1]})")


if __name__ == "__main__":
    main()
