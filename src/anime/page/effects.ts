import { rng, TAU } from "../engine/util";

/**
 * The effect backgrounds of a manga page, drawn in ink on the panel's own
 * canvas. Each works in canvas pixels; `k` is canvas pixels per page pixel, so
 * a pen stroke is the same weight in a big panel as in a small one.
 */

type Ctx2D = CanvasRenderingContext2D;
type Pt = { x: number; y: number };

const INK = "#000000";
const PAPER = "#ffffff";

/** A tapered pen stroke: a long thin wedge from a fat end to a point. */
const wedge = (ctx: Ctx2D, from: Pt, to: Pt, width: number) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (width / 2);
  const ny = (dx / len) * (width / 2);
  ctx.beginPath();
  ctx.moveTo(from.x + nx, from.y + ny);
  ctx.lineTo(to.x, to.y);
  ctx.lineTo(from.x - nx, from.y - ny);
  ctx.closePath();
  ctx.fill();
};

/** A stroke that is thin at both ends and full in the middle, as a pen lifts at both ends of a fast line. */
const spindle = (ctx: Ctx2D, a: Pt, b: Pt, width: number) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (width / 2);
  const ny = (dx / len) * (width / 2);
  const m1 = { x: a.x + dx * 0.3, y: a.y + dy * 0.3 };
  const m2 = { x: a.x + dx * 0.7, y: a.y + dy * 0.7 };
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(m1.x + nx, m1.y + ny);
  ctx.lineTo(m2.x + nx, m2.y + ny);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(m2.x - nx, m2.y - ny);
  ctx.lineTo(m1.x - nx, m1.y - ny);
  ctx.closePath();
  ctx.fill();
};

/**
 * Focus lines (concentration lines): pen strokes from beyond every edge of the
 * panel, thick where they start and sharp where they stop, all aimed at one
 * point and stopping short of it, so the eye is driven to what is there.
 */
export const focusLines = (ctx: Ctx2D, w: number, h: number, focus: Pt, clear: number, seed: string, k: number) => {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  const r = rng(`focus:${seed}`);
  const reach = Math.hypot(Math.max(focus.x, w - focus.x), Math.max(focus.y, h - focus.y)) + 20 * k;
  const count = Math.round(Math.min(320, Math.max(120, (w + h) / (5.5 * k))));
  ctx.fillStyle = INK;
  for (let i = 0; i < count; i += 1) {
    const a = r() * TAU;
    // lines come in bunches, as a hand works round the panel
    const bunch = 1 + Math.floor(r() * 3);
    for (let j = 0; j < bunch; j += 1) {
      const ang = a + (j - bunch / 2) * 0.006;
      const inner = clear * (1 + r() * 0.5) + r() ** 2 * (reach - clear) * 0.55;
      const width = (1.4 + r() ** 2 * 7) * k;
      wedge(ctx, { x: focus.x + Math.cos(ang) * reach, y: focus.y + Math.sin(ang) * reach }, { x: focus.x + Math.cos(ang) * inner, y: focus.y + Math.sin(ang) * inner }, width);
    }
  }
};

/**
 * Speed lines: parallel strokes the length of the panel along the way
 * something is moving, thin at both ends, denser toward the panel's top and
 * bottom so the middle, where the figure is, stays light.
 */
export const speedLines = (ctx: Ctx2D, w: number, h: number, angle: number, seed: string, k: number) => {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  const r = rng(`speed:${seed}`);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const half = Math.hypot(w, h) / 2;
  const cx = w / 2;
  const cy = h / 2;
  ctx.fillStyle = INK;
  const rows = Math.round((half * 2) / (2.6 * k));
  for (let i = 0; i < rows; i += 1) {
    const off = -half + (i / rows) * half * 2 + (r() - 0.5) * 2 * k;
    // fewer and shorter through the middle band
    const edge = Math.abs(off) / half;
    if (r() > 0.25 + 0.75 * edge ** 0.6) {
      continue;
    }
    const len = half * (0.35 + r() * 1.3) * (0.5 + 0.5 * edge);
    const along = (r() - 0.5) * half * 1.6;
    const a = { x: cx + c * (along - len / 2) - s * off, y: cy + s * (along - len / 2) + c * off };
    const b = { x: cx + c * (along + len / 2) - s * off, y: cy + s * (along + len / 2) + c * off };
    spindle(ctx, a, b, (0.8 + r() ** 2 * 4.5) * k);
  }
};

/**
 * Beta flash: the panel inked solid black, with a white burst at the point of
 * the flash whose sharp white rays reach out into the black. It is what a
 * manga draws for a blinding light or a blow.
 */
export const betaFlash = (ctx: Ctx2D, w: number, h: number, focus: Pt, seed: string, k: number) => {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  const r = rng(`beta:${seed}`);
  const reach = Math.hypot(Math.max(focus.x, w - focus.x), Math.max(focus.y, h - focus.y));
  const core = Math.min(w, h) * 0.16;
  // the white burst: a star with many uneven points
  const points = 110;
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  for (let i = 0; i < points; i += 1) {
    const a = (i / points) * TAU;
    const tip = core * 1.25 + r() ** 1.6 * reach * 0.62;
    const notch = core * (0.95 + r() * 0.25);
    const half = (TAU / points) * 0.5;
    ctx.lineTo(focus.x + Math.cos(a - half) * notch, focus.y + Math.sin(a - half) * notch);
    ctx.lineTo(focus.x + Math.cos(a) * tip, focus.y + Math.sin(a) * tip);
  }
  ctx.closePath();
  ctx.fill();
  // fine white rays on out through the black
  const rays = Math.round(Math.min(260, (w + h) / (6 * k)));
  for (let i = 0; i < rays; i += 1) {
    const a = r() * TAU;
    const from = core * (1.1 + r() * 0.6);
    const to = from + reach * (0.35 + r() * 0.7);
    wedge(ctx, { x: focus.x + Math.cos(a) * from, y: focus.y + Math.sin(a) * from }, { x: focus.x + Math.cos(a) * to, y: focus.y + Math.sin(a) * to }, (1 + r() * 2.6) * k);
  }
};

/** A four-pointed sparkle: white, outlined in a hair line, with a cross of fine rays. */
const sparkle = (ctx: Ctx2D, x: number, y: number, size: number, k: number) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 === 0 ? size * (i % 4 === 0 ? 1 : 0.72) : size * 0.13;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 1.3 * k;
  ctx.strokeStyle = INK;
  ctx.stroke();
};

/**
 * Sparkles: the shoujo shimmer, four-pointed stars and small rings scattered
 * round the edges of the panel and kept off the faces.
 */
export const sparkles = (ctx: Ctx2D, w: number, h: number, avoid: { x: number; y: number; r: number }[], seed: string, k: number) => {
  const r = rng(`sparkle:${seed}`);
  const count = Math.round(Math.min(34, Math.max(10, (w * h) / (26_000 * k * k))));
  let placed = 0;
  for (let tries = 0; tries < count * 6 && placed < count; tries += 1) {
    // more of them toward the panel's edges than its middle
    const ex = r();
    const ey = r();
    const x = (ex < 0.5 ? ex ** 1.4 : 1 - (1 - ex) ** 1.4) * w;
    const y = (ey < 0.5 ? ey ** 1.2 : 1 - (1 - ey) ** 1.2) * h * 0.9;
    if (avoid.some((a) => Math.hypot(x - a.x, y - a.y) < a.r * 1.15)) {
      continue;
    }
    placed += 1;
    const kind = r();
    if (kind < 0.55) {
      sparkle(ctx, x, y, (9 + r() ** 2 * 30) * k, k);
    } else if (kind < 0.8) {
      ctx.beginPath();
      ctx.arc(x, y, (3 + r() * 8) * k, 0, TAU);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 1.1 * k;
      ctx.strokeStyle = INK;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, (1.6 + r() * 2.4) * k, 0, TAU);
      ctx.fillStyle = INK;
      ctx.fill();
    }
  }
};

/**
 * Gloom lines: close vertical strokes hanging from the top of the panel,
 * ragged where they stop, over a band of dark that fades down. A manga's
 * sign that the floor has just dropped out from under someone.
 */
export const gloomLines = (ctx: Ctx2D, w: number, h: number, seed: string, k: number) => {
  const r = rng(`gloom:${seed}`);
  ctx.fillStyle = INK;
  // two passes: long strokes, then short heavy ones that close up into a dark band along the top
  for (const [step, from, spread, weight] of [
    [5.4, 0.2, 0.55, 1.5],
    [4.2, 0.06, 0.16, 2.2],
  ] as const) {
    for (let x = r() * step * k; x < w; x += step * k * (0.7 + r() * 0.6)) {
      const len = h * (from + r() ** 1.5 * spread);
      const width = (0.9 + r() * weight) * k;
      wedge(ctx, { x, y: -4 * k }, { x: x + (r() - 0.5) * 3 * k, y: len }, width);
    }
  }
};
