import { H, W } from "../engine/layout";
import type { Shot } from "../engine/types";
import { rng } from "../engine/util";

/**
 * The weather in the air of a set, drawn on video in two passes: `far` after
 * the set and before the cast, `near` after the cast, so rain falls in front
 * of the figures. `figureAlpha`, when given, is the cast's layer: what lands
 * on a figure (splashes on the shoulders) is drawn along its top edge.
 *
 * Rain is drawn fresh every drawn frame (on twos), so it falls; a set that
 * has it painted in (fantasy.ts, the alley) leaves it out while `weatherLive`
 * says the weather is drawn here.
 */

type Ctx2D = CanvasRenderingContext2D;

let live = false;
/** Whether the weather is animated over the set (the cel finish on video): a set painted while it is leaves its own rain out. */
export const weatherLive = () => live;
/** Say whether the weather is drawn over the set from now on (the printed finishes and the page keep the rain painted in). */
export const setWeatherLive = (on: boolean) => {
  live = on;
};

/** Where it rains. */
const rainsIn = (shot: Shot) => shot.location === "alley-rain" || shot.fx.includes("rain");

/** The fall's slant: across per unit down (to the left, as the alley's painted rain fell). */
const SLANT = -0.18;
/** How fast it falls, px a second of a 1080-wide frame: the streak is the drop's path in a 1/24 s exposure. */
const SPEED = { min: 1800, max: 2600 } as const;

/** The two layers of rain: far, fine and many; near, few, thick and out of focus. */
const LAYERS = {
  far: { count: 600, width: 1, alpha: 0.35, len: [40, 90], blur: 0 },
  near: { count: 80, width: 3, alpha: 0.25, len: [150, 300], blur: 2 },
} as const;

let soft: HTMLCanvasElement | null = null;
let lit: HTMLCanvasElement | null = null;

/** A scratch canvas the size of `ctx`'s, cleared, drawing through `ctx`'s transform. */
const scratchLike = (ctx: Ctx2D, made: HTMLCanvasElement | null) => {
  const { width, height } = ctx.canvas;
  const canvas = made ?? document.createElement("canvas");
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const sctx = canvas.getContext("2d");
  if (sctx) {
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, width, height);
    sctx.setTransform(ctx.getTransform());
  }
  return { canvas, sctx };
};

const strokes = (ctx: Ctx2D, shot: Shot, localT: number, pass: "far" | "near") => {
  const spec = LAYERS[pass];
  // re-seeded each drawn frame: the drops of one frame are not the last frame's
  const r = rng(`rain:${pass}:${shot.index}:${Math.floor(localT * 12)}`);
  const dy = 1 / Math.hypot(1, SLANT);
  ctx.lineCap = "round";
  ctx.lineWidth = spec.width;
  // lit by the street's lamps as much as by the sky: nearly white
  ctx.strokeStyle = `rgba(222,228,242,${spec.alpha})`;
  ctx.beginPath();
  for (let i = 0; i < spec.count; i += 1) {
    const speed = SPEED.min + r() * (SPEED.max - SPEED.min);
    const len = Math.min(spec.len[1], Math.max(spec.len[0], spec.len[0] + r() * (spec.len[1] - spec.len[0]) * (speed / SPEED.max)));
    const x = -100 + r() * (W + 200);
    const y = -spec.len[1] + r() * (H + spec.len[1]);
    ctx.moveTo(x, y);
    ctx.lineTo(x + SLANT * len * dy, y + len * dy);
  }
  ctx.stroke();
};

export const drawWeather = (ctx: Ctx2D, shot: Shot, localT: number, pass: "far" | "near", _figureAlpha?: HTMLCanvasElement) => {
  if (!rainsIn(shot)) {
    return false;
  }
  const spec = LAYERS[pass];
  if (spec.blur === 0) {
    ctx.save();
    strokes(ctx, shot, localT, pass);
    ctx.restore();
    return true;
  }
  // the near drops are out of focus: drawn apart, then laid in softened
  const { width, height } = ctx.canvas;
  soft = soft ?? document.createElement("canvas");
  if (soft.width !== width || soft.height !== height) {
    soft.width = width;
    soft.height = height;
  }
  const sctx = soft.getContext("2d");
  if (!sctx) {
    return false;
  }
  const base = ctx.getTransform();
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, width, height);
  sctx.setTransform(base);
  strokes(sctx, shot, localT, pass);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = `blur(${(spec.blur * Math.hypot(base.a, base.b)).toFixed(2)}px)`;
  ctx.drawImage(soft, 0, 0);
  ctx.filter = "none";
  ctx.restore();
  return true;
};

/**
 * The same drops again where a light falls on them, as much as reaches each (`halo.map`'s alpha, a cell `halo.step`
 * canvas px): in a blade's light the rain's streaks are up to twice as bright. Drawn after `drawWeather` of the same pass.
 */
export const drawWeatherLit = (ctx: Ctx2D, shot: Shot, localT: number, pass: "far" | "near", halo: { map: HTMLCanvasElement; step: number }) => {
  if (!rainsIn(shot)) {
    return;
  }
  const { canvas, sctx } = scratchLike(ctx, lit);
  lit = canvas;
  if (!sctx) {
    return;
  }
  const scale = Math.hypot(sctx.getTransform().a, sctx.getTransform().b);
  strokes(sctx, shot, localT, pass);
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = "destination-in";
  sctx.drawImage(halo.map, 0, 0, halo.map.width * halo.step, halo.map.height * halo.step);
  sctx.globalCompositeOperation = "source-over";
  const blur = LAYERS[pass].blur * scale;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = blur > 0 ? `blur(${blur.toFixed(2)}px)` : "none";
  ctx.drawImage(canvas, 0, 0);
  ctx.restore();
};
