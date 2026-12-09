import { rng, TAU } from "../engine/util";
import type { LightFrom } from "./types";

/**
 * Aimed light for a manga panel, in the black-and-white finish: not
 * physically exact, but drawn the way a mangaka would ink it.
 *
 * - beams: cones of white from the light across a panel sunk a tone darker,
 *   with fine white rays streaming down them;
 * - glare: a white burst with long thin spikes and a ring, where the light
 *   strikes the eye;
 * - a cast shadow: the figure's own shape thrown long across the floor away
 *   from the light, in dark tone;
 * - shade: a shadow falling across a figure from someone between it and the
 *   light, a band of dark tone over the face;
 * - light pouring through a figure: the figure washed pale and half see-through,
 *   held by a fine outline, with rays of white crossing it.
 *
 * Everything here works in the panel canvas's own pixels; `k` is canvas
 * pixels to a page pixel, so a ray is the same weight in any panel.
 */

type Ctx2D = CanvasRenderingContext2D;
export type Pt = { x: number; y: number };

const PAPER = "#ffffff";
const INK = "#000000";

/** A light, in canvas pixels: where it is, which way it shines and how wide its beam opens. */
export type Source = { at: Pt; dir: Pt; spread: number };

const unit = (v: Pt): Pt => {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
};

/**
 * Where a light written as `light=r` (a side), `light=far` (behind the scene,
 * toward the lens) or `light=0.8,0.3` (a point of the panel) is, aimed at
 * `target` (the face the panel is about) in a panel `w` by `h`.
 */
export const sourceOf = (from: LightFrom, w: number, h: number, target: Pt, horizon: number): Source => {
  if (typeof from === "object") {
    const at = { x: from.x * w, y: from.y * h };
    return { at, dir: unit({ x: target.x - at.x, y: target.y - at.y }), spread: 0.32 };
  }
  if (from === "far") {
    const at = { x: target.x, y: Math.min(horizon, target.y - h * 0.05) };
    return { at, dir: { x: 0, y: 1 }, spread: 0.85 };
  }
  const at = {
    l: { x: -w * 0.12, y: target.y - h * 0.08 },
    r: { x: w * 1.12, y: target.y - h * 0.08 },
    t: { x: target.x, y: -h * 0.15 },
    b: { x: target.x, y: h * 1.15 },
  }[from];
  return { at, dir: unit({ x: target.x - at.x, y: target.y - at.y }), spread: 0.3 };
};

/** The cone of a beam, out to well past the panel. */
const conePath = (s: Source, reach: number) => {
  const p = new Path2D();
  const a = Math.atan2(s.dir.y, s.dir.x);
  p.moveTo(s.at.x, s.at.y);
  p.lineTo(s.at.x + Math.cos(a - s.spread) * reach, s.at.y + Math.sin(a - s.spread) * reach);
  p.lineTo(s.at.x + Math.cos(a + s.spread) * reach, s.at.y + Math.sin(a + s.spread) * reach);
  p.closePath();
  return p;
};

let darkCanvas: HTMLCanvasElement | null = null;

/**
 * Beams, laid on the set before it is printed: the panel outside them sinks a
 * tone, and inside them the set is lifted toward paper, brightest at the light.
 * Expects an identity transform.
 */
export const beamsUnder = (ctx: Ctx2D, sources: Source[]) => {
  const { width: w, height: h } = ctx.canvas;
  const reach = Math.hypot(w, h) * 2;
  if (!darkCanvas) {
    darkCanvas = document.createElement("canvas");
  }
  darkCanvas.width = w;
  darkCanvas.height = h;
  const dctx = darkCanvas.getContext("2d");
  if (!dctx) {
    return;
  }
  dctx.fillStyle = "rgba(0,0,0,0.58)";
  dctx.fillRect(0, 0, w, h);
  dctx.globalCompositeOperation = "destination-out";
  dctx.fillStyle = "#000";
  for (const s of sources) {
    dctx.fill(conePath(s, reach));
  }
  ctx.drawImage(darkCanvas, 0, 0);
  for (const s of sources) {
    const g = ctx.createRadialGradient(s.at.x, s.at.y, 0, s.at.x, s.at.y, Math.hypot(w, h) * 0.9);
    g.addColorStop(0, "rgba(255,255,255,0.92)");
    g.addColorStop(0.3, "rgba(255,255,255,0.5)");
    g.addColorStop(0.8, "rgba(255,255,255,0.1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fill(conePath(s, reach));
  }
};

/** A tapered white stroke, fat at the light and sharp where it ends. */
const wedge = (ctx: Ctx2D, from: Pt, to: Pt, width: number) => {
  const d = unit({ x: to.x - from.x, y: to.y - from.y });
  ctx.beginPath();
  ctx.moveTo(from.x - d.y * width * 0.5, from.y + d.x * width * 0.5);
  ctx.lineTo(to.x, to.y);
  ctx.lineTo(from.x + d.y * width * 0.5, from.y - d.x * width * 0.5);
  ctx.closePath();
  ctx.fill();
};

/** Fine white rays down each beam, over the printed set: the light seen in the air. */
export const beamRays = (ctx: Ctx2D, sources: Source[], seed: string, k: number) => {
  const { width: w, height: h } = ctx.canvas;
  const r = rng(`rays:${seed}`);
  const reach = Math.hypot(w, h) * 1.2;
  ctx.fillStyle = PAPER;
  for (const s of sources) {
    const a0 = Math.atan2(s.dir.y, s.dir.x);
    for (let i = 0; i < 22; i += 1) {
      const a = a0 + (r() * 2 - 1) * s.spread * 0.95;
      const from = 10 * k + r() * reach * 0.12;
      const to = from + reach * (0.25 + r() * 0.6);
      wedge(ctx, { x: s.at.x + Math.cos(a) * from, y: s.at.y + Math.sin(a) * from }, { x: s.at.x + Math.cos(a) * to, y: s.at.y + Math.sin(a) * to }, (1.2 + r() * 3.2) * k);
    }
  }
};

/**
 * A glare where the light strikes: a white disc in a ring of white, long thin
 * spikes across and shorter ones round, each edged in a hair of ink so it
 * reads on paper as well as on black.
 */
export const glare = (ctx: Ctx2D, at: Pt, size: number, seed: string, k: number) => {
  const r = rng(`glare:${seed}`);
  ctx.save();
  const spikes: { a: number; len: number; w: number }[] = [];
  for (const a of [0, Math.PI]) {
    spikes.push({ a, len: size * 3.4, w: size * 0.16 });
  }
  for (const a of [Math.PI / 2, -Math.PI / 2]) {
    spikes.push({ a, len: size * 1.6, w: size * 0.12 });
  }
  for (let i = 0; i < 10; i += 1) {
    spikes.push({ a: r() * TAU, len: size * (0.9 + r() * 1.1), w: size * (0.05 + r() * 0.06) });
  }
  const pass = (grow: number, fill: string) => {
    ctx.fillStyle = fill;
    for (const s of spikes) {
      const c = Math.cos(s.a);
      const sn = Math.sin(s.a);
      ctx.beginPath();
      ctx.moveTo(at.x - sn * (s.w + grow), at.y + c * (s.w + grow));
      ctx.lineTo(at.x + c * (s.len + grow * 2), at.y + sn * (s.len + grow * 2));
      ctx.lineTo(at.x + sn * (s.w + grow), at.y - c * (s.w + grow));
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(at.x, at.y, size * 0.55 + grow, 0, TAU);
    ctx.fill();
  };
  pass(1.4 * k, INK);
  pass(0, PAPER);
  // a thin ring round the burst
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 2.2 * k;
  ctx.beginPath();
  ctx.arc(at.x, at.y, size * 1.05, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9 * k;
  ctx.beginPath();
  ctx.arc(at.x, at.y, size * 1.05 + 1.6 * k, 0, TAU);
  ctx.stroke();
  ctx.restore();
};

let maskCanvas: HTMLCanvasElement | null = null;

/** A layer's shape in one colour: what is drawn on it, filled solid. */
export const solidOf = (layer: HTMLCanvasElement, color: string) => {
  if (!maskCanvas) {
    maskCanvas = document.createElement("canvas");
  }
  maskCanvas.width = layer.width;
  maskCanvas.height = layer.height;
  const mctx = maskCanvas.getContext("2d");
  if (!mctx) {
    return null;
  }
  mctx.drawImage(layer, 0, 0);
  mctx.globalCompositeOperation = "source-in";
  mctx.fillStyle = color;
  mctx.fillRect(0, 0, layer.width, layer.height);
  mctx.globalCompositeOperation = "source-over";
  return maskCanvas;
};

/**
 * A figure's shadow thrown long across the floor away from the light: its
 * shape (`layer`, the figure alone) laid down from its feet along `dir`, `long`
 * canvas pixels for its full height, in dark tone. Laid on the set before it is
 * printed. Expects an identity transform.
 */
export const castShadow = (ctx: Ctx2D, layer: HTMLCanvasElement, feet: Pt, height: number, dir: Pt, long: number) => {
  const solid = solidOf(layer, "rgba(0,0,0,0.62)");
  if (!solid) {
    return;
  }
  const d = unit(dir);
  // across the shadow: the figure's width, foreshortened where the shadow runs across the floor
  const w = { x: Math.abs(d.y) + 0.35 * Math.abs(d.x), y: -0.4 * d.x * Math.sign(d.y || 1) };
  const k = long / Math.max(1, height);
  // x' = F.x + (x - F.x) w.x + (F.y - y) k d.x ; y' = F.y + (x - F.x) w.y + (F.y - y) k d.y
  const a = w.x;
  const b = w.y;
  const c = -k * d.x;
  const dd = -k * d.y;
  const e = feet.x - feet.x * w.x + feet.y * k * d.x;
  const f = feet.y - feet.x * w.y + feet.y * k * d.y;
  ctx.save();
  ctx.setTransform(a, b, c, dd, e, f);
  ctx.drawImage(solid, 0, 0);
  ctx.restore();
};

/**
 * A shadow across a figure, from someone between it and the light: on the
 * cast's printed layer, a band of dark tone over the figure's shape (`mask`)
 * from above down to `cut`, its edge tilted a little. Expects an identity
 * transform.
 */
export const shadeOver = (ctx: Ctx2D, mask: HTMLCanvasElement, cut: number, tilt: number, tone: CanvasPattern | string) => {
  const { width: w } = ctx.canvas;
  const band = document.createElement("canvas");
  band.width = mask.width;
  band.height = mask.height;
  const bctx = band.getContext("2d");
  if (!bctx) {
    return;
  }
  bctx.drawImage(mask, 0, 0);
  bctx.globalCompositeOperation = "source-in";
  bctx.fillStyle = tone;
  bctx.beginPath();
  bctx.moveTo(-10, -10);
  bctx.lineTo(w + 10, -10);
  bctx.lineTo(w + 10, cut + tilt);
  bctx.lineTo(-10, cut - tilt);
  bctx.closePath();
  bctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.drawImage(band, 0, 0);
  ctx.restore();
};

/**
 * Light pouring through a figure: on the cast's printed layer, the figure
 * (`mask`) is made half see-through and washed toward paper, then held by a
 * fine outline of its own shape. Expects an identity transform.
 */
export const pourThrough = (ctx: Ctx2D, mask: HTMLCanvasElement, k: number) => {
  const solid = solidOf(mask, "#000");
  if (!solid) {
    return;
  }
  const keep = document.createElement("canvas");
  keep.width = solid.width;
  keep.height = solid.height;
  const kctx = keep.getContext("2d");
  if (!kctx) {
    return;
  }
  kctx.drawImage(solid, 0, 0);
  ctx.save();
  // a little of the figure goes, so the light behind it comes through
  ctx.globalCompositeOperation = "destination-out";
  ctx.globalAlpha = 0.12;
  ctx.drawImage(keep, 0, 0);
  // and what is left is washed toward paper: lit through, not see-through
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = 0.46;
  const white = solidOf(keep, PAPER);
  if (white) {
    ctx.drawImage(white, 0, 0);
  }
  ctx.restore();
  // a fine outline: the shape grown a hair, with the shape itself cut out of it
  const ring = document.createElement("canvas");
  ring.width = keep.width;
  ring.height = keep.height;
  const rctx = ring.getContext("2d");
  if (!rctx) {
    return;
  }
  const r = 1.3 * k;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    rctx.drawImage(keep, Math.cos(a) * r, Math.sin(a) * r);
  }
  rctx.globalCompositeOperation = "destination-out";
  rctx.drawImage(keep, 0, 0);
  ctx.drawImage(ring, 0, 0);
};
