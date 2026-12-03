# H colour-ratchet audit (BRIEF 5/H). Run from repo root after flash_check on out/render_H_f9300-12230_s1.mp4.
# Per-shot C trend from flash_check per-frame metrics (64x36; compare only within this tool)
import json, numpy as np
d = json.load(open('out/flash_render_H_f9300-12230_s1.json', encoding='utf-8'))
f0 = d['firstFrame']
C, Yc, Y = (np.array(d[k]) for k in ('meanC', 'coreY', 'meanY'))
fr = lambda f: f - f0
cues = json.load(open('data/cues.json', encoding='utf-8'))['cues']
F = {c['id']: c['frame'] for c in cues}
shots = [('1 retry', F['H.retry'], F['H.unflip']), ('2 unflip', F['H.unflip'], F['H.starSea']),
         ('3 starSea', F['H.starSea'], F['H.flash1']), ('S1', F['H.flash1'], F['H.flash2']),
         ('S2', F['H.flash2'], F['H.flash3']), ('S3', F['H.flash3'], F['H.flash4']),
         ('S4', F['H.flash4'], F['H.peak'])]
pk = fr(F['H.peak'])
print(f"H.peak f{F['H.peak']}: C {C[pk]:.3f}  Yc {Yc[pk]:.3f}  Y {Y[pk]:.3f}")
print(f"G last f{F['H.retry']-1}: C {C[fr(F['H.retry']-1)]:.3f}")
prev_end = None
for name, a, b in shots:
    c = C[fr(a):fr(b)]
    # trend: rolling 1-beat (22 f) mean, removes kick bumps; count drops > 0.005 between consecutive beats
    k = 22
    sm = np.convolve(c, np.ones(k) / k, mode='valid')
    beats = sm[::k]
    drops = [(int(a + i * k), round(float(beats[i - 1] - beats[i]), 3)) for i in range(1, len(beats)) if beats[i] < beats[i - 1] - 0.005]
    end = float(np.mean(c[-k:]))
    print(f"{name:10s} f{a}-{b-1}  C start {c[:k].mean():.3f} end {end:.3f} max {c.max():.3f}@f{a+int(c.argmax())}  "
          f"Yc max {Yc[fr(a):fr(b)].max():.3f}  drops {len(drops)} {drops[:6]}"
          + ('' if prev_end is None else f"  end>{'prev' if end > prev_end else 'PREV!'}"))
    prev_end = end
solo = C[fr(F['H.flash1']):pk]
print(f"frames before H.peak with C >= peak: {int((C[:pk] >= C[pk]).sum())}; max before peak {C[:pk].max():.3f}@f{f0+int(C[:pk].argmax())}")
print(f"frames before H.peak with Yc >= peak: {int((Yc[:pk] >= Yc[pk]).sum())}")
