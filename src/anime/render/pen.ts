/**
 * Drawing tools, in the order an illustrator reaches for them: a French
 * curve (smooth splines through hand-placed points), a G-pen (strokes that
 * swell and taper with pressure), and a bucket for flats.
 */

type Ctx2D = CanvasRenderingContext2D;

export type P = [number, number];

export const LINE = 0.02;

/**
 * The screen's pen (video): no line is wider than this many pixels of a 1080-wide frame, whatever the shot size, as
 * an animator's line is the same on a close-up as on a wide shot. A manga page turns it off (cel.ts) and keeps the
 * head's weights.
 */
export const SCREEN_LINE = 2.6;
/** Strokes up to this wide (in the drawing's units) are lines; a wider one (a lash, a shadow laid with the brush) is a shape. */
const LINE_LIKE = 0.032;

let screenPen = true;
/** Target pixels per pixel of a 1080-wide frame, while drawing somewhere that is not the frame (a card in the print). */
let framePx: number | null = null;

export const setScreenPen = (on: boolean) => {
  screenPen = on;
};

/** The screen's pen is the cel finish's (cel.ts setCelFinish): every other finish keeps the head's weights. */
let penFinish = true;

export const setPenFinish = (on: boolean) => {
  penFinish = on;
};

/** While drawing onto a card printed into the frame: how many of its pixels make one of a 1080-wide frame; null after. */
export const setFramePx = (px: number | null) => {
  framePx = px;
};

/** One pixel of a 1080-wide frame, in the target's pixels; null when the screen's pen is off (a manga page). */
export const screenPx = (ctx: Ctx2D): number | null => {
  if (!(screenPen && penFinish)) {
    return null;
  }
  return framePx ?? ctx.canvas.width / 1080;
};

/** The drawing's units to the target's pixels. */
export const pxPerUnit = (ctx: Ctx2D) => {
  const m = ctx.getTransform();
  return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
};

/** How much to thin a stroke whose widest point is `w` (units) so it stays inside the screen's pen; 1 for a shape. */
const capOf = (ctx: Ctx2D, w: number) => {
  const px = screenPx(ctx);
  if (px === null || w <= 0 || w > LINE_LIKE) {
    return 1;
  }
  return Math.min(1, (SCREEN_LINE * px) / (w * pxPerUnit(ctx)));
};

/** Catmull-Rom spline through the given points, sampled to a polyline. */
export const spline = (pts: P[], closed = false, seg = 10): P[] => {
  const n = pts.length;
  if (n < 3) {
    return pts.slice();
  }
  const at = (i: number): P => {
    if (closed) {
      return pts[((i % n) + n) % n] ?? [0, 0];
    }
    return pts[Math.min(n - 1, Math.max(0, i))] ?? [0, 0];
  };
  const out: P[] = [];
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let s = 0; s < seg; s += 1) {
      const t = s / seg;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (p2[0] - p0[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (3 * p1[0] - p0[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (p2[1] - p0[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (3 * p1[1] - p0[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  if (!closed) {
    out.push(at(n - 1));
  }
  return out;
};

/**
 * Centripetal Catmull-Rom through the given points. Unlike `spline` it never
 * hooks or overshoots when points are unevenly spaced, so a traced outline
 * comes out as it was traced.
 */
export const smooth = (pts: P[], seg = 12): P[] => {
  const n = pts.length;
  if (n < 3) {
    return pts.slice();
  }
  const first = pts.at(0) ?? [0, 0];
  const second = pts.at(1) ?? first;
  const last = pts.at(-1) ?? [0, 0];
  const beforeLast = pts.at(-2) ?? last;
  const at = (i: number): P => {
    if (i < 0) {
      return [2 * first[0] - second[0], 2 * first[1] - second[1]];
    }
    if (i >= n) {
      return [2 * last[0] - beforeLast[0], 2 * last[1] - beforeLast[1]];
    }
    return pts[i] ?? [0, 0];
  };
  const knot = (a: P, b: P) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const mix = (a: P, b: P, ta: number, tb: number, t: number): P => [
    ((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta),
    ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta),
  ];
  const out: P[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const t1 = knot(p0, p1);
    const t2 = t1 + knot(p1, p2);
    const t3 = t2 + knot(p2, p3);
    for (let s = 0; s < seg; s += 1) {
      const t = t1 + ((t2 - t1) * s) / seg;
      const a1 = mix(p0, p1, 0, t1, t);
      const a2 = mix(p1, p2, t1, t2, t);
      const a3 = mix(p2, p3, t2, t3, t);
      out.push(mix(mix(a1, a2, 0, t2, t), mix(a2, a3, t1, t3, t), t1, t2, t));
    }
  }
  out.push(last);
  return out;
};

/** Add a polyline to the current path. */
export const trace = (ctx: Ctx2D, pts: P[], start = true) => {
  for (const [i, [x, y]] of pts.entries()) {
    if (i === 0 && start) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
};

/** Fill a closed polyline with a flat colour. */
export const flat = (ctx: Ctx2D, pts: P[], color: string | CanvasGradient) => {
  ctx.beginPath();
  trace(ctx, pts);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
};

export type PenOpts = {
  /** widest point of the stroke */
  w: number;
  color: string;
  /** share of the stroke over which pressure builds, and over which it lifts */
  in?: number;
  out?: number;
  alpha?: number;
};

/**
 * One pen stroke along a polyline. The line is drawn as a filled shape whose
 * width follows the pressure, so it starts and ends in a point like ink does.
 */
export const pen = (ctx: Ctx2D, pts: P[], o: PenOpts) => {
  const n = pts.length;
  if (n < 2) {
    return;
  }
  const lengths: number[] = [0];
  for (let i = 1; i < n; i += 1) {
    const a = pts[i - 1] ?? [0, 0];
    const b = pts[i] ?? [0, 0];
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths[n - 1] || 1;
  const w = o.w * capOf(ctx, o.w);
  const rise = o.in ?? 0.3;
  const fall = o.out ?? 0.3;
  const left: P[] = [];
  const right: P[] = [];
  for (let i = 0; i < n; i += 1) {
    const prev = pts[Math.max(0, i - 1)] ?? [0, 0];
    const next = pts[Math.min(n - 1, i + 1)] ?? [0, 0];
    const here = pts[i] ?? [0, 0];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const t = (lengths[i] ?? 0) / total;
    const up = rise > 0 ? Math.min(1, t / rise) : 1;
    const down = fall > 0 ? Math.min(1, (1 - t) / fall) : 1;
    const half = (w / 2) * Math.sin((up * Math.PI) / 2) ** 0.8 * Math.sin((down * Math.PI) / 2) ** 0.8;
    left.push([here[0] - (dy / len) * half, here[1] + (dx / len) * half]);
    right.push([here[0] + (dy / len) * half, here[1] - (dx / len) * half]);
  }
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.beginPath();
  trace(ctx, left);
  trace(ctx, right.reverse(), false);
  ctx.closePath();
  ctx.fillStyle = o.color;
  ctx.fill();
  ctx.restore();
};

/** Fill and outline the current path with an even line. */
export const ink = (ctx: Ctx2D, fill: string | CanvasGradient, stroke: string, width = LINE) => {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width * capOf(ctx, width);
  ctx.stroke();
};

export const vGrad = (ctx: Ctx2D, y0: number, y1: number, stops: [number, string][]) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) {
    g.addColorStop(at, color);
  }
  return g;
};

export type BrushOpts = {
  /** widths at evenly spaced stations along the stroke, start to end */
  w: number[];
  color: string;
  /** stretches of the stroke where the nib lifts off the paper, as 0..1 ranges */
  gaps?: [number, number][];
  alpha?: number;
};

/**
 * A calligraphic stroke: the width is designed along its length instead of
 * following one pressure curve, and the line may break where it would
 * otherwise close a shape the eye can finish on its own.
 */
export const brush = (ctx: Ctx2D, pts: P[], o: BrushOpts) => {
  const n = pts.length;
  if (n < 2 || o.w.length === 0) {
    return;
  }
  const lengths: number[] = [0];
  for (let i = 1; i < n; i += 1) {
    const a = pts[i - 1] ?? [0, 0];
    const b = pts[i] ?? [0, 0];
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths[n - 1] || 1;
  const cap = capOf(ctx, Math.max(...o.w));
  const widthAt = (t: number) => {
    const k = t * (o.w.length - 1);
    const i = Math.min(o.w.length - 1, Math.floor(k));
    const a = o.w[i] ?? 0;
    const b = o.w[Math.min(o.w.length - 1, i + 1)] ?? a;
    return (a + (b - a) * (k - i)) * cap;
  };
  const lifted = (t: number) => (o.gaps ?? []).some(([from, to]) => t > from && t < to);
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.fillStyle = o.color;
  let left: P[] = [];
  let right: P[] = [];
  const flush = () => {
    if (left.length > 1) {
      ctx.beginPath();
      trace(ctx, left);
      trace(ctx, right.slice().reverse(), false);
      ctx.closePath();
      ctx.fill();
    }
    left = [];
    right = [];
  };
  for (let i = 0; i < n; i += 1) {
    const t = (lengths[i] ?? 0) / total;
    if (lifted(t)) {
      flush();
    } else {
      const prev = pts[Math.max(0, i - 1)] ?? [0, 0];
      const next = pts[Math.min(n - 1, i + 1)] ?? [0, 0];
      const here = pts[i] ?? [0, 0];
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      const half = widthAt(t) / 2;
      left.push([here[0] - (dy / len) * half, here[1] + (dx / len) * half]);
      right.push([here[0] + (dy / len) * half, here[1] - (dx / len) * half]);
    }
  }
  flush();
  ctx.restore();
};
