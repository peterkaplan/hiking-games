import { type Act, actAt, mixPose, sinceChange, turnTime } from "./acting";
import { type Camera, cameraAt, EYE_OVER_HORIZON, focusOf, H, type Placement, placeSubjects, W } from "./layout";
import { mouthAt } from "./parse";
import { REACH } from "./body";
import { styleNow } from "../render/style";
import { type Build, type Skeleton, skeleton } from "./rig";
import type { Shot, Subject } from "./types";
import { clamp, easeOutBack, easeOutCubic, easeOutExpo, fxTime, lerp, noise, smooth, TAU } from "./util";
import { type ArmPose, MOVES_ON_TURN, POSES, type PoseSpec, PROPS, propOfMove, slungOn } from "./vocab";

/**
 * Staging in time. `placeSubjects` says where everyone stands; this says where
 * they are at one instant of the shot: walking in, lunging, recoiling, turning
 * round, talking with a hand, handing something over. Both renderers draw from
 * `stageAt`, so the wireframe moves the way the final does.
 */

export type Staged = Placement & {
  act: Act;
  /** speed across the screen in px a second, signed: smears and speed lines read it */
  vx: number;
  /** seconds since its last change of face or gesture or the start of its last move; cloth swings from it */
  kick: number;
  /** out of the frame, or not yet in it */
  hidden: boolean;
  /** back to the lens */
  away: boolean;
  /**
   * how far below where its spot on the floor puts it the figure is drawn, px at its size (a hop or a bob is negative,
   * a crouch's settle positive): a world camera (engine/camera.ts) stands the figure on the floor and adds this
   */
  drop: number;
  /** tipped over backwards off its feet, about the hips, in radians (a figure knocked flat: `floored`); 0 upright */
  roll?: number;
};

type Motion = {
  /** px */
  dx: number;
  dy: number;
  /** radians, toward facing */
  lean: number;
  tilt: number;
  /** drawn bigger or smaller where it stands */
  grow: number;
  /** nearer or further on the floor: size, height in the frame and distance from the centre line together */
  depth: number;
  /** 1 as placed, -1 turned round, between while turning */
  flip: number;
  stride: number | null;
  /** a walk or a run, while the legs are going */
  gait: "walk" | "run" | null;
  hidden: boolean;
  away: boolean;
  /** has turned round since the shot began */
  turned: boolean;
  /** when its latest move began */
  began: number;
  /** tipped over backwards about the hips, radians */
  roll?: number;
};

type Doing = {
  shot: Shot;
  place: Placement;
  /** seconds since the move began; negative before it */
  s: number;
  /** episode-local time */
  t: number;
  at: number;
  u: number;
  dir: number;
  fast: boolean;
};

const EDGE = 3.2;

/** A turn of the body is two drawings: the figure narrows, then opens the other way. */
const turnFlip = (p: number) => {
  if (p <= 0) {
    return 1;
  }
  if (p >= 1) {
    return -1;
  }
  const v = Math.cos(Math.PI * p);
  if (Math.abs(v) < 0.3) {
    return v < 0 ? -0.3 : 0.3;
  }
  return v;
};

/** Steps: the body bobs, leans into the walk, and the legs know where they are in the cycle. */
const walk = (m: Motion, travelled: number, d: Doing, bob = 1) => {
  const stride = (travelled / (d.u * (d.fast ? 6.4 : 4.2))) * TAU;
  m.stride = stride;
  m.gait = d.fast ? "run" : "walk";
  m.dy -= Math.abs(Math.sin(stride)) * d.u * (d.fast ? 0.2 : 0.09) * bob;
  m.lean += d.fast ? 0.13 : 0.035;
};

const enter = (side: number) => (m: Motion, d: Doing) => {
  if (d.s < 0) {
    m.hidden = true;
    return;
  }
  const from = side < 0 ? -d.u * EDGE : W + d.u * EDGE;
  const dist = Math.abs(d.place.x - from);
  const dur = clamp(dist / (d.u * (d.fast ? 16 : 7)), 0.35, d.fast ? 0.8 : 1.5);
  const k = d.s >= dur ? 1 : 1 - (1 - d.s / dur) ** 1.7;
  m.dx += (from - d.place.x) * (1 - k);
  if (k < 1) {
    walk(m, dist * k, d);
  }
  if (d.dir === side) {
    // placed facing the edge it came from: it walks in forwards, then turns
    m.flip *= -turnFlip((d.s - dur) / 0.17);
  }
  if (d.s >= dur) {
    m.began = Math.max(m.began, d.at + dur);
  }
};

const exit = (side: number) => (m: Motion, d: Doing) => {
  // (in the cel finish a figure that leaves the other way as the shot opens has turned behind the cut: a body
  // squeezed to a sliver as it turns reads as paper, not as someone turning round)
  const turnedAtCut = styleNow() === "cel" && d.dir !== side && d.at <= 0.3;
  if (turnedAtCut) {
    m.flip *= -1;
  }
  if (d.s < 0) {
    return;
  }
  const to = side < 0 ? -d.u * EDGE : W + d.u * EDGE;
  const dist = Math.abs(to - d.place.x);
  // a run out of frame is quick but still seen: under a second it is only a blur and a gap
  const dur = clamp(dist / (d.u * (d.fast ? 18 : 8)), d.fast ? 0.9 : 0.35, d.fast ? 1.2 : 1.6);
  const p = clamp(d.s / dur);
  // a walk gathers speed; a run is at speed almost at once, or it looks like standing then vanishing
  const k = p ** (d.fast ? 1.1 : 1.6);
  m.dx += (to - d.place.x) * k;
  walk(m, dist * k, d);
  if (d.dir !== side && !turnedAtCut) {
    m.flip *= turnFlip(d.s / 0.17);
  }
  if (p >= 1) {
    m.hidden = true;
  }
};

/** Running into the room or out of it: a figure at constant speed shrinks fast, then slowly. */
const inDepth = (coming: boolean) => (m: Motion, d: Doing) => {
  m.away = !coming;
  const dur = Math.max(0.6, d.shot.duration - d.at);
  const p = clamp(d.s / dur);
  const far = coming ? 1 - p : p;
  m.depth *= 1 / (1 + 1.15 * far);
  if (d.s >= 0 && p < 1) {
    const stride = d.s * TAU * (d.fast || !coming ? 2.6 : 1.5);
    m.stride = stride;
    m.gait = d.fast || !coming ? "run" : "walk";
    m.dy -= Math.abs(Math.sin(stride)) * d.u * 0.14;
  }
};

/** How long a recoil takes to throw the body back, in the cel finish (seconds: six frames at 30 a second). */
const RECOIL_TAKES = 0.2;

const TRAVELS = new Set(["enter-l", "enter-r", "exit-l", "exit-r", "advance", "back", "flee", "approach"]);

/** A walk or a run on the spot: the legs and arms go, the figure stays on its mark (the camera is moving with it). */
const onTheSpot = (kind: "walk" | "run") => (m: Motion, d: Doing) => {
  if ((d.place.subject.moves ?? []).some((move) => TRAVELS.has(move.verb)) || (kind === "walk" && d.fast)) {
    return;
  }
  // a stride a second walking, nearly two running; held still for a panel it is a key pose (rig.ts stillStride)
  m.stride = Math.max(0, d.t) * TAU * (kind === "run" ? 1.7 : 1.0) + 0.6;
  m.gait = kind;
};

const VERBS: Record<string, (m: Motion, d: Doing) => void> = {
  walk: onTheSpot("walk"),
  run: onTheSpot("run"),
  "enter-l": enter(-1),
  "enter-r": enter(1),
  "exit-l": exit(-1),
  "exit-r": exit(1),
  flee: inDepth(false),
  approach: inDepth(true),
  away: (m) => {
    m.away = true;
  },
  lunge: (m, d) => {
    if (d.s < 0) {
      return;
    }
    // anticipation: it draws back before it goes
    const { wind, drive } = lungeBeatsOf(d.shot, d.place.subject);
    if (d.s < wind) {
      const k = smooth(d.s / wind);
      m.dx -= d.dir * d.u * 0.35 * k;
      m.lean -= 0.05 * k;
      return;
    }
    const k = easeOutBack(clamp((d.s - wind) / drive));
    // (in the cel finish, standing in the room, a shove is a blow: the one who throws it follows through, then
    // recovers most of the way back to where it stood; the trunk is thrown in for the drive and comes back up over
    // the feet once they have landed, so two faces a hand apart do not run into each other)
    const cel = styleNow() === "cel";
    const beats = [d.place.subject.pose, d.place.subject.pose2 ?? "", ...(d.place.subject.poses ?? []).map((b) => b.name)];
    const shove = cel && beats.includes("push");
    // (a hand that takes hold to pull, a collar or an arm, has the trunk come back past upright once it has hold:
    // it hauls the other in, it does not go on into their face)
    const hauls = cel && (beats.includes("collar") || beats.includes("grab"));
    const hold = 1 - (shove ? 0.75 : 0.12) * smooth(clamp((d.s - wind - (shove ? drive + 0.19 : 0.3)) / 0.5));
    m.dx += d.dir * d.u * lerp(-0.35, 1.7, k) * hold;
    const settle = cel ? 1 - (hauls ? 1.3 : 0.6) * smooth(clamp((d.s - wind - drive) / (hauls ? 0.12 : 0.2))) : 1;
    m.lean += lerp(-0.05, cel ? (hauls ? 0.08 : 0.13) : 0.17, clamp(k)) * hold * settle;
  },
  recoil: (m, d) => {
    if (d.s < 0) {
      return;
    }
    // (in the cel finish it is thrown back over six frames, eased in and out, not snapped there in two)
    const k = styleNow() === "cel" ? smooth(clamp(d.s / RECOIL_TAKES)) : easeOutExpo(d.s / 0.14);
    const held = 1 - 0.35 * smooth(clamp((d.s - 0.3) / 0.7));
    m.dx -= d.dir * d.u * 1.25 * k * held;
    m.lean -= 0.13 * k * held;
    m.tilt -= 0.09 * k * held;
    m.dy -= d.u * 0.12 * Math.sin(Math.PI * clamp(d.s / 0.2));
  },
  stagger: (m, d) => {
    if (d.s < 0) {
      return;
    }
    m.dx -= d.dir * d.u * 0.9 * easeOutCubic(d.s / 0.3);
    m.lean -= 0.2 * Math.exp(-2.6 * d.s) * Math.cos(9 * d.s);
    m.tilt += 0.12 * Math.exp(-3 * d.s) * Math.sin(10 * d.s);
  },
  advance: (m, d) => {
    const dist = d.u * (d.fast ? 5.5 : 1) * Math.max(0, d.s - 0.12);
    if (dist > 0) {
      m.dx += d.dir * dist;
      walk(m, dist, d);
    }
  },
  back: (m, d) => {
    const dist = d.u * (d.fast ? 4 : 0.8) * Math.max(0, d.s - 0.1);
    if (dist > 0) {
      m.dx -= d.dir * dist;
      walk(m, dist, d, 0.6);
      m.lean -= d.fast ? 0.2 : 0.075;
    }
  },
  loom: (m, d) => {
    const k = easeOutCubic(d.s / 0.35);
    m.dx += d.dir * d.u * 0.45 * k;
    // (in the cel finish the trunk goes over them and the chin comes down to look at them from above: a loom that
    // only steps in reads as standing nearer)
    const over = styleNow() === "cel";
    m.lean += (over ? 0.22 : 0.09) * k;
    if (over) {
      m.tilt += 0.1 * k;
    }
    m.grow *= 1 + 0.07 * k;
  },
  cower: (m, d) => {
    const k = easeOutCubic(d.s / 0.3);
    m.dx -= d.dir * d.u * 0.4 * k;
    m.dy += d.u * 0.3 * k;
    m.lean -= 0.05 * k;
    m.tilt += 0.06 * k;
    m.grow *= 1 - 0.04 * k;
  },
  hop: (m, d) => {
    if (d.s < 0) {
      return;
    }
    const up = 0.24;
    if (d.s < up) {
      m.dy -= d.u * 0.45 * Math.sin((Math.PI * d.s) / up);
    } else {
      m.dy += d.u * 0.07 * Math.exp(-(d.s - up) * 9);
    }
    m.tilt -= 0.05 * Math.exp(-3 * d.s);
  },
  nod: (m, d) => {
    if (d.s >= 0 && d.s < 0.9) {
      m.tilt += 0.11 * Math.abs(Math.sin((Math.PI * d.s) / 0.45));
    }
  },
  turn: (m, d) => {
    m.flip *= turnFlip(d.s / 0.17);
    // someone with their back to the lens turns to face it, and the other way about
    m.turned = d.s >= 0.085 ? !m.turned : m.turned;
  },
  tremble: (m, d) => {
    if (d.s >= 0) {
      m.dx += noise(d.t * 46, 3) * d.u * 0.04;
      m.dy += noise(d.t * 52, 9) * d.u * 0.025;
    }
  },
  struggle: (m, d) => {
    if (d.s >= 0) {
      m.dx += Math.sin(d.s * 11) * d.u * 0.28;
      m.lean += Math.sin(d.s * 11 + 0.6) * 0.07;
      m.tilt += Math.sin(d.s * 13) * 0.07;
    }
  },
  // a leap: gathers itself, springs up and on the way it faces, and is still going up when the shot ends
  leap: (m, d) => {
    if (d.s < -0.14) {
      return;
    }
    if (d.s < 0) {
      const k = smooth((d.s + 0.14) / 0.14);
      m.dy += d.u * 0.9 * k;
      m.lean += 0.22 * k;
      return;
    }
    const k = easeOutCubic(d.s / 0.5);
    m.dy -= d.u * (15 * k + 3 * d.s);
    m.dx += d.dir * d.u * (4.5 * k + 1.2 * d.s);
    m.lean += 0.3;
    m.tilt -= 0.1;
    m.stride = 1.15;
    m.gait = "run";
  },
  // in the air from the cut to the end: hanging at the top of a leap, rising a little and then coming down
  aloft: (m, d) => {
    const p = clamp(d.t / Math.max(0.4, d.shot.duration));
    m.dy -= d.u * (1.9 + 0.8 * Math.sin(Math.PI * Math.min(1, p * 1.15)));
    m.dx += d.dir * d.u * 1.6 * p;
    m.lean += 0.26;
    m.tilt -= 0.08;
    m.stride = 1.15 + 0.5 * p;
    m.gait = "run";
  },
  // thrown: off its feet and away backwards across the frame, turning over as it goes
  flung: (m, d) => {
    if (d.s < 0) {
      return;
    }
    const k = clamp(d.s / 0.6) ** 0.8;
    m.dx -= d.dir * d.u * 24 * k;
    m.dy -= d.u * 5.5 * Math.sin(Math.PI * clamp(d.s / 0.7));
    m.lean -= 0.75 * k;
    m.tilt -= 0.2 * k;
    // (it goes over backwards as it flies: the figure's whole frame turns, engine/camera.ts)
    m.roll = (m.roll ?? 0) + 2.4 * k;
    m.stride = 2.3;
    m.gait = "run";
  },
  // knocked flat: off its feet and over backwards in a short arc, landing on its back with a bounce, the legs kicking once
  floored: (m, d) => {
    if (d.s < 0) {
      return;
    }
    const k = clamp(d.s / FLOORED);
    const over = 1 - (1 - k) ** 2;
    const down = d.s - FLOORED;
    m.dx -= d.dir * d.u * 2 * over;
    m.dy += d.u * (7.7 * k * k - 3.4 * Math.sin(Math.PI * k));
    m.roll = (m.roll ?? 0) + 1.5 * over;
    m.tilt -= 0.2 * over;
    m.stride = 1.5;
    m.gait = "run";
    if (down > 0) {
      const ring = Math.exp(-7 * down);
      m.dy -= d.u * 1.3 * ring * Math.abs(Math.sin(down * 12));
      m.roll -= 0.14 * ring * Math.abs(Math.sin(down * 12));
      m.stride = 0.25 + 1.25 * Math.exp(-4 * down) * Math.abs(Math.cos(down * 9));
    }
  },
  pant: (m, d) => {
    if (d.s >= 0) {
      const breath = Math.sin(d.s * 6.2);
      m.dy += breath * d.u * 0.045;
      m.lean += breath * 0.012;
    }
  },
};

/** How long someone knocked flat (`floored`) takes to hit the ground (s). */
const FLOORED = 0.36;

const startOf = (shot: Shot, verb: string, at: number | undefined) => at ?? (MOVES_ON_TURN.has(verb) ? turnTime(shot) : 0);

const motionAt = (shot: Shot, place: Placement, t: number): Motion => {
  const m: Motion = { dx: 0, dy: 0, lean: 0, tilt: 0, grow: 1, depth: 1, flip: 1, stride: null, gait: null, hidden: false, away: false, turned: false, began: 0 };
  if (place.subject.flags.includes("look-back")) {
    m.away = true;
  }
  const moves = place.subject.moves ?? [];
  const fast = moves.some((move) => move.verb === "run");
  for (const move of moves) {
    const verb = VERBS[move.verb];
    if (!verb) {
      continue;
    }
    const at = startOf(shot, move.verb, move.at);
    if (at <= t) {
      m.began = Math.max(m.began, at);
    }
    verb(m, { shot, place, s: t - at, t, at, u: place.u, dir: place.turn < 0 ? -1 : 1, fast });
  }
  return m;
};

/**
 * A lunge's two beats (seconds): it winds back for `wind`, then drives in over `drive`; a hand thrown with it lands
 * as the drive does (engine/reach.ts, blocking.ts). In the cel finish a shove at someone down on the floor is a short
 * hard blow: barely wound, driven home at once, so the hands are on them inside a tenth of a second of the move and
 * the slide back off them is the reaction, not a stoop over someone first.
 */
export const lungeBeatsOf = (shot: Shot, subject: Subject): { wind: number; drive: number } => {
  if (styleNow() === "cel") {
    const beats = [subject.pose, subject.pose2 ?? "", ...(subject.poses ?? []).map((b) => b.name)];
    const low = shot.subjects.some((s) => s !== subject && s.flags.includes("floor"));
    if (beats.includes("push") && low) {
      return { wind: 0.04, drive: 0.06 };
    }
  }
  return { wind: 0.12, drive: 0.16 };
};

/** One move's own share of where a figure is: how far it carries it across (px at `place.u`, signed screen-right), down, and nearer or further. */
export type MoveShare = { verb: string; dx: number; dy: number; depth: number; grow: number; s: number; fast: boolean };

/**
 * Each of a figure's moves on its own at this instant, as `motionAt` adds them up: what the world staging
 * (engine/blocking.ts) carries over the floor, move by move, and stops at another body.
 */
export const moveSharesAt = (shot: Shot, place: Placement, t: number): MoveShare[] => {
  const moves = place.subject.moves ?? [];
  const fast = moves.some((move) => move.verb === "run");
  const out: MoveShare[] = [];
  for (const move of moves) {
    const verb = VERBS[move.verb];
    if (!verb) {
      continue;
    }
    const at = startOf(shot, move.verb, move.at);
    const m: Motion = { dx: 0, dy: 0, lean: 0, tilt: 0, grow: 1, depth: 1, flip: 1, stride: null, gait: null, hidden: false, away: false, turned: false, began: 0 };
    verb(m, { shot, place, s: t - at, t, at, u: place.u, dir: place.turn < 0 ? -1 : 1, fast });
    out.push({ verb: move.verb, dx: m.dx, dy: m.dy, depth: m.depth, grow: m.grow, s: t - at, fast });
  }
  return out;
};

/** The words a figure is saying at this instant carry into the hands: 0 at rest, 1 on a stressed syllable. */
const gestureAt = (shot: Shot, subject: Subject, t: number) => {
  const line = shot.lines.find((l) => l.kind === "say" && l.speakerId === subject.id && t >= l.start && t < l.end + 0.3);
  if (!line) {
    return 0;
  }
  const into = t - line.start;
  const envelope = smooth(clamp(into / 0.22)) * (1 - smooth(clamp((t - line.end + 0.1) / 0.35)));
  let beat = 0.5 + 0.5 * Math.sin(into * 7);
  if (line.mouth) {
    beat = 0;
    for (let i = 0; i < 6; i += 1) {
      // a hand follows the voice: up fast on the syllable, down slowly after it
      const ago = i * 0.07;
      beat = Math.max(beat, mouthAt(line.mouth, into - ago).open * Math.exp(-ago * 4));
    }
  }
  return envelope * (0.4 + 0.6 * beat);
};

const AT_REST = 0.3;
const STILL_FLAGS = ["fg", "lying", "silhouette"];

const holdsSomething = (subject: Subject) =>
  (subject.moves ?? []).some((move) => {
    const thing = propOfMove(move.verb)?.thing;
    return thing !== undefined && !slungOn(subject.flags, thing);
  });

const swing = (armPose: ArmPose, upper: number, lower = 0): ArmPose => ({
  ...armPose,
  upper: armPose.upper + upper,
  lower: armPose.lower + lower,
});

/** Arms that are doing nothing else swing with a walk, and the leading one talks. */
const liveArms = (shot: Shot, place: Placement, act: Act, m: Motion, t: number): Act => {
  let { pose, poseName } = act;
  if (poseName in REACH) {
    // a hand placed on something (a cheek, a wheel, a face) stays there through the line
    return act;
  }
  const idle = (armPose: ArmPose) => armPose.upper < AT_REST && Math.abs(armPose.lower) < AT_REST;
  if (m.stride !== null && idle(pose.lead) && idle(pose.rear)) {
    const beat = Math.sin(m.stride) * 0.3;
    pose = { ...pose, lead: swing(pose.lead, beat, Math.max(0, beat) * 0.6), rear: swing(pose.rear, -beat, Math.max(0, -beat) * 0.6) };
  }
  const quiet = STILL_FLAGS.some((flag) => place.subject.flags.includes(flag)) || m.away || shot.framing === "ECU";
  if (!quiet && idle(pose.lead) && !holdsSomething(place.subject)) {
    const g = gestureAt(shot, place.subject, t);
    if (g > 0.02) {
      pose = { ...pose, lead: swing(pose.lead, 0.16 * g, 1.15 * g), rear: swing(pose.rear, 0, 0.25 * g), lean: (pose.lean ?? 0) + 0.02 * g };
      poseName = g > 0.3 ? "reach" : poseName;
    }
  }
  return { ...act, pose, poseName };
};

/** A slow breath, about one every three seconds, out of step from one figure to the next. */
const breathOf = (id: string, t: number) => {
  let phase = 0;
  for (const ch of id) {
    phase = (phase * 31 + ch.charCodeAt(0)) % 997;
  }
  return Math.sin(t * Math.PI * 2 * 0.32 + phase);
};

/**
 * A shove's hands stay on this long after they land (its lunge's wind and drive, lungeBeatsOf), then come off over
 * this long (seconds): engine/reach.ts.
 */
export const SHOVE_FOLLOW = 0.14;
export const SHOVE_OFF = 0.3;
/** How long after its lunge begins a shove's hands start to come off. */
export const shoveHeldOf = (shot: Shot, subject: Subject) => {
  const { wind, drive } = lungeBeatsOf(shot, subject);
  return wind + drive + SHOVE_FOLLOW;
};

/**
 * In the cel finish a shove is a blow, not a pose held: once it has landed and been followed through, the arms come
 * back down to the sides (the hands leave the body as reach.ts lets go of it), and the one who threw it stands.
 */
const afterShove = (shot: Shot, place: Placement, act: Act, t: number): Act => {
  const lunge = (place.subject.moves ?? []).find((move) => move.verb === "lunge");
  if (!(lunge && act.poseName === "push" && styleNow() === "cel")) {
    return act;
  }
  const k = smooth(clamp((t - startOf(shot, "lunge", lunge.at) - shoveHeldOf(shot, place.subject)) / SHOVE_OFF));
  const rest = POSES.idle;
  if (k <= 0 || !rest) {
    return act;
  }
  return { ...act, pose: mixPose(act.pose, rest, k), poseName: "idle", from: "push", blend: k };
};

const stageOne = (shot: Shot, place: Placement, t: number): Staged => {
  const m = motionAt(shot, place, t);
  const act = liveArms(shot, place, afterShove(shot, place, actAt(shot, place.subject, t), t), m, t);
  const size = m.grow * m.depth;
  const u = place.u * size;
  // further off, a figure stands higher in the frame and nearer the centre line: one floor, one lens
  const horizon = place.y + place.u * (0.2 + EYE_OVER_HORIZON);
  const x = W / 2 + (place.x - W / 2) * m.depth + m.dx * m.depth;
  const y = horizon - (horizon - place.y) * m.depth + m.dy * m.depth + act.settle * u;
  const spec = m.tilt === 0 ? act.spec : { ...act.spec, tilt: (act.spec.tilt ?? 0) + m.tilt };
  const pose: PoseSpec = { ...act.pose, lean: (act.pose.lean ?? 0) + m.lean };
  return {
    ...place,
    x,
    y,
    u,
    turn: m.flip < 0 ? -place.turn : place.turn,
    squash: Math.abs(m.flip),
    ...(m.stride === null ? {} : { stride: m.stride }),
    ...(m.gait === null ? {} : { gait: m.gait }),
    gesture: act.poseName,
    ...(act.from === undefined || act.blend === undefined ? {} : { gestureFrom: act.from, blend: act.blend }),
    breath: breathOf(place.subject.id, t),
    clock: t,
    pose,
    act: { ...act, spec, pose },
    vx: 0,
    kick: Math.min(sinceChange(shot, place.subject, t), t - m.began),
    hidden: m.hidden,
    away: m.away && !m.turned,
    drop: m.dy * m.depth + act.settle * u,
    ...(m.roll ? { roll: m.roll } : {}),
  };
};

const BASE = new WeakMap<Shot, Placement[]>();

const baseOf = (shot: Shot) => {
  let base = BASE.get(shot);
  if (!base) {
    base = placeSubjects(shot);
    BASE.set(shot, base);
  }
  return base;
};

const STEP = 1 / 12;

/** How far apart two faces are when one holds the other's: a forearm and a hand, in head radii. */
const CRADLE_GAP = 3.1;

/**
 * Hands that hold another's face (`cradle`) need that face: the holder is told
 * where it is, and the two are brought to arm's length, the holder stepping in.
 */
const reachOthers = (staged: Staged[]): Staged[] =>
  staged.map((s) => {
    if (s.hidden) {
      return s;
    }
    const others = staged.filter((o) => o !== s && !o.hidden && !o.subject.flags.includes("fg"));
    const facing = s.turn >= 0 ? 1 : -1;
    if (s.gesture !== "cradle") {
      // a hand that points, reaches or hands something over goes toward the nearest figure it faces
      const ahead = others.filter((o) => (o.x - s.x) * facing > 0).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
      return ahead ? { ...s, other: { x: ((ahead.x - s.x) * facing) / s.u, y: (ahead.y - s.y) / s.u } } : s;
    }
    const other = others.sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
    if (!other) {
      return s;
    }
    const dir = other.x >= s.x ? 1 : -1;
    const x = other.x - dir * CRADLE_GAP * s.u;
    const turn = dir * Math.max(0.6, Math.abs(s.turn));
    return { ...s, x, turn, other: { x: (other.x - x) * dir / s.u, y: (other.y - s.y) / s.u } };
  });

/** Everyone in the shot as they are `localT` seconds into it, in the order `placeSubjects` gives. */
export const stageAt = (shot: Shot, localT: number): Staged[] => {
  const before = reachOthers(baseOf(shot).map((place) => stageOne(shot, place, Math.max(0, localT - STEP))));
  return reachOthers(baseOf(shot).map((place) => stageOne(shot, place, localT))).map((now, i) => {
    const then = before[i] ?? now;
    return { ...now, vx: then.hidden || now.hidden ? 0 : (now.x - then.x) / STEP };
  });
};

/**
 * Where a caption should think each figure is: where the figure has got to by
 * the end of its last line, or on the shot's turn if it never speaks. A
 * balloon does not chase a figure across the frame, and a figure that walks
 * while it talks must not walk in under its own balloon.
 */
/** The instant a caption takes a figure's place from: the end of its last line, or just after the shot's turn. */
export const captionTimeOf = (shot: Shot, id: string) => {
  const line = shot.lines.findLast((l) => (l.kind === "say" || l.kind === "think") && l.speakerId === id);
  return Math.min(shot.duration - 0.05, line ? line.end : turnTime(shot) + 0.4);
};

export const captionPlaces = (shot: Shot): Placement[] =>
  baseOf(shot).map((place) => {
    const when = captionTimeOf(shot, place.subject.id);
    const there = stageOne(shot, place, when);
    if (there.hidden) {
      return place;
    }
    return { ...place, x: clamp(there.x, there.u, W - there.u), y: there.y, u: there.u, turn: there.turn };
  });

/** Does anything about this figure change during the shot: face, gesture, or a move? */
export const isAnimated = (subject: Subject) =>
  Boolean(subject.expr2 || subject.pose2 || (subject.moves ?? []).some((move) => move.verb !== "away" && !(move.verb in PROPS)));

// ---------------------------------------------------------------- props

export type PropAt = {
  kind: string;
  /** centre, px */
  x: number;
  y: number;
  /** the head radius of whoever holds it: the prop is drawn to that scale */
  u: number;
  angle: number;
  /** 0 to 1: a phone that is ringing */
  buzz: number;
  /** 0 to 1 as it comes into the hand */
  shown: number;
  /** whose hand it is in */
  holder: Staged;
  /** where that hand is, px: a thumb is drawn over the edge there */
  grip?: { x: number; y: number };
  /** both hands, when two hold it (a cup): fingers are drawn round it there */
  grips?: { x: number; y: number }[];
  /** a flat thing (a phone): +1 its face to the lens, -1 its back, 0 seen along its edge */
  face?: number;
  /** a phone read in the dark: its screen lights the face over it */
  glow?: number;
};

/** Sets that are dark enough for a lit screen to light a face. */
const DARK_SET = /black|night|dark|midnight|cab-in/;

type Point = { x: number; y: number };

type Seen = "front" | "three-quarter" | "profile" | "back";

const seenOf = (p: Staged): Seen => {
  if (p.away) {
    return "back";
  }
  if (p.subject.flags.includes("front")) {
    return "front";
  }
  return p.subject.flags.includes("profile") ? "profile" : "three-quarter";
};

/**
 * Which side of a phone is to the lens, by what the hand is doing with it and how the holder is seen: read, its
 * screen is to the face, so the lens sees its back from the front and its screen over the shoulder; at the ear
 * its back is out; held out to someone, its screen is turned to them and half to the lens.
 */
const PHONE_FACE: Record<string, Record<Seen, number>> = {
  text: { front: -1, "three-quarter": -0.8, profile: -0.3, back: 1 },
  call: { front: -0.3, "three-quarter": -0.8, profile: -0.95, back: -0.45 },
  offer: { front: 0.85, "three-quarter": 0.8, profile: 0.45, back: -0.6 },
  proffer: { front: 0.85, "three-quarter": 0.8, profile: 0.45, back: -0.6 },
  show: { front: 0.95, "three-quarter": 0.9, profile: 0.6, back: -0.8 },
  hold: { front: 0.95, "three-quarter": 0.9, profile: 0.6, back: -0.8 },
};
const PHONE_LOW: Record<Seen, number> = { front: -0.35, "three-quarter": -0.5, profile: -0.2, back: 0.4 };

/**
 * A phone in the leading hand: its lower half in the grip and the rest standing out of it, or hanging along the
 * forearm when the arm hangs. Read from behind, it is held up past the shoulder, its screen to the lens.
 */
const phoneIn = (
  p: Staged,
  arm: Skeleton["right"],
  at: (hx: number, hy: number) => Point,
  palm: (a: Skeleton["right"], k: number) => Point,
  grip: Point,
  fore: number
): Point & { grip: Point; angle?: number; face: number } => {
  const seen = seenOf(p);
  const gesture = p.gesture ?? p.subject.pose;
  const hanging = Math.sin(fore) > 0.6;
  const face = hanging ? PHONE_LOW[seen] : (PHONE_FACE[gesture]?.[seen] ?? PHONE_LOW[seen]);
  if (hanging) {
    const h = palm(arm, 0.62);
    return { ...at(h.x, h.y), grip, angle: fore - Math.PI / 2, face };
  }
  if (gesture === "text" && p.subject.flags.includes("fg")) {
    // seen past the head in the corner of the shot: up by the jaw, its screen to the lens
    return { ...at(1.5, 1.55), grip, angle: 0.12, face: 1 };
  }
  if (seen === "back" && gesture === "text") {
    // the body hides the hands: the phone is seen past the shoulder on the side it is held
    return { ...at(arm.hand.x + 1.25, arm.hand.y - 1.05), grip, angle: 0.1, face };
  }
  if (gesture === "call") {
    // up along the side of the head from the hand at the jaw, over the ear
    const h = palm(arm, 0.12);
    return { ...at(h.x, h.y - 0.36), grip, angle: -0.1, face };
  }
  const h = palm(arm, 0.28);
  return { ...at(h.x + 0.04, h.y - 0.3), grip, face };
};

/** The guild's ball (chapter 2) in its states: with `cup`, held in both hands. */
const CUPPED_BALLS = new Set(["crystal-old", "crystal-old-cracked", "crystal-clear"]);

/** Where something held in the leading hand is: beyond the fist when the arm hangs, standing out of it otherwise. */
const handPoint =(p: Staged, build: Build, kind: string, modelled: boolean): Point & { grip: Point; angle?: number; grips?: Point[]; face?: number } => {
  const sk: Skeleton = skeleton({ ...p, turn: 1 }, build, { turn: p.turn, back: p.away, modelled });
  // an umbrella goes in the other hand when the leading hand has something else
  const busy = (p.subject.moves ?? []).some((m) => {
    const thing = propOfMove(m.verb)?.thing;
    return thing !== undefined && thing !== "umbrella";
  });
  // a phone at the ear is in the near hand, at the ear the lens sees (body.ts REACH.call)
  const atEar = kind === "phone" && modelled && (p.gesture ?? p.subject.pose) === "call";
  const arm = (kind === "umbrella" && busy) || atEar ? sk.left : sk.right;
  const facing = (p.turn < 0 ? -1 : 1) * (p.squash ?? 1);
  const c = Math.cos(sk.lean);
  const s = Math.sin(sk.lean);
  const at = (hx: number, hy: number): Point => ({ x: p.x + facing * p.u * (hx * c - hy * s), y: p.y + sk.drop * p.u + p.u * (hx * s + hy * c) });
  const fore = Math.atan2(arm.hand.y - arm.elbow.y, arm.hand.x - arm.elbow.x);
  // the middle of the palm, along the forearm past the wrist
  const palm = (a: typeof arm, k: number): Point => {
    const f = Math.atan2(a.hand.y - a.elbow.y, a.hand.x - a.elbow.x);
    return { x: a.hand.x + Math.cos(f) * k, y: a.hand.y + Math.sin(f) * k };
  };
  const grip = at(arm.hand.x, arm.hand.y);
  if (kind === "bag" || kind === "cap" || kind === "umbrella") {
    // it hangs from the fist by its handles, or by the peak
    const h = palm(arm, 0.5);
    return { ...at(h.x, h.y), grip, angle: 0 };
  }
  if (kind === "onigiri") {
    if ((p.gesture ?? p.subject.pose) === "hold") {
      // held up at the chest, point up, pinched at its base by the fingers under it
      const h = palm(arm, 0.3);
      return { ...at(h.x + 0.05, h.y - 0.5), grip, angle: Math.PI };
    }
    const h = palm(arm, 0.5);
    return { ...at(h.x, h.y), grip, angle: fore - Math.PI / 2 };
  }
  if (kind === "torn" && sk.body) {
    // a half in each fist: the rip runs down between the hands
    const a = palm(sk.right, 0.3);
    const b = palm(sk.left, 0.3);
    return { ...at((a.x + b.x) / 2, (a.y + b.y) / 2), grip, angle: 0, grips: [at(a.x, a.y), at(b.x, b.y)] };
  }
  if (kind === "goblet") {
    // gripped round its stem: the bowl stands up out of the fist
    const h = palm(arm, 0.2);
    return { ...at(h.x, h.y), grip, angle: 0 };
  }
  if (kind === "tea" && sk.body) {
    // between the two hands, which are round it
    const a = palm(sk.right, 0.42);
    const b = palm(sk.left, 0.42);
    return { ...at((a.x + b.x) / 2, (a.y + b.y) / 2 - 0.12), grip, angle: 0, grips: [at(a.x, a.y), at(b.x, b.y)] };
  }
  if (kind === "phone") {
    return phoneIn(p, arm, at, palm, grip, fore);
  }
  if (CUPPED_BALLS.has(kind) && (p.gesture ?? p.subject.pose) === "cup" && sk.body) {
    // the guild's ball held up in both hands by its plinth
    const a = palm(sk.right, 0.3);
    const b = palm(sk.left, 0.3);
    return { ...at((a.x + b.x) / 2, (a.y + b.y) / 2), grip, angle: 0, grips: [at(a.x, a.y), at(b.x, b.y)] };
  }
  if (kind === "tankard" || kind === "longbow-broken") {
    // held by its handle, or by the binding over the bow's grip: the fist is on it, whichever way the arm goes
    const h = palm(arm, 0.1);
    return { ...at(h.x, h.y), grip, angle: 0 };
  }
  const hanging = smooth(clamp((Math.sin(fore) - 0.3) / 0.6));
  // a hand at the face: what it holds hangs below it, so the hand and the face are both seen
  const atFace = smooth(clamp((1.6 - arm.hand.y) / 0.4)) * smooth(clamp((1.0 - Math.abs(arm.hand.x)) / 0.3));
  const down = Math.max(hanging, atFace);
  const px = arm.hand.x + 0.05 + lerp(0.14, 0, down);
  const py = arm.hand.y + lerp(-0.42, 0.4, down) + atFace * 0.1;
  const sheet = { order: 1.6, folded: 1.0, paper: 0.75, letter: 0.75 }[kind as "order"];
  if (sheet !== undefined && (p.gesture ?? p.subject.pose) === "read" && sk.body) {
    // held up in both hands by its lower corners, its face to the lens
    const a = palm(sk.right, 0.18);
    const b = palm(sk.left, 0.18);
    return { ...at((a.x + b.x) / 2, (a.y + b.y) / 2 - sheet + 0.08), grip, angle: 0, grips: [at(a.x, a.y), at(b.x, b.y)] };
  }
  if (kind === "folded") {
    // held up by its lower edge, the writing turned out
    return { ...at(arm.hand.x + 0.3, arm.hand.y - 0.7), grip: at(arm.hand.x + 0.18, arm.hand.y - 0.05), angle: 0.06 };
  }
  if (kind === "order") {
    // a whole sheet held up by its lower edge, its face turned out
    return { ...at(arm.hand.x + 0.35, arm.hand.y - 1.2), grip: at(arm.hand.x + 0.2, arm.hand.y - 0.05), angle: 0.05 };
  }
  return { ...at(px, py), grip };
};

const HAND_OVER = 0.14;
const GRAVITY = 89;
/** A thing that falls into a hand from out of the shot drops this far (the holder's head radii). */
const FALL_IN = 10;
/**
 * A thing tossed to someone across a cut (the world staging): it leaves the hand thrown up and out the way the thrower
 * faces, and comes into the next shot on a falling arc from the side the catcher faces (head radii a second).
 */
const TOSS_OUT = { along: 12, up: 30 };
const TOSS_IN = { along: 18, down: 26 };
/** A thing taken up off the floor comes off it into the hand that closed on it over this long (seconds). */
const PICKED_UP = 0.1;

/**
 * Across the cut, for the world staging. `gone`: things let go here that someone takes in the next shot; `come`:
 * things taken here that were let go in the shot before; `tossed`: those two are thrown across the cut instead of
 * falling out of the bottom of the frame and into the hand from above. `lying`: things let fall earlier in the scene
 * that someone here takes up, where they lie in this frame; `rests`: where a thing let fall here comes to rest.
 */
export type Across = {
  gone: ReadonlySet<string>;
  come: ReadonlySet<string>;
  tossed?: boolean;
  lying?: ReadonlyMap<string, Point>;
  rests?: ReadonlyMap<string, Point>;
};

type Use = { who: Staged; how: string; at: number };

const usesOf = (shot: Shot, staged: Staged[], kind: string): Use[] => {
  const out: Use[] = [];
  for (const who of staged) {
    for (const move of who.subject.moves ?? []) {
      // `drops-sword-broken` is the sword-broken: the verb is cut off at the first hyphen only
      const used = propOfMove(move.verb);
      if (used?.thing === kind) {
        out.push(used.verb === "holds" ? { who, how: "holds", at: 0 } : { who, how: used.verb, at: move.at ?? turnTime(shot) });
      }
    }
  }
  return out;
};

const buzzAt = (shot: Shot, t: number) => {
  let buzz = 0;
  for (const line of shot.lines) {
    if (line.kind === "snd" && line.text.toLowerCase().includes("buzz")) {
      const s = t - line.start;
      buzz = Math.max(buzz, s >= 0 && s < 0.9 ? 1 - smooth(clamp((s - 0.6) / 0.3)) : 0);
    }
  }
  return buzz;
};

/** Everything held, handed over or dropped in the shot, where it is at this instant. */
export const propsAt = (
  shot: Shot,
  localT: number,
  staged: Staged[],
  buildOf: (id: string) => Build,
  modelledOf: (id: string) => boolean = () => false,
  // (where a figure's floor is in the frame, when a lens other than the layout's stands it: a 3D set's)
  floorOf: (who: Staged) => number | null = () => null,
  // (across the cut: things let go here that someone takes in the next shot fall on out of the frame instead of
  // landing; things taken here from no one in the shot, let go in the shot before, fall into the hand from above)
  across: Across = { gone: new Set(), come: new Set() }
): PropAt[] => {
  const out: PropAt[] = [];
  const buzz = buzzAt(shot, localT);
  // a set at night or in the dark, where a lit screen lights the face over it
  const dark = DARK_SET.test(shot.location);
  for (const kind of Object.keys(PROPS)) {
    const uses = usesOf(shot, staged, kind);
    const hand = (use: Use) => handPoint(use.who, buildOf(use.who.subject.id), kind, modelledOf(use.who.subject.id));
    const facingOf = (use: Use) => (use.who.turn < 0 ? -1 : 1);
    const tilt = (use: Use) => {
      const h = hand(use);
      return h.angle === undefined ? facingOf(use) * 0.14 : facingOf(use) * h.angle;
    };
    const loser = uses.find((use) => use.how === "loses");
    const taker = uses.find((use) => use.how === "takes");
    for (const use of uses) {
      const reading = kind === "phone" && dark && (use.who.gesture ?? use.who.subject.pose) === "text";
      const base = { kind, u: use.who.u, buzz, shown: 1, holder: use.who, ...(reading ? { glow: 1 } : {}) };
      if (use.who.hidden || slungOn(use.who.subject.flags, kind)) {
        continue;
      }
      if (use.how === "holds" || (use.how === "loses" && localT < (taker ? taker.at : use.at))) {
        const h = hand(use);
        out.push({ ...base, x: h.x, y: h.y, grip: h.grip, ...(h.grips ? { grips: h.grips } : {}), ...(h.face === undefined ? {} : { face: h.face }), angle: tilt(use) });
      } else if (use.how === "takes" && !loser && across.lying?.has(kind)) {
        // it lies where it fell until the hand closes on it, then comes up off the floor in the hand
        const lies = across.lying.get(kind) as Point;
        const to = hand(use);
        const k = localT < use.at ? 0 : easeOutCubic((localT - use.at) / PICKED_UP);
        out.push({ ...base, x: lerp(lies.x, to.x, k), y: lerp(lies.y, to.y, k), grip: k >= 1 ? to.grip : undefined, angle: k >= 1 ? tilt(use) : lerp(Math.PI / 2, tilt(use), k) });
      } else if (use.how === "takes" && !loser && across.come.has(kind) && across.tossed && localT >= use.at - 0.6) {
        // it comes in on a falling arc from the side the catcher faces, and lands in the hand at the moment it is taken
        const to = hand(use);
        const s = Math.max(0, use.at - localT);
        const landed = s <= 0;
        const u = use.who.u;
        out.push({
          ...base,
          x: to.x + facingOf(use) * TOSS_IN.along * u * s,
          y: to.y - u * (TOSS_IN.down * s - 0.5 * GRAVITY * s * s),
          grip: landed ? to.grip : undefined,
          angle: landed ? tilt(use) : tilt(use) - s * 9,
        });
      } else if (use.how === "takes" && localT >= use.at && !loser && across.come.has(kind)) {
        // it falls into the open hand from above the frame, from whoever let it go in the shot before
        const to = hand(use);
        const s = localT - use.at;
        const y = Math.min(to.y, to.y - FALL_IN * use.who.u + 0.5 * GRAVITY * use.who.u * s * s);
        const landed = y >= to.y;
        out.push({ ...base, x: to.x, y, grip: landed ? to.grip : undefined, angle: landed ? tilt(use) : tilt(use) + s * 9 });
      } else if (use.how === "takes" && localT >= use.at) {
        // it crosses from the hand that had it to the hand that has it
        const k = easeOutCubic((localT - use.at) / HAND_OVER);
        const to = hand(use);
        const from = loser && !loser.who.hidden ? hand(loser) : to;
        out.push({
          ...base,
          x: lerp(from.x, to.x, k),
          y: lerp(from.y, to.y, k),
          grip: k >= 1 ? to.grip : undefined,
          angle: tilt(use),
          shown: loser ? 1 : easeOutBack(clamp((localT - use.at) / 0.14)),
        });
      } else if (use.how === "drops" && across.tossed && across.gone.has(kind)) {
        // thrown up and out to whoever is off the frame the thrower faces, who takes it in the next shot
        const from = hand(use);
        const s = Math.max(0, localT - use.at);
        const u = use.who.u;
        out.push({
          ...base,
          grip: s > 0 ? undefined : from.grip,
          x: from.x + facingOf(use) * TOSS_OUT.along * u * s,
          y: from.y - u * (TOSS_OUT.up * s - 0.5 * GRAVITY * s * s),
          angle: tilt(use) + s * 9,
        });
      } else if (use.how === "drops" && across.rests?.has(kind) && !across.gone.has(kind)) {
        // it falls from the hand to where it comes to rest on the set's floor, under the hand
        const from = hand(use);
        const rest = across.rests.get(kind) as Point;
        const s = Math.max(0, localT - use.at);
        const y = Math.min(rest.y, from.y + 0.5 * GRAVITY * use.who.u * s * s);
        const landed = y >= rest.y;
        const k = Math.abs(rest.y - from.y) < 1 ? 1 : clamp((y - from.y) / (rest.y - from.y));
        out.push({ ...base, grip: undefined, x: lerp(from.x, rest.x, k), y, angle: landed ? Math.PI / 2 : tilt(use) + s * 9 });
      } else if (use.how === "drops") {
        const from = hand(use);
        const s = Math.max(0, localT - use.at);
        const floor = across.gone.has(kind) ? Number.POSITIVE_INFINITY : (floorOf(use.who) ?? use.who.y + use.who.u * 14.6);
        const y = Math.min(floor, from.y + 0.5 * GRAVITY * use.who.u * s * s);
        const landed = y >= floor;
        out.push({ ...base, grip: undefined, x: from.x + (use.who.turn < 0 ? -1 : 1) * use.who.u * Math.min(s, 0.45) * 1.6, y, angle: landed ? Math.PI / 2 : tilt(use) + s * 9 });
      }
    }
  }
  return out;
};

// ---------------------------------------------------------------- camera

/** The camera for the shot at this instant: `cameraAt`, and the moves that need to know where the cast is. */
export const cameraOf = (shot: Shot, localT: number): Camera => {
  const cam = cameraAt(shot, localT);
  const has = (name: string) => shot.fx.includes(name);
  const p = clamp(localT / Math.max(shot.duration, 0.001));
  if (has("handheld")) {
    cam.tx += noise(localT * 1.3, shot.index + 21) * 16 + noise(localT * 3.1, shot.index + 22) * 6;
    cam.ty += noise(localT * 1.1, shot.index + 23) * 14 + noise(localT * 2.7, shot.index + 24) * 5;
    cam.rot += noise(localT * 0.9, shot.index + 25) * 0.008;
    cam.scale += 0.05;
  }
  if (has("punch-in")) {
    cam.scale += 0.16 * easeOutExpo((localT - fxTime(shot, "punch-in", turnTime(shot))) / 0.14);
  }
  if (has("rise")) {
    cam.ty += lerp(-110, 40, smooth(clamp(p / 0.6)));
    cam.scale += 0.14;
  }
  if (has("whip")) {
    cam.tx += (1 - easeOutExpo(localT / 0.24)) * 200;
    cam.scale += 0.06;
  }
  if (has("follow")) {
    const base = focusOf(baseOf(shot));
    const now = stageAt(shot, localT).find((s) => s.subject === base?.subject);
    if (base && now && !now.hidden) {
      cam.tx -= clamp((now.x - base.x) * 0.75, -220, 220);
      cam.scale += 0.1;
    }
  }
  return cam;
};

// ---------------------------------------------------------------- the living camera (`JUICE: on`)

/** The moves a shot can be written with: a shot that has one keeps it, and takes only the cut's punch from the living camera. */
const WRITTEN_MOVES = ["zoom-in", "zoom-out", "punch-in", "snap-zoom", "handheld", "follow", "rise", "whip", "pan-left", "pan-right"];

/** The cut's punch: every shot opens this much closer and settles to rest over this long (5 frames at 30 a second). */
const CUT_PUNCH = 0.05;
const CUT_SETTLE = 5 / 30;
/** A shot with no move of its own stands this much closer all through, so its sway never shows the frame's edge. */
const LIVING_BASE = 0.022;
/** ...and pushes in this much over its length: more for a long shot, the least and the most. */
const LIVING_PUSH: readonly [number, number] = [0.03, 0.06];
/** A set that pushes on its own (a 2D set: layout.ts cameraAt) has this much of the push already. */
const OWN_PUSH = 0.045;
/** Heads are not pushed out past these (of the frame's width), nor down under where a reel's subtitles sit. */
const LIVING_SIDES: readonly [number, number] = [0.08, 0.92];
const LIVING_FLOOR = 1180;

/**
 * `JUICE: on`: the living camera, a move of the FINISHED picture (final.ts lays the photographed frame back through
 * it, under the lettering), so the set's and the figures' prints are kept exactly as a locked-off shot keeps them
 * and the move costs one drawImage. It is small enough to pass for a move of the lens.
 *
 * Every shot gets the cut's punch: it opens CUT_PUNCH closer and settles in five frames with an ease-out, so each
 * cut lands with a pop. A shot with no written move of its own also pushes slowly in (3 to 6% over its length,
 * eased), drifts a few px across (the other way on the next shot) and sways a few px at a low frequency, seeded by
 * the shot's index. It scales about the middle of the heads, held in toward the middle of the frame, and pushes no
 * further than keeps every head inside the frame's sides and over the subtitles. `locked` is false for a shot whose
 * set already pushes (a 2D set), which takes only what is left of the push.
 *
 * A pure function of the shot and the time. `tx`, `ty` never show the frame's edge: they are held inside what the
 * scale covers.
 */
export const livingCamera = (shot: Shot, localT: number, locked = true): Camera => {
  const heads = placeSubjects(shot).filter((p) => !p.subject.flags.includes("fg"));
  let ox = W / 2;
  let oy = H * 0.42;
  if (heads.length > 0) {
    ox = heads.reduce((a, p) => a + p.x, 0) / heads.length;
    oy = heads.reduce((a, p) => a + p.y, 0) / heads.length;
  }
  ox = clamp(ox, W * 0.34, W * 0.66);
  oy = clamp(oy, H * 0.26, H * 0.5);
  const punch = CUT_PUNCH * (1 - easeOutCubic(localT / CUT_SETTLE));
  const cam: Camera = { scale: 1 + punch, tx: 0, ty: 0, rot: 0, ox, oy };
  if (WRITTEN_MOVES.some((name) => shot.fx.includes(name)) || shot.fx.includes("freeze") || shot.fx.includes("end")) {
    return cam;
  }
  // the most the frame may close before a head leaves it at a side or sinks under the subtitles
  let most = LIVING_BASE + LIVING_PUSH[1];
  for (const p of heads) {
    const dx = p.x - ox;
    const dy = p.y - oy;
    if (dx > 1 && p.x < W * LIVING_SIDES[1]) {
      most = Math.min(most, (W * LIVING_SIDES[1] - p.x) / dx);
    } else if (dx < -1 && p.x > W * LIVING_SIDES[0]) {
      most = Math.min(most, (p.x - W * LIVING_SIDES[0]) / -dx);
    }
    if (dy > 1 && p.y + p.u < LIVING_FLOOR) {
      most = Math.min(most, (LIVING_FLOOR - p.y - p.u) / dy);
    }
  }
  const along = clamp(localT / Math.max(shot.duration, 0.001));
  const k = 0.5 * along + 0.5 * smooth(along);
  const want = clamp(LIVING_PUSH[0] + 0.008 * shot.duration, LIVING_PUSH[0], LIVING_PUSH[1]) - (locked ? 0 : OWN_PUSH);
  const push = clamp(Math.min(want, most - LIVING_BASE), 0, LIVING_PUSH[1]);
  const seed = shot.index * 7 + 301;
  const way = shot.index % 2 === 0 ? 1 : -1;
  cam.scale += LIVING_BASE + push * k;
  cam.rot = noise(localT * 0.3, seed + 4) * 0.0012;
  cam.tx = way * lerp(-7, 7, k) + noise(localT * 0.45, seed) * 3 + noise(localT * 1.1, seed + 1) * 1;
  cam.ty = way * lerp(3, -3, k) + noise(localT * 0.4, seed + 2) * 2.4 + noise(localT * 0.95, seed + 3) * 0.8;
  // (never off the edge of the picture: the corners turn in by the roll, too)
  const m = cam.scale - 1;
  const pad = Math.abs(cam.rot) * H * 0.6 + 1;
  cam.tx = clamp(cam.tx, Math.min(0, pad - (W - ox) * m), Math.max(0, ox * m - pad));
  cam.ty = clamp(cam.ty, Math.min(0, pad - (H - oy) * m), Math.max(0, oy * m - pad));
  return cam;
};
