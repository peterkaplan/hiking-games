import {
  type Body,
  GESTURE_POSTURE,
  type Gait,
  type Grip,
  LEAST_YAW,
  keyPhase,

  POSTURE_FLAGS,
  type Posture,
  perspAt,
  REACH,
  rollOf,
  solveBody,
  toRig,
  toView,
  type V3,
  type View,
  viewOf,
} from "./body";
import { styleNow } from "../render/style";
import type { Placement } from "./layout";
import { type ArmPose, POSES, propOfMove, slungOn } from "./vocab";

/**
 * Joint positions for a figure, in head-radius units with the head centre at
 * the origin. Shared by the wireframe mannequin and the final character art.
 */

export type Build = {
  shoulderY: number;
  shoulderW: number;
  waistY: number;
  waistW: number;
  hipY: number;
  hipW: number;
  floorY: number;
  upperArm: number;
  foreArm: number;
  armW: number;
};

export const FEMALE: Build = {
  shoulderY: 1.62,
  shoulderW: 1.3,
  waistY: 4.9,
  waistW: 0.84,
  hipY: 6.1,
  hipW: 1.3,
  floorY: 14.4,
  upperArm: 2.35,
  foreArm: 2.1,
  armW: 0.5,
};

export const MALE: Build = {
  shoulderY: 1.7,
  shoulderW: 1.84,
  waistY: 5.6,
  waistW: 1.35,
  hipY: 6.8,
  hipW: 1.4,
  floorY: 15.4,
  upperArm: 2.6,
  foreArm: 2.35,
  armW: 0.66,
};

export type Pt = { x: number; y: number };
export type Arm = {
  shoulder: Pt;
  elbow: Pt;
  hand: Pt;
  raised: boolean;
  /** a posed hand: what it is doing (it picks the drawn hand) and which way it points, when not along the forearm */
  grip?: Grip;
  aim?: number;
};

const armJoints = (build: Build, side: number, pose: ArmPose): Arm => {
  const shoulder = { x: side * build.shoulderW, y: build.shoulderY + 0.12 };
  const upper = build.upperArm * pose.short;
  const elbow = {
    x: shoulder.x + side * Math.sin(pose.upper) * upper,
    y: shoulder.y + Math.cos(pose.upper) * upper,
  };
  const hand = {
    x: elbow.x + side * Math.sin(pose.lower) * build.foreArm,
    y: elbow.y + Math.cos(pose.lower) * build.foreArm,
  };
  return { shoulder, elbow, hand, raised: hand.y < elbow.y - 0.3 };
};

/** The posed body flattened onto the picture, for whatever draws it flat (the wireframe, a name's rough). */
export type Flat = {
  hips: Pt;
  neck: Pt;
  legs: { hip: Pt; knee: Pt; ankle: Pt; toe: Pt }[];
};

export type Skeleton = {
  build: Build;
  /** screen-left and screen-right arms */
  left: Arm;
  right: Arm;
  lean: number;
  drop: number;
  /** +1 if the lead arm is on screen-right */
  leadSide: number;
  /** where the legs are in a walk, in radians; absent when standing */
  stride?: number;
  /**
   * Where the drawn head goes: the top of its neck (the rig point that is
   * (0, 1.2) on a figure standing straight), how far it is turned in the
   * picture, and how much bigger it is drawn (a lens low or high).
   */
  head: { x: number; y: number; roll: number; k: number };
  /** the whole body posed in depth, when it does more than stand (sits, kneels, bows, walks, holds a cheek) */
  body?: Body;
  view?: View;
  flat?: Flat;
  /** the thing in the lead hand, if any (a PROPS name): it closes the hand round itself */
  holds?: string;
};

/** What a skeleton is asked for beyond the placement. */
export type SkeletonOpts = {
  /** the figure's real turn, when the placement has been made to face right */
  turn?: number;
  /** seen from behind */
  back?: boolean;
  /** the figure's clothes are modelled, so even an old gesture (a kneel, a walk) is posed in depth */
  modelled?: boolean;
};

const TRAVEL = new Set(["enter-l", "enter-r", "exit-l", "exit-r", "advance", "back", "flee", "approach"]);

/** Moves that only the posed body can show: a walk or a run on the spot. */
const posedMoves = (place: Placement) => {
  const verbs = (place.subject.moves ?? []).map((m) => m.verb);
  return verbs.includes("walk") || (verbs.includes("run") && !verbs.some((v) => TRAVEL.has(v)));
};

/** The posture a figure takes: a flag says so, or the gesture brings one with it. */
export const postureOf = (flags: readonly string[], gesture: string): Posture => {
  for (const flag of flags) {
    const p = POSTURE_FLAGS[flag];
    if (p) {
      return p;
    }
  }
  return GESTURE_POSTURE[gesture] ?? "stand";
};

const STILL_GESTURE = { upper: 0.3, lower: 0.3 };
const idleArm = (a: ArmPose) => a.upper < STILL_GESTURE.upper && Math.abs(a.lower) < STILL_GESTURE.lower;

/** A gait for the placement, or null when its legs are still. */
const gaitOf = (place: Placement): Gait | null => {
  if (place.stride === undefined) {
    return null;
  }
  const kind = place.gait ?? "walk";
  return { kind, phase: place.stride };
};

const NO_HEAD = { x: 0, y: 1.2, roll: 0, k: 1 };
/** How far a modelled figure tips over whole from its feet; a lean past this bends it at the hips. */
const STIFF_LEAN = 0.07;

export const skeleton = (place: Placement, build: Build, opts: SkeletonOpts = {}): Skeleton => {
  const pose = place.pose ?? POSES[place.subject.pose] ?? POSES.idle;
  const leadSide = place.turn >= 0 ? 1 : -1;
  const lead = pose?.lead ?? { upper: 0.1, lower: 0.05, short: 1 };
  const rear = pose?.rear ?? lead;
  // (a bow slung on the back is not in the hand)
  const held = (place.subject.moves ?? []).map((m) => propOfMove(m.verb)?.thing).find((v) => v !== undefined && !slungOn(place.subject.flags, v));
  const flat: Skeleton = {
    ...(held ? { holds: held } : {}),
    build,
    left: armJoints(build, -1, leadSide === -1 ? lead : rear),
    right: armJoints(build, 1, leadSide === 1 ? lead : rear),
    lean: (pose?.lean ?? 0) * leadSide,
    drop: pose?.drop ?? 0,
    leadSide,
    ...(place.stride === undefined ? {} : { stride: place.stride }),
    head: NO_HEAD,
  };
  const flags = place.subject.flags;
  const gesture = place.gesture ?? place.subject.pose;
  const back = opts.back ?? false;
  const posture = postureOf(flags, gesture);
  const gait = gaitOf(place);
  const least = LEAST_YAW[gait?.kind ?? ""] ?? LEAST_YAW[posture] ?? LEAST_YAW[gesture] ?? (flags.includes("look-back") ? LEAST_YAW["look-back"] : 0) ?? 0;
  const view = viewOf(opts.turn ?? place.turn, flags, back, least);
  // the new vocabulary always poses the body; an old gesture or a walk only on a modelled figure,
  // so the flat-drawn costumes of earlier episodes kneel and walk as they always did
  const fresh =
    flags.some((f) => f in POSTURE_FLAGS || f === "profile" || f === "three-quarter" || f === "low" || f === "high" || f === "look-back") ||
    gesture in REACH ||
    posture === "bow" ||
    posture === "floor" ||
    posture === "kerb" ||
    posture === "seat" ||
    place.reaching !== undefined ||
    posedMoves(place);
  // a modelled figure is always posed in depth: its arms turn with its body and keep their length
  const wanted = fresh || opts.modelled === true;
  if (!wanted) {
    return flat;
  }
  const named = POSES[gesture] ?? pose;
  const free: [boolean, boolean] = [idleArm(named?.rear ?? rear), idleArm(named?.lead ?? lead)];
  // a standing gesture that drops (an old kneel on a flat costume aside) bends the knees instead
  const crouch = posture === "stand" ? Math.min(1.2, pose?.drop ?? 0) : 0;
  // a modelled figure leaning hard forward (a shove, a lunge) bends at the hips and steps into it, rather than
  // tipping over stiff from the ankles like a plank
  const forward = pose?.lean ?? 0;
  const bend = opts.modelled === true && posture === "stand" && !gait && forward > STIFF_LEAN ? (forward - STIFF_LEAN) * 1.8 : 0;
  // (in the cel finish a body thrown back, a recoil or a flinch, gives at the waist and the knees and a foot steps back:
  // the same rule the other way, never a plank tipped back from the ankles)
  const backBend = opts.modelled === true && posture === "stand" && !gait && forward < -STIFF_LEAN && styleNow() === "cel" ? (forward + STIFF_LEAN) * 1.8 : 0;
  const other = place.other ? { x: place.other.x, y: -place.other.y } : null;
  // (sat on a set's own seat, at its height: engine/camera.ts says how high, in head radii)
  const seatFlag = posture === "seat" ? flags.find((f) => f.startsWith("seat-top:")) : undefined;
  const seatTop = seatFlag === undefined ? Number.NaN : Number(seatFlag.slice("seat-top:".length));
  const leaving = place.gestureFrom === undefined || place.blend === undefined ? null : place.gestureFrom;
  const leftPose = leaving ? POSES[leaving] : undefined;
  const body = solveBody({
    build,
    view,
    posture,
    gesture,
    gait: gait ? { kind: gait.kind, phase: gait.phase } : null,
    crouch,
    ...(bend > 0 ? { bend } : backBend < 0 ? { bend: backBend } : {}),
    other,
    free,
    // the modelled body places every arm in depth from the rig's angles; the flat costumes keep the rig's arms
    ...(opts.modelled === true ? { angles: [rear, lead] as [ArmPose, ArmPose] } : {}),
    ...(leaving && place.blend !== undefined
      ? { from: { gesture: leaving, angles: leftPose ? ([leftPose.rear ?? leftPose.lead, leftPose.lead] as [ArmPose, ArmPose]) : null, blend: place.blend } }
      : {}),
    ...(opts.modelled === true && place.breath !== undefined ? { breath: place.breath } : {}),
    ...(place.clock === undefined ? {} : { clock: place.clock }),
    ...(place.reaching ? { reaching: place.reaching } : {}),
    ...(Number.isFinite(seatTop) ? { seatTop } : {}),
  });
  const O: V3 = [0, 0, 0];
  const proj = (p: V3): { x: number; y: number } => {
    const r = toRig(p, O, view);
    return { x: r.x * leadSide, y: r.y };
  };
  const armFor = (rigSide: number, old: Arm): Arm => {
    const bodySide = rigSide * leadSide;
    const i = bodySide < 0 ? 0 : 1;
    const hand = body.arms[i];
    if (hand) {
      const shoulder = proj(hand.root);
      const elbow = proj(hand.mid);
      const end = proj(hand.end);
      // the aim is in the facing-right picture: mirrored with it
      const aim = hand.aim === undefined ? undefined : leadSide > 0 ? hand.aim : Math.PI - hand.aim;
      // an arm placed from the rig's angles draws its gesture's own hand
      return { shoulder, elbow, hand: end, raised: end.y < elbow.y - 0.3, ...(hand.flat ? {} : { grip: hand.grip }), ...(aim === undefined ? {} : { aim }) };
    }
    // the rig's own arm, carried to where the posed shoulder is
    const s0 = proj(body.restShoulders[i] as V3);
    const s1 = proj(body.shoulders[i] as V3);
    const dx = s1.x - s0.x;
    const dy = s1.y - s0.y;
    const move = (p: Pt): Pt => ({ x: p.x + dx, y: p.y + dy });
    return { shoulder: move(old.shoulder), elbow: move(old.elbow), hand: move(old.hand), raised: old.raised };
  };
  const neck = proj(body.neck);
  const headZ = toView(body.head, O, view)[2];
  const standing = posture === "stand" && !gait;
  const toe = (leg: Body["legs"][number]): V3 => [leg.end[0] + leg.foot[0] * 0.8, leg.end[1] + leg.foot[1] * 0.8 - 0.3, leg.end[2] + leg.foot[2] * 0.8];
  return {
    ...flat,
    left: armFor(-1, flat.left),
    right: armFor(1, flat.right),
    lean: standing ? (bend > 0 ? STIFF_LEAN * leadSide : backBend < 0 ? -STIFF_LEAN * leadSide : flat.lean) : 0,
    drop: 0,
    head: { x: neck.x, y: neck.y, roll: rollOf(body.chest + body.nod, view) * leadSide, k: perspAt(headZ, view) },
    body,
    view,
    flat: {
      hips: proj(body.hips),
      neck: proj(body.neck),
      legs: body.legs.map((leg) => ({ hip: proj(leg.root), knee: proj(leg.mid), ankle: proj(leg.end), toe: proj(toe(leg)) })),
    },
  };
};

/** A walk or a run held still for a panel: the stride moved to the pose a key animator would draw. */
export const stillStride = (place: Placement): Placement => {
  if (place.stride === undefined) {
    return place;
  }
  return { ...place, stride: keyPhase(place.gait ?? "walk", place.stride) };
};

/** Where a placed figure's drawn head is, in px, and how big: for framing a panel and keeping words off faces. */
export const headOf = (place: Placement, build: Build, opts: SkeletonOpts = {}) => {
  const sk = skeleton({ ...place, turn: 1 }, build, { ...opts, turn: place.turn });
  const facing = place.turn < 0 ? -1 : 1;
  const c = Math.cos(sk.lean);
  const s = Math.sin(sk.lean);
  // the head's centre sits 1.2 above the top of its neck, turned with it
  const hx = sk.head.x + Math.sin(sk.head.roll) * 1.2 * sk.head.k;
  const hy = sk.head.y - Math.cos(sk.head.roll) * 1.2 * sk.head.k;
  return {
    x: place.x + facing * place.u * (hx * c - hy * s),
    y: place.y + sk.drop * place.u + place.u * (hx * s + hy * c),
    k: sk.head.k,
    roll: sk.head.roll * facing,
    sk,
  };
};
