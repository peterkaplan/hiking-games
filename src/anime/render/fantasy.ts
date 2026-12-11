import { rng, TAU } from "../engine/util";
import { FONT_CAPTION, FONT_IMPACT } from "./text";
import { weatherLive } from "./weather";
import {
  across,
  ahead,
  box3,
  captureItem,
  capturing,
  cloud,
  disc,
  fill3,
  fillAll,
  glow2,
  ground,
  HZ,
  type Inks,
  lens,
  letter,
  light3,
  NEAR,
  onFace,
  P,
  pen,
  type Rgb,
  rays,
  type SetCtx,
  type Span,
  scaleAt,
  seg,
  setMat,
  sideOn,
  toneOf,
  upright,
  useInks,
  type V3,
} from "./town";

/**
 * The sets of the fantasy series ("My Skill Is Only [Repair]?!",
 * src/anime/manga/harem/plan.md): the throne room, the rainy alley, the
 * frontier town street, the adventurers' guild and the forest road. They are
 * inked as the one-shot's sets are (town.ts): lines in perspective over flat
 * fills, each one of the page's tone sheets, seen through the same lens, so
 * the figures of any framing stand on their floors.
 *
 * Each says where we are by one or two big shapes a phone-sized page still
 * reads: the red carpet running up to the throne, the junk heap under the
 * rain, the well in the cobbled street, the counter under the big sign and
 * the papered request board, the trunks over the dirt road.
 */

type Ctx2D = SetCtx;
let I: Inks = useInks([128, 128, 128], 0);

const inks = (hue: Rgb, amount = 0.5) => {
  I = useInks(hue, amount);
};

// ---------------------------------------------------------------- shapes

/** An upright drum standing on the ground (a barrel, a well): sides, hoops, the lid's ellipse. */
const drum = (ctx: Ctx2D, x: number, z: number, rad: number, y0: number, y1: number, body: string, top: string, hoops: number[] = [], bulge = 0) => {
  if (capturing()) {
    captureItem({ k: "drum", x, z, rad, y0, y1, tone: toneOf(body), top: toneOf(top), hoops, bulge });
    return;
  }
  if (ahead(x, z) < NEAR * 2) {
    return;
  }
  const [cx, b] = P(x, y0, z);
  const [, t] = P(x, y1, z);
  const rx = rad * scaleAt(ahead(x, z));
  const ryAt = (y: number) => Math.abs(P(x, y, z - rad)[1] - P(x, y, z + rad)[1]) / 2;
  const rb = ryAt(y0);
  const rt = ryAt(y1);
  const out = rx * bulge;
  ctx.beginPath();
  ctx.moveTo(cx - rx, t);
  ctx.quadraticCurveTo(cx - rx - out * 2, (t + b) / 2, cx - rx, b);
  ctx.ellipse(cx, b, rx, rb, 0, Math.PI, 0, true);
  ctx.quadraticCurveTo(cx + rx + out * 2, (t + b) / 2, cx + rx, t);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.2);
  ctx.stroke();
  for (const h of hoops) {
    const [, hy] = P(x, y0 + (y1 - y0) * h, z);
    const ry = ryAt(y0 + (y1 - y0) * h);
    const w = rx + out * (1 - Math.abs(h - 0.5) * 2) * 1.5;
    pen(ctx, 1.6);
    ctx.beginPath();
    ctx.ellipse(cx, hy, w, ry, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(cx, t, rx, rt, 0, 0, TAU);
  ctx.fillStyle = top;
  ctx.fill();
  pen(ctx, 1.2);
  ctx.stroke();
};

/** A box turned any way, for the 3D port: its centre and the half of each of its three edges, as captured faces in scope `mat`. */
const obox3 = (c: V3, a: V3, b: V3, k: V3, mat: string, tone: "ink" | "dark" | "mid" | "light" = "ink") => {
  const at = (i: number, j: number, l: number): V3 => [c[0] + a[0] * i + b[0] * j + k[0] * l, c[1] + a[1] * i + b[1] * j + k[1] * l, c[2] + a[2] * i + b[2] * j + k[2] * l];
  const faces: V3[][] = [
    [at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1)],
    [at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)],
    [at(-1, -1, -1), at(-1, 1, -1), at(-1, 1, 1), at(-1, -1, 1)],
    [at(1, -1, -1), at(1, 1, -1), at(1, 1, 1), at(1, -1, 1)],
    [at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1)],
    [at(-1, 1, -1), at(1, 1, -1), at(1, 1, 1), at(-1, 1, 1)],
  ];
  for (const pts of faces) {
    captureItem({ k: "poly", pts, tone, fill: I.ink, mat });
  }
};

const unit3 = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const scale3 = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];

/**
 * The 3D port's blade: steel tapering from the guard to its point (or to
 * where it snapped), ground to a ridge down its middle so each side of the
 * ridge takes the light its own way, `w` metres from the ridge to an edge; a
 * squared crossguard, a wrapped grip and a pommel behind `a`.
 */
const blade3 = (a: V3, b: V3, w: number, broken: boolean, lying = false) => {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const along = unit3(d);
  // the blade's breadth: across the frame as the 2D set drew it, or flat along the ground for one lying there
  const c: V3 = lying ? [d[2], 0, -d[0]] : [d[1], -d[0], 0];
  const cl = Math.hypot(...c) || 1;
  const n: V3 = cl > 1e-6 ? [(c[0] / cl) * w, (c[1] / cl) * w, 0] : [w, 0, 0];
  // the blade's face, and the ridge standing off it
  const face = unit3(cross3(along, n));
  const ridge = scale3(face, Math.max(0.003, w * 0.12));
  const at = (t: number, s: number, up = 0): V3 => [a[0] + d[0] * t + n[0] * s + ridge[0] * up, a[1] + d[1] * t + n[1] * s + ridge[1] * up, a[2] + d[2] * t + n[2] * s + ridge[2] * up];
  // the edge from the guard to the tip, tapering; the ridge down the middle
  const edge: [number, number][] = broken
    ? [
        [0, 1],
        [0.3, 0.92],
        [0.62, 0.84],
        [0.665, 0.25],
        [0.6, -0.35],
        [0.63, -0.84],
        [0.3, -0.92],
        [0, -1],
      ]
    : [
        [0, 1],
        [0.45, 0.88],
        [0.82, 0.72],
        [1, 0],
        [0.82, -0.72],
        [0.45, -0.88],
        [0, -1],
      ];
  const tip = broken ? 0.63 : 1;
  for (const up of [1, -1]) {
    for (const side of [1, -1]) {
      // one bevel: from the ridge out to this side's edge
      const rim = edge.filter(([, s]) => Math.sign(s) === side || s === 0).map(([t, s]) => at(t, s));
      const pts: V3[] = side > 0 ? [at(0, 0, up), ...rim, at(tip, 0, up)] : [at(tip, 0, up), ...rim, at(0, 0, up)];
      captureItem({ k: "poly", pts, tone: "paper", fill: I.paper, mat: "blade" });
    }
  }
  // the light along the edge a painter gives steel: a thin bright line down the side the light comes from
  const lit = edge.filter(([, s]) => s > 0);
  for (let i = 0; i + 1 < lit.length; i += 1) {
    const [t0, s0] = lit[i] as [number, number];
    const [t1, s1] = lit[i + 1] as [number, number];
    captureItem({ k: "poly", pts: [at(t0, s0), at(t1, s1), at(t1, s1 - 0.16, 0.6), at(t0, s0 - 0.16, 0.6)], tone: "paper", fill: I.paper, mat: "blade.edge" });
  }
  // the crossguard: a squared bar across the blade at the hilt, 0.22 by 0.04 by 0.04
  const across = unit3(n);
  obox3(a, scale3(across, 0.11), scale3(along, 0.02), scale3(face, 0.02), "blade.guard");
  // the grip, 0.14 m, and its pommel
  const g1: V3 = [a[0] - along[0] * 0.02, a[1] - along[1] * 0.02, a[2] - along[2] * 0.02];
  const g2: V3 = [a[0] - along[0] * 0.16, a[1] - along[1] * 0.16, a[2] - along[2] * 0.16];
  captureItem({ k: "line", a: g1, b: g2, px: 3, tone: "ink", mat: "blade.grip" });
  obox3([a[0] - along[0] * 0.18, a[1] - along[1] * 0.18, a[2] - along[2] * 0.18], scale3(across, 0.025), scale3(along, 0.022), scale3(face, 0.025), "blade.guard");
};

/** A blade lying from `a` to `b` in the set: a pale sliver with an inked edge, snapped short if `broken`, its guard and grip at `a`. */
const blade = (ctx: Ctx2D, a: V3, b: V3, w: number, broken: boolean) => {
  if (capturing()) {
    const wm = w / scaleAt(Math.max(ahead(a[0], a[2]), NEAR));
    if (broken) {
      blade3(a, b, wm, true);
    } else {
      // in the round the low end is buried in the heap: a whole blade is stuck in it point first, its hilt up where it is seen
      blade3(b, [a[0] - (b[0] - a[0]) * 0.08, a[1] - (b[1] - a[1]) * 0.08, a[2] - (b[2] - a[2]) * 0.08], wm, false);
    }
    return;
  }
  const [ax, ay] = P(...a);
  const [bx, by] = P(...b);
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const nx = (-(by - ay) / len) * w;
  const ny = ((bx - ax) / len) * w;
  const tip = broken ? 0.62 : 1;
  const ex = ax + (bx - ax) * tip;
  const ey = ay + (by - ay) * tip;
  ctx.beginPath();
  ctx.moveTo(ax + nx, ay + ny);
  if (broken) {
    ctx.lineTo(ex + nx, ey + ny);
    ctx.lineTo(ex + nx * 0.2 + (bx - ax) * 0.05, ey + ny * 0.2 + (by - ay) * 0.05);
    ctx.lineTo(ex - nx * 0.4 - (bx - ax) * 0.03, ey - ny * 0.4 - (by - ay) * 0.03);
    ctx.lineTo(ex - nx, ey - ny);
  } else {
    ctx.lineTo(ex + nx * 0.8 - (bx - ax) * 0.08, ey + ny * 0.8 - (by - ay) * 0.08);
    ctx.lineTo(ex, ey);
    ctx.lineTo(ex - nx * 0.8 - (bx - ax) * 0.08, ey - ny * 0.8 - (by - ay) * 0.08);
  }
  ctx.lineTo(ax - nx, ay - ny);
  ctx.closePath();
  ctx.fillStyle = I.paper;
  ctx.fill();
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.2);
  ctx.stroke();
  // the fuller down its middle, the guard across, the grip
  pen(ctx, 0.6);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax + (ex - ax) * 0.7, ay + (ey - ay) * 0.7);
  ctx.stroke();
  pen(ctx, Math.max(2, w * 0.9));
  ctx.beginPath();
  ctx.moveTo(ax + nx * 3, ay + ny * 3);
  ctx.lineTo(ax - nx * 3, ay - ny * 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - (bx - ax) * 0.22, ay - (by - ay) * 0.22);
  ctx.stroke();
};

/** A hanging banner on a face at depth z: a long cloth with a swallowtail foot and a pale emblem. */
const banner = (ctx: Ctx2D, x: number, y0: number, y1: number, z: number, w: number, crest: "crown" | "lion") => {
  const pts: V3[] = [
    [x - w / 2, y1, z],
    [x + w / 2, y1, z],
    [x + w / 2, y0, z],
    [x, y0 + (y1 - y0) * 0.12, z],
    [x - w / 2, y0, z],
  ];
  fill3(ctx, pts, I.ink, 1.2);
  seg(ctx, [x - w * 0.7, y1, z - 0.01], [x + w * 0.7, y1, z - 0.01], 3);
  onFace(ctx, [x - w / 2, y1, z - 0.02], [w, 0, 0], [0, -(y1 - y0), 0], 100, 300, () => {
    ctx.strokeStyle = I.light;
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 80, 230);
    ctx.fillStyle = I.paper;
    if (crest === "crown") {
      ctx.beginPath();
      ctx.moveTo(22, 120);
      ctx.lineTo(22, 80);
      ctx.lineTo(36, 100);
      ctx.lineTo(50, 70);
      ctx.lineTo(64, 100);
      ctx.lineTo(78, 80);
      ctx.lineTo(78, 120);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(50, 60);
      ctx.lineTo(80, 80);
      ctx.lineTo(74, 140);
      ctx.lineTo(50, 160);
      ctx.lineTo(26, 140);
      ctx.lineTo(20, 80);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = I.ink;
      ctx.fillRect(46, 76, 8, 70);
      ctx.fillRect(32, 100, 36, 8);
    }
  });
};

/** A tall arched window in a side wall at x, running z0..z1, sill y0 to the head of its arch y1. */
const sideWindow = (ctx: Ctx2D, x: number, y0: number, y1: number, z0: number, z1: number, glass: string) => {
  const zm = (z0 + z1) / 2;
  const half = (z1 - z0) / 2;
  const spring = y1 - half;
  const pts: V3[] = [
    [x, y0, z0],
    [x, y0, z1],
    [x, spring, z1],
  ];
  for (let i = 1; i < 12; i += 1) {
    const a = (i / 12) * Math.PI;
    pts.push([x, spring + Math.sin(a) * half * 1.6, zm + Math.cos(a) * half]);
  }
  pts.push([x, spring, z0]);
  fill3(ctx, pts, glass, 1.4);
  seg(ctx, [x, y0, zm], [x, spring + half * 1.6, zm], 1);
  seg(ctx, [x, (y0 + spring) / 2, z0], [x, (y0 + spring) / 2, z1], 1);
};

/** Rain: fine slanting strokes over the span, white where it falls past the dark, and splashes on the ground. */
const rain = (ctx: Ctx2D, span: Span, seed: string, n = 900) => {
  const r = rng(seed);
  ctx.strokeStyle = I.paper;
  pen(ctx, 0.8);
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const x = span.x0 + r() * (span.x1 - span.x0);
    const y = span.y0 + r() * (span.y1 - span.y0);
    const len = 30 + r() * 60;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.18, y + len);
  }
  ctx.stroke();
  ctx.strokeStyle = I.ink;
  pen(ctx, 0.6);
  ctx.beginPath();
  for (let i = 0; i < n / 3; i += 1) {
    const x = span.x0 + r() * (span.x1 - span.x0);
    const y = span.y0 + r() * (span.y1 - span.y0);
    const len = 30 + r() * 50;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.18, y + len);
  }
  ctx.stroke();
};

/** Splashes on a wet floor between depths z0 and z1: little white crowns. */
const splashes = (ctx: Ctx2D, x0: number, x1: number, z0: number, z1: number, n: number, seed: string) => {
  const r = rng(seed);
  ctx.strokeStyle = I.paper;
  for (let i = 0; i < n; i += 1) {
    const x = x0 + r() * (x1 - x0);
    const z = z0 + r() * (z1 - z0);
    const [sx, sy] = P(x, 0, z);
    const s = scaleAt(ahead(x, z)) * 0.06;
    pen(ctx, 0.9);
    ctx.beginPath();
    ctx.ellipse(sx, sy, s, s * 0.3, 0, Math.PI, 0);
    ctx.moveTo(sx - s * 0.6, sy - s * 0.2);
    ctx.lineTo(sx - s * 0.9, sy - s * 0.8);
    ctx.moveTo(sx + s * 0.6, sy - s * 0.2);
    ctx.lineTo(sx + s * 0.9, sy - s * 0.8);
    ctx.stroke();
  }
};

/** Flagstones or cobbles: rows across the floor, each row's joints staggered. */
const paving = (ctx: Ctx2D, x0: number, x1: number, z0: number, z1: number, row: number, stone: number, px = 0.6) => {
  let odd = false;
  for (let z = z0; z < z1; z += row) {
    seg(ctx, [x0, 0.002, z], [x1, 0.002, z], px);
    for (let x = x0 + (odd ? stone / 2 : 0); x < x1; x += stone) {
      seg(ctx, [x, 0.002, z], [x, 0.002, Math.min(z + row, z1)], px * 0.8);
    }
    odd = !odd;
  }
};

// ---------------------------------------------------------------- the throne room

const THRONE_HUE: Rgb = [200, 150, 120];
const HALL = { half: 6.5, back: 24, ceil: 9.5, pillars: [4, 8, 12, 16, 20], px: 4.4, carpet: 1.15, steps: 20 };

const throneRoom = (ctx: Ctx2D, span: Span) => {
  lens(540);
  inks(THRONE_HUE, 0.5);
  const { half, back, ceil, px: pillarX, carpet } = HALL;
  fillAll(ctx, span, I.dark);
  // the side walls, the far wall, the vault
  for (const side of [-1, 1]) {
    sideOn(ctx, side * half, 0, ceil, NEAR, back, I.mid, 1.4);
    for (const z of [6, 10, 14, 18]) {
      sideWindow(ctx, side * half, 3.2, 8.2, z - 0.7, z + 0.7, I.paper);
    }
  }
  upright(ctx, -half, half, 0, ceil, back, I.mid, 1.4);
  fill3(
    ctx,
    [
      [-half, ceil, NEAR],
      [half, ceil, NEAR],
      [half, ceil, back],
      [-half, ceil, back],
    ],
    I.ink
  );
  // the floor: flagstones, light, the carpet laid over them
  ground(ctx, -half, half, NEAR, back, I.light, 1);
  paving(ctx, -half, half, 0.5, back, 1.2, 1.6, 0.5);
  // the dais: three steps across the far end, the carpet running up them
  const steps: [number, number, number][] = [
    [3.6, 0, HALL.steps],
    [2.8, 0.28, HALL.steps + 0.7],
    [2.0, 0.56, HALL.steps + 1.4],
  ];
  for (const [w, y, z] of steps) {
    box3(ctx, [-w, w], [y, y + 0.28], [z, back], { front: I.light, top: I.paper, side: I.mid }, 1.4);
    upright(ctx, -carpet, carpet, y, y + 0.28, z - 0.005, I.dark, 1);
    ground(ctx, -carpet, carpet, z, z + 0.7, I.dark, 1, y + 0.281);
  }
  ground(ctx, -carpet, carpet, NEAR, HALL.steps, I.dark, 1.2, 0.004);
  // its gold edging
  for (const s of [-1, 1]) {
    seg(ctx, [s * (carpet - 0.12), 0.006, NEAR], [s * (carpet - 0.12), 0.006, HALL.steps], 1.2, I.paper);
  }
  // behind the throne: a great hanging, the crown on it
  const hz = back - 0.05;
  upright(ctx, -2.4, 2.4, 1.0, 8.2, hz, I.ink, 1.4);
  onFace(ctx, [-2.4, 8.2, hz - 0.01], [4.8, 0, 0], [0, -7.2, 0], 240, 360, () => {
    ctx.strokeStyle = I.light;
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 212, 332);
    ctx.fillStyle = I.light;
    ctx.beginPath();
    ctx.moveTo(60, 150);
    ctx.lineTo(60, 80);
    ctx.lineTo(90, 115);
    ctx.lineTo(120, 60);
    ctx.lineTo(150, 115);
    ctx.lineTo(180, 80);
    ctx.lineTo(180, 150);
    ctx.closePath();
    ctx.fill();
  });
  // the throne: a tall pointed back, the seat, the arms
  const tz = back - 0.5;
  const ty = 0.84;
  fill3(
    ctx,
    [
      [-0.8, ty, tz],
      [0.8, ty, tz],
      [0.8, ty + 2.6, tz],
      [0.45, ty + 3.0, tz],
      [0, ty + 3.6, tz],
      [-0.45, ty + 3.0, tz],
      [-0.8, ty + 2.6, tz],
    ],
    I.dark,
    2
  );
  fill3(
    ctx,
    [
      [-0.55, ty + 0.6, tz - 0.01],
      [0.55, ty + 0.6, tz - 0.01],
      [0.55, ty + 2.5, tz - 0.01],
      [0, ty + 3.1, tz - 0.01],
      [-0.55, ty + 2.5, tz - 0.01],
    ],
    I.ink,
    1
  );
  box3(ctx, [-0.75, 0.75], [ty, ty + 0.55], [tz - 0.8, tz], { front: I.dark, top: I.mid, side: I.dark }, 1.6);
  for (const s of [-1, 1]) {
    box3(ctx, s < 0 ? [-0.95, -0.7] : [0.7, 0.95], [ty, ty + 1.0], [tz - 0.85, tz], { front: I.mid, top: I.paper, side: I.mid }, 1.4);
    glow2(ctx, ...P(s * 0.83, ty + 1.08, tz - 0.85), scaleAt(ahead(0, tz)) * 0.12, [I.paper]);
  }
  // the pillars down both sides, banners hung on their faces toward the carpet
  for (const z of [...HALL.pillars].reverse()) {
    for (const side of [-1, 1]) {
      const x = side * pillarX;
      box3(ctx, [x - 0.55, x + 0.55], [0, 0.45], [z - 0.55, z + 0.55], { front: I.light, top: I.paper, side: I.mid }, 1.4);
      box3(ctx, [x - 0.4, x + 0.4], [0.45, ceil - 0.6], [z - 0.4, z + 0.4], { front: I.paper, side: I.light }, 1.4);
      box3(ctx, [x - 0.6, x + 0.6], [ceil - 0.6, ceil], [z - 0.6, z + 0.6], { front: I.light, bottom: I.mid, side: I.mid }, 1.4);
      // fluting
      for (const f of [-0.2, 0, 0.2]) {
        seg(ctx, [x + f, 0.5, z - 0.405], [x + f, ceil - 0.65, z - 0.405], 0.5);
      }
      banner(ctx, x, 3.4, 7.8, z - 0.42, 0.7, z % 8 === 0 ? "crown" : "lion");
    }
  }
};

// ---------------------------------------------------------------- the rainy alley

const ALLEY_HUE: Rgb = [70, 90, 150];

/**
 * The 3D port's round shield, leaning back `tilt` radians against what it is
 * propped on: its boards painted in quarters of two colours, an iron rim
 * round it and a domed iron boss in the middle.
 */
const shield3 = (c: V3, rad: number, tilt: number) => {
  const v: V3 = [0, Math.cos(tilt), Math.sin(tilt)];
  const n: V3 = [0, Math.sin(tilt), -Math.cos(tilt)];
  const pt = (a: number, r: number, lift: number): V3 => [c[0] + Math.cos(a) * r * 0.92, c[1] + Math.sin(a) * r * v[1] + n[1] * lift, c[2] + Math.sin(a) * r * v[2] + n[2] * lift];
  // the boards in four quarters, the colours alternating
  for (let q = 0; q < 4; q += 1) {
    const pts: V3[] = [pt(0, 0, 0)];
    for (let i = 0; i <= 8; i += 1) {
      pts.push(pt(((q + i / 8) * TAU) / 4 + 0.35, rad - 0.035, 0));
    }
    captureItem({ k: "poly", pts, tone: q % 2 === 0 ? "mid" : "dark", fill: I.mid, mat: "junk.shield" });
  }
  // the iron rim, 4 cm, standing a little proud of the boards and wrapping their edge
  const seg = 32;
  for (let i = 0; i < seg; i += 1) {
    const a0 = (i / seg) * TAU;
    const a1 = ((i + 1) / seg) * TAU;
    captureItem({ k: "poly", pts: [pt(a0, rad - 0.045, 0.012), pt(a1, rad - 0.045, 0.012), pt(a1, rad, 0.012), pt(a0, rad, 0.012)], tone: "ink", fill: I.ink, mat: "junk.shield.rim" });
    captureItem({ k: "poly", pts: [pt(a0, rad, 0.012), pt(a1, rad, 0.012), pt(a1, rad, -0.02), pt(a0, rad, -0.02)], tone: "ink", fill: I.ink, mat: "junk.shield.rim" });
  }
  // the boss: a low dome of iron
  for (let ring = 0; ring < 3; ring += 1) {
    const r0 = rad * 0.2 * Math.cos((ring / 3) * (Math.PI / 2));
    const r1 = rad * 0.2 * Math.cos(((ring + 1) / 3) * (Math.PI / 2));
    const h0 = 0.07 * Math.sin((ring / 3) * (Math.PI / 2)) + 0.004;
    const h1 = 0.07 * Math.sin(((ring + 1) / 3) * (Math.PI / 2)) + 0.004;
    for (let i = 0; i < 16; i += 1) {
      const a0 = (i / 16) * TAU;
      const a1 = ((i + 1) / 16) * TAU;
      captureItem({ k: "poly", pts: [pt(a0, r0, h0), pt(a1, r0, h0), pt(a1, Math.max(r1, 0.002), h1), pt(a0, Math.max(r1, 0.002), h1)], tone: "light", fill: I.light, mat: "junk.shield.boss" });
    }
  }
};

/** The 3D port's lantern glass: glazing bars of wood across each of its four sides, `k` out from its middle. */
const muntins3 = (lx: number, y0: number, y1: number, lz: number, k: number) => {
  const was = setMat("lantern.wood");
  const ym = (y0 + y1) / 2;
  for (const [dx, dz] of [
    [0, -k],
    [0, k],
    [-k, 0],
    [k, 0],
  ] as const) {
    captureItem({ k: "line", a: [lx + dx, y0, lz + dz], b: [lx + dx, y1, lz + dz], px: 2, tone: "ink" });
    const ax: V3 = dx === 0 ? [lx - k, ym, lz + dz] : [lx + dx, ym, lz - k];
    const bx: V3 = dx === 0 ? [lx + k, ym, lz + dz] : [lx + dx, ym, lz + k];
    captureItem({ k: "line", a: ax, b: bx, px: 2, tone: "ink" });
  }
  setMat(was);
};

/** The 3D alley's roofs, which the 2D lens never looked up at: eaves out over the lane, a slope of slates back from them. */
const alleyRoof = (x: number, xu: number, h: number, z0: number, z1: number) => {
  const s = Math.sign(x);
  const eave = xu - s * 0.35;
  const back = x + s * 3.2;
  const was = setMat("wall.roof");
  captureItem({
    k: "poly",
    pts: [
      [eave, h - 0.1, z0 - 0.05],
      [eave, h - 0.1, z1 + 0.05],
      [back, h + 2.2, z1 + 0.05],
      [back, h + 2.2, z0 - 0.05],
    ],
    tone: "ink",
    fill: I.ink,
  });
  setMat("wall.beam");
  captureItem({ k: "line", a: [eave, h - 0.1, z0 - 0.05], b: [eave, h - 0.1, z1 + 0.05], px: 3, tone: "ink" });
  setMat(was);
};

/** A timber-framed wall side on at x, from z0 to z1: dark plaster between black beams, a window or two. */
const timberSide = (ctx: Ctx2D, x: number, z0: number, z1: number, h: number, plaster: string, seed: string, lit: number) => {
  const r = rng(seed);
  const solid = capturing();
  // the upper floor juts out over the alley; the 2D set draws its face flat, the 3D one stands it on its jetty
  const jut = -Math.sign(x) * 0.5;
  const xu = solid ? x + jut : x;
  const was = setMat("wall");
  sideOn(ctx, x, 0, solid ? h * 0.5 : h, z0, z1, plaster, 1.2);
  if (solid) {
    sideOn(ctx, xu, h * 0.5, h, z0, z1, plaster);
    alleyRoof(x, xu, h, z0, z1);
  }
  setMat("wall.beam");
  for (const y of [0.25, h * 0.45, h * 0.5, h - 0.05]) {
    const bx = y > h * 0.47 ? xu : x;
    seg(ctx, [bx, y, z0], [bx, y, z1], 2.2);
  }
  for (let z = z0; z <= z1 + 0.01; z += 1.6) {
    if (solid) {
      seg(ctx, [x, 0, z], [x, h * 0.5, z], 2.2);
      seg(ctx, [xu, h * 0.5, z], [xu, h, z], 2.2);
    } else {
      seg(ctx, [x, 0, z], [x, h, z], 2.2);
    }
    if (z + 1.6 <= z1 && r() < 0.6) {
      seg(ctx, [xu, h * 0.5, z], [xu, h - 0.05, z + 1.6], 1.6);
    }
  }
  setMat("wall.jut");
  fill3(
    ctx,
    [
      [x, h * 0.5, z0],
      [x + jut, h * 0.5, z0],
      [x + jut, h * 0.5, z1],
      [x, h * 0.5, z1],
    ],
    I.ink
  );
  for (let z = z0 + 0.4; z < z1 - 0.9; z += 3.2) {
    const glow = r() < lit;
    setMat("wall.window");
    sideOn(ctx, x, 1.0, 1.9, z, z + 0.7, glow ? I.paper : I.ink, 1.2);
    setMat("wall.window.bar");
    seg(ctx, [x, 1.45, z], [x, 1.45, z + 0.7], 1);
    seg(ctx, [x, 1.0, z + 0.35], [x, 1.9, z + 0.35], 1);
    setMat("wall.window");
    sideOn(ctx, x + jut, h * 0.6, h * 0.85, z + 0.3, z + 0.8, glow ? I.light : I.ink, 1);
    if (glow) {
      light3([x - Math.sign(x) * 0.5, 1.5, z + 0.35], "window");
    }
  }
  setMat(was);
};

const alleyRain = (ctx: Ctx2D, span: Span) => {
  lens(540);
  inks(ALLEY_HUE, 0.5);
  fillAll(ctx, span, I.ink);
  const w = 1.9;
  const deep = 40;
  const solid = capturing();
  // the strip of night sky between the eaves
  setMat("sky");
  fill3(
    ctx,
    [
      [-w, 9, NEAR],
      [w, 9, NEAR],
      [w, 9, deep],
      [-w, 9, deep],
    ],
    I.dark
  );
  // at the far end, a lit street seen through an arch
  setMat("end");
  upright(ctx, -w, w, 0, 9, deep, I.ink);
  upright(ctx, -1.0, 1.0, 0, 2.4, deep - 0.01, I.light, 1);
  glow2(ctx, ...P(0, 1.2, deep), scaleAt(deep) * 0.9, [I.mid, I.light, I.paper]);
  light3([0, 1.6, deep - 1.2], "arch");
  if (solid) {
    // the arch's round head, which the 2D set leaves to the glow
    const head: V3[] = [];
    for (let i = 0; i <= 16; i += 1) {
      const a = (i / 16) * Math.PI;
      head.push([Math.cos(a), 2.4 + Math.sin(a) * 0.8, deep - 0.01]);
    }
    captureItem({ k: "poly", pts: head, tone: "light", fill: I.light });
  }
  // the cobbles, wet, black, broken up by puddles of reflected light
  setMat("ground");
  ground(ctx, -w, w, solid ? -6 : NEAR, deep, I.dark, 1);
  setMat("ground.joint");
  paving(ctx, -w, w, 0.6, deep, 0.5, 0.45, 0.5);
  setMat("puddle");
  const pr = rng("alley-puddles");
  for (let i = 0; i < 9; i += 1) {
    const x = (pr() - 0.5) * w * 1.4;
    const z = 2.5 + pr() * 20;
    fill3(ctx, disc(x, 0.004, z, 0.3 + pr() * 0.5, 18), I.mid);
  }
  // the walls: timber-framed, leaning in, a few windows lit
  for (const side of [-1, 1]) {
    for (let z = 0.3; z < deep - 2; z += 6.4) {
      timberSide(ctx, side * w, z, z + 6.4, 6 + ((z * 7) % 3), I.dark, `alley${side}${z}`, 0.35);
    }
  }
  // a lantern on its bracket on the left wall, its light on the wet stones
  const lx = -w + 0.45;
  const lz = 7;
  setMat("lantern.iron");
  seg(ctx, [-w, 2.9, lz], [lx, 2.9, lz], 2);
  seg(ctx, [lx, 2.9, lz], [lx, 2.7, lz], 1.2);
  // (on video in the cel finish its glow, rays and pool are light, laid by the photography: final.ts drawLamp)
  const inked = !weatherLive();
  if (inked) {
    glow2(ctx, ...P(lx, 2.5, lz), scaleAt(ahead(lx, lz)) * 0.45, [I.mid, I.light, I.paper]);
  }
  setMat("lantern");
  box3(ctx, [lx - 0.12, lx + 0.12], [2.3, 2.7], [lz - 0.12, lz + 0.12], { front: I.paper, side: I.light }, 1.4);
  light3([lx, 2.5, lz], "lantern");
  if (solid) {
    // its iron: a cap, a foot, a post at each corner
    setMat("lantern.iron");
    const k = 0.135;
    captureItem({ k: "box", x: [lx - k - 0.03, lx + k + 0.03], y: [2.7, 2.77], z: [lz - k - 0.03, lz + k + 0.03], tones: { front: "ink", top: "ink", side: "ink", bottom: "ink" } });
    captureItem({ k: "box", x: [lx - k, lx + k], y: [2.25, 2.3], z: [lz - k, lz + k], tones: { front: "ink", top: "ink", side: "ink", bottom: "ink" } });
    for (const [dx, dz] of [
      [-k, -k],
      [k, -k],
      [k, k],
      [-k, k],
    ] as const) {
      captureItem({ k: "line", a: [lx + dx, 2.3, lz + dz], b: [lx + dx, 2.7, lz + dz], px: 2, tone: "ink" });
    }
    muntins3(lx, 2.3, 2.7, lz, 0.126);
  }
  if (inked) {
    rays(ctx, ...P(lx, 2.5, lz), 20, scaleAt(ahead(lx, lz)) * 1.2, 16, "alley-lamp", 0.8);
    setMat("pool");
    fill3(ctx, disc(lx + 0.3, 0.005, lz, 1.0, 22), I.mid);
    fill3(ctx, disc(lx + 0.3, 0.006, lz, 0.45, 18), I.light);
  }
  // the junk heap against the right wall: barrels, a crate, a shield, broken blades sticking out
  const jx = w - 0.75;
  const jz = 5.2;
  setMat("junk.crate");
  box3(ctx, [jx - 0.55, jx + 0.15], [0, 0.55], [jz + 0.9, jz + 1.5], { front: I.mid, top: I.light, side: I.dark }, 1.4);
  seg(ctx, [jx - 0.55, 0, jz + 0.9], [jx + 0.15, 0.55, jz + 0.9], 1);
  setMat("junk.barrel");
  drum(ctx, jx + 0.25, jz + 0.6, 0.38, 0, 1.0, I.mid, I.dark, [0.15, 0.5, 0.85], 0.08);
  drum(ctx, jx - 0.45, jz + 0.1, 0.34, 0, 0.85, I.light, I.dark, [0.15, 0.5, 0.85], 0.08);
  // a barrel on its side, lying across the front of the heap
  if (solid) {
    captureItem({ k: "drum", x: jx - 0.1, z: jz - 0.35, rad: 0.3, y0: 0, y1: 0.8, tone: "mid", top: "dark", hoops: [0.15, 0.5, 0.85], bulge: 0.08, lying: true });
  } else {
    fill3(ctx, disc(jx - 0.1, 0.0, jz - 0.35, 0.55, 20), I.ink);
  }
  for (const [a, b, broken] of [
    [[jx - 0.2, 0.6, jz + 0.5], [jx - 0.9, 1.6, jz + 0.3], true],
    [[jx + 0.1, 0.9, jz + 0.9], [jx + 0.4, 2.1, jz + 1.0], true],
    [[jx - 0.6, 0.35, jz + 0.2], [jx - 1.3, 0.9, jz - 0.1], true],
    [[jx + 0.3, 0.4, jz + 0.2], [jx + 0.15, 1.5, jz - 0.2], false],
  ] as [V3, V3, boolean][]) {
    blade(ctx, a, b, scaleAt(ahead(a[0], a[2])) * 0.035, broken);
  }
  // a round shield propped against the heap, a spear shaft across it
  if (solid) {
    shield3([jx - 0.2, 0.42, jz - 0.78], 0.42, 0.4);
    // and in the round, a sword leant against the end of the fallen barrel, its point on the stones, its hilt up
    blade3([jx - 0.6, 1.0, jz - 0.45], [jx - 0.88, 0.0, jz - 1.0], 0.03, false);
  }
  const [sx, sy] = P(jx - 0.15, 0.45, jz - 0.5);
  const sr = scaleAt(ahead(jx, jz - 0.5)) * 0.42;
  ctx.beginPath();
  ctx.ellipse(sx, sy, sr * 0.85, sr, -0.2, 0, TAU);
  ctx.fillStyle = I.mid;
  ctx.fill();
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(sx, sy, sr * 0.2, sr * 0.24, -0.2, 0, TAU);
  ctx.fillStyle = I.light;
  ctx.fill();
  ctx.stroke();
  setMat("junk.spear");
  seg(ctx, [jx - 1.1, 0.05, jz - 0.9], [jx + 0.4, 1.3, jz + 0.4], 2.4);
  // the rain over all of it, the splashes on the stones (on video in the cel finish the rain falls over the set instead: weather.ts)
  if (!weatherLive()) {
    splashes(ctx, -w, w, 1.2, 14, 70, "alley-splash");
    rain(ctx, span, "alley-rain");
  }
};

// ---------------------------------------------------------------- the frontier town street

const TOWN_HUE: Rgb = [215, 190, 150];
const STREET = { half: 4.2, deep: 70 };

/** The 3D house's body behind its front: the ends of the row, eight metres deep. */
const houseBody = (x: number, z0: number, z1: number, h: number, seed: string) => {
  const back = x + Math.sign(x) * 8;
  for (const z of [z0, z1]) {
    captureItem({
      k: "poly",
      pts: [
        [x, 0, z],
        [back, 0, z],
        [back, h, z],
        [x, h, z],
      ],
      tone: "paper",
      fill: I.paper,
      mat: "house",
    });
  }
  captureItem({
    k: "poly",
    pts: [
      [back, 0, z0],
      [back, 0, z1],
      [back, h, z1],
      [back, h, z0],
    ],
    tone: "paper",
    fill: I.paper,
    mat: "house",
  });
  // a chimney on some
  if (rng(`${seed}-chimney`)() < 0.5) {
    const cz = z0 + (z1 - z0) * 0.3;
    const cx = x + Math.sign(x) * 4.5;
    captureItem({ k: "box", x: [Math.min(cx, cx + 0.6), Math.max(cx, cx + 0.6)], y: [h, h + 3.4], z: [cz, cz + 0.6], tones: { front: "mid", top: "ink", side: "mid", bottom: "mid" }, mat: "house.chimney" });
  }
};

/** The 3D house's roof over one gable: two slopes running back from the street, the ridge level with the gable's peak. */
const houseRoof = (x: number, eave: number, h: number, top: number, a: number, b: number, seed: string) => {
  const back = x + Math.sign(x) * 8.3;
  const m = (a + b) / 2;
  const mat = rng(`${seed}-roof`)() < 0.6 ? "house.roof" : "house.slate";
  for (const [e, f] of [
    [a - 0.25, h - 0.15],
    [b + 0.25, h - 0.15],
  ] as const) {
    captureItem({
      k: "poly",
      pts: [
        [eave, f, e],
        [eave, top + 0.2, m],
        [back, top + 0.2, m],
        [back, f, e],
      ],
      tone: "dark",
      fill: I.dark,
      mat,
    });
  }
  // the back gable, closing the roof's far end
  captureItem({
    k: "poly",
    pts: [
      [back, h, a],
      [back, h, b],
      [back, top, m],
    ],
    tone: "paper",
    fill: I.paper,
    mat: "house",
  });
};

/** A timber-framed house facing the street side on, at x (its front), from z0 to z1, a roof sloping away over it. */
const house = (ctx: Ctx2D, x: number, z0: number, z1: number, h: number, seed: string, sign: "mug" | "sword" | "none") => {
  const r = rng(seed);
  const s = Math.sign(x);
  const was = setMat("house");
  sideOn(ctx, x, 0, h, z0, z1, I.paper, 1.4);
  if (capturing()) {
    houseBody(x, z0, z1, h, seed);
  }
  // the beams
  setMat("house.beam");
  for (const y of [0.15, h * 0.5, h]) {
    seg(ctx, [x, y, z0], [x, y, z1], 2);
  }
  const bays = Math.max(2, Math.round((z1 - z0) / 1.5));
  const bay = (z1 - z0) / bays;
  for (let i = 0; i <= bays; i += 1) {
    seg(ctx, [x, 0, z0 + i * bay], [x, h, z0 + i * bay], 2);
    if (i < bays && i % 2 === 0) {
      seg(ctx, [x, h * 0.5, z0 + i * bay], [x, h, z0 + (i + 1) * bay], 1.4);
    }
  }
  // a door and windows with shutters
  const door = z0 + bay * (0.25 + Math.floor(r() * (bays - 1)));
  setMat("house.door");
  sideOn(ctx, x, 0, 2.0, door, door + 0.9, I.mid, 1.6);
  setMat("house.window");
  for (let i = 0; i < bays; i += 1) {
    const z = z0 + i * bay + bay * 0.3;
    if (Math.abs(z - door) > 1) {
      sideOn(ctx, x, 1.0, 1.7, z, z + bay * 0.4, I.ink, 1.2);
    }
    sideOn(ctx, x, h * 0.6, h * 0.85, z, z + bay * 0.4, I.dark, 1.2);
  }
  // the gables along the street: a pointed plaster end for each bay pair, its eaves dark and overhanging
  const pairs = Math.max(1, Math.round((z1 - z0) / 3.4));
  const g = (z1 - z0) / pairs;
  for (let i = 0; i < pairs; i += 1) {
    const a = z0 + i * g;
    const b = a + g;
    const m = (a + b) / 2;
    const top = h + g * 0.55;
    sideOn(ctx, x, h, h, a, b, null);
    setMat("house");
    fill3(
      ctx,
      [
        [x, h, a],
        [x, h, b],
        [x, top, m],
      ],
      I.paper,
      1.4
    );
    setMat("house.beam");
    seg(ctx, [x, h, m], [x, top, m], 2);
    seg(ctx, [x, h + (top - h) * 0.45, a + g * 0.22], [x, h + (top - h) * 0.45, b - g * 0.22], 1.6);
    setMat("house.window");
    sideOn(ctx, x, h + (top - h) * 0.15, h + (top - h) * 0.38, m - 0.25, m + 0.25, I.ink, 1);
    const eave = x - s * 0.35;
    if (capturing()) {
      houseRoof(x, eave, h, top, a, b, seed);
    }
    setMat("house.eave");
    fill3(
      ctx,
      [
        [eave, h - 0.15, a - 0.25],
        [eave, top + 0.2, m],
        [eave, h - 0.15, b + 0.25],
        [eave, h + 0.1, b + 0.25],
        [eave, top + 0.45, m],
        [eave, h + 0.1, a - 0.25],
      ],
      I.dark,
      1.4
    );
  }
  // the beams as broad dark timbers, not hairlines
  setMat("house.timber");
  for (let i = 0; i <= bays; i += 1) {
    const z = z0 + i * bay;
    sideOn(ctx, x, 0, h, z - 0.08, z + 0.08, I.dark, 0.8);
  }
  sideOn(ctx, x, h * 0.5 - 0.1, h * 0.5 + 0.1, z0, z1, I.dark, 0.8);
  if (sign !== "none") {
    // a hanging sign on an iron bracket, out over the street, its face toward the lens
    const sz = door - 0.4;
    const out = x - s * 1.4;
    setMat("sign.iron");
    seg(ctx, [x, 2.9, sz], [out, 2.9, sz], 2);
    seg(ctx, [out + s * 0.2, 2.9, sz], [out + s * 0.2, 2.75, sz], 1);
    seg(ctx, [out + s * 1.0, 2.9, sz], [out + s * 1.0, 2.75, sz], 1);
    const a = Math.min(out, out + s * 1.2);
    setMat("sign.board");
    upright(ctx, a, a + 1.2, 2.05, 2.75, sz, I.paper, 1.6);
    onFace(ctx, [a, 2.75, sz - 0.01], [1.2, 0, 0], [0, -0.7, 0], 120, 70, () => {
      ctx.fillStyle = I.ink;
      if (sign === "mug") {
        ctx.fillRect(44, 18, 30, 40);
        ctx.lineWidth = 6;
        ctx.strokeStyle = I.ink;
        ctx.beginPath();
        ctx.arc(76, 38, 10, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.fillStyle = I.paper;
        ctx.fillRect(48, 24, 22, 6);
      } else {
        ctx.save();
        ctx.translate(60, 35);
        for (const a2 of [-0.7, 0.7]) {
          ctx.save();
          ctx.rotate(a2);
          ctx.fillRect(-3, -30, 6, 46);
          ctx.fillRect(-11, 12, 22, 5);
          ctx.restore();
        }
        ctx.restore();
      }
    });
  }
  setMat(was);
};

const townStreet = (ctx: Ctx2D, span: Span) => {
  lens(540);
  inks(TOWN_HUE, 0.5);
  const { half, deep } = STREET;
  const solid = capturing();
  fillAll(ctx, span, I.paper);
  // a high clear sky with a few clouds, the hills beyond the palisade
  const cr = rng("town-sky");
  for (let i = 0; i < Math.round((span.x1 - span.x0) / 380); i += 1) {
    cloud(ctx, span.x0 + cr() * (span.x1 - span.x0), 260 + cr() * 360, 180 + cr() * 260, `town-cloud${i}`);
  }
  ctx.fillStyle = I.light;
  ctx.beginPath();
  ctx.moveTo(span.x0, HZ);
  for (let x = span.x0; x <= span.x1; x += 40) {
    ctx.lineTo(x, HZ - 70 - Math.sin(x / 210) * 40 - Math.sin(x / 77) * 14);
  }
  ctx.lineTo(span.x1, HZ);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = I.ink;
  pen(ctx, 0.8);
  ctx.stroke();
  // the road: packed earth at the edges, cobbles down the middle
  const [g0, g1] = across(span, deep, 40);
  const was = setMat("earth");
  ground(ctx, solid ? -300 : g0, solid ? 300 : g1, solid ? -30 : NEAR, deep * 3, I.light);
  setMat("ground");
  ground(ctx, -half, half, solid ? -30 : NEAR, deep, I.paper, 1);
  setMat("ground.joint");
  paving(ctx, -half, half, 0.4, 30, 0.4, 0.5, 0.45);
  // the palisade and its gate across the far end
  setMat("palisade");
  const pz = deep - 4;
  for (let x = -half - 8; x < half + 8; x += 0.5) {
    if (Math.abs(x) < 1.4) {
      continue;
    }
    fill3(
      ctx,
      [
        [x, 0, pz],
        [x + 0.45, 0, pz],
        [x + 0.45, 3.4, pz],
        [x + 0.225, 3.9, pz],
        [x, 3.4, pz],
      ],
      I.mid,
      0.8
    );
  }
  setMat("gate");
  box3(ctx, [-2, -1.4], [0, 5.2], [pz - 0.3, pz + 0.3], { front: I.dark, side: I.dark }, 1);
  box3(ctx, [1.4, 2], [0, 5.2], [pz - 0.3, pz + 0.3], { front: I.dark, side: I.dark }, 1);
  upright(ctx, -2.2, 2.2, 4.4, 5.0, pz - 0.31, I.dark, 1);
  // the houses down both sides, far ones first
  const lots: [number, number, number, "mug" | "sword" | "none"][] = [
    [50, 57, 4.6, "none"],
    [42, 49, 5.0, "none"],
    [34, 41, 4.4, "none"],
    [26, 33, 5.2, "none"],
    [18, 25, 4.6, "sword"],
    [10, 17, 5.2, "none"],
    [1.5, 9, 4.8, "mug"],
  ];
  for (const [z0, z1, h, sign] of lots) {
    house(ctx, -half, z0, z1, h, `townL${z0}`, sign);
    house(ctx, half, z0 + 1, z1 + 1, h - 0.4, `townR${z0}`, "none");
  }
  // the well, a little off the middle of the street: a stone drum, two posts, a little roof, a bucket
  const wx = 1.7;
  const wz = 8.5;
  setMat("well");
  drum(ctx, wx, wz, 0.75, 0, 0.85, I.light, I.ink, [0.33, 0.66]);
  setMat("well.wood");
  // stones on its drum
  const [cx, cy] = P(wx, 0.42, wz);
  const rr = scaleAt(ahead(wx, wz)) * 0.75;
  ctx.strokeStyle = I.ink;
  pen(ctx, 0.8);
  ctx.beginPath();
  for (let i = -3; i <= 3; i += 1) {
    const sx = cx + (i / 3.5) * rr;
    ctx.moveTo(sx + (i % 2) * 10, cy - rr * 0.25);
    ctx.lineTo(sx + (i % 2) * 10, cy - rr * 0.05);
    ctx.moveTo(sx - 12, cy + rr * 0.08);
    ctx.lineTo(sx - 12, cy + rr * 0.3);
  }
  ctx.stroke();
  for (const s of [-1, 1]) {
    box3(ctx, [wx + s * 0.62 - 0.07, wx + s * 0.62 + 0.07], [0.85, 2.3], [wz - 0.07, wz + 0.07], { front: I.mid, side: I.dark }, 1.2);
  }
  seg(ctx, [wx - 0.62, 1.9, wz], [wx + 0.62, 1.9, wz], 2.2);
  setMat("well.roof");
  fill3(
    ctx,
    [
      [wx - 0.95, 2.2, wz - 0.5],
      [wx + 0.95, 2.2, wz - 0.5],
      [wx + 0.95, 2.75, wz],
      [wx - 0.95, 2.75, wz],
    ],
    I.dark,
    1.4
  );
  if (solid) {
    // the roof's far slope, which the lens never sees from the street
    fill3(
      ctx,
      [
        [wx - 0.95, 2.75, wz],
        [wx + 0.95, 2.75, wz],
        [wx + 0.95, 2.2, wz + 0.5],
        [wx - 0.95, 2.2, wz + 0.5],
      ],
      I.dark
    );
  }
  setMat("well.rope");
  seg(ctx, [wx + 0.1, 1.9, wz], [wx + 0.1, 1.3, wz], 0.8);
  setMat("well.bucket");
  box3(ctx, [wx - 0.05, wx + 0.25], [1.05, 1.3], [wz - 0.15, wz + 0.15], { front: I.mid, top: I.ink, side: I.dark }, 1.2);
  setMat(was);
};

// ---------------------------------------------------------------- the adventurers' guild

const GUILD_HUE: Rgb = [200, 165, 120];
const GUILD = { left: -5.5, right: 5.0, back: 7.2, ceil: 4.4 };
/** The reception counter, which a `far` figure stands behind. */
const GUILD_COUNTER = { x0: -0.4, x1: 3.6, z0: 4.5, z1: 5.0, top: 1.05 };

const guildCounter = (ctx: Ctx2D) => {
  const c = GUILD_COUNTER;
  box3(ctx, [c.x0, c.x1], [0, c.top], [c.z0, c.z1], { front: I.mid, top: I.paper, side: I.dark }, 1.8);
  // panels on its front
  const n = 5;
  for (let i = 0; i < n; i += 1) {
    const a = c.x0 + ((c.x1 - c.x0) * i) / n + 0.1;
    upright(ctx, a, a + (c.x1 - c.x0) / n - 0.2, 0.15, c.top - 0.2, c.z0 - 0.005, null, 1);
  }
  upright(ctx, c.x0 - 0.05, c.x1 + 0.05, c.top - 0.08, c.top, c.z0 - 0.01, I.dark, 1.2);
  // the bell, and a ledger open on it
  const [bx, by] = P(c.x0 + 0.6, c.top, c.z0 + 0.2);
  const br = scaleAt(ahead(c.x0 + 0.6, c.z0)) * 0.1;
  ctx.beginPath();
  ctx.arc(bx, by, br, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = I.light;
  ctx.fill();
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.2);
  ctx.stroke();
  ground(ctx, c.x1 - 1.3, c.x1 - 0.6, c.z0 + 0.05, c.z0 + 0.4, I.paper, 1, c.top + 0.005);
  seg(ctx, [c.x1 - 0.95, c.top + 0.006, c.z0 + 0.05], [c.x1 - 0.95, c.top + 0.006, c.z0 + 0.4], 1);
};

/** A round table with a stool or two and tankards on it. */
const tavernTable = (ctx: Ctx2D, x: number, z: number, seed: string) => {
  const r = rng(seed);
  seg(ctx, [x, 0, z], [x, 0.75, z], 3);
  fill3(ctx, disc(x, 0.75, z, 0.6, 24), I.light, 1.4);
  for (const [dx, dz] of [
    [-0.85, 0.1],
    [0.8, -0.2],
  ]) {
    drum(ctx, x + dx, z + dz, 0.2, 0, 0.45, I.mid, I.light);
  }
  for (let i = 0; i < 2 + Math.floor(r() * 2); i += 1) {
    const mx = x + (r() - 0.5) * 0.7;
    const mz = z + (r() - 0.5) * 0.6;
    drum(ctx, mx, mz, 0.07, 0.75, 0.95, I.mid, I.paper, [0.5]);
    const [hx, hy] = P(mx + 0.09, 0.85, mz);
    ctx.beginPath();
    ctx.arc(hx, hy, scaleAt(ahead(mx, mz)) * 0.045, -Math.PI / 2, Math.PI / 2);
    pen(ctx, 1.4);
    ctx.stroke();
  }
};

const guildHall = (ctx: Ctx2D, span: Span) => {
  lens(540);
  inks(GUILD_HUE, 0.5);
  const { left, right, back, ceil } = GUILD;
  fillAll(ctx, span, I.dark);
  // walls of planks, a beamed ceiling, a board floor
  upright(ctx, left, right, 0, ceil, back, I.light, 1.4);
  for (let x = left; x < right; x += 0.3) {
    seg(ctx, [x, 0, back - 0.005], [x, ceil, back - 0.005], 0.4);
  }
  sideOn(ctx, left, 0, ceil, NEAR, back, I.mid, 1.4);
  sideOn(ctx, right, 0, ceil, NEAR, back, I.mid, 1.4);
  fill3(
    ctx,
    [
      [left, ceil, NEAR],
      [right, ceil, NEAR],
      [right, ceil, back],
      [left, ceil, back],
    ],
    I.dark,
    1
  );
  for (let z = 1.5; z < back; z += 1.5) {
    box3(ctx, [left, right], [ceil - 0.25, ceil], [z - 0.12, z + 0.12], { front: I.ink, bottom: I.ink }, 0.8);
  }
  ground(ctx, left, right, NEAR, back, I.light, 1);
  for (let x = left; x < right; x += 0.35) {
    seg(ctx, [x, 0.002, NEAR], [x, 0.002, back], 0.4);
  }
  // the request board on the back wall at the left, papered over
  const bz = back - 0.02;
  upright(ctx, -4.6, -1.2, 0.7, 2.0, bz, I.mid, 2);
  upright(ctx, -4.7, -1.1, 2.0, 2.4, bz - 0.01, I.ink, 1.4);
  onFace(ctx, [-4.7, 2.4, bz - 0.02], [3.6, 0, 0], [0, -0.4, 0], 360, 40, () => {
    letter(ctx, "QUEST BOARD", 180, 21, 32, FONT_IMPACT, I.paper, "400");
  });
  const pr = rng("guild-papers");
  for (let i = 0; i < 18; i += 1) {
    const x = -4.5 + (i % 6) * 0.55 + (pr() - 0.5) * 0.12;
    const y = 0.78 + Math.floor(i / 6) * 0.4 + (pr() - 0.5) * 0.06;
    const pw = 0.36 + pr() * 0.12;
    const ph = 0.3 + pr() * 0.06;
    upright(ctx, x, x + pw, y, y + ph, bz - 0.03, I.paper, 1);
    onFace(ctx, [x, y + ph, bz - 0.04], [pw, 0, 0], [0, -ph, 0], 40, 50, () => {
      ctx.fillStyle = I.ink;
      ctx.fillRect(8, 6, 24, 5);
      for (let l = 0; l < 4; l += 1) {
        ctx.fillRect(6, 16 + l * 8, 20 + ((i + l) % 3) * 5, 2.5);
      }
      ctx.beginPath();
      ctx.arc(20, 3, 3, 0, TAU);
      ctx.fill();
    });
  }
  // shelves and a doorway behind the counter
  upright(ctx, 0.2, 3.2, 1.15, 1.95, back - 0.03, I.mid, 1.4);
  for (const y of [1.4, 1.7]) {
    seg(ctx, [0.2, y, back - 0.04], [3.2, y, back - 0.04], 1.4);
  }
  upright(ctx, 3.8, 4.7, 0, 2.0, back - 0.03, I.ink, 1.4);
  // the big sign over the counter
  for (const x of [-0.1, 3.1]) {
    seg(ctx, [x, 2.5, back - 0.5], [x, ceil - 0.25, back - 0.5], 1);
  }
  upright(ctx, -0.6, 3.6, 1.95, 2.5, back - 0.5, I.ink, 2);
  onFace(ctx, [-0.6, 2.5, back - 0.51], [4.2, 0, 0], [0, -0.55, 0], 420, 55, () => {
    ctx.strokeStyle = I.paper;
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 408, 43);
    letter(ctx, "ADVENTURERS' GUILD", 210, 29, 27, FONT_IMPACT, I.paper, "400");
  });
  guildCounter(ctx);
  // tables down the left, tankards on them, a lamp hung over them
  tavernTable(ctx, -3.4, 5.6, "guild-t1");
  tavernTable(ctx, -4.2, 2.8, "guild-t2");
  const [lx, ly] = P(-3.4, 3.0, 4.6);
  glow2(ctx, lx, ly, scaleAt(ahead(-3.4, 4.6)) * 0.5, [I.light, I.paper]);
  seg(ctx, [-3.4, 3.15, 4.6], [-3.4, ceil, 4.6], 1);
  box3(ctx, [-3.55, -3.25], [2.85, 3.15], [4.45, 4.75], { front: I.paper, side: I.light }, 1.2);
};

// ---------------------------------------------------------------- the forest road

const FOREST_HUE: Rgb = [120, 160, 110];

/** A tall trunk standing at (x, z), tapering up out of the frame, its roots spread at its foot. */
const trunk = (ctx: Ctx2D, x: number, z: number, rad: number, tone: string, seed: string) => {
  if (ahead(x, z) < NEAR * 2) {
    return;
  }
  const r = rng(seed);
  const [bx, by] = P(x, 0, z);
  const [, ty] = P(x, 30, z);
  const w = rad * scaleAt(ahead(x, z));
  ctx.beginPath();
  ctx.moveTo(bx - w * 1.8, by + w * 0.1);
  ctx.quadraticCurveTo(bx - w, by - w * 0.3, bx - w, by - w * 1.5);
  ctx.lineTo(bx - w * 0.7, ty);
  ctx.lineTo(bx + w * 0.7, ty);
  ctx.lineTo(bx + w, by - w * 1.5);
  ctx.quadraticCurveTo(bx + w, by - w * 0.3, bx + w * 1.8, by + w * 0.1);
  ctx.closePath();
  ctx.fillStyle = tone;
  ctx.fill();
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.4);
  ctx.stroke();
  // bark: long broken strokes up the trunk
  pen(ctx, 0.7);
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const t = (i + 0.5) / 6 - 0.5;
    const y0 = by - w * (1 + r() * 3);
    ctx.moveTo(bx + t * w * 1.4, y0);
    ctx.lineTo(bx + t * w * 1.2, y0 - w * (3 + r() * 8));
  }
  ctx.stroke();
};

/** A clump of leaves at the foot of the trees: a dark lumpy mound. */
const bush = (ctx: Ctx2D, x: number, z: number, size: number, tone: string, seed: string) => {
  if (ahead(x, z) < NEAR * 2) {
    return;
  }
  const r = rng(seed);
  const [bx, by] = P(x, 0, z);
  const s = size * scaleAt(ahead(x, z));
  ctx.beginPath();
  ctx.moveTo(bx - s, by);
  const n = 5;
  for (let i = 0; i < n; i += 1) {
    const a = bx - s + ((i + 0.5) / n) * 2 * s;
    const top = by - s * (0.5 + r() * 0.5) * Math.sin(((i + 0.5) / n) * Math.PI);
    ctx.quadraticCurveTo(a - s / n, top - s * 0.2, a + s / n, top + s * 0.05);
  }
  ctx.lineTo(bx + s, by);
  ctx.closePath();
  ctx.fillStyle = tone;
  ctx.fill();
  ctx.strokeStyle = I.ink;
  pen(ctx, 1);
  ctx.stroke();
};

/** A covered wagon standing across the road, side on to the lens: wheels as full circles, the hooped canvas, the shaft. */
const wagon = (ctx: Ctx2D, x0: number, x1: number, z: number) => {
  const deep = 1.4;
  const wheel = (x: number, zz: number, rad: number) => {
    const pts: V3[] = [];
    for (let i = 0; i < 28; i += 1) {
      const a = (i / 28) * TAU;
      pts.push([x + Math.cos(a) * rad, rad + Math.sin(a) * rad, zz]);
    }
    fill3(ctx, pts, I.mid, 1.8);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI;
      seg(ctx, [x + Math.cos(a) * rad, rad + Math.sin(a) * rad, zz - 0.01], [x - Math.cos(a) * rad, rad - Math.sin(a) * rad, zz - 0.01], 1.4);
    }
    const hub: V3[] = [];
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      hub.push([x + Math.cos(a) * rad * 0.18, rad + Math.sin(a) * rad * 0.18, zz - 0.02]);
    }
    fill3(ctx, hub, I.ink);
  };
  // the far wheels, the bed, the canvas, the near wheels
  wheel(x0 + 0.5, z + deep, 0.5);
  wheel(x1 - 0.55, z + deep, 0.6);
  box3(ctx, [x0, x1], [0.6, 1.3], [z, z + deep], { front: I.mid, top: I.dark, side: I.dark }, 1.8);
  for (let x = x0 + 0.35; x < x1; x += 0.35) {
    seg(ctx, [x, 0.6, z - 0.005], [x, 1.3, z - 0.005], 0.6);
  }
  const cover: V3[] = [[x0 + 0.1, 1.3, z]];
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16;
    const x = x0 + 0.1 + t * (x1 - x0 - 0.2);
    cover.push([x, 1.3 + 1.1 * Math.sin(Math.PI * (0.12 + 0.76 * t)) ** 0.4, z]);
  }
  cover.push([x1 - 0.1, 1.3, z]);
  fill3(ctx, cover, I.paper, 1.8);
  for (let i = 1; i < 5; i += 1) {
    const x = x0 + 0.1 + (i / 5) * (x1 - x0 - 0.2);
    seg(ctx, [x, 1.3, z - 0.01], [x, 2.3, z - 0.01], 1);
  }
  wheel(x0 + 0.5, z - 0.02, 0.5);
  wheel(x1 - 0.55, z - 0.02, 0.6);
  // the shaft out in front, toward the left
  seg(ctx, [x0, 0.75, z + 0.4], [x0 - 1.6, 0.35, z + 0.4], 2.4);
  seg(ctx, [x0, 0.75, z + 1.0], [x0 - 1.6, 0.35, z + 1.0], 2.4);
};

const forestRoad = (ctx: Ctx2D, span: Span, withWagon: boolean) => {
  lens(540);
  inks(FOREST_HUE, 0.55);
  fillAll(ctx, span, I.light);
  // light through the canopy far down the road
  glow2(ctx, ...P(0, 2, 60), 520, [I.light, I.paper]);
  // the forest floor, the road through it with two ruts and grass down the middle
  const [g0, g1] = across(span, 80, 20);
  ground(ctx, g0, g1, NEAR, 200, I.mid);
  fill3(
    ctx,
    [
      [-2.0, 0.002, NEAR],
      [2.0, 0.002, NEAR],
      [1.2, 0.002, 80],
      [-1.2, 0.002, 80],
    ],
    I.paper,
    1.2
  );
  for (const s of [-1, 1]) {
    seg(ctx, [s * 0.8, 0.003, NEAR], [s * 0.5, 0.003, 80], 1.2);
  }
  const gr = rng("forest-grass");
  ctx.strokeStyle = I.ink;
  for (let i = 0; i < 160; i += 1) {
    const z = 1 + gr() ** 2 * 40;
    const side = gr() < 0.5 ? -1 : 1;
    const x = side * (2 - (z / 80) * 0.8 + gr() * 0.3);
    const [sx, sy] = P(x, 0, z);
    const h = scaleAt(ahead(x, z)) * 0.12;
    pen(ctx, 0.7);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - h * 0.3, sy - h);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + h * 0.2, sy - h * 0.9);
    ctx.stroke();
  }
  // the trees: far ones pale and thin, near ones dark and wide
  const tr = rng("forest-trees");
  const trees: [number, number, number][] = [];
  for (let i = 0; i < 46; i += 1) {
    const z = 3 + tr() ** 1.3 * 55;
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (2.4 + tr() * 7 + z * 0.04);
    trees.push([x, z, 0.35 + tr() * 0.35]);
  }
  trees.sort((a, b) => b[1] - a[1]);
  for (const [i, [x, z, rad]] of trees.entries()) {
    const tone = z > 30 ? I.light : z > 14 ? I.mid : I.dark;
    if (z < 40 && z > 7) {
      bush(ctx, x + 0.6, z - 0.4, 1.0 + (i % 3) * 0.3, z > 14 ? I.mid : I.dark, `bush${i}`);
    }
    trunk(ctx, x, z, rad, tone, `tree${i}`);
  }
  // the canopy over all of it: a dark ragged mass with gaps of sky, coming down at the sides
  const cr = rng("forest-canopy");
  ctx.fillStyle = I.ink;
  ctx.beginPath();
  ctx.moveTo(span.x0, span.y0);
  ctx.lineTo(span.x1, span.y0);
  const edge = (x: number) => 150 + Math.sin(x / 170) * 50 + Math.sin(x / 61) * 22;
  for (let x = span.x1; x >= span.x0; x -= 26) {
    ctx.lineTo(x, edge(x) + cr() * 70);
  }
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 40; i += 1) {
    const x = span.x0 + cr() * (span.x1 - span.x0);
    const y = edge(x) + 20;
    ctx.beginPath();
    ctx.ellipse(x, y, 30 + cr() * 50, 18 + cr() * 26, 0, 0, TAU);
    ctx.fill();
  }
  // a few gaps of light in the leaves
  ctx.fillStyle = I.paper;
  for (let i = 0; i < 14; i += 1) {
    const x = span.x0 + cr() * (span.x1 - span.x0);
    const y = span.y0 + cr() * (edge(x) - span.y0) * 0.8;
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + cr() * 14, 4 + cr() * 8, cr(), 0, TAU);
    ctx.fill();
  }
  if (withWagon) {
    wagon(ctx, -0.4, 2.6, 12);
  }
};

// ---------------------------------------------------------------- the mansion, ruined and restored

const RUIN_HUE: Rgb = [120, 115, 140];
const MANOR_HUE: Rgb = [215, 195, 160];
const MANOR = { z: 26, half: 7, wall: 5.0, roof: 2.4 };

/** One window of the manor's front: glazed with shutters, or broken black with shards, or boarded over. */
const manorWindow = (ctx: Ctx2D, x: number, y: number, z: number, ruined: boolean, r: () => number) => {
  const w = 0.55;
  const h = 1.3;
  if (!ruined) {
    upright(ctx, x - w - 0.35, x - w, y, y + h, z - 0.01, I.dark, 1);
    upright(ctx, x + w, x + w + 0.35, y, y + h, z - 0.01, I.dark, 1);
    upright(ctx, x - w, x + w, y, y + h, z - 0.01, I.paper, 1.4);
    seg(ctx, [x, y, z - 0.02], [x, y + h, z - 0.02], 1);
    seg(ctx, [x - w, y + h * 0.5, z - 0.02], [x + w, y + h * 0.5, z - 0.02], 1);
    box3(ctx, [x - w - 0.1, x + w + 0.1], [y - 0.12, y], [z - 0.2, z], { front: I.light, top: I.paper }, 1);
    return;
  }
  upright(ctx, x - w, x + w, y, y + h, z - 0.01, I.ink, 1.4);
  if (r() < 0.35) {
    // boarded over
    for (const [a, b] of [
      [0.15, 0.7],
      [0.55, 0.25],
    ] as const) {
      fill3(
        ctx,
        [
          [x - w - 0.1, y + h * a, z - 0.03],
          [x + w + 0.1, y + h * b, z - 0.03],
          [x + w + 0.1, y + h * b + 0.18, z - 0.03],
          [x - w - 0.1, y + h * a + 0.18, z - 0.03],
        ],
        I.mid,
        1
      );
    }
    return;
  }
  // shards of glass left in the frame
  for (let i = 0; i < 3; i += 1) {
    const cx = x - w + 0.15 + r() * (2 * w - 0.3);
    const top = r() < 0.5;
    const yy = top ? y + h : y;
    fill3(
      ctx,
      [
        [cx - 0.15, yy, z - 0.02],
        [cx + 0.15, yy, z - 0.02],
        [cx + (r() - 0.5) * 0.1, yy + (top ? -1 : 1) * (0.2 + r() * 0.35), z - 0.02],
      ],
      I.light,
      0.8
    );
  }
};

/** A bare dead tree: a crooked trunk and forked branches against the sky. */
const deadTree = (ctx: Ctx2D, x: number, z: number, h: number, seed: string) => {
  const r = rng(seed);
  const limb = (a: V3, ang: number, len: number, depth: number, px: number) => {
    const b: V3 = [a[0] + Math.sin(ang) * len, a[1] + Math.cos(ang) * len, a[2]];
    seg(ctx, a, b, px);
    if (depth > 0) {
      limb(b, ang - 0.4 - r() * 0.3, len * 0.65, depth - 1, px * 0.6);
      limb(b, ang + 0.35 + r() * 0.3, len * 0.6, depth - 1, px * 0.6);
    }
  };
  limb([x, 0, z], (r() - 0.5) * 0.2, h * 0.45, 4, 7);
};

/** Cracks down a wall at depth z from (x, y), and ivy over it. */
const decay = (ctx: Ctx2D, z: number, wall: number, r: () => number) => {
  for (const [x, y] of [
    [-3.2, wall],
    [3.0, wall * 0.7],
    [-6.6, wall * 0.5],
  ] as const) {
    let p: V3 = [x, y, z - 0.02];
    for (let i = 0; i < 6; i += 1) {
      const q: V3 = [p[0] + (r() - 0.5) * 0.5, p[1] - 0.4 - r() * 0.3, p[2]];
      seg(ctx, p, q, 1.4);
      p = q;
    }
  }
  ctx.fillStyle = I.ink;
  for (const x of [-6.8, -2.6, 6.6]) {
    for (let i = 0; i < 14; i += 1) {
      const [lx, ly] = P(x + (r() - 0.5) * 1.2, r() * wall * 0.8, z - 0.03);
      ctx.beginPath();
      ctx.ellipse(lx, ly, 14 + r() * 14, 9 + r() * 8, r(), 0, TAU);
      ctx.fill();
    }
  }
};

/** The iron fence across the front of the yard at depth fz, its gate open in the middle; some railings gone and leaning in the ruin. */
const ironFence = (ctx: Ctx2D, span: Span, fz: number, ruined: boolean, r: () => number) => {
  const [f0, f1] = across(span, fz, 0);
  for (let x = Math.floor(f0 / 0.35) * 0.35; x < f1; x += 0.35) {
    if (Math.abs(x) < 1.3 || (ruined && r() < 0.25)) {
      continue;
    }
    const lean = ruined ? (r() - 0.5) * 0.4 : 0;
    seg(ctx, [x, 0, fz], [x + lean, 1.4, fz], 1.6);
    seg(ctx, [x + lean, 1.4, fz], [x + lean, 1.55, fz], 3);
  }
  for (const y of [0.3, 1.25]) {
    seg(ctx, [f0, y, fz], [-1.3, y, fz], 1.6);
    seg(ctx, [1.3, y, fz], [f1, y, fz], 1.6);
  }
  for (const s of [-1, 1]) {
    box3(ctx, [s * 1.3 - 0.15, s * 1.3 + 0.15], [0, 1.9], [fz - 0.15, fz + 0.15], { front: I.light, top: I.paper, side: I.mid }, 1.4);
  }
};

const mansion = (ctx: Ctx2D, span: Span, ruined: boolean) => {
  lens(540);
  inks(ruined ? RUIN_HUE : MANOR_HUE, 0.5);
  const r = rng(ruined ? "ruin" : "manor");
  const { z, half, wall, roof } = MANOR;
  // the sky: grey and torn over the ruin, clear with a few clouds over the restored house
  fillAll(ctx, span, ruined ? I.mid : I.paper);
  if (ruined) {
    ctx.fillStyle = I.dark;
    for (let i = 0; i < 6; i += 1) {
      const y = span.y0 + (HZ - span.y0) * (0.15 + i * 0.12);
      ctx.beginPath();
      ctx.moveTo(span.x0, y);
      for (let x = span.x0; x <= span.x1; x += 80) {
        ctx.lineTo(x, y + Math.sin(x / 150 + i) * 18 - r() * 10);
      }
      ctx.lineTo(span.x1, y + 26);
      ctx.lineTo(span.x0, y + 26);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    for (let i = 0; i < Math.round((span.x1 - span.x0) / 400); i += 1) {
      cloud(ctx, span.x0 + r() * (span.x1 - span.x0), 120 + r() * 260, 200 + r() * 240, `manor-cloud${i}`);
    }
  }
  // the yard, the path to the door
  const [g0, g1] = across(span, 40, 20);
  ground(ctx, g0, g1, NEAR, 80, ruined ? I.dark : I.light);
  ground(ctx, -0.9, 0.9, NEAR, z - 0.8, I.paper, 1);
  if (!ruined) {
    paving(ctx, -0.9, 0.9, 1, z - 0.8, 0.6, 0.6, 0.5);
  }
  // the roof: a dark slope rising back from the top of the wall, two chimneys
  fill3(
    ctx,
    [
      [-half - 0.3, wall, z - 0.3],
      [half + 0.3, wall, z - 0.3],
      [half - 1.2, wall + roof, z + roof],
      [-half + 1.2, wall + roof, z + roof],
    ],
    I.dark,
    1.6
  );
  for (let t = 0.2; t < 1; t += 0.2) {
    seg(ctx, [-half - 0.3 + 1.5 * t, wall + roof * t, z - 0.3 + (roof + 0.3) * t], [half + 0.3 - 1.5 * t, wall + roof * t, z - 0.3 + (roof + 0.3) * t], 0.6);
  }
  for (const x of [-4.6, 4.6]) {
    box3(ctx, [x - 0.4, x + 0.4], [wall + 0.8, wall + 3.0], [z + 1.2, z + 1.8], { front: I.light, top: I.dark, side: I.mid }, 1.4);
  }
  if (ruined) {
    // a hole fallen through the roof, rafters showing
    fill3(
      ctx,
      [
        [2.2, wall + 0.4, z + 0.2],
        [4.0, wall + 0.7, z + 0.5],
        [3.6, wall + 1.9, z + 1.7],
        [2.6, wall + 1.6, z + 1.4],
      ],
      I.ink
    );
    for (const x of [2.6, 3.1, 3.6]) {
      seg(ctx, [x, wall + 0.3, z + 0.1], [x - 0.1, wall + 1.9, z + 1.7], 1.6, I.light);
    }
  }
  // the front wall, the porch block with its pediment
  upright(ctx, -half, half, 0, wall, z, ruined ? I.mid : I.paper, 1.8);
  for (let y = 0.5; y < wall; y += 0.5) {
    seg(ctx, [-half, y, z - 0.005], [half, y, z - 0.005], 0.3);
  }
  box3(ctx, [-2.2, 2.2], [0, wall + 0.6], [z - 0.9, z], { front: ruined ? I.light : I.paper, side: I.light }, 1.8);
  fill3(
    ctx,
    [
      [-2.5, wall + 0.6, z - 0.92],
      [2.5, wall + 0.6, z - 0.92],
      [0, wall + 2.0, z - 0.92],
    ],
    ruined ? I.mid : I.light,
    1.8
  );
  seg(ctx, [-2.5, wall + 0.6, z - 0.93], [2.5, wall + 0.6, z - 0.93], 3);
  // the windows, two floors of them, and two over the door
  for (const y of [1.0, 3.2]) {
    for (const x of [-5.8, -4.1, 4.1, 5.8]) {
      manorWindow(ctx, x, y, z, ruined, r);
    }
  }
  manorWindow(ctx, -1.1, 3.2, z - 0.9, ruined, r);
  manorWindow(ctx, 1.1, 3.2, z - 0.9, ruined, r);
  // the door up its steps
  box3(ctx, [-1.6, 1.6], [0, 0.3], [z - 1.7, z - 0.9], { front: I.light, top: I.paper, side: I.mid }, 1.4);
  box3(ctx, [-1.3, 1.3], [0.3, 0.55], [z - 1.3, z - 0.9], { front: I.light, top: I.paper, side: I.mid }, 1.4);
  const dz = z - 0.92;
  const door: V3[] = [
    [-0.75, 0.55, dz],
    [0.75, 0.55, dz],
    [0.75, 2.6, dz],
  ];
  for (let i = 1; i < 10; i += 1) {
    const a = (i / 10) * Math.PI;
    door.push([Math.cos(a) * 0.75, 2.6 + Math.sin(a) * 0.6, dz]);
  }
  door.push([-0.75, 2.6, dz]);
  fill3(ctx, door, ruined ? I.ink : I.dark, 1.8);
  if (ruined) {
    // one leaf hanging off its hinge, a plank nailed across
    fill3(
      ctx,
      [
        [0.05, 0.6, dz - 0.02],
        [0.75, 0.75, dz - 0.02],
        [0.65, 2.7, dz - 0.02],
        [-0.05, 2.5, dz - 0.02],
      ],
      I.dark,
      1.2
    );
    fill3(
      ctx,
      [
        [-1.0, 1.4, dz - 0.04],
        [1.0, 1.9, dz - 0.04],
        [1.0, 2.1, dz - 0.04],
        [-1.0, 1.6, dz - 0.04],
      ],
      I.light,
      1
    );
    decay(ctx, z, wall, r);
    deadTree(ctx, -5.5, 11, 8, "ruin-tree");
  } else {
    // hedges along the front, flowers in pots by the steps
    for (const s of [-1, 1]) {
      box3(ctx, s < 0 ? [-half, -2.6] : [2.6, half], [0, 0.9], [z - 1.6, z - 0.6], { front: I.mid, top: I.light, side: I.mid }, 1.4);
      drum(ctx, s * 1.9, z - 2.0, 0.25, 0, 0.5, I.light, I.dark);
      const [fx, fy] = P(s * 1.9, 0.62, z - 2.0);
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(fx + (i - 2) * 6, fy - (i % 2) * 6, 5, 0, TAU);
        ctx.fillStyle = I.paper;
        ctx.fill();
        ctx.strokeStyle = I.ink;
        pen(ctx, 0.8);
        ctx.stroke();
      }
    }
  }
  ironFence(ctx, span, 9, ruined, r);
};

// ---------------------------------------------------------------- the registry

type FantasySet = (ctx: Ctx2D, span: Span, fx: string[], p: number) => void;

const SETS: Record<string, FantasySet> = {
  "throne-room": (ctx, span) => throneRoom(ctx, span),
  "alley-rain": (ctx, span) => alleyRain(ctx, span),
  "town-street": (ctx, span) => townStreet(ctx, span),
  "guild-hall": (ctx, span) => guildHall(ctx, span),
  "forest-road": (ctx, span, fx) => forestRoad(ctx, span, !fx.includes("nowagon")),
  "mansion-ruin": (ctx, span) => mansion(ctx, span, true),
  mansion: (ctx, span) => mansion(ctx, span, false),
};

/** The parts of a set that stand in front of anyone behind them (`far`). */
const FRONTS: Record<string, (ctx: Ctx2D) => void> = {
  "guild-hall": (ctx) => {
    lens(540);
    inks(GUILD_HUE, 0.5);
    guildCounter(ctx);
  },
};

export const isFantasySet = (location: string) => location in SETS;

export const drawFantasySet = (ctx: Ctx2D, location: string, span: Span, fx: string[], p: number) => {
  SETS[location]?.(ctx, span, fx, p);
};

export const hasFantasyFront = (location: string) => location in FRONTS;

export const drawFantasyFront = (ctx: Ctx2D, location: string) => {
  FRONTS[location]?.(ctx);
};
