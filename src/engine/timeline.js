// Timeline (BRIEF v2 §4.3): the ONLY source of time. Everything derives from data/cues.json
// (+ data/hits.json for beat-follow, §4.4). Scene code must not contain second literals:
// write durations in beats (n * tl.BEAT). A missing cue/lyric throws — never fall back to a default.
import { clamp } from './util.js';

function need(v, what) {
  if (v === undefined || v === null || (typeof v === 'number' && !Number.isFinite(v))) {
    throw new Error(`[timeline] missing ${what}`);
  }
  return v;
}

/**
 * @param cues   parsed data/cues.json
 * @param hits   parsed data/hits.json ({kick, snare, hat, keys?}: [{t, s}])
 * @param lyricsText parsed data/lyrics.json (text only; its times are ignored, §6)
 * @param copy   parsed data/copy_script.json (lyricsZh)
 */
export function createTimeline(cues, hits, lyricsText, copy) {
  const m = need(cues.meta, 'cues.meta');
  const FPS = need(m.fps, 'meta.fps');
  const T0 = need(m.t0, 'meta.t0');
  const BEAT = need(m.beat, 'meta.beat');
  const BAR = BEAT * 4;
  const DURATION = need(m.duration, 'meta.duration');
  const FRAMES = Math.floor(DURATION * FPS) + 1; // frames 0..FRAMES-1 (13259)
  const OFFSET = (m.globalOffsetMs || 0) / 1000;

  const sections = need(cues.sections, 'cues.sections');
  const secById = new Map(sections.map((s) => [s.id, s]));
  const cueById = new Map(need(cues.cues, 'cues.cues').map((c) => [c.id, c]));
  const lyr = need(cues.lyrics, 'cues.lyrics');
  const lines = need(lyricsText && lyricsText.lines, 'lyrics.json lines');
  const zh = (copy && copy.lyricsZh) || {};

  // Frame alignment: every event time is its recorded frame / FPS, so on the cue's own frame dt === 0
  // exactly (e.g. A.descend t=13.275 is frame 796 = 13.2667 s; B must already be on that frame).
  const ft = (o, what) => need(o.frame, `${what}.frame`) / FPS + OFFSET;

  // ---- cues ----
  function cue(id) {
    const c = cueById.get(id);
    if (!c) throw new Error(`[timeline] unknown cue "${id}"`);
    return ft(c, id);
  }
  // section start = frame of the cue that sits exactly on the section's start time
  const secStartT = new Map(sections.map((s) => {
    const c = cues.cues.find((x) => x.section === s.id && Math.abs(x.t - s.start) < 1e-6)
      || cues.cues.find((x) => Math.abs(x.t - s.start) < 1e-6);
    if (!c) throw new Error(`[timeline] no cue on start of section ${s.id} (${s.start})`);
    return [s.id, ft(c, c.id)];
  }));
  const secEndT = new Map(sections.map((s, i) => [s.id, i + 1 < sections.length ? secStartT.get(sections[i + 1].id) : DURATION + OFFSET]));
  const cueInfo = (id) => { cue(id); return cueById.get(id); };
  const since = (id, t) => t - cue(id);
  /** 0..1 progress of t between two cues (or a cue and a beat count when b is a number). */
  function between(a, b, t) {
    const ta = cue(a), tb = typeof b === 'number' ? ta + b * BEAT : cue(b);
    return clamp((t - ta) / (tb - ta));
  }
  /** Beats elapsed since a cue (negative before it). */
  const beatsSince = (id, t) => (t - cue(id)) / BEAT;

  // ---- sections ----
  function section(id) {
    const s = secById.get(id);
    if (!s) throw new Error(`[timeline] unknown section "${id}"`);
    return s;
  }
  function sectionAt(t) {
    for (let i = sections.length - 1; i >= 0; i--) if (t >= secStartT.get(sections[i].id) - 1e-9) return sections[i];
    return sections[0];
  }

  // ---- grid ----
  const barT = (n, beat = 1) => T0 + OFFSET + ((n - 1) * 4 + (beat - 1)) * BEAT;
  function beatPhase(t) {
    const b = (t - T0 - OFFSET) / BEAT;
    const idx = Math.floor(b);
    return {
      beat: b,                               // continuous beat count from bar 1 beat 1
      index: idx,
      frac: b - idx,                          // 0..1 within the beat
      bar: Math.floor(idx / 4) + 1,           // 1-based bar
      beatInBar: (((idx % 4) + 4) % 4) + 1,   // 1..4
      barFrac: (((b / 4) % 1) + 1) % 1,       // 0..1 within the bar
    };
  }

  // ---- lyrics (times from cues.json only, §6) ----
  const lyrT = lyr.map((l) => ft(l, `lyric #${l.i}`));
  function lyricEnd(i) {
    const l = lyr[i];
    section(l.section);
    const secEnd = secEndT.get(l.section);
    return i + 1 < lyr.length ? Math.min(lyrT[i + 1], secEnd) : secEnd;
  }
  function lyric(i) {
    const l = lyr[i];
    if (!l) throw new Error(`[timeline] unknown lyric #${i}`);
    const line = lines[i];
    if (!line) throw new Error(`[timeline] lyrics.json has no line #${i}`);
    return { i, t: lyrT[i], end: lyricEnd(i), section: l.section, jp: line.text, zh: zh[String(i)] || '' };
  }
  /** Index of the lyric being sung at t, or -1. */
  function lyricAt(t) {
    let lo = 0, hi = lyr.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lyrT[mid] <= t + 1e-9) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans >= 0 && t < lyricEnd(ans) ? ans : -1;
  }

  // ---- beat-follow hits (§4.4): grid-snapped, so no anticipation and no fake bumps ----
  const tracks = {};
  for (const k of ['kick', 'snare', 'hat', 'keys']) {
    // keys[] lives in cues.json (BRIEF §4.9, tools/detect_keys.py); drums in hits.json (§4.4)
    const arr = k === 'keys' ? (cues.keys || []) : ((hits && hits[k]) || []);
    // hits.json stores strength as `s`, cues.json keys[] as `strength` (was NaN for keys before 2026-12-03)
    tracks[k] = { t: Float64Array.from(arr, (h) => ft(h, `${k} hit`)), s: Float64Array.from(arr, (h) => need(h.s ?? h.strength, `${k} hit strength`)) };
  }
  function lastIdx(tr, t) {
    let lo = 0, hi = tr.t.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (tr.t[mid] <= t + 1e-9) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }
  /** Envelope of the most recent hit: s · e^(−3·dt/decay), decay in beats (≈5% left at decay). */
  function hit(kind, t, decayBeats = 0.5) {
    const tr = tracks[kind];
    if (!tr) throw new Error(`[timeline] unknown hit track "${kind}"`);
    const i = lastIdx(tr, t);
    if (i < 0) return 0;
    const dt = Math.max(0, t - tr.t[i]) / BEAT;
    return dt > decayBeats * 2 ? 0 : tr.s[i] * Math.exp((-3 * dt) / decayBeats);
  }
  /** Hits of a track inside [a, b) — for per-hit effects (key caps, star sparks). */
  function hitsIn(kind, a, b) {
    const tr = tracks[kind];
    if (!tr) throw new Error(`[timeline] unknown hit track "${kind}"`);
    const out = [];
    for (let i = Math.max(0, lastIdx(tr, a)); i < tr.t.length && tr.t[i] < b; i++) if (tr.t[i] >= a) out.push({ i, t: tr.t[i], s: tr.s[i] });
    return out;
  }

  return {
    FPS, T0, BEAT, BAR, DURATION, FRAMES,
    frameT: (f) => f / FPS,
    tFrame: (t) => Math.round(t * FPS),
    cue, cueInfo, since, between, beatsSince,
    section, sectionAt, sections,
    secStart: (id) => { section(id); return secStartT.get(id); },
    secEnd: (id) => { section(id); return secEndT.get(id); },
    barT, beatPhase,
    lyric, lyricAt, lyricEnd, lyricCount: lyr.length,
    hit, hitsIn, hasKeys: tracks.keys.t.length > 0,
  };
}
