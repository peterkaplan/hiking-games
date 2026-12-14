import { bodyMode } from "../render/body-mode";
import { modelled } from "../render/body3d/index";
import { handSizeOf } from "../render/body3d/pose";
import { buildOf as lookBuildOf, LOOK_TABLE, type Look } from "../render/looks";
import { styleNow } from "../render/style";
import { footprintOf } from "./blocking";
import { type Body, type Grip, type HandGoal, PITCH_PIVOT, perspAt, pitched, type Reaching, restOf, toView, type V3, type View, yawed } from "./body";
import { W } from "./layout";
import { type Build, type Skeleton, type SkeletonOpts, skeleton } from "./rig";
import { lungeBeatsOf, moveSharesAt, SHOVE_OFF, type Staged, shoveHeldOf } from "./stage";
import type { Episode, Shot } from "./types";
import { smooth } from "./util";

/**
 * HANDS LAND ON PEOPLE. In the world staging (the cel finish's 3D sets) a gesture aimed at someone else puts the hand
 * on them, wherever the two stand and however the lens sees them: a collar grab closes its fist on the other's collar
 * and keeps it there while they struggle; a guard's grab closes on the arm of the man he holds; a push lays both palms
 * on the chest; a point aims its finger at the face (and, thrown with a lunge, puts the fingertip on the forehead).
 *
 * How: every figure is drawn flat at its own depth (render/final.ts), from its skeleton (engine/rig.ts, body.ts). The
 * point a hand should reach is found on the other figure's own posed body, carried to the frame and its depth, then
 * back into the reaching figure's body space, and the arm is solved onto it there (body.ts solve2: shoulder, elbow
 * and wrist, the elbow bent down and out toward a pole, never straightened past its length nor folded into the
 * trunk). The drawn hand reaches past the wrist (a fist's knuckles, a palm, a fingertip), so the wrist is put short of
 * the point by that much along the hand. A target a little out of reach leans the trunk in at the hips; one further
 * still is reached for with the arm all but straight, and the hand stops short.
 *
 * The hand travels in and out with the gesture (body.ts `travel`): it goes on the other body when the gesture is
 * struck and comes off when the next one is. Whoever is taken by the collar is pulled toward the hand (the trunk tips
 * in, the head jolts), and the hand stays on as they are thrown about.
 *
 * Only the world staging calls this (camera.ts shotWorldOf): the printed finishes and the page never pose a hand here.
 */

const HEAD_R = 0.1;

/** The drawn body sits this far from the head in the rig (render/character.ts BODY_SHIFT): the arms and hands with it. */
const BODY_SHIFT: [number, number] = [0.05, 0];
/** The drawn hand's length against its size (render/figure.ts HAND_SCALE, the cel finish). */
const HAND_SCALE = 1.35;

/** What reach.ts needs of a figure seen through the world lens (camera.ts FigureIn3d). */
export type SeenFigure = { index: number; place: Staged; depth: number; angle: number; pivot: { x: number; y: number } };

type Pt = { x: number; y: number };

/** A figure as it is drawn: its skeleton, and the transforms that put its rig on the frame. */
type Drawn = {
  f: SeenFigure;
  place: Staged;
  look: Look | undefined;
  build: Build;
  opts: SkeletonOpts;
  sk: Skeleton;
  view: View;
  facing: number;
  /** a `small` or `short` look is drawn smaller about its feet */
  small: number;
};

const lookOf = (episode: Episode, id: string): Look | undefined => LOOK_TABLE[episode.cast[id]?.look ?? ""];

const drawnOf = (episode: Episode, f: SeenFigure, place: Staged = f.place): Drawn | null => {
  const look = lookOf(episode, place.subject.id);
  const build = look ? lookBuildOf(look, place.subject.flags) : null;
  if (!build) {
    return null;
  }
  // as render/character.ts drawCharacter asks for it
  const back = Boolean(place.away) || place.subject.flags.includes("fg");
  const opts: SkeletonOpts = { turn: place.turn, back, modelled: bodyMode() === "3d" && look !== undefined && modelled(look) };
  const sk = skeleton({ ...place, turn: 1 }, build, opts);
  if (!sk.view) {
    return null;
  }
  const extras = look?.extras ?? [];
  const small = extras.includes("small") ? 0.78 : extras.includes("short") ? 0.9 : 1;
  return { f, place, look, build, opts, sk, view: sk.view, facing: (place.turn < 0 ? -1 : 1) * (place.squash ?? 1), small };
};

const resolve = (d: Drawn, place: Staged): Skeleton => skeleton({ ...place, turn: 1 }, d.build, d.opts);

// ---------------------------------------------------------------- the frame and the body

/** A rig point (head radii, x the way it faces, y down) where the frame has it; `body` for the arms, hands and trunk. */
const rigToFrame = (d: Drawn, r: Pt, body = true): Pt => {
  let x = r.x + (body ? BODY_SHIFT[0] : 0);
  let y = r.y + (body ? BODY_SHIFT[1] : 0);
  const c = Math.cos(d.sk.lean);
  const s = Math.sin(d.sk.lean);
  [x, y] = [x * c - y * s, x * s + y * c];
  if (d.small !== 1) {
    const floor = d.sk.build.floorY;
    [x, y] = [x * d.small, (y - floor) * d.small + floor];
  }
  const p = d.place;
  const x0 = p.x + p.u * d.facing * x;
  const y0 = p.y + d.sk.drop * p.u + p.u * y;
  const ca = Math.cos(d.f.angle);
  const sa = Math.sin(d.f.angle);
  const dx = x0 - d.f.pivot.x;
  const dy = y0 - d.f.pivot.y;
  return { x: d.f.pivot.x + dx * ca - dy * sa, y: d.f.pivot.y + dx * sa + dy * ca };
};

/** The frame point back on the rig. */
const frameToRig = (d: Drawn, q: Pt, body = true): Pt => {
  const ca = Math.cos(-d.f.angle);
  const sa = Math.sin(-d.f.angle);
  const dx = q.x - d.f.pivot.x;
  const dy = q.y - d.f.pivot.y;
  const x0 = d.f.pivot.x + dx * ca - dy * sa;
  const y0 = d.f.pivot.y + dx * sa + dy * ca;
  const p = d.place;
  let x = (x0 - p.x) / (p.u * d.facing);
  let y = (y0 - p.y - d.sk.drop * p.u) / p.u;
  if (d.small !== 1) {
    const floor = d.sk.build.floorY;
    [x, y] = [x / d.small, (y - floor) / d.small + floor];
  }
  const c = Math.cos(-d.sk.lean);
  const s = Math.sin(-d.sk.lean);
  [x, y] = [x * c - y * s, x * s + y * c];
  return { x: x - (body ? BODY_SHIFT[0] : 0), y: y - (body ? BODY_SHIFT[1] : 0) };
};

/** A body-space point (body.ts) on the rig, and how far toward the lens it stands of the figure's own plane (head radii). */
const bodyToRig = (v: View, p: V3): Pt & { z: number } => {
  const q = toView(p, [0, 0, 0], v);
  const k = perspAt(q[2], v);
  return { x: q[0] * k, y: -q[1] * k, z: q[2] };
};

/** A rig point at `z` head radii toward the lens, back in body space: body.ts toView undone. */
const rigToBody = (v: View, r: Pt, z: number): V3 => {
  const k = perspAt(z, v);
  const o: V3 = [r.x / k, -r.y / k, z];
  let m: V3 = o;
  if (v.pitch !== 0) {
    const q = pitched([o[0], o[1] + PITCH_PIVOT, o[2]], -v.pitch);
    m = [q[0], q[1] - PITCH_PIVOT, q[2]];
  }
  if (v.back) {
    m = [m[0], m[1], -m[2]];
  }
  return yawed(m, -v.yaw);
};

/** Where on the frame a point of a drawn figure's body is, and how far from the lens (m). */
export type Spot = Pt & { depth: number };

const seeBody = (d: Drawn, p: V3, body = true): Spot => {
  const r = bodyToRig(d.view, p);
  return { ...rigToFrame(d, r, body), depth: d.f.depth - r.z * HEAD_R };
};

/** A frame point at a depth, in a drawn figure's body space. */
const intoBody = (d: Drawn, s: Spot): V3 => {
  const r = frameToRig(d, s);
  return rigToBody(d.view, r, (d.f.depth - s.depth) / HEAD_R);
};

// ---------------------------------------------------------------- points on a posed body

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unitOf = (a: V3): V3 => mul(a, 1 / Math.max(1e-9, len(a)));
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** A point of the standing chest where the posed chest has it (body.ts solveBody's chestAt, rebuilt from the Body). */
const chestOf = (body: Body, p: V3): V3 => {
  const waist = add(body.hips, pitched(sub(body.rest.waist, body.rest.hips), body.pelvis));
  return add(waist, pitched(sub(p, body.rest.waist), body.chest));
};

/** How far the front of the clothed trunk stands out of its middle at the chest, head radii. */
const frontOf = (d: Drawn) => footprintOf(d.look).frontU / HEAD_R;

/** The places on a body a hand goes to. Each is on the side `s` (-1, 1: the body's own sides) toward the one reaching. */
type Mark = "collar" | "shoulder" | "arm" | "forearm" | "chest" | "face" | "brow" | "cheek" | "lips";

const markOn = (d: Drawn, mark: Mark, s: number): { at: V3; body: boolean } | null => {
  const body = d.sk.body;
  if (!body) {
    return null;
  }
  const b = d.build;
  const rest = restOf(b);
  const front = frontOf(d);
  const head = body.head;
  // the face looks the way the chest does: a point on it in body space, from the head's centre
  const onFace = (x: number, y: number, z: number): V3 => add(head, pitched([x, y, z], body.chest + body.nod));
  switch (mark) {
    case "collar":
      // the front of the coat at the root of the neck, a little to the near side: where a fist takes hold of it
      return { at: chestOf(body, [s * 0.42, -(b.shoulderY + 0.35), front * 0.78]), body: true };
    case "shoulder":
      return { at: add(chestOf(body, rest.socket(s)), [0, 0.25, 0.25]), body: true };
    case "arm": {
      // the upper arm a third of the way down, on its outer side
      const i = s < 0 ? 0 : 1;
      const a = body.arms[i];
      const root = body.shoulders[i] as V3;
      const mid = a ? a.mid : add(root, [s * 0.3, -b.upperArm, 0]);
      const on = mix(root, mid, 0.36);
      return { at: add(on, [s * b.armW * 0.55, 0, b.armW * 0.3]), body: true };
    }
    case "forearm": {
      // the forearm a little below the elbow, on its outer side
      const i = s < 0 ? 0 : 1;
      const a = body.arms[i];
      const root = body.shoulders[i] as V3;
      const mid = a ? a.mid : add(root, [s * 0.3, -b.upperArm, 0]);
      const end = a ? a.end : add(mid, [s * 0.1, -b.foreArm, 0.15]);
      const on = mix(mid, end, 0.4);
      return { at: add(on, [s * b.armW * 0.5, 0, b.armW * 0.3]), body: true };
    }
    case "chest":
      return { at: chestOf(body, [s * 0.45, -(b.shoulderY + 1.35), front]), body: true };
    case "face":
      return { at: onFace(0, -0.1, 1.0), body: false };
    case "brow":
      return { at: onFace(0, 0.45, 0.95), body: false };
    case "cheek":
      return { at: onFace(s * 0.72, -0.55, 0.75), body: false };
    case "lips":
      return { at: onFace(0, -0.78, 1.05), body: false };
    default:
      return null;
  }
};

/** How far to one side of someone a hand reaching for an arm must be, in metres, to take the arm on that side whatever their twist. */
const ARM_SIDE = 0.08;

/** A mark on the other figure, on its side nearest the one reaching (or the other side, if that one is `taken`), where the frame has it. */
const spotOn = (them: Drawn, mark: Mark, from: Spot, scale: number, taken = 0): (Spot & { s: number }) | null => {
  const seen: (Spot & { s: number; d: number })[] = [];
  for (const s of [-1, 1]) {
    const m = s === taken ? null : markOn(them, mark, s);
    if (!m) {
      continue;
    }
    const at = seeBody(them, m.at, m.body);
    seen.push({ ...at, s, d: Math.hypot((at.x - from.x) * scale, (at.y - from.y) * scale, at.depth - from.depth) });
  }
  const [a, b] = seen;
  if (!a) {
    return null;
  }
  const pick = (c: Spot & { s: number; d: number }): Spot & { s: number } => ({ x: c.x, y: c.y, depth: c.depth, s: c.s });
  if (!b) {
    return pick(a);
  }
  // (in the cel finish an arm is taken on the side of them the hand comes from, as the frame has it: someone held from
  // behind and twisting in the grip is nearly as near by either arm, and the hand would swap across the chest each twist)
  const mid = (a.x + b.x) / 2;
  if (mark === "arm" && styleNow() === "cel" && Math.abs(from.x - mid) * scale > ARM_SIDE) {
    return pick((a.x - mid) * (from.x - mid) > 0 ? a : b);
  }
  return pick(b.d < a.d ? b : a);
};

// ---------------------------------------------------------------- what each gesture does with whom

/**
 * A gesture aimed at someone: which hands (1 the lead, -1 the other), where on them, what the hand does, how far past
 * the wrist the part that touches is (in the hand's length), and whether it touches or stops short.
 */
type Aim = { side: number; mark: Mark; grip: Grip; tip: number; aim?: "along" | "up"; short?: number; same?: boolean };
type Beat = { aims: Aim[]; pull?: number };

const BEATS: Record<string, Beat> = {
  // a fist closed on the front of the collar, pulling the other in
  collar: { aims: [{ side: 1, mark: "collar", grip: "fist", tip: 0.36 }], pull: 1 },
  // a hand closed round the other's upper arm
  grab: { aims: [{ side: 1, mark: "arm", grip: "grip", tip: 0.4 }], pull: 0.35 },
  // both palms flat on the chest, fingers up
  push: {
    aims: [
      { side: 1, mark: "chest", grip: "flat", tip: 0.42, aim: "up" },
      { side: -1, mark: "chest", grip: "flat", tip: 0.42, aim: "up" },
    ],
  },
  // a finger at the face: stopped short of it, or (with a lunge) its tip on the brow
  // (the drawn pointing finger ends 0.7 of the hand's length past the wrist: measured on the drawn picture)
  point: { aims: [{ side: 1, mark: "face", grip: "point", tip: 0.7, aim: "along", short: 3.4 }] },
  // an open hand held out to them, up at their face from the floor, the arm near straight: it never lands
  reach: { aims: [{ side: 1, mark: "face", grip: "open", tip: 0.5, aim: "along", short: 2 }] },
};

/**
 * In the cel finish a guard takes a man by the arm with both hands, one round the upper arm and the other round the
 * forearm of the same arm below the elbow: the arm is pinned, not touched.
 */
const BEATS_CEL: Record<string, Beat> = {
  grab: {
    aims: [
      { side: 1, mark: "arm", grip: "grip", tip: 0.4 },
      { side: -1, mark: "forearm", grip: "grip", tip: 0.4, same: true },
    ],
    pull: 0.35,
  },
};
const beatFor = (gesture: string): Beat | undefined => (styleNow() === "cel" ? (BEATS_CEL[gesture] ?? BEATS[gesture]) : BEATS[gesture]);

/**
 * A finger stopping short of someone stays this far from the middle of their face (of their head's radius in the
 * frame), and (someone far behind, small in the frame) this far of the pointer's own head radius: a finger stopped a
 * head short of a small far figure still reads, at the pointer's size, as a touch.
 */
const POINT_CLEAR = 2.2;
const POINT_CLEAR_OWN = 2;
/**
 * A finger held that far back is on a bent arm (shorter than this of the arm's span), and in the cel finish its elbow
 * goes out to the side, a little down and back (body space): the upper arm and its sleeve stand out past the shoulder
 * and its plate, and the forearm comes forward from the elbow, where an elbow dropped under a raised hand put the
 * forearm behind the shoulder and the hand seemed to come out of the pauldron.
 */
const POINT_BENT = 0.72;
const POINT_BENT_POLE = [1, -0.45, -0.35] as const;

/** A point thrown with a lunge puts the fingertip on the brow; a reach stops short. */
const touchesWith = (p: Staged, gesture: string) =>
  gesture !== "reach" && (gesture !== "point" || (p.subject.moves ?? []).some((m) => m.verb === "lunge"));

/** How far a figure is into a gesture: 1 while it is made, rising as it is struck and falling as the next one is. */
const weightOf = (p: Staged, gesture: string) => {
  if (p.gesture === gesture) {
    return p.gestureFrom !== undefined && p.blend !== undefined ? clamp(p.blend) : 1;
  }
  if (p.gestureFrom === gesture && p.blend !== undefined) {
    return 1 - clamp(p.blend);
  }
  return 0;
};

/** The gestures the script writes for a figure (its chain), not the ones the staging adds (a hand that talks). */
const writtenOf = (p: Staged) => [p.subject.pose, p.subject.pose2 ?? "", ...(p.subject.poses ?? []).map((b) => b.name)];

/**
 * The gesture of the two (the one made now, or the one the hands are leaving) that reaches for someone. (In the cel
 * finish a hand that only talks, the free hand lifted on the words (stage.ts liveArms), is not aimed at anyone: a hand
 * goes to the other's face only when the script writes it.)
 */
const beatOf = (p: Staged): string | null => {
  for (const g of [p.gesture, p.gestureFrom]) {
    if (g && BEATS[g] && !(styleNow() === "cel" && g === "reach" && !writtenOf(p).includes(g))) {
      return g;
    }
  }
  return null;
};

/** The elbow's pole for a hand sent out in front (body space): down, out to its own side, a little back. */
const poleFor = (side: number, high: boolean): V3 => {
  if (high && styleNow() === "cel") {
    // (in the cel finish a hand sent up at a face drops its elbow below the line to it, so the bend reads in the
    // picture: an elbow swung out to the side bends toward or away from the lens, and the arm looks a straight stick)
    return [side * 0.35, -1, -0.15];
  }
  return high ? [side * 0.75, -0.8, -0.45] : [side * 0.5, -1, -0.35];
};

/** How far the trunk may lean in after a reach, radians at the hips: to someone standing, and down to someone low. */
const BEND_STEPS: Lean[] = [0, 0.1, 0.2, 0.3, 0.42].map((bend) => ({ bend, crouch: 0 }));
/** ...and to someone low, bowing and then bending the knees as well. */
const BEND_LOW: Lean[] = [
  { bend: 0, crouch: 0 },
  { bend: 0.2, crouch: 0 },
  { bend: 0.4, crouch: 0.2 },
  { bend: 0.55, crouch: 0.6 },
  { bend: 0.65, crouch: 1.1 },
  { bend: 0.7, crouch: 1.6 },
  { bend: 0.75, crouch: 2.2 },
];
/**
 * ...but a shove at someone low is a blow, not a hand held out to them: the trunk bows at the hips over a straight
 * arm, the knees give only as far as it takes, and one arm goes: two sent down at one huddled figure cross.
 */
const BEND_SHOVE: Lean[] = [
  { bend: 0, crouch: 0 },
  { bend: 0.2, crouch: 0 },
  { bend: 0.4, crouch: 0.1 },
  { bend: 0.55, crouch: 0.25 },
  { bend: 0.65, crouch: 0.45 },
  { bend: 0.72, crouch: 0.7 },
  { bend: 0.78, crouch: 1 },
  // (and down onto them, the knees well bent, rather than land the blow at the very end of a straight arm)
  { bend: 0.8, crouch: 1.4 },
  { bend: 0.82, crouch: 1.8 },
];
/** How far out an arm going for someone is let reach, of its length, as its gesture comes in: at the start, and landed. */
const OUT_FAR = 0.5;
const OUT_NEAR = 1;
/**
 * ...and, thrown with a lunge, while the body still winds back for it: drawn back past the shoulder and down by the
 * ribs, cocked (of its length; and dropped this far of its length), not held out ahead of the body.
 */
const OUT_COCKED = -0.12;
const COCK_DROP = 0.3;
/** A wrist this near its goal (head radii) has arrived. */
const ARRIVED = 0.12;
/** A second hand this far short of someone low (head radii) braces on its own knee instead. */
const BRACE_MISS = 1;
/** A finger thrown at a face that cannot reach it (they have pulled back) points at it instead. */
const FINGER_MISS = 0.45;
/** A pull on the collar tips the one held this far in toward the hand, and jolts the head. */
const PULL_BEND = 0.16;
const PULL_NOD = 0.1;

/** A held figure that struggles twists its chest this far either way (radians), this many times a second. */
const STRUGGLE_TWIST = 0.25;
const STRUGGLE_RATE = 3.5;
/**
 * Someone held by the arms (a guard's `grab`, the cel finish) has them pinned at the sides and a little behind (head
 * radii out, behind), the elbows back; fighting it, the shoulders drive the arms forward and back against the grips
 * this far (head radii) and the trunk heaves forward at the hips this far (radians), twice to each twist.
 */
const PIN_OUT = 0.45;
const PIN_BACK = 0.55;
const PIN_DRIVE = 0.4;
const PIN_HEAVE = 0.14;

/** A hand going for someone while the feet still carry the body in is already this far into its gesture: out on a bent arm. */
const ON_THE_WAY = 0.15;
/** How much of a shove's hands are still on: 1 until the blow has landed and been followed through (stage.ts
 * shoveHeldOf), then 0. */
const blowOff = (shot: Shot, p: Staged, localT: number) => {
  const lunge = moveSharesAt(shot, p, localT).find((m) => m.verb === "lunge");
  return lunge ? 1 - clamp((lunge.s - shoveHeldOf(shot, p.subject)) / SHOVE_OFF) : 1;
};

/** How far a figure's lunge has carried it in, 0 to 1 (1 if it is not lunging this shot): it draws back, then drives
 * in (stage.ts lungeBeatsOf), its feet landing at the end of the drive. */
const lungeIn = (shot: Shot, p: Staged, localT: number) => {
  const lunge = moveSharesAt(shot, p, localT).find((m) => m.verb === "lunge");
  if (!lunge) {
    return 1;
  }
  const { wind, drive } = lungeBeatsOf(shot, p.subject);
  return clamp((lunge.s - wind) / drive) ** 1.5;
};

/** The hand reached for, and where it ended up: for the staging check. */
export type Landing = {
  index: number;
  other: number;
  gesture: string;
  side: number;
  mark: Mark;
  /** 0 to 1: how far into the gesture */
  weight: number;
  touches: boolean;
  /** where the touching part of the drawn hand is, and where it should be (frame px, and depth m); the wrist (px) */
  hand: Spot;
  goal: Spot;
  wrist: Pt;
  /** px per metre at the reaching figure, to read a miss in metres */
  scale: number;
  /** the reaching arm's angle at the elbow, in the body (degrees; 180 straight), when the body places it in depth */
  elbow?: number;
};

/** A hand laid on someone lands on an arm bent no straighter than this at the elbow, where the trunk can lean in for it (degrees). */
const ELBOW_WANT = 140;

/** The angle at the elbow of the arm placed in depth whose hand is nearest `hand` (body space; degrees, 180 is straight). */
const elbowOf = (sk: Skeleton, hand: V3): number | undefined => {
  let arm: { root: V3; mid: V3; end: V3 } | null = null;
  for (const one of sk.body?.arms ?? []) {
    if (one && (!arm || len(sub(one.end, hand)) < len(sub(arm.end, hand)))) {
      arm = one;
    }
  }
  if (!arm) {
    return undefined;
  }
  const a = sub(arm.root, arm.mid);
  const b = sub(arm.end, arm.mid);
  const c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.max(1e-9, len(a) * len(b));
  return (Math.acos(clamp(c, -1, 1)) * 180) / Math.PI;
};

const landings = new WeakMap<Shot, Map<number, Landing[]>>();

/** The landings of the last solve of a shot's instant (cleared each solve), by time. */
export const landingsOf = (shot: Shot, localT: number): Landing[] => landings.get(shot)?.get(Math.round(localT * 1000)) ?? [];

/** How the trunk goes after a reach: the bow at the hips (radians) and the knees bent (head radii the hips go down). */
type Lean = { bend: number; crouch: number };

/**
 * `lunges`: the hand is thrown with a lunge (it is cocked while the body winds back, and goes out with the drive);
 * `off`: a shove's hand coming off after the blow (its weight falling, not rising).
 */
type Job = { me: Drawn; them: Drawn; gesture: string; beat: Beat; weight: number; lunges?: boolean; off?: boolean };
/** A shove's arm, as its hand comes off, falls to hang this way from the shoulder (body space), this long (of its reach). */
const HANG: V3 = [0.12, -1, 0.1];
const HANG_LONG = 0.95;
/** ...and its hand turns from flat on them to hang as a hand at rest does (body.ts atRest). */
const HANG_AIM = 1.5;

/** The arrived pose of a figure (its hands where the gesture puts them, not on the way), with these hands and lean. */
const arrived = (place: Staged, gesture: string, reaching: Reaching): Staged => ({ ...place, gesture, gestureFrom: undefined, blend: undefined, reaching });

/** The drawn tip of a hand on the rig: past the wrist along where the hand points, by `tip` of its length. */
const tipOf = (sk: Skeleton, d: Drawn, side: number, tip: number): Pt => {
  const arm = side > 0 ? sk.right : sk.left;
  const ang = arm.aim ?? Math.atan2(arm.hand.y - arm.elbow.y, arm.hand.x - arm.elbow.x);
  const k = handSizeOf(Boolean(d.look?.male)) * HAND_SCALE * tip;
  return { x: arm.hand.x + Math.cos(ang) * k, y: arm.hand.y + Math.sin(ang) * k };
};

/** The elbow folded into the trunk: the pole is swung out wider. */
const elbowInside = (sk: Skeleton, side: number) => {
  const body = sk.body;
  const hand = body?.arms[side < 0 ? 0 : 1];
  if (!(body && hand)) {
    return false;
  }
  const local = sub(hand.mid, body.hips);
  const b = sk.build;
  return Math.abs(local[0]) < b.shoulderW * 0.72 && local[2] < 0.9 && local[2] > -0.9 && -hand.mid[1] > b.shoulderY && -hand.mid[1] < b.hipY;
};

/**
 * One figure's hands onto another, solved: for each hand the wrist's place in body space that puts the drawn hand's
 * touching part on the mark, and the lean that brings it within reach.
 */
const solveJob = (job: Job, pulled: Reaching | undefined): { reaching: Reaching; landed: Landing[] } => {
  const { me, them, gesture, beat } = job;
  const hands: HandGoal[] = [];
  const landed: Landing[] = [];
  const u = me.place.u;
  const scale = HEAD_R / Math.max(1, u);
  const male = Boolean(me.look?.male);
  const handLen = handSizeOf(male) * HAND_SCALE;
  let trunk: Lean = { bend: 0, crouch: 0 };
  const withLean = (l: Lean, hs: HandGoal[]): Reaching => ({
    hands: hs,
    bend: Math.max(trunk.bend, l.bend),
    crouch: Math.max(trunk.crouch, l.crouch),
    ...(pulled?.nod ? { nod: pulled.nod } : {}),
  });
  let taken = 0;
  let lastSide = 0;
  for (const a of beat.aims) {
    let touches = touchesWith(me.place, gesture);
    const shoulderRig = (a.side > 0 ? me.sk.right : me.sk.left).shoulder;
    const from = { ...rigToFrame(me, shoulderRig), depth: me.f.depth };
    // someone low (sat or fallen on the floor) is pushed at the shoulders, the palms down on them
    const chestAt = spotOn(them, "chest", from, scale);
    const low = chestAt !== null && frameToRig(me, chestAt).y > me.build.hipY - 0.6;
    if (hands.length > 0 && low && gesture === "push") {
      // someone low is shoved with one straight arm on the near shoulder: two hands sent down at one huddled figure
      // only cross at the wrists, and a hand braced on the knee is a stoop, not a shove. The other arm swings back
      // past the hip, as an arm does when the weight goes into the one thrown out
      const hip = resolve(me, arrived(me.place, gesture, withLean(trunk, hands))).body?.legs[a.side < 0 ? 0 : 1]?.root;
      if (hip) {
        hands.push({ gesture, side: a.side, hand: add(hip, [a.side * 0.55, 0.5, -1.1]), pole: [a.side * 0.6, -0.4, 0.8], grip: "flat", aim: 1.9 });
      }
      continue;
    }
    const markOf = (t: boolean): Mark => (a.mark === "face" && t ? "brow" : a.mark === "chest" && low ? "shoulder" : a.mark);
    let mark = markOf(touches);
    // (a second hand on the same arm as the first: that arm, not the other one)
    let goal = spotOn(them, mark, from, scale, a.same ? -lastSide : taken);
    if (!goal) {
      continue;
    }
    const span = me.build.upperArm + me.build.foreArm;
    const solveFor = (t: boolean, at: Spot) => {
      const goalRig = frameToRig(me, at);
      let z = (me.f.depth - at.depth) / HEAD_R;
      let aimAngle: number | undefined;
      let wristRig: Pt = goalRig;
      let tip = a.tip;
      let bent = false;
      if (!t) {
        // a finger pointed at someone stops short of them: the hand out along the line from the shoulder, the finger
        // aimed. (Someone near the lens is pointed at across the frame, as a drawn point reads, not straight down it.)
        z *= 0.35;
        const s0 = me.sk.body?.shoulders[a.side < 0 ? 0 : 1];
        const target = rigToBody(me.view, goalRig, z);
        if (s0) {
          const line = sub(target, s0);
          const dist = len(line);
          // (out along the line, the arm near straight; someone close is jabbed at from a bent arm, short of them)
          const reachTip = handLen * tip;
          let out = Math.min(span * 0.92, Math.max(dist - (a.short ?? 3) - reachTip, Math.min(span * 0.78, dist - reachTip - 1.2), span * 0.4));
          let wrist = add(s0, mul(line, out / Math.max(0.01, dist)));
          // (in the cel finish, the drawn fingertip stays clear of the other's drawn head by half its width or more,
          // however small they are in the frame: a finger beside a far face reads as a touch)
          for (let k = 0; k < 4 && styleNow() === "cel"; k += 1) {
            const rr = bodyToRig(me.view, wrist);
            const ang = Math.atan2(goalRig.y - rr.y, goalRig.x - rr.x);
            const tipAt = rigToFrame(me, { x: rr.x + Math.cos(ang) * reachTip, y: rr.y + Math.sin(ang) * reachTip });
            const off = Math.hypot(tipAt.x - at.x, tipAt.y - at.y);
            const want = Math.max(them.place.u * POINT_CLEAR, me.place.u * POINT_CLEAR_OWN);
            if (off >= want || out <= span * 0.3) {
              break;
            }
            out = Math.max(span * 0.3, out - (want - off) / Math.max(1, u));
            wrist = add(s0, mul(line, out / Math.max(0.01, dist)));
          }
          const r = bodyToRig(me.view, wrist);
          wristRig = { x: r.x, y: r.y };
          z = r.z;
          aimAngle = Math.atan2(goalRig.y - r.y, goalRig.x - r.x);
          tip = 0;
          bent = styleNow() === "cel" && out < span * POINT_BENT;
        }
      } else if (a.aim === "up") {
        // a palm laid flat on someone: fingers up and a little forward on a chest, forward and down on a shoulder below
        aimAngle = low ? 0.75 : -Math.PI / 2 + 0.45;
      } else {
        // a fist or a grip goes on the way the arm reaches, from the shoulder: held so, the knuckles land where they
        // aim and do not flip with the forearm as the one held is thrown about
        aimAngle = Math.atan2(goalRig.y - shoulderRig.y, goalRig.x - shoulderRig.x);
      }
      const goalFor = (w: Pt, pole: V3): HandGoal => ({
        gesture,
        side: a.side,
        hand: rigToBody(me.view, w, z),
        pole,
        grip: a.grip,
        ...(aimAngle === undefined ? {} : { aim: aimAngle }),
      });
      let pole: V3 = bent ? [a.side * POINT_BENT_POLE[0], POINT_BENT_POLE[1], POINT_BENT_POLE[2]] : poleFor(a.side, goalRig.y < me.build.shoulderY + 0.5);
      // the wrist short of the mark by the hand's reach past it, along the way the drawn hand points
      const k = tip > 0 && aimAngle !== undefined ? handLen * tip : 0;
      const w: Pt = { x: wristRig.x - Math.cos(aimAngle ?? 0) * k, y: wristRig.y - Math.sin(aimAngle ?? 0) * k };
      const tryLean = (lean: Lean) => {
        let sk = resolve(me, arrived(me.place, gesture, withLean(lean, [...hands, goalFor(w, pole)])));
        if (elbowInside(sk, a.side)) {
          // the elbow folded into the trunk: the pole is swung out wider
          pole = [a.side * 1.2, -0.55, -0.45];
          sk = resolve(me, arrived(me.place, gesture, withLean(lean, [...hands, goalFor(w, pole)])));
        }
        const arm = a.side > 0 ? sk.right : sk.left;
        return { goal: goalFor(w, pole), lean, sk, miss: Math.hypot(arm.hand.x - w.x, arm.hand.y - w.y) };
      };
      // (a finger thrown at a face with a lunge leans in after it as the face pulls back, so the fingertip stays on the
      // brow; a second hand goes where the trunk has already gone for the first)
      const leans =
        hands.length > 0 || !t ? [trunk] : low ? (gesture === "push" ? BEND_SHOVE : BEND_LOW) : gesture === "point" ? BEND_STEPS.slice(0, 4) : BEND_STEPS;
      // the least lean that gets there: tried with none, then the most, then halved between; failing that the one
      // that got nearest (a lean that gets no nearer is not taken: a hand reaching up is not helped by bowing)
      const tried: ReturnType<typeof tryLean>[] = [];
      const attempt = (i: number) => {
        const r = tryLean(leans[i] ?? trunk);
        tried.push(r);
        return r;
      };
      let best = attempt(0);
      if (best.miss >= ARRIVED && leans.length > 1) {
        let lo = 0;
        let hi = leans.length - 1;
        const far = attempt(hi);
        if (far.miss < ARRIVED) {
          best = far;
          while (hi - lo > 1) {
            const mid = Math.floor((lo + hi) / 2);
            const r = attempt(mid);
            if (r.miss < ARRIVED) {
              hi = mid;
              best = r;
            } else {
              lo = mid;
            }
          }
        } else {
          best = tried.reduce((b, r) => (r.miss < b.miss - 0.05 ? r : b));
        }
      }
      // ...but in the cel finish a hand does not land on the end of a straight arm, a stick held out: while the elbow
      // is straighter than a hand laid on someone bends it, the trunk goes on in a step further, if the hand still gets there
      if (styleNow() === "cel" && best.miss < ARRIVED && leans.length > 1) {
        let at = leans.indexOf(best.lean);
        let bent = elbowOf(best.sk, best.goal.hand) ?? 0;
        while (at >= 0 && at + 1 < leans.length && bent > ELBOW_WANT) {
          const r = attempt(at + 1);
          const e = elbowOf(r.sk, r.goal.hand) ?? bent;
          if (r.miss >= ARRIVED || e >= bent) {
            break;
          }
          best = r;
          bent = e;
          at += 1;
        }
      }
      return { ...best, tip };
    };
    let chosen = solveFor(touches, goal);
    if (chosen && touches && gesture === "point" && chosen.miss > FINGER_MISS) {
      // the fingertip cannot reach the brow: it points at the face, at arm's length
      touches = false;
      mark = markOf(false);
      goal = spotOn(them, mark, from, scale) ?? goal;
      chosen = solveFor(false, goal);
    }
    if (!chosen) {
      continue;
    }
    if (touches && job.weight < 1) {
      // still going for them: the trunk is only part way into its lean (Reaching.bend is scaled by the weight), so a
      // hand sent to the mark itself would hang off a straight arm short of it, a stick held out. The arm goes out
      // bent along the line to its mark instead, and straightens as the gesture lands
      const lean = { bend: chosen.lean.bend * job.weight, crouch: chosen.lean.crouch * job.weight };
      const sh = resolve(me, arrived(me.place, gesture, withLean(lean, [...hands, chosen.goal]))).body?.shoulders[a.side < 0 ? 0 : 1];
      const line = sh ? sub(chosen.goal.hand, sh) : null;
      const dist = line ? len(line) : 0;
      const cocked = job.lunges === true && styleNow() === "cel";
      const out = cocked ? OUT_COCKED : OUT_FAR;
      const most = span * (out + (OUT_NEAR - out) * job.weight ** 2);
      if (job.off && sh && line && dist > 1e-6) {
        // a shove's hand coming off them: the arm falls from the shoulder, long, to hang at the side (it is not drawn
        // back bent with the palm up and out, a hand held out to present something)
        const k = smooth(1 - job.weight);
        const hang = unitOf([a.side * HANG[0], HANG[1], HANG[2]]);
        const dir = unitOf(add(mul(line, (1 - k) / dist), mul(hang, k)));
        const hand = add(sh, mul(dir, dist + (span * HANG_LONG - dist) * k));
        const aim = (chosen.goal.aim ?? HANG_AIM) + (HANG_AIM - (chosen.goal.aim ?? HANG_AIM)) * k;
        chosen = { ...chosen, goal: { ...chosen.goal, hand, aim } };
      } else if (sh && line && dist > most) {
        const hand = add(sh, mul(line, most / Math.max(1e-6, dist)));
        const goal2 = { ...chosen.goal, hand: cocked ? add(hand, [0, -span * COCK_DROP * (1 - job.weight) ** 2, 0]) : hand };
        chosen = { ...chosen, goal: goal2 };
      }
    }
    if (hands.length > 0 && low && chosen.miss > BRACE_MISS) {
      // the second hand cannot reach someone low as well: it braces on its own knee while the first one shoves
      const knee = resolve(me, arrived(me.place, gesture, withLean(trunk, hands))).body?.legs[a.side < 0 ? 0 : 1]?.mid;
      if (knee) {
        hands.push({ gesture, side: a.side, hand: add(knee, [a.side * 0.15, 0.35, 0.45]), pole: [a.side * 0.9, 0, -0.6], grip: "flat", aim: 1.2 });
      }
      continue;
    }
    taken = beat.aims.length > 1 ? goal.s : 0;
    lastSide = goal.s;
    hands.push(chosen.goal);
    trunk = { bend: Math.max(trunk.bend, chosen.lean.bend), crouch: Math.max(trunk.crouch, chosen.lean.crouch) };
    const touch = tipOf(chosen.sk, me, a.side, touches ? chosen.tip : a.tip);
    const held = a.side > 0 ? chosen.sk.right : chosen.sk.left;
    landed.push({
      index: me.f.index,
      other: them.f.index,
      gesture,
      side: a.side,
      mark,
      weight: job.weight,
      touches,
      hand: { ...rigToFrame(me, touch), depth: goal.depth },
      goal,
      wrist: rigToFrame(me, held.hand),
      scale: 1 / scale,
      ...(elbowOf(chosen.sk, chosen.goal.hand) === undefined ? {} : { elbow: elbowOf(chosen.sk, chosen.goal.hand) }),
    });
  }
  return {
    reaching: { hands, ...(trunk.bend > 0 ? { bend: trunk.bend * job.weight } : {}), ...(trunk.crouch > 0 ? { crouch: trunk.crouch * job.weight } : {}) },
    landed,
  };
};

/** The gesture a hand going for a thing on the floor is made with (its other arm hangs as the reach's does). */
export const PICK_GESTURE = "reach";

/** A hand sent down for a thing on the floor (camera.ts picksOf): whose, where the thing is, and how far into the reach. */
export type FloorPick = { index: number; at: Spot; weight: number };

/** The trunk bows this far at the hips (radians) for a thing on the floor: tried in turn until the hand gets there. */
const PICK_LEANS = [0, 0.2, 0.4, 0.55, 0.7, 0.85, 1.05];
/**
 * ...and on to these, in the cel finish: on the knees the trunk stops at about 55 degrees and the hips sit back
 * toward the heels (body.ts KNEEL_TRUNK_MOST); on the feet the trunk stops at PICK_STAND_TRUNK and the rest of the
 * bow bends the knees, PICK_STAND_KNEES head radii lower per radian.
 */
const PICK_LEANS_DEEP = [1.2, 1.32, 1.45];
const PICK_STAND_TRUNK = 0.9;
const PICK_STAND_KNEES = 7;
/** ...and the chest turned on the hips toward it, tried in this order (radians, the cel finish). */
const PICK_TWISTS = [0, 0.35, -0.35, 0.7, -0.7];

/**
 * The lead hand sent to a point on the floor and closed on what lies there: the wrist short of it along the arm, the
 * elbow down and out, the trunk bowed at the hips no further than it takes.
 */
const solvePick = (me: Drawn, at: Spot, weight: number): Reaching => {
  const side = 1;
  const gesture = PICK_GESTURE;
  const shoulderRig = me.sk.right.shoulder;
  const goalRig = frameToRig(me, at);
  const z = (me.f.depth - at.depth) / HEAD_R;
  const aim = Math.atan2(goalRig.y - shoulderRig.y, goalRig.x - shoulderRig.x);
  const k = handSizeOf(Boolean(me.look?.male)) * HAND_SCALE * 0.4;
  const w: Pt = { x: goalRig.x - Math.cos(aim) * k, y: goalRig.y - Math.sin(aim) * k };
  const goal: HandGoal = { gesture, side, hand: rigToBody(me.view, w, z), pole: poleFor(side, false), grip: "grip", aim };
  let best = { bend: 0, twist: 0, miss: Number.POSITIVE_INFINITY, sk: me.sk };
  // (in the cel finish a thing lying off to one side, toward the lens or away, is bowed to with the chest turned toward
  // it, so the hand goes down onto it, not into the air beside it)
  const twists = styleNow() === "cel" ? PICK_TWISTS : [0];
  const cel = styleNow() === "cel";
  const standing = cel && !me.place.subject.flags.some((f) => f === "kneeling" || f === "seiza" || f === "floor" || f === "seat" || f === "kerb");
  const bodyOf = (bend: number) =>
    standing && bend > PICK_STAND_TRUNK ? { bend: PICK_STAND_TRUNK, crouch: (bend - PICK_STAND_TRUNK) * PICK_STAND_KNEES } : { bend };
  for (const twist of twists) {
    for (const bend of cel ? [...PICK_LEANS, ...PICK_LEANS_DEEP] : PICK_LEANS) {
      const sk = resolve(me, arrived(me.place, gesture, { hands: [goal], ...bodyOf(bend), ...(twist === 0 ? {} : { twist }) }));
      const miss = Math.hypot(sk.right.hand.x - w.x, sk.right.hand.y - w.y);
      if (miss < best.miss - 0.05) {
        best = { bend, twist, miss, sk };
      }
      if (miss < ARRIVED) {
        break;
      }
    }
    if (best.miss < ARRIVED) {
      break;
    }
  }
  // the other hand, bowed over, steadies the trunk on its own thigh rather than hanging back off the shoulder
  const leg = best.bend > 0.3 ? best.sk.body?.legs[0] : undefined;
  const hands: HandGoal[] = [goal];
  if (leg) {
    const thigh = mix(leg.root, leg.mid, 0.6);
    hands.push({ gesture, side: -side, hand: add(thigh, [-side * 0.3, 0.5, 0.25]), pole: [-side * 0.9, 0, -0.6], grip: "flat", aim: 1.2 });
  }
  const posed = bodyOf(best.bend);
  return {
    hands,
    ...(posed.bend > 0 ? { bend: posed.bend * weight } : {}),
    ...(posed.crouch ? { crouch: posed.crouch * weight } : {}),
    ...(best.twist === 0 ? {} : { twist: best.twist * weight }),
  };
};

/**
 * A blow thrown at something that has no body to put a hand on (a slime: camera.ts blowsOf): whose fist, the gesture
 * it is thrown with, the point it lands on as the frame has it, how far the trunk has gone down to it (0 to 1), and
 * the chest turned on the hips (wound back, then driven through).
 */
export type Blow = { index: number; gesture: string; at: Spot; weight: number; twist: number };

/** How the trunk goes down to something low to hit it: a bow and bent knees together, tried in turn. */
const BLOW_LEANS: Lean[] = [
  { bend: 0.2, crouch: 0.4 },
  { bend: 0.4, crouch: 0.9 },
  { bend: 0.6, crouch: 1.4 },
  { bend: 0.8, crouch: 1.9 },
  { bend: 0.95, crouch: 2.4 },
  { bend: 1.05, crouch: 3 },
];

/** The lead fist sent onto a point, the knuckles on it and the wrist short of it along the arm, the trunk down no further than it takes. */
const solveBlow = (me: Drawn, blow: Blow): Reaching => {
  const side = 1;
  const shoulderRig = me.sk.right.shoulder;
  const goalRig = frameToRig(me, blow.at);
  const z = (me.f.depth - blow.at.depth) / HEAD_R;
  const aim = Math.atan2(goalRig.y - shoulderRig.y, goalRig.x - shoulderRig.x);
  const k = handSizeOf(Boolean(me.look?.male)) * HAND_SCALE * 0.36;
  const w: Pt = { x: goalRig.x - Math.cos(aim) * k, y: goalRig.y - Math.sin(aim) * k };
  const goal: HandGoal = { gesture: blow.gesture, side, hand: rigToBody(me.view, w, z), pole: poleFor(side, false), grip: "fist", aim };
  let best = { lean: BLOW_LEANS[0] as Lean, miss: Number.POSITIVE_INFINITY };
  for (const lean of BLOW_LEANS) {
    const sk = resolve(me, arrived(me.place, blow.gesture, { hands: [goal], bend: lean.bend, crouch: lean.crouch }));
    const miss = Math.hypot(sk.right.hand.x - w.x, sk.right.hand.y - w.y);
    if (miss < best.miss - 0.05) {
      best = { lean, miss };
    }
    if (miss < ARRIVED) {
      break;
    }
  }
  return { hands: [goal], bend: best.lean.bend * blow.weight, crouch: best.lean.crouch * blow.weight, twist: blow.twist };
};

/** What decides a figure's pose and where the lens has it, as a key (all of its place but the script's own subject). */
const keyOf = (f: SeenFigure) =>
  `${f.index}:${f.depth.toFixed(4)}:${f.angle.toFixed(5)}:${f.pivot.x.toFixed(2)},${f.pivot.y.toFixed(2)}:${JSON.stringify(f.place, (k, v) => (k === "subject" ? undefined : typeof v === "number" ? Math.round(v * 1e4) / 1e4 : v))}`;

const MEMO_MOST = 400;
const memos = new WeakMap<Shot, Map<string, ReturnType<typeof solveJob>>>();
const solvedOf = (shot: Shot) => {
  let m = memos.get(shot);
  if (!m) {
    m = new Map();
    memos.set(shot, m);
  }
  return m;
};

/** A finger driven onto the brow snaps the head back this far (radians, chin up), over this long, easing back over this long (s). */
const POKE_SNAP = 0.32;
const POKE_RISE = 0.05;
const POKE_EASE = 0.3;

/** Seconds since a point thrown with a lunge landed (its drive done), or null before it has. */
const pokedFor = (shot: Shot, p: Staged, localT: number): number | null => {
  const lunge = moveSharesAt(shot, p, localT).find((m) => m.verb === "lunge");
  if (!lunge) {
    return null;
  }
  const { wind, drive } = lungeBeatsOf(shot, p.subject);
  const since = lunge.s - wind - drive;
  return since >= 0 ? since : null;
};

/** Someone taken by the collar starts for the fist this far into its hold (its weight), and has it at the end. */
const CLUTCH_FROM = 0.55;
/** ...the second hand this far up the forearm from the wrist (times the knuckles' distance from the wrist). */
const CLUTCH_UP = 2;
/** ...and the two wrenched this far across the forearm either way as they struggle (of the same). */
const CLUTCH_WRENCH = 0.5;

/** Both arms of someone held by them pinned at the sides, `k` of the way from hanging, and the heave of their fight. */
const pinnedArms = (episode: Episode, shot: Shot, f: SeenFigure, localT: number, gesture: string, k: number) => {
  const drawn = drawnOf(episode, f);
  const body = drawn?.sk.body;
  if (!(drawn && body)) {
    return null;
  }
  const span = drawn.build.upperArm + drawn.build.foreArm;
  const fights = moveSharesAt(shot, f.place, localT).find((m) => m.verb === "struggle" && m.s >= 0);
  const phase = fights ? fights.s * STRUGGLE_RATE * Math.PI * 2 : 0;
  const hands: HandGoal[] = [];
  for (const side of [-1, 1]) {
    const sh = body.shoulders[side < 0 ? 0 : 1];
    if (!sh) {
      continue;
    }
    // (as the chest twists one way the arm on that side is driven forward against its grip, the other back)
    const drive = fights ? Math.sin(phase) * side * PIN_DRIVE : 0;
    const hang: V3 = add(sh, [side * 0.3, -span * 0.95, 0.2]);
    const pin: V3 = add(sh, [side * PIN_OUT, -span * 0.86, -PIN_BACK + drive]);
    hands.push({ gesture, side, hand: add(hang, mul(sub(pin, hang), k)), pole: [side * 0.55, -0.25, -1], grip: "fist" });
  }
  const heave = fights ? PIN_HEAVE * k * (0.5 + 0.5 * Math.sin(phase * 2)) : 0;
  return { hands, heave };
};

/** Both hands sent from where they hang to two points on the frame (the lead to the first), `k` of the way. */
const clutch = (them: Drawn, gesture: string, spots: [Spot, Spot], k: number): HandGoal[] => {
  const hands: HandGoal[] = [];
  const span = them.build.upperArm + them.build.foreArm;
  for (const [i, at] of spots.entries()) {
    const side = i === 0 ? 1 : -1;
    const sh = them.sk.body?.shoulders[side < 0 ? 0 : 1];
    const shoulderRig = (side > 0 ? them.sk.right : them.sk.left).shoulder;
    if (!sh) {
      continue;
    }
    const goalRig = frameToRig(them, at);
    const aim = Math.atan2(goalRig.y - shoulderRig.y, goalRig.x - shoulderRig.x);
    // (the palm closes over the spot: the wrist stands short of it along the arm)
    const short = handSizeOf(Boolean(them.look?.male)) * HAND_SCALE * 0.4;
    const w: Pt = { x: goalRig.x - Math.cos(aim) * short, y: goalRig.y - Math.sin(aim) * short };
    const target = rigToBody(them.view, w, (them.f.depth - at.depth) / HEAD_R);
    const hang: V3 = add(sh, [side * 0.3, -span * 0.95, 0.2]);
    const hand = add(hang, mul(sub(target, hang), k));
    hands.push({ gesture, side, hand, pole: poleFor(side, false), grip: "grip", aim });
  }
  return hands;
};

/** A man shutting doors on himself (camera.ts inTheGap): whose hands, and the leaves' meeting edges as the frame has them. */
export type LeafPush = { index: number; edges: [Spot, Spot] };

/**
 * Both hands of someone in the gap of doors being shut sent onto the leaves' meeting edges, the palm flat on each,
 * each hand to the edge on its own side of the frame.
 */
/**
 * How far the fingers of a hand flat on a leaf lean out from straight up (of the rise); in the cel finish they point
 * out along the leaf, a little up, the heel of the hand pressing, so the hand reads as shoving the door, not a wave.
 */
const PUSH_FINGERS_OUT = 0.3;
const PUSH_FINGERS_OUT_CEL = 2.2;

const pushHands = (me: Drawn, gesture: string, edges: [Spot, Spot]): HandGoal[] => {
  const shoulders = [1, -1].map((side) => ({ side, x: rigToFrame(me, (side > 0 ? me.sk.right : me.sk.left).shoulder).x }));
  shoulders.sort((a, b) => a.x - b.x);
  const sorted = [...edges].sort((a, b) => a.x - b.x);
  const hands: HandGoal[] = [];
  for (const [i, { side }] of shoulders.entries()) {
    const at = sorted[i];
    if (!at) {
      continue;
    }
    const shoulderRig = (side > 0 ? me.sk.right : me.sk.left).shoulder;
    const goalRig = frameToRig(me, at);
    const along = Math.atan2(goalRig.y - shoulderRig.y, goalRig.x - shoulderRig.x);
    // (the heel of the hand on the edge, the wrist short of it along the arm; the palm flat on the leaf, fingers up)
    const short = handSizeOf(Boolean(me.look?.male)) * HAND_SCALE * 0.4;
    const w: Pt = { x: goalRig.x - Math.cos(along) * short, y: goalRig.y - Math.sin(along) * short };
    const aim = Math.atan2(-1, (styleNow() === "cel" ? PUSH_FINGERS_OUT_CEL : PUSH_FINGERS_OUT) * Math.sign(goalRig.x - shoulderRig.x));
    hands.push({ gesture, side, hand: rigToBody(me.view, w, (me.f.depth - at.depth) / HEAD_R), pole: [side * 0.6, -1, -0.5], grip: "flat", aim });
  }
  return hands;
};

/**
 * Put the hands of everyone in the shot who reaches for someone on them, at this instant (`figures` as camera.ts
 * shotWorldOf has stood them; `partner` the blocking's, by index). Sets each place's `reaching`. (`pushes`: someone
 * shutting doors on himself, his hands on their edges.)
 */
export const reachHands = (
  episode: Episode,
  shot: Shot,
  figures: SeenFigure[],
  partner: number[],
  localT: number,
  picks: FloorPick[] = [],
  pushes: LeafPush[] = [],
  blows: Blow[] = []
) => {
  const byIndex = new Map(figures.map((f) => [f.index, f]));
  for (const blow of blows) {
    const f = byIndex.get(blow.index);
    const me = f ? drawnOf(episode, f) : null;
    if (!(f && me)) {
      continue;
    }
    const key = `blow:${blow.gesture}:${blow.weight.toFixed(3)}:${blow.twist.toFixed(3)}:${blow.at.x.toFixed(1)},${blow.at.y.toFixed(1)},${blow.at.depth.toFixed(3)}:${keyOf(f)}`;
    const memo = solvedOf(shot);
    let solved = memo.get(key);
    if (!solved) {
      solved = { reaching: solveBlow(me, blow), landed: [] };
      if (memo.size > MEMO_MOST) {
        memo.clear();
      }
      memo.set(key, solved);
    }
    f.place = { ...f.place, reaching: solved.reaching };
  }
  for (const push of pushes) {
    const f = byIndex.get(push.index);
    const me = f ? drawnOf(episode, f) : null;
    if (!(f && me)) {
      continue;
    }
    // (the same hands whatever gesture is struck: from the cut they are on the leaves until the leaves meet)
    const gestures = new Set([f.place.gesture ?? f.place.subject.pose, ...(f.place.gestureFrom ? [f.place.gestureFrom] : [])]);
    f.place = { ...f.place, reaching: { hands: [...gestures].flatMap((g) => pushHands(me, g, push.edges)) } };
  }
  for (const pick of picks) {
    const f = byIndex.get(pick.index);
    const me = f ? drawnOf(episode, f) : null;
    if (!(f && me)) {
      continue;
    }
    const key = `pick:${pick.weight.toFixed(4)}:${pick.at.x.toFixed(1)},${pick.at.y.toFixed(1)},${pick.at.depth.toFixed(3)}:${keyOf(f)}`;
    const memo = solvedOf(shot);
    let solved = memo.get(key);
    if (!solved) {
      solved = { reaching: solvePick(me, pick.at, pick.weight), landed: [] };
      memo.set(key, solved);
    }
    f.place = { ...f.place, reaching: solved.reaching };
  }
  const jobs: { me: SeenFigure; them: SeenFigure; gesture: string; beat: Beat; weight: number; lunges: boolean; off: boolean }[] = [];
  for (const f of figures) {
    const p = f.place;
    if (p.hidden || p.subject.flags.includes("fg") || p.subject.flags.includes("silhouette")) {
      continue;
    }
    const gesture = beatOf(p);
    const beat = gesture ? beatFor(gesture) : undefined;
    if (!(gesture && beat)) {
      continue;
    }
    // a finger points at whoever the shot is seen past, if anyone, else at whoever the figure plays to
    const past = gesture === "point" ? figures.find((g) => g !== f && g.place.subject.flags.includes("fg") && !g.place.hidden) : undefined;
    const them = past ?? byIndex.get(partner[f.index] ?? -1);
    if (!them || them.place.hidden) {
      continue;
    }
    // a hand thrown with a lunge lands as the body does: it goes out on a bent arm while the feet carry it in, and
    // is on them only once the drive has landed (never a long straight arm reaching across the gap ahead of the body)
    // (and a shove's hands come off once the blow has landed: the one who threw it straightens and steps back)
    const made = weightOf(p, gesture);
    const weight = made > 0 ? Math.min(made, Math.max(ON_THE_WAY, lungeIn(shot, p, localT)), gesture === "push" ? blowOff(shot, p, localT) : 1) : 0;
    if (weight <= 0) {
      continue;
    }
    const off = gesture === "push" && styleNow() === "cel" && weight < 1 && blowOff(shot, p, localT) < 1;
    jobs.push({ me: f, them, gesture, beat, weight, lunges: (p.subject.moves ?? []).some((m) => m.verb === "lunge"), off });
  }
  const out: Landing[] = [];
  if (jobs.length > 0) {
    // whoever is pulled leans to the hand first, so the hand goes where they have gone
    const pulls = new Map<number, Reaching>();
    for (const j of jobs) {
      const k = (j.beat.pull ?? 0) * j.weight;
      if (k <= 0) {
        continue;
      }
      const was = pulls.get(j.them.index) ?? { hands: [] };
      // (only a pull from in front tips the trunk: from the side a held arm is enough)
      const ahead = Math.abs(j.them.place.turn) > 0.3 && Math.sign(j.me.place.x - j.them.place.x) === Math.sign(j.them.place.turn);
      pulls.set(j.them.index, { hands: [], bend: (was.bend ?? 0) + (ahead ? PULL_BEND * k : 0), nod: (was.nod ?? 0) + PULL_NOD * k });
    }
    // (in the cel finish) a finger driven onto the brow snaps the head back: chin up as it lands, then easing back
    for (const j of jobs) {
      if (!(j.gesture === "point" && j.lunges && styleNow() === "cel")) {
        continue;
      }
      const since = pokedFor(shot, j.me.place, localT);
      if (since === null) {
        continue;
      }
      const snap = since < POKE_RISE ? since / POKE_RISE : Math.exp(-(since - POKE_RISE) / POKE_EASE);
      const was = pulls.get(j.them.index) ?? { hands: [] };
      pulls.set(j.them.index, { ...was, nod: (was.nod ?? 0) - POKE_SNAP * snap });
    }
    // ...and someone held who fights it twists in the grip, the chest wrenched to and fro on the hips (3 to 4 a second)
    for (const j of jobs) {
      const fights = moveSharesAt(shot, j.them.place, localT).find((m) => m.verb === "struggle" && m.s >= 0);
      if (fights && !pulls.has(j.them.index)) {
        pulls.set(j.them.index, { hands: [] });
      }
      const r = pulls.get(j.them.index);
      if (fights && r) {
        pulls.set(j.them.index, { ...r, twist: STRUGGLE_TWIST * Math.sin(fights.s * STRUGGLE_RATE * Math.PI * 2) * Math.min(1, j.weight * 2) });
      }
    }
    // (in the cel finish) someone held by the arms has them pinned, and fights the grips through the shoulders
    for (const j of jobs) {
      if (!(j.gesture === "grab" && styleNow() === "cel")) {
        continue;
      }
      const r = pulls.get(j.them.index) ?? { hands: [] };
      const own = j.them.place.gesture ?? j.them.place.subject.pose;
      if (r.hands.length > 0 || !(own === "idle" || own === "") || j.them.place.gestureFrom !== undefined) {
        continue;
      }
      const weight = Math.max(...jobs.filter((x) => x.gesture === "grab" && x.them === j.them).map((x) => x.weight));
      const pinned = pinnedArms(episode, shot, j.them, localT, own, smooth(clamp(weight)));
      if (pinned) {
        pulls.set(j.them.index, { ...r, hands: pinned.hands, bend: (r.bend ?? 0) + pinned.heave });
      }
    }
    for (const [i, r] of pulls) {
      const f = byIndex.get(i);
      if (f) {
        f.place = { ...f.place, reaching: r };
      }
    }
    for (const j of jobs) {
      // (a shot's figures are staged 12 times a second and drawn 30: the same pair at the same places is solved once)
      const key = `${j.gesture}:${j.weight.toFixed(4)}:${j.lunges ? "l" : ""}${j.off ? "o" : ""}:${keyOf(j.me)}:${keyOf(j.them)}`;
      const memo = solvedOf(shot);
      let solved = memo.get(key);
      if (!solved) {
        const me = drawnOf(episode, j.me);
        const them = drawnOf(episode, j.them);
        if (!(me && them)) {
          continue;
        }
        solved = solveJob({ me, them, gesture: j.gesture, beat: j.beat, weight: j.weight, lunges: j.lunges, off: j.off }, j.me.place.reaching);
        if (memo.size > MEMO_MOST) {
          memo.clear();
        }
        memo.set(key, solved);
      }
      const own = j.me.place.reaching;
      j.me.place = {
        ...j.me.place,
        reaching: {
          hands: [...(own?.hands ?? []), ...solved.reaching.hands],
          bend: (own?.bend ?? 0) + (solved.reaching.bend ?? 0),
          crouch: (own?.crouch ?? 0) + (solved.reaching.crouch ?? 0),
          ...(own?.nod ? { nod: own.nod } : {}),
          ...(own?.twist ? { twist: own.twist } : {}),
        },
      };
      out.push(...solved.landed);
    }
    // (in the cel finish) someone taken by the collar goes for the fist that holds them, both hands up to the wrist
    // and the forearm, wrenching at it as they struggle; whoever has a gesture of their own keeps it
    for (const l of out) {
      const them = byIndex.get(l.other);
      if (!(them && l.gesture === "collar" && l.touches && styleNow() === "cel" && l.weight > CLUTCH_FROM)) {
        continue;
      }
      const own = them.place.gesture ?? them.place.subject.pose;
      if (!(own === "idle" || own === "") || them.place.gestureFrom !== undefined) {
        continue;
      }
      const drawn = drawnOf(episode, them);
      if (!drawn) {
        continue;
      }
      const k = smooth((l.weight - CLUTCH_FROM) / (1 - CLUTCH_FROM));
      const reach = Math.hypot(l.wrist.x - l.hand.x, l.wrist.y - l.hand.y);
      const along = { x: (l.wrist.x - l.hand.x) / Math.max(1e-6, reach), y: (l.wrist.y - l.hand.y) / Math.max(1e-6, reach) };
      const fights = moveSharesAt(shot, them.place, localT).find((m) => m.verb === "struggle" && m.s >= 0);
      const wrench = fights ? Math.sin(fights.s * STRUGGLE_RATE * Math.PI * 2) * CLUTCH_WRENCH * reach : 0;
      const at = (up: number, w: number): Spot => ({ x: l.wrist.x + along.x * reach * up - along.y * w, y: l.wrist.y + along.y * reach * up + along.x * w, depth: l.goal.depth });
      // (the lead hand on the wrist wrenches at it; the other holds on round the forearm)
      const hands = clutch(drawn, own, [at(0.3, wrench), at(CLUTCH_UP, wrench * 0.25)], k);
      const was = them.place.reaching;
      them.place = { ...them.place, reaching: { ...(was ?? {}), hands: [...(was?.hands ?? []), ...hands] } };
    }
  }
  let byT = landings.get(shot);
  if (!byT) {
    byT = new Map();
    landings.set(shot, byT);
  }
  byT.set(Math.round(localT * 1000), out);
};

/** For tools: the frame is 1080 wide. */
export const FRAME_W = W;
