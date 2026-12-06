import type { Placement } from "./layout";
import { type ArmPose, POSES } from "./vocab";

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
  shoulderW: 1.42,
  waistY: 4.3,
  waistW: 0.7,
  hipY: 5.2,
  hipW: 1.1,
  floorY: 12.6,
  upperArm: 1.85,
  foreArm: 1.65,
  armW: 0.46,
};

export const MALE: Build = {
  shoulderY: 1.72,
  shoulderW: 1.82,
  waistY: 4.9,
  waistW: 1.15,
  hipY: 5.8,
  hipW: 1.2,
  floorY: 13.6,
  upperArm: 2.1,
  foreArm: 1.9,
  armW: 0.62,
};

export type Pt = { x: number; y: number };
export type Arm = { shoulder: Pt; elbow: Pt; hand: Pt; raised: boolean };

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

export type Skeleton = {
  build: Build;
  /** screen-left and screen-right arms */
  left: Arm;
  right: Arm;
  lean: number;
  drop: number;
  /** +1 if the lead arm is on screen-right */
  leadSide: number;
};

export const skeleton = (place: Placement, build: Build): Skeleton => {
  const pose = POSES[place.subject.pose] ?? POSES.idle;
  const leadSide = place.turn >= 0 ? 1 : -1;
  const lead = pose?.lead ?? { upper: 0.1, lower: 0.05, short: 1 };
  const rear = pose?.rear ?? lead;
  return {
    build,
    left: armJoints(build, -1, leadSide === -1 ? lead : rear),
    right: armJoints(build, 1, leadSide === 1 ? lead : rear),
    lean: (pose?.lean ?? 0) * leadSide,
    drop: pose?.drop ?? 0,
    leadSide,
  };
};
