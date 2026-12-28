// Small math helpers shared by every module.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (arr, r = Math.random) => arr[(r() * arr.length) | 0];

// Deterministic random numbers, so a stage is laid out the same way every time.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

// A file's full address. Browsers disagree on what a relative address inside a CSS variable is relative to, so those are always given whole.
export const asset = (path) => new URL(path, document.baseURI).href;

// Line icons drawn in code. Used where a screen is built from text; the touch controls carry their own copies in index.html.
export const ICON = { med: '<svg class="line" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="6.8" width="17" height="13" rx="2.6"/><path d="M9 6.800V5.300a1.6 1.6 0 0 1 1.6-1.600h2.800A1.6 1.6 0 0 1 15 5.300v1.5"/><path d="M12 10.300v6M9 13.300h6"/></svg>' };
