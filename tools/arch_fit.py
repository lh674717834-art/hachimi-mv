"""Fit the H.peak ∧ light arch so it keeps clear of pose_06_soar's silhouette (BRIEF §5 H.peak).

Arch (per side, mirrored about cx): cubic bezier
  P0 = (cx - hx, footY)            foot
  P1 = (cx - hx*k1, footY - (footY - apexY)*ky)   shoulder
  P2 = (cx - hx*k2, apexY)         flat top
  P3 = (cx, apexY)                 apex
Clearance = min distance from the stroke edge (centre line minus half the backing width) to opaque pose pixels.
Usage: python tools/arch_fit.py --pose-w W --pose-h H [--cx 960 --cy 560]
"""
import argparse
import itertools

import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("--pose", default=r"assets\pose_06_soar.png")
ap.add_argument("--pose-w", type=float, required=True)
ap.add_argument("--pose-h", type=float, required=True)
ap.add_argument("--cx", type=float, default=960)
ap.add_argument("--cy", type=float, default=560)
ap.add_argument("--half-width", type=float, default=18, help="half of the widest arch layer (indigo backing)")
ap.add_argument("--top", type=int, default=12)
a = ap.parse_args()

im = Image.open(a.pose).convert("RGBA")
print("pose png", im.size)
im = im.resize((int(round(a.pose_w)), int(round(a.pose_h))), Image.LANCZOS)
from PIL import ImageFilter
mask = Image.fromarray(((np.asarray(im)[..., 3] > 40) * 255).astype(np.uint8))
al = np.asarray(mask) > 0
edge = al & ~(np.asarray(mask.filter(ImageFilter.MinFilter(3))) > 0)  # outline only: nearest opaque px from outside is always on it
ys, xs = np.nonzero(al)
x0, y0 = a.cx - a.pose_w / 2, a.cy - a.pose_h / 2
pts = np.stack([xs + x0, ys + y0], 1)               # full silhouette (bbox / extremes only)
eys, exs = np.nonzero(edge)
epts = np.stack([exs + x0, eys + y0], 1)[::2]       # outline in 1920 coords (subsampled)
print("silhouette bbox x %.0f-%.0f  y %.0f-%.0f" % (pts[:, 0].min(), pts[:, 0].max(), pts[:, 1].min(), pts[:, 1].max()))
for name, sel in (("left hand", pts[:, 0].argmin()), ("right hand", pts[:, 0].argmax()), ("top", pts[:, 1].argmin())):
    print(f"  {name:10s} extreme at ({pts[sel, 0]:.0f}, {pts[sel, 1]:.0f})")
# only the upper body can collide with an arch that stays above y≈700
up = epts[epts[:, 1] < 760]
print("outline points used:", len(up))

T = np.linspace(0, 1, 300)[:, None]


def curve(hx, footY, apexY, k1, ky, k2):
    P0 = np.array([a.cx - hx, footY]); P1 = np.array([a.cx - hx * k1, footY - (footY - apexY) * ky])
    P2 = np.array([a.cx - hx * k2, apexY]); P3 = np.array([a.cx, apexY])
    L = (1 - T) ** 3 * P0 + 3 * (1 - T) ** 2 * T * P1 + 3 * (1 - T) * T ** 2 * P2 + T ** 3 * P3
    R = L.copy(); R[:, 0] = 2 * a.cx - R[:, 0]
    return np.vstack([L, R])


def clearance(c):
    ix = np.round(c[:, 0] - x0).astype(int); iy = np.round(c[:, 1] - y0).astype(int)
    ok = (ix >= 0) & (ix < al.shape[1]) & (iy >= 0) & (iy < al.shape[0])
    if al[iy[ok], ix[ok]].any():
        return -999.0                                  # centre line passes through her
    best = 1e9
    for i in range(0, len(c), 150):
        d = np.hypot(up[None, :, 0] - c[i:i + 150, None, 0], up[None, :, 1] - c[i:i + 150, None, 1]).min()
        best = min(best, d)
    return best - a.half_width


res = []
# v2 grid: footY/k1 barely matter (binding point is up top); push apexY / k2 past the old grid edge
for hx, footY, apexY, k1, ky, k2 in itertools.product(
        (930,), (1040,), (28, 34, 40, 46, 52), (0.55, 0.7), (0.8, 0.9, 1.0), (0.62, 0.7, 0.78, 0.86)):
    c = curve(hx, footY, apexY, k1, ky, k2)
    res.append((clearance(c), hx, footY, apexY, k1, ky, k2))
res.sort(reverse=True)
print("--- current v4 arch (hx 910, foot 1010, apex 70, k1 .55, ky .55, k2 .18): clearance %.0f px"
      % clearance(curve(910, 1010, 70, 0.55, 0.55, 0.18)))
print("--- best  clearance  hx  footY apexY  k1   ky   k2")
for r in res[: a.top]:
    print("  %6.0f px  %4d  %5d  %4d  %.2f  %.2f  %.2f" % r)


def binding(c):
    d = np.hypot(up[None, :, 0] - c[:, None, 0], up[None, :, 1] - c[:, None, 1])
    i, j = np.unravel_index(d.argmin(), d.shape)
    return c[i], up[j]


for r in res[:3]:
    cp, sp = binding(curve(*r[1:]))
    print("binding (apex %d k2 %.2f ky %.2f): arch (%.0f, %.0f) <-> pose (%.0f, %.0f)" % (r[3], r[6], r[5], cp[0], cp[1], sp[0], sp[1]))

# v3: the apex/ahoge gap is purely vertical (115 - apexY - half_width), so rank by the ARM gap instead,
# keeping the apex low enough (>= 34) that the glow stays inside the frame.
head = np.abs(up[:, 0] - a.cx) <= 160


def gap(c, P):
    return np.hypot(P[None, :, 0] - c[:, None, 0], P[None, :, 1] - c[:, None, 1]).min() - a.half_width


res3 = []
for hx, apexY, k1, ky, k2 in itertools.product(
        (900, 930, 960), (34, 40, 46), (0.55, 0.7, 0.85), (0.85, 1.0), (0.62, 0.7, 0.78, 0.86)):
    c = curve(hx, 1040, apexY, k1, ky, k2)
    if clearance(c) < 0:
        continue
    res3.append((gap(c, up[~head]), gap(c, up[head]), hx, apexY, k1, ky, k2))
res3.sort(reverse=True)
print("--- ranked by ARM gap (footY 1040)   arm   head    hx  apexY  k1   ky   k2")
for r in res3[: a.top]:
    print("                               %5.0f  %5.0f  %4d  %4d  %.2f  %.2f  %.2f" % r)
c = curve(930, 1040, 40, 0.7, 1.0, 0.7)
print("provisional H.js v5 (930,1040,40,.7,1,.7): arm %.0f  head %.0f" % (gap(c, up[~head]), gap(c, up[head])))
cp, sp = binding(np.vstack([c]))
for r in res3[:2]:
    cc = curve(r[2], 1040, *r[3:])
    d = np.hypot(up[~head][None, :, 0] - cc[:, None, 0], up[~head][None, :, 1] - cc[:, None, 1])
    i, j = np.unravel_index(d.argmin(), d.shape)
    print("arm binding: arch (%.0f, %.0f) <-> pose (%.0f, %.0f)" % (cc[i, 0], cc[i, 1], up[~head][j, 0], up[~head][j, 1]))
