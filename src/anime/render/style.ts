import { setCelFinish, setKnockout, setSolidInk, toRgb } from "./cel";
import type { Look } from "./looks";

/**
 * The finish. The drawing code makes the same shapes whatever the style; a
 * style decides what those shapes are printed with.
 *
 *   cel    flat colour, a soft glow and a grade: the first look this had
 *   ink    a manga page: black ink, screentone dots, paper, one red
 *   print  a two-colour print: the set in one ink, the figures in another
 *   wash   pencil and watercolour on rough paper, the line never quite still
 *   manga  a black-and-white manga page: paper, black ink, and screentone
 *          sheets at three densities, with a gradient tone for skies and nights
 *
 * Every pass works on finished pixels, so it treats heads, bodies, crowds and
 * sets alike and nothing has to be drawn twice.
 */

type Ctx2D = CanvasRenderingContext2D;
type Rgb = [number, number, number];

export const STYLES = ["cel", "ink", "print", "wash", "manga"] as const;
export type StyleName = (typeof STYLES)[number];

let current: StyleName = "cel";

export const setStyle = (name: string | undefined) => {
  current = STYLES.find((s) => s === name) ?? "cel";
  setKnockout(current === "ink" || current === "print" || current === "manga");
  setSolidInk(current === "manga");
  // the cel finish's own pen, inks and hands (cel.ts); every other finish keeps the house's
  setCelFinish(current === "cel");
};

export const styleNow = () => current;

/** True when the picture goes through a screen: lines must be solid ink or they come out as rows of dots. */
export const printing = () => current === "ink" || current === "print" || current === "manga";

/** What the set is doing to the scene: an ordinary plate, a night one, or the flash of a blow. */
export type Mood = "day" | "night" | "hot" | "deep";

const PAPER: Rgb = [246, 240, 228];
const INK: Rgb = [24, 20, 30];
const SPOT: Rgb = [222, 44, 72];
/** the print's figure ink; the set's ink changes with the mood */
const INDIGO: Rgb = [30, 22, 62];
const CREAM: Rgb = [250, 240, 226];
/** each plate runs from its deepest ink to its bare light */
const PLATES: Record<Mood, [Rgb, Rgb]> = {
  day: [[74, 22, 52], [236, 164, 160]],
  night: [[16, 12, 40], [112, 92, 176]],
  hot: [[120, 8, 34], [255, 132, 120]],
  // a dark corner of the day set: the same ink, so it reads as the same room
  deep: [[74, 22, 52], [236, 164, 160]],
};
/** the light tone a figure's shadows take from the set around it */
const BOUNCE: Record<Mood, Rgb> = {
  day: [232, 188, 186],
  night: [186, 172, 224],
  hot: [250, 176, 164],
  deep: [232, 188, 186],
};
const MID: Rgb = [112, 96, 150];

/** Tone for each of the 256 lumas: below 0 is solid ink, above 255 bare paper. */
const curve = (points: [number, number][]) => {
  const lut = new Int16Array(256);
  for (let l = 0; l < 256; l += 1) {
    let lo = points[0] ?? [0, 0];
    let hi = points.at(-1) ?? [255, 255];
    for (const p of points) {
      if (p[0] <= l) {
        lo = p;
      }
    }
    for (const p of [...points].reverse()) {
      if (p[0] >= l) {
        hi = p;
      }
    }
    const span = hi[0] - lo[0];
    const k = span > 0 ? (l - lo[0]) / span : 0;
    lut[l] = Math.round(lo[1] + (hi[1] - lo[1]) * k);
  }
  return lut;
};

/** Figures: lines and black cloth go solid, skin stays paper, everything between is tone. */
const FIGURE = curve([
  [0, -80],
  [26, -80],
  [44, 34],
  [90, 96],
  [150, 150],
  [196, 204],
  [216, 236],
  [232, 340],
  [255, 340],
]);

/** A set at night: the same picture pushed down into the ink. */
const PLATE_NIGHT = curve([
  [0, -40],
  [60, 20],
  [130, 60],
  [190, 104],
  [255, 150],
]);

/** Sets sit back: nothing darker than a mid tone, the lights burnt out to paper. */
const PLATE = curve([
  [0, 70],
  [60, 96],
  [130, 150],
  [190, 206],
  [226, 244],
  [244, 340],
  [255, 340],
]);

type Screens = { key: string; dots: Uint8Array; grain: Uint8Array; warp: Int16Array[] };
let screens: Screens | null = null;

const fract = (v: number) => v - Math.floor(v);
const speck = (x: number, y: number, seed: number) => fract(Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43_758.5453);

/** Smooth noise on a grid of `cell` pixels. */
const cloud = (x: number, y: number, cell: number, seed: number) => {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const fx = x / cell - gx;
  const fy = y / cell - gy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = speck(gx, gy, seed) * (1 - sx) + speck(gx + 1, gy, seed) * sx;
  const bottom = speck(gx, gy + 1, seed) * (1 - sx) + speck(gx + 1, gy + 1, seed) * sx;
  return top * (1 - sy) + bottom * sy;
};

/** How far the hand wanders, for three drawings of the same picture. */
const BOIL = 3;

/** The screens for a canvas size: the dot screen, the paper's tooth, and the wobble of a hand-drawn line. */
const screensFor = (width: number, height: number): Screens => {
  const key = `${width}x${height}`;
  if (screens?.key === key) {
    return screens;
  }
  const scale = width / 1080;
  const pitch = 7.5 * scale;
  const w = (Math.PI * 2) / pitch;
  const dots = new Uint8Array(width * height);
  const grain = new Uint8Array(width * height);
  const warp = Array.from({ length: BOIL }, () => new Int16Array(width * height));
  const cell = 26 * scale;
  const reach = 2.4 * scale;
  let p = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // a 45 degree dot screen
      const u = (x + y) * 0.7071 * w;
      const v = (y - x) * 0.7071 * w;
      dots[p] = Math.round(127.5 + 62 * (Math.cos(u) + Math.cos(v)));
      const tooth = speck(x, y, 3) * 0.55 + cloud(x, y, 5 * scale, 7) * 0.45;
      grain[p] = Math.round(255 * tooth);
      for (let b = 0; b < BOIL; b += 1) {
        const dx = Math.round((cloud(x, y, cell, 11 + b * 5) - 0.5) * 2 * reach + (speck(x, y, 40 + b) - 0.5) * 0.9 * scale);
        const dy = Math.round((cloud(x, y, cell, 23 + b * 5) - 0.5) * 2 * reach);
        const tx = Math.min(width - 1, Math.max(0, x + dx));
        const ty = Math.min(height - 1, Math.max(0, y + dy));
        const map = warp[b];
        if (map) {
          map[p] = tx - x + (ty - y) * width;
        }
      }
      p += 1;
    }
  }
  screens = { key, dots, grain, warp };
  return screens;
};

type Kind = "plate" | "figure";

/** Ink or bare paper for one pixel: tone against the screen, with a soft edge so dots stay round. */
const coverage = (tone: number, dot: number) => {
  const v = (tone - dot) * 5 + 128;
  if (v <= 0) {
    return 0;
  }
  return v >= 255 ? 1 : v / 255;
};

const isSpot = (r: number, g: number, b: number) => r > 150 && r - g > 80 && r - b > 50;

/** How red a pixel is, 0 to 1, with a soft shoulder where `isSpot` has a cliff. */
const spotOf = (r: number, g: number, b: number) => {
  if (r < 120) {
    return 0;
  }
  const k = Math.min(1, Math.max(0, (Math.min(r - g, r - b + 30) - 50) / 60));
  return k * k * (3 - 2 * k);
};

/** A manga page: one ink through a dot screen. Red survives on figures as the one spot colour. */
const inkPass = (ctx: Ctx2D, kind: Kind, mood: Mood) => {
  const { width, height } = ctx.canvas;
  const { dots } = screensFor(width, height);
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const plate = mood === "night" ? PLATE_NIGHT : PLATE;
  const lut = kind === "figure" ? FIGURE : plate;
  const keepRed = kind === "figure";
  let p = 0;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] ?? 0;
    if (a > 0) {
      const r = d[i] ?? 0;
      const g = d[i + 1] ?? 0;
      const b = d[i + 2] ?? 0;
      if (keepRed && isSpot(r, g, b)) {
        d[i] = SPOT[0];
        d[i + 1] = SPOT[1];
        d[i + 2] = SPOT[2];
      } else {
        const l = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
        const k = coverage(lut[l] ?? 0, dots[p] ?? 128);
        d[i] = INK[0] + (PAPER[0] - INK[0]) * k;
        d[i + 1] = INK[1] + (PAPER[1] - INK[1]) * k;
        d[i + 2] = INK[2] + (PAPER[2] - INK[2]) * k;
      }
    }
    p += 1;
  }
  ctx.putImageData(img, 0, 0);
};

/**
 * A poster print. The set is one ink, deep to light, in the colour of the
 * scene's mood; figures are indigo and cream with two flat tones between, the
 * lighter one borrowed from the set so the people stand in its light.
 */
const printPass = (ctx: Ctx2D, kind: Kind, mood: Mood) => {
  const { width, height } = ctx.canvas;
  const { grain } = screensFor(width, height);
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const [deep, bare] = PLATES[mood];
  const bounce = BOUNCE[mood];
  let p = 0;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] ?? 0;
    if (a > 0) {
      const r = d[i] ?? 0;
      const g = d[i + 1] ?? 0;
      const b = d[i + 2] ?? 0;
      const l = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
      if (kind === "plate") {
        // the rose plate, a little uneven where the roller ran dry
        const dry = ((grain[p] ?? 128) - 128) / 255;
        const k = Math.min(1, Math.max(0, (l - 30) / 205 + dry * 0.1));
        // a night set is painted dark already: lift it, or the plate prints as a black page
        let t = k * k * (3 - 2 * k);
        if (mood === "night") {
          t = Math.min(1, k * 1.5) ** 0.45;
        } else if (mood === "deep") {
          // a dark set lifted far enough to keep the room's colour, not so far that wood prints as glass
          t = Math.min(1, k * 1.35) ** 0.72;
        }
        d[i] = deep[0] + (bare[0] - deep[0]) * t;
        d[i + 1] = deep[1] + (bare[1] - deep[1]) * t;
        d[i + 2] = deep[2] + (bare[2] - deep[2]) * t;
      } else {
        // three flat inks and the paper: no screen, so nothing turns to mush on a small phone
        const tone = Math.min(1, Math.max(0, (FIGURE[l] ?? 0) / 255));
        const dry = tone > 0.08 && tone < 0.92 ? (((grain[p] ?? 128) - 128) / 255) * 0.07 : 0;
        const k = tone + dry;
        let from = INDIGO;
        let to = MID;
        let t = k / 0.5;
        if (k >= 0.8) {
          from = bounce;
          to = CREAM;
          t = (k - 0.8) / 0.2;
        } else if (k >= 0.5) {
          from = MID;
          to = bounce;
          t = (k - 0.5) / 0.3;
        }
        // the red spot comes in by degrees, so its edge is as smooth as the drawing's
        const red = spotOf(r, g, b);
        d[i] = from[0] + (to[0] - from[0]) * t;
        d[i + 1] = from[1] + (to[1] - from[1]) * t;
        d[i + 2] = from[2] + (to[2] - from[2]) * t;
        if (red > 0) {
          d[i] += (SPOT[0] - (d[i] ?? 0)) * red;
          d[i + 1] += (SPOT[1] - (d[i + 1] ?? 0)) * red;
          d[i + 2] += (SPOT[2] - (d[i + 2] ?? 0)) * red;
        }
      }
    }
    p += 1;
  }
  ctx.putImageData(img, 0, 0);
};

/**
 * Pencil and watercolour. Every pixel is fetched from a little way off, by a
 * slowly varying amount, so straight vector edges wander like a drawn line;
 * colour thins and pools with the paper's tooth, and the dark line breaks up
 * into graphite.
 */
const washPass = (ctx: Ctx2D, kind: Kind, phase: number) => {
  const { width, height } = ctx.canvas;
  const { grain, warp } = screensFor(width, height);
  const map = warp[kind === "figure" ? phase % BOIL : 0];
  if (!map) {
    return;
  }
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const src = d.slice();
  let p = 0;
  for (let i = 0; i < d.length; i += 4) {
    const from = i + (map[p] ?? 0) * 4;
    const a = src[from + 3] ?? 0;
    d[i + 3] = a;
    if (a > 0) {
      const r = src[from] ?? 0;
      const g = src[from + 1] ?? 0;
      const b = src[from + 2] ?? 0;
      const l = r * 0.299 + g * 0.587 + b * 0.114;
      const tooth = ((grain[p] ?? 128) - 128) / 128;
      if (kind === "figure" && l < 70) {
        // graphite: dark, never black, and it skips over the paper's hollows
        const skip = Math.max(0, tooth) * 0.16;
        d[i] = 58 + (r - 58) * 0.35 + (236 - 58) * skip;
        d[i + 1] = 50 + (g - 50) * 0.35 + (228 - 50) * skip;
        d[i + 2] = 62 + (b - 62) * 0.35 + (214 - 62) * skip;
      } else {
        // pigment: thinned toward the paper, heavier where the tooth holds it
        const thin = kind === "plate" ? 0.3 : 0.1;
        const hold = 1 - tooth * (kind === "plate" ? 0.1 : 0.07);
        d[i] = (r + (PAPER[0] - r) * thin) * hold;
        d[i + 1] = (g + (PAPER[1] - g) * thin) * hold;
        d[i + 2] = (b + (PAPER[2] - b) * thin) * hold;
      }
    }
    p += 1;
  }
  ctx.putImageData(img, 0, 0);
};

// ---------------------------------------------------------------- manga

/**
 * The manga finish is set at the scale of the printed page, not of the
 * canvas: whoever owns the page says how far apart, in canvas pixels, the
 * dots of a screentone sheet are, and how wide the white gap is that parts a
 * figure from a dark set. Zero means "work it out from the canvas width".
 */
const mangaScreen = { pitch: 0, halo: 0 };

export const setMangaScreen = (pitch: number, halo: number) => {
  mangaScreen.pitch = pitch;
  mangaScreen.halo = halo;
};

const pitchFor = (width: number) => (mangaScreen.pitch > 0 ? mangaScreen.pitch : Math.max(4, width / 150));
/** The pitch of the page's dot screen, in canvas px, for a canvas this wide: for tone laid by hand to match it. */
export const screenPitch = (width: number) => pitchFor(width);
const haloFor = (width: number) => (mangaScreen.halo > 0 ? mangaScreen.halo : Math.max(2, width / 400));

/** The three sheets of screentone a figure is printed with, as the share of the paper each covers. */
export const TONE_SHEETS = { light: 0.17, mid: 0.33, dark: 0.55 } as const;

/** Fill lumas at or above each step take that sheet; below the last is solid ink. */
const SHEET_STEPS: [number, number][] = [
  [194, 0],
  [146, TONE_SHEETS.light],
  [98, TONE_SHEETS.mid],
  [50, TONE_SHEETS.dark],
];

const sheetOf = (l: number) => {
  for (const [from, cover] of SHEET_STEPS) {
    if (l >= from) {
      return cover;
    }
  }
  return 1;
};

/** A 45 degree round-dot screen: 0 at a dot's heart, 1 halfway between dots. */
const dotScreen = (x: number, y: number, k: number) => 0.5 + 0.25 * (Math.cos((x + y) * k) + Math.cos((y - x) * k));

/** How much ink one pixel of a sheet carries, with a pixel-wide soft edge so the dots stay round. */
const dotInk = (cover: number, dot: number, sharp: number) => {
  if (cover <= 0) {
    return 0;
  }
  if (cover >= 1) {
    return 1;
  }
  const v = 0.5 + (cover - dot) * sharp;
  if (v <= 0) {
    return 0;
  }
  return v >= 1 ? 1 : v;
};

/** The darkest and lightest luma within `r` pixels of each pixel: where a line runs, and what it runs over. */
const minMax = (lum: Uint8Array, width: number, height: number, r: number) => {
  const lo = new Uint8Array(lum.length);
  const hi = new Uint8Array(lum.length);
  const rowLo = new Uint8Array(lum.length);
  const rowHi = new Uint8Array(lum.length);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      let a = 255;
      let b = 0;
      const from = Math.max(0, x - r);
      const to = Math.min(width - 1, x + r);
      for (let i = from; i <= to; i += 1) {
        const v = lum[row + i] ?? 0;
        a = v < a ? v : a;
        b = v > b ? v : b;
      }
      rowLo[row + x] = a;
      rowHi[row + x] = b;
    }
  }
  for (let y = 0; y < height; y += 1) {
    const from = Math.max(0, y - r);
    const to = Math.min(height - 1, y + r);
    for (let x = 0; x < width; x += 1) {
      let a = 255;
      let b = 0;
      for (let j = from; j <= to; j += 1) {
        const at = j * width + x;
        const va = rowLo[at] ?? 255;
        const vb = rowHi[at] ?? 0;
        a = va < a ? va : a;
        b = vb > b ? vb : b;
      }
      lo[y * width + x] = a;
      hi[y * width + x] = b;
    }
  }
  return { lo, hi };
};

/**
 * A figure printed as a manga artist would: the line and the blacks are solid
 * ink, skin and the lit side of light cloth are bare paper, and every mid
 * tone is cut from one of three flat sheets of dots. A line is anything
 * darker than what it runs over and too thin to be a shape (what a
 * morphological closing takes away): it is inked solid whatever colour it was
 * drawn in, over the sheet of what is under it, so a gold trim or a grey seam
 * prints as a crisp line instead of a row of dots.
 */
const mangaFigurePass = (ctx: Ctx2D) => {
  const { width, height } = ctx.canvas;
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const n = width * height;
  const lum = new Uint8Array(n);
  const solid = new Uint8Array(n);
  for (let p = 0; p < n; p += 1) {
    const i = p * 4;
    // round the figure is paper, so its outline reads as a line on white
    lum[p] = (d[i + 3] ?? 0) === 0 ? 255 : (d[i] ?? 0) * 0.299 + (d[i + 1] ?? 0) * 0.587 + (d[i + 2] ?? 0) * 0.114;
    solid[p] = (d[i + 3] ?? 0) === 0 ? 0 : 255;
  }
  const pitch = pitchFor(width);
  const k = (Math.PI * 2) / (pitch * Math.SQRT2);
  const sharp = pitch / 1.6;
  const reach = Math.max(1, Math.round(pitch / 3));
  // closing: the lightest within reach, then the darkest of those, is the picture with its thin dark lines taken out
  const { hi, lo: core } = minMax(lum, width, height, reach);
  const { lo: under } = minMax(hi, width, height, reach);
  // the figure's own edge: whatever is dark there is its outline, however pale the light has made it
  const { lo: open } = minMax(solid, width, height, reach + 1);
  for (let p = 0; p < n; p += 1) {
    const i = p * 4;
    if ((d[i + 3] ?? 0) === 0) {
      continue;
    }
    const l = lum[p] ?? 0;
    const x = p % width;
    const y = (p - x) / width;
    const dot = dotScreen(x, y, k);
    const base = under[p] ?? 255;
    const dark = base - l;
    let ink: number;
    // a line has ink at its heart: a narrow sliver of pale shadow (the fold of a white blouse, the
    // shadow under a collar) is as dark against the paper as a line's soft edge, but has no ink in it
    const inked = (core[p] ?? 0) < 150 || (open[p] ?? 255) === 0;
    if (dark > 60 && base > 40 && inked) {
      // on a line: as much ink as the line is dark against its ground, over the ground's sheet; a faint
      // sliver of shadow is not a line, and goes to its own sheet below
      const part = Math.min(1, (1.7 * (dark - 24)) / base);
      ink = part + (1 - part) * dotInk(sheetOf(base), dot, sharp);
    } else if (dark > 30 && !inked) {
      // too thin to be a shadow and too pale to be a line: printed as the ground it lies on
      ink = dotInk(sheetOf(base), dot, sharp);
    } else {
      ink = dotInk(sheetOf(l), dot, sharp);
    }
    const v = 255 * (1 - ink);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
};

/**
 * A set printed as a manga background: pure black where it is dark, bare
 * paper where it is lit, and a dot screen whose dots grow with the dark in
 * between, so a sky or a night shades smoothly from one to the other the way
 * a gradient sheet does. Nights are lifted out of the solid black, or every
 * night set prints as a black page.
 */
const plateCover = (l: number) => {
  const t = Math.min(1, Math.max(0, (236 - l) / 206));
  const cover = t ** 1.2;
  if (cover > 0.86) {
    return 1;
  }
  return cover < 0.05 ? 0 : cover;
};

const mangaPlatePass = (ctx: Ctx2D, mood: Mood) => {
  const { width, height } = ctx.canvas;
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const n = width * height;
  const pitch = pitchFor(width);
  const k = (Math.PI * 2) / (pitch * Math.SQRT2);
  const sharp = pitch / 1.6;
  const night = mood === "night" || mood === "deep";
  const lum = new Uint8Array(n);
  for (let p = 0; p < n; p += 1) {
    const i = p * 4;
    const l = (d[i] ?? 0) * 0.299 + (d[i + 1] ?? 0) * 0.587 + (d[i + 2] ?? 0) * 0.114;
    // nights are lifted out of the solid black, or every night set prints as a black page
    const lifted = night ? 30 + l * 0.9 : l;
    lum[p] = (d[i + 3] ?? 0) === 0 ? 255 : Math.min(255, Math.round(lifted));
  }
  // a pen line thinner than the screen is inked as a line, not broken into a row of dots: a dark
  // line is darker than its closing (the picture with thin dark marks taken out), a light line
  // on black lighter than its opening
  const reach = Math.max(1, Math.round(pitch / 3));
  const { hi, lo: core } = minMax(lum, width, height, reach);
  const { lo: under } = minMax(hi, width, height, reach);
  const { hi: over } = minMax(core, width, height, reach);
  for (let p = 0; p < n; p += 1) {
    const i = p * 4;
    if ((d[i + 3] ?? 0) === 0) {
      continue;
    }
    const l = lum[p] ?? 255;
    const x = p % width;
    const y = (p - x) / width;
    const dot = dotScreen(x, y, k);
    const ground = under[p] ?? 255;
    const sky = over[p] ?? 0;
    let ink: number;
    if (ground - l > 60 && (core[p] ?? 255) < 150) {
      const part = Math.min(1, (1.7 * (ground - l - 24)) / Math.max(ground, 1));
      ink = part + (1 - part) * dotInk(plateCover(ground), dot, sharp);
    } else if (l - sky > 60 && (hi[p] ?? 0) > 150) {
      const part = Math.min(1, (1.7 * (l - sky - 24)) / Math.max(255 - sky, 1));
      ink = (1 - part) * dotInk(plateCover(sky), dot, sharp);
    } else {
      ink = dotInk(plateCover(l), dot, sharp);
    }
    const v = 255 * (1 - ink);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
};

/** A flat sheet of tone for anything drawn by hand on a manga page: a pattern of dots at one of the sheets' densities. */
export const toneSheet = (ctx: Ctx2D, cover: number, pitch: number) => {
  const size = Math.max(4, Math.round(pitch * Math.SQRT2 * 4));
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext("2d");
  if (!tctx) {
    return null;
  }
  // the tile repeats seamlessly: its side is a whole number of dot periods along both diagonals
  const k = (Math.PI * 2) / (size / 4);
  const img = tctx.createImageData(size, size);
  const sharp = pitch / 1.6;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const ink = dotInk(cover, 0.5 + 0.25 * (Math.cos((x + y) * k) + Math.cos((y - x) * k)), sharp);
      const at = (y * size + x) * 4;
      img.data[at] = 0;
      img.data[at + 1] = 0;
      img.data[at + 2] = 0;
      img.data[at + 3] = Math.round(255 * ink);
    }
  }
  tctx.putImageData(img, 0, 0);
  return ctx.createPattern(tile, "repeat");
};

let haloCanvas: HTMLCanvasElement | null = null;

/**
 * The white gap a manga artist leaves round a figure so it reads against a
 * dark or toned set: the figure's own shape, grown a little, in bare paper.
 * Expects an identity transform; draws under where the layer will go.
 */
export const stampHalo = (ctx: Ctx2D, layer: HTMLCanvasElement) => {
  if (current !== "manga") {
    return;
  }
  if (!haloCanvas) {
    haloCanvas = document.createElement("canvas");
  }
  if (haloCanvas.width !== layer.width || haloCanvas.height !== layer.height) {
    haloCanvas.width = layer.width;
    haloCanvas.height = layer.height;
  }
  const hctx = haloCanvas.getContext("2d");
  if (!hctx) {
    return;
  }
  hctx.globalCompositeOperation = "copy";
  hctx.drawImage(layer, 0, 0);
  hctx.globalCompositeOperation = "source-in";
  hctx.fillStyle = "#ffffff";
  hctx.fillRect(0, 0, layer.width, layer.height);
  hctx.globalCompositeOperation = "source-over";
  const r = haloFor(layer.width);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.drawImage(haloCanvas, Math.cos(a) * r, Math.sin(a) * r);
  }
};

/** Treat what has been painted so far as the set. Call once the set and crowd are down. */
export const treatPlate = (ctx: Ctx2D, mood: Mood) => {
  if (current === "ink") {
    inkPass(ctx, "plate", mood);
  } else if (current === "print") {
    printPass(ctx, "plate", mood);
  } else if (current === "wash") {
    washPass(ctx, "plate", 0);
  } else if (current === "manga") {
    mangaPlatePass(ctx, mood);
  }
};

/** Treat one figure on its own layer. `time` picks which of the hand's three wobbles this drawing gets. */
export const treatFigure = (layer: HTMLCanvasElement, time: number, mood: Mood) => {
  const lctx = layer.getContext("2d");
  if (!lctx) {
    return;
  }
  lctx.save();
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  if (current === "ink") {
    inkPass(lctx, "figure", mood);
  } else if (current === "print") {
    printPass(lctx, "figure", mood);
  } else if (current === "wash") {
    washPass(lctx, "figure", Math.floor(time * 6));
  } else if (current === "manga") {
    mangaFigurePass(lctx);
  }
  lctx.restore();
};

/** A wash that sinks a layer into the set: the crowd wears it, so mourners never print as loud as the leads. */
export const plateWash = (mood: Mood) => {
  const [deep, bare] = PLATES[mood];
  return `rgba(${Math.round((deep[0] + bare[0]) / 2)},${Math.round((deep[1] + bare[1]) / 2)},${Math.round((deep[2] + bare[2]) / 2)},0.42)`;
};

/** The set's own dark ink: what a shape too far off for detail is printed in. */
export const plateInk = (mood: Mood) => {
  const [deep, bare] = PLATES[mood];
  return `rgb(${Math.round(deep[0] * 0.7 + bare[0] * 0.3)},${Math.round(deep[1] * 0.7 + bare[1] * 0.3)},${Math.round(deep[2] * 0.7 + bare[2] * 0.3)})`;
};

/** The colour drawn lines and paper cut-outs use in this style. */
export const paperColor = () => (current === "print" ? `rgb(${CREAM.join(",")})` : `rgb(${PAPER.join(",")})`);
export const inkColor = () => (current === "print" ? `rgb(${INDIGO.join(",")})` : `rgb(${INK.join(",")})`);

const grey = (v: number) => {
  const h = Math.round(Math.min(255, Math.max(0, v)))
    .toString(16)
    .padStart(2, "0");
  return `#${h}${h}${h}`;
};

const lumaOf = (color: string) => {
  const [r, g, b] = toRgb(color);
  return r * 0.299 + g * 0.587 + b * 0.114;
};

const printed = new WeakMap<Look, Look>();
const printedManga = new WeakMap<Look, Look>();

/**
 * Cloth on a manga page takes one of the sheets: white cloth stays paper with
 * a light tone in its shadow, light cloth the light sheet, mid cloth the mid
 * sheet, dark cloth the dark sheet, black cloth solid. Its shadow is one sheet
 * darker. The greys are the middles of the figure pass's steps.
 */
const MANGA_CLOTH: [number, string, string][] = [
  [222, "#ffffff", "#aaaaaa"],
  [128, "#aaaaaa", "#7a7a7a"],
  [80, "#7a7a7a", "#4a4a4a"],
  [50, "#4a4a4a", "#141414"],
];

const mangaCloth = (cloth: number): Pick<Look, "cloth" | "clothShade"> => {
  for (const [from, fill, shade] of MANGA_CLOTH) {
    if (cloth >= from) {
      return { cloth: fill, clothShade: shade };
    }
  }
  return { cloth: "#232323", clothShade: "#000000" };
};

/**
 * A look as it goes to the printer. Luma alone would turn a brown face line
 * into a row of dots and dark hair into a tone, so the masses that carry a
 * face are set by hand: line is ink, skin is paper, dark hair is solid with
 * its strands cut out in white, pale hair is paper with an inked line.
 */
export const styleLook = (look: Look): Look => {
  if (!printing()) {
    return look;
  }
  const cache = current === "manga" ? printedManga : printed;
  const done = cache.get(look);
  if (done) {
    return done;
  }
  const hair = lumaOf(look.hair);
  const darkHair = hair < 78;
  const paleHair = hair > 150;
  let hairSet: Pick<Look, "hair" | "hairShade" | "hairLight" | "hairLine"> = {
    hair: grey(hair * 0.9),
    hairShade: grey(hair * 0.5),
    hairLight: "#ffffff",
    hairLine: "#000000",
  };
  if (darkHair && !look.extra) {
    hairSet = { hair: "#000000", hairShade: "#000000", hairLight: "#ffffff", hairLine: "#000000" };
  } else if (look.extra) {
    // extras print a light grey, in a tone that follows their own hair, so no two neighbours print alike and none
    // matches a lead: lighter than Tamsin's indigo, darker than Felix's pale gold, never Jasper's black
    const tone = 160 + (hair / 255) * 35;
    hairSet = { hair: grey(tone), hairShade: grey(tone * 0.72), hairLight: "#ffffff", hairLine: "#000000" };
  } else if (paleHair) {
    hairSet = { hair: "#e2e2e2", hairShade: "#a8a8a8", hairLight: "#ffffff", hairLine: "#000000" };
  }
  const cloth = lumaOf(look.cloth);
  const out: Look = {
    ...look,
    ...hairSet,
    skin: "#ffffff",
    skinShade: "#cdcdcd",
    skinLine: "#000000",
    eye: grey(Math.min(120, lumaOf(look.eye) * 0.8)),
    eyeDark: "#000000",
    eyeLight: "#ffffff",
    // three tone slots, so no two leads print alike: black, a mid tone, a pale one
    cloth: cloth < 50 ? "#232323" : grey(Math.min(200, Math.max(96, cloth * 3.2 - 90))),
    clothShade: cloth < 50 ? "#000000" : grey(Math.min(150, Math.max(56, cloth * 2.6 - 100))),
    trim: cloth < 50 ? "#ffffff" : look.trim,
    ...(current === "manga" ? mangaCloth(cloth) : {}),
  };
  cache.set(look, out);
  return out;
};
