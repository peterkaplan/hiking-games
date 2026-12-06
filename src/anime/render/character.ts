import type { Placement } from "../engine/layout";
import { type Arm, FEMALE, MALE, type Skeleton, skeleton } from "../engine/rig";
import { hash, noise, TAU } from "../engine/util";
import type { ExprSpec } from "../engine/vocab";

type Ctx2D = CanvasRenderingContext2D;

export type Look = {
  male: boolean;
  /** 0 is a round young face, 1 is a long mature one */
  age: number;
  skin: string;
  skinShade: string;
  skinLine: string;
  hair: string;
  hairShade: string;
  hairLight: string;
  hairLine: string;
  eye: string;
  eyeDark: string;
  eyeLight: string;
  back: "long" | "bob" | "short" | "nape" | "bun";
  bangs: "swept" | "hime" | "parted" | "messy" | "fluffy";
  sides: "drills" | "locks" | "none";
  outfit: "gown" | "blouse" | "uniform" | "dress" | "coat" | "plain";
  cloth: string;
  clothShade: string;
  trim: string;
  /** caption and name-tag colour */
  accent: string;
  extras: string[];
};

export const LOOK_TABLE: Record<string, Look> = {
  villainess: {
    male: false,
    age: 0.55,
    skin: "#fbeee6",
    skinShade: "#ecccc2",
    skinLine: "#6e4444",
    hair: "#ded8ea",
    hairShade: "#b3a9cc",
    hairLight: "#ffffff",
    hairLine: "#5a4f72",
    eye: "#b8334f",
    eyeDark: "#4d1424",
    eyeLight: "#e79aa4",
    back: "long",
    bangs: "swept",
    sides: "drills",
    outfit: "gown",
    cloth: "#8a2c40",
    clothShade: "#5a1a2a",
    trim: "#d9bd7a",
    accent: "#ff4d7d",
    extras: ["choker", "tiara"],
  },
  officelady: {
    male: false,
    age: 0.35,
    skin: "#faeadf",
    skinShade: "#eaccbc",
    skinLine: "#6e4a42",
    hair: "#5a443a",
    hairShade: "#3c2c26",
    hairLight: "#8f7868",
    hairLine: "#20140f",
    eye: "#8a5a32",
    eyeDark: "#3d2413",
    eyeLight: "#d7a66c",
    back: "bun",
    bangs: "hime",
    sides: "locks",
    outfit: "blouse",
    cloth: "#f5f7fc",
    clothShade: "#cbd3e6",
    trim: "#3d6fd1",
    accent: "#7fb2ff",
    extras: ["glasses", "eyebags"],
  },
  prince: {
    male: true,
    age: 0.7,
    skin: "#fbebe0",
    skinShade: "#eaccbc",
    skinLine: "#6e4a42",
    hair: "#e6cf8e",
    hairShade: "#c4a25c",
    hairLight: "#fbf3d2",
    hairLine: "#6e5630",
    eye: "#4a78b4",
    eyeDark: "#1e3558",
    eyeLight: "#a9c8e2",
    back: "short",
    bangs: "parted",
    sides: "none",
    outfit: "uniform",
    cloth: "#fbfbff",
    clothShade: "#d3d8ee",
    trim: "#d2b46c",
    accent: "#ffd24d",
    extras: ["crown"],
  },
  heroine: {
    male: false,
    age: 0.0,
    skin: "#fcefe8",
    skinShade: "#eecfc8",
    skinLine: "#74484c",
    hair: "#eab4c4",
    hairShade: "#d290a6",
    hairLight: "#fbe6ec",
    hairLine: "#7e4a5e",
    eye: "#4e9c84",
    eyeDark: "#1e4a40",
    eyeLight: "#b4dccc",
    back: "bob",
    bangs: "fluffy",
    sides: "locks",
    outfit: "dress",
    cloth: "#fff5f9",
    clothShade: "#f0d0d8",
    trim: "#d98aa2",
    accent: "#ff9ec4",
    extras: ["bow"],
  },
  duke: {
    male: true,
    age: 1.0,
    skin: "#f8e9df",
    skinShade: "#e6cbbd",
    skinLine: "#644640",
    hair: "#2e2b36",
    hairShade: "#1c1a22",
    hairLight: "#6a6880",
    hairLine: "#07060c",
    eye: "#6aa6c4",
    eyeDark: "#1e3e58",
    eyeLight: "#c8e0ea",
    back: "nape",
    bangs: "messy",
    sides: "none",
    outfit: "coat",
    cloth: "#2a2834",
    clothShade: "#17161e",
    trim: "#c2cce2",
    accent: "#8fd6ff",
    extras: ["fur"],
  },
  extra: {
    male: false,
    age: 0.4,
    skin: "#fbe6dc",
    skinShade: "#eec6b8",
    skinLine: "#6e4a42",
    hair: "#8a6f5c",
    hairShade: "#5f4a3c",
    hairLight: "#c3a892",
    hairLine: "#3a2b22",
    eye: "#6a7fb0",
    eyeDark: "#2c3757",
    eyeLight: "#c2d0f0",
    back: "bob",
    bangs: "hime",
    sides: "none",
    outfit: "plain",
    cloth: "#7d86a8",
    clothShade: "#555d7c",
    trim: "#d8dcec",
    accent: "#d8dcec",
    extras: [],
  },
};

export type CharState = {
  /** episode time in seconds; drives blinking, hair sway and breathing */
  time: number;
  /** true while this character has a spoken line on screen */
  talking: boolean;
  spec: ExprSpec;
  silhouette: boolean;
  seed: string;
};

const LINE = 0.02;
/** Multiplied over any colour to get its shadow tone. */
const SHADOW = "#c8b6dc";

/** Fill the current path as a shadow over whatever is already painted. */
const shadeFill = (ctx: Ctx2D) => {
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = SHADOW;
  ctx.fill();
  ctx.restore();
};
const DARK = "#33232c";

/**
 * Everything below is drawn in a canonical three-quarter view facing
 * screen-right, in head-radius units with the skull centred near the origin.
 * Characters facing left are the same drawing mirrored.
 */

const ink = (ctx: Ctx2D, fill: string | CanvasGradient, stroke: string, width = LINE) => {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
};

const outline = ink;

const vGrad = (
  ctx: Ctx2D,
  y0: number,
  y1: number,
  stops: [number, string][]
) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) {
    g.addColorStop(at, color);
  }
  return g;
};

// ---------------------------------------------------------------- hair

/** One tapered strand: root, tip, width at the root and sideways bend. */
type Lock = { r: [number, number]; t: [number, number]; w: number; b: number };

type LockGeo = {
  rx: number;
  ry: number;
  tx: number;
  ty: number;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  hw: number;
  /** sideways bend in units, signed */
  bend: number;
};

const lockGeo = (lock: Lock, sway: number): LockGeo => {
  const [rx, ry] = lock.r;
  const reach = Math.max(0, lock.t[1] - ry);
  const tx = lock.t[0] + sway * reach * 0.9;
  const ty = lock.t[1];
  const dx = tx - rx;
  const dy = ty - ry;
  const len = Math.hypot(dx, dy) || 1;
  return {
    rx,
    ry,
    tx,
    ty,
    dx,
    dy,
    nx: -dy / len,
    ny: dx / len,
    hw: lock.w / 2,
    bend: lock.b * len,
  };
};

/** A point `k` of the way down the lock, pushed `off` sideways. */
const along = (g: LockGeo, k: number, off: number): [number, number] => [
  g.rx + g.dx * k + g.nx * off,
  g.ry + g.dy * k + g.ny * off,
];

type P2 = [number, number];

/** Control points of the strand that runs `side` of the way across the lock. */
const lockCtrl = (g: LockGeo, side: number): [P2, P2, P2] => [
  along(g, 0, side * g.hw),
  along(g, 0.42, g.bend + side * g.hw * 1.05),
  along(g, 0.82, -g.bend * 0.45 + side * g.hw * 0.42),
];

/**
 * Trace one edge of the lock, root to tip. `side` is -1 or +1 for the two
 * edges; anything between traces a strand inside the lock.
 */
const lockEdge = (ctx: Ctx2D, g: LockGeo, side: number, start: boolean) => {
  const [a, c1, c2] = lockCtrl(g, side);
  if (start) {
    ctx.moveTo(a[0], a[1]);
  } else {
    ctx.lineTo(a[0], a[1]);
  }
  ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], g.tx, g.ty);
};

/** The point `t` of the way along strand `side`. */
const lockPoint = (g: LockGeo, t: number, side: number): P2 => {
  const [a, c1, c2] = lockCtrl(g, side);
  const m = 1 - t;
  const k0 = m * m * m;
  const k1 = 3 * m * m * t;
  const k2 = 3 * m * t * t;
  const k3 = t * t * t;
  return [
    k0 * a[0] + k1 * c1[0] + k2 * c2[0] + k3 * g.tx,
    k0 * a[1] + k1 * c1[1] + k2 * c2[1] + k3 * g.ty,
  ];
};

const lockPath = (ctx: Ctx2D, g: LockGeo) => {
  ctx.beginPath();
  lockEdge(ctx, g, -1, true);
  const [b, c1, c2] = lockCtrl(g, 1);
  ctx.bezierCurveTo(c2[0], c2[1], c1[0], c1[1], b[0], b[1]);
  ctx.closePath();
};

/** The same `#rrggbb` colour, fully transparent. */
const clear = (color: string) =>
  `rgba(${Number.parseInt(color.slice(1, 3), 16)},${Number.parseInt(color.slice(3, 5), 16)},${Number.parseInt(color.slice(5, 7), 16)},0)`;

/** A colour that is clear at the root and solid from mid-length. */
const rootFade = (ctx: Ctx2D, g: LockGeo, color: string) => {
  const grad = ctx.createLinearGradient(g.rx, g.ry, g.tx, g.ty);
  grad.addColorStop(0, clear(color));
  grad.addColorStop(0.28, clear(color));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, color);
  return grad;
};

/** Shadow down the unlit side of a lock, and a couple of fine strands. */
const lockDetail = (ctx: Ctx2D, look: Look, g: LockGeo) => {
  ctx.beginPath();
  lockEdge(ctx, g, -1, true);
  const [b, c1, c2] = lockCtrl(g, -0.42);
  ctx.bezierCurveTo(c2[0], c2[1], c1[0], c1[1], b[0], b[1]);
  ctx.closePath();
  ctx.fillStyle = rootFade(ctx, g, look.hairShade);
  ctx.fill();
  ctx.strokeStyle = rootFade(ctx, g, look.hairLine);
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 0.011;
  for (const k of [0.1, 0.55]) {
    ctx.beginPath();
    lockEdge(ctx, g, k, true);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
};

/**
 * One facet of the highlight ring: a jagged lozenge across the lock where it
 * crosses the height `ringY(x)`.
 */
const lockSheen = (ctx: Ctx2D, look: Look, g: LockGeo, ringY: (x: number) => number) => {
  const miss = (t: number) => {
    const [x, y] = lockPoint(g, t, 0);
    return y - ringY(x);
  };
  if (miss(0.04) > 0 || miss(0.9) < 0) {
    return;
  }
  let lo = 0.04;
  let hi = 0.9;
  for (let i = 0; i < 9; i += 1) {
    const mid = (lo + hi) / 2;
    if (miss(mid) > 0) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  const tm = lo;
  const h = 0.085 / Math.hypot(g.dx, g.dy);
  const shape: [number, number][] = [
    [0, -0.9],
    [-1, -0.45],
    [-1.35, 0.05],
    [-1, 0.5],
    [0, 0.9],
    [0.7, 0.6],
    [0.15, 0.36],
    [1.5, 0.1],
    [0.2, -0.18],
    [1.0, -0.52],
  ];
  ctx.beginPath();
  for (const [dt, side] of shape) {
    const [x, y] = lockPoint(g, tm + dt * h, side);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = look.hairLight;
  ctx.globalAlpha = 0.85;
  ctx.fill();
  ctx.globalAlpha = 1;
};

type LockOpts = {
  /** fade the ink toward the root so the clump melts into the mass above */
  fade?: boolean;
  /** broad shadow painted inside the lock, in the hair shade colour */
  shade?: (ctx: Ctx2D) => void;
  ringY?: (x: number) => number;
};

const drawLock = (ctx: Ctx2D, look: Look, lock: Lock, sway: number, opts: LockOpts = {}) => {
  const g = lockGeo(lock, sway);
  lockPath(ctx, g);
  ctx.fillStyle = look.hair;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (opts.shade) {
    ctx.fillStyle = look.hairShade;
    opts.shade(ctx);
  }
  lockDetail(ctx, look, g);
  if (opts.ringY) {
    lockSheen(ctx, look, g, opts.ringY);
  }
  ctx.restore();
  ctx.strokeStyle = opts.fade ? rootFade(ctx, g, look.hairLine) : look.hairLine;
  ctx.lineWidth = LINE;
  ctx.beginPath();
  lockEdge(ctx, g, -1, true);
  ctx.stroke();
  ctx.beginPath();
  lockEdge(ctx, g, 1, true);
  ctx.stroke();
};

type HairStyle = { fringe: Lock[]; frame: Lock[]; spikes: Lock[] };

const L = (rx: number, ry: number, tx: number, ty: number, w: number, b: number): Lock => ({
  r: [rx, ry],
  t: [tx, ty],
  w,
  b,
});

const HAIR: Record<Look["bangs"], HairStyle> = {
  swept: {
    fringe: [
      L(0.66, -0.82, 0.86, 0.2, 0.32, -0.12),
      L(0.5, -0.94, 0.62, -0.04, 0.36, -0.1),
      L(0.3, -1.0, 0.22, 0.06, 0.44, 0.12),
      L(0.08, -1.02, -0.1, 0.02, 0.46, 0.15),
      L(-0.18, -1.0, -0.4, 0.12, 0.46, 0.16),
      L(-0.42, -0.92, -0.64, 0.34, 0.42, 0.14),
    ],
    frame: [L(-0.66, -0.55, -0.6, 1.3, 0.36, 0.1), L(0.8, -0.3, 0.74, 0.98, 0.2, -0.08)],
    spikes: [],
  },
  hime: {
    fringe: [
      L(0.68, -0.85, 0.8, 0.02, 0.3, -0.06),
      L(0.48, -0.95, 0.56, 0.05, 0.34, -0.04),
      L(0.26, -1.0, 0.3, 0.03, 0.36, 0.03),
      L(0.04, -1.02, 0.03, 0.06, 0.38, 0.04),
      L(-0.2, -1.0, -0.24, 0.03, 0.38, 0.05),
      L(-0.42, -0.94, -0.5, 0.06, 0.36, 0.06),
    ],
    frame: [L(-0.68, -0.55, -0.62, 0.88, 0.32, 0.05), L(0.82, -0.3, 0.78, 0.72, 0.18, -0.05)],
    spikes: [],
  },
  parted: {
    fringe: [
      L(0.64, -0.84, 0.86, 0.06, 0.3, -0.15),
      L(0.44, -0.95, 0.68, -0.02, 0.34, -0.18),
      L(0.2, -1.02, 0.42, -0.1, 0.36, -0.2),
      L(0.0, -1.04, 0.12, -0.26, 0.3, -0.2),
      L(-0.22, -1.0, -0.28, -0.06, 0.38, 0.2),
      L(-0.44, -0.9, -0.58, 0.14, 0.36, 0.18),
    ],
    frame: [L(-0.68, -0.5, -0.7, 0.42, 0.24, 0.06)],
    spikes: [
      L(-0.8, -0.7, -1.3, -0.62, 0.42, 0.12),
      L(-0.95, -0.25, -1.28, 0.12, 0.36, 0.12),
      L(-0.35, -1.18, -0.62, -1.52, 0.36, -0.12),
      L(0.2, -1.22, 0.45, -1.5, 0.3, 0.12),
    ],
  },
  messy: {
    fringe: [
      L(0.66, -0.84, 0.84, 0.18, 0.3, -0.1),
      L(0.5, -0.92, 0.64, 0.3, 0.3, -0.05),
      L(0.33, -1.0, 0.42, 0.12, 0.32, 0.08),
      L(0.16, -1.02, 0.22, 0.38, 0.3, 0.05),
      L(-0.04, -1.02, -0.02, 0.12, 0.34, 0.1),
      L(-0.25, -1.0, -0.3, 0.32, 0.34, 0.1),
      L(-0.45, -0.92, -0.56, 0.18, 0.34, 0.12),
    ],
    frame: [L(-0.66, -0.55, -0.7, 0.74, 0.28, 0.06)],
    spikes: [
      L(-0.8, -0.72, -1.26, -0.42, 0.42, 0.12),
      L(-0.95, -0.2, -1.22, 0.3, 0.38, 0.1),
      L(-0.85, 0.2, -0.98, 0.95, 0.34, 0.08),
      L(-0.3, -1.2, -0.5, -1.48, 0.3, -0.1),
    ],
  },
  fluffy: {
    fringe: [
      L(0.66, -0.82, 0.84, 0.2, 0.4, -0.18),
      L(0.46, -0.94, 0.56, 0.1, 0.46, 0.14),
      L(0.22, -1.0, 0.28, 0.14, 0.48, -0.14),
      L(-0.02, -1.02, -0.02, 0.08, 0.5, 0.14),
      L(-0.26, -0.98, -0.3, 0.14, 0.5, -0.12),
      L(-0.46, -0.9, -0.58, 0.12, 0.46, 0.16),
    ],
    frame: [L(-0.68, -0.5, -0.78, 1.02, 0.42, 0.2), L(0.82, -0.3, 0.86, 0.82, 0.22, -0.15)],
    spikes: [L(0.02, -1.24, 0.42, -1.62, 0.13, -0.4)],
  },
};

const capPath = (ctx: Ctx2D) => {
  ctx.beginPath();
  ctx.moveTo(-0.7, 0.36);
  ctx.bezierCurveTo(-1.22, 0.2, -1.32, -0.92, -0.36, -1.3);
  ctx.bezierCurveTo(0.3, -1.44, 0.88, -1.0, 0.88, -0.3);
  ctx.lineTo(0.82, -0.05);
  ctx.quadraticCurveTo(0.5, -0.6, 0.0, -0.62);
  ctx.quadraticCurveTo(-0.45, -0.6, -0.56, -0.1);
  ctx.lineTo(-0.58, 0.3);
  ctx.closePath();
};

/** A ringlet: stacked, slanted coils that narrow toward the tip. */
const drawDrill = (ctx: Ctx2D, look: Look, x: number, top: number, side: number, sway: number) => {
  const turns = 7;
  for (let i = turns - 1; i >= 0; i -= 1) {
    const k = i / (turns - 1);
    const w = 0.37 - k * 0.2;
    const h = 0.27 - k * 0.09;
    ctx.save();
    ctx.translate(x + side * k * 0.1 + sway * k * 0.8, top + i * 0.43 - k * k * 0.25);
    ctx.rotate(-0.34);
    ctx.beginPath();
    ctx.moveTo(-w, -h * 0.25);
    ctx.bezierCurveTo(-w * 0.6, -h * 1.15, w * 0.6, -h * 0.95, w, h * 0.1);
    ctx.bezierCurveTo(w * 0.9, h * 1.35, -w * 0.5, h * 1.7, -w, -h * 0.25);
    ctx.closePath();
    ink(ctx, look.hair, look.hairLine);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-w, -h * 0.25);
    ctx.bezierCurveTo(-w * 0.5, h * 0.75, w * 0.4, h * 0.95, w, h * 0.1);
    ctx.lineTo(w, h * 2);
    ctx.lineTo(-w, h * 2);
    ctx.closePath();
    ctx.fillStyle = look.hairShade;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w * 0.35, -h * 0.52);
    ctx.quadraticCurveTo(w * 0.15, -h * 0.82, w * 0.62, -h * 0.4);
    ctx.quadraticCurveTo(w * 0.15, -h * 0.5, -w * 0.35, -h * 0.52);
    ctx.fillStyle = look.hairLight;
    ctx.fill();
    ctx.strokeStyle = look.hairLine;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 0.011;
    ctx.beginPath();
    ctx.moveTo(-w * 0.8, h * 0.2);
    ctx.bezierCurveTo(-w * 0.3, h * 1.05, w * 0.4, h * 1.15, w * 0.9, h * 0.5);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  const ty = top + turns * 0.43 - 0.5;
  const tx = x + side * 0.12 + sway * 0.8;
  drawLock(ctx, look, L(tx, ty, tx + side * 0.1, ty + 0.55, 0.26, 0), 0);
};

const BACK: Record<Look["back"], Lock[]> = {
  long: [
    L(0.0, 0.3, -0.05, 6.75, 0.9, -0.03),
    L(-0.4, 0.3, -0.7, 6.2, 0.85, 0.05),
    L(0.4, 0.3, 0.6, 6.3, 0.85, 0.04),
    L(0.62, 0.0, 1.08, 6.65, 0.7, -0.05),
    L(-0.75, 0.0, -1.28, 6.6, 0.8, -0.04),
    L(0.72, -0.5, 1.5, 5.9, 0.62, -0.07),
    L(-0.78, -0.2, -1.74, 5.85, 0.66, 0.07),
  ],
  bob: [
    L(-0.3, 0.4, -0.3, 1.8, 0.7, 0.05),
    L(0.2, 0.4, 0.3, 1.75, 0.7, -0.05),
    L(0.62, 0.0, 0.82, 1.85, 0.5, -0.12),
    L(-0.68, 0.0, -0.78, 1.98, 0.62, 0.12),
    L(0.76, -0.4, 1.04, 1.5, 0.42, -0.2),
    L(-0.9, -0.5, -1.22, 1.72, 0.7, 0.2),
  ],
  short: [
    L(0.5, 0.1, 0.62, 0.62, 0.35, -0.08),
    L(-0.62, 0.2, -0.66, 1.0, 0.42, 0.06),
    L(-0.92, -0.2, -1.04, 0.84, 0.46, 0.12),
  ],
  nape: [
    L(0.5, 0.2, 0.56, 0.78, 0.4, -0.06),
    L(-0.28, 0.4, -0.32, 1.14, 0.42, 0.04),
    L(-0.6, 0.2, -0.64, 1.34, 0.46, 0.07),
    L(-0.9, -0.3, -1.04, 1.16, 0.5, 0.12),
  ],
  bun: [L(0.5, 0.1, 0.6, 0.6, 0.35, -0.08), L(-0.7, 0.1, -0.74, 0.92, 0.4, 0.08)],
};

const drawBackHair = (ctx: Ctx2D, look: Look, sway: number) => {
  if (look.back === "bun") {
    ctx.save();
    ctx.translate(-0.82, -1.02);
    ctx.rotate(-0.4);
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.56, 0.5, 0, 0, TAU);
    ink(ctx, look.hair, look.hairLine);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(-0.2, 0.25, 0.6, 0.42, 0, 0, TAU);
    ctx.fillStyle = look.hairShade;
    ctx.fill();
    ctx.strokeStyle = look.hairLine;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 0.012;
    for (const r of [0.16, 0.3, 0.43]) {
      ctx.beginPath();
      ctx.arc(0.05, 0.02, r, 0.4, 3.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(0.12, -0.26, 0.26, 0.07, 0.25, 0, TAU);
    ctx.fillStyle = look.hairLight;
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }
  // the inside of the hair, in shadow behind the skull
  ctx.beginPath();
  ctx.ellipse(-0.16, -0.2, 1.05, 1.08, 0, 0, TAU);
  ink(ctx, look.hairShade, look.hairLine);
  const long = look.back === "long";
  const opts: LockOpts = {
    fade: true,
    shade: (c) => {
      c.beginPath();
      c.ellipse(0.05, 1.6, 1.2, long ? 3.3 : 1.2, 0, 0, TAU);
      c.fill();
    },
    ringY: long ? (x) => 3.0 + x * x * 0.12 : undefined,
  };
  for (const lock of BACK[look.back]) {
    drawLock(ctx, look, lock, sway * (long ? 0.3 : 0.6), opts);
  }
};

/** Where the highlight ring sits on the head at a given x. */
const crownRing = (x: number) => -0.5 + (x + 0.05) * (x + 0.05) * 0.14;

const drawHairFront = (ctx: Ctx2D, look: Look, sway: number) => {
  const style = HAIR[look.bangs];
  for (const lock of style.spikes) {
    drawLock(ctx, look, lock, sway);
  }
  capPath(ctx);
  ink(ctx, look.hair, look.hairLine);
  const nearSide = (c: Ctx2D) => {
    c.beginPath();
    c.ellipse(-1.06, -0.1, 0.56, 1.3, 0.18, 0, TAU);
    c.fill();
  };
  ctx.save();
  capPath(ctx);
  ctx.clip();
  ctx.fillStyle = look.hairShade;
  nearSide(ctx);
  // strands combed away from the parting
  ctx.strokeStyle = look.hairLine;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 0.011;
  for (const [ex, ey] of [
    [-1.2, -0.5],
    [-1.05, 0.0],
    [-0.8, 0.2],
    [0.86, -0.7],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(0.12, -1.36);
    ctx.quadraticCurveTo(ex * 0.8, -1.2, ex, ey);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = look.hairLight;
  ctx.beginPath();
  const teeth = 7;
  for (let i = 0; i <= teeth; i += 1) {
    const x = -1.2 + (i / teeth) * 0.62;
    ctx.lineTo(x, crownRing(x) - (i % 2 === 0 ? 0.12 : 0.07));
  }
  for (let i = teeth; i >= 0; i -= 1) {
    const x = -1.2 + (i / teeth) * 0.62;
    ctx.lineTo(x, crownRing(x) + (i % 2 === 0 ? 0.13 : 0.02));
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const opts: LockOpts = { fade: true, shade: nearSide, ringY: crownRing };
  if (look.sides !== "none" || look.male) {
    for (const lock of style.frame) {
      drawLock(ctx, look, lock, sway, opts);
    }
  }
  // clumps overlap one another and their roots melt into the crown
  for (const lock of style.fringe) {
    drawLock(ctx, look, { ...lock, w: lock.w * 1.18 }, sway * 0.6, opts);
  }
};

// ---------------------------------------------------------------- face

type FaceGeo = { chinY: number; chinX: number; cheek: number; jawY: number; full: number };

const faceGeo = (look: Look): FaceGeo => ({
  chinY: 1.04 + look.age * 0.16,
  chinX: 0.4,
  cheek: 0.75 - look.age * 0.03,
  jawY: 0.58 + look.age * 0.06,
  full: (look.male ? 0.24 : 0.32) - look.age * 0.06,
});

const facePath = (ctx: Ctx2D, f: FaceGeo) => {
  ctx.beginPath();
  ctx.moveTo(0.7, -0.62);
  ctx.bezierCurveTo(0.8, -0.45, 0.84, -0.2, 0.8, 0.02);
  ctx.quadraticCurveTo(0.75, 0.1, 0.76, 0.2);
  ctx.quadraticCurveTo(f.cheek + 0.04, 0.34, f.cheek - 0.05, 0.5);
  ctx.bezierCurveTo(f.cheek - 0.1, 0.72, f.chinX + 0.19, f.chinY - 0.13, f.chinX + 0.05, f.chinY - 0.01);
  ctx.quadraticCurveTo(f.chinX - 0.01, f.chinY + 0.03, f.chinX - 0.08, f.chinY - 0.025);
  ctx.bezierCurveTo(f.chinX - 0.24, f.chinY - 0.07, -0.4, f.jawY + f.full, -0.54, f.jawY - 0.04);
  ctx.quadraticCurveTo(-0.62, 0.45, -0.6, 0.2);
  ctx.lineTo(-0.7, -0.6);
  ctx.bezierCurveTo(-0.5, -1.1, 0.5, -1.1, 0.7, -0.62);
  ctx.closePath();
};

type EyeGeo = { a: number; b: number; c: number };

const lidPath = (ctx: Ctx2D, g: EyeGeo) => {
  ctx.beginPath();
  ctx.moveTo(-g.a, 0.07);
  ctx.bezierCurveTo(-g.a * 0.7, -g.b * 1.05, g.a * 0.45, -g.b * 1.2, g.a, -g.b * 0.25);
  ctx.bezierCurveTo(g.a * 0.8, g.c * 0.9, -g.a * 0.45, g.c * 1.15, -g.a, 0.07);
  ctx.closePath();
};

const drawIris = (
  ctx: Ctx2D,
  look: Look,
  spec: ExprSpec,
  g: EyeGeo,
  flip: number,
  time: number
) => {
  const rx = g.a * 0.64 * spec.iris;
  const ry = Math.max(look.male ? 0.14 : 0.19, (g.b + g.c) * 0.6) * spec.iris;
  const iy = 0.01;
  ctx.beginPath();
  ctx.ellipse(0, iy, rx, ry, 0, 0, TAU);
  ctx.fillStyle = vGrad(ctx, iy - ry, iy + ry, [
    [0, look.eyeDark],
    [0.5, look.eye],
    [1, look.eyeLight],
  ]);
  ctx.fill();
  ctx.strokeStyle = look.eyeDark;
  ctx.lineWidth = 0.045;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, iy - ry * 0.05, rx * 0.4, ry * 0.44, 0, 0, TAU);
  ctx.fillStyle = look.eyeDark;
  ctx.fill();
  // the lid's shadow across the top third
  ctx.beginPath();
  ctx.ellipse(0, iy - ry * 0.95, rx * 1.4, ry * 0.62, 0, 0, TAU);
  ctx.fillStyle = "rgba(24,8,36,0.5)";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, iy + ry * 0.58, rx * 0.6, ry * 0.24, 0, 0, TAU);
  ctx.fillStyle = look.eyeLight;
  ctx.globalAlpha = 0.5;
  ctx.fill();
  ctx.globalAlpha = 1;
  // catchlights: keep them on the light's side whichever way the eye is flipped
  const twinkle = spec.sparkle ? 1 + 0.14 * Math.sin(time * 9) : 1;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(rx * 0.4 * flip, iy - ry * 0.4, rx * 0.26 * twinkle, ry * 0.22 * twinkle, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-rx * 0.42 * flip, iy + ry * 0.4, rx * 0.1, 0, TAU);
  ctx.fill();
  if (spec.sparkle) {
    ctx.beginPath();
    ctx.arc(-rx * 0.05 * flip, iy + ry * 0.66, rx * 0.1, 0, TAU);
    ctx.arc(rx * 0.55 * flip, iy + ry * 0.15, rx * 0.09, 0, TAU);
    ctx.fill();
  }
};

type EyeOpts = {
  x: number;
  y: number;
  /** half-width; the far eye is narrower */
  a: number;
  /** +1 when the outer corner points along +x */
  side: number;
  open: number;
  time: number;
};

const drawEye = (ctx: Ctx2D, look: Look, spec: ExprSpec, opts: EyeOpts) => {
  const lash = look.male ? look.hairLine : DARK;
  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.side, 1);
  const a = opts.a;
  if (spec.happyEyes || opts.open < 0.18) {
    ctx.beginPath();
    if (spec.happyEyes) {
      ctx.moveTo(-a, 0.1);
      ctx.quadraticCurveTo(0, -0.26, a, 0.1);
    } else {
      ctx.moveTo(-a, 0.04);
      ctx.quadraticCurveTo(0, 0.14, a, 0.02);
    }
    ctx.strokeStyle = lash;
    ctx.lineWidth = 0.07;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
    return;
  }
  const size = 1 - look.age * 0.22;
  const g: EyeGeo = {
    a,
    b: (look.male ? 0.15 : 0.275) * opts.open * size,
    c: (look.male ? 0.08 : 0.155) * opts.open * size,
  };
  lidPath(ctx, g);
  ctx.fillStyle = vGrad(ctx, -g.b, g.c, [
    [0, "#cfc8d8"],
    [0.5, "#fbf8f6"],
    [1, "#fbf8f6"],
  ]);
  ctx.fill();
  ctx.save();
  lidPath(ctx, g);
  ctx.clip();
  if (spec.blank) {
    ctx.strokeStyle = "rgba(60,60,90,0.5)";
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.ellipse(0, 0.02, g.a * 0.55, g.b * 0.8, 0, 0, TAU);
    ctx.stroke();
  } else {
    drawIris(ctx, look, spec, g, opts.side, opts.time);
  }
  ctx.restore();
  // upper lash: a tapered blade, heaviest at the outer corner
  const thick = look.male ? 0.05 : 0.075;
  ctx.beginPath();
  ctx.moveTo(-g.a - 0.03, 0.1);
  ctx.bezierCurveTo(-g.a * 0.7, -g.b * 1.05, g.a * 0.45, -g.b * 1.2, g.a, -g.b * 0.25);
  if (look.male) {
    ctx.lineTo(g.a + 0.08, -g.b * 0.3);
  } else {
    ctx.lineTo(g.a + 0.1, -g.b * 0.7);
    ctx.lineTo(g.a * 0.8, -g.b * 0.9);
  }
  ctx.bezierCurveTo(
    g.a * 0.45,
    -g.b * 1.2 - thick * 1.5,
    -g.a * 0.7,
    -g.b * 1.05 - thick * 0.9,
    -g.a - 0.03,
    0.1
  );
  ctx.closePath();
  ctx.fillStyle = lash;
  ctx.fill();
  ctx.strokeStyle = lash;
  ctx.lineCap = "round";
  ctx.lineWidth = 0.024;
  ctx.beginPath();
  ctx.moveTo(g.a * 0.94, g.c * 0.2);
  ctx.quadraticCurveTo(g.a * 0.6, g.c * 1.0, g.a * 0.1, g.c * 1.06);
  ctx.stroke();
  // fold above the lid
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = look.skinLine;
  ctx.lineWidth = 0.022;
  ctx.beginPath();
  ctx.moveTo(-g.a * 0.5, -g.b * 1.02 - 0.13);
  ctx.quadraticCurveTo(g.a * 0.2, -g.b * 1.3 - 0.14, g.a * 0.85, -g.b * 0.8 - 0.1);
  ctx.stroke();
  ctx.restore();
};

const drawBrow = (
  ctx: Ctx2D,
  look: Look,
  spec: ExprSpec,
  x: number,
  half: number,
  side: number
) => {
  const tilt = spec.brow * 0.15;
  const y = -0.2 - spec.browUp * 0.18 - (look.male ? 0 : 0.08) * (1 - look.age * 0.5);
  const thick = look.male ? 0.055 : 0.028;
  // inner end is toward the nose; a blade that tapers outward
  const ix = x - side * half * 0.95;
  const ox = x + side * half * 1.1;
  ctx.beginPath();
  ctx.moveTo(ix, y + tilt - thick / 2);
  ctx.quadraticCurveTo(x, y - 0.08 - tilt * 0.3, ox, y - tilt + 0.04);
  ctx.quadraticCurveTo(x, y - 0.08 - tilt * 0.3 + thick, ix, y + tilt + thick / 2);
  ctx.closePath();
  ctx.fillStyle = look.hairLine;
  ctx.fill();
};

const drawMouth = (
  ctx: Ctx2D,
  look: Look,
  spec: ExprSpec,
  x: number,
  y: number,
  state: CharState
) => {
  const flap = state.talking ? Math.abs(Math.sin(state.time * 13)) : 0;
  let shape = spec.mouth;
  const closed = shape === "flat" || shape === "smile" || shape === "smirk" || shape === "frown" || shape === "tiny";
  if (closed && flap > 0.45) {
    shape = "open";
  }
  ctx.strokeStyle = look.skinLine;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.024;
  const inside = "#8a3a48";
  ctx.beginPath();
  if (shape === "flat") {
    ctx.moveTo(x - 0.12, y);
    ctx.quadraticCurveTo(x, y + 0.02, x + 0.1, y - 0.01);
    ctx.stroke();
  } else if (shape === "tiny") {
    ctx.moveTo(x - 0.05, y + 0.01);
    ctx.quadraticCurveTo(x, y + 0.04, x + 0.05, y + 0.01);
    ctx.stroke();
  } else if (shape === "smile") {
    ctx.moveTo(x - 0.16, y - 0.03);
    ctx.quadraticCurveTo(x, y + 0.1, x + 0.13, y - 0.04);
    ctx.stroke();
  } else if (shape === "smirk") {
    ctx.moveTo(x - 0.17, y - 0.07);
    ctx.quadraticCurveTo(x - 0.04, y + 0.07, x + 0.12, y + 0.01);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 0.19, y - 0.11);
    ctx.lineTo(x - 0.17, y - 0.04);
    ctx.stroke();
  } else if (shape === "frown") {
    ctx.moveTo(x - 0.13, y + 0.05);
    ctx.quadraticCurveTo(x, y - 0.05, x + 0.11, y + 0.05);
    ctx.stroke();
  } else if (shape === "wavy") {
    ctx.moveTo(x - 0.18, y + 0.02);
    ctx.bezierCurveTo(x - 0.11, y - 0.1, x - 0.06, y + 0.12, x, y);
    ctx.bezierCurveTo(x + 0.05, y - 0.12, x + 0.1, y + 0.1, x + 0.16, y - 0.02);
    ctx.stroke();
  } else if (shape === "o") {
    ctx.ellipse(x, y + 0.04, 0.08, 0.12, 0, 0, TAU);
    ink(ctx, inside, look.skinLine);
  } else if (shape === "grit") {
    ctx.moveTo(x - 0.2, y - 0.07);
    ctx.quadraticCurveTo(x, y - 0.02, x + 0.17, y - 0.07);
    ctx.quadraticCurveTo(x + 0.19, y + 0.08, x + 0.14, y + 0.12);
    ctx.quadraticCurveTo(x, y + 0.07, x - 0.16, y + 0.12);
    ctx.quadraticCurveTo(x - 0.22, y + 0.08, x - 0.2, y - 0.07);
    ink(ctx, "#fff", look.skinLine);
    ctx.beginPath();
    ctx.moveTo(x - 0.19, y + 0.03);
    ctx.quadraticCurveTo(x, y + 0.01, x + 0.17, y + 0.03);
    for (const dx of [-0.1, 0, 0.09]) {
      ctx.moveTo(x + dx, y - 0.04);
      ctx.lineTo(x + dx, y + 0.09);
    }
    ctx.lineWidth = 0.022;
    ctx.stroke();
  } else {
    const wide = shape === "laugh" ? 0.21 : 0.15;
    const tall = (shape === "laugh" ? 0.24 : 0.2) * (state.talking ? 0.45 + flap * 0.55 : 1);
    ctx.moveTo(x - wide, y - 0.05);
    ctx.quadraticCurveTo(x, y - 0.02, x + wide * 0.85, y - 0.05);
    ctx.bezierCurveTo(x + wide * 0.8, y + tall, x - wide * 0.9, y + tall, x - wide, y - 0.05);
    ctx.closePath();
    ink(ctx, inside, look.skinLine);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(x, y + tall * 0.95, wide * 0.7, tall * 0.42, 0, 0, TAU);
    ctx.fillStyle = "#f4849a";
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillRect(x - wide, y - 0.06, wide * 2, 0.045);
    ctx.restore();
  }
};

const drawTears = (ctx: Ctx2D, x: number, time: number, phase: number) => {
  ctx.beginPath();
  ctx.moveTo(x - 0.08, 0.38);
  ctx.bezierCurveTo(x - 0.14, 0.6, x - 0.02, 0.8, x + 0.02, 1.0);
  ctx.lineTo(x + 0.14, 0.96);
  ctx.bezierCurveTo(x + 0.12, 0.76, x + 0.1, 0.56, x + 0.08, 0.38);
  ctx.closePath();
  ctx.fillStyle = "rgba(190,232,255,0.85)";
  ctx.fill();
  ctx.strokeStyle = "rgba(90,160,220,0.9)";
  ctx.lineWidth = 0.02;
  ctx.stroke();
  const fall = (time * 1.3 + phase) % 1;
  const dy = 1.02 + fall * 0.7;
  ctx.globalAlpha = 1 - fall;
  ctx.beginPath();
  ctx.moveTo(x + 0.08, dy - 0.12);
  ctx.quadraticCurveTo(x + 0.18, dy + 0.06, x + 0.08, dy + 0.08);
  ctx.quadraticCurveTo(x - 0.02, dy + 0.06, x + 0.08, dy - 0.12);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(x, 0.42, 0.045, 0, TAU);
  ctx.fill();
};

const drawEmotes = (ctx: Ctx2D, spec: ExprSpec, time: number) => {
  if (spec.gloom) {
    ctx.strokeStyle = "rgba(50,40,110,0.6)";
    ctx.lineWidth = 0.03;
    for (let i = 0; i < 9; i += 1) {
      const x = -0.5 + i * 0.16;
      const len = 0.25 + hash(`gloom${i}`) * 0.45;
      ctx.beginPath();
      ctx.moveTo(x, -0.95);
      ctx.lineTo(x, -0.95 + len);
      ctx.stroke();
    }
  }
  if (spec.sweat) {
    const sx = -0.78;
    const sy = -0.2 + ((time * 0.5) % 1) * 0.3;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 0.22);
    ctx.bezierCurveTo(sx + 0.16, sy, sx + 0.12, sy + 0.16, sx, sy + 0.16);
    ctx.bezierCurveTo(sx - 0.12, sy + 0.16, sx - 0.16, sy, sx, sy - 0.22);
    ctx.fillStyle = "rgba(200,236,255,0.95)";
    ctx.fill();
    ctx.strokeStyle = "#5a9fdc";
    ctx.lineWidth = 0.025;
    ctx.stroke();
  }
  if (spec.vein) {
    const pulse = 1 + 0.12 * Math.sin(time * 14);
    ctx.save();
    ctx.translate(-0.72, -0.95);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = "#e0263c";
    ctx.lineWidth = 0.065;
    ctx.lineCap = "round";
    for (let q = 0; q < 4; q += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0.2, 0.2, 0.13, Math.PI, Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.restore();
  }
};

const NEAR_EYE = { x: -0.07, y: 0.22 };
const FAR_EYE = { x: 0.53, y: 0.2 };

const drawGlasses = (ctx: Ctx2D) => {
  ctx.strokeStyle = "#3b3550";
  ctx.lineWidth = 0.045;
  const lenses: [number, number, number][] = [
    [NEAR_EYE.x, NEAR_EYE.y, 0.38],
    [FAR_EYE.x + 0.02, FAR_EYE.y, 0.24],
  ];
  for (const [x, y, rx] of lenses) {
    ctx.beginPath();
    ctx.ellipse(x, y + 0.02, rx, 0.32, 0, 0, TAU);
    ctx.fillStyle = "rgba(200,225,255,0.14)";
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.2, y - 0.4);
    ctx.lineTo(x + rx * 0.25, y - 0.4);
    ctx.lineTo(x - rx * 0.35, y + 0.4);
    ctx.lineTo(x - rx * 0.8, y + 0.4);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(NEAR_EYE.x + 0.38, 0.2);
  ctx.quadraticCurveTo(0.3, 0.14, FAR_EYE.x - 0.22, 0.2);
  ctx.moveTo(NEAR_EYE.x - 0.38, 0.2);
  ctx.lineTo(-0.66, 0.12);
  ctx.stroke();
};

const drawFace = (ctx: Ctx2D, look: Look, state: CharState, sway: number) => {
  const { spec } = state;
  const f = faceGeo(look);
  // near ear
  ctx.beginPath();
  ctx.ellipse(-0.64, 0.2, 0.15, 0.25, -0.15, 0, TAU);
  ink(ctx, look.skin, look.skinLine);
  ctx.beginPath();
  ctx.moveTo(-0.7, 0.08);
  ctx.quadraticCurveTo(-0.6, 0.18, -0.66, 0.32);
  ctx.strokeStyle = look.skinLine;
  ctx.lineWidth = 0.022;
  ctx.stroke();

  facePath(ctx, f);
  ink(ctx, look.skin, look.skinLine);
  ctx.save();
  facePath(ctx, f);
  ctx.clip();
  // the fringe throws a hard shadow on the forehead
  ctx.fillStyle = look.skinShade;
  for (const lock of HAIR[look.bangs].fringe) {
    const g = lockGeo({ ...lock, w: lock.w * 1.18 }, sway * 0.6);
    ctx.save();
    ctx.translate(-0.04, 0.1);
    lockPath(ctx, g);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillRect(-1, -1.2, 2, 0.85);
  // and the jaw turns away from the light on the near side
  ctx.beginPath();
  ctx.moveTo(-0.7, 0.0);
  ctx.bezierCurveTo(-0.5, 0.42, -0.36, 0.86, 0.22, f.chinY + 0.1);
  ctx.lineTo(-0.8, f.chinY + 0.1);
  ctx.closePath();
  ctx.fill();
  if (spec.shade) {
    ctx.fillStyle = vGrad(ctx, -1, 0.8, [
      [0, `rgba(38,16,62,${spec.shade})`],
      [0.62, `rgba(38,16,62,${spec.shade * 0.85})`],
      [1, "rgba(38,16,62,0)"],
    ]);
    ctx.fillRect(-1.2, -1.2, 2.4, 2.2);
  }
  const blush = (spec.blush ?? 0) + (look.male ? 0 : 0.1);
  for (const [bx, r] of [
    [-0.1, 0.3],
    [0.6, 0.2],
  ] as const) {
    const g = ctx.createRadialGradient(bx, 0.54, 0, bx, 0.54, r);
    g.addColorStop(0, `rgba(255,105,125,${0.5 * Math.min(1, blush)})`);
    g.addColorStop(1, "rgba(255,105,125,0)");
    ctx.fillStyle = g;
    ctx.fillRect(bx - r, 0.54 - r, r * 2, r * 2);
    if (spec.blush) {
      ctx.strokeStyle = `rgba(226,70,100,${0.75 * spec.blush})`;
      ctx.lineWidth = 0.022;
      for (const dx of [-0.09, 0, 0.09]) {
        ctx.beginPath();
        ctx.moveTo(bx + dx * (r / 0.3) + 0.04, 0.48);
        ctx.lineTo(bx + dx * (r / 0.3) - 0.04, 0.6);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  if (look.extras.includes("eyebags")) {
    ctx.strokeStyle = "rgba(110,80,140,0.65)";
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.arc(NEAR_EYE.x, 0.24, 0.3, Math.PI * 0.25, Math.PI * 0.75);
    ctx.moveTo(FAR_EYE.x + 0.14, 0.45);
    ctx.arc(FAR_EYE.x, 0.24, 0.2, Math.PI * 0.25, Math.PI * 0.75);
    ctx.stroke();
  }

  const blinkPhase = (state.time + hash(state.seed) * 3) % 3.4;
  const blink = blinkPhase > 3.26 ? 0.05 : 1;
  const open = spec.open * blink;
  const nearA = look.male ? 0.25 : 0.26;
  const farA = look.male ? 0.16 : 0.165;
  drawEye(ctx, look, spec, { ...FAR_EYE, a: farA, side: 1, open, time: state.time });
  drawEye(ctx, look, spec, { ...NEAR_EYE, a: nearA, side: -1, open, time: state.time });
  drawBrow(ctx, look, spec, FAR_EYE.x, farA, 1);
  drawBrow(ctx, look, spec, NEAR_EYE.x, nearA, -1);
  if (spec.tears) {
    drawTears(ctx, NEAR_EYE.x, state.time, 0);
    drawTears(ctx, FAR_EYE.x - 0.02, state.time, 0.5);
  }
  if (spec.shade && spec.shade > 0.7) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? 0.22 : 0.035;
      const ang = (i / 8) * TAU + state.time * 0.8;
      ctx.lineTo(NEAR_EYE.x + Math.cos(ang) * r, NEAR_EYE.y + Math.sin(ang) * r);
    }
    ctx.fill();
  }
  // nose: a small wedge and its shadow
  const ny = 0.5 + look.age * 0.05;
  ctx.beginPath();
  ctx.moveTo(0.43, ny + 0.02);
  ctx.lineTo(0.47, ny + 0.07);
  ctx.lineTo(0.41, ny + 0.08);
  ctx.closePath();
  ctx.fillStyle = look.skinShade;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.44, ny);
  ctx.lineTo(0.48, ny + 0.07);
  ctx.strokeStyle = look.skinLine;
  ctx.lineWidth = 0.028;
  ctx.lineCap = "round";
  ctx.stroke();
  drawMouth(ctx, look, spec, 0.34, f.chinY - 0.27, state);
  if (look.extras.includes("glasses")) {
    drawGlasses(ctx);
  }
};

const drawNeck = (ctx: Ctx2D, look: Look, bottom: number) => {
  const f = faceGeo(look);
  const w = look.male ? 0.33 : 0.23;
  ctx.beginPath();
  ctx.moveTo(-0.08 - w, 0.7);
  ctx.quadraticCurveTo(-0.06 - w, bottom - 0.4, -0.2 - w, bottom);
  ctx.lineTo(0.3 + w, bottom);
  ctx.quadraticCurveTo(0.14 + w, bottom - 0.4, 0.12 + w, 0.8);
  ctx.closePath();
  ink(ctx, look.skin, look.skinLine);
  ctx.save();
  ctx.clip();
  // the head's cast shadow
  ctx.beginPath();
  ctx.moveTo(-1, 0.6);
  ctx.lineTo(1, 0.6);
  ctx.lineTo(1, f.chinY + 0.22);
  ctx.quadraticCurveTo(0.2, f.chinY + 0.5, -1, f.chinY + 0.18);
  ctx.closePath();
  ctx.fillStyle = look.skinShade;
  ctx.fill();
  ctx.restore();
};

// ---------------------------------------------------------------- body

type Pt = { x: number; y: number };

/** A tapered limb segment from `a` to `b`, shaded down its unlit edge. */
const segment = (
  ctx: Ctx2D,
  a: Pt,
  b: Pt,
  w0: number,
  w1: number,
  fill: string,
  line: string,
  capEnd = true
) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  // keep the normal pointing away from the light (screen-left, then down)
  if (nx > 0.05 || (Math.abs(nx) <= 0.05 && ny < 0)) {
    nx = -nx;
    ny = -ny;
  }
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
    ctx.lineTo(b.x + nx * w1, b.y + ny * w1);
    ctx.lineTo(b.x - nx * w1, b.y - ny * w1);
    ctx.lineTo(a.x - nx * w0, a.y - ny * w0);
    ctx.closePath();
    ctx.moveTo(a.x + w0, a.y);
    ctx.arc(a.x, a.y, w0, 0, TAU);
    if (capEnd) {
      ctx.moveTo(b.x + w1, b.y);
      ctx.arc(b.x, b.y, w1, 0, TAU);
    }
  };
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = LINE;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
  ctx.lineTo(b.x + nx * w1, b.y + ny * w1);
  ctx.moveTo(a.x - nx * w0, a.y - ny * w0);
  ctx.lineTo(b.x - nx * w1, b.y - ny * w1);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
  ctx.lineTo(b.x + nx * w1, b.y + ny * w1);
  ctx.lineTo(b.x - nx * w1, b.y - ny * w1);
  ctx.lineTo(a.x - nx * w0, a.y - ny * w0);
  ctx.closePath();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(a.x + nx * w0 * 1.6, a.y + ny * w0 * 1.6);
  ctx.lineTo(b.x + nx * w1 * 1.6, b.y + ny * w1 * 1.6);
  ctx.lineTo(b.x + nx * w1 * 0.25, b.y + ny * w1 * 0.25);
  ctx.lineTo(a.x + nx * w0 * 0.25, a.y + ny * w0 * 0.25);
  ctx.closePath();
  shadeFill(ctx);
  ctx.restore();
};

/** A mitten hand with a thumb, pointing the way the forearm does. */
const drawHand = (ctx: Ctx2D, arm: Arm, hs: number, fill: string, line: string, pointing: boolean) => {
  ctx.save();
  ctx.translate(arm.hand.x, arm.hand.y);
  ctx.rotate(Math.atan2(arm.hand.y - arm.elbow.y, arm.hand.x - arm.elbow.x));
  ctx.beginPath();
  ctx.ellipse(0.9 * hs, -0.8 * hs, 0.6 * hs, 0.24 * hs, 0.5, 0, TAU);
  ink(ctx, fill, line);
  if (pointing) {
    ctx.beginPath();
    ctx.moveTo(1.4 * hs, -0.62 * hs);
    ctx.lineTo(3.7 * hs, -0.5 * hs);
    ctx.quadraticCurveTo(4.0 * hs, -0.3 * hs, 3.7 * hs, -0.12 * hs);
    ctx.lineTo(1.4 * hs, -0.05 * hs);
    ctx.closePath();
    ink(ctx, fill, line);
  }
  const reach = pointing ? 1.9 : 2.5;
  ctx.beginPath();
  ctx.moveTo(-0.2 * hs, -0.6 * hs);
  ctx.bezierCurveTo(0.8 * hs, -0.98 * hs, 1.7 * hs, -0.8 * hs, reach * hs, -0.25 * hs);
  ctx.quadraticCurveTo((reach + 0.2) * hs, 0.15 * hs, (reach - 0.3) * hs, 0.45 * hs);
  ctx.bezierCurveTo(1.5 * hs, 0.9 * hs, 0.7 * hs, 0.8 * hs, -0.2 * hs, 0.6 * hs);
  ctx.closePath();
  ink(ctx, fill, line);
  ctx.strokeStyle = line;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = LINE * 0.8;
  ctx.beginPath();
  for (const y of [-0.18, 0.12]) {
    ctx.moveTo(1.55 * hs, y * hs);
    ctx.lineTo((reach - 0.15) * hs, (y + 0.08) * hs);
  }
  ctx.stroke();
  ctx.restore();
};

const drawArm = (ctx: Ctx2D, look: Look, arm: Arm, sk: Skeleton, pointing: boolean) => {
  const sleeves: Record<Look["outfit"], { upper: string; lower: string; hand: string }> = {
    gown: { upper: look.skin, lower: look.clothShade, hand: look.clothShade },
    blouse: { upper: look.cloth, lower: look.cloth, hand: look.skin },
    uniform: { upper: look.cloth, lower: look.cloth, hand: "#ffffff" },
    dress: { upper: look.cloth, lower: look.skin, hand: look.skin },
    coat: { upper: look.cloth, lower: look.cloth, hand: "#15131f" },
    plain: { upper: look.cloth, lower: look.cloth, hand: look.skin },
  };
  const s = sleeves[look.outfit];
  const lineColor = look.outfit === "coat" ? "#05040a" : look.skinLine;
  const w = sk.build.armW / 2;
  const sleeved = s.lower !== look.skin;
  const wrist = w * (sleeved ? 0.78 : 0.6);
  drawHand(ctx, arm, w * (look.male ? 0.6 : 0.52), s.hand, lineColor, pointing);
  segment(ctx, arm.elbow, arm.hand, w * 0.86, wrist, s.lower, lineColor);
  segment(ctx, arm.shoulder, arm.elbow, w * 1.05, w * 0.88, s.upper, lineColor, s.upper === s.lower);
  if (look.outfit === "uniform" || look.outfit === "coat") {
    const dx = arm.hand.x - arm.elbow.x;
    const dy = arm.hand.y - arm.elbow.y;
    const len = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = look.trim;
    ctx.lineCap = "butt";
    ctx.lineWidth = wrist * 2.1;
    ctx.beginPath();
    ctx.moveTo(arm.hand.x - (dx / len) * 0.34, arm.hand.y - (dy / len) * 0.34);
    ctx.lineTo(arm.hand.x - (dx / len) * 0.12, arm.hand.y - (dy / len) * 0.12);
    ctx.stroke();
    ctx.lineCap = "round";
  }
  if (look.outfit === "dress") {
    ctx.beginPath();
    ctx.ellipse(arm.shoulder.x * 1.02, arm.shoulder.y + 0.28, 0.44, 0.52, 0, 0, TAU);
    outline(ctx, look.cloth, look.trim);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(arm.shoulder.x * 1.02 - 0.3, arm.shoulder.y + 0.5, 0.44, 0.5, 0, 0, TAU);
    shadeFill(ctx);
    ctx.restore();
  }
};

/** Three-quarter torso: the chest is turned, so the far shoulder is shorter. */
const TURN = 0.1;
const FAR = 0.88;

const torsoPath = (ctx: Ctx2D, sk: Skeleton, topY: number) => {
  const b = sk.build;
  const sw = b.shoulderW;
  ctx.beginPath();
  ctx.moveTo(TURN - 0.34, topY);
  ctx.quadraticCurveTo(-sw * 0.8, b.shoulderY - 0.1, -sw - 0.08, b.shoulderY + 0.22);
  ctx.quadraticCurveTo(-sw - 0.1, b.shoulderY + 0.9, -sw * 0.84, b.shoulderY + 1.25);
  ctx.quadraticCurveTo(-b.waistW * 0.92, b.waistY - 0.9, -b.waistW, b.waistY);
  ctx.quadraticCurveTo(-b.hipW * 0.98, b.waistY + 0.5, -b.hipW, b.hipY);
  ctx.lineTo(b.hipW, b.hipY);
  ctx.quadraticCurveTo(b.hipW * 0.98, b.waistY + 0.5, b.waistW, b.waistY);
  ctx.quadraticCurveTo(b.waistW * 0.98, b.waistY - 0.9, sw * 0.84 * FAR + TURN, b.shoulderY + 1.25);
  ctx.quadraticCurveTo(sw * FAR + 0.1 + TURN, b.shoulderY + 0.9, sw * FAR + 0.06 + TURN, b.shoulderY + 0.22);
  ctx.quadraticCurveTo(sw * 0.8 * FAR + TURN, b.shoulderY - 0.1, TURN + 0.34, topY);
  ctx.closePath();
};

/** A stand-up collar open at the throat. */
const highCollar = (ctx: Ctx2D, sy: number, male: boolean, fill: string, trim: string) => {
  const w = male ? 0.33 : 0.23;
  for (const [x0, x1, lift] of [
    [-0.24 - w, 0.1, 0.02],
    [0.34 + w, 0.16, -0.02],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, sy + 0.16);
    ctx.lineTo(x0 + Math.sign(x1 - x0) * 0.1, sy - 0.56 + lift);
    ctx.quadraticCurveTo((x0 + x1) / 2, sy - 0.5, x1, sy - 0.3);
    ctx.lineTo(x1 + 0.02, sy + 0.22);
    ctx.closePath();
    outline(ctx, fill, trim);
  }
};

const drawSkirt = (ctx: Ctx2D, look: Look, sk: Skeleton, sway: number, width: number, hem: number) => {
  const b = sk.build;
  ctx.beginPath();
  ctx.moveTo(-b.waistW, b.waistY - 0.05);
  ctx.bezierCurveTo(-b.hipW * 1.6, b.hipY, -width + sway, hem - 3, -width + sway, hem);
  const scallops = 6;
  for (let i = 0; i < scallops; i += 1) {
    const x0 = -width + (i / scallops) * width * 2 + sway;
    const x1 = -width + ((i + 1) / scallops) * width * 2 + sway;
    ctx.quadraticCurveTo((x0 + x1) / 2, hem + 0.45, x1, hem);
  }
  ctx.bezierCurveTo(width + sway, hem - 3, b.hipW * 1.6, b.hipY, b.waistW, b.waistY - 0.05);
  ctx.closePath();
  const fill = vGrad(ctx, b.waistY, hem, [
    [0, look.cloth],
    [1, look.clothShade],
  ]);
  outline(ctx, fill, look.outfit === "gown" ? "#3a0616" : look.trim);
  ctx.save();
  ctx.clip();
  const mid = (b.waistY + hem) / 2;
  for (const [k, fat] of [
    [-0.95, 0.5],
    [-0.5, 0.16],
    [-0.12, 0.1],
    [0.3, 0.13],
    [0.7, 0.1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(k * b.waistW, b.waistY + 0.2);
    ctx.quadraticCurveTo(k * width * 0.72 - fat * width * 0.4, mid, k * width - fat * width + sway, hem + 0.6);
    ctx.lineTo(k * width + fat * width * 0.5 + sway, hem + 0.6);
    ctx.quadraticCurveTo(k * width * 0.8, mid, k * b.waistW, b.waistY + 0.2);
    ctx.closePath();
    shadeFill(ctx);
  }
  ctx.restore();
};

const drawLegs = (ctx: Ctx2D, look: Look, sk: Skeleton, color: string, boots: string) => {
  const b = sk.build;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.04, b.hipY - 0.2);
    ctx.lineTo(side * b.hipW, b.hipY - 0.3);
    ctx.lineTo(side * b.hipW * 0.82, b.floorY - 0.5);
    ctx.lineTo(side * 0.3, b.floorY - 0.5);
    ctx.closePath();
    outline(ctx, color, look.outfit === "coat" ? "#05040a" : look.skinLine);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.rect(side < 0 ? -b.hipW : 0.02, b.hipY - 0.4, side < 0 ? b.hipW * 0.5 : 0.36, b.floorY);
    shadeFill(ctx);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(side * 0.26, b.floorY - 2.6);
    ctx.lineTo(side * b.hipW * 0.9, b.floorY - 2.6);
    ctx.lineTo(side * (b.hipW * 0.86 + 0.35), b.floorY);
    ctx.lineTo(side * 0.24, b.floorY);
    ctx.closePath();
    outline(ctx, boots, "#05040a");
  }
};

const drawOutfit = (ctx: Ctx2D, look: Look, sk: Skeleton, sway: number) => {
  const b = sk.build;
  const line = look.outfit === "coat" ? "#05040a" : look.skinLine;
  drawNeck(ctx, look, b.shoulderY + 0.1);

  if (look.outfit === "gown") {
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    outline(ctx, look.skin, look.skinLine);
    ctx.save();
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    ctx.clip();
    // collarbones
    ctx.strokeStyle = look.skinLine;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(-0.2, b.shoulderY + 0.12);
    ctx.quadraticCurveTo(-0.5, b.shoulderY + 0.18, -0.8, b.shoulderY + 0.08);
    ctx.moveTo(0.2, b.shoulderY + 0.12);
    ctx.quadraticCurveTo(0.5, b.shoulderY + 0.18, 0.8, b.shoulderY + 0.08);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // sweetheart bodice
    const top = b.shoulderY + 0.95;
    ctx.beginPath();
    ctx.moveTo(-2, top + 0.1);
    ctx.quadraticCurveTo(-0.6, top - 0.42, 0, top + 0.12);
    ctx.quadraticCurveTo(0.6, top - 0.42, 2, top + 0.1);
    ctx.lineTo(2, b.hipY + 0.2);
    ctx.lineTo(-2, b.hipY + 0.2);
    ctx.closePath();
    outline(ctx, vGrad(ctx, top, b.waistY, [[0, look.cloth], [1, look.clothShade]]), "#3a0616");
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(-2, top + 0.2);
    ctx.quadraticCurveTo(-0.6, top - 0.32, 0, top + 0.22);
    ctx.quadraticCurveTo(0.6, top - 0.32, 2, top + 0.2);
    ctx.moveTo(0, top + 0.3);
    ctx.lineTo(0, b.waistY);
    ctx.stroke();
    ctx.restore();
    drawSkirt(ctx, look, sk, sway, 3.1, b.floorY);
    // waist sash
    ctx.fillStyle = look.trim;
    ctx.fillRect(-b.waistW - 0.02, b.waistY - 0.14, b.waistW * 2 + 0.04, 0.2);
  } else if (look.outfit === "dress") {
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    outline(ctx, look.cloth, look.trim);
    drawSkirt(ctx, look, sk, sway, 2.5, b.floorY - 1.2);
    ctx.fillStyle = look.trim;
    ctx.fillRect(-b.waistW - 0.02, b.waistY - 0.16, b.waistW * 2 + 0.04, 0.22);
    // round collar and ribbon
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, b.shoulderY + 0.55);
      ctx.quadraticCurveTo(side * 0.7, b.shoulderY + 0.62, side * 0.62, b.shoulderY - 0.12);
      ctx.lineTo(side * 0.28, b.shoulderY - 0.28);
      ctx.closePath();
      outline(ctx, "#ffffff", look.trim);
      ctx.beginPath();
      ctx.moveTo(0, b.shoulderY + 0.62);
      ctx.lineTo(side * 0.62, b.shoulderY + 0.36);
      ctx.lineTo(side * 0.56, b.shoulderY + 1.0);
      ctx.closePath();
      outline(ctx, look.trim, look.hairLine);
    }
    ctx.beginPath();
    ctx.arc(0, b.shoulderY + 0.64, 0.13, 0, TAU);
    outline(ctx, look.trim, look.hairLine);
  } else if (look.outfit === "blouse") {
    // pencil skirt and legs
    ctx.beginPath();
    ctx.moveTo(-b.waistW, b.waistY);
    ctx.lineTo(-b.hipW - 0.1, b.hipY + 0.3);
    ctx.lineTo(-b.hipW * 0.8, b.hipY + 3.3);
    ctx.lineTo(b.hipW * 0.8, b.hipY + 3.3);
    ctx.lineTo(b.hipW + 0.1, b.hipY + 0.3);
    ctx.lineTo(b.waistW, b.waistY);
    ctx.closePath();
    outline(ctx, "#3a4160", "#1c2036");
    for (const side of [-1, 1]) {
      const top = b.hipY + 3.2;
      ctx.beginPath();
      ctx.moveTo(side * 0.5 - 0.3, top);
      ctx.bezierCurveTo(side * 0.5 - 0.34, top + 2, side * 0.42 - 0.14, b.floorY - 1.6, side * 0.4 - 0.13, b.floorY - 0.5);
      ctx.lineTo(side * 0.4 + 0.13, b.floorY - 0.5);
      ctx.bezierCurveTo(side * 0.42 + 0.14, b.floorY - 1.6, side * 0.5 + 0.34, top + 2, side * 0.5 + 0.3, top);
      ctx.closePath();
      outline(ctx, look.skin, look.skinLine);
      ctx.beginPath();
      ctx.moveTo(side * 0.4 - 0.16, b.floorY - 0.55);
      ctx.lineTo(side * 0.4 + 0.16, b.floorY - 0.55);
      ctx.lineTo(side * 0.4 + 0.5, b.floorY);
      ctx.lineTo(side * 0.4 - 0.18, b.floorY);
      ctx.closePath();
      outline(ctx, "#2b2b3c", "#05040a");
    }
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    outline(ctx, vGrad(ctx, b.shoulderY, b.waistY, [[0, look.cloth], [1, look.clothShade]]), "#8d97b5");
    // collar, placket, lanyard
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, b.shoulderY + 0.5);
      ctx.lineTo(side * 0.6, b.shoulderY + 0.2);
      ctx.lineTo(side * 0.3, b.shoulderY - 0.36);
      ctx.closePath();
      outline(ctx, "#ffffff", "#8d97b5");
    }
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(-0.4, b.shoulderY - 0.1);
    ctx.lineTo(0.05, b.waistY - 0.9);
    ctx.lineTo(0.42, b.shoulderY - 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(-0.25, b.waistY - 0.95, 0.6, 0.78);
    outline(ctx, "#ffffff", look.trim);
  } else if (look.outfit === "uniform") {
    drawLegs(ctx, look, sk, look.cloth, "#2b2b3c");
    torsoPath(ctx, sk, b.shoulderY - 0.42);
    outline(ctx, vGrad(ctx, b.shoulderY, b.hipY, [[0, look.cloth], [1, look.clothShade]]), "#8a8fae");
    ctx.save();
    torsoPath(ctx, sk, b.shoulderY - 0.42);
    ctx.clip();
    // sash
    ctx.beginPath();
    ctx.moveTo(-b.shoulderW - 0.2, b.shoulderY + 0.1);
    ctx.lineTo(-b.shoulderW + 0.55, b.shoulderY - 0.2);
    ctx.lineTo(b.waistW + 0.2, b.waistY - 0.1);
    ctx.lineTo(b.waistW - 0.5, b.waistY + 0.4);
    ctx.closePath();
    ctx.fillStyle = "#2f5fd0";
    ctx.fill();
    ctx.fillStyle = look.trim;
    ctx.fillRect(-2, b.waistY, 4, 0.26);
    ctx.restore();
    ctx.fillStyle = look.trim;
    for (let i = 0; i < 4; i += 1) {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 0.3, b.shoulderY + 0.7 + i * 0.55, 0.085, 0, TAU);
        ctx.fill();
      }
    }
    // high collar and epaulettes
    highCollar(ctx, b.shoulderY, true, look.cloth, look.trim);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * (b.shoulderW - 0.12) * (side > 0 ? FAR : 1) + (side > 0 ? TURN : 0), b.shoulderY + 0.12, 0.4, 0.16, side * 0.25, 0, TAU);
      outline(ctx, look.trim, "#8c661a");
      ctx.strokeStyle = look.trim;
      ctx.lineWidth = 0.05;
      for (let i = 0; i < 5; i += 1) {
        const x = side * (b.shoulderW - 0.42 + i * 0.15) * (side > 0 ? FAR : 1) + (side > 0 ? TURN : 0);
        ctx.beginPath();
        ctx.moveTo(x, b.shoulderY + 0.3);
        ctx.lineTo(x + side * 0.03, b.shoulderY + 0.5);
        ctx.stroke();
      }
    }
  } else if (look.outfit === "coat") {
    drawLegs(ctx, look, sk, look.cloth, "#0a0911");
    torsoPath(ctx, sk, b.shoulderY - 0.42);
    outline(ctx, vGrad(ctx, b.shoulderY, b.hipY, [[0, look.cloth], [1, look.clothShade]]), "#05040a");
    ctx.save();
    torsoPath(ctx, sk, b.shoulderY - 0.42);
    ctx.clip();
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(0.12, b.shoulderY - 0.3);
    ctx.lineTo(0.12, b.hipY);
    ctx.stroke();
    ctx.fillStyle = "#6f1226";
    ctx.fillRect(-2, b.waistY - 0.1, 4, 0.3);
    ctx.restore();
    ctx.fillStyle = look.trim;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(-0.2, b.shoulderY + 0.9 + i * 0.6, 0.08, 0, TAU);
      ctx.fill();
      ctx.fillRect(-0.2, b.shoulderY + 0.88 + i * 0.6, 0.5, 0.04);
    }
    highCollar(ctx, b.shoulderY, true, look.cloth, look.trim);
  } else {
    drawLegs(ctx, look, sk, look.clothShade, "#2b2b3c");
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    outline(ctx, look.cloth, line);
  }
};

/** A fur mantle: two shaggy bands draped from the neck over each shoulder. */
const drawFur = (ctx: Ctx2D, sk: Skeleton) => {
  const b = sk.build;
  for (const side of [-1, 1]) {
    const x0 = TURN + side * 0.42;
    const y0 = b.shoulderY - 0.42;
    const x1 = side * (b.shoulderW + 0.3) * (side > 0 ? FAR : 1) + TURN;
    const y1 = b.shoulderY + 0.62;
    const tufts = 7;
    const edge = (k: number, off: number): [number, number] => {
      const sag = Math.sin(k * Math.PI) * 0.12;
      return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - sag + off];
    };
    const trace = () => {
      ctx.beginPath();
      for (let i = 0; i <= tufts * 2; i += 1) {
        const k = i / (tufts * 2);
        const [x, y] = edge(k, i % 2 === 0 ? -0.34 : -0.2 - hash(`fu${i}`) * 0.06);
        ctx.lineTo(x, y);
      }
      for (let i = tufts * 2 + 1; i >= 0; i -= 1) {
        const k = i / (tufts * 2 + 1);
        const [x, y] = edge(k, i % 2 === 0 ? 0.56 + hash(`fd${i}`) * 0.16 : 0.3);
        ctx.lineTo(x - side * 0.08, y);
      }
      ctx.closePath();
    };
    trace();
    ink(ctx, vGrad(ctx, y0 - 0.3, y1 + 0.7, [[0, "#f6f7fd"], [1, "#c9cede"]]), "#4a4d66");
    ctx.save();
    trace();
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i <= tufts; i += 1) {
      const [x, y] = edge(i / tufts, i % 2 === 0 ? 0.22 : 0.08);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(x1, y1 + 2);
    ctx.lineTo(x0, y1 + 2);
    ctx.closePath();
    shadeFill(ctx);
    ctx.restore();
  }
};

const drawCape = (ctx: Ctx2D, sk: Skeleton, sway: number) => {
  const b = sk.build;
  ctx.beginPath();
  ctx.moveTo(-b.shoulderW - 0.3, b.shoulderY);
  ctx.bezierCurveTo(-b.shoulderW - 1.3 + sway, 5, -2.6 + sway * 2, 9, -2.3 + sway * 2, b.floorY - 0.6);
  ctx.lineTo(2.3 + sway * 2, b.floorY - 0.6);
  ctx.bezierCurveTo(2.6 + sway * 2, 9, b.shoulderW + 1.3 + sway, 5, b.shoulderW + 0.3, b.shoulderY);
  ctx.closePath();
  outline(ctx, vGrad(ctx, b.shoulderY, b.floorY, [[0, "#3a0d1c"], [1, "#16060d"]]), "#05040a");
};

// ---------------------------------------------------------------- accessories

const drawAccessories = (ctx: Ctx2D, look: Look, sk: Skeleton) => {
  if (look.extras.includes("crown")) {
    ctx.save();
    ctx.translate(-0.2, -1.36);
    ctx.rotate(-0.2);
    ctx.beginPath();
    ctx.moveTo(-0.36, 0.12);
    ctx.lineTo(-0.4, -0.3);
    ctx.lineTo(-0.2, -0.08);
    ctx.lineTo(0, -0.42);
    ctx.lineTo(0.2, -0.08);
    ctx.lineTo(0.4, -0.3);
    ctx.lineTo(0.36, 0.12);
    ctx.closePath();
    ink(ctx, vGrad(ctx, -0.42, 0.12, [[0, "#fff3b0"], [1, "#e0a92e"]]), "#8c661a");
    ctx.fillStyle = "#e0263c";
    ctx.beginPath();
    ctx.arc(0, -0.05, 0.07, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (look.extras.includes("tiara")) {
    ctx.save();
    ctx.translate(0.2, 0);
    ctx.beginPath();
    ctx.moveTo(-0.62, -0.84);
    ctx.quadraticCurveTo(-0.25, -1.04, -0.12, -1.06);
    ctx.lineTo(0.02, -1.36);
    ctx.lineTo(0.14, -1.05);
    ctx.quadraticCurveTo(0.3, -1.0, 0.6, -0.8);
    ctx.quadraticCurveTo(0, -1.08, -0.62, -0.84);
    ctx.closePath();
    ink(ctx, look.trim, "#8c661a");
    ctx.fillStyle = look.eye;
    ctx.beginPath();
    ctx.arc(0.02, -1.1, 0.07, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (look.extras.includes("bow")) {
    ctx.save();
    ctx.translate(-0.82, -0.98);
    ctx.rotate(-0.55);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 0.3, -0.5, side * 0.85, -0.36, side * 0.7, 0.02);
      ctx.bezierCurveTo(side * 0.85, 0.3, side * 0.3, 0.3, 0, 0);
      ink(ctx, look.trim, look.hairLine);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 0.14, 0, TAU);
    ink(ctx, look.trim, look.hairLine);
    ctx.restore();
  }
  if (look.extras.includes("choker")) {
    ctx.fillStyle = "#1c0a14";
    ctx.beginPath();
    ctx.moveTo(-0.36, 1.42);
    ctx.quadraticCurveTo(0.1, 1.56, 0.42, 1.44);
    ctx.lineTo(0.43, 1.6);
    ctx.quadraticCurveTo(0.1, 1.72, -0.38, 1.58);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.12, 1.52);
    ctx.lineTo(0.22, 1.66);
    ctx.lineTo(0.12, 1.84);
    ctx.lineTo(0.02, 1.66);
    ctx.closePath();
    ink(ctx, look.eye, look.trim);
  }
  if (look.extras.includes("fur")) {
    drawFur(ctx, sk);
  }
};

/** Hard shadows over the costume: the head's cast shadow and the unlit side. */
const shadeBody = (ctx: Ctx2D, look: Look, sk: Skeleton) => {
  const b = sk.build;
  const sy = b.shoulderY;
  ctx.save();
  torsoPath(ctx, sk, sy - 0.42);
  ctx.clip();
  // cast by the jaw, falling toward the near shoulder
  ctx.beginPath();
  ctx.moveTo(-0.5, sy - 0.6);
  ctx.bezierCurveTo(-0.66, sy + 0.1, -0.2, sy + 0.36, 0.2, sy + 0.2);
  ctx.quadraticCurveTo(0.5, sy + 0.06, 0.5, sy - 0.6);
  ctx.closePath();
  shadeFill(ctx);
  // the side of the ribcage that turns away
  ctx.beginPath();
  ctx.moveTo(-b.shoulderW - 1, sy - 1);
  ctx.lineTo(-b.shoulderW * 0.72, sy - 1);
  ctx.bezierCurveTo(-b.shoulderW * 0.5, sy + 1.2, -b.waistW * 0.75, b.waistY - 0.8, -b.waistW * 0.5, b.waistY);
  if (look.outfit === "gown" || look.outfit === "dress") {
    ctx.lineTo(-b.shoulderW - 1, b.waistY);
  } else {
    ctx.quadraticCurveTo(-b.hipW * 0.6, b.waistY + 0.6, -b.hipW * 0.45, b.hipY + 0.5);
    ctx.lineTo(-b.shoulderW - 1, b.hipY + 0.5);
  }
  ctx.closePath();
  shadeFill(ctx);
  if (!look.male) {
    // under the bust
    const y = sy + 1.5;
    ctx.beginPath();
    ctx.moveTo(-b.waistW * 0.9, y - 0.1);
    ctx.quadraticCurveTo(-0.25, y + 0.3, TURN + 0.05, y + 0.12);
    ctx.quadraticCurveTo(0.5, y + 0.3, b.waistW * 0.95, y - 0.12);
    ctx.quadraticCurveTo(0.45, y + 0.5, TURN, y + 0.34);
    ctx.quadraticCurveTo(-0.3, y + 0.52, -b.waistW * 0.9, y - 0.1);
    ctx.closePath();
    shadeFill(ctx);
  }
  // pulls in the cloth at the waist
  ctx.strokeStyle = look.outfit === "coat" ? "#05040a" : look.skinLine;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = LINE * 0.9;
  ctx.beginPath();
  ctx.moveTo(-b.waistW * 0.98, b.waistY - 0.28);
  ctx.quadraticCurveTo(-b.waistW * 0.5, b.waistY - 0.4, -b.waistW * 0.2, b.waistY - 0.7);
  ctx.moveTo(b.waistW * 0.98, b.waistY - 0.3);
  ctx.quadraticCurveTo(b.waistW * 0.6, b.waistY - 0.42, b.waistW * 0.35, b.waistY - 0.62);
  ctx.stroke();
  ctx.restore();
};

// ---------------------------------------------------------------- entry

/**
 * Draw one character. The context must already carry the camera transform;
 * this adds the figure's own position, head-radius scale and facing.
 */
export const drawCharacter = (
  ctx: Ctx2D,
  place: Placement,
  look: Look,
  state: CharState
) => {
  const facing = place.turn < 0 ? -1 : 1;
  const sk = skeleton({ ...place, turn: 1 }, look.male ? MALE : FEMALE);
  const sway = noise(state.time * 0.7, hash(state.seed) * 100) * 0.07;
  const breathe = Math.sin(state.time * 1.9 + hash(state.seed) * 6) * 0.012;
  const nod = state.talking ? Math.sin(state.time * 6.5) * 0.012 : 0;
  const tilt = (state.spec.tilt ?? 0) + nod;
  const pointing = place.subject.pose === "point";
  const arms = [sk.left, sk.right];

  ctx.save();
  ctx.translate(place.x, place.y + sk.drop * place.u);
  ctx.scale(place.u * facing, place.u);
  ctx.rotate(Math.abs(sk.lean));
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (look.extras.includes("fur")) {
    drawCape(ctx, sk, sway);
  }
  ctx.save();
  ctx.translate(0, 1.0);
  ctx.rotate(tilt);
  ctx.translate(0, -1.0);
  drawBackHair(ctx, look, sway);
  ctx.restore();

  ctx.save();
  ctx.translate(0.05, breathe * 4);
  for (const arm of arms) {
    if (!arm.raised) {
      drawArm(ctx, look, arm, sk, pointing && arm === sk.right);
    }
  }
  drawOutfit(ctx, look, sk, sway);
  shadeBody(ctx, look, sk);
  ctx.restore();

  ctx.save();
  ctx.translate(0, 1.0);
  ctx.rotate(tilt);
  ctx.translate(0, -1.0);
  if (look.sides === "drills") {
    drawDrill(ctx, look, 0.98, 0.75, 1, sway);
  }
  drawFace(ctx, look, state, sway);
  drawHairFront(ctx, look, sway);
  if (look.sides === "drills") {
    drawDrill(ctx, look, -0.98, 0.7, -1, sway);
  }
  drawAccessories(ctx, look, sk);
  drawEmotes(ctx, state.spec, state.time);
  ctx.restore();
  for (const arm of arms) {
    if (arm.raised) {
      drawArm(ctx, look, arm, sk, false);
    }
  }
  ctx.restore();
};
