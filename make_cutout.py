import numpy as np
from PIL import Image
from collections import deque

img = Image.open("assets/hachimi_char.jpg").convert("RGBA")
w, h = img.size
print(f"Original size: {w}x{h}")

# Crop out bottom Douyin bar (~bottom 12.5%) and tiny top bar (~top 1%)
top_crop = int(h * 0.01)
bot_crop = int(h * 0.875)
img = img.crop((0, top_crop, w, bot_crop))
arr = np.array(img)
H, W, _ = arr.shape

# Paint over top-left search pill area (it's only over empty cream background) with cream color
bg_color = np.array([242, 240, 234], dtype=np.float32)
# Check top-left region (x < 0.29*W, y < 0.14*H) and tiny left/right carousel arrows on edges
arr[: int(H * 0.14), : int(W * 0.29), :3] = bg_color
# Small vertical decorative line on far left (x < 0.08*W, y < 0.45*H)
arr[: int(H * 0.45), : int(W * 0.09), :3] = bg_color
# Tiny grey edge arrows at middle left/right
arr[int(H * 0.50) : int(H * 0.68), : int(W * 0.025), :3] = bg_color
arr[int(H * 0.50) : int(H * 0.68), int(W * 0.975) :, :3] = bg_color

# Flood-fill exterior cream pixels (distance from bg_color < 28) starting from borders
rgb = arr[:, :, :3].astype(np.float32)
dist = np.linalg.norm(rgb - bg_color[None, None, :], axis=2)
is_bg_cand = dist < 30.0

visited = np.zeros((H, W), dtype=bool)
q = deque()
for x in range(W):
    if is_bg_cand[0, x]:
        visited[0, x] = True
        q.append((0, x))
    if is_bg_cand[H - 1, x]:
        visited[H - 1, x] = True
        q.append((H - 1, x))
for y in range(H):
    if is_bg_cand[y, 0]:
        visited[y, 0] = True
        q.append((y, 0))
    if is_bg_cand[y, W - 1]:
        visited[y, W - 1] = True
        q.append((y, W - 1))

while q:
    cy, cx = q.popleft()
    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
        if 0 <= ny < H and 0 <= nx < W and not visited[ny, nx] and is_bg_cand[ny, nx]:
            visited[ny, nx] = True
            q.append((ny, nx))

# Also remove small enclosed cream pockets near hair/arms that are pure cream (>232,>230,>222) and touching edge?
# Keep flood-fill clean + slight 1px anti-alias feather
alpha = np.where(visited, 0, 255).astype(np.uint8)
arr[:, :, 3] = alpha

# Trim transparent padding slightly
ys, xs = np.where(alpha > 0)
y0, y1 = max(0, int(ys.min()) - 4), min(H, int(ys.max()) + 4)
x0, x1 = max(0, int(xs.min()) - 4), min(W, int(xs.max()) + 4)
cut = Image.fromarray(arr[y0:y1, x0:x1])
cut.save("assets/hachimi_cutout.png")
print(f"Saved assets/hachimi_cutout.png ({cut.size})")

# Create glowing periwinkle-violet silhouette for parallax/RGB glitch layers
sil_arr = np.array(cut)
sil_mask = sil_arr[:, :, 3] > 128
sil_out = np.zeros_like(sil_arr)
sil_out[sil_mask] = [108, 122, 255, 255]
Image.fromarray(sil_out).save("assets/hachimi_silhouette.png")
print("Saved assets/hachimi_silhouette.png")
