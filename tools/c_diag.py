# where does flash_check's C come from in a frame? (Hasler-Suesstrunk at 64x36, same formula)
# Usage: python tools/c_diag.py out/qa_x/<frame>.png [...]
import sys, glob
import numpy as np
from PIL import Image

def C_of(rgb):
    rg = rgb[..., 0] - rgb[..., 1]
    yb = 0.5 * (rgb[..., 0] + rgb[..., 1]) - rgb[..., 2]
    std = np.hypot(rg.std(), yb.std()); mean = 0.3 * np.hypot(rg.mean(), yb.mean())
    return std + mean, std, mean, rg, yb

def classify(p):
    r, g, b = p
    mx, mn = max(p), min(p)
    if mx - mn < 0.12: return 'neutral/dark'
    if r >= b and r - g > 0.25 and r > b + 0.08: return 'red (err)'
    if r > 0.5 and b > 0.4 and r - g > 0.2: return 'pink/magenta'
    if g > 0.55 and b > 0.55 and r < 0.5: return 'cyan'
    if r > 0.6 and g > 0.5 and b < 0.45: return 'gold'
    if b > r and b > g: return 'blue/violet'
    return 'other'

files = [f for a in sys.argv[1:] for f in sorted(glob.glob(a))]
for f in files:
    im = Image.open(f).convert('RGB').resize((64, 36), Image.BOX)
    rgb = np.asarray(im).astype(np.float32) / 255
    C, std, mean, rg, yb = C_of(rgb)
    print(f'\n{f}: C {C:.3f}  (spread {std:.3f} + mean {mean:.3f})  rg mean {rg.mean():+.3f} sd {rg.std():.3f}  yb mean {yb.mean():+.3f} sd {yb.std():.3f}')
    flat = rgb.reshape(-1, 3)
    lab = np.array([classify(p) for p in flat])
    med = np.median(flat, axis=0)
    dv = (rg.reshape(-1) - rg.mean()) ** 2 + (yb.reshape(-1) - yb.mean()) ** 2
    print(f'  median colour {np.round(med * 255).astype(int).tolist()}')
    print(f'  {"class":14s} {"px%":>6s} {"var%":>6s} {"C if → median":>14s}  mean rgb')
    for c in sorted(set(lab), key=lambda c: -dv[lab == c].sum()):
        m = lab == c
        alt = flat.copy(); alt[m] = med
        Ca = C_of(alt.reshape(36, 64, 3))[0]
        print(f'  {c:14s} {100 * m.mean():6.1f} {100 * dv[m].sum() / dv.sum():6.1f} {Ca:14.3f}  {np.round(flat[m].mean(axis=0) * 255).astype(int).tolist()}')
