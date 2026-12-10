import { H, W } from "../engine/layout";
import { shotAt } from "../engine/parse";
import type { Episode, RenderOptions } from "../engine/types";
import { drawFinal } from "./final";
import { setPhoto } from "./photo/mode";
import { setStyle } from "./style";
import { drawGuides, drawWire } from "./wire";

export const FONT_LOADS = [
  '900 40px "Nunito"',
  'italic 800 40px "Nunito"',
  '400 40px "Dela Gothic One"',
  'italic 800 40px "Playfair Display"',
  '700 40px "Comic Neue"',
  'italic 700 40px "Comic Neue"',
];

/** Canvas text silently falls back until the faces are loaded, so wait. */
export const loadFonts = async () => {
  await Promise.all(FONT_LOADS.map((f) => document.fonts.load(f)));
};

/**
 * Draw the frame at time `t` (seconds). A pure function of the episode and
 * the time, so frames can be rendered in any order, scrubbed, or re-rendered
 * and always come out identical.
 */
// `STYLE=cel npm run lookdev` (also flip, storyboard, render) prints an episode in another finish without editing it
declare const __STYLE_ENV__: string | undefined;
const STYLE_ENV = typeof __STYLE_ENV__ === "string" ? __STYLE_ENV__ : "";
// `PHOTO=gl npm run lookdev` (also render) photographs the cel finish on the GPU
declare const __PHOTO_ENV__: string | undefined;
const PHOTO_ENV = typeof __PHOTO_ENV__ === "string" ? __PHOTO_ENV__ : "";

export const drawFrame = (
  ctx: CanvasRenderingContext2D,
  episode: Episode,
  t: number,
  options: RenderOptions
) => {
  const { width, height } = ctx.canvas;
  setStyle(options.style ?? (STYLE_ENV || undefined) ?? episode.style);
  setPhoto(options.photo ?? PHOTO_ENV);
  ctx.setTransform(width / W, 0, 0, height / H, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  const shot = shotAt(episode, t);
  if (!shot) {
    ctx.fillStyle = options.mode === "wire" ? "#f3f0e8" : "#08060e";
    ctx.fillRect(0, 0, W, H);
    return;
  }
  const localT = Math.min(Math.max(0, t - shot.start), shot.duration);
  ctx.save();
  if (options.mode === "wire") {
    drawWire(ctx, episode, shot, localT);
  } else {
    drawFinal(ctx, episode, shot, localT, t);
  }
  ctx.restore();
  if (options.guides) {
    drawGuides(ctx, episode, shot, t);
  }
};
