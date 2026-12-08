import { setKnockout, toRgb } from "./cel";
import type { Look } from "./looks";

/**
 * The finish. The drawing code makes the same shapes whatever the style; a
 * style decides what those shapes are printed with.
 *
 *   cel    flat colour, a soft glow and a grade: the first look this had
 *   ink    a manga page: black ink, screentone dots, paper, one red
 *   print  a two-colour print: the set in one ink, the figures in another
 *   wash   pencil and watercolour on rough paper, the line never quite still
 *
 * Every pass works on finished pixels, so it treats heads, bodies, crowds and
 * sets alike and nothing has to be drawn twice.
 */

type Ctx2D = CanvasRenderingContext2D;
type Rgb = [number, number, number];

export const STYLES = ["cel", "ink", "print", "wash"] as const;
export type StyleName = (typeof STYLES)[number];

let current: StyleName = "cel";

export const setStyle = (name: string | undefined) => {
  current = STYLES.find((s) => s === name) ?? "cel";
  setKnockout(current === "ink" || current === "print");
};

export const styleNow = () => current;

/** True when the picture goes through a screen: lines must be solid ink or they come out as rows of dots. */
export const printing = () => current === "ink" || current === "print";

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

/** Treat what has been painted so far as the set. Call once the set and crowd are down. */
export const treatPlate = (ctx: Ctx2D, mood: Mood) => {
  if (current === "ink") {
    inkPass(ctx, "plate", mood);
  } else if (current === "print") {
    printPass(ctx, "plate", mood);
  } else if (current === "wash") {
    washPass(ctx, "plate", 0);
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
  const done = printed.get(look);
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
  };
  printed.set(look, out);
  return out;
};
