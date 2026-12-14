import type { Placement } from "./layout";
import type { Beat, Shot, Subject } from "./types";
import { clamp, easeOutBack, easeOutCubic, lerp, smooth } from "./util";
import { type ArmPose, EXPRESSIONS, type ExprSpec, POSES, type PoseSpec, propOfMove, slungOn } from "./vocab";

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
const SWUNG: ArmPose = { upper: (95 * Math.PI) / 180, lower: (120 * Math.PI) / 180, short: 0.5 };

const mixArm = (a: ArmPose, b: ArmPose, k: number): ArmPose => ({
  upper: lerp(a.upper, b.upper, k),
  lower: lerp(a.lower, b.lower, k),
  short: lerp(a.short, b.short, k),
});

export const mixPose = (a: PoseSpec, b: PoseSpec, k: number): PoseSpec => ({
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
  /** the gesture being made at this instant, by name: it picks the hands */
  poseName: string;
  /** while one gesture turns into the next: the gesture it is leaving, by name */
  from?: string;
  /** how far from `from` to `poseName` the hands have got: 0 there, 1 arrived (a little past 1 as they overshoot) */
  blend?: number;
};

/**
 * When each stage of a chain lands. A stage with `@seconds` lands there. The
 * rest share out the time up to the shot's turn, the last of them on it, so
 * `a>b` changes on the turn and `a>b>c` changes halfway to it and on it.
 */
export const beatTimes = (shot: Shot, beats: Beat[]): number[] => {
  const turn = turnTime(shot);
  const last = beats.length - 1;
  return beats.map((beat, i) => {
    if (i === 0) {
      return 0;
    }
    return beat.at ?? (turn * i) / Math.max(1, last);
  });
};

const chainOf = (first: string, second: string | undefined, chain: Beat[] | undefined): Beat[] => {
  if (chain) {
    return chain;
  }
  return second ? [{ name: first }, { name: second }] : [{ name: first }];
};

export const poseChain = (subject: Subject) => chainOf(subject.pose, subject.pose2, subject.poses);
export const exprChain = (subject: Subject) => chainOf(subject.expr, subject.expr2, subject.exprs);

/** Seconds since this figure last changed its face or gesture; the shot's own start counts as a change. */
export const sinceChange = (shot: Shot, subject: Subject, localT: number) => {
  let latest = 0;
  for (const chain of [poseChain(subject), exprChain(subject)]) {
    for (const at of beatTimes(shot, chain)) {
      if (at <= localT && at > latest) {
        latest = at;
      }
    }
  }
  return localT - latest;
};

/**
 * A blow is a gesture with a wind-up: written in a chain (`idle>punch@0.9`), the figure draws back by itself over
 * BLOW_WIND before the second written, drives through in BLOW_DRIVE, and the blow lands at that second. Each blow
 * names the gesture it winds up through.
 */
export const BLOWS: Record<string, string> = { punch: "wind", smash: "brandish" };
export const BLOW_WIND = 0.36;
export const BLOW_DRIVE = 0.085;

/** The blows a figure throws in a shot: which, when each lands, and when the next gesture of its chain is struck (if any). */
export const blowTimes = (shot: Shot, subject: Subject): { gesture: string; at: number; next: number | null }[] => {
  const poses = poseChain(subject);
  const at = beatTimes(shot, poses);
  return poses.flatMap((beat, i) => (i > 0 && beat.name in BLOWS ? [{ gesture: beat.name, at: at[i] ?? 0, next: at[i + 1] ?? null }] : []));
};

export const actAt = (shot: Shot, subject: Subject, localT: number): Act => {
  const rest: PoseSpec = { lead: REST, rear: REST };
  const poses = poseChain(subject);
  const poseAt = beatTimes(shot, poses);
  const first = POSES[subject.pose] ?? rest;
  const still = shot.fx.includes("freeze");
  // strike the pose: start a third of the way there, swing through and overshoot
  const strike = still ? 1 : easeOutBack(clamp((localT - 0.06) / 0.42));
  // ...unless a thing is in the hand: it was there before the cut, and must not jump up from the hip
  // (a bow slung on the back is in no hand)
  const holding = (subject.moves ?? []).some((move) => {
    const thing = propOfMove(move.verb)?.thing;
    return !move.verb.startsWith("takes-") && thing !== undefined && !slungOn(subject.flags, thing);
  });
  // ...and so must a gesture carried over from the shot before, written `raise@0`
  const carried = poses[0]?.at === 0;
  const struck = subject.pose === "idle" || holding || carried;
  // a gesture held from the cut is caught nearly struck and settles into it: swung up from rest, its first
  // frame would be the in-between (arms flung out in a T on the way to a raise)
  const caught = 0.85 + 0.15 * strike;
  let pose = struck ? first : mixPose(rest, first, caught);
  let poseName = subject.pose;
  // where the hands are coming from, for hands placed in depth (body.ts): they travel, they do not jump
  let from: string | undefined = struck || still ? undefined : "idle";
  let blend = struck || still ? 1 : caught;
  // a slap is a move, not a pose: wind up, then the arm whips across and the body follows
  let sinceStrike = subject.pose === "strike" && poses.length === 1 ? localT : -1;
  for (const [i, beat] of poses.entries()) {
    const at = poseAt[i] ?? 0;
    const next = POSES[beat.name];
    if (i === 0 || !next || still) {
      continue;
    }
    const windName = BLOWS[beat.name];
    if (windName) {
      // a blow: drawn back, then driven through, landing at its second
      const s = localT - at;
      const wind = POSES[windName] ?? next;
      if (s >= 0) {
        pose = next;
        from = undefined;
        blend = 1;
        poseName = beat.name;
      } else if (s >= -BLOW_DRIVE) {
        const k = clamp((s + BLOW_DRIVE) / BLOW_DRIVE) ** 1.3;
        pose = mixPose(wind, next, k);
        from = windName;
        blend = k;
        poseName = beat.name;
      } else if (s >= -BLOW_WIND) {
        const k = smooth(clamp((s + BLOW_WIND) / (BLOW_WIND - BLOW_DRIVE - 0.05)));
        pose = mixPose(pose, wind, k);
        if (poseName !== windName) {
          from = poseName;
          blend = k;
        }
        poseName = windName;
      }
      continue;
    }
    const k = easeOutBack(clamp((localT - at + 0.1) / 0.4));
    pose = mixPose(pose, next, k);
    if (localT >= at - 0.1) {
      from = poseName;
      blend = k;
      poseName = beat.name;
    }
    if (beat.name === "strike") {
      sinceStrike = localT - at;
    }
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
  const travel = from !== undefined && from !== poseName && Math.abs(blend - 1) > 0.001 ? { from, blend } : {};
  const exprs = exprChain(subject);
  const exprAt = beatTimes(shot, exprs);
  let spec = EXPRESSIONS[subject.expr] ?? (EXPRESSIONS.neutral as ExprSpec);
  for (const [i, beat] of exprs.entries()) {
    const next = EXPRESSIONS[beat.name];
    if (i > 0 && next && !still) {
      spec = mixExpr(spec, next, smooth(clamp((localT - (exprAt[i] ?? 0) + 0.08) / 0.22)));
    }
  }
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
      poseName,
      ...travel,
    };
  }
  return { spec, pose, settle, poseName, ...travel };
};

/** A placement with its acting applied at this instant. */
export const actPlace = (place: Placement, act: Act): Placement => ({
  ...place,
  y: place.y + act.settle * place.u,
  pose: act.pose,
});
