import type { Grip } from "../engine/body";
import type { Arm, Skeleton } from "../engine/rig";
import { hash } from "../engine/util";
import { bodyMode } from "./body-mode";
import { drawBody3d, modelled, type SwayParts } from "./body3d/index";
import type { NeckRig } from "./body3d/limbs";
import { handSizeOf, MUFFLE_SCALE, muffleCentre, muffleHand } from "./body3d/pose";
import { capsule, cel, celFinish, circle, ellipse, inkOf, inkRing, keyIn, lineWidthOf, lum, mixColor, oneShape, pathOf, pointingFist, shadeOf, type Tube, tube } from "./cel";
import type { Look } from "./looks";
import { brush, type P, smooth, trace } from "./pen";

/**
 * The body and its clothes. Everything here is drawn the way a key animator
 * builds a model sheet: a torso with a ribcage and a waist, arms that grow
 * out of the shoulder instead of hanging off a ball, hands with fingers, and
 * costumes cut from separate pieces (collar, capelet, sash, belt, cuffs) that
 * each carry their own shadow and their own folds.
 */

type Ctx2D = CanvasRenderingContext2D;

/** Three-quarter torso: the chest is turned, so the far shoulder is shorter. */
const TURN = 0.1;
const FAR = 0.88;

const GOLD_DARK = "#8c661a";

/**
 * A fur mantle's edge on the screen, drawn as locks rather than teeth: `clumps` locks along each band, their widths
 * wandering by `wide` of the mean, each its own length (`len`, a share of the mean, by hash). A lock's lower edge
 * swells out from the notch before it in a curve, runs to a point `tip` of the band's depth (times its length) below,
 * set `hook` of the lock's width on toward the shoulder's end, and turns back up to the next notch in a hooked curve;
 * its top edge the same, shallower (`top`). The shade is one shape over the lower part of the band and the locks
 * (`shade` across, from the band's top edge at -0.24 to the notches at `notch`): its top edge one scallop per lock,
 * highest between locks and `scallop` lower at a lock's middle, where it turns most to the light.
 */
const FUR_SCREEN = {
  clumps: 6,
  wide: 0.25,
  len: [0.6, 1.4],
  notch: 0.26,
  tip: 0.34,
  hook: 0.3,
  top: [-0.22, -0.3, 0.06],
  shade: 0.12,
  scallop: 0.08,
  steps: 6,
} as const;

/** Where each lock of a mantle's edge starts, as k (0 at the neck, 1 at the shoulder's end), and where the last ends. */
const furLocks = (): number[] => {
  const n = FUR_SCREEN.clumps;
  const w = Array.from({ length: n }, (_, c) => 1 + FUR_SCREEN.wide * (2 * hash(`furw${c}`) - 1));
  const sum = w.reduce((a, b) => a + b, 0);
  const at = [0];
  for (const x of w) {
    at.push((at.at(-1) ?? 0) + x / sum);
  }
  return at;
};

/** A quadratic from a through control c to b, `FUR_SCREEN.steps` points after a. */
const quad = (a: [number, number], c: [number, number], b: [number, number]): [number, number][] =>
  Array.from({ length: FUR_SCREEN.steps }, (_, i) => {
    const t = (i + 1) / FUR_SCREEN.steps;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  });

const furScreen = (edge: "top" | "hem" | "shade"): [number, number][] => {
  const at = furLocks();
  const n = FUR_SCREEN.clumps;
  const out: [number, number][] = [];
  if (edge === "shade") {
    for (let c = 0; c < n; c += 1) {
      const a = at[c] ?? 0;
      const b = at[c + 1] ?? 1;
      for (let i = c === 0 ? 0 : 1; i <= 8; i += 1) {
        const local = i / 8;
        out.push([a + (b - a) * local, FUR_SCREEN.shade + FUR_SCREEN.scallop * Math.sin(Math.PI * local) ** 0.7]);
      }
    }
    return out;
  }
  const [notchTop, tipTop, longTop] = FUR_SCREEN.top;
  let from: [number, number] = [0, edge === "top" ? notchTop : FUR_SCREEN.notch];
  out.push(from);
  for (let c = 0; c < n; c += 1) {
    const a = at[c] ?? 0;
    const b = at[c + 1] ?? 1;
    const w = b - a;
    const len = FUR_SCREEN.len[0] + (FUR_SCREEN.len[1] - FUR_SCREEN.len[0]) * hash(`furc${edge}${c}`);
    const notch = edge === "top" ? notchTop : FUR_SCREEN.notch;
    const tipOff = edge === "top" ? tipTop - longTop * len : 0.3 + FUR_SCREEN.tip * len;
    const tip: [number, number] = [a + w * (0.5 + FUR_SCREEN.hook), tipOff];
    const next: [number, number] = [b, notch];
    // the lock swells out from the notch before it, then hooks back up to the next
    out.push(...quad(from, [a + 0.1 * w, notch + 0.75 * (tipOff - notch)], tip));
    out.push(...quad(tip, [b - 0.08 * w, notch + 0.45 * (tipOff - notch)], next));
    from = next;
  }
  return edge === "top" ? out : out.reverse();
};

/**
 * The points of one edge of a fur mantle with `tufts` tufts along it, as [k, off]: k from 0 at the neck to 1 at
 * the shoulder's end, off across the band. "top" runs from the neck out; "hem" runs back from the shoulder's end to
 * the neck; "shade" is the top of the shadow under the fur, from the neck out. The cel finish draws locks
 * (furScreen); every other finish the house's even teeth, as it was approved.
 */
export const furLine = (edge: "top" | "hem" | "shade", tufts: number): [number, number][] => {
  if (celFinish()) {
    return furScreen(edge);
  }
  const out: [number, number][] = [];
  if (edge === "shade") {
    for (let i = 0; i <= tufts; i += 1) {
      out.push([i / tufts, i % 2 === 0 ? 0.22 : 0.08]);
    }
    return out;
  }
  if (edge === "top") {
    for (let i = 0; i <= tufts * 2; i += 1) {
      out.push([i / (tufts * 2), i % 2 === 0 ? -0.34 : -0.2 - hash(`fu${i}`) * 0.06]);
    }
    return out;
  }
  for (let i = tufts * 2 + 1; i >= 0; i -= 1) {
    out.push([i / (tufts * 2 + 1), i % 2 === 0 ? 0.56 + hash(`fd${i}`) * 0.16 : 0.3]);
  }
  return out;
};

// ---------------------------------------------------------------- strokes

/** A fold: one stroke that starts fine, swells and trails off. */
const fold = (ctx: Ctx2D, pts: P[], color: string, w = 0.034, alpha = 0.75) => {
  brush(ctx, pts.length > 2 ? smooth(pts, 8) : pts, { w: [0, w, w * 0.8, 0], color, alpha });
};

/** An even seam or trim line. */
const seam = (ctx: Ctx2D, pts: P[], color: string, w = 0.03, alpha = 1) => {
  brush(ctx, pts.length > 2 ? smooth(pts, 8) : pts, { w: [w * 0.7, w, w, w * 0.7], color, alpha });
};

const clipTo = (ctx: Ctx2D, pts: P[], without: P[][] = []) => {
  pathOf(ctx, pts);
  ctx.clip();
  for (const hole of without) {
    ctx.beginPath();
    ctx.rect(-60, -60, 120, 120);
    trace(ctx, hole);
    ctx.closePath();
    ctx.clip("evenodd");
  }
};

const fillPts = (ctx: Ctx2D, pts: P[], color: string) => {
  pathOf(ctx, pts);
  ctx.fillStyle = color;
  ctx.fill();
};

/** A round button with a glint. */
const button = (ctx: Ctx2D, x: number, y: number, r: number, color: string) => {
  cel(ctx, circle(x, y, r, 12), { fill: color, shade: r * 0.7, weight: 0.6 });
  fillPts(ctx, circle(x + r * 0.3, y - r * 0.3, r * 0.28, 8), "rgba(255,255,255,0.85)");
};

// ---------------------------------------------------------------- torso

export const torsoPts = (sk: Skeleton, male: boolean, top: number, hem = 0): P[] => {
  const b = sk.build;
  const sw = b.shoulderW;
  const sy = b.shoulderY;
  const fx = (x: number) => x * FAR + TURN;
  const near: P[] = [
    [TURN - 0.34, top],
    [-0.62, sy - 0.2],
    [-sw + 0.14, sy - 0.03],
    [-sw - 0.02, sy + 0.24],
    [-sw + 0.02, sy + 0.8],
    [-sw * 0.84, sy + 1.3],
    [-b.waistW * (male ? 1.06 : 1.1), b.waistY - 1.2],
    [-b.waistW, b.waistY],
    [-b.hipW * 0.97, b.waistY + (b.hipY - b.waistY) * 0.55],
    [-b.hipW - hem * 0.12, b.hipY + hem],
  ];
  const far: P[] = [
    [b.hipW + hem * 0.12, b.hipY + hem],
    [b.hipW * 0.97, b.waistY + (b.hipY - b.waistY) * 0.55],
    [b.waistW, b.waistY],
    [b.waistW * (male ? 1.08 : 1.06), b.waistY - 1.1],
    // the chest in profile on the far side
    male ? [fx(sw * 0.86) + 0.02, sy + 1.5] : [fx(sw * 0.9) + 0.06, sy + 1.7],
    [fx(sw * 0.84), sy + 1.15],
    [fx(sw) + 0.02, sy + 0.8],
    [fx(sw) + 0.04, sy + 0.24],
    [fx(sw) - 0.12, sy - 0.03],
    [0.62 + TURN, sy - 0.2],
    [TURN + 0.34, top],
  ];
  return [...smooth(near, 8), ...smooth(far, 8)];
};

// ---------------------------------------------------------------- hands

export type HandKind = Grip;

const HAND_OF: Record<string, [HandKind, HandKind]> = {
  idle: ["relaxed", "relaxed"],
  point: ["point", "fist"],
  shoo: ["flick", "relaxed"],
  pound: ["fist", "relaxed"],
  ask: ["flat", "relaxed"],
  thrust: ["open", "relaxed"],
  tentative: ["open", "relaxed"],
  toast: ["fist", "relaxed"],
  belly: ["flat", "relaxed"],
  brandish: ["fist", "relaxed"],
  ready: ["fist", "fist"],
  cut: ["fist", "relaxed"],
  "fist-pump": ["fist", "fist"],
  ohoho: ["open", "relaxed"],
  reach: ["open", "relaxed"],
  strike: ["open", "fist"],
  wind: ["fist", "fist"],
  punch: ["fist", "fist"],
  smash: ["fist", "relaxed"],
  weep: ["open", "open"],
  muffle: ["none", "none"],
  cling: ["open", "open"],
  kneel: ["open", "relaxed"],
  beg: ["none", "none"],
  hips: ["fist", "fist"],
  pray: ["none", "none"],
  raise: ["open", "open"],
  pump: ["none", "none"],
  bow: ["open", "relaxed"],
  guard: ["fist", "relaxed"],
  // round a phone: the fingers closed on its edge, not a fist under it
  text: ["grip", "relaxed"],
  call: ["grip", "relaxed"],
  wave: ["wave", "relaxed"],
  read: ["pinch", "pinch"],
  show: ["fist", "relaxed"],
  // an open palm held out to the other, palm forward (what it holds closes it: GRIP_ON)
  offer: ["open", "relaxed"],
  grab: ["fist", "relaxed"],
  collar: ["fist", "relaxed"],
  clutch: ["fist", "relaxed"],
  hush: ["fist", "open"],
  push: ["open", "open"],
  bar: ["open", "open"],
  shield: ["open", "open"],
};

/** The shape a hand takes round what it holds, where it is not the gesture's own. */
const GRIP_ON: Record<string, Grip> = { bag: "grip", cap: "grip", onigiri: "pinch", tea: "wrap", folded: "pinch", order: "pinch", torn: "grip", sword: "fist", "sword-broken": "fist", "sword-legendary": "fist", goblet: "fist", tankard: "fist", "longbow-broken": "fist" };

/** Which hand each arm makes: [lead, rear]. */
export const handsFor = (pose: string): [HandKind, HandKind] => HAND_OF[pose] ?? ["relaxed", "relaxed"];

/**
 * A hand built the way it is drawn on a model sheet: a palm, four fingers
 * each in three joints, and a thumb, every piece with its own outline, so a
 * hand at close-up size reads as fingers and not as a mitten. In the hand's
 * own frame x runs from the wrist to the fingertips and the thumb and palm are
 * on +y, the back of the hand on -y; a finger curls toward +y.
 *
 * `view` turns the hand from side on (0: the fingers stacked one behind the
 * other, curling in the picture) to the back or the palm square on (1: the
 * fingers side by side, a curled one folding away out of sight).
 */
type HandSpec = {
  view: number;
  /** how far each finger is closed, 0 straight to 1 a fist: index, middle, ring, little */
  curl: [number, number, number, number];
  /** how far apart the fingers fan, radians between neighbours */
  fan: number;
  /** the thumb: how far it stands off the hand, and how far it is closed across the palm */
  thumb: { out: number; curl: number };
  /** how far back from the tips the fingers lying together are parted (share of each finger) */
  parting?: number;
  /**
   * A hand hanging loose: how far each finger (index to little) is bent in the picture at half its length, toward
   * the palm, in place of the curl's own turn. The fingers lie side by side and end in a stepped row of tips.
   */
  bend?: [number, number, number, number];
  /** the hand's width across the palm and the fingers, against a hand at rest's: a gesture's hand is no wider than a fist */
  narrow?: number;
  /** the index finger narrows to this share of its root's width at its tip (others: TAPER) */
  point?: number;
  /** the closed fingers are drawn as a fist round a grip is (cel.ts pointingFist), the index held out of it */
  fist?: boolean;
};

const HAND_SPECS: Record<Exclude<Grip, "none">, HandSpec> = {
  // a hand with nothing to do: the fingers together in a gentle curl, the thumb lying along them, never splayed
  // (a thumb's `out` below 0 lays it over the side of the index finger)
  // (each finger curled a little more than the one before it, so no two tips end level: a row of tips is a paddle)
  // (each finger bent at its middle joint toward the palm, a little more than the one before it, so the hand ends in
  // a stepped row of rounded tips and not in a point; a row of level tips is a paddle)
  relaxed: { view: 0.88, curl: [0.2, 0.22, 0.24, 0.27], fan: 0.02, thumb: { out: -0.14, curl: 0.18 }, parting: 0.6, bend: [0.42, 0.46, 0.5, 0.56] },
  // hanging off a wrist with no work to do: the back of the hand to the lens, fingers loosely bent, thumb along the hand
  limp: { view: 0.9, curl: [0.22, 0.24, 0.26, 0.3], fan: 0.02, thumb: { out: -0.16, curl: 0.2 }, parting: 0.6, bend: [0.48, 0.52, 0.56, 0.62] },
  // (neighbouring fingers of an open hand stay within about five degrees of each other: a hand, not a fan of sticks)
  open: { view: 0.95, curl: [0.04, 0.03, 0.05, 0.08], fan: 0.06, thumb: { out: 0.95, curl: 0 } },
  flat: { view: 0.85, curl: [0.02, 0.02, 0.03, 0.05], fan: 0.025, thumb: { out: 0.35, curl: 0.05 } },
  fist: { view: 0.4, curl: [1, 1, 1, 1], fan: 0.02, thumb: { out: 0.15, curl: 0.75 } },
  // a finger pointing out of a hand otherwise closed: the hand no wider than a fist, the finger slim to its tip
  point: { view: 0.4, curl: [0, 1, 1, 1], fan: 0.02, thumb: { out: 0.2, curl: 0.7 }, narrow: 0.75, point: 0.55, fist: true },
  grip: { view: 0.35, curl: [0.85, 0.9, 0.92, 0.95], fan: 0.02, thumb: { out: 0.4, curl: 0.55 } },
  wrap: { view: 0.45, curl: [0.5, 0.56, 0.6, 0.66], fan: 0.03, thumb: { out: 0.3, curl: 0.15 } },
  // two fingers up (the index and the middle, about eight degrees apart), the others closed under the thumb
  count: { view: 1, curl: [0, 0, 1, 1], fan: 0.14, thumb: { out: 0.25, curl: 1 }, narrow: 0.8, point: 0.6 },
  pinch: { view: 0.35, curl: [0.42, 0.72, 0.82, 0.9], fan: 0.03, thumb: { out: 0.4, curl: 0.3 } },
  cradle: { view: 0.9, curl: [0.16, 0.18, 0.22, 0.28], fan: 0.04, thumb: { out: 0.1, curl: 0.2 } },
  // the same hold on the cheek turned from the lens: the hand seen along its edge, its fingers lying up the face
  cup: { view: 0.32, curl: [0.14, 0.17, 0.21, 0.26], fan: 0.03, thumb: { out: 0.28, curl: 0.1 } },
  // a wave: the palm square to the lens, fingers straight and spread, with the swing marked beside it
  wave: { view: 1, curl: [0.02, 0.02, 0.04, 0.07], fan: 0.12, thumb: { out: 1, curl: 0 } },
  // shooing someone off: the back of the hand to them, fingers together and nearly straight, the thumb under
  flick: { view: 0.7, curl: [0.08, 0.1, 0.13, 0.18], fan: 0.04, thumb: { out: 0.1, curl: 0.3 } },
};

/** Two arcs either side of the fingertips of a waving hand: the swing a still picture cannot show. */
const waveMarks = (ctx: Ctx2D, line: string) => {
  ctx.save();
  ctx.strokeStyle = line;
  ctx.lineCap = "round";
  for (const [i, r] of [0.95, 1.18].entries()) {
    ctx.lineWidth = 0.05 - i * 0.012;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(0.05, 0, r, s * 0.32, s * 0.62, s < 0);
      ctx.stroke();
    }
  }
  ctx.restore();
};

/**
 * The fingers, index to little: where each springs from the knuckle line, its length, its half width at the root.
 * The middle finger is 0.95 of the palm's length (wrist to knuckles).
 */
const FINGERS = [
  // index 0.92 of the middle, ring 0.9, little 0.72
  { y: 0.135, x: 0.43, len: 0.45, w: 0.054 },
  { y: 0.045, x: 0.455, len: 0.49, w: 0.056 },
  { y: -0.045, x: 0.44, len: 0.441, w: 0.053 },
  { y: -0.13, x: 0.395, len: 0.353, w: 0.047 },
];
/** Each finger's three bones, as shares of its length, and how far each joint closes in a full curl. */
const BONES = [0.46, 0.3, 0.24];
const CLOSE = [1.25, 1.65, 0.95];
/** A finger narrows from its root to this share at the tip. */
const TAPER = 0.62;
/** The hands are drawn this much bigger than the rig's hand size: about four fifths of the face's height. */
const HAND_SCALE = 1.35;
/** How far the hand's one shadow is pushed off the shape, toward the side turned from the light (hand units). */
const HAND_SHADE = 0.06;
/** A shadow thinner than this many line widths is not drawn: a hand's shadow is a shape, never a sliver along an edge. */
const HAND_ERODE = 1.5;

/** A chain of bones from `at`, starting along `dir`, each joint turning a further `bends`; its points. */
const chain = (at: P, dir: number, lens: number[], bends: number[]): P[] => {
  const pts: P[] = [at];
  let a = dir;
  let [x, y] = at;
  for (const [i, l] of lens.entries()) {
    a += bends[i] ?? 0;
    x += Math.cos(a) * l;
    y += Math.sin(a) * l;
    pts.push([x, y]);
  }
  return pts;
};

/** A digit's centre line, smoothed through its joints, with its half width and normal at each station. */
type Digit = { centre: P[]; half: number[]; normal: P[] };

const digitOf = (pts: P[], w0: number, w1: number): Digit => {
  const centre = pts.length > 2 ? smooth(pts, 6) : pts;
  const n = centre.length;
  // full through the root, narrowing faster toward the tip: a finger, not a stick of one width
  const half = centre.map((_, i) => w0 + (w1 - w0) * (i / Math.max(1, n - 1)) ** 1.35);
  const normal = centre.map((_, i): P => {
    const a = centre[Math.max(0, i - 1)] ?? [0, 0];
    const b = centre[Math.min(n - 1, i + 1)] ?? [0, 0];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  return { centre, half, normal };
};

/**
 * A digit as one closed outline: open at its root, the tip a little squared off as a drawn finger's is. A digit whose
 * root shows past the palm (the thumb, at the heel of the hand) is rounded there too, so no straight cut shows as a
 * step in the hand's outline.
 */
const digitShape = (d: Digit, roundRoot = false): P[] => {
  const left: P[] = [];
  const right: P[] = [];
  for (const [i, c] of d.centre.entries()) {
    const [nx, ny] = d.normal[i] ?? [0, 1];
    const w = d.half[i] ?? 0;
    left.push([c[0] + nx * w, c[1] + ny * w]);
    right.push([c[0] - nx * w, c[1] - ny * w]);
  }
  const tip = d.centre.at(-1) ?? [0, 0];
  const [nx, ny] = d.normal.at(-1) ?? [0, 1];
  const w = d.half.at(-1) ?? 0;
  // forward along the finger is the normal turned back a quarter
  const fx = ny;
  const fy = -nx;
  const cap: P[] = [80, 45, 15, -15, -45, -80].map((deg) => {
    const a = (deg * Math.PI) / 180;
    // a superellipse: flatter across the end than a half circle
    const ahead = Math.cos(a) ** 0.7 * w * 0.9;
    const across = Math.sin(a) * w;
    return [tip[0] + fx * ahead + nx * across, tip[1] + fy * ahead + ny * across];
  });
  if (!roundRoot) {
    return [...left, ...cap, ...right.reverse()];
  }
  const root = d.centre[0] ?? [0, 0];
  const [rx, ry] = d.normal[0] ?? [0, 1];
  const r = d.half[0] ?? 0;
  // back from the root is the normal turned on a quarter
  const heel: P[] = [-100, -135, -165, 165, 135, 100].map((deg) => {
    const a = (deg * Math.PI) / 180;
    const ahead = Math.cos(a) * r;
    const across = Math.sin(a) * r;
    return [root[0] + ry * ahead + rx * across, root[1] - rx * ahead + ry * across];
  });
  return [...left, ...cap, ...right.reverse(), ...heel];
};

/** Points along a digit's edge on one side (`side` +1 its normal's way), from its tip back over `share` of it. */
const edgeOf = (d: Digit, side: number, share: number, inset = 0): P[] => {
  const n = d.centre.length;
  const from = Math.max(0, Math.floor((n - 1) * (1 - share)));
  const out: P[] = [];
  for (let i = n - 1; i >= from; i -= 1) {
    const c = d.centre[i] ?? [0, 0];
    const [nx, ny] = d.normal[i] ?? [0, 1];
    const w = (d.half[i] ?? 0) * (1 - inset);
    out.push([c[0] + nx * w * side, c[1] + ny * w * side]);
  }
  return out;
};

/** A parting inside the hand: an open stroke that swells from nothing and trails off. */
const parting = (ctx: Ctx2D, pts: P[], line: string, w = 0.02) => {
  if (pts.length > 1) {
    brush(ctx, pts, { w: [0, w, w * 0.6, 0], color: line });
  }
};

/** The side of digit `near` that faces the digit springing from `other`, +1 its normal's way. */
const sideToward = (near: Digit, other: P) => {
  const root = near.centre[0] ?? [0, 0];
  const [nx, ny] = near.normal[0] ?? [0, 1];
  return nx * (other[0] - root[0]) + ny * (other[1] - root[1]) >= 0 ? 1 : -1;
};

type Finger = { pts: P[]; w: number; c: number; d: Digit };

/** Where neighbouring fingers lie together: the nearer one's edge, from its tip back `share` of it. */
const fingerPartings = (ctx: Ctx2D, fingers: Finger[], line: string, share = 0.6, together = false) => {
  for (let i = 0; i < fingers.length - 1; i += 1) {
    const near = fingers[i];
    const far = fingers[i + 1];
    if (!(near && far)) {
      continue;
    }
    const a = near.pts.at(-1) ?? [0, 0];
    const b = far.pts.at(-1) ?? [0, 0];
    // apart (a spread hand), the outline already parts them
    if (!together && Math.hypot(a[0] - b[0], a[1] - b[1]) > (near.w + far.w) * 1.05 && near.c < 0.6) {
      continue;
    }
    parting(ctx, edgeOf(near.d, sideToward(near.d, far.pts[0] ?? [0, 0]), share, 0.1), line);
  }
};

/** The fingers posed for a hand, index to little. */
/** Points turned by `a` about `o`. */
const turnAbout = (pts: P[], o: P, a: number): P[] =>
  pts.map(([x, y]) => [o[0] + (x - o[0]) * Math.cos(a) - (y - o[1]) * Math.sin(a), o[1] + (x - o[0]) * Math.sin(a) + (y - o[1]) * Math.cos(a)]);

/** The tips of a hand hanging loose lie side by side across its end, spread over this share of the palm's width. */
const TIP_ROW = 0.55;

/**
 * A hand hanging loose (spec.bend): each finger turned about its knuckle so the tips lie side by side across the end
 * of the hand, evenly spread over TIP_ROW of the palm's width, instead of each bent finger ending behind the next.
 */
const rowTips = (chains: P[][], width: number): P[][] => {
  const mid = chains[1] ?? [];
  const a = mid.at(-1) ?? [1, 0];
  const b = mid.at(-2) ?? [0, 0];
  const end = Math.atan2(a[1] - b[1], a[0] - b[0]);
  const n: P = [-Math.sin(end), Math.cos(end)];
  const across = (p: P) => p[0] * n[0] + p[1] * n[1];
  const tips = chains.map((c) => across(c.at(-1) ?? [0, 0]));
  const centre = tips.reduce((x, y) => x + y, 0) / Math.max(1, tips.length);
  const step = (width * TIP_ROW) / Math.max(1, chains.length - 1);
  return chains.map((c, i) => {
    const want = centre + (1.5 - i) * step;
    let pts = c;
    for (let k = 0; k < 3; k += 1) {
      const root = pts[0] ?? [0, 0];
      const tip = pts.at(-1) ?? root;
      // how far the tip moves across for a small turn about the root
      const lever = across([-(tip[1] - root[1]), tip[0] - root[0]]);
      if (Math.abs(lever) < 1e-6) {
        break;
      }
      pts = turnAbout(pts, root, (want - across(tip)) / lever);
    }
    return pts;
  });
};

/** The fingers posed for a hand, index to little. */
const fingersFor = (spec: HandSpec): Finger[] => {
  const v = spec.view;
  // side on the fingers stack close; square on they lie side by side
  const spread = 0.3 + 0.7 * v;
  const narrow = spec.narrow ?? 1;
  const posed = FINGERS.map((f, i) => {
    const c = spec.curl[i] ?? 0;
    // a finger curling away from the lens (seen square on) shortens instead of turning in the picture
    const turn = 1 - v * 0.75;
    const shorten = 1 - v * c * 0.62;
    const lens = BONES.map((b) => b * f.len * shorten);
    const bend = spec.bend?.[i];
    // hanging loose, a finger bends a little at the knuckle, most at its middle joint, and less again at the last
    const bends = bend === undefined ? CLOSE.map((k) => k * c * turn) : [bend * 0.3, bend * 0.8, bend * 0.4];
    const dir = (i - 1.5) * -spec.fan;
    const at: P = [f.x - 0.06 * (1 - spread), f.y * spread * narrow];
    return { pts: chain(at, dir, lens, bends), w: f.w * (0.85 + 0.15 * spread) * narrow, c };
  });
  if (spec.bend) {
    // the palm's width, as palmFor makes it
    const k0 = posed[0]?.pts[0] ?? [0, 0.13];
    const k3 = posed[3]?.pts[0] ?? [0, -0.13];
    const width = Math.max(0.16 * narrow, k0[1] + 0.05 * narrow) - Math.min(-0.15 * narrow, k3[1] - 0.05 * narrow);
    const rowed = rowTips(
      posed.map((f) => f.pts),
      width
    );
    for (const [i, f] of posed.entries()) {
      f.pts = rowed[i] ?? f.pts;
    }
  }
  return posed.map(({ pts, w, c }, i) => ({ pts, w, c, d: digitOf(pts, w * 1.08, w * 1.08 * (i === 0 ? (spec.point ?? TAPER) : TAPER)) }));
};

/** The palm: from the wrist, out to the knuckles under the fingers' roots; and how far it reaches up and down. */
const palmFor = (fingers: Finger[], narrow = 1) => {
  const k0 = fingers[0]?.pts[0] ?? [0.43, 0.13];
  const k3 = fingers[3]?.pts[0] ?? [0.4, -0.13];
  const top = Math.max(0.16 * narrow, k0[1] + 0.05 * narrow);
  const bottom = Math.min(-0.15 * narrow, k3[1] - 0.05 * narrow);
  const pts: P[] = smooth(
    [
      // the wrist runs back into the sleeve, rounded, so no straight cut across it shows at the cuff
      [-0.24, bottom * 0.42],
      [-0.2, bottom * 0.66],
      // narrower at the wrist than across the knuckles, the heel of the hand swelling out under the little finger
      [-0.06, bottom * 0.74 + 0.01],
      [0.16, bottom - 0.02],
      [k3[0] + 0.02, bottom],
      [k3[0] + 0.07, (bottom + k3[1]) / 2 + 0.02],
      [k0[0] + 0.06, (top + k0[1]) / 2 - 0.02],
      [k0[0] - 0.02, top],
      [0.22, top + 0.01],
      [-0.06, top * 0.78 - 0.01],
      [-0.2, top * 0.68],
      [-0.24, top * 0.44],
    ],
    5
  );
  return { pts, top };
};

/** A closed outline turned to run anticlockwise, so outlines laid in one path add up rather than cancel where they overlap. */
const anticlockwise = (pts: P[]): P[] => {
  let area = 0;
  for (const [i, a] of pts.entries()) {
    const b = pts[(i + 1) % pts.length] ?? a;
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area < 0 ? [...pts].reverse() : pts;
};

/** A hand's pieces as one shape (cel.ts oneShape): one outline round the whole, one shadow cut from it. */
const handShape = (ctx: Ctx2D, pieces: P[][], fill: string, line: string, shade: string, digits: Digit[] = [], compact = false) => {
  const path = (pts: P[]) => (c: Ctx2D) => {
    trace(c, pts);
    c.closePath();
  };
  const width = lineWidthOf(ctx, 1.15, 0.6);
  const erode = width * HAND_ERODE;
  // a closed hand (a fist, a grip) is one round lump: on video its shadow is HAND_SHADE deep after the erosion, not
  // eaten by it, so the fist reads as a form and not a flat paddle
  const shift = compact && celFinish() ? HAND_SHADE + erode : HAND_SHADE;
  // a finger keeps its lit half; where the half left in shadow would be thinner than the erosion again, all of it
  // (not in a closed hand on video: its fingers are the lump's, and its shadow runs across them)
  const keep = (compact && celFinish() ? [] : digits).map((d) => {
    const half = d.half[Math.floor(d.half.length / 2)] ?? 0;
    return { piece: path(anticlockwise(digitShape(d))), shift: half - erode < erode ? 0 : half };
  });
  oneShape(ctx, pieces.map(anticlockwise).map(path), { fill, shade, line, width, shift, erode, keep });
};

/** A pointing hand's fist (cel.ts pointingFist, in the grip's units) against the hand's: its four fingers as wide as the palm. */
const FIST_SCALE: P = [0.6, 0.5];
/** How far back toward the wrist the fist's knuckles lie from where an open hand's are: the palm under it is short. */
const FIST_BACK = 0.16;

/**
 * A hand holding its index finger out of a fist (spec.fist): the back of the hand, the closed fingers as the fist
 * round a grip is drawn (their ends bulging one past the next, notched where each lies on the one below, the thumb
 * laid over the middle finger), and the index finger straight out of it from its knuckle, slim to its tip.
 */
const fistHand = (ctx: Ctx2D, spec: HandSpec, fingers: Finger[], fill: string, line: string, shade: string) => {
  const fist = pointingFist();
  const back = fingers.map((f) => ({ ...f, pts: f.pts.map(([x, y]): P => [x - FIST_BACK, y]) }));
  const palm = palmFor(back, spec.narrow ?? 1);
  const index = back[0];
  const root = index?.pts[0] ?? [0.27, 0.06];
  const at = ([x, y]: P): P => [root[0] + (x - fist.knuckle[0]) * FIST_SCALE[0], root[1] - (y - fist.knuckle[1]) * FIST_SCALE[1]];
  // the index finger as wide as its band in the fist would be, from a little behind its knuckle, as long as it is
  const half = fist.band * FIST_SCALE[1];
  const pts = (index?.pts ?? [root, [root[0] + 0.45, root[1]]]).map(([x, y], i): P => (i === 0 ? [x - half, y] : [x, y]));
  const finger = digitOf(pts, half, half * (spec.point ?? TAPER));
  const outline = fist.outline.map(at);
  const thumb = fist.thumb.map(at);
  handShape(ctx, [palm.pts, outline, digitShape(finger), thumb], fill, line, shade, [finger], true);
  for (const notch of fist.notches) {
    parting(ctx, notch.map(at), line);
  }
  // the thumb's edge where it lies over the closed fingers
  parting(ctx, fist.under.map(at), line);
};

/**
 * A hand as one shape, the way it is drawn: palm, fingers and thumb laid down as one, so only the outside of the
 * whole hand keeps its line (oneShape). Inside it, fingers lying together are parted by short open strokes from
 * the tip back, a thumb or a closed finger over the palm by the same, and one shadow is cut from the whole shape
 * on the side away from the light. In the hand's own frame x runs from the wrist to the fingertips and the thumb
 * and palm are on +y, the back of the hand on -y; a finger curls toward +y.
 *
 * `view` turns the hand from side on (0: the fingers stacked one behind the other, curling in the picture) to the
 * back or the palm square on (1: the fingers side by side, a curled one folding away out of sight).
 */
export const drawHandShape = (ctx: Ctx2D, kind: Exclude<Grip, "none">, fill: string, line: string, shade = shadeOf(fill)) => {
  const spec = HAND_SPECS[kind];
  const fingers = fingersFor(spec);
  if (spec.fist) {
    fistHand(ctx, spec, fingers, fill, line, shade);
    return;
  }
  const narrow = spec.narrow ?? 1;
  const palm = palmFor(fingers, narrow);
  // the thumb leaves the side of the palm a third of the way to the knuckles, not the wrist; held out from an open
  // hand, where the cuff hides the wrist, the web between it and the index is further on still, so palm shows below it
  const held = spec.thumb.out > 0.5;
  const thumbAt: P = [held ? 0.16 : 0.11, palm.top - 0.03];
  // a thumb with nothing to do hangs along the index finger, only a little off it, its tip turned in; held out, it
  // stands about forty degrees off the hand
  const out = Math.min(spec.thumb.out, 0.3) * 0.9 + Math.max(0, spec.thumb.out - 0.3) * 0.4;
  const thumbDir = 0.18 + out - spec.thumb.curl * 0.2;
  const thumbBends = [0.05 + spec.thumb.curl * 0.62, 0.08 + spec.thumb.curl * 0.82];
  // about two thirds of the index finger's length beyond the palm; held out from an open hand, where all of it shows
  // against the sky, a little shorter, so it stays two thirds of the index and not as long as the fingers
  // laid along the fingers of a hanging hand, to the index finger's middle joint
  const reach = held ? 0.86 : spec.bend ? 1.12 : 1;
  const thumbPts = chain(thumbAt, thumbDir, [0.14, 0.13, 0.1].map((l) => l * reach * (1 - spec.thumb.curl * 0.2)), [0, ...thumbBends]);
  const thumb = digitOf(thumbPts, 0.075 * narrow, 0.075 * 0.7 * narrow);
  // the thumb is behind the palm when it closes across it seen square on (folded over the closed fingers, out of
  // sight: a stub of it beside the palm would count as a finger), in front otherwise
  const thumbBehind = spec.view > 0.7 && spec.thumb.curl > 0.5;
  // closed fingers seen side on lie over the palm: the curled part goes down again on top
  const over = fingers.filter((f) => f.c > 0.6 && spec.view < 0.7).map((f) => digitOf(f.pts.slice(1), f.w * 0.95, f.w * TAPER));
  handShape(
    ctx,
    [
      // the far fingers first: the little finger is furthest from a lens on the thumb's side
      ...[...fingers].reverse().map((f) => digitShape(f.d)),
      palm.pts,
      ...over.map((d) => digitShape(d)),
      ...(thumbBehind ? [] : [digitShape(thumb, true)]),
    ],
    fill,
    line,
    shade,
    [...fingers.map((f) => f.d), ...over, ...(thumbBehind ? [] : [thumb])],
    kind === "fist" || kind === "grip"
  );
  // a hanging hand's fingers lie together however far their tips are stepped
  fingerPartings(ctx, fingers, line, spec.parting, spec.bend !== undefined);
  // a closed finger over the palm: its edge toward the wrist
  for (const d of over) {
    parting(ctx, edgeOf(d, -1, 0.65, 0.1), line);
  }
  // the knuckles of a closed hand, a row of small bumps across the back
  if (Math.min(...spec.curl) > 0.7) {
    for (const f of fingers) {
      const [x, y] = f.pts[0] ?? [0, 0];
      // a shallow arc over each knuckle, open at both ends
      const arc: P[] = [-0.9, -0.45, 0, 0.45, 0.9].map((t) => [x + 0.012 - 0.03 * t * t, y + f.w * 0.55 * t]);
      parting(ctx, arc, line, 0.012);
    }
  }
  if (!thumbBehind) {
    // a thumb in front of the hand: its edge toward the palm, and its nail
    parting(ctx, edgeOf(thumb, sideToward(thumb, [0.25, 0]), 0.6, 0.1), line);
    const tip = thumbPts.at(-1) ?? [0, 0];
    const prev = thumbPts.at(-2) ?? tip;
    const ang = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
    parting(
      ctx,
      [
        [tip[0] - Math.cos(ang) * 0.07 + Math.sin(ang) * 0.03, tip[1] - Math.sin(ang) * 0.07 - Math.cos(ang) * 0.03],
        [tip[0] - Math.cos(ang) * 0.015 + Math.sin(ang) * 0.025, tip[1] - Math.sin(ang) * 0.015 - Math.cos(ang) * 0.025],
      ],
      line,
      0.012
    );
  }
};

/**
 * The house finish's hand (every finish but the cel), as it was approved: a palm, four fingers each in three joints
 * and a thumb, every piece with its own outline.
 */
const HOUSE_SPECS: Record<Exclude<Grip, "none">, HandSpec> = {
  ...HAND_SPECS,
  relaxed: { view: 0.3, curl: [0.32, 0.42, 0.5, 0.58], fan: 0.04, thumb: { out: 0.45, curl: 0.25 } },
  limp: { view: 0.62, curl: [0.18, 0.24, 0.3, 0.36], fan: 0.05, thumb: { out: 0.06, curl: 0.35 } },
  open: { view: 0.95, curl: [0.04, 0.03, 0.05, 0.08], fan: 0.13, thumb: { out: 0.95, curl: 0 } },
  point: { view: 0.4, curl: [0, 1, 1, 1], fan: 0.02, thumb: { out: 0.2, curl: 0.7 } },
  count: { view: 1, curl: [0, 0, 0.05, 1], fan: 0.14, thumb: { out: 0.25, curl: 1 } },
  wave: { view: 1, curl: [0.02, 0.02, 0.04, 0.07], fan: 0.15, thumb: { out: 1, curl: 0 } },
};

const HOUSE_FINGERS = [
  { y: 0.135, x: 0.43, len: 0.4, w: 0.052 },
  { y: 0.045, x: 0.455, len: 0.44, w: 0.054 },
  { y: -0.045, x: 0.44, len: 0.41, w: 0.051 },
  { y: -0.13, x: 0.395, len: 0.32, w: 0.045 },
];

/** A finger or thumb as one closed outline round its bones: rounded at the tip, open at its root. */
const houseDigit = (pts: P[], w0: number, w1: number): P[] => {
  const widths = pts.map((_, i) => w0 + ((w1 - w0) * i) / Math.max(1, pts.length - 1));
  return tube(pts, widths, false, true).pts;
};

const houseHandShape = (ctx: Ctx2D, kind: Exclude<Grip, "none">, fill: string, line: string) => {
  const spec = HOUSE_SPECS[kind];
  const v = spec.view;
  const piece = (pts: P[], weight = 1.15) => cel(ctx, pts, { fill, line, shade: 0.035, weight });
  const crease = (pts: P[], alpha = 0.7) => {
    ctx.save();
    ctx.strokeStyle = line;
    ctx.lineWidth = 0.018;
    ctx.lineCap = "round";
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    trace(ctx, pts);
    ctx.stroke();
    ctx.restore();
  };
  // side on the fingers stack close; square on they lie side by side
  const spread = 0.3 + 0.7 * v;
  const fingers = HOUSE_FINGERS.map((f, i) => {
    const c = spec.curl[i] ?? 0;
    // a finger curling away from the lens (seen square on) shortens instead of turning in the picture
    const turn = 1 - v * 0.75;
    const shorten = 1 - v * c * 0.62;
    const lens = BONES.map((b) => b * f.len * shorten);
    const bends = CLOSE.map((k) => k * c * turn);
    const dir = (i - 1.5) * -spec.fan;
    const at: P = [f.x - 0.06 * (1 - spread), f.y * spread];
    return { pts: chain(at, dir, lens, bends), w: f.w * (0.85 + 0.15 * spread), c };
  });
  // the palm: from the wrist, out to the knuckles under the fingers' roots
  const k0 = fingers[0]?.pts[0] ?? [0.43, 0.13];
  const k3 = fingers[3]?.pts[0] ?? [0.4, -0.13];
  const top = Math.max(0.16, k0[1] + 0.05);
  const bottom = Math.min(-0.15, k3[1] - 0.05);
  const palm: P[] = smooth(
    [
      // narrower at the wrist than across the knuckles, the heel of the hand swelling out under the little finger
      [-0.06, bottom * 0.74 + 0.01],
      [0.16, bottom - 0.02],
      [k3[0] + 0.02, bottom],
      [k3[0] + 0.07, (bottom + k3[1]) / 2 + 0.02],
      [k0[0] + 0.06, (top + k0[1]) / 2 - 0.02],
      [k0[0] - 0.02, top],
      [0.22, top + 0.01],
      [-0.06, top * 0.78 - 0.01],
    ],
    5
  );
  const thumbAt: P = [0.06, top - 0.02];
  const thumbDir = 0.25 + spec.thumb.out * 0.9 - spec.thumb.curl * 0.2;
  const thumbBends = [0.15 + spec.thumb.curl * 0.55, 0.2 + spec.thumb.curl * 0.75];
  const thumb = chain(thumbAt, thumbDir, [0.2, 0.17, 0.13].map((l) => l * (1 - spec.thumb.curl * 0.25)), [0, ...thumbBends]);
  // the thumb is behind the palm when it closes across it seen square on, in front otherwise
  const thumbBehind = v > 0.7 && spec.thumb.curl > 0.5;
  if (thumbBehind) {
    piece(houseDigit(thumb, 0.07, 0.055));
  }
  // the far fingers first: the little finger is furthest from a lens on the thumb's side
  for (const f of [...fingers].reverse()) {
    piece(houseDigit(f.pts, f.w, f.w * 0.82));
  }
  piece(palm, 1.25);
  // the knuckles of a closed hand, a row of small bumps across the back
  if (Math.min(...spec.curl) > 0.7) {
    for (const f of fingers) {
      const [x, y] = f.pts[0] ?? [0, 0];
      crease(
        [
          [x - 0.035, y - f.w * 0.6],
          [x + 0.02, y],
          [x - 0.035, y + f.w * 0.6],
        ],
        0.6
      );
    }
  }
  // fingers that lie over the palm are drawn over it again, so the hand closes in front
  for (const f of fingers) {
    if (f.c > 0.6 && v < 0.7) {
      piece(houseDigit(f.pts.slice(1), f.w * 0.95, f.w * 0.82));
    }
  }
  // a joint line across each straight finger: the knuckle where it bends
  for (const f of fingers) {
    if (f.c < 0.5) {
      const [a, b] = [f.pts[1] ?? [0, 0], f.pts[2] ?? [0, 0]];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
      const m: P = [a[0] + (b[0] - a[0]) * 0.05, a[1] + (b[1] - a[1]) * 0.05];
      const r = f.w * 0.55;
      crease(
        [
          [m[0] - Math.cos(ang) * r, m[1] - Math.sin(ang) * r],
          [m[0] + Math.cos(ang) * r, m[1] + Math.sin(ang) * r],
        ],
        0.5
      );
    }
  }
  if (!thumbBehind) {
    piece(houseDigit(thumb, 0.075, 0.058));
    // the thumbnail
    const tip = thumb.at(-1) ?? [0, 0];
    const prev = thumb.at(-2) ?? tip;
    const ang = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
    crease(
      [
        [tip[0] - Math.cos(ang) * 0.07 + Math.sin(ang) * 0.03, tip[1] - Math.sin(ang) * 0.07 - Math.cos(ang) * 0.03],
        [tip[0] - Math.cos(ang) * 0.015 + Math.sin(ang) * 0.025, tip[1] - Math.sin(ang) * 0.015 - Math.cos(ang) * 0.025],
      ],
      0.55
    );
  }
};

const drawHand = (ctx: Ctx2D, arm: Arm, side: number, kind: HandKind, size: number, fill: string, line: string, shade: string) => {
  if (kind === "none") {
    return;
  }
  const dx = arm.hand.x - arm.elbow.x;
  const dy = arm.hand.y - arm.elbow.y;
  const ang = arm.aim ?? Math.atan2(dy, dx);
  // the thumb sits ahead of a hanging hand, on top of a level one, and toward the head of a raised one
  const raisedUp = arm.aim === undefined ? arm.raised && dy < -Math.abs(dx) : Math.sin(ang) < -0.7;
  // a hand flicked away shows its back, so its thumb goes under
  const want: P = raisedUp ? [-side, 0] : kind === "flick" ? [-0.55, 0.83] : [0.55, -0.83];
  const flip = -Math.sin(ang) * want[0] + Math.cos(ang) * want[1] >= 0 ? 1 : -1;
  const cel = celFinish();
  const k = cel ? size * HAND_SCALE : size;
  ctx.save();
  ctx.translate(arm.hand.x - Math.cos(ang) * 0.04, arm.hand.y - Math.sin(ang) * 0.04);
  ctx.rotate(ang);
  ctx.scale(k, k * flip);
  if (cel) {
    drawHandShape(ctx, kind, fill, line, shade);
  } else {
    houseHandShape(ctx, kind, fill, line);
  }
  if (kind === "wave") {
    waveMarks(ctx, line);
  }
  ctx.restore();
};

/** What closes its own fingers round its grip (props.ts, cel.ts fistOnGrip): the hand that holds one is only its back. */
const OWN_FIST = new Set(["sword", "sword-broken", "sword-legendary", "goblet"]);
/**
 * The other hand within this of that fist (head radii) is on the grip too: a two-handed hold. Further off it is a
 * hand of its own (counting, open): stretched to the fist, its back would read as a bare forearm.
 */
const HILT_REACH = 0.62;

const step01 = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

/** Where the fist round a held thing's grip is, in the figure's units: as stage.ts handPoint places the thing. */
const fistAt = (arm: Arm, holds: string): P => {
  const fore = Math.atan2(arm.hand.y - arm.elbow.y, arm.hand.x - arm.elbow.x);
  if (holds === "goblet") {
    return [arm.hand.x + Math.cos(fore) * 0.2, arm.hand.y + Math.sin(fore) * 0.2];
  }
  const hanging = step01((Math.sin(fore) - 0.3) / 0.6);
  const atFace = step01((1.6 - arm.hand.y) / 0.4) * step01((1.0 - Math.abs(arm.hand.x)) / 0.3);
  const down = Math.max(hanging, atFace);
  return [arm.hand.x + 0.05 + 0.14 * (1 - down), arm.hand.y - 0.42 + 0.82 * down + atFace * 0.1];
};

/**
 * The hand round a sword's grip: the back of the hand from the wrist into the fist the sword draws round its grip,
 * so the sleeve, the hand and the fingers read as one hand and not as a fist beside a fist.
 */
const drawHilt = (ctx: Ctx2D, arm: Arm, side: number, fist: P, size: number, fill: string, line: string, shade: string) => {
  const wrist: P = [arm.hand.x, arm.hand.y];
  const [fx, fy] = fist;
  const ang = Math.atan2(fy - wrist[1], fx - wrist[0]);
  const reach = Math.hypot(fx - wrist[0], fy - wrist[1]);
  const k = size * HAND_SCALE;
  const palm = palmFor(fingersFor(HAND_SPECS.fist)).pts;
  // the palm's knuckle end (about 0.47 along it) tucked a little under the fist
  const along = Math.max(0.35, (reach + 0.08) / (0.47 * k));
  const flip = side * Math.cos(ang) >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(wrist[0] - Math.cos(ang) * 0.04, wrist[1] - Math.sin(ang) * 0.04);
  ctx.rotate(ang);
  ctx.scale(k * along, k * 0.9 * flip);
  handShape(ctx, [palm], fill, line, shade);
  ctx.restore();
};

/** Two hands clasped in prayer: one wrapped over the other, every finger its own shape. */
const drawClasp = (ctx: Ctx2D, sk: Skeleton, size: number, fill: string, line: string, shade: string) => {
  const x = (sk.left.hand.x + sk.right.hand.x) / 2;
  const y = (sk.left.hand.y + sk.right.hand.y) / 2 - 0.1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const piece = (pts: P[]) => cel(ctx, pts, { fill, line, shade: 0.06, shadeColor: celFinish() ? shade : undefined, weight: 1.4 });
  // the far hand's back, behind
  piece(
    smooth(
      [
        [0.02, 0.42],
        [0.4, 0.3],
        [0.5, -0.1],
        [0.36, -0.46],
        [0.04, -0.52],
      ],
      6
    )
  );
  // the near hand's back
  piece(
    smooth(
      [
        [-0.5, 0.3],
        [-0.56, -0.05],
        [-0.44, -0.4],
        [-0.14, -0.5],
        [0.02, -0.2],
        [0.0, 0.3],
        [-0.22, 0.44],
      ],
      6
    )
  );
  // its fingers wrap over the far hand, top to bottom
  for (const k of [3, 2, 1, 0]) {
    piece(capsule(-0.16, -0.3 + k * 0.165, 0.1 - k * 0.04, 0.5 - Math.abs(k - 1.2) * 0.05, 0.08, 0.066));
  }
  // thumbs crossed on top
  piece(capsule(0.2, -0.42, Math.PI - 0.5, 0.34, 0.09, 0.07));
  piece(capsule(-0.3, -0.44, -0.4, 0.38, 0.095, 0.072));
  ctx.restore();
};

/** Hands stacked for chest compressions: heel of one palm on the back of the other. */
const drawPress = (ctx: Ctx2D, sk: Skeleton, size: number, fill: string, line: string, shade: string) => {
  const x = (sk.left.hand.x + sk.right.hand.x) / 2;
  const y = Math.max(sk.left.hand.y, sk.right.hand.y) + 0.05;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const piece = (pts: P[]) => cel(ctx, pts, { fill, line, shade: 0.08, shadeColor: celFinish() ? shade : undefined, weight: 1.5 });
  piece(ellipse(0.06, 0.2, 0.56, 0.26, 0.05, 16));
  piece(ellipse(-0.04, 0.02, 0.5, 0.25, -0.08, 16));
  for (const k of [0, 1, 2]) {
    brush(
      ctx,
      [
        [-0.3 + k * 0.2, -0.16],
        [-0.26 + k * 0.2, 0.02],
        [-0.3 + k * 0.2, 0.16],
      ],
      { w: [0.02, 0.045, 0], color: line, alpha: 0.8 }
    );
  }
  ctx.restore();
};

/** Two hands laid across the mouth, one over the other, fingers up and inward. */
const drawMuffle = (ctx: Ctx2D, sk: Skeleton, size: number, fill: string, line: string, shade: string) => {
  // where the hands go is shared with the modelled arms, which reach up to them (body3d/pose.ts)
  const centre = muffleCentre(sk);
  ctx.save();
  ctx.translate(centre.x, centre.y);
  ctx.scale(size, size);
  for (const side of [-1, 1]) {
    const hand = muffleHand(side);
    ctx.save();
    ctx.translate(hand.dx, hand.dy);
    ctx.scale(-side, 1);
    ctx.rotate(hand.tilt);
    cel(ctx, ellipse(0, 0, hand.half, 0.27, 0, 16), { fill, line, shade: 0.06, shadeColor: celFinish() ? shade : undefined, weight: 1.4 });
    // the fingers part only toward their tips
    for (const k of [-1, 0, 1]) {
      brush(
        ctx,
        [
          [0.16, k * 0.1],
          [0.52 - Math.abs(k) * 0.07, k * 0.11],
        ],
        { w: [0, 0.03], color: line, alpha: 0.7 }
      );
    }
    ctx.restore();
  }
  ctx.restore();
};

// ---------------------------------------------------------------- arms

type Sleeve = {
  kind: "long" | "short" | "bell" | "bare";
  fill: string;
  hand: string;
  /** a band at the wrist */
  cuff?: string;
  /** a glove or bare forearm from the elbow down */
  lower?: string;
  /** how much wider than the arm the cloth sits */
  ease: number;
};

/** An outdoor coat (the `coat` flag), the same over every costume. */
export const COAT = "#a39a86";

export const sleeveOf = (look: Look): Sleeve => {
  switch (look.outfit) {
    case "gown":
      return { kind: "bare", fill: look.skin, hand: look.clothShade, lower: look.clothShade, ease: 1 };
    case "dress":
      return { kind: "bell", fill: look.cloth, hand: look.skin, cuff: look.trim, ease: 1.2 };
    case "coat":
      return lum(look.cloth) > 0.6
        ? { kind: "bell", fill: look.cloth, hand: look.skin, cuff: look.trim, ease: 1.3 }
        : { kind: "long", fill: look.cloth, hand: "#1c1a26", cuff: look.trim, ease: 1.3 };
    case "uniform":
      return { kind: "long", fill: look.cloth, hand: "#fbfbff", cuff: look.trim, ease: 1.2 };
    case "work":
      // a driver's white cotton gloves
      return { kind: "long", fill: look.extras.includes("coat") ? COAT : look.cloth, hand: "#fbfbff", cuff: look.clothShade, ease: 1.24 };
    case "mart":
      return { kind: "long", fill: look.extras.includes("coat") ? COAT : "#ffffff", hand: look.skin, cuff: "#ffffff", ease: 1.14 };
    case "cardigan":
      return { kind: "long", fill: look.extras.includes("coat") ? COAT : look.cloth, hand: look.skin, cuff: look.clothShade, ease: 1.2 };
    case "robe":
      return { kind: "bell", fill: look.cloth, hand: look.skin, cuff: look.trim, ease: 1.45 };
    case "suit":
      return { kind: "long", fill: look.cloth, hand: look.skin, cuff: "#ffffff", ease: 1.24 };
    case "scrubs":
      return { kind: "short", fill: look.cloth, hand: look.skin, ease: 1.3 };
    case "blouse":
      return { kind: "long", fill: look.cloth, hand: look.skin, cuff: look.cloth, ease: 1.14 };
    case "school":
      // a girl's blazer has a cuff in the colour of her bow, so her arm reads as hers across a boy in the same navy
      return { kind: "long", fill: look.cloth, hand: look.skin, cuff: look.male ? "#f4f1ea" : look.trim, ease: 1.2 };
    default:
      return { kind: "long", fill: look.cloth, hand: look.skin, ease: 1.2 };
  }
};

type ArmArt = { upper: Tube; fore: Tube; sleeve: Tube | null; bend: number };

const pt = (p: { x: number; y: number }): P => [p.x, p.y];
const mid = (a: P, b: P, k = 0.5): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

const armArt = (arm: Arm, side: number, w: number, s: Sleeve): ArmArt => {
  const clothed = s.kind === "long" || s.kind === "bell";
  const k = clothed ? s.ease : 1;
  // the joint sits inside the shoulder, so the arm's outer edge carries on from the shoulder line
  const sh: P = [arm.shoulder.x - side * w * k * 0.62, arm.shoulder.y + w * k * 0.5];
  const el = pt(arm.elbow);
  const ha = pt(arm.hand);
  const upperMid = mid(sh, el, 0.45);
  const foreMid = mid(el, ha, 0.36);
  // widest at the deltoid, narrow at the elbow, a swell below it, then down to the wrist
  // a tailored sleeve hangs from the shoulder seam: no ball of cloth standing above it
  const cap = s.kind === "long" ? 1.06 : 1.28;
  const upper = tube([sh, upperMid, el], [w * k * cap, w * k * 0.98, w * k * 0.78], true, true);
  let foreW = [w * 0.8, w * 0.84, w * 0.5];
  if (s.kind === "long") {
    // a sleeve narrows all the way to the cuff: one width from elbow to wrist is a pipe
    foreW = [w * k * 0.78, w * k * 0.76, w * k * 0.52];
  } else if (s.kind === "bell") {
    foreW = [w * k * 0.84, w * k * 1.12, w * k * 1.55];
  }
  const fore = tube([el, foreMid, ha], foreW, true, false);
  const sleeve =
    s.kind === "short" ? tube([sh, mid(sh, el, 0.35), mid(sh, el, 0.62)], [w * s.ease * 1.16, w * s.ease * 1.12, w * s.ease * 1.2], true, false) : null;
  const a1 = Math.atan2(el[1] - sh[1], el[0] - sh[0]);
  const a2 = Math.atan2(ha[1] - el[1], ha[0] - el[0]);
  let bend = Math.abs(a2 - a1);
  if (bend > Math.PI) {
    bend = Math.PI * 2 - bend;
  }
  return { upper, fore, sleeve, bend };
};

/**
 * A drawn limb's shadow on video, for bare skin: a leaf in from the outline on the side away from the key, its share
 * of the width `share` times a profile along the bone (`root` of it at the shoulder, `swell` of it a little past the
 * middle, `joint` at the elbow from either side, `cuff` at the wrist), as the modelled limbs' band (gl.ts LIMB_BAND).
 */
const LIMB_LEAF = { share: 0.35, root: 0.6, swell: 1.35, joint: 0.9, cuff: 0.85, steps: 18 } as const;

const ease01 = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** The leaf (LIMB_LEAF) down one bone's tube, from its root (`upper`: the shoulder; else the elbow) to its end. */
const limbLeaf = (ctx: Ctx2D, t: Tube, color: string, upper: boolean) => {
  const [kx, ky] = keyIn(ctx);
  const a = t.at(0.5, 1);
  const b = t.at(0.5, -1);
  // the side of the tube turned from the key
  const side = (a[0] - b[0]) * kx + (a[1] - b[1]) * ky > 0 ? -1 : 1;
  const from = upper ? LIMB_LEAF.root : LIMB_LEAF.joint;
  const to = upper ? LIMB_LEAF.joint : LIMB_LEAF.cuff;
  const profile = (u: number) => (u < 0.5 ? from + (LIMB_LEAF.swell - from) * ease01(u / 0.5) : LIMB_LEAF.swell + (to - LIMB_LEAF.swell) * ease01((u - 0.5) / 0.5));
  const outer: P[] = [];
  const inner: P[] = [];
  for (let i = 0; i <= LIMB_LEAF.steps; i += 1) {
    const u = i / LIMB_LEAF.steps;
    outer.push(t.at(u, side * 1.05));
    inner.push(t.at(u, side * (1 - 2 * LIMB_LEAF.share * profile(u))));
  }
  ctx.save();
  pathOf(ctx, t.pts);
  ctx.clip();
  pathOf(ctx, [...outer, ...inner.reverse()]);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
};

/** All of an arm's ink first, then its fills, so the pieces read as one limb. */
const paintArm = (
  ctx: Ctx2D,
  look: Look,
  arm: Arm,
  side: number,
  sk: Skeleton,
  s: Sleeve,
  hand: HandKind,
  repaint: (() => void) | null,
  foreOnly = false
) => {
  const w = sk.build.armW / 2;
  const art = armArt(arm, side, w, s);
  const skinned = s.kind === "bare" || s.kind === "short";
  const upperFill = skinned ? look.skin : s.fill;
  const foreFill = s.lower ?? upperFill;
  const upperLine = skinned ? look.skinLine : inkOf(s.fill);
  const foreLine = s.lower ? inkOf(s.lower) : upperLine;
  const handSize = handSizeOf(look.male);
  const handLine = s.hand === look.skin ? look.skinLine : inkOf(s.hand);
  const handShade = s.hand === look.skin ? look.skinShade : shadeOf(s.hand);
  // the hand goes under a cuff
  drawHand(ctx, arm, side, hand, handSize, s.hand, handLine, handShade);
  if (foreOnly) {
    // just the forearm again, on top of a cape: no line where it leaves the upper arm
    ctx.save();
    ctx.beginPath();
    ctx.rect(-60, -60, 120, 120);
    trace(ctx, art.upper.pts);
    ctx.closePath();
    ctx.clip("evenodd");
    inkRing(ctx, art.fore.pts, foreLine, 1.25);
    ctx.restore();
  } else {
    inkRing(ctx, art.upper.pts, upperLine, 1.25);
    inkRing(ctx, art.fore.pts, foreLine, 1.25);
  }
  if (repaint && !foreOnly) {
    // where the shoulder runs into the body there is no line at all
    ctx.save();
    const c = art.upper.centre[0] ?? [0, 0];
    pathOf(ctx, circle(c[0], c[1], w * (skinned ? 1 : s.ease) * 1.3, 16));
    ctx.clip();
    repaint();
    ctx.restore();
  }
  // bare skin on video: its own shadow tone, in a leaf down the side away from the key (limbLeaf), not a pale grey
  // sliver
  const leafUpper = skinned && celFinish();
  const leafFore = leafUpper && foreFill === look.skin;
  if (!foreOnly) {
    cel(ctx, art.upper.pts, { fill: upperFill, line: null, shade: leafUpper ? 0 : w * 0.62 });
    if (leafUpper) {
      limbLeaf(ctx, art.upper, look.skinShade, true);
    }
  }
  cel(ctx, art.fore.pts, { fill: foreFill, line: null, shade: leafFore ? 0 : w * 0.62 });
  if (leafFore) {
    limbLeaf(ctx, art.fore, look.skinShade, false);
  }
  const dark = lum(s.fill) < 0.36;
  const creaseColor = dark ? mixColor(s.fill, "#000010", 0.45) : upperLine;
  if (art.bend > 0.5) {
    // the crease inside a bent elbow
    const inside = art.upper.at(0.94, 1);
    const outsideA = art.upper.at(0.94, -1);
    const el = pt(arm.elbow);
    const far = Math.hypot(inside[0] - arm.hand.x, inside[1] - arm.hand.y) < Math.hypot(outsideA[0] - arm.hand.x, outsideA[1] - arm.hand.y) ? inside : outsideA;
    fold(ctx, [far, mid(far, el, 0.55), mid(far, el, 1.05)], creaseColor, 0.04, 0.9);
  }
  if (!(skinned || foreOnly)) {
    // cloth pulls from the shoulder and bunches above the elbow
    fold(ctx, [art.upper.at(0.2, 0.9), art.upper.at(0.3, 0.3), art.upper.at(0.36, -0.2)], creaseColor, 0.03, 0.55);
    fold(ctx, [art.upper.at(0.82, -0.95), art.upper.at(0.8, -0.3), art.upper.at(0.74, 0.25)], creaseColor, 0.03, 0.6);
    fold(ctx, [art.fore.at(0.16, 0.95), art.fore.at(0.2, 0.35), art.fore.at(0.3, -0.1)], creaseColor, 0.03, 0.6);
  }
  if (art.sleeve && !foreOnly) {
    cel(ctx, art.sleeve.pts, { fill: s.fill, shade: w * 0.7, weight: 1.2 });
    if (repaint) {
      ctx.save();
      const c = art.sleeve.centre[0] ?? [0, 0];
      pathOf(ctx, circle(c[0], c[1], w * s.ease * 1.34, 16));
      ctx.clip();
      repaint();
      ctx.restore();
      cel(ctx, art.sleeve.pts, { fill: s.fill, line: null, shade: w * 0.7 });
    }
    seam(ctx, [art.sleeve.at(0.9, -1), art.sleeve.at(0.9, 0), art.sleeve.at(0.9, 1)], inkOf(s.fill), 0.022, 0.7);
  }
  if (s.kind === "bell") {
    // the open mouth of the sleeve, a trim band round it, and the dark inside
    const a = art.fore.at(1, 1);
    const b2 = art.fore.at(1, -1);
    const c = mid(a, b2);
    const rx = Math.hypot(a[0] - b2[0], a[1] - b2[1]) / 2;
    const rot = Math.atan2(a[1] - b2[1], a[0] - b2[0]);
    cel(ctx, ellipse(c[0], c[1], rx, rx * 0.34, rot, 18), { fill: mixColor(shadeOf(s.fill), inkOf(s.fill), 0.3), shade: 0, weight: 1.1 });
    if (s.cuff) {
      seam(ctx, [art.fore.at(0.86, 1), art.fore.at(0.84, 0), art.fore.at(0.86, -1)], s.cuff, 0.1);
      seam(ctx, [art.fore.at(0.76, 1), art.fore.at(0.74, 0), art.fore.at(0.76, -1)], s.cuff, 0.03);
    }
    // the hand comes out of the opening
    drawHand(ctx, arm, side, hand, handSize, s.hand, handLine, handShade);
  } else if (s.cuff && s.kind === "long") {
    const band = [art.fore.at(0.86, 1.04), art.fore.at(1, 1.06), art.fore.at(1, -1.06), art.fore.at(0.86, -1.04)];
    cel(ctx, band, { fill: s.cuff, shade: 0.05, weight: 0.9 });
  }
  return art;
};

// ---------------------------------------------------------------- legs and skirts

/**
 * Kneeling, seen from the front: the thighs come down to two round knees on
 * the floor, and the shins fold back behind them with only the shoe soles
 * showing either side. character.ts clips anything drawn below the floor.
 */
const drawKneelingLegs = (ctx: Ctx2D, sk: Skeleton, color: string, boots: string) => {
  const b = sk.build;
  const ground = b.floorY - sk.drop;
  for (const side of [1, -1]) {
    const lean = side > 0 ? TURN * 0.5 : 0;
    const hx = side * b.hipW * 0.5 + lean;
    const kx = side * b.hipW * 0.62 + lean;
    const sx = side * b.hipW * 1.02 + lean;
    // the sole of the shoe, tucked under and poking out past the knee
    const sole: P[] = smooth(
      [
        [sx - side * 0.5, ground - 0.55],
        [sx + side * 0.2, ground - 0.42],
        [sx + side * 0.34, ground - 0.1],
        [sx + side * 0.1, ground + 0.02],
        [sx - side * 0.5, ground + 0.02],
      ],
      6
    );
    cel(ctx, sole, { fill: boots, shade: 0.1 });
    const thigh = tube(
      [
        [hx, b.hipY - 0.4],
        [(hx + kx) / 2, (b.hipY + ground) / 2],
        [kx, ground - 0.42],
      ],
      [b.hipW * 0.54, b.hipW * 0.5, 0.5],
      true,
      true
    );
    cel(ctx, thigh.pts, { fill: color, shade: 0.2, weight: 1.2 });
    const crease = lum(color) < 0.36 ? mixColor(color, "#000010", 0.45) : inkOf(color);
    // the knee: a cap of cloth pulled tight across it
    fold(ctx, [thigh.at(0.86, -0.7), thigh.at(0.9, 0), thigh.at(0.86, 0.7)], crease, 0.035, 0.7);
  }
};

const drawLegs = (ctx: Ctx2D, sk: Skeleton, color: string, boots: string, bootTop: number) => {
  const b = sk.build;
  const knee = (b.hipY + b.floorY) / 2 - 0.2;
  if (sk.drop > 2) {
    drawKneelingLegs(ctx, sk, color, boots);
    return;
  }
  const walking = sk.stride !== undefined;
  // the far leg first, so the near one overlaps it
  for (const side of [1, -1]) {
    // walking, the legs pass each other: one foot swings forward off the floor while the other pushes back along it
    const phase = (sk.stride ?? 0) + (side > 0 ? Math.PI : 0);
    const reach = walking ? Math.sin(phase) * 0.8 : 0;
    const lift = walking ? Math.max(0, Math.cos(phase)) * 0.38 : 0;
    const floor = b.floorY - lift;
    const ankle = floor - 0.5;
    const hx = side * b.hipW * 0.5 + (side > 0 ? TURN * 0.5 : 0);
    const ax = side * b.hipW * 0.46 + (side > 0 ? TURN : 0) + reach;
    const kx = (hx + ax) / 2 + 0.05 + (walking ? 0.22 + lift * 0.7 : 0);
    const foot: P[] = smooth(
      [
        [ax - 0.3, ankle - 0.2],
        [ax + 0.3, ankle - 0.2],
        [ax + 0.8, ankle + 0.22],
        [ax + 0.98, floor - 0.06],
        [ax + 0.8, floor + 0.05],
        [ax - 0.34, floor + 0.05],
        [ax - 0.36, ankle + 0.1],
      ],
      6
    );
    cel(ctx, foot, { fill: boots, shade: 0.1 });
    const leg = tube(
      [
        [hx, b.hipY - 0.4],
        [(hx + kx) / 2, (b.hipY + knee) / 2],
        [kx, knee],
        [(kx + ax) / 2 + 0.03, (knee + ankle) / 2],
        [ax, ankle],
      ],
      [b.hipW * 0.54, b.hipW * 0.46, 0.42, 0.37, 0.3],
      true,
      false
    );
    cel(ctx, leg.pts, { fill: color, shade: 0.2, weight: 1.2 });
    const crease = lum(color) < 0.36 ? mixColor(color, "#000010", 0.45) : inkOf(color);
    fold(ctx, [leg.at(0.5, -0.95), leg.at(0.52, -0.2), leg.at(0.47, 0.4)], crease, 0.035, 0.7);
    fold(ctx, [leg.at(0.56, 0.95), leg.at(0.57, 0.4), leg.at(0.6, 0)], crease, 0.03, 0.6);
    if (bootTop > 0) {
      const boot = tube([leg.at(1 - bootTop), leg.at(1 - bootTop / 2), leg.at(1)], [0.41, 0.36, 0.32], false, false);
      cel(ctx, boot.pts, { fill: boots, shade: 0.14, weight: 1.2 });
      seam(ctx, [boot.at(0.05, 1.05), boot.at(0.07, 0), boot.at(0.05, -1.05)], mixColor(boots, "#ffffff", 0.3), 0.05);
    } else {
      fold(ctx, [leg.at(0.93, 0.9), leg.at(0.95, 0.1), leg.at(0.92, -0.5)], crease, 0.03, 0.6);
    }
  }
};

const drawBareLegs = (ctx: Ctx2D, look: Look, sk: Skeleton, top: number, shoes: string) => {
  const b = sk.build;
  for (const side of [1, -1]) {
    const hx = side * 0.52 + (side > 0 ? TURN * 0.5 : 0);
    const ax = side * 0.4 + (side > 0 ? TURN : 0);
    const ankle = b.floorY - 0.55;
    const shoe: P[] = smooth(
      [
        [ax - 0.2, ankle + 0.05],
        [ax + 0.22, ankle + 0.02],
        [ax + 0.6, b.floorY - 0.12],
        [ax + 0.66, b.floorY + 0.02],
        [ax - 0.22, b.floorY + 0.02],
      ],
      6
    );
    const leg = tube(
      [
        [hx, top],
        [(hx + ax) / 2 + 0.03, (top + ankle) / 2],
        [ax, ankle],
      ],
      [0.36, 0.27, 0.15],
      false,
      true
    );
    cel(ctx, leg.pts, { fill: look.skin, line: look.skinLine, shade: 0.12, shadeColor: look.skinShade });
    cel(ctx, shoe, { fill: shoes, shade: 0.08 });
  }
};

type SkirtOpts = { width: number; hem: number; band?: string; fill?: string; folds?: number; hip?: number };

const drawSkirt = (ctx: Ctx2D, look: Look, sk: Skeleton, sway: number, o: SkirtOpts) => {
  const b = sk.build;
  const fill = o.fill ?? look.cloth;
  const line = inkOf(fill);
  const wy = b.waistY - 0.08;
  const midY = (wy + o.hem) / 2;
  const folds = o.folds ?? 7;
  const left = smooth(
    [
      [-b.waistW, wy],
      [-b.hipW * (o.hip ?? 1.22), b.hipY + 0.2],
      [-o.width * 0.8 + sway * 0.5, midY + 0.6],
      [-o.width + sway, o.hem],
    ],
    8
  );
  // the hem rises and falls with each fold
  const hemAt = (i: number): P => [-o.width + (i / folds) * o.width * 2 + sway, o.hem + (i % 2 === 1 ? 0.3 : 0) - Math.abs(i / folds - 0.5) * 0.5];
  const hem: P[] = [];
  for (let i = 0; i <= folds; i += 1) {
    hem.push(hemAt(i));
  }
  const right = smooth(
    [
      [o.width + sway, o.hem - 0.25],
      [o.width * 0.8 + sway * 0.5, midY + 0.6],
      [b.hipW * (o.hip ?? 1.22), b.hipY + 0.2],
      [b.waistW, wy],
    ],
    8
  );
  const shape = [...left, ...smooth(hem, 6).slice(1, -1), ...right];
  cel(ctx, shape, { fill, shade: 0.55, weight: 1.3 });
  ctx.save();
  clipTo(ctx, shape);
  const shade = shadeOf(fill);
  for (let i = 1; i < folds; i += 2) {
    // each fold: a shadow wedge behind a line that runs up toward the waist
    const foot = hemAt(i);
    const k = (i / folds - 0.5) * 2;
    const head: P = [k * b.waistW * 0.9, wy + 0.5 + Math.abs(k) * 0.6];
    const belly: P = [foot[0] * 0.62 + head[0] * 0.38 - 0.1, foot[1] * 0.55 + head[1] * 0.45];
    const back = hemAt(i - 1);
    fillPts(ctx, [...smooth([head, belly, [foot[0], foot[1] + 0.3]], 8), [back[0] * 0.55 + foot[0] * 0.45, back[1] + 0.4], [belly[0] - 0.34, belly[1]]], shade);
    fold(ctx, [[foot[0], foot[1] + 0.1], belly, head], line, 0.04, 0.8);
  }
  if (o.band) {
    for (const [lift, w] of [
      [0.62, 0.13],
      [0.95, 0.035],
    ] as const) {
      seam(
        ctx,
        hem.map(([x, y]): P => [x * (1 - lift * 0.05), y - lift]),
        o.band,
        w
      );
    }
  }
  ctx.restore();
};

// ---------------------------------------------------------------- collars and trims

/** Set while a figure is drawn from behind: the back of a dress has no brooch, and a collar there is a plain band. */
let fromBehind = false;

/** A stand-up collar open at the throat. */
const highCollar = (ctx: Ctx2D, sy: number, male: boolean, fill: string, trim: string) => {
  const w = male ? 0.2 : 0.12;
  if (fromBehind) {
    const half = 0.36 + w;
    cel(
      ctx,
      smooth(
        [
          [TURN - half, sy + 0.2],
          [TURN - half + 0.04, sy - 0.4],
          [TURN + half - 0.04, sy - 0.4],
          [TURN + half, sy + 0.2],
        ],
        6
      ),
      { fill, shade: 0.08, weight: 1.1 }
    );
    seam(ctx, [[TURN - half + 0.06, sy - 0.32], [TURN + half - 0.06, sy - 0.32]], trim, 0.045);
    return;
  }
  for (const dir of [-1, 1]) {
    const x0 = TURN + dir * (0.34 + w) - (dir < 0 ? 0.05 : 0);
    const x1 = TURN + 0.04;
    const wing: P[] = smooth(
      [
        [x0, sy + 0.2],
        [x0 + dir * 0.02, sy - 0.2],
        [x0 - dir * 0.08, sy - 0.46],
        [(x0 + x1) / 2, sy - 0.36],
        [x1 + dir * 0.03, sy - 0.18],
        [x1, sy + 0.26],
      ],
      6
    );
    cel(ctx, wing, { fill, shade: 0.08, weight: 1.1 });
    seam(
      ctx,
      [
        [x0 - dir * 0.07, sy - 0.39],
        [(x0 + x1) / 2, sy - 0.29],
        [x1 + dir * 0.05, sy - 0.12],
      ],
      trim,
      0.045
    );
  }
};

/** A shirt collar: two points folded down from the neck. */
const shirtCollar = (ctx: Ctx2D, sy: number, fill: string, spread: number) => {
  if (fromBehind) {
    return;
  }
  for (const dir of [-1, 1]) {
    cel(
      ctx,
      [
        [TURN + dir * 0.02, sy + 0.34],
        [TURN + dir * (0.3 + spread), sy - 0.36],
        [TURN + dir * (0.52 + spread), sy - 0.2],
        [TURN + dir * (0.44 + spread), sy + 0.34],
      ],
      { fill, shade: 0.06, weight: 0.9 }
    );
  }
};

/** A short cape over the shoulders: it hides the joints and gives the bust a silhouette. */
const capelet = (ctx: Ctx2D, sk: Skeleton, fill: string, trim: string, drop: number, lift: [number, number] = [0, 0]) => {
  const b = sk.build;
  const sy = b.shoulderY;
  const sw = b.shoulderW;
  const fx = (x: number) => x * FAR + TURN;
  const nearEdge = -sw - 0.46;
  const farEdge = fx(sw) + 0.44;
  // an arm thrown up carries its side of the cape with it
  const [upNear, upFar] = lift;
  const top: P[] = [
    [nearEdge - 0.02 - upNear * 0.3, sy + drop * 0.72 - upNear * drop * 0.6],
    [nearEdge + 0.04 - upNear * 0.1, sy + 0.36 - upNear * 0.5],
    [-sw + 0.1, sy - 0.14],
    [-0.5, sy - 0.42],
    [TURN, sy - 0.5],
    [0.6 + TURN, sy - 0.42],
    [fx(sw) - 0.1, sy - 0.14],
    [farEdge - 0.04 + upFar * 0.1, sy + 0.36 - upFar * 0.5],
    [farEdge + 0.02 + upFar * 0.3, sy + drop * 0.72 - upFar * drop * 0.6],
  ];
  // the lower edge hangs in soft points
  const count = 6;
  const lower: P[] = [];
  for (let i = 0; i <= count * 2; i += 1) {
    const k = i / (count * 2);
    const x = farEdge + upFar * 0.3 + (nearEdge - upNear * 0.3 - farEdge - upFar * 0.3) * k;
    const sag = Math.sin(k * Math.PI) * 0.5;
    const up = (upFar * (1 - k) ** 2 + upNear * k ** 2) * drop * 0.6;
    lower.push([x, sy + drop * 0.78 + sag + (i % 2 === 0 ? 0.18 : 0) - up]);
  }
  const shape = [...smooth(top, 8), ...smooth(lower, 5).slice(1, -1)];
  cel(ctx, shape, { fill, shade: 0.24, weight: 1.3 });
  ctx.save();
  clipTo(ctx, shape);
  for (const [lift, w] of [
    [0.24, 0.1],
    [0.42, 0.03],
  ] as const) {
    seam(
      ctx,
      smooth(lower, 5).map(([x, y]): P => [x, y - lift]),
      trim,
      w
    );
  }
  const line = inkOf(fill);
  // folds falling from each shoulder
  fold(ctx, [[-sw + 0.1, sy + 0.1], [-sw - 0.1, sy + 0.6], [-sw - 0.2, sy + drop * 0.7]], line, 0.03, 0.6);
  fold(ctx, [[-sw * 0.55, sy + 0.2], [-sw * 0.6, sy + 0.7], [-sw * 0.66, sy + drop * 0.86]], line, 0.03, 0.5);
  fold(ctx, [[fx(sw) - 0.14, sy + 0.1], [fx(sw) + 0.04, sy + 0.6], [fx(sw) + 0.12, sy + drop * 0.7]], line, 0.03, 0.6);
  ctx.restore();
};

const brooch = (ctx: Ctx2D, x: number, y: number, r: number, gem: string, trim: string) => {
  if (fromBehind) {
    return;
  }
  cel(ctx, circle(x, y, r, 14), { fill: trim, shade: r * 0.5, line: GOLD_DARK, weight: 0.9 });
  cel(ctx, circle(x, y, r * 0.62, 12), { fill: gem, shade: r * 0.35, weight: 0.6 });
  fillPts(ctx, circle(x + r * 0.18, y - r * 0.2, r * 0.18, 8), "rgba(255,255,255,0.9)");
};

/** Fringed shoulder boards. */
const epaulettes = (ctx: Ctx2D, sk: Skeleton, trim: string) => {
  const b = sk.build;
  for (const side of [1, -1]) {
    const cx = side * (b.shoulderW - 0.16) * (side > 0 ? FAR : 1) + (side > 0 ? TURN : 0);
    const cy = b.shoulderY + 0.06;
    const rot = side * 0.3;
    ctx.strokeStyle = trim;
    for (let i = 0; i < 6; i += 1) {
      const x = cx + side * (-0.3 + i * 0.15);
      fold(ctx, [[x, cy + 0.1], [x + side * 0.02, cy + 0.34], [x + side * 0.05, cy + 0.52]], shadeOf(trim), 0.07, 1);
    }
    cel(ctx, ellipse(cx, cy, 0.5, 0.2, rot, 18), { fill: trim, shade: 0.09, line: inkOf(trim), weight: 1.1 });
    seam(ctx, ellipse(cx, cy, 0.36, 0.11, rot, 14).slice(0, 9), mixColor(trim, "#ffffff", 0.6), 0.025, 0.9);
  }
};

// ---------------------------------------------------------------- costumes

type Costume = {
  /** everything below the waist, drawn before the torso */
  lower: (ctx: Ctx2D) => void;
  /** the torso piece itself */
  torso: P[];
  torsoFill: string;
  torsoLine: string;
  torsoShade?: string;
  /** a skirt or apron that hangs from the waist over the torso piece */
  mid?: (ctx: Ctx2D) => void;
  /** seams, buttons, sashes: drawn on the torso, under the arms */
  details: (ctx: Ctx2D) => void;
  /** collars, capes, shoulder boards: drawn over the arms */
  over: (ctx: Ctx2D) => void;
};

const bustShade = (ctx: Ctx2D, sk: Skeleton, color: string) => {
  const b = sk.build;
  const y = b.shoulderY + 1.62;
  fillPts(
    ctx,
    smooth(
      [
        [-b.waistW * 1.0, y - 0.2],
        [-0.3, y + 0.24],
        [TURN + 0.06, y + 0.08],
        [0.56, y + 0.26],
        [b.waistW * 1.2, y - 0.2],
        [0.5, y + 0.52],
        [TURN, y + 0.32],
        [-0.34, y + 0.5],
      ],
      6
    ),
    color
  );
};

const waistPulls = (ctx: Ctx2D, sk: Skeleton, color: string) => {
  const b = sk.build;
  fold(ctx, [[-b.waistW * 0.98, b.waistY - 0.3], [-b.waistW * 0.5, b.waistY - 0.42], [-b.waistW * 0.15, b.waistY - 0.75]], color, 0.03, 0.55);
  fold(ctx, [[b.waistW * 0.98, b.waistY - 0.32], [b.waistW * 0.6, b.waistY - 0.44], [b.waistW * 0.3, b.waistY - 0.66]], color, 0.03, 0.55);
  fold(ctx, [[-b.waistW * 0.9, b.waistY - 0.7], [-b.waistW * 0.55, b.waistY - 0.9]], color, 0.025, 0.45);
};

const belt = (ctx: Ctx2D, sk: Skeleton, fill: string, h: number, buckle: string | null) => {
  const b = sk.build;
  const y = b.waistY - h * 0.4;
  cel(
    ctx,
    [
      [-b.waistW - 0.04, y],
      [0, y + 0.05],
      [b.waistW + 0.04, y],
      [b.waistW + 0.05, y + h],
      [0, y + h + 0.06],
      [-b.waistW - 0.05, y + h],
    ],
    { fill, shade: h * 0.4, weight: 0.9 }
  );
  if (buckle) {
    cel(
      ctx,
      [
        [TURN - 0.2, y - 0.03],
        [TURN + 0.2, y - 0.03],
        [TURN + 0.2, y + h + 0.09],
        [TURN - 0.2, y + h + 0.09],
      ],
      { fill: buckle, shade: 0.06, line: GOLD_DARK, weight: 0.9 }
    );
  }
};

const dressCostume = (look: Look, sk: Skeleton, sway: number, lift: [number, number]): Costume => {
  const b = sk.build;
  const sy = b.shoulderY;
  const torso = torsoPts(sk, false, sy - 0.3);
  const line = inkOf(look.cloth);
  return {
    lower: () => undefined,
    mid: (ctx) => {
      drawSkirt(ctx, look, sk, sway, { width: 2.9, hem: b.floorY - 0.3, band: look.trim });
      belt(ctx, sk, look.trim, 0.26, null);
    },
    torso,
    torsoFill: look.cloth,
    torsoLine: line,
    details: (ctx) => {
      bustShade(ctx, sk, shadeOf(look.cloth));
      waistPulls(ctx, sk, line);
      // a gold-edged panel down the front
      for (const dir of [-1, 1]) {
        seam(ctx, [[TURN + dir * 0.3, sy - 0.2], [TURN + dir * 0.34, sy + 1.6], [TURN + dir * 0.22, b.waistY - 0.1]], look.trim, 0.05);
      }
      for (let i = 0; i < 3; i += 1) {
        const y = sy + 2.0 + i * 0.5;
        cel(
          ctx,
          [
            [TURN, y - 0.11],
            [TURN + 0.1, y],
            [TURN, y + 0.11],
            [TURN - 0.1, y],
          ],
          { fill: look.trim, shade: 0, line: GOLD_DARK, weight: 0.6 }
        );
      }
    },
    over: (ctx) => {
      capelet(ctx, sk, look.cloth, look.trim, 1.5, lift);
      highCollar(ctx, sy, false, look.cloth, look.trim);
      brooch(ctx, TURN + 0.02, sy + 0.36, 0.17, look.eye, look.trim);
    },
  };
};

const gownCostume = (look: Look, sk: Skeleton, sway: number): Costume => {
  const b = sk.build;
  const sy = b.shoulderY;
  const torso = torsoPts(sk, false, sy - 0.06);
  const top = sy + 0.95;
  const bodice: P[] = [
    ...smooth(
      [
        [-2.4, top + 0.1],
        [-0.9, top - 0.1],
        [-0.45, top - 0.24],
        [TURN, top + 0.14],
        [0.6, top - 0.24],
        [1.0, top - 0.1],
        [2.4, top + 0.1],
      ],
      6
    ),
    [2.4, b.hipY + 0.4],
    [-2.4, b.hipY + 0.4],
  ];
  return {
    lower: () => undefined,
    mid: (ctx) => {
      drawSkirt(ctx, look, sk, sway, { width: 3.1, hem: b.floorY, band: look.trim });
      belt(ctx, sk, look.trim, 0.22, null);
    },
    torso,
    torsoFill: look.skin,
    torsoLine: look.skinLine,
    torsoShade: look.skinShade,
    details: (ctx) => {
      // collarbones
      fold(ctx, [[-0.2 + TURN, sy + 0.14], [-0.5, sy + 0.2], [-0.84, sy + 0.08]], look.skinLine, 0.025, 0.55);
      fold(ctx, [[0.2 + TURN, sy + 0.14], [0.56, sy + 0.2], [0.86, sy + 0.08]], look.skinLine, 0.025, 0.55);
      cel(ctx, bodice, { fill: look.cloth, shade: 0.3 });
      ctx.save();
      clipTo(ctx, bodice);
      bustShade(ctx, sk, shadeOf(look.cloth));
      seam(ctx, bodice.slice(0, 37).map(([x, y]): P => [x, y + 0.1]), look.trim, 0.06);
      seam(ctx, [[TURN, top + 0.3], [TURN + 0.02, b.waistY]], look.trim, 0.04);
      for (const k of [-1, 1]) {
        fold(ctx, [[TURN + k * 0.5, top + 0.9], [TURN + k * 0.3, b.waistY - 0.5], [TURN + k * 0.12, b.waistY]], inkOf(look.cloth), 0.03, 0.6);
      }
      ctx.restore();
    },
    over: () => undefined,
  };
};

const uniformCostume = (look: Look, sk: Skeleton): Costume => {
  const b = sk.build;
  const sy = b.shoulderY;
  const torso = torsoPts(sk, true, sy - 0.42, 0.6);
  const dark = mixColor(look.cloth, "#000010", 0.45);
  const sash = "#2f5fd0";
  return {
    lower: (ctx) => drawLegs(ctx, sk, look.cloth, "#23232f", 0.42),
    torso,
    torsoFill: look.cloth,
    torsoLine: inkOf(look.cloth),
    details: (ctx) => {
      // the sash from the near shoulder to the far hip
      const band: P[] = [
        [-b.shoulderW - 0.3, sy + 0.16],
        [-b.shoulderW + 0.62, sy - 0.3],
        [b.waistW + 0.3, b.waistY - 0.16],
        [b.waistW - 0.56, b.waistY + 0.5],
      ];
      cel(ctx, band, { fill: sash, shade: 0.2, line: null });
      seam(ctx, [band[0] ?? [0, 0], band[3] ?? [0, 0]], shadeOf(shadeOf(sash)), 0.03);
      seam(ctx, [band[1] ?? [0, 0], band[2] ?? [0, 0]], mixColor(sash, "#ffffff", 0.4), 0.03);
      // the front panel and its two rows of buttons
      seam(ctx, [[TURN + 0.62, sy - 0.1], [TURN + 0.7, sy + 1.6], [TURN + 0.5, b.waistY], [TURN + 0.42, b.hipY + 0.6]], dark, 0.035, 0.9);
      for (let i = 0; i < 4; i += 1) {
        const y = sy + 0.75 + i * 0.62;
        button(ctx, TURN - 0.26 + i * 0.015, y, 0.095, look.trim);
        button(ctx, TURN + 0.42 - i * 0.02, y, 0.095, look.trim);
      }
      waistPulls(ctx, sk, dark);
      fold(ctx, [[-b.shoulderW * 0.82, sy + 1.3], [-b.shoulderW * 0.5, sy + 1.5], [-b.shoulderW * 0.3, sy + 1.36]], dark, 0.035, 0.7);
      belt(ctx, sk, look.trim, 0.3, "#e8c860");
      // the skirt of the jacket splits at the front
      seam(ctx, [[TURN + 0.44, b.waistY + 0.3], [TURN + 0.36, b.hipY + 0.6]], dark, 0.03, 0.9);
    },
    over: (ctx) => {
      epaulettes(ctx, sk, look.trim);
      highCollar(ctx, sy, true, look.cloth, look.trim);
    },
  };
};

const coatCostume = (look: Look, sk: Skeleton, sway: number, lift: [number, number]): Costume => {
  const b = sk.build;
  const sy = b.shoulderY;
  const vestment = lum(look.cloth) > 0.6;
  const torso = torsoPts(sk, true, sy - 0.42);
  const line = inkOf(look.cloth);
  const dark = vestment ? line : mixColor(look.cloth, "#000010", 0.5);
  return {
    lower: (ctx) => {
      if (!vestment) {
        drawLegs(ctx, sk, mixColor(look.cloth, "#000010", 0.25), "#0e0d16", 0.3);
      }
      // the robe or the coat's skirts, to the ankle
      drawSkirt(ctx, look, sk, sway * 0.6, { width: vestment ? 2.5 : 2.1, hem: b.floorY - (vestment ? 0.2 : 2.6), folds: 5, ...(vestment ? { band: look.trim } : {}) });
    },
    torso,
    torsoFill: look.cloth,
    torsoLine: line,
    details: (ctx) => {
      waistPulls(ctx, sk, dark);
      if (vestment) {
        // a stole: two gold-edged bands hanging from the neck
        for (const dir of [-1, 1]) {
          const x = TURN + dir * 0.5;
          const band: P[] = [
            [x - 0.24, sy - 0.3],
            [x + 0.24, sy - 0.3],
            [x + 0.28 + dir * 0.06, b.hipY + 1.4],
            [x - 0.28 + dir * 0.06, b.hipY + 1.4],
          ];
          cel(ctx, band, { fill: look.trim, shade: 0.12, line: GOLD_DARK, weight: 0.9 });
          for (let i = 0; i < 3; i += 1) {
            const y = sy + 1.2 + i * 1.5;
            cel(
              ctx,
              [
                [x, y - 0.2],
                [x + 0.13, y],
                [x, y + 0.2],
                [x - 0.13, y],
              ],
              { fill: "#fff6d8", shade: 0, line: GOLD_DARK, weight: 0.6 }
            );
          }
        }
      } else {
        seam(ctx, [[TURN + 0.14, sy - 0.3], [TURN + 0.16, b.hipY + 0.4]], look.trim, 0.04);
        for (let i = 0; i < 4; i += 1) {
          const y = sy + 0.9 + i * 0.62;
          seam(ctx, [[TURN - 0.34, y], [TURN + 0.5, y]], look.trim, 0.035);
          button(ctx, TURN - 0.36, y, 0.085, look.trim);
          button(ctx, TURN + 0.52, y, 0.085, look.trim);
        }
        belt(ctx, sk, "#6f1226", 0.3, look.trim);
      }
    },
    over: (ctx) => {
      if (vestment) {
        capelet(ctx, sk, look.cloth, look.trim, 1.15, lift);
        highCollar(ctx, sy, true, look.cloth, look.trim);
        brooch(ctx, TURN + 0.02, sy + 0.32, 0.16, look.eye, look.trim);
      } else {
        highCollar(ctx, sy, true, look.cloth, look.trim);
      }
    },
  };
};

const suitCostume = (look: Look, sk: Skeleton): Costume => {
  const b = sk.build;
  const sy = b.shoulderY;
  const torso = torsoPts(sk, look.male, sy - 0.4, 0.55);
  const dark = lum(look.cloth) < 0.36 ? mixColor(look.cloth, "#000010", 0.5) : inkOf(look.cloth);
  const open = b.waistY - 0.5;
  // the V of shirt between the lapels
  const shirt: P[] = [
    [TURN - 0.5, sy - 0.42],
    [TURN + 0.5, sy - 0.42],
    [TURN + 0.06, open],
  ];
  return {
    lower: (ctx) => {
      if (look.male) {
        drawLegs(ctx, sk, look.cloth, "#16141c", 0);
      } else {
        drawBareLegs(ctx, look, sk, b.hipY + 2.6, "#16141c");
        cel(
          ctx,
          smooth(
            [
              [-b.waistW, b.waistY],
              [-b.hipW - 0.12, b.hipY + 0.5],
              [-b.hipW * 0.86, b.hipY + 3.0],
              [b.hipW * 0.86, b.hipY + 3.0],
              [b.hipW + 0.12, b.hipY + 0.5],
              [b.waistW, b.waistY],
            ],
            6
          ),
          { fill: look.cloth, shade: 0.3 }
        );
      }
    },
    torso,
    torsoFill: look.cloth,
    torsoLine: inkOf(look.cloth),
    details: (ctx) => {
      cel(ctx, shirt, { fill: "#ffffff", shade: 0.1, line: null });
      // tie, or an open collar for a woman's suit
      if (look.male) {
        cel(
          ctx,
          [
            [TURN - 0.1, sy - 0.14],
            [TURN + 0.14, sy - 0.14],
            [TURN + 0.22, open - 0.5],
            [TURN + 0.05, open - 0.1],
            [TURN - 0.14, open - 0.5],
          ],
          { fill: look.trim, shade: 0.08, weight: 0.9 }
        );
        cel(ctx, [[TURN - 0.15, sy - 0.3], [TURN + 0.18, sy - 0.3], [TURN + 0.12, sy - 0.06], [TURN - 0.08, sy - 0.06]], { fill: look.trim, shade: 0.04, weight: 0.9 });
      }
      // lapels: each a folded-back wedge with a notch
      for (const dir of [-1, 1]) {
        const lapel: P[] = [
          [TURN + dir * 0.5, sy - 0.44],
          [TURN + dir * 0.98, sy + 0.5],
          [TURN + dir * 0.76, sy + 0.62],
          [TURN + dir * 0.9, sy + 0.9],
          [TURN + 0.06 + dir * 0.02, open + 0.06],
        ];
        cel(ctx, lapel, { fill: mixColor(look.cloth, "#ffffff", 0.06), shade: 0.1, weight: 1 });
      }
      button(ctx, TURN + 0.08, open + 0.4, 0.085, dark);
      button(ctx, TURN + 0.1, open + 1.0, 0.085, dark);
      seam(ctx, [[TURN + 0.06, open + 0.1], [TURN + 0.16, b.hipY + 0.5]], dark, 0.03, 0.9);
      // breast pocket with a fold of white
      seam(ctx, [[-b.shoulderW * 0.62, sy + 1.3], [-b.shoulderW * 0.22, sy + 1.24]], dark, 0.03, 0.9);
      cel(ctx, [[-b.shoulderW * 0.56, sy + 1.3], [-b.shoulderW * 0.46, sy + 1.08], [-b.shoulderW * 0.32, sy + 1.26]], { fill: "#ffffff", shade: 0, weight: 0.6 });
      waistPulls(ctx, sk, dark);
      seam(ctx, [[-b.hipW * 0.8, b.waistY + 0.6], [-b.hipW * 0.3, b.waistY + 0.56]], dark, 0.03, 0.8);
    },
    over: (ctx) => shirtCollar(ctx, sy, "#ffffff", 0.02),
  };
};

const scrubsCostume = (look: Look, sk: Skeleton): Costume => {
  const b = sk.build;
  const sy = b.shoulderY;
  const torso = torsoPts(sk, look.male, sy - 0.3, 0.7);
  const line = inkOf(look.cloth);
  return {
    lower: (ctx) => drawLegs(ctx, sk, look.cloth, "#f4f4fa", 0),
    torso,
    torsoFill: look.cloth,
    torsoLine: line,
    details: (ctx) => {
      // V neck showing skin, edged with a band
      const vee: P[] = [
        [TURN - 0.44, sy - 0.32],
        [TURN + 0.44, sy - 0.32],
        [TURN + 0.04, sy + 0.62],
      ];
      cel(ctx, vee, { fill: look.skin, shade: 0.1, shadeColor: look.skinShade, line: null });
      seam(ctx, [[TURN - 0.5, sy - 0.36], [TURN + 0.04, sy + 0.7], [TURN + 0.52, sy - 0.36]], shadeOf(look.cloth), 0.09);
      if (!look.male) {
        bustShade(ctx, sk, shadeOf(look.cloth));
      }
      waistPulls(ctx, sk, line);
      // chest pocket with a pen, hip pockets
      cel(ctx, [[-b.shoulderW * 0.66, sy + 1.0], [-b.shoulderW * 0.2, sy + 0.96], [-b.shoulderW * 0.22, sy + 1.56], [-b.shoulderW * 0.62, sy + 1.6]], { fill: look.cloth, shade: 0.05, weight: 0.8 });
      cel(ctx, capsule(-b.shoulderW * 0.5, sy + 1.2, -Math.PI / 2, 0.42, 0.035, 0.03), { fill: "#e0465a", shade: 0, weight: 0.5 });
      seam(ctx, [[-b.hipW * 0.9, b.waistY + 0.4], [-b.hipW * 0.25, b.waistY + 0.36]], line, 0.03, 0.8);
      seam(ctx, [[b.hipW * 0.3, b.waistY + 0.36], [b.hipW * 0.9, b.waistY + 0.4]], line, 0.03, 0.8);
      // name badge on a clip
      cel(ctx, [[TURN + 0.4, sy + 1.02], [TURN + 0.9, sy + 1.0], [TURN + 0.92, sy + 1.36], [TURN + 0.42, sy + 1.38]], { fill: "#ffffff", shade: 0.04, weight: 0.7 });
      seam(ctx, [[TURN + 0.5, sy + 1.14], [TURN + 0.82, sy + 1.13]], look.accent, 0.05);
      seam(ctx, [[TURN + 0.5, sy + 1.27], [TURN + 0.74, sy + 1.26]], "#9aa2b8", 0.03);
    },
    over: () => undefined,
  };
};

const blouseCostume = (look: Look, sk: Skeleton): Costume => {
  const b = sk.build;
  const sy = b.shoulderY;
  const torso = torsoPts(sk, look.male, sy - 0.3);
  const line = inkOf(look.cloth);
  const skirt = "#3a4160";
  return {
    lower: (ctx) => {
      if (look.male) {
        drawLegs(ctx, sk, skirt, "#16141c", 0);
        return;
      }
      drawBareLegs(ctx, look, sk, b.hipY + 2.8, "#2b2b3c");
      cel(
        ctx,
        smooth(
          [
            [-b.waistW, b.waistY],
            [-b.hipW - 0.12, b.hipY + 0.5],
            [-b.hipW * 0.84, b.hipY + 3.3],
            [b.hipW * 0.84, b.hipY + 3.3],
            [b.hipW + 0.12, b.hipY + 0.5],
            [b.waistW, b.waistY],
          ],
          6
        ),
        { fill: skirt, shade: 0.3 }
      );
    },
    torso,
    torsoFill: look.cloth,
    torsoLine: line,
    details: (ctx) => {
      if (!look.male) {
        bustShade(ctx, sk, shadeOf(look.cloth));
      }
      waistPulls(ctx, sk, line);
      seam(ctx, [[TURN + 0.02, sy + 0.3], [TURN + 0.06, b.hipY]], line, 0.025, 0.8);
      for (let i = 0; i < 4; i += 1) {
        button(ctx, TURN + 0.04, sy + 0.8 + i * 0.7, 0.06, "#e8ecf6");
      }
      // lanyard and pass
      seam(ctx, [[TURN - 0.44, sy - 0.1], [TURN + 0.05, b.waistY - 0.95], [TURN + 0.46, sy - 0.1]], look.trim, 0.06);
      cel(ctx, [[TURN - 0.26, b.waistY - 0.98], [TURN + 0.36, b.waistY - 0.98], [TURN + 0.36, b.waistY - 0.2], [TURN - 0.26, b.waistY - 0.2]], { fill: "#ffffff", shade: 0.05, line: inkOf(look.trim), weight: 0.8 });
      belt(ctx, sk, skirt, 0.2, null);
    },
    over: (ctx) => shirtCollar(ctx, sy, "#ffffff", 0.04),
  };
};

/** An academy uniform: a blazer over a white shirt, a ribbon bow or a tie, a pleated skirt or trousers. */
const schoolCostume = (look: Look, sk: Skeleton, sway: number): Costume => {
  const b = sk.build;
  const sy = b.shoulderY;
  // a blazer is cut in below the waist: left as the body's own outline its hem flares like a bell
  const torso = torsoPts(sk, look.male, sy - 0.4, 0.5).map(([x, y]): P => (y > b.waistY + 0.05 ? [TURN + (x - TURN) * 0.86, y] : [x, y]));
  const dark = mixColor(look.cloth, "#000010", 0.5);
  const grey = "#5c647e";
  const open = b.waistY - 0.7;
  const shirt: P[] = [
    [TURN - 0.5, sy - 0.42],
    [TURN + 0.5, sy - 0.42],
    [TURN + 0.06, open],
  ];
  return {
    lower: (ctx) => {
      if (look.male) {
        drawLegs(ctx, sk, grey, "#16141c", 0);
      } else {
        drawBareLegs(ctx, look, sk, b.hipY + 2.6, "#3a2a2e");
        drawSkirt(ctx, look, sk, sway, { width: 1.5, hem: b.hipY + 3.1, folds: 7, fill: grey, hip: 0.95 });
      }
    },
    torso,
    torsoFill: look.cloth,
    torsoLine: inkOf(look.cloth),
    details: (ctx) => {
      cel(ctx, shirt, { fill: "#ffffff", shade: 0.1, line: null });
      if (look.male) {
        // a tie, worn a little loose
        cel(
          ctx,
          [
            [TURN - 0.1, sy - 0.08],
            [TURN + 0.14, sy - 0.08],
            [TURN + 0.2, open - 0.5],
            [TURN + 0.05, open - 0.12],
            [TURN - 0.12, open - 0.5],
          ],
          { fill: look.trim, shade: 0.08, weight: 0.9 }
        );
        cel(ctx, [[TURN - 0.15, sy - 0.24], [TURN + 0.18, sy - 0.24], [TURN + 0.12, sy - 0.02], [TURN - 0.08, sy - 0.02]], { fill: look.trim, shade: 0.04, weight: 0.9 });
      }
      // lapels
      for (const dir of [-1, 1]) {
        const lapel: P[] = [
          [TURN + dir * 0.5, sy - 0.44],
          [TURN + dir * 0.94, sy + 0.5],
          [TURN + dir * 0.72, sy + 0.62],
          [TURN + dir * 0.84, sy + 0.86],
          [TURN + 0.06 + dir * 0.02, open + 0.06],
        ];
        cel(ctx, lapel, { fill: mixColor(look.cloth, "#ffffff", 0.08), shade: 0.1, weight: 1 });
      }
      // piping down the front edge and two gold buttons
      seam(ctx, [[TURN + 0.06, open + 0.1], [TURN + 0.14, b.hipY + 0.5]], "#e9ecf6", 0.035, 0.9);
      button(ctx, TURN + 0.1, open + 0.42, 0.09, "#e2b84a");
      button(ctx, TURN + 0.12, open + 1.0, 0.09, "#e2b84a");
      // the academy crest on the breast: a small shield
      const cx = -b.shoulderW * 0.42;
      cel(ctx, [[cx - 0.2, sy + 1.02], [cx + 0.2, sy + 1.02], [cx + 0.2, sy + 1.3], [cx, sy + 1.52], [cx - 0.2, sy + 1.3]], { fill: "#e2b84a", shade: 0.06, weight: 0.7 });
      waistPulls(ctx, sk, dark);
    },
    over: (ctx) => {
      shirtCollar(ctx, sy, "#ffffff", 0.03);
      if (look.male || fromBehind) {
        return;
      }
      // a ribbon bow at the collar: two loops, two tails, a knot
      const y = sy - 0.02;
      for (const dir of [-1, 1]) {
        cel(ctx, [[TURN, y], [TURN + dir * 0.5, y - 0.26], [TURN + dir * 0.56, y + 0.24]], { fill: look.trim, shade: 0.1, weight: 0.9 });
        cel(ctx, [[TURN, y + 0.04], [TURN + dir * 0.3, y + 0.62], [TURN + dir * 0.08, y + 0.6]], { fill: look.trim, shade: 0.14, weight: 0.9 });
      }
      cel(ctx, [[TURN - 0.1, y - 0.1], [TURN + 0.1, y - 0.1], [TURN + 0.1, y + 0.12], [TURN - 0.1, y + 0.12]], { fill: look.trim, shade: 0.02, weight: 0.9 });
    },
  };
};

const plainCostume = (look: Look, sk: Skeleton, sway: number): Costume => {
  const b = sk.build;
  const sy = b.shoulderY;
  const torso = torsoPts(sk, look.male, sy - 0.34, look.male ? 0.5 : 0);
  const line = inkOf(look.cloth);
  const apron = look.extras.includes("apron");
  return {
    lower: (ctx) => {
      if (look.male) {
        drawLegs(ctx, sk, look.clothShade, "#2b2b3c", 0);
      } else {
        drawBareLegs(ctx, look, sk, b.hipY + 3, "#3a2f36");
        drawSkirt(ctx, look, sk, sway, { width: 2.0, hem: b.hipY + 4.6, folds: 5, fill: look.clothShade });
      }
    },
    torso,
    torsoFill: look.cloth,
    torsoLine: line,
    details: (ctx) => {
      if (!look.male) {
        bustShade(ctx, sk, shadeOf(look.cloth));
      }
      waistPulls(ctx, sk, line);
      // a round neck with a rib
      seam(ctx, [[TURN - 0.5, sy - 0.3], [TURN, sy + 0.06], [TURN + 0.5, sy - 0.3]], shadeOf(look.cloth), 0.09);
      if (apron) {
        const bib: P[] = [
          [TURN - 0.62, sy + 0.7],
          [TURN + 0.62, sy + 0.7],
          [b.waistW + 0.2, b.waistY],
          [b.hipW + 0.3, b.hipY + 2.6],
          [-b.hipW - 0.3, b.hipY + 2.6],
          [-b.waistW - 0.2, b.waistY],
        ];
        cel(ctx, bib, { fill: "#ffffff", shade: 0.2, weight: 1 });
        seam(ctx, [[TURN - 0.6, sy + 0.74], [-0.5, sy - 0.3]], "#ffffff", 0.1);
        seam(ctx, [[TURN + 0.6, sy + 0.74], [0.66, sy - 0.3]], "#ffffff", 0.1);
        seam(ctx, [[-b.waistW - 0.2, b.waistY], [b.waistW + 0.2, b.waistY]], shadeOf("#ffffff"), 0.07);
      }
    },
    over: () => undefined,
  };
};

export const costumeFor = (look: Look, sk: Skeleton, sway: number, lift: [number, number] = [0, 0]): Costume => {
  switch (look.outfit) {
    case "gown":
      return gownCostume(look, sk, sway);
    case "dress":
      return dressCostume(look, sk, sway, lift);
    case "uniform":
    case "work":
      return uniformCostume(look, sk);
    case "robe":
      return dressCostume(look, sk, sway, lift);
    case "coat":
      return coatCostume(look, sk, sway, lift);
    case "suit":
      return suitCostume(look, sk);
    case "scrubs":
      return scrubsCostume(look, sk);
    case "blouse":
      return blouseCostume(look, sk);
    case "school":
      return schoolCostume(look, sk, sway);
    default:
      return plainCostume(look, sk, sway);
  }
};

// ---------------------------------------------------------------- assembly

export type BodyOpts = {
  pose: string;
  sway: number;
  /** each loose part's own swing (hair, skirt, cape), when the caller works them out separately */
  swayParts?: SwayParts;
  /** draw only the arms and hands */
  armsOnly: boolean;
  /** seen from behind: the cut of the clothes, without what is worn on the front */
  back?: boolean;
  /** the figure's turn, -1 to 1: the modelled body turns to three-quarter by its size */
  turn?: number;
  /** where the head wants its neck, when the modelled body draws it (bodyDrawsNeck) */
  neck?: NeckRig | null;
  /** where the body is drawn against the head, in the rig's units */
  shift?: [number, number];
};

/** Whether the body brings the neck: the modelled body does, so the collar can close round it. */
export const bodyDrawsNeck = (look: Look) => bodyMode() === "3d" && modelled(look);

/** Is this arm's hand in front of the body, so the arm must overlap the torso? */
const crossesBody = (arm: Arm, sk: Skeleton) => Math.abs(arm.hand.x) < sk.build.shoulderW * 0.95 && arm.hand.y < sk.build.hipY;

/**
 * The body below the neck. Returns a function that draws whatever has to go
 * over the head afterwards: arms thrown up, hands at the face.
 */
/** Hands brought together and drawn as one: a clasp, a press, a muffle. Null where the hands are apart. */
const joinedHands = (ctx: Ctx2D, look: Look, sk: Skeleton, pose: string): (() => void) | null => {
  const s = sleeveOf(look);
  const handSize = handSizeOf(look.male);
  const handLine = s.hand === look.skin ? look.skinLine : inkOf(s.hand);
  const handShade = s.hand === look.skin ? look.skinShade : shadeOf(s.hand);
  if (pose === "pray" || pose === "beg") {
    return () => drawClasp(ctx, sk, handSize * 0.92, s.hand, handLine, handShade);
  }
  if (pose === "pump") {
    return () => drawPress(ctx, sk, handSize * 1.2, s.hand, handLine, handShade);
  }
  if (pose === "muffle") {
    // two flat hands laid one over the other across the mouth
    return () => drawMuffle(ctx, sk, handSize * MUFFLE_SCALE, s.hand, handLine, handShade);
  }
  return null;
};

/**
 * The modelled body (the default; BODY=2d for the drawn one). Its hands are the drawn ones: each is printed
 * on a card at its place in depth, coming out of the sleeve, and hands that
 * meet are drawn as one shape over the modelled arms, as in the drawn body.
 */
const drawModelled = (ctx: Ctx2D, look: Look, sk: Skeleton, o: BodyOpts): (() => void) => {
  const joined = joinedHands(ctx, look, sk, o.pose);
  const s = sleeveOf(look);
  const handSize = handSizeOf(look.male);
  const handLine = s.hand === look.skin ? look.skinLine : inkOf(s.hand);
  const handShade = s.hand === look.skin ? look.skinShade : shadeOf(s.hand);
  const [leadHand, rearHand] = handsFor(o.pose);
  const fist = sk.holds !== undefined && OWN_FIST.has(sk.holds) ? fistAt(sk.leadSide === 1 ? sk.right : sk.left, sk.holds) : null;
  const hands = (
    [
      [sk.left, -1],
      [sk.right, 1],
    ] as const
  ).flatMap(([arm, side]) => {
    const lead = (sk.leadSide === 1 ? sk.right : sk.left) === arm;
    // a hand placed on something makes its own shape; a hand holding something closes round it
    const holding = lead && sk.holds ? GRIP_ON[sk.holds] : undefined;
    const kind = holding ?? arm.grip ?? (lead ? leadHand : rearHand);
    // a sword or a goblet closes its own fingers round its grip: the hand holding it, and the other one when it is
    // there too, is the back of a hand leading into those fingers
    const onGrip = fist !== null && celFinish() && (lead || Math.hypot(arm.hand.x - fist[0], arm.hand.y - fist[1]) < HILT_REACH);
    const paint = onGrip
      ? (c: Ctx2D) => drawHilt(c, arm, side, fist, handSize, s.hand, handLine, handShade)
      : (c: Ctx2D) => drawHand(c, arm, side, kind, handSize, s.hand, handLine, handShade);
    // hands that meet are drawn together, below
    return kind === "none" ? [] : [{ side, paint }];
  });
  const after = drawBody3d(ctx, look, sk, {
    pose: o.pose,
    sway: o.sway,
    armsOnly: o.armsOnly,
    back: Boolean(o.back),
    turn: o.turn ?? 1,
    hands,
    neck: o.neck ?? null,
    ...(o.shift ? { shift: o.shift } : {}),
    ...(o.swayParts ? { swayParts: o.swayParts } : {}),
  });
  if (!joined) {
    return after;
  }
  const raised = (arm: Arm) => arm.hand.y < sk.build.shoulderY + 0.2;
  if (o.armsOnly || !(raised(sk.left) || raised(sk.right))) {
    joined();
    return after;
  }
  return () => {
    after();
    joined();
  };
};

export const drawBody = (ctx: Ctx2D, look: Look, sk: Skeleton, o: BodyOpts): (() => void) => {
  // a body posed in depth (sat, knelt, bowed, striding) is always the modelled one: the drawn body only stands
  if (bodyMode() === "3d" && (modelled(look) || sk.body !== undefined)) {
    return drawModelled(ctx, look, sk, o);
  }
  // how far each arm is thrown up, 0..1: near side, far side
  const up = (arm: Arm) => Math.min(1, Math.max(0, (sk.build.shoulderY + 0.6 - arm.elbow.y) / 1.6));
  fromBehind = Boolean(o.back);
  const costume = costumeFor(look, sk, o.sway, [up(sk.left), up(sk.right)]);
  const s = sleeveOf(look);
  const [leadHand, rearHand] = handsFor(o.pose);
  const handOf = (arm: Arm): HandKind => {
    const lead = (sk.leadSide === 1 ? sk.right : sk.left) === arm;
    return lead ? leadHand : rearHand;
  };
  const paintTorso = (c: Ctx2D, lined: boolean) => {
    cel(c, costume.torso, {
      fill: costume.torsoFill,
      line: lined ? costume.torsoLine : null,
      shade: 0.3,
      weight: 1.3,
      ...(costume.torsoShade ? { shadeColor: costume.torsoShade } : {}),
    });
  };
  const joined = joinedHands(ctx, look, sk, o.pose);
  const together = () => joined?.();
  const armOver = (arm: Arm, side: number, foreOnly = false) =>
    paintArm(ctx, look, arm, side, sk, s, handOf(arm), () => paintTorso(ctx, false), foreOnly);
  if (o.armsOnly) {
    armOver(sk.right, 1);
    armOver(sk.left, -1);
    together();
    return () => undefined;
  }
  // an arm whose hand is up by the head is drawn after the head
  const isLate = (arm: Arm) => arm.hand.y < sk.build.shoulderY + 0.2;
  const farFront = crossesBody(sk.right, sk) || o.pose === "pump";
  const late: (() => void)[] = [];
  // the far arm hangs behind the body unless its hand comes across the chest
  if (!(isLate(sk.right) || farFront)) {
    paintArm(ctx, look, sk.right, 1, sk, s, handOf(sk.right), null);
  }
  costume.lower(ctx);
  paintTorso(ctx, true);
  if (!o.back) {
    ctx.save();
    clipTo(ctx, costume.torso);
    costume.details(ctx);
    ctx.restore();
  }
  costume.mid?.(ctx);
  for (const [arm, side] of [
    [sk.right, 1],
    [sk.left, -1],
  ] as const) {
    if (isLate(arm)) {
      late.push(() => armOver(arm, side));
    } else if (side === -1 || farFront) {
      armOver(arm, side);
    }
  }
  costume.over(ctx);
  for (const [arm, side] of [
    [sk.right, 1],
    [sk.left, -1],
  ] as const) {
    // a forearm that comes across the chest lies on top of any cape
    if (!isLate(arm) && (crossesBody(arm, sk) || o.pose === "pump")) {
      armOver(arm, side, true);
    }
  }
  const anyLate = isLate(sk.left) || isLate(sk.right);
  if (!anyLate) {
    together();
  }
  return () => {
    for (const draw of late) {
      draw();
    }
    if (anyLate) {
      together();
    }
  };
};
