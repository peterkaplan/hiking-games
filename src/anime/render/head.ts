import { clamp, hash, TAU } from "../engine/util";
import type { ExprSpec } from "../engine/vocab";
import type { CharState, FaceShape, Look } from "./looks";
import { KEY, lum, mixColor, pathOf, solidInk, toRgb } from "./cel";
import { styleNow } from "./style";
import { brush, flat, ink, type P, pen, smooth, spline, trace, vGrad } from "./pen";
import { LOOK_TABLE } from "./looks";
import { type BackLock, type Behind, BORROWED, type Clump, ELDER_EYES, LONG_BEHIND, NAMED, SHEETS, SHORT_BEHIND, type Sheet, type SheetEye } from "./sheets";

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

/** A bearded man's face: the traced length, the jaw rounded right out under the beard. */
const FAT = fuller(soften(BOY, 0.96), 0.3);

/** A young man's jaw: no fullness and a sharp chin, the lower face drawn in toward it into a V. */
const vJaw = (f: FaceDef): FaceDef => {
  const chin = f.contour.reduce((a, p) => (p[1] > a[1] ? p : a));
  return { ...f, contour: f.contour.map(([x, y]): P => (y > 0.6 ? [x + (chin[0] - x) * 0.12, y] : [x, y])) };
};
const YOUTH = vJaw(soften(BOY, 0.86));
const YOUNG_MAN = vJaw(soften(BOY, 0.9));

/**
 * One person's own bones over the build (Look.face): the jaw widened about
 * the chin below the cheekbones, the face below them lengthened, the nose
 * and mouth carried with it.
 */
const shaped = (f: FaceDef, s: FaceShape | undefined): FaceDef => {
  const jaw = s?.jaw ?? 1;
  const long = s?.chin ?? 1;
  if (jaw === 1 && long === 1) {
    return f;
  }
  const chinX = f.contour.reduce((a, p) => (p[1] > a[1] ? p : a))[0];
  const at = ([x, y]: P): P => {
    if (y <= 0.2) {
      return [x, y];
    }
    const k = Math.min(1, (y - 0.2) / 0.5);
    return [chinX + (x - chinX) * (1 + (jaw - 1) * k), 0.2 + (y - 0.2) * long];
  };
  return { ...f, contour: f.contour.map(at), nose: at(f.nose), mouth: at(f.mouth), ear: f.ear?.map(at) };
};

/** The heads drawn young: the prince's line, and the leads drawn on it. */
const YOUNG_HEADS = new Set(["prince", "kaito", "hero"]);

const faces = new WeakMap<Look, FaceDef>();

const faceOf = (look: Look): FaceDef => {
  const hit = faces.get(look);
  if (hit) {
    return hit;
  }
  let base = GIRL;
  if (look.male && look.extras.includes("beard")) {
    base = FAT;
  } else if (look.male && look.age < 0.7) {
    base = YOUNG_HEADS.has(sheetName(look)) ? YOUTH : YOUNG_MAN;
  } else if (look.male) {
    base = look.sheet === "prince" ? PRINCE : MAN;
  }
  const f = shaped(base, look.face);
  faces.set(look, f);
  return f;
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
const NOSES: Record<string, NoseStyle> = {
  duke: "bridge",
  prince: "hook",
  heroine: "tick",
  villainess: "sharp",
  kaito: "hook",
  hero: "hook",
  king: "bridge",
  noble: "bridge",
  goddess: "tick",
};

/**
 * A nose in a cel is a choice of what to leave out. Each character keeps one
 * recipe, so the faces read apart even at the same angle.
 */
const drawNose = (ctx: Ctx2D, look: Look, nx: number, ny: number) => {
  const style = NOSES[headName(look) ?? look.sheet ?? ""] ?? (look.male ? "hook" : "wedge");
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

const drawFrontHair = (ctx: Ctx2D, look: Look, sway: number, key: P = KEY) => {
  const sheet = sheetOf(look);
  if (sheet) {
    drawSheetFront(ctx, look, sheet, sway, key);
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

/** What tells one look from another in looks.ts, and survives the print finish's recolouring. */
const fingerprint = (look: Look) => `${look.male}|${look.age}|${look.outfit}|${look.accent}|${look.back}|${look.bangs}`;

let castHeads: Map<string, string> | null = null;
/** The looks drawn as extras on video (plain eyes), though they are not crowd extras. */
let plainLooks: Set<string> | null = null;
const PLAIN = ["guard", "servant"];

const castIndex = () => {
  if (!(castHeads && plainLooks)) {
    castHeads = new Map();
    for (const [id, sheet] of Object.entries(NAMED)) {
      const look = LOOK_TABLE[id];
      if (look) {
        castHeads.set(fingerprint(look), sheet);
      }
    }
    plainLooks = new Set(PLAIN.flatMap((id) => (LOOK_TABLE[id] ? [fingerprint(LOOK_TABLE[id] as Look)] : [])));
  }
  return { heads: castHeads, plain: plainLooks };
};

const headNames = new WeakMap<Look, string | null>();

/**
 * The name of the head a look is drawn with: the one its `sheet` names, or the
 * lead's own head when the look is one of the leads (NAMED), else none.
 */
const headName = (look: Look): string | undefined => {
  const done = headNames.get(look);
  if (done !== undefined) {
    return done ?? undefined;
  }
  const own = look.sheet && Object.values(NAMED).includes(look.sheet) ? look.sheet : castIndex().heads.get(fingerprint(look));
  headNames.set(look, own ?? null);
  return own;
};

/** Drawn with an extra's plain eyes: the crowd, and the castle's guards and servant. */
const plainEyes = (look: Look) => Boolean(look.extra) || castIndex().plain.has(fingerprint(look));

/** The name of the sheet a look is drawn from: its own head, its own sheet, or one borrowed for its hairstyle. */
const sheetName = (look: Look) => headName(look) ?? look.sheet ?? BORROWED[look.bangs] ?? "";

/** The character's own sheet, or one borrowed for the face and fringe. */
const sheetOf = (look: Look): Sheet | undefined => SHEETS[sheetName(look)];

const ownSheet = (look: Look): Sheet | undefined => {
  const name = headName(look) ?? look.sheet;
  return name ? SHEETS[name] : undefined;
};

/** Hair moves most at its tips: shift each point by how far along the clump it is. */
const swing = (pts: P[], sway: number, tipLast: boolean): P[] =>
  pts.map(([x, y], i) => {
    const t = pts.length > 1 ? i / (pts.length - 1) : 0;
    const k = tipLast ? t : 1 - t;
    return [x + sway * k * k * 0.5, y];
  });

type ClumpGeo = { L: P[]; R: P[]; poly: P[]; thin?: boolean; gap?: number };

/**
 * A man's fringe is swept locks that reach the brow, two of them crossing it,
 * but none hangs to the nose: past the brow a lock is drawn at half length.
 */
const cropped = (pts: P[]): P[] => pts.map(([x, y]): P => (y > -0.2 && x > -0.5 && x < 0.62 ? [x, -0.2 + (y + 0.2) * 0.5] : [x, y]));

/** Round off a blunt tip: from the end of one edge to the start of the other, a half oval bulging on along the lock. */
const bluntTip = (L: P[], R: P[]): P[] => {
  const a = L.at(-1) ?? [0, 0];
  const b = R.at(0) ?? a;
  const gap = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (gap < 0.005) {
    return [];
  }
  // the way the lock runs at its tip, from the middle a little way back up it
  const k = Math.max(0, L.length - 4);
  const back = mix(L[k] ?? a, R[Math.min(R.length - 1, 3)] ?? b, 0.5);
  const tip = mix(a, b, 0.5);
  const len = Math.hypot(tip[0] - back[0], tip[1] - back[1]) || 1;
  const dir: P = [(tip[0] - back[0]) / len, (tip[1] - back[1]) / len];
  const out: P[] = [];
  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    const bulge = Math.sin(Math.PI * t) * gap * 0.55;
    const m = mix(a, b, t);
    out.push([m[0] + dir[0] * bulge, m[1] + dir[1] * bulge]);
  }
  return out;
};

const clumpGeo = (c: Clump, sway: number, crop = false): ClumpGeo => {
  const L = spline(swing(crop ? cropped(c.l) : c.l, sway, true), false, 12);
  const R = spline(swing(crop ? cropped(c.r) : c.r, sway, false), false, 12);
  return { L, R, poly: [...L, ...bluntTip(L, R), ...R], ...(c.thin ? { thin: true } : {}), ...(c.gap === undefined ? {} : { gap: c.gap }) };
};

/**
 * The colours a head of hair is painted in: where it is lit, its one shade
 * tone, and its ring of light. On black hair a shade one step darker than the
 * hair is lost on a phone (7 L* apart), so black hair is painted a blue-grey
 * where the light falls, its shade halfway from its own colour to its shadow
 * colour (14 L* below the lit tone, about the step fair hair has), and it
 * keeps a broken ring of light in a pale blue.
 */
export type HairPaint = { lit: string; shade: string; ring: string; ringAlpha: number; dark: boolean };

const paintOf = (look: Look): HairPaint => {
  if (lum(look.hair) < 0.2) {
    return { lit: mixColor(look.hair, "#5c6080", 0.42), shade: mixColor(look.hair, look.hairShade, 0.5), ring: mixColor(look.hair, "#8890b8", 0.6), ringAlpha: 0.85, dark: true };
  }
  return { lit: look.hair, shade: look.hairShade, ring: mixColor(look.hair, mixColor(look.hairLight, "#ffffff", 0.25), lum(look.hair) < 0.3 ? 0.4 : 0.72), ringAlpha: 1, dark: false };
};

/** Hair is lit from above: pale at the crown, its own colour through the middle, deeper toward the tips. */
const hairTone = (ctx: Ctx2D, look: Look, y0: number, y1: number) => {
  const paint = paintOf(look);
  return vGrad(ctx, y0, y1, [
    [0, mixColor(paint.lit, look.hairLight, 0.15)],
    [0.45, paint.lit],
    [1, mixColor(paint.lit, paint.shade, 0.75)],
  ]);
};

/** Hair is inked in its own shade tone taken darker, never in black; black hair a little darker than its own colour. */
const hairInk = (look: Look) =>
  lum(look.hair) < 0.2 ? mixColor(look.hairShade, look.hairLine, 0.3) : mixColor(look.hairShade, lum(look.hairShade) < 0.2 ? "#5a5870" : "#2a1420", lum(look.hairShade) < 0.2 ? 0.3 : 0.38);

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
/** On black hair the ring is broken where the locks part: these stretches of it, from the near end to the far. */
const RING_PIECES: [number, number][] = [
  [0.05, 0.27],
  [0.33, 0.6],
  [0.66, 0.9],
];

const drawHalo = (ctx: Ctx2D, look: Look, lift = 0, own?: HairPaint) => {
  const paint = own ?? paintOf(look);
  const steps = 22;
  const pieces = paint.dark ? RING_PIECES : [[0, 1] as [number, number]];
  ctx.save();
  ctx.globalAlpha = paint.ringAlpha;
  for (const [t0, t1] of pieces) {
    const top: P[] = [];
    const bottom: P[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = t0 + ((t1 - t0) * i) / steps;
      const x = -1.0 + t * 1.78;
      const dx = x + 0.08;
      const y = -1.02 + dx * dx * 0.46 + lift;
      // widest ahead of the parting, gone at both ends (and at both ends of each piece)
      const body = Math.sin(Math.PI * t) ** 0.7 * (pieces.length > 1 ? Math.sin((Math.PI * i) / steps) ** 0.5 : 1);
      const tooth = [1, 0.35, 0.8, 0.3, 0.95, 0.5, 0.7, 0.25, 0.9, 0.4, 0.6][Math.round(t * steps) % 11] ?? 0.5;
      top.push([x, y - 0.035 * body]);
      bottom.push([x + 0.02, y + (0.04 + 0.12 * tooth) * body]);
    }
    // an opaque lighter tone of the hair, laid under the lines
    flat(ctx, [...top, ...bottom.reverse()], paint.ring);
  }
  ctx.restore();
};

/**
 * The hair that falls behind the head and down the back, on video: the hair's
 * own colour, deeper toward the tips, with one shade tone where it falls
 * behind the neck (broken where the locks end) and on the far side of the
 * head; a line from each tip back up into the mass.
 */
const NAPE_SHADE: P[] = [
  [-0.6, 0.1],
  [-0.5, 0.8],
  [-0.64, 1.3],
  [-0.48, 2.0],
  [-0.62, 2.6],
  [-0.46, 3.4],
  [-0.6, 4.2],
  [-0.5, 6],
  [0.86, 6],
  [0.98, 4.2],
  [0.84, 3.4],
  [1.0, 2.6],
  [0.86, 2.0],
  [1.0, 1.3],
  [0.88, 0.8],
  [1.0, 0.1],
];

const drawBackFall = (ctx: Ctx2D, look: Look, sheet: Sheet, back: P[], hang: (pts: P[]) => P[]) => {
  const line = hairInk(look);
  const { lit, shade } = paintOf(look);
  const bottom = Math.max(...back.map((p) => p[1]));
  flat(
    ctx,
    back,
    vGrad(ctx, -1.7, bottom, [
      [0, mixColor(lit, look.hairLight, 0.15)],
      [0.55, lit],
      [1, mixColor(lit, shade, 0.75)],
    ])
  );
  ctx.save();
  pathOf(ctx, back);
  ctx.clip();
  flat(ctx, NAPE_SHADE, shade);
  // the far side's shade on the head; below the jaw the hair falls into the light again
  ctx.beginPath();
  ctx.rect(-60, -60, 120, 60.5);
  ctx.clip();
  for (const shape of sheet.shade) {
    flat(ctx, shape, shade);
  }
  for (const strand of sheet.back.strands) {
    const pts = spline(hang(strand), false, 12);
    // the lock's own shadow beside its line, then the line from the tip up
    brush(ctx, pts.map(([x, y]): P => [x + 0.05, y + 0.02]), { w: [0, 0.05, 0.08, 0.06, 0], color: shade });
    brush(ctx, pts, { w: [0, 0.008, 0.016, 0.02, 0], color: line });
  }
  ctx.restore();
  for (const [a, b] of sheet.back.flicks) {
    const L = spline(hang(a), false, 10);
    const R = spline(hang(b), false, 10);
    flat(ctx, [...L, ...R], shade);
    brush(ctx, L, { w: [0, 0.022, 0.028, 0.006], color: line });
    brush(ctx, R, { w: [0.006, 0.02, 0.014, 0], color: line });
  }
  ctx.save();
  ctx.strokeStyle = line;
  ctx.lineWidth = 0.03;
  ctx.lineJoin = "round";
  pathOf(ctx, back);
  ctx.stroke();
  ctx.restore();
};

const drawSheetBack = (ctx: Ctx2D, look: Look, sheet: Sheet, sway: number) => {
  const hang = (pts: P[]): P[] => pts.map(([x, y]) => [x + sway * Math.max(0, y) * 0.12, y]);
  const dome = spline(sheet.dome, false, 12);
  const far = spline(hang(sheet.back.far), false, 12);
  const near = spline(hang(sheet.back.near), false, 12);
  const back = [...dome, ...far, ...hang(sheet.back.hem ?? []), ...near];
  if (styleNow() !== "manga") {
    drawBackFall(ctx, look, sheet, back, hang);
    return;
  }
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

/** How far above the higher of its two tips each gap between fringe locks runs, near side to far. */
const GAP_DEPTH = [0.22, 0.17, 0.27, 0.2, 0.25, 0.18, 0.29];

/** A lock hanging lower than this is a side lock: the edge of the mass meets it here, not at its tip. */
const GAP_FLOOR = 0.1;

/** The point down the middle of a lock at height y (or its tip, if it ends above y). */
const lockAt = (c: ClumpGeo, y: number): P => {
  const tip = c.L.at(-1) ?? [0, 0];
  if (tip[1] <= y) {
    return tip;
  }
  const n = c.L.length;
  const m = c.R.length;
  for (let i = n - 1; i > 0; i -= 1) {
    const a = c.L[i] ?? tip;
    if (a[1] <= y) {
      const b = c.R[Math.min(m - 1, Math.round(((n - 1 - i) / (n - 1)) * (m - 1)))] ?? a;
      return [(a[0] + b[0]) / 2, y];
    }
  }
  return tip;
};

/** Where a path running from root to tip crosses height y: the first crossing from its tip end, or its nearer end. */
const xAtY = (pts: P[], y: number): number => {
  for (let i = pts.length - 1; i > 0; i -= 1) {
    const a = pts[i - 1] ?? [0, 0];
    const b = pts[i] ?? a;
    if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) {
      return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
    }
  }
  const first = pts.at(0) ?? [0, 0];
  const last = pts.at(-1) ?? first;
  return Math.abs(first[1] - y) < Math.abs(last[1] - y) ? first[0] : last[0];
};

/** The stretch of a root-to-tip path lying between heights y and floor, in order down toward the tip. */
const below = (pts: P[], y: number, floor: number): P[] => pts.filter((p) => p[1] > y && p[1] < floor);

/** A lock's two edges as paths from root to tip, the one on the near side (smaller x) first. */
const edgesOf = (c: ClumpGeo, y: number): [P[], P[]] => {
  const a = c.L;
  const b = c.R.slice().reverse();
  return xAtY(a, y) <= xAtY(b, y) ? [a, b] : [b, a];
};

/** How tall the point closing each gap between two locks is. */
const CUSP = 0.06;

/**
 * The lower edge of the hair mass behind a fringe, far side to near. It runs
 * down the edge of each lock to its tip (or, for a side lock, to its middle at
 * the level of the others' tips, where the lock hides it), and up the edge of
 * the next lock to a point 0.15 to 0.3 above the higher of the two tips: the
 * skin shows between the locks in gaps bounded by the locks' own edges and
 * closed in a cusp, never under a straight cut.
 */
const capEdge = (sheet: Sheet, fringe: ClumpGeo[]): P[] => {
  const start = sheet.hairline[0] ?? [0.8, -0.7];
  const end = sheet.hairline.at(-1) ?? [-1.14, 0.1];
  const locks = fringe
    .filter((c) => !c.thin)
    .map((c) => {
      const anchor = lockAt(c, GAP_FLOOR);
      const [near, far] = edgesOf(c, anchor[1] - 0.15);
      return { anchor, near, far, gap: c.gap };
    })
    .sort((a, b) => b.anchor[0] - a.anchor[0]);
  if (locks.length === 0) {
    return spline(browLine(sheet), false, 10);
  }
  const edge: P[] = [start];
  for (const [i, k] of locks.entries()) {
    edge.push(k.anchor);
    const next = locks[i + 1];
    if (!next) {
      break;
    }
    const depth = k.gap ?? GAP_DEPTH[i % GAP_DEPTH.length] ?? 0.2;
    const apexY = Math.max(-0.86, Math.min(k.anchor[1], next.anchor[1]) - depth);
    const shoulder = apexY + CUSP;
    const xa = xAtY(k.near, shoulder);
    const xb = xAtY(next.far, shoulder);
    // up this lock's near edge to the shoulder of the gap
    edge.push([xAtY(k.near, k.anchor[1] - 0.001), k.anchor[1]]);
    edge.push(...below(k.near, shoulder, k.anchor[1]).reverse());
    edge.push([xa, shoulder]);
    if (xa - xb > 0.02) {
      // the gap closes in a round arch, not a point
      for (const t of [0.15, 0.3, 0.5, 0.7, 0.85]) {
        edge.push([xa + (xb - xa) * t, shoulder - (shoulder - apexY) * Math.sin(Math.PI * t) ** 0.5]);
      }
    }
    edge.push([xb, shoulder]);
    // and down the next lock's far edge to its tip
    edge.push(...below(next.far, shoulder, next.anchor[1]));
    edge.push([xAtY(next.far, next.anchor[1] - 0.001), next.anchor[1]]);
  }
  edge.push(end);
  return edge;
};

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

/** The lowest point of each tooth along the under-layer's edge, left to right. */
const UNDER_TEETH = [0.12, 0.08, 0.15, 0.1, 0.13, 0.09];

/**
 * The hair beneath the top layer: everything below a line that rises round
 * the head, its upper edge broken into teeth where the locks above end. Drawn
 * on the mass before the locks, so it shows only between and beside them.
 */
const underLayer = (drop = 0): P[] => {
  const n = UNDER_TEETH.length * 2;
  const edge: P[] = [];
  for (let i = 0; i <= n; i += 1) {
    const x = -1.8 + (i / n) * 3.6;
    const base = -0.95 + drop + 0.25 * x * x;
    edge.push([x, i % 2 === 1 ? base - (UNDER_TEETH[(i - 1) / 2] ?? 0.1) : base]);
  }
  return [...edge, [1.8, 8], [-1.8, 8]];
};

/** Face units per head radius: a lock's shadow falls a tenth of a head radius from it. */
const DROP = 0.1 / FACE_SCALE;

/** How far down a lock (0 root, 1 tip) its shadows begin. */
const SHADE_FROM = 0.3;

/** The part of a lock below SHADE_FROM, to which its shadows are cut: above it, where all the locks meet, they would trace every edge in a hairline. */
const lowerOf = (c: ClumpGeo): P[] => slid(c, 0, 0, SHADE_FROM);

/** How much of a lock's shadow there is along it: none at the root, where all the locks meet, all of it from a little past halfway. */
const ramp = (t: number) => {
  const k = Math.min(1, Math.max(0, (t - SHADE_FROM) / 0.36));
  return k * k * (3 - 2 * k);
};

/**
 * The lock moved by (dx, dy) at its tip and not at all at its root, so a
 * shadow cut with it fades out toward the crown; only the part of it from
 * `from` (0 root, 1 tip) down.
 */
const slid = (c: ClumpGeo, dx: number, dy: number, from = 0): P[] => {
  const n = c.L.length;
  const m = c.R.length;
  const out: P[] = [];
  for (const [i, [x, y]] of c.L.entries()) {
    const t = i / (n - 1);
    if (t >= from) {
      const k = ramp(t);
      out.push([x + dx * k, y + dy * k]);
    }
  }
  for (const [j, [x, y]] of c.R.entries()) {
    const t = 1 - j / (m - 1);
    if (t >= from) {
      const k = ramp(t);
      out.push([x + dx * k, y + dy * k]);
    }
  }
  return out;
};

/** The hair in front of the face as shapes: the mass (its lower edge cut by the gaps between the locks), the locks over it, and the tufts on its outline. */
type FrontHair = { cap: P[]; locks: ClumpGeo[]; tufts: ClumpGeo[] };

/**
 * A thin strand cut where it would cross under `ceiling` (a height for each
 * x), its tip rounded off there: a strand laid over the eye stops above the
 * lash instead of running on into the eye.
 */
const trimThin = (c: ClumpGeo, ceiling: (x: number) => number): ClumpGeo => {
  const over = (p: P) => p[1] > ceiling(p[0]);
  const cut = (a: P, b: P): P => {
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 12; k += 1) {
      const m = (lo + hi) / 2;
      if (over(mix(a, b, m))) {
        hi = m;
      } else {
        lo = m;
      }
    }
    return mix(a, b, lo);
  };
  const i = c.L.findIndex(over);
  const j = c.R.findLastIndex(over);
  if (i <= 0 || j < 0 || j >= c.R.length - 1) {
    return c;
  }
  const L = [...c.L.slice(0, i), cut(c.L[i - 1] ?? [0, 0], c.L[i] ?? [0, 0])];
  const R = [cut(c.R[j + 1] ?? [0, 0], c.R[j] ?? [0, 0]), ...c.R.slice(j + 1)];
  return { ...c, L, R, poly: [...L, ...bluntTip(L, R), ...R] };
};

const frontHair = (sheet: Sheet, sway: number, crop: boolean, ceiling?: (x: number) => number): FrontHair => {
  const locks = [...(sheet.temple ?? []), ...sheet.fringe].map((c) => {
    const g = clumpGeo(c, sway, crop);
    return g.thin && ceiling ? trimThin(g, ceiling) : g;
  });
  const tufts = (sheet.crown ?? []).map((c) => clumpGeo(c, sway * 0.4, false));
  const dome = spline(sheet.dome, false, 12);
  const brow = sheet.bare ? spline(sheet.hairline, false, 10) : capEdge(sheet, locks);
  return { cap: [...dome, ...brow], locks, tufts };
};

/** A path with its first `skip` face units cut off: a line that starts clear of the whorl instead of in it. */
const trimStart = (pts: P[], skip: number): P[] => {
  let run = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1] ?? [0, 0];
    const b = pts[i] ?? a;
    const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (run + step >= skip) {
      const k = (skip - run) / (step || 1);
      return [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], ...pts.slice(i)];
    }
    run += step;
  }
  return pts.slice(-2);
};

/** A lock that hangs darkens over its last quarter toward its tip. */
const tipGrade = (ctx: Ctx2D, look: Look, c: ClumpGeo) => {
  const root = c.L.at(0) ?? [0, 0];
  const tip = c.L.at(-1) ?? [0, 0];
  if (tip[1] < root[1] + 0.1) {
    return;
  }
  const from: P = [root[0] + (tip[0] - root[0]) * 0.75, root[1] + (tip[1] - root[1]) * 0.75];
  const g = ctx.createLinearGradient(from[0], from[1], tip[0], tip[1]);
  const paint = paintOf(look);
  const deep = mixColor(paint.lit, paint.shade, 0.35);
  g.addColorStop(0, alphaOf(deep, 0));
  g.addColorStop(1, deep);
  flat(ctx, c.poly, g);
};

/** Twice the signed area of a closed outline: its sign is the way round it runs. */
const area2 = (pts: P[]) => {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
    const p = pts[i] ?? [0, 0];
    const q = pts[j] ?? [0, 0];
    a += (q[0] - p[0]) * (q[1] + p[1]);
  }
  return a;
};

/**
 * One path of several closed outlines, to clip to their union. Each is traced
 * the same way round: under the non-zero rule two outlines running opposite
 * ways cancel where they overlap, and the clip would have holes there.
 */
const union = (ctx: Ctx2D, shapes: P[][]) => {
  ctx.beginPath();
  for (const s of shapes) {
    trace(ctx, area2(s) < 0 ? s.slice().reverse() : s);
    ctx.closePath();
  }
};

/** Extras worn over the crown (drawn in accessories), under which the hair's ring of light would not show. */
const HATS = new Set(["helmet", "servcap"]);

/**
 * The hair in front of the face, as a key animator draws it: one flat colour
 * that runs a little deeper toward the tips; one shade tone in designed
 * shapes (the hair under the top layer, the shadow each lock throws on the
 * hair beneath it, the far side of the head); the ring of light on all but
 * black hair; and a line from each lock's tip back up into the mass. The
 * outline is broken by clumps at the crown and over the ears.
 */
const drawSheetFront = (ctx: Ctx2D, look: Look, sheet: Sheet, sway: number, key: P) => {
  const { cap, locks, tufts } = frontHair(sheet, sway, look.male && !sheet.uncut, strandCeiling(look, sheet));
  const paint = paintOf(look);
  const all = [...tufts, ...locks];
  const shapes = [cap, ...all.map((c) => c.poly)];
  const ys = shapes.flat().map((p) => p[1]);
  const tone = hairTone(ctx, look, Math.min(...ys), Math.max(...ys));
  const line = hairInk(look);
  // ink first, colour second: every shape is outlined, then the colour of the
  // whole mass goes over the top, so only the silhouette and the tips keep
  // their line and the hair reads as one head of hair
  ctx.save();
  ctx.strokeStyle = line;
  ctx.lineJoin = "round";
  ctx.lineWidth = STRAND_INK;
  for (const s of shapes) {
    pathOf(ctx, s);
    ctx.stroke();
  }
  ctx.restore();
  flat(ctx, cap, tone);
  for (const c of tufts) {
    flat(ctx, c.poly, tone);
  }
  // the layer under the top one; on a head with no fringe it shows only at
  // the sides, where the hair combed back turns under over the ears
  ctx.save();
  union(ctx, [cap, ...tufts.map((c) => c.poly)]);
  ctx.clip();
  flat(ctx, underLayer(sheet.bare ? 0.3 : 0), paint.shade);
  ctx.restore();
  for (const c of locks) {
    flat(ctx, c.poly, tone);
    tipGrade(ctx, look, c);
  }
  ctx.save();
  union(ctx, shapes);
  ctx.clip();
  // each lock's shadow, thrown away from the key light: on the hair under
  // it, and on its own side turned from the light (the lock less itself
  // moved toward the light); both fade out toward the root
  const [dx, dy] = [-key[0] * DROP, -key[1] * DROP];
  for (const c of locks) {
    const low = lowerOf(c);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-60, -60, 120, 120);
    trace(ctx, c.poly);
    ctx.closePath();
    ctx.clip("evenodd");
    // the lock's lower part moved, and nothing above it
    flat(ctx, slid(c, dx, dy, SHADE_FROM), paint.shade);
    ctx.restore();
    ctx.save();
    pathOf(ctx, low);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(-60, -60, 120, 120);
    trace(ctx, slid(c, -dx, -dy));
    ctx.closePath();
    ctx.fillStyle = paint.shade;
    ctx.fill("evenodd");
    ctx.restore();
  }
  // the far side of the head, and any shape the sheet designs
  for (const shape of sheet.shade) {
    flat(ctx, shape, paint.shade);
  }
  // no ring of light under a cap or helmet, where the crown it rings is covered and only flecks show
  if (!look.extras.some((x) => HATS.has(x))) {
    drawHalo(ctx, look, sheet.ringLift ?? 0);
  }
  // a line from each lock's tip back up into the mass, fading before the root
  for (const c of all) {
    const n = c.L.length;
    const m = c.R.length;
    brush(ctx, c.L.slice(Math.floor(n * 0.35)), { w: [0, 0.016, 0.02, 0.008], color: line });
    brush(ctx, c.R.slice(0, Math.ceil(m * 0.65)), { w: [0.008, 0.02, 0.016, 0], color: line });
  }
  // combed lines: ink on fair hair; on dark hair, where ink would not show, the light catching the ridges
  const comb = paint.dark ? paint.ring : line;
  for (const strand of sheet.combed ?? []) {
    brush(ctx, spline(strand, false, 12), { w: [0.006, 0.018, 0.016, 0.004], color: comb });
  }
  // a lock line inside each clump of the crown, from near its tip back down it
  for (const strand of sheet.tipLines ?? []) {
    brush(ctx, spline(strand, false, 8), { w: [0, 0.016, 0.014, 0], color: line });
  }
  // the flow over the crown: curved lines that start clear of the whorl and taper at both ends
  for (const strand of sheet.strands) {
    brush(ctx, trimStart(spline(strand, false, 12), 0.2), { w: [0, 0.012, 0.016, 0.012, 0], color: line });
  }
  ctx.restore();
  for (const hair of sheet.loose) {
    brush(ctx, spline(swing(hair, sway * 2, true), false, 10), { w: [0.012, 0.012, 0], color: line });
  }
};

// ---------------------------------------------------------------- eyes

/**
 * What the cast puts on a figure's state for its face, when it has it: where
 * the eyes look ([-1, 1] each way, + toward where the head is turned and
 * down), how far the upper lids are down (0 open, 1 shut), which of the three
 * mouth drawings is up (0 shut, 1 half, 2 open), and the key light on screen,
 * already mirrored with the figure. Each one has a fallback here.
 */
export type FaceInputs = {
  gaze?: [number, number];
  lid?: number;
  mouthLevel?: 0 | 1 | 2;
  key?: [number, number];
};

export type FaceState = CharState & FaceInputs;

/** Without a gaze the eyes look a little ahead, where the head is turned: at whoever the figure faces. */
const GAZE: [number, number] = [0.3, 0];
/**
 * How far across its white an iris goes for a gaze: up to GAZE's 0.3 a quarter of the way short of the corner at
 * full; past it (a look turned well away from the lens, engine/camera.ts) on into the corner, until at 1 it is
 * tucked under the lid there, a fifth of itself hidden: big irises leave a small white, and without it they
 * hardly moved.
 */
const irisAcross = (g: number, room: number, rx: number) => {
  const past = Math.max(0, Math.abs(g) - GAZE[0]) / (1 - GAZE[0]);
  return g * room * 0.75 + Math.sign(g) * past * (room * 0.25 + rx * 0.2);
};

/** The blink, as TV anime times it on 24 frames: half lid, shut for two, half lid. */
const BLINK = [0.55, 1, 1, 0.55];

/**
 * The upper lid, 0 open to 1 shut. Given on the state, it is used as it is;
 * without it the figure blinks on its own seeded rhythm, every 2.2 to 5.5 s,
 * never in its first 0.8 s after a cut or a new pose (so a short shot never
 * blinks), and never through a scream or a fright.
 */
export const lidOf = (state: FaceState): number => {
  if (state.lid !== undefined) {
    return Math.min(1, Math.max(0, state.lid));
  }
  const { spec } = state;
  if (spec.brow > 0.6 || spec.open > 1.1) {
    return 0;
  }
  let start = hash(`${state.seed}:blink`) * 2.2;
  for (let n = 0; n < 200; n += 1) {
    const next = start + 2.2 + 3.3 * hash(`${state.seed}:${n}`);
    if (state.time < next) {
      break;
    }
    start = next;
  }
  const since = state.time - start;
  // only on a timeline: a model sheet or a still with no cut to count from keeps its eyes open
  if (state.kick === undefined || since < 0 || state.kick - since < 0.8) {
    return 0;
  }
  return BLINK[Math.floor(since * 24 + 1e-6)] ?? 0;
};

/** A colour at the given opacity, whatever form it was written in. */
const alphaOf = (color: string, a: number) => {
  const [r, g, b] = toRgb(color);
  return `rgba(${r},${g},${b},${a})`;
};

/** One lash colour for the whole cast: the iris's own dark taken toward a brown-red, never black and never the hair's. */
const lashInk = (look: Look) => mixColor(look.eyeDark, "#2a1418", 0.55);

/** The lash's thickness from the inner corner to the outer, in face units: heaviest over the outer third. */
const LASH_PROFILE = [0.012, 0.03, 0.045, 0.055, 0.06, 0.04];

const profileAt = (w: number[], t: number) => {
  const k = Math.min(1, Math.max(0, t)) * (w.length - 1);
  const i = Math.min(w.length - 2, Math.floor(k));
  const a = w[i] ?? 0;
  const b = w[i + 1] ?? a;
  return a + (b - a) * (k - i);
};

/** The height of a polyline at x, between its points; beyond its ends, the nearer end's. */
const yAt = (pts: P[], x: number) => {
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1] ?? [0, 0];
    const b = pts[i] ?? [0, 0];
    if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) {
      return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
    }
  }
  const first = pts.at(0) ?? [0, 0];
  const last = pts.at(-1) ?? [0, 0];
  return Math.abs(first[0] - x) < Math.abs(last[0] - x) ? first[1] : last[1];
};

/** The unit normal of a polyline at point i, turned to point down the page. */
const downNormal = (pts: P[], i: number): P => {
  const a = pts[Math.max(0, i - 1)] ?? [0, 0];
  const b = pts[Math.min(pts.length - 1, i + 1)] ?? [0, 0];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  return ny < 0 ? [-nx, -ny] : [nx, ny];
};

/**
 * The upper lash as one filled crescent: the lid line on top, the same line
 * dropped into the eye by the thickness profile underneath, and past the
 * outer corner a wing that turns down to a point.
 */
const lashCrescent = (U: P[], thick: (t: number) => number, wing: number): P[] => {
  const n = U.length;
  const under: P[] = U.map(([x, y], i): P => {
    const [nx, ny] = downNormal(U, i);
    const th = thick(i / (n - 1));
    return [x + nx * th, y + ny * th];
  });
  const last = U.at(-1) ?? [0, 0];
  const before = U.at(-4) ?? last;
  const dx = last[0] - before[0];
  const dy = last[1] - before[1];
  const len = Math.hypot(dx, dy) || 1;
  const tip: P = [last[0] + (dx / len) * wing, last[1] + (dy / len) * wing + wing * 0.55];
  return wing > 0 ? [...U, tip, ...under.reverse()] : [...U, ...under.reverse()];
};

type IrisSpot = { cx: number; cy: number; rx: number; ry: number };

/**
 * The iris in three bands, as a TV anime cel paints it: a hard dark band
 * under the lid over the top 38%, the eye's own colour through the middle,
 * and light coming back up through the bottom; a small upright pupil; a rim.
 * An extra gets one solid dark iris and nothing else.
 */
const drawIrisBands = (ctx: Ctx2D, look: Look, spec: ExprSpec, s: IrisSpot, extra: boolean) => {
  const { cx, cy, rx, ry } = s;
  if (extra) {
    ctx.fillStyle = look.eyeDark;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.7, ry * 0.7, 0, 0, TAU);
    ctx.fill();
    return;
  }
  const top = cy - ry;
  ctx.fillStyle = look.eye;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the light coming back up: from the eye's colour at 70% down to its light at the bottom
  const low = ctx.createLinearGradient(0, top + ry * 1.4, 0, top + ry * 2);
  low.addColorStop(0, look.eye);
  low.addColorStop(1, look.eyeLight);
  ctx.fillStyle = low;
  ctx.fillRect(cx - rx, top + ry * 1.4, rx * 2, ry * 0.6 + 0.01);
  const bloom = ctx.createRadialGradient(cx, top + ry * 1.78, 0, cx, top + ry * 1.78, rx * 0.85);
  const glow = mixColor(look.eyeLight, "#ffffff", 0.4);
  bloom.addColorStop(0, glow);
  bloom.addColorStop(0.55, glow);
  bloom.addColorStop(1, alphaOf(glow, 0));
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = bloom;
  ctx.fillRect(cx - rx, top + ry * 1.1, rx * 2, ry * 0.9 + 0.01);
  ctx.globalAlpha = 1;
  // the lid's shadow: one hard-edged band over the top 38%, its lower edge following the lid
  const band = ry * 1.1;
  ctx.fillStyle = look.eyeDark;
  ctx.beginPath();
  ctx.ellipse(cx, top + ry * 0.76 - band, rx * 1.6, band, 0, 0, TAU);
  ctx.fill();
  // a small upright pupil, a deeper tone of the iris
  ctx.fillStyle = mixColor(look.eyeDark, "#120a14", 0.5);
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.04, rx * 0.16, ry * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = look.eyeDark;
  ctx.lineWidth = 0.01;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.stroke();
  if (spec.sparkle) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(cx - rx * 0.1, cy + ry * 0.62, rx * 0.12, 0, TAU);
    ctx.arc(cx + rx * 0.5, cy - ry * 0.1, rx * 0.1, 0, TAU);
    ctx.fill();
  }
};

/** Two highlights, the big one up toward the light and a dot below across from it; drawn over the lash. */
/** The width of the ink line round every shape of hair. */
const STRAND_INK = 0.032;

/**
 * The ground a closed line covers when inked `half` either side of it, as
 * one path (a quad along each segment and a disc at each corner, all wound
 * the same way so they add up under the nonzero rule).
 */
const inkRegion = (ctx: Ctx2D, poly: P[], half: number) => {
  const wound = (pts: P[]) => (area2(pts) < 0 ? pts.slice().reverse() : pts);
  const n = poly.length;
  for (let i = 0; i < n; i += 1) {
    const a = poly[i] ?? [0, 0];
    const b = poly[(i + 1) % n] ?? a;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > 1e-6) {
      const nx = (-(b[1] - a[1]) / len) * half;
      const ny = ((b[0] - a[0]) / len) * half;
      trace(ctx, wound([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]));
      ctx.closePath();
    }
    trace(ctx, wound(Array.from({ length: 8 }, (_, k): P => [a[0] + Math.cos((k * TAU) / 8) * half, a[1] + Math.sin((k * TAU) / 8) * half])));
    ctx.closePath();
  }
};

/** The highlights of the eyes drawn so far in this head, where they were drawn. */
let eyeLights: { m: DOMMatrix; white: P[]; spot: IrisSpot }[] = [];

/**
 * The highlights again, over the thin strands of hair (in the hair's units,
 * under transform `m`) where those cross an eye: light sits on top of
 * everything in a cel, so a strand over the eye never cuts a highlight.
 */
const lightsOverStrands = (ctx: Ctx2D, m: DOMMatrix, strands: P[][]) => {
  if (strands.length === 0) {
    return;
  }
  for (const light of eyeLights) {
    ctx.save();
    ctx.setTransform(m);
    ctx.beginPath();
    for (const poly of strands) {
      // the strand as drawn: its shape and the ink line round it, and a hair over for its soft edge
      inkRegion(ctx, poly, STRAND_INK / 2 + 0.006);
    }
    ctx.clip();
    ctx.setTransform(light.m);
    pathOf(ctx, light.white);
    ctx.clip();
    drawHighlights(ctx, light.spot);
    ctx.restore();
  }
};

const drawHighlights = (ctx: Ctx2D, s: IrisSpot) => {
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(s.cx - s.rx * 0.32, s.cy - s.ry * 0.42, s.rx * 0.3, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s.cx + s.rx * 0.28, s.cy + s.ry * 0.05, s.rx * 0.1, 0, TAU);
  ctx.fill();
};

/** How an eye is drawn for this look: men's lashes lighter than women's, extras plainer than either. */
type EyeKind = { male: boolean; extra: boolean; iris: number; gaze: [number, number] };

/** A dead stare (`dead`): the iris gone to a dark ring. Every other blank stare is a shrunken iris that keeps its light. */
const deadStare = (spec: ExprSpec) => Boolean(spec.blank && spec.gloom);

/** A woman's lash from the inner corner to the outer: nothing at the inner end, heaviest over the outer third. */
const LASH_PROFILE_F = [0, 0.03, 0.045, 0.055, 0.06, 0.04];

/** Where a woman's lash starts: the first point of the lid inside the top 30% of the eye, so the lash never runs down the inner corner. */
const lashStart = (U: P[], top: number, bottom: number) => {
  const limit = top + 0.3 * (bottom - top);
  const i = U.findIndex((p) => p[1] <= limit);
  return Math.max(0, Math.min(U.length - 4, i));
};

/**
 * The iris's half-height. A man's is set by its width; a woman's by her own
 * eye's white, hanging from the lash with its bottom 0.04 above the lower lid,
 * so both eyes fill the same share of their whites.
 */
const irisHeight = (male: boolean, rx: number, room: number) => {
  if (male) {
    return Math.min(rx * 1.5, Math.max(rx * 1.3, room / 1.75));
  }
  return Math.max(rx * 1.1, room / 1.7);
};

/**
 * One eye from its sheet. `sy` is how much taller than traced the eye is being
 * drawn, so the lash keeps its designed thickness in face units. A woman's far
 * eye is given the near eye's half-width, `nearHalfW`: its iris is the near
 * one turned away, not one sized to the narrow white alone.
 */
const drawSheetEye = (ctx: Ctx2D, look: Look, spec: ExprSpec, e: SheetEye, open: number, lid: number, kind: EyeKind, sy = 1, nearHalfW = 0) => {
  const squash = (pts: P[], k: number): P[] => pts.map(([x, y]) => [x, y * k]);
  const U0 = spline(squash(e.upper, open), false, 10);
  const L = spline(squash(e.lower, 0.55 + 0.45 * open), false, 10);
  // the lid coming down: the upper line drops toward the lower by `lid` of the eye's height
  const U = lid > 0 ? U0.map(([x, y]): P => [x, y + lid * (yAt(L, x) - y)]) : U0;
  const white = [...U, ...L];
  const inner = U0.at(0) ?? [0, 0];
  const outer = U0.at(-1) ?? [0, 0];
  const xs = U0.map((p) => p[0]);
  const halfW = (Math.max(...xs) - Math.min(...xs)) / 2;
  const mid = (Math.max(...xs) + Math.min(...xs)) / 2;
  const tAt = (x: number) => (x - inner[0]) / (outer[0] - inner[0] || 1);
  const weight = ((kind.extra ? 0.6 : 1) * (kind.male ? 0.85 : 1.15) * (1 + lid * 0.4)) / sy;
  const profile = kind.male ? LASH_PROFILE : LASH_PROFILE_F;
  const thick = (t: number) => profileAt(profile, t) * weight;
  flat(ctx, white, "#ffffff");
  ctx.save();
  pathOf(ctx, white);
  ctx.clip();
  // the lid's shadow on the white: a cool band under the lash
  const shadow: P[] = [...U, ...U.slice().reverse().map(([x, y]): P => [x, y + thick(tAt(x)) + 0.05])];
  flat(ctx, shadow, "rgba(120,104,170,0.22)");
  // the iris hangs from the lash: 15% of it under the lash, at 60% of the eye's width
  const small = spec.iris < 0.8 || (spec.blank && !deadStare(spec));
  const irisK = spec.blank && !deadStare(spec) ? Math.min(spec.iris, 0.42) : spec.iris;
  // the far eye's iris foreshortened from the near one's, as wide as its white leaves room for
  const span = nearHalfW > 0 ? Math.min((halfW * 0.8) / 0.6, Math.max(halfW, nearHalfW * 0.75)) : halfW;
  // and never wider than 72% of its own white, so white still shows either side of it
  const rx = Math.min(0.6 * span * irisK * kind.iris, nearHalfW > 0 ? 0.72 * halfW * irisK : Number.POSITIVE_INFINITY);
  const lashLow = yAt(U0, mid) + thick(tAt(mid)) / (1 + lid * 0.4);
  // a tall eye takes a taller iris, so it still reaches down to the lower lid
  const ry = small ? rx * 1.12 : irisHeight(kind.male, rx, yAt(L, mid) - 0.04 / sy - lashLow);
  const gx = irisAcross(kind.gaze[0], Math.max(0, halfW - rx), rx);
  const gy = kind.gaze[1] * ry * 0.2;
  const cy = small ? (yAt(U0, mid) + yAt(L, mid)) / 2 + 0.01 : lashLow - ry * 0.3 + ry;
  const spot: IrisSpot = { cx: mid + gx, cy: cy + gy, rx, ry };
  if (deadStare(spec)) {
    ctx.strokeStyle = look.eyeDark;
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    ctx.ellipse(spot.cx, (yAt(U0, mid) + yAt(L, mid)) / 2, rx * 0.8, Math.min(rx * 1.04, ry * 0.8), 0, 0, TAU);
    ctx.stroke();
  } else {
    drawIrisBands(ctx, look, spec, spot, kind.extra);
  }
  ctx.restore();
  const lash = lashInk(look);
  // the bottom of the white is closed in a pale skin line, so it does not run out into the cheek
  brush(ctx, L, { w: [0.006, 0.008, 0.008, 0.006], color: mixColor(look.skin, look.skinLine, 0.35) });
  // the lower lid itself: only a short stroke at the outer corner
  brush(ctx, L.slice(0, Math.max(2, Math.round(L.length * 0.35))), { w: [0.009, 0.009, 0.004], color: look.skinLine, alpha: 0.7 });
  // the crease above the lid
  if (!kind.extra) {
    const crease = spline(squash(e.crease, open), false, 8);
    if (kind.male) {
      brush(ctx, crease.slice(Math.floor(crease.length * 0.4)), { w: [0, 0.008, 0.008, 0], color: look.skinLine, alpha: 0.35 });
    } else {
      // a woman's crease rides just above her lash, over its outer part short of the wing:
      // traced higher it floated under the brow and read as a second brow
      const lift = 0.028 / sy;
      const fold = U0.slice(Math.floor(U0.length * 0.3), Math.ceil(U0.length * 0.9)).map(([x, y]): P => [x, y - thick(tAt(x)) - lift]);
      brush(ctx, fold, { w: [0, 0.011, 0.01, 0.004], color: lash, alpha: 0.5 });
    }
  }
  if (kind.male) {
    flat(ctx, lashCrescent(U, thick, kind.extra ? 0 : 0.05), lash);
  } else {
    // a woman's lash starts thin inside the top of the eye; below it the white is closed by a fine line
    const top = Math.min(...U.map((p) => p[1]));
    const bottom = Math.max(...L.map((p) => p[1]));
    const from = lashStart(U, top, bottom);
    brush(ctx, U.slice(0, from + 2), { w: [0.007, 0.007, 0.004], color: look.skinLine, alpha: 0.7 });
    flat(ctx, lashCrescent(U.slice(from), thick, kind.extra ? 0 : 0.05), lash);
  }
  if (!(kind.male || kind.extra)) {
    // three short lashes off the outer end of the lid, rising and fanning out
    const n = U.length;
    const out = Math.sign(outer[0] - inner[0]) || 1;
    for (const [k, len] of [[0.72, 0.04], [0.84, 0.055], [0.95, 0.06]] as const) {
      const at = U[Math.round(k * (n - 1))] ?? outer;
      brush(ctx, [at, [at[0] + out * len * 0.75, at[1] - len * 0.7]], { w: [0.016, 0], color: lash });
    }
  }
  if (!(deadStare(spec) || kind.extra)) {
    ctx.save();
    pathOf(ctx, white);
    ctx.clip();
    drawHighlights(ctx, spot);
    ctx.restore();
    // kept, so they can be put back on top of a strand of hair laid over the eye
    eyeLights.push({ m: ctx.getTransform(), white, spot });
  }
  if (!(kind.male || kind.extra)) {
    // three small strokes of colour on the cheek below
    const out = outer[0] > inner[0] ? 1 : -1;
    for (const i of [0, 1, 2]) {
      const hx = e.cx + out * (0.02 + i * 0.045);
      const hy = e.ry + 0.16;
      brush(ctx, [[hx + 0.022, hy - 0.03], [hx - 0.022, hy + 0.03]], { w: [0.004, 0.016, 0.004], color: "#e07f80", alpha: 0.8 });
    }
  }
};

/**
 * The same eye shut. A smiling eye is the upper lid pressed into a low arch;
 * a blink is one thick lash curved along where the lower lid was.
 */
const drawSheetLid = (ctx: Ctx2D, look: Look, e: SheetEye, happy: boolean, kind: EyeKind) => {
  const lash = lashInk(look);
  const k = (kind.male ? 0.85 : 1.15) * (kind.extra ? 0.6 : 1);
  if (happy) {
    // centred on the iris, so a winged lid does not drag the arch sideways
    const dir = (e.upper.at(-1) ?? [0, 0])[0] > (e.upper.at(0) ?? [0, 0])[0] ? 1 : -1;
    const half = Math.max(e.rx * 1.45, 0.14);
    const x0 = e.cx - dir * half;
    const dx = dir * half * 2;
    const rise = Math.max(e.ry * 0.5, 0.11);
    const arch = spline([[x0, 0.1], [x0 + dx * 0.18, 0.1 - rise * 0.62], [x0 + dx * 0.5, 0.1 - rise], [x0 + dx * 0.82, 0.1 - rise * 0.62], [x0 + dx, 0.1]], false, 10);
    brush(ctx, arch, { w: [0, 0.03 * k + 0.008, 0.042 * k + 0.008, 0.03 * k + 0.008, 0], color: lash });
    return;
  }
  const first = e.upper.at(0) ?? [0, 0];
  const last = e.upper.at(-1) ?? [0, 0];
  const rest: P[] = [[first[0], 0.06], ...e.lower.slice(1, -1).reverse().map(([x, y]): P => [x, y * 0.7]), [last[0], 0.0]];
  const line = spline(rest, false, 10);
  brush(ctx, line, { w: LASH_PROFILE.map((v, i) => (i === 0 ? 0.006 : v * k * 0.9)), color: lash });
  if (!(kind.male || kind.extra)) {
    const tip = line.at(-3) ?? last;
    const out = last[0] > first[0] ? 1 : -1;
    brush(ctx, [tip, [tip[0] + out * 0.07, tip[1] + 0.06]], { w: [0.016, 0], color: lash });
  }
};

// ---------------------------------------------------------------- face

/**
 * Everything inside the lids of an eye drawn without a sheet: the white, the
 * banded iris hung from the lash, and, after the lash, its two highlights.
 * (Every look borrows a sheet today, so this is the fallback for a new one.)
 */
const drawEyeball = (ctx: Ctx2D, look: Look, spec: ExprSpec, a: number, h: number, white: P[], kind: EyeKind): IrisSpot | null => {
  flat(ctx, white, "#ffffff");
  ctx.save();
  pathOf(ctx, white);
  ctx.clip();
  ctx.fillStyle = "rgba(128,116,170,0.18)";
  ctx.fillRect(-a * 1.3, -h * 1.2, a * 2.6, h * 0.62);
  if (deadStare(spec)) {
    ctx.strokeStyle = look.eyeDark;
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    ctx.ellipse(0, 0.04 * h, a * 0.5, h * 0.8, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
    return null;
  }
  const small = spec.iris < 0.8 || Boolean(spec.blank);
  const rx = a * 0.6 * (spec.blank ? Math.min(spec.iris, 0.42) : spec.iris) * kind.iris;
  const ry = small ? rx * 1.12 : rx * 1.3;
  const cy = small ? 0 : -h + ry * 0.7;
  const spot: IrisSpot = { cx: irisAcross(kind.gaze[0], Math.max(0, a - rx), rx), cy: cy + kind.gaze[1] * ry * 0.2, rx, ry };
  drawIrisBands(ctx, look, spec, spot, kind.extra);
  ctx.restore();
  return spot;
};

const drawEye = (ctx: Ctx2D, look: Look, spec: ExprSpec, e: EyeDef, side: number, lid: number, kind: EyeKind) => {
  const a = e.a;
  const open = Math.min(1.14, spec.open) * (1 - lid);
  const lash = lashInk(look);
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(side, 1);
  if (spec.happyEyes || open < 0.2) {
    const arc: P[] = spec.happyEyes
      ? [[-a, e.h * 0.35], [-a * 0.4, -e.h * 0.3], [a * 0.4, -e.h * 0.3], [a * 1.05, e.h * 0.4]]
      : [[-a, e.h * 0.2], [-a * 0.3, e.h * 0.52], [a * 0.5, e.h * 0.5], [a * 1.08, e.h * 0.12]];
    pen(ctx, spline(arc), { w: kind.male ? 0.05 : 0.065, color: lash, in: 0.2, out: 0.15 });
    ctx.restore();
    return;
  }
  const h = e.h * open;
  const top: P[] = kind.male
    ? [[-a, h * 0.2], [-a * 0.5, -h * 0.72], [a * 0.3, -h * 1.0], [a * 0.9, -h * 0.8], [a * 1.12, -h * 0.3]]
    : [[-a * 1.0, -h * 0.1], [-a * 0.8, -h * 0.66], [-a * 0.3, -h * 1.0], [a * 0.36, -h * 1.0], [a * 0.86, -h * 0.7], [a * 1.1, -h * 0.16]];
  const bottom: P[] = kind.male
    ? [[a * 0.98, h * 0.35], [a * 0.4, h * 0.98], [-a * 0.5, h * 0.9], [-a, h * 0.2]]
    : [[a * 0.96, h * 0.5], [a * 0.6, h * 0.93], [0, h * 1.0], [-a * 0.6, h * 0.92], [-a * 0.94, h * 0.45]];
  const upper = spline(top, false, 8);
  const lower = spline(bottom, false, 8);
  const white = [...upper, ...lower];
  const spot = drawEyeball(ctx, look, spec, a, h, white, kind);
  const weight = (kind.extra ? 0.6 : 1) * (kind.male ? 0.85 : 1.15);
  flat(ctx, lashCrescent(upper, (t) => profileAt(LASH_PROFILE, t) * weight, kind.extra ? 0 : 0.05), lash);
  brush(ctx, lower.slice(0, Math.max(2, Math.round(lower.length * 0.35))), { w: [0.009, 0.009, 0.004], color: look.skinLine, alpha: 0.7 });
  if (!(kind.extra || kind.male)) {
    pen(ctx, [[a * 0.98, -h * 0.2], [a * 1.2, -h * 0.5]], { w: 0.014, color: lash, in: 0.1, out: 0.7 });
  }
  if (!kind.extra) {
    pen(ctx, spline([[-a * 0.2, -h * 1.05 - 0.07], [a * 0.4, -h * 1.2 - 0.08], [a * 0.82, -h * 0.95 - 0.06]]), { w: 0.008, color: look.skinLine, in: 0.4, out: 0.4, alpha: 0.35 });
  }
  if (spot && !kind.extra) {
    ctx.save();
    pathOf(ctx, white);
    ctx.clip();
    drawHighlights(ctx, spot);
    ctx.restore();
  }
  ctx.restore();
};

/** Brows are drawn in the hair's shadow tone taken darker: they belong to the face, not to the outline. */
const browInk = (look: Look) => mixColor(look.hairShade, look.hairLine, 0.55);

/** Where a brow is lifted for a strand of hair crossing it: this much clear skin either side of the strand. */
const BROW_GAP = 0.03;

/** The stretches of a brow (as fractions of its length) lifted where the strands cross it. */
const gapsFor = (brow: P[], strands: P[][]): [number, number][] => {
  const acc = [0];
  for (let i = 1; i < brow.length; i += 1) {
    const a = brow[i - 1] ?? [0, 0];
    const b = brow[i] ?? a;
    acc.push((acc[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = acc.at(-1) || 1;
  const gaps: [number, number][] = [];
  for (const strand of strands) {
    for (let i = 1; i < brow.length; i += 1) {
      const p = brow[i - 1] ?? [0, 0];
      const q = brow[i] ?? p;
      for (let j = 1; j < strand.length; j += 1) {
        const a = strand[j - 1] ?? [0, 0];
        const b = strand[j] ?? a;
        // where segment p-q meets segment a-b
        const d = (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0]);
        if (Math.abs(d) < 1e-9) {
          continue;
        }
        const t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / d;
        const u = ((a[0] - p[0]) * (q[1] - p[1]) - (a[1] - p[1]) * (q[0] - p[0])) / d;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
          const seg = Math.hypot(q[0] - p[0], q[1] - p[1]);
          // each edge of the strand, its ink line, then clear skin
          const half = 0.016 + BROW_GAP;
          const at = (acc[i - 1] ?? 0) + t * seg;
          gaps.push([(at - half) / total, (at + half) / total]);
        }
      }
    }
  }
  return gaps;
};

const drawBrow = (ctx: Ctx2D, look: Look, spec: ExprSpec, e: EyeDef, side: number, alpha: number, strands: P[][] = []) => {
  const f = faceOf(look);
  const y = f.browY - spec.browUp * 0.16;
  const tilt = spec.brow * 0.13;
  const inner = e.x - side * e.a * 0.95;
  const outer = e.x + side * e.a * 1.12;
  const traced = side < 0 ? f.brows?.near : f.brows?.far;
  // an old man's brows are heavy; anyone's are as thick as their face says
  const heavy = (look.face?.brow ?? 1) * (look.male && look.extras.includes("aged") ? 1.8 : 1);
  const browStroke = (pts: P[], w0: number[]) => {
    // no pale halo round it: over the fringe, its shadow or the gloom band a
    // halo reads as a cream scratch, and the brow reads on its own
    const w = w0.map((v) => v * heavy);
    brush(ctx, pts, { w, color: browInk(look), alpha, gaps: gapsFor(pts, strands) });
  };
  const lifted = (pts: P[]) => pts.map(([x, py]): P => [x, py - 0.08 - spec.browUp * 0.16 - (tilt * 0.7 * (x - e.x) * side) / e.a]);
  if (traced && side > 0) {
    // the far brow, foreshortened: a short soft arc 0.9 of the far eye's
    // width over it, bowed up 0.02, along the line it was traced on, from
    // nothing at the inner end to its full weight and easing off outward
    const [a, b] = [traced.at(0) ?? [0, 0], traced.at(-1) ?? [0, 0]];
    const sheet = sheetOf(look);
    const lid = sheet ? lidLinesOf(look, sheet).far : [];
    const xs = lid.map((p) => p[0]);
    const width = xs.length > 1 ? Math.max(...xs) - Math.min(...xs) : e.a * 2;
    const centre = (xs.length > 1 ? (Math.max(...xs) + Math.min(...xs)) / 2 : e.x) + 0.03;
    const along = (x: number): P => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1)];
    const p0 = along(centre - width * 0.45);
    const p1 = along(centre + width * 0.45);
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    // the bow's control point, 0.04 up off the middle of the chord (a quadratic reaches half way to it)
    const ctrl: P = [(p0[0] + p1[0]) / 2 + ((p1[1] - p0[1]) / len) * 0.04, (p0[1] + p1[1]) / 2 - ((p1[0] - p0[0]) / len) * 0.04];
    browStroke(lifted([p0, ...quad(p0, ctrl, p1, 10)]), [0, 0.034, 0.0136]);
    return;
  }
  if (traced) {
    // the traced brow, lifted and tilted about the eye by the expression
    // sits clear of the lash, so a frown does not cross the eye in an X
    browStroke(smooth(lifted(traced)), [0.014, 0.034, 0.026, 0]);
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

/** An old man who has no head of his own is drawn with old eyes. */
const eyesOf = (look: Look, sheet: Sheet): { near: SheetEye; far: SheetEye } =>
  look.male && look.extras.includes("aged") && !headName(look) ? ELDER_EYES : sheet;

/**
 * The far cheek turned from the light: a crescent along the far side of the
 * face from below the far eye to the jaw, 0.14 deep at its widest, thinning
 * to nothing at both ends.
 */
const farCheek = (f: FaceDef): P[] => {
  const line = smooth(f.contour);
  let chin = 0;
  for (const [i, p] of line.entries()) {
    if (p[1] > (line[chin] ?? p)[1]) {
      chin = i;
    }
  }
  const run = line.slice(0, chin + 1).filter((p) => p[1] >= -0.05 && p[1] <= 0.5);
  if (run.length < 3) {
    return [];
  }
  const outer: P[] = [];
  const inner: P[] = [];
  const n = run.length;
  for (const [i, [x, y]] of run.entries()) {
    const a = run[Math.max(0, i - 1)] ?? [x, y];
    const b = run[Math.min(n - 1, i + 1)] ?? [x, y];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // the normal pointing into the face (toward smaller x)
    let nx = -(b[1] - a[1]) / len;
    let ny = (b[0] - a[0]) / len;
    if (nx > 0) {
      nx = -nx;
      ny = -ny;
    }
    const w = 0.14 * Math.sin((Math.PI * i) / (n - 1)) ** 0.7;
    outer.push([x - nx * 0.12, y - ny * 0.12]);
    inner.push([x + nx * w, y + ny * w]);
  }
  return [...outer, ...inner.reverse()];
};

/** The upper lids as the face draws them (in the seated face's units), each from its inner end out, at rest. */
const lidLinesOf = (look: Look, sheet: Sheet): { near: P[]; far: P[] } => {
  const eyes = eyesOf(look, sheet);
  const ew = look.face?.eyeW ?? 1;
  const sy = (look.male ? EYE_UP * 1.24 : EYE_UP) * (look.face?.eyeH ?? 1);
  const lidLine = (e: SheetEye, wide: number): P[] =>
    spline(e.upper, false, 6).map(([x, y]) => [e.cx + (x - e.cx) * (look.male ? EYE_UP * wide : EYE_UP) * ew, 0.02 + y * sy]);
  return { near: lidLine(eyes.near, 1.08), far: lidLine(eyes.far, 0.9) };
};

/** A point of the seated face in the hair's units (a man's face is seated inside his hair), and back. */
const seatedToHair = (look: Look, [x, y]: P): P => (look.male ? [SEAT_X + x * SEAT, y * SEAT] : [x, y]);
const hairToSeated = (look: Look, [x, y]: P): P => (look.male ? [(x - SEAT_X) / SEAT, y / SEAT] : [x, y]);

/** The thin strands laid over a head's fringe, as drawn (in the hair's units). */
const thinStrands = (look: Look, sway: number): ClumpGeo[] => {
  const sheet = sheetOf(look);
  if (!sheet?.fringe.some((c) => c.thin)) {
    return [];
  }
  return frontHair(sheet, sway, look.male && !sheet.uncut, strandCeiling(look, sheet)).locks.filter((c) => c.thin);
};

/** How far over the lids a strand of hair is let down: 0.02 short of the upper lash. */
const STRAND_CLEAR = 0.02;

/**
 * The lowest a thin strand may hang at each x, in the hair's units: just
 * above the upper lids, straight across between them and level past them.
 */
const strandCeiling = (look: Look, sheet: Sheet): ((x: number) => number) => {
  const { near, far } = lidLinesOf(look, sheet);
  const pts = [...near, ...far].map((p) => seatedToHair(look, p)).sort((a, b) => a[0] - b[0]);
  return (x: number) => {
    const first = pts.at(0) ?? [0, 0];
    const last = pts.at(-1) ?? first;
    if (x <= first[0]) {
      return first[1] - STRAND_CLEAR;
    }
    if (x >= last[0]) {
      return last[1] - STRAND_CLEAR;
    }
    let i = 1;
    while (i < pts.length - 1 && (pts[i] ?? last)[0] < x) {
      i += 1;
    }
    const a = pts[i - 1] ?? first;
    const b = pts[i] ?? last;
    const k = (x - a[0]) / (b[0] - a[0] || 1);
    return a[1] + (b[1] - a[1]) * k - STRAND_CLEAR;
  };
};

/** Where the hair's shadow falls on the face: away from the light, then straight under the locks. */
const FRINGE_DROPS: P[] = [
  [-0.1, 0.16],
  [0.03, 0.11],
];

/** Hair combed back off a bare forehead throws only a thin shadow along its hairline, a little away from the light. */
const SWEPT_DROPS: P[] = [[-0.04, 0.05]];

/**
 * The shadow the hair throws on the face, and the far cheek turned from the
 * light, in one flat tone. Drawn inside the skin. The hair's shadow is the
 * mass and its locks dropped a little down and away from the light: a band
 * under the edge of the hair that follows the gaps between the locks, and
 * stops above the lash.
 */
const drawFaceShadow = (ctx: Ctx2D, look: Look, sheet: Sheet | undefined, sway: number) => {
  const f = faceOf(look);
  ctx.save();
  // down to the lash, along each upper lid as it is drawn, so in the gaps
  // between the locks it reaches the eye and the lash covers its end; between
  // the eyes, where there is no lash, a little further, sagging in a curve, so
  // the shadow of a lock that falls there follows its tip
  ctx.beginPath();
  if (sheet) {
    const { near, far } = lidLinesOf(look, sheet);
    const a = near.at(0) ?? [0, 0];
    const b = far.at(0) ?? [0, 0];
    const bridge: P[] = [];
    for (let i = 1; i < 8; i += 1) {
      const t = i / 8;
      bridge.push([b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t + 0.12 * Math.sin(Math.PI * t)]);
    }
    const farEnd = far.at(-1) ?? b;
    const nearEnd = near.at(-1) ?? a;
    trace(ctx, [[-3, -4], [3, -4], [3, farEnd[1]], ...far.slice().reverse(), ...bridge, ...near, [-3, nearEnd[1]]]);
    ctx.closePath();
  } else {
    ctx.rect(-3, -4, 6, 4 + f.browY + 0.06);
  }
  ctx.clip();
  if (look.male) {
    // the hair is not seated with the face: undo the seat so its shadow lies under it
    ctx.scale(1 / SEAT, 1 / SEAT);
    ctx.translate(-SEAT_X, 0);
  }
  // with no fringe the hairline's shadow is a thin line in the cheek's own
  // shade, or it reads as a band worn round the head
  const swept = sheet !== undefined && sheet.fringe.length === 0;
  // a touch deeper than the cheek's shade so the band under a fringe reads at phone size
  const tone = swept ? look.skinShade : mixColor(look.skinShade, look.skinLine, 0.12);
  const hair = sheet ? frontHair(sheet, sway, look.male && !sheet.uncut, strandCeiling(look, sheet)) : undefined;
  // dropped well down and away from the light; then a narrower band straight
  // under the locks, so the lit side of each tip has its shadow too and the
  // two make one continuous band with a scalloped edge
  for (const [dx, dy] of swept ? SWEPT_DROPS : FRINGE_DROPS) {
    ctx.save();
    ctx.translate(dx, dy);
    if (hair) {
      flat(ctx, hair.cap, tone);
      for (const c of hair.locks) {
        flat(ctx, c.poly, tone);
      }
    } else {
      for (const lock of STYLE[look.bangs].fringe) {
        const g = lockGeo(rooted(lock), sway * 0.5);
        flat(ctx, [...g.left, ...g.right.slice().reverse()], tone);
      }
      flat(ctx, [...spline(HAIRLINE.map(press), false, 8), [-1.2, -2], [1.2, -2]], tone);
    }
    ctx.restore();
  }
  ctx.restore();
  const cheek = farCheek(f);
  if (cheek.length > 0) {
    flat(ctx, cheek, look.skinShade);
  }
};

/**
 * Gloom: the face goes cold from the hairline to the eyes, a hard edge across
 * the eyes, ruled through with close vertical lines. Drawn inside the skin.
 */
const drawGloom = (ctx: Ctx2D) => {
  flat(ctx, [[-1.4, -2.2], [1.4, -2.2], [1.4, -0.05], [-1.4, -0.05]], "rgba(60,48,120,0.32)");
  ctx.strokeStyle = "#3a2f6a";
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 0.012;
  ctx.lineCap = "butt";
  ctx.beginPath();
  for (let i = 0; i < 14; i += 1) {
    const x = -0.32 + i * 0.055;
    ctx.moveTo(x, -1.6);
    ctx.lineTo(x, -0.05 - hash(`gloom:${i}`) * 0.42);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineCap = "round";
};

/** Stubble: the jaw below the mouth tinted with the hair's shade. Drawn inside the skin. */
const drawStubble = (ctx: Ctx2D, look: Look, f: FaceDef) => {
  const [, my] = f.mouth;
  ctx.globalAlpha = 0.12;
  flat(ctx, [[-1.0, 0.4], [-0.5, my - 0.02], [-0.1, my + 0.07], [0.4, my + 0.07], [0.75, my - 0.04], [1.1, 0.4], [1.1, 2.2], [-1.0, 2.2]], look.hairShade);
  ctx.globalAlpha = 1;
};

/** Samples of a quadratic curve from a (left out) to b. */
const quad = (a: P, c: P, b: P, n = 6): P[] =>
  Array.from({ length: n }, (_, i): P => {
    const t = (i + 1) / n;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  });

type Along = { p: P; n: P };

/** A run of points measured along its length: the point a fraction s of the way, and the normal there (to the right of travel on screen). */
const measure = (pts: P[]) => {
  const acc: number[] = [0];
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1] ?? [0, 0];
    const b = pts[i] ?? [0, 0];
    acc.push((acc[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = acc.at(-1) || 1;
  const at = (s: number): Along => {
    const d = Math.min(1, Math.max(0, s)) * total;
    let i = 1;
    while (i < pts.length - 1 && (acc[i] ?? 0) < d) {
      i += 1;
    }
    const a = pts[i - 1] ?? [0, 0];
    const b = pts[i] ?? [0, 0];
    const seg = (acc[i] ?? 0) - (acc[i - 1] ?? 0) || 1;
    const k = (d - (acc[i - 1] ?? 0)) / seg;
    const tx = (b[0] - a[0]) / seg;
    const ty = (b[1] - a[1]) / seg;
    return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], n: [-ty, tx] };
  };
  /** the points between two fractions, ends included */
  const run = (s0: number, s1: number, step = 0.02): P[] => {
    const out: P[] = [];
    const n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / step));
    for (let i = 0; i <= n; i += 1) {
      out.push(at(s0 + ((s1 - s0) * i) / n).p);
    }
    return out;
  };
  return { at, run };
};

/** A tuft of hair breaking out of an edge: from s to e along it, the tip `depth` out and pulled `hook` of the span along the flow. */
/**
 * `bow`, when given, swells both sides of the tuft out by that much, so it
 * reads as a full lock and not a saw tooth; `notch` cuts the edge in by that
 * much where the tuft meets the next one, so the locks part.
 */
type Tuft = { s: number; e: number; depth: number; hook: number; bow?: number; notch?: number };

const off = (a: Along, d: number): P => [a.p[0] + a.n[0] * d, a.p[1] + a.n[1] * d];

/** The control point that bows the chord a-b out by `by` at its middle, on the side away from `inside`. */
const bowOut = (a: P, b: P, inside: P, by: number): P => {
  const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let n: P = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  if (n[0] * (inside[0] - mid[0]) + n[1] * (inside[1] - mid[1]) > 0) {
    n = [-n[0], -n[1]];
  }
  // a quadratic reaches half way to its control point
  return [mid[0] + n[0] * by * 2, mid[1] + n[1] * by * 2];
};

/**
 * An edge broken into tufts: between each tuft's ends the line swings out
 * on a full curve to a pointed tip and sweeps back in, so the edge reads as
 * clumps of hair and not as a cut. `inset` moves the whole edge in along its
 * normal by that much at each fraction (for a shade line that follows it).
 */
const tufted = (guide: P[], tufts: Tuft[], from = 0, to = 1, inset: (s: number) => number = () => 0, scale = 1): { pts: P[]; tips: P[] } => {
  const g = measure(guide);
  const at = (s: number): Along => {
    const a = g.at(s);
    return { p: off(a, -inset(s)), n: a.n };
  };
  const pts: P[] = [];
  const tips: P[] = [];
  let s0 = from;
  let cut = 0;
  for (const tf of tufts) {
    if (tf.e <= from || tf.s >= to) {
      continue;
    }
    for (let s = s0; s < tf.s; s += 0.02) {
      pts.push(at(s).p);
    }
    const m = tf.s + (tf.e - tf.s) * (0.5 + tf.hook);
    const depth = tf.depth * scale;
    const a = off(at(tf.s), tf.s > from && s0 === tf.s ? -cut * scale : 0);
    const tip = off(at(m), depth);
    cut = tf.e < to ? (tf.notch ?? 0) : 0;
    const b = off(at(tf.e), -cut * scale);
    if (tf.bow === undefined) {
      pts.push(a, ...quad(a, off(at((tf.s + m) / 2), depth * 0.78), tip), ...quad(tip, off(at((m + tf.e) / 2), depth * 0.18), b));
    } else {
      const inside = at(m).p;
      pts.push(a, ...quad(a, bowOut(a, tip, inside, tf.bow * scale), tip), ...quad(tip, bowOut(tip, b, inside, tf.bow * scale), b));
    }
    tips.push(tip);
    s0 = tf.e;
  }
  for (let s = s0; s < to; s += 0.02) {
    pts.push(at(s).p);
  }
  pts.push(at(to).p);
  return { pts, tips };
};

/** The beard's outer edge, from the near sideburn round the chin to the far one: a jaw beard, the cheeks under the eyes left clear. */
const BEARD_OUT: P[] = spline(
  [[-0.95, 0.32], [-0.96, 0.483], [-0.86, 0.826], [-0.6, 1.097], [-0.26, 1.278], [0.12, 1.36], [0.45, 1.233], [0.77, 1.0], [0.99, 0.78], [1.07, 0.55], [1.03, 0.32]],
  false,
  10
);

/**
 * Its tufts: five locks of unequal size (spans 0.14, 0.24, 0.20, 0.26 and
 * 0.16 of the edge, depths that do not grade evenly), each swelling out on
 * both sides and its tip hooked toward the point of the chin (0.52 along the
 * edge); the chin lock's tip is the point of the chin.
 */
const BEARD_TUFTS: Tuft[] = [
  { s: 0, e: 0.14, depth: 0.05, hook: 0.3, bow: 0.03, notch: 0.05 },
  { s: 0.14, e: 0.38, depth: 0.09, hook: 0.3, bow: 0.03, notch: 0.07 },
  { s: 0.38, e: 0.58, depth: 0.07, hook: 0.2, bow: 0.03, notch: 0.07 },
  { s: 0.58, e: 0.84, depth: 0.09, hook: -0.3, bow: 0.03, notch: 0.05 },
  { s: 0.84, e: 1, depth: 0.04, hook: -0.3, bow: 0.03 },
];

/** The beard's shade sweep runs along the edge between these fractions, at most this deep. */
const SWEEP_FROM = 0.2;
const SWEEP_TO = 0.86;
const SWEEP_DEPTH = 0.2;
/** The tufts that carry a lock line, and where each line heads: the jaw lock's up the jaw, the chin locks' toward the mouth. */
const BEARD_LINES: [number, P | null][] = [
  [0, [-0.82, 0.3]],
  [1, null],
  [2, null],
  [3, null],
];

/** The cheek edges, sideburn to the corner of the moustache, bowed a little out over the cheek, with a tuft pointing up into it. */
const NEAR_CHEEK: P[] = spline([[-0.42, 0.74], [-0.62, 0.68], [-0.8, 0.55], [-0.87, 0.32]], false, 10);
const NEAR_CHEEK_TUFTS: Tuft[] = [{ s: 0.3, e: 0.62, depth: 0.035, hook: -0.2 }];
const FAR_CHEEK: P[] = spline([[0.95, 0.32], [0.9, 0.48], [0.76, 0.63], [0.58, 0.72]], false, 10);
const FAR_CHEEK_TUFTS: Tuft[] = [{ s: 0.35, e: 0.65, depth: 0.03, hook: 0.2 }];
/**
 * Above the jaw beard, a short sideburn 0.08 wide at its foot up the edge of
 * the face, tapering to a point below the eyes, so the cheeks stay bare. Each
 * runs from its left foot up to the point and down to its right foot.
 */
const NEAR_BURN: P[] = [[-0.95, 0.32], [-0.94, 0.22], [-0.92, 0.15], [-0.9, 0.13], [-0.875, 0.2], [-0.87, 0.32]];
const FAR_BURN: P[] = [[0.95, 0.32], [0.96, 0.24], [0.98, 0.17], [0.995, 0.15], [1.015, 0.21], [1.03, 0.32]];
/** Under the moustache, where the beard meets it. */
const UNDER_MOUSTACHE: P[] = [[0.42, 0.67], [0.14, 0.63], [-0.12, 0.66]];

/** Bow a run of points out along its normal by up to `by` in the middle. */
const bowed = (pts: P[], by: number): P[] => {
  const g = measure(pts);
  return pts.map((_, i) => off(g.at(i / Math.max(1, pts.length - 1)), by * Math.sin((Math.PI * i) / Math.max(1, pts.length - 1))));
};

type BeardGeo = { outline: P[]; outer: P[]; tips: P[]; cheekTips: P[] };

let beardGeo: BeardGeo | undefined;

const beardOf = (): BeardGeo => {
  if (beardGeo) {
    return beardGeo;
  }
  const outer = tufted(BEARD_OUT, BEARD_TUFTS);
  const far = tufted(bowed(FAR_CHEEK, 0.02), FAR_CHEEK_TUFTS);
  const near = tufted(bowed(NEAR_CHEEK, 0.02), NEAR_CHEEK_TUFTS);
  beardGeo = {
    outline: [...outer.pts, ...FAR_BURN.slice().reverse(), ...far.pts, ...UNDER_MOUSTACHE, ...near.pts, ...NEAR_BURN.slice().reverse()],
    outer: outer.pts,
    tips: outer.tips,
    cheekTips: [...near.tips, ...far.tips],
  };
  return beardGeo;
};

/** The moustache: two curved locks from under the nose, tapering to drooping points. */
const MOUSTACHE: Lock[] = [
  { p: [[0.16, 0.57], [0.32, 0.585], [0.48, 0.64], [0.6, 0.77]], w: 0.125, root: 0.75, belly: 0.25 },
  { p: [[0.12, 0.57], [-0.04, 0.595], [-0.23, 0.67], [-0.37, 0.83]], w: 0.15, root: 0.75, belly: 0.25 },
];

const moustacheGeo = MOUSTACHE.map((lock) => {
  const g = lockGeo(lock, 0);
  const meanY = (pts: P[]) => pts.reduce((a, q) => a + q[1], 0) / pts.length;
  const low = meanY(g.left) > meanY(g.right) ? g.left : g.right;
  return { g, low, outline: [...g.left, ...g.right.slice().reverse()] };
});

/**
 * A full beard from the sideburns round the chin, the cheeks above it bare:
 * its edge broken into tufts that flow to the point of the chin, the hair's
 * colour with its shade in a band that follows the tufts and under the
 * moustache, a few lock lines running out into the tufts, the mouth left
 * clear.
 */
const drawBeard = (ctx: Ctx2D, look: Look, f: FaceDef) => {
  const [mx, my] = f.mouth;
  const line = hairInk(look);
  const beard = beardOf();
  ctx.save();
  ctx.beginPath();
  trace(ctx, beard.outline);
  ctx.closePath();
  // the mouth stays clear: under its line, a crescent of lower lip (an oval
  // round the line read as a mouth hanging open)
  const lip = (c: CanvasPath) => {
    c.moveTo(mx - 0.11, my + 0.004);
    c.quadraticCurveTo(mx, my - 0.008, mx + 0.11, my + 0.004);
    c.quadraticCurveTo(mx + 0.02, my + 0.1, mx - 0.11, my + 0.004);
    c.closePath();
  };
  lip(ctx);
  // a beard catches more light than the hair on the crown: a tone up, so it
  // reads as hair on the face and not as a mask over it
  ctx.fillStyle = mixColor(look.hair, look.hairLight, 0.3);
  ctx.fill("evenodd");
  ctx.save();
  ctx.beginPath();
  lip(ctx);
  ctx.clip();
  // the moustache's shadow lies across the top of the lip
  ctx.fillStyle = look.skinShade;
  ctx.fillRect(mx - 0.2, my - 0.05, 0.4, 0.075);
  ctx.restore();
  ctx.beginPath();
  trace(ctx, beard.outline);
  ctx.closePath();
  lip(ctx);
  ctx.clip("evenodd");
  // the shade: one curved sweep across the lowest third, its top edge a
  // smooth curve along the jaw (no facets), deepest a little past the chin
  // where the beard turns from the light; and under the moustache
  const g = measure(BEARD_OUT);
  const sweep: P[] = [];
  const rim: P[] = [];
  for (let s = SWEEP_FROM; s <= SWEEP_TO + 1e-6; s += 0.02) {
    const t = (s - SWEEP_FROM) / (SWEEP_TO - SWEEP_FROM);
    // a skewed hump: 0 at both ends, its peak at t 0.58
    const k = t < 0.58 ? Math.sin((Math.PI / 2) * (t / 0.58)) : Math.cos((Math.PI / 2) * ((t - 0.58) / 0.42));
    sweep.push(off(g.at(s), -SWEEP_DEPTH * k ** 0.8));
    rim.unshift(off(g.at(s), 0.4));
  }
  flat(ctx, [...sweep, ...rim], look.hairShade);
  for (const m of moustacheGeo) {
    flat(ctx, m.outline.map(([x, y]): P => [x - 0.01, y + 0.06]), look.hairShade);
  }
  // four lock lines, each from just inside a tip half way up toward the mouth,
  // curving the way its lock hooks
  for (const [i, toward] of BEARD_LINES) {
    const tip = beard.tips[i];
    const tf = BEARD_TUFTS[i];
    if (!(tip && tf)) {
      continue;
    }
    const [ax, ay] = toward ?? [mx, my + 0.08];
    const top: P = [tip[0] + (ax - tip[0]) * 0.5, tip[1] + (ay - tip[1]) * 0.5];
    const near: P = [tip[0] + (top[0] - tip[0]) * 0.08, tip[1] + (top[1] - tip[1]) * 0.08];
    // bow the line against its hook, so it follows the lock's curve
    const dx = top[0] - near[0];
    const dy = top[1] - near[1];
    const len = Math.hypot(dx, dy) || 1;
    const bend = 0.04 * Math.sign(tf.hook);
    const ctrl: P = [(top[0] + near[0]) / 2 - (dy / len) * bend, (top[1] + near[1]) / 2 + (dx / len) * bend];
    brush(ctx, [top, ...quad(top, ctrl, near, 8)], { w: [0, 0.014, 0.006], color: look.hairLine });
  }
  // and one up into each cheek tuft
  for (const tip of beard.cheekTips) {
    brush(ctx, [[tip[0] + (mx - tip[0]) * 0.32, tip[1] + 0.14], [tip[0] + (mx - tip[0]) * 0.1, tip[1] + 0.05]], { w: [0, 0.011, 0.004], color: line });
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = line;
  ctx.lineWidth = 0.02;
  ctx.lineJoin = "round";
  ctx.beginPath();
  trace(ctx, beard.outline);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
};

/** A moustache: two curved tapered locks from under the nose, drooping at the ends, each with its shade underneath and a lock line. */
const drawMoustache = (ctx: Ctx2D, look: Look) => {
  const line = hairInk(look);
  for (const m of moustacheGeo) {
    flat(ctx, m.outline, look.hair);
    ctx.save();
    pathOf(ctx, m.outline);
    ctx.clip();
    // the underside, turned from the light
    const n = m.g.mid.length;
    const shade: P[] = [];
    for (let i = 0; i < n; i += 1) {
      shade.push(mix(m.g.mid[i] ?? [0, 0], m.low[i] ?? [0, 0], 0.15));
    }
    flat(ctx, [...shade, ...m.low.slice().reverse()], look.hairShade);
    const strand: P[] = [];
    for (let i = Math.floor(n * 0.18); i < Math.floor(n * 0.85); i += 1) {
      const other = m.low === m.g.left ? m.g.right[i] : m.g.left[i];
      strand.push(mix(m.g.mid[i] ?? [0, 0], other ?? [0, 0], 0.3));
    }
    brush(ctx, strand, { w: [0, 0.011, 0.01, 0], color: line });
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = line;
    ctx.lineWidth = 0.018;
    ctx.lineJoin = "round";
    pathOf(ctx, m.outline);
    ctx.stroke();
    ctx.restore();
  }
};

/** Set while a video head has drawn its own gloom, so the emotes do not draw the old one over it. */
let gloomDrawn = false;

const drawFace = (ctx: Ctx2D, look: Look, spec: ExprSpec, lid: number, kind: EyeKind, sway: number) => {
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
  const sheet = sheetOf(look);
  if (styleNow() !== "manga") {
    drawFaceShadow(ctx, look, sheet, sway);
    if (look.extras.includes("stubble")) {
      drawStubble(ctx, look, f);
    }
    if (spec.gloom) {
      drawGloom(ctx);
      gloomDrawn = true;
    }
  }
  // the fringe's shadow: one flat tone, the same shapes dropped a little
  ctx.save();
  if (styleNow() !== "manga") {
    // drawn above, with the far cheek
  } else if (look.male) {
    // the hair is not seated with the face: undo the seat so its shadow lies under it
    ctx.scale(1 / SEAT, 1 / SEAT);
    ctx.translate(-SEAT_X, 0);
  }
  const fringeShadow = () => {
    if (sheet) {
      for (const c of sheet.fringe) {
        flat(ctx, clumpGeo(c, sway, look.male && !sheet.uncut).poly, look.skinShade);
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
  if (styleNow() === "manga") {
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
  const blush = kind.extra ? 0 : Math.min(1, (look.male ? 0 : rest) + (spec.blush ?? 0) * (look.male ? 0.95 : 0.6));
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
    if (spec.blush && !kind.extra) {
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

  if (look.extras.includes("beard") && styleNow() !== "manga") {
    drawBeard(ctx, look, f);
  }
  if (spec.swollen) {
    drawSwelling(ctx, look, nearJaw, f.mouth, spec.swollen);
  }
  if (look.extras.includes("eyebags")) {
    for (const e of [f.near, f.far]) {
      pen(ctx, spline([[e.x - e.a * 0.7, e.y + e.h + 0.07], [e.x, e.y + e.h + 0.12], [e.x + e.a * 0.7, e.y + e.h + 0.07]]), { w: 0.02, color: "#7a5a96", alpha: 0.6 });
    }
  }
  const open = Math.min(1.14, spec.open);
  if (spec.squint) {
    // screwed shut: each eye a hard chevron pointing at the nose
    const lash = lashInk(look);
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
  } else if (sheet && (spec.happyEyes || open < 0.2 || lid > 0.95)) {
    const eyes = eyesOf(look, sheet);
    drawSheetLid(ctx, look, eyes.far, Boolean(spec.happyEyes), kind);
    drawSheetLid(ctx, look, eyes.near, Boolean(spec.happyEyes), kind);
  } else if (sheet) {
    // drawn a size up from the sheet: the eyes carry the face on a phone screen
    const eyes = eyesOf(look, sheet);
    const ew = look.face?.eyeW ?? 1;
    const eh = look.face?.eyeH ?? 1;
    const spanOf = (eye: SheetEye) => {
      const xs = eye.upper.map((p) => p[0]);
      const ys = [...eye.upper, ...eye.lower].map((p) => p[1]);
      return { halfW: (Math.max(...xs) - Math.min(...xs)) / 2, h: Math.max(...ys) - Math.min(...ys) };
    };
    const nearSpan = spanOf(eyes.near);
    const farSpan = spanOf(eyes.far);
    for (const e of [eyes.far, eyes.near]) {
      const far = e === eyes.far;
      ctx.save();
      ctx.translate(e.cx, 0.02);
      // a man's eye is drawn taller than it was traced; the far one is kept narrow so its white stays on the face
      const wide = far ? 0.9 : 1.08;
      // a woman's far eye is turned away: a little shorter than the near one, and never more than 5% taller
      const turned = far && !look.male ? Math.min(0.96, (1.05 * nearSpan.h) / (farSpan.h || 1)) : 1;
      const sy = (look.male ? EYE_UP * 1.24 : EYE_UP) * eh * turned;
      ctx.scale((look.male ? EYE_UP * wide : EYE_UP) * ew, sy);
      ctx.translate(-e.cx, 0);
      drawSheetEye(ctx, look, spec, e, open, lid, kind, sy, far && !look.male ? nearSpan.halfW : 0);
      ctx.restore();
    }
  } else {
    drawEye(ctx, look, spec, f.far, 1, lid, kind);
    drawEye(ctx, look, spec, f.near, -1, lid, kind);
  }
  const crossing = thinStrands(look, sway).map((c) => c.poly.map((q) => hairToSeated(look, q)));
  drawBrow(ctx, look, spec, f.far, 1, 1, crossing);
  drawBrow(ctx, look, spec, f.near, -1, 1, crossing);
  drawNose(ctx, look, f.nose[0], f.nose[1]);
  if (look.extras.includes("aged")) {
    // age is three short lines: under each eye, and the fold from the nose past the mouth
    for (const e of [f.near, f.far]) {
      const y = e.y + e.h * EYE_UP + 0.1;
      pen(ctx, spline([[e.x - e.a * 0.7, y - 0.03], [e.x, y + 0.02], [e.x + e.a * 0.6, y - 0.02]]), { w: 0.014, color: look.skinLine, alpha: 0.65, in: 0.3, out: 0.3 });
    }
    const [mx, my] = f.mouth;
    // the folds beside the mouth, unless a beard covers them
    for (const [s, reach] of look.extras.includes("beard") ? [] : ([[-1, 0.3], [1, 0.2]] as const)) {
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

// ---------------------------------------------------------------- mouths

/** One of a mouth's held drawings: which shape, how tall an open one is, how big an o is, how far a smile's corners rise. */
export type MouthDrawing = {
  shape: "flat" | "tiny" | "smile" | "smirk" | "frown" | "wavy" | "grit" | "o" | "open" | "cross" | "smileOpen" | "laugh" | "wavyOpen";
  tall?: number;
  k?: number;
  raise?: number;
};

/**
 * A TV mouth flap is three held drawings, shut, half and open, and all three
 * keep the face's mood: a laughing face talks in laughs, a worried one in
 * worried shapes. Each drawing has one fixed size; nothing in between is drawn.
 * (A gritted face keeps its teeth when shut: the shut frown would lose the fury.)
 */
export const MOUTH_SET: Record<ExprSpec["mouth"], [MouthDrawing, MouthDrawing, MouthDrawing]> = {
  laugh: [{ shape: "smile", raise: 0.03 }, { shape: "laugh", tall: 0.08 }, { shape: "laugh", tall: 0.15 }],
  smile: [{ shape: "smile" }, { shape: "smileOpen", tall: 0.06 }, { shape: "smileOpen", tall: 0.11 }],
  flat: [{ shape: "flat" }, { shape: "open", tall: 0.05 }, { shape: "open", tall: 0.1 }],
  frown: [{ shape: "frown" }, { shape: "cross", tall: 0.06 }, { shape: "cross", tall: 0.12 }],
  grit: [{ shape: "grit" }, { shape: "cross", tall: 0.06 }, { shape: "cross", tall: 0.12 }],
  wavy: [{ shape: "wavy" }, { shape: "wavyOpen", tall: 0.08 }, { shape: "wavyOpen", tall: 0.12 }],
  o: [{ shape: "o", k: 0.6 }, { shape: "o", k: 1 }, { shape: "o", k: 1.6 }],
  open: [{ shape: "open", tall: 0.06 }, { shape: "open", tall: 0.1 }, { shape: "open", tall: 0.13 }],
  smirk: [{ shape: "smirk" }, { shape: "smileOpen", tall: 0.05 }, { shape: "smileOpen", tall: 0.13 }],
  tiny: [{ shape: "tiny" }, { shape: "o", k: 0.6 }, { shape: "open", tall: 0.06 }],
};

/** Which drawing a face holds when it is not talking: its own mouth, so a laugh stays a laugh and a gasp an o. */
const REST: Partial<Record<ExprSpec["mouth"], 0 | 1 | 2>> = { laugh: 2, o: 1, open: 2 };

/** Talking with no recording under it: the three drawings in a fixed order, each held three frames at 24 fps. */
const FLAP: (0 | 1 | 2)[] = [1, 2, 1, 0, 1, 2, 2, 0, 1, 0];

/** The drawing up at this instant: the cast's level if it gave one, else read off the recording, else the flap. */
export const mouthLevelOf = (state: FaceState): 0 | 1 | 2 => {
  if (state.mouthLevel !== undefined) {
    return state.mouthLevel;
  }
  const rest = REST[state.spec.mouth] ?? 0;
  if (!state.talking) {
    return rest;
  }
  if (state.mouth) {
    const { open } = state.mouth;
    if (open < 0.18) {
      return 0;
    }
    return open < 0.55 ? 1 : 2;
  }
  return FLAP[Math.floor(state.time * 8) % FLAP.length] ?? 0;
};

/**
 * A closed outline with the points at `corners` rounded off: the outline
 * within `r` of each corner is replaced by a curve that cuts across it.
 */
const roundCorners = (pts: P[], corners: number[], r: number): P[] => {
  const n = pts.length;
  const at = (i: number): P => pts[((i % n) + n) % n] ?? [0, 0];
  const reach = (c: number, dir: number) => {
    let k = 0;
    let d = 0;
    while (k < n / 4 && d < r) {
      const a = at(c + dir * k);
      const b = at(c + dir * (k + 1));
      d += Math.hypot(b[0] - a[0], b[1] - a[1]);
      k += 1;
    }
    return k;
  };
  const spans = corners.map((c) => ({ c, back: reach(c, -1), fwd: reach(c, 1) }));
  const cut = (i: number) => spans.some(({ c, back, fwd }) => (i - c + n) % n < fwd || (c - i + n) % n < back);
  const out: P[] = [];
  for (let i = 0; i < n; i += 1) {
    const span = spans.find((sp) => sp.c === i);
    if (span) {
      const a = at(i - span.back);
      const m = at(i);
      const b = at(i + span.fwd);
      for (const t of [0.2, 0.4, 0.6, 0.8]) {
        const u = 1 - t;
        out.push([u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]]);
      }
    } else if (!cut(i)) {
      out.push(at(i));
    }
  }
  return out;
};

/** The video mouth: one of three held drawings, a short line or a small dark opening with a tongue in it. */
const drawMouthVideo = (ctx: Ctx2D, look: Look, spec: ExprSpec, x: number, y: number, state: FaceState) => {
  const level = mouthLevelOf(state);
  const pick = MOUTH_SET[spec.mouth] ?? MOUTH_SET.flat;
  let d: MouthDrawing = pick[level];
  // an open-mouthed shout in anger turns its corners down
  if (d.shape === "open" && spec.brow > 0.5) {
    d = { ...d, shape: "cross" };
  }
  const ink2 = look.skinLine;
  const line = (pts: P[], w: number[] = [0, 0.016, 0.018, 0.014, 0]) => brush(ctx, spline(pts, false, 8), { w, color: ink2, alpha: 0.9 });
  // the shadow of the lower lip, only under a pressed-down mouth
  const lip = (dy: number) => {
    const under = spline([[x - 0.045, y + dy - 0.006], [x, y + dy + 0.006], [x + 0.04, y + dy - 0.004]], false, 6);
    brush(ctx, under, { w: [0, 0.022, 0.024, 0], color: look.skinShade, alpha: 0.4 });
  };
  const inside = look.male ? "#6e2630" : "#c4505c";
  const tongue = "#e48a8a";
  /** A dark opening, and the tongue a mound across its lower 40%. */
  const hollow = (outline: P[], top: number, bottom: number, left: number, right: number) => {
    flat(ctx, outline, inside);
    ctx.save();
    pathOf(ctx, outline);
    ctx.clip();
    const h = bottom - top;
    const w = right - left;
    flat(ctx, spline([[left - w * 0.1, bottom + h], [left + w * 0.12, top + h * 0.72], [left + w * 0.45, top + h * 0.6], [right - w * 0.12, top + h * 0.68], [right + w * 0.1, bottom + h]], false, 8), tongue);
    ctx.restore();
  };
  switch (d.shape) {
    case "flat": {
      // level, the corners a hair down: a shut mouth that curls up reads as a smile
      line([[x - 0.08, y + 0.008], [x - 0.045, y + 0.001], [x + 0.01, y], [x + 0.066, y + 0.007]], [0, 0.015, 0.014, 0.011, 0]);
      break;
    }
    case "tiny": {
      line([[x - 0.035, y], [x, y + 0.01], [x + 0.03, y]], [0, 0.016, 0]);
      break;
    }
    case "smile": {
      const r = d.raise ?? 0;
      line([[x - 0.125, y - 0.03 - r], [x - 0.09, y + 0.012], [x - 0.01, y + 0.03], [x + 0.07, y + 0.012], [x + 0.1, y - 0.012 - r]], [0.006, 0.018, 0.016, 0.012, 0]);
      break;
    }
    case "smirk": {
      line([[x - 0.15, y - 0.085], [x - 0.125, y - 0.03], [x - 0.08, y + 0.008], [x - 0.01, y + 0.022], [x + 0.085, y + 0.012]], [0, 0.013, 0.02, 0.016, 0.012, 0]);
      break;
    }
    case "frown": {
      line([[x - 0.095, y + 0.03], [x - 0.07, y + 0.002], [x, y - 0.012], [x + 0.06, y + 0.002], [x + 0.078, y + 0.026]], [0.004, 0.016, 0.016, 0.014, 0.004]);
      lip(0.075);
      break;
    }
    case "wavy": {
      line([[x - 0.1, y + 0.008], [x - 0.07, y - 0.022], [x - 0.036, y + 0.02], [x, y - 0.016], [x + 0.032, y + 0.02], [x + 0.06, y - 0.022], [x + 0.086, y + 0.008]], [0, 0.016, 0.016, 0.016, 0]);
      break;
    }
    case "grit": {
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
      break;
    }
    case "o": {
      // a wide-eyed face gasps: its o is big enough to read at phone size
      const k = (d.k ?? 1) * (spec.open >= 1.1 ? 1.4 : 1);
      const pts = ([[-0.045, -0.012], [0, -0.028], [0.04, -0.012], [0.034, 0.034], [0, 0.05], [-0.038, 0.034]] as P[]).map(([dx, dy]): P => [x + dx * k, y + dy * k]);
      const o = spline(pts, true, 8);
      hollow(o, y - 0.028 * k, y + 0.05 * k, x - 0.045 * k, x + 0.04 * k);
      brush(ctx, [...o, o.at(0) ?? [x, y]], { w: [0.012, 0.016, 0.012, 0.007, 0.006, 0.007, 0.012], color: ink2, alpha: 0.9 });
      break;
    }
    default: {
      // an open mouth is a leaning bean: the top line sets the mood (lifted for a
      // smile or a laugh, pulled down at the corners for a cry or a shout), the
      // deepest point of the bottom toward the near cheek
      const tall = d.tall ?? 0.1;
      const laugh = d.shape === "laugh";
      const wavy = d.shape === "wavyOpen";
      let wide = 0.1;
      let lift = 0.004;
      if (laugh) {
        wide = 0.145;
        lift = 0.05;
      } else if (d.shape === "smileOpen") {
        lift = 0.03;
      } else if (d.shape === "cross") {
        lift = -0.036;
      } else if (wavy) {
        wide = 0.09 + tall * 0.1;
        lift = -0.004;
      }
      // a worried mouth's top edge is the wavy line itself: three rounded humps
      // across, the corners at the bottom of the wave, so it reads as a
      // wobble and not as a row of fangs
      const WAVE = 24;
      const waveTop = (): P[] =>
        Array.from({ length: WAVE + 1 }, (_, i): P => {
          const t = i / WAVE;
          const amp = 0.011 * Math.sin(Math.PI * Math.min(1, t * 6, (1 - t) * 6) * 0.5);
          return [x - wide + t * wide * 1.8, y - lift - 0.004 + amp * Math.cos(6 * Math.PI * t)];
        });
      const topPts: P[] = [[x - wide, y - lift], [x - wide * 0.45, y - 0.006], [x + wide * 0.3, y - 0.004], [x + wide * 0.8, y - lift * 0.9]];
      const top = wavy ? waveTop() : spline(topPts, false, 8);
      const bottom = spline(
        [[x + wide * 0.8, y - lift * 0.9], [x + wide * 0.56, y + tall * 0.55], [x + wide * 0.02, y + tall], [x - wide * 0.56, y + tall * 0.8], [x - wide * 0.93, y + tall * 0.22], [x - wide, y - lift]],
        false,
        8
      );
      if (laugh) {
        // the laugh keeps its own drawing: a tongue mound, a strip of teeth, a heavy top line
        const shapePts = [...top, ...bottom];
        hollow(shapePts, y - Math.max(0, lift), y + tall, x - wide, x + wide * 0.8);
        ctx.save();
        pathOf(ctx, shapePts);
        ctx.clip();
        flat(ctx, [...top, ...spline(topPts.map(([px, py]): P => [px, py + 0.03]), false, 8).reverse()], "#fff");
        ctx.restore();
        brush(ctx, top, { w: [0.004, 0.013, 0.014, 0.004], color: ink2, alpha: 0.95 });
        brush(ctx, bottom, { w: [0.004, 0.009, 0.01, 0.009, 0.004], color: ink2, alpha: 0.8 });
        break;
      }
      // one closed outline with its corners rounded, a dark inside, and the
      // tongue an oval resting on the bottom edge, so the opening reads as a
      // mouth and not as a pair of painted lips
      const outline = roundCorners([...top, ...bottom.slice(1, -1)], [0, top.length - 1], 0.02);
      flat(ctx, outline, inside);
      ctx.save();
      pathOf(ctx, outline);
      ctx.clip();
      // the deep of the mouth: a darker band hanging from the top edge
      flat(ctx, [...top, ...top.map(([px, py]): P => [px, py + tall * 0.42]).reverse()], mixColor(inside, "#1a0a0e", 0.4));
      const w = wide * 1.8;
      // a half-open mouth still shows a sliver of tongue
      const ry = Math.max(tall * 0.175, 0.014);
      ctx.fillStyle = tongue;
      ctx.beginPath();
      ctx.ellipse(x + wide * 0.02, y + tall - ry * 0.85, w * 0.275, ry, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.save();
      // a thin dark rim, darker than the inside so the opening stays a hole
      ctx.strokeStyle = mixColor(look.skinLine, look.male ? "#2c1216" : "#6e2630", 0.5);
      ctx.lineWidth = 0.012;
      ctx.lineJoin = "round";
      pathOf(ctx, outline);
      ctx.stroke();
      ctx.restore();
    }
  }
};

const drawMouthPage = (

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

/**
 * A mouth. On video it is one of three held drawings (MOUTH_SET); on a printed
 * manga page, where nothing talks, it keeps the drawing the pages were made with.
 */
export const drawMouth = (ctx: Ctx2D, look: Look, spec: ExprSpec, x: number, y: number, state: FaceState) => {
  if (styleNow() === "manga") {
    drawMouthPage(ctx, look, spec, x, y, state);
    return;
  }
  drawMouthVideo(ctx, look, spec, x, y, state);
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
  const own = gloomDrawn;
  gloomDrawn = false;
  if (spec.gloom && !own) {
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


// ---------------------------------------------------------------- the back of the head

/** Where the locks part on the crown, seen from behind. */
const WHORL: P = [0.1, -1.3];

/** The middle of the skull seen from behind: a lock bows out away from it. */
const SKULL_MIDDLE: P = [0.06, -0.3];

/** A point `t` along a quadratic from a through c to b. */
const quadAt = (a: P, c: P, b: P, t: number): P => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
};

type BackGeo = { poly: P[]; spine: P[] };

/**
 * A lock seen from behind, as a key animator draws one: from a point at the
 * whorl it runs out over the skull, bowed away from the middle of the head,
 * swells to `wide` a little past halfway, and tapers to a point that hooks
 * down the way the hair hangs.
 */
const backLockGeo = (lock: BackLock, sway: number, root: P = WHORL): BackGeo => {
  const tip: P = [lock.tip[0] + sway * Math.max(0, lock.tip[1] + 0.5) * 0.1, lock.tip[1]];
  const dx = tip[0] - root[0];
  const dy = tip[1] - root[1];
  const len = Math.hypot(dx, dy) || 1;
  const mid: P = [(root[0] + tip[0]) / 2, (root[1] + tip[1]) / 2];
  let nx = -dy / len;
  let ny = dx / len;
  if (nx * (mid[0] - SKULL_MIDDLE[0]) + ny * (mid[1] - SKULL_MIDDLE[1]) < 0) {
    nx = -nx;
    ny = -ny;
  }
  const bow = lock.bow ?? 0.12;
  const ctrl: P = [mid[0] + nx * bow * len, mid[1] + ny * bow * len];
  const n = 16;
  const spine: P[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const p = quadAt(root, ctrl, tip, t);
    // the last quarter hooks down, the way the hair hangs
    const k = Math.max(0, (t - 0.75) / 0.25);
    spine.push([p[0], p[1] + 0.06 * k * k]);
  }
  const wide = lock.wide;
  // full from a little past halfway to three quarters of the way, then in to a point
  const half = (t: number) => (t < 0.6 ? (wide / 2) * Math.sin((Math.PI / 2) * (t / 0.6)) ** 0.7 : (wide / 2) * (1 - ((t - 0.6) / 0.4) ** 2.2));
  const l: P[] = [];
  const r: P[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = spine[Math.max(0, i - 1)] ?? spine[0] ?? [0, 0];
    const b = spine[Math.min(n, i + 1)] ?? a;
    const sl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ex = -(b[1] - a[1]) / sl;
    const ey = (b[0] - a[0]) / sl;
    const w = half(i / n);
    const [x, y] = spine[i] ?? [0, 0];
    l.push([x + ex * w, y + ey * w]);
    r.push([x - ex * w, y - ey * w]);
  }
  return { poly: [...l, ...r.reverse()], spine };
};

/**
 * The lower edge of the top layer as drawn: each side of a lock bellies out
 * a little between its point and the wedge beside it, so the wedges of the
 * layer beneath narrow to sharp points between full locks.
 */
const backEdge = (edge: P[]): P[] => {
  const out: P[] = [];
  for (const [i, a] of edge.entries()) {
    out.push(a);
    const b = edge[i + 1];
    if (!b || i === 0 || i === edge.length - 2) {
      continue;
    }
    // the wedge's point is the higher end; its other side runs down to the lock's point beyond it
    const other = a[1] < b[1] ? (edge[i - 1] ?? a) : (edge[i + 2] ?? b);
    const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let nx = -(b[1] - a[1]) / len;
    let ny = (b[0] - a[0]) / len;
    if (nx * (other[0] - mid[0]) + ny * (other[1] - mid[1]) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const belly = 0.05 * len;
    for (const t of [0.25, 0.5, 0.75]) {
      const k = Math.sin(Math.PI * t) * belly;
      out.push([a[0] + (b[0] - a[0]) * t + nx * k, a[1] + (b[1] - a[1]) * t + ny * k]);
    }
  }
  return out;
};

/** A head seen from behind wears the sheet's own design, or its cut's: long hair, or short. */
const behindOf = (sheet: Sheet | undefined, long: boolean): Behind => sheet?.behind ?? (long ? LONG_BEHIND : SHORT_BEHIND);

/** Long hair hanging down the back, seen from behind. */
export type Fall = {
  /** how far the fall reaches on each side of the middle at each height, top to bottom, as [y, half] */
  profile: P[];
  /** ringlets hang at both sides of it (the villainess's drills) */
  drills?: boolean;
};

/** What a head seen from behind carries besides its locks. */
export type BehindParts = {
  /** the head's own painting (a designed head's flat colours and its ink); the look's otherwise */
  paint?: HairPaint & { line: string };
  /** long hair down the back */
  fall?: Fall;
  /** hair drawn up into a knot, as seen from behind */
  bun?: { x: number; y: number; r: number };
  /** a stud below each ear */
  earring?: boolean;
  /** a second tone at the temples, above the ears (grey) */
  streak?: string;
};

/** Where a path crosses height y, by straight steps between its points; past its ends, at its nearer end. */
const xOnPath = (pts: P[], y: number): number => {
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1] ?? [0, 0];
    const b = pts[i] ?? a;
    if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) {
      return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
    }
  }
  const first = pts.at(0) ?? [0, 0];
  const last = pts.at(-1) ?? first;
  return Math.abs(first[1] - y) < Math.abs(last[1] - y) ? first[0] : last[0];
};

/** A sheet's long hair from behind: at each height as wide as its back hair is from the front, about the middle of the back. */
const fallOf = (sheet: Sheet, drills: boolean): Fall => {
  const { far, near, hem } = sheet.back;
  const bottom = Math.max(...far.map((p) => p[1]), ...near.map((p) => p[1]), ...(hem ?? []).map((p) => p[1]));
  const profile: P[] = [];
  for (let k = 0; k <= 10; k += 1) {
    const y = 0.3 + ((bottom - 0.3) * k) / 10;
    profile.push([y, (xOnPath(far, y) - xOnPath(near, y)) / 2]);
  }
  return { profile, drills };
};

/** A plain look's long hair, which has no sheet to measure: to the shoulder blades. */
const PLAIN_FALL: Fall = { profile: [[0.3, 1.18], [1.2, 1.3], [2.2, 1.36], [3.2, 1.32]] };

/** The points of the top of a head seen from behind, over the fall: where its locks hang lowest, and the notches between, left to right. */
const pointsOf = (nape: P[]): { points: P[]; notches: P[] } => {
  const points: P[] = [];
  const notches: P[] = [];
  for (let i = 1; i < nape.length - 1; i += 1) {
    const p = nape[i] ?? [0, 0];
    const a = nape[i - 1] ?? p;
    const b = nape[i + 1] ?? p;
    if (p[1] > a[1] && p[1] > b[1]) {
      points.push(p);
    } else if (p[1] < a[1] && p[1] < b[1]) {
      notches.push(p);
    }
  }
  const byX = (u: P, v: P) => u[0] - v[0];
  return { points: points.sort(byX), notches: notches.sort(byX) };
};

/** How much shorter each lock of a fall ends than the longest, as a share of the fall, left to right, for light from the right. */
const FALL_SHORT = [0.05, 0.012, 0, 0.028, 0.065];
/** How deep the notch between two locks' points runs into the fall, as a share of it. */
const FALL_NOTCH = [0.17, 0.21, 0.19, 0.15];
/** How wide the shade shows between two locks where they part at the hem, as a share of the space between their points; widest away from the light. */
const FALL_WEDGE = [0.64, 0.56, 0.5, 0.42];

/** A curve from a to b bowed sideways by `bow` of its length (positive to the right of a→b), sampled from end to end. */
const arcTo = (a: P, b: P, bow: number, n = 8): P[] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const c: P = [(a[0] + b[0]) / 2 - (dy / len) * bow * len, (a[1] + b[1]) / 2 + (dx / len) * bow * len];
  const out: P[] = [];
  for (let i = 0; i <= n; i += 1) {
    out.push(quadAt(a, c, b, i / n));
  }
  return out;
};

/** Joins runs of points end to end, dropping the point each run repeats from the last. */
const joined = (runs: P[][]): P[] => runs.flatMap((r, i) => (i === 0 ? r : r.slice(1)));

/**
 * Long hair from behind, below the top of the head: five long locks, one
 * hanging from each of the points above, each ending in a point at the hem
 * (the hem in five points); the shade shows only between them, as a wedge
 * from where two locks part at the hem up to the points above; the lowest
 * quarter of the fall deepens toward the shade; a line up each lock from its
 * point. A lock down each side breaks the outline in a tip that hooks down.
 */
const drawFall = (ctx: Ctx2D, look: Look, paint: HairPaint & { line: string }, design: Behind, fall: Fall, sway: number, key: P) => {
  const { line } = paint;
  const hangAt = ([x, y]: P): P => [x + sway * Math.max(0, y + 0.5) * 0.1, y];
  const prof = fall.profile;
  const top = prof[0]?.[0] ?? 0.3;
  const bottom = prof.at(-1)?.[0] ?? 3;
  const half = (y: number): number => {
    for (let i = 1; i < prof.length; i += 1) {
      const [y0, h0] = prof[i - 1] ?? [0, 1];
      const [y1, h1] = prof[i] ?? [0, 1];
      if (y <= y1) {
        return h0 + ((h1 - h0) * clamp((y - y0) / (y1 - y0 || 1), 0, 1));
      }
    }
    return prof.at(-1)?.[1] ?? 1.3;
  };
  // the design is drawn for light from the right; from the left it turns round
  const away = (k: number[], i: number) => (key[0] < 0 ? (k[k.length - 1 - i] ?? 0) : (k[i] ?? 0));
  const { points, notches } = pointsOf(design.nape);
  const n = points.length;
  const capY = Math.max(...points.map((p) => p[1]));
  const L = bottom - capY;
  const hb = half(bottom - 0.2 * L);
  // the points of the hem, spread across the fall; the outer ones hook outward
  const tips: P[] = points.map((_, i) => {
    const u = n > 1 ? -1 + (2 * i) / (n - 1) : 0;
    return [u * hb * 0.84 + u * 0.04, bottom - away(FALL_SHORT, i) * L];
  });
  const hemNotches: P[] = tips.slice(1).map((b, j) => {
    const a = tips[j] ?? b;
    return [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - Math.max(0.18, away(FALL_NOTCH, j) * L)];
  });
  // a lock's edge from its point up into the notch beside it, bellied out into the notch so the gap closes to a sharp V
  const hemRuns: P[][] = [];
  for (const [j, m] of hemNotches.entries()) {
    const a = tips[j] ?? m;
    const b = tips[j + 1] ?? m;
    hemRuns.push(arcTo(a, m, -0.05), arcTo(m, b, -0.05));
  }
  // down each side: the outline follows the width of the fall, a lock flicks out in a hooked tip past halfway, then the side curves in to the outer point
  const flicks: P[] = [];
  const side = (s: -1 | 1): P[] => {
    const tip = s < 0 ? (tips[0] ?? [-1, bottom]) : (tips.at(-1) ?? [1, bottom]);
    const ye = tip[1] - 0.24 * L;
    const yf = top + 0.52 * (ye - top);
    const wave = (y: number) => 0.025 * Math.sin((y - top) * 2.4);
    const edge = (y: number): P => [s * (half(y) + wave(y)), y];
    const upper: P[] = [];
    for (let k = 0; k <= 5; k += 1) {
      upper.push(edge(top + ((yf - 0.16 - top) * k) / 5));
    }
    const flick: P = [s * (half(yf) + 0.17), yf + 0.12];
    upper.push([s * (half(yf - 0.1) + 0.07), yf - 0.06], flick);
    flicks.push(flick);
    const notch: P = [s * (half(yf) - 0.04), yf - 0.06];
    const lower: P[] = [notch];
    for (let k = 1; k <= 5; k += 1) {
      lower.push(edge(yf + ((ye - yf) * k) / 5));
    }
    const into = arcTo(edge(ye), tip, s * -0.08);
    return joined([spline(upper, false, 6), arcTo(flick, notch, s * 0.12, 5), spline(lower, false, 6), into]);
  };
  const left = side(-1);
  const right = side(1).reverse();
  const tipsOut = flicks.slice();
  const outline = joined([left, ...hemRuns, right]).map(hangAt);
  // the drills hang at both sides, behind the fall
  if (fall.drills) {
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      drawDrill(ctx, look, half(1.6) + 0.2, 0.9, 1, sway * s);
      ctx.restore();
    }
  }
  // the outline outside, then the fall over its inner half; the lowest quarter deepening toward the shade
  ctx.save();
  ctx.strokeStyle = line;
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.032;
  pathOf(ctx, outline);
  ctx.stroke();
  ctx.restore();
  const deep = clamp((bottom - 0.25 * L - top) / (bottom - top), 0, 1);
  flat(ctx, outline, vGrad(ctx, top, bottom, [[0, paint.lit], [deep, paint.lit], [1, mixColor(paint.lit, paint.shade, 0.6)]]));
  ctx.save();
  pathOf(ctx, outline);
  ctx.clip();
  // the shade between two locks: a wedge from where they part at the hem up to the points above
  for (const [j, m] of hemNotches.entries()) {
    const apexAt = notches[j] ?? [(points[j]?.[0] ?? 0) / 2 + (points[j + 1]?.[0] ?? 0) / 2, capY - 0.3];
    const apex: P = [apexAt[0], apexAt[1] + 0.06];
    const gap = Math.abs((tips[j + 1]?.[0] ?? 0) - (tips[j]?.[0] ?? 0));
    const w = away(FALL_WEDGE, j) * gap;
    const ax = m[0] - apex[0];
    const ay = m[1] - apex[1];
    const al = Math.hypot(ax, ay) || 1;
    const out = Math.sign(m[0] - 0.02) * 0.03 * al;
    const ctrl: P = [(apex[0] + m[0]) / 2 + out, (apex[1] + m[1]) / 2];
    const l: P[] = [];
    const r: P[] = [];
    for (let i = 0; i <= 14; i += 1) {
      const t = (i / 14) * 1.25;
      const p = quadAt(apex, ctrl, m, t);
      const hw = (w / 2) * Math.min(1, t) ** 1.3;
      l.push([p[0] - (ay / al) * hw, p[1] + (ax / al) * hw]);
      r.push([p[0] + (ay / al) * hw, p[1] - (ax / al) * hw]);
    }
    flat(ctx, [...l, ...r.reverse()].map(hangAt), paint.shade);
  }
  // a line up each lock from near its point, fading toward the top
  const lockLine = (root: P, tip: P, bow: number) => {
    // from 0.92 of the way to the tip back to halfway up the lock
    const spine = arcTo(root, tip, bow, 50);
    brush(ctx, spine.slice(25, 47).reverse().map(hangAt), { w: [0, 0.016, 0.02, 0.008], color: line });
  };
  for (const [i, p] of points.entries()) {
    const tip = tips[i] ?? p;
    lockLine(p, tip, Math.sign(p[0] - 0.05) * (p[0] < 0 ? 0.04 : -0.04));
  }
  // ...and up each side lock from its hooked tip, inside the edge
  for (const tip of tipsOut) {
    const s = Math.sign(tip[0]);
    const root: P = [s * (half(top + 0.4) - 0.2), top + 0.4];
    lockLine(root, [tip[0] - s * 0.1, tip[1] - 0.04], s * 0.03);
  }
  ctx.restore();
};

/**
 * A head seen from behind, or over its shoulder in the foreground: the same
 * hair as from the front, turned round. Locks from the whorl on the crown,
 * their tips breaking the outline down the sides; down the back, the points
 * of the top layer hang into the layer beneath, which is in the one shade
 * tone, ends in points at the nape and shows between them as wedges reaching
 * up toward the whorl; a line up each lock from its point; the ring of light
 * across the crown; the ears where the cut shows them, and the cowlick or
 * spikes the front has. Long hair falls below it in locks of its own; hair
 * drawn up gathers into its knot.
 */
export const drawBehind = (ctx: Ctx2D, look: Look, design: Behind, sway: number, key: P, parts: BehindParts = {}) => {
  const paint = parts.paint ?? { ...paintOf(look), line: hairInk(look) };
  const { line } = paint;
  const long = Boolean(parts.fall);
  const whorl = design.whorl ?? WHORL;
  // the ears, behind the hair: the locks over them hang across their rims
  if (design.ears && !long) {
    for (const side of [-1, 1]) {
      const ear = spline([[side * 0.94, -0.12], [side * 1.16, -0.06], [side * 1.24, 0.26], [side * 1.12, 0.58], [side * 0.94, 0.64]], false, 8);
      flat(ctx, ear, mixColor(look.skin, look.skinShade, 0.4));
      // the fold of the ear's rim, in its shade
      flat(ctx, spline([[side * 1.0, 0.0], [side * 1.14, 0.06], [side * 1.18, 0.28], [side * 1.08, 0.5], [side * 1.04, 0.28]], false, 8), look.skinShade);
      brush(ctx, ear, { w: [0.014, 0.02, 0.02, 0.014], color: look.skinLine });
      if (parts.earring) {
        ctx.fillStyle = "#f6f1ea";
        ctx.strokeStyle = "#8c84a4";
        ctx.lineWidth = 0.014;
        ctx.beginPath();
        ctx.arc(side * 1.04, 0.74, 0.075, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  if (parts.fall) {
    drawFall(ctx, look, paint, design, parts.fall, sway, key);
  }
  const hangAt = ([x, y]: P): P => [x + sway * Math.max(0, y + 0.5) * 0.1, y];
  const sides = design.sides.map((lock) => backLockGeo(lock, sway, whorl));
  const crown = (design.crown ?? []).map((c) => clumpGeo(c, sway * 0.4, false));
  const skull = [...spline(design.skull, false, 12), ...design.nape.map(hangAt)];
  const shapes = [skull, ...sides.map((g) => g.poly), ...crown.map((c) => c.poly)];
  const ys = shapes.flat().map((p) => p[1]);
  // lit from above as from the front, but no deeper toward the tips: the layer beneath is the shade, and it reads against them
  const tone = vGrad(ctx, Math.min(...ys), Math.max(...ys), [
    [0, mixColor(paint.lit, look.hairLight, 0.15)],
    [0.4, paint.lit],
    [1, paint.lit],
  ]);
  // the outline round the whole mass: every shape stroked, then every one filled over the strokes inside it
  // over a long fall the cap has no lower outline: its locks run on into the fall beneath
  ctx.save();
  ctx.strokeStyle = line;
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.032;
  for (const shape of shapes) {
    if (long && shape === skull) {
      ctx.beginPath();
      trace(ctx, spline(design.skull, false, 12));
    } else {
      pathOf(ctx, shape);
    }
    ctx.stroke();
  }
  ctx.restore();
  for (const shape of shapes) {
    flat(ctx, shape, tone);
  }
  ctx.save();
  union(ctx, shapes);
  ctx.clip();
  // the layer beneath, below the top layer's lower edge; light from the left turns the design round
  const turned = key[0] < 0 ? (p: P): P => [-p[0], p[1]] : (p: P): P => p;
  const edge = design.edge.map(turned).map(hangAt);
  const lower = backEdge(key[0] < 0 ? edge.slice().reverse() : edge);
  flat(ctx, [...lower, [3, 3], [-3, 3]], paint.shade);
  if (parts.streak) {
    // the grey at the temples shows above each ear
    for (const s of [-1, 1]) {
      for (const [k, y] of [0.0, 0.17, 0.32].entries()) {
        brush(ctx, smooth([[s * 0.78, -0.86 + y], [s * 0.96, -0.66 + y], [s * (1.02 - k * 0.02), -0.4 + y]], 8), { w: [0, 0.05, 0.06, 0.03, 0], color: parts.streak });
      }
    }
  }
  if (!look.extras.some((x) => HATS.has(x))) {
    // under a knot the light catches the skull below it
    drawHalo(ctx, look, parts.bun ? 0.12 : -0.1, paint);
  }
  // a line up each lock from near its point, fading on the way to the crown
  for (const g of sides) {
    const m = g.spine.length - 1;
    brush(ctx, g.spine.slice(Math.round(m * 0.5), Math.round(m * 0.92) + 1).reverse(), { w: [0, 0.016, 0.02, 0.008], color: line });
  }
  for (const [i, p] of edge.entries()) {
    const a = edge[i - 1];
    const b = edge[i + 1];
    if (a && b && p[1] > a[1] && p[1] > b[1] && Math.abs(p[0]) < 0.95) {
      const from: P = [p[0] + (whorl[0] - p[0]) * 0.06, p[1] + (whorl[1] - p[1]) * 0.06];
      const to: P = [p[0] + (whorl[0] - p[0]) * 0.55, p[1] + (whorl[1] - p[1]) * 0.55];
      const bend: P = [(from[0] + to[0]) / 2 + Math.sign(p[0] - whorl[0]) * 0.04, (from[1] + to[1]) / 2];
      brush(ctx, spline([from, bend, to], false, 8), { w: [0, 0.016, 0.02, 0.008], color: line });
    }
  }
  // and in the layer beneath, a short one up from each notch between its points at the nape
  const nape = design.nape.map(hangAt);
  for (const [i, p] of nape.entries()) {
    const a = nape[i - 1];
    const b = nape[i + 1];
    if (a && b && p[1] < a[1] && p[1] < b[1]) {
      brush(ctx, [p, [p[0] + (whorl[0] - p[0]) * 0.1, p[1] - 0.26]], { w: [0.008, 0.016, 0], color: line });
    }
  }
  ctx.restore();
  if (long) {
    // the cap's points lie on the fall's own shade: a hairline of it along them hides the seam the clip leaves
    ctx.save();
    ctx.strokeStyle = paint.shade;
    ctx.lineJoin = "round";
    ctx.lineWidth = 0.014;
    ctx.beginPath();
    trace(ctx, nape.slice(1, -1));
    ctx.stroke();
    ctx.restore();
  }
  if (parts.bun) {
    drawBunBehind(ctx, look, paint, parts.bun, key);
  }
};

/** Hair drawn up into a knot, seen from behind: a round knot with its twist, the side turned from the light in shade, a catch of light on top. */
const drawBunBehind = (ctx: Ctx2D, look: Look, paint: HairPaint & { line: string }, bun: { x: number; y: number; r: number }, key: P) => {
  const { x, y, r } = bun;
  const s = key[0] < 0 ? -1 : 1;
  const knot = spline([[x - r, y + r * 0.1], [x - r * 0.8, y - r * 0.62], [x, y - r * 0.96], [x + r * 0.78, y - r * 0.66], [x + r, y + r * 0.04], [x + r * 0.7, y + r * 0.74], [x, y + r * 0.9], [x - r * 0.72, y + r * 0.7]], true, 8);
  ctx.save();
  ctx.strokeStyle = paint.line;
  ctx.lineWidth = 0.032;
  pathOf(ctx, knot);
  ctx.stroke();
  ctx.restore();
  flat(ctx, knot, paint.lit);
  ctx.save();
  pathOf(ctx, knot);
  ctx.clip();
  // the side and underside away from the light, cut along the twist
  flat(ctx, spline([[x - s * r * 1.2, y - r * 0.3], [x - s * r * 0.4, y + r * 0.06], [x + s * r * 0.3, y + r * 0.34], [x + s * r * 1.2, y + r * 0.42], [x + s * r * 1.2, y + r * 1.3], [x - s * r * 1.2, y + r * 1.3]], true, 8), paint.shade);
  flat(ctx, spline([[x + s * r * 0.1, y - r * 0.7], [x + s * r * 0.46, y - r * 0.7], [x + s * r * 0.62, y - r * 0.46], [x + s * r * 0.3, y - r * 0.5]], true, 6), paint.ring);
  ctx.restore();
  // the twist: two lines winding into the middle of the knot
  for (const k of [0.3, 0.68]) {
    brush(ctx, smooth([[x - r * 0.92, y + r * (k - 0.5)], [x - r * 0.3, y - r * (0.82 - k)], [x + r * 0.5, y - r * (0.5 - k * 0.7)], [x + r * 0.8, y + r * (k * 0.6)]], 8), { w: [0, 0.016, 0.02, 0.008], color: paint.line });
  }
};

/** A head seen from behind drawn from its sheet, or from its cut's design when it has none. */
const drawBackOfHead = (ctx: Ctx2D, look: Look, sway: number, key: P) => {
  const sheet = sheetOf(look);
  const long = sheet ? Math.max(...sheet.back.far.map((p) => p[1]), ...sheet.back.near.map((p) => p[1])) > 1.8 : look.back === "long";
  const design = behindOf(sheet, long);
  const drills = look.sides === "drills";
  let fall: Fall | undefined;
  if (long) {
    fall = sheet ? fallOf(sheet, drills) : { ...PLAIN_FALL, drills };
  }
  drawBehind(ctx, look, design, sway, key, {
    ...(fall ? { fall } : {}),
    ...(!(sheet || long) && look.back === "bun" ? { bun: { x: 0.04, y: -1.42, r: 0.5 } } : {}),
  });
};

/** True where the head drawn here shows the back of the head itself, so nothing need be stamped over it: every head on video. */
export const drawsBackOfHead = (_look: Look) => styleNow() !== "manga";

// ---------------------------------------------------------------- entry

const toFace = (ctx: Ctx2D) => {
  ctx.translate(0, EYE_LINE);
  ctx.scale(FACE_SCALE, FACE_SCALE);
};

/** Back hair and neck: everything that sits behind the shoulders. A modelled body brings its own neck, so `neck` is false for it. */
/** The goddess's halo: a gold ring tipped over her head, bobbing a little as she moves. */
const drawRing = (ctx: Ctx2D, sway: number) => {
  const bob = Math.max(-1, Math.min(1, sway / 0.07)) * 0.04;
  ctx.save();
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = "#f2cf6a";
  ctx.beginPath();
  ctx.ellipse(-0.1, -2.05 + bob, 1.05, 0.28, -0.12, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 0.03;
  ctx.strokeStyle = "#fff8d0";
  ctx.beginPath();
  ctx.ellipse(-0.1, -2.05 + bob, 1.05, 0.28, -0.12, 0, TAU);
  ctx.stroke();
  ctx.restore();
};

/** `behind`: the head is seen from behind, and its front drawing (drawBackOfHead) draws all of its hair. */
export const drawHeadBack = (ctx: Ctx2D, look: Look, sway: number, neck = true, behind = false) => {
  ctx.save();
  toFace(ctx);
  if (styleNow() !== "manga" && (sheetOf(look)?.halo || look.extras.includes("halo"))) {
    drawRing(ctx, sway);
  }
  if (!(behind && styleNow() !== "manga")) {
    drawBackHair(ctx, look, sway);
  }
  if (neck) {
    drawNeck(ctx, look);
  }
  ctx.restore();
};

/** Face, features and the hair in front of them. */
export const drawHeadFront = (ctx: Ctx2D, look: Look, state: FaceState, sway: number) => {
  const { spec } = state;
  const f = faceOf(look);
  const lid = lidOf(state);
  const aged = look.male && look.extras.includes("aged");
  const kind: EyeKind = { male: look.male, extra: plainEyes(look), iris: (look.face?.iris ?? 1) * (aged ? 0.8 : 1), gaze: state.gaze ?? GAZE };
  gloomDrawn = false;
  eyeLights = [];
  ctx.save();
  toFace(ctx);
  if (state.back && styleNow() !== "manga") {
    drawBackOfHead(ctx, look, sway, state.key ?? KEY);
    ctx.restore();
    return;
  }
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
  drawFace(ctx, look, spec, lid, kind, sway);
  // the mouth and tears keep the rig's own units
  ctx.save();
  ctx.scale(1 / FACE_SCALE, 1 / FACE_SCALE);
  const mx = f.mouth[0] * FACE_SCALE;
  const my = f.mouth[1] * FACE_SCALE;
  ctx.save();
  // a man's mouth is a little longer; a face's own mouth width on top of that;
  // inside a beard it is drawn a size up all round, or it reads as a pinhole
  const bearded = look.extras.includes("beard") && styleNow() !== "manga" ? 1.35 : 1;
  const wide = (look.male ? (spec.mouth === "flat" ? 1.3 : 1.15) : 1) * (look.face?.mouth ?? 1) * bearded;
  ctx.translate(mx, my);
  ctx.scale(wide, bearded);
  ctx.translate(-mx, -my);
  drawMouth(ctx, look, spec, mx, my, state);
  ctx.restore();
  if (look.extras.includes("beard") && styleNow() !== "manga") {
    ctx.save();
    ctx.scale(FACE_SCALE, FACE_SCALE);
    drawMoustache(ctx, look);
    ctx.restore();
  }
  if (spec.tears) {
    ctx.translate(0, (f.near.h + 0.02) * FACE_SCALE - 0.38);
    drawTears(ctx, f.near.x * FACE_SCALE, state.time, 0);
    drawTears(ctx, f.far.x * FACE_SCALE - 0.02, state.time, 0.5);
  }
  ctx.restore();
  ctx.restore();
  drawFrontHair(ctx, look, sway, state.key ?? KEY);
  const strands = thinStrands(look, sway);
  lightsOverStrands(ctx, ctx.getTransform(), strands.map((c) => c.poly));
  eyeLights = [];
  // brows read through the fringe, as they do in a cel
  ctx.save();
  seat();
  const browAlpha = spec.brow > 0.5 ? 1 : 0.55;
  const crossing = strands.map((c) => c.poly.map((q) => hairToSeated(look, q)));
  drawBrow(ctx, look, spec, f.far, 1, browAlpha, crossing);
  drawBrow(ctx, look, spec, f.near, -1, browAlpha, crossing);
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
