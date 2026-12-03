// B 品牌 | B.riff (= A.descend) → C.verse (bars 10-18) | palette day | FX / POSTER
// Frame A.descend: grey star match-cuts into a coloured halo (first colour in the film), pose_01_wink★
// lands elastically, flash ≤ 0.35. HACHIMI.exe slams in one letter per eighth (bars 10-11, once).
// Bars 12-17: star array + colour blocks, one move per beat, new composition per bar, one ∧ preview.
// B.fill: everything converges into the chat-window frame (match into C).
import { clamp, easeInCubic, easeInOutCubic, easeOutBack, easeOutElastic, easeOutExpo, lerp, rand } from '../engine/util.js';
import { FONT_SERIF, drawArch, drawBackdrop, drawForegroundChrome, drawPoseSlot, paletteColors } from '../components/visuals.js';
import { drawStarArray, layoutPoint, perimeterPoint } from '../components/stars.js';
import { HALO, STAR_R_END, WIN } from './A.js';
import { drawStar4 } from '../components/visuals.js';

const N = 45;
const PATTERNS = ['grid', 'ring', 'arch', 'diag', 'scatter', 'grid']; // bars 12..17; 'arch' = the single ∧ preview
const POSE_H = 700, POSE_Y = 470;

function drawBlocks(ctx, pal, b) {
  const cols = paletteColors(pal);
  const bar = Math.floor(b / 4);
  const k = easeOutBack(clamp((b - bar * 4) / 0.5));
  const at = (bi, j) => ({
    x: 200 + rand(500 + bi, j) * 1520, y: 140 + rand(600 + bi, j) * 800,
    w: 260 + rand(700 + bi, j) * 420, h: 140 + rand(800 + bi, j) * 300, r: (rand(900 + bi, j) - 0.5) * 0.6,
  });
  ctx.save();
  for (let j = 0; j < 3; j++) {
    const A = at(bar - 1, j), B = at(bar, j);
    const x = lerp(A.x, B.x, k), y = lerp(A.y, B.y, k), w = lerp(A.w, B.w, k), h = lerp(A.h, B.h, k);
    const rot = lerp(A.r, B.r, k) + Math.floor(b) * 0.04;
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = cols[(j + bar) % cols.length];
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.setTransform(ctx.getTransform().a, 0, 0, ctx.getTransform().d, 0, 0); // back to scale-only
  }
  ctx.restore();
}

export default {
  palette: 'day',
  enter: { type: 'cut', beats: 0, align: 'start', hit: { zoom: 0.06, shake: 7, flash: 0.32 } },

  fx(S, fx) {
    if (S.b < 9) fx.face = true; // pose on screen
  },

  render(ctx, S) {
    const { tl, pal, copy, t } = S;
    const BEAT = tl.BEAT;
    const tFill = tl.cue('B.fill');
    const b = S.bs('A.descend');
    const bar = Math.floor(b / 4); // 0 = bar 10
    const kick = S.hit('kick', 0.5), hat = S.hit('hat', 0.4);
    const cols = paletteColors(pal);

    drawBackdrop(ctx, pal, { b: S.bGlobal, pools: 0.26 });
    drawBlocks(ctx, pal, b);

    // ---- halo + pose_01★ (bars 10-11), folding away on bar 12
    const exitK = easeInCubic(clamp((b - 8) / 1));
    if (b < 9) {
      // match cut: the grey star (same place, same size) is now coloured and opens into the halo ring
      const open = easeOutExpo(clamp(b));
      const haloR = lerp(STAR_R_END, 360, open) * (1 - exitK) * (1 + 0.03 * kick);
      if (open < 1) {
        const sg = ctx.createLinearGradient(HALO.x - STAR_R_END, HALO.y - STAR_R_END, HALO.x + STAR_R_END, HALO.y + STAR_R_END);
        sg.addColorStop(0, pal.cyan); sg.addColorStop(0.5, pal.accent); sg.addColorStop(1, pal.hot);
        ctx.globalAlpha = 1 - open;
        drawStar4(ctx, HALO.x, HALO.y, STAR_R_END * (1 + open * 2.6), Math.PI * 0.5 + open * 0.8, sg, pal.accent2);
      }
      const disc = ctx.createRadialGradient(HALO.x, HALO.y, haloR * 0.1, HALO.x, HALO.y, haloR);
      disc.addColorStop(0, pal.panel); disc.addColorStop(0.7, pal.accent2); disc.addColorStop(1, pal.cyan);
      ctx.globalAlpha = 0.42 * (1 - exitK);
      ctx.fillStyle = disc;
      ctx.beginPath(); ctx.arc(HALO.x, HALO.y, haloR, 0, Math.PI * 2); ctx.fill();
      const ring = ctx.createLinearGradient(HALO.x - haloR, HALO.y - haloR, HALO.x + haloR, HALO.y + haloR);
      ring.addColorStop(0, pal.cyan); ring.addColorStop(0.5, pal.accent); ring.addColorStop(1, pal.hot);
      ctx.globalAlpha = 1 - exitK;
      ctx.strokeStyle = ring; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(HALO.x, HALO.y, haloR, 0, Math.PI * 2); ctx.stroke();

      const drawPose = (tt, a) => {
        const bb = (tt - tl.cue('A.descend')) / BEAT;
        if (bb < 0) return;
        const land = easeOutElastic(clamp(bb / 2), 2.0, 5.5); // grows out of the halo centre, never leaves frame
        const ex = easeInCubic(clamp((bb - 8) / 1));
        const sway = Math.sin(bb * Math.PI * 0.5) * 0.015 * (1 - ex) * clamp(bb - 2);
        drawPoseSlot(ctx, 'pose_01_wink', HALO.x, lerp(HALO.y, POSE_Y, land), POSE_H,
          { pal, alpha: a * clamp(bb * 6 + 0.3), scale: lerp(0.4, 1, land) * (1 - ex) * (1 + 0.02 * kick), rot: sway });
      };
      if (b < 1.5 || b > 7.5) S.ghost(drawPose); else drawPose(t, 1);

      // HACHIMI.exe — one letter per eighth, once
      const word = [...copy.brand];
      ctx.font = `900 118px ${FONT_SERIF}`;
      const widths = word.map((c) => ctx.measureText(c).width);
      const total = widths.reduce((s, w) => s + w, 0) + (word.length - 1) * 6;
      let x = 960 - total / 2;
      const out = easeInCubic(clamp((b - 7) / 1));
      word.forEach((ch, j) => {
        const drawLetter = (tt, a) => {
          const k = clamp(((tt - tl.cue('A.descend')) / BEAT - j * 0.5) / 0.5);
          if (k <= 0) return;
          const s = lerp(2.4, 1, easeOutBack(k));
          ctx.save();
          ctx.globalAlpha = a * clamp(k * 4) * (1 - out);
          ctx.translate(x + widths[j] / 2, 1000 + out * 120);
          ctx.scale(s, s);
          ctx.fillStyle = cols[j % cols.length];
          ctx.strokeStyle = pal.panel; ctx.lineWidth = 6;
          ctx.textAlign = 'center';
          ctx.font = `900 118px ${FONT_SERIF}`;
          ctx.strokeText(ch, 0, 0); ctx.fillText(ch, 0, 0);
          ctx.restore();
        };
        const k = b - j * 0.5;
        if (k > -0.1 && k < 0.6) S.ghost(drawLetter); else drawLetter(t, 1);
        x += widths[j] + 6;
      });
    }

    // ---- star array (bars 12-17) → B.fill collapse into the chat-window frame (bar 18)
    if (b >= 8) {
      const pi = clamp(bar - 2, 0, PATTERNS.length - 1);
      const first = bar - 2 < 1;
      const mixK = first ? easeOutExpo(clamp(b - 8)) : easeOutBack(clamp(b - bar * 4));
      const collapse = easeInOutCubic(clamp((t - tFill) / (4 * BEAT)));
      const appear = easeOutBack(clamp(b - 8));
      const posAt = (i) => {
        const from = first ? [HALO.x, HALO.y] : layoutPoint(PATTERNS[pi - 1], i, N, pi - 1);
        const to = layoutPoint(PATTERNS[pi], i, N, pi);
        const p = [lerp(from[0], to[0], mixK), lerp(from[1], to[1], mixK)];
        if (collapse <= 0) return p;
        const q = perimeterPoint(WIN, i / N);
        return [lerp(p[0], q[0], collapse), lerp(p[1], q[1], collapse)];
      };
      const rotStep = Math.floor(b) + easeOutBack(clamp((b % 1) / 0.5));
      if (PATTERNS[pi] === 'arch' && !first) {
        ctx.globalAlpha = 0.5 * mixK * (1 - collapse);
        drawArch(ctx, 960, 555, 1420, 650, 1, { stroke: pal.accent, width: 10, glow: pal.accent2, alpha: 0.5 * mixK });
      }
      drawStarArray(ctx, {
        pal, n: N, posAt, rot: (rotStep * Math.PI) / 4,
        r: 30 * (1 + 0.25 * kick) * lerp(1, 0.45, collapse) * appear,
        sparkle: hat, sparkSeed: Math.floor(S.bGlobal * 2),
      });
      if (collapse > 0) {
        ctx.globalAlpha = collapse;
        ctx.strokeStyle = pal.line; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(WIN.x, WIN.y, WIN.w, WIN.h, WIN.r); ctx.stroke();
      }
    }

    drawForegroundChrome(ctx, pal, S.bGlobal, { high: hat });
  },
};
