import type { Arm, Build, Skeleton } from "../../engine/rig";
import { add, cross, dot, madd, mix, norm, sub, type V3, yawed } from "./math";
import { bodySections, eased, onSection, sectionAt } from "./shape";

/**
 * The rig is flat: shoulder, elbow and hand on the picture plane. Here it is
 * stood up in depth. The torso turns to show a true three-quarter view, each
 * arm is hung from the turned shoulder, and each joint is given the depth
 * that its foreshortening in the rig implies, so a hand brought to the mouth
 * comes forward of the face and a hand on the chest lies on the chest. The
 * hands stay exactly on the rig's hand points: props and touches are placed
 * there.
 */

/** "none": the hands meet and are drawn as one shape over the arms (figure.ts), not modelled. */
export type HandKind = "relaxed" | "fist" | "open" | "point" | "none";

/** Which way the palm is turned. */
export type Palm = "side" | "face" | "out" | "down";

export type Arm3 = {
  side: number;
  shoulder: V3;
  elbow: V3;
  hand: V3;
  /** drawn after the head: up by the face or above it */
  late: boolean;
  kind: HandKind;
  palm: Palm;
};

export type Leg3 = { side: number; hip: V3; knee: V3; ankle: V3; foot: V3; lift: number };

export type Pose3 = {
  yaw: number;
  back: boolean;
  arms: [Arm3, Arm3];
  legs: [Leg3, Leg3];
  /** the hem of a skirt trails a walk or a turn: sideways, in head radii at the hem */
  sway: number;
};

const P = (x: number, yRig: number, z = 0): V3 => [x, -yRig, z];

/** How far the body is turned for a figure's `turn`: a little even facing the lens, a true three-quarter at 0.6. */
export const yawFor = (turn: number) => 0.24 + Math.min(1, Math.abs(turn)) * 0.62;

/** Where the arm hangs from the turned torso, in body space (before the turn). */
export const socketOf = (b: Build, side: number): V3 => P(side * b.shoulderW * 0.86, b.shoulderY + 0.3, -0.04);

/** The front of the (clothed) torso at a screen point, or null where the point is off the body's silhouette. */
const frontAt = (stations: ReturnType<typeof bodySections>, yaw: number, x: number, yRig: number, ease: number): number | null => {
  const s = eased(sectionAt(stations, yRig), ease);
  let prev: V3 | null = null;
  let best: number | null = null;
  for (let k = 0; k <= 40; k += 1) {
    const phi = -Math.PI / 2 - 0.6 + (k / 40) * (Math.PI + 1.2);
    const p = yawed(onSection(s, phi), yaw);
    if (prev && (prev[0] - x) * (p[0] - x) <= 0 && prev[0] !== p[0]) {
      const t = (x - prev[0]) / (p[0] - prev[0]);
      const z = prev[2] + (p[2] - prev[2]) * t;
      best = best === null ? z : Math.max(best, z);
    }
    prev = p;
  }
  return best;
};

const FACE_FRONT = 1.35;

/** The hand each pose makes, and which way its palm turns: [lead, rear]. */
const HANDS: Record<string, [HandKind, HandKind, Palm, Palm]> = {
  idle: ["relaxed", "relaxed", "side", "side"],
  point: ["point", "fist", "down", "side"],
  ohoho: ["open", "relaxed", "face", "side"],
  reach: ["open", "relaxed", "down", "side"],
  strike: ["open", "fist", "out", "side"],
  weep: ["open", "open", "face", "face"],
  muffle: ["none", "none", "face", "face"],
  cling: ["open", "open", "face", "face"],
  kneel: ["open", "relaxed", "down", "side"],
  beg: ["none", "none", "side", "side"],
  hips: ["fist", "fist", "side", "side"],
  pray: ["none", "none", "side", "side"],
  raise: ["open", "open", "out", "out"],
  pump: ["none", "none", "down", "down"],
  bow: ["open", "relaxed", "face", "side"],
  guard: ["fist", "relaxed", "side", "side"],
  text: ["fist", "relaxed", "side", "side"],
  call: ["fist", "relaxed", "face", "side"],
  show: ["fist", "relaxed", "side", "side"],
  offer: ["fist", "relaxed", "side", "side"],
  proffer: ["fist", "relaxed", "side", "side"],
  grab: ["fist", "relaxed", "side", "side"],
  collar: ["fist", "relaxed", "side", "side"],
  clutch: ["fist", "relaxed", "face", "side"],
  hush: ["fist", "open", "face", "face"],
  push: ["open", "open", "out", "out"],
  bar: ["open", "open", "out", "out"],
  shield: ["open", "open", "out", "out"],
};

export type PoseOpts = { turn: number; back: boolean; pose: string; male: boolean; sway: number };

export const poseOf = (sk: Skeleton, o: PoseOpts): Pose3 => {
  const b = sk.build;
  const yaw = yawFor(o.turn);
  const stations = bodySections(b, o.male);
  const [leadKind, rearKind, leadPalm, rearPalm] = HANDS[o.pose] ?? (HANDS.idle as [HandKind, HandKind, Palm, Palm]);
  const lift = (arm: Arm, side: number): Arm3 => {
    const lead = side === sk.leadSide;
    const s3 = yawed(socketOf(b, side), yaw);
    const s2 = P(arm.shoulder.x, arm.shoulder.y);
    // the turned shoulder is not where the flat rig put it: the elbow goes part of the way with it, the hand none
    const dx = s3[0] - s2[0];
    const dy = s3[1] - s2[1];
    const e2 = P(arm.elbow.x + dx * 0.6, arm.elbow.y - dy * 0.6);
    const h2 = P(arm.hand.x, arm.hand.y);
    // the rig shortens an upper arm that points at the lens: that shortening is depth
    const shown = Math.hypot(arm.elbow.x - arm.shoulder.x, arm.elbow.y - arm.shoulder.y) / b.upperArm;
    const fore = Math.sqrt(Math.max(0, 1 - Math.min(1, shown) ** 2)) * b.upperArm;
    let ze = s3[2] + fore;
    let zh = ze;
    const handY = arm.hand.y;
    const atFace = handY < b.shoulderY + 0.5 && Math.abs(arm.hand.x) < 1.5 && !(handY < -1.2);
    if (atFace) {
      zh = Math.max(zh, FACE_FRONT + 0.1);
      ze = Math.max(ze, s3[2] + 0.9);
    }
    const ease = 0.12 + b.armW * 0.5;
    const overBody = frontAt(stations, yaw, h2[0], handY, ease);
    if (overBody !== null && handY > b.shoulderY - 0.2 && handY < b.hipY + 1.2) {
      // a hand over the torso lies on it
      zh = Math.max(zh, overBody + b.armW * 0.5);
      ze = Math.max(ze, mix([0, 0, s3[2]], [0, 0, zh], 0.45)[2]);
    }
    const elbowOver = frontAt(stations, yaw, e2[0], arm.elbow.y, ease);
    if (elbowOver !== null && arm.elbow.y > b.shoulderY + 0.4 && zh > s3[2] + 0.4) {
      ze = Math.max(ze, elbowOver + b.armW * 0.55);
    }
    return {
      side,
      shoulder: s3,
      elbow: [e2[0], e2[1], ze],
      hand: [h2[0], h2[1], zh],
      late: arm.hand.y < b.shoulderY + 0.2,
      kind: lead ? leadKind : rearKind,
      palm: lead ? leadPalm : rearPalm,
    };
  };
  const legOf = (side: number): Leg3 => {
    const walking = sk.stride !== undefined;
    const phase = (sk.stride ?? 0) + (side > 0 ? Math.PI : 0);
    const reach = walking ? Math.sin(phase) * 0.8 : 0;
    const up = walking ? Math.max(0, Math.cos(phase)) * 0.38 : 0;
    const hip = yawed(P(side * b.hipW * 0.46, b.hipY - 0.2, -0.02), yaw);
    const floor = b.floorY - up;
    const ankle: V3 = [hip[0] * 0.95 + reach, -(floor - 0.46), hip[2] * 0.7 + 0.04];
    const kneeY = (b.hipY + b.floorY) / 2 - 0.2;
    const knee: V3 = [(hip[0] + ankle[0]) / 2 + (walking ? 0.22 + up * 0.7 : 0.03), -kneeY, (hip[2] + ankle[2]) / 2 + 0.1];
    // the feet point the way the body faces, splayed a little more toward the side it is turned to
    const toe = yaw + 0.42 + side * 0.12;
    return { side, hip, knee, ankle, foot: norm([Math.sin(toe), -0.02, Math.cos(toe)]), lift: up };
  };
  return {
    yaw,
    back: o.back,
    arms: [lift(sk.left, -1), lift(sk.right, 1)],
    legs: [legOf(-1), legOf(1)],
    sway: o.sway,
  };
};

/** A frame for a hand: the way the fingers run, the way the palm faces, and the thumb's side. */
export const handFrame = (a: Arm3) => {
  const along = norm(sub(a.hand, a.elbow));
  let palmDir: V3;
  if (a.palm === "face") {
    palmDir = [0, 0, -1];
  } else if (a.palm === "out") {
    palmDir = [a.side, 0, 0.6];
  } else if (a.palm === "down") {
    palmDir = [0, -1, 0];
  } else {
    // toward the body's middle line and back a little, the back of the hand turned to the lens as hands are drawn
    palmDir = [-a.side * 0.6, 0, -0.8];
  }
  let fingers = along;
  if (a.palm === "out") {
    // a hand pressed flat on something: bent back at the wrist, fingers up
    fingers = norm(add(along, [0, 1.4, 0]));
  }
  let palm = sub(palmDir, madd([0, 0, 0], fingers, dot(palmDir, fingers)));
  if (Math.hypot(...palm) < 0.2) {
    palm = cross(fingers, [0, 0, 1]);
  }
  palm = norm(palm);
  const thumb = norm(madd([0, 0, 0], cross(palm, fingers), a.side));
  return { fingers, palm, thumb };
};
