// Reusable four-point-star array (BRIEF v2 §5 B: shared with the first half of F via redness / crack).
import { clamp, lerp, rand } from '../engine/util.js';
import { W, H, drawStar4, paletteColors } from './visuals.js';

/** Layout patterns in logical px. Every pattern is defined for any n. */
export function layoutPoint(pattern, i, n, seed = 0) {
  const cols = 9, rows = Math.ceil(n / cols);
  const col = i % cols, row = Math.floor(i / cols);
  switch (pattern) {
    case 'grid':
      return [W / 2 + (col - (cols - 1) / 2) * 190, H / 2 + (row - (rows - 1) / 2) * 190];
    case 'diag':
      return [W / 2 + (col - (cols - 1) / 2) * 190 + (row - (rows - 1) / 2) * 95, H / 2 + (row - (rows - 1) / 2) * 175 - (col - (cols - 1) / 2) * 22];
    case 'ring': {
      const inner = Math.floor(n * 0.4);
      if (i < inner) { const a = (i / inner) * Math.PI * 2; return [W / 2 + Math.cos(a) * 270, H / 2 + Math.sin(a) * 230]; }
      const m = n - inner, a = ((i - inner) / m) * Math.PI * 2 + Math.PI / m;
      return [W / 2 + Math.cos(a) * 520, H / 2 + Math.sin(a) * 400];
    }
    case 'arch': { // the ∧ motif
      const k = n > 1 ? i / (n - 1) : 0.5;
      const u = Math.abs(k - 0.5) * 2;
      return [lerp(250, W - 250, k), lerp(230, 880, Math.pow(u, 1.25))];
    }
    case 'scatter':
      return [130 + rand(900 + seed, i) * (W - 260), 130 + rand(901 + seed, i) * (H - 260)];
    default:
      throw new Error(`[stars] unknown pattern "${pattern}"`);
  }
}

/** Point at fraction u (0..1) along a rectangle's perimeter, clockwise from the top-left corner. */
export function perimeterPoint(rect, u) {
  const { x, y, w, h } = rect;
  const L = 2 * (w + h);
  let d = (((u % 1) + 1) % 1) * L;
  if (d < w) return [x + d, y];
  d -= w; if (d < h) return [x + w, y + d];
  d -= h; if (d < w) return [x + w - d, y + h];
  d -= w; return [x, y + h - d];
}

function hex(c) {
  const m = /^#?([0-9a-f]{6})$/i.exec(c);
  if (!m) throw new Error(`[stars] not a #RRGGBB colour: ${c}`);
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
export function mixHex(a, b, k) {
  const A = hex(a), B = hex(b);
  const m = (i) => Math.round(lerp(A[i], B[i], clamp(k)));
  return `rgb(${m(0)},${m(1)},${m(2)})`;
}

/**
 * @param posAt   (i) => [x, y]
 * @param r       base radius (logical px)
 * @param sparkle 0..1 hat envelope; sparkSeed picks which stars flare (changes per hit)
 * @param redness 0..1 tint toward pal.err (F: 0 → 0.3)
 * @param crack   0..1 crack length across each star (F)
 */
export function drawStarArray(ctx, { pal, n, posAt, r, rot = 0, sparkle = 0, sparkSeed = 0, redness = 0, crack = 0, alpha = 1, seed = 0 }) {
  const cols = paletteColors(pal);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const [x, y] = posAt(i);
    const base = cols[i % cols.length];
    const fill = redness > 0 ? mixHex(base, pal.err, redness) : base;
    const flare = sparkle > 0 && rand(seed + 7700 + sparkSeed, i) > 0.62 ? sparkle : 0;
    const ri = r * (0.78 + rand(seed + 13, i) * 0.44) * (1 + flare * 0.3);
    ctx.globalAlpha = alpha * clamp(0.78 + flare * 0.22);
    drawStar4(ctx, x, y, ri, rot + (i % 2) * 0.0, fill, flare > 0.3 ? fill : null);
    if (crack > 0) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'miter';
      const a = rand(seed + 31, i) * Math.PI;
      const len = ri * 1.9 * clamp(crack);
      const steps = 4;
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const u = s / steps - 0.5;
        const j = (rand(seed + 41 + s, i) - 0.5) * ri * 0.35;
        const px = x + Math.cos(a) * u * len - Math.sin(a) * j;
        const py = y + Math.sin(a) * u * len + Math.cos(a) * j;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}
