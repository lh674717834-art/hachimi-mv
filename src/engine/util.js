// Deterministic math, easing and PRNG (BRIEF v2 §4.2): no Math.random / Date / performance.now anywhere.
export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smoothstep = (e0, e1, x) => {
  const k = clamp((x - e0) / (e1 - e0));
  return k * k * (3 - 2 * k);
};
export const easeOutCubic = (k) => 1 - Math.pow(1 - clamp(k), 3);
export const easeInCubic = (k) => Math.pow(clamp(k), 3);
export const easeInOutCubic = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const easeOutExpo = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(k)));
export const easeOutBack = (k, c1 = 1.70158) => {
  const c3 = c1 + 1, x = clamp(k) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
};
/** Damped spring settle 0→1 with overshoot; `osc` = oscillations over k∈[0,1]. */
export const easeOutElastic = (k, osc = 2.2, damp = 6) => {
  k = clamp(k);
  if (k === 0 || k === 1) return k;
  return 1 - Math.exp(-damp * k) * Math.cos(osc * 2 * Math.PI * k);
};
/** Exponential decay envelope; dt and decay in the same unit (callers pass beats). */
export const pulse = (dt, decay = 8) => (dt < 0 ? 0 : Math.exp(-dt * decay));

/** Legacy deterministic 0..1 hash from two integers (kept for migrated components). */
export function rand(seed, n) {
  let h = (seed * 374761393 + n * 668265263) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Seed from cue id + element index (BRIEF v2 §4.2). FNV-1a, 32-bit. */
export function seedOf(id, n = 0) {
  let h = 2166136261;
  const s = String(id);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= n >>> 0; h = Math.imul(h, 16777619);
  h ^= h >>> 15;
  return h >>> 0;
}

/** Deterministic PRNG stream (mulberry32): const r = rng(seedOf('B.riff', i)); r() → [0,1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic camera shake in logical pixels; `phase` is in beats so speed follows tempo. */
export function shake(phase, amp, seed = 0) {
  if (amp <= 0) return [0, 0];
  const s = (k) =>
    Math.sin(phase * (15.8 + k * 4.8 + seed) + k * 2.1) * 0.6 +
    Math.sin(phase * (35.7 + k * 10.7 + seed * 3) + k) * 0.4;
  return [s(1) * amp, s(2) * amp];
}
