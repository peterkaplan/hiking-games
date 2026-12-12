import { type V3, toRig } from "../engine/body";
import { placeSubjects, setViewOf } from "../engine/layout";
import { type Build, FEMALE, headOf, type Skeleton, skeleton } from "../engine/rig";
import { type PropAt, propsAt, type Staged, stageAt } from "../engine/stage";
import type { Episode, Shot } from "../engine/types";
import { clamp, hash, TAU } from "../engine/util";
import { EXPRESSIONS } from "../engine/vocab";
import { drawBackground, drawCrowd, drawSetFront, resetSetSpan, setHasFront, setSetSpan } from "../render/backgrounds";
import { bodyMode } from "../render/body-mode";
import { cabParts, modelled } from "../render/body3d/index";
import { BOW } from "../render/bow";
import { BALL } from "../render/crystal";
import { drawCast } from "../render/final";
import { buildOf, LOOK_TABLE } from "../render/looks";
import { type Mood, stampHalo, toneSheet, treatFigure, treatPlate } from "../render/style";
import { truckSetCab } from "../render/town";
import { anchorOf, cabInFront, drawCabIn, drawWindscreen, isCabIn, rimFromBehind } from "./cabin";
import { BALL_ON_COUNTER, DRESSING_EXTENT, drawDressing, floorUnit, keepClear, onWall, type Pen } from "./dressing";
import { betaFlash, focusLines, gloomLines, sparkles, speedLines } from "./effects";
import { GRAM } from "../render/sword";
import { magicCircle, redSky, repairBurst, repairGlints, slash } from "./magic";
import type { Figure, Plan, View } from "./frame";
import { beamRays, beamsUnder, castShadow, glare, pourThrough, type Source, shadeOver, sourceOf } from "./light";
import type { Dressing, PanelSpec, Vehicle } from "./types";
import { type DriverSeat, drawVehicle, glassGlare, seatOf } from "./vehicle";

type Ctx2D = CanvasRenderingContext2D;

export type PictureMode = "final" | "name";

/** Effects that take the place of the set: the panel becomes lines on white, or a flash on black. */
const BEHIND: Record<string, "focus" | "speed" | "beta" | "gloom"> = {
  focus: "focus",
  speedlines: "focus",
  "snap-zoom": "focus",
  speed: "speed",
  beta: "beta",
  flash: "beta",
  whiteout: "beta",
  gloomlines: "gloom",
};

const PRIORITY = ["beta", "gloom", "speed", "focus"] as const;

/** Which effect background a shot asks for, if any. */
export const backdropOf = (shot: Shot) => {
  const asked = new Set(shot.fx.map((f) => BEHIND[f]).filter(Boolean));
  return PRIORITY.find((p) => asked.has(p)) ?? null;
};

const moodOf = (shot: Shot): Mood => {
  if (shot.fx.includes("dark") || shot.location === "black") {
    return "night";
  }
  return shot.location === "coffin" ? "deep" : "day";
};

/** The way the panel's subject is travelling, for speed lines: along its move, or the way it faces. */
const travelAngle = (plan: Plan) => {
  const lead = plan.figures.find((f) => !f.fg);
  if (!lead) {
    return 0;
  }
  const moves = lead.staged.subject.moves ?? [];
  const across = moves.some((m) => /^(enter|exit|lunge|advance|back|run)/.test(m.verb));
  const toward = moves.some((m) => m.verb === "flee" || m.verb === "approach");
  if (toward && !across) {
    return Math.PI / 2;
  }
  return 0;
};

/** The point an effect aims at, in canvas pixels: the face the panel is about, or the middle of the panel. */
const aimOf = (plan: Plan, s: number) => {
  const lead = plan.figures.find((f) => !f.fg);
  const { view } = plan;
  if (!lead) {
    return { x: view.w * 0.5 * s, y: view.h * 0.45 * s, r: Math.min(view.w, view.h) * 0.12 * s };
  }
  return { x: (lead.face.x - view.x) * s, y: (lead.face.y - view.y) * s, r: lead.face.r * s };
};

/** A borderless panel's set fades into the paper at its edges, before it is toned, so the fade prints as thinning dots. */
const fadeEdges = (ctx: Ctx2D, w: number, h: number) => {
  const f = Math.min(w, h) * 0.16;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
    [0, 0, f, 0, 0, 0, f, h],
    [w, 0, w - f, 0, w - f, 0, f, h],
    [0, 0, 0, f, 0, 0, w, f],
    [0, h, 0, h - f, 0, h - f, w, f],
  ] as const) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  }
  ctx.restore();
};

const facesOf = (plan: Plan, s: number) =>
  plan.figures.map((f) => ({ x: (f.face.x - plan.view.x) * s, y: (f.face.y - plan.view.y) * s, r: f.face.r * s * 1.2 }));

/**
 * Draw a panel's picture in the manga finish: the set (or the effect that
 * stands in for it) printed in screentone, then the cast and what they hold
 * in ink and sheets with a white gap round each figure, then sparkles. No
 * captions, no banner: the lettering is the page's job.
 */
/** A still never catches anyone mid-blink (head.ts): the moment is nudged, by a fraction of a second, until every eye is open. */
const openEyed = (time: number, staged: Staged[]) => {
  for (let d = 0; d < 0.4; d += 0.02) {
    const at = time + d;
    // the cast is drawn on the video's frames, twelve a second (final.ts)
    const frame = Math.floor(at * 12) / 12;
    if (staged.every((s) => (frame + hash(s.subject.id) * 3) % 3.4 <= 3.26)) {
      return at;
    }
  }
  return time;
};

/** A room seen through a longer lens: the piece of it where the figure stands. */
const roomLens = (ctx: Ctx2D, shot: Shot) => {
  const room = setViewOf(shot, placeSubjects(shot));
  if (room) {
    ctx.translate(room.toX, room.toY);
    ctx.scale(room.scale, room.scale);
    ctx.translate(-room.fromX, -room.fromY);
  }
};

let frontCanvas: HTMLCanvasElement | null = null;

/** The set's counter, on a layer of its own under the set's lens, printed as the set is and laid over the panel. */
const paintFront = (ctx: Ctx2D, shot: Shot, lens: () => void) => {
  if (!frontCanvas) {
    frontCanvas = document.createElement("canvas");
  }
  frontCanvas.width = ctx.canvas.width;
  frontCanvas.height = ctx.canvas.height;
  const fctx = frontCanvas.getContext("2d");
  if (!fctx) {
    return;
  }
  const base = ctx.getTransform();
  fctx.setTransform(base);
  // the lens is the panel's: the caller sets it on the panel, and the layer takes the same
  ctx.save();
  lens();
  fctx.setTransform(ctx.getTransform());
  ctx.restore();
  drawSetFront(fctx, shot);
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  treatPlate(fctx, moodOf(shot));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(frontCanvas, 0, 0);
  ctx.restore();
};

let paintCanvas: HTMLCanvasElement | null = null;

/** A piece of the set in front of the cast, on a layer of its own under `lens`, printed as the set is and laid over the panel. */
const paintLayer = (target: Ctx2D, mood: Mood, lens: () => DOMMatrix, draw: (lctx: Ctx2D) => void) => {
  paintCanvas = sized(paintCanvas, target.canvas);
  const lctx = paintCanvas.getContext("2d");
  if (!lctx) {
    return;
  }
  lctx.setTransform(lens());
  draw(lctx);
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  treatPlate(lctx, mood);
  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.drawImage(paintCanvas, 0, 0);
  target.restore();
};

/** The stretch of the world a panel's set must cover: its view and a margin. */
const spanOf = (view: View) => {
  const pad = Math.max(view.w, view.h) * 0.3;
  return { x0: view.x - pad, x1: view.x + view.w + pad, y0: view.y - pad, y1: view.y + view.h + pad };
};

/**
 * Seen from the driver's seat (`windscreen`, or the `cab` with a `fg` figure
 * at the wheel): the figures in the near corner, drawn over the cab round the
 * glass. Everyone else is out beyond it.
 */
const driversFromBehind = (plan: Plan, spec: PanelSpec) => {
  const fg = plan.staged.filter((x) => x.subject.flags.includes("fg"));
  if (spec.windscreen) {
    return fg;
  }
  return plan.shot.location === "cab" ? fg.filter((x) => x.subject.pose === "wheel") : [];
};

/** Screentone dots this far apart on the page, in page pixels (as render.ts prints them). */
const DOT_PITCH = 4.4;

/** A pen for things laid on the set before it is printed: its greys come out as the plate's tones. */
const platePen = (mood: Mood, px: number): Pen => {
  const night = mood === "night" || mood === "deep";
  return {
    ink: "#000000",
    paper: "#ffffff",
    px,
    tone: (cover) => {
      // the plate prints a luma l as (236 - l) / 206 to the power 1.2 of ink, and darkens night sets first
      let l = 236 - 206 * cover ** (1 / 1.2);
      if (night) {
        l = (l - 30) / 0.9;
      }
      const v = Math.round(Math.max(0, Math.min(255, l)));
      return `rgb(${v},${v},${v})`;
    },
  };
};

/** A pen for things printed the way a figure is, on a layer of their own: its greys land on the figure's three sheets. */
const layerPen = (px: number): Pen => ({
  ink: "#000000",
  paper: "#ffffff",
  px,
  tone: (cover) => {
    let v = 20;
    if (cover < 0.08) {
      v = 255;
    } else if (cover <= 0.22) {
      v = 170;
    } else if (cover <= 0.42) {
      v = 122;
    } else if (cover <= 0.62) {
      v = 74;
    }
    return `rgb(${v},${v},${v})`;
  },
});

/** Where each thing set down in the panel goes, in world pixels, and how big it is drawn. */
export type DressingPlace = Dressing & { x: number; y: number; u: number; flip: boolean; seed: string };

/**
 * The guild's ball set down by a figure (`crystal=old@kaito`): on the counter (at hip height) in front of them, and
 * when a hand is out ahead of the body (`reach`), under that hand with its top at the palm, so the hand is laid on it.
 */
const ballUnderHand = (f: Figure) => {
  const u = f.staged.u;
  const face = f.facing || 1;
  const ahead = f.hands.filter((h) => (h.x - f.staged.x) * face > 1.6 * u).sort((a, b) => (b.x - a.x) * face)[0];
  if (!ahead) {
    return { x: f.staged.x + face * 3.0 * u, y: f.hips.y, u };
  }
  // the ball's top just under the palm, the stand's foot below it on the counter
  const top = ahead.y - ahead.r * 0.1;
  return { x: ahead.x - face * 0.15 * u, y: top + (BALL.foot + 1) * BALL_ON_COUNTER * u, u };
};

/** Where a thing goes when it is placed by a figure (`cat@kyoko`): at the feet, on the side the figure faces, or under its seat. */
const besideFigure = (kind: string, f: Figure) => {
  const u = f.staged.u;
  const face = f.facing || 1;
  const x = f.staged.x;
  switch (kind) {
    case "chair":
      return { x: f.hips.x, y: f.feet, u };
    case "cat":
      return { x: x + face * 3.6 * u, y: f.feet, u };
    case "papers":
      return { x, y: f.feet - 0.4 * u, u };
    case "shoebox":
      return { x: x - face * 4.2 * u, y: f.feet, u };
    case "can":
      return { x: x + face * 2.8 * u, y: f.hips.y, u };
    case "crystal":
      return ballUnderHand(f);
    case "longbow-broken":
      // lying along the counter behind them on the side they face, its bound middle clear of the body
      return { x: x + face * (BOW.tip * 0.6 + 0.5) * u, y: f.hips.y, u };
    default:
      return { x: x - face * 4.6 * u, y: f.face.y - 1.2 * u, u };
  }
};

export const dressingPlaces = (plan: Plan, spec: PanelSpec): DressingPlace[] => {
  const { view, figures } = plan;
  const lead = figures.find((f) => !f.fg);
  const out: DressingPlace[] = [];
  for (const [i, item] of spec.dressing.entries()) {
    const seed = `${spec.src}:${i}`;
    if ("who" in item.at) {
      const name = item.at.who;
      const f = figures.find((g) => g.id === name);
      if (!f) {
        continue;
      }
      const at = besideFigure(item.kind, f);
      // a chair or a cat turns the way its figure faces, unless it is told which way
      const flip = item.value === undefined && (item.kind === "chair" ? f.facing > 0 : item.kind === "cat" && f.facing > 0);
      out.push({ ...item, ...at, u: at.u * item.scale, flip, seed });
      continue;
    }
    const x = view.x + view.w * item.at.x;
    const y = view.y + view.h * item.at.y;
    const u = (lead ? lead.staged.u : floorUnit(y)) * item.scale;
    out.push({ ...item, x, y, u, flip: false, seed });
  }
  return out;
};

/** The thing's box in world pixels, for keeping words off it. */
export const dressingBox = (d: DressingPlace) => {
  const e = DRESSING_EXTENT[d.kind] ?? { w: 2, h: 2 };
  const cy = onWall(d.kind) ? d.y : d.y - (e.h * d.u) / 2;
  return { x: d.x, y: cy, r: (Math.max(e.w, e.h) * d.u) / 2, keep: keepClear(d.kind) };
};

const drawPlaced = (ctx: Ctx2D, d: DressingPlace, pen: Pen) => {
  ctx.save();
  ctx.translate(d.x, d.y);
  const value = d.flip ? "r" : d.value;
  drawDressing(ctx, d.kind, d.u, pen, value, d.seed);
  ctx.restore();
};

/**
 * Where a vehicle stands across the set: at its mark, or square behind a
 * figure where the set's lens puts the ground behind them, or at a fraction
 * across the panel however close the framing.
 */
const placeVehicle = (spot: Vehicle, plan: Plan, lens: DOMMatrix, canvas: HTMLCanvasElement, s: number): Vehicle => {
  const f = spot.behind ? plan.figures.find((g) => g.id === spot.behind) : undefined;
  let across: number | null = spot.across === undefined ? null : spot.across * canvas.width;
  if (f) {
    across = (f.staged.x - plan.view.x) * s;
  }
  return across === null ? spot : { ...spot, x: lens.inverse().transformPoint(new DOMPoint(across, canvas.height / 2)).x / 1080 };
};

let layerCanvas: HTMLCanvasElement | null = null;
let castCanvas: HTMLCanvasElement | null = null;
let vehicleCanvas: HTMLCanvasElement | null = null;
let soloCanvas: HTMLCanvasElement | null = null;
let driverCanvas: HTMLCanvasElement | null = null;

/** Which way a driver's head can be turned; without one he looks straight out through the glass at us. */
const DRIVER_VIEWS = new Set(["left", "right", "front", "three-quarter", "profile"]);

/** A driver behind a windscreen: who, with what face, sat at the wheel with his head at `head` and of head radius `u` (canvas pixels). */
type Seated = { shot: Shot; place: Staged };

/**
 * The driver as a figure of the cast, sat at the wheel (`wheel`), staged on
 * his own so the panel's framing never counts him: his head is put where the
 * seat behind the glass is, at the size the cab's distance gives it.
 */
const seatedDriver = (episode: Episode, plan: Plan, v: Vehicle, head: { x: number; y: number }, u: number): Seated | null => {
  const id = v.driver;
  if (!id) {
    return null;
  }
  const expr = v.driverWords.find((w) => w in EXPRESSIONS) ?? "neutral";
  const flags = v.driverWords.filter((w) => !(w in EXPRESSIONS));
  if (!flags.some((f) => DRIVER_VIEWS.has(f))) {
    flags.push("front");
  }
  const shot: Shot = { ...plan.shot, framing: "MS", subjects: [{ id, expr, pose: "wheel", flags }], lines: [], fx: [] };
  const first = stageAt(shot, plan.t)[0];
  if (!first) {
    return null;
  }
  const place: Staged = { ...first, u, hidden: false, vx: 0 };
  const h = headOf(place, buildFor(episode, id, place.subject.flags), { modelled: modelledOf(episode, id) });
  return { shot, place: { ...place, x: place.x + head.x - h.x, y: place.y + head.y - h.y } };
};

/** A driver's seat from the lens a truck was drawn in to the canvas. */
const seatOnCanvas = (seat: DriverSeat, lens: DOMMatrix): DriverSeat => {
  const p = (q: { x: number; y: number }) => {
    const r = lens.transformPoint(new DOMPoint(q.x, q.y));
    return { x: r.x, y: r.y };
  };
  return { screen: seat.screen.map(p), head: p(seat.head), u: seat.u * Math.hypot(lens.a, lens.b) };
};

const glassPath = (ctx: Ctx2D, screen: { x: number; y: number }[]) => {
  ctx.beginPath();
  for (const [i, q] of screen.entries()) {
    if (i === 0) {
      ctx.moveTo(q.x, q.y);
    } else {
      ctx.lineTo(q.x, q.y);
    }
  }
  ctx.closePath();
};

/**
 * Whoever drives a truck, seen through its windscreen: drawn as the cast are,
 * at the wheel with his gloves on its rim, cut to the glass, with a streak of
 * glare across the glass beside him. In canvas pixels.
 */
const drawDriver = (ctx: Ctx2D, episode: Episode, plan: Plan, v: Vehicle, seat: DriverSeat, time: number, k: number, mode: PictureMode) => {
  const seated = seatedDriver(episode, plan, v, seat.head, seat.u);
  if (!seated) {
    return;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  glassPath(ctx, seat.screen);
  ctx.clip();
  // the glass is dark round him: the cab behind him is unlit, and whatever glints the set had are wiped for his own
  ctx.fillStyle = mode === "name" ? "#fdfcf8" : "#0e0e12";
  ctx.fill();
  if (mode === "name") {
    roughFigure(ctx, episode, seated.place, k);
    ctx.restore();
    return;
  }
  driverCanvas = sized(driverCanvas, ctx.canvas);
  const dctx = driverCanvas.getContext("2d");
  if (!dctx) {
    ctx.restore();
    return;
  }
  drawCast(dctx, episode, seated.shot, [seated.place], plan.t, time, plan.t);
  ctx.drawImage(driverCanvas, 0, 0);
  glassGlare(ctx, seat.screen, seat.head, seat.u, "#ffffff");
  ctx.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  glassPath(ctx, seat.screen);
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = Math.max(1.6 * k, seat.u * 0.06);
  ctx.stroke();
  ctx.restore();
};

const sized = (canvas: HTMLCanvasElement | null, like: HTMLCanvasElement) => {
  const c = canvas ?? document.createElement("canvas");
  if (c.width !== like.width || c.height !== like.height) {
    c.width = like.width;
    c.height = like.height;
  }
  const cctx = c.getContext("2d");
  cctx?.setTransform(1, 0, 0, 1, 0, 0);
  cctx?.clearRect(0, 0, c.width, c.height);
  return c;
};

/** Things in front of the figures: drawn on a layer of their own and printed as a figure is, with a white gap round them. */
const paintFrontDressing = (ctx: Ctx2D, items: DressingPlace[], world: () => void, px: number, time: number, mood: Mood) => {
  if (items.length === 0) {
    return;
  }
  layerCanvas = sized(layerCanvas, ctx.canvas);
  const lctx = layerCanvas.getContext("2d");
  if (!lctx) {
    return;
  }
  const base = ctx.getTransform();
  world();
  lctx.setTransform(ctx.getTransform());
  ctx.setTransform(base);
  for (const d of items) {
    drawPlaced(lctx, d, layerPen(px));
  }
  treatFigure(layerCanvas, time, mood);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  stampHalo(ctx, layerCanvas);
  ctx.drawImage(layerCanvas, 0, 0);
  ctx.restore();
};

const lightTarget = (plan: Plan, s: number, w: number, h: number) => {
  const lead = plan.figures.find((f) => !f.fg);
  return lead ? { x: (lead.face.x - plan.view.x) * s, y: (lead.face.y - plan.view.y) * s } : { x: w / 2, y: h * 0.45 };
};

/** Whose names a light word lists: `all` is everyone in the panel but a foreground shoulder. */
const named = (list: string[], plan: Plan) => (list.includes("all") ? plan.figures.filter((f) => !f.fg).map((f) => f.id) : list);

const drawFinal = (canvas: HTMLCanvasElement, episode: Episode, plan: Plan, k: number, spec: PanelSpec) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const fade = spec.borderless;
  const { shot, view, t, staged } = plan;
  const s = canvas.width / view.w;
  const px = k / s;
  const time = openEyed(shot.start + t, staged);
  const mood = moodOf(shot);
  const night = mood === "night" || mood === "deep";
  const world = () => ctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
  const toCanvas = (x: number, y: number) => ({ x: (x - view.x) * s, y: (y - view.y) * s });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const backdrop = backdropOf(shot);
  const aim = aimOf(plan, s);
  const seed = `${shot.index}:${shot.src}`;
  const light = spec.light;
  const places = dressingPlaces(plan, spec);
  // the lights the panel is lit by, in canvas pixels: a vehicle's headlights, or where the light word says
  const sources: Source[] = [];
  let lamps: { x: number; y: number }[] = [];
  let lampR = 0;
  const seats: { v: Vehicle; seat: DriverSeat }[] = [];
  const inCab = isCabIn(shot.location);
  const driverBack = driversFromBehind(plan, spec);
  if (backdrop === "focus") {
    focusLines(ctx, canvas.width, canvas.height, aim, aim.r * 1.6, seed, k);
  } else if (backdrop === "speed") {
    speedLines(ctx, canvas.width, canvas.height, travelAngle(plan), seed, k);
  } else if (backdrop === "beta") {
    betaFlash(ctx, canvas.width, canvas.height, aim, seed, k);
  } else if (backdrop === "gloom") {
    // gloom hangs from the top of a bare panel: on a dark set it would not show
    gloomLines(ctx, canvas.width, canvas.height, seed, k);
  } else if (inCab) {
    // the cab's inside is built round the driver, not painted in the room's lens
    world();
    drawCabIn(ctx, spanOf(view), anchorOf(plan.figures), platePen(mood, px), shot.location.endsWith("-dawn"), seed);
    treatPlate(ctx, mood);
  } else {
    world();
    roomLens(ctx, shot);
    const pad = Math.max(view.w, view.h) * 0.3;
    setSetSpan(view.x - pad, view.x + view.w + pad, view.y - pad, view.y + view.h + pad);
    // seen over the driver's shoulder the cab's own wheel is the one in his hands
    drawBackground(ctx, driverBack.length > 0 && shot.location === "cab" ? { ...shot, fx: [...shot.fx, "nowheel"] } : shot, t, time);
    if (shot.fx.includes("red-sky")) {
      // over the set's own sky, before it is printed: the set is drawn with its horizon at 930
      redSky(ctx, view.x - pad * 8, view.x + view.w + pad * 8, view.y - pad * 8, 930, seed);
    }
    if (shot.subjects.some((x) => x.id === "crowd")) {
      drawCrowd(ctx, shot, time);
    }
    resetSetSpan();
    // vehicles stand on the set's floor, in its lens, on a layer of their own that goes down over any beam
    const lens = ctx.getTransform();
    const setPx = k / Math.hypot(lens.a, lens.b);
    // a low vehicle in a closer framing has its headlights a quarter up from the panel's foot, whatever its depth
    const close = shot.framing !== "WS" || spec.insert !== undefined;
    const lampsAt = close ? lens.inverse().transformPoint(new DOMPoint(canvas.width / 2, canvas.height * 0.74)).y : undefined;
    let vehicles: HTMLCanvasElement | null = null;
    // on the `truck` set a truck written in the shot is the set's own: its driver sits in it, and no second truck is drawn
    const own = shot.location === "truck";
    if (spec.vehicles.length > 0 && !own) {
      vehicleCanvas = sized(vehicleCanvas, canvas);
      vehicles = vehicleCanvas;
    }
    const vctx = vehicles?.getContext("2d");
    if (vctx) {
      vctx.setTransform(lens);
      for (const spot of spec.vehicles) {
        const v = placeVehicle(spot, plan, lens, canvas, s);
        const lit = drawVehicle(vctx, v, platePen(mood, setPx), night, lampsAt);
        if (v.lights) {
          lamps = [...lamps, ...lit.lamps.map((p) => lens.transformPoint(new DOMPoint(p.x, p.y)))];
          lampR = Math.max(lampR, lit.r * Math.hypot(lens.a, lens.b));
        }
        if (v.driver) {
          seats.push({ v, seat: seatOnCanvas(lit.seat, lens) });
        }
      }
    }
    if (own) {
      const cab = truckSetCab(clamp(t / Math.max(shot.duration, 0.001)));
      for (const v of spec.vehicles.filter((x) => x.driver)) {
        seats.push({ v, seat: seatOnCanvas(seatOf(cab.z, 0, cab.screen), lens) });
      }
    }
    world();
    for (const d of places.filter((x) => x.layer === "back")) {
      drawPlaced(ctx, d, platePen(mood, px));
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (light) {
      const target = lightTarget(plan, s, canvas.width, canvas.height);
      if (lamps.length > 0 && (light.from === undefined || light.from === "far")) {
        // lit headlights are the light: they pour at whoever is in front of them
        for (const p of lamps) {
          const d = { x: target.x - p.x, y: target.y - p.y };
          const n = Math.hypot(d.x, d.y) || 1;
          sources.push({ at: { x: p.x, y: p.y }, dir: n < canvas.height * 0.1 ? { x: 0, y: 1 } : { x: d.x / n, y: d.y / n }, spread: 0.3 });
        }
      } else if (light.from !== undefined) {
        sources.push(sourceOf(light.from, canvas.width, canvas.height, target, (930 - view.y) * s));
      } else if (light.beam || light.shadow.length > 0) {
        sources.push(sourceOf("r", canvas.width, canvas.height, target, (930 - view.y) * s));
      }
      if (light.beam && sources.length > 0) {
        beamsUnder(ctx, sources);
      }
      // long shadows, thrown away from the light across the floor
      const from = sources[0];
      if (from) {
        for (const id of named(light.shadow, plan)) {
          const f = plan.figures.find((g) => g.id === id);
          const who = staged.find((x) => x.subject.id === id);
          if (!(f && who)) {
            continue;
          }
          soloCanvas = sized(soloCanvas, canvas);
          const sctx = soloCanvas.getContext("2d");
          if (!sctx) {
            continue;
          }
          sctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
          drawCast(sctx, episode, shot, [who], t, time, t);
          const feet = toCanvas(f.staged.x, f.feet);
          const height = (f.feet - (f.face.y - f.face.r)) * s;
          const dir = { x: feet.x - from.at.x, y: feet.y - from.at.y };
          castShadow(ctx, soloCanvas, feet, height, dir, height * 2.1);
        }
      }
    }
    if (vehicles) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(vehicles, 0, 0);
    }
    if (fade) {
      fadeEdges(ctx, canvas.width, canvas.height);
    }
    treatPlate(ctx, mood);
    if (light?.beam && sources.length > 0) {
      beamRays(ctx, sources, seed, k);
    }
    // whoever drives sits behind the printed glass, drawn as the cast are
    for (const { v, seat } of seats) {
      drawDriver(ctx, episode, plan, v, seat, time, k, "final");
      drivenFaces.push({ x: seat.head.x, y: seat.head.y, r: seat.u * 1.3, id: v.driver ?? "" });
    }
  }
  if (fade && backdrop) {
    fadeEdges(ctx, canvas.width, canvas.height);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (shot.location === "gloom" && backdrop !== "gloom") {
    gloomLines(ctx, canvas.width, canvas.height, seed, k);
  }
  // the fantasy effects that go under the cast: a magic circle, the blaze of the [Repair] flash
  const lead = plan.figures.find((f) => !f.fg);
  const magicTone = () => toneSheet(ctx, 0.62, DOT_PITCH * k) ?? "rgba(0,0,0,0.6)";
  if (shot.fx.includes("magic-circle")) {
    const feet = lead ? toCanvas(lead.staged.x, lead.feet) : { x: canvas.width / 2, y: canvas.height * 0.8 };
    const tall = lead ? (lead.feet - (lead.face.y - lead.face.r)) * s : canvas.height * 0.5;
    magicCircle(ctx, feet, Math.min(tall * 0.95, canvas.width * 0.46), 0.3, seed, k, magicTone());
  }
  if (shot.fx.includes("magic-circle-air")) {
    const at = lead ? toCanvas(lead.face.x, lead.face.y) : { x: canvas.width / 2, y: canvas.height * 0.45 };
    magicCircle(ctx, at, Math.min(canvas.width, canvas.height) * 0.4, 1, seed, k, magicTone());
  }
  const repair = shot.fx.includes("repair") ? repairSpot(plan, toCanvas, s, canvas.width, canvas.height) : null;
  if (repair) {
    repairBurst(ctx, canvas.width, canvas.height, repair.at, repair.r, seed, k, magicTone());
  }
  // figures a shadow falls across, or the light pours through, are printed on a layer of the cast's own
  const shaded = light ? named(light.shade, plan) : [];
  const through = light ? named(light.through, plan) : [];
  const special = staged.filter((x) => shaded.includes(x.subject.id) || through.includes(x.subject.id));
  let target = ctx;
  if (special.length > 0) {
    castCanvas = sized(castCanvas, canvas);
    target = castCanvas.getContext("2d") ?? ctx;
  }
  const castWorld = () => target.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
  castWorld();
  // the driver seen from behind from his own seat is nearer than the cab round the glass, and drawn after it
  const outside = staged.filter((x) => !driverBack.includes(x));
  // whoever stands back behind a counter is drawn first, and the counter over them
  const behind = backdrop === null && setHasFront(shot) ? outside.filter((x) => x.subject.flags.includes("far")) : [];
  // in the cab the set draws the seat and the wheel round the driver, so his body brings neither
  cabParts(!inCab);
  if (behind.length > 0) {
    drawCast(target, episode, shot, behind, t, time, t);
    paintFront(target, shot, () => {
      castWorld();
      roomLens(target, shot);
    });
    castWorld();
    drawCast(
      target,
      episode,
      shot,
      outside.filter((x) => !behind.includes(x)),
      t,
      time,
      t
    );
  } else {
    drawCast(target, episode, shot, outside, t, time, t);
  }
  cabParts(true);
  if (inCab) {
    // the rim, his gloves on it and the dash are in front of him, whatever stands in for the set
    paintLayer(target, mood, () => {
      castWorld();
      return target.getTransform();
    }, (lctx) => cabInFront(lctx, spanOf(view), anchorOf(plan.figures), platePen(mood, px), shot.location.endsWith("-dawn")));
  }
  if (spec.windscreen) {
    const side = driverBack[0] ? Math.sign(driverBack[0].x - (view.x + view.w / 2)) || 1 : 1;
    paintLayer(target, mood, () => new DOMMatrix(), (lctx) => drawWindscreen(lctx, canvas.width, canvas.height, platePen(mood, k), side));
  }
  if (driverBack.length > 0) {
    for (const who of driverBack) {
      const f = plan.figures.find((g) => g.staged === who);
      if (!f) {
        continue;
      }
      const head = toCanvas(f.face.x, f.face.y);
      const side = Math.sign(f.face.x - (view.x + view.w / 2)) || 1;
      paintLayer(target, mood, () => new DOMMatrix(), (lctx) => rimFromBehind(lctx, head, (f.face.r / 1.32) * s, side, platePen(mood, k)));
    }
    // from behind, his seat would stand between him and the lens, and his own wheel is drawn above
    cabParts(false);
    castWorld();
    drawCast(target, episode, shot, driverBack, t, time, t);
    cabParts(true);
  }
  if (castCanvas && target !== ctx) {
    target.setTransform(1, 0, 0, 1, 0, 0);
    const tone = toneSheet(target, 0.55, DOT_PITCH * k) ?? "rgba(0,0,0,0.5)";
    for (const who of special) {
      const f = plan.figures.find((g) => g.id === who.subject.id);
      soloCanvas = sized(soloCanvas, canvas);
      const sctx = soloCanvas.getContext("2d");
      if (!(f && sctx)) {
        continue;
      }
      sctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
      drawCast(sctx, episode, shot, [who], t, time, t);
      if (shaded.includes(who.subject.id)) {
        // over the eyes in a close-up; over the head and shoulders further out
        const close = shot.framing === "ECU" || shot.framing === "CU" || spec.zoom !== undefined;
        const cut = (f.face.y - view.y + (close ? f.face.r * 0.3 : f.staged.u * 3.2)) * s;
        shadeOver(target, soloCanvas, cut, canvas.width * 0.05 * (f.facing || 1), tone);
      }
      if (through.includes(who.subject.id)) {
        pourThrough(target, soloCanvas, k);
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(castCanvas, 0, 0);
    if (light?.beam && sources.length > 0) {
      // the light goes on through them
      beamRays(ctx, sources, `${seed}:through`, k);
    }
  }
  paintFrontDressing(ctx, places.filter((x) => x.layer === "front"), world, px, time, mood);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (light?.glare) {
    const r = Math.min(canvas.width, canvas.height);
    const at = light.glare === true ? (sources[0]?.at ?? lamps[0] ?? { x: canvas.width * 0.85, y: canvas.height * 0.4 }) : { x: light.glare.x * canvas.width, y: light.glare.y * canvas.height };
    // glare is on the headlights when they are the light; a light from off the panel flares at its edge
    const onLamps = light.glare === true && lamps.length > 0 && (light.from === undefined || light.from === "far");
    // a light from off the panel flares big where it comes in at the edge
    const edge = { x: Math.max(canvas.width * 0.04, Math.min(canvas.width * 0.96, at.x)), y: Math.max(canvas.height * 0.04, Math.min(canvas.height * 0.96, at.y)) };
    const spots = onLamps ? lamps : [edge];
    for (const [i, p] of spots.entries()) {
      // two headlights are two glares, never one blur: each no bigger than half the gap between them
      const gap = lamps.length > 1 ? Math.hypot((lamps[1]?.x ?? 0) - (lamps[0]?.x ?? 0), (lamps[1]?.y ?? 0) - (lamps[0]?.y ?? 0)) : r;
      const point = light.glare !== true || (typeof light.from === "object" && light.from !== null);
      let size = point ? r * 0.08 : r * 0.13;
      if (onLamps) {
        size = Math.min(Math.max(lampR * 1.4, r * 0.06), gap * 0.32);
      }
      glare(ctx, p, size, `${seed}:${i}`, k);
    }
  }
  if (repair) {
    repairGlints(ctx, repair.at, repair.r, seed, k);
  }
  if (shot.fx.includes("slash")) {
    slash(ctx, canvas.width, canvas.height, seed, k);
  }
  if (shot.fx.includes("sparkle")) {
    sparkles(ctx, canvas.width, canvas.height, facesOf(plan, s), seed, k);
  }
};

/** Where the [Repair] flash blazes, in canvas pixels: the thing in the lead's hand, else the hand, else the middle of the panel. */
const repairSpot = (plan: Plan, toCanvas: (x: number, y: number) => { x: number; y: number }, s: number, w: number, h: number) => {
  const lead = plan.figures.find((f) => !f.fg);
  const prop = plan.props[0];
  if (prop?.kind.startsWith("sword")) {
    // a sword: on the blade where it broke, as drawProp places and scales it
    const size = prop.u * (prop.u < 80 ? 1.35 : 1);
    const at = toCanvas(prop.x - Math.sin(prop.angle) * GRAM.snap * size, prop.y + Math.cos(prop.angle) * GRAM.snap * size);
    return { at, r: Math.max(prop.u * 1.8 * s, Math.min(w, h) * 0.1) };
  }
  if (prop) {
    return { at: toCanvas(prop.x, prop.y), r: Math.max(prop.u * 1.5 * s, Math.min(w, h) * 0.1) };
  }
  // the hand held furthest out from the body and highest: the one reaching for the thing
  const hand = lead ? [...lead.hands].sort((a, b) => Math.abs(b.x - lead.face.x) - b.y * 0.5 - (Math.abs(a.x - lead.face.x) - a.y * 0.5))[0] : undefined;
  if (lead && hand) {
    return { at: toCanvas(hand.x, hand.y), r: Math.max(lead.face.r * 1.2 * s, Math.min(w, h) * 0.1) };
  }
  return { at: { x: w / 2, y: h * 0.5 }, r: Math.min(w, h) * 0.16 };
};

// ---------------------------------------------------------------- the name: a rough

const PENCIL = "#4a5a8c";
const FAINT = "#aab3cf";
const RED = "#d8433b";
const SANS = '"Nunito", system-ui, sans-serif';

const lookFor = (episode: Episode, id: string) => LOOK_TABLE[episode.cast[id]?.look ?? ""];
/** The build a cast member is drawn on (looks.ts buildOf), or the house woman's for a name not in the cast. */
const buildFor = (episode: Episode, id: string, flags: readonly string[] = []): Build => {
  const look = lookFor(episode, id);
  return look ? buildOf(look, flags) : FEMALE;
};
const modelledOf = (episode: Episode, id: string) => {
  const look = LOOK_TABLE[episode.cast[id]?.look ?? ""];
  return bodyMode() === "3d" && look !== undefined && modelled(look);
};

/** A face blocked in: the egg, the eye line, the brows and mouth of the expression. */
const roughFace = (ctx: Ctx2D, staged: Staged, unit: number) => {
  const spec = EXPRESSIONS[staged.subject.expr] ?? EXPRESSIONS.neutral;
  if (!spec) {
    return;
  }
  const turn = staged.away ? 0 : staged.turn;
  const shift = turn * 0.34;
  ctx.lineWidth = unit * 1.2;
  ctx.strokeStyle = FAINT;
  ctx.beginPath();
  ctx.ellipse(shift * 0.7, 0, Math.abs(shift) * 0.9 + 0.04, 1, 0, 0, TAU);
  ctx.moveTo(-0.96, 0.18);
  ctx.quadraticCurveTo(shift, 0.3, 0.96, 0.18);
  ctx.stroke();
  if (staged.away) {
    return;
  }
  ctx.strokeStyle = PENCIL;
  ctx.lineWidth = unit * 2;
  for (const side of [-1, 1]) {
    const ex = shift + side * 0.38;
    ctx.beginPath();
    if (spec.happyEyes) {
      ctx.arc(ex, 0.26, 0.15, Math.PI, 0);
    } else {
      ctx.ellipse(ex, 0.2, 0.13, Math.max(0.03, 0.15 * spec.open), 0, 0, TAU);
    }
    ctx.stroke();
    const tilt = spec.brow * 0.16;
    const by = -0.14 - spec.browUp * 0.18;
    ctx.beginPath();
    ctx.moveTo(ex - side * 0.19, by + tilt);
    ctx.lineTo(ex + side * 0.19, by - tilt);
    ctx.stroke();
  }
  ctx.beginPath();
  const my = 0.64;
  if (spec.mouth === "smile" || spec.mouth === "smirk" || spec.mouth === "laugh") {
    ctx.arc(shift, my - 0.12, 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
  } else if (spec.mouth === "frown" || spec.mouth === "wavy") {
    ctx.arc(shift, my + 0.2, 0.2, 1.15 * Math.PI, 1.85 * Math.PI);
  } else if (spec.mouth === "flat" || spec.mouth === "tiny") {
    ctx.moveTo(shift - 0.13, my);
    ctx.lineTo(shift + 0.13, my);
  } else {
    ctx.ellipse(shift, my, 0.13, 0.12, 0, 0, TAU);
  }
  ctx.stroke();
};

/** Where a posed body's point (body space) lands in the rig's picture, for a skeleton built facing right. */
const projector = (sk: Skeleton) => {
  const view = sk.view;
  const o: V3 = [0, 0, 0];
  return (p: V3) => {
    if (!view) {
      return { x: p[0], y: -p[1] };
    }
    const r = toRig(p, o, view);
    return { x: r.x, y: r.y };
  };
};

/** What a sat figure sits on, blocked in: a kerbstone, a bench, a car seat; and a driver's wheel. */
const roughSeat = (ctx: Ctx2D, sk: Skeleton, floorY: number, unit: number) => {
  const body = sk.body;
  if (!body) {
    return;
  }
  const proj = projector(sk);
  const floor = -floorY;
  ctx.strokeStyle = FAINT;
  ctx.fillStyle = "rgba(170,179,207,0.18)";
  ctx.lineWidth = unit * 1.6;
  const seat = body.seat;
  if (seat && seat.kind !== "heels" && seat.kind !== "floor") {
    // a block from the seat's top to the floor, as deep as the seat reaches
    const corners: V3[] = [];
    for (const x of [-1.6, 1.6]) {
      for (const y of [seat.y, floor]) {
        for (const z of [seat.back, seat.front]) {
          corners.push([x, y, z]);
        }
      }
    }
    const pts = corners.map(proj);
    const x0 = Math.min(...pts.map((p) => p.x));
    const x1 = Math.max(...pts.map((p) => p.x));
    const y0 = Math.min(...pts.map((p) => p.y));
    const y1 = Math.max(...pts.map((p) => p.y));
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.fill();
    ctx.stroke();
  }
  if (seat?.kind === "floor" || body.posture === "floor") {
    const a = proj([-4, floor, 0]);
    const b = proj([4, floor, 0]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const wheel = body.wheel;
  if (wheel) {
    const [nx, ny, nz] = wheel.normal;
    const [ux, uy, uz] = wheel.up;
    // the wheel's other axis, square to its face and its up
    const side: V3 = [uy * nz - uz * ny, uz * nx - ux * nz, ux * ny - uy * nx];
    ctx.beginPath();
    for (let i = 0; i <= 24; i += 1) {
      const a = (i / 24) * TAU;
      const p = proj([
        wheel.centre[0] + wheel.r * (Math.cos(a) * ux + Math.sin(a) * side[0]),
        wheel.centre[1] + wheel.r * (Math.cos(a) * uy + Math.sin(a) * side[1]),
        wheel.centre[2] + wheel.r * (Math.cos(a) * uz + Math.sin(a) * side[2]),
      ]);
      if (i === 0) {
        ctx.moveTo(p.x, p.y);
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.strokeStyle = PENCIL;
    ctx.stroke();
  }
};

/**
 * A figure as the name draws it: a pencil mannequin with the build, gesture
 * and face of the finished one. A posed body (sat, kneeling, bowing, walking,
 * driving) is roughed from the same posed skeleton the finished figure is
 * drawn from, so the head is where the framing expects it and what it sits on
 * is blocked in under it.
 */
const roughFigure = (ctx: Ctx2D, episode: Episode, staged: Staged, px: number) => {
  const build = buildFor(episode, staged.subject.id, staged.subject.flags);
  // built facing right and mirrored by the transform, as the finished figure is
  const sk = skeleton({ ...staged, turn: 1 }, build, { turn: staged.turn, back: staged.away, modelled: modelledOf(episode, staged.subject.id) });
  const facing = staged.turn < 0 ? -1 : 1;
  const unit = px / staged.u;
  const dark = staged.subject.flags.includes("silhouette") || staged.subject.flags.includes("fg");
  const fill = dark ? "#c9cfe2" : "rgba(255,255,255,0.85)";
  ctx.save();
  ctx.translate(staged.x, staged.y + sk.drop * staged.u);
  ctx.scale(staged.u * facing, staged.u);
  ctx.rotate(sk.lean);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = PENCIL;
  ctx.fillStyle = fill;
  ctx.lineWidth = unit * 1.8;
  const flat = sk.flat;
  if (flat) {
    roughSeat(ctx, sk, build.floorY, unit);
    ctx.strokeStyle = PENCIL;
    ctx.fillStyle = fill;
    ctx.lineWidth = unit * 1.8;
    // the posed body: legs from the hips, then the torso from the shoulders to the hips
    for (const leg of flat.legs) {
      ctx.beginPath();
      ctx.moveTo(leg.hip.x, leg.hip.y);
      ctx.lineTo(leg.knee.x, leg.knee.y);
      ctx.lineTo(leg.ankle.x, leg.ankle.y);
      ctx.lineTo(leg.toe.x, leg.toe.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(leg.knee.x, leg.knee.y, 0.28, 0, TAU);
      ctx.stroke();
    }
    const [legA, legB] = flat.legs;
    const hipA = legA?.hip ?? flat.hips;
    const hipB = legB?.hip ?? flat.hips;
    const out = hipB.x >= hipA.x ? 0.5 : -0.5;
    ctx.beginPath();
    ctx.moveTo(sk.left.shoulder.x, sk.left.shoulder.y);
    ctx.lineTo(sk.right.shoulder.x, sk.right.shoulder.y);
    ctx.lineTo(hipB.x + out, hipB.y);
    ctx.lineTo(hipA.x - out, hipA.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(flat.neck.x, flat.neck.y);
    ctx.lineTo(sk.head.x, sk.head.y);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-build.shoulderW, build.shoulderY);
    ctx.quadraticCurveTo(0, build.shoulderY - 0.25, build.shoulderW, build.shoulderY);
    ctx.lineTo(build.waistW, build.waistY);
    if (!lookFor(episode, staged.subject.id)?.male) {
      ctx.lineTo(2.1, build.floorY - sk.drop);
      ctx.lineTo(-2.1, build.floorY - sk.drop);
    } else {
      ctx.lineTo(build.hipW, build.floorY - sk.drop);
      ctx.lineTo(0, build.hipY + 0.6);
      ctx.lineTo(-build.hipW, build.floorY - sk.drop);
    }
    ctx.lineTo(-build.waistW, build.waistY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0.95);
    ctx.lineTo(0, build.shoulderY);
    ctx.stroke();
  }
  for (const arm of [sk.left, sk.right]) {
    ctx.beginPath();
    ctx.moveTo(arm.shoulder.x, arm.shoulder.y);
    ctx.lineTo(arm.elbow.x, arm.elbow.y);
    ctx.lineTo(arm.hand.x, arm.hand.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(arm.hand.x, arm.hand.y, 0.2, 0, TAU);
    ctx.stroke();
  }
  // the head where the posed body carries it: 1.2 above the top of the neck, turned with it
  const hx = sk.head.x + Math.sin(sk.head.roll) * 1.2 * sk.head.k;
  const hy = sk.head.y - Math.cos(sk.head.roll) * 1.2 * sk.head.k;
  ctx.save();
  ctx.translate(hx, hy - 0.05);
  ctx.rotate(sk.head.roll);
  ctx.scale(1.25 * sk.head.k, 1.25 * sk.head.k);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.96, 1.04, 0, 0, TAU);
  ctx.fill();
  ctx.lineWidth = unit * 2.2;
  ctx.stroke();
  ctx.scale(facing, 1);
  roughFace(ctx, { ...staged, turn: Math.abs(staged.turn) }, unit);
  ctx.restore();
  ctx.restore();
};

/** A pencil for the name: the same shapes as the finished page, in pencil, with a pale wash for tone. */
const pencilPen = (px: number): Pen => ({
  ink: PENCIL,
  paper: "#fdfcf8",
  px,
  tone: (cover) => `rgba(74,90,140,${(cover * 0.45).toFixed(3)})`,
});

const roughProp = (ctx: Ctx2D, prop: PropAt, px: number) => {
  const tall = prop.kind === "paper" || prop.kind === "page" || prop.kind === "letter";
  const w = prop.u * (tall ? 1.5 : 0.8);
  const h = prop.u * (tall ? 2 : 1.3);
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = RED;
  ctx.lineWidth = px * 2;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.restore();
};

/** The name's note on a panel: its framing, its set, the effects written in, and the page's own staging. */
export const noteOf = (spec: PanelSpec) => {
  const shot = spec.shot;
  const fx = shot.fx.filter((f) => ["focus", "speedlines", "snap-zoom", "speed", "beta", "flash", "whiteout", "sparkle", "gloomlines", "dark"].includes(f));
  const light = spec.light;
  const lit = light
    ? [
        light.beam ? "BEAM" : "",
        light.glare ? "GLARE" : "",
        light.shadow.length > 0 ? `SHADOW ${light.shadow.join("+")}` : "",
        light.shade.length > 0 ? `SHADE ${light.shade.join("+")}` : "",
        light.through.length > 0 ? `THROUGH ${light.through.join("+")}` : "",
      ].filter(Boolean)
    : [];
  return [
    spec.insert ? `INSERT ${spec.insert.on}` : shot.framing,
    shot.location.toUpperCase(),
    ...fx.map((f) => f.toUpperCase()),
    ...spec.vehicles.map((v) => `TRUCK ${v.lights ? "LIT" : "DARK"} ${v.depth}`.toUpperCase()),
    ...lit.map((x) => x.toUpperCase()),
  ].join(" · ");
};

const label = (ctx: Ctx2D, text: string, x: number, y: number, size: number, color: string) => {
  ctx.font = `800 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};

/** The rough of a panel: a horizon and the set's name, the effect written in, pencil mannequins, props as red boxes, the set dressing and vehicles in pencil, and the light as an arrow. */
const drawRough = (canvas: HTMLCanvasElement, episode: Episode, plan: Plan, k: number, spec: PanelSpec) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const { shot, view, staged } = plan;
  const s = canvas.width / view.w;
  const px = k / s;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#fdfcf8";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const backdrop = backdropOf(shot);
  const aim = aimOf(plan, s);
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 1.4 * k;
  if (backdrop === "focus" || backdrop === "beta") {
    const r = Math.hypot(canvas.width, canvas.height);
    for (let i = 0; i < 28; i += 1) {
      const a = (i / 28) * TAU + hash(`${shot.index}:${i}`) * 0.1;
      ctx.beginPath();
      ctx.moveTo(aim.x + Math.cos(a) * aim.r * 2, aim.y + Math.sin(a) * aim.r * 2);
      ctx.lineTo(aim.x + Math.cos(a) * r, aim.y + Math.sin(a) * r);
      ctx.stroke();
    }
  } else if (backdrop === "speed") {
    for (let i = 0; i < 14; i += 1) {
      const y = ((i + 0.5) / 14) * canvas.height;
      ctx.beginPath();
      ctx.moveTo(canvas.width * hash(`a${i}`) * 0.3, y);
      ctx.lineTo(canvas.width * (0.7 + hash(`b${i}`) * 0.3), y);
      ctx.stroke();
    }
  } else if (backdrop === "gloom") {
    for (let i = 0; i < 16; i += 1) {
      const x = ((i + 0.5) / 16) * canvas.width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height * (0.25 + hash(`g${i}`) * 0.3));
      ctx.stroke();
    }
  } else if (!["white", "black", "void", "roses", "sky", "gloom"].includes(shot.location)) {
    const horizon = (930 - view.y) * s;
    ctx.setLineDash([10 * k, 8 * k]);
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(canvas.width, horizon);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // lit headlights, in canvas pixels: the light arrow starts there
  let lamps: { x: number; y: number }[] = [];
  if (spec.vehicles.length > 0 && backdrop === null) {
    ctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
    roomLens(ctx, shot);
    const lens = ctx.getTransform();
    const close = shot.framing !== "WS" || spec.insert !== undefined;
    const lampsAt = close ? lens.inverse().transformPoint(new DOMPoint(canvas.width / 2, canvas.height * 0.74)).y : undefined;
    for (const spot of spec.vehicles) {
      const v = placeVehicle(spot, plan, lens, canvas, s);
      const lit = drawVehicle(ctx, v, pencilPen(k / Math.hypot(lens.a, lens.b)), false, lampsAt);
      if (v.lights) {
        lamps = [...lamps, ...lit.lamps.map((p) => lens.transformPoint(new DOMPoint(p.x, p.y)))];
      }
    }
  }
  ctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
  const places = dressingPlaces(plan, spec);
  for (const d of places.filter((x) => x.layer === "back")) {
    drawPlaced(ctx, d, pencilPen(px));
  }
  const order = [...staged].sort((a, b) => a.u - b.u);
  for (const place of order) {
    roughFigure(ctx, episode, place, px);
  }
  for (const d of places.filter((x) => x.layer === "front")) {
    drawPlaced(ctx, d, pencilPen(px));
  }
  const held = propsAt(shot, plan.t, staged, (id) => buildFor(episode, id), (id) => modelledOf(episode, id));
  for (const prop of held) {
    roughProp(ctx, prop, px);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const light = spec.light;
  if (light && (light.from !== undefined || light.beam || light.glare || light.shadow.length > 0)) {
    // the light, as an arrow from where it comes from
    const target = lightTarget(plan, s, canvas.width, canvas.height);
    const lamp = light.from === undefined || light.from === "far" ? lamps[0] : undefined;
    const towards = lamp ? { x: target.x - lamp.x, y: target.y - lamp.y } : null;
    const reach = towards ? Math.hypot(towards.x, towards.y) || 1 : 1;
    const from =
      lamp && towards
        ? { at: lamp, dir: reach < canvas.height * 0.1 ? { x: 0, y: 1 } : { x: towards.x / reach, y: towards.y / reach } }
        : sourceOf(light.from ?? "r", canvas.width, canvas.height, target, (930 - view.y) * s);
    const a = { x: Math.max(14 * k, Math.min(canvas.width - 14 * k, from.at.x)), y: Math.max(14 * k, Math.min(canvas.height - 14 * k, from.at.y)) };
    const len = Math.min(canvas.width, canvas.height) * 0.3;
    const b = { x: a.x + from.dir.x * len, y: a.y + from.dir.y * len };
    ctx.strokeStyle = "#d9a400";
    ctx.fillStyle = "#d9a400";
    ctx.lineWidth = 3 * k;
    ctx.setLineDash([12 * k, 7 * k]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - Math.cos(ang - 0.4) * 16 * k, b.y - Math.sin(ang - 0.4) * 16 * k);
    ctx.lineTo(b.x - Math.cos(ang + 0.4) * 16 * k, b.y - Math.sin(ang + 0.4) * 16 * k);
    ctx.closePath();
    ctx.fill();
    label(ctx, "LIGHT", a.x + (a.x > canvas.width / 2 ? -34 : 34) * k, a.y - 14 * k, 14 * k, "#b08400");
  }
  for (const f of plan.figures) {
    const name = (episode.cast[f.id]?.name ?? f.id).split(" ")[0]?.toUpperCase() ?? f.id;
    const x = (f.face.x - view.x) * s;
    const y = (f.face.y - view.y + f.face.r * 1.25) * s + 12 * k;
    label(ctx, `${name} · ${f.staged.subject.expr}`, x, Math.min(canvas.height - 14 * k, y), 15 * k, PENCIL);
  }
};

/** Draw a panel's picture into its own canvas, which spans the panel's box at `k` canvas pixels per page pixel. */
/**
 * The faces of whoever drove in the last picture drawn, behind a windscreen,
 * in that picture's canvas pixels: the letterer keeps words off them as off
 * any face.
 */
export const drivenFaces: { x: number; y: number; r: number; id: string }[] = [];

export const drawPicture = (canvas: HTMLCanvasElement, episode: Episode, plan: Plan, mode: PictureMode, k: number, spec: PanelSpec) => {
  drivenFaces.length = 0;
  if (mode === "name") {
    drawRough(canvas, episode, plan, k, spec);
  } else {
    drawFinal(canvas, episode, plan, k, spec);
  }
};

export type { Figure };
