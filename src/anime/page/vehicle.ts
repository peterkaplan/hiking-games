import { TAU } from "../engine/util";
import type { Pen } from "./dressing";
import type { Vehicle } from "./types";

/**
 * Vehicles placed in a scene the way a figure is (`truck(lights, near, low,
 * @r)` among a shot's subjects): set down on the set's floor at a depth and a
 * mark, drawn in the set's own lens, so it stands in any set. The truck is a
 * cab-over box truck seen head on, its flat front square to the lens and its
 * side running away in perspective: the cab and its black windscreen, the box
 * over it, the barred grille, two headlights and the bumper.
 *
 * At night it is inked as a manga page inks a dark machine: a black mass cut
 * out by white rim lines, so it reads against a dark set; by day it is white
 * with ink lines. Headlights on are two hard white discs with a flare; off,
 * two dark discs ringed in white.
 *
 * World units are the wide shot's (a figure of head radius 60 stands 4 m off,
 * the lens 1.08 m up, the horizon at 930), the same as the town sets.
 */

type Ctx2D = CanvasRenderingContext2D;
type Pt = { x: number; y: number };

const FOCAL = 2380;
const EYE = 1.08;
const HZ = 930;
const CX = 540;

/** How far back each depth stands, in metres: just behind someone 4 m off, the middle of the road, fifty metres down a side street. */
const DEPTH = { near: 7.5, mid: 13, far: 42 } as const;

/** The truck, in metres: its front face and how long it runs back. */
const T = {
  w: 2.3,
  cab: 2.55,
  box: 3.35,
  boxW: 2.45,
  long: 7.2,
  screen: { y0: 1.55, y1: 2.35, w: 2.0 },
  grille: { y0: 0.55, y1: 1.2, w: 1.05 },
  lamp: { y: 0.86, x: 0.8, r: 0.15 },
  bumper: { y0: 0.22, y1: 0.5, w: 2.42 },
  wheel: { r: 0.48, x: 0.92, w: 0.32 },
  /** the driver's door in the cab's side: its foot and head, how far back its front and back edges are, and the step under it */
  door: { y0: 0.72, y1: 2.42, z0: 0.12, z1: 1.12, step: 0.42, open: 1.15 },
};

/** A truck stood by someone with its door open (`door`, `@name`) is moved over so the door is beside them, not behind them: metres. */
const BY_THE_DOOR = T.w / 2 + 0.55;

type Lens = { z: number; x0: number; drop: number };

const at = (lens: Lens, x: number, y: number, dz = 0): Pt => {
  const z = lens.z + dz;
  return { x: CX + (FOCAL * (lens.x0 + x)) / z, y: HZ + (FOCAL * (EYE - y)) / z + lens.drop };
};

const poly = (ctx: Ctx2D, pts: Pt[]) => {
  ctx.beginPath();
  for (const [i, p] of pts.entries()) {
    if (i === 0) {
      ctx.moveTo(p.x, p.y);
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  ctx.closePath();
};

const rect = (lens: Lens, x0: number, y0: number, x1: number, y1: number, dz = 0): Pt[] => [
  at(lens, x0, y1, dz),
  at(lens, x1, y1, dz),
  at(lens, x1, y0, dz),
  at(lens, x0, y0, dz),
];

/**
 * Where a driver sits behind a windscreen, in the lens the truck was drawn in:
 * the glass's corners, the head's centre and its radius. In Japan the wheel
 * is on the right, so seen head on he is in the left half of the glass, a
 * little back from it, his head in its upper half and his hands on the top of
 * the wheel near its foot.
 */
export type DriverSeat = { screen: Pt[]; head: Pt; u: number };

/**
 * A driver's head radius in metres. A figure of head radius 60 stands 4 m from
 * the lens, which makes a head 0.1 m; behind glass he is drawn a third larger,
 * as a manga artist cheats him, so he reads at a glance from far off.
 */
export const HEAD_M = ((60 * 4) / FOCAL) * 1.3;

/** Where the driver sits in a cab, in metres from the middle of its front face: across, up, and back from the glass. */
export const SEAT = { x: -0.48, y: 2.02, back: 0.85 };

export type VehicleLights = { lamps: Pt[]; r: number; ground: number; seat: DriverSeat };

/** The seat behind a windscreen `screen` (metres) in the front of a cab `z` metres off and `x0` across, as the lens sees it. */
export const seatOf = (z: number, x0: number, screen: { w: number; y0: number; y1: number }): DriverSeat => {
  const lens: Lens = { z, x0, drop: 0 };
  return {
    screen: rect(lens, -screen.w / 2, screen.y0, screen.w / 2, screen.y1, -0.01),
    head: at(lens, SEAT.x, SEAT.y + (screen.y1 - T.screen.y1) * 0.5, SEAT.back),
    u: (HEAD_M * FOCAL) / (z + SEAT.back),
  };
};

/**
 * Draw a vehicle in the wide shot's world. Returns where its headlights are,
 * in world pixels, and their size, for aimed light to come from them.
 * `lampsAt` is the height in world pixels a low vehicle's headlights go to.
 */
export const drawVehicle = (ctx: Ctx2D, v: Vehicle, pen: Pen, night: boolean, lampsAt?: number): VehicleLights => {
  const z = DEPTH[v.depth];
  const scale = FOCAL / z;
  const x0 = ((v.x * 1080 - CX) * z) / FOCAL + (v.door && v.behind ? BY_THE_DOOR : 0);
  // sat low: its grille and headlights set low in the frame, behind whoever stands before it (at `lampsAt` when the
  // panel says where that is, else the whole truck dropped a third of its cab)
  const natural = HZ + scale * (EYE - T.lamp.y);
  let drop = 0;
  if (v.low) {
    drop = lampsAt === undefined ? T.cab * scale * 0.32 : lampsAt - natural;
  }
  const lens: Lens = { z, x0, drop };
  const px = pen.px;
  const body = night ? pen.ink : pen.paper;
  const rim = night ? pen.paper : pen.ink;
  const lineW = Math.max(1.6, Math.min(5, scale / 120)) * px;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const stroke = (w = 1) => {
    ctx.strokeStyle = rim;
    ctx.lineWidth = lineW * w;
    ctx.stroke();
  };
  // the side runs back from the front, on whichever side the lens sees
  const side = x0 > 0 ? -1 : 1;
  const sx = (side * T.w) / 2;
  const bx = (side * T.boxW) / 2;
  poly(ctx, [at(lens, sx, 0), at(lens, sx, 0, T.long), at(lens, bx, T.box, T.long), at(lens, bx, T.box, 0.5), at(lens, sx, T.cab)]);
  ctx.fillStyle = night ? pen.ink : pen.tone(0.17);
  ctx.fill();
  stroke(0.8);
  if (v.door && side < 0) {
    // the driver's side is the one the lens sees: the doorway open in it, dark, with the step under it
    poly(ctx, [at(lens, sx, T.door.y0, T.door.z0), at(lens, sx, T.door.y0, T.door.z1), at(lens, sx, T.door.y1, T.door.z1), at(lens, sx, T.door.y1, T.door.z0)]);
    ctx.fillStyle = pen.ink;
    ctx.fill();
    stroke(0.8);
    poly(ctx, [at(lens, sx, T.door.step, T.door.z0 + 0.1), at(lens, sx, T.door.step, T.door.z1 - 0.1), at(lens, sx - 0.25, T.door.step, T.door.z1 - 0.1), at(lens, sx - 0.25, T.door.step, T.door.z0 + 0.1)]);
    ctx.fillStyle = pen.tone(0.33);
    ctx.fill();
    stroke(0.6);
  }
  // the box over the cab, set back a little
  poly(ctx, rect(lens, -T.boxW / 2, T.cab - 0.05, T.boxW / 2, T.box, 0.5));
  ctx.fillStyle = body;
  ctx.fill();
  stroke();
  ctx.lineWidth = lineW * 0.5;
  for (const k of [-0.25, 0, 0.25]) {
    const a = at(lens, k * T.boxW, T.cab + 0.05, 0.5);
    const b = at(lens, k * T.boxW, T.box - 0.08, 0.5);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // the wheels, under the front corners
  for (const s of [-1, 1]) {
    const c = at(lens, s * T.wheel.x, T.wheel.r);
    ctx.fillStyle = pen.ink;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, (T.wheel.w * scale) / 2, T.wheel.r * scale, 0, 0, TAU);
    ctx.fill();
  }
  if (v.door) {
    // the driver's door swung out from its front edge: its outer face to us, its window, its handle
    const d = T.door;
    const hinge = { x: -T.w / 2, z: d.z0 };
    const swing = 1.15;
    const free = { x: hinge.x - d.open * Math.sin(swing), z: hinge.z + d.open * Math.cos(swing) };
    const leaf = (y: number, k: number) => at(lens, hinge.x + (free.x - hinge.x) * k, y, hinge.z + (free.z - hinge.z) * k);
    poly(ctx, [leaf(d.y0, 0), leaf(d.y0, 1), leaf(d.y1, 1), leaf(d.y1, 0)]);
    ctx.fillStyle = body;
    ctx.fill();
    stroke();
    poly(ctx, [leaf(T.screen.y0, 0.1), leaf(T.screen.y0, 0.9), leaf(d.y1 - 0.1, 0.9), leaf(d.y1 - 0.1, 0.1)]);
    ctx.fillStyle = night ? pen.ink : pen.tone(0.33);
    ctx.fill();
    stroke(0.7);
    poly(ctx, [leaf(1.28, 0.72), leaf(1.28, 0.9), leaf(1.36, 0.9), leaf(1.36, 0.72)]);
    ctx.fillStyle = pen.tone(0.55);
    ctx.fill();
  }
  // the cab's front
  poly(ctx, rect(lens, -T.w / 2, 0.32, T.w / 2, T.cab));
  ctx.fillStyle = body;
  ctx.fill();
  stroke();
  // the windscreen: black glass at night with two glints, a pale sheet by day; one sheet, unbroken, when someone sits behind it
  const sc = rect(lens, -T.screen.w / 2, T.screen.y0, T.screen.w / 2, T.screen.y1);
  poly(ctx, sc);
  ctx.fillStyle = night || v.driver ? pen.ink : pen.tone(0.33);
  ctx.fill();
  stroke(0.8);
  if (!v.driver) {
    ctx.fillStyle = pen.paper;
    for (const gx of [-0.7, 0.25]) {
      poly(ctx, [at(lens, gx, T.screen.y0 + 0.05), at(lens, gx + 0.12, T.screen.y0 + 0.05), at(lens, gx + 0.42, T.screen.y1 - 0.05), at(lens, gx + 0.3, T.screen.y1 - 0.05)]);
      ctx.fill();
    }
    const pillarA = at(lens, 0, T.screen.y0);
    const pillarB = at(lens, 0, T.screen.y1);
    ctx.beginPath();
    ctx.moveTo(pillarA.x, pillarA.y);
    ctx.lineTo(pillarB.x, pillarB.y);
    stroke(0.7);
  }
  // the mirrors, out on their arms
  for (const s of [-1, 1]) {
    const a = at(lens, s * T.w * 0.5, T.screen.y1 - 0.1);
    const b = at(lens, s * (T.w * 0.5 + 0.32), T.screen.y1 - 0.05);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    stroke(0.8);
    poly(ctx, rect(lens, s * (T.w * 0.5 + 0.26), T.screen.y0 - 0.15, s * (T.w * 0.5 + 0.44), T.screen.y1));
    ctx.fillStyle = body;
    ctx.fill();
    stroke(0.8);
  }
  // the grille: bars in a frame
  poly(ctx, rect(lens, -T.grille.w / 2, T.grille.y0, T.grille.w / 2, T.grille.y1));
  ctx.fillStyle = night ? pen.ink : pen.tone(0.55);
  ctx.fill();
  stroke(0.8);
  for (let i = 1; i < 6; i += 1) {
    const gy = T.grille.y0 + ((T.grille.y1 - T.grille.y0) * i) / 6;
    const a = at(lens, -T.grille.w / 2 + 0.04, gy);
    const b = at(lens, T.grille.w / 2 - 0.04, gy);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = night ? pen.paper : pen.ink;
    ctx.lineWidth = lineW * 0.6;
    ctx.stroke();
  }
  // the bumper: a band of light tone
  poly(ctx, rect(lens, -T.bumper.w / 2, T.bumper.y0, T.bumper.w / 2, T.bumper.y1));
  ctx.fillStyle = pen.tone(0.17);
  ctx.fill();
  stroke(0.7);
  // the headlights
  const lamps: Pt[] = [];
  const r = T.lamp.r * scale;
  for (const s of [-1, 1]) {
    const c = at(lens, s * T.lamp.x, T.lamp.y);
    lamps.push(c);
    if (v.lights) {
      // a ring of tone, the hard white disc, and a flat cross of light
      ctx.fillStyle = pen.tone(0.17);
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 1.7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = pen.paper;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 1.05, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        const rr = i % 2 === 0 ? r * (i % 4 === 0 ? 4.2 : 2.2) : r * 0.9;
        ctx.lineTo(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * 0.6);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = pen.tone(0.55);
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = night ? pen.paper : pen.ink;
      ctx.lineWidth = lineW * 0.8;
      ctx.stroke();
    }
  }
  ctx.restore();
  const seat: DriverSeat = {
    screen: sc,
    head: at(lens, SEAT.x, SEAT.y, SEAT.back),
    u: (HEAD_M * FOCAL) / (z + SEAT.back),
  };
  return { lamps, r, ground: at(lens, 0, 0).y, seat };
};

/**
 * The glass over a driver: a long streak of glare across it, clear of his
 * face, and a fainter one beside it, so it reads as a windscreen he sits
 * behind and not a hole in the cab. In the canvas's pixels.
 */
export const glassGlare = (ctx: Ctx2D, screen: Pt[], head: Pt, u: number, paper: string) => {
  const [tl, tr, br, bl] = screen;
  if (!(tl && tr && br && bl)) {
    return;
  }
  // a point of the glass, `a` across from the left and `b` down from the top
  const on = (a: number, b: number): Pt => {
    const top = { x: tl.x + (tr.x - tl.x) * a, y: tl.y + (tr.y - tl.y) * a };
    const foot = { x: bl.x + (br.x - bl.x) * a, y: bl.y + (br.y - bl.y) * a };
    return { x: top.x + (foot.x - top.x) * b, y: top.y + (foot.y - top.y) * b };
  };
  const across = (head.x - tl.x) / Math.max(1, tr.x - tl.x);
  // the streaks lean like / and cross the glass on the side away from his face
  const start = across < 0.5 ? Math.min(0.92, across + (3.2 * u) / Math.max(1, tr.x - tl.x)) : Math.max(0.08, across - (5.5 * u) / Math.max(1, tr.x - tl.x));
  ctx.save();
  ctx.fillStyle = paper;
  for (const [a, w] of [
    [start, 0.09],
    [start + 0.13, 0.03],
  ] as const) {
    const p =[on(a + 0.12, 0.02), on(a + 0.12 + w, 0.02), on(a + w - 0.04, 0.98), on(a - 0.04, 0.98)];
    ctx.beginPath();
    for (const [i, q] of p.entries()) {
      if (i === 0) {
        ctx.moveTo(q.x, q.y);
      } else {
        ctx.lineTo(q.x, q.y);
      }
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};
