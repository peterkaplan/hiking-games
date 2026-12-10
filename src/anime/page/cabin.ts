import { rng, TAU } from "../engine/util";
import type { Pen } from "./dressing";
import type { Figure } from "./frame";

/**
 * The truck's cab as the printed page sees it from inside, in two shots.
 *
 * `cab-in` (and `cab-in-dawn`): the lens is on the dash at the passenger's
 * side, looking back at the driver. Behind him are the seat back and its
 * headrest, the curtain of the bunk, the roof liner, and his own side window
 * with the street going by in it; in front of him, drawn over him, the rim of
 * the wheel with his gloves on it and the top of the dash, the order printer
 * and the phone in its cradle on it. The cab is built round the driver (the
 * first figure at the wheel, or the first figure), so it fits any framing: a
 * medium shot shows the rim and the printer, a close-up the headrest and the
 * window behind his head.
 *
 * `windscreen` (a panel word): the lens sits at the driver's shoulder and
 * looks out. The roof, the pillars, the visor and mirror, and the dash are
 * laid round the panel; the set beyond is the street the cab is in, with
 * whoever stands in it; the driver himself is a `fg` figure at the wheel,
 * seen from behind in the near corner (frame.ts puts him there).
 *
 * Everything is drawn as a set is, in ink and flat fills that print as one
 * tone each. The interior is drawn in world pixels, round the figure; the
 * windscreen in the panel's own pixels.
 */

type Ctx2D = CanvasRenderingContext2D;
type Pt = { x: number; y: number };

export const CAB_IN = new Set(["cab-in", "cab-in-dawn"]);

export const isCabIn = (location: string) => CAB_IN.has(location);

/** What the cab is built round: the driver's head, its radius, the way he faces, his hands, and whether they are on the wheel. */
export type Anchor = { x: number; y: number; u: number; f: number; hands: Pt[]; wheel: boolean };

/** With nobody in the cab the seat is where a lone driver in a medium shot would sit. */
const EMPTY: Anchor = { x: 664, y: 700, u: 128, f: -1, hands: [], wheel: false };

export const anchorOf = (figures: Figure[]): Anchor => {
  const cast = figures.filter((g) => !g.fg);
  const d = cast.find((g) => g.staged.subject.pose === "wheel") ?? cast[0];
  if (!d) {
    return EMPTY;
  }
  const u = d.face.r / 1.32;
  return {
    x: d.face.x,
    y: d.face.y,
    u,
    f: d.facing === 0 ? -1 : d.facing,
    hands: d.hands.map((h) => ({ x: h.x, y: h.y })),
    wheel: d.staged.subject.pose === "wheel",
  };
};

const path = (ctx: Ctx2D, pts: Pt[]) => {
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

const inkIt = (ctx: Ctx2D, pen: Pen, fill: string | null, weight: number, color = pen.ink) => {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (weight > 0) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight * pen.px;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
  }
};

const roundBox = (ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.roundRect(Math.min(x, x + w), Math.min(y, y + h), Math.abs(w), Math.abs(h), r);
};

/** The stretch of the world to cover: the panel's view and a margin. */
export type Span = { x0: number; x1: number; y0: number; y1: number };

// ---------------------------------------------------------------- what is behind him

/** The street going by in the side window: at night black with streaks of light; at dawn a pale sky over a band of town and the sun low in it. */
const sideStreet = (ctx: Ctx2D, win: Pt[], a: Anchor, pen: Pen, dawn: boolean, seed: string) => {
  const xs = win.map((p) => p.x);
  const ys = win.map((p) => p.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const { u } = a;
  ctx.save();
  path(ctx, win);
  ctx.clip();
  const town = y0 + (y1 - y0) * 0.42;
  if (dawn) {
    ctx.fillStyle = pen.paper;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = pen.tone(0.17);
    ctx.fillRect(x0, y0, x1 - x0, (town - y0) * 0.55);
    // the low sun, smeared along by the speed
    const sx = a.x + a.f * 5.2 * u;
    const sy = town - 0.3 * u;
    ctx.fillStyle = pen.tone(0.17);
    ctx.beginPath();
    ctx.ellipse(sx, sy, 1.6 * u, 0.75 * u, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = pen.paper;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 0.9 * u, 0.42 * u, 0, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = pen.ink;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = pen.tone(0.75);
    ctx.fillRect(x0, y0, x1 - x0, (town - y0) * 0.7);
  }
  // the town going by: blocks of building as one band, broken by the blur
  const r = rng(`${seed}:town`);
  ctx.fillStyle = dawn ? pen.tone(0.42) : pen.ink;
  let bx = x0 - u;
  while (bx < x1) {
    const bw = (1.2 + r() * 2.4) * u;
    const bh = (0.4 + r() * 1.6) * u;
    ctx.fillRect(bx, town - bh, bw - 0.08 * u, y1 - town + bh);
    bx += bw;
  }
  // speed: long streaks along the window, lights pulled into lines at night
  ctx.strokeStyle = dawn ? pen.ink : pen.paper;
  ctx.lineCap = "round";
  for (let i = 0; i < 26; i += 1) {
    const y = y0 + r() * (y1 - y0);
    const len = (2 + r() * 7) * u;
    const sx = x0 + r() * (x1 - x0);
    const near = y > town;
    ctx.lineWidth = (near ? 1.4 + r() * 2.6 : 0.8 + r() * 1.2) * pen.px * (dawn ? 0.7 : 1);
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + len, y);
    ctx.stroke();
  }
  if (!dawn) {
    // street lamps, smeared into bars of light
    for (let i = 0; i < 4; i += 1) {
      const y = y0 + (0.12 + r() * 0.25) * (y1 - y0);
      const sx = x0 + r() * (x1 - x0);
      const len = (2.5 + r() * 3) * u;
      ctx.fillStyle = pen.tone(0.17);
      roundBox(ctx, sx - 0.3 * u, y - 0.32 * u, len + 0.6 * u, 0.64 * u, 0.32 * u);
      ctx.fill();
      ctx.fillStyle = pen.paper;
      roundBox(ctx, sx, y - 0.14 * u, len, 0.28 * u, 0.14 * u);
      ctx.fill();
    }
  }
  ctx.restore();
};

/**
 * The cab round the driver, behind him: the back wall and the bunk's curtain,
 * the roof liner, his side window with the street going by, the door under it,
 * the seat back and its headrest. In world pixels.
 */
export const drawCabIn = (ctx: Ctx2D, span: Span, a: Anchor, pen: Pen, dawn: boolean, seed: string) => {
  const { u, f } = a;
  // the side the seat back is on (behind him), and the side his window is on (the way he faces)
  const rs = -f;
  const ws = f;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.fillStyle = pen.tone(dawn ? 0.42 : 0.62);
  ctx.fillRect(span.x0, span.y0, span.x1 - span.x0, span.y1 - span.y0);
  // the bunk's curtain behind the seats, hung in folds
  const cx0 = a.x + rs * 2.4 * u;
  ctx.fillStyle = pen.tone(dawn ? 0.33 : 0.55);
  const far = rs > 0 ? span.x1 : span.x0;
  ctx.fillRect(Math.min(cx0, far), span.y0, Math.abs(far - cx0), span.y1 - span.y0);
  ctx.strokeStyle = pen.ink;
  for (let i = 0; i < 24; i += 1) {
    const x = cx0 + rs * (0.25 + i * 0.62) * u;
    ctx.lineWidth = (i % 2 === 0 ? 2 : 1) * pen.px;
    ctx.beginPath();
    ctx.moveTo(x, a.y - 3.2 * u);
    ctx.quadraticCurveTo(x + rs * 0.12 * u, a.y + 2 * u, x - rs * 0.05 * u, span.y1);
    ctx.stroke();
  }
  // the curtain's rail under the roof
  ctx.lineWidth = 3 * pen.px;
  ctx.beginPath();
  ctx.moveTo(cx0, a.y - 3.15 * u);
  ctx.lineTo(far, a.y - 3.15 * u);
  ctx.stroke();
  // his side window, in its frame, the door under it
  const top = a.y - 2.75 * u;
  const belt = a.y + 2.3 * u;
  const inner = a.x + ws * 0.7 * u;
  const outer = a.x + ws * 16 * u;
  const win: Pt[] = [
    { x: inner + ws * 0.9 * u, y: top },
    { x: outer, y: top - 0.6 * u },
    { x: outer, y: belt },
    { x: inner, y: belt },
  ];
  // the door: a panel of tone with its armrest and pull
  path(ctx, [
    { x: inner - ws * 0.2 * u, y: belt - 0.1 * u },
    { x: outer, y: belt - 0.1 * u },
    { x: outer, y: span.y1 },
    { x: inner - ws * 0.6 * u, y: span.y1 },
  ]);
  inkIt(ctx, pen, pen.tone(dawn ? 0.33 : 0.55), 2.2);
  roundBox(ctx, inner + ws * 0.4 * u, belt + 1.0 * u, ws * 5 * u, 0.55 * u, 0.25 * u);
  inkIt(ctx, pen, pen.tone(dawn ? 0.17 : 0.33), 1.8);
  // the window frame, thick, and the street in it
  path(ctx, [
    { x: inner + ws * 0.9 * u - ws * 0.45 * u, y: top - 0.45 * u },
    { x: outer, y: top - 1.05 * u },
    { x: outer, y: belt + 0.25 * u },
    { x: inner - ws * 0.4 * u, y: belt + 0.25 * u },
  ]);
  inkIt(ctx, pen, pen.ink, 0);
  sideStreet(ctx, win, a, pen, dawn, seed);
  path(ctx, win);
  inkIt(ctx, pen, null, 1.6, pen.paper);
  // the roof liner: a pale lining with its seams, curving down to the window's top
  ctx.beginPath();
  ctx.moveTo(span.x0, span.y0);
  ctx.lineTo(span.x1, span.y0);
  ctx.lineTo(span.x1, a.y - 3.3 * u);
  ctx.quadraticCurveTo(a.x, a.y - 3.75 * u, span.x0, a.y - 3.3 * u);
  ctx.closePath();
  inkIt(ctx, pen, pen.tone(dawn ? 0.1 : 0.22), 2.4);
  ctx.strokeStyle = pen.ink;
  ctx.lineWidth = 1.2 * pen.px;
  for (const k of [0.5, 1.3]) {
    ctx.beginPath();
    ctx.moveTo(span.x0, a.y - 3.3 * u - k * u);
    ctx.quadraticCurveTo(a.x, a.y - 3.75 * u - k * u * 1.05, span.x1, a.y - 3.3 * u - k * u);
    ctx.stroke();
  }
  // the cab light in the roof over the seat
  roundBox(ctx, a.x + rs * 2.2 * u, a.y - 4.6 * u, rs * 1.6 * u, 0.55 * u, 0.2 * u);
  inkIt(ctx, pen, pen.paper, 1.8);
  // the seat back behind his shoulders, its seams, and the headrest on its two posts
  const sx = a.x + rs * 0.95 * u;
  roundBox(ctx, sx - 2.7 * u, a.y + 1.45 * u, 5.4 * u, 12 * u, 1.1 * u);
  inkIt(ctx, pen, pen.tone(dawn ? 0.33 : 0.45), 2.6);
  ctx.strokeStyle = pen.ink;
  ctx.lineWidth = 1.2 * pen.px;
  for (const k of [-1.3, 1.3]) {
    ctx.beginPath();
    ctx.moveTo(sx + k * u, a.y + 2.2 * u);
    ctx.lineTo(sx + k * u * 1.05, span.y1);
    ctx.stroke();
  }
  const hx = a.x + rs * 1.25 * u;
  ctx.lineWidth = 3.2 * pen.px;
  for (const k of [-0.55, 0.55]) {
    ctx.beginPath();
    ctx.moveTo(hx + k * u, a.y + 0.7 * u);
    ctx.lineTo(hx + k * u, a.y + 1.5 * u);
    ctx.stroke();
  }
  roundBox(ctx, hx - 1.45 * u, a.y - 1.25 * u, 2.9 * u, 2.05 * u, 0.75 * u);
  inkIt(ctx, pen, pen.tone(dawn ? 0.22 : 0.33), 2.6);
  ctx.restore();
};

// ---------------------------------------------------------------- what is in front of him

/** The wheel's rim as the lens on the dash sees it: an ellipse through his two hands at ten to two, or in front of his chest when his hands are elsewhere. */
const rimOf = (a: Anchor) => {
  const { u, f } = a;
  const [h1, h2] = a.hands;
  if (a.wheel && h1 && h2) {
    const mid = { x: (h1.x + h2.x) / 2, y: (h1.y + h2.y) / 2 };
    const half = Math.hypot(h2.x - h1.x, h2.y - h1.y) / 2;
    const rx = Math.max(half / Math.sin(1.05), 2.6 * u);
    const ry = rx * 0.42;
    const tilt = Math.atan2(h2.y - h1.y, h2.x - h1.x);
    const angle = Math.abs(tilt) > Math.PI / 2 ? tilt - Math.PI : tilt;
    // the hands are on the upper arc, at ten to two: the middle is below them
    const drop = ry * Math.cos(1.05);
    return { x: mid.x - Math.sin(angle) * drop, y: mid.y + Math.cos(angle) * drop, rx, ry, angle };
  }
  return { x: a.x + f * 1.7 * u, y: a.y + 5.2 * u, rx: 3.2 * u, ry: 1.6 * u, angle: 0 };
};

/** A white cotton glove closed round the rim: the back of the hand, the knuckles' creases, the cuff. */
const glove = (ctx: Ctx2D, at: Pt, along: number, u: number, pen: Pen) => {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(along);
  const w = 0.72 * u;
  const h = 0.5 * u;
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, TAU);
  inkIt(ctx, pen, pen.paper, 2.4);
  // the fingers wrapped over the rim, toward the lens
  ctx.strokeStyle = pen.ink;
  ctx.lineWidth = 1.4 * pen.px;
  for (const k of [-0.38, 0, 0.38]) {
    ctx.beginPath();
    ctx.moveTo(k * w, h * 0.05);
    ctx.lineTo(k * w * 1.05, h * 0.95);
    ctx.stroke();
  }
  // the knuckles
  ctx.beginPath();
  ctx.moveTo(-w * 0.7, -h * 0.05);
  ctx.quadraticCurveTo(0, h * 0.25, w * 0.7, -h * 0.05);
  ctx.stroke();
  ctx.restore();
};

/**
 * What is in front of the driver, drawn over him: the wheel's rim, his gloves
 * on it, and the dash with the printer and the phone in its cradle. In world
 * pixels, round the same anchor as the cab behind him.
 */
export const cabInFront = (ctx: Ctx2D, span: Span, a: Anchor, pen: Pen, dawn: boolean) => {
  const { u, f } = a;
  const rim = rimOf(a);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // the rim: a pale band edged in ink, so it reads against the dark cab; the dash cuts off its foot
  const ring = (r: number, from = 0, to = TAU) => {
    ctx.beginPath();
    ctx.ellipse(rim.x, rim.y, rim.rx * r, rim.ry * r, rim.angle, from, to);
  };
  ring(1);
  ctx.strokeStyle = pen.ink;
  ctx.lineWidth = 0.62 * u;
  ctx.stroke();
  ctx.strokeStyle = pen.tone(0.22);
  ctx.lineWidth = 0.4 * u;
  ctx.stroke();
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 1.8 * pen.px;
  ring(1 - 0.08 / Math.max(1, rim.rx / u), Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  // his gloves on it, where his hands are
  if (a.wheel) {
    for (const h of a.hands) {
      const t = Math.atan2((h.y - rim.y) / rim.ry, (h.x - rim.x) / rim.rx);
      const along = Math.atan2(rim.ry * Math.cos(t), -rim.rx * Math.sin(t)) + rim.angle;
      glove(ctx, h, along, u, pen);
    }
  }
  // the dash, across the foot of the frame under his hands: its top catches the light along its edge
  const low = a.wheel && a.hands.length > 0 ? Math.max(...a.hands.map((h) => h.y)) : rim.y;
  const dashY = Math.max(rim.y + rim.ry * 0.35, low + 1.25 * u);
  ctx.beginPath();
  ctx.moveTo(span.x0, dashY + 0.9 * u);
  ctx.quadraticCurveTo(a.x, dashY - 0.6 * u, span.x1, dashY + 0.5 * u);
  ctx.lineTo(span.x1, span.y1);
  ctx.lineTo(span.x0, span.y1);
  ctx.closePath();
  inkIt(ctx, pen, pen.tone(dawn ? 0.55 : 0.75), 2.6);
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 1.8 * pen.px;
  ctx.beginPath();
  ctx.moveTo(span.x0, dashY + 1.05 * u);
  ctx.quadraticCurveTo(a.x, dashY - 0.45 * u, span.x1, dashY + 0.65 * u);
  ctx.stroke();
  const dashAt = (x: number) => {
    // the dash's top edge at x, on the curve drawn above
    const t = (x - span.x0) / Math.max(1, span.x1 - span.x0);
    return (1 - t) ** 2 * (dashY + 0.9 * u) + 2 * (1 - t) * t * (dashY - 0.6 * u) + t ** 2 * (dashY + 0.5 * u);
  };
  // the phone in its cradle on an arm, by the glass
  const px = a.x + f * 3.1 * u;
  const py = dashAt(px);
  ctx.strokeStyle = pen.ink;
  ctx.lineWidth = 0.22 * u;
  ctx.beginPath();
  ctx.moveTo(px, py + 0.2 * u);
  ctx.lineTo(px, py - 0.9 * u);
  ctx.stroke();
  roundBox(ctx, px - 0.62 * u, py - 2.6 * u, 1.24 * u, 2.1 * u, 0.2 * u);
  inkIt(ctx, pen, pen.ink, 2.2);
  roundBox(ctx, px - 0.48 * u, py - 2.45 * u, 0.96 * u, 1.8 * u, 0.1 * u);
  inkIt(ctx, pen, pen.tone(dawn ? 0.17 : 0.33), 0);
  // the order printer: a box with a lit lamp and a slot, and the order coming up out of the slot, its band and
  // its photo already printed, curling over at the top as a printed sheet does
  const ox = a.x + f * 5.2 * u;
  const oy = dashAt(ox);
  roundBox(ctx, ox - 1.7 * u, oy - 1.5 * u, 3.4 * u, 1.8 * u, 0.25 * u);
  inkIt(ctx, pen, pen.tone(0.22), 2.4);
  roundBox(ctx, ox - 1.2 * u, oy - 1.25 * u, 2.4 * u, 0.2 * u, 0.06 * u);
  inkIt(ctx, pen, pen.ink, 0);
  ctx.beginPath();
  ctx.arc(ox + 1.25 * u, oy - 0.55 * u, 0.16 * u, 0, TAU);
  inkIt(ctx, pen, pen.paper, 1.4);
  const sw = 2.1 * u;
  const top = oy - 4.6 * u;
  ctx.beginPath();
  ctx.moveTo(ox - sw / 2, oy - 1.18 * u);
  ctx.lineTo(ox - sw / 2 - 0.1 * u, top + 0.5 * u);
  ctx.quadraticCurveTo(ox - sw / 2 - 0.12 * u, top - 0.2 * u, ox - sw / 2 + 0.5 * u, top - 0.35 * u);
  ctx.lineTo(ox + sw / 2 + 0.4 * u, top - 0.35 * u);
  ctx.quadraticCurveTo(ox + sw / 2 - 0.1 * u, top - 0.1 * u, ox + sw / 2 + 0.05 * u, top + 0.5 * u);
  ctx.lineTo(ox + sw / 2, oy - 1.18 * u);
  ctx.closePath();
  inkIt(ctx, pen, pen.paper, 2);
  // the band across its head, the photo at the top right, rows of print
  ctx.fillStyle = pen.ink;
  ctx.fillRect(ox - sw * 0.42, top + 0.15 * u, sw * 0.84, 0.42 * u);
  ctx.beginPath();
  ctx.rect(ox + sw * 0.08, top + 0.8 * u, sw * 0.34, 1.0 * u);
  inkIt(ctx, pen, pen.tone(0.33), 1.6);
  ctx.strokeStyle = pen.tone(0.55);
  ctx.lineWidth = 1.6 * pen.px;
  for (const [k, w] of [
    [0.95, 0.42],
    [1.3, 0.36],
    [1.65, 0.42],
    [2.15, 0.8],
    [2.5, 0.7],
    [2.85, 0.78],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(ox - sw * 0.4, top + k * u);
    ctx.lineTo(ox - sw * 0.4 + sw * w, top + k * u);
    ctx.stroke();
  }
  ctx.restore();
};

// ---------------------------------------------------------------- from the driver's seat, looking out

/**
 * The wheel in front of a driver seen from behind, drawn before him so his
 * back covers its middle: its rim coming out past his near shoulder, his
 * sleeve reaching for it and his glove closed on it. `head` and `u` are his
 * head's centre and radius; `side` is the side of the panel he sits on.
 */
export const rimFromBehind = (ctx: Ctx2D, head: Pt, u: number, side: number, pen: Pen) => {
  const s = side < 0 ? -1 : 1;
  // the rim's top at his collar, its middle a little inboard of him
  const c = { x: head.x - s * 0.9 * u, y: head.y + 2.3 * u };
  const rx = 2.7 * u;
  const ry = 0.85 * u;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rx, ry, 0, 0, TAU);
  ctx.strokeStyle = pen.ink;
  ctx.lineWidth = 0.6 * u;
  ctx.stroke();
  ctx.strokeStyle = pen.tone(0.33);
  ctx.lineWidth = 0.38 * u;
  ctx.stroke();
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 1.8 * pen.px;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rx * 0.97, ry * 0.9, 0, s > 0 ? Math.PI * 1.05 : Math.PI * 1.55, s > 0 ? Math.PI * 1.45 : Math.PI * 1.95);
  ctx.stroke();
  // his near hand on it at ten (or two), the sleeve running back to his shoulder
  const t = s > 0 ? Math.PI * 1.2 : -Math.PI * 0.2;
  const g = { x: c.x + rx * Math.cos(t), y: c.y + ry * Math.sin(t) };
  const shoulder = { x: head.x - s * 1.9 * u, y: head.y + 2.4 * u };
  ctx.beginPath();
  ctx.moveTo(shoulder.x + s * 0.5 * u, shoulder.y - 0.55 * u);
  ctx.lineTo(g.x + s * 0.1 * u, g.y - 0.42 * u);
  ctx.lineTo(g.x + s * 0.35 * u, g.y + 0.42 * u);
  ctx.lineTo(shoulder.x + s * 0.5 * u, shoulder.y + 0.75 * u);
  ctx.closePath();
  inkIt(ctx, pen, pen.tone(0.75), 2.2);
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(-s * 0.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.62 * u, 0.48 * u, 0, 0, TAU);
  inkIt(ctx, pen, pen.paper, 2.2);
  ctx.strokeStyle = pen.ink;
  ctx.lineWidth = 1.3 * pen.px;
  for (const k of [-0.3, 0.05, 0.4]) {
    ctx.beginPath();
    ctx.moveTo(k * 0.62 * u, -0.05 * u);
    ctx.lineTo(k * 0.62 * u * 1.05, 0.45 * u);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
};

/**
 * The cab round a panel seen from the driver's seat, in the panel's own
 * pixels: the roof and the visor over the driver, the mirror and the little
 * tree hanging from it, the pillars down both sides (the near one, on the
 * driver's side, broad), and the dash across the foot with the hood over the
 * dials before him. `side` is the side of the panel the driver is on.
 */
export const drawWindscreen = (ctx: Ctx2D, w: number, h: number, pen: Pen, side: number) => {
  const s = side < 0 ? -1 : 1;
  // x measured from the driver's side: 0 at his edge of the panel, 1 at the far edge
  const X = (k: number) => (s > 0 ? w * (1 - k) : w * k);
  const pt = (k: number, y: number): Pt => ({ x: X(k), y: y * h });
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const glass: Pt[] = [pt(0.09, 0.1), pt(0.97, 0.1), pt(0.995, 0.8), pt(0.04, 0.76)];
  // everything that is not glass is the cab
  ctx.beginPath();
  ctx.rect(-4, -4, w + 8, h + 8);
  for (const [i, p] of glass.entries()) {
    if (i === 0) {
      ctx.moveTo(p.x, p.y);
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  ctx.closePath();
  ctx.fillStyle = pen.ink;
  ctx.fill("evenodd");
  // the glass's edge, catching the light
  path(ctx, glass);
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 2 * pen.px;
  ctx.stroke();
  // the visor over the driver, folded up against the roof
  path(ctx, [pt(0.1, 0.095), pt(0.5, 0.095), pt(0.48, 0.16), pt(0.12, 0.17)]);
  inkIt(ctx, pen, pen.tone(0.55), 2, pen.paper);
  // the mirror, and the little tree hanging under it
  const mx = X(0.62);
  roundBox(ctx, mx - 0.11 * w, 0.06 * h, 0.22 * w, 0.065 * h, 0.02 * w);
  inkIt(ctx, pen, pen.ink, 1.8, pen.paper);
  const tx = mx - s * 0.06 * w;
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 1.2 * pen.px;
  ctx.beginPath();
  ctx.moveTo(tx, 0.125 * h);
  ctx.lineTo(tx, 0.18 * h);
  ctx.stroke();
  const t = 0.028 * w;
  path(ctx, [
    { x: tx, y: 0.175 * h },
    { x: tx + t * 0.8, y: 0.21 * h },
    { x: tx + t * 0.4, y: 0.21 * h },
    { x: tx + t, y: 0.245 * h },
    { x: tx - t, y: 0.245 * h },
    { x: tx - t * 0.4, y: 0.21 * h },
    { x: tx - t * 0.8, y: 0.21 * h },
  ]);
  inkIt(ctx, pen, pen.tone(0.17), 1.4);
  // the dash: its top edge rising into the hood over the dials in front of the driver
  ctx.beginPath();
  ctx.moveTo(X(1.02), h * 0.8);
  ctx.lineTo(X(0.42), h * 0.79);
  ctx.quadraticCurveTo(X(0.34), h * 0.7, X(0.22), h * 0.7);
  ctx.quadraticCurveTo(X(0.08), h * 0.7, X(0.02), h * 0.77);
  ctx.lineTo(X(-0.02), h * 0.78);
  ctx.lineTo(X(-0.02), h + 4);
  ctx.lineTo(X(1.02), h + 4);
  ctx.closePath();
  inkIt(ctx, pen, pen.tone(0.75), 0);
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 2 * pen.px;
  ctx.beginPath();
  ctx.moveTo(X(1.02), h * 0.8);
  ctx.lineTo(X(0.42), h * 0.79);
  ctx.quadraticCurveTo(X(0.34), h * 0.7, X(0.22), h * 0.7);
  ctx.quadraticCurveTo(X(0.08), h * 0.7, X(0.02), h * 0.77);
  ctx.stroke();
  ctx.restore();
};
