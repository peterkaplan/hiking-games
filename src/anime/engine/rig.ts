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
  shoulderY: 1.72,
  shoulderW: 1.08,
  waistY: 4.0,
  waistW: 0.62,
  hipY: 4.9,
  hipW: 0.95,
  floorY: 12.6,
  upperArm: 1.65,
  foreArm: 1.5,
  armW: 0.42,
};

export const MALE: Build = {
  shoulderY: 1.78,
  shoulderW: 1.28,
  waistY: 4.5,
  waistW: 0.9,
  hipY: 5.4,
  hipW: 1.05,
  floorY: 13.6,
  upperArm: 1.85,
  foreArm: 1.65,
  armW: 0.54,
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
