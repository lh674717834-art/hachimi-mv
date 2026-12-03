// F 坠落 | F.arch → F.crash (bars 63-86) | palette night → panic at F.quota50 | FX → POSTER → UI
// Shot 1  F.arch → F.flip      Riff reprise: B's star array (new layout per bar, one move per beat); E's closing line
//                              arches into ∧; the Quota bar slides in at 100%; pose_02 (silhouette, not ★) lands on
//                              the apex. Red only on star rims and the Quota bar's end, mix ≤ 30% (BRIEF 2.5).
// Shot 2  F.flip → F.quota50   ∧ flips to ∨ on the downbeat (match + flash 0.3); pose_04★ drops with it and bounces
//                              at the vertex (whole-body shake only, BRIEF 2.7). Keyword lines 27 オーバードーズ and
//                              30 毒電波 in frame. Stars scatter and sink; Quota drains 100 → 51.
// Shot 3  F.quota50 → F.accel  palette → panic; she is cut away (so glitch never touches a pose). First full-strength
//                              error card; a second one on lyric 32.
// Shot 4  F.accel → F.roll     one error card per sung line (lyrics 33, 34): slice-in + short glitch.
// Shot 5  F.roll → F.crash     snare roll: the C/E meme copy, verbatim, slams in as error cards until the screen is
//                              full; Quota reaches 0 on F.crash (the cut itself is G's first frame).
// NOTE: edit this file with UTF-8-aware tools only (PowerShell 5 Get-Content without -Encoding UTF8 reads it as GBK).
import { clamp, easeInOutCubic, easeOutBack, easeOutCubic, easeOutExpo, lerp, pulse, rand, shake } from '../engine/util.js';
import { FONT_MONO, FONT_SERIF, W, drawArch, drawBackdrop, drawForegroundChrome, drawPoseSlot } from '../components/visuals.js';
import { drawStarArray, layoutPoint, mixHex } from '../components/stars.js';

const N = 45;
const PATTERNS = ['ring', 'grid', 'diag', 'scatter', 'ring', 'diag', 'grid', 'scatter']; // bars 63..70
const ARCH = { cx: 960, cy: 620, span: 1500, h: 520 };   // ∧ apex y 360, feet y 880; ∨ vertex y 880
export const QUOTA = { x: 72, y: 74, w: 560, h: 24 };
const KEYWORDS = { 27: 'オーバードーズ', 30: '毒電波' };
const KW_Y = 196;
const SMUG_H = 330, PANIC_H = 600;
const RED_MAX = 0.3; // BRIEF 2.5: before F.quota50 red mix ≤ 30%, star rims and Quota end only
const SINK = 36;     // px per beat the stars sink in shot 2
// error cards of shots 3-4 (quota50, lyric 32, 33, 34): stacked rows so no card covers another's text
// (v1 overlapped: FATAL hid the start of QUOTA_EXHAUSTED). Card height ≈ 3.18 × font.
const MAIN = [
  { x: 930, y: 288, font: 50, rot: -0.02 },
  { x: 1030, y: 458, font: 44, rot: 0.025 },
  { x: 890, y: 616, font: 44, rot: -0.03 },
  { x: 1010, y: 772, font: 44, rot: 0.02 },
];
// Colour budget: H.peak must stay the film's most colourful frame (BRIEF 5/H). v1 had every card at full red and
// reached sheet C 0.324 on F.crash-1 (H.peak 0.267). Full-strength red stays on the 4 main cards only (2.5);
// the meme cards of the roll mix their header toward the panel, and the main cards sink as the roll buries them.
// v2 (heat 0.5 on the roll only) still gave flash_check C 0.249 @ f7422 vs H.peak 0.203: the panic backdrop alone
// sits near 0.199. v3: a dark low-chroma veil over backdrop + stars from F.quota50, a desaturated card body, and
// only the first card at full red (BRIEF 2.5 asks for one full-strength card).
// v3 still 0.233 @ f7533: the red headers carry 86% of the colour spread (tools/c_diag.py). v4: thinner header
// (drawErrCard) + heat below → flash_check C 0.170 @ f7533.
const ROLL_HEAT = 0.3, BURY = 0.55;
const MAIN_HEAT = [1, 0.6, 0.6, 0.6];
const CARD_PANEL = '#291435';            // panic.panel #381347 mixed 50% toward #1A1522
const PANIC_VEIL = 'rgba(20,10,28,0.35)';
const ROLL_ORDER = Array.from({ length: 16 }, (_, i) => i).sort((a, b) => rand(5501, a) - rand(5501, b));

function easeOutBounce(x) {
  const n1 = 7.5625, d1 = 2.75;
  x = clamp(x);
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + 0.75; }
  if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + 0.9375; }
  x -= 2.625 / d1; return n1 * x * x + 0.984375;
}

function phase(S) {
  const { tl, t } = S, c = (id) => tl.cue(id);
  const seg = (a, b) => ({ b: S.bs(a), k: clamp((t - c(a)) / (c(b) - c(a))) });
  if (t < c('F.flip')) return { shot: 1, ...seg('F.arch', 'F.flip') };
  if (t < c('F.quota50')) return { shot: 2, ...seg('F.flip', 'F.quota50') };
  if (t < c('F.accel')) return { shot: 3, ...seg('F.quota50', 'F.accel') };
  if (t < c('F.roll')) return { shot: 4, ...seg('F.accel', 'F.roll') };
  return { shot: 5, ...seg('F.roll', 'F.crash') };
}

// ---------------------------------------------------------------- Quota (exported for G's debris)
function steppedK(bb, nb, step) {
  if (nb <= 0) return 1;
  const q = Math.floor(bb / step);
  return clamp(((q + easeOutCubic(clamp((bb - q * step) / (step * 0.4)))) * step) / nb);
}

/** Quota % at t: 100 until F.flip, drains in beat steps, crosses 50 exactly on F.quota50, 0 on F.crash. */
export function quotaAt(tl, t) {
  const c = (id) => tl.cue(id), f = 1 / tl.FPS;
  // [time, value at time, step in beats for the segment that ends here (0 = hold)]
  const K = [[c('F.flip'), 100, 1], [c('F.quota50') - f, 51, 1], [c('F.quota50'), 49, 0],
    [c('F.accel'), 31, 0.5], [c('F.roll'), 14, 0.5], [c('F.crash'), 0, 0.25]];
  if (t <= K[0][0]) return 100;
  for (let i = 1; i < K.length; i++) {
    if (t >= K[i][0]) continue;
    const [ta, va] = K[i - 1], [tb, vb, st] = K[i];
    if (st === 0) return va;
    return lerp(va, vb, steppedK((t - ta) / tl.BEAT, (tb - ta) / tl.BEAT, st));
  }
  return 0;
}

export function drawQuota(ctx, pal, copy, v, { appear = [1, 1], redK = 0, jolt = [0, 0] } = {}) {
  const q = copy.quota;
  if (!q || !q.label || !q.format) throw new Error('[F] copy_script.json needs quota.label and quota.format');
  const { x, y, w, h } = QUOTA;
  const n = Math.max(0, Math.ceil(v - 1e-6));
  const slide = (a) => (1 - a) * -(x + w + 40);
  if (appear[0] > 0) {
    ctx.save();
    ctx.translate(slide(appear[0]) + jolt[0], jolt[1]);
    ctx.globalAlpha = clamp(appear[0] * 3);
    ctx.font = `700 26px ${FONT_MONO}`;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left'; ctx.fillStyle = pal.sub;
    ctx.fillText(q.label, x, y - 14);
    ctx.textAlign = 'right'; ctx.fillStyle = n < 50 ? pal.err : pal.text;
    ctx.fillText(q.format.replace('{p}', String(n)), x + w, y - 14);
    ctx.restore();
  }
  if (appear[1] > 0) {
    const a = clamp(appear[1] * 3);
    ctx.save();
    ctx.translate(slide(appear[1]) + jolt[0], jolt[1]);
    ctx.globalAlpha = a;
    ctx.fillStyle = pal.panel;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
    ctx.globalAlpha = a * 0.7; ctx.strokeStyle = pal.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.globalAlpha = a;
    const fw = w * clamp(v / 100) - 6;
    if (fw > 1) {
      const g = ctx.createLinearGradient(x + 3, 0, x + 3 + fw, 0);
      g.addColorStop(0, pal.cyan); g.addColorStop(0.62, pal.accent); g.addColorStop(1, mixHex(pal.accent, pal.err, redK));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(x + 3, y + 3, fw, h - 6, Math.min((h - 6) / 2, fw / 2)); ctx.fill();
    }
    ctx.globalAlpha = a * 0.5; ctx.strokeStyle = pal.bg; ctx.lineWidth = 2;
    for (let i = 1; i < 10; i++) {
      const tx = x + (w * i) / 10;
      ctx.beginPath(); ctx.moveTo(tx, y + 4); ctx.lineTo(tx, y + h - 4); ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- error card (system: mono, err) — icon only, copy text only
export function drawErrCard(ctx, pal, text, { x, y, font = 44, rot = 0, scale = 1, alpha = 1, slice = 1, seed = 0, heat = 1 }) {
  if (alpha <= 0.01 || scale <= 0.01) return;
  ctx.save();
  ctx.font = `700 ${font}px ${FONT_MONO}`;
  const tw = ctx.measureText(text).width;
  // header 0.78 × font (v3 1.15): tools/c_diag showed the red headers are 7-12% of the frame but 86% of flash_check C
  const w = tw + font * 2.2, hh = font * 0.78, bh = font * 2.4, h = hh + bh;
  const red = heat >= 1 ? pal.err : mixHex(pal.panel, pal.err, heat);
  const body = () => {
    ctx.fillStyle = pal.panel;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 14); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = red; ctx.fillRect(-w / 2, -h / 2, w, hh);
    ctx.restore();
    ctx.strokeStyle = red; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 14); ctx.stroke();
    const ix = -w / 2 + hh * 0.6, iy = -h / 2 + hh / 2, ir = hh * 0.3; // ✕ badge
    ctx.fillStyle = pal.text; ctx.beginPath(); ctx.arc(ix, iy, ir, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = red; ctx.lineWidth = ir * 0.36; ctx.lineCap = 'round';
    const d = ir * 0.45;
    ctx.beginPath(); ctx.moveTo(ix - d, iy - d); ctx.lineTo(ix + d, iy + d); ctx.moveTo(ix + d, iy - d); ctx.lineTo(ix - d, iy + d); ctx.stroke();
    ctx.fillStyle = pal.panel; ctx.globalAlpha *= 0.55; // window dots
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(w / 2 - hh * (0.5 + i * 0.5), iy, hh * 0.12, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha /= 0.55;
    ctx.fillStyle = pal.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${font}px ${FONT_MONO}`;
    ctx.fillText(text, 0, -h / 2 + hh + bh / 2);
  };
  ctx.globalAlpha = alpha;
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  if (slice >= 1) body();
  else { // slice-in: horizontal strips slide in from alternating sides
    const n = 6, k = easeOutExpo(slice);
    for (let s = 0; s < n; s++) {
      ctx.save();
      ctx.translate((s % 2 ? 1 : -1) * (1 - k) * (420 + rand(seed, s) * 240), 0);
      ctx.beginPath(); ctx.rect(-w / 2 - 8, -h / 2 + (s * h) / n, w + 16, h / n + 0.5); ctx.clip();
      body();
      ctx.restore();
    }
  }
  ctx.restore();
}

function mainCards(S) {
  const { tl, copy } = S, E = copy.errors;
  if (!Array.isArray(E) || E.length < 4) throw new Error('[F] copy_script.json errors needs 4 lines');
  const ev = [
    { t: tl.cue('F.quota50'), text: E[3] }, // WARNING — first full-strength card
    { t: tl.lyric(32).t, text: E[2] },
    { t: tl.lyric(33).t, text: E[1] },      // F.accel: one card per sung line
    { t: tl.lyric(34).t, text: E[0] },
  ];
  for (let i = 1; i < ev.length; i++) if (!(ev[i].t > ev[i - 1].t && ev[i].t < tl.cue('F.roll'))) throw new Error('[F] error-card lyric times out of order');
  return ev;
}

function rollHits(S) {
  const { tl } = S, a = tl.cue('F.roll'), b = tl.cue('F.crash');
  const hs = tl.hitsIn('snare', a - 1e-6, b).map((h) => h.t);
  if (hs.length >= 8) return hs;
  // detect_hits caught too few strokes inside the roll: use the roll's own sixteenth grid (cue note: SSSS)
  return Array.from({ length: 16 }, (_, i) => a + (i * (b - a)) / 16);
}

/** C/E meme copy, verbatim (danmaku 6-7 are H/I lines, not memes). */
function memes(copy) {
  const d = copy.danmaku, c = copy.chat && copy.chat.capsules;
  if (!Array.isArray(d) || !Array.isArray(c)) throw new Error('[F] copy_script.json needs danmaku and chat.capsules');
  return [...new Set([...d.slice(0, 6), ...c])];
}

// ---------------------------------------------------------------- stars, arch, her, keyword lines
const linePt = (i) => [lerp(250, W - 250, i / (N - 1)), ARCH.cy];
const add = (p, dx, dy) => [p[0] + dx, p[1] + dy];
const scat = (bar, i) => layoutPoint('scatter', i, N, 40 + bar);
const apexY = (bend, hk = 1) => ARCH.cy - ARCH.h * hk * bend * 0.5;

function drawStars(ctx, S, P, pal, kick, hat) {
  const { tl, t } = S;
  const bf = Math.floor(S.bGlobal);
  const rot = ((bf + easeOutBack(clamp((S.bGlobal - bf) / 0.5))) * Math.PI) / 4;
  let posAt, r, crack, red, alpha = 1;
  if (P.shot === 1) {
    const bar = clamp(Math.floor(P.b / 4), 0, 7), inBar = P.b - bar * 4;
    const mix = bar === 0 ? easeOutExpo(clamp((P.b - 0.5) / 1.5)) : easeOutBack(clamp(inBar / 0.75), 1.4);
    posAt = (i) => {
      const a = bar === 0 ? linePt(i) : layoutPoint(PATTERNS[bar - 1], i, N, bar - 1);
      const b = layoutPoint(PATTERNS[bar], i, N, bar);
      return [lerp(a[0], b[0], mix), lerp(a[1], b[1], mix)];
    };
    r = 30 * (1 + 0.25 * kick) * easeOutBack(clamp(P.b));
    crack = 0.55 * clamp((P.k - 0.25) / 0.75);
    red = RED_MAX * easeInOutCubic(P.k);
  } else if (P.shot === 2) {
    const bar = clamp(Math.floor(P.b / 4), 0, 7), inBar = P.b - bar * 4;
    const mix = easeOutBack(clamp(inBar / 0.6), 1.3);
    posAt = (i) => {
      const a = bar === 0 ? layoutPoint(PATTERNS[7], i, N, 7) : add(scat(bar - 1, i), 0, SINK * 4);
      const b = scat(bar, i);
      return [lerp(a[0], b[0], mix), lerp(a[1], b[1], mix) + SINK * inBar];
    };
    r = 27 * (1 + 0.2 * kick); crack = lerp(0.55, 1, P.k); red = RED_MAX; alpha = 0.85;
  } else {
    const q = tl.cue('F.quota50'), db = (t - q) / tl.BEAT, span = (tl.cue('F.crash') - q) / tl.BEAT;
    posAt = (i) => add(scat(7, i), 0, SINK * 4 + 12 * db * (0.6 + rand(4401, i) * 0.8));
    r = 22; crack = 1; red = 0; alpha = lerp(0.55, 0.15, clamp(db / span));
  }
  if (r <= 0.3) return;
  if (red > 0) drawStarArray(ctx, { pal, n: N, posAt, r: r * 1.22, rot, redness: red, alpha: alpha * 0.9 * clamp((red / RED_MAX) * 1.5) });
  drawStarArray(ctx, { pal, n: N, posAt, r, rot, sparkle: P.shot <= 2 ? hat : 0, sparkSeed: Math.floor(S.bGlobal * 2), crack, alpha });
}

function archBend(tl, tt) {
  const tF = tl.cue('F.flip');
  if (tt < tF) return easeOutBack(clamp((tt - tl.cue('F.arch')) / tl.BEAT / 2), 1.6); // E's line → ∧
  return lerp(1, -1, easeOutBack(clamp((tt - tF) / tl.BEAT / 0.5), 1.4));             // ∧ → ∨ (match)
}

function drawArchF(ctx, S, P, pal, kick) {
  const { tl, t } = S, hk = 1 + 0.02 * kick;
  if (P.shot <= 2) {
    const draw = (tt, a) => {
      const bend = archBend(tl, tt);
      drawArch(ctx, ARCH.cx, ARCH.cy, ARCH.span, ARCH.h * hk, bend, { stroke: pal.accent, width: 16, glow: pal.accent2, alpha: 0.95 * a });
      drawArch(ctx, ARCH.cx, ARCH.cy, ARCH.span, ARCH.h * hk, bend, { stroke: pal.cyan, width: 4, alpha: 0.85 * a });
    };
    if ((P.shot === 1 && P.b < 2.2) || (P.shot === 2 && P.b < 0.8)) S.ghost(draw); else draw(t, 1);
    return;
  }
  const q = tl.cue('F.quota50'), db = (t - q) / tl.BEAT, span = (tl.cue('F.crash') - q) / tl.BEAT;
  const sk = shake(db, 10 * pulse(db, 2), 21);
  drawArch(ctx, ARCH.cx + sk[0], ARCH.cy + sk[1], ARCH.span, ARCH.h, -1, { stroke: pal.line, width: 10, alpha: lerp(0.5, 0.22, clamp(db / span)) });
}

function drawHer(ctx, S, P, pal, kick) {
  const { tl, t } = S, B = tl.BEAT;
  if (P.shot === 1) {
    if (P.b < 1.9) return;
    const draw = (tt, a) => {
      const bb = (tt - tl.cue('F.arch')) / B;
      if (bb < 1.9) return;
      const land = easeOutBack(clamp((bb - 2) / 1), 1.8);
      const yS = apexY(1, 1 + 0.02 * kick) - SMUG_H / 2 + 14;
      drawPoseSlot(ctx, 'pose_02_smug', ARCH.cx, lerp(-SMUG_H, yS, land) - 5 * kick, SMUG_H,
        { pal, silhouette: true, alpha: a * clamp((bb - 1.9) * 6), rot: Math.sin((bb * Math.PI) / 2) * 0.03 * clamp(bb - 3) });
    };
    if (P.b < 3.3) S.ghost(draw); else draw(t, 1);
    return;
  }
  if (P.shot !== 2) return; // cut away on F.quota50
  const tF = tl.cue('F.flip'), tQ = tl.cue('F.quota50');
  const draw = (tt, a) => {
    const bb = (tt - tF) / B;
    if (bb < 0) return;
    const f = easeOutBounce(clamp(bb / 1.25));
    // starts inside the frame (v1 began at the apex and cut her head off on F.flip), head 20 px below the top
    const y0 = (PANIC_H * 0.75) / 2 + 20, y1 = ARCH.cy + ARCH.h / 2 - PANIC_H / 2 + 24;
    const sinkK = clamp((tt - tF) / (tQ - tF));
    const impact = bb < 0.455 ? 0 : 14 * pulse(bb - 0.455, 1.2); // first contact of the bounce
    const sk = shake(bb, impact + 1.5 + 3 * sinkK, 71);           // whole-body shake only
    drawPoseSlot(ctx, 'pose_04_panic', ARCH.cx + sk[0], lerp(y0, y1, f) + 24 * sinkK + sk[1], PANIC_H,
      { pal, alpha: a, scale: lerp(0.75, 1, easeOutCubic(clamp(bb / 1.25))) * (1 + 0.015 * kick), rot: 0.02 * Math.sin(bb * Math.PI) * clamp(bb - 1) });
  };
  if (P.b < 1.5) S.ghost(draw); else draw(t, 1);
}

/** Keyword lyric as in-frame type, one character per sixteenth; the keyword itself is the big part. */
function drawKeywordLine(ctx, S, pal, li) {
  const { tl, t } = S, B = tl.BEAT;
  const L = tl.lyric(li), kw = KEYWORDS[li];
  const end = Math.min(L.end, tl.cue('F.quota50'));
  if (t < L.t - 4 / tl.FPS || t >= end) return;
  const chars = [...L.jp];
  const ks = [...L.jp.slice(0, L.jp.indexOf(kw))].length;
  if (L.jp.indexOf(kw) < 0) throw new Error(`[F] keyword "${kw}" not in lyric #${li}`);
  const isK = (j) => j >= ks && j < ks + [...kw].length;
  const fN = `800 60px ${FONT_SERIF}`, fK = `900 124px ${FONT_SERIF}`;
  const widths = chars.map((ch, j) => { ctx.font = isK(j) ? fK : fN; return ctx.measureText(ch).width; });
  const total = widths.reduce((s, w) => s + w, 0);
  const out = easeOutCubic(clamp((t - (end - B)) / B));
  const draw = (tt, a) => {
    let x = 960 - total / 2;
    chars.forEach((ch, j) => {
      const k = clamp(((tt - L.t) / B - j * 0.25) / 0.5);
      if (k > 0) {
        const big = isK(j), s = lerp(2.2, 1, easeOutBack(k, 2.2));
        ctx.save();
        ctx.globalAlpha = a * clamp(k * 4) * (1 - out);
        ctx.translate(x + widths[j] / 2, KW_Y + (big ? 0 : -8) - out * 60);
        ctx.scale(s, s);
        ctx.font = big ? fK : fN;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = big ? 12 : 8;
        ctx.strokeStyle = pal.bg;
        ctx.strokeText(ch, 0, 0);
        ctx.shadowColor = big ? pal.hot : pal.cyan; ctx.shadowBlur = 24;
        ctx.fillStyle = big ? pal.text : pal.accent2;
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      }
      x += widths[j];
    });
  };
  if ((t - L.t) / B < (chars.length - 1) * 0.25 + 0.6) S.ghost(draw); else draw(t, 1);
}

function drawCards(ctx, S, P, pal) {
  if (P.shot < 3) return;
  const { tl, t } = S, B = tl.BEAT;
  const bury = P.shot === 5 ? lerp(1, BURY, easeInOutCubic(P.k)) : 1;
  pal = { ...pal, panel: CARD_PANEL };
  mainCards(S).forEach((ev, j) => {
    if (t < ev.t) return;
    const L = MAIN[j];
    const draw = (tt, a) => {
      const kk = (tt - ev.t) / B;
      if (kk < 0) return;
      const sk = shake(kk, 7 * pulse(kk, 2.5) + 1.2, 90 + j);
      drawErrCard(ctx, pal, ev.text, { x: L.x + sk[0], y: L.y + sk[1], font: L.font, rot: L.rot,
        scale: lerp(1.4, 1, easeOutBack(clamp(kk / 0.5), 1.8)), slice: clamp(kk / 0.54), seed: 300 + j, alpha: a * bury, heat: MAIN_HEAT[j] });
    };
    if ((t - ev.t) / B < 0.6) S.ghost(draw); else draw(t, 1);
  });
  if (P.shot !== 5) return;
  const M = memes(S.copy);
  rollHits(S).forEach((ht, m) => {
    if (t < ht) return;
    const cell = ROLL_ORDER[m % 16], c = cell % 4, r = Math.floor(cell / 4);
    const x = 270 + c * 460 + (rand(5502, m) - 0.5) * 120, y = 190 + r * 205 + (rand(5503, m) - 0.5) * 70;
    const draw = (tt, a) => {
      const kk = (tt - ht) / B;
      if (kk < 0) return;
      drawErrCard(ctx, pal, M[m % M.length], { x, y, font: 30, rot: (rand(5504, m) - 0.5) * 0.16,
        scale: lerp(1.5, 1, easeOutBack(clamp(kk / 0.3), 1.6)), slice: clamp(kk / 0.3), seed: 600 + m, alpha: a, heat: ROLL_HEAT });
    };
    if ((t - ht) / B < 0.4) S.ghost(draw); else draw(t, 1);
  });
}

// ---------------------------------------------------------------- scene
export default {
  palette: 'night',
  // E closes on a horizontal line; the star mask opens on F.arch and the line arches into ∧
  enter: { type: 'star', beats: 1, align: 'end', hit: { zoom: 0.06, shake: 6 } },
  keyword: (li) => li === 27 || li === 30,

  fx(S, fx) {
    const { tl, t } = S, B = tl.BEAT;
    const P = phase(S);
    if ((P.shot === 1 && P.b >= 1.9) || P.shot === 2) fx.face = true; // a pose is on screen: no glitch / RGB split
    if (P.shot >= 3) fx.tint = S.palette('panic').bloomTint;
    const bump = (t0, zoom, sh, flash, seed) => {
      const db = (t - t0) / B;
      if (db < 0 || db > 4) return;
      const p = pulse(db, 3);
      fx.zoom += zoom * p;
      const sk = shake(db, sh * p, seed);
      fx.shake = [fx.shake[0] + sk[0], fx.shake[1] + sk[1]];
      if (flash) fx.flash = Math.max(fx.flash, flash * pulse(db, 2.2)); // ≥ 6-frame decay (§7)
    };
    bump(tl.cue('F.flip'), 0.08, 10, 0.3, 11); // bar 71's only flash
    for (const li of [27, 30]) { // keyword landing: zoom only (bar 71 already has its flash)
      const L = tl.lyric(li);
      const ks = [...L.jp.slice(0, L.jp.indexOf(KEYWORDS[li]))].length;
      const d = (t - L.t) / B - ks * 0.25 - 0.5;
      if (d >= 0 && d < 3) fx.zoom += 0.035 * pulse(d, 3);
    }
    if (P.shot < 3) return;
    // glitch window F.quota50–F.crash only (BRIEF 2.7); 0.15-0.25 s bursts
    const glitch = (t0, amp, dur) => {
      const db = (t - t0) / B;
      if (db >= 0 && db < dur) fx.glitch = Math.max(fx.glitch, amp * pulse(db, 4 / dur));
    };
    const split = (t0) => { const db = (t - t0) / B; if (db >= 0 && db < 3 / (tl.FPS * B)) fx.rgbSplit = Math.max(fx.rgbSplit, 5); };
    mainCards(S).forEach((ev, j) => {
      if (j === 0) { bump(ev.t, 0.08, 9, 0.25, 12); glitch(ev.t, 0.8, 0.68); } // bar 79's only flash
      else { bump(ev.t, 0.04, 6, 0, 30 + j); glitch(ev.t, 0.45, 0.6); }
      split(ev.t);
    });
    if (P.shot === 5) {
      fx.glitch = Math.max(fx.glitch, 0.12 * P.k);
      rollHits(S).forEach((ht, m) => { glitch(ht, 0.3, 0.42); bump(ht, 0.015, 3, 0, 50 + m); });
    }
  },

  render(ctx, S) {
    const { tl, t } = S, B = tl.BEAT;
    const P = phase(S);
    const pal = P.shot >= 3 ? S.palette('panic') : S.pal;
    const kick = S.hit('kick', 0.5), hat = S.hit('hat', 0.4);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, 1920, 1080);
    drawBackdrop(ctx, pal, { b: S.bGlobal, pools: P.shot >= 3 ? 0.2 : 0.24 });
    drawStars(ctx, S, P, pal, kick, hat);
    drawArchF(ctx, S, P, pal, kick);
    if (P.shot >= 3) { ctx.fillStyle = PANIC_VEIL; ctx.fillRect(0, 0, 1920, 1080); } // colour budget, see ROLL_HEAT
    drawHer(ctx, S, P, pal, kick);
    for (const li of [27, 30]) drawKeywordLine(ctx, S, pal, li);
    drawCards(ctx, S, P, pal);
    drawForegroundChrome(ctx, pal, S.bGlobal, { high: hat });

    let appear = [1, 1], redK = 1, jolt = [0, 0];
    if (P.shot === 1) {
      const st = 3 / (tl.FPS * B); // label → bar stagger: 3 frames
      appear = [0, st].map((o) => easeOutBack(clamp((P.b - 1 - o) / 0.75), 1.5));
      redK = RED_MAX * easeInOutCubic(P.k);
    } else if (P.shot === 2) {
      redK = RED_MAX;
    } else {
      mainCards(S).forEach((ev, j) => {
        const db = (t - ev.t) / B;
        if (db < 0 || db > 3) return;
        const sk = shake(db, 8 * pulse(db, 3), 60 + j);
        jolt = [jolt[0] + sk[0], jolt[1] + sk[1]];
      });
    }
    drawQuota(ctx, pal, S.copy, quotaAt(tl, t), { appear, redK, jolt });
  },
};
