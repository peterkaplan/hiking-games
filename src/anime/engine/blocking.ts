import { garmentsFor } from "../render/body3d/costume";
import { buildOf as lookBuildOf, LOOK_TABLE, type Look } from "../render/looks";
import { styleNow } from "../render/style";
import { yawFor } from "./body";
import { type Placement, placeSubjects, W } from "./layout";
import { type Stage, shotIn3d, stageIdOf, stageOf } from "./marks";
import { lungeBeatsOf, moveSharesAt } from "./stage";
import type { Episode, Shot } from "./types";
import { clamp } from "./util";
import { POSES } from "./vocab";

/**
 * CHARACTERS STAND IN THE ROOM. In a 3D set (the cel finish) everyone in a shot has a place on the set's floor, in
 * metres, before any lens is chosen: the lens (engine/camera.ts) is then stood where it frames them, so where each
 * figure lands in the frame and how big it is come from real perspective.
 *
 * - Each look has a footprint (`footprintOf`): how wide it is across the shoulders with the arms hanging, the skirts or
 *   the cape below the hips, and how far it stands out in front and behind, measured off its modelled clothes
 *   (render/body3d/costume.ts garmentsFor).
 * - A scene (the run of shots in one place) is blocked once, shot by shot (`blockingOf`): whoever is new to it is put
 *   on the line of action (marks.ts `right`) on its mark or by the side the script puts it, at a natural distance from
 *   whoever it plays to (two who talk leave clear air between them; two side by side stand closer; a grab is at arm's
 *   length); whoever was already there stays where the last shot left them, so a cut reframes the same blocking.
 * - The moves (stage.ts) travel over the floor (`feetAt`): toward someone (a lunge, a loom, an advance) they stop at
 *   the other body, at arm's length when the beat is a grab; away (a recoil, a step back) they go back that far.
 *
 * Coordinates are the sets': three.js world, metres, +y up.
 */

export type V3 = [number, number, number];

const HEAD_R = 0.1;

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const flat = (a: V3): V3 => [a[0], 0, a[2]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const dist2 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[2] - b[2]);

// ---------------------------------------------------------------- footprints

/**
 * How much floor and air a look takes up, metres from the middle of its body: half its width with the arms hanging,
 * above the hips (`upper`) and below them (`lower`: a gown's hem, a cape, a robe), and how far it stands out in front
 * of that middle and behind it, above and below the hips. `tall` is its head's centre over the floor.
 */
export type Footprint = { upper: number; lower: number; frontU: number; backU: number; frontL: number; backL: number; tall: number; arm: number };

const footprints = new Map<string, Footprint>();

/** Long hair falls down the back (and over the shoulders): how far behind the body's middle it stands, in head radii. */
const LONG_HAIR = 1.35;

/** Measured off the look's modelled clothes at rest, in its own build (head radii), and turned into metres. */
const measure = (look: Look): Footprint => {
  const b = lookBuildOf(look);
  const g = garmentsFor(look, b);
  let upper = 0;
  let lower = 0;
  let frontU = 0;
  let backU = 0;
  let frontL = 0;
  let backL = 0;
  const take = (pos: readonly number[]) => {
    for (let i = 0; i + 2 < pos.length; i += 3) {
      const x = Math.abs(pos[i] ?? 0);
      const y = -(pos[i + 1] ?? 0);
      const z = pos[i + 2] ?? 0;
      if (y < b.shoulderY - 0.4) {
        // the collar and what stands over it: the head's own
        continue;
      }
      if (y <= b.hipY) {
        upper = Math.max(upper, x);
        frontU = Math.max(frontU, z);
        backU = Math.max(backU, -z);
      } else {
        lower = Math.max(lower, x);
        frontL = Math.max(frontL, z);
        backL = Math.max(backL, -z);
      }
    }
  };
  take(g.torso.pos);
  if (g.skirt) {
    take(g.skirt.mesh.pos);
  }
  // the arms hang at the sides from the shoulders, a little out (rig.ts armJoints, idle): a sleeve's radius past the
  // arm's line, a bell sleeve's mouth wider, a pauldron over the top
  const idle = POSES.idle?.lead.upper ?? 0.12;
  const out = b.shoulderW + Math.sin(idle) * b.upperArm;
  const sleeve = b.armW * (g.arm.ease ?? 1) * Math.max(1, (g.arm.bell ?? 1) * 0.6);
  upper = Math.max(upper, out + sleeve + (g.arm.pauldron ? 0.3 : 0));
  const hair = look.back ?? "";
  if (/long|drill|twin|wave|braid|pony/.test(hair)) {
    backU = Math.max(backU, LONG_HAIR);
  }
  // a gown's or a robe's skirts reach the floor: below the hips the legs never stand wider than the hips
  lower = Math.max(lower, b.hipW + 0.2);
  const k = HEAD_R;
  return {
    upper: upper * k,
    lower: lower * k,
    frontU: Math.max(frontU, 0.8) * k,
    backU: Math.max(backU, 0.8) * k,
    frontL: Math.max(frontL, 0.6) * k,
    backL: Math.max(backL, 0.6) * k,
    tall: b.floorY * k,
    arm: (b.upperArm + b.foreArm) * k,
  };
};

/** A look's footprint, measured once. */
export const footprintOf = (look: Look | undefined): Footprint => {
  const key = look ? JSON.stringify([look.outfit, look.extras, look.male, look.back, look.build]) : "-";
  const done = footprints.get(key);
  if (done) {
    return done;
  }
  const fp = look
    ? measure(look)
    : { upper: 0.26, lower: 0.18, frontU: 0.1, backU: 0.1, frontL: 0.08, backL: 0.08, tall: 1.54, arm: 0.5 };
  footprints.set(key, fp);
  return fp;
};

/**
 * Half the width a figure shows on the side it faces (`front`) or on its other side, seen at `yaw` (radians off
 * square to the lens: 0 faces it, a quarter turn is side on): the ellipse of its shoulders and its depth.
 */
export const halfSeen = (fp: Footprint, yaw: number, side: "front" | "back", band: "upper" | "lower" = "upper") => {
  const w = band === "upper" ? fp.upper : fp.lower;
  const d = band === "upper" ? (side === "front" ? fp.frontU : fp.backU) : side === "front" ? fp.frontL : fp.backL;
  return Math.hypot(w * Math.cos(yaw), d * Math.sin(yaw));
};

/** The yaw a placement is drawn at (body.ts viewOf), near enough for its width. */
export const yawOfPlace = (p: Placement) => (p.subject.flags.includes("profile") ? Math.PI / 2 - 0.06 : yawFor(p.turn));

// ---------------------------------------------------------------- spacing

/** Clear air between two bodies that talk face to face, and between two side by side, metres. */
const AIR_TALK = 0.26;
const AIR_SIDE = 0.12;
/** The least air kept between two bodies on the move (a loom stops this close, a slide stops here). */
const AIR_CLOSE = 0.05;

/** How far behind the one they take hold of (from the scene's side) someone comes to stand to do it (metres). */
const HOLD_BEHIND = 0.45;
/**
 * ...and a guard who takes a man by the arm (a `grab`, the cel finish): beside him and a little behind, so he turns
 * in to the arm, well round from the lens, and the one held stands in front of the two who hold him.
 */
const HOLD_BEHIND_GRAB = 0.2;
/**
 * ...and each further one who comes to hold the same man, this much further behind than the last (metres, the cel
 * finish): two guards are seen at two depths, not abreast like a pair of bookends.
 */
const HOLD_STAGGER = 0.25;
/** How much nearer the scene's side the ends of a row of three or more stand than its middle (metres): an arc. */
const ROW_ARC = 0.4;
/** (the closer contact onto someone low is the world staging's, in the cel finish) */
const stagingCel = () => styleNow() === "cel";

/** Gestures that are a hand on the other body, and how far apart the two stand for it (centre to centre, metres). */
const CONTACT: Record<string, number> = { collar: 0.54, grab: 0.46, push: 0.5, cradle: 0.4, hug: 0.3, cling: 0.32, bar: 0.5 };
/** Gestures that reach a hand out to the other (a fingertip on a forehead, a hand held out): a lunge with one stops at arm's length. */
const REACHING: Record<string, number> = { point: 0.5, reach: 0.58, offer: 0.62, proffer: 0.62, show: 0.66, hush: 0.6, thrust: 0.62 };

const gesturesOf = (p: Placement) => [p.subject.pose, p.subject.pose2 ?? "", ...(p.subject.poses ?? []).map((b) => b.name)];

/** The contact distance this figure's beat asks for, if any: a grab's, or a reach's when it lunges. */
export const contactOf = (p: Placement): number | null => {
  const near = gesturesOf(p)
    .map((g) => CONTACT[g])
    .filter((v): v is number => v !== undefined);
  return near.length > 0 ? Math.min(...near) : null;
};
/** Whether this figure's beat takes hold of the other (a grab, a collar, a hug), not a blow that lands and goes (a push). */
const HOLDS = new Set(["collar", "grab", "cradle", "hug", "cling"]);
export const holdsOn = (p: Placement): boolean => gesturesOf(p).some((g) => HOLDS.has(g));
/** Whether this figure's beat takes someone by the arm (a guard's hold). */
export const grabsArm = (p: Placement): boolean => gesturesOf(p).includes("grab");
const reachingOf = (p: Placement): number | null => {
  const near = gesturesOf(p)
    .map((g) => REACHING[g])
    .filter((v): v is number => v !== undefined);
  return near.length > 0 ? Math.min(...near) : null;
};

// ---------------------------------------------------------------- the scene's blocking

/** Marks across the room: how far along the line of action from the scene's centre (metres). */
const MARK_AT: Record<string, number> = { "@l": -0.9, "@c": 0, "@r": 0.9 };
/** A figure new to the scene alone, with no mark, stands this far toward the side it has its back to (metres). */
const ALONE_OFF = 0.45;
/** Where `near` and `far` stand a figure new to the scene, toward the lens's side of the line and away (metres). */
export const NEAR_B = 0.9;
export const FAR_B = -1.4;
/** How far in front of what it sat on someone stands once up (metres). */
const OFF_SEAT = 0.5;

const markOf = (p: Placement) => p.subject.flags.find((f) => f in MARK_AT);
const isFg = (p: Placement) => p.subject.flags.includes("fg");
const isSilhouette = (p: Placement) => p.subject.flags.includes("silhouette");
const sitting = (p: Placement) => p.subject.flags.some((f) => f === "seat" || f === "kerb" || f === "floor");

/** One shot's blocking: where everyone stands as it opens, which way each faces over the floor, who plays to whom. */
export type Blocking = {
  stage: Stage;
  /** the placements (placeSubjects' order), as the 2D staging has them: their turn, flags and moves */
  places: Placement[];
  /** the feet of each, on the floor, as the shot opens (metres) */
  feet: V3[];
  /** each one's way over the floor: toward whoever it plays to, else along the line the way it faces */
  facing: V3[];
  /** whoever each one plays to (index), or -1 */
  partner: number[];
  /** the distance (centre to centre) each one's beat closes to on its partner: arm's length for a grab, a reach for a point */
  stop: number[];
  /** whether two are meant to touch in the shot (a grab, a push): their bodies may meet */
  touch: boolean[][];
  fp: Footprint[];
  yaw: number[];
  /** the person each placement is (the same person under two names, Takeru in his uniform and in armour, is one) */
  keys: string[];
  /** fixed by the set (the throne, the doorway, its own seat): never moved by spacing */
  fixed: boolean[];
  /** sat on the set's own seat (marks.ts `spots.seat`): at its height, with nothing drawn under them */
  onSeat: boolean[];
};

const sceneOf = (episode: Episode, shot: Shot): Shot[] => {
  const all = episode.shots;
  let a = shot.index;
  let b = shot.index;
  while (a > 0 && all[a - 1]?.location === shot.location) {
    a -= 1;
  }
  while (b < all.length - 1 && all[b + 1]?.location === shot.location) {
    b += 1;
  }
  return all.slice(a, b + 1);
};

const lookOf = (episode: Episode, id: string): Look | undefined => LOOK_TABLE[episode.cast[id]?.look ?? ""];

/** The person a cast id is: one name worn under two ids that never share a shot is one person (Takeru, then Takeru in armour). */
const personKeys = new WeakMap<Episode, Map<string, string>>();
const keyOf = (episode: Episode, id: string): string => {
  let map = personKeys.get(episode);
  if (!map) {
    map = new Map();
    const byName = new Map<string, string[]>();
    for (const [cid, c] of Object.entries(episode.cast)) {
      const list = byName.get(c.name) ?? [];
      list.push(cid);
      byName.set(c.name, list);
    }
    for (const ids of byName.values()) {
      const together = episode.shots.some((s) => s.subjects.filter((x) => ids.includes(x.id)).length > 1);
      for (const cid of ids) {
        map.set(cid, together ? cid : (ids[0] ?? cid));
      }
    }
    personKeys.set(episode, map);
  }
  return map.get(id) ?? id;
};

/** Written to sit on a seat (not at a driver's wheel, which is a car's). */
const writtenSeat = (p: Pick<Placement, "subject">) => p.subject.flags.includes("seat") && p.subject.pose !== "wheel" && p.subject.pose2 !== "wheel";

const seatTakers = new WeakMap<Shot, string | null>();

/**
 * Who sits on the set's own seat (marks.ts `spots.seat`) in the scene `shot` is in: the person first written `seat` in
 * it, in a set that has one; null otherwise. Someone else written `seat` in the scene sits where the blocking stands
 * them, on a kerb of the scene's own (camera.ts kerbOf), as in a set with no seat.
 */
export const seatTakerOf = (episode: Episode, shot: Shot): string | null => {
  const scene = sceneOf(episode, shot);
  const first = scene[0];
  if (!first) {
    return null;
  }
  const done = seatTakers.get(first);
  if (done !== undefined) {
    return done;
  }
  let taker: string | null = null;
  for (const s of scene) {
    if (s.object || !shotIn3d(s) || !stageOf(stageIdOf(episode, s)).spots.seat) {
      continue;
    }
    const who = s.subjects.find((x) => writtenSeat({ subject: x }));
    if (who) {
      taker = keyOf(episode, who.id);
      break;
    }
  }
  seatTakers.set(first, taker);
  return taker;
};

/** The way a figure facing screen-right faces over the floor in the scene: along the line of action. */
const lineOf = (stage: Stage): V3 => stage.right;

/** A lens's horizontal right, looking from a camera on the `toCam` side (the way a figure facing screen-right faces). */
export const lensRightOf = (toCam: V3): V3 => unit([toCam[2], 0, -toCam[0]]);

/**
 * The row a group new to the scene stands in: along the line of action, unless the set sees this many in a wide
 * shot from along the line (the throne room's court, seen down the hall), when they stand in a row across that lens.
 */
const rowOf = (stage: Stage, shot: Shot, places: Placement[], crowned: boolean): V3 => {
  if (shot.framing !== "WS" || !stage.wide) {
    return lineOf(stage);
  }
  const count = places.filter((p) => !isFg(p)).length;
  const a = stage.wide({ crowned, count, summoning: shot.fx.includes("magic-circle") || shot.subjects.some((x) => x.id === "crowd") });
  if (a === null || crowned) {
    return lineOf(stage);
  }
  const toCam = unit(add(mul(stage.side, Math.cos(a)), mul(stage.right, Math.sin(a))));
  return lensRightOf(toCam);
};

type Known = { at: V3; sat: boolean };

const blocks = new WeakMap<Shot, Blocking>();

/** Half a body's width toward a point on the floor, as it is drawn (its front if it faces that way). */
const halfToward = (bl: Pick<Blocking, "fp" | "yaw" | "places" | "facing">, i: number, dir: V3) => {
  const fp = bl.fp[i];
  const f = bl.facing[i];
  const p = bl.places[i];
  if (!(fp && f && p)) {
    return 0.25;
  }
  const front = p.turn === 0 || dot(f, dir) >= 0;
  return halfSeen(fp, bl.yaw[i] ?? 0.6, front ? "front" : "back");
};

/** How far apart two stand when nothing brings them together: their halves toward each other and the air between. */
const restGap = (bl: Blocking, i: number, j: number) => {
  const a = bl.feet[i];
  const b = bl.feet[j];
  const pi = bl.places[i];
  const pj = bl.places[j];
  if (!(a && b && pi && pj)) {
    return 0;
  }
  const d = unit(flat(sub(b, a)));
  const talk = bl.partner[i] === j || bl.partner[j] === i;
  const facing = (pi.turn !== 0 || pj.turn !== 0) && talk;
  return halfToward(bl, i, d) + halfToward(bl, j, mul(d, -1)) + (facing ? AIR_TALK : AIR_SIDE);
};

/** The least distance two keep while moving: they never pass through each other unless the beat is contact. */
export const minGap = (bl: Blocking, i: number, j: number) => {
  const a = bl.feet[i];
  const b = bl.feet[j];
  if (!(a && b)) {
    return 0;
  }
  if (bl.touch[i]?.[j]) {
    return Math.min(bl.stop[i] ?? 0.45, bl.stop[j] ?? 0.45) * 0.92;
  }
  const d = unit(flat(sub(b, a)));
  return halfToward(bl, i, d) + halfToward(bl, j, mul(d, -1)) + AIR_CLOSE;
};

/**
 * Who a figure plays to: in a shot seen past someone in the foreground, that one (the court laughing at Kaito, the
 * King on his throne behind them too); else, of those on the side it faces (along the line), the nearest who faces
 * back at it (two side by side both facing the King play to the King, not to each other's shoulder), else the
 * nearest; none when it faces the lens.
 */
const partnersOf = (places: Placement[], feet: V3[], line: V3): number[] =>
  places.map((p, i) => {
    const past = places.findIndex(isFg);
    if (past >= 0 && past !== i && !isSilhouette(p)) {
      return past;
    }
    if (p.turn === 0 && !p.subject.flags.includes("right") && !p.subject.flags.includes("left")) {
      return -1;
    }
    const me = feet[i];
    if (!me) {
      return -1;
    }
    const sign = p.turn < 0 ? -1 : 1;
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    // (a hand put on someone goes on the nearest body it faces, whichever way that one is turned: a guard's grab is on
    // the man between the guards, not on the other guard past him)
    for (const back of contactOf(p) === null ? [true, false] : [false]) {
      for (const [j, other] of feet.entries()) {
        const q = places[j];
        if (j === i || !q) {
          continue;
        }
        // (one in the foreground, seen past, faces whoever the shot looks at whichever way the layout turned it; one
        // turned to nobody, square to the lens, can be played to from either side)
        const facesBack = q.subject.flags.includes("fg") || Math.sign(q.turn) === -sign || q.turn === 0;
        if (back && !facesBack) {
          continue;
        }
        const along = dot(sub(other, me), line) * sign;
        const d = dist2(other, me);
        if (along > -0.05 && d < bestD) {
          bestD = d;
          best = j;
        }
      }
      if (best >= 0) {
        break;
      }
    }
    return best;
  });

const facingsOf = (places: Placement[], feet: V3[], partner: number[], line: V3): V3[] =>
  places.map((p, i) => {
    const j = partner[i] ?? -1;
    const me = feet[i];
    const other = j >= 0 ? feet[j] : undefined;
    if (me && other && dist2(me, other) > 0.05) {
      return unit(flat(sub(other, me)));
    }
    return mul(line, p.turn < 0 ? -1 : 1);
  });

/** Where along the row each figure the script names stands, left to right: by its mark, else by the 2D layout's place. */
const rankOf = (p: Placement) => {
  const m = markOf(p);
  return m ? (MARK_AT[m] ?? 0) / 0.9 : (p.x - W / 2) / (W / 2);
};

/** Moves that close on someone, and moves that back off. */
const TOWARD = new Set(["lunge", "loom", "advance"]);
const AWAY: Record<string, number> = { recoil: 2.6, back: 4.5, stagger: 3, cower: 3 };
/** (In the cel finish a recoil is a half step back, the rest of it the body giving at the waist and the knees.) */
const RECOIL_AWAY_CEL = 1.5;
const awayOf = (verb: string): number => (verb === "recoil" && styleNow() === "cel" ? RECOIL_AWAY_CEL : (AWAY[verb] ?? 1));
/** The 2D staging's full reach of each move toward someone (stage.ts VERBS), in its head radii. */
const FULL: Record<string, number> = { lunge: 1.7, loom: 0.45 };
/** How far a move toward someone goes with nobody to stop it (metres). */
const OPEN: Record<string, number> = { lunge: 0.45, loom: 0.22 };
/** A loom goes no nearer than this, and no further than this (metres). */
const LOOM_MOST = 0.32;
/**
 * (the cel finish) A loom's trunk goes over the other and the chin comes down (stage.ts): its feet stop this much
 * further off than bodies at rest touch (m), the head and shoulders' lean and clear air past it, so neither a cape nor
 * an arm goes over the other body.
 */
const LOOM_AIR_CEL = 0.24;
/** An advance over the floor for each of the 2D staging's head radii. */
const ADVANCE_K = 3;
/** How much of the ground someone backs off a lunge or a loom covers again, after them (the trunk leans in for the rest). */
const FOLLOW = 0.55;
const FOLLOW_REACH = 0.9;
/**
 * Whoever shoves someone out of a doorway stands this far out of its spot, still inside the leaves' line (metres); the
 * one shoved is as the shot opens this far further out toward the room and this far along the line of action to the
 * side their mark gives, close enough that the shove is a step and a blow, and thrown (SHOVE_THROW) clear of the leaves.
 */
const DOOR_STEP = 0.1;
const DOOR_OUT = 0.7;
const DOOR_ASIDE = 0.7;
/** A shove's hands land as its lunge's feet do (stage.ts lungeBeatsOf: the wind-up and the drive), and throw whoever
 * they land on this far back (metres) over this long (seconds). */
const landsOf = (shot: Shot, p: Placement) => {
  const { wind, drive } = lungeBeatsOf(shot, p.subject);
  return wind + drive;
};
const SHOVE_THROW = 0.6;
const SHOVE_TAKES = 0.3;
/** ...and the one who throws it steps after it this far (metres) as the arms go out straight. */
const SHOVE_STEP = 0.15;
/** A fist thrown at a collar with a lunge takes hold as a shove lands, and yanks whoever it holds this far in to the
 * one holding it (metres), a stumble over this long (seconds): the hold is face to face, not at arm's length. */
const COLLAR_HAUL = 0.12;
const COLLAR_TAKES = 0.18;
/** Jitters (a struggle, a tremble) over the floor for each of its head radii. */
const SHAKE_K: Record<string, number> = { struggle: 1.6, tremble: 1 };

/** Block one shot of a scene, given where everyone already in the scene stands. */
const blockShot = (episode: Episode, shot: Shot, known: Map<string, Known>): Blocking => {
  const stage = stageOf(stageIdOf(episode, shot));
  const places = placeSubjects(shot);
  const keys = places.map((p) => keyOf(episode, p.subject.id));
  const looks = places.map((p) => lookOf(episode, p.subject.id));
  const fp = looks.map((l) => footprintOf(l));
  const yaw = places.map(yawOfPlace);
  const line = lineOf(stage);
  const crowned = places.some((p, i) => looks[i] === LOOK_TABLE.king || episode.cast[p.subject.id]?.look === "king");
  const row = rowOf(stage, shot, places, crowned);
  const floorAt = (p: V3): V3 => [p[0], stage.floor(p[0], p[2]), p[2]];
  const feet: (V3 | null)[] = places.map(() => null);
  const fixed = places.map(() => false);
  const onSeat = places.map(() => false);
  const wasKnown = places.map(() => false);
  // the set's own places: the crowned before the throne, a shape through the doors in the doorway, the scene's sitter
  // on the set's own seat
  const seat = stage.spots.seat;
  const sitter = seat ? seatTakerOf(episode, shot) : null;
  for (const [i, p] of places.entries()) {
    if (episode.cast[p.subject.id]?.look === "king" && stage.spots.throne) {
      feet[i] = stage.spots.throne;
      fixed[i] = true;
    } else if (isSilhouette(p) && stage.spots.doorway) {
      feet[i] = stage.spots.doorway;
      fixed[i] = true;
    } else if (seat && sitter !== null && keys[i] === sitter && writtenSeat(p)) {
      feet[i] = seat;
      fixed[i] = true;
      onSeat[i] = true;
    }
  }
  // (in a set with a doorway, whoever shoves someone out stands in it, the one shoved outside it, between it and the
  // room: the shot after can shut the doors on them where they stand. The one shoved is on the side of the doorway
  // the script marks (`@l` the lens's left of it), well off its middle and outside the leaves' line, so the lens can
  // stand beside the two and see the shove go across the frame, not straight down the doorway at it)
  const door = stage.spots.doorway;
  for (const [i, p] of places.entries()) {
    if (!door || feet[i] || known.has(keys[i] ?? "") || !gesturesOf(p).includes("push")) {
      continue;
    }
    const out = unit(flat(sub(stage.centre, door)));
    const from = floorAt(add(door, mul(out, DOOR_STEP)));
    feet[i] = from;
    fixed[i] = true;
    for (const [j, q] of places.entries()) {
      if (j !== i && !feet[j] && !isSilhouette(q) && !isFg(q) && !known.has(keys[j] ?? "")) {
        const m = markOf(q);
        const aside = m ? Math.sign(MARK_AT[m] ?? 0) || -Math.sign(p.turn) || -1 : q.x < p.x ? -1 : 1;
        feet[j] = floorAt(add(add(from, mul(out, DOOR_OUT)), mul(line, aside * DOOR_ASIDE)));
      }
    }
  }
  // whoever is already in the scene stays where they were (up off what they sat on: a step in front of it)
  for (const [i, p] of places.entries()) {
    const was = known.get(keys[i] ?? "");
    if (feet[i] || !was) {
      continue;
    }
    let at = was.at;
    if (was.sat && !sitting(p) && !p.subject.flags.includes("kneeling")) {
      at = add(at, mul(line, (p.turn < 0 ? -1 : 1) * OFF_SEAT * 0.4));
    }
    feet[i] = floorAt(at);
    wasKnown[i] = true;
  }
  // whoever is new: on the row, by mark or beside those already placed, in the order the script gives
  const order = places.map((_, i) => i).sort((a, b) => rankOf(places[a] as Placement) - rankOf(places[b] as Placement));
  const placedAny = feet.some((f) => f !== null);
  const fresh = order.filter((i) => !feet[i]);
  if (fresh.length > 0) {
    const toward = (p: Placement) => (p.subject.flags.includes("near") ? NEAR_B : p.subject.flags.includes("far") ? FAR_B : 0);
    if (!placedAny) {
      // nobody here yet: the row about its marks (or the scene's middle), each a natural distance from the last
      const marked = fresh.filter((i) => markOf(places[i] as Placement));
      let centre = 0;
      for (const i of marked) {
        centre += (MARK_AT[markOf(places[i] as Placement) ?? ""] ?? 0) / marked.length;
      }
      if (fresh.length === 1) {
        const p = places[fresh[0] ?? 0] as Placement;
        const m = markOf(p);
        centre = m ? (MARK_AT[m] ?? 0) : p.turn !== 0 ? -Math.sign(p.turn) * ALONE_OFF : 0;
      }
      // provisional, so the gaps can be read: all on the centre
      for (const i of fresh) {
        feet[i] = floorAt(add(stage.centre, mul(stage.side, toward(places[i] as Placement))));
      }
      const spans: number[] = [0];
      for (let k = 1; k < fresh.length; k += 1) {
        spans.push((spans[k - 1] ?? 0) + pairGap(places, fp, yaw, fresh[k - 1] ?? 0, fresh[k] ?? 0));
      }
      const mid = (spans[spans.length - 1] ?? 0) / 2;
      // (three or more stand in a shallow arc open to the scene's side, the ends a little nearer it than the middle:
      // people who gather round something, not a queue; in the cel finish)
      const arc = fresh.length >= 3 && styleNow() === "cel" ? ROW_ARC : 0;
      for (const [k, i] of fresh.entries()) {
        const off = (spans[k] ?? 0) - mid;
        const a = centre + off;
        const bow = arc * (off / Math.max(0.01, mid)) ** 2;
        feet[i] = floorAt(add(add(stage.centre, mul(row, a)), mul(stage.side, toward(places[i] as Placement) + bow)));
      }
    } else {
      // beside whoever is here: each new one on its side of the nearest placed one, in the script's order
      let holders = 0;
      for (const i of fresh) {
        const p = places[i] as Placement;
        const mine = rankOf(p);
        const placed = order.filter((j) => feet[j]);
        // the nearest placed neighbour in rank, and which side of it this one goes
        let near = placed[0] ?? -1;
        let best = Number.POSITIVE_INFINITY;
        for (const j of placed) {
          const d = Math.abs(rankOf(places[j] as Placement) - mine);
          if (d < best || (d === best && (fixed[near] ?? false))) {
            best = d;
            near = j;
          }
        }
        const anchor = feet[near] as V3;
        const theirs = rankOf(places[near] as Placement);
        let side = Math.sign(mine - theirs);
        if (side === 0) {
          // same rank: on the side it faces away from (it looks across at the other)
          side = p.turn > 0 ? -1 : p.turn < 0 ? 1 : 1;
        }
        // (a figure placed by the set, the King at his throne, is played to from in front of it, along the line)
        const along = fixed[near] ? line : row;
        const gap = pairGap(places, fp, yaw, side > 0 ? near : i, side > 0 ? i : near);
        // (one who comes to lay hold of someone already here takes them from a little behind, in the cel finish: a
        // man held between two guards is not three in a row)
        const holds = contactOf(p) !== null && !fixed[near] && styleNow() === "cel";
        const behind = holds ? -((grabsArm(p) ? HOLD_BEHIND_GRAB : HOLD_BEHIND) + holders * HOLD_STAGGER) : 0;
        holders += holds ? 1 : 0;
        feet[i] = floorAt(add(add(anchor, mul(along, side * gap)), mul(stage.side, toward(p) + behind)));
      }
    }
  }
  const all = feet.map((f) => f ?? stage.centre);
  const partner = partnersOf(places, all, line);
  const facing = facingsOf(places, all, partner, line);
  const bl: Blocking = {
    stage,
    places,
    feet: all,
    facing,
    partner,
    stop: places.map(() => 0),
    touch: places.map(() => places.map(() => false)),
    fp,
    yaw,
    keys,
    fixed,
    onSeat,
  };
  // the beats that bring two together: a grab at arm's length, a reach (a point, a hush) at a hand's length
  for (const [i, p] of places.entries()) {
    const j = partner[i] ?? -1;
    const c = contactOf(p);
    const r = reachingOf(p);
    if (j >= 0 && c !== null) {
      bl.touch[i] = bl.touch[i] ?? [];
      (bl.touch[i] as boolean[])[j] = true;
      (bl.touch[j] as boolean[])[i] = true;
      // (onto someone sitting on the floor too: from their feet, not stood on their legs, the trunk bowing over them
      // to reach down to them, engine/reach.ts)
      bl.stop[i] = c;
    } else if (j >= 0) {
      bl.stop[i] = r ?? 0;
    }
  }
  // a grab with no move to make it: the one who grabs stands at arm's length already
  for (const [i, p] of places.entries()) {
    const j = partner[i] ?? -1;
    const travels = (p.subject.moves ?? []).some((m) => TOWARD.has(m.verb));
    if (j < 0 || !bl.touch[i]?.[j] || travels || fixed[i] || contactOf(p) === null) {
      continue;
    }
    const me = all[i] as V3;
    const other = all[j] as V3;
    const d = dist2(me, other);
    const want = bl.stop[i] ?? d;
    if (d > want + 0.02) {
      all[i] = floorAt(add(other, mul(unit(flat(sub(me, other))), want)));
    }
  }
  // nobody stands inside anybody: two too close are pushed apart along the line between them, the newcomer first
  for (let pass = 0; pass < 4; pass += 1) {
    for (let i = 0; i < places.length; i += 1) {
      for (let j = i + 1; j < places.length; j += 1) {
        if (bl.touch[i]?.[j]) {
          continue;
        }
        const a = all[i] as V3;
        const b = all[j] as V3;
        // (two who were both here already stay as near as they were: only bodies inside each other part)
        const want = wasKnown[i] && wasKnown[j] ? minGap(bl, i, j) : restGap(bl, i, j);
        const d = dist2(a, b);
        if (d >= want - 0.01) {
          continue;
        }
        let dir = unit(flat(sub(b, a)));
        if (d < 1e-3) {
          dir = mul(row, Math.sign(rankOf(places[j] as Placement) - rankOf(places[i] as Placement)) || 1);
        }
        const short = want - d;
        // who gives way: not the set's own places, then whoever is new, then both alike
        let wi = fixed[i] ? 0 : wasKnown[i] && !wasKnown[j] ? 0.2 : 0.5;
        let wj = fixed[j] ? 0 : wasKnown[j] && !wasKnown[i] ? 0.2 : 0.5;
        if (wi + wj === 0) {
          continue;
        }
        const total = wi + wj;
        wi /= total;
        wj /= total;
        all[i] = floorAt(sub(a, mul(dir, short * wi)));
        all[j] = floorAt(add(b, mul(dir, short * wj)));
      }
    }
  }
  bl.feet = all;
  bl.facing = facingsOf(places, all, partner, line);
  return bl;
};

/** The distance two new to the scene stand apart, side by side along the row (the first on the left). */
const pairGap = (places: Placement[], fp: Footprint[], yaw: number[], left: number, right: number) => {
  const a = places[left];
  const b = places[right];
  const fa = fp[left];
  const fb = fp[right];
  if (!(a && b && fa && fb)) {
    return 0.7;
  }
  const aFaces = a.turn > 0 ? "front" : "back";
  const bFaces = b.turn < 0 ? "front" : "back";
  const talk = a.turn > 0 && b.turn < 0;
  const grab = (talk && (contactOf(a) ?? contactOf(b))) || null;
  if (grab !== null && !(a.subject.moves ?? []).some((m) => TOWARD.has(m.verb)) && !(b.subject.moves ?? []).some((m) => TOWARD.has(m.verb))) {
    return grab;
  }
  // a guard either side of someone, holding them: at arm's length whichever way they face
  const hold = contactOf(a) ?? contactOf(b);
  if (hold !== null && !(a.subject.moves ?? []).some((m) => TOWARD.has(m.verb))) {
    return hold;
  }
  return halfSeen(fa, yaw[left] ?? 0.6, a.turn === 0 ? "front" : aFaces) + halfSeen(fb, yaw[right] ?? 0.6, b.turn === 0 ? "front" : bFaces) + (talk ? AIR_TALK : AIR_SIDE);
};

/** Block every shot of the scene `shot` is in, in order, each from where the last left everyone; cached. */
export const blockingOf = (episode: Episode, shot: Shot): Blocking => {
  const done = blocks.get(shot);
  if (done) {
    return done;
  }
  const known = new Map<string, Known>();
  for (const s of sceneOf(episode, shot)) {
    if (s.object || !shotIn3d(s) || s.subjects.length === 0) {
      continue;
    }
    const bl = blocks.get(s) ?? blockShot(episode, s, known);
    blocks.set(s, bl);
    // where the shot leaves everyone: the next shot of the scene opens on it
    const end = feetAt(bl, s, Math.max(0, s.duration - 0.02));
    for (const [i, p] of bl.places.entries()) {
      const key = bl.keys[i] ?? p.subject.id;
      const gone = (p.subject.moves ?? []).some((m) => m.verb === "exit-l" || m.verb === "exit-r" || m.verb === "flee");
      if (gone) {
        known.delete(key);
        continue;
      }
      if (bl.fixed[i]) {
        // (whoever sat on the set's own seat is still there: up off it in a later shot, a step in front of it)
        if (bl.onSeat[i]) {
          known.set(key, { at: bl.feet[i] as V3, sat: true });
        }
        continue;
      }
      known.set(key, { at: end[i] ?? (bl.feet[i] as V3), sat: sitting(p) });
    }
  }
  return blocks.get(shot) ?? blockShot(episode, shot, new Map());
};

// ---------------------------------------------------------------- moves over the floor

/** What a lens needs to say for the moves that are about the frame: walking in or out of it, running into or out of depth. */
export type LensOf = { right: V3; fwd: V3; place: (i: number, feet: V3) => { x: number; u: number; z: number } | null };

/**
 * Everyone's feet at `t` seconds into the shot: where the blocking stands them, carried by their moves over the
 * floor and stopped at each other's bodies. With a lens, walking in and out of the frame and running into or out of
 * the room go as that lens sees them; without one (blocking a scene), they end where they began, or gone.
 */
export const feetAt = (bl: Blocking, shot: Shot, t: number, lens?: LensOf): V3[] => {
  const out: V3[] = bl.feet.map((f) => [...f] as V3);
  const toward: number[] = bl.places.map(() => 0);
  // how far each one has stepped back from whoever it plays to by its own moves away (a recoil, a cower, a step back):
  // someone lunging or looming at them keeps up with that, so a hand thrown at someone who flinches stays on them
  // how far each one has backed off along the floor by now, all told and by cowering alone
  const backOf = (i: number, only?: string): number => {
    const p = bl.places[i];
    const f = bl.facing[i] as V3;
    if (!p || (bl.partner[i] ?? -1) < 0 || !f) {
      return 0;
    }
    const facing = p.turn < 0 ? -1 : 1;
    let back = 0;
    for (const share of moveSharesAt(shot, p, t)) {
      if (share.verb in AWAY && (!only || share.verb === only)) {
        back -= (share.dx / Math.max(1, p.u)) * facing * HEAD_R * awayOf(share.verb);
      }
    }
    return Math.max(0, back);
  };
  const retreat = bl.places.map((_, i) => backOf(i));
  const shrink = bl.places.map((_, i) => backOf(i, "cower"));
  for (const [i, p] of bl.places.entries()) {
    const base = bl.feet[i] as V3;
    const f = bl.facing[i] as V3;
    const j = bl.partner[i] ?? -1;
    const other = j >= 0 ? bl.feet[j] : undefined;
    const gap = other ? dist2(base, other) : Number.POSITIVE_INFINITY;
    const facing = p.turn < 0 ? -1 : 1;
    let d: V3 = [0, 0, 0];
    for (const share of moveSharesAt(shot, p, t)) {
      // the move in its own head radii, + the way the figure faces
      const along = (share.dx / Math.max(1, p.u)) * facing;
      const verb = share.verb;
      const framed = verb.startsWith("enter-") || verb.startsWith("exit-") || verb === "flee" || verb === "approach";
      if (j < 0 && !framed) {
        // nobody to go at or back from: the move as the 2D staging draws it, across the lens, its own size (and a
        // figure that grows comes that much nearer the lens)
        d = add(d, mul(lens ? lens.right : lineOf(bl.stage), (share.dx / Math.max(1, p.u)) * HEAD_R));
        const seen = lens && share.grow !== 1 ? lens.place(i, base) : null;
        if (lens && seen) {
          d = add(d, mul(lens.fwd, (1 / share.grow - 1) * seen.z));
        }
        continue;
      }
      if (verb === "lunge" || verb === "loom") {
        const frac = along / (FULL[verb] ?? 1);
        let reach = OPEN[verb] ?? 0.3;
        if (other) {
          const stop = bl.stop[i] || minGap(bl, i, j) + (verb === "loom" ? (stagingCel() ? LOOM_AIR_CEL : 0.03) : 0);
          reach = Math.max(0, gap - stop);
          if (verb === "loom") {
            reach = Math.min(reach, LOOM_MOST);
          }
        }
        d = add(d, mul(f, frac * reach));
        // ...and once it is thrown, it goes after them as they back off from it: a step after their feet, the rest of
        // the way by leaning in (a recoil throws the head back further than the feet, and a lunge throws the trunk in)
        // (a shove does not: it is a blow, and the one shoved goes back from it; only someone cowering from it, who
        // shrinks away on the spot, is followed down)
        if (other && share.s >= 0 && bl.partner[j] === i) {
          const away = gesturesOf(p).includes("push") ? shrink[j] : retreat[j];
          // (a finger thrown at a face keeps nearly all the way after it: the feet step in, the arm stays bent)
          d = add(d, mul(f, (away ?? 0) * (reachingOf(p) !== null ? FOLLOW_REACH : FOLLOW)));
        }
        toward[i] = Math.max(toward[i] ?? 0, frac);
      } else if (verb === "advance") {
        d = add(d, mul(f, along * HEAD_R * ADVANCE_K));
      } else if (verb in AWAY) {
        d = add(d, mul(f, along * HEAD_R * awayOf(verb)));
      } else if (verb in SHAKE_K) {
        d = add(d, mul(f, along * HEAD_R * (SHAKE_K[verb] ?? 1)));
      } else if (lens && (verb.startsWith("enter-") || verb.startsWith("exit-"))) {
        // across the frame and out of it: the 2D staging's walk, from where this lens sees the figure stand
        const seen = lens.place(i, base);
        if (seen) {
          const own = moveSharesAt(shot, { ...p, x: seen.x, u: seen.u }, t).find((m) => m.verb === verb);
          d = add(d, mul(lens.right, ((own?.dx ?? 0) / Math.max(1, seen.u)) * HEAD_R));
        }
      } else if (lens && (verb === "flee" || verb === "approach")) {
        const seen = lens.place(i, base);
        if (seen) {
          d = add(d, mul(lens.fwd, (1 / Math.max(0.05, share.depth) - 1) * seen.z));
        }
      }
    }
    out[i] = add(base, flat(d));
  }
  // a shove lands as a blow: whoever is shoved is thrown back off it, away from the hands, half a metre and more in
  // under a third of a second, and stays where it is thrown
  for (const [k, p] of bl.places.entries()) {
    const j = bl.partner[k] ?? -1;
    const at = j >= 0 ? out[j] : undefined;
    if (!at || !gesturesOf(p).includes("push")) {
      continue;
    }
    const lunge = moveSharesAt(shot, p, t).find((m) => m.verb === "lunge");
    const since = lunge ? lunge.s - landsOf(shot, p) : -1;
    if (since <= 0) {
      continue;
    }
    const dir = unit(flat(sub(bl.feet[j] as V3, bl.feet[k] as V3)));
    // (slow off the hands, then away: for its first tenth of a second the hands go with it, the arms straightening)
    const k3 = clamp(since / SHOVE_TAKES);
    const thrown = k3 * k3 * (3 - 2 * k3);
    out[j] = add(at, mul(dir, SHOVE_THROW * thrown));
    out[k] = add(out[k] as V3, mul(dir, SHOVE_STEP * thrown));
  }
  // (in the cel finish) a collar taken with a lunge is a yank: whoever is held stumbles in to the fist, and the two
  // stand nearer than the hold was taken at
  const hauled = new Map<string, number>();
  for (const [k, p] of bl.places.entries()) {
    const j = bl.partner[k] ?? -1;
    const at = j >= 0 ? out[j] : undefined;
    const from = out[k];
    if (!(stagingCel() && at && from && gesturesOf(p).includes("collar"))) {
      continue;
    }
    const lunge = moveSharesAt(shot, p, t).find((m) => m.verb === "lunge");
    const since = lunge ? lunge.s - landsOf(shot, p) : -1;
    if (since <= 0) {
      continue;
    }
    const k3 = clamp(since / COLLAR_TAKES);
    const yanked = COLLAR_HAUL * k3 * k3 * (3 - 2 * k3);
    const dir = unit(flat(sub(from, at)));
    out[j] = add(at, mul(dir, yanked));
    hauled.set(`${Math.min(j, k)}:${Math.max(j, k)}`, dist2(out[j] as V3, from) - 0.01);
  }
  // bodies stop at each other: whoever is moving in on the other gives way
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < out.length; i += 1) {
      for (let j = i + 1; j < out.length; j += 1) {
        const a = out[i] as V3;
        const b = out[j] as V3;
        const want = Math.min(minGap(bl, i, j), hauled.get(`${i}:${j}`) ?? Number.POSITIVE_INFINITY);
        const d = dist2(a, b);
        const was = dist2(bl.feet[i] as V3, bl.feet[j] as V3);
        if (d >= want || d >= was) {
          continue;
        }
        const short = Math.min(want, was) - d;
        if (short <= 0) {
          continue;
        }
        const dir = unit(flat(sub(b, a)));
        const mi = dist2(a, bl.feet[i] as V3);
        const mj = dist2(b, bl.feet[j] as V3);
        const wi = mi + mj > 1e-6 ? mi / (mi + mj) : 0.5;
        out[i] = sub(a, mul(dir, short * wi));
        out[j] = add(b, mul(dir, short * (1 - wi)));
      }
    }
  }
  return out.map((p) => [p[0], bl.stage.floor(p[0], p[2]), p[2]] as V3);
};

/** Two figures' clear gap on the floor (metres between their bodies, toward each other; negative where they overlap). */
export const floorGap = (bl: Blocking, feet: V3[], i: number, j: number) => {
  const a = feet[i];
  const b = feet[j];
  if (!(a && b)) {
    return Number.POSITIVE_INFINITY;
  }
  const d = unit(flat(sub(b, a)));
  return dist2(a, b) - halfToward(bl, i, d) - halfToward(bl, j, mul(d, -1));
};

