import { SWING_AT } from "../engine/acting";
import { mouthAt } from "../engine/parse";
import {
  applyCamera,
  type Camera,
  focusOf,
  H,
  type Placement,
  placeSubjects,
  type SetView,
  setViewOf,
  W,
} from "../engine/layout";
import { axesOf, type FigureIn3d, focalOf, HEAD_R, type Kerb, kerbOf, lensAt, lyingOf, placesIn3d, project, restOfDrop, sameLens, type ShotWorld, shotWorldOf, stagingOn } from "../engine/camera";
import { shotIn3d } from "../engine/marks";
import { FEMALE, headOf, MALE } from "../engine/rig";
import { type Across, cameraOf, captionPlaces, livingCamera, propsAt, type Staged, stageAt } from "../engine/stage";
import type { Episode, Shot } from "../engine/types";
import { clamp, fxTime, hash, rng } from "../engine/util";
import { landingsOf } from "../engine/reach";
import { propOfMove } from "../engine/vocab";
import { DOOR_FLOOR, doorGap, doorOpenAt, drawBackground, drawCrowd } from "./backgrounds";
import { drawChrome, drawEndCard, drawLines } from "./captions";
import { finishFrame } from "./juice";
import { inkColor, type Mood, paperColor, plateInk, plateWash, stampHalo, styleLook, styleNow, treatFigure, treatPlate } from "./style";
import { bodyMode } from "./body-mode";
import { setKeyLight } from "./body3d/gl";
import { figureLightOf, modelled, setFigureLight, setSeatStone } from "./body3d/index";
import { setRelight, type Paint } from "./body3d/mesh";
import { lum, mixColor, shadeOf, toRgb } from "./cel";
import { drawCharacter } from "./character";
import { drawsBackOfHead } from "./head";
import { projectDefault, type Rgb01, type SceneLight, sceneLightIn3d, sceneLightOf, sceneLook, type V3 } from "./light";
import { floorAt, keptDepth, lightOf, loadSet, renderSet, type WorldCam } from "./set3d/index";
import { drawWeather, drawWeatherLit, setWeatherLive } from "./weather";
import { type Homography, inCanvas, lensWarp, stillMap } from "./inbetween";
import { flaggedLook, LOOK_TABLE, type Look } from "./looks";
import { drawProp } from "./props";
import { drawBurning, drawDragon } from "./dragon";
import { paintHit, paintSlime } from "./slime";
import { HIT_SHOWS, SLIME, slimeActAt, slimeLeaves } from "../engine/slime";
import { setSwordLight } from "./sword";
import { turningHeads } from "./turnhead";
import { drawStandingMan } from "./silhouette";
import {
  ageOf,
  type CircleSpot,
  drawCircleAir,
  drawCircleBack,
  drawCircleFront,
  drawObjectShot,
  drawRepairFlash,
  drawSlash,
  REPAIR_AT,
  REPAIR_DONE,
  summoned,
} from "./spell";
import { type PhotoLayers, photograph } from "./photo/compositor";
import { photograph2d } from "./photo/flat";
import { lookOf, setMeanOf } from "./photo/light";
import { photoOn } from "./photo/mode";
import { affineOf, baseShadow, castShadow, castShadowOnFloor, contactShadow, type Ground, groundOf, reflection } from "./photo/shadow";
import { redSky } from "../page/magic";
import type { Pen } from "../page/dressing";
import { betaFlash, gloomLines } from "../page/effects";
import { drawVehicle } from "../page/vehicle";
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

/**
 * Where the cast goes when the GPU photographs the frame (photo/): each figure
 * onto its depth plane as drawn, once, with no light passes of its own: the
 * body's own ink line parts it from the set. `near` is the foreground, seen
 * past and out of focus; `under` takes what lies on the floor under the cast
 * (a reflection); `shade` (half the frame's size) the floor shadows, as
 * coverage the shaders multiply in the scene's shade colour; `glow` light
 * given off (a legendary blade), screened over the frame and bloomed.
 */
export type CastPlanes = {
  mid: Ctx2D;
  near: Ctx2D;
  under: Ctx2D;
  shade: Ctx2D;
  glow: Ctx2D;
  used: { near: boolean; under: boolean; shade: boolean; glow: boolean };
};

/** The light of the shot being drawn, in the cel finish (video only: the printed finishes keep their inks). */
let scene: SceneLight | null = null;
/**
 * The scene's lamp while its cast is drawn, in px of a 1080-wide frame, and how much longer the lens is than the wide
 * shot's; in a 3D set also where it hangs in the world (m), so its edge on a figure falls off with the true distance.
 */
let lampNow: { x: number; y: number; size: number; at3?: Pt3 } | null = null;
/** The last frame's lamp as metered (lookdev prints it): where it is in px of a 1080-wide frame, and the lens size. */
let lampMetered: { x: number; y: number; size: number } | null = null;
export const lampMeter = () => lampMetered;

/**
 * The shot being photographed in its 3D set (engine/camera.ts), while its cast is drawn: the world, each drawn
 * placement's figure in it, the set's distance from the lens pixel by pixel (for what of a figure the set hides), and
 * what throws the figures' shadows on the floor. Null for a shot drawn on a 2D set.
 */
type World3d = {
  world: ShotWorld;
  byPlace: Map<Staged, FigureIn3d>;
  depth: { data: Float32Array; width: number; height: number } | null;
  /** toward the light that throws the shadows (unit, world), or a lamp's place; and how dark the shadows are */
  sun: V3 | null;
  lamp: V3 | null;
  strength: number;
};
let world3d: World3d | null = null;

declare const __SETS_ENV__: string | undefined;
/** SETS=2d draws every shot on its 2D set, as before the 3D sets (for comparing, and for timing). */
const SETS_ENV = typeof __SETS_ENV__ === "string" ? __SETS_ENV__ : "";

let bare = false;
/** Draw the picture alone, without captions, title or end card: for measuring what the photography made (lookdev --bare). */
export const setBare = (on: boolean) => {
  bare = on;
};

/**
 * A backlit figure in the cel finish (a silhouette in a doorway): the light behind it catches one edge, a hard warm
 * rim this wide (px of the 1080 frame) on the side the key comes from. Never a soft halo round the whole figure.
 */
const SILHOUETTE_RIM = "#ffd28a";
const SILHOUETTE_RIM_PX = 2.5;

let rimScratch: HTMLCanvasElement | null = null;

/** The figure's own shape in one flat colour, on a canvas of its size (reused). */
const shapeIn = (layer: HTMLCanvasElement, color: string): HTMLCanvasElement => {
  if (!rimScratch) {
    rimScratch = document.createElement("canvas");
  }
  if (rimScratch.width !== layer.width || rimScratch.height !== layer.height) {
    rimScratch.width = layer.width;
    rimScratch.height = layer.height;
  }
  const c = rimScratch.getContext("2d") as CanvasRenderingContext2D;
  c.globalCompositeOperation = "source-over";
  c.clearRect(0, 0, rimScratch.width, rimScratch.height);
  c.drawImage(layer, 0, 0);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = color;
  c.fillRect(0, 0, rimScratch.width, rimScratch.height);
  c.globalCompositeOperation = "source-over";
  return rimScratch;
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
const MOVING_SETS = new Set(["truck", "doors", "void", "gloom", "sky", "coffin"]);
/** The lit headlights of the set's vehicles, where they land in the frame before the camera moves it, and their size. */
let setLamps: { x: number; y: number; r: number }[] = [];

/** A vehicle's pen: black and white, inked again by the finish's plate pass like the rest of the set (the page's plate pen). */
const vehiclePen = (px: number): Pen => ({
  ink: "#000000",
  paper: "#ffffff",
  px,
  tone: (cover) => {
    const v = Math.round(Math.max(0, Math.min(255, 236 - 206 * cover ** (1 / 1.2))));
    return `rgb(${v},${v},${v})`;
  },
});

/**
 * The vehicles written among a shot's subjects (`+ truck(lights, mid, @0.62)`),
 * stood on the set's floor in its lens as the page stands them
 * (page/vehicle.ts): at a mark of the wide shot, or at a fraction across the
 * frame however close the framing. Inked as at night but on a dawn set.
 * Returns the lit headlights in the frame, for their glow over the print.
 */
const drawVehicles = (sctx: Ctx2D, shot: Shot, view: SetView | null) => {
  const night = shot.fx.includes("dark") || !shot.location.endsWith("-dawn");
  const scale = view?.scale ?? 1;
  const toFrame = (p: { x: number; y: number }) => (view ? { x: view.toX + (p.x - view.fromX) * scale, y: view.toY + (p.y - view.fromY) * scale } : p);
  const lamps: { x: number; y: number; r: number }[] = [];
  for (const spot of shot.vehicles ?? []) {
    let x = spot.x * W;
    if (spot.across !== undefined) {
      x = view ? view.fromX + (spot.across * W - view.toX) / view.scale : spot.across * W;
    }
    const lit = drawVehicle(sctx, { kind: spot.kind, lights: spot.lights, depth: spot.depth, low: spot.low, x: x / W, driverWords: [], door: false }, vehiclePen(2 / scale), night);
    if (spot.lights) {
      lamps.push(...lit.lamps.map((p) => ({ ...toFrame(p), r: lit.r * scale })));
    }
  }
  return lamps;
};

/**
 * Headlights over the printed set: a hard white core in a wide glow, so they
 * read as lights in any finish. With `streak` (the cel finish, over the
 * figures) each also throws the lens's flare: a thin bar of light across the
 * frame, 2 px tall and 600 px long.
 */
const drawLamps = (ctx: Ctx2D, cam: ReturnType<typeof cameraOf> | null, streak = false) => {
  if (setLamps.length === 0) {
    return;
  }
  ctx.save();
  // (in a 3D set the lamps were found through the moving lens already)
  if (cam) {
    applyCamera(ctx, cam, 0.5);
  }
  ctx.globalCompositeOperation = "screen";
  for (const lamp of setLamps) {
    const g = ctx.createRadialGradient(lamp.x, lamp.y, lamp.r * 0.4, lamp.x, lamp.y, lamp.r * 5);
    g.addColorStop(0, "rgba(255,252,236,0.95)");
    g.addColorStop(0.25, "rgba(255,246,214,0.5)");
    g.addColorStop(1, "rgba(255,246,214,0)");
    ctx.fillStyle = g;
    ctx.fillRect(lamp.x - lamp.r * 5, lamp.y - lamp.r * 5, lamp.r * 10, lamp.r * 10);
    if (streak) {
      const bar = ctx.createLinearGradient(lamp.x - 300, 0, lamp.x + 300, 0);
      bar.addColorStop(0, "rgba(255,248,230,0)");
      bar.addColorStop(0.5, "rgba(255,248,230,0.35)");
      bar.addColorStop(1, "rgba(255,248,230,0)");
      ctx.fillStyle = bar;
      ctx.fillRect(lamp.x - 300, lamp.y - 1, 600, 2);
    }
  }
  ctx.restore();
};

/** For tools (staging-check's pixel test): each cast figure's own layer as drawn, before it is laid on the picture. */
type FigureTap = (id: string, layer: HTMLCanvasElement, pixel: number) => void;
let figureTap: FigureTap | null = null;
export const setFigureTap = (tap: FigureTap | null) => {
  figureTap = tap;
};

/** The set, painted to its own layer. Still sets are painted once per shot. */
const setFor = (ctx: Ctx2D, shot: Shot, localT: number, time: number, view: SetView | null) => {
  const k = ctx.canvas.width / W;
  const w = Math.round((W + BLEED * 2) * k);
  const h = Math.round((H + BLEED * 2) * k);
  if (!setCanvas) {
    setCanvas = document.createElement("canvas");
  }
  // a set that is still is painted once a shot; the courtyard is painted again each frame while its bell rings
  const alive = MOVING_SETS.has(shot.location);
  const bell = ["toll", "chime", "stir"].find((name) => shot.fx.includes(name)) ?? "chime";
  const rung = localT - fxTime(shot, bell);
  const moving = alive || (shot.location === "courtyard" && shot.fx.includes(bell) && rung > -0.05 && rung < 6);
  const key = `${shot.index}:${shot.location}:${w}:${view ? `${view.scale}:${view.fromX}:${view.toX}:${view.toY}` : ""}`;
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
    if (view) {
      // the lens is longer and looks at one piece of the room
      sctx.translate(view.toX, view.toY);
      sctx.scale(view.scale, view.scale);
      sctx.translate(-view.fromX, -view.fromY);
    }
    const base = sctx.getTransform();
    drawBackground(sctx, shot, localT, alive ? time : shot.start);
    if (shot.fx.includes("red-sky")) {
      // the page's storm over the sky of an outdoor set, down to its horizon
      redSky(sctx, -BLEED, W + BLEED, -BLEED, horizonY(shot), `${shot.location}:${shot.index}`);
    }
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    // the brushed finishes rework the set by hand; the cel finish keeps it as drawn, its texture is the set's own
    if (styleNow() !== "cel") {
      if (!alive) {
        paintOver(sctx, w, h, `${shot.location}:${shot.index % 3}`);
      }
      washTexture(sctx, w, h, shot.location);
    }
    // (the painter's seam goes here: paintPlate(setCanvas, key) from paint.ts, once that lands)
    // a truck written among the subjects stands on the set's floor, in its lens, after the treatment so it is never smeared
    sctx.setTransform(base);
    setLamps = drawVehicles(sctx, shot, view);
    sctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  setKey = moving ? "" : key;
  return setCanvas;
};

/**
 * Where the sky of a set meets its ground, in set px: the town's lens puts
 * the eye there (town.ts HZ). The painter's horizonY() replaces this once
 * the sets are drawn through a camera.
 */
const horizonY = (_shot: Shot) => 930;

let sampleCanvas: HTMLCanvasElement | null = null;
let keepCanvas: HTMLCanvasElement | null = null;

/**
 * Repaint a vector set as gouache: thousands of short brush marks, each one
 * the colour of the picture under it, nudged lighter or darker. Hard vector
 * edges break into worked paint while every shape stays where it was drawn.
 * Seeded, so every render matches.
 */
/** The altar under someone lying down: pale stone, a white cloth, a blue runner hanging at the front. */
const drawAltar = (ctx: Ctx2D, place: Placement) => {
  const { x, y, u } = place;
  const left = x - u * 3.4;
  const top = y + u * 1.9;
  ctx.fillStyle = "#d8cbe0";
  ctx.fillRect(left, top, u * 26, u * 14);
  // panels cut into the stone
  ctx.strokeStyle = "rgba(128,110,170,0.5)";
  ctx.lineWidth = u * 0.08;
  for (let i = 0; i < 5; i += 1) {
    ctx.strokeRect(left + u * (0.7 + i * 5.1), top + u * 0.9, u * 4.3, u * 12);
  }
  // the runner
  ctx.fillStyle = "#3f62c4";
  ctx.fillRect(x + u * 2.2, top, u * 5.4, u * 14);
  ctx.fillStyle = "#f0c860";
  ctx.fillRect(x + u * 2.2, top, u * 0.24, u * 14);
  ctx.fillRect(x + u * 7.36, top, u * 0.24, u * 14);
  // the shadow the table top throws down its own front
  ctx.fillStyle = "rgba(70,50,120,0.3)";
  ctx.fillRect(left, top, u * 26, u * 0.7);
  ctx.fillStyle = "#c6b8de";
  ctx.fillRect(x - u * 3.8, y + u * 1.25, u * 26.8, u * 0.9);
  // the hard shadow under whoever lies on it
  ctx.fillStyle = "rgba(60,40,120,0.5)";
  ctx.fillRect(x - u * 1.2, y + u * 1.25, u * 22, u * 0.22);
  ctx.fillStyle = "#d6ac4a";
  ctx.fillRect(x - u * 3.8, y + u * 2.05, u * 26.8, u * 0.14);
};

/** The altar cloth and a pillow, seen from straight above, filling the frame. */
const drawBedding = (ctx: Ctx2D, place: Placement) => {
  const { x, y, u } = place;
  ctx.save();
  ctx.fillStyle = "#f6f0e4";
  ctx.fillRect(x - u * 30, y - u * 30, u * 60, u * 60);
  // long soft folds in the cloth
  ctx.strokeStyle = "rgba(170,150,200,0.35)";
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i += 1) {
    const fx = x - u * 9 + i * u * 2.3;
    ctx.lineWidth = u * (0.1 + (i % 3) * 0.07);
    ctx.beginPath();
    ctx.moveTo(fx, y - u * 12);
    ctx.bezierCurveTo(fx + u * 1.4, y - u * 3, fx - u * 1.2, y + u * 5, fx + u * 0.6, y + u * 14);
    ctx.stroke();
  }
  // a gold-edged border running down each side
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#3f62c4";
    ctx.fillRect(x + side * u * 4.9 - u * 0.5, y - u * 30, u, u * 60);
    ctx.fillStyle = "#f0c860";
    ctx.fillRect(x + side * u * 4.9 - u * 0.62, y - u * 30, u * 0.14, u * 60);
    ctx.fillRect(x + side * u * 4.9 + u * 0.48, y - u * 30, u * 0.14, u * 60);
  }
  // the pillow under the head, with the dent the head makes
  ctx.beginPath();
  ctx.roundRect(x - u * 2.7, y - u * 2.0, u * 5.4, u * 3.7, u * 0.8);
  ctx.fillStyle = "#dcd0f0";
  ctx.fill();
  ctx.strokeStyle = "#a08cc8";
  ctx.lineWidth = u * 0.06;
  ctx.stroke();
  // piping and a tassel at each corner
  ctx.strokeStyle = "#f0c860";
  ctx.lineWidth = u * 0.05;
  ctx.beginPath();
  ctx.roundRect(x - u * 2.5, y - u * 1.8, u * 5, u * 3.3, u * 0.65);
  ctx.stroke();
  ctx.fillStyle = "#f0c860";
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    ctx.beginPath();
    ctx.arc(x + sx * u * 2.62, y - u * 0.15 + sy * u * 1.78, u * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  const dent = ctx.createRadialGradient(x, y + u * 0.2, u * 0.6, x, y + u * 0.2, u * 2.6);
  dent.addColorStop(0, "rgba(110,90,170,0.3)");
  dent.addColorStop(1, "rgba(120,100,170,0)");
  ctx.fillStyle = dent;
  ctx.beginPath();
  ctx.ellipse(x, y + u * 0.2, u * 2.3, u * 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const paintOver = (ctx: Ctx2D, w: number, h: number, seed: string) => {
  if (seed.startsWith("white") || seed.startsWith("black")) {
    return;
  }
  if (!sampleCanvas) {
    sampleCanvas = document.createElement("canvas");
  }
  const sw = Math.max(1, Math.round(w / 6));
  const sh = Math.max(1, Math.round(h / 6));
  sampleCanvas.width = sw;
  sampleCanvas.height = sh;
  const sctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
  if (!sctx) {
    return;
  }
  sctx.drawImage(ctx.canvas, 0, 0, sw, sh);
  const px = sctx.getImageData(0, 0, sw, sh).data;
  const r = rng(`paint:${seed}`);
  const unit = w / 1680;
  // keep the clean drawing: it goes back over the brushwork so edges stay crisp
  if (!keepCanvas) {
    keepCanvas = document.createElement("canvas");
  }
  keepCanvas.width = w;
  keepCanvas.height = h;
  keepCanvas.getContext("2d")?.drawImage(ctx.canvas, 0, 0);
  ctx.save();
  ctx.lineCap = "round";
  // broad marks first, then finer ones on top
  for (const [count, size, alpha] of [
    [1600, 30, 0.45],
    [5000, 14, 0.5],
    [9000, 6, 0.55],
  ] as const) {
    for (let i = 0; i < count; i += 1) {
      const x = r() * w;
      const y = r() * h;
      const at = (Math.min(sh - 1, Math.floor(y / 6)) * sw + Math.min(sw - 1, Math.floor(x / 6))) * 4;
      const lift = 0.9 + r() * 0.2;
      const red = Math.min(255, (px[at] ?? 0) * lift);
      const green = Math.min(255, (px[at + 1] ?? 0) * lift);
      const blue = Math.min(255, (px[at + 2] ?? 0) * (lift + 0.02));
      // marks lean with the hand: mostly down-strokes, a little slant
      const ang = Math.PI / 2 + (r() - 0.5) * 1.1;
      const len = size * unit * (0.8 + r() * 1.6);
      ctx.strokeStyle = `rgba(${red.toFixed(0)},${green.toFixed(0)},${blue.toFixed(0)},${alpha})`;
      ctx.lineWidth = size * unit * (0.5 + r() * 0.6);
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(ang) * len * 0.5, y - Math.sin(ang) * len * 0.5);
      ctx.lineTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 0.5;
  ctx.drawImage(keepCanvas, 0, 0);
  ctx.restore();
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
export const drawGlow = (ctx: Ctx2D, shot: Shot) => {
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
  ctx.globalAlpha = shot.location === "roses" || shot.location === "sky" ? 0.2 : 0.11;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(glowCanvas, 0, 0, width, height);
  // the light: warm from the upper left, cool in the far corner, colours kept clean
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = 1;
  const grade = ctx.createLinearGradient(0, 0, width * 0.4, height);
  grade.addColorStop(0, "rgba(255,232,200,0.3)");
  grade.addColorStop(0.5, "rgba(255,232,200,0)");
  grade.addColorStop(1, "rgba(70,50,150,0.28)");
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, width, height);
  // a little more contrast and colour than the flat fills have on their own
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "contrast(1.06) saturate(1.12)";
  ctx.drawImage(ctx.canvas, 0, 0);
  ctx.filter = "none";
  drawGrain(ctx, shot.index);
  ctx.restore();
};

let grainCanvas: HTMLCanvasElement | null = null;

/** Fine film grain, so flat colour never sits dead on the screen. */
const drawGrain = (ctx: Ctx2D, seed: number) => {
  const size = 256;
  if (!grainCanvas) {
    grainCanvas = document.createElement("canvas");
    grainCanvas.width = size;
    grainCanvas.height = size;
    const gctx = grainCanvas.getContext("2d");
    if (gctx) {
      const r = rng("grain");
      const img = gctx.createImageData(size, size);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 128 + (r() - 0.5) * 90;
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      gctx.putImageData(img, 0, 0);
    }
  }
  const pattern = ctx.createPattern(grainCanvas, "repeat");
  if (!pattern) {
    return;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, (seed * 37) % size, (seed * 91) % size);
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = pattern;
  ctx.fillRect(-size, -size, ctx.canvas.width + size * 2, ctx.canvas.height + size * 2);
  ctx.restore();
};

/**
 * A cast member's look as the finish prints it. In the cel finish the scene's
 * light is on it (light.ts): fills under the key's colour, shades under the
 * shade's, lines toward the scene's dark, so the GL body, the 2D head, the
 * hands and what they hold all agree with the set.
 */
/** A cast member's look in the finish, before any scene's light. */
const styledLookOf = (episode: Episode, id: string, flags: readonly string[] = []): Look => {
  const look = episode.cast[id]?.look ?? "extra";
  return styleLook(flaggedLook(LOOK_TABLE[look] ?? (LOOK_TABLE.extra as Look), flags));
};

const lookFor = (episode: Episode, id: string, flags: readonly string[] = []): Look => {
  const styled = styledLookOf(episode, id, flags);
  return scene ? sceneLook(styled, scene) : styled;
};

/** What the set does to the scene in a printed style: night under `dark`, a flash of red on a blow. */
/** How long an impact frame holds its red before the room's own colour comes back. */
const IMPACT_HOLD = 0.42;

const moodOf = (shot: Shot, localT: number): Mood => {
  if (shot.fx.includes("dark") || shot.location === "black") {
    return "night";
  }
  // red is a flash on the cut, not a new room: held for the whole shot it read as another place
  // ...and when someone is struck in the shot, the flash is on the blow
  const from = shot.subjects.some((s) => s.pose === "strike" && !s.pose2) ? SWING_AT : fxTime(shot, "impact");
  if (shot.fx.includes("impact") && localT >= from && localT < from + IMPACT_HOLD) {
    return "hot";
  }
  return shot.location === "coffin" ? "deep" : "day";
};

/**
 * Put a treated figure layer on the picture. Expects an identity transform.
 * (Figures used to be cut out of the tone behind them with a band of bare
 * paper; against the inked figures it read as a sticker's edge, so the ink
 * line alone parts a figure from the set.)
 */
const stamp = (ctx: Ctx2D, layer: HTMLCanvasElement) => {
  // (a manga page parts a figure from a dark set with a gap of bare paper, as an inker does)
  stampHalo(ctx, layer);
  ctx.drawImage(layer, 0, 0);
};

/** The crowd in a printed style: drawn on its own layer and inked like the cast, so mourners are people and not wallpaper. */
const drawCrowdLayer = (ctx: Ctx2D, shot: Shot, time: number) => {
  const layer = scratchFor(ctx);
  const lctx = layer.getContext("2d");
  if (!lctx) {
    return;
  }
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, layer.width, layer.height);
  const base = ctx.getTransform();
  // the back of the room is too far off for faces: one flat shape in the set's own ink
  lctx.setTransform(base);
  drawCrowd(lctx, shot, time, "back");
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = "source-atop";
  lctx.fillStyle = plateInk(moodOf(shot, time - shot.start));
  lctx.fillRect(0, 0, layer.width, layer.height);
  lctx.globalCompositeOperation = "source-over";
  // drawn at full strength: faded, the back row read as ghosts through which the set showed
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
  lctx.clearRect(0, 0, layer.width, layer.height);
  lctx.setTransform(base);
  drawCrowd(lctx, shot, time, "front");
  // the front row are people, running or not: frightened faces carry a stampede, dark lumps do not
  const running = shot.subjects.some((s) => s.id === "crowd" && s.pose === "reach");
  treatFigure(layer, time, moodOf(shot, time - shot.start));
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = "source-atop";
  lctx.fillStyle = plateWash(moodOf(shot, time - shot.start));
  lctx.fillRect(0, 0, layer.width, layer.height);
  lctx.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  stamp(ctx, layer);
  ctx.restore();
  if (running) {
    // streaks across the rush, each one sliding the way the crowd goes
    ctx.save();
    ctx.strokeStyle = paperColor();
    ctx.lineCap = "round";
    for (let i = 0; i < 9; i += 1) {
      const seed = `${shot.index}:streak:${i}`;
      const len = 260 + hash(seed) * 420;
      const y = 640 + hash(`${seed}y`) * 900;
      const x = ((hash(`${seed}x`) * (W + 900) - (time - shot.start) * (900 + hash(`${seed}v`) * 700)) % (W + 900)) + W;
      // thin, as pen strokes: a fat bar across a face reads as a redaction
      ctx.globalAlpha = 0.45 + hash(`${seed}a`) * 0.35;
      ctx.lineWidth = 2 + hash(`${seed}w`) * 3;
      ctx.beginPath();
      ctx.moveTo(((x % (W + 900)) + W + 900) % (W + 900) - 450, y);
      ctx.lineTo((((x % (W + 900)) + W + 900) % (W + 900)) - 450 + len, y);
      ctx.stroke();
    }
    ctx.restore();
  }
};

/** Someone behind doors left ajar stands a little to one side of the gap, so a head and one shoulder show. */
const peekOf = (shot: Shot, place: Placement) =>
  shot.fx.includes("ajar") && place.subject.flags.includes("silhouette") ? -place.u * 0.55 : 0;

/** Fingers curled round the edge of a door leaf: whoever is behind it is holding it. They let go when the figure ducks back. */
const drawGrip = (ctx: Ctx2D, shot: Shot, place: Placement, edge: number, localT: number) => {
  const ducks = (place.subject.moves ?? []).find((move) => move.verb === "cower");
  const turn = ducks ? (ducks.at ?? shot.duration * 0.5) : Number.POSITIVE_INFINITY;
  const held = 1 - clamp((localT - turn) / 0.18);
  if (held <= 0) {
    return;
  }
  const u = place.u;
  ctx.save();
  ctx.fillStyle = "#0a0614";
  for (let i = 0; i < 4; i += 1) {
    const y = place.y + u * (5.1 + i * 0.3);
    const reach = u * (0.5 - Math.abs(i - 1.2) * 0.07) * held;
    ctx.beginPath();
    ctx.roundRect(edge - u * 0.08, y, reach + u * 0.08, u * 0.22, u * 0.11);
    ctx.fill();
  }
  ctx.restore();
};

/**
 * Doors slammed from behind (`shut@t` with someone in `silhouette` in the gap): a hand on each leaf, flat at
 * chest height, the fingers wrapped round its meeting edge onto the face we see, riding the edge in as it swings
 * shut. They are gone once the leaves meet.
 */
/** The silhouette's arm as silhouette.ts draws it, in the man's heights: its shoulder's offset, its length, its widest throw. */
const PUSH_ARM = { out: 0.124, down: 0.185, len: 0.375, wide: 1.2 };

/**
 * A man in the gap of doors being shut (`shut@t`): how far his arms are thrown out to keep his hands on the leaves
 * as they swing in, and the height of his hands. Null while the leaves are still out of his reach, or have met.
 */
const pushReach = (place: Placement, gap: number, feet = place.y + place.u * 15.3) => {
  const h = place.u * 17.4;
  const k = (gap - PUSH_ARM.out * h) / (PUSH_ARM.len * h);
  if (gap < 2 || k > Math.sin(PUSH_ARM.wide)) {
    return null;
  }
  const a = Math.asin(clamp(k));
  const top = feet - h;
  return { spread: a / PUSH_ARM.wide, y: top + (PUSH_ARM.down + Math.cos(a) * PUSH_ARM.len) * h };
};

const drawPush = (ctx: Ctx2D, place: Placement, gap: number, centre = W / 2, feet = place.y + place.u * 15.3) => {
  const reach = pushReach(place, gap, feet);
  if (!reach) {
    return;
  }
  const u = place.u;
  ctx.save();
  ctx.fillStyle = "#0a0614";
  for (const side of [-1, 1]) {
    const edge = centre + side * gap;
    const y0 = reach.y - u * 0.9;
    // the heel of the palm in the gap, against the leaf's back
    ctx.beginPath();
    ctx.roundRect(side > 0 ? edge - u * 0.42 : edge - u * 0.06, y0 - u * 0.1, u * 0.48, u * 1.2, u * 0.2);
    ctx.fill();
    // four fingers over the edge, spread up the leaf, the longest in the middle
    for (let i = 0; i < 4; i += 1) {
      const y = y0 + u * i * 0.28;
      const reach = u * (0.62 - Math.abs(i - 1.3) * 0.1);
      ctx.beginPath();
      ctx.roundRect(side > 0 ? edge - u * 0.05 : edge - reach, y, reach + u * 0.05, u * 0.22, u * 0.11);
      ctx.fill();
    }
    // the thumb, lower, along the edge
    ctx.beginPath();
    ctx.roundRect(side > 0 ? edge - u * 0.02 : edge - u * 0.3, y0 + u * 1.25, u * 0.32, u * 0.2, u * 0.1);
    ctx.fill();
  }
  ctx.restore();
};

/**
 * In a 3D set, the doors being shut on someone standing behind them: where the leaves' meeting edges are seen at the
 * height of his hands, as the set draws them that instant (its leaves move in twentieths of their swing), and where
 * his feet are.
 */
const leafGap3d = (shot: Shot, f: FigureIn3d, w: World3d, localT: number) => {
  const leaves = w.world.stage.leaves;
  if (!leaves) {
    return null;
  }
  const open = Math.round(doorOpenAt(shot, localT) * 20) / 20;
  const angle = Math.acos(1 - 0.8 * open);
  const along = leaves.half - 0.01;
  const y = f.stood.feet[1] + 1.25;
  const edgeOf = (side: number) =>
    project(w.world.cam, [side * (leaves.half - along * Math.cos(angle)), y, leaves.z + along * Math.sin(angle)]);
  const a = edgeOf(-1);
  const b = edgeOf(1);
  if (!(a && b)) {
    return null;
  }
  // (his feet from his head and size: the floor point under him is held to the frame's edge when it is below it)
  return { centre: (a.x + b.x) / 2, gap: Math.abs(b.x - a.x) / 2, feet: f.place.y + f.place.u * 15.3 };
};

/** Ink streaks behind a body that is moving fast: where it has just been. */
const drawSpeed = (ctx: Ctx2D, place: Staged) => {
  const dir = Math.sign(place.vx);
  const reach = Math.min(Math.abs(place.vx) / 12, place.u * 2.4);
  ctx.save();
  ctx.strokeStyle = "rgba(27,18,32,0.6)";
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i += 1) {
    const k = hash(`sp${place.subject.id}${i}`);
    const y = place.y + place.u * (-0.7 + i * 1.15 + k * 0.5);
    const x = place.x - dir * place.u * (1.5 + k * 0.9);
    ctx.lineWidth = place.u * (0.035 + k * 0.04);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - dir * reach * (0.9 + k * 1.4), y);
    ctx.stroke();
  }
  ctx.restore();
};

/** How soft the plane that is not speaking goes in a two-shot staged in depth, in px of a 1080-wide frame. */
const FOCUS_PULL = 2.5;
/** A focus pull takes this many drawn frames (the cast is drawn on twos: 12 a second). */
const PULL_FRAMES = 6;

const depthPlaneOf = (shot: Shot, id: string | null) => {
  const subject = shot.subjects.find((s) => s.id === id);
  if (subject?.flags.includes("near")) {
    return "near";
  }
  return subject?.flags.includes("far") ? "far" : null;
};

/**
 * Focus in a two-shot staged in depth (`near` and `far`): on the plane whose
 * line it is, the other plane soft, pulled across over six drawn frames when
 * the talk passes from one plane to the other. Px of a 1080-wide frame.
 */
const pullOf = (shot: Shot, place: Placement, drawnT: number) => {
  const mine = depthPlaneOf(shot, place.subject.id);
  if (!(mine && shot.subjects.some((s) => depthPlaneOf(shot, s.id) !== null && depthPlaneOf(shot, s.id) !== mine))) {
    return 0;
  }
  const said = shot.lines.filter((l) => l.kind === "say" && depthPlaneOf(shot, l.speakerId) !== null).sort((a, b) => a.start - b.start);
  const first = said[0];
  if (!first) {
    return 0;
  }
  // the plane in focus: the last line begun, or the first to come; the pull began where that plane's run of lines did
  let focus = depthPlaneOf(shot, first.speakerId);
  let from = Number.NEGATIVE_INFINITY;
  for (const line of said) {
    if (line.start > drawnT) {
      break;
    }
    const plane = depthPlaneOf(shot, line.speakerId);
    if (plane !== focus) {
      focus = plane;
      from = line.start;
    }
  }
  const ramp = clamp(((drawnT - from) * 12) / PULL_FRAMES);
  return FOCUS_PULL * (mine === focus ? 1 - ramp : ramp);
};


/**
 * The key's direction across the picture, in canvas px (y down), one unit long: from the side the key comes
 * from more than from above, so a figure is parted left from right as the body's own shading parts it.
 */
const keyAcross = (key: V3) => {
  const x = key[0];
  const y = -key[1] * 0.6;
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
};

let edgeCanvas: HTMLCanvasElement | null = null;

/**
 * The band of a layer's shape along its edge on one side: every pixel of the shape whose neighbour `d` canvas
 * px away is outside it, in `color`, on a scratch canvas the layer's size. Past the frame's edge counts as
 * inside, so a figure cut by the frame gets no band along the cut.
 */
const edgeBand = (layer: HTMLCanvasElement, dx: number, dy: number, color: string) => {
  const { width: w, height: h } = layer;
  edgeCanvas = edgeCanvas ?? document.createElement("canvas");
  if (edgeCanvas.width !== w || edgeCanvas.height !== h) {
    edgeCanvas.width = w;
    edgeCanvas.height = h;
  }
  const e = edgeCanvas.getContext("2d");
  if (!e) {
    return null;
  }
  e.setTransform(1, 0, 0, 1, 0, 0);
  e.globalAlpha = 1;
  e.filter = "none";
  e.globalCompositeOperation = "source-over";
  e.clearRect(0, 0, w, h);
  e.drawImage(layer, 0, 0);
  e.globalCompositeOperation = "destination-out";
  e.drawImage(layer, -dx, -dy);
  // where the shifted copy comes from past the frame
  e.fillRect(dx > 0 ? w - dx : 0, 0, Math.abs(dx), h);
  e.fillRect(0, dy > 0 ? h - dy : 0, w, Math.abs(dy));
  e.globalCompositeOperation = "source-in";
  e.fillStyle = color;
  e.fillRect(0, 0, w, h);
  e.globalCompositeOperation = "source-over";
  return edgeCanvas;
};

/** Lay an edge band over the layer's own shape, softened by `soft` px, at `alpha`, inside the current clip. */
const layBand = (lctx: Ctx2D, band: HTMLCanvasElement | null, alpha: number, soft: number) => {
  if (!band) {
    return;
  }
  lctx.save();
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = "source-atop";
  lctx.globalAlpha = alpha;
  lctx.filter = soft > 0.3 ? `blur(${soft.toFixed(2)}px)` : "none";
  lctx.drawImage(band, 0, 0);
  lctx.restore();
};

/** A paint under the scene's key, as light.ts sceneLook lights the cast's own colours. */
const litBy = (color: string, k: Rgb01) => {
  const [r, g, b] = toRgb(color);
  return `rgb(${Math.round(r * k[0])},${Math.round(g * k[1])},${Math.round(b * k[2])})`;
};

/**
 * The whites a costume gives as literal colours (body3d/outfit.ts: shirt, collar, cuffs, buttons, crest, cream shoes)
 * and the shadow the collar lays on the shirt: in the scene's light as the look's own colours are, so at night a
 * white shirt is a night white and stays below the face.
 */
const LITERAL_WHITES = new Set(["#ffffff", "#f4f1ea", "#e8ecf6", "#e8e0cc", shadeOf("#ffffff")]);

const relightOf =
  (k: Rgb01) =>
  (p: Paint): Paint =>
    LITERAL_WHITES.has(p.fill) ? { fill: litBy(p.fill, k), shade: litBy(p.shade, k), ink: litBy(p.ink, k), id: p.id } : p;

/**
 * Hair seen from behind, in the colours the drawn head paints it (head.ts): black hair gets a blue-black lit tone on
 * the key's half, a near-black shade on the other, and a sheen it can be seen by; fair hair keeps its own. The same
 * from set to set, taking the scene's light only part way: a head seen past is the same head in every shot.
 */
const backHairOf = (look: Look, light: SceneLight) => {
  const k = partWayOf(light.keyMul, 0.3);
  return lum(look.hair) < 0.2
    ? { lit: litBy(BACK_HAIR.lit, k), shade: litBy(BACK_HAIR.shade, k), ring: litBy(BACK_HAIR.ring, k) }
    : { lit: look.hair, shade: look.hairShade, ring: mixColor(look.hair, look.hairLight, 0.6) };
};

/** Black hair from behind: its lit half, its shaded half, its sheen. */
const BACK_HAIR = { lit: "#3c405c", shade: "#20202e", ring: "#6e76a0" } as const;

/** A light's colour only `t` of the way from white. */
const partWayOf = (k: Rgb01, t: number): Rgb01 => [1 + (k[0] - 1) * t, 1 + (k[1] - 1) * t, 1 + (k[2] - 1) * t];

/**
 * The figure nearest the lens, out of the light and out of focus: its own colours, the scene's light on them only
 * part way, and dark cloth a deep navy, so its hair, its collar and its coat read apart and it is the same figure
 * in a white void, a hall in daylight and a street at night.
 */
const pastLookOf = (look: Look, light: SceneLight): Look => {
  const half: SceneLight = { ...light, keyMul: partWayOf(light.keyMul, 0.3), shadeMul: partWayOf(light.shadeMul, 0.5) };
  const lit = sceneLook(look, half);
  return lum(look.cloth) < 0.35 ? { ...lit, cloth: litBy(BACK_CLOTH.lit, half.keyMul), clothShade: litBy(BACK_CLOTH.shade, half.keyMul) } : lit;
};

/** Dark cloth seen past: a navy a step brighter than black hair, and its shade. */
const BACK_CLOTH = { lit: "#30385c", shade: "#1e2238" } as const;

type HeadOval = { x: number; y: number; rx: number; ry: number; roll: number };

/**
 * The back of a head in the scene's light (the cel finish): the hair in its lit tone where the face would be, the
 * side away from the key in its shade, a crescent following the head's own outline as the body's terminator
 * does, and a broken ring of light across the crown on the key's side. `h` is the head's oval in frame units,
 * at the layer's base transform. (A stand-in until the head draws its own back: turnhead.ts.)
 */
const drawBackOfHead = (lctx: Ctx2D, layer: HTMLCanvasElement, h: HeadOval, look: Look, light: SceneLight, pixel: number, collar: string | null) => {
  const paint = backHairOf(look, light);
  lctx.globalCompositeOperation = "source-atop";
  lctx.fillStyle = paint.lit;
  lctx.beginPath();
  lctx.ellipse(h.x, h.y, h.rx, h.ry, h.roll, 0, Math.PI * 2);
  lctx.fill();
  // the two tones part left from right, as the key's side does (from above, the crown is lit and the nape is not)
  const side = light.screenKey[0] < 0 ? -1 : 1;
  // the ring: a band of sheen over the crown, broken, the longer piece toward the light
  lctx.strokeStyle = paint.ring;
  lctx.lineCap = "round";
  lctx.lineWidth = h.rx * 0.1;
  lctx.globalAlpha = 1;
  for (const [from, to] of [
    [-0.15, 0.5],
    [0.66, 0.95],
  ] as const) {
    const a0 = -Math.PI / 2 + side * from;
    const a1 = -Math.PI / 2 + side * to;
    lctx.beginPath();
    lctx.ellipse(h.x, h.y - h.ry * 0.06, h.rx * 0.72, h.ry * 0.64, h.roll, Math.min(a0, a1), Math.max(a0, a1));
    lctx.stroke();
  }
  lctx.globalAlpha = 1;
  lctx.globalCompositeOperation = "source-over";
  // the shade: the shape's edge away from the light, as far in as a third of the head's width
  const reach = h.rx * 0.66 * pixel;
  lctx.save();
  lctx.beginPath();
  lctx.ellipse(h.x, h.y, h.rx * 1.7, h.ry * 1.45, h.roll, 0, Math.PI * 2);
  lctx.clip();
  layBand(lctx, edgeBand(layer, -side * reach, reach * 0.25, paint.shade), 1, 1.2 * pixel);
  lctx.restore();
  // the shirt's collar at the nape, white between the hair and the coat, over the shape only
  // (a band round the back of the neck, under the hair's edge, its ends going round to the front)
  if (collar) {
    lctx.globalCompositeOperation = "source-atop";
    lctx.strokeStyle = collar;
    lctx.lineCap = "butt";
    lctx.lineWidth = h.ry * 0.1;
    lctx.beginPath();
    lctx.ellipse(h.x, h.y + h.ry * 0.84, h.rx * 0.46, h.ry * 0.22, h.roll, Math.PI * 0.18, Math.PI * 0.82);
    lctx.stroke();
    lctx.globalCompositeOperation = "source-over";
  }
};

/**
 * A figure nearest the lens catches the key along its edge on the key's side: a rim in the key's colour round
 * the whole shape, wide enough to stay a rim once the foreground is out of focus, so a dark back reads as a head
 * and shoulders against the set.
 */
const rimOf = (lctx: Ctx2D, layer: HTMLCanvasElement, light: SceneLight, u: number, pixel: number) => {
  const d = keyAcross(light.screenKey);
  const w = u * 0.05 * pixel;
  const [r, g, b] = light.key.color.map((c) => Math.round(Math.min(1, c * 0.5 + 0.5) * 255));
  layBand(lctx, edgeBand(layer, d.x * w, d.y * w, `rgb(${r},${g},${b})`), 0.9, w * 0.15);
};

/**
 * The band of a layer's shape just inside its line on the side facing (nx, ny) (one unit long): every pixel at
 * least `inset` canvas px in from the edge that way and less than `inset + width`, in `color`, on the scratch
 * canvas edgeBand uses. The ink line stays dark; the light lands on the fill inside it.
 */
const insetBand = (layer: HTMLCanvasElement, nx: number, ny: number, inset: number, width: number, color: string) => {
  const band = edgeBand(layer, nx * (inset + width), ny * (inset + width), color);
  const e = band?.getContext("2d");
  if (!(band && e)) {
    return null;
  }
  // less the edge's own first `inset` px, then kept inside the shape
  e.globalCompositeOperation = "destination-in";
  e.drawImage(layer, -nx * inset, -ny * inset);
  e.drawImage(layer, 0, 0);
  e.globalCompositeOperation = "source-over";
  return band;
};

/** How much of the scene's lamp reaches a figure `d` px (of the wide shot) from it: all of it at the lamp, half at LAMP_HALF. */
const lampFalloff = (d: number) => 1 / (1 + (d / LAMP_HALF) ** 2);
const LAMP_HALF = 700;

/**
 * What the lamp does to a surface it falls on, channel by channel, at full strength: skin and a white shirt go warm
 * (red up, blue down), dark cloth stays dark, because a light multiplies what it falls on.
 */
const LAMP_TINT = [1.2, 1.03, 0.88] as const;
/** Its hot edge, just inside the line on the side facing it. */
const LAMP_EDGE = "rgb(255,222,175)";

let lampCanvas: HTMLCanvasElement | null = null;

/**
 * Multiply a layer's own colours by `tint` (each channel 0-2) where `f` is 1, falling to no change where it is 0, as
 * a light falling on what it lights: `f` is drawn by `paint` as a gradient on a scratch canvas (alpha 1 at full).
 */
const tintBy = (lctx: Ctx2D, layer: HTMLCanvasElement, tint: readonly [number, number, number], paint: (into: Ctx2D, color: (k: number) => string) => void) => {
  const { width: w, height: h } = layer;
  lampCanvas = lampCanvas ?? document.createElement("canvas");
  if (lampCanvas.width !== w || lampCanvas.height !== h) {
    lampCanvas.width = w;
    lampCanvas.height = h;
  }
  const t = lampCanvas.getContext("2d");
  if (!t) {
    return;
  }
  t.setTransform(1, 0, 0, 1, 0, 0);
  t.globalAlpha = 1;
  t.filter = "none";
  // the channels a light takes down: times 1 - f (1 - tint), as opaque colours, multiplied over the shape
  const down = tint.map((c) => Math.min(1, c));
  t.globalCompositeOperation = "copy";
  t.fillStyle = "#fff";
  t.fillRect(0, 0, w, h);
  t.globalCompositeOperation = "source-over";
  paint(t, (k) => `rgb(${down.map((c) => Math.round(255 * (1 - k * (1 - c)))).join(",")})`);
  t.globalCompositeOperation = "destination-in";
  t.drawImage(layer, 0, 0);
  lctx.globalCompositeOperation = "multiply";
  lctx.drawImage(lampCanvas, 0, 0);
  // the channels it puts up: the layer times f (tint - 1), added
  const up = tint.map((c) => Math.max(0, c - 1));
  if (up.some((c) => c > 0)) {
    t.globalCompositeOperation = "copy";
    t.drawImage(layer, 0, 0);
    t.globalCompositeOperation = "multiply";
    paint(t, (k) => `rgb(${up.map((c) => Math.round(255 * k * c)).join(",")})`);
    t.globalCompositeOperation = "destination-in";
    t.drawImage(layer, 0, 0);
    lctx.globalCompositeOperation = "lighter";
    lctx.drawImage(lampCanvas, 0, 0);
  }
  lctx.globalCompositeOperation = "source-over";
};

/**
 * A figure near the scene's lamp is lit by it: its own colours go warm, most on the side nearest the lamp and
 * less with distance, as the lamp's light falls off (a light multiplies: skin and a white shirt warm, dark cloth
 * stays dark), and a thin hot edge runs just inside the line on the side that faces it, added, as a light adds.
 * The key's rim (the 3D body's own) follows the key; this follows the lamp.
 */
const lampRimOf = (lctx: Ctx2D, layer: HTMLCanvasElement, place: Staged, pixel: number) => {
  if (!lampNow) {
    return;
  }
  const m = lctx.getTransform();
  const at = m.transformPoint(new DOMPoint(place.x, place.y + place.u * 3));
  const dx = lampNow.x - at.x / pixel;
  const dy = lampNow.y - at.y / pixel;
  const far = Math.hypot(dx, dy);
  const size = lampNow.size;
  const k = lampFalloff(far / size);
  if (k < 0.03 || far < 1) {
    return;
  }
  // in the layer's px, through the camera
  const unit = place.u * Math.hypot(m.a, m.b);
  const lx = lampNow.x * pixel;
  const ly = lampNow.y * pixel;
  lctx.save();
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  // the light on the figure's own colours, falling off round the lamp
  const R = LAMP_HALF * 5 * size * pixel;
  tintBy(lctx, layer, LAMP_TINT, (into, color) => {
    const g = into.createRadialGradient(lx, ly, 0, lx, ly, R);
    for (const t of [0, 0.04, 0.08, 0.12, 0.17, 0.23, 0.3, 0.4, 0.55, 0.75, 1]) {
      g.addColorStop(t, color(lampFalloff((t * R) / pixel / size) * (1 - t)));
    }
    into.fillStyle = g;
    into.fillRect(0, 0, layer.width, layer.height);
  });
  // the hot edge, inside the line, on the side facing the lamp; in a 3D set as strong as the lamp is near the figure
  // in the world (a lantern a step away from him lights an edge however far off a long lens puts it in the frame)
  const stood = lampNow.at3 ? world3d?.byPlace.get(place)?.stood : undefined;
  const near3 = stood && lampNow.at3 ? Math.hypot(lampNow.at3[0] - stood.feet[0], lampNow.at3[1] - stood.feet[1] - stood.tall, lampNow.at3[2] - stood.feet[2]) : null;
  const band = insetBand(layer, dx / far, dy / far, unit * 0.045, near3 === null ? Math.max(1.5, unit * 0.02) : Math.max(2, unit * 0.03), LAMP_EDGE);
  if (band) {
    lctx.globalCompositeOperation = "lighter";
    // (a tighter fall than the warmth's: an edge catches the lamp only near it)
    lctx.globalAlpha = near3 === null ? Math.min(1, 1.2 / (1 + (far / size / 350) ** 2)) : Math.min(LAMP_EDGE_MOST, 1.5 / (1 + (near3 / LAMP_EDGE_REACH) ** 2));
    lctx.drawImage(band, 0, 0);
  }
  lctx.restore();
};

/** The warm lamp of a 3D set nearest the figure in focus, within a few metres, where the lens sees it. */
const nearLampOf = (practicals: readonly { pos: readonly number[]; color: readonly number[] }[], world: ShotWorld) => {
  const f = world.figures.find((g) => !g.place.subject.flags.includes("fg")) ?? world.figures[0];
  if (!f) {
    return null;
  }
  const head: [number, number, number] = [f.stood.feet[0], f.stood.feet[1] + f.stood.tall, f.stood.feet[2]];
  let best: { pos: readonly number[]; d: number } | null = null;
  for (const p of practicals) {
    const [r = 0, , b = 0] = p.color;
    if (r <= b * 1.15) {
      continue;
    }
    const d = Math.hypot((p.pos[0] ?? 0) - head[0], (p.pos[1] ?? 0) - head[1], (p.pos[2] ?? 0) - head[2]);
    if (d < NEAR_LAMP && (!best || d < best.d)) {
      best = { pos: p.pos, d };
    }
  }
  if (!best) {
    return null;
  }
  const at3: Pt3 = [best.pos[0] ?? 0, best.pos[1] ?? 0, best.pos[2] ?? 0];
  return lampSeen(world, at3);
};

/** A lamp in the world, where the lens sees it (null behind the lens). */
const lampSeen = (world: ShotWorld, at3: Pt3) => {
  const seen = project(world.cam, at3);
  return seen ? { x: seen.x, y: seen.y, at3 } : null;
};

/** A lamp's edge in a 3D set: at most this strong, and half that this far from the figure's head (m). */
const LAMP_EDGE_MOST = 0.6;
const LAMP_EDGE_REACH = 2.2;

/** How near a set's lamp must be to a figure to put its edge on it (m). */
const NEAR_LAMP = 7;

/** A blade made legendary gives off light: its own shape, blurred tight and wide, into the light layer the photography blooms. */
const drawBladeLight = (glow: Ctx2D, layer: HTMLCanvasElement, pixel: number) => {
  glow.save();
  glow.setTransform(1, 0, 0, 1, 0, 0);
  glow.globalCompositeOperation = "lighter";
  for (const [r, a] of [
    [6, 0.75],
    [20, 0.55],
  ] as const) {
    glow.filter = `blur(${(r * pixel).toFixed(2)}px)`;
    glow.globalAlpha = a;
    glow.drawImage(layer, 0, 0);
  }
  glow.restore();
};

/** A legendary blade's light on the cast and the rain: how far it reaches (frame px), where it has fallen to half, its strength at the blade. */
const BLADE_REACH = 300;
const BLADE_HALF = 150;
const BLADE_PEAK = 0.35;
/** Its colour, a cool white. */
const BLADE_COOL = [225, 235, 255] as const;
/** The grid the light is worked out on, in canvas px. */
const BLADE_STEP = 8;

/**
 * A blade's light as worked out on the grid: how much reaches each cell (0-1), the way to the blade from it, the
 * box it reaches over (canvas px), and the same light as a small map whose alpha is how much reaches (for the rain).
 */
type BladeHalo = {
  step: number;
  gw: number;
  light: Float32Array;
  tx: Float32Array;
  ty: Float32Array;
  box: readonly [number, number, number, number];
  map: HTMLCanvasElement;
};

/** The blade light of the frame being drawn, for the rain that falls through it (drawFrame). */
let bladeHalo: BladeHalo | null = null;
let bladeMap: HTMLCanvasElement | null = null;

let bladeCells: HTMLCanvasElement | null = null;
let bladeWork: HTMLCanvasElement | null = null;

/** Where the blade is in what the hands hold: the cells that come out bright and solid (not its gold or its grip). */
const bladeCellsOf = (layer: HTMLCanvasElement, s: number) => {
  const gw = Math.ceil(layer.width / s);
  const gh = Math.ceil(layer.height / s);
  bladeCells = bladeCells ?? document.createElement("canvas");
  bladeCells.width = gw;
  bladeCells.height = gh;
  const c = bladeCells.getContext("2d", { willReadFrequently: true });
  const xs: number[] = [];
  const ys: number[] = [];
  if (!c) {
    return { xs, ys };
  }
  // the layer filtered down to the grid, and read back there (a cell's colour is its pixels' mean)
  c.drawImage(layer, 0, 0, gw * s, gh * s, 0, 0, gw, gh);
  const data = c.getImageData(0, 0, gw, gh).data;
  for (let o = 0; o < gw * gh; o += 1) {
    const i = o * 4;
    if ((data[i + 3] ?? 0) > 160 && Math.min(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0) > 200) {
      xs.push(o % gw);
      ys.push(Math.floor(o / gw));
    }
  }
  return { xs, ys };
};

/** The light a blade drawn on `layer` gives off: 1/(1 + (d/half)²) from its nearest point, to nothing at the reach. */
const bladeHaloOf = (layer: HTMLCanvasElement, framePx: number): BladeHalo | null => {
  const s = BLADE_STEP;
  const { xs, ys } = bladeCellsOf(layer, s);
  if (xs.length === 0) {
    return null;
  }
  const gw = Math.ceil(layer.width / s);
  const gh = Math.ceil(layer.height / s);
  const reach = (BLADE_REACH * framePx) / s;
  const half = (BLADE_HALF * framePx) / s;
  const tail = 1 / (1 + (reach / half) ** 2);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - reach));
  const x1 = Math.min(gw - 1, Math.ceil(Math.max(...xs) + reach));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) - reach));
  const y1 = Math.min(gh - 1, Math.ceil(Math.max(...ys) + reach));
  const light = new Float32Array(gw * gh);
  const tx = new Float32Array(gw * gh);
  const ty = new Float32Array(gw * gh);
  for (let gy = y0; gy <= y1; gy += 1) {
    for (let gx = x0; gx <= x1; gx += 1) {
      let best = Number.POSITIVE_INFINITY;
      let bx = 0;
      let by = 0;
      for (const [k, x] of xs.entries()) {
        const dx = x - gx;
        const dy = (ys[k] ?? 0) - gy;
        const d2 = dx * dx + dy * dy;
        if (d2 < best) {
          best = d2;
          bx = dx;
          by = dy;
        }
      }
      const d = Math.sqrt(best);
      if (d >= reach) {
        continue;
      }
      const o = gy * gw + gx;
      light[o] = (1 / (1 + (d / half) ** 2) - tail) / (1 - tail);
      if (d > 0) {
        tx[o] = bx / d;
        ty[o] = by / d;
      }
    }
  }
  bladeMap = bladeMap ?? document.createElement("canvas");
  bladeMap.width = gw;
  bladeMap.height = gh;
  const mctx = bladeMap.getContext("2d");
  if (!mctx) {
    return null;
  }
  const img = mctx.createImageData(gw, gh);
  for (const [o, v] of light.entries()) {
    img.data[o * 4] = 255;
    img.data[o * 4 + 1] = 255;
    img.data[o * 4 + 2] = 255;
    img.data[o * 4 + 3] = Math.round(v * 255);
  }
  mctx.putImageData(img, 0, 0);
  const box = [x0 * s, y0 * s, Math.min(layer.width, (x1 + 1) * s), Math.min(layer.height, (y1 + 1) * s)] as const;
  return { step: s, gw, light, tx, ty, box, map: bladeMap };
};

/** How much of the blade's light reaches canvas point (x, y): the grid's, read between its cells. */
const bladeLightAt = (h: BladeHalo, x: number, y: number) => {
  const gx = Math.max(0, x / h.step - 0.5);
  const gy = Math.max(0, y / h.step - 0.5);
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const at = (cx: number, cy: number) => h.light[cy * h.gw + Math.min(h.gw - 1, cx)] ?? 0;
  const top = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx;
  const bottom = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + bottom * fy;
};

/**
 * The blade lights what stands near it: a cool white screened over the figures' pixels as its light falls off, and a
 * rim just inside the line on each edge that faces it. `unit` is the holder's head unit in canvas px.
 */
const lightByBlade = (dest: Ctx2D, h: BladeHalo, unit: number) => {
  const [bx0, by0, bx1, by1] = h.box;
  const w = bx1 - bx0;
  const ht = by1 - by0;
  if (w <= 0 || ht <= 0) {
    return;
  }
  // worked on a copy of the box, so the plane itself is never read back
  bladeWork = bladeWork ?? document.createElement("canvas");
  bladeWork.width = w;
  bladeWork.height = ht;
  const work = bladeWork.getContext("2d", { willReadFrequently: true });
  if (!work) {
    return;
  }
  work.drawImage(dest.canvas, bx0, by0, w, ht, 0, 0, w, ht);
  const img = work.getImageData(0, 0, w, ht);
  const d = img.data;
  const alphaAt = (x: number, y: number) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    return ix < 0 || iy < 0 || ix >= w || iy >= ht ? 0 : (d[(iy * w + ix) * 4 + 3] ?? 0);
  };
  const inset = unit * 0.045;
  const band = Math.max(1.5, unit * 0.025);
  for (let y = 0; y < ht; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if ((d[i + 3] ?? 0) === 0) {
        continue;
      }
      const f = bladeLightAt(h, bx0 + x, by0 + y);
      if (f <= 0) {
        continue;
      }
      const k = f * BLADE_PEAK;
      const o = Math.floor((by0 + y) / h.step) * h.gw + Math.floor((bx0 + x) / h.step);
      const ux = h.tx[o] ?? 0;
      const uy = h.ty[o] ?? 0;
      // on the edge facing the blade, inside the line: inside `inset` toward it, outside `inset + band`
      const rim = (ux !== 0 || uy !== 0) && alphaAt(x + ux * inset, y + uy * inset) > 128 && alphaAt(x + ux * (inset + band), y + uy * (inset + band)) < 128 ? Math.min(1, f * 1.6) : 0;
      for (const [c, cool] of BLADE_COOL.entries()) {
        const v = 255 - (255 - (d[i + c] ?? 0)) * (1 - (k * cool) / 255);
        d[i + c] = v + (cool - v) * rim;
      }
    }
  }
  work.putImageData(img, 0, 0);
  dest.save();
  dest.setTransform(1, 0, 0, 1, 0, 0);
  dest.beginPath();
  dest.rect(bx0, by0, w, ht);
  dest.clip();
  dest.globalCompositeOperation = "copy";
  dest.drawImage(bladeWork, bx0, by0);
  dest.restore();
};

// ---------------------------------------------------------------- figures in a 3D set

/** How long a shadow on a 3D set's floor may be, from the feet (m): a low sun or a near lamp would throw it across the set. */
const SHADOW_REACH = 3;
/** What of a figure the set hides: whatever of the set is this much nearer the lens than the figure (m). */
const OCCLUDE_MARGIN = 0.45;
/** A set's distance at or under this (m) is no set at all: the depth's clear value, where nothing was drawn. */
const NO_SET = 0.02;
/** ... and of a shape seen through the doors, which stands close behind the leaves: they hide it once they are shut. */
const OCCLUDE_DOORWAY = 0.18;

const addV = (a: readonly number[], b: readonly number[]): [number, number, number] => [(a[0] ?? 0) + (b[0] ?? 0), (a[1] ?? 0) + (b[1] ?? 0), (a[2] ?? 0) + (b[2] ?? 0)];

/**
 * A figure's floor shadows in a 3D set: its shape stood up as a card on its feet and laid down on the floor away
 * from the light that throws it (the set's sun or moon, or the scene's lamp, a point, so the shadow runs out from
 * under it), through the lens; the dark under each foot; on a glossy floor, its reflection.
 */
const shadowIn3d = (planes: CastPlanes, layer: HTMLCanvasElement, place: Staged, f: FigureIn3d, w: World3d, light: SceneLight, pixel: number) => {
  const scale = planes.shade.canvas.width / layer.width;
  const ground = groundOf(layer);
  if (ground) {
    contactShadow(planes.shade, ground, place.u * pixel, scale, 1);
    planes.used.shade = true;
    // and where the feet meet the floor the floor sees no light at all: a dark over the set itself, not only the
    // scene's shade colour (which is little darker than a dark carpet), deeper the darker the floor, so it reads on
    // red carpet as on pale stone
    const floorLit = floorLitAt(set3dCanvas, f, place.u);
    contactShadow(planes.under, ground, place.u * pixel * CONTACT_SPREAD, planes.under.canvas.width / layer.width, CONTACT_DARK + CONTACT_DARKER * (1 - floorLit));
    // (in the cel finish each sole also stands on a hard dark of its own, the set's shade under the shoe: the figure
    // stands on the floor and does not hover over a soft blob)
    if (styleNow() === "cel" && stagingOn() && !place.subject.flags.some((x) => SAT_FLAGS.has(x))) {
      contactShadow(planes.under, ground, place.u * pixel, planes.under.canvas.width / layer.width, SOLE_DARK + SOLE_DARKER * (1 - floorLit), true);
    }
    planes.used.under = true;
    if (light.reflect) {
      reflection(planes.under, layer, ground, light.reflect, pixel);
      planes.used.under = true;
    }
  }
  if (w.strength <= 0.02) {
    return;
  }
  const feet = f.stood.feet;
  const tall = f.stood.tall + HEAD_R;
  // where the top of the figure falls on the floor, as an offset from the feet
  let off: V3 | null = null;
  if (w.lamp) {
    const dx = feet[0] - w.lamp[0];
    const dz = feet[2] - w.lamp[2];
    const above = w.lamp[1] - feet[1];
    const k = above > tall + 0.05 ? tall / (above - tall) : 10;
    off = [dx * k, 0, dz * k];
  } else if (w.sun && w.sun[1] > 0.05) {
    off = [(-w.sun[0] / w.sun[1]) * tall, 0, (-w.sun[2] / w.sun[1]) * tall];
  }
  if (!off) {
    return;
  }
  const reach = Math.hypot(off[0], off[2]);
  if (reach > SHADOW_REACH) {
    off = [(off[0] * SHADOW_REACH) / reach, 0, (off[2] * SHADOW_REACH) / reach];
  }
  // (thrown toward the lens it must stay in front of it)
  let tip = project(w.world.cam, addV(feet, off));
  for (let i = 0; i < 4 && (!tip || tip.depth < 0.6); i += 1) {
    off = [off[0] * 0.5, 0, off[2] * 0.5];
    tip = project(w.world.cam, addV(feet, off));
  }
  if (!tip || tip.depth < 0.6) {
    return;
  }
  const at = (p: { x: number; y: number }) => ({ x: p.x * pixel, y: p.y * pixel });
  castShadowOnFloor(planes.shade, layer, [at(f.floor), at(f.aside), at(f.top)], [at(f.floor), at(f.aside), at(tip)], scale, w.strength);
  planes.used.shade = true;
};

/** Under each standing sole, in the cel finish: this dark on white (alpha), and this much darker on black. */
const SOLE_DARK = 0.55;
const SOLE_DARKER = 0.3;
/** Sitting, kneeling or lying, nothing stands on a sole. */
const SAT_FLAGS = new Set(["floor", "seat", "kerb", "kneeling", "seiza", "lying"]);

/** The dark where a 3D figure's feet meet the floor: this much wider than the shade's, and this dark on white (alpha) ... */
const CONTACT_SPREAD = 2.6;
const CONTACT_DARK = 0.35;
/** ... and this much darker on black. */
const CONTACT_DARKER = 0.3;

/** How light a 3D set's floor is (0-1) either side of a figure's feet, where the lens sees it. */
const floorLitAt = (set: HTMLCanvasElement | null, f: FigureIn3d, u: number) => {
  const tone = floorToneOf(set, [f.floor, { x: f.floor.x - u * 1.2, y: f.floor.y }, { x: f.floor.x + u * 1.2, y: f.floor.y }]);
  return tone ? (tone[0] * 0.2126 + tone[1] * 0.7152 + tone[2] * 0.0722) / 255 : 0.5;
};

/** Hide what of a figure the set stands in front of (a door's leaf, a pillar): from the set's distance, pixel by pixel. */
const occlude = (layer: HTMLCanvasElement, f: FigureIn3d, depth: NonNullable<World3d["depth"]>, pixel: number, margin: number, drawnX = f.place.x) => {
  const cw = layer.width;
  const ch = layer.height;
  const kx = depth.width / cw;
  const ky = depth.height / ch;
  const u = f.place.u * pixel;
  // (a shape drawn away from where the figure stands, a man in the gap of the doors he shuts, is looked over there too)
  const x0 = Math.max(0, Math.floor(Math.min(f.place.x, drawnX) * pixel - 6 * u));
  const x1 = Math.min(cw, Math.ceil(Math.max(f.place.x, drawnX) * pixel + 6 * u));
  const y0 = Math.max(0, Math.floor(f.top.y * pixel - 2 * u));
  const y1 = Math.min(ch, Math.ceil(f.floor.y * pixel + 1.5 * u));
  if (x1 <= x0 || y1 <= y0) {
    return;
  }
  const topY = f.top.y * pixel;
  const footY = f.floor.y * pixel;
  // the figure is a card standing on its feet: how far off each row of it is
  const nearest = (y: number) => f.depthTop + (f.depthFeet - f.depthTop) * clamp((y - topY) / Math.max(1, footY - topY)) - margin;
  // (a pixel the set drew nothing into, a hairline crack where a wall meets the floor, reads 0: nothing is there)
  const setAt = (x: number, y: number) => {
    const d = depth.data[Math.min(depth.height - 1, Math.floor(y * ky)) * depth.width + Math.min(depth.width - 1, Math.floor(x * kx))] ?? 1e9;
    return d > NO_SET ? d : 1e9;
  };
  let any = false;
  for (let y = y0; y < y1 && !any; y += 4) {
    const lim = nearest(y);
    for (let x = x0; x < x1; x += 4) {
      if (setAt(x, y) < lim) {
        any = true;
        break;
      }
    }
  }
  if (!any) {
    return;
  }
  const lctx = layer.getContext("2d");
  if (!lctx) {
    return;
  }
  const img = lctx.getImageData(x0, y0, x1 - x0, y1 - y0);
  const d = img.data;
  const iw = x1 - x0;
  for (let y = y0; y < y1; y += 1) {
    const lim = nearest(y);
    const row = (y - y0) * iw;
    for (let x = x0; x < x1; x += 1) {
      const i = (row + x - x0) * 4 + 3;
      if ((d[i] ?? 0) > 0 && setAt(x, y) < lim) {
        d[i] = 0;
      }
    }
  }
  lctx.putImageData(img, x0, y0);
};

/**
 * A look's light round its body (the goddess's), standing in the room: drawn alone in the figure's own scratch
 * layer, in the transform the figure will be drawn in, cut where the set stands in front of it, and laid on the
 * plane under the whole cast, so it lights the air behind everyone and veils no one.
 */
const glowUnder = (
  planes: CastPlanes,
  lctx: Ctx2D,
  layer: HTMLCanvasElement,
  place: Staged,
  look: Look,
  f: FigureIn3d,
  w: World3d,
  pixel: number,
  time: number
) => {
  const t = lctx.getTransform();
  drawCharacter(lctx, place, look, { time, talking: false, spec: place.act.spec, silhouette: false, seed: place.subject.id, glow: "only" });
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  if (w.depth) {
    occlude(layer, f, w.depth, pixel, OCCLUDE_MARGIN);
  }
  planes.under.save();
  planes.under.setTransform(1, 0, 0, 1, 0, 0);
  planes.under.drawImage(layer, 0, 0);
  planes.under.restore();
  planes.used.under = true;
  lctx.clearRect(0, 0, layer.width, layer.height);
  lctx.setTransform(t);
};

/** A kerbstone's own grey, before the scene lights it. */
const STONE = "#99969b";
/** In a 3D set, a kerb's grey: the set's own stones are darker than the drawn street's, so its kerb is too. */
const STONE_3D = "#6c686e";

let stoneGrain: HTMLCanvasElement | null = null;

/** A stone's grain, the same every time: soft darker blotches and a few pale flecks, tileable enough for a kerb. */
const stoneGrainOf = () => {
  if (stoneGrain) {
    return stoneGrain;
  }
  stoneGrain = document.createElement("canvas");
  stoneGrain.width = 256;
  stoneGrain.height = 256;
  const g = stoneGrain.getContext("2d");
  if (!g) {
    return stoneGrain;
  }
  const r = rng(hash("kerb-grain"));
  for (let i = 0; i < 90; i += 1) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 6 + r() * 22;
    const dark = r() < 0.75;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, dark ? `rgba(0,0,0,${(0.1 + r() * 0.14).toFixed(3)})` : `rgba(255,255,255,${(0.05 + r() * 0.06).toFixed(3)})`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return stoneGrain;
};

let seatCanvas: HTMLCanvasElement | null = null;

type Pt3 = [number, number, number];

/** The set's floor colour about these points of the frame (frame px): the mean of a small patch round each. */
const floorToneOf = (set: HTMLCanvasElement | null, at: ({ x: number; y: number } | null)[]): [number, number, number] | null => {
  const sctx = set?.getContext("2d");
  if (!(set && sctx)) {
    return null;
  }
  const k = set.width / W;
  const sum = [0, 0, 0];
  let n = 0;
  for (const p of at) {
    if (!p) {
      continue;
    }
    const x = Math.round(p.x * k) - 4;
    const y = Math.round(p.y * k) - 4;
    if (x < 0 || y < 0 || x + 9 > set.width || y + 9 > set.height) {
      continue;
    }
    const d = sctx.getImageData(x, y, 9, 9).data;
    for (let i = 0; i < d.length; i += 4) {
      sum[0] += d[i] ?? 0;
      sum[1] += d[i + 1] ?? 0;
      sum[2] += d[i + 2] ?? 0;
      n += 1;
    }
  }
  return n > 0 ? [(sum[0] ?? 0) / n, (sum[1] ?? 0) / n, (sum[2] ?? 0) / n] : null;
};

/**
 * The scene's kerb in a 3D set, a block of the set's stone through the lens: its top in the light, the faces turned
 * from the lamp in the shade, grained, damp toward the road, a worn pale edge along its top, its outline inked; on
 * the floor round its foot a soft dark. It stays where its sitter left it.
 */
const drawKerb3d = (under: Ctx2D, shade: Ctx2D, w: World3d, kerb: Kerb, light: SceneLight, set: HTMLCanvasElement | null) => {
  const cam = w.world.cam;
  const { centre: c, forward: f, across: a, half, height } = kerb;
  const corner = (sa: number, sf: number, up: number): Pt3 => [
    c[0] + a[0] * sa * half[0] + f[0] * sf * half[1],
    c[1] + up * height,
    c[2] + a[2] * sa * half[0] + f[2] * sf * half[1],
  ];
  const signs: [number, number, number][] = [
    [-1, -1, 0],
    [1, -1, 0],
    [1, 1, 0],
    [-1, 1, 0],
    [-1, -1, 1],
    [1, -1, 1],
    [1, 1, 1],
    [-1, 1, 1],
  ];
  const world = signs.map(([sa, sf, up]) => corner(sa, sf, up));
  const seen: { x: number; y: number; depth: number }[] = [];
  for (const p of world) {
    const q = project(cam, p);
    if (!q || q.depth < 0.2) {
      return;
    }
    seen.push(q);
  }
  const P = (i: number) => seen[i] ?? { x: 0, y: 0, depth: 1 };
  const W3 = (i: number) => world[i] ?? c;
  const dot3 = (u: readonly number[], v: readonly number[]) => (u[0] ?? 0) * (v[0] ?? 0) + (u[1] ?? 0) * (v[1] ?? 0) + (u[2] ?? 0) * (v[2] ?? 0);
  // its faces: the corners round each, its outward normal
  const faces: { idx: number[]; n: Pt3; top: boolean }[] = [
    { idx: [4, 5, 6, 7], n: [0, 1, 0], top: true },
    { idx: [3, 2, 6, 7], n: [f[0], 0, f[2]], top: false },
    { idx: [0, 1, 5, 4], n: [-f[0], 0, -f[2]], top: false },
    { idx: [1, 2, 6, 5], n: [a[0], 0, a[2]], top: false },
    { idx: [0, 3, 7, 4], n: [-a[0], 0, -a[2]], top: false },
  ];
  const near = Math.min(...seen.map((q) => q.depth));
  const size = (HEAD_R * focalOf(cam)) / Math.max(0.3, near);
  const lampAt = w.lamp ?? null;
  const toLight = (p: Pt3): Pt3 => {
    const d: Pt3 = lampAt ? [lampAt[0] - p[0], lampAt[1] - p[1], lampAt[2] - p[2]] : w.sun ? [w.sun[0], w.sun[1], w.sun[2]] : [0, 1, 0];
    const l = Math.hypot(d[0], d[1], d[2]) || 1;
    return [d[0] / l, d[1] / l, d[2] / l];
  };
  const lum = (k: Rgb01) => k[0] * 0.2126 + k[1] * 0.7152 + k[2] * 0.0722;
  const stoneShade = light.shadeMul.map((v) => v * 0.7 + 0.3 * lum(light.shadeMul)) as unknown as Rgb01;
  // the stone is the road's stone: its colour as the set paints the floor round it, part way
  const road = floorToneOf(set, [corner(-1.7, 0, 0), corner(1.7, 0, 0), corner(0, 2.2, 0), corner(-1.2, 1.8, 0), corner(1.2, 1.8, 0)].map((p) => project(cam, p)));
  const tone = (k: Rgb01, gain: number) => {
    const [r, g, b] = toRgb(litBy(STONE_3D, k));
    const mixIn = (v: number, i: number) => Math.round(Math.min(255, (road ? v * 0.4 + (road[i] ?? v) * 0.6 * gain : v)));
    return `rgb(${mixIn(r, 0)},${mixIn(g, 1)},${mixIn(b, 2)})`;
  };
  const ink = `rgb(${light.lineTint.map((v) => Math.round(Math.min(1, v) * 150)).join(",")})`;
  const path = (ctx: Ctx2D, idx: number[]) => {
    ctx.beginPath();
    for (const [k, i] of idx.entries()) {
      if (k === 0) {
        ctx.moveTo(P(i).x, P(i).y);
      } else {
        ctx.lineTo(P(i).x, P(i).y);
      }
    }
    ctx.closePath();
  };
  // the floor round its foot: dark at the stone, gone a hand off
  const foot = [
    [-1.08, -1.25],
    [1.08, -1.25],
    [1.08, 1.25],
    [-1.08, 1.25],
  ].map(([sa, sf]) => project(cam, corner(sa ?? 0, sf ?? 0, 0)));
  if (foot.every(Boolean)) {
    shade.save();
    shade.filter = `blur(${Math.max(1.5, size * 0.06).toFixed(1)}px)`;
    shade.fillStyle = "rgba(0,0,0,0.7)";
    shade.beginPath();
    for (const [k, p] of foot.entries()) {
      const q = p ?? { x: 0, y: 0 };
      if (k === 0) {
        shade.moveTo(q.x, q.y);
      } else {
        shade.lineTo(q.x, q.y);
      }
    }
    shade.closePath();
    shade.fill();
    shade.restore();
  }
  const grain = under.createPattern(stoneGrainOf(), "repeat");
  if (grain) {
    grain.setTransform(new DOMMatrix().scaleSelf(Math.max(0.4, size / 8)));
  }
  under.save();
  under.lineJoin = "round";
  under.lineCap = "round";
  const shown: number[][] = [];
  for (const face of faces) {
    const sum = face.idx.reduce<Pt3>((m, i) => addV(m, W3(i)), [0, 0, 0]);
    const mid: Pt3 = [sum[0] / face.idx.length, sum[1] / face.idx.length, sum[2] / face.idx.length];
    const toLens = [cam.pos[0] - mid[0], cam.pos[1] - mid[1], cam.pos[2] - mid[2]];
    if (dot3(face.n, toLens) <= 0) {
      continue;
    }
    shown.push(face.idx);
    // lit as the set lights it: the top by the key, a face toward the lamp part way, the rest in the shade
    const lit = face.top ? 1 : clamp(dot3(face.n, toLight(mid)) * 1.4, 0, 0.8);
    const k = light.keyMul.map((v, i) => (stoneShade[i] ?? 0) + (v - (stoneShade[i] ?? 0)) * lit) as unknown as Rgb01;
    path(under, face.idx);
    under.fillStyle = tone(k, face.top ? 1.3 : 0.75 + lit * 0.4);
    under.fill();
    under.save();
    under.clip();
    if (grain) {
      under.globalAlpha = 1;
      under.fillStyle = grain;
      under.fill();
      under.fill();
    }
    if (!face.top) {
      // damp from the road up its faces
      const y0 = Math.min(P(face.idx[2] ?? 0).y, P(face.idx[3] ?? 0).y);
      const y1 = Math.max(P(face.idx[0] ?? 0).y, P(face.idx[1] ?? 0).y);
      const damp = under.createLinearGradient(0, y0, 0, y1);
      damp.addColorStop(0, "rgba(10,12,24,0)");
      damp.addColorStop(1, "rgba(10,12,24,0.5)");
      under.fillStyle = damp;
      under.fill();
    }
    under.restore();
  }
  // a worn pale edge where the top meets each face the lens sees
  under.strokeStyle = litBy("#b8b4b8", light.keyMul);
  under.lineWidth = Math.max(1, size * 0.05);
  const topEdges: [number, number][] = [
    [7, 6],
    [4, 5],
    [5, 6],
    [4, 7],
  ];
  const faceOfEdge: Record<string, number[] | undefined> = {
    "7,6": faces[1]?.idx,
    "4,5": faces[2]?.idx,
    "5,6": faces[3]?.idx,
    "4,7": faces[4]?.idx,
  };
  for (const [i, j] of topEdges) {
    if (!shown.includes(faceOfEdge[`${i},${j}`] ?? [])) {
      continue;
    }
    under.beginPath();
    under.moveTo(P(i).x, P(i).y);
    under.lineTo(P(j).x, P(j).y);
    under.stroke();
  }
  // two stones, butted: the joint across the top and down the faces the lens sees
  const joint = 0.18;
  const jointPts: [number, number][] = [];
  for (const [sf, up] of [
    [-1, 0],
    [-1, 1],
    [1, 1],
    [1, 0],
  ] as const) {
    const q = project(cam, corner(joint, sf, up));
    if (q) {
      jointPts.push([q.x, q.y]);
    }
  }
  if (jointPts.length === 4) {
    under.save();
    for (const idx of shown) {
      path(under, idx);
    }
    under.clip();
    under.strokeStyle = ink;
    under.globalAlpha = 0.7;
    under.lineWidth = Math.max(1, size * 0.03);
    under.beginPath();
    for (const [k, [x, y]] of jointPts.entries()) {
      if (k === 0) {
        under.moveTo(x, y);
      } else {
        under.lineTo(x, y);
      }
    }
    under.stroke();
    under.restore();
  }
  // its ink: round the whole shape, and the top's edges where they turn
  under.strokeStyle = ink;
  under.lineWidth = Math.max(1.5, size * 0.045);
  for (const idx of shown) {
    path(under, idx);
    under.stroke();
  }
  under.restore();
};

/** The scratch canvas a sat figure's kerb is printed onto (cleared), the layer's size. */
const seatLayerFor = (layer: HTMLCanvasElement) => {
  seatCanvas = seatCanvas ?? document.createElement("canvas");
  if (seatCanvas.width !== layer.width || seatCanvas.height !== layer.height) {
    seatCanvas.width = layer.width;
    seatCanvas.height = layer.height;
  }
  const sctx = seatCanvas.getContext("2d");
  if (!sctx) {
    return null;
  }
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, seatCanvas.width, seatCanvas.height);
  return sctx;
};

/** Whether a cast member is a slime (the look `slime`): a blob with no rig, drawn by render/slime.ts. */
const isSlime = (episode: Episode, id: string) => Boolean(LOOK_TABLE[episode.cast[id]?.look ?? ""]?.extras.includes("slime"));

/** How much bigger or smaller than its build a look is drawn about its feet (character.ts): `small`, `short`, `huge`. */
const lookScaleOf = (look: Look) => (look.extras.includes("huge") ? 1.5 : look.extras.includes("small") ? 0.78 : look.extras.includes("short") ? 0.9 : 1);

/**
 * `flat`: someone knocked flat on their back on the ground, seen side on. The figure is drawn as it stands, side on,
 * and laid down: turned a quarter turn about its feet so its head lies away from the way it faced and its face is to
 * the sky, its back on the floor where the set has it, its middle over the spot it stood on. This is the matrix that
 * lays it down (frame px), for the figure and for whatever sits on its head.
 */
const flatMatrixOf = (place: Placement, look: Look, f: FigureIn3d | null) => {
  const build = look.male ? MALE : FEMALE;
  const dir = place.turn < 0 ? -1 : 1;
  const feet = f ? f.floor : { x: place.x, y: place.y + build.floorY * place.u };
  return new DOMMatrix()
    .translate(feet.x + dir * build.floorY * place.u * 0.5, feet.y - FLAT_THICK * place.u)
    .rotate(-dir * 90)
    .translate(-feet.x, -feet.y);
};
/** How far over the floor the middle line of someone lying flat is (head radii): half a body's depth. */
const FLAT_THICK = 1.25;

/** Where a placed figure's drawn head is in the frame (px), laid down with it if it lies `flat`, scaled with a `huge` or `small` look. */
const headInFrame = (episode: Episode, place: Staged) => {
  const look = lookFor(episode, place.subject.id);
  const build = look.male ? MALE : FEMALE;
  const f = world3d?.byPlace.get(place) ?? null;
  const head = headOf(place, build, { back: place.away, modelled: bodyMode() === "3d" && modelled(look) });
  const k = lookScaleOf(look);
  const feetY = place.y + build.floorY * place.u;
  let x = place.x + (head.x - place.x) * k;
  let y = feetY + (head.y - feetY) * k;
  const flat = place.subject.flags.includes("flat");
  if (flat) {
    const q = flatMatrixOf(place, look, f).transformPoint(new DOMPoint(x, y));
    x = q.x;
    y = q.y;
  }
  return { x, y, u: place.u * k * (flat ? 1 : head.k), flat, floor: f ? f.floor : { x: place.x, y: feetY } };
};

/**
 * A slime in the cast (engine/slime.ts, render/slime.ts): on its spot on the floor, or on its way to whoever it plays
 * to and on them (a tackle into the chest, a perch on the head, which it follows wherever the head goes), with a hard
 * dark under it on the floor that shrinks as it leaves it, in the scene's light. What it has taken is inside it.
 */
const drawSlimeOf = (
  lctx: Ctx2D,
  layer: HTMLCanvasElement,
  base: DOMMatrix,
  episode: Episode,
  shot: Shot,
  place: Staged,
  places: Staged[],
  drawnT: number,
  time: number,
  planes: CastPlanes | undefined,
  light: SceneLight | null,
  dest: Ctx2D
) => {
  const look = lookFor(episode, place.subject.id);
  const act = slimeActAt(shot, place.subject, drawnT);
  const f = world3d?.byPlace.get(place) ?? null;
  const spot = f ? f.floor : { x: place.x, y: place.y + (look.male ? MALE : FEMALE).floorY * place.u };
  const other = places.find((p) => p !== place && !p.hidden && !isSlime(episode, p.subject.id) && !p.subject.flags.includes("fg"));
  const facing = place.subject.flags.includes("front") ? 0 : place.turn < 0 ? -1 : 1;
  let toward = facing || 1;
  let at = spot;
  let under = spot;
  let u = place.u;
  if (other) {
    const head = headInFrame(episode, other);
    toward = head.floor.x >= spot.x ? 1 : -1;
    if (act.to > 0) {
      // on their head it sits down over the face, its foot at the chin; into the chest it lands on the side it came from
      const on =
        act.target === "head"
          ? { x: head.x + (head.flat ? 0 : toward * 0.1 * head.u), y: head.y + (head.flat ? 0.95 : 1.05) * head.u }
          : { x: head.x - toward * 1.5 * head.u, y: head.y + (1.5 + SLIME.tall * 0.5) * head.u };
      at = { x: spot.x + (on.x - spot.x) * act.to, y: spot.y + (on.y - spot.y) * act.to };
      under = { x: spot.x + (head.floor.x - spot.x) * act.to, y: spot.y + (head.floor.y - spot.y) * act.to };
      u = place.u + (other.u - place.u) * act.to;
    }
  }
  // (shoved off its spot by a blow, away from whoever threw it)
  at = { x: at.x - toward * act.push * SLIME.half * u, y: at.y - act.arc * SLIME.tall * u };
  // the dark under it on the floor: hard, smaller and fainter the higher it is off it
  const high = Math.max(0, (under.y - at.y) / Math.max(1, u));
  const fade = clamp(1 - high / 13);
  const size = 1 - 0.45 * clamp(high / 9);
  if (fade > 0.02) {
    const rx = SLIME.half * 0.98 * act.sx * size * u;
    const ry = Math.max(2, rx * 0.2);
    if (planes) {
      planes.under.save();
      planes.under.fillStyle = `rgba(14,18,40,${(0.5 * fade).toFixed(3)})`;
      planes.under.beginPath();
      planes.under.ellipse(under.x, under.y + ry * 0.1, rx, ry, 0, 0, Math.PI * 2);
      planes.under.fill();
      planes.under.restore();
      planes.used.under = true;
      planes.shade.save();
      planes.shade.fillStyle = `rgba(0,0,0,${(0.85 * fade).toFixed(3)})`;
      planes.shade.beginPath();
      planes.shade.ellipse(under.x + rx * 0.12, under.y + ry * 0.1, rx * 1.12, ry * 1.25, 0, 0, Math.PI * 2);
      planes.shade.fill();
      planes.shade.restore();
      planes.used.shade = true;
    } else {
      dest.save();
      dest.fillStyle = `rgba(20,20,44,${(0.42 * fade).toFixed(3)})`;
      dest.beginPath();
      dest.ellipse(under.x, under.y + ry * 0.1, rx, ry, 0, 0, Math.PI * 2);
      dest.fill();
      dest.restore();
    }
  }
  const key = light && light.screenKey[0] > 0 ? 1 : -1;
  const white = light ? litBy("#ffffff", partWayOf(light.keyMul, 0.6)) : "#ffffff";
  const face = light ? litBy("#16203c", light.keyMul) : "#16203c";
  // what it has taken: out of the hand that had it, into its middle, and gone
  const builds = (id: string) => (lookFor(episode, id).male ? MALE : FEMALE);
  const models = (id: string) => bodyMode() === "3d" && modelled(lookFor(episode, id));
  const inside =
    act.inside.length === 0
      ? undefined
      : (into: Ctx2D) => {
          into.save();
          into.setTransform(base);
          for (const thing of act.inside) {
            const k = u * (u < 80 ? 1.35 : 1);
            const tilt = toward * 0.95;
            // (a held thing is drawn from its grip: its middle is most of a head radius up it)
            const mid = { x: at.x + Math.sin(tilt) * 0.85 * k, y: at.y - SLIME.tall * 0.46 * act.sy * u + Math.cos(tilt) * 0.85 * k };
            let x = mid.x;
            let y = mid.y;
            let angle = tilt + 0.25 * Math.sin(time * 2.2) * thing.gone;
            let size = u;
            if (thing.taken && thing.come < 1) {
              const was = propsAt(shot, thing.at - 1e-3, places.filter((p) => p !== place), builds, models).find((p) => p.kind === thing.kind);
              if (was) {
                x = was.x + (x - was.x) * thing.come;
                y = was.y + (y - was.y) * thing.come;
                angle = was.angle + (angle - was.angle) * thing.come;
                size = was.u + (size - was.u) * thing.come;
              }
            }
            into.globalAlpha = clamp(1 - thing.gone ** 1.5);
            drawProp(into, { kind: thing.kind, x, y, u: size, angle, buzz: 0, shown: 1 - 0.55 * thing.gone, holder: place }, time, undefined, styleNow() === "cel");
            into.globalAlpha = 1;
          }
          into.restore();
        };
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, layer.width, layer.height);
  lctx.setTransform(base);
  lctx.translate(at.x, at.y);
  lctx.scale(u, u);
  paintSlime(lctx, {
    inks: { base: look.hair, shade: look.hairShade, pale: look.hairLight, line: look.hairLine, face, white },
    spec: place.act.spec,
    act,
    facing,
    toward,
    key,
    time,
    seed: place.subject.id,
    back: place.away,
    ...(inside ? { inside } : {}),
  });
  if (act.hit !== null) {
    lctx.translate(toward * SLIME.half * 0.9, -SLIME.tall * 0.55);
    paintHit(lctx, act.hit, HIT_SHOWS);
  }
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  if (planes) {
    // (its line and its gloss are its own: nothing of the people's light passes)
    planes.used.under = planes.used.under || fade > 0.02;
  }
  figureTap?.(place.subject.id, layer, Math.hypot(base.a, base.b));
  dest.save();
  dest.setTransform(1, 0, 0, 1, 0, 0);
  dest.drawImage(layer, 0, 0);
  dest.restore();
};

export const drawCast = (
  ctx: Ctx2D,
  episode: Episode,
  shot: Shot,
  places: Staged[],
  localT: number,
  time: number,
  drawnT: number,
  planes?: CastPlanes
) => {
  const layer = scratchFor(ctx);
  const lctx = layer.getContext("2d");
  if (!lctx) {
    return;
  }
  // under the photography everything the cast puts down goes on the middle plane, in the same order
  const floor = planes ? planes.mid : ctx;
  const style = styleNow();
  const cel = style === "cel";
  // the scene's one light, in the cel finish
  const light = cel ? scene : null;
  // a manga page prints a figure once everything that tints it is on, so it comes out in ink and sheets, never grey
  const late = style === "manga";
  // everyone in the shot lit from the set's side of the picture (body3d/index.ts); a manga page keeps its own
  setFigureLight(late ? null : figureLightOf(shot.location));
  const base = ctx.getTransform();
  const pixel = Math.hypot(base.a, base.b);
  const framePx = ctx.canvas.width / W;
  // draw the far side first so the lead overlaps
  // ...and whoever is lying down goes last, on a draped stone slab that hides the legs of anyone behind it
  const isLying = (pl: Placement) => pl.subject.flags.includes("lying");
  const isDark = (pl: Placement) => pl.subject.flags.includes("silhouette");
  const slimeOver = (pl: Placement) => isSlime(episode, pl.subject.id) && slimeLeaves(pl.subject);
  // ...the nearer figure over the farther one...
  // (in a 3D set by how far off each stands, half a metre at a time, so two side by side keep the layout's order)
  const nearness = (pl: Staged) => {
    const f = world3d?.byPlace.get(pl);
    return f ? -Math.round(f.depth / 0.5) : pl.u;
  };
  // (...and of two side by side, the one whose hand is on the other over them: engine/reach.ts)
  const landed = world3d ? landingsOf(shot, localT).filter((l) => l.touches) : [];
  const touching = (pl: Staged) => Number(landed.some((l) => l.index === world3d?.byPlace.get(pl)?.index));
  const order = places
    .filter((place) => !place.hidden)
    .reverse()
    .sort((p1, p2) => nearness(p1) - nearness(p2) || touching(p1) - touching(p2))
    .sort((p1, p2) => Number(isLying(p1)) - Number(isLying(p2)))
    // ...and a shape against the light is behind everybody
    .sort((p1, p2) => Number(isDark(p2)) - Number(isDark(p1)))
    // ...and a slime that leaves its spot for someone (a tackle, a perch) is in front of them
    .sort((p1, p2) => Number(slimeOver(p1)) - Number(slimeOver(p2)));
  const passes = order.map((place) => ({ place, armsOnly: false }));
  // hands pressing on someone lying down go back on top of them
  const tender = order.find((p) => !isLying(p) && p.subject.pose === "pump");
  if (tender && order.some(isLying)) {
    passes.push({ place: tender, armsOnly: true });
  }
  // a hand that takes hold of someone goes back on top of whoever was painted over it
  const grabber = order.find((p, i) => (p.act.poseName === "grab" || p.act.poseName === "collar" || p.act.poseName === "cradle") && i < order.length - 1 && !isLying(p));
  // (in a 3D set every hand put on someone (engine/reach.ts) goes back on top of them if they were painted over it:
  // both guards' grips, a shove's palms)
  const drawnAt = (index: number) => order.findIndex((q) => world3d?.byPlace.get(q)?.index === index);
  const onSomeone = (p: (typeof order)[number], i: number) => {
    const me = world3d?.byPlace.get(p)?.index;
    return !isLying(p) && ON_SOMEONE.has(p.act.poseName) && landed.some((l) => l.index === me && drawnAt(l.other) > i);
  };
  const onto = world3d && landed.length > 0 ? order.filter(onSomeone) : null;
  for (const p of onto ?? (grabber ? [grabber] : [])) {
    passes.push({ place: p, armsOnly: true });
  }
  for (const { place, armsOnly } of passes) {
    if (isSlime(episode, place.subject.id)) {
      // a slime has no body to pose: it is drawn whole by its own hand (render/slime.ts)
      if (!armsOnly) {
        drawSlimeOf(lctx, layer, base, episode, shot, place, places, drawnT, shot.fx.includes("freeze") ? shot.start : Math.floor(time * 12) / 12, planes, light, planes?.mid ?? ctx);
      }
      continue;
    }
    if (isLying(place) && place.above) {
      drawBedding(floor, place);
    } else if (isLying(place)) {
      drawAltar(floor, place);
    }
    // a foreground figure is someone the shot is seen past: their back, in the dress they wear
    const past = place.subject.flags.includes("fg");
    const silhouette = place.subject.flags.includes("silhouette");
    // a figure in a 3D set has its shadow laid on the floor by the set (set3d/shot.ts)
    const grounded = !(isLying(place) || silhouette || armsOnly || past || late || place.subject.flags.includes("set3d"));
    // someone waiting in the doorway is seen only through the gap between the leaves
    // (in a 3D set the leaves are there to hide it: what of it the set hides goes, below)
    const gap = silhouette && shot.location === "doors" && !world3d ? doorGap(shot, localT) : null;
    const fig3 = world3d?.byPlace.get(place) ?? null;
    // (in a 3D set, a man shutting the doors on himself: where the leaves' edges are)
    const shutting = silhouette && fig3 && world3d && shot.fx.includes("shut") && lookFor(episode, place.subject.id).male ? leafGap3d(shot, fig3, world3d, localT) : null;
    if (silhouette && !cel) {
      // lit from behind, the figure throws its shadow down the floor towards the lens
      const feet = place.y + place.u * 15.2;
      const drop = H + 40 - DOOR_FLOOR;
      ctx.save();
      if (gap !== null && gap > 3) {
        ctx.beginPath();
        ctx.moveTo(W / 2 - gap, DOOR_FLOOR);
        ctx.lineTo(W / 2 + gap, DOOR_FLOOR);
        ctx.lineTo(W / 2 + gap * 2.6, DOOR_FLOOR + drop * 1.4);
        ctx.lineTo(W / 2 - gap * 2.6, DOOR_FLOOR + drop * 1.4);
        ctx.closePath();
        ctx.clip();
      }
      ctx.fillStyle = "rgba(14,8,26,0.78)";
      ctx.beginPath();
      ctx.moveTo(place.x - place.u * 1.3, feet);
      ctx.lineTo(place.x + place.u * 1.3, feet);
      ctx.lineTo(place.x + place.u * 4.6, H + 40);
      ctx.lineTo(place.x - place.u * 4.6, H + 40);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // a contact shadow pins the figure to the floor (in the cel finish it is cut from the figure's own shape, below)
    if (grounded && !cel) {
      const feet = place.y + place.u * (lookFor(episode, place.subject.id).male ? 15.4 : 14.4);
      floor.fillStyle = "rgba(40,30,50,0.2)";
      floor.beginPath();
      floor.ellipse(place.x, feet, place.u * 2.5, place.u * 0.5, 0, 0, Math.PI * 2);
      floor.fill();
    }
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
    if (fig3 && Math.abs(fig3.angle) > 1e-4) {
      // through a world lens a figure's verticals lean as the set's do, about its hips
      lctx.translate(fig3.pivot.x, fig3.pivot.y);
      lctx.rotate(fig3.angle);
      lctx.translate(-fig3.pivot.x, -fig3.pivot.y);
    }
    const act = place.act;
    // a loud syllable dips the head a little, so speech carries into the body
    const spec = mouth ? { ...act.spec, tilt: (act.spec.tilt ?? 0) + mouth.open * 0.022 } : act.spec;
    const fast = Math.abs(place.vx) > place.u * 9 && !silhouette;
    if (fast) {
      drawSpeed(floor, place);
    }
    if (light) {
      // the scene's one key, from the same side of the picture whichever way the figure faces
      const facing = place.turn < 0 ? -1 : 1;
      setFigureLight({ screenKey: light.screenKey, ...(light.rim ? { rim: light.rim } : {}) });
      setKeyLight([light.screenKey[0] * facing, light.screenKey[1], light.screenKey[2]]);
      // (the cast seam's CharState.key, [screenKey.x * facing, screenKey.y] for the head and hands, goes here once it lands)
    }
    // (standing in the room he is his own posed figure against the light, his hands on the leaves: engine/reach.ts)
    const posedShut = Boolean(shutting && stagingOn());
    if (silhouette && ((shutting && !posedShut) || !cel) && lookFor(episode, place.subject.id).male) {
      // against the light a man is one drawn shape, at a grown man's proportions; the rig's big head reads as a boy
      // ...whose arms follow the rig's when they are thrown wide
      // ...or reach out to the leaves he is pushing shut
      let pushing = gap !== null && shot.fx.includes("shut") ? (pushReach(place, gap)?.spread ?? 0) : 0;
      if (shutting) {
        pushing = pushReach(place, shutting.gap, shutting.feet)?.spread ?? 0;
      }
      const spread = Math.max(pushing, clamp((Math.min(act.pose.lead.upper, act.pose.rear.upper) - 0.2) / 0.75));
      const feet = shutting ? shutting.feet : place.y + place.u * 15.3;
      drawStandingMan(lctx, (shutting ? shutting.centre : place.x) + peekOf(shot, place), feet, place.u * 17.4, spread);
    } else {
      // under the photography a kerb sat on is printed apart, in the scene's light, and laid with the set (below)
      const seatSink = planes && light && !armsOnly ? seatLayerFor(layer) : null;
      if (seatSink && light) {
        // (its faces turned from the key in the shade, a little greyer than the shade's own colour: stone, not cloth)
        const shade = light.shadeMul.map((c) => c * 0.7 + 0.3 * (light.shadeMul[0] * 0.2126 + light.shadeMul[1] * 0.7152 + light.shadeMul[2] * 0.0722)) as unknown as Rgb01;
        const stone = world3d ? STONE_3D : STONE;
        setSeatStone({ sink: seatSink, top: litBy(stone, light.keyMul), side: litBy(stone, shade) });
      }
      // (a figure seen past, nearest the lens, in its own colours: pastLookOf)
      if (light) {
        setRelight(relightOf(past ? partWayOf(light.keyMul, 0.3) : light.keyMul));
      }
      const drawn = past && light ? pastLookOf(styledLookOf(episode, place.subject.id, place.subject.flags), light) : lookFor(episode, place.subject.id, place.subject.flags);
      // standing in the room, a look's light round its body is in the air behind everyone: laid under the cast, so
      // it never veils whoever stands beside or in front of it
      const glowApart = Boolean(planes && fig3 && world3d && stagingOn() && !armsOnly && drawn.extras.includes("glow"));
      if (glowApart && planes && fig3 && world3d) {
        glowUnder(planes, lctx, layer, place, drawn, fig3, world3d, pixel, shot.fx.includes("freeze") ? shot.start : Math.floor(time * 12) / 12);
      }
      drawCharacter(lctx, place, drawn, {
        ...(glowApart ? { glow: "apart" as const } : {}),
        time: shot.fx.includes("freeze") ? shot.start : Math.floor(time * 12) / 12,
        kick: place.kick,
        pose: act.poseName,
        back: place.away || past,
        talking: speaking,
        ...(mouth ? { mouth } : {}),
        spec,
        silhouette,
        seed: place.subject.id,
        armsOnly,
        // (standing in the room, the eyes on whoever it plays to: engine/camera.ts)
        ...(place.gaze ? { gaze: place.gaze } : {}),
      });
      setSeatStone(null);
      setRelight(null);
    }
    // seen from behind: where the face would be there is hair, with the light caught across the crown
    // (in the cel finish in the scene's light, two tones and a ring as the drawn head paints hair; skipped where the
    // head draws its own back)
    if ((past || place.away) && !place.subject.flags.includes("look-back") && !turningHeads() && !drawsBackOfHead(lookFor(episode, place.subject.id))) {
      const look = past && light ? pastLookOf(styledLookOf(episode, place.subject.id), light) : lookFor(episode, place.subject.id);
      const toCentre = place.x < W / 2 ? 1 : -1;
      // ...wherever the head has gone: a kneeling or bowing figure's is not where a standing one's is
      const head = headOf(place, look.male ? MALE : FEMALE, { back: true, modelled: bodyMode() === "3d" && modelled(look) });
      const hx = head.x;
      const hy = head.y + place.u * 0.14;
      const oval = { x: hx, y: hy, rx: place.u * 1.04 * head.k, ry: place.u * 1.24 * head.k, roll: head.roll };
      if (light) {
        // a suit's shirt collar shows at the nape of a figure seen past
        const collar = past && look.outfit === "suit" ? litBy("#e6e8f0", partWayOf(light.keyMul, 0.3)) : null;
        drawBackOfHead(lctx, layer, oval, look, light, pixel, collar);
      } else {
        lctx.globalCompositeOperation = "source-atop";
        lctx.fillStyle = look.hair;
        lctx.beginPath();
        lctx.ellipse(oval.x, oval.y, oval.rx, oval.ry, oval.roll, 0, Math.PI * 2);
        lctx.fill();
        // one band of light: stacked arcs read as a signal icon
        const from = toCentre < 0 ? Math.PI * 1.12 : Math.PI * (1.88 - 0.3);
        lctx.strokeStyle = look.hairLight;
        lctx.lineCap = "round";
        lctx.lineWidth = place.u * 0.07;
        lctx.beginPath();
        lctx.arc(hx, hy + place.u * 0.06, place.u * 0.8 * head.k, from + head.roll, from + head.roll + Math.PI * 0.3);
        lctx.stroke();
      }
      lctx.globalCompositeOperation = "source-over";
    }
    if (past && light) {
      rimOf(lctx, layer, light, place.u, pixel);
    }
    if (light && !silhouette) {
      lampRimOf(lctx, layer, place, pixel);
    }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    if (silhouette) {
      lctx.globalCompositeOperation = "source-atop";
      lctx.fillStyle = "#0a0614";
      lctx.fillRect(0, 0, layer.width, layer.height);
      lctx.globalCompositeOperation = "source-over";
    }
    if (!(cel || silhouette || late)) {
      treatFigure(layer, time, moodOf(shot, localT));
    }
    // (a cut-out against the light stays black however far off it is)
    if (place.subject.flags.includes("far") && !(cel || silhouette)) {
      // further back in the room there is more of the room's air in front of a figure
      lctx.globalCompositeOperation = "source-atop";
      lctx.globalAlpha = 0.6;
      lctx.fillStyle = plateWash(moodOf(shot, localT));
      lctx.fillRect(0, 0, layer.width, layer.height);
      lctx.globalAlpha = 1;
      lctx.globalCompositeOperation = "source-over";
    }
    if (place.away && shot.location === "doors" && !cel) {
      // with their back to us and the light coming through the doors, a figure is most of the way to a cut-out
      const open = clamp(doorGap(shot, localT) / 280);
      lctx.globalCompositeOperation = "source-atop";
      lctx.fillStyle = `rgba(14,8,28,${(0.22 + 0.5 * open).toFixed(3)})`;
      lctx.fillRect(0, 0, layer.width, layer.height);
      lctx.globalCompositeOperation = "source-over";
    }
    if (past && !cel) {
      // nearest the lens and out of the light: one step down, so the eye goes past it
      // (in the cel finish the photography takes it a little into the scene's shade and the set's colour)
      lctx.globalCompositeOperation = "source-atop";
      lctx.fillStyle = "rgba(30,22,62,0.34)";
      lctx.fillRect(0, 0, layer.width, layer.height);
      lctx.globalCompositeOperation = "source-over";
    }
    if (late && !silhouette) {
      treatFigure(layer, time, moodOf(shot, localT));
    }
    if (silhouette && cel) {
      // two cold points of light where the eyes are
      const look = lookFor(episode, place.subject.id);
      lctx.setTransform(base);
      lctx.fillStyle = look.eyeLight;
      lctx.shadowColor = look.eye;
      lctx.shadowBlur = 30 * pixel;
      const facing = place.turn < 0 ? -1 : 1;
      const eyes = [
        [-0.07, 0.2],
        [0.53, 0.13],
      ] as const;
      for (const [ex, ew] of eyes) {
        lctx.beginPath();
        lctx.ellipse(place.x + ex * facing * place.u, place.y + 0.2 * place.u, ew * place.u, 0.05 * place.u, 0, 0, Math.PI * 2);
        lctx.fill();
      }
      lctx.shadowBlur = 0;
      lctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    // a kerb sat on is part of the street: laid on the set under the cast, the figure's shadow falling across it, dark along its foot
    // (in a 3D set the scene's kerb is laid with the set, drawKerb3d: the one printed with the figure goes)
    const seat = planes && light && seatCanvas && !armsOnly && !world3d ? groundOf(seatCanvas) : null;
    if (world3d) {
      seatCanvas?.getContext("2d")?.clearRect(0, 0, seatCanvas.width, seatCanvas.height);
    }
    if (planes && seat && seatCanvas) {
      const scale = planes.shade.canvas.width / layer.width;
      planes.under.save();
      planes.under.setTransform(1, 0, 0, 1, 0, 0);
      planes.under.drawImage(seatCanvas, 0, 0);
      planes.under.restore();
      planes.used.under = true;
      baseShadow(planes.shade, seat, place.u * pixel, scale, 0.9);
      planes.used.shade = true;
      seatCanvas.getContext("2d")?.clearRect(0, 0, seatCanvas.width, seatCanvas.height);
    }
    // the cel finish's floor: the figure's own shape thrown on it away from the key, dark under each foot, a reflection in a glossy floor
    if (planes && light && grounded) {
      const ground = groundOf(layer);
      if (ground) {
        const scale = planes.shade.canvas.width / layer.width;
        castShadow(planes.shade, layer, ground, light.screenKey, scale, 0.7);
        contactShadow(planes.shade, ground, place.u * pixel, scale, 1);
        planes.used.shade = true;
        if (light.reflect) {
          reflection(planes.under, layer, ground, light.reflect, pixel);
          planes.used.under = true;
        }
      }
    }
    // in a 3D set: the figure's shape laid on the set's floor along the light, through the lens; dark under each foot
    if (planes && light && fig3 && world3d && !(isLying(place) || silhouette || armsOnly || past)) {
      shadowIn3d(planes, layer, place, fig3, world3d, light, pixel);
    }
    if (fig3 && world3d?.depth) {
      occlude(layer, fig3, world3d.depth, pixel, silhouette && shot.location === "doors" ? OCCLUDE_DOORWAY : OCCLUDE_MARGIN, shutting && stagingOn() ? shutting.centre : fig3.place.x);
    }
    figureTap?.(place.subject.id, layer, pixel);
    const dest = planes && past ? planes.near : (planes?.mid ?? ctx);
    if (planes && past) {
      planes.used.near = true;
    }
    dest.save();
    if (gap !== null) {
      dest.beginPath();
      dest.rect(W / 2 - gap, -400, gap * 2, H + 800);
      dest.clip();
    }
    dest.setTransform(1, 0, 0, 1, 0, 0);
    if (fast && !late && cel && fig3 && world3d && stagingOn()) {
      // standing in the room, a smear is a drawn frame, not a ghost: the body below the neck drawn again, solid,
      // under the figure, sheared back along the move so the feet trail furthest and the shoulders not at all (the
      // head is never doubled)
      const behind = (-place.vx / 12) * pixel;
      const neck = (place.y + place.u * 1.3) * pixel;
      const k = behind / Math.max(1, fig3.floor.y * pixel - neck);
      dest.beginPath();
      dest.rect(0, neck, layer.width, layer.height - neck);
      dest.clip();
      for (const share of [0.75]) {
        dest.setTransform(1, 0, k * share, 1, -k * share * neck, 0);
        dest.drawImage(layer, 0, 0);
      }
      dest.restore();
      dest.save();
      dest.setTransform(1, 0, 0, 1, 0, 0);
    } else if (fast && !late) {
      // a smear: two fainter drawings of the figure where it was a moment ago
      const behind = (-place.vx / 12) * pixel;
      dest.globalAlpha = 0.14;
      dest.drawImage(layer, behind * 0.9, 0);
      dest.globalAlpha = 0.28;
      dest.drawImage(layer, behind * 0.45, 0);
      dest.globalAlpha = 1;
    }
    if (!(cel || silhouette)) {
      stamp(dest, layer);
    } else if (silhouette && cel) {
      // a shape against the light: the light behind it catches one edge, hard, on the side the key comes from
      const side = light && light.screenKey[0] < 0 ? -1 : 1;
      dest.drawImage(shapeIn(layer, SILHOUETTE_RIM), side * SILHOUETTE_RIM_PX * pixel, 0);
      dest.drawImage(layer, 0, 0);
    } else if (silhouette) {
      // a printed silhouette is a cut-out against the light: no halo
      dest.drawImage(layer, 0, 0);
    } else {
      // the cel figure, once, as drawn: its own ink line parts it from the set
      const pull = cel ? pullOf(shot, place, drawnT) * framePx : 0;
      if (pull > 0.3) {
        dest.filter = `blur(${pull.toFixed(2)}px)`;
      }
      dest.drawImage(layer, 0, 0);
      dest.filter = "none";
    }
    dest.restore();
    if (gap !== null && shot.fx.includes("ajar")) {
      drawGrip(planes?.mid ?? ctx, shot, place, W / 2 + gap, localT);
    }
    if (gap !== null && shot.fx.includes("shut")) {
      drawPush(planes?.mid ?? ctx, place, gap);
    }
    if (shutting && !stagingOn()) {
      drawPush(planes?.mid ?? ctx, place, shutting.gap, shutting.centre, shutting.feet);
    }
  }
  if (light) {
    setFigureLight(null);
    setKeyLight(null);
  }
  // what the hands hold goes on top of the hands, printed in the same inks
  const heldAll = propsAt(
    shot,
    drawnT,
    places,
    (id) => (lookFor(episode, id).male ? MALE : FEMALE),
    (id) => bodyMode() === "3d" && modelled(lookFor(episode, id)),
    // (in a 3D set a thing let fall lands on the set's floor where the lens sees it)
    (who) => {
      const f = world3d?.byPlace.get(who);
      return f ? f.floor.y - 0.7 * who.u : null;
    },
    // (and a thing let go to someone in the next shot goes on to them across the cut)
    world3d && stagingOn() ? acrossOf(episode, shot, world3d.world.cam) : undefined
  );
  // (what a slime has is inside it: drawn with it, above)
  const held = heldAll.some((p) => isSlime(episode, p.holder.subject.id)) ? heldAll.filter((p) => !isSlime(episode, p.holder.subject.id)) : heldAll;
  if (held.length === 0) {
    return;
  }
  // a small figure is the same body drawn smaller about its feet (character.ts): what is in its hand goes with the hand
  for (const prop of held) {
    const look = lookFor(episode, prop.holder.subject.id);
    const k = look.extras.includes("small") ? 0.78 : look.extras.includes("short") ? 0.9 : 1;
    if (k === 1 || !prop.grip) {
      continue;
    }
    const fx = prop.holder.x;
    const fy = prop.holder.y + (look.male ? MALE : FEMALE).floorY * prop.holder.u;
    const toward = (pt: { x: number; y: number }) => ({ x: fx + (pt.x - fx) * k, y: fy + (pt.y - fy) * k });
    const at = toward(prop);
    prop.x = at.x;
    prop.y = at.y;
    prop.u *= k;
    prop.grip = toward(prop.grip);
    if (prop.grips) {
      prop.grips = prop.grips.map(toward);
    }
  }
  // someone standing behind the doors is seen only through the gap, and so is what they hold
  const gap = shot.location === "doors" && !world3d ? doorGap(shot, localT) : null;
  const mended = ageOf(shot, "repair", localT, REPAIR_AT) >= REPAIR_DONE;
  // under the photography a thing in a foreground hand is out of focus with the hand
  const groups = planes
    ? [
        { dest: planes.mid, list: held.filter((p) => !p.holder.subject.flags.includes("fg")) },
        { dest: planes.near, list: held.filter((p) => p.holder.subject.flags.includes("fg")) },
      ]
    : [{ dest: ctx, list: held }];
  for (const { dest, list } of groups) {
    if (list.length === 0) {
      continue;
    }
    if (planes && dest === planes.near) {
      planes.used.near = true;
    }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.setTransform(base);
    let behind = false;
    let blade = false;
    for (const prop of list) {
      const dark = prop.holder.subject.flags.includes("silhouette");
      behind = behind || dark;
      // a drawn silhouette has no rig hand: the thing is held at the chest, on the centre line
      const at = prop.holder.x + peekOf(shot, prop.holder) + prop.u * 0.1;
      const look = lookFor(episode, prop.holder.subject.id);
      const hand = { skin: look.skin, shade: look.skinShade, line: look.skinLine };
      // what the [Repair] has mended is drawn mended from the moment it comes whole
      const kind = mended && prop.kind === "sword-broken" ? "sword-legendary" : prop.kind;
      blade = blade || kind === "sword-legendary";
      // (the cel finish draws a few things for a phone: props.ts)
      drawProp(lctx, dark ? { ...prop, kind, x: at, y: prop.holder.y + prop.u * 4.2, angle: 0.08 } : { ...prop, kind }, time, hand, cel);
    }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!cel) {
      treatFigure(layer, time, moodOf(shot, localT));
    }
    dest.save();
    if (behind && gap !== null) {
      dest.beginPath();
      dest.rect(W / 2 - gap, -400, gap * 2, H + 800);
      dest.clip();
    }
    dest.setTransform(1, 0, 0, 1, 0, 0);
    if (cel) {
      dest.drawImage(layer, 0, 0);
    } else {
      stamp(dest, layer);
    }
    dest.restore();
    if (planes && blade) {
      drawBladeLight(planes.glow, layer, pixel);
      planes.used.glow = true;
      // ...and lights whoever is near it, and the rain round it (drawFrame)
      const halo = bladeHaloOf(layer, framePx);
      if (halo) {
        lightByBlade(dest, halo, Math.max(...list.map((p) => p.holder.u)) * pixel);
        bladeHalo = halo;
      }
    }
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
};

/** Under the figures' feet, as wide as they stand; the middle of the floor when nobody is there. */
const circleSpot = (places: Placement[]): CircleSpot => {
  const standing = places.filter((p) => !p.subject.flags.includes("fg"));
  if (standing.length === 0) {
    return { c: { x: W / 2, y: H * 0.74 }, R: 380 };
  }
  const xs = standing.map((p) => p.x);
  const u = Math.max(...standing.map((p) => p.u));
  const feet = Math.max(...standing.map((p) => p.y + p.u * 15));
  const span = Math.max(...xs) - Math.min(...xs);
  return { c: { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: feet }, R: Math.max(span / 2 + u * 5, u * 6) };
};

/** Gestures whose hands are put on someone else in a 3D set, and drawn back on top of them. */
const ON_SOMEONE = new Set(["grab", "collar", "cradle", "push"]);

/**
 * Things let go here that someone takes in the next shot, and things taken here that were let go in the shot before:
 * thrown across the cut. Things let fall earlier in the scene that someone here takes up, where they lie through this
 * lens; and where a thing let fall here comes to rest on the floor (camera.ts lyingOf, restOfDrop).
 */
const acrossOf = (episode: Episode, shot: Shot, cam: WorldCam): Across => {
  const verbs = (s: Shot | undefined, verb: string) =>
    new Set(
      (s?.subjects ?? []).flatMap((sub) =>
        (sub.moves ?? []).flatMap((m) => {
          const used = propOfMove(m.verb);
          return used && used.verb === verb ? [used.thing] : [];
        })
      )
    );
  const next = episode.shots[shot.index + 1];
  const last = shot.index > 0 ? episode.shots[shot.index - 1] : undefined;
  const taken = verbs(next, "takes");
  const gave = new Set([...verbs(last, "drops"), ...verbs(last, "loses")]);
  const seen = (at: V3 | null) => {
    const q = at ? project(cam, [at[0], at[1] + 0.03, at[2]]) : null;
    return q ? { x: q.x, y: q.y } : null;
  };
  const lying = new Map<string, { x: number; y: number }>();
  for (const [kind, at] of lyingOf(episode, shot)) {
    const q = seen(at);
    if (q) {
      lying.set(kind, q);
    }
  }
  const rests = new Map<string, { x: number; y: number }>();
  for (const kind of verbs(shot, "drops")) {
    const q = seen(restOfDrop(episode, shot, kind));
    if (q) {
      rests.set(kind, q);
    }
  }
  return {
    gone: new Set([...verbs(shot, "drops")].filter((k) => taken.has(k))),
    come: new Set([...verbs(shot, "takes")].filter((k) => gave.has(k))),
    tossed: true,
    lying,
    rests,
  };
};

/** What the [Repair] is centred on: the thing in a hand, else the lead's chest, else the middle of the frame. */
const repairSpot = (episode: Episode, shot: Shot, staged: Staged[], drawnT: number, places: Placement[]) => {
  const held = propsAt(
    shot,
    drawnT,
    staged,
    (id) => (lookFor(episode, id).male ? MALE : FEMALE),
    (id) => bodyMode() === "3d" && modelled(lookFor(episode, id))
  );
  const thing = held.find((p) => p.kind.startsWith("sword")) ?? held[0];
  if (thing) {
    return { x: thing.x, y: thing.y };
  }
  const lead = focusOf(places);
  return lead ? { x: lead.x, y: lead.y + lead.u * 4 } : { x: W / 2, y: H / 2 };
};

let castCanvas: HTMLCanvasElement | null = null;

/** The cast drawn apart and laid in at `being` (0 to 1): a white shape in the light that becomes the figures. */
const drawSummoned = (ctx: Ctx2D, episode: Episode, shot: Shot, staged: Staged[], localT: number, time: number, drawnT: number, being: number) => {
  castCanvas = castCanvas ?? document.createElement("canvas");
  const layer = castCanvas;
  if (layer.width !== ctx.canvas.width || layer.height !== ctx.canvas.height) {
    layer.width = ctx.canvas.width;
    layer.height = ctx.canvas.height;
  }
  const lctx = layer.getContext("2d");
  if (!lctx) {
    return;
  }
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, layer.width, layer.height);
  lctx.setTransform(ctx.getTransform());
  drawCast(lctx, episode, shot, staged, localT, time, drawnT);
  // white light in the figures' shape, thinning as they come
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = "source-atop";
  lctx.fillStyle = `rgba(255,250,232,${(0.9 * (1 - being)).toFixed(3)})`;
  lctx.fillRect(0, 0, layer.width, layer.height);
  lctx.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = clamp(being * 1.6);
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
};

/** Focus lines: full ink only when the shot asks for speed; a snap-zoom on a talking head gets a whisper of them. */
const focusColor = (style: string, dark: boolean, loud: boolean) => {
  if (dark) {
    return "rgba(255,255,255,0.85)";
  }
  if (style === "cel") {
    return "rgba(104,84,170,0.3)";
  }
  return loud ? inkColor() : "rgba(30,22,62,0.22)";
};

/**
 * The page's effect backdrops on video (page/effects.ts), drawn over the set
 * before it is printed so the finish inks them as it inks the set: `beta`,
 * the black with a white burst at the lead's face, stands in for the set as
 * on the page; `gloomlines` hang from the top of the frame over it.
 */
const drawMangaBackdrop = (ctx: Ctx2D, shot: Shot, places: Placement[]) => {
  const beta = shot.fx.includes("beta");
  const gloom = shot.fx.includes("gloomlines");
  if (!(beta || gloom)) {
    return;
  }
  const { width, height } = ctx.canvas;
  const pixel = width / W;
  const k = pixel * 1.4;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (beta) {
    const lead = focusOf(places);
    const at = lead ? { x: lead.x * pixel, y: (lead.y + lead.u * 0.6) * pixel } : { x: width / 2, y: height * 0.45 };
    betaFlash(ctx, width, height, at, `${shot.index}`, k);
  }
  if (gloom) {
    gloomLines(ctx, width, height, `${shot.index}`, k);
  }
  ctx.restore();
};

/**
 * Sunlight breaking through (`godrays`) on any set but the cathedral, whose
 * own glass lets it in: shafts slanting down from high on one side, behind
 * the figures, easing in over the first second.
 */
const drawGodrays = (ctx: Ctx2D, shot: Shot, localT: number) => {
  const on = clamp(localT / 0.9);
  if (on <= 0 || shot.location === "cathedral") {
    return;
  }
  const r = rng(`godrays:${shot.index}`);
  const src = { x: W * 0.82, y: -H * 0.18 };
  const reach = H * 1.35;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 8; i += 1) {
    const a = Math.PI * 0.5 + 0.2 + (i - 3.5) * 0.085 + (r() - 0.5) * 0.04;
    const half = 0.012 + r() * 0.022;
    const g = ctx.createLinearGradient(src.x, src.y, src.x + Math.cos(a) * reach, src.y + Math.sin(a) * reach);
    const strength = (0.22 + r() * 0.26) * on;
    g.addColorStop(0, `rgba(255,246,222,${strength.toFixed(3)})`);
    g.addColorStop(0.55, `rgba(255,246,222,${(strength * 0.5).toFixed(3)})`);
    g.addColorStop(1, "rgba(255,246,222,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(src.x, src.y);
    ctx.lineTo(src.x + Math.cos(a - half) * reach, src.y + Math.sin(a - half) * reach);
    ctx.lineTo(src.x + Math.cos(a + half) * reach, src.y + Math.sin(a + half) * reach);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};

/**
 * A memory (`flashback`), as the page prints one: the picture a little soft
 * and a tone darker toward its edges. The words over it stay sharp.
 */
const drawMemory = (ctx: Ctx2D) => {
  const { width, height } = ctx.canvas;
  const pixel = width / W;
  const copy = scratchFor(ctx);
  const cctx = copy.getContext("2d");
  if (!cctx) {
    return;
  }
  cctx.setTransform(1, 0, 0, 1, 0, 0);
  cctx.clearRect(0, 0, width, height);
  cctx.drawImage(ctx.canvas, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = `blur(${(2.2 * pixel).toFixed(2)}px)`;
  ctx.drawImage(copy, 0, 0);
  ctx.filter = "none";
  const g = ctx.createRadialGradient(width / 2, height * 0.46, Math.min(width, height) * 0.22, width / 2, height * 0.46, Math.hypot(width, height) * 0.58);
  g.addColorStop(0, "rgba(14,8,26,0.16)");
  g.addColorStop(1, "rgba(14,8,26,0.74)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
};

type PlaneName = "under" | "mid" | "near" | "fx" | "glow" | "shade";
const planeCanvases: Partial<Record<PlaneName, HTMLCanvasElement>> = {};
const PLANES = ["under", "mid", "near", "fx", "glow", "shade"] as const;

/** The layer canvases the photography takes, cleared, at the frame's base transform: the frame's size, the shade half of it. */
const photoPlanes = (ctx: Ctx2D) => {
  const { width, height } = ctx.canvas;
  const base = ctx.getTransform();
  const out = {} as Record<PlaneName, Ctx2D>;
  for (const name of PLANES) {
    const k = name === "shade" ? 0.5 : 1;
    const w = Math.round(width * k);
    const h = Math.round(height * k);
    const canvas = planeCanvases[name] ?? document.createElement("canvas");
    planeCanvases[name] = canvas;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const pctx = canvas.getContext("2d");
    if (!pctx) {
      throw new Error("photo: no 2D context for a plane");
    }
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.globalAlpha = 1;
    pctx.globalCompositeOperation = "source-over";
    pctx.filter = "none";
    pctx.clearRect(0, 0, w, h);
    pctx.setTransform(base.a * k, base.b * k, base.c * k, base.d * k, base.e * k, base.f * k);
    out[name] = pctx;
  }
  return out;
};

const FX_OVER = ["mirror", "roses", "petals", "hearts", "sparkle", "dark", "slash", "magic-circle"];
const FX_UNDER = ["bokeh", "beta", "gloomlines", "speedlines", "snap-zoom", "magic-circle", "magic-circle-air"];

/** Frame uv to set uv, for a set canvas `sw` x `sh` (bleed included) seen through `lens` (set px, bleed excluded, to canvas px). */
const setMatrixOf = (lens: DOMMatrix, width: number, height: number, sw: number, sh: number, bleed: number) => {
  const inv = lens.inverse();
  return [(inv.a * width) / sw, (inv.b * width) / sh, (inv.c * height) / sw, (inv.d * height) / sh, (inv.e + bleed) / sw, (inv.f + bleed) / sh] as const;
};

/** A point of the set (world metres) in px of a 1080-wide frame, through the set's view and the lens; null behind the lens. */
const frameOf = (p: V3, view: SetView | null, lens: DOMMatrix, pixel: number) => {
  const at = projectDefault(p);
  if (!at) {
    return null;
  }
  const inView = view ? { x: view.toX + (at.x - view.fromX) * view.scale, y: view.toY + (at.y - view.fromY) * view.scale } : at;
  const q = lens.transformPoint(new DOMPoint(inView.x, inView.y));
  return [q.x / pixel, q.y / pixel] as const;
};

/** The scene's first point of light (a lantern) in px of a 1080-wide frame; null if it has none. */
const lampOf = (light: SceneLight, view: SetView | null, lens: DOMMatrix, pixel: number) => {
  const first = light.points[0];
  return first ? frameOf(first.pos, view, lens, pixel) : null;
};

/** A colour 0-1 as CSS at an alpha. */
const rgba01 = (c: Rgb01, a: number) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;

/**
 * A lamp of the set is a light, whatever ink the set drew it in: its warm core and the air round it laid over the
 * drawing (smooth, so the drawn rings of its glow go), the pool it throws on the wet stones under it, and its core
 * into the light the photography blooms, added. `at` is the lamp, `pool` the floor under it, in frame px; `size` how much longer the lens is than the wide shot's.
 */
const drawLamp = (
  under: Ctx2D,
  glow: Ctx2D,
  at: readonly [number, number],
  pool: { x: number; y: number; rx: number; ry: number } | null,
  color: Rgb01,
  size: number
) => {
  const [x, y] = at;
  const core = [1, 0.95, 0.86] as const;
  const warm = [Math.min(1, color[0] * 1.0), Math.min(1, color[1] * 1.12), Math.min(1, color[2] * 1.3)] as const;
  under.save();
  if (pool) {
    // the pool of light on the stones, flattened as the floor is
    under.save();
    under.translate(pool.x, pool.y);
    under.scale(1, pool.ry / pool.rx);
    // (coarse and laid in smoothed, as the air is below)
    const side = Math.max(8, Math.ceil(((pool.rx * 2) / AIR_COARSE) * Math.hypot(under.getTransform().a, under.getTransform().b)));
    lampPool = lampPool ?? document.createElement("canvas");
    lampPool.width = side;
    lampPool.height = side;
    const pctx = lampPool.getContext("2d");
    if (pctx) {
      const h = side / 2;
      const p = pctx.createRadialGradient(h, h, 0, h, h, h);
      // brightest under the lamp and falling away as a point's light does on a floor, so it is a pool, not a band
      for (const [t, a] of [
        [0, 0.5],
        [0.12, 0.42],
        [0.25, 0.28],
        [0.4, 0.15],
        [0.6, 0.06],
        [0.8, 0.02],
        [1, 0],
      ] as const) {
        p.addColorStop(t, rgba01(t < 0.2 ? warm : color, a));
      }
      pctx.fillStyle = p;
      pctx.fillRect(0, 0, side, side);
      under.imageSmoothingQuality = "high";
      under.drawImage(lampPool, -pool.rx, -pool.rx, pool.rx * 2, pool.rx * 2);
    }
    under.restore();
  }
  // the wet air round it: white-hot at the glass, the lamp's colour just round it, gone by a third of its reach, so
  // the night past it stays night (painted at a quarter of its size and laid in smoothed: a canvas dithers a wide
  // gradient, and the grade shows it)
  const R = LAMP_AIR * AIR_END * size;
  const side = Math.max(8, Math.ceil(((R * 2) / AIR_COARSE) * Math.hypot(under.getTransform().a, under.getTransform().b)));
  lampAir = lampAir ?? document.createElement("canvas");
  lampAir.width = side;
  lampAir.height = side;
  const actx = lampAir.getContext("2d");
  if (actx) {
    const h = side / 2;
    const g = actx.createRadialGradient(h, h, 0, h, h, h);
    // (the stops are of the air's own radius: the core a twentieth of the reach, the warm at 0.15 of it)
    for (const [t, c, a] of [
      [0, core, 1],
      [0.05, core, 1],
      [0.15, warm, 0.6],
      [0.2, color, 0.34],
      [0.25, color, 0.12],
      [0.3, color, 0],
    ] as const) {
      g.addColorStop(t / AIR_END, rgba01(c, a));
    }
    actx.fillStyle = g;
    actx.fillRect(0, 0, side, side);
    under.imageSmoothingQuality = "high";
    under.drawImage(lampAir, x - R, y - R, R * 2, R * 2);
  }
  under.restore();
  glow.save();
  glow.globalCompositeOperation = "lighter";
  const r = 60 * size;
  const c = glow.createRadialGradient(x, y, 0, x, y, r);
  c.addColorStop(0, rgba01(core, 1));
  c.addColorStop(0.5, rgba01(color, 0.8));
  c.addColorStop(1, rgba01(color, 0));
  glow.fillStyle = c;
  glow.fillRect(x - r, y - r, r * 2, r * 2);
  glow.restore();
};

/** How far a lamp's glow in the wet air reaches, in px of the wide shot. */
const LAMP_AIR = 520;
/** Where the air ends, a part of LAMP_AIR: past it the lamp lights only what it falls on (the pool, the figures). */
const AIR_END = 0.3;
/** How much coarser than the frame the air is painted before it is laid in. */
const AIR_COARSE = 4;
let lampAir: HTMLCanvasElement | null = null;
let lampPool: HTMLCanvasElement | null = null;

/** A place seen through a move of the picture (its roll, a fraction of a degree, left out). */
const movedBy = <P extends Placement>(cam: Camera, place: P): P => ({
  ...place,
  x: cam.ox + (place.x - cam.ox) * cam.scale + cam.tx,
  y: cam.oy + (place.y - cam.oy) * cam.scale + cam.ty,
  u: place.u * cam.scale,
});

/**
 * `JUICE: on`: the finished picture, before any lettering, is laid back through the living camera (engine/stage.ts)
 * and finished (render/juice.ts: the grade, what hangs in the air, the glow, the vignette and grain). `seen` is the
 * cast where the picture has it now (frame px), so nothing in the air crosses a face; `locked` says the shot's lens
 * does not push on its own. Returns the move, for the lettering's places; null without the header, the frame untouched.
 */
const juiced = (ctx: Ctx2D, episode: Episode, shot: Shot, localT: number, time: number, seen: readonly Placement[], locked: boolean): Camera | null => {
  if (episode.juice !== "on") {
    return null;
  }
  const cam = livingCamera(shot, localT, locked);
  const faces = seen
    .filter((place) => !((place as Partial<Staged>).hidden || place.subject.flags.includes("fg") || place.subject.id === "crowd"))
    .map((place) => {
      const at = movedBy(cam, place);
      const head = headOf(at, LOOK_TABLE[episode.cast[at.subject.id]?.look ?? ""]?.male ? MALE : FEMALE);
      return { x: head.x, y: head.y, r: at.u };
    });
  finishFrame(ctx, { shot, localT, time, cam, faces, night: Boolean(scene?.night) || shot.fx.includes("dark") });
  return cam;
};

/** The lettering's places, moved with the picture when the living camera moved it. */
const lettered = (cam: Camera | null, places: Placement[]) => (cam ? places.map((place) => movedBy(cam, place)) : places);

let insertCanvas: HTMLCanvasElement | null = null;

/** An object insert in the cel finish: the page's drawing of the thing, photographed as a set with nobody in front of it. */
const drawInsertPhotographed = (ctx: Ctx2D, episode: Episode, shot: Shot, localT: number, time: number, light: SceneLight) => {
  const { width, height } = ctx.canvas;
  insertCanvas = insertCanvas ?? document.createElement("canvas");
  if (insertCanvas.width !== width || insertCanvas.height !== height) {
    insertCanvas.width = width;
    insertCanvas.height = height;
  }
  const ictx = insertCanvas.getContext("2d");
  if (!ictx) {
    return;
  }
  ictx.setTransform(1, 0, 0, 1, 0, 0);
  ictx.clearRect(0, 0, width, height);
  ictx.setTransform(ctx.getTransform());
  setSwordLight(true);
  drawObjectShot(ictx, shot, localT, time);
  setSwordLight(false);
  drawSlash(ictx, shot, localT);
  const layers: PhotoLayers = { set: insertCanvas, setKey: "", setMatrix: [1, 0, 0, 1, 0, 0], under: null, mid: null, near: null, fx: null, glow: null, shade: null };
  const look = lookOf(shot, light, setMeanOf(insertCanvas, ""), { figures: false, seed: Math.round(time * 30), lamp: null });
  if (photoOn()) {
    photograph(ctx, layers, look);
  } else {
    photograph2d(ctx, layers, look);
  }
  drawTransitions(ctx, shot, localT);
  // (an insert pushes in on its own)
  juiced(ctx, episode, shot, localT, time, [], false);
  if (bare) {
    return;
  }
  drawLines(ctx, episode, shot, localT, time, []);
  drawChrome(ctx, episode, time);
};

/**
 * The cel finish: the set, what lies on it, the figures by depth, the light
 * and the effects are each drawn onto their own layer, and the photography
 * (photo/: the GPU, or Canvas 2D under PHOTO=2d) puts them together under
 * the scene's one light: depth of field, floor shadows, light gradient,
 * bloom and the grade. Captions go on after, never graded.
 */
const drawPhotographed = (ctx: Ctx2D, episode: Episode, shot: Shot, localT: number, time: number, light: SceneLight) => {
  const places = placeSubjects(shot);
  const cam = cameraOf(shot, localT);
  const drawnT = shot.fx.includes("freeze") ? localT : Math.floor(localT * 12) / 12;
  const { width, height } = ctx.canvas;
  const pixel = width / W;
  const has = (name: string) => shot.fx.includes(name);
  const view = setViewOf(shot, places);
  setWeatherLive(true);
  const set = setFor(ctx, shot, localT, time, view);
  setWeatherLive(false);
  // the set's lens: set px to canvas px, the camera's parallax at half depth
  ctx.save();
  applyCamera(ctx, cam, 0.5);
  const lens = ctx.getTransform();
  ctx.restore();
  const setMatrix = setMatrixOf(lens, width, height, W + BLEED * 2, H + BLEED * 2, BLEED);
  const planes = photoPlanes(ctx);
  const { under, mid, near, fx, glow, shade } = planes;
  const used = { under: false, near: false, shade: false, glow: false };

  // on the set, under the cast: a crowd, bokeh, the page's backdrops, focus lines, a circle's back, the far rain
  const crowded = shot.subjects.some((s) => s.id === "crowd");
  if (crowded) {
    under.save();
    applyCamera(under, cam, 0.85);
    drawCrowd(under, shot, time);
    under.restore();
  }
  if (has("bokeh") || shot.location === "ballroom") {
    drawBokeh(under, shot.index, time, "#fff0c8");
  }
  drawMangaBackdrop(under, shot, places);
  if (has("speedlines") || has("snap-zoom")) {
    const first = focusOf(places);
    const dark = shot.location === "roses" || shot.location === "sky" || shot.location === "black";
    drawFocusLines(under, first ? first.x : W / 2, first ? first.y : H * 0.45, shot.index, time, focusColor("cel", dark, has("speedlines") || has("impact") || has("shake")));
  }
  const spot = circleSpot(places);
  const lead = focusOf(places);
  under.save();
  applyCamera(under, cam);
  drawCircleBack(under, shot, spot, localT, time);
  if (lead) {
    drawCircleAir(under, shot, { x: lead.x, y: lead.y + lead.u * 0.4 }, lead.u * 2.8, localT, time);
  }
  under.restore();
  const rain = drawWeather(under, shot, localT, "far");
  // the scene's lamp, lit (it also puts a warm rim on whoever stands near it: drawCast)
  const lamp = lampOf(light, view, lens, pixel);
  const lampPoint = light.points[0];
  lampNow = lamp ? { x: lamp[0], y: lamp[1], size: (view?.scale ?? 1) * lens.a } : null;
  if (lamp && lampPoint) {
    const [px, py, pz] = lampPoint.pos;
    const c = frameOf([px + 0.3, 0, pz], view, lens, pixel);
    const side = frameOf([px + 2, 0, pz], view, lens, pixel);
    const back = frameOf([px + 0.3, 0, pz + 1.6], view, lens, pixel);
    const front = frameOf([px + 0.3, 0, Math.max(0.5, pz - 1.6)], view, lens, pixel);
    const pool = c && side && back && front ? { x: c[0], y: c[1], rx: Math.abs(side[0] - c[0]), ry: Math.abs(front[1] - back[1]) * 0.5 } : null;
    drawLamp(under, glow, lamp, pool, lampPoint.color, lampNow?.size ?? 1);
    used.glow = true;
  }

  // the cast, each figure on its plane, its shadow under it
  const castUsed = { near: false, under: false, shade: false, glow: false };
  mid.save();
  near.save();
  applyCamera(mid, cam);
  applyCamera(near, cam);
  under.save();
  applyCamera(under, cam);
  const staged = stageAt(shot, drawnT);
  const being = summoned(shot, localT);
  // a legendary blade's light is the photography's: bloomed, not inked
  setSwordLight(true);
  bladeHalo = null;
  if (being >= 1) {
    drawCast(mid, episode, shot, staged, localT, time, drawnT, { mid, near, under, shade, glow, used: castUsed });
  } else if (being > 0) {
    drawSummoned(mid, episode, shot, staged, localT, time, drawnT, being);
  }
  setSwordLight(false);
  under.restore();
  mid.restore();
  near.restore();
  used.near = castUsed.near;
  used.shade = castUsed.shade;
  used.glow = used.glow || castUsed.glow;

  // light over the figures: headlights with their flare, shafts of sun
  if (setLamps.length > 0) {
    drawLamps(glow, cam, true);
    used.glow = true;
  }
  if (has("godrays")) {
    drawGodrays(glow, shot, localT);
    used.glow = true;
  }

  // over everything: a circle's front, the [Repair], overlays, the slash, the near rain
  fx.save();
  applyCamera(fx, cam);
  drawCircleFront(fx, shot, spot, localT, time);
  const repairAge = ageOf(shot, "repair", localT, REPAIR_AT);
  if (repairAge > -90) {
    drawRepairFlash(fx, repairSpot(episode, shot, staged, drawnT, places), lead ? lead.u * 0.5 : 40, repairAge, time, `${shot.index}`);
  }
  fx.restore();
  drawOverlays(fx, shot, places, localT, time);
  drawSlash(fx, shot, localT);
  drawWeather(fx, shot, localT, "near");
  if (bladeHalo) {
    // the drops falling through a blade's light catch it
    drawWeatherLit(under, shot, localT, "far", bladeHalo);
    drawWeatherLit(fx, shot, localT, "near", bladeHalo);
    bladeHalo = null;
  }

  const figures = places.length > 0 && being > 0;
  const underUsed = rain || Boolean(lamp) || castUsed.under || crowded || shot.location === "ballroom" || FX_UNDER.some(has);
  const fxUsed = rain || repairAge > -90 || FX_OVER.some(has);
  const layers: PhotoLayers = {
    set,
    setKey,
    setMatrix,
    under: underUsed ? (planeCanvases.under ?? null) : null,
    mid: figures ? (planeCanvases.mid ?? null) : null,
    near: used.near ? (planeCanvases.near ?? null) : null,
    fx: fxUsed ? (planeCanvases.fx ?? null) : null,
    glow: used.glow ? (planeCanvases.glow ?? null) : null,
    shade: used.shade ? (planeCanvases.shade ?? null) : null,
  };
  const look = lookOf(shot, light, setMeanOf(set, setKey), { figures, seed: Math.round(time * 30), lamp, lampSize: lampNow?.size ?? 1 });
  lampMetered = lampNow;
  lampNow = null;
  if (photoOn()) {
    photograph(ctx, layers, look);
  } else {
    photograph2d(ctx, layers, look);
  }

  if (has("freeze")) {
    drawFreeze(ctx, localT);
  }
  if (has("flashback")) {
    drawMemory(ctx);
  }
  drawTransitions(ctx, shot, localT);
  // (a 2D set pushes in on its own: layout.ts cameraAt)
  const living = juiced(ctx, episode, shot, localT, time, staged.map((place) => movedBy(cam, place)), false);
  if (bare) {
    return;
  }
  if (has("end")) {
    drawEndCard(ctx, episode, localT);
    return;
  }
  drawLines(ctx, episode, shot, localT, time, lettered(living, captionPlaces(shot)));
  drawChrome(ctx, episode, time);
};

// ---------------------------------------------------------------- the cel finish in a 3D set

/** How far back the page's vehicles stand (page/vehicle.ts DEPTH), metres from the wide shot's lens. */
const VEHICLE_DEPTH = { near: 7.5, mid: 13, far: 42 } as const;

/** Drawn this frame: a vehicle built in 3D, which keeps the set from being held as it was. */
let world3dVehicle = false;

/**
 * The lorry as the truck set builds it (render/set3d's 'truck' set, its face TRUCK_FACE m down the road from that
 * set's lens, head on to it, `half` wide each side of the lane's middle, `top` tall, `long` from face to tail).
 */
const TRUCK_SET = { face: 7.5, half: 1.6, top: 3.9, long: 9.4, lamp: { across: 0.86, up: 0.83 } } as const;

let truckCanvas: HTMLCanvasElement | null = null;
let truckMask: HTMLCanvasElement | null = null;

/**
 * A truck among a shot's subjects, in 3D: the truck set photographed by a lens stood to its lorry as this shot's
 * lens stands to where the script put the truck (its distance and its place across the wide shot, head on to the
 * lens), and only the lorry kept, the pixels whose depth puts them inside its box and nearer than this set; laid
 * into the set's picture and its depth. Returns its headlights in frame px.
 */
const truckIn3d = (
  sctx: Ctx2D,
  w: ShotWorld,
  spot: NonNullable<Shot["vehicles"]>[number],
  floorY: number,
  depth: NonNullable<World3d["depth"]>,
  time: number
) => {
  const rest = w.rest;
  const { right: rr, back: rb } = axesOf(rest);
  const rLen = Math.hypot(rr[0], rr[2]) || 1;
  const bLen = Math.hypot(rb[0], rb[2]) || 1;
  const z = VEHICLE_DEPTH[spot.depth];
  const across = ((spot.x * W - W / 2) * z) / 2380;
  // the truck's face on the floor, and the way it faces: at the lens at rest
  const face: Pt3 = [rest.pos[0] + (rr[0] / rLen) * across - (rb[0] / bLen) * z, floorY, rest.pos[2] + (rr[2] / rLen) * across - (rb[2] / bLen) * z];
  const fLen = Math.hypot(rest.pos[0] - face[0], rest.pos[2] - face[2]) || 1;
  const fwd: Pt3 = [(rest.pos[0] - face[0]) / fLen, 0, (rest.pos[2] - face[2]) / fLen];
  const side: Pt3 = [fwd[2], 0, -fwd[0]];
  const handle = loadSet("truck");
  const tFloor = floorAt(handle, 0, TRUCK_SET.face);
  const tFace: Pt3 = [0, tFloor, TRUCK_SET.face];
  const tFwd: Pt3 = [0, 0, -1];
  const tSide: Pt3 = [tFwd[2], 0, -tFwd[0]];
  const along = (p: readonly number[]) => {
    const d = [(p[0] ?? 0) - face[0], (p[1] ?? 0) - face[1], (p[2] ?? 0) - face[2]];
    const a = d[0] * fwd[0] + d[2] * fwd[2];
    const b = d[0] * side[0] + d[2] * side[2];
    return [tFace[0] + a * tFwd[0] + b * tSide[0], tFace[1] + d[1], tFace[2] + a * tFwd[2] + b * tSide[2]] as Pt3;
  };
  const cam = w.cam;
  const tCam: WorldCam = { pos: along(cam.pos), target: along(cam.target), fovY: cam.fovY, ...(cam.roll === undefined ? {} : { roll: cam.roll }) };
  const { width, height } = sctx.canvas;
  truckCanvas = truckCanvas ?? document.createElement("canvas");
  if (truckCanvas.width !== width || truckCanvas.height !== height) {
    truckCanvas.width = width;
    truckCanvas.height = height;
  }
  const tctx = truckCanvas.getContext("2d");
  if (!tctx) {
    return [];
  }
  const painted = renderSet(handle, tCam, time, tctx, { depth: true, moving: w.moving, rain: { from: 1e5 } });
  const td = painted.depth;
  if (!td || td.length !== depth.data.length) {
    return [];
  }
  // the lorry's pixels: where the depth puts the point inside its box, nearer than this set
  const dw = depth.width;
  const dh = depth.height;
  truckMask = truckMask ?? document.createElement("canvas");
  if (truckMask.width !== dw || truckMask.height !== dh) {
    truckMask.width = dw;
    truckMask.height = dh;
  }
  const mctx = truckMask.getContext("2d");
  if (!mctx) {
    return [];
  }
  const mask = mctx.createImageData(dw, dh);
  const { right, up, back } = axesOf(tCam);
  const f = focalOf(tCam);
  for (let j = 0; j < dh; j += 1) {
    const sy = (H / 2 - ((j + 0.5) * H) / dh) / f;
    for (let i = 0; i < dw; i += 1) {
      const k = j * dw + i;
      const dz = td[k] ?? 1e9;
      if (dz > 400 || dz >= (depth.data[k] ?? 1e9) - 0.05) {
        continue;
      }
      const sx = (((i + 0.5) * W) / dw - W / 2) / f;
      const px = tCam.pos[0] + dz * (-back[0] + right[0] * sx + up[0] * sy);
      const py = tCam.pos[1] + dz * (-back[1] + right[1] * sx + up[1] * sy) - tFloor;
      const pz = tCam.pos[2] + dz * (-back[2] + right[2] * sx + up[2] * sy);
      if (Math.abs(px) <= TRUCK_SET.half && py > 0.03 && py < TRUCK_SET.top && pz > TRUCK_SET.face - 0.6 && pz < TRUCK_SET.face + TRUCK_SET.long) {
        mask.data[k * 4 + 3] = 255;
        depth.data[k] = dz;
      }
    }
  }
  mctx.putImageData(mask, 0, 0);
  // on this set's road: the dark under the lorry, and its headlights' beams laid along the wet road toward the lens
  const pixel = width / W;
  const onFloor = (a: number, b: number): Pt3 => [face[0] + fwd[0] * a + side[0] * b, floorY + 0.005, face[2] + fwd[2] * a + side[2] * b];
  const poly = (pts: Pt3[]) => {
    const q = pts.map((p) => project(cam, p));
    if (q.some((v) => !v)) {
      return false;
    }
    sctx.beginPath();
    for (const [i, v] of q.entries()) {
      if (v) {
        if (i === 0) {
          sctx.moveTo(v.x * pixel, v.y * pixel);
        } else {
          sctx.lineTo(v.x * pixel, v.y * pixel);
        }
      }
    }
    sctx.closePath();
    return true;
  };
  const near = Math.max(1, fLen - 1.2);
  sctx.save();
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.filter = `blur(${Math.round(6 * pixel)}px)`;
  sctx.fillStyle = "rgba(0,0,0,0.6)";
  if (poly([onFloor(0.25, -1.35), onFloor(0.25, 1.35), onFloor(-TRUCK_SET.long, 1.35), onFloor(-TRUCK_SET.long, -1.35)])) {
    sctx.fill();
  }
  if (spot.lights) {
    sctx.globalCompositeOperation = "lighter";
    sctx.filter = `blur(${Math.round(14 * pixel)}px)`;
    const lampAt = project(cam, onFloor(0, 0));
    const nearAt = project(cam, onFloor(near, 0));
    for (const sgn of [-1, 1]) {
      const x0 = sgn * TRUCK_SET.lamp.across;
      if (lampAt && nearAt && poly([onFloor(0.1, x0 - 0.3), onFloor(0.1, x0 + 0.3), onFloor(near, sgn * 3.4), onFloor(near, sgn * 0.2)])) {
        const g = sctx.createLinearGradient(lampAt.x * pixel, lampAt.y * pixel, nearAt.x * pixel, nearAt.y * pixel);
        g.addColorStop(0, "rgba(255,244,214,0.42)");
        g.addColorStop(0.45, "rgba(255,244,214,0.12)");
        g.addColorStop(1, "rgba(255,244,214,0)");
        sctx.fillStyle = g;
        sctx.fill();
      }
      // and each lamp broken in the wet, a streak down the road under it
      if (lampAt && nearAt && poly([onFloor(0.1, x0 - 0.12), onFloor(0.1, x0 + 0.12), onFloor(6, x0 + 0.2), onFloor(6, x0 - 0.2)])) {
        const g = sctx.createLinearGradient(lampAt.x * pixel, lampAt.y * pixel, nearAt.x * pixel, nearAt.y * pixel);
        g.addColorStop(0, "rgba(255,248,232,0.55)");
        g.addColorStop(0.5, "rgba(255,248,232,0)");
        sctx.fillStyle = g;
        sctx.fill();
      }
    }
  }
  sctx.restore();
  tctx.save();
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = "destination-in";
  tctx.imageSmoothingEnabled = true;
  tctx.drawImage(truckMask, 0, 0, width, height);
  tctx.restore();
  sctx.save();
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.drawImage(truckCanvas, 0, 0);
  sctx.restore();
  // its headlights, where the lens sees them, as big as a lens of the lamp's size there
  const lamps: { x: number; y: number; r: number }[] = [];
  if (spot.lights) {
    for (const s of [-1, 1]) {
      const at: Pt3 = [face[0] + side[0] * s * TRUCK_SET.lamp.across, floorY + TRUCK_SET.lamp.up, face[2] + side[2] * s * TRUCK_SET.lamp.across];
      const q = project(cam, at);
      if (q) {
        lamps.push({ x: q.x, y: q.y, r: (0.09 * focalOf(cam)) / q.depth });
      }
    }
  }
  return lamps;
};

/**
 * The vehicles written among a shot's subjects, in a 3D set: the page's drawing of each (page/vehicle.ts, in the
 * wide shot's lens) laid into the shot's lens on the plane it stands on, fitted at three points of that plane. The
 * vehicle stays a drawing; its place, size and the way the lens sees its plane are the world's. Returns its lit
 * headlights in frame px.
 */
const drawVehicles3d = (sctx: Ctx2D, shot: Shot, w: ShotWorld, floorY: number, pixel: number, depth: World3d["depth"], time: number) => {
  const cam = w.cam;
  const night = shot.fx.includes("dark") || !shot.location.endsWith("-dawn");
  const lamps: { x: number; y: number; r: number }[] = [];
  world3dVehicle = false;
  // the page's wide lens stood where this one stands, at its eye height, looking level the way this one looks: the
  // vehicle keeps its place across the frame and its distance, as the script wrote them
  const { right, back } = axesOf(cam);
  const rLen = Math.hypot(right[0], right[2]) || 1;
  const bLen = Math.hypot(back[0], back[2]) || 1;
  const eye = cam.pos[1] - floorY;
  for (const spot of shot.vehicles ?? []) {
    const z = VEHICLE_DEPTH[spot.depth];
    // a point of the wide shot's set (px) on the plane z metres in front of its lens, in the world
    const world = (px: number, py: number): [number, number, number] => {
      const across = ((px - W / 2) * z) / 2380;
      const up = eye - ((py - 930) * z) / 2380;
      return [cam.pos[0] + (right[0] / rLen) * across - (back[0] / bLen) * z, floorY + up, cam.pos[2] + (right[2] / rLen) * across - (back[2] / bLen) * z];
    };
    const cx = spot.x * W;
    if (spot.kind === "truck" && depth) {
      lamps.push(...truckIn3d(sctx, w, spot, floorY, depth, time));
      world3dVehicle = true;
      continue;
    }
    const from = [
      { x: cx - 300, y: 930 },
      { x: cx + 300, y: 930 },
      { x: cx, y: 330 },
    ] as const;
    const to = from.map((p) => project(cam, world(p.x, p.y)));
    const [a, b, c] = to;
    if (!(a && b && c)) {
      continue;
    }
    const m = affineOf(from, [a, b, c]);
    if (!m) {
      continue;
    }
    const k = Math.hypot(m[0], m[1]);
    sctx.save();
    sctx.setTransform(m[0] * pixel, m[1] * pixel, m[2] * pixel, m[3] * pixel, m[4] * pixel, m[5] * pixel);
    const lit = drawVehicle(sctx, { kind: spot.kind, lights: spot.lights, depth: spot.depth, low: spot.low, x: spot.x, driverWords: [], door: false }, vehiclePen(2 / k), night);
    sctx.restore();
    if (spot.lights) {
      lamps.push(...lit.lamps.map((p) => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5], r: lit.r * k })));
    }
  }
  return lamps;
};

/** The floor ring of a summoning in a 3D set: round the feet of everyone standing, on the floor as the lens sees it. */
const circleSpot3d = (w: ShotWorld): CircleSpot | null => {
  const standing = w.figures.filter((f) => !f.place.subject.flags.includes("fg"));
  if (standing.length === 0) {
    return null;
  }
  const n = standing.length;
  const centre: [number, number, number] = [0, 0, 0];
  for (const f of standing) {
    centre[0] += f.stood.feet[0] / n;
    centre[1] += f.stood.feet[1] / n;
    centre[2] += f.stood.feet[2] / n;
  }
  const { right, back } = axesOf(w.cam);
  const r = Math.hypot(right[0], right[2]) || 1;
  const across: [number, number, number] = [right[0] / r, 0, right[2] / r];
  const b = Math.hypot(back[0], back[2]) || 1;
  const toward: [number, number, number] = [back[0] / b, 0, back[2] / b];
  const spread = Math.max(...standing.map((f) => Math.abs((f.stood.feet[0] - centre[0]) * across[0] + (f.stood.feet[2] - centre[2]) * across[2])));
  const R = Math.max(spread + 0.5, 0.6);
  const at = (dx: number, dz: number) => project(w.cam, addV(centre, [across[0] * dx + toward[0] * dz, 0, across[2] * dx + toward[2] * dz]));
  const c = at(0, 0);
  const l = at(-R, 0);
  const rr = at(R, 0);
  const near = at(0, R);
  const far = at(0, -R);
  if (!(c && l && rr && near && far)) {
    return null;
  }
  const half = Math.abs(rr.x - l.x) / 2;
  return { c: { x: c.x, y: (near.y + far.y) / 2 }, R: half, squash: clamp(Math.abs(near.y - far.y) / (2 * half), 0.12, 1) };
};

/** The figure in focus: whoever is speaking, else the one the layout leads with. Metres along the lens's axis. */
const focusDepthOf = (w: ShotWorld, shot: Shot, localT: number) => {
  const said = shot.lines.find((l) => l.kind === "say" && localT >= l.start && localT < l.end);
  const speaker = said ? w.figures.find((f) => f.place.subject.id === said.speakerId && !f.place.subject.flags.includes("fg")) : undefined;
  return speaker?.depth ?? w.focusDepth ?? w.figures.find((f) => !f.place.subject.flags.includes("fg"))?.depth ?? null;
};

/** The set's softness behind the figure in focus, by framing: frame px (at 1080 wide) of what is very far behind. */
const SET_BLUR: Record<string, number> = { WS: 0.8, MS: 2.5, CU: 5, ECU: 7 };

/** How many frames were moved from their drawing's, drawn at their own moment between drawings, or drawn as they are (for measuring). */
export const inbetweenStats = { moved: 0, drawn: 0, own: 0 };
/** The shot whose last frame between drawings could not be moved. */
let failedIn: Shot | null = null;

let set3dCanvas: HTMLCanvasElement | null = null;
let set3dKey = "";
let set3dSerial = 0;

/**
 * The cel finish in a 3D set (render/set3d): the set painted through the shot's one world lens (engine/camera.ts),
 * its depth of field on the figure in focus; the figures stood on its floor where the lens sees them, leaning as its
 * verticals do, lit by its light (light.ts sceneLightIn3d), their shadows laid on its floor along that light, hidden
 * where the set stands in front of them; then the effects, the rain in front, and the photography, as on a 2D set.
 */
const drawPhotographed3d = (ctx: Ctx2D, episode: Episode, shot: Shot, localT: number, time: number, base: SceneLight) => {
  const drawnT = shot.fx.includes("freeze") ? localT : Math.floor(localT * 12) / 12;
  const { width, height } = ctx.canvas;
  const pixel = width / W;
  const has = (name: string) => shot.fx.includes(name);
  const staged = stageAt(shot, drawnT);
  // a frame between two drawings in a camera move is its drawing's own frame, seen through the drawing's lens (its
  // figures and set already made, kept) and moved after to where this frame's lens sees it (inbetween.ts)
  const atDrawing = !has("freeze") && localT - drawnT < 1e-6;
  const lensNow = atDrawing || has("freeze") ? null : lensAt(episode, shot, localT, staged);
  const between = photoOn() && lensNow !== null && !sameLens(lensNow, lensAt(episode, shot, drawnT, staged));

  // the set through the lens, in focus on whoever is speaking, the rain behind the figures only
  set3dCanvas = set3dCanvas ?? document.createElement("canvas");
  if (set3dCanvas.width !== width || set3dCanvas.height !== height) {
    set3dCanvas.width = width;
    set3dCanvas.height = height;
  }
  const sctx = set3dCanvas.getContext("2d");
  if (!sctx) {
    throw new Error("final: no 2D context for the 3D set");
  }
  const plan = (lensT: number) => {
    const w0 = shotWorldOf(episode, shot, localT, staged, lensT);
    const h0 = loadSet(w0.setId);
    const f0 = focusDepthOf(w0, shot, localT);
    const front = w0.figures.filter((f) => !f.place.subject.flags.includes("fg")).map((f) => Math.min(f.depthFeet, f.depth));
    const blur = f0 === null ? 0 : (SET_BLUR[shot.framing] ?? 2.5);
    // (a drawing's lens in motion is kept for the frames between drawings seen through it)
    const kept = lensT === drawnT && w0.moving;
    const opts = {
      depth: true,
      moving: w0.moving,
      ...(kept ? { keep: true } : {}),
      ...(f0 === null || blur === 0 ? {} : { focus: f0, blur }),
      ...(h0.animated && front.length > 0 ? { rain: { from: Math.max(0, Math.min(...front) - 0.3) } } : {}),
    };
    return { world: w0, handle: h0, focus: f0, opts, kept };
  };
  const paint = (p: ReturnType<typeof plan>) => renderSet(p.handle, p.world.cam, time, sctx, p.opts);
  let planned = plan(between || atDrawing ? drawnT : localT);
  let warp: Homography | null = null;
  let painted: ReturnType<typeof paint> | null = null;
  if (between && lensNow) {
    // tried on the drawing's kept depth before anything is painted (painted only when it is not kept)
    let d = keptDepth(planned.handle, planned.world.cam, time, sctx, planned.opts);
    // (a drawing with no frame of its own is painted for its first frame between, unless the last frame between in
    // this shot could not be moved: a lens that travels fails again, and would have the set painted twice)
    if (!d && failedIn !== shot) {
      painted = paint(planned);
      d = painted.depth ?? null;
    }
    const dw = d ? Math.round(width * Math.sqrt(d.length / (width * height))) : 0;
    warp = d && dw > 0 ? lensWarp(lensNow, planned.world.cam, planned.world.figures, { data: d, width: dw, height: Math.round(d.length / dw) }) : null;
    failedIn = warp ? null : shot;
    if (!warp) {
      // (no one move of the picture will do: the frame is drawn at its own moment)
      planned = plan(localT);
      painted = null;
    }
  }
  painted = painted ?? paint(planned);
  inbetweenStats[warp ? "moved" : between ? "drawn" : "own"] += 1;
  const { world, handle, focus, kept: keptLens } = planned;
  const setLight = lightOf(handle);
  const light = sceneLightIn3d(base, setLight, axesOf(world.rest));
  scene = light;
  const byPlace = new Map<Staged, FigureIn3d>();
  const seenStaged = staged.map((st, i) => {
    const f = world.figures.find((g) => g.index === i);
    if (!f) {
      return st;
    }
    byPlace.set(f.place, f);
    return f.place;
  });
  const places = seenStaged as Placement[];
  if (!painted.timing.cached || set3dKey === "") {
    set3dSerial += 1;
    set3dKey = world.moving && !keptLens ? "" : `3d:${set3dSerial}`;
  }
  const depthData = painted.depth ?? null;
  let depth: World3d["depth"] = null;
  if (depthData) {
    const k = Math.sqrt(depthData.length / (width * height));
    const dw = Math.round(width * k);
    // a truck is written into the depth it stands in: into a copy, since a held set hands back its kept frame's
    const own = shot.vehicles?.some((v) => v.kind === "truck") ? new Float32Array(depthData) : depthData;
    depth = { data: own, width: dw, height: Math.round(depthData.length / dw) };
  }
  // a vehicle among the subjects stands on the set's floor: the truck as the truck set builds it, the rest drawn
  setLamps = shot.vehicles?.length ? drawVehicles3d(sctx, shot, world, world.stage.centre[1], pixel, depth, time) : [];
  if (world3dVehicle) {
    set3dKey = "";
  }
  // what throws the figures' shadows: the scene's lamp where it has one (the alley's lantern), else the set's sun or
  // moon, as dark as that light is strong against the rest (and through the doors only as far as they are open)
  const lamp3: [number, number, number] | null = light.points[0] ? [-light.points[0].pos[0], light.points[0].pos[1], light.points[0].pos[2]] : null;
  const keyLum = setLight.key[0] * 0.3 + setLight.key[1] * 0.59 + setLight.key[2] * 0.11;
  const fillLum = setLight.fill[0] * 0.3 + setLight.fill[1] * 0.59 + setLight.fill[2] * 0.11;
  const doorway = shot.location === "doors" ? doorOpenAt(shot, localT) : 1;
  const strength = lamp3 ? 0.55 : clamp((keyLum / Math.max(0.05, keyLum + fillLum)) * 1.2, 0, 0.7) * doorway;
  world3d = { world, byPlace, depth, sun: lamp3 ? null : setLight.keyDir, lamp: lamp3, strength };

  const planes = photoPlanes(ctx);
  const { under, mid, near, fx, glow, shade } = planes;
  const used = { under: false, near: false, shade: false, glow: false };
  const lead = focusOf(places);

  // the dragon behind the cast (its fire, its roar, its dust), its tail and the sky's cut over them, the fires on the road
  const leadFloor = lead ? (byPlace.get(lead as Staged)?.floor ?? null) : null;
  const dragon = drawDragon(under, fx, glow, shot, localT, time, { seen: (p) => project(world.cam, p), pos: world.cam.pos, target: world.cam.target }, lead ? { x: lead.x, y: lead.y, u: lead.u } : null);
  const burning = drawBurning(under, fx, glow, shot, time, leadFloor ? leadFloor.y : H * 0.66);
  if (dragon.glow || burning) {
    used.glow = true;
  }

  // on the set, under the cast: a crowd, bokeh, focus lines, a circle's back
  const crowded = shot.subjects.some((s) => s.id === "crowd");
  if (crowded) {
    drawCrowd(under, shot, time);
  }
  if (has("bokeh")) {
    drawBokeh(under, shot.index, time, "#fff0c8");
  }
  drawMangaBackdrop(under, shot, places);
  if (has("speedlines") || has("snap-zoom")) {
    const dark = shot.location === "sky" || shot.location === "black";
    drawFocusLines(under, lead ? lead.x : W / 2, lead ? lead.y : H * 0.45, shot.index, time, focusColor("cel", dark, has("speedlines") || has("impact") || has("shake")));
  }
  const spot = circleSpot3d(world) ?? circleSpot(places);
  drawCircleBack(under, shot, spot, localT, time);
  if (lead) {
    drawCircleAir(under, shot, { x: lead.x, y: lead.y + lead.u * 0.4 }, lead.u * 2.8, localT, time);
  }
  // rain in the near air the set leaves out (a set without rain of its own keeps the drawn rain behind the figures too)
  const rainFar = handle.animated ? false : drawWeather(under, shot, localT, "far");
  // the scene's lamp, where the lens sees it: its warm edge on whoever stands near it (drawCast); at night in a set
  // with no lamp of the scene's own, the set's warm lamp nearest the figure in focus
  const lampAt = lamp3 ? lampSeen(world, lamp3) : base.night ? nearLampOf(setLight.practicals ?? [], world) : null;
  lampNow = lampAt ? { x: lampAt.x, y: lampAt.y, size: (world.focal * 4) / (2380 * Math.max(1, focus ?? 4)), at3: lampAt.at3 } : null;

  // the scene's kerb, where its sitter sat: part of the set from then on
  const kerb = kerbOf(episode, shot);
  if (kerb && world3d) {
    drawKerb3d(under, shade, world3d, kerb, light, set3dCanvas);
  }
  // the cast, each figure on its plane, its shadows under it
  const castUsed = { near: false, under: Boolean(kerb), shade: false, glow: false };
  const being = summoned(shot, localT);
  setSwordLight(true);
  bladeHalo = null;
  if (being >= 1) {
    drawCast(mid, episode, shot, seenStaged, localT, time, drawnT, { mid, near, under, shade, glow, used: castUsed });
  } else if (being > 0) {
    drawSummoned(mid, episode, shot, seenStaged, localT, time, drawnT, being);
  }
  setSwordLight(false);
  used.near = castUsed.near;
  used.shade = castUsed.shade || Boolean(kerb);
  used.glow = castUsed.glow || dragon.glow || burning;

  // light over the figures: headlights with their flare, shafts of sun
  if (setLamps.length > 0) {
    drawLamps(glow, null, true);
    used.glow = true;
  }
  if (has("godrays")) {
    drawGodrays(glow, shot, localT);
    used.glow = true;
  }

  // over everything: a circle's front, the [Repair], overlays, the slash, the near rain
  drawCircleFront(fx, shot, spot, localT, time);
  const repairAge = ageOf(shot, "repair", localT, REPAIR_AT);
  if (repairAge > -90) {
    drawRepairFlash(fx, repairSpot(episode, shot, seenStaged, drawnT, places), lead ? lead.u * 0.5 : 40, repairAge, time, `${shot.index}`);
  }
  drawOverlays(fx, shot, places, localT, time);
  drawSlash(fx, shot, localT);
  const rainNear = drawWeather(fx, shot, localT, "near");
  if (bladeHalo) {
    drawWeatherLit(fx, shot, localT, "near", bladeHalo);
    bladeHalo = null;
  }
  world3d = null;

  const figures = places.length > 0 && being > 0;
  const underUsed = rainFar || castUsed.under || crowded || dragon.under || burning || FX_UNDER.some(has);
  const fxUsed = rainNear || repairAge > -90 || dragon.fx || burning || FX_OVER.some(has);
  const layers: PhotoLayers = {
    set: set3dCanvas,
    setKey: set3dKey,
    setMatrix: [1, 0, 0, 1, 0, 0],
    under: underUsed ? (planeCanvases.under ?? null) : null,
    mid: figures ? (planeCanvases.mid ?? null) : null,
    near: used.near ? (planeCanvases.near ?? null) : null,
    fx: fxUsed ? (planeCanvases.fx ?? null) : null,
    glow: used.glow ? (planeCanvases.glow ?? null) : null,
    shade: used.shade ? (planeCanvases.shade ?? null) : null,
    warp: warp && !stillMap(warp) ? inCanvas(warp, pixel) : null,
  };
  // (the set is in focus where it should be already, and exposed as its painter left it: the photography adds no blur
  // of its own to it and does not bend its mid curve to the 2D set's median)
  const look = { ...lookOf(shot, light, setMeanOf(set3dCanvas, set3dKey), { figures, seed: Math.round(time * 30), lamp: null }), bgBlur: 0, gammaRange: [1, 1] as const };
  lampMetered = lampNow;
  lampNow = null;
  if (photoOn()) {
    photograph(ctx, layers, look);
  } else {
    photograph2d(ctx, layers, look);
  }
  if (has("freeze")) {
    drawFreeze(ctx, localT);
  }
  if (has("flashback")) {
    drawMemory(ctx);
  }
  drawTransitions(ctx, shot, localT);
  const living = juiced(ctx, episode, shot, localT, time, places, true);
  if (bare) {
    return;
  }
  if (has("end")) {
    drawEndCard(ctx, episode, localT);
    return;
  }
  drawLines(ctx, episode, shot, localT, time, lettered(living, placesIn3d(episode, shot, localT, captionPlaces(shot))));
  drawChrome(ctx, episode, time);
};

/** Which frame of the render this is, when the caller knows: for what is drawn fresh every frame (rain, dither). */
export type FinalOpts = { frame?: number; fps?: number };

export const drawFinal = (
  ctx: Ctx2D,
  episode: Episode,
  shot: Shot,
  localT: number,
  time: number,
  _opts?: FinalOpts
) => {
  const style = styleNow();
  // the cel finish is photographed under the scene's light; the printed finishes keep their inks
  scene = style === "cel" ? sceneLightOf(shot.location, shot.fx) : null;
  if (scene) {
    if (shot.object) {
      drawInsertPhotographed(ctx, episode, shot, localT, time, scene);
    } else if (SETS_ENV !== "2d" && shotIn3d(shot)) {
      drawPhotographed3d(ctx, episode, shot, localT, time, scene);
    } else {
      drawPhotographed(ctx, episode, shot, localT, time, scene);
    }
    return;
  }
  const places = placeSubjects(shot);
  const cam = cameraOf(shot, localT);
  const ending = shot.fx.includes("end");
  // the cast is animated on twos, as drawn animation is; the camera stays smooth
  const drawnT = shot.fx.includes("freeze") ? localT : Math.floor(localT * 12) / 12;

  const pixel = ctx.canvas.width / W;
  const closeUp = shot.framing === "CU" || shot.framing === "ECU";
  if (shot.object) {
    // an object insert: the page's drawing of the thing on its surface fills the frame
    drawObjectShot(ctx, shot, localT, time);
    drawSlash(ctx, shot, localT);
    drawVignette(ctx, 0.2);
    drawTransitions(ctx, shot, localT);
    juiced(ctx, episode, shot, localT, time, [], false);
    drawLines(ctx, episode, shot, localT, time, []);
    drawChrome(ctx, episode, time);
    return;
  }
  ctx.save();
  applyCamera(ctx, cam, 0.5);
  // shallow depth of field: the set goes soft behind a close-up
  const soft = places.length > 0 ? (closeUp ? 7 : 1.2) : 0;
  if (soft > 0) {
    ctx.filter = `blur(${soft * pixel}px)`;
  }
  ctx.drawImage(setFor(ctx, shot, localT, time, setViewOf(shot, places)), -BLEED, -BLEED, W + BLEED * 2, H + BLEED * 2);
  ctx.filter = "none";
  ctx.restore();

  const crowded = shot.subjects.some((s) => s.id === "crowd");
  drawMangaBackdrop(ctx, shot, places);
  treatPlate(ctx, moodOf(shot, localT));
  drawLamps(ctx, cam);
  if (shot.fx.includes("godrays")) {
    drawGodrays(ctx, shot, localT);
  }
  if (crowded) {
    ctx.save();
    applyCamera(ctx, cam, 0.85);
    drawCrowdLayer(ctx, shot, time);
    ctx.restore();
  }

  // focus lines sit behind the figures, never across a face
  if (shot.fx.includes("speedlines") || shot.fx.includes("snap-zoom")) {
    const first = focusOf(places);
    const dark = shot.location === "roses" || shot.location === "sky" || shot.location === "black";
    drawFocusLines(
      ctx,
      first ? first.x : W / 2,
      first ? first.y : H * 0.45,
      shot.index,
      time,
      focusColor(style, dark, shot.fx.includes("speedlines") || shot.fx.includes("impact") || shot.fx.includes("shake"))
    );
  }

  const spot = circleSpot(places);
  const lead = focusOf(places);
  ctx.save();
  applyCamera(ctx, cam);
  drawCircleBack(ctx, shot, spot, localT, time);
  if (lead) {
    drawCircleAir(ctx, shot, { x: lead.x, y: lead.y + lead.u * 0.4 }, lead.u * 2.8, localT, time);
  }
  const staged = stageAt(shot, drawnT);
  const being = summoned(shot, localT);
  if (being >= 1) {
    drawCast(ctx, episode, shot, staged, localT, time, drawnT);
  } else if (being > 0) {
    // summoned: the figures come into being inside the pillar, white first, then themselves
    drawSummoned(ctx, episode, shot, staged, localT, time, drawnT, being);
  }
  drawCircleFront(ctx, shot, spot, localT, time);
  const repairAge = ageOf(shot, "repair", localT, REPAIR_AT);
  if (repairAge > -90) {
    drawRepairFlash(ctx, repairSpot(episode, shot, staged, drawnT, places), lead ? lead.u * 0.5 : 40, repairAge, time, `${shot.index}`);
  }
  ctx.restore();

  drawOverlays(ctx, shot, places, localT, time);
  drawSlash(ctx, shot, localT);
  drawGrain(ctx, shot.index);
  drawVignette(ctx, 0.16);
  if (shot.fx.includes("freeze")) {
    drawFreeze(ctx, localT);
  }
  if (shot.fx.includes("flashback")) {
    drawMemory(ctx);
  }
  drawTransitions(ctx, shot, localT);
  const living = juiced(ctx, episode, shot, localT, time, staged.map((place) => movedBy(cam, place)), false);

  if (ending) {
    drawEndCard(ctx, episode, localT);
    return;
  }
  drawLines(ctx, episode, shot, localT, time, lettered(living, captionPlaces(shot)));
  drawChrome(ctx, episode, time);
};
