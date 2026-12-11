import { brush, LINE, type P, pxPerUnit, SCREEN_LINE, screenPx, setPenFinish, setScreenPen, smooth, spline, trace } from "./pen";

/**
 * Cel drawing: every piece of a figure is one closed shape that is filled
 * flat, given a hard shadow down the side turned from the light, and inked
 * with a line that is fine where the light hits and heavy where it does not.
 * The shadow is cut from the shape itself, so it follows the form of whatever
 * is drawn instead of being a stripe laid over the figure.
 */

type Ctx2D = CanvasRenderingContext2D;

/** Unit vector toward the key light: ahead of the figure and above it. */
export const KEY: P = [0.6, -0.8];

/** The shot's key on the screen (x right, y up), when the shot sets one (body3d/index.ts setFigureLight). */
let screenKey: readonly [number, number] | null = null;

export const setScreenKey = (key: readonly [number, number] | null) => {
  screenKey = key;
};

export const screenKeyNow = () => screenKey;

/**
 * The key in the drawing's own units: the figure's (KEY), or the shot's carried back through the transform, so a
 * figure drawn mirrored is still lit from the same side of the picture as everyone else.
 */
export const keyIn = (ctx: Ctx2D): P => {
  if (!(screenKey && celLook)) {
    return KEY;
  }
  const m = ctx.getTransform();
  const det = m.a * m.d - m.b * m.c || 1;
  // the screen's y runs down the canvas
  const sx = screenKey[0];
  const sy = -screenKey[1];
  const x = (m.d * sx - m.c * sy) / det;
  const y = (-m.b * sx + m.a * sy) / det;
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};

type Rgb = [number, number, number];

const HEX3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i;
const HEX6 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const RGBA = /^rgba?\(([^)]+)\)$/i;

export const toRgb = (color: string): Rgb => {
  const long = HEX6.exec(color);
  if (long) {
    return [Number.parseInt(long[1] ?? "0", 16), Number.parseInt(long[2] ?? "0", 16), Number.parseInt(long[3] ?? "0", 16)];
  }
  const short = HEX3.exec(color);
  if (short) {
    return [
      Number.parseInt(`${short[1]}${short[1]}`, 16),
      Number.parseInt(`${short[2]}${short[2]}`, 16),
      Number.parseInt(`${short[3]}${short[3]}`, 16),
    ];
  }
  const fn = RGBA.exec(color);
  if (fn) {
    const parts = (fn[1] ?? "").split(",").map((v) => Number(v));
    return [parts[0] ?? 128, parts[1] ?? 128, parts[2] ?? 128];
  }
  return [128, 128, 128];
};

const css = (c: Rgb) => `rgb(${c.map((v) => Math.round(Math.min(255, Math.max(0, v)))).join(",")})`;

export const mixColor = (a: string, b: string, k: number) => {
  const ca = toRgb(a);
  const cb = toRgb(b);
  return css([ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, ca[2] + (cb[2] - ca[2]) * k]);
};

export const lum = (color: string) => {
  const c = toRgb(color);
  return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
};

let knockout = false;

/**
 * Is the finish the cel (style.ts setStyle)? The screen's pen, the inks in each fill's own hue, the shot's one key,
 * and the hands drawn as one shape are the cel finish's; every other finish (print, ink, wash, the manga page)
 * draws as it was approved.
 */
let celLook = true;

export const setCelFinish = (on: boolean) => {
  celLook = on;
  setPenFinish(on);
};

export const celFinish = () => celLook;

/** In a printed style black cloth cannot carry a black line: its seams and folds are knocked out in a pale one. */
export const setKnockout = (on: boolean) => {
  knockout = on;
};

let solid = false;
let floor = 0;

/**
 * The thinnest a house-weight line may print, in canvas pixels. A manga page
 * prints small figures in solid ink, and a line finer than about a pixel and a
 * half breaks into dots there; the video leaves it at 0.
 */
export const setLineFloor = (px: number) => {
  floor = px;
  // a page that sets a floor under its lines keeps the head's weights; the video draws with the screen's pen
  setScreenPen(px === 0);
};

export const lineFloor = () => floor;

/** Is every line solid ink (a manga page)? */
export const solidInk = () => solid;

/** On a manga page every line is solid ink: black, or knocked out in white on black cloth. */
export const setSolidInk = (on: boolean) => {
  solid = on;
};

const toLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.040_45 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

const fromLinear = (v: number) => 255 * (v <= 0.003_130_8 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055);

/** sRGB to OKLab (lightness 0..1, then the two colour axes). */
const toOklab = (c: Rgb): Rgb => {
  const r = toLinear(c[0]);
  const g = toLinear(c[1]);
  const b = toLinear(c[2]);
  const l = Math.cbrt(0.412_221_5 * r + 0.536_332_5 * g + 0.051_446 * b);
  const m = Math.cbrt(0.211_903_5 * r + 0.680_699_5 * g + 0.107_397 * b);
  const s = Math.cbrt(0.088_302_5 * r + 0.281_718_8 * g + 0.629_978_7 * b);
  return [0.210_454_3 * l + 0.793_617_8 * m - 0.004_072 * s, 1.977_998_5 * l - 2.428_592_2 * m + 0.450_593_7 * s, 0.025_904 * l + 0.782_771_8 * m - 0.808_675_8 * s];
};

/** OKLab back to sRGB, unclamped (a channel outside 0..255 is out of gamut). */
const fromOklab = (c: Rgb): Rgb => {
  const l = (c[0] + 0.396_337_8 * c[1] + 0.215_803_8 * c[2]) ** 3;
  const m = (c[0] - 0.105_561_3 * c[1] - 0.063_854_2 * c[2]) ** 3;
  const s = (c[0] - 0.089_484_2 * c[1] - 1.291_485_5 * c[2]) ** 3;
  return [
    fromLinear(4.076_741_7 * l - 3.307_711_6 * m + 0.230_97 * s),
    fromLinear(-1.268_438 * l + 2.609_757_4 * m - 0.341_319_4 * s),
    fromLinear(-0.004_196_1 * l - 0.703_418_6 * m + 1.707_614_7 * s),
  ];
};

const inGamut = (c: Rgb) => c.every((v) => v >= -0.5 && v <= 255.5);

/**
 * A white's line (cel finish): a fill lighter than `from` (OKLab lightness, eased in over the range) with less colour
 * of its own than `grey` (OKLab chroma, eased out) is lined `light` light in the hue of its own shadow tone (a cool
 * blue-violet for a white), `chroma` rich: a slate lilac, not the grey its own darkening would give.
 */
const PALE_INK = { from: [0.8, 0.85], grey: [0.02, 0.03], light: 0.45, chroma: 0.05 } as const;

/** A smoothstep over 0..1, clamped. */
const smooth01 = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** The darkest a figure's line may be (OKLab lightness): never a black hole in the drawing. */
const INK_FLOOR = 0.165;

/**
 * The ink for a fill: the same hue, half as light (never under INK_FLOOR) and a little richer, as an animator
 * darkens each colour for its own line. Never black, except on a manga page.
 */
export const inkOf = (fill: string) => {
  if (solid) {
    return lum(fill) < 0.17 ? "#ffffff" : "#000000";
  }
  if (knockout && lum(fill) < 0.17) {
    return "#9c9c9c";
  }
  if (!celLook) {
    // the house finish's ink: the fill pulled most of the way to a warm dark brown
    const c = toRgb(fill);
    const k = lum(fill) > 0.5 ? 0.6 : 0.72;
    return css([c[0] * (1 - k) + 58 * k * 0.9, c[1] * (1 - k) + 30 * k * 0.9, c[2] * (1 - k) + 44 * k * 0.9]);
  }
  const [l, a, b] = toOklab(toRgb(fill));
  const lightness = Math.max(INK_FLOOR, 0.5 * l);
  // richer by 15%, then back toward grey only as far as the screen needs to show it at that hue
  let k = 1.15;
  let out = fromOklab([lightness, a * k, b * k]);
  for (let i = 0; i < 12 && !inGamut(out); i += 1) {
    k *= 0.85;
    out = fromOklab([lightness, a * k, b * k]);
  }
  // a white (pale and nearly without a hue of its own) is lined in its shadow's hue (PALE_INK), not a grey
  const pale = smooth01((l - PALE_INK.from[0]) / (PALE_INK.from[1] - PALE_INK.from[0])) * (1 - smooth01((Math.hypot(a, b) - PALE_INK.grey[0]) / (PALE_INK.grey[1] - PALE_INK.grey[0])));
  if (pale > 0) {
    const [, sa, sb] = toOklab(toRgb(shadeOf(fill)));
    const h = Math.atan2(sb, sa);
    const lilac = fromOklab([PALE_INK.light, PALE_INK.chroma * Math.cos(h), PALE_INK.chroma * Math.sin(h)]);
    return mixColor(css(out), css(lilac), pale);
  }
  return css(out);
};

/** The hue (OKLCH, degrees) a near-white's shadow leans to: a cool grey, never lilac. */
const PALE_SHADE_HUE = 285;

/**
 * The one shadow tone for a fill: cooler and darker. White and the near-greys shade to a cool grey (four fifths as
 * light, a touch of blue-violet, as an animator's white shirt shades), never to a saturated lilac; a pale colour
 * keeps its own hue and shades cooler; dark cloth just goes deeper.
 */
export const shadeOf = (fill: string) => {
  const c = toRgb(fill);
  const l = lum(fill);
  if (l <= 0.6) {
    return css([c[0] * 0.7, c[1] * 0.66, c[2] * 0.8]);
  }
  const old = css([c[0] * 0.8, c[1] * 0.74, c[2] * 0.9]);
  if (!celLook) {
    // the house finish: pale cloth shades toward lilac
    return old;
  }
  const [L, a, b] = toOklab(c);
  const chroma = Math.hypot(a, b);
  // a colour of its own (a pastel) keeps the old cool shade; the near-greys go to the cool grey, and in between mixes
  const grey = 1 - Math.min(1, Math.max(0, (chroma - 0.03) / 0.04));
  if (grey <= 0) {
    return old;
  }
  const hue = (PALE_SHADE_HUE * Math.PI) / 180;
  const own = chroma > 1e-4 ? Math.atan2(b, a) : hue;
  // the fill's own hue counts only as far as it has one
  const w = Math.min(1, chroma / 0.03);
  const h = Math.atan2((1 - w) * Math.sin(hue) + w * 0.4 * Math.sin(own) + w * 0.6 * Math.sin(hue), (1 - w) * Math.cos(hue) + w * 0.4 * Math.cos(own) + w * 0.6 * Math.cos(hue));
  const cc = Math.min(chroma + 0.02, 0.035);
  const cool = css(fromOklab([L * 0.82, cc * Math.cos(h), cc * Math.sin(h)]));
  return grey >= 1 ? cool : mixColor(old, cool, grey);
};

/** A lit edge for dark fills, where a shadow tone would not show. */
export const lightOf = (fill: string) => mixColor(fill, "#cfd8ff", 0.26);

const signedArea = (pts: P[]) => {
  let sum = 0;
  for (const [i, a] of pts.entries()) {
    const b = pts[(i + 1) % pts.length] ?? a;
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum;
};

/** The screen's pen for a ring (pixels of a 1080-wide frame): an outline's full width, and a finer line's inside it. */
const RING = { outline: [1.6, SCREEN_LINE], inner: [1.1, 1.8] } as const;

/**
 * The width of a ring's line where it turns `away` (0..1) from the light, in the drawing's units. On a page, the
 * head's weight: thin where the light hits, nearly three times that underneath, never under the page's floor. On
 * video, the screen's pen: the head's weight held inside a few pixels whatever the shot, seven tenths of it where
 * the light hits.
 */
const ringWidth = (ctx: Ctx2D, weight: number): ((away: number) => number) => {
  const px = screenPx(ctx);
  const per = pxPerUnit(ctx);
  if (px === null) {
    const least = floor > 0 ? (floor * Math.min(1, weight)) / per : 0;
    return (away) => Math.max(least, LINE * weight * (0.5 + 0.95 * away));
  }
  const [lo, hi] = weight >= 0.9 ? RING.outline : RING.inner;
  const natural = LINE * weight * 1.45 * per;
  // a faint line stays faint: it is only held up to the floor when it is meant as a line of its own
  const full = Math.min(hi * px, Math.max(weight >= 0.6 ? lo * px : 0, natural));
  return (away) => (full * (0.7 + 0.3 * away)) / per;
};

/** The full width of a line of this weight where it turns `away` (0..1) from the light, in the drawing's units. */
export const lineWidthOf = (ctx: Ctx2D, weight = 1, away = 1) => ringWidth(ctx, weight)(away);

type OneShape = {
  fill: string;
  shade: string;
  line: string;
  width: number;
  shift: number;
  /** the lit part grown by this much (drawing units) over the shadow, so a shadow thinner than it is not drawn at all */
  erode?: number;
  /**
   * Thin pieces (a finger) that keep their lit side whatever the whole's shadow does: the shadow crosses no more of
   * one than `shift` from its far edge (0 keeps it all lit), so a finger held out alone is not a dark finger.
   */
  keep?: { piece: (c: Ctx2D) => void; shift: number }[];
};

/**
 * Pieces laid down as one shape, the way a hand is drawn: each piece stroked at twice the line's width, then each
 * filled, so only the outside of the whole keeps its line; then one shadow, the whole shape less itself pushed
 * `shift` toward the light, less `erode` more: a shadow is a shape, never a sliver along an edge. Each piece adds
 * one closed subpath, all turning the same way, so where they overlap they add up rather than cancel.
 */
export const oneShape = (ctx: Ctx2D, pieces: ((c: Ctx2D) => void)[], o: OneShape) => {
  const grow = (o.erode ?? 0) * 2;
  /** the lit copy: the pieces filled where they are now, and grown by stroking each (the union grown is each grown) */
  const lit = (list: ((c: Ctx2D) => void)[]) => {
    ctx.fillStyle = o.fill;
    ctx.strokeStyle = o.fill;
    ctx.lineWidth = grow;
    for (const piece of list) {
      ctx.beginPath();
      piece(ctx);
      ctx.fill();
      if (grow > 0) {
        ctx.stroke();
      }
    }
  };
  const union = () => {
    ctx.beginPath();
    for (const piece of pieces) {
      piece(ctx);
    }
  };
  ctx.save();
  ctx.lineJoin = "round";
  ctx.strokeStyle = o.line;
  ctx.lineWidth = o.width * 2;
  for (const piece of pieces) {
    ctx.beginPath();
    piece(ctx);
    ctx.stroke();
  }
  ctx.fillStyle = o.fill;
  for (const piece of pieces) {
    ctx.beginPath();
    piece(ctx);
    ctx.fill();
  }
  const [kx, ky] = keyIn(ctx);
  union();
  ctx.clip();
  union();
  ctx.fillStyle = o.shade;
  ctx.fill();
  ctx.save();
  ctx.translate(kx * o.shift, ky * o.shift);
  lit(pieces);
  ctx.restore();
  for (const k of o.keep ?? []) {
    // a thin piece's own lit side: itself, less a band `shift` wide along its far edge
    ctx.save();
    ctx.beginPath();
    k.piece(ctx);
    ctx.clip();
    ctx.translate(kx * k.shift, ky * k.shift);
    lit([k.piece]);
    ctx.restore();
  }
  ctx.restore();
};

/**
 * The fingers round a grip, index to little, in the grip's units: where each finger's end bulges out on the far
 * side of the grip, the middle of its band, and the band's half height. Each is a little shorter than the one above
 * and its end a little lower than its knuckle, so the ends run down a diagonal and the fist narrows to the little
 * finger (about four fifths of the index): a rounded trapezoid, not a stack of bricks.
 */
const GRIP_FINGERS = [
  { end: 0.17, y: -0.045, h: 0.064 },
  { end: 0.147, y: 0.075, h: 0.062 },
  { end: 0.124, y: 0.19, h: 0.058 },
  { end: 0.1, y: 0.298, h: 0.052 },
] as const;
/** The knuckle side of the fist (the back of the hand's), and how far its ends fall from their knuckles. */
const GRIP_KNUCKLE = -0.165;
const GRIP_SLOPE = 0.035;

/**
 * A fist's outline, wrist side up the left: one rounded shape, the fingers' ends as bulges down the right. From
 * `from` on (1: the index finger held out of it, so the outline runs over the top of the middle finger instead).
 */
const fistOutline = (from = 0): P[] => {
  const pts: P[] = [];
  const bands = GRIP_FINGERS.slice(from);
  const first = bands[0] ?? GRIP_FINGERS[0];
  const last = GRIP_FINGERS[3];
  // over the top of the first closed finger from the knuckles, to its end
  pts.push([GRIP_KNUCKLE + 0.04, first.y - first.h - 0.006], [first.end - first.h - 0.076, first.y - first.h + GRIP_SLOPE * 0.4]);
  for (const f of bands) {
    // the end of each finger: a rounded bulge, a little squarer than a half circle, dropping toward the tip
    const cx = f.end - f.h;
    const cy = f.y + GRIP_SLOPE;
    for (const deg of [-90, -55, -20, 15, 50, 85]) {
      const a = (deg * Math.PI) / 180;
      pts.push([cx + Math.cos(a) ** 0.8 * f.h * 1.02, cy + Math.sin(a) * f.h]);
    }
  }
  // under the little finger, back to the heel of the hand, and up the knuckle side
  pts.push(
    [last.end - last.h - 0.06, last.y + last.h + GRIP_SLOPE * 0.7],
    [GRIP_KNUCKLE + 0.03, last.y + last.h + 0.005],
    [GRIP_KNUCKLE - 0.035, last.y - 0.02],
    [GRIP_KNUCKLE - 0.045, (first.y + last.y) / 2 - 0.0065],
    [GRIP_KNUCKLE - 0.03, first.y + 0.005],
    [GRIP_KNUCKLE - 0.005, first.y - first.h + 0.012]
  );
  return spline(pts, true, 4);
};

/** The thumb wrapped over the index finger, from the knuckle side to its tip on the index's band. */
const fistThumb = (on = 0): { shape: P[]; under: P[] } => {
  // its centre line arches over the top of the fist and comes down onto the index finger (or the finger `on`, the
  // first one closed, its tip short of that finger's end by as much as the index's is)
  const down = (GRIP_FINGERS[on]?.y ?? 0) - GRIP_FINGERS[0].y;
  const short = (GRIP_FINGERS[on]?.end ?? 0) - GRIP_FINGERS[0].end;
  const centre = smooth(
    (
      [
        [GRIP_KNUCKLE + 0.02, -0.06],
        [-0.07, -0.085],
        [0.02, -0.078],
        [0.095, -0.045],
      ] as P[]
    ).map(([x, y], i): P => [x + (short * i) / 3, y + down]),
    4
  );
  const n = centre.length;
  const half = (t: number) => (t < 0.4 ? 0.042 + 0.05 * t : 0.062 - 0.022 * ((t - 0.4) / 0.6));
  const upper: P[] = [];
  const lower: P[] = [];
  for (const [i, c] of centre.entries()) {
    const a = centre[Math.max(0, i - 1)] ?? c;
    const b = centre[Math.min(n - 1, i + 1)] ?? c;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // +n is the lower side, toward the index finger's band
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const w = half(i / (n - 1));
    upper.push([c[0] - nx * w, c[1] - ny * w]);
    lower.push([c[0] + nx * w, c[1] + ny * w]);
  }
  const tip = centre.at(-1) ?? [0, 0];
  const prev = centre.at(-2) ?? tip;
  const l = Math.hypot(tip[0] - prev[0], tip[1] - prev[1]) || 1;
  const dx = (tip[0] - prev[0]) / l;
  const dy = (tip[1] - prev[1]) / l;
  const w = half(1);
  // round the tip from its upper side to its lower, a little flatter across the end than a half circle
  const cap: P[] = [-60, -25, 10, 45, 75].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [tip[0] + dx * Math.cos(a) ** 0.8 * w - dy * Math.sin(a) * w, tip[1] + dy * Math.cos(a) ** 0.8 * w + dx * Math.sin(a) * w];
  });
  const shape = [...upper, ...cap, ...[...lower].reverse()];
  // its edge where it lies over the index finger: round its end and back along its underside, half its length
  const under: P[] = [...cap.slice(1), ...[...lower].reverse().slice(0, Math.ceil(n * 0.55))];
  return { shape, under };
};

/** Where each closed finger lies on the one below, from `from` on: from the notch between their ends, two fifths in. */
const fistNotches = (from = 0): P[][] => {
  const out: P[][] = [];
  for (let i = from; i < 3; i += 1) {
    const a = GRIP_FINGERS[i];
    const b = GRIP_FINGERS[i + 1];
    if (!(a && b)) {
      continue;
    }
    const y = (a.y + a.h + b.y - b.h) / 2 + GRIP_SLOPE;
    const x0 = (a.end + b.end) / 2 - 0.012;
    const reach = (a.end - GRIP_KNUCKLE) * 0.4;
    out.push([
      [x0, y],
      [x0 - reach * 0.5, y - GRIP_SLOPE * 0.3],
      [x0 - reach, y - GRIP_SLOPE * 0.5],
    ]);
  }
  return out;
};

/** The house finish's fist round a grip, as it was: four fingers wrapped across it, the thumb over the top one. */
const houseFist = (ctx: Ctx2D, skin: string, shade: string, line: string) => {
  const piece = (x: number, y: number, w: number, h: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h * 0.45);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = shade;
    ctx.fillRect(x, y + h * 0.62, w, h);
    ctx.restore();
    ctx.lineWidth = 0.026;
    ctx.strokeStyle = line;
    ctx.stroke();
  };
  for (let i = 0; i < 4; i += 1) {
    piece(-0.17, -0.1 + i * 0.13, 0.33, 0.14);
  }
  piece(-0.21, -0.19, 0.27, 0.11);
};

/**
 * The closed part of a hand that holds its index finger out (a pointing hand), drawn as the fist round a grip is,
 * in the grip's units with the index finger's knuckle at `knuckle`: the middle, ring and little fingers' ends
 * bulging down one side, the thumb laid over the middle finger, the notches between the closed fingers' ends, and
 * the thumb's edge.
 */
export const pointingFist = () => {
  const thumb = fistThumb(1);
  return {
    knuckle: [GRIP_KNUCKLE, GRIP_FINGERS[0].y] as P,
    band: GRIP_FINGERS[0].h,
    outline: fistOutline(1),
    thumb: thumb.shape,
    under: thumb.under,
    notches: fistNotches(1),
  };
};

/** How deep a fist's one shadow is cut on the side away from the key (sword.ts units). */
const FIST_SHADE = 0.06;

/**
 * A fist round a sword's grip (sword.ts units, the grip running down the middle): one rounded shape whose fingers'
 * ends bulge down the far side of the grip, each shorter than the one above, with the thumb wrapped over the index
 * finger. Inside it only short open strokes part the fingers, from the bulges in two fifths of the way, and the
 * thumb's edge where it lies over the index. The back of the hand is on the side the wrist is (`wrist`, in the same
 * units; the left without one). On a page the line keeps the page's weight.
 */
export const fistOnGrip = (ctx: Ctx2D, skin: string, shade: string, line: string, wrist?: readonly [number, number]) => {
  if (!celLook) {
    houseFist(ctx, skin, shade, line);
    return;
  }
  ctx.save();
  if (wrist && wrist[0] > 0) {
    ctx.scale(-1, 1);
  }
  const width = screenPx(ctx) === null ? 0.013 : lineWidthOf(ctx, 1.15, 0.6);
  const outline = fistOutline();
  const thumb = fistThumb();
  const piece = (pts: P[]) => (c: Ctx2D) => {
    trace(c, signedArea(pts) < 0 ? [...pts].reverse() : pts);
    c.closePath();
  };
  // its one shadow FIST_SHADE deep after the erosion that keeps it from being a sliver, not eaten by it: a fist is a
  // round lump, and with no shadow it reads as a flat paddle
  const erode = width * 1.5;
  oneShape(ctx, [piece(outline), piece(thumb.shape)], { fill: skin, shade, line, width, shift: FIST_SHADE + erode, erode });
  // where each finger lies on the one below: from the notch between their ends, two fifths of the way in
  for (const notch of fistNotches()) {
    brush(ctx, notch, { w: [0, 0.02, 0.012, 0], color: line });
  }
  // the thumb's edge over the index finger
  brush(ctx, thumb.under, { w: [0.004, 0.02, 0.018, 0.012, 0], color: line });
  ctx.restore();
};

/**
 * Ink a closed outline as a filled ring whose width follows the light: thin
 * on the lit side, heavy underneath and behind.
 */
export const inkRing = (ctx: Ctx2D, pts: P[], color: string, weight = 1) => {
  const n = pts.length;
  if (n < 3) {
    return;
  }
  const s = signedArea(pts) > 0 ? 1 : -1;
  const key = keyIn(ctx);
  const widthAt = ringWidth(ctx, weight);
  const outer: P[] = [];
  const inner: P[] = [];
  for (let i = 0; i < n; i += 1) {
    const prev = pts[(i - 1 + n) % n] ?? [0, 0];
    const next = pts[(i + 1) % n] ?? [0, 0];
    const here = pts[i] ?? [0, 0];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = (s * dy) / len;
    const ny = (-s * dx) / len;
    const away = Math.min(1, Math.max(0, 0.25 - (nx * key[0] + ny * key[1])));
    const w = widthAt(away);
    outer.push([here[0] + nx * w * 0.6, here[1] + ny * w * 0.6]);
    inner.push([here[0] - nx * w * 0.4, here[1] - ny * w * 0.4]);
  }
  ctx.beginPath();
  trace(ctx, outer);
  ctx.closePath();
  trace(ctx, inner.reverse());
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
};

export type CelOpts = {
  fill: string;
  /** ink colour; `null` leaves the shape unlined */
  line?: string | null;
  /** depth of the shadow band in head radii; 0 for none */
  shade?: number;
  shadeColor?: string;
  /** line weight, 1 is the house line */
  weight?: number;
};

export const pathOf = (ctx: Ctx2D, pts: P[]) => {
  ctx.beginPath();
  trace(ctx, pts);
  ctx.closePath();
};

/** Fill one piece, shade it, ink it. */
export const cel = (ctx: Ctx2D, pts: P[], o: CelOpts) => {
  pathOf(ctx, pts);
  ctx.fillStyle = o.fill;
  ctx.fill();
  const band = o.shade ?? 0;
  if (band > 0) {
    const key = keyIn(ctx);
    ctx.save();
    pathOf(ctx, pts);
    ctx.clip();
    // Everything the shape covers that a copy slid toward the light does not.
    // The copy also swings a little about the top of the piece, so the shadow
    // is a sliver up where the light lands and broad at the bottom: a strip of
    // one width all the way round is a bevel, not a shadow.
    let top = Number.POSITIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;
    let mid = 0;
    for (const [x, y] of pts) {
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      mid += x / pts.length;
    }
    const swing = (-key[0] * band) / Math.max(bottom - top, band * 4);
    const cos = Math.cos(swing);
    const sin = Math.sin(swing);
    ctx.beginPath();
    ctx.rect(-60, -60, 120, 120);
    trace(
      ctx,
      pts.map(([x, y]): P => {
        const dx = x - mid;
        const dy = y - top;
        return [mid + dx * cos - dy * sin + key[0] * band * 0.3, top + dx * sin + dy * cos + key[1] * band * 0.6];
      })
    );
    ctx.closePath();
    ctx.fillStyle = o.shadeColor ?? shadeOf(o.fill);
    ctx.fill("evenodd");
    ctx.restore();
  }
  if (o.line !== null) {
    inkRing(ctx, pts, o.line ?? inkOf(o.fill), o.weight ?? 1);
  }
};

/** Paint a shadow shape inside a piece: clip to `within`, fill `pts`. */
export const shadeIn = (ctx: Ctx2D, within: P[], pts: P[], color: string) => {
  ctx.save();
  pathOf(ctx, within);
  ctx.clip();
  pathOf(ctx, pts);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
};

export type Tube = {
  pts: P[];
  centre: P[];
  /** point on the centre line at 0..1 along it, pushed `side` widths off it */
  at: (t: number, side?: number) => P;
};

const SEG = 10;

/**
 * A limb, sleeve or boot: a centre line through hand-placed stations with a
 * width at each, returned as one closed outline.
 */
export const tube = (ctrl: P[], widths: number[], roundStart = true, roundEnd = false): Tube => {
  const centre = ctrl.length > 2 ? smooth(ctrl, SEG) : [ctrl[0] ?? [0, 0], ...Array.from({ length: SEG - 1 }, (_, i): P => {
    const a = ctrl[0] ?? [0, 0];
    const b = ctrl[1] ?? a;
    const t = (i + 1) / SEG;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }), ctrl[1] ?? [0, 0]];
  const count = centre.length;
  const widthAt = (j: number) => {
    const f = Math.min(widths.length - 1, j / SEG);
    const i = Math.min(widths.length - 2, Math.floor(f));
    const w0 = widths[i] ?? 0;
    const w1 = widths[i + 1] ?? w0;
    return w0 + (w1 - w0) * (f - i);
  };
  const normalAt = (j: number): P => {
    const p0 = centre[Math.max(0, j - 1)] ?? [0, 0];
    const p1 = centre[Math.min(count - 1, j + 1)] ?? [0, 0];
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  };
  const left: P[] = [];
  const right: P[] = [];
  for (let j = 0; j < count; j += 1) {
    const c = centre[j] ?? [0, 0];
    const nrm = normalAt(j);
    const w = widthAt(j);
    left.push([c[0] + nrm[0] * w, c[1] + nrm[1] * w]);
    right.push([c[0] - nrm[0] * w, c[1] - nrm[1] * w]);
  }
  const cap = (j: number, turn: number): P[] => {
    const c = centre[j] ?? [0, 0];
    const nrm = normalAt(j);
    const w = widthAt(j);
    const base = Math.atan2(nrm[1], nrm[0]);
    const out: P[] = [];
    for (let k = 1; k < 7; k += 1) {
      const ang = base + turn - (k / 7) * Math.PI;
      out.push([c[0] + Math.cos(ang) * w, c[1] + Math.sin(ang) * w]);
    }
    return out;
  };
  const pts = [...left, ...(roundEnd ? cap(count - 1, 0) : []), ...right.reverse(), ...(roundStart ? cap(0, Math.PI) : [])];
  const at = (t: number, side = 0): P => {
    const j = Math.min(count - 1, Math.max(0, Math.round(t * (count - 1))));
    const c = centre[j] ?? [0, 0];
    const nrm = normalAt(j);
    const w = widthAt(j) * side;
    return [c[0] + nrm[0] * w, c[1] + nrm[1] * w];
  };
  return { pts, centre, at };
};

/** A rounded finger or strap from a base point, as a closed outline. */
export const capsule = (x: number, y: number, angle: number, length: number, w0: number, w1: number): P[] => {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  return tube(
    [
      [x, y],
      [x + dx * length, y + dy * length],
    ],
    [w0, w1],
    false,
    true
  ).pts;
};

export const circle = (x: number, y: number, r: number, steps = 18): P[] =>
  Array.from({ length: steps }, (_, i): P => [x + Math.cos((i / steps) * Math.PI * 2) * r, y + Math.sin((i / steps) * Math.PI * 2) * r]);

export const ellipse = (x: number, y: number, rx: number, ry: number, rot = 0, steps = 20): P[] =>
  Array.from({ length: steps }, (_, i): P => {
    const a = (i / steps) * Math.PI * 2;
    const ex = Math.cos(a) * rx;
    const ey = Math.sin(a) * ry;
    return [x + ex * Math.cos(rot) - ey * Math.sin(rot), y + ex * Math.sin(rot) + ey * Math.cos(rot)];
  });
