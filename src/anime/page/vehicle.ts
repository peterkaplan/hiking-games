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
};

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

export type VehicleLights = { lamps: Pt[]; r: number; ground: number };

/**
 * Draw a vehicle in the wide shot's world. Returns where its headlights are,
 * in world pixels, and their size, for aimed light to come from them.
 * `lampsAt` is the height in world pixels a low vehicle's headlights go to.
 */
export const drawVehicle = (ctx: Ctx2D, v: Vehicle, pen: Pen, night: boolean, lampsAt?: number): VehicleLights => {
  const z = DEPTH[v.depth];
  const scale = FOCAL / z;
  const x0 = ((v.x * 1080 - CX) * z) / FOCAL;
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
  // the cab's front
  poly(ctx, rect(lens, -T.w / 2, 0.32, T.w / 2, T.cab));
  ctx.fillStyle = body;
  ctx.fill();
  stroke();
  // the windscreen: black glass at night with two glints, a pale sheet by day
  const sc = rect(lens, -T.screen.w / 2, T.screen.y0, T.screen.w / 2, T.screen.y1);
  poly(ctx, sc);
  ctx.fillStyle = night ? pen.ink : pen.tone(0.33);
  ctx.fill();
  stroke(0.8);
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
  return { lamps, r, ground: at(lens, 0, 0).y };
};
