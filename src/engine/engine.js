// Deterministic MV Render Engine strictly adhering to BRIEF.md:
// - Pure renderFrame(t)
// - Full transition align ('end' | 'start' | 'center') + cut-point hit impulse (zoom/shake/RGB)
// - Face protection (no RGB split / glitch when hasFace is true)
// - Live reads shots_timing.json (never hardcodes cut timestamps)
import { Features } from './features.js';
import { Post } from './post.js';
import { clamp, pulse, shake } from './util.js';
import { W, H, drawSubtitleBar } from '../components/visuals.js';
import { ACT1_RENDERERS, renderFallbackShot } from '../scenes/act1.js';

export async function createEngine(canvas) {
  const cfg = await (await fetch('/hachimi-mv/config.json')).json();
  const [featData, lyricsData, shotsData, copyData] = await Promise.all([
    fetch(cfg.paths.features).then((r) => r.json()),
    fetch(cfg.paths.lyrics).then((r) => r.json()),
    fetch(cfg.paths.shots).then((r) => r.json()),
    fetch(cfg.paths.copy).then((r) => r.json()),
  ]);

  const features = new Features(featData);
  const post = new Post(canvas);
  post.resize(W, H);

  const mkLayer = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return { canvas: c, ctx: c.getContext('2d') };
  };
  const layerA = mkLayer();
  const layerB = mkLayer();
  const layerHud = mkLayer();

  // Build shot list with BRIEF.md enter { type, dur, align, param, hit }
  const rawShots = shotsData.shots.map((s) => {
    const spec = ACT1_RENDERERS[s.id] || null;
    const enter = spec?.enter || { type: 'cut', dur: 0, align: 'start', hit: false };
    return {
      ...s,
      kind: spec?.kind || 'UI',
      moment: spec?.moment || s.lyric,
      palette: spec?.palette || 'day',
      hasFace: Boolean(spec?.hasFace),
      hideSub: Boolean(spec?.hideSub),
      enter,
      implemented: Boolean(spec),
      render: spec?.render || renderFallbackShot,
    };
  });

  // Compute clamped overlap windows for align: 'end' | 'start' | 'center'
  const shots = rawShots.map((s, i) => {
    const prev = i > 0 ? rawShots[i - 1] : null;
    const next = i + 1 < rawShots.length ? rawShots[i + 1] : null;
    const dur = s.enter?.dur || 0;
    const align = s.enter?.align || 'end';
    let lead = 0, tail = 0;
    if (i > 0 && dur > 0) {
      if (align === 'end') { lead = dur; tail = 0; }
      else if (align === 'start') { lead = 0; tail = dur; }
      else { lead = dur * 0.5; tail = dur * 0.5; }
      const maxLead = prev ? Math.max(0, (s.at - prev.at) * 0.45) : 0;
      const maxTail = next ? Math.max(0, (next.at - s.at) * 0.45) : 0;
      lead = Math.min(lead, maxLead);
      tail = Math.min(tail, maxTail);
    }
    return { ...s, tStart: s.at - lead, tEnd: s.at + tail, transSpan: lead + tail };
  });

  function findShotIdx(t) {
    let lo = 0, hi = shots.length - 1, ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (shots[mid].at <= t + 0.0005) { ans = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    return ans;
  }

  function liveLrc(t) {
    for (const ln of lyricsData.lines) {
      if (t >= ln.start - 0.04 && t < ln.end) {
        return { jp: ln.text, zh: copyData.lyricsZh?.[String(ln.index)] || '' };
      }
    }
    return { jp: '', zh: '' };
  }

  function defaultFx(f, pal, palName) {
    const quiet = palName === 'bridge' || palName === 'boot';
    return {
      zoom: 1 + (quiet ? 0 : cfg.post.zoomOnLow * f.low + 0.022 * f.beatPulse * f.low),
      rot: 0,
      shake: [0, 0],
      aberration: palName === 'boot' ? 0 : cfg.post.aberration,
      rgbSplit: 0,
      glow: palName === 'boot' ? 0.08 : (cfg.glow.base + cfg.glow.lowGain * f.low),
      glitch: 0,
      flash: 0,
      flashCol: [1, 0.96, 0.99],
      tint: pal.bloomTint,
      vignette: 1,
    };
  }

  function drawShot(layer, shot, t, f, fx) {
    const pal = cfg.palettes[shot.palette] || cfg.palettes.day;
    const u = {
      since: t - shot.at,
      dur: Math.max(0.01, shot.dur),
      k: clamp((t - shot.at) / Math.max(0.01, shot.dur)),
    };
    layer.ctx.save();
    layer.ctx.fillStyle = pal.bg;
    layer.ctx.fillRect(0, 0, W, H);
    shot.render(layer.ctx, { t, f, u, pal, fx, shot, copy: copyData });
    layer.ctx.restore();
    return pal;
  }

  function renderFrame(t) {
    const f = features.sample(t);
    const idx = findShotIdx(t);
    const cur = shots[idx];
    const next = idx + 1 < shots.length ? shots[idx + 1] : null;
    const prev = idx > 0 ? shots[idx - 1] : null;

    // Determine if we are inside a transition overlap (either leading into `next`, or trailing from `prev` into `cur`)
    let shotA = null, shotB = cur, transType = 'cut', transK = 1, transParam = [0, 0, 0, 0];
    if (next && next.transSpan > 0.001 && t >= next.tStart && t < next.tEnd) {
      shotA = cur;
      shotB = next;
      transType = next.enter.type || 'cut';
      transK = clamp((t - next.tStart) / next.transSpan);
      transParam = next.enter.param || [0, 0, 0, 0];
    } else if (prev && cur.transSpan > 0.001 && t >= cur.tStart && t < cur.tEnd) {
      shotA = prev;
      shotB = cur;
      transType = cur.enter.type || 'cut';
      transK = clamp((t - cur.tStart) / cur.transSpan);
      transParam = cur.enter.param || [0, 0, 0, 0];
    }

    const activeShot = transK >= 0.5 ? shotB : (shotA || shotB);
    const palCur = cfg.palettes[activeShot.palette] || cfg.palettes.day;
    const fx = defaultFx(f, palCur, activeShot.palette);

    // Apply BRIEF.md §3.1 cut-point `hit` impulse (zoom bump + shake + 3-frame RGB split)
    const hitCfg = cur.enter?.hit;
    if (hitCfg && t >= cur.at) {
      const dt = t - cur.at;
      const p = pulse(dt, 14);
      const zoomAmp = typeof hitCfg === 'object' ? (hitCfg.zoom ?? 0.08) : 0.08;
      const shakeAmp = typeof hitCfg === 'object' ? (hitCfg.shake ?? 9) : 9;
      const rgbAmp = typeof hitCfg === 'object' ? (hitCfg.rgb ?? 7) : 7;
      const flashAmp = typeof hitCfg === 'object' ? (hitCfg.flash ?? 0) : 0;
      fx.zoom += zoomAmp * p;
      const sk = shake(t, shakeAmp * p, idx + 1);
      fx.shake = [fx.shake[0] + sk[0], fx.shake[1] + sk[1]];
      if (!cur.hasFace && dt < 0.06) fx.rgbSplit += rgbAmp * (1 - dt / 0.06);
      if (flashAmp > 0) fx.flash = Math.max(fx.flash, flashAmp * pulse(dt, 10));
    }

    if (shotA) {
      drawShot(layerA, shotA, t, f, { ...fx });
      drawShot(layerB, shotB, t, f, fx);
    } else {
      drawShot(layerB, shotB, t, f, fx);
      layerA.ctx.clearRect(0, 0, W, H);
    }

    // BRIEF.md §3.4: Strictly forbid glitch / RGB split when a character face is in frame
    if (activeShot.hasFace) {
      fx.glitch = 0;
      fx.rgbSplit = 0;
    }
    fx.flash = Math.min(cfg.safety.maxFlash, Math.max(0, fx.flash));

    // HUD overlay: two-line JP + ZH subtitle band (hidden on keyword shots)
    layerHud.ctx.clearRect(0, 0, W, H);
    const lrc = liveLrc(t);
    if (!activeShot.hideSub && (lrc.jp || lrc.zh)) {
      drawSubtitleBar(layerHud.ctx, lrc.jp, lrc.zh, palCur, 0.94);
    }

    post.render({
      canvasA: layerA.canvas,
      canvasB: layerB.canvas,
      canvasHud: layerHud.canvas,
      transType,
      transK,
      transParam,
      fx,
      frame: Math.round(t * 60),
    });

    return { shot: activeShot, idx, f, lrcText: lrc.jp };
  }

  return { cfg, features, shots, renderFrame };
}
