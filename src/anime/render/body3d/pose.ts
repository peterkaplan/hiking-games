import { type Body, toView, type View } from "../../engine/body";
import type { Arm, Build, Skeleton } from "../../engine/rig";
import { mix, norm, sub, type V3, yawed } from "./math";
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

export type Arm3 = {
  side: number;
  shoulder: V3;
  elbow: V3;
  hand: V3;
  /** drawn after the head: up by the face or above it */
  late: boolean;
  /** which way is into the body from the shoulder, when the chest is not upright */
  inward?: V3;
};

export type Leg3 = { side: number; hip: V3; knee: V3; ankle: V3; foot: V3; lift: number };

export type Pose3 = {
  yaw: number;
  back: boolean;
  arms: [Arm3, Arm3];
  legs: [Leg3, Leg3];
  /** the hem of a skirt trails a walk or a turn: sideways, in head radii at the hem */
  sway: number;
  /** a body posed in depth (engine/body.ts): its limbs are in body space, seen through `view` */
  posed?: { body: Body; view: View };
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

/** How big the drawn hands are, in head radii. */
export const handSizeOf = (male: boolean) => (male ? 1.16 : 0.96);

/** `muffle` draws its two hands this much bigger than a hand at rest. */
export const MUFFLE_SCALE = 1.05;

/**
 * `muffle` is two flat hands laid one over the other across the mouth, drawn
 * as one shape in figure.ts above the rig's hand points. Here is where: the
 * middle of the mouth, and each hand's place about it (side -1 is the left
 * arm's), as an offset, a tilt and the half-length of the oval. Its fingers
 * point in across the face and its heel out toward the jaw.
 */
export const muffleCentre = (sk: Skeleton) => ({
  x: (sk.left.hand.x + sk.right.hand.x) / 2,
  y: Math.max(sk.left.hand.y, sk.right.hand.y) - 0.5,
});
export const muffleHand = (side: number) => ({ dx: side * 0.1, dy: side * 0.05, tilt: -0.5, half: 0.6 });

/** The heel of a drawn `muffle` hand, tucked a little in from its end: the wrist its sleeve has to reach. */
const muffleHeel = (sk: Skeleton, side: number, size: number) => {
  const c = muffleCentre(sk);
  const h = muffleHand(side);
  const back = h.half * 0.7;
  return {
    x: c.x + size * (h.dx + side * Math.cos(h.tilt) * back),
    y: c.y + size * (h.dy - Math.sin(h.tilt) * back),
  };
};

/**
 * The rig ends a `muffle` arm under the chin, short of its drawn hand. The
 * modelled arm goes on to the hand: the elbow comes down by the chest, under
 * the shoulder, and the forearm runs up and in to the heel of the hand.
 */
const muffleArm = (sk: Skeleton, arm: Arm, side: number, male: boolean): Arm => {
  const b = sk.build;
  const hand = muffleHeel(sk, side, handSizeOf(male) * MUFFLE_SCALE);
  const fore = b.foreArm * 0.98;
  const out = Math.min(fore * 0.6, Math.max(0, b.shoulderW * 0.95 - Math.abs(hand.x)));
  return { ...arm, elbow: { x: hand.x + side * out, y: hand.y + Math.sqrt(fore ** 2 - out ** 2) }, hand };
};

export type PoseOpts = { turn: number; back: boolean; pose: string; male: boolean; sway: number };

/** Gestures whose hands are up at the face: their arms go over the drawn head. */
const AT_FACE = new Set(["cheek", "eat", "shade", "cradle"]);

/**
 * A body posed in depth. Its own arms (a gesture that lands somewhere, or an
 * arm swinging with a walk) are used as they are; an arm it leaves to the rig
 * is lifted into depth from the rig's flat arm as a standing body's is, and
 * carried back into body space.
 */
const posedPose = (sk: Skeleton, o: PoseOpts, body: Body, view: View, lifted: [Arm3, Arm3]): Pose3 => {
  const yaw = view.yaw;
  const O: V3 = [0, 0, 0];
  const up = (p: V3) => toView(p, O, view)[1];
  const arms = [0, 1].map((i): Arm3 => {
    const side = i === 0 ? -1 : 1;
    const hand = body.arms[i];
    const shoulder = body.shoulders[i] as V3;
    // into the chest from the shoulder: toward the middle of the chest at that height
    const centre: V3 = [0, shoulder[1] - 0.2, shoulder[2] - 0.2 * Math.sin(body.chest)];
    const inward = norm(sub(centre, shoulder));
    if (hand) {
      const late = AT_FACE.has(o.pose) || up(hand.end) > up(shoulder) - 0.2;
      return { side, shoulder, elbow: hand.mid, hand: hand.end, late, inward };
    }
    const a = lifted[i] as Arm3;
    const back = (p: V3) => yawed(p, -yaw);
    return { side, shoulder, elbow: back(a.elbow), hand: back(a.hand), late: a.late, inward };
  }) as [Arm3, Arm3];
  const legs = body.legs.map((leg): Leg3 => ({ side: leg.side, hip: leg.root, knee: leg.mid, ankle: leg.end, foot: leg.foot, lift: leg.lift })) as [Leg3, Leg3];
  return { yaw, back: view.back, arms, legs, sway: o.sway, posed: { body, view } };
};

export const poseOf = (sk: Skeleton, o: PoseOpts): Pose3 => {
  const b = sk.build;
  const yaw = yawFor(o.turn);
  const stations = bodySections(b, o.male);
  const reach = (arm: Arm, side: number) => (o.pose === "muffle" && !o.back ? muffleArm(sk, arm, side, o.male) : arm);
  const lift = (arm: Arm, side: number): Arm3 => {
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
    };
  };
  const kneelOf = (side: number): Leg3 => {
    // on both knees: the thigh comes down a little forward to a knee on the floor and the
    // shin lies back along the floor behind it, the shoe pointing back; the figure is
    // clipped at the floor (character.ts), so the knees rest on it
    const ground = b.floorY - sk.drop;
    const shin = b.floorY - 0.46 - ((b.hipY + b.floorY) / 2 - 0.2);
    const hip = P(side * b.hipW * 0.46, b.hipY - 0.2, -0.02);
    const knee = P(side * b.hipW * 0.56, ground - 0.42, 0.75);
    const ankle = P(side * b.hipW * 0.64, ground - 0.46, 0.75 - shin * 0.92);
    const back = yawed([side * 0.12, 0, -1], yaw);
    return {
      side,
      hip: yawed(hip, yaw),
      knee: yawed(knee, yaw),
      ankle: yawed(ankle, yaw),
      foot: norm([back[0], -0.02, back[2]]),
      lift: 0,
    };
  };
  const legOf = (side: number): Leg3 => {
    if (sk.drop > 2) {
      return kneelOf(side);
    }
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
  const arms: [Arm3, Arm3] = [lift(reach(sk.left, -1), -1), lift(reach(sk.right, 1), 1)];
  if (sk.body && sk.view) {
    return posedPose(sk, o, sk.body, sk.view, arms);
  }
  return {
    yaw,
    back: o.back,
    arms,
    legs: [legOf(-1), legOf(1)],
    sway: o.sway,
  };
};
