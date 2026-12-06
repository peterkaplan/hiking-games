/**
 * The head painter. Vector shapes only say *where* skin, eyes and hair are;
 * every pixel's colour is then worked out here, one at a time: form shadows
 * and blush on the skin, fibres and reflections in the iris, and strand by
 * strand shading with a broken highlight ring in the hair.
 */

export type RGB = [number, number, number];

export const rgb = (hex: string): RGB => [
  Number.parseInt(hex.slice(1, 3), 16) / 255,
  Number.parseInt(hex.slice(3, 5), 16) / 255,
  Number.parseInt(hex.slice(5, 7), 16) / 255,
];

const step = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ------------------------------------------------------------------ noise

const TABLE_SIZE = 4096;
const TABLE = new Float32Array(TABLE_SIZE);
{
  let seed = 0.1234;
  for (let i = 0; i < TABLE_SIZE; i += 1) {
    seed = (seed * 9301 + 0.2113) % 1;
    TABLE[i] = seed;
  }
}

const cell = (i: number) => TABLE[((i % TABLE_SIZE) + TABLE_SIZE) % TABLE_SIZE] ?? 0;

/** Smooth 1D value noise in 0..1. */
const n1 = (x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return cell(i) * (1 - u) + cell(i + 1) * u;
};

/** Smooth 2D value noise in 0..1. */
const n2 = (x: number, y: number) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = cell(ix + iy * 157);
  const b = cell(ix + 1 + iy * 157);
  const c = cell(ix + (iy + 1) * 157);
  const d = cell(ix + 1 + (iy + 1) * 157);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
};

// ------------------------------------------------------------------ fields

type Field = { data: Float32Array; fw: number; fh: number; k: number };

const boxBlur = (src: Float32Array, w: number, h: number, r: number, horizontal: boolean) => {
  const out = new Float32Array(src.length);
  const lines = horizontal ? h : w;
  const len = horizontal ? w : h;
  const stride = horizontal ? 1 : w;
  const span = r * 2 + 1;
  for (let line = 0; line < lines; line += 1) {
    const base = horizontal ? line * w : line;
    let sum = 0;
    for (let i = -r; i <= r; i += 1) {
      sum += src[base + Math.min(len - 1, Math.max(0, i)) * stride] ?? 0;
    }
    for (let i = 0; i < len; i += 1) {
      out[base + i * stride] = sum / span;
      const add = Math.min(len - 1, i + r + 1);
      const drop = Math.max(0, i - r);
      sum += (src[base + add * stride] ?? 0) - (src[base + drop * stride] ?? 0);
    }
  }
  return out;
};

/** One channel of an RGBA buffer, shrunk and blurred into a soft field. */
const blurField = (
  src: Uint8ClampedArray,
  channel: number,
  w: number,
  h: number,
  radiusPx: number
): Field => {
  const k = Math.max(1, Math.floor(radiusPx / 3));
  const fw = Math.ceil(w / k);
  const fh = Math.ceil(h / k);
  let data = new Float32Array(fw * fh);
  for (let y = 0; y < fh; y += 1) {
    for (let x = 0; x < fw; x += 1) {
      const sx = Math.min(w - 1, x * k + Math.floor(k / 2));
      const sy = Math.min(h - 1, y * k + Math.floor(k / 2));
      data[y * fw + x] = (src[(sy * w + sx) * 4 + channel] ?? 0) / 255;
    }
  }
  const r = Math.max(1, Math.round(radiusPx / k / 2));
  for (let pass = 0; pass < 2; pass += 1) {
    data = boxBlur(data, fw, fh, r, true);
    data = boxBlur(data, fw, fh, r, false);
  }
  return { data, fw, fh, k };
};

const sample = (f: Field, px: number, py: number) => {
  const x = Math.min(f.fw - 1.001, Math.max(0, px / f.k - 0.5));
  const y = Math.min(f.fh - 1.001, Math.max(0, py / f.k - 0.5));
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const i = iy * f.fw + ix;
  const a = f.data[i] ?? 0;
  const b = f.data[i + 1] ?? a;
  const c = f.data[i + f.fw] ?? a;
  const d = f.data[i + f.fw + 1] ?? c;
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
};

// ------------------------------------------------------------------ hair

export type HairTone = { base: RGB; shade: RGB; light: RGB };

export type HairPaint = {
  tone: HairTone;
  /** height of the highlight ring at x, in head units */
  ring: (x: number) => number;
  /** true when clumps grow out of a visible crown and should blend into it */
  rooted: boolean;
  /** extra shadow 0..1 where the hair sits behind or under something */
  depth: (x: number, y: number) => number;
};

/** UV buffers mark the skull cap, the dark inside and coils by their blue. */
export const UV_CAP = 0;
export const UV_INSIDE = 250;
export const UV_COIL = 200;

const scratch: RGB = [0, 0, 0];

/**
 * Colour of one hair pixel. `r` runs root to tip, `g` runs across the clump
 * and `b` names the clump, so noise keyed on `g` and `b` makes streaks that
 * follow the flow of the hair.
 */
const hairPixel = (p: HairPaint, x: number, y: number, r: number, g: number, b: number): RGB => {
  const { base, shade, light } = p.tone;
  const out = scratch;
  if (b >= UV_INSIDE - 4) {
    out[0] = shade[0] * 0.8;
    out[1] = shade[1] * 0.78;
    out[2] = shade[2] * 0.86;
    return out;
  }
  let strand: number;
  let fine: number;
  let cyl: number;
  let side: number;
  let t: number;
  let d: number;
  // strands on the crown fan out from the parting
  const ang = Math.atan2(y + 1.34, x - 0.12);
  const capStrand = n1(ang * 9 + 3);
  const capFine = n1(ang * 37);
  if (b < 6) {
    strand = capStrand;
    fine = capFine;
    cyl = 0.9;
    side = 0;
    t = 0.1;
    d = y - p.ring(x) + (strand - 0.5) * 0.2 + (fine - 0.5) * 0.06;
  } else {
    const s = g / 255;
    t = r / 255;
    strand = n1(s * 7 + b * 1.73);
    fine = n1(s * 26 + b * 0.37);
    cyl = Math.sin(Math.PI * s);
    side = step(0.6, 0.7, s);
    if (b >= UV_COIL) {
      d = (t - 0.3) * 0.55 + (strand - 0.5) * 0.08;
    } else {
      // a clump grows out of the crown, so its root is shaded like the crown
      const w = p.rooted ? step(0.02, 0.4, t) : 1;
      strand = capStrand + (strand - capStrand) * w;
      fine = capFine + (fine - capFine) * w;
      cyl = 0.9 + (cyl - 0.9) * w;
      side *= w;
      d = y - p.ring(x) + (strand - 0.5) * 0.2 + (fine - 0.5) * 0.06;
    }
  }
  const depth = p.depth(x, y);
  const coilUnder = b >= UV_COIL ? step(0.5, 0.78, t) * 0.8 : 0;
  const k = Math.min(1, side * 0.55 + (1 - step(0, 0.25, cyl)) * 0.2 + depth * 0.75 + coilUnder);
  const grain = 0.965 + 0.06 * strand + 0.025 * (fine - 0.5);
  const tip = 0.32 * t * t;
  const dome = 0.16 * step(-0.72, -1.3, y) * (1 - k);
  const band = 1 - step(0.05, 0.085, Math.abs(d));
  const hi = band * (0.45 + 0.55 * cyl) * (1 - 0.8 * k) * 0.7;
  const glow = Math.exp((-d * d) / 0.1) * 0.12 * (1 - k);
  const tint = [1.06, 0.9, 1.02];
  for (let c = 0; c < 3; c += 1) {
    let v = (base[c] ?? 0) * (1 - k) + (shade[c] ?? 0) * k;
    v *= grain;
    v = v * (1 - tip) + (shade[c] ?? 0) * (tint[c] ?? 1) * tip;
    const l = light[c] ?? 1;
    v += (l - v) * dome;
    v += (l - v) * glow;
    v += (l - v) * hi;
    out[c] = v;
  }
  return out;
};

// ------------------------------------------------------------------ eyes

export type EyePaint = {
  x: number;
  y: number;
  /** +1 when the outer corner points along +x */
  side: number;
  /** lid half-height above the centre */
  b: number;
  rx: number;
  ry: number;
  /** iris centre below the eye centre */
  iy: number;
  blank: boolean;
  sparkle: boolean;
};

export type EyeTone = { base: RGB; dark: RGB; light: RGB };

const eyeOut: RGB = [0, 0, 0];

const eyePixel = (eye: EyePaint, tone: EyeTone, x: number, y: number): RGB => {
  const out = eyeOut;
  const lx = (x - eye.x) * eye.side;
  const ly = y - eye.y;
  // the white, in the lid's shadow toward the top
  const lid = step(-eye.b * 0.15, -eye.b * 1.05, ly);
  out[0] = 0.985 - 0.26 * lid;
  out[1] = 0.975 - 0.27 * lid;
  out[2] = 0.975 - 0.15 * lid;
  if (eye.blank) {
    const ring = Math.abs(Math.hypot(lx / (eye.rx * 0.9), ly / (eye.ry * 0.9)) - 1);
    const v = 1 - step(0.04, 0.1, ring);
    out[0] -= 0.5 * v;
    out[1] -= 0.5 * v;
    out[2] -= 0.4 * v;
    return out;
  }
  const ex = lx / eye.rx;
  const ey = (ly - eye.iy) / eye.ry;
  const r = Math.hypot(ex, ey);
  if (r > 1.06) {
    return out;
  }
  const ang = Math.atan2(ey, ex);
  const v = ey * 0.5 + 0.5;
  const mid = step(0.12, 0.58, v);
  const low = step(0.5, 1, v) * 0.9;
  const fibre = n2(ang * 5.5 + 20, r * 2.2);
  const spoke = n1(ang * 17 + 5) ** 3 * step(0.36, 0.5, r) * (1 - step(0.8, 0.95, r)) * 0.3;
  const limbal = step(0.74, 1, r) * 0.85;
  const pupil = 1 - step(0.86, 1.06, Math.hypot(ex / 0.4, (ey + 0.04) / 0.48));
  const crescent = step(0.3, 0.72, ey) * (1 - step(0.72, 0.96, r)) * 0.8;
  const shadow = 1 - step(-0.42, -0.3, ey - 0.16 * ex * ex);
  const iris: RGB = [0, 0, 0];
  for (let c = 0; c < 3; c += 1) {
    const dark = tone.dark[c] ?? 0;
    const light = tone.light[c] ?? 1;
    let col = dark + ((tone.base[c] ?? 0) - dark) * mid;
    col += (light - col) * low;
    col *= 0.86 + 0.28 * fibre;
    col += (light - col) * spoke;
    col += (dark * 0.6 - col) * limbal;
    col += (Math.min(1, light * 1.08 + 0.12) - col) * crescent * (1 - pupil);
    col += (dark * 0.3 - col) * pupil;
    iris[c] = col;
  }
  // the lid's shadow is cool and falls across the top of the iris
  iris[0] *= 1 - 0.56 * shadow;
  iris[1] *= 1 - 0.58 * shadow;
  iris[2] *= 1 - 0.4 * shadow;
  // catchlights stay on the light's side whichever way the eye faces
  const flip = eye.side;
  const big = 1 - step(0.9, 1.08, Math.hypot((ex - 0.36 * flip) / 0.3, (ey + 0.44) / 0.25));
  const small = 1 - step(0.85, 1.1, Math.hypot((ex + 0.42 * flip) / 0.13, (ey - 0.42) / 0.13));
  let white = Math.max(big, small * 0.92);
  if (eye.sparkle) {
    const a = 1 - step(0.8, 1.1, Math.hypot((ex + 0.05 * flip) / 0.1, (ey - 0.68) / 0.1));
    const b = 1 - step(0.8, 1.1, Math.hypot((ex - 0.58 * flip) / 0.09, (ey - 0.12) / 0.09));
    white = Math.max(white, a, b * 0.9);
  }
  const edge = 1 - step(0.96, 1.05, r);
  for (let c = 0; c < 3; c += 1) {
    const col = (iris[c] ?? 0) + (1 - (iris[c] ?? 0)) * white;
    out[c] = (out[c] ?? 1) + (col - (out[c] ?? 1)) * edge;
  }
  return out;
};

// ------------------------------------------------------------------ skin

export type SkinPaint = {
  base: RGB;
  shade: RGB;
  /** 0..1 strength of the cheek blush */
  blush: number;
  /** 0..1 tint on the lips */
  lips: number;
  /** 0..1 menacing shadow over the upper face */
  gloom: number;
  mouth: [number, number];
  cheeks: [number, number, number][];
};

const skinOut: RGB = [0, 0, 0];
const LX = 0.46;
const LY = -0.34;
const LZ = 0.82;

const gauss = (dx: number, dy: number, r: number) => Math.exp(-(dx * dx + dy * dy) / (r * r));

const skinPixel = (
  p: SkinPaint,
  eyes: EyePaint[],
  x: number,
  y: number,
  edge: number,
  cast: number,
  hairNear: number
): RGB => {
  const out = skinOut;
  // treat the face as a turned egg to get a form shadow
  const nx = (x - 0.14) / 0.94;
  const ny = (y - 0.1) / 1.22;
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const diffuse = nx * LX + ny * LY + nz * LZ;
  // the near edge of the face rolls away from the light; the far edge does not
  const rollOff = (1 - step(0.5, 0.96, edge)) * (1 - step(0.05, 0.45, x));
  const form = step(0.2, 0.66, diffuse) * (1 - 0.65 * rollOff);
  const terminator = form * (1 - form) * 4;
  const rim = (1 - step(0.5, 0.8, edge)) * step(0.25, 0.7, x) * 0.55;
  let socket = 0;
  for (const eye of eyes) {
    socket += gauss(x - eye.x, (y - eye.y + eye.b * 0.6) * 1.6, 0.3) * 0.25;
  }
  let blush = 0;
  for (const [cx, cy, r] of p.cheeks) {
    blush += gauss(x - cx, (y - cy) * 1.5, r);
  }
  blush = Math.min(1, blush) * p.blush;
  const lips = gauss((x - p.mouth[0]) / 2, y - p.mouth[1] - 0.02, 0.045) * p.lips;
  const nose = 0;
  const gloom = p.gloom * (1 - step(0.1, 0.95, y));
  const grain = 0.985 + 0.03 * n2(x * 11, y * 11);
  const warm = [1.0, 0.95, 0.95];
  const castTint = [0.9, 0.8, 0.86];
  const softTint = [0.93, 0.85, 0.9];
  const pink = [1.0, 0.6, 0.64];
  const lipCol = [0.93, 0.47, 0.52];
  const night = [0.4, 0.28, 0.52];
  for (let c = 0; c < 3; c += 1) {
    const base = p.base[c] ?? 1;
    // push the shadow tone toward rose so it reads as skin, not grey
    const shade = (p.shade[c] ?? 1) * (warm[c] ?? 1);
    let v = shade + (base - shade) * (0.45 + 0.55 * form);
    v += terminator * (c === 0 ? 0.012 : -0.008);
    v *= 1 - socket * (1 - (warm[c] ?? 1)) * 1.4;
    v *= 1 - hairNear * 0.5 * (1 - (softTint[c] ?? 1)) * 2;
    v *= 1 - cast * (1 - (castTint[c] ?? 1));
    v += ((pink[c] ?? 1) - v) * (blush * 0.5 + nose);
    v += ((lipCol[c] ?? 1) - v) * lips;
    v += (1 - v) * rim * (1 - cast);
    v *= 1 - gloom * (1 - (night[c] ?? 1));
    out[c] = v * grain;
  }
  return out;
};

// ------------------------------------------------------------------ entry

export type HeadPaint = {
  w: number;
  h: number;
  /** pixels per head unit, and the head-space position of the top-left pixel */
  ppu: number;
  x0: number;
  y0: number;
  /** R = face, G = eye whites, B = hard shadow cast by the fringe */
  mask?: Uint8ClampedArray;
  /** hair in front of the face */
  uv?: Uint8ClampedArray;
  /** hair that hangs behind the face */
  under?: Uint8ClampedArray;
  hair: HairPaint;
  underHair?: HairPaint;
  skin?: SkinPaint;
  eyeTone?: EyeTone;
  eyes: EyePaint[];
};

export const paintHead = (p: HeadPaint): ImageData => {
  const { w, h, ppu, mask, uv, under } = p;
  const image = new ImageData(w, h);
  const out = image.data;
  const edgeField = mask ? blurField(mask, 0, w, h, 0.16 * ppu) : null;
  const hairField = mask && uv ? blurField(uv, 3, w, h, 0.14 * ppu) : null;
  const split = p.eyes.length > 1 ? ((p.eyes[0]?.x ?? 0) + (p.eyes[1]?.x ?? 0)) / 2 + 0.04 : 0;
  for (let py = 0; py < h; py += 1) {
    const y = p.y0 + (py + 0.5) / ppu;
    for (let px = 0; px < w; px += 1) {
      const i = (py * w + px) * 4;
      const fa = mask ? (mask[i] ?? 0) / 255 : 0;
      const ha = uv ? (uv[i + 3] ?? 0) / 255 : 0;
      const ua = under ? (under[i + 3] ?? 0) / 255 : 0;
      if (fa === 0 && ha === 0 && ua === 0) {
        continue;
      }
      const x = p.x0 + (px + 0.5) / ppu;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      if (under && ua > 0 && p.underHair) {
        const c = hairPixel(p.underHair, x, y, under[i] ?? 0, under[i + 1] ?? 0, under[i + 2] ?? 0);
        r = c[0];
        g = c[1];
        b = c[2];
        a = ua;
      }
      if (mask && fa > 0 && p.skin && edgeField) {
        const cast = (mask[i + 2] ?? 0) / 255;
        const near = hairField ? sample(hairField, px, py) : 0;
        const c = skinPixel(p.skin, p.eyes, x, y, sample(edgeField, px, py), cast, near);
        let sr = c[0];
        let sg = c[1];
        let sb = c[2];
        const ea = (mask[i + 1] ?? 0) / 255;
        if (ea > 0 && p.eyeTone) {
          const eye = (x < split ? p.eyes[0] : p.eyes[1]) ?? p.eyes[0];
          if (eye) {
            const e = eyePixel(eye, p.eyeTone, x, y);
            sr += (e[0] - sr) * ea;
            sg += (e[1] - sg) * ea;
            sb += (e[2] - sb) * ea;
          }
        }
        r += (sr - r) * fa;
        g += (sg - g) * fa;
        b += (sb - b) * fa;
        a += (1 - a) * fa;
      }
      if (uv && ha > 0) {
        const c = hairPixel(p.hair, x, y, uv[i] ?? 0, uv[i + 1] ?? 0, uv[i + 2] ?? 0);
        r += (c[0] - r) * ha;
        g += (c[1] - g) * ha;
        b += (c[2] - b) * ha;
        a += (1 - a) * ha;
      }
      out[i] = r * 255;
      out[i + 1] = g * 255;
      out[i + 2] = b * 255;
      out[i + 3] = a * 255;
    }
  }
  return image;
};
