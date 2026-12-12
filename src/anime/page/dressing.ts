import { rng, TAU } from "../engine/util";
import { BOW, drawBow } from "../render/bow";
import { BALL, type CrystalState, drawCrystal } from "../render/crystal";
import { FONT_IMPACT } from "../render/text";

/**
 * Set dressing: the small things a story turns on, set down in a panel's
 * picture as manga line art (ink outlines over paper and flat tone): a beer can
 * on a counter, a one-eared cat on the floor, a calendar and a clock on a wall,
 * a shoebox, a floor gone white with folded papers, a dentist's chair, a dash
 * clock. A page script places them with panel words (PAGES.md):
 *
 *   can@0.62,0.58        its foot at that point of the panel (fractions of the panel's box)
 *   clock=02:14@0.8,0.2  a wall clock set to a time; its middle at the point
 *   cat@kyoko            beside a figure: at her feet, on the side she faces
 *   papers@0.5,0.9*2     twice its natural size
 *   can@0.6,0.7:front    in front of the figures (a can on the counter before the clerk)
 *
 * Everything is drawn in world pixels, at `u` world pixels to a head radius
 * (the size of the panel's figures), with its foot (or, for things on a wall,
 * its middle) at the origin of the context.
 */

type Ctx2D = CanvasRenderingContext2D;

/** How a thing is inked: on a finished page in ink and tone, or in the name in pencil. */
export type Pen = {
  ink: string;
  paper: string;
  /** a fill that prints as tone covering this share of the paper (0.17 light, 0.33 mid, 0.55 dark) */
  tone: (cover: number) => string;
  /** world pixels to a page pixel, so a line is the same weight in any panel */
  px: number;
};

type Drawer = (ctx: Ctx2D, u: number, pen: Pen, value: string | undefined, seed: string) => void;

const WIDE_HZ = 930;

/** Things hung on a wall are placed by their middle; everything else stands on its foot. */
const ON_WALL = new Set(["calendar", "clock", "dashclock", "dash", "digital", "signal", "phone"]);

/**
 * Things that sit in front of whoever is behind them unless told otherwise. (The guild's ball and the bow lie on
 * its counter, which stands behind whoever is at it: they are behind by default, so a palm laid on the ball is over
 * it; `:front` brings either forward.)
 */
const IN_FRONT = new Set(["can", "dashclock", "dash", "onigiri", "bottle"]);

export const frontByDefault = (kind: string) => IN_FRONT.has(kind);
export const onWall = (kind: string) => ON_WALL.has(kind);

const line = (ctx: Ctx2D, pen: Pen, weight: number) => {
  ctx.strokeStyle = pen.ink;
  ctx.lineWidth = weight * pen.px;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
};

const shape = (ctx: Ctx2D, pts: [number, number][]) => {
  ctx.beginPath();
  for (const [i, [x, y]] of pts.entries()) {
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
};

const inked = (ctx: Ctx2D, pen: Pen, fill: string, weight = 2.2) => {
  ctx.fillStyle = fill;
  ctx.fill();
  line(ctx, pen, weight);
  ctx.stroke();
};

// ---------------------------------------------------------------- a can

/** A tall beer can standing on its foot: a toned label band, a white stripe, the rim and the ring pull. */
const can: Drawer = (ctx, u, pen) => {
  const w = 0.66 * u;
  const h = 1.25 * u;
  const e = w * 0.18;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -e);
  ctx.lineTo(-w / 2, -h + e * 1.6);
  ctx.quadraticCurveTo(-w / 2, -h + e * 0.4, -w * 0.38, -h);
  ctx.lineTo(w * 0.38, -h);
  ctx.quadraticCurveTo(w / 2, -h + e * 0.4, w / 2, -h + e * 1.6);
  ctx.lineTo(w / 2, -e);
  ctx.ellipse(0, -e, w / 2, e, 0, 0, Math.PI);
  ctx.closePath();
  inked(ctx, pen, pen.paper);
  // the label: a band of tone round the middle, a white stripe through it
  ctx.save();
  ctx.clip();
  ctx.fillStyle = pen.tone(0.55);
  ctx.fillRect(-w, -h * 0.72, w * 2, h * 0.5);
  ctx.fillStyle = pen.paper;
  ctx.fillRect(-w, -h * 0.52, w * 2, h * 0.09);
  ctx.restore();
  line(ctx, pen, 1.4);
  ctx.beginPath();
  ctx.ellipse(0, -h, w * 0.38, e * 0.8, 0, 0, TAU);
  ctx.stroke();
  // the ring pull
  ctx.beginPath();
  ctx.ellipse(w * 0.06, -h - e * 0.05, w * 0.12, e * 0.32, 0, 0, TAU);
  ctx.stroke();
  // a glint down the side
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 2.4 * pen.px;
  ctx.beginPath();
  ctx.moveTo(-w * 0.28, -h * 0.68);
  ctx.lineTo(-w * 0.28, -h * 0.26);
  ctx.stroke();
};

// ---------------------------------------------------------------- a cat

/** A cat sat on its haunches, facing screen-left (`cat=r` faces right): one ear up, the other a torn stub. */
const cat: Drawer = (ctx, u, pen, value) => {
  ctx.save();
  if (value === "r" || value === "right") {
    ctx.scale(-1, 1);
  }
  const s = u;
  // the tail first, curled round the front paws
  line(ctx, pen, 2.2);
  ctx.beginPath();
  ctx.moveTo(0.9 * s, -0.3 * s);
  ctx.bezierCurveTo(1.9 * s, -0.1 * s, 1.2 * s, 0.25 * s, -0.6 * s, 0.05 * s);
  ctx.lineWidth = 0.42 * s;
  ctx.strokeStyle = pen.ink;
  ctx.stroke();
  ctx.lineWidth = 0.26 * s;
  ctx.strokeStyle = pen.tone(0.33);
  ctx.stroke();
  // the body: haunch behind, chest in front
  ctx.beginPath();
  ctx.moveTo(-0.55 * s, 0);
  ctx.bezierCurveTo(-0.75 * s, -0.9 * s, -0.55 * s, -1.75 * s, -0.25 * s, -2.05 * s);
  ctx.lineTo(0.45 * s, -1.95 * s);
  ctx.bezierCurveTo(1.25 * s, -1.6 * s, 1.35 * s, -0.4 * s, 1.0 * s, 0);
  ctx.closePath();
  inked(ctx, pen, pen.paper);
  // a dark patch on the back
  ctx.save();
  ctx.clip();
  ctx.fillStyle = pen.tone(0.55);
  ctx.beginPath();
  ctx.ellipse(0.85 * s, -1.25 * s, 0.6 * s, 0.75 * s, -0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
  // front legs
  line(ctx, pen, 1.8);
  ctx.beginPath();
  ctx.moveTo(-0.25 * s, -1.1 * s);
  ctx.lineTo(-0.3 * s, -0.02 * s);
  ctx.moveTo(0.05 * s, -1.0 * s);
  ctx.lineTo(0.02 * s, -0.02 * s);
  ctx.stroke();
  // the head
  const hx = -0.15 * s;
  const hy = -2.45 * s;
  // the whole ear, on the far side, and the stub of the torn one
  shape(ctx, [
    [hx + 0.1 * s, hy - 0.42 * s],
    [hx + 0.38 * s, hy - 1.02 * s],
    [hx + 0.55 * s, hy - 0.3 * s],
  ]);
  inked(ctx, pen, pen.tone(0.55), 2);
  shape(ctx, [
    [hx - 0.5 * s, hy - 0.32 * s],
    [hx - 0.46 * s, hy - 0.62 * s],
    [hx - 0.36 * s, hy - 0.52 * s],
    [hx - 0.3 * s, hy - 0.66 * s],
    [hx - 0.18 * s, hy - 0.46 * s],
  ]);
  inked(ctx, pen, pen.paper, 2);
  ctx.beginPath();
  ctx.ellipse(hx, hy, 0.62 * s, 0.52 * s, 0, 0, TAU);
  inked(ctx, pen, pen.paper);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = pen.tone(0.55);
  ctx.beginPath();
  ctx.ellipse(hx + 0.45 * s, hy - 0.3 * s, 0.4 * s, 0.35 * s, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // eyes shut contentedly, a nose, whiskers
  line(ctx, pen, 1.6);
  for (const ex of [hx - 0.3 * s, hx + 0.12 * s]) {
    ctx.beginPath();
    ctx.arc(ex, hy - 0.02 * s, 0.11 * s, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.fillStyle = pen.ink;
  ctx.beginPath();
  ctx.arc(hx - 0.1 * s, hy + 0.17 * s, 0.05 * s, 0, TAU);
  ctx.fill();
  line(ctx, pen, 1);
  for (const dy of [0.16, 0.26]) {
    ctx.beginPath();
    ctx.moveTo(hx - 0.35 * s, hy + dy * s);
    ctx.lineTo(hx - 0.95 * s, hy + (dy - 0.06) * s);
    ctx.stroke();
  }
  ctx.restore();
};

// ---------------------------------------------------------------- a calendar

/** A wall calendar hung on a nail: a black binding, the month and year big at the top, the grid of days. */
const calendar: Drawer = (ctx, u, pen, value) => {
  const w = 3 * u;
  const h = 4.2 * u;
  const top = -h / 2;
  // the nail and its string
  line(ctx, pen, 1.4);
  ctx.beginPath();
  ctx.moveTo(-w * 0.18, top);
  ctx.lineTo(0, top - 0.55 * u);
  ctx.lineTo(w * 0.18, top);
  ctx.stroke();
  ctx.fillStyle = pen.ink;
  ctx.beginPath();
  ctx.arc(0, top - 0.55 * u, 0.08 * u, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.rect(-w / 2, top, w, h);
  inked(ctx, pen, pen.paper);
  ctx.fillStyle = pen.ink;
  ctx.fillRect(-w / 2, top, w, h * 0.06);
  // the month and year: what the panel is about, so it is big
  const text = (value ?? "2019").replace(/[-_]/g, " ").toUpperCase();
  const size = Math.min(h * 0.17, (w * 0.9) / Math.max(2.2, text.length * 0.56));
  ctx.font = `400 ${size}px ${FONT_IMPACT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = pen.ink;
  ctx.fillText(text, 0, top + h * 0.19);
  // the grid of days, a few crossed off
  const gx = -w * 0.42;
  const gy = top + h * 0.34;
  const cw = (w * 0.84) / 7;
  const ch = (h * 0.6) / 5;
  line(ctx, pen, 0.9);
  for (let r = 0; r <= 5; r += 1) {
    ctx.beginPath();
    ctx.moveTo(gx, gy + r * ch);
    ctx.lineTo(gx + cw * 7, gy + r * ch);
    ctx.stroke();
  }
  for (let c = 0; c <= 7; c += 1) {
    ctx.beginPath();
    ctx.moveTo(gx + c * cw, gy);
    ctx.lineTo(gx + c * cw, gy + ch * 5);
    ctx.stroke();
  }
  ctx.fillStyle = pen.tone(0.33);
  for (let c = 0; c < 7; c += 6) {
    ctx.fillRect(gx + c * cw, gy, cw, ch * 5);
  }
  line(ctx, pen, 1.2);
  for (let i = 0; i < 9; i += 1) {
    const cx = gx + ((i + 2) % 7) * cw;
    const cy = gy + Math.floor((i + 2) / 7) * ch;
    ctx.beginPath();
    ctx.moveTo(cx + cw * 0.2, cy + ch * 0.2);
    ctx.lineTo(cx + cw * 0.8, cy + ch * 0.8);
    ctx.moveTo(cx + cw * 0.8, cy + ch * 0.2);
    ctx.lineTo(cx + cw * 0.2, cy + ch * 0.8);
    ctx.stroke();
  }
};

// ---------------------------------------------------------------- a shoebox

/** A shoebox on the floor, seen from a little above; `shoebox=open` has its lid off and folded papers standing in it. */
const shoebox: Drawer = (ctx, u, pen, value, seed) => {
  const w = 3.4 * u;
  const h = 1.25 * u;
  const d = 0.75 * u;
  const sk = 0.45 * u;
  const open = value === "open";
  // the side, in shadow
  shape(ctx, [
    [w / 2, 0],
    [w / 2 + sk, -d],
    [w / 2 + sk, -d - h],
    [w / 2, -h],
  ]);
  inked(ctx, pen, pen.tone(0.55));
  // the front
  shape(ctx, [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, -h],
    [-w / 2, -h],
  ]);
  inked(ctx, pen, pen.tone(0.17));
  if (open) {
    // the papers standing in it, their folded tops in a row
    const r = rng(`shoebox:${seed}`);
    for (let i = 0; i < 9; i += 1) {
      const x = -w / 2 + w * (0.08 + i * 0.1) + sk * 0.5;
      const top = -h - d * 0.5 - u * (0.15 + r() * 0.3);
      shape(ctx, [
        [x, -h - d * 0.2],
        [x + w * 0.09, -h - d * 0.2],
        [x + w * 0.09 + sk * 0.2, top],
        [x + sk * 0.2, top],
      ]);
      inked(ctx, pen, pen.paper, 1.4);
    }
    // the inside rim
    line(ctx, pen, 2);
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h);
    ctx.lineTo(-w / 2 + sk, -h - d);
    ctx.lineTo(w / 2 + sk, -h - d);
    ctx.stroke();
    // the lid, leaning against the box
    shape(ctx, [
      [-w / 2 - 0.2 * u, 0],
      [-w / 2 - 1.3 * u, 0],
      [-w / 2 - 0.9 * u, -h * 1.7],
      [-w / 2 + 0.1 * u, -h * 1.7],
    ]);
    inked(ctx, pen, pen.tone(0.17));
    return;
  }
  // the lid on top: its own band, a little proud of the box
  shape(ctx, [
    [-w / 2 - 0.05 * u, -h],
    [w / 2 + 0.05 * u, -h],
    [w / 2 + sk + 0.05 * u, -h - d],
    [-w / 2 + sk - 0.05 * u, -h - d],
  ]);
  inked(ctx, pen, pen.paper);
  shape(ctx, [
    [-w / 2 - 0.05 * u, -h],
    [w / 2 + 0.05 * u, -h],
    [w / 2 + 0.05 * u, -h + 0.35 * u],
    [-w / 2 - 0.05 * u, -h + 0.35 * u],
  ]);
  inked(ctx, pen, pen.paper);
  // a label on the end
  ctx.beginPath();
  ctx.rect(-w * 0.12, -h * 0.55, w * 0.24, h * 0.32);
  inked(ctx, pen, pen.paper, 1.2);
};

// ---------------------------------------------------------------- folded papers

/** Folded papers scattered over a floor round the point, thick in the middle and thinning out: `papers=120` for how many. */
const papers: Drawer = (ctx, u, pen, value, seed) => {
  const r = rng(`papers:${seed}`);
  const count = Math.min(260, Math.max(6, Number(value) || 70));
  const rx = 7.5 * u;
  const ry = 2.4 * u;
  const sheets: { x: number; y: number; a: number; s: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * (0.35 + r() * 0.75);
    sheets.push({ x: Math.cos(a) * rx * d, y: Math.sin(a) * ry * d, a: r() * TAU, s: 0.85 + r() * 0.35 });
  }
  sheets.sort((p, q) => p.y - q.y);
  for (const p of sheets) {
    ctx.save();
    ctx.translate(p.x, p.y);
    // lying flat on the floor: turned in the floor's plane, then squashed by the lens
    ctx.scale(1, 0.42);
    ctx.rotate(p.a);
    const w = 1.35 * u * p.s;
    const h = 0.95 * u * p.s;
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    inked(ctx, pen, pen.paper, 1.3);
    line(ctx, pen, 0.8);
    // the fold, and a few lines of small print
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2, 0);
    ctx.stroke();
    ctx.strokeStyle = pen.tone(0.55);
    for (const k of [-0.32, -0.16, 0.18, 0.32]) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.36, h * k);
      ctx.lineTo(w * (0.1 + r() * 0.26), h * k);
      ctx.stroke();
    }
    ctx.restore();
  }
};

// ---------------------------------------------------------------- a dentist's chair

/**
 * A dentist's chair side on, facing screen-left (`chair=r` faces right): the
 * pedestal, the long reclined seat in tone, the headrest, the arm, and the
 * lamp on its arm over the head. Its foot is the floor under the seat.
 */
const chair: Drawer = (ctx, u, pen, value) => {
  ctx.save();
  if (value === "r" || value === "right") {
    ctx.scale(-1, 1);
  }
  const s = u;
  // the lamp: a post behind, an arm over, the round head
  line(ctx, pen, 2.2);
  ctx.beginPath();
  ctx.moveTo(5.2 * s, 0);
  ctx.lineTo(5.2 * s, -15.5 * s);
  ctx.lineTo(-1.2 * s, -14.2 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-1.6 * s, -13.2 * s, 1.3 * s, 0.85 * s, -0.4, 0, TAU);
  inked(ctx, pen, pen.paper);
  ctx.beginPath();
  ctx.ellipse(-1.75 * s, -12.95 * s, 0.85 * s, 0.4 * s, -0.4, 0, TAU);
  inked(ctx, pen, pen.tone(0.17), 1.4);
  // the pedestal
  shape(ctx, [
    [-2.6 * s, 0],
    [2.8 * s, 0],
    [2.2 * s, -0.8 * s],
    [-2.0 * s, -0.8 * s],
  ]);
  inked(ctx, pen, pen.paper);
  ctx.beginPath();
  ctx.rect(-0.55 * s, -3.6 * s, 1.1 * s, 2.8 * s);
  inked(ctx, pen, pen.tone(0.17));
  // the seat: leg rest out in front and down, the seat, the back reclined behind
  shape(ctx, [
    [-7.4 * s, -2.4 * s],
    [-6.9 * s, -3.4 * s],
    [-3.2 * s, -4.4 * s],
    [2.2 * s, -4.5 * s],
    [6.6 * s, -9.6 * s],
    [7.6 * s, -9.0 * s],
    [3.2 * s, -3.4 * s],
    [-3.0 * s, -3.3 * s],
    [-6.6 * s, -2.0 * s],
  ]);
  inked(ctx, pen, pen.tone(0.33));
  // the headrest
  ctx.beginPath();
  ctx.ellipse(7.9 * s, -10.6 * s, 1.0 * s, 0.6 * s, -0.85, 0, TAU);
  inked(ctx, pen, pen.tone(0.33));
  // the arm rest
  shape(ctx, [
    [-1.6 * s, -5.6 * s],
    [2.0 * s, -5.7 * s],
    [2.2 * s, -5.2 * s],
    [-1.4 * s, -5.1 * s],
  ]);
  inked(ctx, pen, pen.paper, 1.8);
  line(ctx, pen, 1.8);
  ctx.beginPath();
  ctx.moveTo(1.8 * s, -5.2 * s);
  ctx.lineTo(2.4 * s, -4.5 * s);
  ctx.stroke();
  // the spittoon on its stand, the dentist's side
  ctx.beginPath();
  ctx.moveTo(-4.4 * s, -3.6 * s);
  ctx.lineTo(-4.4 * s, -6.4 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-4.4 * s, -6.6 * s, 0.75 * s, 0.3 * s, 0, 0, TAU);
  inked(ctx, pen, pen.paper, 1.6);
  ctx.restore();
};

// ---------------------------------------------------------------- clocks

const timeOf = (value: string | undefined) => {
  const m = /^(\d{1,2})[:.h](\d{2})$/.exec(value ?? "");
  return m ? { h: Number(m[1]), m: Number(m[2]) } : { h: 2, m: 14 };
};

/** A round wall clock: a toned rim, twelve ticks, the hands at the time it is given (`clock=02:14`). */
const clock: Drawer = (ctx, u, pen, value) => {
  const r = 1.55 * u;
  const { h, m } = timeOf(value);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  inked(ctx, pen, pen.tone(0.55), 2.4);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, TAU);
  inked(ctx, pen, pen.paper, 1.6);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    const big = i % 3 === 0;
    line(ctx, pen, big ? 2.4 : 1.2);
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * r * (big ? 0.62 : 0.68), -Math.cos(a) * r * (big ? 0.62 : 0.68));
    ctx.lineTo(Math.sin(a) * r * 0.78, -Math.cos(a) * r * 0.78);
    ctx.stroke();
  }
  const hand = (a: number, len: number, w: number) => {
    ctx.save();
    ctx.rotate(a);
    shape(ctx, [
      [-w / 2, r * 0.1],
      [w / 2, r * 0.1],
      [w * 0.25, -len],
      [-w * 0.25, -len],
    ]);
    ctx.fillStyle = pen.ink;
    ctx.fill();
    ctx.restore();
  };
  hand((((h % 12) + m / 60) / 12) * TAU, r * 0.46, r * 0.13);
  hand((m / 60) * TAU, r * 0.7, r * 0.08);
  ctx.fillStyle = pen.ink;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.07, 0, TAU);
  ctx.fill();
};

/** Which bars of a seven-bar digit are lit: top, top-right, bottom-right, bottom, bottom-left, top-left, middle. */
const SEGMENTS: Record<string, number[]> = {
  "0": [1, 1, 1, 1, 1, 1, 0],
  "1": [0, 1, 1, 0, 0, 0, 0],
  "2": [1, 1, 0, 1, 1, 0, 1],
  "3": [1, 1, 1, 1, 0, 0, 1],
  "4": [0, 1, 1, 0, 0, 1, 1],
  "5": [1, 0, 1, 1, 0, 1, 1],
  "6": [1, 0, 1, 1, 1, 1, 1],
  "7": [1, 1, 1, 0, 0, 0, 0],
  "8": [1, 1, 1, 1, 1, 1, 1],
  "9": [1, 1, 1, 1, 0, 1, 1],
};

/** A seven-bar digit, `w` wide and `h` tall, its top left at (x, y). */
const digit = (ctx: Ctx2D, ch: string, x: number, y: number, w: number, h: number) => {
  const on = SEGMENTS[ch];
  if (!on) {
    return;
  }
  const t = w * 0.2;
  const bars: [number, number, number, number][] = [
    [x + t * 0.6, y, w - t * 1.2, t],
    [x + w - t, y + t * 0.6, t, h / 2 - t * 0.9],
    [x + w - t, y + h / 2 + t * 0.3, t, h / 2 - t * 0.9],
    [x + t * 0.6, y + h - t, w - t * 1.2, t],
    [x, y + h / 2 + t * 0.3, t, h / 2 - t * 0.9],
    [x, y + t * 0.6, t, h / 2 - t * 0.9],
    [x + t * 0.6, y + h / 2 - t / 2, w - t * 1.2, t],
  ];
  for (const [i, bar] of bars.entries()) {
    if (on[i]) {
      ctx.fillRect(bar[0], bar[1], bar[2], bar[3]);
    }
  }
};

/** A digital clock, a black face with the time in white bars (`dashclock=03:00`): the dash clock of a cab, or a clock on a wall. */
const dashclock: Drawer = (ctx, u, pen, value) => {
  const { h, m } = timeOf(value);
  const text = `${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}`;
  const dw = 0.62 * u;
  const dh = 1.05 * u;
  const gap = 0.22 * u;
  const colon = 0.34 * u;
  const w = dw * 4 + gap * 3 + colon + 0.9 * u;
  const hh = dh + 0.75 * u;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -hh / 2, w, hh, 0.25 * u);
  ctx.fillStyle = pen.ink;
  ctx.fill();
  line(ctx, pen, 2);
  ctx.stroke();
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 1.2 * pen.px;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 0.14 * u, -hh / 2 + 0.14 * u, w - 0.28 * u, hh - 0.28 * u, 0.15 * u);
  ctx.stroke();
  ctx.fillStyle = pen.paper;
  let x = -w / 2 + 0.45 * u;
  const y = -dh / 2;
  for (const [i, ch] of [...text].entries()) {
    digit(ctx, ch, x, y, dw, dh);
    x += dw + gap;
    if (i === 1) {
      ctx.beginPath();
      ctx.arc(x - gap / 2 + colon / 2 - gap * 0.5, y + dh * 0.3, 0.07 * u, 0, TAU);
      ctx.arc(x - gap / 2 + colon / 2 - gap * 0.5, y + dh * 0.7, 0.07 * u, 0, TAU);
      ctx.fill();
      x += colon - gap * 0.5;
    }
  }
};

// ---------------------------------------------------------------- a crossing signal

/** The walking figure of a pedestrian signal (or, `standing`, the one who waits), in a box `s` high, centred on the origin. */
const pictogram = (ctx: Ctx2D, s: number, walking: boolean) => {
  ctx.beginPath();
  ctx.arc(0, -s * 0.33, s * 0.1, 0, TAU);
  ctx.fill();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = s * 0.12;
  ctx.beginPath();
  if (walking) {
    // the body leaning into the stride, one arm forward, one back, the legs apart
    ctx.moveTo(s * 0.02, -s * 0.2);
    ctx.lineTo(-s * 0.04, s * 0.08);
    ctx.lineTo(s * 0.16, s * 0.4);
    ctx.moveTo(-s * 0.04, s * 0.08);
    ctx.lineTo(-s * 0.2, s * 0.4);
    ctx.moveTo(s * 0.01, -s * 0.14);
    ctx.lineTo(s * 0.2, s * 0.02);
    ctx.moveTo(s * 0.0, -s * 0.14);
    ctx.lineTo(-s * 0.18, -s * 0.0);
  } else {
    // upright, arms at the sides, feet together
    ctx.moveTo(0, -s * 0.2);
    ctx.lineTo(0, s * 0.1);
    ctx.moveTo(-s * 0.05, s * 0.1);
    ctx.lineTo(-s * 0.05, s * 0.4);
    ctx.moveTo(s * 0.05, s * 0.1);
    ctx.lineTo(s * 0.05, s * 0.4);
    ctx.moveTo(-s * 0.15, -s * 0.15);
    ctx.lineTo(-s * 0.17, s * 0.12);
    ctx.moveTo(s * 0.15, -s * 0.15);
    ctx.lineTo(s * 0.17, s * 0.12);
  }
  ctx.stroke();
};

/**
 * A pedestrian signal on its pole, placed by the middle of its box: the box
 * black, the one who waits above and the one who walks below, as in Japan.
 * `signal=green` (the default) lights the walker, white on the black with rays
 * round it; `signal=red` lights the one who waits. The pole runs down out of
 * the frame.
 */
const signal: Drawer = (ctx, u, pen, value) => {
  const green = (value ?? "green").toLowerCase() !== "red";
  const w = 2.6 * u;
  const h = 5.2 * u;
  // the pole, down from the box
  ctx.beginPath();
  ctx.rect(-0.32 * u, h * 0.4, 0.64 * u, 40 * u);
  inked(ctx, pen, pen.tone(0.33), 2);
  // the box and its hood over each lamp
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 0.3 * u);
  inked(ctx, pen, pen.ink, 2.4);
  for (const [i, lit] of [!green, green].entries()) {
    const cy = -h / 4 + (i * h) / 2;
    const s = h * 0.4;
    ctx.beginPath();
    ctx.roundRect(-s / 2, cy - s / 2, s, s, 0.2 * u);
    ctx.fillStyle = lit ? pen.paper : pen.tone(0.75);
    ctx.fill();
    line(ctx, pen, 1.4);
    ctx.strokeStyle = pen.paper;
    ctx.stroke();
    ctx.save();
    ctx.translate(0, cy);
    ctx.fillStyle = lit ? pen.ink : pen.tone(0.55);
    ctx.strokeStyle = ctx.fillStyle;
    pictogram(ctx, s * 0.9, i === 1);
    ctx.restore();
    if (lit) {
      // it is lit: short rays round the lamp, out past the box
      ctx.save();
      ctx.translate(0, cy);
      for (let r = 0; r < 12; r += 1) {
        const a = (r / 12) * TAU + 0.13;
        const r0 = w * 0.62;
        const r1 = w * (r % 2 === 0 ? 0.95 : 0.8);
        ctx.strokeStyle = pen.ink;
        ctx.lineWidth = 4.2 * pen.px;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
        ctx.strokeStyle = pen.paper;
        ctx.lineWidth = 2 * pen.px;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
};

// ---------------------------------------------------------------- a phone on the ground

/**
 * A phone lying face up on the road where it fell, seen from a little above:
 * a black body, its screen lit. `phone=ring` sets it buzzing, with short arcs
 * either side. Its foot is the middle of the phone.
 */
const phoneDown: Drawer = (ctx, u, pen, value) => {
  ctx.save();
  // the road's plane: turned a little in it, squashed by the lens
  ctx.scale(1, 0.5);
  ctx.rotate(-0.35);
  const w = 0.75 * u;
  const h = 1.45 * u;
  // its shadow on the road
  ctx.fillStyle = pen.tone(0.55);
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 0.12 * u, -h / 2 + 0.16 * u, w, h, 0.14 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 0.14 * u);
  inked(ctx, pen, pen.ink, 2.2);
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 0.08 * u, -h / 2 + 0.12 * u, w - 0.16 * u, h - 0.24 * u, 0.06 * u);
  ctx.fillStyle = pen.paper;
  ctx.fill();
  // a bubble of text on the lit screen
  ctx.fillStyle = pen.tone(0.55);
  ctx.beginPath();
  ctx.roundRect(-w * 0.32, -h * 0.28, w * 0.5, h * 0.12, 0.04 * u);
  ctx.fill();
  ctx.restore();
  if (value === "ring" || value === "buzz") {
    line(ctx, pen, 2.4);
    for (const side of [-1, 1]) {
      for (const r of [1.0, 1.4]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, r * u, r * u * 0.55, 0, side > 0 ? -0.6 : Math.PI - 0.6, side > 0 ? 0.6 : Math.PI + 0.6);
        ctx.stroke();
      }
    }
  }
};

// ---------------------------------------------------------------- shopping on a counter

/** A label's words, big enough to read: `_` and `-` are spaces. */
const labelText = (value: string | undefined, fallback: string) => (value ?? fallback).replace(/[-_]/g, " ").toUpperCase();

/** Words set on a white card with an ink edge, centred at (x, y), filling `w` across. */
const card = (ctx: Ctx2D, pen: Pen, text: string, x: number, y: number, w: number, h: number) => {
  ctx.beginPath();
  ctx.rect(x - w / 2, y - h / 2, w, h);
  inked(ctx, pen, pen.paper, 1.6);
  ctx.fillStyle = pen.ink;
  ctx.font = `400 ${h * 0.78}px ${FONT_IMPACT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + h * 0.04, w * 0.9);
};

/** A rice ball in its wrapper, standing on the counter: the seaweed band down its middle, its filling's name on a card across it (`onigiri=SALMON`). */
const onigiri: Drawer = (ctx, u, pen, value) => {
  const w = 1.8 * u;
  const h = 1.6 * u;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.quadraticCurveTo(-w * 0.12, -h * 1.05, 0, -h);
  ctx.quadraticCurveTo(w * 0.12, -h * 1.05, w / 2, 0);
  ctx.closePath();
  inked(ctx, pen, pen.paper);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = pen.ink;
  ctx.fillRect(-w * 0.2, -h * 0.55, w * 0.4, h * 0.6);
  ctx.restore();
  card(ctx, pen, labelText(value, "salmon"), 0, -h * 0.3, w * 1.05, h * 0.36);
};

/** A plastic bottle of tea, its cap and its label: the label's words big (`bottle=GREEN_TEA`). */
const bottle: Drawer = (ctx, u, pen, value) => {
  const w = 1.05 * u;
  const h = 3.1 * u;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.lineTo(-w / 2, -h * 0.62);
  ctx.quadraticCurveTo(-w / 2, -h * 0.8, -w * 0.24, -h * 0.86);
  ctx.lineTo(w * 0.24, -h * 0.86);
  ctx.quadraticCurveTo(w / 2, -h * 0.8, w / 2, -h * 0.62);
  ctx.lineTo(w / 2, 0);
  ctx.closePath();
  inked(ctx, pen, pen.tone(0.17));
  ctx.beginPath();
  ctx.rect(-w * 0.24, -h, w * 0.48, h * 0.14);
  inked(ctx, pen, pen.tone(0.55), 1.8);
  // the label wraps it; its words stand out past it so they read
  const text = labelText(value, "green tea");
  const words = text.split(" ");
  const lh = h * 0.13;
  ctx.beginPath();
  ctx.rect(-w / 2, -h * 0.58, w, h * 0.4);
  inked(ctx, pen, pen.paper, 1.4);
  ctx.fillStyle = pen.ink;
  ctx.font = `400 ${lh}px ${FONT_IMPACT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [i, word] of words.entries()) {
    ctx.fillText(word, 0, -h * 0.38 + (i - (words.length - 1) / 2) * lh * 1.05, w * 0.94);
  }
};

// ---------------------------------------------------------------- the guild's ball, the bow (chapter 2)

/** The ball's radius in head radii, standing on the counter: a big ball, near a head across. */
export const BALL_ON_COUNTER = 0.9;

const BALL_STATES: Record<string, CrystalState> = { old: "old", "old-cracked": "cracked", cracked: "cracked", clear: "clear" };

/**
 * The guild's crystal ball standing on its stand (render/crystal.ts), its foot at the origin: `crystal=old` (the
 * default), `crystal=old-cracked`, `crystal=clear`. Placed by a figure (`crystal=old@kaito`) it stands on the counter
 * in front of them, under the hand they reach out with, so a palm laid on it is on its top.
 */
const crystal: Drawer = (ctx, u, pen, value) => {
  const r = BALL_ON_COUNTER * u;
  ctx.translate(0, -BALL.foot * r);
  ctx.scale(r, r);
  drawCrystal(ctx, BALL_STATES[value ?? "old"] ?? "old", { line: (2.4 * pen.px) / r });
};

/** Elowen's broken bow lying on the counter (render/bow.ts): on its side along the boards, the binding in the middle. */
const longbowBroken: Drawer = (ctx, u, pen, value) => {
  const flip = value === "r" || value === "right";
  ctx.translate(0, -0.18 * u);
  ctx.scale(flip ? -u : u, u);
  ctx.rotate(-Math.PI / 2 + 0.04);
  drawBow(ctx, "broken", (2.2 * pen.px) / u);
};

const DRAWERS: Record<string, Drawer> = {
  signal,
  phone: phoneDown,
  onigiri,
  bottle,
  can,
  cat,
  calendar,
  shoebox,
  papers,
  chair,
  clock,
  dashclock,
  dash: dashclock,
  digital: dashclock,
  crystal,
  "longbow-broken": longbowBroken,
};

export const DRESSING_KINDS = new Set(Object.keys(DRAWERS));

/** How big a thing is beside the figures, in head radii: for keeping words off it. */
export const DRESSING_EXTENT: Record<string, { w: number; h: number }> = {
  signal: { w: 3, h: 5.6 },
  phone: { w: 2.2, h: 1.2 },
  onigiri: { w: 2, h: 1.7 },
  bottle: { w: 1.1, h: 3.1 },
  can: { w: 0.7, h: 1.3 },
  cat: { w: 2.4, h: 3.5 },
  calendar: { w: 3, h: 4.8 },
  shoebox: { w: 4, h: 2.2 },
  papers: { w: 15, h: 5 },
  chair: { w: 16, h: 16 },
  clock: { w: 3.2, h: 3.2 },
  dashclock: { w: 4.6, h: 1.8 },
  dash: { w: 4.6, h: 1.8 },
  digital: { w: 4.6, h: 1.8 },
  crystal: { w: BALL_ON_COUNTER * 2.3, h: BALL_ON_COUNTER * (BALL.foot + 1) },
  "longbow-broken": { w: BOW.tip * 2, h: 0.8 },
};

/** Whether words must keep off it: the small things are what the panel is about; a floor of papers is ground. */
export const keepClear = (kind: string) => kind !== "papers" && kind !== "chair";

/**
 * The size of a head radius at a point of the wide shot's floor: a figure of
 * head radius 60 stands with its feet at 1572, and the floor's horizon is at
 * 930. Above the horizon (a wall), the wide shot's own scale.
 */
export const floorUnit = (y: number) => (y > WIDE_HZ + 20 ? (60 * (y - WIDE_HZ)) / 642.6 : 60);

/** Draw one thing with its foot (or middle) at the context's origin. */
export const drawDressing = (ctx: Ctx2D, kind: string, u: number, pen: Pen, value: string | undefined, seed: string) => {
  const draw = DRAWERS[kind];
  if (!draw) {
    return;
  }
  ctx.save();
  draw(ctx, u, pen, value, seed);
  ctx.restore();
};
