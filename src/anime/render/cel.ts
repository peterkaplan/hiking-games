import { LINE, type P, smooth, trace } from "./pen";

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

/**
 * The key in the drawing's own units: the figure's (KEY), or the shot's carried back through the transform, so a
 * figure drawn mirrored is still lit from the same side of the picture as everyone else.
 */
export const keyIn = (ctx: Ctx2D): P => {
  if (!screenKey) {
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
};

export const lineFloor = () => floor;

/** Is every line solid ink (a manga page)? */
export const solidInk = () => solid;

/** On a manga page every line is solid ink: black, or knocked out in white on black cloth. */
export const setSolidInk = (on: boolean) => {
  solid = on;
};

/** The ink for a fill: its own colour pulled most of the way to a warm dark brown. Never black, except on a manga page. */
export const inkOf = (fill: string) => {
  if (solid) {
    return lum(fill) < 0.17 ? "#ffffff" : "#000000";
  }
  if (knockout && lum(fill) < 0.17) {
    return "#9c9c9c";
  }
  const c = toRgb(fill);
  const k = lum(fill) > 0.5 ? 0.6 : 0.72;
  return css([c[0] * (1 - k) + 58 * k * 0.9, c[1] * (1 - k) + 30 * k * 0.9, c[2] * (1 - k) + 44 * k * 0.9]);
};

/** The one shadow tone for a fill: cooler and darker, never grey. */
export const shadeOf = (fill: string) => {
  const c = toRgb(fill);
  const l = lum(fill);
  // pale cloth shades toward lilac, dark cloth just goes deeper
  const k = l > 0.6 ? [0.8, 0.74, 0.9] : [0.7, 0.66, 0.8];
  return css([c[0] * (k[0] ?? 1), c[1] * (k[1] ?? 1), c[2] * (k[2] ?? 1)]);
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
  let least = 0;
  if (floor > 0) {
    const m = ctx.getTransform();
    const px = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
    least = (floor * Math.min(1, weight)) / px;
  }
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
    const w = Math.max(least, LINE * weight * (0.5 + 0.95 * away));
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
