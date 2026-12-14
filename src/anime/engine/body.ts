import type { Build } from "./rig";

/**
 * The whole body posed in depth: how it stands, sits, kneels, bows, walks or
 * runs, where its hands go for a gesture that has to land on something (a
 * cheek, a knee, a steering wheel, someone else's face), and how all of that
 * is seen from the lens (three-quarter, profile, from behind, from low or
 * high). Both the modelled body (render/body3d) and anything that needs to
 * know where a hand is (props, balloons) read it, through the skeleton.
 *
 * Body space: head radii, y up, z toward the lens, x to screen-right when
 * the figure faces the lens squarely; the origin is where the head's centre
 * is when the figure stands. The rig's y is this y negated.
 */

export type V3 = [number, number, number];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const madd = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Turn about the vertical: positive turns the front (+z) toward screen-right. */
export const yawed = (p: V3, yaw: number): V3 => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
};

/** Tip about the left-right axis: positive tips the top toward +z (a bow, or a lens above looking down). */
export const pitched = (p: V3, a: number): V3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
};

/** Turn in the picture's plane, as the 2D context turns: positive tips the top toward +x. */
const rolled = (p: V3, a: number): V3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c + p[1] * s, -p[0] * s + p[1] * c, p[2]];
};

// ---------------------------------------------------------------- the view

/**
 * How the lens sees the figure. `yaw` turns the body from the lens (0.24 is
 * nearly square on, about 0.6 a three-quarter view, a quarter turn a
 * profile); `back` puts its back to the lens; `pitch` is a lens above
 * looking down (+) or below looking up (-); `persp` is how strongly what is
 * nearer the lens is drawn bigger (0 for none), per head radius of depth.
 */
export type View = { yaw: number; back: boolean; pitch: number; persp: number };

/** How far the body is turned for a figure's `turn`: a little even facing the lens, a true three-quarter at 0.6. */
export const yawFor = (turn: number) => 0.24 + Math.min(1, Math.abs(turn)) * 0.62;

/** An eighth of a turn and a little more: the three-quarter view of a model sheet. */
const THREE_QUARTER = 0.8;
/** A quarter turn, a hair short, so the near side still leads. */
const PROFILE = Math.PI / 2 - 0.06;
/** A lens above or below: how far it tips, and how much nearer parts grow. */
const LOW_HIGH = { pitch: 0.42, persp: 1 / 11 };
/**
 * A trunk bowed on its knees for a thing on the floor (the world staging) bows at most this far (radians); past a
 * bow of 1 the hips go this much further down and forward over the knees per radian (head radii).
 */
const KNEEL_BOW_MOST = 1.45;
/**
 * Of that bow, the trunk hinges at the hips at most this far forward of upright (radians, about 55 degrees), the
 * thighs going a little forward on the knees with it; the rest of the bow sits the hips back and down toward the
 * heels, the thighs pivoting back on the knees as far as KNEEL_SIT_BACK (radians from upright) at the deepest, so the
 * shoulders come down and a hand reaches the floor in front of the knees. The head comes back up off the trunk's line
 * by KNEEL_HEAD_UP of it, so it stays nearly upright with the eyes on the thing.
 */
const KNEEL_TRUNK_MOST = 0.95;
const KNEEL_THIGH_TRUNK = 0.12;
const KNEEL_SIT_BACK = 1.05;
const KNEEL_HEAD_UP = 0.45;

/**
 * How far round a posture is best seen, at the least: a bow, a run or a
 * driver read side on, a seated figure from three-quarter. `front` keeps the
 * figure turned as it was placed.
 */
export const LEAST_YAW: Record<string, number> = {
  bow: 1.32,
  kerb: 0.8,
  floor: 0.78,
  seat: 1.08,
  kneel: 0.72,
  seiza: 0.95,
  walk: 0.95,
  run: 1.18,
  cradle: 0.95,
  "look-back": 1.0,
};

export const viewOf = (turn: number, flags: readonly string[], back: boolean, least = 0): View => {
  const profile = flags.includes("profile");
  const high = flags.includes("high");
  const low = flags.includes("low");
  let pitch = 0;
  if (high) {
    pitch = LOW_HIGH.pitch;
  } else if (low) {
    pitch = -LOW_HIGH.pitch;
  }
  // a three-quarter view turns the body well round, so the near shoulder hides some of the chest
  const atLeast = flags.includes("three-quarter") ? Math.max(least, THREE_QUARTER) : least;
  // a lens placed in a 3D set says exactly how far above or below it is, and how near (set3d/)
  const exact = (key: string) => {
    const f = flags.find((x) => x.startsWith(`${key}:`));
    return f === undefined ? null : Number(f.slice(key.length + 1));
  };
  // ...and, where the people stand in the room (engine/camera.ts), exactly how far round from the lens the body is
  // turned to face whoever it plays to
  const setYaw = exact("yaw");
  const turned = flags.includes("front") ? yawFor(turn) : Math.max(setYaw ?? yawFor(turn), atLeast);
  const setPitch = exact("pitch");
  const setPersp = exact("persp");
  return {
    yaw: profile ? PROFILE : turned,
    back,
    pitch: setPitch ?? pitch,
    persp: setPersp ?? (high || low ? LOW_HIGH.persp : 0),
  };
};

/** A lens above or below tips the figure about its hips, so the head and the feet go opposite ways in depth. */
export const PITCH_PIVOT = 6;

/** A point of body space, relative to `origin`, as the lens sees it: turned, put back to front, tipped. */
export const toView = (p: V3, origin: V3, v: View): V3 => {
  const t = yawed(sub(p, origin), v.yaw);
  const m: V3 = v.back ? [t[0], t[1], -t[2]] : t;
  if (v.pitch === 0) {
    return m;
  }
  const q = pitched([m[0], m[1] + PITCH_PIVOT, m[2]], v.pitch);
  return [q[0], q[1] - PITCH_PIVOT, q[2]];
};

/** A direction of body space as the lens sees it. */
const viewDir = (d: V3, v: View): V3 => sub(toView(d, [0, 0, 0], v), toView([0, 0, 0], [0, 0, 0], v));

/** How much bigger a point at view depth `z` is drawn than the head. */
export const perspAt = (z: number, v: View) => (v.persp > 0 ? 1 / Math.max(0.4, 1 - z * v.persp) : 1);

/** The rig point (y down) a body point is drawn at, relative to `origin`. */
export const toRig = (p: V3, origin: V3, v: View): { x: number; y: number; z: number } => {
  const q = toView(p, origin, v);
  const k = perspAt(q[2], v);
  return { x: q[0] * k, y: -q[1] * k, z: q[2] };
};

// ---------------------------------------------------------------- postures

/**
 * How the body carries its weight. `stand` (with a gait, a walk or a run),
 * `kerb` (sat low, knees up), `floor` (sat on the floor, knees drawn up to
 * the chest, back to a wall), `seat` (sat on a chair or a driver's seat),
 * `kneel` (up on both knees), `seiza` (kneeling, sat back on the heels),
 * `bow` (a deep bow from the waist).
 */
export type Posture = "stand" | "kerb" | "floor" | "seat" | "kneel" | "seiza" | "bow";

/** Subject flags that set a posture whatever the gesture is. */
export const POSTURE_FLAGS: Record<string, Posture> = {
  kerb: "kerb",
  floor: "floor",
  seat: "seat",
  kneeling: "kneel",
  seiza: "seiza",
};

export type Gait = { kind: "walk" | "run"; phase: number };

export type Limb = { side: number; root: V3; mid: V3; end: V3 };

export type Leg = Limb & {
  /** which way the foot points, a unit vector (with its pitch: toe down is -y) */
  foot: V3;
  /** how far the sole is off the floor */
  lift: number;
};

/** What a hand is doing, which picks the drawn hand's shape. */
export type Grip = "relaxed" | "limp" | "fist" | "open" | "point" | "flat" | "grip" | "wrap" | "count" | "pinch" | "cradle" | "cup" | "wave" | "flick" | "none";

export type Hand = Limb & {
  grip: Grip;
  /** placed from a flat gesture's two angles: the drawn hand is that gesture's own, not `grip` */
  flat?: boolean;
  /** which way the drawn hand points, in the picture (0 the way the figure faces, a quarter turn straight down), when not on along the forearm */
  aim?: number;
};

/** A steering wheel in front of a driver: its centre, the way its face looks, its radius. */
export type Wheel = { centre: V3; normal: V3; up: V3; r: number };

export type Body = {
  posture: Posture;
  /** the pelvis: the point between the hip joints, and its tip forward */
  hips: V3;
  pelvis: number;
  /** the chest's tip forward, about the waist */
  chest: number;
  /** the head's own bow on the neck, about the top of the neck */
  nod: number;
  /** where the posed parts were when the figure stood: what the torso is skinned from */
  rest: { hips: V3; waist: V3; neck: V3 };
  /** the top of the neck, where the head turns, posed */
  neck: V3;
  /** the drawn head's centre, posed */
  head: V3;
  /** null where the rig's own arm (lifted into depth) is used */
  arms: [Hand | null, Hand | null];
  /** where the arms hang from, posed and as they were standing */
  shoulders: [V3, V3];
  restShoulders: [V3, V3];
  legs: [Leg, Leg];
  /** 0 standing, 1 sat on the seat of its trousers: the cloth below the hip is pressed flat */
  sat: number;
  /** what it sits on: the cloth is pressed flat on its top, and a kerb or a car seat is drawn under it */
  seat: Seat | null;
  wheel: Wheel | null;
};

/** The top of what a sat body rests on (body space y), how far forward it reaches, and what it is. */
export type Seat = { kind: "kerb" | "floor" | "car" | "heels"; y: number; back: number; front: number };

/** The skeleton's lengths, from the build. */
const lengths = (b: Build) => {
  const hipY = b.hipY - 0.2;
  const kneeY = (b.hipY + b.floorY) / 2 - 0.2;
  const ankleY = b.floorY - 0.46;
  return { hipY, kneeY, ankleY, thigh: kneeY - hipY, shin: ankleY - kneeY, upper: b.upperArm, fore: b.foreArm };
};

/** The rest landmarks, in body space. */
export const restOf = (b: Build) => {
  const l = lengths(b);
  return {
    hips: [0, -l.hipY, -0.02] as V3,
    waist: [0, -b.waistY, 0] as V3,
    neck: [0, -1.2, 0] as V3,
    hip: (side: number): V3 => [side * b.hipW * 0.46, -l.hipY, -0.02],
    socket: (side: number): V3 => [side * b.shoulderW * 0.86, -(b.shoulderY + 0.3), -0.04],
  };
};

/** Two bones from `root` toward `target`, the joint between them bent toward `pole`. */
export const solve2 = (root: V3, target: V3, a: number, b: number, pole: V3): { mid: V3; end: V3 } => {
  const d = sub(target, root);
  const l = clamp(len(d), Math.abs(a - b) + 0.02, (a + b) * 0.995);
  const dir = norm(d);
  const end = madd(root, dir, l);
  const cosA = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  let across = sub(pole, mul(dir, dot(pole, dir)));
  if (len(across) < 1e-5) {
    across = Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    across = sub(across, mul(dir, dot(across, dir)));
  }
  across = norm(across);
  return { mid: add(root, add(mul(dir, a * cosA), mul(across, a * sinA))), end };
};

/** Values through a cycle, given at phases: a smooth periodic curve (Catmull-Rom round the circle). */
const cyclic = (keys: [number, number][]) => {
  const TAU = Math.PI * 2;
  const ks = keys.map(([p, v]) => [((p % TAU) + TAU) % TAU, v] as [number, number]).sort((x, y) => x[0] - y[0]);
  const n = ks.length;
  return (phase: number) => {
    const p = ((phase % TAU) + TAU) % TAU;
    let i = n - 1;
    for (let k = 0; k < n; k += 1) {
      if ((ks[k] as [number, number])[0] <= p) {
        i = k;
      }
    }
    const at = (k: number) => ks[((k % n) + n) % n] as [number, number];
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const span = (p2[0] - p1[0] + TAU) % TAU || TAU;
    const t = ((p - p1[0] + TAU) % TAU) / span;
    const m1 = (p2[1] - p0[1]) / 2;
    const m2 = (p3[1] - p1[1]) / 2;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  };
};

/**
 * A leg's swing through a stride, as the thigh's angle from hanging and the
 * shin's, both forward positive; the phase is 0 as the leg passes under the
 * body going forward, a quarter turn at its furthest forward.
 */
const GAITS = {
  walk: {
    thigh: cyclic([
      [-Math.PI / 2, -0.4],
      [0, 0.02],
      [Math.PI / 2, 0.4],
      [Math.PI, 0.02],
    ]),
    shin: cyclic([
      [-Math.PI / 2, -0.62],
      [-0.5, -0.9],
      [0.4, -0.35],
      [Math.PI / 2, 0.32],
      [Math.PI, 0.0],
    ]),
    lean: 0.06,
    arm: 0.42,
    bend: 0.3,
  },
  run: {
    thigh: cyclic([
      [-Math.PI / 2, -0.62],
      [-0.6, -0.32],
      [0.3, 0.55],
      [1.2, 1.32],
      [Math.PI / 2 + 0.3, 1.12],
      [Math.PI, 0.22],
    ]),
    shin: cyclic([
      [-Math.PI / 2, -0.95],
      [-0.6, -2.05],
      [0.3, -1.15],
      [1.2, -0.42],
      [Math.PI / 2 + 0.3, 0.38],
      [Math.PI, 0.05],
    ]),
    lean: 0.42,
    arm: 0.78,
    bend: 1.45,
  },
};

/** Where a stride's still is drawn from: the pose a key animator would hold. */
export const keyPhase = (kind: "walk" | "run", phase: number) => {
  // a walk on the contact (one heel down ahead, the other toe pushing off behind);
  // a run on the drive (the front knee high, the back leg straight behind on its toe)
  const key = kind === "run" ? 1.25 : Math.PI / 2 + 0.1;
  const TAU = Math.PI * 2;
  // the nearer of the two mirror poses, so the near leg leads as it did
  const a = Math.round((phase - key) / Math.PI) * Math.PI + key;
  return ((a % TAU) + TAU) % TAU;
};

/** A foot pointing forward, tipped by `pitch` (toe up positive). */
const footDir = (pitch: number, splay: number, side: number): V3 => {
  const f: V3 = [Math.sin(side * splay), 0, Math.cos(side * splay)];
  return norm([f[0] * Math.cos(pitch), Math.sin(pitch), f[2] * Math.cos(pitch)]);
};

/** A leg from its joint angles: the thigh and shin swung forward from hanging (and out by `out`). */
const swingLeg = (hip: V3, side: number, thigh: number, shin: number, l: ReturnType<typeof lengths>, out = 0.04): { knee: V3; ankle: V3 } => {
  const knee = add(hip, mul(norm([side * out, -Math.cos(thigh), Math.sin(thigh)]), l.thigh));
  const ankle = add(knee, mul(norm([side * out * 0.5, -Math.cos(shin), Math.sin(shin)]), l.shin));
  return { knee, ankle };
};

const legOf = (side: number, hip: V3, knee: V3, ankle: V3, foot: V3, floor: number): Leg => ({
  side,
  root: hip,
  mid: knee,
  end: ankle,
  foot,
  lift: Math.max(0, ankle[1] - (floor + 0.46)),
});

// ---------------------------------------------------------------- gestures that land somewhere

/** The posed body as far as a gesture needs it: where things are, and how to carry a point with the chest. */
export type Posed = {
  b: Build;
  view: View;
  /** a point of the standing chest, carried to where the posed chest has it */
  chest: (p: V3) => V3;
  /** a point of the standing pelvis, likewise */
  pelvis: (p: V3) => V3;
  /** a point given in the lens's terms (x across, y up, z toward the lens) from the drawn head's centre, in body space */
  face: (x: number, y: number, z: number) => V3;
  knees: [V3, V3];
  ankles: [V3, V3];
  hips: [V3, V3];
  wheel: Wheel | null;
  /** another figure's face, in the lens's terms from this one's head: for hands that hold it, point at it or reach for it */
  other: { x: number; y: number } | null;
  /** where an arm hangs from (side 1 the lead arm), posed */
  shoulder: (side: number) => V3;
  /** the upper arm and forearm, head radii */
  arm: { upper: number; fore: number };
  /** seconds into the shot; none for a still picture, which a repeating gesture shows at its key moment */
  clock: number | undefined;
};

export type Reach = { hand: V3; pole: V3; grip: Grip; aim?: number };

/**
 * A hand sent onto someone else (engine/reach.ts, the world staging only): while its figure makes `gesture` the wrist
 * of arm `side` (1 the lead) goes to `hand` in body space, the elbow bent toward `pole`, travelling in and out with the
 * gesture as any placed hand does. It replaces what the gesture would do with that hand on its own.
 */
export type HandGoal = { gesture: string; side: number; hand: V3; pole: V3; grip: Grip; aim?: number };

/**
 * Hands on someone else, and what the trunk does about it: `bend` leans it in at the hips (a reach that is a little
 * long, a collar pulled from in front), `crouch` bends the knees to someone low (head radii the hips go down), `nod`
 * jolts the head (radians, chin down positive).
 */
export type Reaching = {
  hands: HandGoal[];
  bend?: number;
  crouch?: number;
  nod?: number;
  /** the chest turned on the hips about the upright (radians): someone held who fights it, twisting in the grip */
  twist?: number;
};

/** Where a gesture puts one hand (side 1 is the lead arm, on the side the figure faces), or null to leave the rig's arm. */
export type Reacher = (x: Posed, side: number) => Reach | null;

/**
 * A lead hand sent toward the other figure: at `drop` head radii below their head's centre, as far as `most` of
 * the arm's length reaches, at least `least` of it, and never nearer them than `stop` head radii. With nobody to
 * aim at, the hand goes where `alone` says.
 */
const aimed = (x: Posed, most: number, drop: number, least: number, stop: number, alone: Reach, grip: Grip, dx = 0): Reach => {
  const o = x.other;
  if (!o || o.x < 1.5) {
    return alone;
  }
  const from = x.shoulder(1);
  const at = x.face(o.x + dx, o.y + drop, 0.35);
  const d = sub(at, from);
  const span = x.arm.upper + x.arm.fore;
  const far = clamp(len(d) - stop, least * span, most * span);
  // the elbow drops and stays a little out from the body, behind the hand
  return { hand: madd(from, norm(d), far), pole: [0.45, -1, -0.5], grip };
};

const sideIndex = (side: number) => (side < 0 ? 0 : 1);

/** On the drawn head (the lens's terms, from its centre, y up): mouth, cheeks, brow. Read off head.ts's faces. */
const FACE = {
  mouth: [0.16, -0.76],
  nearCheek: [-0.5, -0.6],
  farCheek: [0.72, -0.6],
  brow: [0.12, 0.34],
} as const;

/**
 * The gestures that are placed in depth rather than drawn as two angles:
 * each returns where the wrist goes, which way the elbow points, and what
 * the hand does. Side 1 is the lead arm (the far one in a three-quarter
 * view), side -1 the near one.
 */
export const REACH: Record<string, Reacher> = {
  // a finger pointed at the other: the arm goes toward their face, the elbow bent and down, and the hand stops
  // short of them. Nobody in front: pointed out ahead of the chest, toward the lens's side of the room
  point: (x, side) => {
    if (side < 0) {
      return null;
    }
    const o = x.other;
    if (o && o.x < 2.6) {
      // someone right beside: the finger jabbed at them from in front of the chest, the elbow bent, so the hand
      // stays in front of this body instead of going behind theirs
      // (placed in the lens's terms: a hand out along a three-quarter body's front would be hidden behind them)
      return { hand: x.face(0.8, -3.0, 1.9), pole: [0.6, -1, -0.3], grip: "point", aim: 0.12 };
    }
    return aimed(x, 0.8, -2.0, 0.42, 3.2, { hand: x.chest([2.6, -(x.b.shoulderY + 0.15), 3.3]), pole: [0.55, -1, -0.45], grip: "point" }, "point");
  },
  // a hand shot out for what the other holds at their chest
  grab: (x, side) => {
    if (side < 0) {
      return null;
    }
    return aimed(x, 0.94, -2.6, 0.6, 1.5, { hand: x.chest([0.8, -(x.b.shoulderY + 1.2), 3.2]), pole: [0.5, -1, -0.4], grip: "open" }, "open");
  },
  // a fist beaten down on the arm of a chair beside the hip, three times a second: the elbow stays back and
  // low, the forearm comes up to the chest and the fist is driven down
  pound: (x, side) => {
    if (side < 0) {
      return null;
    }
    const up = x.clock === undefined ? 0 : Math.abs(Math.sin(x.clock * Math.PI * 3)) ** 0.6;
    const down: V3 = [x.b.shoulderW * 1.35, -(x.b.hipY - 0.4), 1.0];
    const high: V3 = [x.b.shoulderW * 1.15, -(x.b.shoulderY + 1.2), 1.7];
    return { hand: x.chest(mix(down, high, up)), pole: [0.5, -0.2, -1], grip: "fist" };
  },
  // one hand up beside the head, palm forward and fingers up, the elbow bent and out: may I ask
  ask: (x, side) => {
    if (side < 0) {
      return null;
    }
    return { hand: x.chest([x.b.shoulderW * 1.25, 0.45, 1.1]), pole: [1, -0.5, -0.4], grip: "flat", aim: -Math.PI / 2 + 0.12 };
  },
  // the wind-up of a punch: the lead fist drawn back beside the ribs, the elbow behind the body, the other fist up
  // on guard in front of the chest
  wind: (x, side) =>
    side > 0
      ? { hand: x.chest([x.b.shoulderW * 1.1, -(x.b.shoulderY + 1.7), -0.9]), pole: [0.7, 0.2, -1], grip: "fist" }
      : { hand: x.chest([-x.b.shoulderW * 0.55, -(x.b.shoulderY + 0.7), 2.3]), pole: [-0.7, -1, -0.2], grip: "fist" },
  // the punch thrown: the lead fist straight out in front at chest height, the other pulled back to the hip
  punch: (x, side) =>
    side > 0
      ? { hand: x.chest([x.b.shoulderW * 0.55, -(x.b.shoulderY + 0.5), 5.4]), pole: [0.5, -1, -0.3], grip: "fist" }
      : { hand: x.chest([-x.b.shoulderW * 1.1, -(x.b.shoulderY + 2.0), -0.4]), pole: [-0.7, 0.2, -1], grip: "fist" },
  // the palm shoved out at the air in front at shoulder height, fingers up: the arm all but straight
  thrust: (x, side) => {
    if (side < 0) {
      return null;
    }
    // (swung out to the side as much as forward, so a three-quarter body shows the arm's length, not its end)
    return { hand: x.chest([x.b.shoulderW * 0.86 + 1.5, -(x.b.shoulderY + 0.35), 3.4]), pole: [0.4, -1, -0.4], grip: "open", aim: -1.15 };
  },
  // the same palm held out low and close, the elbow bent at the side: not expecting much
  tentative: (x, side) => {
    if (side < 0) {
      return null;
    }
    return { hand: x.chest([x.b.shoulderW * 1.1, -(x.b.shoulderY + 2.5), 2.6]), pole: [0.5, -1, -0.4], grip: "open", aim: -0.3 };
  },
  // a cup raised up and forward over the head's height: a toast
  toast: (x, side) => {
    if (side < 0) {
      return null;
    }
    return { hand: x.chest([x.b.shoulderW * 0.95, 0.25, 2.2]), pole: [0.8, -0.6, -0.4], grip: "fist" };
  },
  // a hand laid flat on the belly, its fingers across it
  belly: (x, side) => {
    if (side < 0) {
      return null;
    }
    return { hand: x.chest([x.b.shoulderW * 0.3, -(x.b.hipY - 1.7), 1.25]), pole: [0.6, -0.4, -0.6], grip: "flat", aim: Math.PI - 0.3 };
  },
  // the back of the hand flicked out at someone, over and over: be gone. The wrist snaps the fingers from
  // hanging to pointing away, quickly, and they fall back slower
  shoo: (x, side) => {
    if (side < 0) {
      return null;
    }
    const phase = ((x.clock ?? 0) * 2.4) % 1;
    const out = x.clock === undefined ? 1 : phase < 0.28 ? Math.sin(((phase / 0.28) * Math.PI) / 2) : 0.5 + 0.5 * Math.cos(((phase - 0.28) / 0.72) * Math.PI);
    const cocked: V3 = [x.b.shoulderW * 1.2, -(x.b.shoulderY + 1.75), 1.9];
    const flung: V3 = [x.b.shoulderW * 1.55, -(x.b.shoulderY + 2.1), 2.5];
    return { hand: x.chest(mix(cocked, flung, out)), pole: [0.7, -0.7, -0.4], grip: "flick", aim: 1.45 - 1.2 * out };
  },
  // a fist closed on the other's nearer shoulder, the elbow bent and down
  collar: (x, side) => {
    if (side < 0) {
      return null;
    }
    return aimed(x, 0.96, -1.9, 0.35, 0.2, { hand: x.chest([1.6, -(x.b.shoulderY + 0.6), 3.0]), pole: [0.5, -1, -0.3], grip: "fist" }, "fist", -1.05);
  },
  // a thing held out on a bent arm toward the other, close enough to stay in a medium shot
  proffer: (x, side) => {
    if (side < 0) {
      return null;
    }
    return { hand: x.chest([0.9, -(x.b.shoulderY + 1.55), 2.45]), pole: [0.5, -1, -0.4], grip: "grip" };
  },
  // the near hand pressed flat over the cheek, fingers up to the temple
  cheek: (x, side) => {
    if (side > 0) {
      return null;
    }
    // cupping the jaw under the swollen cheek, so the swelling shows above the fingers
    return { hand: x.face(FACE.nearCheek[0] - 0.02, FACE.nearCheek[1] - 0.98, 0.95), pole: [-0.15, -1, 0.45], grip: "flat", aim: -1.25 };
  },
  // a phone at the ear: the near hand up at the ear the lens sees, the elbow out and up from the shoulder
  call: (x, side) => {
    if (side > 0) {
      return null;
    }
    const t = Math.min(Math.abs(x.view.yaw), Math.PI / 2);
    // the near ear, from the head's centre, carried round as the head turns from the lens
    const out = 1.3;
    return {
      hand: x.face(-out * Math.cos(t) - 0.1 * Math.sin(t), -0.95, out * Math.sin(t) - 0.1 * Math.cos(t)),
      pole: [-0.9, -0.35, -0.45],
      grip: "grip",
      aim: -1.45,
    };
  },
  // the lead hand at the mouth, holding something to it
  eat: (x, side) => {
    if (side < 0) {
      return null;
    }
    return { hand: x.face(FACE.mouth[0] + 0.5, FACE.mouth[1] - 0.62, 1.2), pole: [0.7, -1, -0.1], grip: "pinch" };
  },
  // both hands round a cup at the chest, the cup between them
  cup: (x, side) => {
    const b = x.b;
    return { hand: x.chest([side * 0.38, -(b.shoulderY + 2.55), 1.55]), pole: [side * 0.9, -1, -0.3], grip: "wrap" };
  },
  // the lead hand up in front of the chest, fingers raised; the near one's finger counting them off
  count: (x, side) => {
    const b = x.b;
    if (side > 0) {
      return { hand: x.chest([0.55, -(b.shoulderY + 1.75), 1.55]), pole: [0.8, -1, -0.2], grip: "count" };
    }
    return { hand: x.chest([-0.35, -(b.shoulderY + 2.2), 1.85]), pole: [-0.8, -1, 0], grip: "point" };
  },
  // a sheet held up in both hands in front of the chest by its lower corners, elbows in at the waist
  read: (x, side) => {
    const b = x.b;
    return { hand: x.chest([side * 0.66, -(b.shoulderY + 2.05), 1.8]), pole: [side * 0.8, -1, -0.3], grip: "pinch", aim: -1.2 };
  },
  // the lead hand held out in front of the chest to the other, palm open and forward (coins lie on it); the elbow
  // stays bent and down, so the hand, and a sword in it, stays in a medium shot instead of swinging off its edge
  offer: (x, side) => {
    const b = x.b;
    if (side < 0) {
      return null;
    }
    return { hand: x.chest([0.95, -(b.shoulderY + 1.95), 2.15]), pole: [0.5, -1, -0.35], grip: "open" };
  },
  // a paper held up at the side of the chest for the other to read, the elbow down by the waist
  hold: (x, side) => {
    const b = x.b;
    if (side < 0) {
      return null;
    }
    return { hand: x.chest([1.05, -(b.shoulderY + 2.55), 1.25]), pole: [0.4, -1, -0.5], grip: "pinch" };
  },
  // both hands pushed into the front pockets
  pockets: (x, side) => {
    const b = x.b;
    // the wrists go in at the top of the thighs, in front; the elbows bow out and back, which is what reads
    return { hand: x.pelvis([side * b.hipW * 0.8, -(b.hipY - 0.3), 0.8]), pole: [side * 1.5, 0.3, -0.7], grip: "none" };
  },
  // a flat hand over the brow against a glare
  shade: (x, side) => {
    if (side < 0) {
      return null;
    }
    return { hand: x.face(FACE.brow[0] + 0.85, FACE.brow[1] + 0.22, 1.05), pole: [1, -0.6, 0.1], grip: "flat", aim: Math.PI - 0.12 };
  },
  // both hands holding the other's face
  cradle: (x, side) => {
    if (!x.other) {
      return null;
    }
    // the hands round the other's jaw: the near one under the cheek turned to the lens, its forearm
    // below the chin; the lead one at the far cheek, along the line of the face, its fingers up it
    const o = x.other;
    if (Math.abs(x.view.yaw) > 1.2) {
      // seen side on, face to face: the near hand flat along the near cheek and jaw, the far one round the far
      // cheek behind the face; the two forearms run side by side toward the face and never cross
      if (side < 0) {
        return { hand: x.face(o.x - 0.55, o.y - 1.3, 0.95), pole: [-0.2, -1, 0.5], grip: "cradle", aim: -1.2 };
      }
      return { hand: x.face(o.x - 0.6, o.y - 1.2, -0.9), pole: [0.2, -1, -0.5], grip: "cup", aim: -1.3 };
    }
    // from the front the near hand takes the nearer cheek and the lead hand the far one, so the forearms open
    // out from the chest like a V instead of crossing
    if (side < 0) {
      return { hand: x.face(o.x - 0.75, o.y - 1.2, 1.1), pole: [-0.5, -1, 0.1], grip: "cradle", aim: -1.15 };
    }
    return { hand: x.face(o.x + 0.8, o.y - 1.05, 0.3), pole: [0.6, -1, -0.3], grip: "cup", aim: -1.6 };
  },
  // both hands on the wheel, at ten to two
  wheel: (x, side) => {
    const w = x.wheel;
    if (!w) {
      return null;
    }
    const across = norm([w.normal[2], 0, -w.normal[0]]);
    const at = madd(madd(w.centre, across, side * Math.sin(1.05) * w.r), w.up, Math.cos(1.05) * w.r);
    return { hand: at, pole: [side * 0.8, -1, -0.4], grip: "grip" };
  },
  // arms round the shins, the hands meeting in front of them
  hug: (x, side) => {
    const i = sideIndex(side);
    const knee = x.knees[i] as V3;
    const ankle = x.ankles[i] as V3;
    const shin = mix(knee, ankle, 0.42);
    return { hand: add(shin, [-side * 0.45, 0, 0.62]), pole: [side * 1, 0.2, -0.3], grip: "wrap" };
  },
  // forearms laid over the knees, hands hanging past them
  rest: (x, side) => {
    const i = sideIndex(side);
    const knee = x.knees[i] as V3;
    return { hand: add(knee, [-side * 0.1, -0.35, 1.25]), pole: [side * 0.25, -1, -0.6], grip: "limp", aim: 1.4 };
  },
  // the hands down the front of the thighs, as a man bows
  "deep-bow": (x, side) => {
    const i = sideIndex(side);
    const knee = x.knees[i] as V3;
    const hip = x.hips[i] as V3;
    return { hand: add(mix(hip, knee, 0.62), [side * 0.25, 0, 0.62]), pole: [side * 0.3, 0.2, -1], grip: "flat", aim: 1.45 };
  },
};

/** Gestures that bring a posture with them, unless a flag says otherwise. */
export const GESTURE_POSTURE: Record<string, Posture> = {
  kneel: "kneel",
  beg: "kneel",
  hug: "floor",
  rest: "kerb",
  wheel: "seat",
  "deep-bow": "bow",
};

// ---------------------------------------------------------------- the solve

export type BodyInput = {
  build: Build;
  view: View;
  posture: Posture;
  gesture: string;
  gait: Gait | null;
  /** extra lowering of the hips for a standing gesture that drops (the old `drop`), head radii */
  crouch: number;
  /** a forward lean taken at the hips, in radians of the trunk: the hips go back and the lead foot steps out */
  bend?: number;
  /** another figure's face, for `cradle` */
  other: { x: number; y: number } | null;
  /** which of the rig's arms (side -1, side 1) are hanging free: they swing with a gait and rest on the knees when sat */
  free: [boolean, boolean];
  /**
   * The rig's two angles for each arm at this instant (side -1, side 1; side 1 the lead), already mixed between
   * gestures and moving with speech. Given, every arm is placed in depth from them with its bones kept their
   * length; left out, an arm with no gesture placed in depth is the rig's own, lifted (the flat costumes).
   */
  angles?: [ArmAngles, ArmAngles];
  /** the gesture the hands are leaving, its flat angles, and how far they have got (0 to 1, past 1 as they overshoot) */
  from?: { gesture: string; angles: [ArmAngles, ArmAngles] | null; blend: number };
  /** -1 to 1: a slow breath, which a held arm rises and falls with */
  breath?: number;
  /** seconds into the shot, for a gesture that repeats */
  clock?: number;
  /** hands on someone else (engine/reach.ts), and the trunk leaning into them or pulled by them */
  reaching?: Reaching;
};

/** One arm as the flat rig poses it: the upper arm and the forearm swung out from hanging, and the upper arm's foreshortening. */
export type ArmAngles = { upper: number; lower: number; short: number };

/** Gestures whose hands are on something: they stay put through a breath. */
const PLANTED = new Set(["cradle", "wheel", "hug", "rest", "deep-bow", "pockets", "cheek", "call", "eat", "cup", "belly"]);

/** The arm swing of a walk or a run, for a side whose leg is at `phase`. */
const swingArm = (shoulder: V3, side: number, phase: number, kind: "walk" | "run", l: ReturnType<typeof lengths>, lean: number): Hand => {
  const g = GAITS[kind];
  // an arm goes with the opposite leg
  const q = phase + Math.PI;
  const s = Math.sin(q);
  // a run drives the elbow well back behind the trunk, the forearm opening as it goes
  const drive = kind === "run" && s < 0 ? 1.55 : 1;
  const upper = g.arm * s * drive + lean;
  const bend = kind === "run" ? g.bend + (s > 0 ? 0.15 : 0.32) * s : g.bend + 0.25 * Math.max(0, s);
  // pumped forward a run's fist crosses toward the middle; swung back it clears the hip
  const inward = kind === "run" ? Math.max(0, s) * 0.3 : 0;
  const elbow = add(shoulder, mul(norm([side * (0.12 + Math.max(0, -s) * 0.15), -Math.cos(upper), Math.sin(upper)]), l.upper));
  const hand = add(elbow, mul(norm([-side * inward, -Math.cos(upper + bend), Math.sin(upper + bend)]), l.fore));
  return { side, root: shoulder, mid: elbow, end: hand, grip: kind === "run" ? "fist" : "relaxed", ...(kind === "walk" ? { aim: 1.45 } : {}) };
};

export const solveBody = (o: BodyInput): Body => {
  const b = o.build;
  const l = lengths(b);
  const rest = restOf(b);
  const floor = -b.floorY;
  const ankleRest = (side: number): V3 => [side * b.hipW * 0.44, floor + 0.46, 0.04];
  let hips = rest.hips;
  let pelvis = 0;
  let chest = 0;
  let nod = 0;
  let sat = 0;
  let seat: Seat | null = null;
  let legs: [Leg, Leg];
  let wheel: Wheel | null = null;
  const hipAt = (side: number) => add(hips, pitched(sub(rest.hip(side), rest.hips), pelvis));
  const planted = (side: number, ankle: V3, pole: V3, foot: V3): Leg => {
    const hip = hipAt(side);
    const s = solve2(hip, ankle, l.thigh, l.shin, pole);
    return legOf(side, hip, s.mid, s.end, foot, floor);
  };
  switch (o.posture) {
    case "kerb": {
      // sat on a kerb a hand high, the feet down in the road in front, the knees up
      hips = [0, floor + 1.95, -0.1];
      pelvis = -0.18;
      chest = 0.42;
      nod = 0.12;
      sat = 1;
      seat = { kind: "kerb", y: hips[1] - 0.85, back: hips[2] - 2.2, front: hips[2] + 0.75 };
      legs = [-1, 1].map((side) =>
        planted(side, [side * b.hipW * 0.62, floor + 0.46, 3.35], [side * 0.25, 1, 0.45], footDir(0, 0.18, side))
      ) as [Leg, Leg];
      break;
    }
    case "floor": {
      // sat on the floor, back to the wall, knees drawn up to the chest
      hips = [0, floor + 0.78, -0.25];
      pelvis = -0.34;
      chest = 0.05;
      nod = 0.18;
      sat = 1;
      seat = { kind: "floor", y: floor, back: hips[2] - 1.2, front: hips[2] + 2 };
      legs = [-1, 1].map((side) =>
        planted(side, [side * b.hipW * 0.36, floor + 0.46, 2.35], [side * 0.15, 1, 0.3], footDir(0.12, 0.08, side))
      ) as [Leg, Leg];
      break;
    }
    case "seat": {
      // on a seat a little under knee height, the thighs level, the shins down to the floor
      hips = [0, floor + 3.75, -0.3];
      pelvis = -0.12;
      chest = -0.1;
      sat = 1;
      seat = { kind: o.gesture === "wheel" ? "car" : "kerb", y: hips[1] - 0.85, back: hips[2] - 1.15, front: hips[2] + 2.3 };
      legs = [-1, 1].map((side) => {
        const hip = hipAt(side);
        const sw = swingLeg(hip, side, 1.5, -0.08, l, 0.06);
        const ankle: V3 = [sw.ankle[0], Math.max(floor + 0.46, sw.ankle[1]), sw.ankle[2] + 0.5];
        const s = solve2(hip, ankle, l.thigh, l.shin, [0, 1, 0.3]);
        return legOf(side, hip, s.mid, s.end, footDir(0.25, 0.1, side), floor);
      }) as [Leg, Leg];
      break;
    }
    case "kneel": {
      // up on both knees, the thighs nearly upright, the shins back along the floor
      const tilt = 0.12;
      const kneeY = floor + 0.42;
      hips = [0, kneeY + l.thigh * Math.cos(tilt), 0.55 - l.thigh * Math.sin(tilt) - 0.02];
      pelvis = 0.04;
      legs = [-1, 1].map((side) => {
        const hip = hipAt(side);
        const knee: V3 = [side * b.hipW * 0.55, kneeY, 0.55];
        const ankle: V3 = [side * b.hipW * 0.6, floor + 0.34, 0.55 - l.shin * 0.99];
        return legOf(side, hip, knee, ankle, norm([0, -0.25, -1]), floor);
      }) as [Leg, Leg];
      // (a hand sent down for a thing on the floor in front (engine/reach.ts, the world staging only) bows the trunk
      // over the knees: it hinges at the hips no further than KNEEL_TRUNK_MOST, and the rest of the bow sits the hips
      // back toward the heels, the knees bending, as someone on their knees reaches the floor in front of them.
      // The head is held up off the trunk's line, the eyes on the thing)
      const bow = clamp(o.reaching?.bend ?? 0, 0, KNEEL_BOW_MOST);
      if (bow > 0) {
        const trunk = Math.min(bow, KNEEL_TRUNK_MOST);
        const sit = (bow - trunk) / (KNEEL_BOW_MOST - KNEEL_TRUNK_MOST);
        const up = -tilt + trunk * KNEEL_THIGH_TRUNK;
        const lean = up + (-KNEEL_SIT_BACK - up) * sit;
        chest += trunk;
        pelvis += trunk * 0.45 + sit * 0.2;
        nod -= trunk * KNEEL_HEAD_UP;
        hips = [0, kneeY + l.thigh * Math.cos(lean), 0.55 + l.thigh * Math.sin(lean) - 0.02];
        legs = legs.map((leg) => legOf(leg.side, hipAt(leg.side), leg.mid, leg.end, leg.foot, floor)) as [Leg, Leg];
      }
      break;
    }
    case "seiza": {
      // kneeling sat back on the heels: thighs along the floor forward, shins folded under them
      const kneeY = floor + 0.42;
      const hipY = floor + 1.65;
      const reach = Math.sqrt(Math.max(0, l.thigh ** 2 - (hipY - kneeY) ** 2));
      hips = [0, hipY, -0.6];
      pelvis = 0.02;
      sat = 1;
      seat = { kind: "heels", y: floor + 0.85, back: hips[2] - 1.2, front: hips[2] + 2 };
      legs = [-1, 1].map((side) => {
        const hip = hipAt(side);
        const knee: V3 = [side * b.hipW * 0.52, kneeY, hip[2] + reach];
        const ankle: V3 = [side * b.hipW * 0.4, floor + 0.36, knee[2] - l.shin * 0.99];
        return legOf(side, hip, knee, ankle, norm([0, -0.2, -1]), floor);
      }) as [Leg, Leg];
      break;
    }
    case "bow": {
      // a deep bow: the whole trunk turns forward at the hips, which go back over the heels to balance
      pelvis = 0.82;
      chest = 1.28;
      nod = 0.1;
      hips = [0, -l.hipY - 0.08, -0.7];
      legs = [-1, 1].map((side) => planted(side, ankleRest(side), [0, 0.1, 1], footDir(0, 0.14, side))) as [Leg, Leg];
      break;
    }
    default: {
      const gait = o.gait;
      if (gait) {
        const g = GAITS[gait.kind];
        pelvis = g.lean * 0.4;
        chest = g.lean;
        const swung = [-1, 1].map((side) => {
          const phase = gait.phase + (side > 0 ? Math.PI : 0);
          const hip = hipAt(side);
          const sw = swingLeg(hip, side, g.thigh(phase), g.shin(phase), l);
          const shin = g.shin(phase);
          // the foot rolls: toe down behind (a run is up on its toes), heel down ahead
          const pitch = clamp(shin * (gait.kind === "run" ? 0.85 : 0.75), gait.kind === "run" ? -1.4 : -0.85, 0.35);
          return { side, hip, ...sw, foot: footDir(pitch, 0.1, side) };
        });
        // the hips ride as high as the lower foot lets them: on its sole for a walk, on its toe for a run
        const reachDown = (leg: (typeof swung)[number]) => leg.ankle[1] - (gait.kind === "run" ? Math.max(0, -leg.foot[1]) * 0.75 : 0);
        const low = Math.min(...swung.map(reachDown));
        // a run is off the ground between strides: in its drive the pushing foot is just on its toe
        const drop = low - (floor + 0.46);
        hips = add(hips, [0, -drop, 0]);
        legs = swung.map((s) => {
          const moved = { hip: add(s.hip, [0, -drop, 0]), knee: add(s.knee, [0, -drop, 0]), ankle: add(s.ankle, [0, -drop, 0]) };
          return legOf(s.side, moved.hip, moved.knee, moved.ankle, s.foot, floor);
        }) as [Leg, Leg];
      } else {
        // standing; a gesture that crouches lowers the hips and bends the knees
        // (a reach onto someone a little too far, or a collar pulled from in front, leans the trunk in further)
        // (and down to someone low, the knees bend too)
        // (thrown back (only the cel finish asks it: rig.ts), the bend is negative: the chest goes back, the hips come
        // forward under it, the knees give and the rear foot steps back)
        const bend = clamp((o.bend ?? 0) + (o.reaching?.bend ?? 0), -0.6, 0.9);
        const back = Math.max(0, -bend);
        const crouch = o.crouch + (o.reaching?.crouch ?? 0) + back * 2;
        hips = add(hips, [0, -crouch - Math.max(0, bend) * 0.35, -crouch * 0.25 - bend * 0.5]);
        chest += bend;
        pelvis += bend * 0.4;
        // leaning in, the lead foot steps out ahead and the other pushes from behind
        const step = (side: number): V3 =>
          add(ankleRest(side), [0, 0, back > 0 ? (side > 0 ? -back * 0.4 : -back * 2.6) : side > 0 ? bend * 2.4 : -bend * 1.3]);
        legs = [-1, 1].map((side) => planted(side, step(side), [0, 0, 1], footDir(0, 0.12, side))) as [Leg, Leg];
      }
    }
  }
  if (o.posture === "seat" && o.gesture === "wheel") {
    // driving: the wheel stands out from the dash in front of the chest, its face tipped up toward the driver
    // (sat on a bench or a chair there is no wheel)
    const tipBack = 0.95;
    const normal = norm([0, Math.sin(tipBack), -Math.cos(tipBack)]);
    const up = norm([0, Math.cos(tipBack), Math.sin(tipBack)]);
    wheel = { centre: add(hips, [0, l.hipY - b.shoulderY - 2.0, 3.05]), normal, up, r: 1.5 + b.shoulderW * 0.05 };
  }
  // a head jolted by a pull on the collar
  nod += o.reaching?.nod ?? 0;
  // the trunk: the pelvis turns about the hips, the chest about the waist on top of it
  const pelvisAt = (p: V3) => add(hips, pitched(sub(p, rest.hips), pelvis));
  const waist = pelvisAt(rest.waist);
  const twist = o.reaching?.twist ?? 0;
  const chestAt = (p: V3) => add(waist, twist === 0 ? pitched(sub(p, rest.waist), chest) : yawed(pitched(sub(p, rest.waist), chest), twist));
  const neck = chestAt(rest.neck);
  const head = add(neck, pitched([0, 1.2, 0], chest + nod));
  const knees: [V3, V3] = [legs[0].mid, legs[1].mid];
  const ankles: [V3, V3] = [legs[0].end, legs[1].end];
  // a point in the lens's terms from the head's centre, back into body space: undo the tip and the turn
  const roll = rollOf(chest + nod, o.view);
  const face = (fx: number, fy: number, fz: number): V3 => {
    let q: V3 = rolled([fx, fy, fz], roll);
    if (o.view.pitch !== 0) {
      q = pitched(q, -o.view.pitch);
    }
    if (o.view.back) {
      q = [q[0], q[1], -q[2]];
    }
    return add(head, yawed(q, -o.view.yaw));
  };
  const posed: Posed = {
    b,
    view: o.view,
    chest: chestAt,
    pelvis: pelvisAt,
    face,
    knees,
    ankles,
    hips: [legs[0].root, legs[1].root],
    wheel,
    other: o.other,
    shoulder: (side: number) => chestAt(rest.socket(side)),
    arm: { upper: l.upper, fore: l.fore },
    clock: o.clock,
  };
  const reacher = REACH[o.gesture];
  const shoulder = (side: number) => chestAt(rest.socket(side));
  const toward = (side: number, at: V3, pole: V3, grip: Grip, aim?: number): Hand => {
    const s = solve2(shoulder(side), at, l.upper, l.fore, pole);
    return { side, root: shoulder(side), mid: s.mid, end: s.end, grip, ...(aim === undefined ? {} : { aim }) };
  };
  /** Where a hand with nothing to do goes: down by the side, or on the knee when sat. */
  const atRest = (side: number): Hand => {
    const i = sideIndex(side);
    const hip = posed.hips[i] as V3;
    const knee = knees[i] as V3;
    if (sat > 0) {
      return toward(side, add(mix(hip, knee, 0.7), [side * 0.08, 0.5, 0.2]), [side * 0.7, -0.4, -0.6], "limp", 0.9);
    }
    if (o.posture === "kneel") {
      return toward(side, add(mix(hip, knee, 0.55), [side * 0.1, 0.15, 0.6]), [side * 0.6, -0.3, -0.7], "flat", 1.2);
    }
    return toward(side, chestAt([side * (b.hipW + 0.25), -(b.hipY + 0.9), 0.35]), [side * 0.3, 0, -1], "relaxed", 1.5);
  };
  // ---- arms placed in depth from the flat rig's angles, with their bones kept their length
  /** Out in front of the trunk, a hand or a forearm must not go into it: it lies on the cloth instead. */
  const clearOfBody = (p: V3): V3 => {
    const y = -p[1];
    if (Math.abs(p[0]) < b.shoulderW * 0.95 && y > b.shoulderY - 0.25 && y < b.hipY + 0.9) {
      return [p[0], p[1], Math.max(p[2], 1.0 + b.armW * 0.55)];
    }
    if (y <= b.shoulderY - 0.25 && Math.abs(p[0]) < 1.25) {
      // up at the face: in front of it
      return [p[0], p[1], Math.max(p[2], 1.25 + b.armW * 0.4)];
    }
    return p;
  };
  /** A hand going toward the figure in front stops at their body instead of going into it or past it. */
  const shortOfOther = (p: V3): V3 => {
    const other = o.other;
    if (!other || other.x < 1.2) {
      return p;
    }
    const from = posed.shoulder(1);
    const them = posed.face(other.x, other.y - 2.0, 0);
    const toward = norm(sub(them, from));
    const along = dot(sub(p, from), toward);
    const most = len(sub(them, from)) - 1.7;
    return along > most ? madd(p, toward, most - along) : p;
  };
  /**
   * A flat arm (the wireframe's two angles) as a hand placed in the body's own space, so it turns with the
   * body: the upper arm swung out and foreshortened toward the lens by `short`, the forearm from the elbow,
   * the hand kept out of the trunk; the elbow bends the way the flat drawing bends it, and a little back.
   */
  const fromAngles = (side: number, a: ArmAngles): Reach & { flat: true } => {
    const s0 = rest.socket(side);
    const short = clamp(a.short, 0.2, 1);
    const elbow: V3 = [side * Math.sin(a.upper) * l.upper * short, -Math.cos(a.upper) * l.upper * short, Math.sqrt(1 - short * short) * l.upper];
    const reach: V3 = add(elbow, [side * Math.sin(a.lower) * l.fore, -Math.cos(a.lower) * l.fore, 0]);
    const hand = clearOfBody(add(s0, reach));
    const line = norm(sub(hand, s0));
    let pole = sub(elbow, mul(line, dot(elbow, line)));
    pole = len(pole) < 0.35 ? [side * 0.35, -0.55, -0.75] : add(norm(pole), [0, 0, -0.3]);
    return { hand: shortOfOther(chestAt(hand)), pole, grip: "relaxed", flat: true };
  };
  const angled = (set: [ArmAngles, ArmAngles] | null | undefined, side: number) => {
    const a = set?.[sideIndex(side)];
    return a ? fromAngles(side, a) : null;
  };
  /** A hand this gesture sends onto someone else (engine/reach.ts), if it sends this one. */
  const goalOf = (gesture: string, side: number): Reach | null => {
    const g = o.reaching?.hands.find((h) => h.gesture === gesture && h.side === side);
    return g ? { hand: g.hand, pole: g.pole, grip: g.grip, ...(g.aim === undefined ? {} : { aim: g.aim }) } : null;
  };
  const reaches = (gesture: string) => gesture in REACH || (o.reaching?.hands.some((h) => h.gesture === gesture) ?? false);
  /** What a gesture wants of this hand: on someone else, its placed hand, else its flat angles in depth. */
  const wantOf = (gesture: string, side: number, set: [ArmAngles, ArmAngles] | null | undefined): (Reach & { flat?: boolean }) | null =>
    goalOf(gesture, side) ?? REACH[gesture]?.(posed, side) ?? angled(set, side);
  /**
   * A hand on its way from one gesture to the next: it travels on a curve that swings out and forward round
   * the body, rather than cutting through it, and arrives with the overshoot the gesture was struck with.
   */
  const travel = (side: number, a: Reach & { flat?: boolean }, z: Reach & { flat?: boolean }, k: number, onto = false): Hand => {
    // (a hand arriving on someone stops on them: its overshoot would drive it into their body)
    const kk = clamp(k, 0, onto ? 1 : 1.15);
    const gone = clamp(k, 0, 1);
    let at = mix(a.hand, z.hand, kk);
    const bulge = Math.sin(Math.PI * gone) * Math.min(0.9, 0.22 * len(sub(z.hand, a.hand)));
    at = clearOfBody(madd(at, norm([side * 0.75, 0.15, 0.75]), bulge));
    const pole = norm(mix(a.pole, z.pole, gone));
    const to = gone < 0.5 ? a : z;
    const hand = toward(side, at, pole, to.grip, to.aim);
    return to.flat ? { ...hand, flat: true } : hand;
  };
  /** A held arm rises and falls a little with the breath; a hand that is on something stays on it. */
  const breathe = (p: V3) => (o.breath === undefined || PLANTED.has(o.gesture) ? p : add(p, [0, o.breath * 0.06, o.breath * 0.025]));
  const arms = [-1, 1].map((side): Hand | null => {
    const goal = goalOf(o.gesture, side);
    const want = goal ?? reacher?.(posed, side);
    const free = o.free[sideIndex(side)] || reacher !== undefined || goal !== null;
    const from = o.from;
    if (from && o.angles && !(o.gait && free) && (reaches(from.gesture) || reaches(o.gesture))) {
      // the hands travel between a placed gesture and another gesture
      const a = wantOf(from.gesture, side, from.angles) ?? angled(o.angles, side);
      const z = want ?? angled(o.angles, side);
      if (a && z) {
        // (a hand on someone does not rise and fall with the breath: it stays where it took hold)
        const air = (r: Reach, on: boolean) => (on ? r.hand : breathe(r.hand));
        const moving = travel(side, { ...a, hand: air(a, goalOf(from.gesture, side) !== null) }, { ...z, hand: air(z, goal !== null) }, from.blend, goal !== null);
        return moving;
      }
    }
    if (goal) {
      return toward(side, goal.hand, goal.pole, goal.grip, goal.aim);
    }
    if (want) {
      return toward(side, breathe(want.hand), want.pole, want.grip, want.aim);
    }
    if (o.gait && free) {
      // an arm doing nothing else swings with a walk and pumps in a run
      const phase = o.gait.phase + (side > 0 ? Math.PI : 0);
      return swingArm(shoulder(side), side, phase, o.gait.kind, l, chest * 0.5);
    }
    // seen side on, a standing arm hangs straight down the side rather than out from it
    // (and under a lens above or below, whose tip the flat rig's arms know nothing of)
    if (free && (reacher !== undefined || o.posture !== "stand" || Math.abs(o.view.yaw) > 0.9 || o.view.pitch !== 0)) {
      return atRest(side);
    }
    const flat = angled(o.angles, side);
    if (flat) {
      // the rig's own gesture, placed in depth: it turns with the body and its arm keeps its length
      return { ...toward(side, breathe(flat.hand), flat.pole, flat.grip), flat: true };
    }
    return null;
  });
  return {
    posture: o.posture,
    hips,
    pelvis,
    chest,
    nod,
    rest: { hips: rest.hips, waist: rest.waist, neck: rest.neck },
    neck,
    head,
    arms: arms as [Hand | null, Hand | null],
    shoulders: [shoulder(-1), shoulder(1)],
    restShoulders: [rest.socket(-1), rest.socket(1)],
    legs,
    sat,
    seat,
    wheel,
  };
};

/**
 * How far the drawn head is turned in the picture's plane for a trunk tipped
 * forward by `tip`: all of it seen side on, less of it square on, and the
 * other way from behind.
 */
export const rollOf = (tip: number, v: View) => {
  const up = viewDir(pitched([0, 1, 0], tip), v);
  return Math.atan2(up[0], Math.max(0.05, up[1]));
};

/** Does this figure need its whole body posed, or is it the plain standing rig? */
export const needsBody = (posture: Posture, gesture: string, gait: Gait | null, view: View) =>
  posture !== "stand" || gesture in REACH || gait !== null || view.pitch !== 0;
