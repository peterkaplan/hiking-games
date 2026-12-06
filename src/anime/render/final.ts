import {
  applyCamera,
  cameraAt,
  H,
  type Placement,
  placeSubjects,
  W,
} from "../engine/layout";
import type { Episode, Shot } from "../engine/types";
import { EXPRESSIONS } from "../engine/vocab";
import { drawBackground, drawCrowd } from "./backgrounds";
import { drawChrome, drawEndCard, drawLines } from "./captions";
import { drawCharacter, LOOK_TABLE, type Look } from "./character";
import {
  drawBokeh,
  drawFocusLines,
  drawFreeze,
  drawHearts,
  drawPetals,
  drawRoseCorners,
  drawSparkles,
  drawTransitions,
  drawVignette,
} from "./fx";

type Ctx2D = CanvasRenderingContext2D;

/** How each set lights the cast: a colour wash and a rim glow. */
const LIGHT: Record<string, { wash?: string; rim: string }> = {
  ballroom: { rim: "rgba(255,240,205,0.9)" },
  office: { wash: "rgba(50,90,190,0.26)", rim: "rgba(110,210,255,0.8)" },
  roses: { rim: "rgba(255,255,255,0.95)" },
  gloom: { wash: "rgba(60,30,110,0.3)", rim: "rgba(170,140,255,0.7)" },
  spotlight: { rim: "rgba(255,244,214,0.9)" },
  doors: { wash: "rgba(30,20,60,0.25)", rim: "rgba(200,232,255,1)" },
  sky: { rim: "rgba(255,255,255,0.95)" },
  void: { rim: "rgba(240,220,255,0.95)" },
};

let scratch: HTMLCanvasElement | null = null;

const scratchFor = (ctx: Ctx2D) => {
  const { width, height } = ctx.canvas;
  if (!scratch) {
    scratch = document.createElement("canvas");
  }
  if (scratch.width !== width || scratch.height !== height) {
    scratch.width = width;
    scratch.height = height;
  }
  return scratch;
};

const lookFor = (episode: Episode, id: string): Look => {
  const look = episode.cast[id]?.look ?? "extra";
  return LOOK_TABLE[look] ?? (LOOK_TABLE.extra as Look);
};

const drawCast = (
  ctx: Ctx2D,
  episode: Episode,
  shot: Shot,
  places: Placement[],
  localT: number,
  time: number
) => {
  const layer = scratchFor(ctx);
  const lctx = layer.getContext("2d");
  if (!lctx) {
    return;
  }
  const light = LIGHT[shot.location] ?? { rim: "rgba(255,255,255,0.7)" };
  const base = ctx.getTransform();
  const pixel = Math.hypot(base.a, base.b);
  // draw the far side first so the lead overlaps
  const order = [...places].reverse();
  for (const place of order) {
    const silhouette = place.subject.flags.includes("silhouette");
    const speaking = shot.lines.some(
      (l) =>
        l.kind === "say" &&
        l.speakerId === place.subject.id &&
        localT >= l.start &&
        localT < l.end - 0.15
    );
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.setTransform(base);
    drawCharacter(lctx, place, lookFor(episode, place.subject.id), {
      time: shot.fx.includes("freeze") ? shot.start : time,
      talking: speaking,
      spec: EXPRESSIONS[place.subject.expr] ?? (EXPRESSIONS.neutral as never),
      silhouette,
      seed: place.subject.id,
    });
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = "source-atop";
    if (silhouette) {
      lctx.fillStyle = "#0a0614";
      lctx.fillRect(0, 0, layer.width, layer.height);
    } else if (light.wash) {
      lctx.fillStyle = light.wash;
      lctx.fillRect(0, 0, layer.width, layer.height);
    }
    lctx.globalCompositeOperation = "source-over";
    if (silhouette) {
      // two cold points of light where the eyes are
      const look = lookFor(episode, place.subject.id);
      lctx.setTransform(base);
      lctx.fillStyle = look.eyeLight;
      lctx.shadowColor = look.eye;
      lctx.shadowBlur = 30 * pixel;
      for (const side of [-1, 1]) {
        lctx.beginPath();
        lctx.ellipse(
          place.x + (place.turn * 0.15 + side * 0.42) * place.u,
          place.y + 0.2 * place.u,
          0.16 * place.u,
          0.05 * place.u,
          side * -0.15,
          0,
          Math.PI * 2
        );
        lctx.fill();
      }
      lctx.shadowBlur = 0;
      lctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.shadowColor = light.rim;
    ctx.shadowBlur = (silhouette ? 60 : 34) * pixel;
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
  }
};

const drawOverlays = (
  ctx: Ctx2D,
  shot: Shot,
  places: Placement[],
  localT: number,
  time: number
) => {
  const has = (name: string) => shot.fx.includes(name);
  if (has("roses")) {
    drawRoseCorners(ctx, shot.index, localT);
  }
  if (has("petals")) {
    drawPetals(ctx, shot.index, time);
  }
  if (has("hearts")) {
    drawHearts(ctx, shot.index, time);
  }
  if (has("sparkle")) {
    drawSparkles(ctx, shot.index, time);
  }
  if (has("dark")) {
    ctx.fillStyle = "rgba(24,8,40,0.34)";
    ctx.fillRect(0, 0, W, H);
    drawVignette(ctx, 0.75);
  }
  if (has("speedlines") || has("impact") || has("snap-zoom")) {
    const first = places[0];
    const dark = shot.location === "roses" || shot.location === "sky";
    drawFocusLines(
      ctx,
      first ? first.x : W / 2,
      first ? first.y : H * 0.45,
      shot.index,
      time,
      dark ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.5)"
    );
  }
};

export const drawFinal = (
  ctx: Ctx2D,
  episode: Episode,
  shot: Shot,
  localT: number,
  time: number
) => {
  const places = placeSubjects(shot);
  const cam = cameraAt(shot, localT);
  const ending = shot.fx.includes("end");

  ctx.save();
  applyCamera(ctx, cam, 0.5);
  drawBackground(ctx, shot, localT, time);
  ctx.restore();

  if (shot.subjects.some((s) => s.id === "crowd")) {
    ctx.save();
    applyCamera(ctx, cam, 0.85);
    drawCrowd(ctx, shot, time);
    ctx.restore();
  }
  if (shot.fx.includes("bokeh") || shot.location === "ballroom") {
    drawBokeh(ctx, shot.index, time, "#fff0c8");
  }

  ctx.save();
  applyCamera(ctx, cam);
  drawCast(ctx, episode, shot, places, localT, time);
  ctx.restore();

  drawOverlays(ctx, shot, places, localT, time);
  drawVignette(ctx, 0.28);
  if (shot.fx.includes("freeze")) {
    drawFreeze(ctx, localT);
  }
  drawTransitions(ctx, shot, localT);

  if (ending) {
    drawEndCard(ctx, episode, localT);
    return;
  }
  drawLines(ctx, episode, shot, localT, time, places);
  drawChrome(ctx, episode, time);
};
