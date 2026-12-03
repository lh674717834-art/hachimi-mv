// A 开机 | A.boot → A.descend (bars 1-9) | palette boot | UI
// Cream paper, a grey client cold-boots. No saturated colour anywhere before A.descend (that frame is B's).
// Lyrics 0-4 are her monologue as grey serif bubbles inside the dialog (no subtitle band).
import { clamp, easeOutBack, easeOutCubic, easeOutExpo, lerp, pulse, shake } from '../engine/util.js';
import { FONT_MONO, FONT_SANS, FONT_SERIF, drawBackdrop, drawForegroundChrome, drawPoseSlot, drawStar4 } from '../components/visuals.js';

export const WIN = { x: 300, y: 150, w: 1320, h: 780, r: 28 };
export const HALO = { x: 960, y: 440 }; // grey star here == halo centre in B (match cut)
export const STAR_R_END = 98;           // grey star radius on the last A frame (54 + 18 + 26) → B starts here
const HEAD_H = 72, INPUT_H = 60, INPUT_PAD = 18;
const LOG_X = 350, LOG_Y = 280, LOG_LH = 42;
const DIV_X = 1080;
const BUB_X = 1110, BUB_W = 470, BUB_GAP = 18;
const BUB_BOTTOM = WIN.y + WIN.h - INPUT_H - INPUT_PAD * 2 - 6;
const F_JP = `600 27px ${FONT_SERIF}`, F_ZH = `500 20px ${FONT_SANS}`;

function wrap(ctx, text, maxW) {
  const out = [];
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; } else line += ch;
  }
  if (line) out.push(line);
  return out;
}

function drawShell(ctx, pal, k, a) {
  if (k <= 0 || a <= 0) return;
  const h = lerp(6, WIN.h, easeOutExpo(k));
  const w = lerp(WIN.w * 0.62, WIN.w, easeOutExpo(clamp(k * 1.6)));
  const cx = WIN.x + WIN.w / 2, cy = WIN.y + WIN.h / 2;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = pal.panel;
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, Math.min(WIN.r, h / 2));
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export default {
  palette: 'boot',
  mono: true,          // engine: no chromatic aberration / bloom → nothing can introduce colour fringes
  subtitles: 'none',
  bumpScale: 0.7,
  enter: { type: 'cut', beats: 0, align: 'start' },

  fx(S, fx) {
    const d = S.bs('A.fullHit');
    if (d >= 0 && d < 4) {
      const p = pulse(d, 3);
      fx.zoom += 0.045 * p;
      const sk = shake(d, 7 * p, 3);
      fx.shake = [fx.shake[0] + sk[0], fx.shake[1] + sk[1]];
    }
  },

  render(ctx, S) {
    const { tl, pal, copy, t } = S;
    const BEAT = tl.BEAT, FPS = tl.FPS;
    const tBoot = tl.cue('A.boot'), tBass = tl.cue('A.bassOut'), tFull = tl.cue('A.fullHit');
    const kick = S.hit('kick', 0.5);

    // ---- layer 1: paper
    drawBackdrop(ctx, pal, { b: S.bGlobal, pools: 0.10, grain: 0.10, mono: true });

    // ---- window shell (fast CRT open → ghosts)
    const openK = clamp((t - tBoot) / (2 * BEAT));
    if (openK < 1) S.ghost((tt, a) => drawShell(ctx, pal, clamp((tt - tBoot) / (2 * BEAT)), a));
    else drawShell(ctx, pal, 1, 1);
    if (openK <= 0) return;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(WIN.x, WIN.y, WIN.w, WIN.h, WIN.r);
    ctx.clip();
    const contentA = easeOutCubic(clamp((t - tBoot - BEAT) / BEAT));

    // ---- system log: warning line first, then one character per eighth note from bar 2
    ctx.globalAlpha = contentA;
    ctx.font = `500 24px ${FONT_MONO}`;
    ctx.fillStyle = pal.sub;
    ctx.fillText(copy.boot.warning, LOG_X, LOG_Y);
    const tType = tl.barT(2);
    let n = t >= tType ? Math.floor((t - tType) / (BEAT / 2)) + 1 : 0;
    let y = LOG_Y + LOG_LH * 1.5, curX = LOG_X, curY = y;
    ctx.fillStyle = pal.text;
    for (const line of copy.boot.log) {
      if (n <= 0) break;
      const chars = [...line];
      const shown = chars.slice(0, n).join('');
      ctx.fillText(shown, LOG_X, y);
      curX = LOG_X + ctx.measureText(shown).width; curY = y;
      n -= chars.length + 1; // the line break costs one eighth
      if (n > 0) { y += LOG_LH; curX = LOG_X; curY = y; }
    }
    if ((tl.beatPhase(t).beat * 2) % 2 < 1) {
      ctx.fillStyle = pal.sub;
      ctx.fillRect(curX + 4, curY - 21, 13, 26);
    }

    // ---- loading bar: A.bassOut → A.fullHit, fills in beat steps, folds away on the hit
    if (t >= tBass) {
      const prog = Math.floor(clamp((t - tBass) / (tFull - tBass)) * 12) / 12;
      const fold = 1 - easeOutCubic(clamp((t - tFull) / BEAT));
      if (fold > 0) {
        const bx = LOG_X, by = LOG_Y + LOG_LH * 7, bw = 520 * fold, bh = 16;
        ctx.globalAlpha = 1;
        ctx.strokeStyle = pal.line; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.stroke();
        ctx.fillStyle = pal.accent;
        ctx.beginPath(); ctx.roundRect(bx + 3, by + 3, Math.max(0, (bw - 6) * prog), bh - 6, 5); ctx.fill();
      }
    }

    // ---- her: grey four-point star (+ grey silhouette after the hit)
    const pop = (i, tt = t) => clamp((tt - tFull - (i * 3) / FPS) / BEAT); // stagger 3 frames
    if (t >= tFull) {
      const sa = 0.5 * easeOutCubic(pop(3));
      drawPoseSlot(ctx, 'pose_13_sleep', HALO.x, 690, 280, { pal, alpha: sa, silhouette: true });
    }
    const starIn = easeOutCubic(clamp((t - tl.barT(2)) / (4 * BEAT)));
    const dim = t >= tBass && t < tFull ? 0.55 : 1;
    const popK = t >= tFull ? easeOutBack(pop(4), 2.4) : 0;
    const ds = (t - tFull) / BEAT;
    const settle = t >= tFull ? Math.exp(-3 * ds) * Math.sin(ds * Math.PI * 2) * 0.07 : 0;
    const ant = clamp((t - tl.barT(9)) / tl.BAR); // last bar: wind-up into the match cut
    const r = (54 + 18 * popK + 26 * ant * ant) * (1 + 0.07 * kick + settle);
    ctx.globalAlpha = starIn * dim;
    drawStar4(ctx, HALO.x, HALO.y, r, S.bGlobal * 0.06 + ant * ant * Math.PI * 0.5, pal.text);

    // ---- UI assembles on A.fullHit (easeOutBack, staggered, with ghosts while moving)
    const drawUI = (tt, a) => {
      if (tt < tFull) return;
      const k0 = easeOutBack(pop(0, tt)), k1 = easeOutCubic(pop(1, tt)), k2 = easeOutBack(pop(2, tt));
      ctx.save();
      ctx.globalAlpha = a;
      // header strip
      ctx.save();
      ctx.translate(0, WIN.y);
      ctx.scale(1, Math.max(0, k0));
      ctx.fillStyle = pal.bg;
      ctx.fillRect(WIN.x, 0, WIN.w, HEAD_H);
      ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(WIN.x, HEAD_H); ctx.lineTo(WIN.x + WIN.w, HEAD_H); ctx.stroke();
      ctx.fillStyle = pal.line;
      ctx.beginPath(); ctx.arc(WIN.x + 46, HEAD_H / 2, 22, 0, Math.PI * 2); ctx.fill();
      drawStar4(ctx, WIN.x + 46, HEAD_H / 2, 13, 0, pal.panel);
      ctx.fillStyle = pal.sub;
      ctx.font = `600 22px ${FONT_MONO}`;
      ctx.fillText(copy.boot.session, WIN.x + 84, HEAD_H / 2 + 8);
      ctx.restore();
      // divider
      const top = WIN.y + HEAD_H + 22, bot = WIN.y + WIN.h - INPUT_H - INPUT_PAD * 2;
      ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(DIV_X, top); ctx.lineTo(DIV_X, lerp(top, bot, k1)); ctx.stroke();
      // input box
      const iy = WIN.y + WIN.h - INPUT_H - INPUT_PAD, iw = WIN.w - 60;
      ctx.save();
      ctx.translate(WIN.x + WIN.w / 2, iy + INPUT_H / 2);
      ctx.scale(lerp(0.82, 1, k2), Math.max(0, k2));
      ctx.fillStyle = pal.bg; ctx.strokeStyle = pal.line; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(-iw / 2, -INPUT_H / 2, iw, INPUT_H, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal.sub;
      ctx.font = `500 22px ${FONT_MONO}`;
      ctx.fillText(copy.boot.cmd, -iw / 2 + 26, 8);
      ctx.restore();
      ctx.restore();
    };
    if (t < tFull + 2 * BEAT) S.ghost(drawUI); else drawUI(t, 1);
    if (t >= tFull && tl.beatPhase(t).frac < 0.5) { // input caret blinks on the beat
      ctx.globalAlpha = 1;
      ctx.font = `500 22px ${FONT_MONO}`;
      const cx = WIN.x + 56 + ctx.measureText(copy.boot.cmd).width;
      ctx.fillStyle = pal.text;
      ctx.fillRect(cx, WIN.y + WIN.h - INPUT_H - INPUT_PAD + 17, 3, 26);
    }

    // ---- monologue bubbles: lyrics 0-4, newest at the bottom pushes older ones up
    const bubbles = [];
    for (let i = 0; i <= 4; i++) {
      const L = tl.lyric(i);
      if (t < L.t - 4 / FPS) continue; // ghosts may start a few frames early
      ctx.font = F_JP; const lj = wrap(ctx, L.jp, BUB_W - 48);
      ctx.font = F_ZH; const lz = wrap(ctx, L.zh, BUB_W - 48);
      bubbles.push({ L, lj, lz, h: 30 + lj.length * 40 + lz.length * 29 + 12 });
    }
    const drawBubble = (bb, bottom, tt, a) => {
      const age = (tt - bb.L.t) / BEAT;
      if (age < 0) return;
      const s = easeOutBack(clamp(age / 0.75));
      const y0 = bottom - bb.h;
      ctx.save();
      ctx.globalAlpha = a * clamp(age * 3) * clamp((y0 - (WIN.y + HEAD_H)) / 60 + 0.4);
      ctx.translate(BUB_X, bottom);
      ctx.scale(lerp(0.85, 1, s), lerp(0.85, 1, s));
      ctx.fillStyle = pal.bg; ctx.strokeStyle = pal.line; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(0, -bb.h, BUB_W, bb.h, 22); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-16, -8); ctx.lineTo(18, -12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal.text; ctx.font = F_JP;
      bb.lj.forEach((ln, j) => ctx.fillText(ln, 24, -bb.h + 44 + j * 40));
      ctx.fillStyle = pal.sub; ctx.font = F_ZH;
      bb.lz.forEach((ln, j) => ctx.fillText(ln, 24, -bb.h + 44 + bb.lj.length * 40 + 2 + j * 29));
      ctx.restore();
    };
    const layout = (tt) => {
      let cursor = BUB_BOTTOM;
      const out = [];
      for (let j = bubbles.length - 1; j >= 0; j--) {
        const bb = bubbles[j];
        out.push([bb, cursor]);
        cursor -= (bb.h + BUB_GAP) * easeOutExpo(clamp((tt - bb.L.t) / (0.5 * BEAT)));
      }
      return out;
    };
    const newest = bubbles[bubbles.length - 1];
    const moving = newest && t - newest.L.t < 0.5 * BEAT;
    if (moving) S.ghost((tt, a) => { for (const [bb, bottom] of layout(tt)) drawBubble(bb, bottom, tt, a); });
    else for (const [bb, bottom] of layout(t)) drawBubble(bb, bottom, t, 1);
    ctx.restore(); // window clip

    // ---- layer 3: crop marks + motes
    drawForegroundChrome(ctx, pal, S.bGlobal, { high: S.hit('hat', 0.5), mono: true, motes: 12, alpha: 0.6 });
  },
};
