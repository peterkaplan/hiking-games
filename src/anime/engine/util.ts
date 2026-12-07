export const TAU = Math.PI * 2;

export const clamp = (v: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, v));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const smooth = (t: number) => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};

export const easeOutCubic = (t: number) => 1 - (1 - clamp(t)) ** 3;

export const easeOutExpo = (t: number) =>
  t >= 1 ? 1 : 1 - 2 ** (-10 * clamp(t));

export const easeOutBack = (t: number) => {
  const c = clamp(t);
  const k = 1.70158;
  return 1 + (k + 1) * (c - 1) ** 3 + k * (c - 1) ** 2;
};

/** 0→1 over [a, b] */
export const ramp = (t: number, a: number, b: number) =>
  clamp((t - a) / (b - a));

/** Deterministic hash of a string or number to [0, 1). */
export const hash = (seed: number | string) => {
  let h = 2_166_136_261;
  const s = String(seed);
  for (let i = 0; i < s.length; i += 1) {
    h = Math.imul(h ^ s.charCodeAt(i), 16_777_619);
  }
  h = Math.imul(h ^ (h >>> 15), 2_246_822_507);
  h = Math.imul(h ^ (h >>> 13), 3_266_489_909);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296;
};

/** Seeded generator so every frame is a pure function of time. */
export const rng = (seed: number | string) => {
  let a = Math.floor(hash(seed) * 4_294_967_296);
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** Smooth 1D value noise, deterministic. */
export const noise = (x: number, seed = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const a = hash(`${seed}:${i}`);
  const b = hash(`${seed}:${i + 1}`);
  return lerp(a, b, f * f * (3 - 2 * f)) * 2 - 1;
};

export const wordCount = (text: string) =>
  text.split(/\s+/).filter(Boolean).length;

export const formatTime = (t: number) => {
  const s = Math.max(0, t);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r < 10 ? "0" : ""}${r.toFixed(1)}`;
};

/** When an effect of the shot lands: the second it was given (`impact@1.2`), else as the shot opens. */
export const fxTime = (shot: { fxAt?: Record<string, number> }, name: string, fallback = 0) => shot.fxAt?.[name] ?? fallback;
