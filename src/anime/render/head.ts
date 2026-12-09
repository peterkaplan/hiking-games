import { hash, TAU } from "../engine/util";
import type { ExprSpec } from "../engine/vocab";
import type { CharState, Look } from "./looks";
import { KEY, lum, mixColor, pathOf, solidInk } from "./cel";
import { brush, flat, ink, type P, pen, smooth, spline, trace, vGrad } from "./pen";
import { BORROWED, type Clump, SHEETS, type Sheet, type SheetEye } from "./sheets";

type Ctx2D = CanvasRenderingContext2D;

/**
 * The head, drawn the way a cel is made: construction, pen line, flat
 * colour, one hard shadow tone, highlights.
 *
 * Coordinates here are "face units": the origin is on the eye line at the
 * middle of the face, the face is 1.6 wide and y runs down. The view is a
 * gentle three-quarter turn toward screen-right; facing left is a mirror.
 * Proportions were measured off anime key frames, not guessed.
 */

/** Face units to the rig's head-radius units. */
export const FACE_SCALE = 0.78;
/** A man's face is traced at its true width, then seated inside the hair at this scale and offset. */
const SEAT = 0.94;
const SEAT_X = -0.04;
const EYE_UP = 1.1;
export const EYE_LINE = 0.1;

const LASH = "#4a2f38";

type EyeDef = { x: number; y: number; a: number; h: number };

type FaceDef = {
  near: EyeDef;
  far: EyeDef;
  /** cheek, jaw and chin, far temple round to near temple */
  contour: P[];
  nose: P;
  mouth: P;
  browY: number;
  neck: [number, number];
  /** traced outline of the near ear, lobe round to the top */
  ear?: P[];
  /** traced brows, inner end to outer end */
  brows?: { near: P[]; far: P[] };
};

const GIRL: FaceDef = {
  near: { x: -0.3, y: 0, a: 0.25, h: 0.27 },
  far: { x: 0.59, y: 0, a: 0.16, h: 0.26 },
  contour: [
    [0.8, -0.62],
    [0.84, 0.0],
    [0.835, 0.34],
    [0.78, 0.6],
    [0.65, 0.81],
    [0.46, 0.97],
    [0.29, 1.065],
    [0.14, 1.095],
    [-0.01, 1.06],
    [-0.2, 0.97],
    [-0.41, 0.83],
    [-0.58, 0.63],
    [-0.69, 0.36],
    [-0.74, -0.4],
  ],
  nose: [0.3, 0.38],
  mouth: [0.17, 0.69],
  browY: -0.42,
  neck: [-0.5, 0.13],
};

const BOY: FaceDef = {
  near: { x: -0.4, y: 0, a: 0.235, h: 0.155 },
  far: { x: 0.55, y: 0.01, a: 0.18, h: 0.148 },
  // traced by hand on the lightbox from a turned face, far side to near side
  contour: [
    [0.95, -0.5],
    [0.965, 0.016],
    [0.914, 0.313],
    [0.846, 0.575],
    [0.748, 0.799],
    [0.625, 0.969],
    [0.505, 1.109],
    [0.347, 1.253],
    [0.236, 1.345],
    [0.178, 1.361],
    [0.144, 1.365],
    [0.089, 1.35],
    [0.007, 1.31],
    [-0.107, 1.237],
    [-0.234, 1.13],
    [-0.379, 1.015],
    [-0.501, 0.879],
    [-0.593, 0.76],
    [-0.656, 0.634],
    [-0.692, 0.522],
    [-0.767, 0.281],
    [-0.852, -0.008],
    [-0.86, -0.4],
  ],
  nose: [0.165, 0.545],
  mouth: [0.12, 0.845],
  browY: -0.2,
  // the traced neck, in the seated face's units
  neck: [-0.66, 0.53],
  ear: [[-0.701, 0.555], [-0.751, 0.615], [-0.792, 0.633], [-0.897, 0.44], [-0.899, 0.356], [-0.948, 0.046], [-0.923, 0.013], [-0.856, 0.017]],
  brows: {
    near: [[-0.084, -0.142], [-0.44, -0.225], [-0.565, -0.235], [-0.637, -0.241]],
    far: [[0.343, -0.123], [0.84, -0.252]],
  },
};

/** The same skull, drawn shorter and softer below the eyes. */
const soften = (f: FaceDef, k: number): FaceDef => {
  const sy = (p: P): P => [p[0], p[1] > 0 ? p[1] * k : p[1]];
  return {
    ...f,
    contour: f.contour.map(sy),
    nose: sy(f.nose),
    mouth: sy(f.mouth),
    ear: f.ear?.map(sy),
  };
};

/** Fill out the jaw between the cheekbone and the chin, so it turns instead of running straight. */
const fuller = (f: FaceDef, k: number): FaceDef => {
  const low = Math.max(...f.contour.map((p) => p[1]));
  const mid = f.contour.find((p) => p[1] === low)?.[0] ?? 0;
  return {
    ...f,
    contour: f.contour.map(([x, y]): P => {
      const t = Math.min(1, Math.max(0, (y - 0.2) / (low - 0.2)));
      // the chin itself is drawn a little blunter than it was traced
      const blunt = y > low - 0.12 ? low - 0.12 + (y - low + 0.12) * 0.55 : y;
      return [mid + (x - mid) * (1 + k * Math.sin(Math.PI * t) ** 0.8), blunt];
    }),
  };
};

// a grown man keeps the traced length; the prince is younger, with a shorter jaw
const MAN = fuller(soften(BOY, 0.9), 0.12);
const PRINCE = fuller(soften(BOY, 0.86), 0.14);

const faceOf = (look: Look) => {
  if (!look.male) {
    return GIRL;
  }
  return look.sheet === "prince" ? PRINCE : MAN;
};

/** Where the neck goes, in face units: its middle and half width, and the point of the chin above it. */
export type NeckSpot = { cx: number; half: number; chinX: number; chinY: number };

/** The neck's share of the face's width: a girl's slender, a boy's a little fuller, both well inside the jaw. */
const NECK_WIDTH = { girl: 0.45, boy: 0.48 };

export const neckOf = (look: Look): NeckSpot => {
  const f = faceOf(look);
  // a man's face is seated inside the hair, so its width and chin are the seated ones
  const seat = (p: P): P => (look.male ? [SEAT_X + p[0] * SEAT, p[1] * SEAT] : p);
  const face = f.contour.map(seat);
  const xs = face.map((p) => p[0]);
  const chin = face.reduce((a, p) => (p[1] > a[1] ? p : a));
  const width = Math.max(...xs) - Math.min(...xs);
  // the neck sits back under the turned jaw, a little toward the chin from where the traced one did,
  // so it stands inside the collar; at the width a key animator draws
  const x0 = f.neck[0] + (look.male ? 0.1 : 0);
  const x1 = f.neck[1] - (look.male ? 0.1 : 0);
  const traced = (x0 + x1) / 2;
  return {
    cx: traced + (chin[0] - traced) * 0.3,
    half: (width * (look.male ? NECK_WIDTH.boy : NECK_WIDTH.girl)) / 2,
    chinX: chin[0],
    chinY: chin[1],
  };
};

type NoseStyle = "bridge" | "hook" | "tick" | "sharp" | "wedge";
const NOSES: Record<string, NoseStyle> = { duke: "bridge", prince: "hook", heroine: "tick", villainess: "sharp" };

/**
 * A nose in a cel is a choice of what to leave out. Each character keeps one
 * recipe, so the faces read apart even at the same angle.
 */
const drawNose = (ctx: Ctx2D, look: Look, nx: number, ny: number) => {
  const style = NOSES[look.sheet ?? ""] ?? (look.male ? "hook" : "wedge");
  const line = look.skinLine;
  switch (style) {
    case "bridge": {
      // a long straight bridge, a sharp tip, and a flat shadow down its far side
      flat(ctx, smooth([[nx + 0.02, ny - 0.14], [nx + 0.06, ny - 0.02], [nx + 0.085, ny + 0.03], [nx + 0.02, ny + 0.05], [nx + 0.035, ny - 0.04]]), look.skinShade);
      brush(ctx, smooth([[nx + 0.012, ny - 0.11], [nx + 0.045, ny - 0.02], [nx + 0.06, ny + 0.012]]), { w: [0, 0.011, 0.014], color: line, alpha: 0.9 });
      brush(ctx, smooth([[nx + 0.06, ny + 0.012], [nx + 0.03, ny + 0.034], [nx - 0.015, ny + 0.03]]), { w: [0.014, 0.012, 0], color: line, alpha: 0.9 });
      break;
    }
    case "hook": {
      // only the tip: a short curve that turns back under itself
      flat(ctx, smooth([[nx + 0.02, ny - 0.1], [nx + 0.07, ny - 0.005], [nx + 0.05, ny + 0.04], [nx + 0.005, ny + 0.035]]), look.skinShade);
      brush(ctx, smooth([[nx + 0.005, ny - 0.11], [nx + 0.035, ny - 0.03], [nx + 0.04, ny + 0.005], [nx + 0.015, ny + 0.026], [nx - 0.02, ny + 0.022]]), { w: [0, 0.011, 0.013, 0.011, 0], color: line, alpha: 0.85 });
      break;
    }
    case "tick": {
      // the smallest nose: a dab of shadow and one short tick under it
      flat(ctx, spline([[nx + 0.0, ny - 0.045], [nx + 0.042, ny - 0.005], [nx + 0.03, ny + 0.03], [nx - 0.008, ny + 0.022]], true, 8), look.skinShade);
      brush(ctx, [[nx - 0.014, ny + 0.034], [nx + 0.008, ny + 0.04]], { w: [0, 0.011, 0], color: line, alpha: 0.7 });
      break;
    }
    case "sharp": {
      // a fine slanted stroke for the tip and a sliver of shadow: a proud nose
      flat(ctx, smooth([[nx + 0.01, ny - 0.1], [nx + 0.055, ny + 0.0], [nx + 0.035, ny + 0.035], [nx + 0.012, ny + 0.01]]), look.skinShade);
      brush(ctx, smooth([[nx - 0.004, ny - 0.085], [nx + 0.022, ny - 0.02], [nx + 0.03, ny + 0.016]]), { w: [0, 0.009, 0.012], color: line, alpha: 0.8 });
      brush(ctx, [[nx + 0.03, ny + 0.016], [nx + 0.004, ny + 0.03]], { w: [0.012, 0], color: line, alpha: 0.8 });
      break;
    }
    default: {
      const k = 0.7;
      flat(ctx, spline([[nx - 0.005 * k, ny - 0.1 * k], [nx + 0.075 * k, ny - 0.02 * k], [nx + 0.06 * k, ny + 0.06 * k], [nx - 0.02 * k, ny + 0.045 * k]], true, 8), look.skinShade);
      brush(ctx, [[nx - 0.018, ny + 0.05], [nx + 0.004, ny + 0.058]], { w: [0, 0.011, 0], color: line, alpha: 0.7 });
    }
  }
};

// ---------------------------------------------------------------- hair

/**
 * Hair is designed on a tall dome, then pressed down so the eyes sit a little
 * below the middle of the whole head, where this style puts them.
 */
const press = ([x, y]: P): P => [x, y < -0.6 ? -0.6 + (y + 0.6) * 0.8 : y];

/** A lock of hair: points down its middle, and how wide it gets. */
type Lock = { p: P[]; w: number; belly?: number; root?: number };

type LockGeo = { left: P[]; right: P[]; mid: P[] };

const lockGeo = (lock: Lock, sway: number): LockGeo => {
  const last = lock.p.length - 1;
  const top = lock.p[0]?.[1] ?? 0;
  const moved: P[] = lock.p.map(([x, y], i) => press([x + sway * (i / last) ** 2 * Math.max(0, y - top), y]));
  const mid = spline(moved, false, 9);
  const n = mid.length;
  const belly = lock.belly ?? 0.42;
  const root = lock.root ?? 0.45;
  const left: P[] = [];
  const right: P[] = [];
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1);
    const grow =
      t < belly
        ? root + (1 - root) * Math.sin((t / belly) * Math.PI * 0.5)
        : (1 - (t - belly) / (1 - belly)) ** 0.85;
    const a = mid[Math.max(0, i - 1)] ?? [0, 0];
    const b = mid[Math.min(n - 1, i + 1)] ?? [0, 0];
    const here = mid[i] ?? [0, 0];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const half = (lock.w / 2) * grow;
    left.push([here[0] + (dy / len) * half, here[1] - (dx / len) * half]);
    right.push([here[0] - (dy / len) * half, here[1] + (dx / len) * half]);
  }
  return { left, right, mid };
};

const mix = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

type LockOpts = {
  /** let the line fade toward the root so the lock grows out of the mass */
  fade?: boolean;
  /** height of the highlight ring at x */
  ring?: (x: number) => number;
  /** skip the hard shadow down one side (fine strands read better flat) */
  plain?: boolean;
  /** flat shadow tone painted inside the lock by this path */
  shadow?: (ctx: Ctx2D) => void;
};

const drawLock = (ctx: Ctx2D, look: Look, lock: Lock, sway: number, opts: LockOpts = {}) => {
  const g = lockGeo(lock, sway);
  const n = g.mid.length;
  const outline = [...g.left, ...g.right.slice().reverse()];
  flat(ctx, outline, look.hair);
  ctx.save();
  ctx.beginPath();
  trace(ctx, outline);
  ctx.closePath();
  ctx.clip();
  if (opts.shadow) {
    ctx.fillStyle = look.hairShade;
    opts.shadow(ctx);
  }
  if (!look.male && look.hairLight.length === 7) {
    const y0 = g.mid[0]?.[1] ?? 0;
    const y1 = g.mid[n - 1]?.[1] ?? 1;
    const tip = ctx.createLinearGradient(0, y0, 0, y1);
    tip.addColorStop(0.35, `${look.hairLight}00`);
    tip.addColorStop(1, `${look.hairLight}b0`);
    ctx.fillStyle = tip;
    ctx.fillRect(-4, y0, 8, y1 - y0 + 0.1);
  }
  // one hard shadow tone down the side turned from the light
  const dark = (g.left[Math.floor(n / 2)]?.[0] ?? 0) < (g.right[Math.floor(n / 2)]?.[0] ?? 0) ? g.left : g.right;
  const from = Math.floor(n * 0.22);
  const sliver: P[] = [];
  for (let i = from; i < n; i += 1) {
    sliver.push(dark[i] ?? [0, 0]);
  }
  for (let i = n - 1; i >= from; i -= 1) {
    const t = (i - from) / (n - 1 - from);
    sliver.push(mix(dark[i] ?? [0, 0], g.mid[i] ?? [0, 0], 0.72 * Math.sin(Math.PI * t) ** 0.7));
  }
  if (!opts.plain) {
    flat(ctx, sliver, look.hairShade);
  }
  if (opts.ring) {
    ctx.globalAlpha = 0.6;
    // where the lock crosses the ring, a jagged lozenge of light
    let hit = -1;
    for (let i = 1; i < n - 2; i += 1) {
      const m = g.mid[i] ?? [0, 0];
      if (m[1] > opts.ring(m[0])) {
        hit = i;
        break;
      }
    }
    if (hit > 1 && hit < n - 3) {
      const at = (i: number, k: number): P =>
        mix(g.left[Math.min(n - 1, Math.max(0, i))] ?? [0, 0], g.right[Math.min(n - 1, Math.max(0, i))] ?? [0, 0], k);
      flat(
        ctx,
        [at(hit, 0.1), at(hit - 1, 0.3), at(hit - 2, 0.52), at(hit - 1, 0.74), at(hit, 0.9), at(hit + 1, 0.76), at(hit, 0.64), at(hit + 2, 0.5), at(hit, 0.36), at(hit + 1, 0.22)],
        look.hairLight
      );
    }
  }
  ctx.globalAlpha = 1;
  // a strand or two inside the lock
  if (lock.w > 0.24) {
    const strand: P[] = [];
    for (let i = Math.floor(n * 0.3); i < n - 1; i += 1) {
      strand.push(mix(g.mid[i] ?? [0, 0], dark === g.left ? g.right[i] ?? [0, 0] : g.left[i] ?? [0, 0], 0.38));
    }
    pen(ctx, strand, { w: 0.009, color: look.hairLine, in: 0.5, out: 0.4, alpha: 0.55 });
  }
  ctx.restore();
  const line = { w: 0.013, color: look.hairLine, in: opts.fade ? 0.55 : 0.12, out: 0.04 };
  pen(ctx, g.left, line);
  pen(ctx, g.right, line);
};

type Style = { fringe: Lock[]; sides: Lock[]; spikes: Lock[] };

const K = (w: number, ...p: P[]): Lock => ({ p, w });

const STYLE: Record<Look["bangs"], Style> = {
  // swept from a parting on the far side, across the brow to the near temple
  swept: {
    fringe: [
      K(0.5, [0.3, -1.6], [0.72, -1.0], [0.86, -0.46], [0.8, -0.2]),
      K(0.52, [0.0, -1.62], [-0.62, -1.2], [-0.95, -0.55], [-0.98, -0.08]),
      K(0.4, [0.3, -1.62], [0.5, -1.0], [0.48, -0.56], [0.38, -0.32]),
      K(0.6, [0.2, -1.64], [-0.3, -1.15], [-0.62, -0.66], [-0.66, -0.3]),
      K(0.5, [0.26, -1.64], [0.06, -1.1], [-0.18, -0.66], [-0.2, -0.36]),
      K(0.13, [0.24, -1.4], [0.2, -0.9], [0.1, -0.55], [0.12, -0.24]),
    ],
    sides: [
      K(0.42, [-0.92, -0.9], [-1.08, -0.1], [-0.98, 0.7], [-1.06, 1.45]),
      K(0.26, [0.9, -0.8], [0.99, -0.1], [0.92, 0.6], [0.96, 1.15]),
    ],
    spikes: [],
  },
  // a straight fringe cut just above the eyes
  hime: {
    fringe: [
      K(0.3, [0.42, -1.6], [0.74, -1.0], [0.8, -0.26]),
      K(0.36, [-0.5, -1.6], [-0.88, -1.0], [-0.93, -0.22]),
      K(0.34, [0.28, -1.62], [0.5, -1.0], [0.53, -0.3]),
      K(0.36, [-0.34, -1.62], [-0.62, -1.0], [-0.66, -0.26]),
      K(0.32, [0.12, -1.64], [0.24, -1.0], [0.25, -0.24]),
      K(0.36, [-0.18, -1.64], [-0.34, -1.0], [-0.36, -0.3]),
      K(0.3, [-0.03, -1.64], [-0.05, -1.0], [-0.05, -0.25]),
    ],
    sides: [
      K(0.36, [-0.92, -0.9], [-1.06, -0.1], [-1.0, 0.5], [-0.96, 0.95]),
      K(0.22, [0.9, -0.8], [0.98, -0.1], [0.95, 0.4], [0.9, 0.7]),
    ],
    spikes: [],
  },
  // boyish: parted off-centre, lifted at the roots, with a flick at the back
  parted: {
    fringe: [
      K(0.32, [0.36, -1.6], [0.8, -1.15], [0.96, -0.62], [0.84, -0.16]),
      K(0.42, [-0.2, -1.62], [-0.8, -1.15], [-1.04, -0.55], [-0.9, 0.04]),
      K(0.3, [0.3, -1.62], [0.6, -1.15], [0.7, -0.7], [0.56, -0.3]),
      K(0.46, [0.0, -1.64], [-0.5, -1.15], [-0.72, -0.62], [-0.58, -0.16]),
      K(0.42, [0.14, -1.64], [-0.1, -1.15], [-0.32, -0.66], [-0.2, -0.2]),
      K(0.3, [0.22, -1.64], [0.24, -1.15], [0.2, -0.7], [0.3, -0.26]),
      K(0.12, [0.2, -1.5], [0.02, -0.95], [-0.02, -0.5], [0.08, -0.1]),
    ],
    sides: [K(0.26, [-0.94, -0.8], [-1.06, -0.3], [-1.02, 0.2], [-0.9, 0.62])],
    spikes: [
      K(0.3, [-1.1, -1.2], [-1.4, -1.0], [-1.56, -0.7]),
      K(0.3, [-1.2, -0.6], [-1.44, -0.3], [-1.5, 0.05]),
      K(0.28, [-1.15, 0.0], [-1.32, 0.35], [-1.28, 0.7]),
      K(0.22, [-0.5, -1.84], [-0.76, -2.04], [-1.0, -2.02]),
    ],
  },
  // long, uneven strands that fall across the eyes
  messy: {
    fringe: [
      K(0.34, [0.34, -1.6], [0.78, -1.1], [0.95, -0.55], [0.8, -0.02]),
      K(0.4, [-0.36, -1.6], [-0.88, -1.1], [-1.04, -0.5], [-0.84, 0.1]),
      K(0.3, [0.26, -1.62], [0.56, -1.1], [0.64, -0.6], [0.44, -0.2]),
      K(0.44, [-0.16, -1.64], [-0.56, -1.1], [-0.72, -0.58], [-0.5, -0.14]),
      K(0.4, [0.0, -1.64], [-0.24, -1.12], [-0.3, -0.6], [-0.1, -0.2]),
      K(0.36, [0.16, -1.64], [0.22, -1.1], [0.3, -0.56], [0.1, 0.12]),
      K(0.12, [0.1, -1.5], [0.42, -0.95], [0.4, -0.45], [0.26, -0.06]),
      K(0.12, [-0.2, -1.5], [-0.74, -0.9], [-0.8, -0.3], [-0.66, 0.16]),
    ],
    sides: [K(0.3, [-0.94, -0.8], [-1.08, -0.1], [-1.04, 0.5], [-0.94, 0.92])],
    spikes: [
      K(0.42, [-1.05, -1.25], [-1.4, -1.1], [-1.66, -0.8]),
      K(0.4, [-1.2, -0.6], [-1.5, -0.3], [-1.66, 0.1]),
      K(0.38, [-1.15, 0.0], [-1.36, 0.5], [-1.34, 1.0]),
      K(0.3, [-0.4, -1.84], [-0.66, -2.08], [-0.94, -2.14]),
    ],
  },
  // thin separate wisps that stop above the brows and let the forehead show
  wispy: {
    fringe: [
      K(0.13, [0.5, -1.5], [0.78, -0.95], [0.78, -0.52]),
      K(0.14, [0.36, -1.52], [0.56, -0.95], [0.52, -0.44]),
      K(0.13, [0.26, -1.54], [0.38, -0.95], [0.34, -0.54]),
      K(0.14, [0.1, -1.56], [0.08, -0.95], [0.06, -0.52]),
      K(0.11, [0.04, -1.56], [-0.06, -0.95], [-0.06, -0.62]),
      K(0.14, [-0.06, -1.56], [-0.24, -0.95], [-0.24, -0.54]),
      K(0.16, [-0.22, -1.54], [-0.52, -0.95], [-0.56, -0.52]),
      K(0.14, [-0.3, -1.52], [-0.68, -0.95], [-0.72, -0.40]),
    ],
    sides: [
      K(0.2, [-0.74, -1.0], [-0.74, 0.0], [-0.7, 1.0], [-0.62, 2.2]),
      K(0.14, [-0.9, -0.9], [-0.98, 0.1], [-0.96, 1.2], [-1.05, 2.4]),
      K(0.26, [0.8, -0.9], [0.84, -0.1], [0.86, 0.8], [1.0, 1.7]),
    ],
    spikes: [],
  },
  // soft, rounded clumps that curl inward at the tips
  fluffy: {
    fringe: [
      K(0.23, [0.4, -1.6], [0.82, -1.05], [0.9, -0.55], [0.8, -0.2]),
      K(0.27, [-0.46, -1.6], [-0.96, -1.0], [-1.02, -0.42], [-0.9, -0.02]),
      K(0.20, [0.3, -1.62], [0.62, -1.05], [0.66, -0.6], [0.56, -0.32]),
      K(0.25, [-0.36, -1.62], [-0.72, -1.02], [-0.76, -0.52], [-0.66, -0.24]),
      K(0.23, [0.2, -1.64], [0.4, -1.05], [0.4, -0.6], [0.28, -0.28]),
      K(0.25, [-0.24, -1.64], [-0.46, -1.05], [-0.5, -0.58], [-0.4, -0.34]),
      K(0.23, [0.06, -1.64], [0.14, -1.05], [0.12, -0.6], [0.02, -0.34]),
      K(0.23, [-0.1, -1.64], [-0.16, -1.05], [-0.2, -0.58], [-0.14, -0.26]),
      K(0.1, [0.0, -1.4], [0.2, -0.9], [0.22, -0.5], [0.16, -0.2]),
    ],
    sides: [
      K(0.46, [-0.92, -0.9], [-1.16, -0.1], [-1.1, 0.7], [-0.86, 1.2]),
      K(0.28, [0.9, -0.8], [1.06, -0.1], [1.02, 0.5], [0.86, 0.85]),
    ],
    spikes: [K(0.12, [0.0, -1.9], [0.2, -2.3], [0.56, -2.34])],
  },
};

const BACK: Record<Look["back"], Lock[]> = {
  long: [
    { p: [[0.05, -0.6], [0.1, 1.6], [0.3, 3.2], [-0.1, 4.8], [0.25, 6.4], [0.05, 8.3]], w: 1.1 },
    { p: [[-0.45, -0.6], [-0.6, 1.6], [-0.4, 3.2], [-0.85, 4.8], [-0.5, 6.4], [-0.75, 8.0]], w: 1.05 },
    { p: [[0.45, -0.6], [0.7, 1.6], [0.9, 3.2], [0.5, 4.8], [0.9, 6.3], [0.7, 7.9]], w: 1.0 },
    { p: [[0.6, -0.9], [1.1, 1.4], [1.4, 3.0], [1.0, 4.6], [1.45, 6.1], [1.2, 7.6]], w: 0.8 },
    { p: [[-0.7, -0.9], [-1.25, 1.4], [-1.05, 3.0], [-1.5, 4.6], [-1.15, 6.2], [-1.5, 7.9]], w: 0.95 },
    { p: [[-0.9, -1.1], [-1.6, 1.0], [-1.45, 2.6], [-1.9, 4.2], [-1.6, 5.8], [-2.0, 7.2]], w: 0.8 },
  ],
  bob: [
    { p: [[0.0, -0.5], [0.0, 1.5], [0.05, 2.25]], w: 1.0 },
    { p: [[0.4, -0.6], [0.85, 1.4], [0.7, 2.3]], w: 0.7 },
    { p: [[-0.4, -0.6], [-0.8, 1.4], [-0.7, 2.4]], w: 0.8 },
    { p: [[0.6, -0.9], [1.25, 1.0], [1.0, 2.05]], w: 0.6 },
    { p: [[-0.7, -0.9], [-1.5, 1.1], [-1.22, 2.3]], w: 0.8 },
  ],
  short: [
    { p: [[-0.7, 0.3], [-0.84, 0.8], [-0.8, 1.2]], w: 0.5 },
    { p: [[-1.1, 0.0], [-1.28, 0.6], [-1.2, 1.05]], w: 0.5 },
  ],
  nape: [
    { p: [[-0.4, 0.5], [-0.46, 1.1], [-0.4, 1.6]], w: 0.5 },
    { p: [[-0.75, 0.3], [-0.9, 1.0], [-0.84, 1.75]], w: 0.5 },
    { p: [[-1.1, 0.0], [-1.32, 0.8], [-1.26, 1.5]], w: 0.55 },
  ],
  bun: [{ p: [[-0.9, 0.2], [-1.0, 0.8], [-0.94, 1.2]], w: 0.5 }],
};

/** The top of the hair: a dome a little larger than the skull beneath it. */
const DOME: P[] = [
  [-1.28, 0.2],
  [-1.4, -0.6],
  [-1.2, -1.42],
  [-0.6, -1.9],
  [0.1, -1.98],
  [0.68, -1.7],
  [0.98, -1.1],
  [0.97, -0.45],
];

/** The hairline under the fringe, closing the dome across the forehead. */
const HAIRLINE: P[] = [
  [0.82, -0.6],
  [0.3, -0.95],
  [-0.4, -0.9],
  [-0.86, -0.4],
  [-1.0, 0.2],
];

/** Every lock of the fringe starts here, as it does on a real head. */
const CROWN: P = [0.12, -1.9];

const rooted = (lock: Lock): Lock => ({ ...lock, p: [CROWN, ...lock.p], belly: 0.62, root: 0.05 });

const crownRing = (x: number) => -0.94 + (x + 0.1) * (x + 0.1) * 0.16;

/** A ringlet: stacked, slanted coils that narrow toward the tip. */
const drawDrill = (ctx: Ctx2D, look: Look, x: number, top: number, side: number, sway: number) => {
  const turns = 7;
  for (let i = turns - 1; i >= 0; i -= 1) {
    const k = i / (turns - 1);
    const w = 0.4 - k * 0.2;
    const h = 0.3 - k * 0.1;
    ctx.save();
    ctx.translate(x + side * k * 0.12 + sway * k, top + i * 0.48 - k * k * 0.3);
    ctx.rotate(-0.34);
    const coil = spline(
      [
        [-w, -h * 0.2],
        [-w * 0.3, -h * 0.95],
        [w * 0.6, -h * 0.75],
        [w, h * 0.1],
        [w * 0.5, h * 1.25],
        [-w * 0.5, h * 1.1],
      ],
      true,
      8
    );
    flat(ctx, coil, look.hair);
    ctx.save();
    ctx.beginPath();
    trace(ctx, coil);
    ctx.clip();
    flat(
      ctx,
      spline([[-w * 1.1, -h * 0.2], [-w * 0.3, h * 0.55], [w * 0.5, h * 0.7], [w * 1.1, h * 0.05], [w, h * 2], [-w, h * 2]], true, 8),
      look.hairShade
    );
    flat(ctx, spline([[-w * 0.4, -h * 0.5], [w * 0.1, -h * 0.74], [w * 0.6, -h * 0.4], [w * 0.1, -h * 0.5]], true, 6), look.hairLight);
    ctx.restore();
    pen(ctx, [...coil, coil[0] ?? [0, 0]], { w: 0.022, color: look.hairLine, in: 0.1, out: 0.1 });
    ctx.restore();
  }
  const ty = top + turns * 0.48 - 0.6;
  const tx = x + side * 0.14 + sway;
  drawLock(ctx, look, K(0.3, [tx, ty], [tx + side * 0.08, ty + 0.4], [tx + side * 0.14, ty + 0.75]), 0);
};

const drawBackHair = (ctx: Ctx2D, look: Look, sway: number) => {
  const sheet = ownSheet(look);
  if (sheet) {
    drawSheetBack(ctx, look, sheet, sway);
    return;
  }
  if (look.back === "bun") {
    ctx.save();
    ctx.translate(-1.05, -1.5);
    ctx.rotate(-0.4);
    const bun = spline([[-0.7, 0], [-0.4, -0.55], [0.3, -0.6], [0.72, -0.1], [0.4, 0.55], [-0.35, 0.55]], true, 8);
    flat(ctx, bun, look.hair);
    ctx.save();
    ctx.beginPath();
    trace(ctx, bun);
    ctx.clip();
    flat(ctx, spline([[-0.8, 0.1], [-0.2, 0.3], [0.5, 0.2], [0.9, 0.8], [-0.9, 0.8]], true, 6), look.hairShade);
    pen(ctx, spline([[-0.45, 0.1], [-0.1, -0.3], [0.35, -0.1]]), { w: 0.014, color: look.hairLine, alpha: 0.6 });
    ctx.restore();
    pen(ctx, [...bun, bun[0] ?? [0, 0]], { w: 0.022, color: look.hairLine, in: 0.05, out: 0.05 });
    ctx.restore();
  }
  // the back of the head
  const skull = spline(([[-1.3, 0.3], [-1.4, -0.6], [-1.15, -1.45], [-0.5, -1.9], [0.2, -1.95], [0.8, -1.5], [1.0, -0.8], [0.95, 0.2], [0.3, 0.9], [-0.7, 0.9]] as P[]).map(press), true, 8);
  flat(ctx, skull, look.hairShade);
  pen(ctx, skull.slice(0, Math.floor(skull.length * 0.2)), { w: 0.022, color: look.hairLine, in: 0.2, out: 0.05 });
  const long = look.back === "long";
  const opts: LockOpts = {
    fade: true,
    // hair behind the neck and shoulders sits in the head's shadow
    shadow: (c) => {
      c.beginPath();
      c.ellipse(-0.25, 1.4, 1.5, long ? 2.6 : 1.5, 0, 0, TAU);
      c.fill();
    },
    ring: long ? (x) => 4.3 + x * x * 0.12 : undefined,
  };
  for (const lock of BACK[look.back]) {
    drawLock(ctx, look, lock, sway * (long ? 0.5 : 0.8), opts);
  }
};

const drawNeck = (ctx: Ctx2D, look: Look) => {
  const spot = neckOf(look);
  const x0 = spot.cx - spot.half;
  const x1 = spot.cx + spot.half;
  const chinY = spot.chinY;
  // the neck narrows under the jaw, then flares into the slope of the shoulders
  const left: P[] = [[x0, 0.6], [x0 + 0.03, 1.2], [x0 + 0.01, 1.62], [x0 - 0.1, 1.98], [x0 - 0.42, 2.3], [x0 - 0.9, 2.5]];
  const right: P[] = [[x1 + 0.9, 2.5], [x1 + 0.44, 2.3], [x1 + 0.13, 2.0], [x1 + 0.02, 1.66], [x1 - 0.01, 1.25], [x1, 0.9]];
  const neck: P[] = [...spline(left, false, 8), ...spline(right, false, 8)];
  flat(ctx, neck, look.skin);
  ctx.save();
  ctx.beginPath();
  trace(ctx, neck);
  ctx.clip();
  // the jaw's shadow: one flat tone whose edge echoes the chin above it
  const mid = (x0 + x1) / 2;
  flat(
    ctx,
    spline([[x0 - 0.4, 0.4], [x1 + 0.4, 0.4], [x1 + 0.3, chinY - 0.12], [x1 - 0.06, chinY + 0.1], [mid + 0.06, chinY + 0.21], [x0 + 0.12, chinY + 0.1], [x0 - 0.3, chinY - 0.06]], true, 8),
    look.skinShade
  );
  ctx.restore();
  // the sides: two lines from under the jaw (the face covers their tops), tapering out into the collar
  brush(ctx, spline(left.slice(0, 4), false, 8), { w: [0.022, 0.022, 0.016, 0], color: look.skinLine });
  brush(ctx, spline(right.slice(2).reverse(), false, 8), { w: [0.022, 0.022, 0.016, 0], color: look.skinLine });
};

const drawFrontHair = (ctx: Ctx2D, look: Look, sway: number) => {
  const sheet = sheetOf(look);
  if (sheet) {
    drawSheetFront(ctx, look, sheet, sway);
    return;
  }
  const style = STYLE[look.bangs];
  for (const lock of style.spikes) {
    drawLock(ctx, look, lock, sway);
  }
  const dome = spline(DOME.map(press), false, 10);
  const cap = [...dome, ...spline(HAIRLINE.map(press), false, 8)];
  flat(ctx, cap, look.hair);
  ctx.save();
  ctx.beginPath();
  trace(ctx, cap);
  ctx.closePath();
  ctx.clip();
  // the side of the head turned from the light
  flat(ctx, spline([[-1.5, 0.4], [-1.5, -1.0], [-1.1, -1.5], [-0.98, -0.8], [-1.0, -0.1], [-0.9, 0.4]], true, 8), look.hairShade);
  // the ring of light across the crown
  const band: P[] = [];
  const teeth = 15;
  for (let i = 0; i <= teeth; i += 1) {
    const x = -1.4 + (i / teeth) * 2.4;
    band.push([x, crownRing(x) - (i % 2 === 0 ? 0.13 : 0.06)]);
  }
  for (let i = teeth; i >= 0; i -= 1) {
    const x = -1.4 + (i / teeth) * 2.4;
    band.push([x + 0.05, crownRing(x) + (i % 2 === 0 ? 0.03 : 0.16)]);
  }
  ctx.globalAlpha = 0.35;
  flat(ctx, band, look.hairLight);
  ctx.globalAlpha = 1;
  // strands combed away from the parting
  for (const [ex, ey] of [[-1.34, -0.7], [-1.2, -0.1], [-1.05, -0.3], [0.95, -0.9], [-0.9, -1.1], [-1.3, -1.2]] as const) {
    pen(ctx, spline(([CROWN, [ex * 0.62, -1.72], [ex, ey]] as P[]).map(press)), { w: 0.012, color: look.hairLine, in: 0.5, out: 0.3, alpha: 0.5 });
  }
  ctx.restore();
  pen(ctx, dome, { w: 0.018, color: look.hairLine, in: 0.08, out: 0.08 });
  const opts: LockOpts = { fade: true, ring: crownRing, plain: true };
  if (look.sides !== "none" || look.male) {
    for (const lock of style.sides) {
      drawLock(ctx, look, lock, sway, { fade: true });
    }
  }
  for (const lock of style.fringe) {
    drawLock(ctx, look, rooted(lock), sway * 0.5, opts);
  }
  if (!look.male) {
    drawWisps(ctx, look, sway);
  }
};

/** Loose strands that escape the mass and break up its outline. */
const WISPS: P[][] = [
  [[-0.95, -1.66], [-1.4, -1.36], [-1.5, -0.95]],
  [[0.74, -1.6], [1.03, -1.25], [1.05, -0.9]],
  [[-1.3, -0.9], [-1.54, -0.3], [-1.44, 0.4]],
  [[-1.0, 0.3], [-1.22, 0.95], [-1.06, 1.6]],
  [[0.92, 0.0], [1.08, 0.5], [0.98, 1.05]],
];

const drawWisps = (ctx: Ctx2D, look: Look, sway: number) => {
  for (const [i, wisp] of WISPS.entries()) {
    const last = wisp.length - 1;
    const path = spline(wisp.map(press).map(([x, y], k): P => [x + sway * (k / last) * (0.6 + (i % 3) * 0.3), y]), false, 8);
    pen(ctx, path, { w: 0.05, color: look.hairLine, in: 0.25, out: 0.6 });
    pen(ctx, path, { w: 0.028, color: look.hair, in: 0.25, out: 0.6 });
  }
};

// ---------------------------------------------------------------- model sheets

/** The character's own sheet, or one borrowed for the face and fringe. */
const sheetOf = (look: Look): Sheet | undefined => SHEETS[look.sheet ?? BORROWED[look.bangs] ?? ""];

const ownSheet = (look: Look): Sheet | undefined => (look.sheet ? SHEETS[look.sheet] : undefined);

/** Hair moves most at its tips: shift each point by how far along the clump it is. */
const swing = (pts: P[], sway: number, tipLast: boolean): P[] =>
  pts.map(([x, y], i) => {
    const t = pts.length > 1 ? i / (pts.length - 1) : 0;
    const k = tipLast ? t : 1 - t;
    return [x + sway * k * k * 0.5, y];
  });

type ClumpGeo = { L: P[]; R: P[]; poly: P[] };

/**
 * A man's fringe is swept locks that reach the brow, two of them crossing it,
 * but none hangs to the nose: past the brow a lock is drawn at half length.
 */
const cropped = (pts: P[]): P[] => pts.map(([x, y]): P => (y > -0.2 && x > -0.5 && x < 0.62 ? [x, -0.2 + (y + 0.2) * 0.5] : [x, y]));

const clumpGeo = (c: Clump, sway: number, crop = false): ClumpGeo => {
  const L = spline(swing(crop ? cropped(c.l) : c.l, sway, true), false, 12);
  const R = spline(swing(crop ? cropped(c.r) : c.r, sway, false), false, 12);
  return { L, R, poly: [...L, ...R] };
};

/** Hair is lit from above: pale at the crown, its own colour through the middle, deeper toward the tips. */
const hairTone = (ctx: Ctx2D, look: Look, y0: number, y1: number) =>
  vGrad(ctx, y0, y1, [
    [0, mixColor(look.hair, look.hairLight, 0.12)],
    [0.4, look.hair],
    [1, mixColor(look.hair, look.hairShade, 0.5)],
  ]);

/** Hair is inked in its own shade tone taken darker, never in black. */
const hairInk = (look: Look) => mixColor(look.hairShade, lum(look.hairShade) < 0.2 ? "#5a5870" : "#2a1420", lum(look.hairShade) < 0.2 ? 0.3 : 0.38);

/** The colour of a line drawn inside a mass of hair: darker than the shade tone, lighter than the outline. */
const strandOf = (look: Look) => mixColor(look.hairShade, look.hairLine, 0.35);

/** The shadow a lock carries down the side turned from the light, cut from its own shape. */
const lockShade = (ctx: Ctx2D, poly: P[], color: string, band: number) => {
  ctx.save();
  pathOf(ctx, poly);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(-60, -60, 120, 120);
  trace(ctx, poly.map(([x, y]): P => [x + KEY[0] * band, y + KEY[1] * band * 0.5]));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill("evenodd");
  ctx.restore();
};

/**
 * The ring of light across the crown: a band that follows the curve of the
 * skull, smooth above and broken into teeth below where it catches each lock.
 */
const drawHalo = (ctx: Ctx2D, look: Look, lift = 0) => {
  const steps = 22;
  const top: P[] = [];
  const bottom: P[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = -1.0 + t * 1.78;
    const dx = x + 0.08;
    const y = -1.02 + dx * dx * 0.46 + lift;
    // widest ahead of the parting, gone at both ends
    const body = Math.sin(Math.PI * t) ** 0.7;
    const tooth = [1, 0.35, 0.8, 0.3, 0.95, 0.5, 0.7, 0.25, 0.9, 0.4, 0.6][i % 11] ?? 0.5;
    top.push([x, y - 0.035 * body]);
    bottom.push([x + 0.02, y + (0.04 + 0.12 * tooth) * body]);
  }
  // an opaque lighter tone of the hair, laid under the lines
  flat(ctx, [...top, ...bottom.reverse()], mixColor(look.hair, mixColor(look.hairLight, "#ffffff", 0.25), lum(look.hair) < 0.3 ? 0.4 : 0.72));
};

const drawSheetBack = (ctx: Ctx2D, look: Look, sheet: Sheet, sway: number) => {
  const hang = (pts: P[]): P[] => pts.map(([x, y]) => [x + sway * Math.max(0, y) * 0.12, y]);
  const dome = spline(sheet.dome, false, 12);
  const far = spline(hang(sheet.back.far), false, 12);
  const near = spline(hang(sheet.back.near), false, 12);
  const back = [...dome, ...far, ...hang(sheet.back.hem ?? []), ...near];
  const deepTone = mixColor(look.hairShade, look.hairLine, 0.22);
  flat(
    ctx,
    back,
    vGrad(ctx, -0.4, 5, [
      [0, look.hairShade],
      [0.5, mixColor(look.hairShade, look.hair, 0.3)],
      [1, look.hairShade],
    ])
  );
  ctx.save();
  pathOf(ctx, back);
  ctx.clip();
  // the deep tone where hair falls behind the neck and shoulder
  if (sheet.back.deep.length > 2) {
    flat(ctx, spline(sheet.back.deep, true, 10), deepTone);
  }
  // long locks: each strand line carries a ribbon of the deep tone beside it
  for (const strand of sheet.back.strands) {
    const line = spline(hang(strand), false, 12);
    brush(ctx, line.map(([x, y]): P => [x - 0.07, y + 0.02]), { w: [0, 0.07, 0.1, 0.08, 0], color: deepTone, alpha: 0.7 });
    brush(ctx, line, { w: [0, 0.016, 0.014, 0.014, 0], color: strandOf(look) });
  }
  // the lit edge of the fall, on the side the light comes from
  ctx.beginPath();
  ctx.rect(-60, -60, 120, 120);
  trace(ctx, back.map(([x, y]): P => [x - 0.09, y + 0.05]));
  ctx.closePath();
  ctx.fillStyle = mixColor(look.hair, look.hairLight, 0.15);
  ctx.globalAlpha = 0.85;
  ctx.fill("evenodd");
  ctx.restore();
  // flicked locks that break the silhouette
  for (const [a, b] of sheet.back.flicks) {
    const L = spline(hang(a), false, 10);
    const R = spline(hang(b), false, 10);
    flat(ctx, [...L, ...R], look.hairShade);
    brush(ctx, L, { w: [0, 0.022, 0.028, 0.006], color: look.hairLine });
    brush(ctx, R, { w: [0.006, 0.02, 0.014, 0], color: look.hairLine });
  }
  brush(ctx, far, { w: [0.016, 0.026, 0.02, 0.028, 0.014], color: look.hairLine });
  brush(ctx, near.slice().reverse(), { w: [0.016, 0.028, 0.022, 0.028, 0.014], color: look.hairLine });
};

/**
 * The edge of the hair mass on the forehead. The sheets place the hairline at
 * the roots; drawn there, every gap between locks shows skin to the crown.
 * The mass is carried lower, so a gap opens only near the tips.
 */
const browLine = (sheet: Sheet): P[] =>
  sheet.hairline.map(([x, y], i): P => {
    const inner = i > 0 && i < sheet.hairline.length - 1;
    return inner ? [x, y + (y < -0.8 ? 0.4 : 0.14)] : [x, y];
  });

/** True if the point lies inside the closed outline. */
const within = (pt: P, poly: P[]) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i] ?? [0, 0];
    const b = poly[j] ?? [0, 0];
    if (a[1] > pt[1] !== b[1] > pt[1] && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
  }
  return inside;
};

const drawSheetFront = (ctx: Ctx2D, look: Look, sheet: Sheet, sway: number) => {
  const dome = spline(sheet.dome, false, 12);
  const cap = [...dome, ...spline(browLine(sheet), false, 10)];
  const clumps = sheet.fringe.map((c) => clumpGeo(c, sway, look.male));
  const tone = hairTone(ctx, look, -1.75, 1.1);
  const line = hairInk(look);
  // ink first, colour second: every lock is outlined, then the colour of the
  // whole mass goes over the top, so only the silhouette and the tips keep
  // their line and the fringe reads as one head of hair
  ctx.save();
  ctx.strokeStyle = line;
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.026;
  pathOf(ctx, cap);
  ctx.stroke();
  for (const c of clumps) {
    pathOf(ctx, c.poly);
    ctx.stroke();
  }
  ctx.restore();
  flat(ctx, cap, tone);
  for (const c of clumps) {
    flat(ctx, c.poly, tone);
  }
  ctx.save();
  ctx.beginPath();
  trace(ctx, cap);
  ctx.closePath();
  for (const c of clumps) {
    trace(ctx, c.poly);
    ctx.closePath();
  }
  ctx.clip();
  // one shade tone, in the designed shapes
  for (const shape of sheet.shade) {
    flat(ctx, spline(shape, false, 10), look.hairShade);
  }
  drawHalo(ctx, look);
  // where one lock lies over the next: a hairline up from the tip that
  // fades out before the roots, and a sliver of shade beside it
  for (const [i, c] of clumps.entries()) {
    const n = c.L.length;
    const lower = c.L.slice(Math.floor(n * 0.42));
    const upper = c.R.slice(0, Math.ceil(n * 0.58));
    // the sliver of shade belongs only where this lock lies over more hair, never on the outline
    const probe = lower.at(Math.floor(lower.length / 2)) ?? [0, 0];
    const outside: P = [probe[0] - 0.05, probe[1]];
    const overHair = within(outside, cap) || clumps.some((other, j) => j !== i && within(outside, other.poly));
    if (overHair) {
      brush(ctx, lower.map(([x, y]): P => [x + 0.028, y]), { w: [0, 0.026, 0.04, 0.016], color: look.hairShade, alpha: 0.9 });
    }
    brush(ctx, lower, { w: [0, 0.008, 0.011, 0.006], color: line });
    brush(ctx, upper, { w: [0.006, 0.011, 0.008, 0], color: line });
  }
  for (const strand of sheet.strands) {
    brush(ctx, spline(strand, false, 12), { w: [0, 0, 0.01, 0.011, 0], color: strandOf(look), alpha: 0.45 });
  }
  ctx.restore();
  brush(ctx, dome, { w: [0, 0.014, 0.017, 0.014, 0.017, 0.013, 0], color: line });
  for (const hair of sheet.loose) {
    brush(ctx, spline(swing(hair, sway * 2, true), false, 10), { w: [0.012, 0.012, 0], color: line });
  }
};

const drawSheetEye = (ctx: Ctx2D, look: Look, spec: ExprSpec, e: SheetEye, open: number) => {
  const lid = (pts: P[], k: number): P[] => pts.map(([x, y]) => [x, y * k]);
  const U = spline(lid(e.upper, open), false, 10);
  const white = [...U, ...spline(lid(e.lower, 0.55 + 0.45 * open), false, 10)];
  flat(ctx, white, "#ffffff");
  ctx.save();
  ctx.beginPath();
  trace(ctx, white);
  ctx.closePath();
  ctx.clip();
  // the lid's shadow on the white: a lavender band under the lash
  ctx.fillStyle = "rgba(120,104,170,0.26)";
  ctx.fillRect(e.cx - 0.5, -0.5, 1, 0.5 - e.ry * Math.min(open, 1) * 0.74);
  if (spec.blank) {
    ctx.strokeStyle = solidInk() ? "#000000" : "rgba(60,60,90,0.5)";
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.ellipse(e.cx, 0, e.rx * 0.8, e.ry * 0.8, 0, 0, TAU);
    ctx.stroke();
  } else {
    const rx = e.rx * spec.iris;
    // a shrunken iris is round, with white all the way round it
    const ry = spec.iris < 0.8 ? Math.min(e.ry * spec.iris, rx * 1.12) : e.ry * spec.iris;
    const tone = ctx.createLinearGradient(0, -ry, 0, ry);
    tone.addColorStop(0, look.eyeDark);
    tone.addColorStop(0.42, look.eye);
    tone.addColorStop(1, look.eyeLight);
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.ellipse(e.cx, 0, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.clip();
    // the lid's shadow: a hard edge across the upper iris
    ctx.fillStyle = look.eyeDark;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(e.cx, -ry * 1.1, rx * 1.6, ry * 0.8, 0, 0, TAU);
    ctx.fill();
    // a darker band inside the rim, so the middle of the iris glows
    ctx.strokeStyle = look.eyeDark;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = rx * 0.36;
    ctx.beginPath();
    ctx.ellipse(e.cx, 0, rx, ry, 0, 0, TAU);
    ctx.stroke();
    const pool = ctx.createRadialGradient(e.cx, ry * 0.62, 0, e.cx, ry * 0.62, ry * 0.6);
    pool.addColorStop(0, look.eyeLight);
    pool.addColorStop(0.45, look.eyeLight);
    pool.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = pool;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(e.cx, ry * 0.5, rx, ry * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = look.eyeDark;
    // pupil: a deeper tone of the iris, not a black hole
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.ellipse(e.cx, 0.0, rx * 0.34, ry * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(20,8,24,0.45)";
    ctx.fill();
    // light pooling in the bottom of the iris
    ctx.restore();
    // the rim is firm above and at the sides and fades out below
    // one thin ring round the whole iris
    ctx.strokeStyle = look.eyeDark;
    ctx.lineWidth = 0.012;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(e.cx, 0, rx, ry, 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // the light is on the near side of the face for both eyes
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    if (look.male) {
      // one small, hard glint: a narrow eye has no room for more
      ctx.ellipse(e.cx - rx * 0.38, -ry * 0.3, rx * 0.2, ry * 0.16, -0.5, 0, TAU);
      ctx.fill();
    } else {
      ctx.ellipse(e.cx - rx * 0.4, -ry * 0.46, rx * 0.36, ry * 0.2, -0.5, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(e.cx + rx * 0.36, ry * 0.42, rx * 0.11, 0, TAU);
      ctx.fill();
    }
    if (spec.sparkle) {
      ctx.beginPath();
      ctx.arc(e.cx - rx * 0.1, ry * 0.66, rx * 0.12, 0, TAU);
      ctx.arc(e.cx + rx * 0.5, -ry * 0.1, rx * 0.1, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  const lash = look.male ? look.hairLine : LASH;
  // the lash is one crescent, pointed at both ends; a man's is half the weight
  const weight = look.male ? 0.55 : 1;
  brush(ctx, U, { w: e.lash.map((w, i) => (i === e.lash.length - 1 ? 0 : w * weight)), color: lash });
  if (look.male || spec.iris < 0.8) {
    // a narrow eye, or one wide with shock, needs its lower edge closed or the white runs out into the cheek
    // a woman's wide eye gets only the middle of the lid, tapered: a full ring reads as spectacles
    brush(ctx, spline(lid(e.lower, 0.55 + 0.45 * open), false, 10), { w: look.male ? [0.01, 0.012, 0.011, 0.009, 0] : [0, 0.003, 0.011, 0.003, 0], color: look.skinLine, alpha: 0.75 });
  }
  brush(ctx, spline(lid(e.lowerLine, 0.55 + 0.45 * open), false, 8), { w: [0, 0.012, 0], color: look.skinLine });
  if (e.flick) {
    brush(ctx, lid(e.flick, open), { w: [0.02, 0], color: lash });
  }
  brush(ctx, spline(lid(e.crease, open), false, 8), { w: [0, 0.014, 0.012, 0], color: look.male ? look.skinLine : lash, alpha: look.male ? 1 : 0.55 });
  if (!look.male) {
    // one tapered flick where the lash leaves the outer corner
    const tail = e.upper.at(-1) ?? [0, 0];
    const before = e.upper.at(-2) ?? tail;
    if (!e.flick) {
      const fx = tail[0] + (tail[0] - before[0]) * 0.55;
      brush(ctx, [[before[0], before[1] * open], [tail[0], tail[1] * open], [fx, tail[1] * open - 0.035]], { w: [0.02, 0.018, 0], color: lash });
    }
    // three small strokes of colour on the cheek below
    const out = tail[0] > (e.upper.at(0) ?? [0, 0])[0] ? 1 : -1;
    for (const i of [0, 1, 2]) {
      const hx = e.cx + out * (0.02 + i * 0.045);
      const hy = e.ry + 0.16;
      brush(ctx, [[hx + 0.022, hy - 0.03], [hx - 0.022, hy + 0.03]], { w: [0.004, 0.016, 0.004], color: "#e07f80", alpha: 0.8 });
    }
  }
};

/**
 * The same eye shut. A smiling eye is the upper lid pressed into a low arch;
 * a blink is the lash line resting where the lower lid was.
 */
const drawSheetLid = (ctx: Ctx2D, look: Look, e: SheetEye, happy: boolean) => {
  const lash = look.male ? look.hairLine : LASH;
  const w = e.lash.map((v) => Math.max(0.012, v * 0.6));
  if (happy) {
    // centred on the iris, so a winged lid does not drag the arch sideways
    const dir = (e.upper.at(-1) ?? [0, 0])[0] > (e.upper.at(0) ?? [0, 0])[0] ? 1 : -1;
    const half = Math.max(e.rx * 1.45, 0.14);
    const x0 = e.cx - dir * half;
    const dx = dir * half * 2;
    const rise = Math.max(e.ry * 0.5, 0.11);
    const arch = spline([[x0, 0.1], [x0 + dx * 0.18, 0.1 - rise * 0.62], [x0 + dx * 0.5, 0.1 - rise], [x0 + dx * 0.82, 0.1 - rise * 0.62], [x0 + dx, 0.1]], false, 10);
    brush(ctx, arch, { w: [0, 0.03, 0.04, 0.03, 0], color: lash });
    return;
  }
  const first = e.upper.at(0) ?? [0, 0];
  const last = e.upper.at(-1) ?? [0, 0];
  const rest: P[] = [[first[0], 0.06], ...e.lower.slice(1, -1).reverse().map(([x, y]): P => [x, y * 0.7]), [last[0], 0.0]];
  const line = spline(rest, false, 10);
  brush(ctx, line, { w, color: lash });
  if (!look.male) {
    const tip = line.at(-3) ?? last;
    const out = last[0] > first[0] ? 1 : -1;
    brush(ctx, [tip, [tip[0] + out * 0.07, tip[1] + 0.06]], { w: [0.016, 0], color: lash });
  }
};

// ---------------------------------------------------------------- face

/** Everything inside the lids: white, iris, pupil, reflections. */
const drawEyeball = (ctx: Ctx2D, look: Look, spec: ExprSpec, a: number, h: number, side: number, white: P[]) => {
  flat(ctx, white, "#fffdfb");
  ctx.save();
  ctx.beginPath();
  trace(ctx, white);
  ctx.closePath();
  ctx.clip();
  // the lid shades the top of the white
  ctx.fillStyle = "rgba(128,116,170,0.18)";
  ctx.fillRect(-a * 1.3, -h * 1.2, a * 2.6, h * 0.62);
  if (spec.blank) {
    ctx.strokeStyle = solidInk() ? "#000000" : "rgba(60,60,90,0.5)";
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.ellipse(0, 0.04 * h, a * 0.5, h * 0.8, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const rx = a * (look.male ? 0.6 : 0.66) * spec.iris;
  const ry = h * (look.male ? 1.2 : 1.04) * spec.iris;
  const cy = look.male ? -h * 0.08 : h * 0.02;
  const g = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
  g.addColorStop(0, look.eye);
  g.addColorStop(0.6, look.eye);
  g.addColorStop(1, look.eyeLight);
  ctx.beginPath();
  ctx.ellipse(0, cy, rx, ry, 0, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the lid's shadow across the top third, a crisp edge like a cel
  ctx.fillStyle = look.eyeDark;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.ellipse(0, cy - ry * 1.05, rx * 1.5, ry * 0.95, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // pupil, and a crescent of reflected light low in the iris
  ctx.fillStyle = look.eyeDark;
  ctx.beginPath();
  ctx.ellipse(0, cy + ry * 0.02, rx * 0.36, ry * (look.male ? 0.36 : 0.34), 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = look.male ? "rgba(20,10,30,0.8)" : "rgba(20,10,30,0.5)";
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = look.eyeLight;
  ctx.beginPath();
  ctx.ellipse(0, cy + ry * 0.78, rx * 0.66, ry * 0.2, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // a darker rim keeps the iris from bleeding into the white
  ctx.strokeStyle = look.eyeDark;
  ctx.lineWidth = look.male ? 0.05 : 0.03;
  ctx.beginPath();
  ctx.ellipse(0, cy, rx, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
  // reflections sit on the light's side whichever way the eye is mirrored
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(-side * rx * 0.36, cy - ry * 0.5, rx * 0.2, Math.min(ry * 0.16, rx * 0.22), 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(side * rx * 0.3, cy + ry * 0.4, rx * 0.07, 0, TAU);
  ctx.fill();
  if (spec.sparkle) {
    ctx.beginPath();
    ctx.arc(-side * rx * 0.05, cy + ry * 0.72, rx * 0.1, 0, TAU);
    ctx.arc(-side * rx * 0.6, cy + ry * 0.05, rx * 0.09, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const drawEye = (ctx: Ctx2D, look: Look, spec: ExprSpec, e: EyeDef, side: number, blink: boolean) => {
  const a = e.a;
  const open = Math.min(1.14, spec.open) * (blink ? 0 : 1);
  const lash = look.male ? look.hairLine : LASH;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(side, 1);
  if (spec.happyEyes || open < 0.2) {
    const arc: P[] = spec.happyEyes
      ? [[-a, e.h * 0.35], [-a * 0.4, -e.h * 0.3], [a * 0.4, -e.h * 0.3], [a * 1.05, e.h * 0.4]]
      : [[-a, e.h * 0.2], [-a * 0.3, e.h * 0.52], [a * 0.5, e.h * 0.5], [a * 1.08, e.h * 0.12]];
    pen(ctx, spline(arc), { w: look.male ? 0.045 : 0.06, color: lash, in: 0.2, out: 0.15 });
    ctx.restore();
    return;
  }
  const h = e.h * open;
  const top: P[] = look.male
    ? [[-a, h * 0.2], [-a * 0.5, -h * 0.72], [a * 0.3, -h * 1.0], [a * 0.9, -h * 0.8], [a * 1.12, -h * 0.3]]
    : [[-a * 1.0, -h * 0.1], [-a * 0.8, -h * 0.66], [-a * 0.3, -h * 1.0], [a * 0.36, -h * 1.0], [a * 0.86, -h * 0.7], [a * 1.1, -h * 0.16]];
  const bottom: P[] = look.male
    ? [[a * 0.98, h * 0.35], [a * 0.4, h * 0.98], [-a * 0.5, h * 0.9], [-a, h * 0.2]]
    : [[a * 0.96, h * 0.5], [a * 0.6, h * 0.93], [0, h * 1.0], [-a * 0.6, h * 0.92], [-a * 0.94, h * 0.45]];
  const upper = spline(top, false, 8);
  drawEyeball(ctx, look, spec, a, h, side, [...upper, ...spline(bottom, false, 8)]);
  // the upper lash is one confident stroke, heaviest past the middle
  pen(ctx, upper, {
    w: look.male ? 0.055 : 0.043,
    color: lash,
    in: 0.3,
    out: 0.22,
  });
  pen(ctx, spline([[a * 0.78, h * 0.86], [a * 0.1, h * 1.04], [-a * 0.42, h * 0.94]]), { w: 0.02, color: lash, in: 0.3, out: 0.4, alpha: 0.85 });
  if (!look.male) {
    pen(ctx, [[a * 0.98, h * 0.42], [a * 1.2, h * 0.5]], { w: 0.014, color: lash, in: 0.1, out: 0.7 });
    pen(ctx, [[a * 0.94, h * 0.6], [a * 1.16, h * 0.74]], { w: 0.014, color: lash, in: 0.1, out: 0.7 });
  }
  // the fold of the lid
  pen(ctx, spline([[-a * 0.62, -h * 0.92 - 0.07], [a * 0.05, -h * 1.2 - 0.08], [a * 0.82, -h * 0.95 - 0.06]]), {
    w: 0.014,
    color: look.skinLine,
    in: 0.4,
    out: 0.4,
    alpha: 0.75,
  });
  ctx.restore();
};

/** Brows are drawn in the hair's shadow tone taken darker: they belong to the face, not to the outline. */
const browInk = (look: Look) => mixColor(look.hairShade, look.hairLine, 0.55);

const drawBrow = (ctx: Ctx2D, look: Look, spec: ExprSpec, e: EyeDef, side: number, alpha: number) => {
  const f = faceOf(look);
  const y = f.browY - spec.browUp * 0.16;
  const tilt = spec.brow * 0.13;
  const inner = e.x - side * e.a * 0.95;
  const outer = e.x + side * e.a * 1.12;
  const traced = side < 0 ? f.brows?.near : f.brows?.far;
  const browStroke = (pts: P[], w: number[]) => {
    if (alpha >= 1) {
      brush(ctx, pts, { w: w.map((v) => v + 0.024), color: look.skin, alpha: 0.9 });
    }
    brush(ctx, pts, { w, color: browInk(look), alpha });
  };
  if (traced) {
    // the traced brow, lifted and tilted about the eye by the expression
    // sits clear of the lash, so a frown does not cross the eye in an X
    const pts = traced.map(([x, py]): P => [x, py - 0.08 - spec.browUp * 0.16 - (tilt * 0.7 * (x - e.x) * side) / e.a]);
    browStroke(smooth(pts), [0.014, 0.034, 0.026, 0]);
    return;
  }
  if (look.male) {
    // a man's brow is a straight, low stroke that drops toward the nose
    browStroke(spline([[inner + side * 0.03, y + tilt + 0.045], [e.x, y - 0.012], [outer + side * 0.04, y - tilt - 0.035]], false, 10), [0.014, 0.034, 0.026, 0]);
    return;
  }
  const w = 0.032;
  browStroke(spline([[inner, y + tilt], [e.x, y - 0.065 - tilt * 0.2], [outer, y - tilt + 0.03]], false, 10), [w * 0.4, w, w * 0.7, 0]);
};

/**
 * A swollen cheek (toothache): the near jaw pushed out in a round lump at
 * the height of the mouth, outlined, and three short throb strokes off it.
 */
const drawSwelling = (ctx: Ctx2D, look: Look, nearJaw: P[], mouth: P, amount: number) => {
  const [, my] = mouth;
  const nearestTo = (y: number) => {
    let best = 0;
    for (const [i, p] of nearJaw.entries()) {
      if (Math.abs(p[1] - y) < Math.abs((nearJaw.at(best) ?? p)[1] - y)) {
        best = i;
      }
    }
    return best;
  };
  const i0 = nearestTo(my - 0.5);
  const i1 = nearestTo(my + 0.18);
  const [a, b] = i0 < i1 ? [i0, i1] : [i1, i0];
  const top = nearJaw.at(a) ?? [-0.8, my - 0.5];
  const bot = nearJaw.at(b) ?? [-0.7, my + 0.2];
  const out = top[0] < 0 ? -1 : 1;
  const mid: P = [(top[0] + bot[0]) / 2 + out * 0.2 * amount, (top[1] + bot[1]) / 2 + 0.02];
  const lump = spline([top, [mid[0] - out * 0.02, mid[1] - 0.16], mid, [mid[0] - out * 0.03, mid[1] + 0.14], bot], false, 8);
  flat(ctx, [...lump, ...nearJaw.slice(a, b + 1).reverse()], look.skin);
  brush(ctx, lump, { w: [0.008, 0.02, 0.022, 0.02, 0.008], color: look.skinLine });
};

/** The throb of a swollen cheek: three strokes standing off the near side of the face, clear of the hair and of a hand held to it. */
const drawThrob = (ctx: Ctx2D, look: Look, amount: number) => {
  const [, my] = faceOf(look).mouth;
  // out past the side hair, each stroke edged in white so it reads on the hair as on the paper
  const x0 = -1.45 - 0.08 * amount;
  for (const [dy, reach] of [
    [-0.28, 0.22],
    [0, 0.3],
    [0.28, 0.22],
  ] as const) {
    // a tapered pen stroke needs points along it, or both its ends close to nothing
    const stroke = Array.from({ length: 6 }, (_, i): P => [x0 - (reach * i) / 5, my - 0.12 + dy + (dy * 0.6 * i) / 5]);
    pen(ctx, stroke, { w: 0.11, color: "#ffffff", in: 0.1, out: 0.2 });
    // in the line's darkest ink, so the print takes it as a line and not as a tone
    pen(ctx, stroke, { w: 0.06, color: "#1c1418", in: 0.1, out: 0.35 });
  }
};

const drawFace = (ctx: Ctx2D, look: Look, spec: ExprSpec, blink: boolean, sway: number) => {
  const f = faceOf(look);
  // near ear, mostly behind the side hair
  if (f.ear) {
    const ear = smooth(f.ear);
    flat(ctx, ear, look.skin);
    brush(ctx, ear, { w: [0.012, 0.018, 0.018, 0.012], color: look.skinLine });
    const [ax, ay] = f.ear.at(3) ?? [0, 0];
    pen(ctx, smooth([[ax + 0.07, ay - 0.3], [ax + 0.1, ay - 0.12], [ax + 0.07, ay + 0.02]]), { w: 0.013, color: look.skinLine, alpha: 0.7 });
  } else {
    const ear = spline([[-0.78, -0.02], [-0.93, -0.1], [-1.03, 0.08], [-0.99, 0.36], [-0.86, 0.54], [-0.78, 0.46]], false, 8);
    // tucked under the side hair, so it sits in the hair's shadow
    flat(ctx, ear, mixColor(look.skin, look.skinShade, 0.7));
    pen(ctx, ear, { w: 0.02, color: look.skinLine, in: 0.2, out: 0.2 });
    pen(ctx, spline([[-0.93, 0.02], [-0.87, 0.2], [-0.92, 0.36]]), { w: 0.014, color: look.skinLine, alpha: 0.7 });
  }

  // a man's jaw has real corners: the far cheek, the chin and the angle under
  // the ear are separate straight pulls, not one rounded curve
  // the chin is the lowest point of the traced outline
  let chin = 0;
  for (const [i, p] of f.contour.entries()) {
    if (p[1] > (f.contour.at(chin) ?? p)[1]) {
      chin = i;
    }
  }
  // one curve round the chin, so it turns instead of coming to a corner
  const jaw = smooth(f.contour);
  const farJaw = jaw.slice(0, chin * 12 + 1);
  const nearJaw = jaw.slice(chin * 12);
  const skin = [...farJaw, ...nearJaw, ...spline([f.contour.at(-1) ?? [0, 0], [-0.7, -1.3], [0.0, -1.7], [0.6, -1.3], f.contour.at(0) ?? [0, 0]], false, 10)];
  flat(ctx, skin, look.skin);
  ctx.save();
  ctx.beginPath();
  trace(ctx, skin);
  ctx.closePath();
  ctx.clip();
  // the fringe's shadow: one flat tone, the same shapes dropped a little
  ctx.save();
  if (look.male) {
    // the hair is not seated with the face: undo the seat so its shadow lies under it
    ctx.scale(1 / SEAT, 1 / SEAT);
    ctx.translate(-SEAT_X, 0);
  }
  const sheet = sheetOf(look);
  const fringeShadow = () => {
    if (sheet) {
      for (const c of sheet.fringe) {
        flat(ctx, clumpGeo(c, sway, look.male).poly, look.skinShade);
      }
      flat(ctx, [...spline(browLine(sheet), false, 8), [-1.2, -2], [1.2, -2]], look.skinShade);
      return;
    }
    for (const lock of STYLE[look.bangs].fringe) {
      const g = lockGeo(rooted(lock), sway * 0.5);
      flat(ctx, [...g.left, ...g.right.slice().reverse()], look.skinShade);
    }
    flat(ctx, [...spline(HAIRLINE.map(press), false, 8), [-1.2, -2], [1.2, -2]], look.skinShade);
  };
  ctx.save();
  ctx.translate(-0.02, 0.065);
  fringeShadow();
  ctx.restore();
  // a second, shallower pair either side closes the narrow gaps between locks
  for (const dx of [-0.055, 0.035]) {
    ctx.save();
    ctx.translate(dx, 0.04);
    fringeShadow();
    ctx.restore();
  }
  ctx.restore();
  if (spec.shade) {
    // one flat shadow with a hard edge at the brow: a gradient prints as a soft band across the face
    const depth = Math.min(0.46, spec.shade * 0.56);
    flat(ctx, [[-1.4, -2], [1.4, -2], [1.4, f.browY + 0.04], [-1.4, f.browY + 0.04]], `rgba(52,26,84,${depth})`);
  }
  // blush: a soft bloom under each eye
  // women carry a little colour in the cheek at rest; a face in shadow loses most of it
  const rest = spec.shade || look.extras.includes("aged") ? 0.08 : 0.3;
  const blush = Math.min(1, (look.male ? 0 : rest) + (spec.blush ?? 0) * (look.male ? 0.95 : 0.6));
  for (const e of [f.near, f.far]) {
    const by = e.y + e.h + 0.2;
    const r = e.a * 1.5;
    const g = ctx.createRadialGradient(e.x, by, 0, e.x, by, r);
    g.addColorStop(0, `rgba(255,128,138,${0.55 * blush})`);
    g.addColorStop(1, "rgba(255,128,138,0)");
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(e.x, by);
    ctx.scale(1, 0.62);
    ctx.translate(-e.x, -by);
    ctx.fillRect(e.x - r, by - r, r * 2, r * 2);
    ctx.restore();
    if (spec.blush) {
      // hatched in red, heavy enough to survive a finish that prints in two inks
      for (const dx of [-0.14, -0.07, 0, 0.07, 0.14]) {
        pen(ctx, [[e.x + dx + 0.04, by - 0.08], [e.x + dx - 0.04, by + 0.07]], { w: 0.04, color: "#e0566e", in: 0.3, out: 0.3, alpha: Math.min(1, 0.95 * spec.blush) });
      }
    }
  }
  ctx.restore();

  // the line of the cheek, jaw and chin in one stroke
  // far cheek and chin, then the near jaw as a straighter pull; heaviest under the chin
  if (look.male) {
    brush(ctx, farJaw.slice(Math.floor(farJaw.length * 0.14)), { w: [0, 0.012, 0.016, 0.016, 0.018, 0.02], color: look.skinLine });
    brush(ctx, nearJaw.slice(0, Math.ceil(nearJaw.length * 0.88)), { w: [0.02, 0.018, 0.017, 0.016, 0.012, 0], color: look.skinLine });
  } else {
    brush(ctx, farJaw.slice(Math.floor(farJaw.length * 0.18)), { w: [0, 0.011, 0.016, 0.016, 0.018, 0.02], color: look.skinLine });
    brush(ctx, nearJaw.slice(0, Math.ceil(nearJaw.length * 0.76)), { w: [0.02, 0.018, 0.016, 0.012, 0], color: look.skinLine });
  }

  if (spec.swollen) {
    drawSwelling(ctx, look, nearJaw, f.mouth, spec.swollen);
  }
  if (look.extras.includes("eyebags")) {
    for (const e of [f.near, f.far]) {
      pen(ctx, spline([[e.x - e.a * 0.7, e.y + e.h + 0.07], [e.x, e.y + e.h + 0.12], [e.x + e.a * 0.7, e.y + e.h + 0.07]]), { w: 0.02, color: "#7a5a96", alpha: 0.6 });
    }
  }
  const open = Math.min(1.14, spec.open) * (blink ? 0 : 1);
  if (spec.squint) {
    // screwed shut: each eye a hard chevron pointing at the nose
    const lash = look.male ? look.hairLine : LASH;
    const marks: [number, number, number, number, number][] = sheet
      ? [sheet.far, sheet.near].map((e) => {
          const inner = e.upper.at(0) ?? [e.cx, 0];
          const outer = e.upper.at(-1) ?? [e.cx, 0];
          const ys = [...e.upper, ...e.lower].map((q) => q[1]);
          return [e.cx, (Math.min(...ys) + Math.max(...ys)) / 2 + 0.03, Math.max(0.13, e.rx * 1.25), Math.max(0.085, e.ry * 0.75), Math.sign(inner[0] - outer[0]) || 1];
        })
      : [
          [f.far.x, f.far.y + f.far.h * 0.3, f.far.a, f.far.h * 0.55, -1],
          [f.near.x, f.near.y + f.near.h * 0.3, f.near.a, f.near.h * 0.55, 1],
        ];
    for (const [cx, cy, w, h, inward] of marks) {
      const chevron: P[] = [
        [cx - inward * w, cy - h],
        [cx + inward * w * 0.8, cy + h * 0.05],
        [cx - inward * w, cy + h * 0.95],
      ];
      brush(ctx, chevron, { w: [0.022, 0.05, 0.02], color: lash });
      // the skin creased at the outer corner
      pen(ctx, [[cx - inward * (w + 0.06), cy - h * 0.2], [cx - inward * (w + 0.16), cy - h * 0.45]], { w: 0.016, color: look.skinLine, in: 0.2, out: 0.5 });
      pen(ctx, [[cx - inward * (w + 0.06), cy + h * 0.5], [cx - inward * (w + 0.15), cy + h * 0.8]], { w: 0.016, color: look.skinLine, in: 0.2, out: 0.5 });
    }
  } else if (sheet && (spec.happyEyes || open < 0.2)) {
    drawSheetLid(ctx, look, sheet.far, Boolean(spec.happyEyes));
    drawSheetLid(ctx, look, sheet.near, Boolean(spec.happyEyes));
  } else if (sheet) {
    // drawn a size up from the sheet: the eyes carry the face on a phone screen
    for (const e of [sheet.far, sheet.near]) {
      ctx.save();
      ctx.translate(e.cx, 0.02);
      // a man's eye is drawn taller than it was traced; the far one is kept narrow so its white stays on the face
      const wide = e === sheet.far ? 0.9 : 1.08;
      ctx.scale(look.male ? EYE_UP * wide : EYE_UP, look.male ? EYE_UP * 1.24 : EYE_UP);
      ctx.translate(-e.cx, 0);
      drawSheetEye(ctx, look, spec, e, open);
      ctx.restore();
    }
  } else {
    drawEye(ctx, look, spec, f.far, 1, blink);
    drawEye(ctx, look, spec, f.near, -1, blink);
  }
  drawBrow(ctx, look, spec, f.far, 1, 1);
  drawBrow(ctx, look, spec, f.near, -1, 1);
  drawNose(ctx, look, f.nose[0], f.nose[1]);
  if (look.extras.includes("aged")) {
    // age is three short lines: under each eye, and the fold from the nose past the mouth
    for (const e of [f.near, f.far]) {
      const y = e.y + e.h * EYE_UP + 0.1;
      pen(ctx, spline([[e.x - e.a * 0.7, y - 0.03], [e.x, y + 0.02], [e.x + e.a * 0.6, y - 0.02]]), { w: 0.014, color: look.skinLine, alpha: 0.65, in: 0.3, out: 0.3 });
    }
    const [mx, my] = f.mouth;
    for (const [s, reach] of [[-1, 0.3], [1, 0.2]] as const) {
      pen(ctx, spline([[mx + s * reach * 0.7, my - 0.21], [mx + s * reach, my - 0.07], [mx + s * reach * 0.9, my + 0.06]]), { w: 0.016, color: look.skinLine, alpha: 0.7, in: 0.3, out: 0.3 });
    }
  }
  if (look.extras.includes("glasses")) {
    ctx.strokeStyle = "#3b3550";
    ctx.lineWidth = 0.035;
    for (const e of [f.near, f.far]) {
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 0.03, e.a * 1.5, e.h * 1.45, 0, 0, TAU);
      ctx.fillStyle = "rgba(200,225,255,0.14)";
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(f.near.x + f.near.a * 1.5, 0);
    ctx.quadraticCurveTo(0.12, -0.06, f.far.x - f.far.a * 1.5, 0);
    ctx.stroke();
  }
};

export const drawMouth = (
  ctx: Ctx2D,
  look: Look,
  spec: ExprSpec,
  x: number,
  y: number,
  state: CharState
) => {
  const synced = state.mouth;
  const idle = state.talking ? Math.abs(Math.sin(state.time * 13)) : 0;
  const flap = synced ? synced.open : idle;
  let shape = spec.mouth;
  const closed = shape === "flat" || shape === "smile" || shape === "smirk" || shape === "frown" || shape === "tiny";
  if (synced) {
    // lip sync: shut between sounds, a rounded mouth on o and u, open in step with the voice
    if (synced.open < 0.14) {
      shape = closed || shape === "grit" ? shape : "flat";
    } else if (shape !== "grit" && shape !== "laugh" && (spec.open >= 1.1 || (synced.round && synced.open < 0.75))) {
      // a wide-eyed face talks in a gasp: the big o, not the everyday mouth
      shape = "o";
    } else if (shape !== "laugh" && shape !== "grit") {
      shape = "open";
    }
  } else if (closed && flap > 0.45) {
    shape = "open";
  }
  // A mouth is a long, thin, nearly straight line in a softened ink, with a
  // hook at one end doing the expression. The lower lip is a dab of shadow.
  const ink2 = look.skinLine;
  const line = (pts: P[], w: number[] = [0, 0.016, 0.018, 0.014, 0]) => brush(ctx, spline(pts, false, 8), { w, color: ink2, alpha: 0.9 });
  const lip = (dy = 0.07) => {
    const under = spline([[x - 0.045, y + dy - 0.006], [x, y + dy + 0.006], [x + 0.04, y + dy - 0.004]], false, 6);
    brush(ctx, under, { w: [0, 0.022, 0.024, 0], color: look.skinShade });
    brush(ctx, under, { w: [0, 0.008, 0.008, 0], color: look.skinLine, alpha: 0.22 });
  };
  // a man's open mouth is a dark warm shape; a girl's stays pink
  const inside = look.male ? "#8a3a3c" : "#e79a9c";
  if (shape === "flat") {
    // level, the corners a hair down: a shut mouth that curls up reads as a smile
    line([[x - 0.08, y + 0.008], [x - 0.045, y + 0.001], [x + 0.01, y], [x + 0.066, y + 0.007]], [0, 0.015, 0.014, 0.011, 0]);
    lip();
  } else if (shape === "tiny") {
    line([[x - 0.035, y], [x, y + 0.01], [x + 0.03, y]], [0, 0.016, 0]);
  } else if (shape === "smile") {
    line([[x - 0.125, y - 0.03], [x - 0.09, y + 0.012], [x - 0.01, y + 0.03], [x + 0.07, y + 0.012], [x + 0.1, y - 0.012]], [0.006, 0.018, 0.016, 0.012, 0]);
    lip(0.085);
  } else if (shape === "smirk") {
    line([[x - 0.15, y - 0.085], [x - 0.125, y - 0.03], [x - 0.08, y + 0.008], [x - 0.01, y + 0.022], [x + 0.085, y + 0.012]], [0, 0.013, 0.02, 0.016, 0.012, 0]);
    lip(0.08);
  } else if (shape === "frown") {
    line([[x - 0.095, y + 0.03], [x - 0.07, y + 0.002], [x, y - 0.012], [x + 0.06, y + 0.002], [x + 0.078, y + 0.026]], [0.004, 0.016, 0.016, 0.014, 0.004]);
    lip(0.075);
  } else if (shape === "wavy") {
    line([[x - 0.1, y + 0.008], [x - 0.07, y - 0.022], [x - 0.036, y + 0.02], [x, y - 0.016], [x + 0.032, y + 0.02], [x + 0.06, y - 0.022], [x + 0.086, y + 0.008]], [0, 0.016, 0.016, 0.016, 0]);
  } else if (shape === "o") {
    // a wide-eyed face gasps: its o is big enough to read at phone size
    const k = spec.open >= 1.1 ? 1.8 : 1;
    const o = spline(
      ([[-0.045, -0.012], [0, -0.028], [0.04, -0.012], [0.034, 0.034], [0, 0.05], [-0.038, 0.034]] as P[]).map(([dx, dy]): P => [x + dx * k, y + dy * k]),
      true,
      8,
    );
    flat(ctx, o, inside);
    brush(ctx, [...o, o.at(0) ?? [x, y]], { w: [0.012, 0.016, 0.012, 0.007, 0.006, 0.007, 0.012], color: ink2, alpha: 0.9 });
    lip(0.09);
  } else if (shape === "grit") {
    ctx.strokeStyle = look.skinLine;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x - 0.15, y - 0.05);
    ctx.quadraticCurveTo(x, y - 0.015, x + 0.13, y - 0.05);
    ctx.quadraticCurveTo(x + 0.145, y + 0.06, x + 0.105, y + 0.09);
    ctx.quadraticCurveTo(x, y + 0.055, x - 0.12, y + 0.09);
    ctx.quadraticCurveTo(x - 0.165, y + 0.06, x - 0.15, y - 0.05);
    ink(ctx, "#fff", look.skinLine, 0.02);
    ctx.beginPath();
    ctx.moveTo(x - 0.145, y + 0.022);
    ctx.quadraticCurveTo(x, y + 0.008, x + 0.13, y + 0.022);
    for (const dx of [-0.075, 0, 0.07]) {
      ctx.moveTo(x + dx, y - 0.03);
      ctx.lineTo(x + dx, y + 0.068);
    }
    ctx.lineWidth = 0.014;
    ctx.stroke();
  } else {
    // An open mouth is a leaning bean: the top line smiles, the deepest point
    // of the bottom sits toward the near cheek. One flat pink inside, the
    // tongue a paler mound, the teeth a clean strip under the top line.
    const laugh = shape === "laugh";
    const talkTall = state.talking ? 0.4 + flap * 0.6 : 1;
    // a shout in anger turns the corners down: the same bean, upside down along its top
    // the mood the mouth speaks in comes from the face it had when shut
    const cross = !laugh && (spec.brow > 0.5 || spec.mouth === "frown" || spec.mouth === "grit" || spec.mouth === "wavy");
    const plain = spec.mouth === "flat" || spec.mouth === "tiny";
    let bean = { wide: 0.085, tall: 0.1, lift: plain ? 0.004 : 0.03 };
    if (laugh) {
      bean = { wide: 0.145, tall: 0.15, lift: 0.05 };
    } else if (cross) {
      bean = { wide: 0.1, tall: 0.13, lift: -0.036 };
    }
    const { wide, lift } = bean;
    const gape = bean.tall * (synced ? 0.3 + flap * 0.9 : talkTall);
    const tall = cross ? Math.max(0.075, gape) : gape;
    const topPts: P[] = [[x - wide, y - lift], [x - wide * 0.45, y - 0.006], [x + wide * 0.3, y - 0.004], [x + wide * 0.8, y - lift * 0.9]];
    const top = spline(topPts, false, 8);
    const bottom = spline(
      [[x + wide * 0.8, y - lift * 0.9], [x + wide * 0.56, y + tall * 0.55], [x + wide * 0.02, y + tall], [x - wide * 0.56, y + tall * 0.8], [x - wide * 0.93, y + tall * 0.22], [x - wide, y - lift]],
      false,
      8
    );
    const shapePts = [...top, ...bottom];
    flat(ctx, shapePts, inside);
    ctx.save();
    ctx.beginPath();
    trace(ctx, shapePts);
    ctx.closePath();
    ctx.clip();
    const tongue = spline([[x - wide * 0.8, y + tall * 1.1], [x - wide * 0.5, y + tall * 0.62], [x - wide * 0.05, y + tall * 0.52], [x + wide * 0.4, y + tall * 0.72], [x + wide * 0.6, y + tall * 1.1]], false, 8);
    flat(ctx, tongue, "#f4b9b6");
    brush(ctx, tongue, { w: [0, 0.007, 0.007, 0], color: ink2, alpha: 0.35 });
    const teeth = laugh ? 0.04 : 0.026;
    flat(ctx, [...top, ...spline(topPts.map(([px, py]): P => [px, py + teeth]), false, 8).reverse()], "#fff");
    ctx.restore();
    brush(ctx, top, { w: [0.004, 0.013, 0.014, 0.004], color: ink2, alpha: 0.95 });
    brush(ctx, bottom, { w: [0.004, 0.009, 0.01, 0.009, 0.004], color: ink2, alpha: 0.8 });
    lip(tall + 0.045);
  }
};

const drawTears = (ctx: Ctx2D, x: number, time: number, phase: number) => {
  // a bead welling on the lower lid, and a thin trail down the cheek
  const trail = spline([[x - 0.02, 0.4], [x - 0.05, 0.56], [x - 0.02, 0.74], [x + 0.03, 0.9], [x + 0.06, 1.0]], false, 8);
  brush(ctx, trail, { w: [0.05, 0.035, 0.03, 0.045, 0.07, 0.02], color: "rgba(120,180,230,0.9)" });
  brush(ctx, trail, { w: [0.03, 0.018, 0.014, 0.026, 0.05, 0.006], color: "#eefaff" });
  ctx.fillStyle = "rgba(225,245,255,0.95)";
  ctx.strokeStyle = "rgba(120,180,230,0.9)";
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.ellipse(x - 0.03, 0.4, 0.055, 0.035, 0.1, 0, TAU);
  ctx.fill();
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
  ctx.arc(x - 0.06, 0.39, 0.02, 0, TAU);
  ctx.fill();
};

export const drawEmotes = (ctx: Ctx2D, spec: ExprSpec, time: number) => {
  if (spec.gloom) {
    ctx.strokeStyle = "rgba(70,56,130,0.38)";
    ctx.lineWidth = 0.022;
    for (let i = 0; i < 5; i += 1) {
      const x = 0.1 + i * 0.13;
      const len = 0.16 + hash(`gloom${i}`) * 0.26;
      ctx.beginPath();
      ctx.moveTo(x, -0.95);
      ctx.lineTo(x, -0.95 + len);
      ctx.stroke();
    }
  }
  // a sweat bead is a gag mark, and the printed finish keeps it: without it a caught face reads blank
  if (spec.sweat) {
    const sx = -0.78;
    const sy = -0.2 + ((time * 0.5) % 1) * 0.3;
    ctx.beginPath();
    // one small bead: a drop the size of an eye turns a worried face into a gag
    ctx.moveTo(sx, sy - 0.11);
    ctx.bezierCurveTo(sx + 0.08, sy, sx + 0.06, sy + 0.08, sx, sy + 0.08);
    ctx.bezierCurveTo(sx - 0.06, sy + 0.08, sx - 0.08, sy, sx, sy - 0.11);
    ctx.fillStyle = "rgba(200,236,255,0.95)";
    ctx.fill();
    ctx.strokeStyle = "#5a9fdc";
    ctx.lineWidth = 0.012;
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


// ---------------------------------------------------------------- entry

const toFace = (ctx: Ctx2D) => {
  ctx.translate(0, EYE_LINE);
  ctx.scale(FACE_SCALE, FACE_SCALE);
};

/** Back hair and neck: everything that sits behind the shoulders. A modelled body brings its own neck, so `neck` is false for it. */
export const drawHeadBack = (ctx: Ctx2D, look: Look, sway: number, neck = true) => {
  ctx.save();
  toFace(ctx);
  drawBackHair(ctx, look, sway);
  if (neck) {
    drawNeck(ctx, look);
  }
  ctx.restore();
};

/** Face, features and the hair in front of them. */
export const drawHeadFront = (ctx: Ctx2D, look: Look, state: CharState, sway: number) => {
  const { spec } = state;
  const f = faceOf(look);
  // nobody blinks through a scream or a fright
  const blink = (state.time + hash(state.seed) * 3) % 3.4 > 3.26 && !(spec.brow > 0.6 || spec.open > 1.1);
  ctx.save();
  toFace(ctx);
  if (look.sides === "drills") {
    drawDrill(ctx, look, 1.2, 0.85, 1, sway);
  }
  // the men's face is traced at its true width, then seated inside the hair
  const seat = () => {
    if (look.male) {
      ctx.translate(SEAT_X, 0.0);
      ctx.scale(SEAT, SEAT);
    }
  };
  ctx.save();
  seat();
  drawFace(ctx, look, spec, blink, sway);
  // the mouth and tears keep the rig's own units
  ctx.save();
  ctx.scale(1 / FACE_SCALE, 1 / FACE_SCALE);
  const mx = f.mouth[0] * FACE_SCALE;
  const my = f.mouth[1] * FACE_SCALE;
  ctx.save();
  if (look.male) {
    // a man's mouth is a longer line
    ctx.translate(mx, my);
    ctx.scale(spec.mouth === "flat" ? 2.2 : 1.5, 1.0);
    ctx.translate(-mx, -my);
  }
  drawMouth(ctx, look, spec, mx, my, state);
  ctx.restore();
  if (spec.tears) {
    ctx.translate(0, (f.near.h + 0.02) * FACE_SCALE - 0.38);
    drawTears(ctx, f.near.x * FACE_SCALE, state.time, 0);
    drawTears(ctx, f.far.x * FACE_SCALE - 0.02, state.time, 0.5);
  }
  ctx.restore();
  ctx.restore();
  drawFrontHair(ctx, look, sway);
  // brows read through the fringe, as they do in a cel
  ctx.save();
  seat();
  const browAlpha = spec.brow > 0.5 ? 1 : 0.55;
  drawBrow(ctx, look, spec, f.far, 1, browAlpha);
  drawBrow(ctx, look, spec, f.near, -1, browAlpha);
  ctx.restore();
  if (look.sides === "drills") {
    drawDrill(ctx, look, -1.3, 0.75, -1, sway);
  }
  if (spec.swollen) {
    drawThrob(ctx, look, spec.swollen);
  }
  if (spec.shade && spec.shade > 0.7) {
    // a cold glint in the eye of someone scheming
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? 0.26 : 0.04;
      const ang = (i / 8) * TAU + state.time * 0.8;
      ctx.lineTo(f.near.x + Math.cos(ang) * r, f.near.y + Math.sin(ang) * r);
    }
    ctx.fill();
  }
  ctx.restore();
};
