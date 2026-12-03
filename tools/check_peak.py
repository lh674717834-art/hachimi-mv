# H.peak ceiling check (BRIEF 5/H: H.peak is the film's highest C and Yc) for any section export.
# Reads flash_check per-frame metrics (64x36; compare only within this tool). The reference is H.peak's own
# value in the H export (out/flash_render_H_f9300-12230_s1.json); re-export H if H.peak ever changes.
# Usage: python tools/check_peak.py out/flash_render_F_....json [--cues F.arch,F.flip,...]
# Exit code 1 when any frame reaches H.peak's C or Yc.
import argparse, json, sys
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('flash_json')
ap.add_argument('--cues', default='', help='comma-separated cue ids: per-segment C / Yc max between them')
ap.add_argument('--ref', default='out/flash_render_H_f9300-12230_s1.json')
a = ap.parse_args()

cues = {c['id']: c['frame'] for c in json.load(open('data/cues.json', encoding='utf-8'))['cues']}
ref = json.load(open(a.ref, encoding='utf-8'))
pk = cues['H.peak'] - ref['firstFrame']
pC, pYc = ref['meanC'][pk], ref['coreY'][pk]

d = json.load(open(a.flash_json, encoding='utf-8'))
f0 = d['firstFrame']
C, Yc = np.array(d['meanC']), np.array(d['coreY'])
print(f"H.peak f{cues['H.peak']}: C {pC:.3f}  Yc {pYc:.3f}   ({a.ref})")
print(f"{a.flash_json}: f{f0}-{f0 + len(C) - 1}  C max {C.max():.3f}@f{f0 + int(C.argmax())}  Yc max {Yc.max():.3f}@f{f0 + int(Yc.argmax())}")
if a.cues:
    ids = [s for s in a.cues.split(',') if s]
    edges = [cues[i] for i in ids] + [f0 + len(C)]
    for i, cid in enumerate(ids):
        lo, hi = max(edges[i] - f0, 0), min(edges[i + 1] - f0, len(C))
        if hi <= lo:
            continue
        c, y = C[lo:hi], Yc[lo:hi]
        print(f"  {cid:12s} f{f0 + lo}-{f0 + hi - 1}  C max {c.max():.3f}@f{f0 + lo + int(c.argmax())}  Yc max {y.max():.3f}@f{f0 + lo + int(y.argmax())}")
# with --cues, only frames from the first cue on are judged (exports usually start a few frames early,
# inside the previous section)
lo = max(cues[a.cues.split(',')[0]] - f0, 0) if a.cues else 0
judged = np.ones(len(C), dtype=bool); judged[:lo] = False
if f0 <= cues['H.peak'] < f0 + len(C):
    judged[cues['H.peak'] - f0] = False  # H.peak is not compared with itself
badC, badY = int((C[judged] >= pC).sum()), int((Yc[judged] >= pYc).sum())
ok = badC == 0 and badY == 0
print(f"judged f{f0 + lo}-{f0 + len(C) - 1}: frames with C >= H.peak: {badC}   Yc >= H.peak: {badY}   {'PASS' if ok else 'FAIL'}")
sys.exit(0 if ok else 1)
