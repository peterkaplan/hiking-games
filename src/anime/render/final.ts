import { actAt, actPlace } from "../engine/acting";
import { mouthAt } from "../engine/parse";
import {
  applyCamera,
  cameraAt,
  H,
  type Placement,
  placeSubjects,
  W,
} from "../engine/layout";
import type { Episode, Shot } from "../engine/types";
import { rng } from "../engine/util";
import { EXPRESSIONS } from "../engine/vocab";
import { drawBackground, drawCrowd } from "./backgrounds";
import { drawChrome, drawEndCard, drawLines } from "./captions";
import { drawCharacter } from "./character";
import { LOOK_TABLE, type Look } from "./looks";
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
  cathedral: { wash: "rgba(70,50,130,0.16)", rim: "rgba(255,232,180,0.95)" },
  ward: { wash: "rgba(40,90,160,0.26)", rim: "rgba(150,220,255,0.85)" },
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

/** Margin drawn around the frame so camera moves never reveal an edge. */
const BLEED = 300;
let setCanvas: HTMLCanvasElement | null = null;
let setKey = "";
const MOVING_SETS = new Set(["truck", "doors", "void", "gloom", "sky"]);

/** The set, painted to its own layer. Still sets are painted once per shot. */
const setFor = (ctx: Ctx2D, shot: Shot, localT: number, time: number) => {
  const k = ctx.canvas.width / W;
  const w = Math.round((W + BLEED * 2) * k);
  const h = Math.round((H + BLEED * 2) * k);
  if (!setCanvas) {
    setCanvas = document.createElement("canvas");
  }
  const moving = MOVING_SETS.has(shot.location);
  const key = `${shot.index}:${shot.location}:${w}`;
  if (!moving && key === setKey) {
    return setCanvas;
  }
  if (setCanvas.width !== w || setCanvas.height !== h) {
    setCanvas.width = w;
    setCanvas.height = h;
  }
  const sctx = setCanvas.getContext("2d");
  if (sctx) {
    sctx.setTransform(k, 0, 0, k, BLEED * k, BLEED * k);
    drawBackground(sctx, shot, localT, moving ? time : shot.start);
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    washTexture(sctx, w, h, shot.location);
  }
  setKey = moving ? "" : key;
  return setCanvas;
};

let washCanvas: HTMLCanvasElement | null = null;

/**
 * Break up flat vector fills with a blotchy paper wash, the way painted
 * anime backgrounds have uneven pigment. Seeded, so every render matches.
 */
const washTexture = (ctx: Ctx2D, w: number, h: number, seed: string) => {
  if (seed === "white" || seed === "black") {
    return;
  }
  if (!washCanvas) {
    washCanvas = document.createElement("canvas");
  }
  const tctx = washCanvas.getContext("2d");
  if (!tctx) {
    return;
  }
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  for (const [cells, alpha] of [
    [7, 0.5],
    [19, 0.34],
    [53, 0.2],
  ] as const) {
    washCanvas.width = cells;
    washCanvas.height = Math.round(cells * 1.7);
    const r = rng(`wash:${seed}:${cells}`);
    const img = tctx.createImageData(washCanvas.width, washCanvas.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 70 + r() * 150;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v + 6;
      img.data[i + 3] = 255;
    }
    tctx.putImageData(img, 0, 0);
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = alpha;
    ctx.drawImage(washCanvas, 0, 0, w, h);
  }
  ctx.restore();
};

let glowCanvas: HTMLCanvasElement | null = null;

/**
 * The soft diffusion that makes cel art read as anime: the picture, blurred,
 * screened back over itself, then a warm-to-cool grade.
 */
const drawGlow = (ctx: Ctx2D, shot: Shot) => {
  const { width, height } = ctx.canvas;
  if (!glowCanvas) {
    glowCanvas = document.createElement("canvas");
  }
  const gw = Math.round(width / 4);
  const gh = Math.round(height / 4);
  if (glowCanvas.width !== gw || glowCanvas.height !== gh) {
    glowCanvas.width = gw;
    glowCanvas.height = gh;
  }
  const gctx = glowCanvas.getContext("2d");
  if (!gctx) {
    return;
  }
  gctx.filter = `blur(${Math.max(2, gw / 60)}px) saturate(1.4)`;
  gctx.drawImage(ctx.canvas, 0, 0, gw, gh);
  gctx.filter = "none";
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = shot.location === "roses" || shot.location === "sky" ? 0.22 : 0.14;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(glowCanvas, 0, 0, width, height);
  // pull the palette back toward the muted look of broadcast shoujo
  ctx.globalCompositeOperation = "saturation";
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = 1;
  const grade = ctx.createLinearGradient(0, 0, width * 0.4, height);
  grade.addColorStop(0, "rgba(255,226,196,0.25)");
  grade.addColorStop(0.55, "rgba(255,226,196,0)");
  grade.addColorStop(1, "rgba(60,30,140,0.5)");
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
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
  // ...and whoever is lying down goes last, on a draped stone slab that hides the legs of anyone behind it
  const isLying = (pl: Placement) => pl.subject.flags.includes("lying");
  const order = [...places].reverse().sort((p1, p2) => Number(isLying(p1)) - Number(isLying(p2)));
  for (const place of order) {
    if (isLying(place)) {
      const { x, y, u } = place;
      ctx.fillStyle = "#3a3052";
      ctx.fillRect(x - u * 3.4, y + u * 1.9, u * 26, u * 14);
      ctx.fillStyle = "#f1ebdd";
      ctx.fillRect(x - u * 3.8, y + u * 1.25, u * 26.8, u * 0.9);
      ctx.fillStyle = "#d6ac4a";
      ctx.fillRect(x - u * 3.8, y + u * 2.05, u * 26.8, u * 0.14);
    }
    const silhouette = place.subject.flags.includes("silhouette");
    const said = shot.lines.find(
      (l) =>
        l.kind === "say" &&
        l.speakerId === place.subject.id &&
        localT >= l.start &&
        localT < l.end - 0.15
    );
    const speaking = Boolean(said);
    // a recorded line moves the mouth with the recording itself
    const mouth = said?.mouth ? mouthAt(said.mouth, localT - said.start) : null;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.setTransform(base);
    const act = actAt(shot, place.subject, localT);
    // a loud syllable dips the head a little, so speech carries into the body
    const spec = mouth ? { ...act.spec, tilt: (act.spec.tilt ?? 0) + mouth.open * 0.022 } : act.spec;
    drawCharacter(lctx, actPlace(place, act), lookFor(episode, place.subject.id), {
      time: shot.fx.includes("freeze") ? shot.start : time,
      talking: speaking,
      ...(mouth ? { mouth } : {}),
      spec,
      silhouette,
      seed: place.subject.id,
    });
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = "source-atop";
    if (silhouette) {
      lctx.fillStyle = "#0a0614";
      lctx.fillRect(0, 0, layer.width, layer.height);
    } else {
      if (light.wash) {
        lctx.fillStyle = light.wash;
        lctx.fillRect(0, 0, layer.width, layer.height);
      }
      // key light from the side the character faces, shadow falling away
      const cx = place.x * base.a + base.e;
      const span = place.u * 2.6 * pixel;
      const dir = place.turn < 0 ? -1 : 1;
      const g = lctx.createLinearGradient(cx + dir * span, 0, cx - dir * span, 0);
      g.addColorStop(0, "rgba(255,244,224,0.16)");
      g.addColorStop(0.42, "rgba(255,244,224,0)");
      g.addColorStop(0.62, "rgba(44,20,84,0)");
      g.addColorStop(1, "rgba(44,20,84,0.3)");
      lctx.fillStyle = g;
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
      const facing = place.turn < 0 ? -1 : 1;
      for (const [ex, ew] of [
        [-0.07, 0.2],
        [0.53, 0.13],
      ] as const) {
        lctx.beginPath();
        lctx.ellipse(
          place.x + ex * facing * place.u,
          place.y + 0.2 * place.u,
          ew * place.u,
          0.05 * place.u,
          0,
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
    ctx.shadowBlur = (silhouette ? 60 : 22) * pixel;
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
  }
};

/** A gilt wall mirror around the figure: everything outside the glass is wall. */
const drawMirror = (ctx: Ctx2D, who: Placement | undefined) => {
  const cx = who ? who.x : W / 2;
  const cy = who ? who.y + who.u * 0.25 : H * 0.45;
  const rx = 400;
  const ry = 600;
  ctx.save();
  // a cool sheen over the glass, with one hard glint across it
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "rgba(190,215,255,0.16)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy - ry * 0.55);
  ctx.lineTo(cx - rx * 0.2, cy - ry);
  ctx.lineTo(cx + rx * 0.1, cy - ry);
  ctx.lineTo(cx - rx, cy - ry * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  // the wall, with the glass cut out of it
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, "#3a2440");
  wall.addColorStop(1, "#22142a");
  ctx.fillStyle = wall;
  ctx.fill("evenodd");
  ctx.clip("evenodd");
  ctx.fillStyle = "rgba(255,255,255,0.035)";
  for (let x = 0; x < W; x += 120) {
    ctx.fillRect(x, 0, 60, H);
  }
  ctx.restore();
  // the frame: a heavy gold band, a dark seam and a bright inner lip
  ctx.save();
  for (const [grow, width, color] of [
    [22, 48, "#8a6426"],
    [22, 34, "#d9b25a"],
    [30, 8, "#f6e3a4"],
    [2, 6, "#5c4016"],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + grow, ry + grow, 0, 0, Math.PI * 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  // a crest at the top of the frame
  ctx.fillStyle = "#d9b25a";
  ctx.beginPath();
  ctx.moveTo(cx - 110, cy - ry - 30);
  ctx.quadraticCurveTo(cx, cy - ry - 150, cx + 110, cy - ry - 30);
  ctx.quadraticCurveTo(cx, cy - ry - 70, cx - 110, cy - ry - 30);
  ctx.fill();
  ctx.restore();
};

const drawOverlays = (
  ctx: Ctx2D,
  shot: Shot,
  places: Placement[],
  localT: number,
  time: number
) => {
  const has = (name: string) => shot.fx.includes(name);
  if (has("mirror")) {
    drawMirror(ctx, places[0]);
  }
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

  const pixel = ctx.canvas.width / W;
  const closeUp = shot.framing === "CU" || shot.framing === "ECU";
  ctx.save();
  applyCamera(ctx, cam, 0.5);
  // shallow depth of field: the set goes soft behind a close-up
  const soft = places.length > 0 ? (closeUp ? 9 : 4) : 0;
  if (soft > 0) {
    ctx.filter = `blur(${soft * pixel}px)`;
  }
  ctx.drawImage(setFor(ctx, shot, localT, time), -BLEED, -BLEED, W + BLEED * 2, H + BLEED * 2);
  ctx.filter = "none";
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
  drawGlow(ctx, shot);
  drawVignette(ctx, 0.3);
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
