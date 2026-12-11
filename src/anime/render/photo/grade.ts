import type { Rgb01 } from "../light";

/**
 * The grade, one function of a pixel's colour, baked into a 33x33x33 table
 * (the GPU samples it as a 3D texture; the 2D path looks it up trilinearly).
 *
 * (a) A tone curve on luma, applied to RGB as a ratio, except that the toe,
 *     which lifts black to 0.11 and blends into the mid curve by input 0.2,
 *     adds its lift in the hue of the scene's shadow colour (a lifted dark is
 *     milky, not a brighter copy of itself); a mid gamma puts the
 *     frame's median where the scene asks; a shoulder rolls 0.85-1.0 to
 *     0.85-0.97, so a light never burns flat.
 * (b) Split tone: darks (luma under 0.35) move 15% toward the hue of the
 *     scene's shadow colour, lights (over 0.7) 10% toward the key's.
 * (c) A saturation knee: HSV saturation over 0.5 is kept to 45% of what is
 *     over, so a navy or a red robe never clips.
 */

export const LUT_N = 33;

export type GradeSpec = {
  /** the mid curve's exponent: out = in^gamma between the toe and the shoulder */
  gamma: number;
  shadeMul: Rgb01;
  keyMul: Rgb01;
  /** where black lands (0.11) */
  black: number;
  /** how much of the saturation over 0.5 is kept (0.45; less on the figures, whose cloth is dyed, not lit, colour) */
  knee?: number;
};

const BLACK = 0.11;
const KNEE = 0.45;
const TOE = 0.2;
const SHOULDER = 0.85;
const WHITE = 0.97;

/** How far the mid curve may bend by default: wide enough that a pale set in full light comes down to its median. */
export const GAMMA_RANGE = [0.55, 3.0] as const;

const lumaOf = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

const shoulder = (y: number) => {
  if (y <= SHOULDER) {
    return y;
  }
  // rolled: slope 1 where it starts, 0.97 at the top
  const t = Math.min(1.4, (y - SHOULDER) / (1 - SHOULDER));
  return SHOULDER + (WHITE - SHOULDER) * (t - 0.2 * t * t) * (1 / 0.8);
};

/** The tone curve on luma, 0-1 in and out. */
export const toneOf = (x: number, gamma: number, black = BLACK) => {
  const mid = (v: number) => Math.max(0, v) ** gamma;
  // the toe runs to input 0.2, or further while a dark mid curve is still under the lifted black
  const x1 = Math.max(TOE, (black + 0.06) ** (1 / gamma));
  let y: number;
  if (x >= x1) {
    y = mid(x);
  } else {
    // a cubic from (0, black) into the mid curve, meeting it in value and (as far as stays monotone) in slope
    const y1 = mid(x1);
    const delta = (y1 - black) / x1;
    const s1 = Math.min(gamma * x1 ** (gamma - 1), 2.9 * delta);
    const s0 = 0.6 * delta;
    const t = x / x1;
    const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
    const h10 = t ** 3 - 2 * t ** 2 + t;
    const h01 = -2 * t ** 3 + 3 * t ** 2;
    const h11 = t ** 3 - t ** 2;
    y = h00 * black + h10 * x1 * s0 + h01 * y1 + h11 * x1 * s1;
  }
  return Math.min(WHITE, Math.max(black, shoulder(y)));
};

/** The curve without its toe: the mid curve and the shoulder alone. What the toe adds over this is a lift, not a gain. */
const baseOf = (x: number, gamma: number) => Math.min(WHITE, shoulder(Math.max(0, x) ** gamma));

/** The exponent that puts a frame whose median luma is `median` at `target`. */
export const gammaFor = (median: number, target: number, black = BLACK, range: readonly [number, number] = GAMMA_RANGE) => {
  const m = Math.min(0.97, Math.max(0.02, median));
  // the curve falls as the exponent grows: halve the range toward the target, within `range`
  let [lo, hi] = range;
  for (let i = 0; i < 24; i += 1) {
    const g = (lo + hi) / 2;
    if (toneOf(m, g, black) > target) {
      lo = g;
    } else {
      hi = g;
    }
  }
  return (lo + hi) / 2;
};

/** A colour's hue at unit luma, to pull toward. */
const hueOf = (c: Rgb01): [number, number, number] => {
  const l = lumaOf(c[0], c[1], c[2]) || 1;
  return [c[0] / l, c[1] / l, c[2] / l];
};

/** Grade one colour (0-1 in, 0-1 out). Monotone in luma, so the table interpolates cleanly. */
export const gradeRgb = (r: number, g: number, b: number, spec: GradeSpec, out: Float32Array | number[], at = 0) => {
  const l = lumaOf(r, g, b);
  const lt = toneOf(l, spec.gamma, spec.black);
  // the mid curve scales the colour; the toe lifts it with the shadow's own colour, as flare in a lens does, so a
  // lifted navy is a milky navy and not a brighter, as-saturated one, and the blacks are the scene's
  const scaled = Math.min(lt, baseOf(l, spec.gamma));
  const lift = lt - scaled;
  const hue = hueOf(spec.shadeMul);
  // (half way to it: the full hue on a navy set pushes its darks over the saturation the knee allows)
  const tint = [0.5 + hue[0] * 0.5, 0.5 + hue[1] * 0.5, 0.5 + hue[2] * 0.5] as const;
  let cr: number;
  let cg: number;
  let cb: number;
  if (l < 1e-4) {
    cr = lt * tint[0];
    cg = lt * tint[1];
    cb = lt * tint[2];
  } else {
    const k = scaled / l;
    cr = r * k + lift * tint[0];
    cg = g * k + lift * tint[1];
    cb = b * k + lift * tint[2];
    // a ratio can push one channel past white: take the excess out as colour, keeping the luma
    const top = Math.max(cr, cg, cb);
    if (top > 1) {
      const t = (top - 1) / Math.max(1e-4, top - lt);
      cr += (lt - cr) * t;
      cg += (lt - cg) * t;
      cb += (lt - cb) * t;
    }
  }
  // split tone, toward each hue at the pixel's own luma
  const dark = 0.15 * (1 - smooth(0.05, 0.35, lt));
  const light = 0.1 * smooth(0.7, 0.9, lt);
  if (dark > 0) {
    const h = hueOf(spec.shadeMul);
    cr += (h[0] * lt - cr) * dark;
    cg += (h[1] * lt - cg) * dark;
    cb += (h[2] * lt - cb) * dark;
  }
  if (light > 0) {
    const h = hueOf(spec.keyMul);
    cr += (Math.min(1, h[0] * lt) - cr) * light;
    cg += (Math.min(1, h[1] * lt) - cg) * light;
    cb += (Math.min(1, h[2] * lt) - cb) * light;
  }
  // the saturation knee (HSV), keeping value and hue
  const max = Math.max(cr, cg, cb);
  const min = Math.min(cr, cg, cb);
  if (max > 1e-4) {
    const s = (max - min) / max;
    if (s > 0.5) {
      const s2 = 0.5 + (s - 0.5) * (spec.knee ?? KNEE);
      const k = s2 / s;
      cr = max - (max - cr) * k;
      cg = max - (max - cg) * k;
      cb = max - (max - cb) * k;
    }
  }
  out[at] = Math.min(1, Math.max(0, cr));
  out[at + 1] = Math.min(1, Math.max(0, cg));
  out[at + 2] = Math.min(1, Math.max(0, cb));
};

const tables = new Map<string, Uint8Array>();

/** The table for a grade, RGBA8, red fastest then green then blue (a 3D texture's order). Kept for reuse. */
export const lutFor = (spec: GradeSpec): { key: string; data: Uint8Array } => {
  const key = `${spec.gamma.toFixed(3)}|${spec.black}|${spec.shadeMul.join(",")}|${spec.keyMul.join(",")}|${spec.knee ?? KNEE}`;
  const done = tables.get(key);
  if (done) {
    return { key, data: done };
  }
  const n = LUT_N;
  const data = new Uint8Array(n * n * n * 4);
  const c = new Float32Array(3);
  let i = 0;
  for (let b = 0; b < n; b += 1) {
    for (let g = 0; g < n; g += 1) {
      for (let r = 0; r < n; r += 1) {
        gradeRgb(r / (n - 1), g / (n - 1), b / (n - 1), spec, c);
        data[i] = Math.round((c[0] ?? 0) * 255);
        data[i + 1] = Math.round((c[1] ?? 0) * 255);
        data[i + 2] = Math.round((c[2] ?? 0) * 255);
        data[i + 3] = 255;
        i += 4;
      }
    }
  }
  if (tables.size > 24) {
    tables.clear();
  }
  tables.set(key, data);
  return { key, data };
};

/** Bloom for the 2D grade: the blurred brights at the frame's size (RGBA bytes), spilled only past bright edges. */
export type Spill = { data: Uint8ClampedArray; thr: number; k: number; tint: Rgb01 };

/** Grade a 2D canvas in place through the table (the 2D path; the GPU path samples the same table), the bloom spilled in first. */
export const gradeCanvas = (ctx: CanvasRenderingContext2D, spec: GradeSpec, spill: Spill | null = null) => {
  const { data: lut } = lutFor(spec);
  const { width, height } = ctx.canvas;
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const n = LUT_N - 1;
  const s = n / 255;
  const row = LUT_N * 4;
  const slab = LUT_N * LUT_N * 4;
  if (spill) {
    // as the GPU: where the pixel is as bright as the bloom round it, nothing spills
    const { data: bl, thr, k, tint } = spill;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] ?? 0;
      const g = d[i + 1] ?? 0;
      const b = d[i + 2] ?? 0;
      const bright = Math.max(0, ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 - thr) / (1 - thr)) * k;
      d[i] = r + Math.max(0, (bl[i] ?? 0) - r * bright * tint[0]);
      d[i + 1] = g + Math.max(0, (bl[i + 1] ?? 0) - g * bright * tint[1]);
      d[i + 2] = b + Math.max(0, (bl[i + 2] ?? 0) - b * bright * tint[2]);
    }
  }
  for (let i = 0; i < d.length; i += 4) {
    const fr = (d[i] ?? 0) * s;
    const fg = (d[i + 1] ?? 0) * s;
    const fb = (d[i + 2] ?? 0) * s;
    const r0 = Math.min(n - 1, Math.floor(fr));
    const g0 = Math.min(n - 1, Math.floor(fg));
    const b0 = Math.min(n - 1, Math.floor(fb));
    const tr = fr - r0;
    const tg = fg - g0;
    const tb = fb - b0;
    const base = b0 * slab + g0 * row + r0 * 4;
    for (let ch = 0; ch < 3; ch += 1) {
      const p = base + ch;
      const c00 = (lut[p] ?? 0) + ((lut[p + 4] ?? 0) - (lut[p] ?? 0)) * tr;
      const c10 = (lut[p + row] ?? 0) + ((lut[p + row + 4] ?? 0) - (lut[p + row] ?? 0)) * tr;
      const c01 = (lut[p + slab] ?? 0) + ((lut[p + slab + 4] ?? 0) - (lut[p + slab] ?? 0)) * tr;
      const c11 = (lut[p + slab + row] ?? 0) + ((lut[p + slab + row + 4] ?? 0) - (lut[p + slab + row] ?? 0)) * tr;
      const c0 = c00 + (c10 - c00) * tg;
      const c1 = c01 + (c11 - c01) * tg;
      d[i + ch] = c0 + (c1 - c0) * tb;
    }
  }
  ctx.putImageData(img, 0, 0);
};

/** The mean of the middle fifth of a histogram's weight: a median that does not jump between two flat fields. */
const middleOf = (hist: Float64Array, n: number) => {
  const lo = n * 0.4;
  const hi = n * 0.6;
  let seen = 0;
  let sum = 0;
  let count = 0;
  for (let v = 0; v < 256; v += 1) {
    const h = hist[v] ?? 0;
    const from = Math.max(seen, lo);
    const to = Math.min(seen + h, hi);
    if (to > from) {
      sum += v * (to - from);
      count += to - from;
    }
    seen += h;
  }
  return count > 0 ? sum / count / 255 : 0.5;
};

/**
 * The median luma of a picture's pixels below the title band (the frame a viewer sees), from RGBA bytes, each
 * pixel counted as much as its alpha says (the GPU's meter leaves the foreground out that way). With nothing
 * counted, every pixel counts.
 */
export const medianOf = (rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, fromRow: number) => {
  const hist = new Float64Array(256);
  const all = new Float64Array(256);
  let n = 0;
  let nAll = 0;
  for (let y = Math.max(0, fromRow); y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const l = Math.round(0.2126 * (rgba[i] ?? 0) + 0.7152 * (rgba[i + 1] ?? 0) + 0.0722 * (rgba[i + 2] ?? 0));
      const w = (rgba[i + 3] ?? 255) / 255;
      hist[l] = (hist[l] ?? 0) + w;
      all[l] = (all[l] ?? 0) + 1;
      n += w;
      nAll += 1;
    }
  }
  return middleOf(n > nAll * 0.05 ? hist : all, n > nAll * 0.05 ? n : nAll);
};
