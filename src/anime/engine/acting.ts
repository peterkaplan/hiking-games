import type { Placement } from "./layout";
import type { Shot, Subject } from "./types";
import { clamp, easeOutBack, easeOutCubic, lerp, smooth } from "./util";
import { type ArmPose, EXPRESSIONS, type ExprSpec, POSES, type PoseSpec } from "./vocab";

/**
 * Acting: what a character does over the length of a shot, rather than one
 * held drawing. A pose is struck (it swings up from rest and overshoots), a
 * figure settles after the cut, and `sera(shock>cold, idle>point)` changes
 * face and gesture partway through, on the shot's last spoken line.
 */

const REST: ArmPose = { upper: 0.12, lower: 0.05, short: 1 };

/** When a slap lands, in seconds after the arm starts up, and where the arm ends. */
export const SWING_AT = 0.36;
// the hand stops on the cheek: the elbow comes round in front of the body (so the upper arm is
// foreshortened) and the forearm stands up to the face. An arm thrown straight past the head reads as pointing.
const SWUNG: ArmPose = { upper: (59 * Math.PI) / 180, lower: (161 * Math.PI) / 180, short: 0.45 };

const mixArm = (a: ArmPose, b: ArmPose, k: number): ArmPose => ({
  upper: lerp(a.upper, b.upper, k),
  lower: lerp(a.lower, b.lower, k),
  short: lerp(a.short, b.short, k),
});

const mixPose = (a: PoseSpec, b: PoseSpec, k: number): PoseSpec => ({
  lead: mixArm(a.lead, b.lead, k),
  rear: mixArm(a.rear, b.rear, k),
  lean: lerp(a.lean ?? 0, b.lean ?? 0, k),
  drop: lerp(a.drop ?? 0, b.drop ?? 0, clamp(k)),
});

const NUMERIC = ["brow", "browUp", "open", "iris"] as const;
const SOFT = ["blush", "shade", "tilt"] as const;

const mixExpr = (a: ExprSpec, b: ExprSpec, k: number): ExprSpec => {
  const out: ExprSpec = { ...(k < 0.5 ? a : b) };
  for (const key of NUMERIC) {
    out[key] = lerp(a[key], b[key], k);
  }
  for (const key of SOFT) {
    out[key] = lerp(a[key] ?? 0, b[key] ?? 0, k);
  }
  return out;
};

/** When a shot's change of face or gesture lands: on its last spoken line, else halfway. */
export const turnTime = (shot: Shot) => {
  const spoken = shot.lines.filter((l) => l.kind === "say" || l.kind === "think");
  const last = spoken.at(-1);
  if (last && last.start > 0.4) {
    return last.start;
  }
  return shot.duration * 0.5;
};

export type Act = {
  spec: ExprSpec;
  pose: PoseSpec;
  /** vertical settle after the cut, in head radii (positive is down) */
  settle: number;
};

export const actAt = (shot: Shot, subject: Subject, localT: number): Act => {
  const rest: PoseSpec = { lead: REST, rear: REST };
  const first = POSES[subject.pose] ?? rest;
  const second = subject.pose2 ? (POSES[subject.pose2] ?? first) : null;
  const still = shot.fx.includes("freeze");
  const turn = turnTime(shot);
  // strike the pose: start a third of the way there, swing through and overshoot
  const strike = still ? 1 : easeOutBack(clamp((localT - 0.06) / 0.42));
  let pose = subject.pose === "idle" ? first : mixPose(rest, first, 0.35 + 0.65 * strike);
  if (second) {
    pose = mixPose(pose, second, still ? 0 : easeOutBack(clamp((localT - turn + 0.1) / 0.4)));
  }
  // a slap is a move, not a pose: wind up, then the arm whips across and the body follows
  let sinceStrike = -1;
  if (subject.pose2 === "strike") {
    sinceStrike = localT - turn;
  } else if (subject.pose === "strike" && !subject.pose2) {
    sinceStrike = localT;
  }
  if (!still && sinceStrike > SWING_AT) {
    const k = easeOutCubic(clamp((sinceStrike - SWING_AT) / 0.1));
    pose = { ...pose, lead: mixArm(pose.lead, SWUNG, k), lean: lerp(pose.lean ?? 0, 0.1, k) };
  }
  if (subject.flags.includes("lying")) {
    // arms rest along the body
    const flat: ArmPose = { upper: -0.07, lower: -0.1, short: 1 };
    pose = { lead: flat, rear: flat };
  }
  const a = EXPRESSIONS[subject.expr] ?? (EXPRESSIONS.neutral as ExprSpec);
  const b = subject.expr2 ? EXPRESSIONS[subject.expr2] : null;
  const spec = b && !still ? mixExpr(a, b, smooth(clamp((localT - turn + 0.08) / 0.22))) : a;
  let settle = still ? 0 : (1 - easeOutCubic(localT / 0.32)) * 0.07;
  if (subject.pose === "pump" && !still) {
    // chest compressions: a hard drive down about twice a second, the whole body behind it
    const beat = Math.max(0, Math.sin(localT * Math.PI * 2 * 1.85)) ** 0.6;
    pose = { ...pose, lean: (pose.lean ?? 0) + beat * 0.05, drop: (pose.drop ?? 0) + beat * 0.34 };
    settle = 0;
  }
  // whoever is struck takes it: the head snaps away from the hand and the body goes after it
  const striker = shot.subjects.find((other) => other !== subject && other.pose === "strike" && !other.pose2);
  if (striker && !still && localT > SWING_AT + 0.03) {
    const hit = easeOutBack(clamp((localT - SWING_AT - 0.03) / 0.14));
    const held = 1 - 0.35 * smooth(clamp((localT - SWING_AT - 0.5) / 0.6));
    return {
      spec: { ...spec, tilt: (spec.tilt ?? 0) - 0.3 * hit * held, slapped: clamp(hit) },
      pose: { ...pose, lean: (pose.lean ?? 0) - 0.09 * hit * held },
      settle,
    };
  }
  return { spec, pose, settle };
};

/** A placement with its acting applied at this instant. */
export const actPlace = (place: Placement, act: Act): Placement => ({
  ...place,
  y: place.y + act.settle * place.u,
  pose: act.pose,
});
