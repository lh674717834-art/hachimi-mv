// Shared visual components (BRIEF v2). All coordinates, sizes, line widths and font sizes are LOGICAL
// pixels on a 1920x1080 canvas; the engine applies the scale (1 = 1080p preview, 2 = 4K).
// Animation inputs are beat counts (b) or 0..1 progress — never wall-clock seconds.
import { clamp, rand } from '../engine/util.js';

export const W = 1920;
export const H = 1080;
export const COPY_SCALE = W / 1280; // copy_script.json node coordinates were authored at 1280x720

export const FONT_SERIF = 'Georgia, "Yu Mincho", "Noto Serif CJK SC", "SimSun", serif';
export const FONT_SANS = '"Segoe UI", "Yu Gothic UI", "Microsoft YaHei", sans-serif';
export const FONT_MONO = 'Consolas, "Cascadia Mono", monospace';

export function paletteColors(pal) {
  return [pal.accent, pal.hot, pal.cyan, pal.gold || pal.accent2];
}

// ---------------------------------------------------------------- layer 1: backdrop
/**
 * Paper backdrop (BRIEF §8.1: never a flat empty fill): base colour + optional light pools
 * + fine grid + grain dots. `b` = beat count (drives the slow drift of the pools).
 */
export function drawBackdrop(ctx, pal, { b = 0, gridAlpha = 0.08, step = 96, pools = 0.24, grain = 0.12, mono = false } = {}) {
  ctx.save();
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  if (pools > 0) {
    const ph = b * 0.12;
    const list = [
      [W * 0.16 + Math.sin(ph * 0.9) * 68, H * 0.20 + Math.cos(ph * 0.7) * 45, 660, mono ? pal.sub : pal.cyan],
      [W * 0.84 + Math.cos(ph * 1.0) * 68, H * 0.24 + Math.sin(ph * 0.6) * 52, 690, mono ? pal.sub : pal.accent2],
      [W * 0.52 + Math.sin(ph * 0.6) * 82, H * 0.86 + Math.cos(ph * 0.8) * 38, 720, mono ? pal.line : (pal.gold || pal.accent)],
    ];
    for (const [x, y, r, col] of list) {
      const g = ctx.createRadialGradient(x, y, 15, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = pal.isDark ? pools * 0.75 : pools;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }

  if (gridAlpha > 0) {
    ctx.strokeStyle = pal.line;
    ctx.globalAlpha = gridAlpha;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y <= H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  }

  if (grain > 0) {
    const cols = mono ? [pal.sub, pal.line] : paletteColors(pal);
    for (let i = 0; i < 64; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = grain;
      ctx.beginPath();
      ctx.arc(rand(31, i) * W, rand(37, i) * H, 2 + rand(41, i) * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- layer 3: foreground chrome
/** Crop marks + drifting star motes. `b` = beats, `high` = 0..1 hat envelope. */
export function drawForegroundChrome(ctx, pal, b, { high = 0, alpha = 0.75, motes = 16, mono = false } = {}) {
  const cols = mono ? [pal.sub] : paletteColors(pal);
  ctx.save();
  ctx.lineWidth = 3;
  const m = 39, len = 30;
  const corners = [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]];
  corners.forEach(([cx, cy, dx, dy], k) => {
    ctx.strokeStyle = cols[k % cols.length];
    ctx.globalAlpha = alpha * 0.65;
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * len); ctx.lineTo(cx, cy); ctx.lineTo(cx + dx * len, cy);
    ctx.stroke();
  });
  for (let i = 0; i < motes; i++) {
    const vx = 9 + rand(73, i) * 12, vy = 8 + rand(83, i) * 11; // logical px per beat
    const x = ((rand(71, i) * W + b * vx) % (W + 60)) - 30;
    const y = ((((rand(79, i) * H - b * vy) % (H + 60)) + H + 60) % (H + 60)) - 30;
    const r = 6 + rand(89, i) * 7 + high * 7;
    ctx.globalAlpha = alpha * (0.42 + high * 0.45);
    drawStar4(ctx, x, y, r, b * 0.55 + i, cols[i % cols.length]);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- primitives
export function drawStar4(ctx, cx, cy, r, rot = 0, fill = '#5865FF', glow = null, pinch = 0.16) {
  if (r <= 0.3) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 33; }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * pinch, -r * pinch, r, 0);
  ctx.quadraticCurveTo(r * pinch, r * pinch, 0, r);
  ctx.quadraticCurveTo(-r * pinch, r * pinch, -r, 0);
  ctx.quadraticCurveTo(-r * pinch, -r * pinch, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** ∧ / ∨ arch motif. bend: +1 = ∧, -1 = ∨ (interpolates through a flat line at 0). */
export function drawArch(ctx, cx, cy, span, height, bend, { stroke, width = 18, glow = null, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 36; }
  const hx = span / 2, hy = height * bend;
  ctx.beginPath();
  ctx.moveTo(cx - hx, cy + hy * 0.5);
  ctx.bezierCurveTo(cx - hx * 0.55, cy + hy * 0.5 - hy * 0.55, cx - hx * 0.18, cy - hy * 0.5, cx, cy - hy * 0.5);
  ctx.bezierCurveTo(cx + hx * 0.18, cy - hy * 0.5, cx + hx * 0.55, cy + hy * 0.5 - hy * 0.55, cx + hx, cy + hy * 0.5);
  ctx.stroke();
  ctx.restore();
}

/** Attention graph from copy_script (nodes authored at 1280 → scaled). `b` = beats, `pulse` = 0..1. */
export function drawAttentionGraph(ctx, copy, b, pal, { alpha = 1, reveal = 1, pulse = 0 } = {}) {
  const S = COPY_SCALE;
  const nodes = copy.attentionNodes.map((n, i) => ({
    ...n,
    x: n.x * S + Math.sin(b * 0.6 + i) * 13,
    y: n.y * S + Math.cos(b * 0.52 + i) * 13,
  }));
  const cols = paletteColors(pal);
  const maxNodes = Math.ceil(nodes.length * clamp(reveal));
  const bi = Math.floor(b);
  ctx.save();
  copy.attentionEdges.forEach(([a, c, w], idx) => {
    if (a >= maxNodes || c >= maxNodes) return;
    const na = nodes[a], nb = nodes[c];
    const active = (((bi + idx) % 3) + 3) % 3 === 0;
    ctx.strokeStyle = active ? pal.hot : cols[idx % cols.length];
    ctx.globalAlpha = alpha * (active ? 0.78 : 0.32);
    ctx.lineWidth = active ? 4.2 : 2.2;
    ctx.beginPath(); ctx.moveTo(na.x, na.y); ctx.lineTo(nb.x, nb.y); ctx.stroke();
    if (active) {
      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = pal.text;
      ctx.font = `700 20px ${FONT_MONO}`;
      ctx.fillText(w.toFixed(2), (na.x + nb.x) / 2 + 9, (na.y + nb.y) / 2 - 8);
    }
  });
  for (let i = 0; i < maxNodes; i++) {
    const n = nodes[i];
    ctx.globalAlpha = alpha;
    drawStar4(ctx, n.x, n.y, 18 + pulse * 9, b * 0.3 + i, cols[i % cols.length]);
    ctx.fillStyle = pal.text;
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.fillText(n.label, n.x + 26, n.y + 8);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- character art (BRIEF §3.3)
const sprites = new Map(); // name -> HTMLImageElement | null (null = missing → silhouette)

/** Preload every pose before the engine reports ready, so frame 0 of an export already has the art. */
export async function preloadPoses(names, base = '/hachimi-mv/assets/') {
  await Promise.all(names.map((name) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { sprites.set(name, img); resolve(); };
    img.onerror = () => { sprites.set(name, null); resolve(); };
    img.src = `${base}${name}.png`;
  })));
  return [...sprites].map(([n, img]) => ({ name: n, ok: !!img }));
}
export const poseReady = (name) => !!sprites.get(name);

/** Pose sizes in logical px for a given height (no stretching: width follows the PNG's aspect). */
export function poseSize(name, targetH) {
  const img = sprites.get(name);
  const ratio = img ? img.naturalWidth / img.naturalHeight : 0.62;
  return { w: targetH * ratio, h: targetH };
}

/**
 * Draw a pose (or the shared silhouette when the PNG is missing / silhouette=true).
 * (cx, cy) = centre of the pose box. `flush`: 'bottom' | 'left' | 'right' | 'top' snaps that edge of
 * the box to the frame edge (for art cropped on that side, e.g. pose_07_peek is cropped at the bottom).
 * Never draws text.
 */
export function drawPoseSlot(ctx, name, cx, cy, targetH, { pal, alpha = 1, scale = 1, rot = 0, silhouette = false, tint = null, flush = null } = {}) {
  const img = sprites.get(name);
  const { w, h } = poseSize(name, targetH * scale);
  if (flush === 'bottom') cy = H - h / 2;
  else if (flush === 'top') cy = h / 2;
  else if (flush === 'left') cx = w / 2;
  else if (flush === 'right') cx = W - w / 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  if (img && !silhouette) {
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    if (tint) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = alpha * tint.amount;
      ctx.fillStyle = tint.color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
    return;
  }
  if (img && silhouette) {
    // silhouette from the real alpha: flat fill clipped to the art's shape
    drawImageSilhouette(ctx, img, w, h, (pal && pal.sub) || '#9a96a8', alpha);
    ctx.restore();
    return;
  }
  drawGenericSilhouette(ctx, w, h, pal);
  ctx.restore();
}

const silCache = new Map();
function drawImageSilhouette(ctx, img, w, h, color) {
  const key = `${img.src}|${color}`;
  let c = silCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    silCache.set(key, c);
  }
  ctx.drawImage(c, -w / 2, -h / 2, w, h);
}

/** The one shared fallback silhouette (cat-ear bust), flat fill, no text. */
function drawGenericSilhouette(ctx, w, h, pal) {
  const bw = w * 0.9;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.44, h * 0.48);
  ctx.bezierCurveTo(-bw * 0.48, h * 0.05, -bw * 0.36, -h * 0.24, -bw * 0.25, -h * 0.30);
  ctx.lineTo(-bw * 0.22, -h * 0.50);
  ctx.lineTo(-bw * 0.06, -h * 0.36);
  ctx.quadraticCurveTo(0, -h * 0.39, bw * 0.06, -h * 0.36);
  ctx.lineTo(bw * 0.22, -h * 0.50);
  ctx.lineTo(bw * 0.25, -h * 0.30);
  ctx.bezierCurveTo(bw * 0.36, -h * 0.24, bw * 0.48, h * 0.05, bw * 0.44, h * 0.48);
  ctx.closePath();
  ctx.fillStyle = (pal && pal.sub) || '#9a96a8';
  ctx.fill();
}

// ---------------------------------------------------------------- subtitles (BRIEF §6)
/** Two-line JP + ZH subtitle band. Fixed position and size within a section. */
export function drawSubtitleBar(ctx, jp, zh, pal, alpha = 1) {
  if ((!jp && !zh) || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const cx = W / 2;
  const fJp = `700 33px ${FONT_SERIF}`, fZh = `600 25px ${FONT_SANS}`;
  ctx.font = fJp; const wJp = jp ? ctx.measureText(jp).width : 0;
  ctx.font = fZh; const wZh = zh ? ctx.measureText(zh).width : 0;
  const bw = Math.max(wJp, wZh) + 84;
  const bh = zh ? 96 : 60;
  const by = H - bh - 30;

  ctx.fillStyle = pal.isDark ? 'rgba(21,14,54,0.78)' : 'rgba(255,255,255,0.88)';
  const g = ctx.createLinearGradient(cx - bw / 2, by, cx + bw / 2, by);
  g.addColorStop(0, pal.cyan); g.addColorStop(0.5, pal.accent); g.addColorStop(1, pal.hot);
  ctx.strokeStyle = g;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cx - bw / 2, by, bw, bh, 24);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (jp) { ctx.fillStyle = pal.text; ctx.font = fJp; ctx.fillText(jp, cx, zh ? by + 44 : by + 41); }
  if (zh) { ctx.fillStyle = pal.sub; ctx.font = fZh; ctx.fillText(zh, cx, by + 80); }
  ctx.restore();
}
