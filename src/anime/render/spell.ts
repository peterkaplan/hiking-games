import { H, W } from "../engine/layout";
import type { Shot } from "../engine/types";
import { clamp, fxTime, rng } from "../engine/util";
import { slash as pageSlash } from "../page/magic";
import { drawObjectPanel, swordPoints } from "../page/object";
import type { ObjectShot, Surface } from "../page/types";
import { styleNow } from "./style";

/**
 * The fantasy series' effects on video, animated: the manga page's magic
 * (page/magic.ts) and object inserts (page/object.ts) moved in time.
 *
 * - `magic-circle`: a ring of runes on the floor under the figures, turning
 *   slowly, a pillar of light standing on it. `magic-circle@t` lights it at t:
 *   the rings draw outward, the pillar shoots up, and the figures fade in
 *   inside it.
 * - `magic-circle-air`: the same ring standing upright behind the lead's head.
 * - `repair`: the [Repair] flash, centred on the thing being mended: on an
 *   object insert the break of the sword, on a figure shot the thing in the
 *   lead's hand. A sword-broken comes out of it a sword-legendary.
 * - `slash`: a sword's white crescent sweeping across the frame.
 * - object inserts: the page's own drawing, cached once a shot, pushed in on.
 */

type Ctx2D = CanvasRenderingContext2D;
type Pt = { x: number; y: number };

const TAU = Math.PI * 2;
/** the magic's light: gold at the heart, cyan at the rim */
const GOLD = "255,226,140";
const CYAN = "140,236,255";

/**
 * Seconds since an effect landed (negative before it). Untimed, a state
 * (`magic-circle`) has long since been lit and a blow (`repair`, `slash`)
 * lands `untimed` seconds into the shot.
 */
export const ageOf = (shot: Shot, name: string, localT: number, untimed: number | null = null) => {
  if (!shot.fx.includes(name)) {
    return Number.NEGATIVE_INFINITY;
  }
  if (shot.fxAt?.[name] === undefined && untimed === null) {
    return 99;
  }
  return localT - fxTime(shot, name, untimed ?? 0);
};

/** An untimed repair strikes after a beat on the broken thing. */
export const REPAIR_AT = 0.35;

const easeOut = (p: number) => 1 - (1 - clamp(p)) ** 3;

/** One rune: a few strokes on a small grid, different for every seed (as page/magic.ts draws them). */
const rune = (ctx: Ctx2D, x: number, y: number, s: number, angle: number, r: () => number) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  const pts: Pt[] = [
    { x: -0.5, y: -0.6 },
    { x: 0.5, y: -0.6 },
    { x: 0, y: 0 },
    { x: -0.5, y: 0.6 },
    { x: 0.5, y: 0.6 },
    { x: 0, y: -0.6 },
    { x: 0, y: 0.6 },
  ];
  const strokes = 2 + Math.floor(r() * 2);
  for (let i = 0; i < strokes; i += 1) {
    const a = pts[Math.floor(r() * pts.length)] ?? { x: 0, y: 0 };
    const b = pts[Math.floor(r() * pts.length)] ?? { x: 0, y: 0 };
    ctx.moveTo(a.x * s, a.y * s);
    ctx.lineTo(b.x * s, b.y * s);
  }
  if (r() < 0.4) {
    ctx.moveTo(s * 0.22, 0);
    ctx.arc(0, 0, s * 0.22, 0, TAU);
  }
  ctx.stroke();
  ctx.restore();
};

/**
 * The ring itself, centred on `c`, radius `R`, squashed to `squash` (about 0.3
 * on a floor, 1 in the air), turned by `spin`, drawn out to `grow` (0 to 1):
 * two rings with runes between, a hexagram, an inner ring of dots. Glowing
 * lines: a wide soft stroke in the light's colour under a fine white one.
 */
const ring = (ctx: Ctx2D, c: Pt, R: number, squash: number, spin: number, grow: number, glow: number, seed: string) => {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(1, squash);
  const w = Math.max(2.5, R * 0.014);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalCompositeOperation = "lighter";
  const stroke = (width: number) => {
    ctx.strokeStyle = `rgba(${CYAN},${(0.35 * glow).toFixed(3)})`;
    ctx.lineWidth = width * 5;
    ctx.stroke();
    ctx.strokeStyle = `rgba(${GOLD},${(0.7 * glow).toFixed(3)})`;
    ctx.lineWidth = width * 2;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${(0.95 * glow).toFixed(3)})`;
    ctx.lineWidth = width * 0.8;
    ctx.stroke();
  };
  // the floor under it lit from the ring
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.25);
  pool.addColorStop(0, `rgba(${GOLD},${(0.28 * glow * grow).toFixed(3)})`);
  pool.addColorStop(0.75, `rgba(${CYAN},${(0.16 * glow * grow).toFixed(3)})`);
  pool.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.25, 0, TAU);
  ctx.fill();
  // the rings draw themselves outward from the middle
  for (const [rr, from, dir] of [
    [1, 0, 1],
    [0.86, 0.1, -1],
    [0.5, 0, -1],
    [0.42, 0.2, 1],
  ] as const) {
    const p = easeOut((grow - from) / (1 - from));
    if (p <= 0) {
      continue;
    }
    ctx.beginPath();
    ctx.arc(0, 0, R * rr, spin * dir, spin * dir + TAU * p);
    stroke(rr === 1 ? w * 1.6 : w);
  }
  ctx.rotate(spin);
  const inner = easeOut((grow - 0.35) / 0.65);
  if (inner > 0) {
    // the hexagram, its lines drawn out from the points
    ctx.beginPath();
    for (const turn of [0, Math.PI / 3]) {
      for (let i = 0; i < 3; i += 1) {
        const a = turn + (i / 3) * TAU - Math.PI / 2;
        const b = turn + ((i + 1) / 3) * TAU - Math.PI / 2;
        const ax = Math.cos(a) * R * 0.86;
        const ay = Math.sin(a) * R * 0.86;
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + (Math.cos(b) * R * 0.86 - ax) * inner, ay + (Math.sin(b) * R * 0.86 - ay) * inner);
      }
    }
    stroke(w);
    // the runes round the band between the outer rings, lit one after another
    const n = 22;
    for (let i = 0; i < n; i += 1) {
      if (i / n > inner) {
        break;
      }
      const a = (i / n) * TAU;
      const r = rng(`rune:${seed}:${i}`);
      ctx.strokeStyle = `rgba(${GOLD},${(0.55 * glow).toFixed(3)})`;
      ctx.lineWidth = w * 2.6;
      rune(ctx, Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, R * 0.07, a + Math.PI / 2, r);
      ctx.strokeStyle = `rgba(255,255,255,${(0.9 * glow).toFixed(3)})`;
      ctx.lineWidth = w * 0.9;
      rune(ctx, Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, R * 0.07, a + Math.PI / 2, rng(`rune:${seed}:${i}`));
    }
    ctx.fillStyle = `rgba(255,255,255,${(0.9 * glow * inner).toFixed(3)})`;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * R * 0.46, Math.sin(a) * R * 0.46, w * 1.8, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
};

/**
 * The pillar of light standing on a floor ring: a column the ring's width,
 * brightest at its edges and its foot, `rise` (0 to 1) of the way up the
 * frame, with motes going up it. `front` draws only its near half and its
 * glare, laid over the figures; the rest goes behind them.
 */
const pillar = (ctx: Ctx2D, c: Pt, R: number, rise: number, glow: number, time: number, seed: string, front: boolean) => {
  if (rise <= 0 || glow <= 0) {
    return;
  }
  const top = c.y - (c.y + 200) * easeOut(rise);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const body = ctx.createLinearGradient(c.x - R, 0, c.x + R, 0);
  const edge = front ? 0.12 : 0.3;
  const mid = front ? 0.05 : 0.1;
  body.addColorStop(0, "rgba(0,0,0,0)");
  body.addColorStop(0.08, `rgba(${CYAN},${(edge * glow).toFixed(3)})`);
  body.addColorStop(0.3, `rgba(${GOLD},${(mid * glow).toFixed(3)})`);
  body.addColorStop(0.7, `rgba(${GOLD},${(mid * glow).toFixed(3)})`);
  body.addColorStop(0.92, `rgba(${CYAN},${(edge * glow).toFixed(3)})`);
  body.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = body;
  ctx.fillRect(c.x - R, top, R * 2, c.y - top);
  // the foot burns white where it stands on the ring
  const foot = ctx.createLinearGradient(0, c.y, 0, c.y - R * 1.4);
  foot.addColorStop(0, `rgba(255,255,255,${((front ? 0.18 : 0.35) * glow).toFixed(3)})`);
  foot.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = foot;
  ctx.fillRect(c.x - R, c.y - R * 1.4, R * 2, R * 1.4);
  // the head of the column as it shoots up: a soft white cap
  if (rise < 1) {
    const cap = ctx.createRadialGradient(c.x, top, 0, c.x, top, R);
    cap.addColorStop(0, `rgba(255,255,255,${(0.5 * glow).toFixed(3)})`);
    cap.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = cap;
    ctx.fillRect(c.x - R, top - R, R * 2, R * 2);
  }
  // motes going up it
  const r = rng(`motes:${seed}`);
  ctx.fillStyle = `rgba(255,250,220,${(0.85 * glow).toFixed(3)})`;
  for (let i = 0; i < 40; i += 1) {
    const x0 = c.x + (r() * 2 - 1) * R * 0.85;
    const speed = 120 + r() * 260;
    const span = c.y - top;
    const y = c.y - ((r() * span + time * speed) % Math.max(span, 1));
    const s = 2 + r() * 5;
    if ((i % 2 === 0) !== front) {
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(x0, y - s * 1.6);
    ctx.lineTo(x0 + s * 0.6, y);
    ctx.lineTo(x0, y + s * 1.6);
    ctx.lineTo(x0 - s * 0.6, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};

/** Where the floor ring goes: under the figures' feet, as wide as they stand, or the middle of an empty floor. */
export type CircleSpot = {
  c: Pt;
  R: number;
  /** how flat the floor is seen: about 0.3 for the 2D sets' lens; a 3D set's lens says (engine/camera.ts) */
  squash?: number;
};

/** The floor ring and the back of its pillar, behind the figures. */
export const drawCircleBack = (ctx: Ctx2D, shot: Shot, spot: CircleSpot, localT: number, time: number) => {
  const age = ageOf(shot, "magic-circle", localT);
  if (age < 0) {
    return;
  }
  const grow = clamp(age / 0.7);
  // the dark it glows out of, as the page lays a tone under it: on a pale set light alone would not show
  ctx.save();
  ctx.translate(spot.c.x, spot.c.y);
  ctx.scale(1, spot.squash ?? 0.3);
  const dark = ctx.createRadialGradient(0, 0, spot.R * 0.2, 0, 0, spot.R * 1.45);
  dark.addColorStop(0, `rgba(22,12,48,${(0.55 * grow).toFixed(3)})`);
  dark.addColorStop(0.75, `rgba(22,12,48,${(0.4 * grow).toFixed(3)})`);
  dark.addColorStop(1, "rgba(22,12,48,0)");
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(0, 0, spot.R * 1.45, 0, TAU);
  ctx.fill();
  ctx.restore();
  // it flares as it lights, then settles to a steady glow that breathes
  const flare = 1 + 0.6 * Math.max(0, 1 - Math.abs(age - 0.8) / 0.6);
  const glow = clamp(grow * 1.4) * (0.85 + 0.15 * Math.sin(time * 3.1)) * flare;
  ring(ctx, spot.c, spot.R, spot.squash ?? 0.3, time * 0.35, grow, Math.min(glow, 1.4), `${shot.index}`);
  pillar(ctx, spot.c, spot.R * 0.92, clamp((age - 0.25) / 0.5), clamp(glow * 0.9, 0, 1.3), time, `${shot.index}`, false);
};

/** The near side of the pillar and its glare, over the figures. */
export const drawCircleFront = (ctx: Ctx2D, shot: Shot, spot: CircleSpot, localT: number, time: number) => {
  const age = ageOf(shot, "magic-circle", localT);
  if (age < 0) {
    return;
  }
  const glow = clamp(age / 0.7) * (1 + 0.8 * Math.max(0, 1 - Math.abs(age - 0.8) / 0.5));
  pillar(ctx, spot.c, spot.R * 0.92, clamp((age - 0.25) / 0.5), glow, time, `${shot.index}f`, true);
};

/** How far the figures in a summoning have come into being: 0 before the pillar, 1 once they stand in it. */
export const summoned = (shot: Shot, localT: number) => {
  if (shot.fxAt?.["magic-circle"] === undefined) {
    return 1;
  }
  return clamp((ageOf(shot, "magic-circle", localT) - 0.45) / 0.9);
};

/** The ring standing in the air behind a head, turning. */
export const drawCircleAir = (ctx: Ctx2D, shot: Shot, at: Pt, R: number, localT: number, time: number) => {
  const age = ageOf(shot, "magic-circle-air", localT);
  if (age < 0) {
    return;
  }
  const grow = clamp(age / 0.7);
  const dark = ctx.createRadialGradient(at.x, at.y, R * 0.3, at.x, at.y, R * 1.35);
  dark.addColorStop(0, `rgba(22,12,48,${(0.5 * grow).toFixed(3)})`);
  dark.addColorStop(1, "rgba(22,12,48,0)");
  ctx.fillStyle = dark;
  ctx.fillRect(at.x - R * 1.4, at.y - R * 1.4, R * 2.8, R * 2.8);
  ring(ctx, at, R, 1, -time * 0.25, grow, clamp(grow * 1.4) * (0.85 + 0.15 * Math.sin(time * 2.7)), `air${shot.index}`);
};

/** A four-pointed star of light. */
const star = (ctx: Ctx2D, x: number, y: number, s: number) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 === 0 ? s * (i % 4 === 0 ? 1 : 0.6) : s * 0.1;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
};

/** When the repair has done its work: the broken thing is whole from here on. */
export const REPAIR_DONE = 1.15;

/**
 * The [Repair] flash, laid over the frame at `at` (radius `R` its heart):
 * a white blast as it strikes, rays turning out of it, rings of light
 * spreading, sparkles and motes going up. `age` is seconds since it struck;
 * it peaks again as the thing comes whole at REPAIR_DONE and then settles.
 */
export const drawRepairFlash = (ctx: Ctx2D, at: Pt, R: number, age: number, time: number, seed: string) => {
  if (age < 0) {
    return;
  }
  const r = rng(`repair:${seed}`);
  const strike = Math.max(0, 1 - age / 0.35);
  const whole = Math.max(0, 1 - Math.abs(age - REPAIR_DONE) / 0.3);
  const settle = age > REPAIR_DONE ? 0.35 + 0.65 * Math.max(0, 1 - (age - REPAIR_DONE) / 1.2) : 1;
  const k = clamp(age / 0.12) * settle;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // rays turning slowly out of the heart, growing as it blazes
  const reach = Math.hypot(W, H) * (0.3 + 0.7 * easeOut(age / 0.5));
  const n = 36;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU + r() * 0.08 + time * 0.12;
    const spread = (TAU / n) * (0.2 + r() * 0.35);
    const len = reach * (0.45 + r() * 0.6);
    const g = ctx.createLinearGradient(at.x, at.y, at.x + Math.cos(a) * len, at.y + Math.sin(a) * len);
    g.addColorStop(0, `rgba(255,250,225,${(0.55 * k).toFixed(3)})`);
    g.addColorStop(0.4, `rgba(${GOLD},${(0.22 * k).toFixed(3)})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(at.x + Math.cos(a - spread / 2) * len, at.y + Math.sin(a - spread / 2) * len);
    ctx.lineTo(at.x + Math.cos(a + spread / 2) * len, at.y + Math.sin(a + spread / 2) * len);
    ctx.closePath();
    ctx.fill();
  }
  // the heart
  const heart = R * (1.2 + 1.6 * strike + 1.2 * whole);
  const core = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, heart * 2.2);
  core.addColorStop(0, `rgba(255,255,255,${(0.95 * k).toFixed(3)})`);
  core.addColorStop(0.3, `rgba(255,240,190,${(0.6 * k).toFixed(3)})`);
  core.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = core;
  ctx.fillRect(at.x - heart * 2.2, at.y - heart * 2.2, heart * 4.4, heart * 4.4);
  // rings of light spreading out of it, one as it strikes and one as it comes whole
  ctx.lineWidth = 6;
  for (const [from, color] of [
    [0, GOLD],
    [0.12, CYAN],
    [REPAIR_DONE - 0.05, GOLD],
  ] as const) {
    const p = (age - from) / 0.7;
    if (p > 0 && p < 1) {
      ctx.strokeStyle = `rgba(${color},${(0.8 * (1 - p)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(at.x, at.y, R * (1.5 + p * 9), 0, TAU);
      ctx.stroke();
    }
  }
  // sparkles twinkling round it, and motes going up off it
  for (let i = 0; i < 22; i += 1) {
    const a = r() * TAU;
    const d = R * (1.2 + r() * 4.5);
    const tw = 0.5 + 0.5 * Math.sin(time * (5 + r() * 6) + i);
    ctx.fillStyle = `rgba(255,255,240,${(0.9 * tw * k).toFixed(3)})`;
    star(ctx, at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, (10 + r() * 26) * (0.6 + 0.4 * tw));
  }
  for (let i = 0; i < 26; i += 1) {
    const x = at.x + (r() * 2 - 1) * R * 3.5;
    const y = at.y - ((r() * R * 6 + age * (90 + r() * 160)) % (R * 6));
    const s = 3 + r() * 5;
    ctx.fillStyle = `rgba(${GOLD},${(0.85 * k).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s * 0.7, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s * 0.7, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // the white-out as it strikes and again as it comes whole
  const white = Math.max(strike * strike * 0.6, whole * 0.8);
  if (white > 0.01) {
    ctx.fillStyle = `rgba(255,252,240,${white.toFixed(3)})`;
    ctx.fillRect(-200, -200, W + 400, H + 400);
  }
};

/** The light pouring along a blade from `from` to `to`: a bright head running up it, a white stream behind. */
const pour = (ctx: Ctx2D, from: Pt, to: Pt, p: number, width: number) => {
  if (p <= 0) {
    return;
  }
  const head = { x: from.x + (to.x - from.x) * easeOut(p), y: from.y + (to.y - from.y) * easeOut(p) };
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  for (const [w, color] of [
    [width * 4, `rgba(${CYAN},0.25)`],
    [width * 1.8, `rgba(${GOLD},0.6)`],
    [width * 0.7, "rgba(255,255,255,0.95)"],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, width * 5);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, `rgba(${GOLD},0.6)`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(head.x - width * 5, head.y - width * 5, width * 10, width * 10);
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  star(ctx, head.x, head.y, width * 3.2);
  ctx.restore();
};

/** A sword's white crescent sweeping across the frame at `slash@t`: the page's own slash, uncovered as it swings, then gone. */
export const drawSlash = (ctx: Ctx2D, shot: Shot, localT: number) => {
  const a = ageOf(shot, "slash", localT, 0.1);
  if (a < 0) {
    return;
  }
  const sweep = easeOut(a / 0.14);
  const fade = clamp(1 - (a - 0.45) / 0.35);
  if (fade <= 0) {
    return;
  }
  const R = Math.hypot(W, H) * 0.62;
  const c = { x: W * 0.05, y: H * 1.15 };
  const a0 = -1.6;
  const a1 = -0.05;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.arc(c.x, c.y, R * 1.3, a0, a0 + (a1 - a0) * sweep);
  ctx.closePath();
  ctx.clip();
  pageSlash(ctx, W, H, `${shot.index}`, 2);
  ctx.restore();
  // the flash of the cut itself
  const flash = Math.max(0, 1 - a / 0.12);
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(0.6 * flash).toFixed(3)})`;
    ctx.fillRect(-200, -200, W + 400, H + 400);
  }
};

// ---------------------------------------------------------------- object inserts

const SURFACES = new Set(["road", "zebra", "counter", "table", "floor", "bed", "junk", "ground", "bar", "hands"]);

const cache = new Map<string, HTMLCanvasElement>();
let maskCanvas: HTMLCanvasElement | null = null;

/** The page's drawing of the insert, once a shot and a size, on a canvas the frame's size. */
const panel = (shot: Shot, obj: ObjectShot, fx: string[], width: number, height: number, tag: string) => {
  const key = `${shot.index}:${shot.src}:${tag}:${width}x${height}`;
  const hit = cache.get(key);
  if (hit) {
    return hit;
  }
  if (cache.size > 12) {
    cache.clear();
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const rows = shot.lines.filter((l) => l.kind === "system" && l.form !== "status").flatMap((l) => l.text.split(" / "));
  const night = shot.fx.includes("dark") || !shot.location.endsWith("-dawn");
  // (in the cel finish a few things are drawn for a phone: object.ts `screen`)
  drawObjectPanel(canvas, obj, shot.location, night, rows, width / W, fx, { screen: styleNow() === "cel" });
  cache.set(key, canvas);
  return canvas;
};

const objectOf = (shot: Shot): ObjectShot | null => {
  const o = shot.object;
  if (!o) {
    return null;
  }
  return {
    kind: o.kind,
    states: o.states,
    view: o.view,
    ...(o.on && SURFACES.has(o.on) ? { on: o.on as Surface } : {}),
    ...(o.time ? { time: o.time } : {}),
  };
};

/** Rain still falling over the junk heap: the page draws its streaks still, the video lets them fall. */
const rainOver = (ctx: Ctx2D, time: number, seed: number) => {
  const r = rng(`rain:${seed}`);
  ctx.save();
  ctx.strokeStyle = "rgba(220,232,255,0.35)";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 90; i += 1) {
    const x0 = r() * (W + 300) - 150;
    const speed = 1900 + r() * 900;
    const len = 50 + r() * 60;
    const y = ((r() * (H + 300) + time * speed) % (H + 300)) - 150;
    const x = x0 - (y / H) * 160;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.16, y + len);
    ctx.stroke();
  }
  ctx.restore();
};

/**
 * An object insert on video: the page's drawing, filling the frame, the lens
 * pushing slowly in. With `repair` on a sword the light strikes at the break,
 * pours up the blade to the point, and the sword comes out legendary.
 */
export const drawObjectShot = (ctx: Ctx2D, shot: Shot, localT: number, time: number) => {
  const obj = objectOf(shot);
  if (!obj) {
    return false;
  }
  const pixel = ctx.canvas.width / W;
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const sword = obj.kind.startsWith("sword");
  const age = ageOf(shot, "repair", localT, REPAIR_AT);
  const mending = sword && age > -90;
  // a repair frames the whole sword from the first frame, so the cut to it does not jump
  const plain = panel(shot, mending ? { ...obj, states: [...obj.states, "whole"] } : obj, [], width, height, "plain");
  // the slow push in, towards the break when there is a repair
  const pts = sword ? swordPoints(obj, W, H) : null;
  const focus = mending && pts ? pts.snap : { x: W / 2, y: H / 2 };
  const push = 1.02 + 0.07 * clamp(localT / Math.max(shot.duration, 0.1));
  ctx.save();
  ctx.translate(focus.x, focus.y);
  ctx.scale(push, push);
  ctx.translate(-focus.x, -focus.y);
  const blit = (canvas: HTMLCanvasElement, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(canvas, 0, 0, W, H);
    ctx.restore();
  };
  if (!(mending && pts)) {
    blit(plain);
    if (obj.on === "junk" || shot.location === "alley-rain") {
      rainOver(ctx, time, shot.index);
    }
    ctx.restore();
    return true;
  }
  const lit = panel(shot, obj, ["repair"], width, height, "mend");
  const done = panel(shot, { ...obj, kind: "sword-legendary", states: obj.states.filter((s) => s !== "whole") }, [], width, height, "done");
  if (age < REPAIR_DONE) {
    blit(plain);
    if (age > 0) {
      // the page's flash uncovered from the break outward: the dark and the rays spread, the light runs up the blade
      const reach = Math.hypot(pts.tip.x - pts.snap.x, pts.tip.y - pts.snap.y);
      const rad = reach * 1.6 * easeOut(age / 0.9) + 1;
      maskCanvas = maskCanvas ?? document.createElement("canvas");
      const mask = maskCanvas;
      mask.width = width;
      mask.height = height;
      const m = mask.getContext("2d");
      if (m) {
        m.drawImage(lit, 0, 0);
        m.globalCompositeOperation = "destination-in";
        const g = m.createRadialGradient(pts.snap.x * pixel, pts.snap.y * pixel, 0, pts.snap.x * pixel, pts.snap.y * pixel, rad * pixel);
        g.addColorStop(0, "rgba(0,0,0,1)");
        g.addColorStop(0.8, "rgba(0,0,0,1)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        m.fillStyle = g;
        m.fillRect(0, 0, width, height);
        // the page prints its flash in black and white: on video it takes the night's indigo
        m.globalCompositeOperation = "source-atop";
        m.fillStyle = "rgba(52,34,120,0.32)";
        m.fillRect(0, 0, width, height);
        m.globalCompositeOperation = "source-over";
        blit(mask);
      }
      pour(ctx, pts.snap, pts.tip, age / 0.95, 16);
    }
  } else {
    blit(lit, clamp(1 - (age - REPAIR_DONE) / 0.25));
    blit(done, clamp((age - REPAIR_DONE) / 0.25));
  }
  if (obj.on === "junk" || shot.location === "alley-rain") {
    rainOver(ctx, time, shot.index);
  }
  drawRepairFlash(ctx, age < REPAIR_DONE ? pts.snap : { x: (pts.snap.x + pts.tip.x) / 2, y: (pts.snap.y + pts.tip.y) / 2 }, pts.u * 0.035, age, time, `${shot.index}`);
  ctx.restore();
  return true;
};
