import { hash, TAU } from "../engine/util";
import type { ExprSpec } from "../engine/vocab";
import type { CharState, Look } from "./looks";
import {
  type EyePaint,
  type HairPaint,
  paintHead,
  rgb,
  UV_CAP,
  UV_COIL,
  UV_INSIDE,
} from "./paint";

type Ctx2D = CanvasRenderingContext2D;

/**
 * Heads are drawn in a canonical three-quarter view facing screen-right, in
 * head-radius units with the skull centred near the origin. Vector paths
 * mark out the regions, the painter in paint.ts colours them pixel by pixel,
 * and the result is cached as a sprite per character, expression and size.
 */

export const LINE = 0.02;
const DARK = "#33232c";

export const ink = (ctx: Ctx2D, fill: string | CanvasGradient, stroke: string, width = LINE) => {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
};

export const vGrad = (ctx: Ctx2D, y0: number, y1: number, stops: [number, string][]) => {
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

/** Where the highlight ring sits on the head at a given x. */
const crownRing = (x: number) => -0.5 + (x + 0.05) * (x + 0.05) * 0.14;

type Piece =
  | { kind: "lock"; g: LockGeo; id: number; fade: boolean }
  | {
      kind: "coil";
      x: number;
      y: number;
      rot: number;
      w: number;
      h: number;
      id: number;
      round: boolean;
    }
  | { kind: "cap" }
  | { kind: "inside" };

const lockPieces = (list: Lock[], fade: boolean, from: number, widen = 1): Piece[] =>
  list.map((lock, i) => ({
    kind: "lock",
    g: lockGeo({ ...lock, w: lock.w * widen }, 0),
    id: 10 + (((from + i) * 37) % 180),
    fade,
  }));

/** A ringlet: stacked, slanted coils that narrow toward the tip. */
const drillPieces = (x: number, top: number, side: number): Piece[] => {
  const turns = 7;
  const ty = top + turns * 0.43 - 0.5;
  const tx = x + side * 0.12;
  const out = lockPieces([L(tx, ty, tx + side * 0.1, ty + 0.55, 0.26, 0)], false, 3);
  for (let i = turns - 1; i >= 0; i -= 1) {
    const k = i / (turns - 1);
    out.push({
      kind: "coil",
      x: x + side * k * 0.1,
      y: top + i * 0.43 - k * k * 0.25,
      rot: -0.34,
      w: 0.37 - k * 0.2,
      h: 0.27 - k * 0.09,
      id: UV_COIL + i,
      round: false,
    });
  }
  return out;
};

/** Path of a coil in its own frame; the caller has already moved there. */
const coilLocal = (ctx: Ctx2D, w: number, h: number, round: boolean) => {
  ctx.beginPath();
  if (round) {
    ctx.ellipse(0, 0, w, h, 0, 0, TAU);
    return;
  }
  ctx.moveTo(-w, -h * 0.25);
  ctx.bezierCurveTo(-w * 0.6, -h * 1.15, w * 0.6, -h * 0.95, w, h * 0.1);
  ctx.bezierCurveTo(w * 0.9, h * 1.35, -w * 0.5, h * 1.7, -w, -h * 0.25);
  ctx.closePath();
};

const piecePath = (ctx: Ctx2D, p: Piece) => {
  if (p.kind === "lock") {
    lockPath(ctx, p.g);
  } else if (p.kind === "cap") {
    capPath(ctx);
  } else if (p.kind === "inside") {
    ctx.beginPath();
    ctx.ellipse(-0.16, -0.2, 1.05, 1.08, 0, 0, TAU);
  } else {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    coilLocal(ctx, p.w, p.h, p.round);
    ctx.restore();
  }
};

const erase = (ctx: Ctx2D) => {
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
};

/**
 * Write the hair's coordinates instead of its colour: red runs root to tip,
 * green runs across each clump and blue names the clump. The painter reads
 * these back to shade along the flow of the hair.
 */
const rasterUV = (ctx: Ctx2D, pieces: Piece[]) => {
  for (const p of pieces) {
    piecePath(ctx, p);
    erase(ctx);
    if (p.kind === "cap" || p.kind === "inside") {
      ctx.fillStyle = `rgb(0,128,${p.kind === "cap" ? UV_CAP : UV_INSIDE})`;
      ctx.fill();
    } else if (p.kind === "lock") {
      const { g, id } = p;
      const grad = (s: number) => {
        const gr = ctx.createLinearGradient(g.rx, g.ry, g.tx, g.ty);
        gr.addColorStop(0, `rgb(0,${s},${id})`);
        gr.addColorStop(1, `rgb(255,${s},${id})`);
        return gr;
      };
      ctx.fillStyle = grad(128);
      ctx.fill();
      ctx.save();
      ctx.clip();
      const strands = 28;
      ctx.lineWidth = ((g.hw * 2) / strands) * 3;
      for (let i = 0; i < strands; i += 1) {
        const s = (i + 0.5) / strands;
        ctx.strokeStyle = grad(Math.round(s * 255));
        ctx.beginPath();
        lockEdge(ctx, g, s * 2 - 1, true);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      coilLocal(ctx, p.w, p.h, p.round);
      ctx.globalCompositeOperation = "lighter";
      const down = ctx.createLinearGradient(0, -p.h * 1.2, 0, p.h * 1.7);
      down.addColorStop(0, "#000000");
      down.addColorStop(1, "#ff0000");
      ctx.fillStyle = down;
      ctx.fill();
      const across = ctx.createLinearGradient(p.w, 0, -p.w, 0);
      across.addColorStop(0, "#000000");
      across.addColorStop(1, "#00ff00");
      ctx.fillStyle = across;
      ctx.fill();
      ctx.fillStyle = `rgb(0,0,${p.id})`;
      ctx.fill();
      ctx.restore();
      ctx.globalCompositeOperation = "source-over";
    }
  }
};

/** The hard shadow each clump throws on the ones beneath it. */
const rasterShadow = (ctx: Ctx2D, pieces: Piece[], color: string) => {
  for (const p of pieces) {
    if (p.kind === "lock" || p.kind === "coil") {
      ctx.save();
      ctx.translate(-0.03, 0.07);
      piecePath(ctx, p);
      ctx.fillStyle = p.kind === "lock" && p.fade ? rootFade(ctx, p.g, color) : color;
      ctx.globalAlpha = 0.42;
      ctx.fill();
      ctx.restore();
    }
    piecePath(ctx, p);
    erase(ctx);
  }
};

/** Line art for the hair; each clump hides the lines of those beneath it. */
const rasterInk = (ctx: Ctx2D, look: Look, pieces: Piece[]) => {
  ctx.lineWidth = LINE * 0.9;
  for (const p of pieces) {
    piecePath(ctx, p);
    erase(ctx);
    if (p.kind === "lock") {
      ctx.strokeStyle = p.fade ? rootFade(ctx, p.g, look.hairLine) : look.hairLine;
      ctx.beginPath();
      lockEdge(ctx, p.g, -1, true);
      ctx.stroke();
      ctx.beginPath();
      lockEdge(ctx, p.g, 1, true);
      ctx.stroke();
    } else {
      ctx.strokeStyle = look.hairLine;
      ctx.stroke();
    }
  }
};

// ---------------------------------------------------------------- face

type FaceGeo = {
  chinY: number;
  chinX: number;
  cheek: number;
  jawY: number;
  full: number;
  /** eye centre height, and the lid's reach above and below it */
  eyeY: number;
  eyeB: number;
  eyeC: number;
  nearA: number;
  farA: number;
  noseY: number;
  mouthY: number;
};

/**
 * Proportions. Girls get a round face with a short chin and large, low-set
 * eyes; men get a longer jaw and narrow eyes.
 */
export const faceGeo = (look: Look): FaceGeo => {
  if (look.male) {
    const chinY = 1.08 + look.age * 0.1;
    return {
      chinY,
      chinX: 0.34,
      cheek: 0.75 - look.age * 0.03,
      jawY: 0.58 + look.age * 0.06,
      full: 0.26 - look.age * 0.06,
      eyeY: 0.2,
      eyeB: 0.15,
      eyeC: 0.08,
      nearA: 0.27,
      farA: 0.17,
      noseY: 0.52 + look.age * 0.05,
      mouthY: chinY - 0.27,
    };
  }
  const chinY = 0.97 + look.age * 0.1;
  const eyeY = 0.3 - look.age * 0.05;
  const eyeC = 0.2 - look.age * 0.04;
  return {
    chinY,
    chinX: 0.3,
    cheek: 0.8,
    jawY: 0.5,
    full: 0.44 - look.age * 0.06,
    eyeY,
    eyeB: 0.34 - look.age * 0.07,
    eyeC,
    nearA: 0.31,
    farA: 0.2,
    noseY: eyeY + eyeC + 0.1,
    mouthY: chinY - 0.19,
  };
};

const facePath = (ctx: Ctx2D, f: FaceGeo) => {
  ctx.beginPath();
  ctx.moveTo(0.7, -0.62);
  ctx.bezierCurveTo(0.8, -0.45, 0.84, -0.2, 0.8, 0.02);
  ctx.quadraticCurveTo(0.75, 0.1, 0.76, 0.2);
  ctx.quadraticCurveTo(f.cheek + 0.04, 0.34, f.cheek - 0.05, 0.5);
  ctx.bezierCurveTo(
    f.cheek - 0.1 + f.full * 0.2,
    0.72 + f.full * 0.25,
    f.chinX + 0.19 + f.full * 0.3,
    f.chinY - 0.13 + f.full * 0.22,
    f.chinX + 0.05,
    f.chinY - 0.01
  );
  ctx.quadraticCurveTo(f.chinX - 0.01, f.chinY + 0.03, f.chinX - 0.08, f.chinY - 0.025);
  ctx.bezierCurveTo(f.chinX - 0.26, f.chinY - 0.06, -0.46, f.jawY + f.full, -0.57, f.jawY - 0.04);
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

type Eye = {
  x: number;
  y: number;
  /** +1 when the outer corner points along +x */
  side: number;
  g: EyeGeo;
  shut: boolean;
};

const eyesFor = (look: Look, spec: ExprSpec, blink: boolean): Eye[] => {
  const f = faceGeo(look);
  const open = spec.open * (blink ? 0.05 : 1);
  const shut = Boolean(spec.happyEyes) || open < 0.18;
  const b = f.eyeB * open;
  const c = f.eyeC * open;
  return [
    { x: NEAR_EYE.x, y: f.eyeY, side: -1, g: { a: f.nearA, b, c }, shut },
    { x: FAR_EYE.x, y: f.eyeY, side: 1, g: { a: f.farA, b, c }, shut },
  ];
};

/** Lashes, lower lid and crease: the drawn lines around a painted eye. */
const drawLashes = (ctx: Ctx2D, look: Look, spec: ExprSpec, eye: Eye) => {
  const lash = look.male ? look.hairLine : DARK;
  const { g } = eye;
  ctx.save();
  ctx.translate(eye.x, eye.y);
  ctx.scale(eye.side, 1);
  ctx.strokeStyle = lash;
  ctx.lineCap = "round";
  if (eye.shut) {
    ctx.beginPath();
    if (spec.happyEyes) {
      ctx.moveTo(-g.a, 0.1);
      ctx.quadraticCurveTo(0, -0.26, g.a, 0.1);
    } else {
      ctx.moveTo(-g.a, 0.04);
      ctx.quadraticCurveTo(0, 0.14, g.a, 0.02);
    }
    ctx.lineWidth = 0.07;
    ctx.stroke();
    ctx.restore();
    return;
  }
  // upper lash: a tapered blade, heaviest at the outer corner
  const thick = look.male ? 0.055 : 0.085;
  ctx.beginPath();
  ctx.moveTo(-g.a - 0.03, 0.1);
  ctx.bezierCurveTo(-g.a * 0.7, -g.b * 1.05, g.a * 0.45, -g.b * 1.2, g.a, -g.b * 0.25);
  if (look.male) {
    ctx.lineTo(g.a + 0.09, -g.b * 0.35);
  } else {
    ctx.lineTo(g.a + 0.11, -g.b * 0.72);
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
  ctx.lineWidth = 0.02;
  ctx.beginPath();
  ctx.moveTo(g.a * 0.94, g.c * 0.2);
  ctx.quadraticCurveTo(g.a * 0.6, g.c * 1.0, -g.a * 0.1, g.c * 1.08);
  if (!look.male) {
    // little lash ticks at the outer corner
    for (const [k, len] of [
      [0.9, 0.05],
      [0.74, 0.035],
    ] as const) {
      ctx.moveTo(g.a * k, g.c * (1.25 - k));
      ctx.lineTo(g.a * k + len, g.c * (1.25 - k) + len * 0.7);
    }
  }
  ctx.stroke();
  // fold above the lid
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = look.skinLine;
  ctx.lineWidth = 0.02;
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
  const f = faceGeo(look);
  const y = f.eyeY - f.eyeB - (look.male ? 0.1 : 0.15) - spec.browUp * 0.18;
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

export const drawMouth = (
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

export const drawTears = (ctx: Ctx2D, x: number, time: number, phase: number) => {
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

export const drawEmotes = (ctx: Ctx2D, spec: ExprSpec, time: number) => {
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

export const NEAR_EYE = { x: -0.1, y: 0.22 };
export const FAR_EYE = { x: 0.52, y: 0.2 };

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

const drawEyeLines = (ctx: Ctx2D, look: Look, spec: ExprSpec, eyes: Eye[]) => {
  for (const eye of [...eyes].reverse()) {
    drawLashes(ctx, look, spec, eye);
    drawBrow(ctx, look, spec, eye.x, eye.g.a, eye.side);
  }
};

/** Everything on the face that is a drawn line rather than painted tone. */
const drawFeatures = (ctx: Ctx2D, look: Look, spec: ExprSpec, eyes: Eye[]) => {
  const f = faceGeo(look);
  ctx.strokeStyle = look.skinLine;
  ctx.lineWidth = LINE * 0.9;
  ctx.beginPath();
  ctx.ellipse(-0.64, 0.2, 0.15, 0.25, -0.15, Math.PI * 0.45, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.7, 0.08);
  ctx.quadraticCurveTo(-0.6, 0.18, -0.66, 0.32);
  ctx.stroke();
  facePath(ctx, f);
  ctx.stroke();
  // glasses and eye bags were laid out around the old eye line
  const eyeShift = f.eyeY - 0.22;
  ctx.save();
  ctx.translate(0, eyeShift);
  if (look.extras.includes("eyebags")) {
    ctx.strokeStyle = "rgba(110,80,140,0.65)";
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.arc(NEAR_EYE.x, 0.24, 0.3, Math.PI * 0.25, Math.PI * 0.75);
    ctx.moveTo(FAR_EYE.x + 0.14, 0.45);
    ctx.arc(FAR_EYE.x, 0.24, 0.2, Math.PI * 0.25, Math.PI * 0.75);
    ctx.stroke();
  }
  ctx.restore();
  if (spec.blush) {
    ctx.strokeStyle = `rgba(226,70,100,${0.7 * spec.blush})`;
    ctx.lineWidth = 0.02;
    const by = f.eyeY + f.eyeC + 0.08 - 0.5;
    for (const [bx, r] of [
      [-0.1, 0.3],
      [0.6, 0.2],
    ] as const) {
      for (const dx of [-0.09, 0, 0.09]) {
        ctx.beginPath();
        ctx.moveTo(bx + dx * (r / 0.3) + 0.04, 0.5 + by);
        ctx.lineTo(bx + dx * (r / 0.3) - 0.04, 0.62 + by);
        ctx.stroke();
      }
    }
  }
  drawEyeLines(ctx, look, spec, eyes);
  // nose: barely a tick on the girls, a short stroke on the men
  const ny = f.noseY;
  ctx.strokeStyle = look.skinLine;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (look.male) {
    ctx.moveTo(0.44, ny);
    ctx.lineTo(0.48, ny + 0.07);
    ctx.lineWidth = 0.024;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.4, ny + 0.1);
    ctx.quadraticCurveTo(0.44, ny + 0.12, 0.47, ny + 0.09);
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 0.016;
  } else {
    ctx.moveTo(0.42, ny);
    ctx.lineTo(0.44, ny + 0.03);
    ctx.lineWidth = 0.022;
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (look.extras.includes("glasses")) {
    ctx.translate(0, eyeShift);
    drawGlasses(ctx);
  }
};

// ---------------------------------------------------------------- sprites

type Box = { x0: number; y0: number; x1: number; y1: number };
type Layer = { canvas: HTMLCanvasElement; ctx: Ctx2D };
type Sprite = { canvas: HTMLCanvasElement; box: Box; ppu: number };

const makeLayer = (box: Box, ppu: number): Layer => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((box.x1 - box.x0) * ppu);
  canvas.height = Math.ceil((box.y1 - box.y0) * ppu);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("2D canvas is not available");
  }
  ctx.setTransform(ppu, 0, 0, ppu, -box.x0 * ppu, -box.y0 * ppu);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  return { canvas, ctx };
};

const pixels = (layer: Layer) =>
  layer.ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height).data;

/** Composite one same-sized layer onto another, pixel for pixel. */
const stamp = (
  onto: Layer,
  from: Layer,
  op: GlobalCompositeOperation = "source-over",
  alpha = 1
) => {
  onto.ctx.save();
  onto.ctx.setTransform(1, 0, 0, 1, 0, 0);
  onto.ctx.globalCompositeOperation = op;
  onto.ctx.globalAlpha = alpha;
  onto.ctx.drawImage(from.canvas, 0, 0);
  onto.ctx.restore();
};

const toneOf = (look: Look) => ({
  base: rgb(look.hair),
  shade: rgb(look.hairShade),
  light: rgb(look.hairLight),
});

/** UV, clump shadows and line art for one set of hair pieces. */
const hairLayers = (look: Look, pieces: Piece[], box: Box, ppu: number) => {
  const uv = makeLayer(box, ppu);
  rasterUV(uv.ctx, pieces);
  const shadow = makeLayer(box, ppu);
  rasterShadow(shadow.ctx, pieces, look.hairLine);
  stamp(shadow, uv, "destination-in");
  const line = makeLayer(box, ppu);
  rasterInk(line.ctx, look, pieces);
  return { uv, shadow, line };
};

const paintBack = (look: Look, ppu: number): Sprite => {
  const long = look.back === "long";
  const box: Box = { x0: -2.3, y0: -1.8, x1: 2.3, y1: long ? 7.1 : 2.4 };
  const pieces: Piece[] = [];
  if (look.back === "bun") {
    pieces.push({
      kind: "coil",
      x: -0.82,
      y: -1.02,
      rot: -0.4,
      w: 0.56,
      h: 0.5,
      id: UV_COIL + 20,
      round: true,
    });
  }
  pieces.push({ kind: "inside" }, ...lockPieces(BACK[look.back], true, 60));
  const { uv, shadow, line } = hairLayers(look, pieces, box, ppu);
  const reach = long ? 3.3 : 1.2;
  const hair: HairPaint = {
    tone: toneOf(look),
    ring: long ? (x) => 3.0 + x * x * 0.12 : () => 99,
    rooted: false,
    depth: (x, y) => {
      const e = ((x - 0.05) / 1.2) ** 2 + ((y - 1.6) / reach) ** 2;
      return 0.18 + (e < 1.2 ? 0.6 * (1 - Math.min(1, Math.max(0, (e - 0.5) / 0.7))) : 0);
    },
  };
  const out = makeLayer(box, ppu);
  out.ctx.putImageData(
    paintHead({
      w: out.canvas.width,
      h: out.canvas.height,
      ppu,
      x0: box.x0,
      y0: box.y0,
      uv: pixels(uv),
      hair,
      eyes: [],
    }),
    0,
    0
  );
  stamp(out, shadow);
  stamp(out, line);
  return { canvas: out.canvas, box, ppu };
};

const paintFront = (look: Look, spec: ExprSpec, blink: boolean, ppu: number): Sprite => {
  const drills = look.sides === "drills";
  const box: Box = { x0: -1.8, y0: -1.95, x1: 1.8, y1: drills ? 4.15 : 1.75 };
  const style = HAIR[look.bangs];
  const f = faceGeo(look);
  const eyes = eyesFor(look, spec, blink);
  const fringe = lockPieces(style.fringe, true, 40, 1.18);
  const pieces: Piece[] = [
    ...lockPieces(style.spikes, false, 0),
    { kind: "cap" },
    ...(look.sides !== "none" || look.male ? lockPieces(style.frame, true, 20) : []),
    ...fringe,
    ...(drills ? drillPieces(-0.98, 0.7, -1) : []),
  ];
  const under = drills ? drillPieces(0.98, 0.75, 1) : [];

  // regions: red is skin, green the eye whites, blue the fringe's cast shadow
  const mask = makeLayer(box, ppu);
  const m = mask.ctx;
  m.globalCompositeOperation = "lighter";
  m.fillStyle = "#ff0000";
  m.beginPath();
  m.ellipse(-0.64, 0.2, 0.15, 0.25, -0.15, 0, TAU);
  m.fill();
  facePath(m, f);
  m.fill();
  m.fillStyle = "#00ff00";
  for (const eye of eyes) {
    if (!eye.shut) {
      m.save();
      m.translate(eye.x, eye.y);
      m.scale(eye.side, 1);
      lidPath(m, eye.g);
      m.fill();
      m.restore();
    }
  }
  m.save();
  facePath(m, f);
  m.clip();
  m.fillStyle = "#0000ff";
  m.fillRect(-1, -1.2, 2, 0.85);
  m.translate(-0.04, 0.1);
  for (const p of fringe) {
    piecePath(m, p);
    m.fill();
  }
  m.restore();

  const front = hairLayers(look, pieces, box, ppu);
  const back = under.length > 0 ? hairLayers(look, under, box, ppu) : null;

  const blush = Math.min(1, (look.male ? 0.06 : 0.5) + (spec.blush ?? 0) * 0.6);
  const paintedEyes: EyePaint[] = eyes.map((eye) => ({
    x: eye.x,
    y: eye.y,
    side: eye.side,
    b: eye.g.b,
    rx: eye.g.a * (look.male ? 0.6 : 0.74) * spec.iris,
    ry: Math.max(look.male ? 0.14 : 0.2, (eye.g.b + eye.g.c) * (look.male ? 0.62 : 0.54)) * spec.iris,
    iy: (eye.g.c - eye.g.b) * 0.3,
    blank: Boolean(spec.blank),
    sparkle: Boolean(spec.sparkle) || !look.male,
  }));
  const out = makeLayer(box, ppu);
  out.ctx.putImageData(
    paintHead({
      w: out.canvas.width,
      h: out.canvas.height,
      ppu,
      x0: box.x0,
      y0: box.y0,
      mask: pixels(mask),
      uv: pixels(front.uv),
      under: back ? pixels(back.uv) : undefined,
      hair: {
        tone: toneOf(look),
        ring: crownRing,
        rooted: true,
        depth: (x, y) => {
          const e = ((x + 1.06) / 0.56) ** 2 + ((y + 0.1) / 1.3) ** 2;
          return e < 1.6 ? 0.7 * (1 - Math.min(1, Math.max(0, (e - 0.2) / 1.4))) ** 2 : 0;
        },
      },
      underHair: { tone: toneOf(look), ring: () => 99, rooted: false, depth: () => 0.28 },
      skin: {
        base: rgb(look.skin),
        shade: rgb(look.skinShade),
        blush,
        lips: look.male ? 0.25 : 0.75,
        gloom: spec.shade ?? 0,
        mouth: [0.3, f.mouthY],
        cheeks: [
          [-0.12, f.eyeY + f.eyeC + 0.14, 0.28],
          [0.6, f.eyeY + f.eyeC + 0.12, 0.19],
        ],
      },
      eyeTone: { base: rgb(look.eye), dark: rgb(look.eyeDark), light: rgb(look.eyeLight) },
      eyes: paintedEyes,
    }),
    0,
    0
  );
  if (back) {
    // the far ringlet hangs behind the cheek
    stamp(back.shadow, mask, "destination-out");
    stamp(back.line, mask, "destination-out");
    stamp(back.line, front.uv, "destination-out");
    stamp(out, back.shadow);
    stamp(out, back.line);
  }
  const features = makeLayer(box, ppu);
  drawFeatures(features.ctx, look, spec, eyes);
  stamp(features, front.uv, "destination-out");
  // brows show faintly through the fringe
  features.ctx.globalAlpha = 0.5;
  for (const eye of eyes) {
    drawBrow(features.ctx, look, spec, eye.x, eye.g.a, eye.side);
  }
  stamp(out, features);
  stamp(out, front.shadow);
  stamp(out, front.line);
  return { canvas: out.canvas, box, ppu };
};

const CACHE = new Map<string, Sprite>();
const BUDGET = 48_000_000;
let cachedPixels = 0;

const cached = (key: string, make: () => Sprite) => {
  const hit = CACHE.get(key);
  if (hit) {
    CACHE.delete(key);
    CACHE.set(key, hit);
    return hit;
  }
  const sprite = make();
  CACHE.set(key, sprite);
  cachedPixels += sprite.canvas.width * sprite.canvas.height;
  for (const [old, s] of CACHE) {
    if (cachedPixels <= BUDGET || old === key) {
      break;
    }
    CACHE.delete(old);
    cachedPixels -= s.canvas.width * s.canvas.height;
  }
  return sprite;
};

const TIERS = [40, 80, 140, 220, 340, 520];

/** Sprite resolution, in pixels per head unit, for an on-screen scale. */
const tierFor = (scale: number, cap: number) => {
  const tier = TIERS.find((t) => t >= scale * 0.92) ?? cap;
  return Math.min(cap, tier);
};

const place = (ctx: Ctx2D, s: Sprite) => {
  ctx.drawImage(s.canvas, s.box.x0, s.box.y0, s.canvas.width / s.ppu, s.canvas.height / s.ppu);
};

/** Pixels per head unit under the context's current transform. */
export const unitScale = (ctx: Ctx2D) => {
  const m = ctx.getTransform();
  return Math.hypot(m.a, m.b);
};

export const drawBackHead = (ctx: Ctx2D, look: Look, who: string, scale: number) => {
  const ppu = tierFor(scale, 300);
  place(
    ctx,
    cached(`back|${who}|${look.hair}|${ppu}`, () => paintBack(look, ppu))
  );
};

export type FrontHead = { expr: string; spec: ExprSpec; blink: boolean };

export const drawFrontHead = (
  ctx: Ctx2D,
  look: Look,
  who: string,
  face: FrontHead,
  scale: number
) => {
  const ppu = tierFor(scale, 520);
  place(
    ctx,
    cached(`front|${who}|${look.hair}|${face.expr}|${face.blink ? 1 : 0}|${ppu}`, () =>
      paintFront(look, face.spec, face.blink, ppu)
    )
  );
};
