import os
import numpy as np
from PIL import Image
from collections import deque

BRAIN_DIR = r"C:\Users\lh\.gemini\antigravity\brain\233612b5-d0a3-4676-9039-cce428130881"
OUT_DIR = r"assets"
os.makedirs(OUT_DIR, exist_ok=True)

POSES = {
    "pose_02_smug": "pose_02_smug_1796059759723.jpg",
    "pose_03_heart": "pose_03_heart_1796059763443.jpg",
    "pose_04_panic": "pose_04_panic_final_1796059847664.jpg",
    "pose_05_shy": "pose_05_shy_1796059811990.jpg",
    "pose_06_soar": "pose_06_soar_v2_1796059797407.jpg",
}

def cutout_cream(src_path, dst_png):
    img = Image.open(src_path).convert("RGBA")
    arr = np.array(img)
    H, W, _ = arr.shape
    # Sample corner background color
    bg = np.median(np.vstack([arr[0, :20, :3], arr[0, -20:, :3], arr[-1, :20, :3]]), axis=0).astype(np.float32)
    rgb = arr[:, :, :3].astype(np.float32)
    dist = np.linalg.norm(rgb - bg[None, None, :], axis=2)
    cand = dist < 26.0

    visited = np.zeros((H, W), dtype=bool)
    q = deque()
    for x in range(W):
        if cand[0, x]:
            visited[0, x] = True; q.append((0, x))
        if cand[H - 1, x]:
            visited[H - 1, x] = True; q.append((H - 1, x))
    for y in range(H):
        if cand[y, 0]:
            visited[y, 0] = True; q.append((y, 0))
        if cand[y, W - 1]:
            visited[y, W - 1] = True; q.append((y, W - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < H and 0 <= nx < W and not visited[ny, nx] and cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    arr[:, :, 3] = np.where(visited, 0, 255).astype(np.uint8)
    ys, xs = np.where(arr[:, :, 3] > 0)
    y0, y1 = max(0, int(ys.min()) - 4), min(H, int(ys.max()) + 4)
    x0, x1 = max(0, int(xs.min()) - 4), min(W, int(xs.max()) + 4)
    out = Image.fromarray(arr[y0:y1, x0:x1])
    out.save(dst_png)
    print(f"Saved {dst_png} ({out.size})")

for name, fname in POSES.items():
    cutout_cream(os.path.join(BRAIN_DIR, fname), os.path.join(OUT_DIR, f"{name}.png"))
