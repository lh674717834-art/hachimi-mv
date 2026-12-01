// Deterministic math, easing, and PRNG utilities (pure functions of t and integer seeds).
export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smoothstep = (e0, e1, x) => {
  const k = clamp((x - e0) / (e1 - e0));
  return k * k * (3 - 2 * k);
};
export const easeOutCubic = (k) => 1 - Math.pow(1 - clamp(k), 3);
export const easeInCubic = (k) => Math.pow(clamp(k), 3);
export const easeOutExpo = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(k)));
export const easeOutBack = (k) => {
  const c1 = 1.70158, c3 = c1 + 1, x = clamp(k) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
};
export const pulse = (dt, decay = 8) => (dt < 0 ? 0 : Math.exp(-dt * decay));

/** Deterministic 0..1 hash from two integers (no Math.random anywhere in the renderer). */
export function rand(seed, n) {
  let h = (seed * 374761393 + n * 668265263) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Deterministic camera shake in virtual pixels. */
export function shake(t, amp, seed = 0) {
  if (amp <= 0) return [0, 0];
  const s = (k) =>
    Math.sin(t * (43 + k * 13 + seed) + k * 2.1) * 0.6 +
    Math.sin(t * (97 + k * 29 + seed * 3) + k) * 0.4;
  return [s(1) * amp, s(2) * amp];
}
