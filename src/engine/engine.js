// Shared engine (BRIEF v2 §4). One scene per section (A..I); renderFrame(t) is a pure function of t.
// All scene drawing is in logical 1920x1080 px; layers are physical (x scale) via setTransform.
import { createTimeline } from './timeline.js';
import { Post } from './post.js';
import { clamp, pulse, shake } from './util.js';
import { W, H, drawBackdrop, drawSubtitleBar, preloadPoses } from '../components/visuals.js';
import { SCENES } from '../scenes/index.js';

export const POSES = [
  'pose_01_wink', 'pose_02_smug', 'pose_03_heart', 'pose_04_panic', 'pose_05_shy', 'pose_06_soar', 'pose_07_peek',
  'pose_08_reach', 'pose_09_keys', 'pose_10_wave', 'pose_11_back', 'pose_12_point', 'pose_13_sleep',
];
const GHOSTS = [[4, 0.16], [2, 0.3]]; // [frames back, alpha] — BRIEF §8.4 (t-0.03, t-0.06 at 60 fps)

async function getJson(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`[engine] ${url}: HTTP ${r.status}`);
  return r.json();
}

export async function createEngine(canvas, { scale = 1, base = '/hachimi-mv/' } = {}) {
  const cfg = await getJson(base + 'config.json');
  const P = cfg.paths;
  const [cues, hits, lyrics, copy] = await Promise.all([P.cues, P.hits, P.lyrics, P.copy].map(getJson));
  const tl = createTimeline(cues, hits, lyrics, copy);
  const poses = await preloadPoses(POSES, base + 'assets/');
  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  const PW = Math.round(W * scale), PH = Math.round(H * scale);
  const post = new Post(canvas);
  post.resize(PW, PH, W, H);
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = PW; c.height = PH;
    return { canvas: c, ctx: c.getContext('2d') };
  };
  const layerA = mk(), layerB = mk(), layerHud = mk();

  const palette = (name) => {
    const p = cfg.palettes[name];
    if (!p) throw new Error(`[engine] unknown palette "${name}"`);
    return p;
  };

  // ---- scenes and their entry-transition windows (transition lengths in beats) ----
  const raw = tl.sections.map((s, i) => {
    const impl = SCENES[s.id] || null;
    return {
      i, id: s.id, impl,
      start: tl.secStart(s.id), end: tl.secEnd(s.id),
      palette: (impl && impl.palette) || cfg.sectionPalette[s.id],
      enter: (impl && impl.enter) || { type: 'cut', beats: 0, align: 'start' },
    };
  });
  const scenes = raw.map((s, i) => {
    const dur = (s.enter.beats || 0) * tl.BEAT;
    let lead = 0, tail = 0;
    if (i > 0 && dur > 0) {
      if (s.enter.align === 'end') lead = dur;
      else if (s.enter.align === 'center') { lead = dur / 2; tail = dur / 2; }
      else tail = dur;
      lead = Math.min(lead, (raw[i - 1].end - raw[i - 1].start) * 0.45);
      tail = Math.min(tail, (s.end - s.start) * 0.45);
    }
    return { ...s, tStart: s.start - lead, tEnd: s.start + tail, span: lead + tail };
  });
  const sceneIndexAt = (t) => {
    let ans = 0;
    for (let i = 0; i < scenes.length; i++) if (t >= scenes[i].start - 1e-9) ans = i;
    return ans;
  };

  function makeState(sc, t, pal, fx) {
    return {
      t, tl, cfg, copy, pal, fx, scale, W, H,
      sec: sc.id,
      b: (t - sc.start) / tl.BEAT,                 // beats since this section started
      bGlobal: (t - tl.T0) / tl.BEAT,              // beats since bar 1 beat 1
      k: clamp((t - sc.start) / (sc.end - sc.start)),
      since: (id) => tl.since(id, t),
      bs: (id) => tl.beatsSince(id, t),
      hit: (kind, decayBeats) => tl.hit(kind, t, decayBeats),
      palette,
      /** Draw a fast-moving element with two trailing ghosts: draw(tt, alpha). */
      ghost(draw) {
        for (const [f, a] of GHOSTS) draw(t - f / tl.FPS, a);
        draw(t, 1);
      },
    };
  }

  function baseFx(sc, t) {
    const pal = palette(sc.palette);
    const imp = sc.impl || {};
    const kick = imp.bump === false ? 0 : tl.hit('kick', t, 0.5);
    return {
      zoom: 1 + cfg.post.kickZoom * (imp.bumpScale ?? 1) * kick,
      rot: 0,
      shake: [0, 0],
      aberration: imp.mono ? 0 : cfg.post.aberration,
      rgbSplit: 0,
      glow: imp.mono ? 0 : cfg.glow.base + cfg.glow.kickGain * kick,
      glitch: 0,
      flash: 0,
      flashCol: [1, 0.96, 0.99],
      tint: pal.bloomTint,
      vignette: pal.isDark ? 0.85 : 0.35,
      face: false, // scenes set true while a pose is on screen → no glitch / RGB split (BRIEF v2 §10)
    };
  }

  function applyEnterHit(sc, t, fx) {
    const h = sc.enter.hit;
    if (!h) return;
    const db = (t - sc.start) / tl.BEAT;
    if (db < 0 || db > 4) return;
    const p = pulse(db, 3);
    fx.zoom += (h.zoom ?? 0.06) * p;
    const sk = shake(db, (h.shake ?? 0) * p, sc.i + 1);
    fx.shake = [fx.shake[0] + sk[0], fx.shake[1] + sk[1]];
    if (h.rgb) fx.rgbSplit += h.rgb * pulse(db, 8);
    if (h.flash) fx.flash = Math.max(fx.flash, h.flash * pulse(db, 2.2)); // ≥6-frame decay (§7)
  }

  function drawScene(layer, sc, t, fx) {
    const ctx = layer.ctx;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const pal = palette(sc.palette);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    if (!sc.impl) {
      drawBackdrop(ctx, pal, { b: (t - tl.T0) / tl.BEAT });
      return;
    }
    ctx.save();
    sc.impl.render(ctx, makeState(sc, t, pal, fx));
    ctx.restore();
  }

  function renderFrame(t) {
    const idx = sceneIndexAt(t);
    const cur = scenes[idx];
    const next = scenes[idx + 1] || null;
    const prev = scenes[idx - 1] || null;

    let A = null, B = cur, type = 'cut', k = 1, param = [0, 0, 0, 0];
    if (next && next.span > 0 && t >= next.tStart && t < next.tEnd) {
      A = cur; B = next; type = next.enter.type; k = clamp((t - next.tStart) / next.span); param = next.enter.param || param;
    } else if (prev && cur.span > 0 && t >= cur.tStart && t < cur.tEnd) {
      A = prev; B = cur; type = cur.enter.type; k = clamp((t - cur.tStart) / cur.span); param = cur.enter.param || param;
    }
    const active = k >= 0.5 ? B : (A || B);
    const fx = baseFx(active, t);
    applyEnterHit(cur, t, fx);
    if (active.impl && active.impl.fx) active.impl.fx(makeState(active, t, palette(active.palette), fx), fx);

    if (A) drawScene(layerA, A, t, { ...fx });
    else { layerA.ctx.setTransform(1, 0, 0, 1, 0, 0); layerA.ctx.clearRect(0, 0, PW, PH); }
    drawScene(layerB, B, t, fx);

    if (fx.face) { fx.glitch = 0; fx.rgbSplit = 0; }
    fx.flash = Math.min(cfg.safety.maxFlash, Math.max(0, fx.flash));

    // HUD: subtitle band (BRIEF §6)
    const hctx = layerHud.ctx;
    hctx.setTransform(1, 0, 0, 1, 0, 0);
    hctx.clearRect(0, 0, PW, PH);
    hctx.setTransform(scale, 0, 0, scale, 0, 0);
    const imp = active.impl || {};
    const li = tl.lyricAt(t);
    const mode = imp.subtitles ?? 'band';
    if (li >= 0 && mode !== 'none' && !(imp.keyword && imp.keyword(li, t, tl))) {
      const L = tl.lyric(li);
      const a = mode === 'fade' ? clamp((t - L.t) / (2 * tl.BEAT)) * clamp((L.end - t) / (2 * tl.BEAT)) : 1;
      drawSubtitleBar(hctx, L.jp, L.zh, palette(active.palette), a * 0.96);
    }

    post.render({ canvasA: layerA.canvas, canvasB: layerB.canvas, canvasHud: layerHud.canvas,
      transType: type, transK: k, transParam: param, fx, frame: Math.round(t * tl.FPS) });

    const ph = tl.beatPhase(t);
    return { id: active.id, kind: active.impl ? 'scene' : 'todo', palette: active.palette,
      section: active.id, bar: ph.bar, beat: ph.beatInBar, lyric: li, frame: Math.round(t * tl.FPS) };
  }

  /** RGBA of the last rendered frame, bottom-up rows (encode with -vf vflip). */
  function readRGBA() {
    const gl = post.gl;
    const px = new Uint8Array(PW * PH * 4);
    gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  }

  return { cfg, tl, poses, scenes, size: [PW, PH], scale, renderFrame, readRGBA };
}
