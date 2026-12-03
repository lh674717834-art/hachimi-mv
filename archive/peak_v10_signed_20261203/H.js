// H 起飞 | H.retry → I.outro (bars 107-138) | palette neon | climax
// Round 1 delivers only H.peak (frame 12192): the brightest frame of the film, the only fully symmetric,
// cleanly aligned still. pose_06_soar centred, wings fully open, symmetric radial star sea, ∧ light
// arch across the frame; no text, no shake, no ghosts. The rest of H is animated backwards from this frame
// after the user signs it off — until then H renders its backdrop only.
// v3 (2026-12-03): colours taken from the character art. White core behind her face → sakura → magenta →
// cornflower violet → deep indigo corners; gold-rimmed crystal stars; cloak-style wings (deep purple, gold trim,
// white ruffle lining, star charms); prism ring, neon rays, bokeh. Everything is mirrored about x = cx.
// v2 is archived in archive/peak_v2_20261203/H.js.
// v4 (2026-12-03): ruffles shortened and tucked under the halo (none on the top feather); ∧ arch = indigo
// backing + cyan glow + white core; bokeh smaller/fainter; wing fan rotated down so every tip stays in frame;
// deep-indigo corner falloff. Target (BRIEF v2.1): highest C and Yc of the film. v3 is in archive/peak_v3_20261203/.
// v5 (2026-12-03): corners pushed to ART.deep; outer faint rainbow band removed; ∧ arch is now H.js's own
// curve fitted by tools/arch_fit.py to clear her hands and ahoge, thinner and lower alpha. v4 is in
// archive/peak_v4_20261203/.
// v6 (2026-12-03): ∧ arch replaced by an Antigravity-logo ribbon (bell-shaped, tapered, angular rainbow),
// behind her; the v5 fitted ⊓ arch read as a frame. Upper/lower double layer (PEAK.arches). Corners pushed
// further toward ART.deep. v5 is in archive/peak_v5_20261203/.
// v7 (2026-12-03): arch = the Antigravity logo outline itself (logo SVG path; outer + inner edge are the two
// layers, meeting at pointed feet), drawn as a holographic laser line: foil colours cycling along it, white
// core, pink haze. v6 is in archive/peak_v6_20261203/.
// v8 (2026-12-03): ring star under the apex glint removed (read as a double star); laser line 10→14 px, saturated
// foil, wider near-opaque indigo backing so the apex reads on the pink centre, red/blue dispersion fringes offset
// along the line normal (mirror-safe); arch haze pulled back out of the bottom corners. v7 is in
// archive/peak_v7_20261203/.
// v9 (2026-12-03): tube edge read as a black outline — backing indigo 0.95 → mid violet, only 1 px past the fringes;
// soft pink neon bloom added outside the tube. v8 is in archive/peak_v8_20261203/.
// v10 (2026-12-03): edge brighter still — backing mid violet → light lavender; bloom stronger and wider.
// v9 is in archive/peak_v9_20261203/.
import { rand } from '../engine/util.js';
import { W, H, drawBackdrop, drawPoseSlot, drawStar4 } from '../components/visuals.js';

export const PEAK = {
  cx: 960, cy: 470,         // radiant centre (her chest)
  poseH: 900, poseY: 560,
  haloR: 340,
  rays: 28,
  rings: [ // [radius, count, star radius]
    [430, 12, 22], [560, 16, 18], [700, 20, 14], [850, 28, 11], [1010, 32, 9],
  ],
  // v7: the Antigravity logo outline (logo SVG, viewBox 128, u 16..112, v 20..108) mapped so the outer apex
  // sits at apexY, the pointed feet at footY, ±halfW from cx. w = laser line width, holoPeriod = px per
  // colour cycle along the line. Drawn behind her.
  // disp = px of the red (outer) / blue (inner) dispersion fringe off the line normal
  logo: { apexY: 40, footY: 1050, halfW: 870, w: 14, holoPeriod: 420, disp: 4 },
};

// Sampled from the pose art: hair gradient, cloak, cloak lining, gold trim, crystal stars.
const ART = {
  sakura: '#FFC4EC', pink: '#FF8FDD', magenta: '#E04CD2', cornflower: '#7F74FF', violet: '#5A3FD8',
  indigo: '#2C1A78', deep: '#160C45',
  cloak: '#2A1B66', cloakHi: '#4A2FA8', lining: '#8A4BEA', liningHi: '#C08BFF',
  gold: '#F4CC66', goldHi: '#FFF0B8', ruffle: '#F5EDFF', ruffleLine: '#B996F0',
  neonPink: '#FF4FD8', cyan: '#5CF0FF', neonGold: '#FFE45E', lilac: '#B79BFF',
};
const NEON = [ART.neonPink, ART.cyan, ART.neonGold, ART.lilac];

function rgba(hex, a) {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
}

// rays: a_k = -π/2 + (k + ½)·2π/n  → k and n-1-k mirror about the vertical axis
const rayMirror = (k, n) => Math.min(k, n - 1 - k);
// rings: a_k = -π/2 + k·2π/n        → k and n-k mirror about the vertical axis
const ringMirror = (k, n) => Math.min(k, (n - k) % n);

function star4Path(ctx, r, pinch = 0.18) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * pinch, -r * pinch, r, 0);
  ctx.quadraticCurveTo(r * pinch, r * pinch, 0, r);
  ctx.quadraticCurveTo(-r * pinch, r * pinch, -r, 0);
  ctx.quadraticCurveTo(-r * pinch, -r * pinch, 0, -r);
  ctx.closePath();
}

/** Gold-rimmed crystal four-point star (the costume's star charms). Vertical gradient only → mirror-safe. */
export function drawCrystalStar(ctx, x, y, r, { glow = ART.neonPink, alpha = 1 } = {}) {
  if (r <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.shadowColor = glow;
  ctx.shadowBlur = Math.max(12, r * 1.6);
  ctx.fillStyle = ART.gold;
  star4Path(ctx, r, 0.2);
  ctx.fill();
  ctx.shadowBlur = 0;
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.3, '#DCCBFF');
  g.addColorStop(0.55, '#A6EEFF');
  g.addColorStop(0.8, '#FFB8EC');
  g.addColorStop(1, '#A58CFF');
  ctx.fillStyle = g;
  star4Path(ctx, r * 0.76, 0.2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.76); ctx.lineTo(0, r * 0.76);
  ctx.moveTo(-r * 0.76, 0); ctx.lineTo(r * 0.76, 0);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  star4Path(ctx, r * 0.3, 0.25);
  ctx.fill();
  ctx.restore();
}

function drawRadiantBackground(ctx) {
  ctx.save();
  ctx.fillStyle = ART.deep;
  ctx.fillRect(0, 0, W, H);
  // elliptical falloff: edges ≈ cornflower, corners ≈ deep indigo, top centre ≈ pink
  ctx.translate(PEAK.cx, PEAK.cy);
  ctx.scale(1.45, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 900);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.14, '#FFFFFF');
  g.addColorStop(0.24, '#FFF0FA');
  g.addColorStop(0.36, ART.sakura);
  g.addColorStop(0.5, ART.pink);
  g.addColorStop(0.62, ART.magenta);
  g.addColorStop(0.74, ART.cornflower);
  g.addColorStop(0.86, ART.violet);
  g.addColorStop(0.95, ART.indigo);
  g.addColorStop(1, ART.deep);
  ctx.fillStyle = g;
  ctx.fillRect(-W, -H, 2 * W, 2 * H);
  ctx.restore();
  // fine symmetric grid (layer 1 must not be an empty fill)
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.globalAlpha = 0.08;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = PEAK.cx % 96; x <= W; x += 96) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = PEAK.cy % 96; y <= H; y += 96) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
  ctx.restore();
}

/** Neon rays, alternating wide / narrow, screened so they brighten the colour field instead of greying it. */
function drawRays(ctx) {
  ctx.save();
  ctx.translate(PEAK.cx, PEAK.cy);
  ctx.globalCompositeOperation = 'screen';
  const n = PEAK.rays, R = 1500;
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + ((k + 0.5) / n) * Math.PI * 2;
    const m = rayMirror(k, n);
    const col = NEON[m % NEON.length];
    const half = (Math.PI / n) * (m % 2 ? 0.2 : 0.5);
    const g = ctx.createLinearGradient(0, 0, Math.cos(a) * R, Math.sin(a) * R);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.2, rgba(col, 0.75));
    g.addColorStop(0.6, rgba(col, 0.45));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R, a - half, a + half);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Soft mirrored bokeh discs with a brighter rim; kept clear of her face. */
function drawBokeh(ctx) {
  const cols = [ART.neonPink, ART.cyan, ART.neonGold, ART.lilac, '#FFFFFF'];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 16; i++) {
    const x = 30 + rand(5101, i) * (PEAK.cx - 130);
    const y = 30 + rand(5102, i) * (H - 60);
    const r = 8 + Math.pow(rand(5103, i), 2) * 26;
    if (Math.hypot(x - PEAK.cx, y - 240) < 360) continue;
    const c = cols[i % (cols.length - 1)]; // no white discs
    for (const px of [x, 2 * PEAK.cx - x]) {
      const g = ctx.createRadialGradient(px, y, 0, px, y, r);
      g.addColorStop(0, rgba(c, 0.1));
      g.addColorStop(0.75, rgba(c, 0.16));
      g.addColorStop(0.9, rgba(c, 0.26));
      g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/** Pull the corners down to deep indigo (drawn over rays + bokeh, under the stars). Elliptical → mirror-safe. */
function drawCornerFalloff(ctx) {
  ctx.save();
  ctx.translate(PEAK.cx, PEAK.cy);
  ctx.scale(1.6, 1);
  // v6: tighter radius + opaque edge; v5 corners were RGB 47,33,112 (target ART.deep 22,12,69)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 650);
  g.addColorStop(0, 'rgba(22,12,69,0)');
  g.addColorStop(0.52, 'rgba(22,12,69,0)');
  g.addColorStop(0.72, 'rgba(36,22,110,0.55)');
  g.addColorStop(0.86, 'rgba(26,14,82,0.92)');
  g.addColorStop(1, 'rgba(22,12,69,1)');
  ctx.fillStyle = g;
  ctx.fillRect(-W, -H, 2 * W, 2 * H);
  ctx.restore();
}

function drawStarSea(ctx) {
  PEAK.rings.forEach(([r, n, sr], ri) => {
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (k / n) * Math.PI * 2; // first star straight up → mirror-symmetric set
      const x = PEAK.cx + Math.cos(a) * r * 1.18, y = PEAK.cy + Math.sin(a) * r * 0.92;
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
      // v8: no ring star stacked under the apex glint (ring 0, k = 0 sat at y≈74 under the glint at y=40)
      if (Math.hypot(x - PEAK.cx, y - PEAK.logo.apexY) < 70) continue;
      const m = ringMirror(k, n);
      const col = NEON[(m + ri) % NEON.length];
      if (ri < 2 || (m + ri) % 3 === 0) {
        drawCrystalStar(ctx, x, y, sr * 1.15, { glow: col });
      } else {
        ctx.globalAlpha = 0.95;
        drawStar4(ctx, x, y, sr, 0, col, col);
        ctx.globalAlpha = 1;
      }
    }
  });
}

/** Rainbow prism bands just outside the halo (concentric → symmetric by construction). */
function drawPrismRing(ctx) {
  const bands = [
    [PEAK.haloR * 1.02, PEAK.haloR * 1.34, 0.85], // v5: outer faint band removed (too many rings behind her)
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const [r0, r1, alpha] of bands) {
    const g = ctx.createRadialGradient(PEAK.cx, PEAK.cy, r0, PEAK.cx, PEAK.cy, r1);
    g.addColorStop(0, 'rgba(176,107,255,0)');
    g.addColorStop(0.12, '#B06BFF');
    g.addColorStop(0.27, '#6F8BFF');
    g.addColorStop(0.42, '#4DF0FF');
    g.addColorStop(0.56, '#9BFFC8');
    g.addColorStop(0.7, '#FFE45E');
    g.addColorStop(0.84, '#FF9FB8');
    g.addColorStop(1, 'rgba(255,79,216,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(PEAK.cx, PEAK.cy, r1, 0, Math.PI * 2);
    ctx.arc(PEAK.cx, PEAK.cy, r0, 0, Math.PI * 2, true);
    ctx.fill();
  }
  ctx.restore();
}

// ── ∧ arch = Antigravity logo outline, laser line (v7) ──────────────────────────────────────
// Right half of the logo SVG path, each edge from its apex down to the shared pointed foot (cubic segments
// [x1, y1, x2, y2, x3, y3]); the left half is the mirror. Outer edge = upper layer, inner edge = lower layer.
const AG_OUTER = [[64, 20], [78, 20, 83, 41, 90, 65], [96, 85, 101, 103, 112, 108]];
const AG_INNER = [[64, 69], [73, 69, 78, 76, 86, 88], [94, 100, 101, 107, 112, 108]];
// holographic foil: pastel cyan → mint → pale gold → sakura → neon pink → lilac → periwinkle → cyan (cyclic)
// v8: saturated (v7 pastels washed out on the pink centre)
const HOLO = ['#00E5FF', '#3DFFA8', '#FFE14D', '#FF8AD8', '#FF2FD0', '#9B6BFF', '#4F7BFF', '#00E5FF'];
const AG_SEG = 80; // samples per cubic

function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }

// s = px along the line from its apex → colour; depends only on s, so the mirrored halves match exactly
function holoColor(s) {
  const p = ((((s / PEAK.logo.holoPeriod) % 1) + 1) % 1) * (HOLO.length - 1);
  const i = Math.min(HOLO.length - 2, Math.floor(p)), f = p - i;
  const a = hexRgb(HOLO[i]), b = hexRgb(HOLO[i + 1]);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',')})`;
}

// right half of one edge in frame px: [[x, y, s]], s = arc length from the apex
function logoHalf(def) {
  const { apexY, footY, halfW } = PEAK.logo;
  const sx = halfW / 48, sy = (footY - apexY) / 88;
  const map = ([u, v]) => [PEAK.cx + (u - 64) * sx, apexY + (v - 20) * sy];
  let start = def[0];
  const p0 = map(start);
  const pts = [[p0[0], p0[1], 0]];
  let s = 0;
  for (let c = 1; c < def.length; c++) {
    const [x1, y1, x2, y2, x3, y3] = def[c];
    const P = [start, [x1, y1], [x2, y2], [x3, y3]].map(map);
    for (let i = 1; i <= AG_SEG; i++) {
      const t = i / AG_SEG, m = 1 - t;
      const b = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
      const x = b[0] * P[0][0] + b[1] * P[1][0] + b[2] * P[2][0] + b[3] * P[3][0];
      const y = b[0] * P[0][1] + b[1] * P[1][1] + b[2] * P[2][1] + b[3] * P[3][1];
      const last = pts[pts.length - 1];
      s += Math.hypot(x - last[0], y - last[1]);
      pts.push([x, y, s]);
    }
    start = [x3, y3];
  }
  return pts;
}

const mirrorPts = (pts) => pts.map(([x, y, s]) => [2 * PEAK.cx - x, y, s]);

// shift a right-half edge by d px along its normal (d > 0 = below / inside the line); mirrorPts of the result is the
// exact mirror, so fringes stay symmetric
function offsetPts(pts, d) {
  return pts.map(([x, y, s], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    return [x - (ty / l) * d, y + (tx / l) * d, s];
  });
}

// one continuous path: left foot → apex → right foot
function edgePath(ctx, pts) {
  ctx.beginPath();
  mirrorPts(pts).reverse().forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
}

function drawLightArch(ctx) {
  const L = PEAK.logo;
  // inner edge is phase-shifted half a cycle so the two layers don't carry the same colour side by side
  const edges = [{ pts: logoHalf(AG_OUTER), phase: 0 }, { pts: logoHalf(AG_INNER), phase: 0.5 }];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // pass 0: laser haze, screened so it lifts the background instead of greying it
  ctx.globalCompositeOperation = 'screen';
  ctx.shadowColor = ART.neonPink;
  ctx.shadowBlur = 36;
  for (const e of edges) {
    edgePath(ctx, e.pts);
    ctx.lineWidth = L.w * 3.2;
    ctx.strokeStyle = 'rgba(200,170,255,0.35)';
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'source-over';
  // v8: pull the haze back out of the bottom corners (the feet sit ~95 px from them); the line is drawn after this
  for (const qx of [0, W]) {
    const g = ctx.createRadialGradient(qx, H, 0, qx, H, 260);
    g.addColorStop(0, 'rgba(22,12,69,0.92)');
    g.addColorStop(0.5, 'rgba(22,12,69,0.6)');
    g.addColorStop(1, 'rgba(22,12,69,0)');
    ctx.fillStyle = g;
    ctx.fillRect(qx - 260, H - 260, 520, 260);
  }
  // pass 0 (v9): soft neon bloom outside the tube so the edge glows instead of reading as a dark rim
  ctx.globalCompositeOperation = 'screen';
  for (const e of edges) {
    edgePath(ctx, e.pts);
    ctx.lineWidth = L.w + 2 * L.disp + 14;
    ctx.strokeStyle = 'rgba(255,175,245,0.5)';
    ctx.shadowColor = 'rgba(255,140,240,1)';
    ctx.shadowBlur = 28;
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'source-over';
  // pass 1: violet backing (single stroke per edge → no beading) so the foil still separates from the white core and
  // the pink centre at the apex (v9: was near-black indigo 0.95 at +6 px; now mid violet, 1 px past the fringes)
  for (const e of edges) {
    edgePath(ctx, e.pts);
    ctx.lineWidth = L.w + 2 * L.disp + 2;
    ctx.strokeStyle = 'rgba(190,155,255,0.85)'; // v10: light lavender (v9: 120,70,235)
    ctx.stroke();
  }
  // pass 1b: chromatic dispersion, red fringe on the outside, blue on the inside, offset along the normal
  ctx.globalCompositeOperation = 'screen';
  for (const [d, col] of [[-L.disp, 'rgba(255,40,90,0.9)'], [L.disp, 'rgba(40,120,255,0.9)']]) {
    for (const e of edges) {
      edgePath(ctx, offsetPts(e.pts, d));
      ctx.lineWidth = L.w;
      ctx.strokeStyle = col;
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  // pass 2: holographic foil, colour cycling along the line
  ctx.lineWidth = L.w;
  for (const e of edges) for (const pts of [e.pts, mirrorPts(e.pts)]) {
    for (let i = 0; i < pts.length - 1; i++) {
      ctx.strokeStyle = holoColor((pts[i][2] + pts[i + 1][2]) / 2 + e.phase * L.holoPeriod);
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      ctx.stroke();
    }
  }
  // pass 3: white laser core
  ctx.globalCompositeOperation = 'screen';
  ctx.shadowColor = '#FFFFFF';
  ctx.shadowBlur = 10;
  for (const e of edges) {
    edgePath(ctx, e.pts);
    ctx.lineWidth = L.w * 0.3;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.stroke();
  }
  ctx.restore();
  // glints on the outer edge: apex + a mirrored pair on the shoulders
  const o = edges[0].pts;
  drawStar4(ctx, o[0][0], o[0][1], 16, 0, '#FFFFFF', ART.cyan);
  const q = o[Math.round(o.length * 0.32)];
  for (const px of [q[0], 2 * PEAK.cx - q[0]]) drawStar4(ctx, px, q[1], 11, 0, '#FFFFFF', ART.neonPink);
}

// ── wings: the cloak turned into wings ─────────────────────────────────────────────
const SHOULDER = [70, -40]; // relative to the radiant centre (right wing; the left is mirrored)
const FEATHERS = [ // [angle (rad, 0 = right, negative = up), length, width]
  // fan rotated down from v3 so every tip (and its charm) stays inside the frame: tip y ≥ ~50
  [-1.12, 420, 80], [-0.86, 490, 88], [-0.60, 620, 94], [-0.34, 660, 94], [-0.08, 600, 88], [0.18, 500, 78], [0.44, 380, 66],
];

function featherPath(ctx, len, w) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.3, -w * 0.62, len * 0.82, -w * 0.5, len, 0);
  ctx.bezierCurveTo(len * 0.82, w * 0.5, len * 0.3, w * 0.62, 0, 0);
  ctx.closePath();
}

/** Outer layer: deep cloak purple → violet lining at the tip, neon edge glow, double gold trim, gold star motif. */
function wingCloak(ctx) {
  const [sx, sy] = SHOULDER;
  for (const [a, len, w] of FEATHERS) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a);
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, ART.cloak);
    g.addColorStop(0.55, ART.cloakHi);
    g.addColorStop(0.86, ART.lining);
    g.addColorStop(1, ART.liningHi);
    ctx.shadowColor = ART.neonPink;
    ctx.shadowBlur = 30;
    ctx.fillStyle = g;
    featherPath(ctx, len, w);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ART.gold;
    ctx.lineWidth = 4;
    featherPath(ctx, len, w);
    ctx.stroke();
    // inner hairline trim, like the cloak hem
    ctx.save();
    ctx.translate(len * 0.08, 0);
    ctx.scale(0.86, 0.7);
    featherPath(ctx, len, w);
    ctx.restore();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = ART.goldHi;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // quill
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = ART.liningHi;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(len * 0.06, 0); ctx.lineTo(len * 0.9, 0); ctx.stroke();
    ctx.globalAlpha = 1;
    drawStar4(ctx, len * 0.68, 0, 10, 0, ART.gold, null, 0.2);
    ctx.restore();
  }
}

/** Inner layer: short white ruffle lining (the sleeve frills). Drawn under the halo, so it fades near her face;
 *  the top feather has none (in v3 it read as an extra pair of ears). */
function wingRuffle(ctx) {
  const [sx, sy] = SHOULDER;
  for (const [i, [a, len, w]] of FEATHERS.entries()) {
    if (i === 0) continue;
    const l = len * 0.5, ww = w * 0.8;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a);
    const g = ctx.createLinearGradient(0, 0, l, 0);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, ART.ruffle);
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(90,63,216,0.45)';
    ctx.shadowBlur = 10;
    featherPath(ctx, l, ww);
    ctx.fill();
    ctx.shadowBlur = 0;
    // scalloped edge at the tip
    for (let j = -1; j <= 1; j++) {
      const bx = l * (0.9 - Math.abs(j) * 0.07), by = j * ww * 0.17, br = ww * 0.11;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ART.ruffleLine;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, by, br, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    }
    // pleats
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = ART.ruffleLine;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let j = -1; j <= 1; j++) { ctx.moveTo(l * 0.22, 0); ctx.lineTo(l * 0.82, j * ww * 0.15); }
    ctx.stroke();
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2.5;
    featherPath(ctx, l, ww);
    ctx.stroke();
    ctx.restore();
  }
}

/** Star charms hanging from the feather tips on gold chains (only the ones that land in frame). */
function wingCharms(ctx) {
  const [sx, sy] = SHOULDER;
  for (const [a, len] of FEATHERS) {
    const tx = sx + Math.cos(a) * len * 0.97, ty = sy + Math.sin(a) * len * 0.97;
    if (PEAK.cy + ty < 20) continue;
    const chain = 38;
    ctx.save();
    ctx.strokeStyle = ART.gold;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty + chain); ctx.stroke();
    ctx.restore();
    drawCrystalStar(ctx, tx, ty + chain + 14, 16, { glow: ART.neonPink });
  }
}

function forEachWing(ctx, fn) {
  for (const side of [1, -1]) {
    ctx.save();
    ctx.translate(PEAK.cx, PEAK.cy);
    ctx.scale(side, 1);
    fn(ctx);
    ctx.restore();
  }
}

function drawHalo(ctx) {
  ctx.save();
  const g = ctx.createRadialGradient(PEAK.cx, PEAK.cy, PEAK.haloR * 0.2, PEAK.cx, PEAK.cy, PEAK.haloR);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.6, 'rgba(255,244,252,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(PEAK.cx, PEAK.cy, PEAK.haloR, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#FFFFFF';
  ctx.shadowColor = ART.neonPink;
  ctx.shadowBlur = 44;
  ctx.beginPath(); ctx.arc(PEAK.cx, PEAK.cy, PEAK.haloR * 0.96, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawForegroundSparkles(ctx) {
  // mirrored pairs only: (x, y) and (2cx - x, y)
  const pts = [[260, 140, 16], [420, 930, 13], [140, 610, 11], [600, 1010, 10], [330, 380, 9], [760, 90, 10]];
  for (const [x, y, r] of pts) for (const px of [x, 2 * PEAK.cx - x]) {
    drawCrystalStar(ctx, px, y, r, { glow: ART.cyan, alpha: 0.95 });
  }
}

/** The H.peak still, fully opened. */
export function drawPeak(ctx, S) {
  const { pal } = S;
  drawRadiantBackground(ctx);                // layer 1
  drawRays(ctx);
  drawBokeh(ctx);
  drawCornerFalloff(ctx);                    // corners → deep indigo, under the stars
  drawStarSea(ctx);
  forEachWing(ctx, wingCloak);               // layer 2: subject
  forEachWing(ctx, wingRuffle);              // under the halo: it fades out near her face
  drawHalo(ctx);
  drawPrismRing(ctx);
  forEachWing(ctx, wingCharms);
  drawLightArch(ctx);                        // ∧ over wings + halo, behind her; apex visible above her head
  drawPoseSlot(ctx, 'pose_06_soar', PEAK.cx, PEAK.poseY, PEAK.poseH, { pal });
  drawForegroundSparkles(ctx);               // layer 3
}

const isPeak = (S) => Math.abs(S.t - S.tl.cue('H.peak')) < 0.5 / S.tl.FPS;

export default {
  palette: 'neon',
  enter: { type: 'cut', beats: 0, align: 'start' },
  // H.peak and the Solo carry no lyric; keyword lines of H (エンジェル / Internet girl / 2D girl) are in-frame
  keyword: (li, t, tl) => li === 44 || li === 46 || li === 48 || t >= tl.cue('H.flash1'),

  fx(S, fx) {
    if (!isPeak(S)) return;
    fx.face = true;
    fx.zoom = 1; fx.rot = 0; fx.shake = [0, 0];
    fx.aberration = 0; fx.rgbSplit = 0; fx.glitch = 0; fx.flash = 0;
    fx.vignette = 0;
    fx.glow = 0.3;
    fx.tint = [1, 0.97, 1];
  },

  render(ctx, S) {
    if (isPeak(S)) { drawPeak(ctx, S); return; }
    drawBackdrop(ctx, S.pal, { b: S.bGlobal, pools: 0.2 });
  },
};
