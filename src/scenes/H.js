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
// SIGNED OFF 2026-12-03: H.peak = v10 (archive/peak_v10_signed_20261203/). Next: H section animation leading into it.
// ROUND 2 (2026-12-03): H section animated H.retry → H.peak (see the block after drawPeak). drawPeak and every
// function it calls are unchanged; the H.peak frame still renders through drawPeak only.
import { clamp, easeInCubic, easeInOutCubic, easeOutBack, easeOutCubic, easeOutExpo, lerp, pulse, rand, shake } from '../engine/util.js';
import { FONT_SERIF, W, H, drawArch, drawPoseSlot, drawStar4 } from '../components/visuals.js';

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

// ══ H section animation (round 2) ══════════════════════════════════════════════════════════════════════
// Shot 1  H.retry → H.unflip   ripple clears G, ∨ (logo upside down), backlit silhouette rises, lyrics 40-43 band
// Shot 2  H.unflip → H.starSea ∨ flips to ∧ (match), pose_06★ rises, wings unfold; keyword lines 44/46/48 in frame;
//                              last bar she gathers into a crystal star
// Shot 3  H.starSea → H.flash1 star bursts into the 5-ring star sea (rings staggered 3 frames), trails at full speed
// Solo    H.flash1..4 → H.peak  4 flashback cards (star / 👍👎 / ∨ / Retry), key caps light per keys[] onset;
//                              bar 138 collapses everything into the signed still (rotations → 0, veil → 0)
// Colour ratchet: a deep-indigo veil over the stage (not over her) whose opacity only falls inside each shot;
// each phrase ends richer than the last. The peak frame itself is drawPeak, untouched.
const SIL_LIGHT = '#E9DEFF';   // backlit silhouette on the dark stage (shot 1)
const SIL_DARK = ART.cloak;    // silhouette against the white halo (shot 3, bar 138)
const ARCH_MID = (PEAK.logo.apexY + PEAK.logo.footY) / 2;
const KEYWORDS = { 44: 'エンジェル', 46: 'Internet girl', 48: '2D girl' };
const GHOST_F = [[4, 0.16], [2, 0.3]]; // same as engine GHOSTS (frames back, alpha)
const FG_SPARKS = [[260, 140, 16], [420, 930, 13], [140, 610, 11], [600, 1010, 10], [330, 380, 9], [760, 90, 10]]; // = drawForegroundSparkles
const N_KEYS = 12, KEY_W = 82, KEY_GAP = 14, KEY_Y = 992, KEY_H = 54;
const CARD = { x: 960, y: 470, w: 820, h: 560, r: 36 };
const FLASHES = ['H.flash1', 'H.flash2', 'H.flash3', 'H.flash4'];

function phase(S) {
  const { tl, t } = S;
  const c = (id) => tl.cue(id);
  if (t < c('H.unflip')) return { shot: 1, k: tl.between('H.retry', 'H.unflip', t), b: S.bs('H.retry') };
  if (t < c('H.starSea')) return { shot: 2, k: tl.between('H.unflip', 'H.starSea', t), b: S.bs('H.unflip') };
  if (t < c('H.flash1')) return { shot: 3, k: tl.between('H.starSea', 'H.flash1', t), b: S.bs('H.starSea') };
  let card = 0;
  for (let i = 0; i < 4; i++) if (t >= c(FLASHES[i])) card = i;
  const peakT = c('H.peak'), endBarT = tl.barT(138);
  const cs = c(FLASHES[card]), ce = card < 3 ? c(FLASHES[card + 1]) : peakT;
  return { shot: 4, card, k: clamp((t - cs) / (ce - cs)), b: (t - cs) / tl.BEAT,
    g: easeInOutCubic(clamp((t - endBarT) / (peakT - endBarT))) };
}

/** 0..1 colour intensity of the stage; rises monotonically inside every shot. */
function intensity(P) {
  if (P.shot === 1) return lerp(0.2, 0.45, P.k);
  if (P.shot === 2) return lerp(0.42, 0.76, P.k);
  if (P.shot === 3) return lerp(0.62, 0.86, P.k);
  // Solo = one 8-bar phrase (bars 131-138), per-card ramps from SOLO_I; bar 138 converges on 0.97.
  const r = SOLO_I[P.card] || SOLO_I[SOLO_I.length - 1];
  return lerp(lerp(r[0], r[1], P.k), 0.97, P.g);
}
// Per-card [start, end] stage intensity for the solo (star / 👍👎 / ∨ / Retry). The card art carries very
// different colour, so one shared ramp can't hold the ratchet: v1 0.84→0.92 let 👍👎 out-colour H.peak
// (flash_check C 0.210 vs 0.203); v2 0.70→0.80 made star end 0.176 < shot 3's 0.180 and ∨ 0.179 < 👍👎 0.183.
// Tuned against tools/ratchet_h.py: each card ends above the previous one, every card max stays below H.peak.
const SOLO_I = [[0.74, 0.79], [0.74, 0.78], [0.82, 0.87], [0.775, 0.80]];

function drawStreaks(ctx, dist, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (let i = 0; i < 44; i++) {
    const len = 90 + rand(6102, i) * 260, span = H + len;
    const v = 0.6 + rand(6103, i) * 0.8;
    const x = 20 + rand(6101, i) * (W - 40);
    const y = ((((rand(6104, i) * span + dist * v) % span) + span) % span) - len; // falling trails = she rises
    const col = NEON[i % NEON.length];
    const g = ctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.75, rgba(col, 0.55 * alpha));
    g.addColorStop(1, `rgba(255,255,255,${0.9 * alpha})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 2 + rand(6105, i) * 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke();
  }
  ctx.restore();
}

/** drawStarSea with burst radius k (rings staggered 3 frames), counter-rotating rings, breathing. */
function drawStarSeaAnim(ctx, { t0, t, rot, breathe, FPS, BEAT }) {
  PEAK.rings.forEach(([r, n, sr], ri) => {
    const k = easeOutBack(clamp((t - t0 - (ri * 3) / FPS) / (1.2 * BEAT)), 1.2);
    if (k <= 0.001) return;
    const rr = r * k * breathe, ar = rot * (ri % 2 ? -1 : 1);
    const srr = sr * clamp(k * 1.4, 0, 1.1);
    for (let j = 0; j < n; j++) {
      const a = -Math.PI / 2 + (j / n) * Math.PI * 2 + ar;
      const x = PEAK.cx + Math.cos(a) * rr * 1.18, y = PEAK.cy + Math.sin(a) * rr * 0.92;
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
      if (Math.hypot(x - PEAK.cx, y - PEAK.logo.apexY) < 70) continue;
      const m = ringMirror(j, n);
      const col = NEON[(m + ri) % NEON.length];
      if (ri < 2 || (m + ri) % 3 === 0) drawCrystalStar(ctx, x, y, srr * 1.15, { glow: col });
      else { ctx.globalAlpha = 0.95; drawStar4(ctx, x, y, srr, 0, col, col); ctx.globalAlpha = 1; }
    }
  });
}

// wing unfold: k = 0 folded down to nothing at the shoulder, 1 = signed fan; flap = extra rotation (secondary motion)
function wingXf(c, k, flap) {
  c.translate(SHOULDER[0], SHOULDER[1]);
  c.rotate((1 - k) * 0.9 + flap);
  c.scale(k, k);
  c.translate(-SHOULDER[0], -SHOULDER[1]);
}

function drawArchFlip(ctx, s, alpha) {
  if (Math.abs(s) < 0.03 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, ARCH_MID);
  ctx.scale(1, s); // s = -1 → ∨ (the logo upside down), +1 → ∧
  ctx.translate(0, -ARCH_MID);
  drawLightArch(ctx);
  ctx.restore();
}

function drawGlow(ctx, x, y, r, a) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,240,252,${a})`);
  g.addColorStop(0.5, `rgba(255,143,221,${a * 0.45})`);
  g.addColorStop(1, 'rgba(255,143,221,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}

/** The peak's layer stack, parameterised. Veil goes over the stage, under her. */
function drawStage(ctx, p) {
  const { cx, cy } = PEAK;
  drawRadiantBackground(ctx);
  ctx.save();
  ctx.globalAlpha = p.rays;
  ctx.translate(cx, cy); ctx.rotate(p.raysRot); ctx.translate(-cx, -cy);
  drawRays(ctx);
  ctx.restore();
  ctx.save(); ctx.globalAlpha = p.bokeh; drawBokeh(ctx); ctx.restore();
  drawStreaks(ctx, p.dist, p.streaks);
  drawCornerFalloff(ctx);
  if (p.sea) drawStarSeaAnim(ctx, p.sea);
  const wk = p.wings || 0, flap = p.flap || 0;
  if (wk > 0.01) {
    forEachWing(ctx, (c) => { wingXf(c, wk, flap); wingCloak(c); });
    forEachWing(ctx, (c) => { wingXf(c, wk, flap); wingRuffle(c); });
  }
  if (p.halo > 0.02) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(p.halo, p.halo); ctx.translate(-cx, -cy);
    drawHalo(ctx);
    drawPrismRing(ctx);
    ctx.restore();
  }
  if (wk > 0.01) forEachWing(ctx, (c) => { wingXf(c, wk, flap); wingCharms(c); });
  if (p.arch) {
    for (const [s, a] of p.arch.ghosts || []) drawArchFlip(ctx, s, a * p.arch.alpha);
    drawArchFlip(ctx, p.arch.s, p.arch.alpha);
  }
  ctx.save();
  ctx.fillStyle = `rgba(22,12,69,${(1 - p.I) * 0.92})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawHer(ctx, S, { mode, y, scale = 1, alpha = 1, rot = 0, col = SIL_DARK }) {
  if (alpha <= 0.01 || scale <= 0.01) return;
  const sil = mode === 'sil';
  drawPoseSlot(ctx, 'pose_06_soar', PEAK.cx, y, PEAK.poseH,
    { pal: sil ? { ...S.pal, sub: col } : S.pal, alpha, scale, rot, silhouette: sil });
}

function drawSparklesAnim(ctx, a, b) {
  if (a <= 0.01) return;
  FG_SPARKS.forEach(([x, y, r], i) => {
    const tw = 0.85 + 0.15 * Math.sin(b * Math.PI * 0.5 + i);
    for (const px of [x, 2 * PEAK.cx - x]) drawCrystalStar(ctx, px, y, r * tw, { glow: ART.cyan, alpha: 0.95 * a });
  });
}

/** Retry button, icon only (↻): no text on screen that isn't lyric or copy. */
function drawRetryButton(ctx, x, y, s, alpha) {
  if (alpha <= 0.01 || s <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(s, s);
  const w = 300, h = 100;
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, ART.cyan); g.addColorStop(0.5, ART.lilac); g.addColorStop(1, ART.neonPink);
  ctx.shadowColor = ART.neonPink; ctx.shadowBlur = 30;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.stroke();
  const R = 26, a0 = -Math.PI / 2 + 0.4, a1 = -Math.PI / 2 - 0.4 + Math.PI * 2;
  ctx.strokeStyle = ART.deep; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.stroke();
  const px = Math.cos(a1) * R, py = Math.sin(a1) * R, tx = -Math.sin(a1), ty = Math.cos(a1), nx = Math.cos(a1), ny = Math.sin(a1);
  ctx.fillStyle = ART.deep;
  ctx.beginPath();
  ctx.moveTo(px + tx * 17, py + ty * 17);
  ctx.lineTo(px + nx * 13, py + ny * 13);
  ctx.lineTo(px - nx * 13, py - ny * 13);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCursor(ctx, x, y, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y); ctx.scale(1.6, 1.6);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 26); ctx.lineTo(6, 20); ctx.lineTo(10.5, 30); ctx.lineTo(14.5, 28.2); ctx.lineTo(10, 18.5); ctx.lineTo(18, 18.5);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.strokeStyle = ART.deep; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}

/** H.retry: the press, then a ripple that clears G's dark from the button outward. b = beats since H.retry. */
function drawRetryOpen(ctx, S, b) {
  const R = 2300 * easeOutExpo(clamp(b / 1.5));
  if (R < 2250) {
    ctx.save();
    ctx.fillStyle = S.pal.bg;
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(960, 540, Math.max(1, R), 0, Math.PI * 2);
    ctx.fill('evenodd');
    ctx.restore();
  }
  const B = S.tl.BEAT, t0 = S.tl.cue('H.retry');
  S.ghost((tt, a) => {
    const bb = (tt - t0) / B;
    if (bb < 0) return;
    [ART.cyan, ART.neonPink, '#FFFFFF'].forEach((col, j) => {
      const k = clamp((bb - j * 0.12) / 1.5);
      if (k <= 0 || k >= 1) return;
      ctx.save();
      ctx.globalAlpha = a * (1 - k);
      ctx.strokeStyle = col; ctx.lineWidth = 12 - j * 3;
      ctx.shadowColor = col; ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.arc(960, 540, 2300 * easeOutExpo(k), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
    const fade = 1 - clamp((bb - 0.2) / 0.6);
    drawRetryButton(ctx, 960, 540, 0.92 + 0.3 * easeOutExpo(clamp(bb / 0.6)), a * fade);
    drawCursor(ctx, 1010, 556, a * fade);
  });
}

/** Keyword lyric as in-frame type, one character per sixteenth; the keyword itself is the big part. */
function drawKeywordLine(ctx, S, li, tCap) {
  const { tl, t } = S, B = tl.BEAT;
  const L = tl.lyric(li), kw = KEYWORDS[li];
  const end = Math.min(L.end, tCap);
  if (t < L.t - 4 / tl.FPS || t >= end) return;
  const chars = [...L.jp];
  const ks = chars.join('').indexOf(kw);
  if (ks < 0) throw new Error(`[H] keyword "${kw}" not in lyric #${li}`);
  const isK = (j) => j >= ks && j < ks + [...kw].length;
  const fN = `800 60px ${FONT_SERIF}`, fK = `900 124px ${FONT_SERIF}`;
  const widths = chars.map((ch, j) => { ctx.font = isK(j) ? fK : fN; return ctx.measureText(ch).width; });
  const total = widths.reduce((s, w) => s + w, 0);
  const out = easeInCubic(clamp((t - (end - B)) / B));
  const draw = (tt, a) => {
    let x = 960 - total / 2;
    chars.forEach((ch, j) => {
      const k = clamp(((tt - L.t) / B - j * 0.25) / 0.5);
      if (k > 0) {
        const big = isK(j), s = lerp(2.2, 1, easeOutBack(k, 2.2));
        ctx.save();
        ctx.globalAlpha = a * clamp(k * 4) * (1 - out);
        ctx.translate(x + widths[j] / 2, 1010 + out * 80);
        ctx.scale(s, s);
        ctx.font = big ? fK : fN;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.lineWidth = big ? 12 : 8;
        ctx.strokeStyle = ART.deep;
        ctx.strokeText(ch, 0, 0);
        ctx.shadowColor = big ? ART.neonPink : ART.cyan; ctx.shadowBlur = 24;
        ctx.fillStyle = big ? '#FFFFFF' : ART.sakura;
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      }
      x += widths[j];
    });
  };
  if ((t - L.t) / B < (chars.length - 1) * 0.25 + 0.6) S.ghost(draw); else draw(t, 1);
}

const keyCap = (i) => Math.floor(rand(7301, i) * N_KEYS);

/** Solo key caps: one lights per keys[] onset (small area, not a flash) and throws a little star dust. */
function drawKeys(ctx, S, alpha) {
  if (alpha <= 0.01) return;
  const { tl, t } = S, B = tl.BEAT;
  const x0 = 960 - (N_KEYS * KEY_W + (N_KEYS - 1) * KEY_GAP) / 2;
  const recent = tl.hitsIn('keys', t - 2 * B, t + 1e-9);
  const lit = new Float64Array(N_KEYS);
  for (const h of recent) { const j = keyCap(h.i); lit[j] = Math.max(lit[j], h.s * Math.exp((-3 * (t - h.t)) / (0.6 * B))); }
  ctx.save();
  for (let j = 0; j < N_KEYS; j++) {
    const x = x0 + j * (KEY_W + KEY_GAP), Lk = clamp(lit[j]), col = NEON[j % NEON.length], y = KEY_Y - 4 * Lk;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ART.cloak;
    ctx.strokeStyle = rgba(col, 0.55 + 0.45 * Lk);
    ctx.lineWidth = 3;
    ctx.shadowColor = col; ctx.shadowBlur = 30 * Lk;
    ctx.beginPath(); ctx.roundRect(x, y, KEY_W, KEY_H, 10); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    if (Lk > 0.02) {
      ctx.globalAlpha = alpha * Lk;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.roundRect(x + 6, y + 6, KEY_W - 12, KEY_H - 12, 7); ctx.fill();
    }
  }
  for (const h of recent) {
    const dt = (t - h.t) / B;
    if (dt > 1.6) continue;
    const j = keyCap(h.i), xc = x0 + j * (KEY_W + KEY_GAP) + KEY_W / 2;
    for (let m = 0; m < 5; m++) {
      const vx = (rand(7400 + h.i, m) - 0.5) * 120, vy = 140 + rand(7500 + h.i, m) * 160;
      ctx.globalAlpha = alpha * (1 - dt / 1.6) * clamp(h.s + 0.3);
      drawStar4(ctx, xc + vx * dt, KEY_Y - 10 - vy * dt + 40 * dt * dt, 5 + 5 * rand(7600 + h.i, m), dt * 2, NEON[(j + m) % NEON.length]);
    }
  }
  ctx.restore();
}

/** Solo flashback card. card 0 star, 1 👍👎, 2 ∨, 3 Retry. b = beats since the card's cue. */
function drawCard(ctx, S, card, b, scale, alpha) {
  if (scale <= 0.01 || alpha <= 0.01) return;
  const kick = S.hit('kick', 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(CARD.x, CARD.y);
  ctx.scale(scale, scale);
  ctx.shadowColor = ART.neonPink; ctx.shadowBlur = 40;
  ctx.fillStyle = 'rgba(28,16,80,0.6)';
  ctx.beginPath(); ctx.roundRect(-CARD.w / 2, -CARD.h / 2, CARD.w, CARD.h, CARD.r); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = ART.gold; ctx.lineWidth = 5; ctx.stroke();
  ctx.globalAlpha = alpha * 0.6;
  ctx.strokeStyle = ART.goldHi; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(-CARD.w / 2 + 14, -CARD.h / 2 + 14, CARD.w - 28, CARD.h - 28, CARD.r - 10); ctx.stroke();
  ctx.globalAlpha = alpha;
  if (card === 0) {
    const r = 175 * (1 + 0.06 * kick);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, ART.cyan); g.addColorStop(0.5, ART.cornflower); g.addColorStop(1, ART.neonPink);
    drawStar4(ctx, 0, 0, r, b * 0.12, g, ART.neonPink);
    drawStar4(ctx, 0, 0, r * 0.32, b * 0.12, '#FFFFFF');
  } else if (card === 1) {
    const up = Math.floor(b) % 2 === 0;
    ctx.font = '190px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [ch, x, on] of [['👍', -175, up], ['👎', 175, !up]]) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(on ? 1.12 + 0.05 * kick : 0.88, on ? 1.12 + 0.05 * kick : 0.88);
      ctx.globalAlpha = alpha * (on ? 1 : 0.55);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }
  } else if (card === 2) {
    drawArch(ctx, 0, 10, 560, 300, -1, { stroke: ART.cyan, width: 24, glow: ART.neonPink, alpha });
    drawArch(ctx, 0, 10, 560, 300, -1, { stroke: '#FFFFFF', width: 7, alpha });
  } else {
    const cb = b % 4, press = pulse(cb, 6);
    drawRetryButton(ctx, 0, 0, 1.3 * (1 - 0.08 * press), alpha);
    if (cb < 1.2) {
      const k = clamp(cb / 1.2);
      ctx.save();
      ctx.globalAlpha = alpha * (1 - k);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.roundRect(-195 - 60 * k, -65 - 60 * k, 390 + 120 * k, 130 + 120 * k, 65 + 60 * k); ctx.stroke();
      ctx.restore();
    }
    drawCursor(ctx, 70 - 8 * press, 30 - 8 * press, alpha);
  }
  ctx.restore();
}

function renderAnim(ctx, S) {
  const { tl, t } = S, B = tl.BEAT, FPS = tl.FPS;
  const P = phase(S), I = intensity(P);
  const kick = S.hit('kick', 0.5);
  const tStar = tl.cue('H.starSea'), tU = tl.cue('H.unflip');
  const spin = (t - tStar) / B; // rays / rings rotation clock shared by shot 3 and the solo (continuous)

  if (P.shot === 1) {
    drawStage(ctx, { I, rays: 0.4, raysRot: P.b * 0.004, bokeh: 0.5, dist: P.b * 45, streaks: 0.8, halo: 0, arch: { s: -1, alpha: 0.6 } });
    const y = lerp(1250, 830, easeOutCubic(P.k)) + Math.sin((P.b * Math.PI) / 4) * 10;
    drawGlow(ctx, PEAK.cx, y - 200, 300, 0.35 + 0.1 * kick);
    drawHer(ctx, S, { mode: 'sil', col: SIL_LIGHT, y, scale: 0.8, alpha: 0.9 });
    if (P.b < 2) drawRetryOpen(ctx, S, P.b);
  } else if (P.shot === 2) {
    const flipAt = (tt) => { const bb = (tt - tU) / B; return bb < 0 ? -1 : lerp(-1, 1, easeOutBack(clamp(bb), 1.4)); };
    const ghosts = P.b < 1.2 ? GHOST_F.map(([f, a]) => [flipAt(t - f / FPS), a]) : [];
    const open = easeOutBack(clamp((P.b - 1) / 3), 1.3), haloK = easeOutExpo(clamp(P.b / 2));
    const gather = easeInCubic(clamp((t - tl.barT(122)) / tl.BAR));
    drawStage(ctx, { I, rays: lerp(0.55, 1, P.k), raysRot: P.b * 0.003, bokeh: 0.8, dist: P.b * 90, streaks: 0.85,
      wings: open * (1 - 0.15 * gather), flap: Math.sin((P.b * Math.PI) / 2) * 0.03 * clamp(open),
      halo: haloK * (1 + 0.02 * kick), arch: { s: flipAt(t), alpha: 1, ghosts } });
    const herAt = (tt, a) => {
      const bb = (tt - tU) / B;
      if (bb < 0) return;
      const rise = easeOutBack(clamp(bb / 6), 1.2);
      const bob = Math.sin((bb * Math.PI) / 4) * 8 * clamp(bb / 6);
      const y = lerp(lerp(1500, PEAK.poseY, rise) + bob, PEAK.cy, gather);
      drawHer(ctx, S, { mode: 'full', y, scale: 1 - 0.85 * gather, alpha: a * (1 - 0.9 * gather), rot: Math.sin((bb * Math.PI) / 8) * 0.012 * clamp(bb / 6) });
    };
    if (P.b < 3) S.ghost(herAt); else herAt(t, 1);
    if (gather > 0) {
      ctx.save();
      ctx.translate(PEAK.cx, PEAK.cy);
      ctx.rotate(gather * Math.PI * 0.5);
      drawCrystalStar(ctx, 0, 0, 30 + 150 * gather, { glow: ART.neonPink, alpha: clamp(gather * 3) });
      ctx.restore();
    }
    drawSparklesAnim(ctx, haloK, P.b);
  } else if (P.shot === 3) {
    drawStage(ctx, { I, rays: 1, raysRot: spin * 0.003, bokeh: 1, dist: P.b * 190, streaks: 1,
      sea: { t0: tStar, t, rot: spin * 0.006, breathe: 1 + 0.015 * kick, FPS, BEAT: B },
      wings: 1, flap: Math.sin((P.b * Math.PI) / 2) * 0.035, halo: 1 + 0.02 * kick, arch: { s: 1, alpha: 1 } });
    const y = lerp(700, 600, easeOutCubic(P.k)) + Math.sin((P.b * Math.PI) / 4) * 10;
    drawHer(ctx, S, { mode: 'sil', col: SIL_DARK, y, alpha: 0.9 });
    drawSparklesAnim(ctx, 1, P.b);
    if (P.b < 1.5) S.ghost((tt, a) => { // the gathered star bursts
      const k = clamp((tt - tStar) / B / 1.5);
      if (k <= 0 || k >= 1) return;
      ctx.save();
      ctx.globalAlpha = a * (1 - k);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 24 * (1 - k) + 4;
      ctx.shadowColor = ART.neonPink; ctx.shadowBlur = 40;
      ctx.beginPath(); ctx.arc(PEAK.cx, PEAK.cy, lerp(120, 1500, easeOutExpo(k)), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
  } else {
    const g = P.g, live = 1 - g; // bar 138: everything settles into the signed still
    drawStage(ctx, { I, rays: 1, raysRot: spin * 0.003 * live, bokeh: 1, dist: S.bs('H.flash1') * 120, streaks: live,
      sea: { t0: tStar, t, rot: spin * 0.006 * live, breathe: 1 + 0.015 * kick * live, FPS, BEAT: B },
      wings: 1, flap: Math.sin((S.bs('H.flash1') * Math.PI) / 2) * 0.035 * live, halo: 1 + 0.02 * kick * live, arch: { s: 1, alpha: 1 } });
    if (g > 0) drawHer(ctx, S, { mode: 'sil', col: SIL_DARK, y: lerp(760, PEAK.poseY, easeOutCubic(g)), alpha: g });
    drawSparklesAnim(ctx, 1, P.b);
    const cardAt = (tt, a) => {
      const bb = (tt - tl.cue(FLASHES[P.card])) / B;
      if (bb < 0) return;
      drawCard(ctx, S, P.card, bb, lerp(0.55, 1, easeOutBack(clamp(bb / 0.5), 1.8)) * (1 - easeInCubic(g)), a * live);
    };
    if (P.b < 0.6) S.ghost(cardAt); else cardAt(t, 1);
    drawKeys(ctx, S, live);
  }
  for (const li of [44, 46, 48]) drawKeywordLine(ctx, S, li, tStar);
}

export default {
  palette: 'neon',
  // H.retry = H.takeoff: cut + hit on the press frame; the zoom-blur feel is in-scene (ripple + trails)
  enter: { type: 'cut', beats: 0, align: 'start', hit: { zoom: 0.1, shake: 6, flash: 0.3 } },
  // H.peak and the Solo carry no lyric; keyword lines of H (エンジェル / Internet girl / 2D girl) are in-frame
  keyword: (li, t, tl) => li === 44 || li === 46 || li === 48 || t >= tl.cue('H.flash1'),

  fx(S, fx) {
    if (isPeak(S)) {
      fx.face = true;
      fx.zoom = 1; fx.rot = 0; fx.shake = [0, 0];
      fx.aberration = 0; fx.rgbSplit = 0; fx.glitch = 0; fx.flash = 0;
      fx.vignette = 0;
      fx.glow = 0.3;
      fx.tint = [1, 0.97, 1];
      return;
    }
    fx.face = true; // she is on screen (art or silhouette) for the whole section: no glitch / RGB split
    const hitAt = (id, zoom, sh, flash, seed) => {
      const db = S.bs(id);
      if (db < 0 || db > 4) return;
      const p = pulse(db, 3);
      fx.zoom += zoom * p;
      const sk = shake(db, sh * p, seed);
      fx.shake = [fx.shake[0] + sk[0], fx.shake[1] + sk[1]];
      if (flash) fx.flash = Math.max(fx.flash, flash * pulse(db, 2.2)); // ≥ 6-frame decay (§7)
    };
    hitAt('H.unflip', 0.05, 4, 0.22, 2);
    hitAt('H.starSea', 0.09, 8, 0.3, 3);
    FLASHES.forEach((id, i) => hitAt(id, 0.05, 4, 0.2, 4 + i));
    for (const li of [44, 46, 48]) { // the keyword landing is the phrase's visual high point: zoom only, no flash
      const L = S.tl.lyric(li);
      const ks = [...L.jp].join('').indexOf(KEYWORDS[li]);
      const d = (S.t - L.t) / S.tl.BEAT - ks * 0.25 - 0.5;
      if (d >= 0 && d < 3) fx.zoom += 0.03 * pulse(d, 3);
    }
    const P = phase(S);
    if (P.shot === 4 && P.g > 0) { // bar 138 converges on the peak's fx
      const g = P.g, tint = [1, 0.97, 1];
      fx.zoom = lerp(fx.zoom, 1, g);
      fx.shake = [fx.shake[0] * (1 - g), fx.shake[1] * (1 - g)];
      fx.aberration = lerp(fx.aberration, 0, g);
      fx.vignette = lerp(fx.vignette, 0, g);
      fx.glow = lerp(fx.glow, 0.3, g);
      fx.tint = fx.tint.map((v, i) => lerp(v, tint[i], g));
    }
  },

  render(ctx, S) {
    if (isPeak(S)) { drawPeak(ctx, S); return; }
    renderAnim(ctx, S);
  },
};
