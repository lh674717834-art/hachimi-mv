// Shared visual components strictly adhering to BRIEF.md:
// - Three layers (textured backdrop / bold subject / editorial foreground chrome)
// - Zero debug text, zero placeholder labels, zero hardcoded hex colors (palette roles only)
import { clamp, rand } from '../engine/util.js';

export const W = 1280;
export const H = 720;

/** Layer 1: Warm textured paper / blueprint backdrop (never flat empty solid color). */
export function drawBackdrop(ctx, pal, { gridAlpha = 0.08, step = 64, poolAlpha = 0.14, t = 0 } = {}) {
  ctx.save();
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  // Soft radial pool of light
  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.65);
  g.addColorStop(0, pal.panel);
  g.addColorStop(1, pal.bg);
  ctx.globalAlpha = poolAlpha;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Fine architectural grid
  ctx.strokeStyle = pal.line;
  ctx.globalAlpha = gridAlpha;
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y <= H; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // Subtle deterministic paper grain / dot screen
  ctx.fillStyle = pal.sub;
  ctx.globalAlpha = 0.045;
  for (let i = 0; i < 65; i++) {
    const gx = rand(31, i) * W;
    const gy = rand(37, i) * H;
    const r = 1 + rand(41, i) * 1.8;
    ctx.fillRect(gx, gy, r, r);
  }
  ctx.restore();
}

/** Layer 3: Subtle editorial crop marks & drifting star motes (consistent foreground layer). */
export function drawForegroundChrome(ctx, pal, t, f, { alpha = 0.55, motes = 8 } = {}) {
  ctx.save();
  ctx.strokeStyle = pal.line;
  ctx.globalAlpha = alpha * 0.45;
  ctx.lineWidth = 1.5;
  const m = 28, len = 18;
  // 4 corner editorial crop marks
  const corners = [
    [m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * len); ctx.lineTo(cx, cy); ctx.lineTo(cx + dx * len, cy);
    ctx.stroke();
  }

  // Drifting high-frequency star motes
  for (let i = 0; i < motes; i++) {
    const x = ((rand(71, i) * W + t * (12 + rand(73, i) * 18)) % (W + 40)) - 20;
    const y = ((rand(79, i) * H - t * (10 + rand(83, i) * 16)) % (H + 40) + H + 40) % (H + 40) - 20;
    const r = 3 + rand(89, i) * 4 + f.high * 4;
    ctx.globalAlpha = alpha * (0.28 + f.high * 0.45);
    drawStar4(ctx, x, y, r, t * 1.2 + i, i % 2 === 0 ? pal.accent : pal.accent2);
  }
  ctx.restore();
}

export function drawStar4(ctx, cx, cy, r, rot = 0, fill = '#6374FF', glow = null) {
  if (r <= 0.2) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 20; }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawAttentionGraph(ctx, copy, t, f, pal, alpha = 1, revealFrac = 1) {
  const nodes = copy.attentionNodes;
  const edges = copy.attentionEdges;
  const maxNodes = Math.ceil(nodes.length * clamp(revealFrac));
  ctx.save();
  ctx.globalAlpha = alpha;

  edges.forEach(([a, b, w], idx) => {
    if (a >= maxNodes || b >= maxNodes) return;
    const na = nodes[a], nb = nodes[b];
    const ax = na.x + Math.sin(t * 1.4 + a) * 8;
    const ay = na.y + Math.cos(t * 1.2 + a) * 8;
    const bx = nb.x + Math.sin(t * 1.4 + b) * 8;
    const by = nb.y + Math.cos(t * 1.2 + b) * 8;
    const active = ((f.beatIdx + idx) % 3 + 3) % 3 === 0;
    ctx.strokeStyle = active ? pal.hot : pal.accent;
    ctx.globalAlpha = alpha * (active ? 0.72 : 0.26);
    ctx.lineWidth = active ? 2.6 : 1.3;
    ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
    ctx.stroke();

    if (active) {
      const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5;
      ctx.globalAlpha = alpha * 0.88;
      ctx.fillStyle = pal.text;
      ctx.font = '700 13px Consolas, monospace';
      ctx.fillText(w.toFixed(2), mx + 6, my - 5);
    }
  });

  for (let i = 0; i < maxNodes; i++) {
    const n = nodes[i];
    const nx = n.x + Math.sin(t * 1.4 + i) * 8;
    const ny = n.y + Math.cos(t * 1.2 + i) * 8;
    const pulseR = 11 + f.beatPulse * 5;
    ctx.globalAlpha = alpha;
    drawStar4(ctx, nx, ny, pulseR, t * 0.6 + i, i % 2 === 0 ? pal.accent : pal.accent2);
    ctx.fillStyle = pal.text;
    ctx.font = '700 15px "Segoe UI", "Microsoft YaHei"';
    ctx.fillText(n.label, nx + 16, ny + 5);
  }
  ctx.restore();
}

/** Dual Bezier curve Antigravity "A" logo (bend > 0 = rising arch ∧, bend < 0 = falling ∨). */
export function drawAntigravityLogo(ctx, cx, cy, scale, bend, pal, alpha = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineWidth = 11;

  const grad = ctx.createLinearGradient(-110, 80, 110, -80);
  grad.addColorStop(0, pal.accent);
  grad.addColorStop(1, pal.hot);
  ctx.strokeStyle = grad;
  ctx.shadowColor = pal.hot;
  ctx.shadowBlur = 22;

  ctx.beginPath();
  ctx.moveTo(-95, 70);
  ctx.bezierCurveTo(-55, -20 * bend, -15, -95 * bend, 0, -95 * bend);
  ctx.bezierCurveTo(15, -95 * bend, 55, -20 * bend, 95, 70);
  ctx.stroke();

  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(-58, 42);
  ctx.quadraticCurveTo(0, -18 * bend, 58, 42);
  ctx.stroke();
  ctx.restore();
}

// Hot-swappable sprite cache (assets/<name>.png)
const imgCache = new Map();
function tryGetSprite(name) {
  if (!name) return null;
  if (imgCache.has(name)) return imgCache.get(name);
  const entry = { img: new Image(), ready: false, failed: false };
  entry.img.onload = () => { entry.ready = true; };
  entry.img.onerror = () => { entry.failed = true; };
  entry.img.src = `/hachimi-mv/assets/${name}.png`;
  imgCache.set(name, entry);
  return entry;
}

/**
 * Hot-swappable character slot (BRIEF.md §6):
 * If assets/<poseName>.png exists -> draw real art.
 * Otherwise -> draw a clean, unified cat-ear bust silhouette with ZERO placeholder text.
 */
export function drawPoseSlot(ctx, poseName, cx, cy, targetH, { pal, alpha = 1, scale = 1, rot = 0, beatPulse = 0, silhouetteOnly = false } = {}) {
  const entry = tryGetSprite(poseName);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  if (entry && entry.ready && !silhouetteOnly) {
    const ratio = entry.img.naturalWidth / entry.img.naturalHeight;
    const dh = targetH, dw = dh * ratio;
    ctx.drawImage(entry.img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    return;
  }

  // Unified stylized cat-ear bust silhouette (offset shadow plate + main ink + keyline, zero text!)
  const w = targetH * 0.56, h = targetH;
  const drawBustPath = (ox, oy) => {
    ctx.beginPath();
    // Long flowing hair + shoulders silhouette
    ctx.moveTo(ox - w * 0.44, oy + h * 0.48);
    ctx.bezierCurveTo(ox - w * 0.48, oy + h * 0.05, ox - w * 0.36, oy - h * 0.24, ox - w * 0.25, oy - h * 0.30);
    // Left cat ear
    ctx.lineTo(ox - w * 0.22, oy - h * 0.50);
    ctx.lineTo(ox - w * 0.06, oy - h * 0.36);
    // Top of head
    ctx.quadraticCurveTo(ox, oy - h * 0.39, ox + w * 0.06, oy - h * 0.36);
    // Right cat ear
    ctx.lineTo(ox + w * 0.22, oy - h * 0.50);
    ctx.lineTo(ox + w * 0.25, oy - h * 0.30);
    // Right flowing hair + shoulder
    ctx.bezierCurveTo(ox + w * 0.36, oy - h * 0.24, ox + w * 0.48, oy + h * 0.05, ox + w * 0.44, oy + h * 0.48);
    ctx.closePath();
  };

  if (silhouetteOnly) {
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = alpha * 0.28;
    drawBustPath(0, 0);
    ctx.fill();
    ctx.strokeStyle = pal.accent2;
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Print-style offset accent2 shadow plate
  ctx.fillStyle = pal.accent2;
  ctx.globalAlpha = alpha * 0.55;
  drawBustPath(12, 8);
  ctx.fill();

  // Main bust ink
  ctx.fillStyle = pal.text;
  ctx.globalAlpha = alpha * 0.94;
  drawBustPath(0, 0);
  ctx.fill();

  // Crisp accent keyline
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Signature 4-point star hair ornament on left side
  drawStar4(ctx, -w * 0.17, -h * 0.28, 16 + beatPulse * 5, 0.2, pal.hot);
  ctx.restore();
}

/** Two-line JP + ZH subtitle band (BRIEF.md §5). */
export function drawSubtitleBar(ctx, jp, zh, pal, alpha = 1) {
  if (!jp && !zh) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const cx = W / 2;
  const yZh = H - 24;
  const yJp = H - 54;

  // Measure widest line for clean pill backdrop
  ctx.font = '700 22px Georgia, "Yu Mincho", "Microsoft YaHei", serif';
  const wJp = jp ? ctx.measureText(jp).width : 0;
  ctx.font = '600 17px "Segoe UI", "Microsoft YaHei", sans-serif';
  const wZh = zh ? ctx.measureText(zh).width : 0;
  const bw = Math.max(wJp, wZh) + 56;
  const bh = zh ? 64 : 40;
  const by = H - bh - 12;

  ctx.fillStyle = pal.isDark ? 'rgba(17,14,36,0.72)' : 'rgba(244,242,236,0.86)';
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(cx - bw / 2, by, bw, bh, 14);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  if (jp) {
    ctx.fillStyle = pal.text;
    ctx.font = '700 21px Georgia, "Yu Mincho", "Microsoft YaHei", serif';
    ctx.fillText(jp, cx, zh ? yJp : by + 27);
  }
  if (zh) {
    ctx.fillStyle = pal.sub;
    ctx.font = '600 16px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillText(zh, cx, yZh);
  }
  ctx.textAlign = 'left';
  ctx.restore();
}
