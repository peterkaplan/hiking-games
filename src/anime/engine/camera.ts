import { hasDragon } from "./dragon";
import { type Vec3, viewOf, type WorldCam } from "../render/set3d/index";
import { LOOK_TABLE } from "../render/looks";
import { styleNow } from "../render/style";
import { type Blocking, blockingOf, FAR_B, feetAt, grabsArm, HUGE, halfSeen, holdsOn, type LensOf, minGap, NEAR_B } from "./blocking";
import { focusOf, H, OVERLAYS, type Placement, placeSubjects, W } from "./layout";
import { episodeKeyOf, type Stage, setIdOf, shotIn3d, stageIdOf, stageOf } from "./marks";
import { FEMALE, MALE, skeleton } from "./rig";
import { type Blow, type LeafPush, PICK_GESTURE, type FloorPick, reachHands } from "./reach";
import { doorOpenAt } from "../render/backgrounds";
import { captionTimeOf, propsAt, type Staged, stageAt } from "./stage";
import { propOfMove } from "./vocab";
import { bodyMode } from "../render/body-mode";
import { modelled } from "../render/body3d/index";
import type { Episode, Shot } from "./types";
import { clamp, easeOutExpo, fxTime, lerp, noise, smooth } from "./util";
import { BLOW_DRIVE, BLOW_WIND, blowTimes, turnTime } from "./acting";
import { SLIME } from "./slime";
import { yawFor } from "./body";

/**
 * ONE WORLD CAMERA PER SHOT. A shot in a 3D set is photographed through a
 * real lens standing in the set (render/set3d), and its figures stand on the
 * set's floor where that lens sees them. Everything is derived from what the
 * script already says:
 *
 * - the location gives the set and how a scene is staged in it (marks.ts);
 * - the framing gives the lens and the distance: the 2D layout's figure sizes
 *   and places (layout.ts placeSubjects, the composition the captions, the
 *   balloons and the Reels/Shorts safe areas were made for) are kept, and the
 *   lens is stood where it sees them so: a head radius of 0.1 m at `u` px is
 *   HEAD_R * focal / u metres off;
 * - the camera keeps to one side of the line of action (marks.ts `side`); a
 *   single is seen from the side it faces, so its reverse is the other end of
 *   the room behind the other figure, and a two-shot is seen square on; a
 *   figure in the foreground (`fg`) is someone the lens stands behind, and the
 *   lens rises until that shoulder sits where the layout puts it (an
 *   over-the-shoulder looks down past it);
 * - `low` stands the lens about 0.55 m off the floor looking up, `high` about
 *   2.7 m looking down;
 * - the moves move the camera: a push (zoom-in, punch-in) or a pull
 *   (zoom-out) dollies along the line to the figure in focus, so it stays
 *   where it is in the frame while the room opens or closes behind it;
 *   snap-zoom changes the lens; pans and a whip turn the camera; rise cranes
 *   it up with the aim kept; follow trucks it with the figure; handheld is a
 *   small slow noise on where it stands and where it looks; a shake or an
 *   impact jolts the aim. A shot with no move is locked off.
 *
 * Figures: each placement of the 2D staging (stageAt, with its moves) is
 * stood on the floor through the shot's resting lens (where it stands, how
 * far off), then seen through the lens of the instant: its size from its
 * distance, its place from its hips, its lean from the converging verticals.
 */

/** A drawn figure's head radius, in metres: the 2D sets' lens put a 60 px head 4 m off through a 2380 px lens. */
export const HEAD_R = 0.1;

/** The lens for each framing: focal length in px of the 1920-high frame (2380 is the 2D sets' own, about 44 degrees). */
const FOCAL: Record<string, number> = { WS: 2380, MS: 3000, CU: 3400, ECU: 3800 };
/**
 * How much wider than its framing's lens the shot being set up is shot (1: the framing's own). Where the distance a
 * framing wants would stand the lens past the walls of a set's room (marks.ts `room`), it stands nearer, inside them,
 * on a lens that much wider, so its figures keep their size and their places in the frame (setupOf, keptInRoom).
 */
let widen = 1;
/** The widest the lens is made to keep inside a room (times the framing's focal length); past it, it is moved in. */
const WIDEST = 0.35;
/** The focal length (px) of a framing's lens, as widened for the shot being set up. */
const focalFor = (framing: string) => (FOCAL[framing] ?? 3000) * widen;
/** How far round toward the way a lone figure faces the lens swings off square to the line (radians). */
const SWING: Record<string, number> = { WS: 0.3, MS: 0.5, CU: 0.45, ECU: 0.4 };
/** ...and for an over-the-shoulder, behind the shoulder of the figure in front. */
const OTS_SWING = 0.62;
/** The lens's height off the floor for a wide shot, and below the head of the figure in focus for a closer one. */
const WIDE_HEIGHT = 1.3;
const UNDER_HEAD: Record<string, number> = { MS: 0.2, CU: 0.12, ECU: 0.06 };
const LOW = 0.55;
const HIGH = 2.7;
/** A lens looking past a lone figure in the foreground stands this far over its head (m). */
const PAST_ABOVE = 0.1;
/** How much of the frame's height a doorway someone is seen through fills. */
const DOORWAY_FILL = 0.62;
/** How far off what a figure alone in the foreground looks at stands, when it is not a doorway (m). */
const LOOK_AWAY = 14;
/** How far from what it looks at (a set's `looked` spot) a figure alone in the foreground stands (m). */
const LOOKED_FROM = 2;
/**
 * How far across the frame a hand goes from the head, for an arm held out to the side a figure faces (in the head's
 * own units, from the rendered frames), and how far in from the frame's edge it stays (px); the head itself goes no
 * nearer its back edge than BODY_HALF.
 */
const REACH: Record<string, number> = { thrust: 5.8, point: 5 };
const REACH_EDGE = 30;
const BODY_HALF = 2.8;

/** The furthest a lone figure's arm goes out to the side it faces in the shot, in head units (0 for none). */
const reachOf = (p: Placement) => {
  const s = p.subject;
  const names = [s.pose, s.pose2 ?? "", ...(s.poses ?? []).map((b) => b.name)];
  return Math.max(0, ...names.map((n) => REACH[n] ?? 0));
};
/** How fast a walk and a run on the spot go over the floor (m/s): a stride a second walking, nearly two running. */
const WALK_SPEED = 1.3;
const RUN_SPEED = 3.6;

export type V3 = Vec3;

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => mul(a, 1 / (len(a) || 1));

/** A lens's axes as three.js makes them (lookAt with +y up, then turned by its roll): right, up, back. */
export const axesOf = (cam: WorldCam) => {
  const back = unit(sub(cam.pos, cam.target));
  let right = unit(cross(cam.up ?? [0, 1, 0], back));
  let up = cross(back, right);
  if (cam.roll) {
    const c = Math.cos(-cam.roll);
    const s = Math.sin(-cam.roll);
    const r2 = add(mul(right, c), mul(up, s));
    const u2 = add(mul(right, -s), mul(up, c));
    right = r2;
    up = u2;
  }
  return { right, up, back };
};

/** The focal length of a lens in px of the 1920-high frame. */
export const focalOf = (cam: WorldCam) => H / 2 / Math.tan((cam.fovY * Math.PI) / 360);

const fovOf = (focal: number) => (2 * Math.atan(H / 2 / focal) * 180) / Math.PI;

/** Where a world point lands in the 1080 x 1920 frame, and how far in front of the lens it is (null behind it). */
export const project = (cam: WorldCam, p: V3): { x: number; y: number; depth: number } | null => {
  const { right, up, back } = axesOf(cam);
  const d = sub(p, cam.pos);
  const z = -dot(d, back);
  if (z <= 0.01) {
    return null;
  }
  const f = focalOf(cam);
  return { x: W / 2 + (f * dot(d, right)) / z, y: H / 2 - (f * dot(d, up)) / z, depth: z };
};

/** A lens at `pos` aimed so its axis runs `yaw` round from +z toward +x and `pitch` up from level. */
const aimed = (pos: V3, yaw: number, pitch: number, fovY: number, roll = 0): WorldCam => ({
  pos,
  target: add(pos, [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]),
  fovY,
  ...(roll ? { roll } : {}),
});

const yawOf = (d: V3) => Math.atan2(d[0], d[2]);

/**
 * The lens at `pos` turned so that the world point `p` lands at (x, y) in the frame. Starts aimed straight at it,
 * then turns by what is left over, a few times (a lens's yaw and pitch do not quite part).
 */
const aimAt = (pos: V3, p: V3, x: number, y: number, fovY: number, roll = 0): WorldCam => {
  const d = sub(p, pos);
  let yaw = yawOf(d);
  let pitch = Math.atan2(d[1], Math.hypot(d[0], d[2]));
  const f = H / 2 / Math.tan((fovY * Math.PI) / 360);
  for (let i = 0; i < 4; i += 1) {
    const q = project(aimed(pos, yaw, pitch, fovY, roll), p);
    if (!q) {
      break;
    }
    // (yaw grows toward +x, which is the lens's left: a point right of its place wants the lens turned right, yaw
    // down; a point above its place wants the lens tipped up)
    yaw -= Math.atan((q.x - x) / f);
    pitch += Math.atan((y - q.y) / f);
  }
  return aimed(pos, yaw, pitch, fovY, roll);
};

const buildOf = (episode: Episode, id: string) => (LOOK_TABLE[episode.cast[id]?.look ?? ""]?.male ? MALE : FEMALE);

const isFg = (p: Placement) => p.subject.flags.includes("fg");

/** A figure stood in the world: where its feet are (on the floor), and how tall it stands to its head's centre. */
export type Stood = { feet: V3; tall: number };

/** The shot's lens as set up, before any move, and where each of its figures stands. */
type Setup = {
  stage: Stage;
  rest: WorldCam;
  focal: number;
  /** the figure the lens is on (index into the placements), and where its head is */
  focus: number;
  focusHead: V3;
  /** where the figure in focus stands (its feet): the next shot of it in the scene stands it there again */
  anchor: V3;
  /** the lens's horizontal axes at rest: what a placement's x and size are read through */
  fwd: V3;
  right: V3;
  /** the placements the lens was set up for (placeSubjects) */
  base: Placement[];
  /** the figure seen past in the foreground (index), and where its head stands in the world at rest */
  past: { index: number; head: V3 } | null;
  /**
   * a walk or a run on the spot: that figure (index) goes forward over the floor at `v` (m/s), the lens at `lens`
   * (with it, for a walk across the frame; a little after it, for one walking away)
   */
  carry: { index: number; v: V3; lens: V3 } | null;
  /** a figure alone in the foreground: the shot is what it looks at, and a push is the lens's, not a dolly into its head */
  alonePast: boolean;
  /** the figure in focus moved across the frame (px) and made smaller (times) to keep an outheld hand in the frame */
  reframe: { index: number; dx: number; k: number } | null;
  /** the people stood in the room before the lens (engine/blocking.ts), when the world staging is on; null: stood through the lens from the 2D layout */
  world: WorldStage | null;
  /** the shoulder seen past was stood by the lens (the layout's over-the-shoulder), not by the blocking */
  pastByLens?: boolean;
  /**
   * figures the lens has cheated for this shot only, each moved `by` (m, on the floor) from where the blocking stands
   * it: the shoulder of an over-the-shoulder, toward the lens along its line; two who stand level in a wide shot that
   * looks along their line, turned about their middle to stand across it. The blocking keeps them where they were.
   */
  cheats?: Cheat[];
};

/** A figure moved for one shot by the lens (Setup.cheats). */
export type Cheat = { index: number; by: V3; why: "shoulder" | "wide" | "depth" };

/** The shot's blocking, and how tall each of its figures stands to its head's centre (m). */
type WorldStage = { shot: Shot; bl: Blocking; tall: number[] };

declare const __STAGING_ENV__: string | undefined;
const STAGING_ENV = typeof __STAGING_ENV__ === "string" ? __STAGING_ENV__ : "";

/**
 * People stand in the room (engine/blocking.ts) and the lens frames them: the cel finish's 3D sets only, unless
 * `STAGING=old` asks for the lens stood for the 2D layout's places as before. The printed finishes and the page
 * never come here.
 */
export const stagingOn = () => styleNow() === "cel" && STAGING_ENV !== "old";

const setups = new WeakMap<Shot, Setup>();

/** Where a placement (x across, u its size) stands through a lens at rest: on the floor, so far off (or `far` metres). */
const standOf = (s: Pick<Setup, "rest" | "focal" | "fwd" | "right" | "stage">, x: number, u: number, tall: number, far: number | null = null): Stood => {
  const depth = far ?? (HEAD_R * s.focal) / Math.max(1, u);
  const across = ((x - W / 2) / s.focal) * depth;
  const at = add(add(s.rest.pos, mul(s.fwd, depth)), mul(s.right, across));
  const y = s.stage.floor(at[0], at[2]);
  return { feet: [at[0], y, at[2]], tall };
};

/** An empty set (an insert, a set with nobody in it): its own view, the lens longer for a closer framing. */
const emptySetup = (stage: Stage, shot: Shot): Setup => {
  const view = viewOf(stage.handle);
  const k = { WS: 1, MS: 1.5, CU: 2, ECU: 2.6 }[shot.framing] ?? 1;
  const focal = focalOf(view) * k;
  let rest: WorldCam = { pos: view.pos, target: view.target, fovY: fovOf(focal) };
  if (hasDragon(shot)) {
    // the dragon alone is seen from low on the road, the lens tipped up at it: the sky behind it, the ground low in the frame
    const f = unit([view.target[0] - view.pos[0], 0, view.target[2] - view.pos[2]]);
    const pos: V3 = [view.pos[0], 0.5, view.pos[2]];
    rest = { pos, target: [pos[0] + f[0] * 10, 0.5 + 10 * Math.tan((8 * Math.PI) / 180), pos[2] + f[2] * 10], fovY: fovOf(focal) };
  }
  const { right, back } = axesOf(rest);
  return {
    stage,
    rest,
    focal,
    focus: -1,
    focusHead: rest.target,
    anchor: rest.target,
    fwd: unit([-back[0], 0, -back[2]]),
    right: unit([right[0], 0, right[2]]),
    base: [],
    past: null,
    carry: null,
    alonePast: false,
    reframe: null,
    world: null,
  };
};

/** Seen from behind: it stands with its back to the lens, or runs away from it. */
const fromBehind = (p: Placement) => (p.subject.moves ?? []).some((m) => m.verb === "away" || m.verb === "flee");

/** Moves that take a figure across the frame or into it: with one of these a walk is not on the spot. */
const TRAVELS = new Set(["enter-l", "enter-r", "exit-l", "exit-r", "advance", "back", "flee", "approach"]);

/** How much of a walk away the lens follows: it lets the figure go, so it recedes down the set. */
const AWAY_FOLLOW = 0.25;

/**
 * A walk or a run on the spot (stage.ts: the figure stays on its mark, the camera moving with it): in a world that
 * is the figure going forward over the floor, toward the lens or across it as it faces, and the lens keeping pace, so
 * its feet stay where they fall and the set goes by; walking away, its back to the lens, the lens lets it go and it
 * gets smaller toward the end of the set, the floor barely moving under it.
 */
const carryOf = (lead: Placement, s: Pick<Setup, "fwd" | "right">): { v: V3; lens: V3 } | null => {
  const verbs = (lead.subject.moves ?? []).map((m) => m.verb);
  const kind = verbs.includes("run") ? "run" : verbs.includes("walk") ? "walk" : null;
  if (!kind || verbs.some((v) => TRAVELS.has(v))) {
    return null;
  }
  const speed = kind === "run" ? RUN_SPEED : WALK_SPEED;
  if (fromBehind(lead)) {
    const v = mul(s.fwd, speed);
    return { v, lens: mul(v, AWAY_FOLLOW) };
  }
  const v = lead.turn === 0 || lead.subject.flags.includes("front") ? mul(s.fwd, -speed) : mul(s.right, Math.sign(lead.turn) * speed);
  return { v, lens: v };
};

/** How far round a single in a dialogue exchange is seen: from beside the one it speaks to, looking along the line. */
const EXCHANGE_SWING = 1.05;
/** A set-up repeated on a cut is stepped round this far (radians, on the same side of the line) and stands this much lower (m). */
const STEP_SWING = 0.5;
const STEP_DROP = 0.22;
/** An over-the-shoulder lens stands at most this far over the head it looks past (m). */
const OTS_CAP = 0.75;
/** How clear of the shoulder in front a face is kept: the gap, in the face's head radii. */
const OTS_CLEAR = 0.25;
/** How far round its place a shoulder's head seen from above and near is drawn, hair and all, in its head radii. */
const OTS_HEAD = 1.8;

const placed = new WeakMap<Shot, Placement[]>();
const placesOf = (shot: Shot) => {
  const done = placed.get(shot);
  if (done) {
    return done;
  }
  const p = placeSubjects(shot);
  placed.set(shot, p);
  return p;
};

/** The one figure of a single (one figure, nobody seen past), else null. */
const singleOf = (shot: Shot): Placement | null => {
  const base = placesOf(shot);
  return base.length === 1 && base[0] && !isFg(base[0]) ? base[0] : null;
};

/** The run of shots in one place that `shot` is in: its scene. */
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

/**
 * A single in a dialogue exchange: someone else in the scene has a closer single of their own facing back the other
 * way. Each side of it is seen from beside the other, so each has its own piece of the place behind it (the king the
 * dais and his throne, the one before him the hall and its doors).
 */
const inExchange = (episode: Episode, shot: Shot, lead: Placement) =>
  shot.framing !== "WS" &&
  lead.turn !== 0 &&
  sceneOf(episode, shot).some((other) => {
    if (other === shot || other.framing === "WS" || other.object) {
      return false;
    }
    const o = singleOf(other);
    return Boolean(o && o.subject.id !== lead.subject.id && o.turn !== 0 && !o.subject.flags.includes("front") && Math.sign(o.turn) === -Math.sign(lead.turn));
  });

const hasWindow = (shot: Shot) => shot.lines.some((l) => l.kind === "system");

/**
 * Which set-up of a repeated single this is: a cut from a single to the same single (same place, same framing, same
 * figure) is a real change of angle, alternating between two, unless all the cut brings is a window popping up over
 * the held picture, which keeps the lens. 0 for the first set-up, 1 for the other.
 */
const stepOf = (episode: Episode, shot: Shot): number => {
  const prev = episode.shots[shot.index - 1];
  const lead = singleOf(shot);
  const was = prev ? singleOf(prev) : null;
  if (!(prev && lead && was) || prev.location !== shot.location || prev.framing !== shot.framing || was.subject.id !== lead.subject.id || prev.object) {
    return 0;
  }
  const before = stepOf(episode, prev);
  return hasWindow(shot) && !hasWindow(prev) ? before : 1 - before;
};

/** The nearest earlier shot of the scene that is on the same figure: it stands there again. */
const sameLeadBefore = (episode: Episode, shot: Shot, id: string): Shot | null => {
  for (let i = shot.index - 1; i >= 0; i -= 1) {
    const other = episode.shots[i];
    if (!other || other.location !== shot.location) {
      return null;
    }
    if (other.object || !shotIn3d(other)) {
      continue;
    }
    const lead = focusOf(placesOf(other));
    if (!lead) {
      continue;
    }
    return lead.subject.id === id && !isFg(lead) ? other : null;
  }
  return null;
};

const lookOf = (episode: Episode, p: Placement) => episode.cast[p.subject.id]?.look ?? "";

const setupOf = (episode: Episode, shot: Shot): Setup => {
  const done = setups.get(shot);
  if (done) {
    return done;
  }
  // (another shot set up on the way, the scene's last shot of the same figure, is shot on its own framing's lens)
  const was = widen;
  widen = 1;
  try {
    const build = () => (stagingOn() && !shot.subjects.some((x) => x.flags.includes("lying")) ? setupWorld(episode, shot) : setupPlaced(episode, shot, null));
    const s = keptInRoom(build);
    setups.set(shot, s);
    return s;
  } finally {
    widen = was;
  }
};

/** Whether a lens at `p` stands inside a set's room (x and z). */
const insideRoom = (room: NonNullable<Stage["room"]>, p: V3) => p[0] >= room.min[0] && p[0] <= room.max[0] && p[2] >= room.min[1] && p[2] <= room.max[1];

/** A point moved the least way into a set's room (x and z), its height kept. */
const intoRoom = (room: NonNullable<Stage["room"]>, p: V3): V3 => [clamp(p[0], room.min[0], room.max[0]), p[1], clamp(p[2], room.min[1], room.max[1])];

/**
 * The shot's setup with its lens inside the set's room, where the set gives one: as built, if it stands inside; else
 * built again on a wider lens (`widen`), the widest that still frames as the framing asks and stands inside, which puts
 * the lens nearer on much the same line, its figures the same size in the frame. Where even the widest stands outside,
 * the lens is moved into the room, turned and opened to keep the heads it framed in the frame (movedIntoRoom).
 */
const keptInRoom = (build: () => Setup): Setup => {
  const s = build();
  const room = s.stage.room;
  if (!room || insideRoom(room, s.rest.pos)) {
    return s;
  }
  if (s.focus < 0) {
    return movedIntoRoom(room, s);
  }
  widen = WIDEST;
  let best = build();
  if (!insideRoom(room, best.rest.pos)) {
    return movedIntoRoom(room, s);
  }
  let lo = WIDEST;
  let hi = 1;
  for (let i = 0; i < 14; i += 1) {
    const mid = (lo + hi) / 2;
    widen = mid;
    const t = build();
    if (insideRoom(room, t.rest.pos)) {
      lo = mid;
      best = t;
    } else {
      hi = mid;
    }
  }
  return best;
};

/** How far in from the frame's sides (px) a lens moved into the room keeps the heads it framed, unless one stood further out. */
const ROOM_KEEP_X = 0.15 * W;
const ROOM_KEEP_Y = 0.08 * H;
/** The widest (degrees, top to bottom) a lens moved into the room opens to keep its heads in the frame. */
const ROOM_FOV_MAX = 80;

/** Where the heads of the setup's blocking stand (with the lens's cheats), or only the head in focus, stood by the lens. */
const headsOf = (s: Setup): V3[] => {
  const w = s.world;
  if (!w) {
    return [s.focusHead];
  }
  return cheated(s.stage, w.bl.feet, s.cheats ?? []).map((f, i) => add(f, [0, w.tall[i] ?? 1.5, 0]));
};

/** Whether a head seen at `q` lands where it was (`was`) or further in, inside the frame's kept margins. */
const keptIn = (q: { x: number; y: number } | null, was: { x: number; y: number }) =>
  q !== null &&
  q.x >= Math.min(was.x, ROOM_KEEP_X) &&
  q.x <= Math.max(was.x, W - ROOM_KEEP_X) &&
  q.y >= Math.min(was.y, ROOM_KEEP_Y) &&
  q.y <= Math.max(was.y, H - ROOM_KEEP_Y);

/**
 * The setup's lens moved into the room and turned so the heads it framed keep their middle where it was in the frame,
 * opened wider (up to ROOM_FOV_MAX) until each of them is still in the frame: nearer the frame's middle than 15% of its
 * width from a side, or where it stood if that was further out (the shoulder of an over-the-shoulder, at the edge).
 */
const movedIntoRoom = (room: NonNullable<Stage["room"]>, s: Setup): Setup => {
  const pos = intoRoom(room, s.rest.pos);
  const roll = s.rest.roll ?? 0;
  const framed = headsOf(s).flatMap((h) => {
    const q = project(s.rest, h);
    return q && q.x > -0.2 * W && q.x < 1.2 * W && q.y > -0.1 * H && q.y < 1.1 * H ? [{ h, q }] : [];
  });
  if (framed.length === 0) {
    const target = add(s.rest.target, sub(pos, s.rest.pos));
    return { ...s, rest: { ...s.rest, pos, target } };
  }
  const n = framed.length;
  const mid = mul(framed.reduce<V3>((a, f) => add(a, f.h), [0, 0, 0]), 1 / n);
  const midX = framed.reduce((a, f) => a + f.q.x, 0) / n;
  const midY = framed.reduce((a, f) => a + f.q.y, 0) / n;
  let fovY = s.rest.fovY;
  let rest = aimAt(pos, mid, midX, midY, fovY, roll);
  while (fovY < ROOM_FOV_MAX && !framed.every((f) => keptIn(project(rest, f.h), f.q))) {
    fovY = Math.min(ROOM_FOV_MAX, fovY * 1.06);
    rest = aimAt(pos, mid, midX, midY, fovY, roll);
  }
  const { right, back } = axesOf(rest);
  return { ...s, rest, focal: focalOf(rest), fwd: unit([-back[0], 0, -back[2]]), right: unit([right[0], 0, right[2]]) };
};

/** The figures the shot's lens cheats (Setup.cheats): which, how far (m, on the floor) from their blocked place, and why. */
export const cheatsOf = (episode: Episode, shot: Shot): Cheat[] => setupOf(episode, shot).cheats ?? [];

/**
 * The lens set up for the shot's 2D layout: its figure in focus (or the crowned) at the layout's place and size. With
 * a blocking (`world`) the figure stands where the scene's blocking has it, and only the lens comes from the layout.
 */
const setupPlaced = (episode: Episode, shot: Shot, given: WorldStage | null): Setup => {
  const stage = stageOf(stageIdOf(episode, shot));
  const base = placesOf(shot);
  const lead = focusOf(base);
  if (!lead) {
    return emptySetup(stage, shot);
  }
  const focus = base.indexOf(lead);
  // a figure alone in the foreground: the shot is what it looks at, seen past it from just behind its head
  const alonePast = isFg(lead);
  // (alone in the foreground, the figure is stood by the lens, as before)
  const world = alonePast ? null : given;
  const focal = focalFor(shot.framing);
  const fovY = fovOf(focal);
  const cast = base.filter((p) => !isFg(p));
  const past = base.find(isFg);
  // the figure the lens is stood by: whoever wears the crown, where the set has a throne for them (the rest of the
  // shot stands round them as the layout spreads them), else the figure in focus
  const crowned = stage.spots.throne ? cast.find((p) => lookOf(episode, p) === "king") : undefined;
  const pivot = crowned ?? lead;
  const flags = pivot.subject.flags;
  const pivotIndex = base.indexOf(pivot);
  const tall = world ? headTall(world, pivotIndex, shot.framing) : buildOf(episode, pivot.subject.id).floorY * HEAD_R;
  const inDoorway = flags.includes("silhouette") && Boolean(stage.spots.doorway);
  const exchange = !past && cast.length === 1 && inExchange(episode, shot, lead);
  const step = cast.length === 1 && !past ? stepOf(episode, shot) : 0;
  // the side the lens looks from: square to the line, swung toward the way a lone figure faces (round to beside the
  // one it speaks to in an exchange; behind the shoulder of one in the foreground); a shape in a doorway is seen
  // square on, the lit doorway framing it; a wide shot is the scene's master, square to the line whoever is in it,
  // unless the set sees its line-ups along itself
  const facing = pivot.turn === 0 || flags.includes("front") || alonePast || inDoorway || fromBehind(pivot) ? 0 : Math.sign(pivot.turn);
  let a: number;
  if (past && !alonePast) {
    a = OTS_SWING * facing;
  } else if (shot.framing === "WS") {
    const who = { crowned: Boolean(crowned), count: cast.length, summoning: shot.fx.includes("magic-circle") || shot.subjects.some((x) => x.id === "crowd") };
    a = (stage.wide?.(who) ?? 0) + 0;
  } else if (cast.length === 1) {
    const swing = exchange ? EXCHANGE_SWING : (SWING[shot.framing] ?? 0.4);
    // (a repeat steps round: toward square in an exchange, further round otherwise)
    a = (swing + (step ? (exchange ? -STEP_SWING : STEP_SWING) : 0)) * facing;
  } else {
    a = 0;
  }
  let toCam = unit(add(mul(stage.side, Math.cos(a)), mul(stage.right, Math.sin(a))));
  // ...but past a figure alone in the foreground at what the set has for it to look at, from where it stood last
  const looked = alonePast && cast.length === 0 && !stage.arch ? (stage.spots.looked ?? null) : null;
  let lookedFrom: V3 | null = null;
  if (looked) {
    const before = sameLeadBefore(episode, shot, lead.subject.id);
    const from = before ? setupOf(episode, before).anchor : stage.centre;
    const away = unit([from[0] - looked[0], 0, from[2] - looked[2]]);
    toCam = away;
    lookedFrom = [looked[0] + away[0] * LOOKED_FROM, 0, looked[2] + away[2] * LOOKED_FROM];
  }
  // the lens's horizontal right, looking back along toCam
  const lensRight: V3 = [toCam[2], 0, -toCam[0]];
  // where the pivot stands: before the throne if it wears the crown, in the doorway if it is a shape seen through the
  // doors, where it stood in the scene's last shot of it, else on the line of action, a lone figure on the side it
  // faces from, a group about the middle as the layout spreads it
  let anchor: V3;
  const again = pivot === lead && !alonePast ? sameLeadBefore(episode, shot, lead.subject.id) : null;
  if (lookedFrom) {
    anchor = lookedFrom;
  } else if (world) {
    // where the scene's blocking stands it
    anchor = world.bl.feet[pivotIndex] ?? stage.centre;
  } else if (crowned && stage.spots.throne) {
    anchor = stage.spots.throne;
  } else if (inDoorway && stage.spots.doorway) {
    anchor = stage.spots.doorway;
  } else if (again) {
    anchor = setupOf(episode, again).anchor;
    // up off the kerb it sat on: a step out in front of it
    const kerb = sits(again, lead.subject.id) && !sits(shot, lead.subject.id) ? kerbOf(episode, shot) : null;
    if (kerb) {
      anchor = add(anchor, mul(kerb.forward, OFF_KERB));
    }
  } else {
    const across = ((pivot.x - W / 2) / pivot.u) * HEAD_R;
    const alone = cast.length === 1 && pivot.turn !== 0 ? -Math.sign(pivot.turn) * 0.45 : 0;
    anchor = add(stage.centre, mul(stage.right, across + alone));
  }
  // a figure alone in the foreground of a set with a doorway looks at the doors: it stands back far enough for the
  // doorway to stand whole in the frame past its head
  if (alonePast && stage.arch && cast.length === 0) {
    const stand = (focal * stage.arch.height) / (DOORWAY_FILL * H) - (HEAD_R * focal) / pivot.u;
    anchor = add(sub(anchor, mul(toCam, dot(sub(anchor, stage.arch.face), toCam))), mul(toCam, stand));
  }
  anchor = [anchor[0], stage.floor(anchor[0], anchor[2]), anchor[2]];
  const head = add(anchor, [0, tall, 0]);
  // (a shape seen through a doorway in a wide shot, or past someone, is as far off as the doorway needs to stand whole
  // in the frame, not as big as the layout drew it; a closer framing is of the shape itself, the doorway behind it)
  const arch = inDoorway && (shot.framing === "WS" || past) ? stage.arch : null;
  const depth = arch ? Math.abs(dot(sub(head, arch.face), toCam)) + (focal * arch.height) / (DOORWAY_FILL * H) : (HEAD_R * focal) / pivot.u;
  const ground = anchor[1];
  const heightFor = (): number => {
    if (flags.includes("low")) {
      return ground + LOW;
    }
    if (flags.includes("high")) {
      return ground + HIGH;
    }
    if (alonePast) {
      return head[1] + PAST_ABOVE;
    }
    if (shot.framing === "WS") {
      return ground + WIDE_HEIGHT;
    }
    return head[1] - (UNDER_HEAD[shot.framing] ?? 0.15) - (step ? STEP_DROP : 0);
  };
  // a figure alone in a medium shot that holds an arm out into the open frame keeps its hand in it: the head stands
  // over toward its back edge, and past that the lens stands back (a close-up keeps its size, the hand out of frame)
  let aimX = pivot.x;
  let standBack = 1;
  const reach = cast.length === 1 && !past && !arch && facing !== 0 && shot.framing === "MS" ? reachOf(pivot) * pivot.u : 0;
  if (reach > 0) {
    const side = Math.sign(pivot.turn);
    const over = side > 0 ? pivot.x + reach - (W - REACH_EDGE) : REACH_EDGE - (pivot.x - reach);
    if (over > 0) {
      const room = Math.max(0, side > 0 ? pivot.x - BODY_HALF * pivot.u : W - BODY_HALF * pivot.u - pivot.x);
      const shift = Math.min(over, room);
      aimX = pivot.x - side * shift;
      standBack = over > shift ? reach / (reach - (over - shift)) : 1;
    }
  }
  const at = (h: number, aside = 0): Setup => {
    const pos: V3 = [head[0] + toCam[0] * depth * standBack + lensRight[0] * aside, h, head[2] + toCam[2] * depth * standBack + lensRight[2] * aside];
    const rest = aimAt(pos, head, aimX, pivot.y, fovY);
    const { right, back } = axesOf(rest);
    return {
      stage,
      rest,
      focal,
      focus,
      focusHead: head,
      anchor,
      fwd: unit([-back[0], 0, -back[2]]),
      right: unit([right[0], 0, right[2]]),
      base,
      past: null,
      carry: null,
      alonePast,
      reframe: aimX === pivot.x && standBack === 1 ? null : { index: focus, dx: aimX - pivot.x, k: 1 / standBack },
      world,
    };
  };
  /** The lens stood off to the side so that the world point `p` lands mid-frame across, the pivot kept on its mark. */
  const centring = (p: V3): Setup => {
    const xOf = (aside: number) => project(at(heightFor(), aside).rest, p)?.x ?? W / 2;
    let lo = -3;
    let hi = 3;
    const rising = xOf(hi) > xOf(lo);
    for (let i = 0; i < 24; i += 1) {
      const mid = (lo + hi) / 2;
      if (xOf(mid) < W / 2 === rising) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return at(heightFor(), (lo + hi) / 2);
  };
  let s = at(heightFor());
  if (alonePast && cast.length === 0) {
    // ...and the lens stands off to the side of the head, so that past it what it looks at stands in the middle of
    // the frame: the doorway, or the set as its own view runs away from the lens
    s = centring(stage.arch ? add(stage.arch.face, [0, stage.arch.height / 2, 0]) : (looked ?? add(head, mul(toCam, -LOOK_AWAY))));
  } else if (shot.framing === "WS" && stage.arch && cast.length === 1 && !past && !inDoorway) {
    // a figure alone before the doors in a wide shot: the doorway whole and in the middle, the figure at its foot
    s = centring(add(stage.arch.face, [0, stage.arch.height / 2, 0]));
  }
  if (past && !alonePast && !flags.includes("low") && !flags.includes("high")) {
    s = overShoulder(episode, s, at, head, past, cast, base);
  }
  const v = carryOf(lead, s);
  if (v) {
    s = { ...s, carry: { index: focus, ...v } };
  }
  return s;
};

// ---------------------------------------------------------------- the lens framing people who stand in the room

/** The biggest a figure is framed (head radius, px) by framing and by how many are in the shot: the 2D layout's sizes. */
const U_MOST: Record<string, number[]> = { ECU: [440], CU: [232, 186, 150], MS: [128, 116, 98, 90], WS: [60, 60, 58, 54] };
/** Where the heads sit down the frame (px), by framing and count: the layout's, which the captions and the apps' bars were made for. */
const HEAD_Y: Record<string, number[]> = { ECU: [890], CU: [860, 880, 900], MS: [710, 730, 760, 770], WS: [680, 680, 700, 720] };
/** How far past the frame's side an outer arm may go (px; negative keeps the whole body inside, with that margin). */
const SPAN_OUT: Record<string, number> = { ECU: 260, CU: 90, MS: 40, WS: -70 };
/** A face stays this far in from the frame's side (px past its head radius): clear of the tall phone's side crops. */
const FACE_IN = 64;

/** A figure's blocked head as a lens sees it: where, how big, how far, and the outer edges of its body there. */
type Framed = { x: number; y: number; u: number; z: number; left: number; right: number };

const framedOf = (bl: Blocking, cam: WorldCam, i: number, feet: V3): Framed | null => {
  const fp = bl.fp[i];
  const p = bl.places[i];
  if (!(fp && p)) {
    return null;
  }
  const head = project(cam, add(feet, [0, fp.tall, 0]));
  if (!head) {
    return null;
  }
  const f = focalOf(cam);
  const k = f / head.depth;
  const yaw = bl.yaw[i] ?? 0.6;
  const front = halfSeen(fp, yaw, "front") * k;
  const back = halfSeen(fp, yaw, "back") * k;
  const right = p.turn >= 0;
  return { x: head.x, y: head.y, u: HEAD_R * k, z: head.depth, left: head.x - (right ? back : front), right: head.x + (right ? front : back) };
};

const meanOf = (ps: V3[]): V3 => {
  const n = Math.max(1, ps.length);
  return ps.reduce<V3>((m, p) => [m[0] + p[0] / n, m[1] + p[1] / n, m[2] + p[2] / n], [0, 0, 0]);
};

/** The setup the world staging makes once the lens is chosen. */
const worldSetup = (stage: Stage, rest: WorldCam, focal: number, focus: number, focusHead: V3, base: Placement[], world: WorldStage, past: Setup["past"] = null): Setup => {
  const { right, back } = axesOf(rest);
  const s: Setup = {
    stage,
    rest,
    focal,
    focus,
    focusHead,
    anchor: world.bl.feet[focus] ?? stage.centre,
    fwd: unit([-back[0], 0, -back[2]]),
    right: unit([right[0], 0, right[2]]),
    base,
    past,
    carry: null,
    alonePast: false,
    reframe: null,
    world,
  };
  const lead = base[focus];
  const v = lead ? carryOf(lead, s) : null;
  return v ? { ...s, carry: { index: focus, ...v } } : s;
};

/**
 * Two or more people standing in the room, nobody seen past: the lens looks from the scene's side of the line (a
 * wide shot as the set turns it), at the lens height of the framing, and comes as near as it can while every face is
 * in the frame clear of the side crops, the bodies within the frame (a medium shot may lose the outer elbow), and no
 * figure bigger than the framing's size; the group is centred across, its heads at the layout's height.
 */
const groupSetup = (episode: Episode, shot: Shot, stage: Stage, world: WorldStage, cast: number[], focus: number): Setup => {
  const { bl } = world;
  const base = bl.places;
  const framing = shot.framing;
  const n = cast.length;
  const focal = focalFor(framing);
  const crowned = Boolean(stage.spots.throne) && cast.some((i) => lookOf(episode, base[i] as Placement) === "king");
  let swing = 0;
  if (framing === "WS") {
    const who = { crowned, count: n, summoning: shot.fx.includes("magic-circle") || shot.subjects.some((x) => x.id === "crowd") };
    swing = stage.wide?.(who) ?? 0;
  }
  // two who play to each other and stand off the scene's line (a shove out of a doorway): the line of action is the
  // line through the two of them, and the lens goes to its side, square to it, so the one written `right` is on the
  // left of the frame facing in, never turned from the lens
  if (swing === 0 && n === 2) {
    swing = pairSwingOf(stage, bl, cast) ?? 0;
  }
  // (in the cel finish) a two-shot of two who talk is slanted off square to their line, the one who is not speaking
  // nearer the lens; flat if the slant would not show the speaker three-quarter to it
  let slant = slantOf(shot, bl, cast);
  if (slant !== 0 && !slantShows(shot, bl, groupLens(episode, shot, stage, world, cast, focus, swing + slant), cast)) {
    slant = 0;
  }
  swing += slant;
  // a wide shot of the court with the King marked among them: they stand beside him at his throne for it
  const court = crowned && framing === "WS" ? besideTheThrone(episode, bl, stage, cast, swing) : [];
  if (court.length > 0) {
    const feet = cheated(stage, bl.feet, court);
    const rest = groupLens(episode, shot, stage, { ...world, bl: { ...bl, feet } }, cast, focus, swing);
    const focusHead = add(feet[focus] as V3, [0, headTall(world, focus, shot.framing), 0]);
    return { ...worldSetup(stage, rest, focal, focus, focusHead, base, world), cheats: court };
  }
  let rest = groupLens(episode, shot, stage, world, cast, focus, swing);
  // a wide shot the set swings to look along the line (down the hall to the throne) would stand two who face each
  // other on that line one behind the other: they are cheated, for this shot, to stand across the lens about their
  // middle, in the order the script marks them (a shoulder may tuck behind the other's, as in any wide shot)
  let cheats: Cheat[] = [];
  if (swing !== 0 && slant === 0 && (levelGap(bl, rest, cast) < -LEVEL_TUCK || marksCrossed(bl, rest, cast))) {
    cheats = acrossTheLens(bl, rest, cast);
    if (cheats.length > 0) {
      const feet = cheated(stage, bl.feet, cheats);
      rest = groupLens(episode, shot, stage, { ...world, bl: { ...bl, feet } }, cast, focus, swing);
    }
  }
  // someone the script stages `near` or `far` who already stands in the scene level with the rest is cheated, for
  // this shot, toward the lens or away from it as far as a figure new to the scene would stand (their place on the
  // floor is kept for the shots either side, and nothing in a shot of two gives the cheat away)
  const deep = inDepth(bl, rest, cast, cheats);
  if (deep.length > 0) {
    for (const d of deep) {
      const had = cheats.find((c) => c.index === d.index);
      if (had) {
        had.by = add(had.by, d.by);
      } else {
        cheats.push(d);
      }
    }
    rest = groupLens(episode, shot, stage, { ...world, bl: { ...bl, feet: cheated(stage, bl.feet, cheats) } }, cast, focus, swing);
  }
  const focusHead = add(bl.feet[focus] as V3, [0, headTall(world, focus, shot.framing), 0]);
  const s = worldSetup(stage, rest, focal, focus, focusHead, base, world);
  return cheats.length > 0 ? { ...s, cheats } : s;
};

/**
 * A two-shot of two who play to each other with no hands meeting (the cel finish) is slanted this far off square to
 * the line through them (radians: 20 to about 29 degrees), as far as puts this much depth between them (m): one of
 * them nearer the lens, three-quarter from behind (turned no more than about 110 degrees from the lens, so a cheek
 * line still shows), the other further, three-quarter to it. Two who touch (a hold, a shove, a fingertip driven onto a
 * brow with a lunge), or one who reaches or points at the other or holds a thing out to them, stay square to it,
 * flat, where the hands read.
 */
const SLANT_LEAST = 0.35;
const SLANT_MOST = 0.5;
const SLANT_DEPTH = 0.55;
/** Gestures that put a hand on the other: their two-shot stays flat. */
const HANDS_MEET = new Set(["collar", "grab", "push", "cradle", "hug", "cling", "bar"]);
/** ...and gestures aimed at the other (a hand or a finger at the face, a thing held out to them): flat too. */
const AIMED_AT = new Set(["point", "reach", "offer", "proffer", "thrust"]);
/** Flags that already stage a figure in depth, or turn it on its own: no slant. */
const STAGED_ALREADY = new Set(["near", "far", "fg", "silhouette", "front", "profile"]);
/**
 * Whoever the slant must show the lens (the one who speaks) is turned from it, square to the other, at most this far
 * short of side on (radians) over the whole shot: three-quarter to the lens, not past profile. Failing that, flat.
 */
const SLANT_SEEN = 0.17;

/** Whether a shot is a two-shot the lens slants (from the script alone), with the two subjects' ids. */
const slantedPair = (shot: Shot): [string, string] | null => {
  if (styleNow() !== "cel" || shot.framing === "WS" || shot.object) {
    return null;
  }
  const two = shot.subjects.filter((x) => x.id !== "crowd");
  const [a, b] = two;
  if (two.length !== 2 || shot.subjects.length !== 2 || !(a && b)) {
    return null;
  }
  for (const x of two) {
    const gestures = [x.pose, x.pose2 ?? "", ...(x.poses ?? []).map((p) => p.name)];
    if (gestures.some((g) => HANDS_MEET.has(g) || AIMED_AT.has(g)) || (x.moves ?? []).some((m) => m.verb === "lunge")) {
      return null;
    }
    if (x.flags.some((f) => STAGED_ALREADY.has(f))) {
      return null;
    }
  }
  return [a.id, b.id];
};

/**
 * Which of a slanted pair the lens must see three-quarter to it: whoever speaks (or thinks aloud) in the shot, else
 * the one the shot is about (the layout's figure in focus). The other one comes nearer the lens, turned from it.
 * Null when both speak: a slant would put one speaker's line on their back, so the two-shot stays square.
 */
const seenOf = (shot: Shot, ids: [string, string]): string | null => {
  const speaks = ids.filter((id) => shot.lines.some((l) => (l.kind === "say" || l.kind === "think") && l.speakerId === id));
  if (speaks.length === 2) {
    return null;
  }
  if (speaks[0]) {
    return speaks[0];
  }
  const lead = focusOf(placesOf(shot));
  return lead && ids.includes(lead.subject.id) ? lead.subject.id : ids[0];
};

/** The slant a two-shot takes (radians, added to the swing: positive brings the one on the frame's right nearer), or 0. */
const slantOf = (shot: Shot, bl: Blocking, cast: number[]): number => {
  const ids = slantedPair(shot);
  const [i, j] = cast;
  if (!ids || cast.length !== 2 || i === undefined || j === undefined || bl.partner[i] !== j || bl.partner[j] !== i) {
    return 0;
  }
  const pi = bl.places[i];
  const pj = bl.places[j];
  const fi = bl.feet[i];
  const fj = bl.feet[j];
  if (!(pi && pj && fi && fj) || pi.turn === 0 || pj.turn === 0 || Math.sign(pi.turn) === Math.sign(pj.turn) || bl.touch[i]?.[j]) {
    return 0;
  }
  const seenId = seenOf(shot, ids);
  if (seenId === null) {
    return 0;
  }
  const d = Math.hypot(fi[0] - fj[0], fi[2] - fj[2]);
  const slant = clamp(Math.asin(clamp(SLANT_DEPTH / Math.max(0.01, d))), SLANT_LEAST, SLANT_MOST);
  // (the one facing left stands on the frame's right; the one not seen comes nearer)
  const onRight = pi.turn < 0 ? pi : pj;
  return seenId === onRight.subject.id ? -slant : slant;
};

/**
 * Whether the one a slanted two-shot must show (seenOf) is turned to the lens, square to the other, no further than
 * SLANT_SEEN short of side on, wherever the shot's moves take the two (the lens at rest).
 */
const slantShows = (shot: Shot, bl: Blocking, cam: WorldCam, cast: number[]): boolean => {
  const ids = slantedPair(shot);
  const seenId = ids ? seenOf(shot, ids) : null;
  const i = cast.find((k) => bl.places[k]?.subject.id === seenId);
  const j = i === undefined ? -1 : (bl.partner[i] ?? -1);
  if (i === undefined || j < 0) {
    return false;
  }
  for (const k of [0, 0.25, 0.5, 0.75, 1]) {
    const feet = feetAt(bl, shot, k * Math.max(0, shot.duration - 0.02));
    const me = feet[i] as V3;
    const them = feet[j] as V3;
    const dir = unit([them[0] - me[0], 0, them[2] - me[2]]);
    const toLens = unit([cam.pos[0] - me[0], 0, cam.pos[2] - me[2]]);
    if (Math.acos(clamp(dot(dir, toLens), -1, 1)) > Math.PI / 2 - SLANT_SEEN) {
      return false;
    }
  }
  return true;
};

/** A pair's line further off the scene's than this (radians) takes the lens round to its own side. */
const PAIR_LINE_MIN = 0.17;
/** ...but no further round from the scene's side than this (radians): past it the set's back is in the frame. */
const PAIR_SWING_MOST = 1.05;

/**
 * The swing off the scene's side (radians, toward its line) that puts the lens square to the line through two who play
 * to each other, on the side that has the one written facing right on the left of the frame. Null when they stand on
 * the scene's line (the lens is already square to it) or do not face each other.
 */
const pairSwingOf = (stage: Stage, bl: Blocking, cast: number[]): number | null => {
  const [i, j] = cast;
  if (i === undefined || j === undefined || bl.partner[i] !== j || bl.partner[j] !== i) {
    return null;
  }
  const pi = bl.places[i];
  const pj = bl.places[j];
  if (!(pi && pj) || Math.sign(pi.turn) === Math.sign(pj.turn) || pi.turn === 0 || pj.turn === 0) {
    return null;
  }
  // from the one facing right to the one facing left: the lens's right
  const [a, b] = pi.turn > 0 ? [i, j] : [j, i];
  const d = sub(bl.feet[b] as V3, bl.feet[a] as V3);
  const across = unit([d[0], 0, d[2]]);
  // (the lens's right is [toCam.z, 0, -toCam.x], camera.ts lensRightOf: so toCam is the line turned back a quarter)
  const toCam: V3 = [-across[2], 0, across[0]];
  const swing = Math.atan2(dot(toCam, stage.right), dot(toCam, stage.side));
  if (Math.abs(swing) < PAIR_LINE_MIN || Math.abs(swing) > Math.PI / 2) {
    return null;
  }
  return clamp(swing, -PAIR_SWING_MOST, PAIR_SWING_MOST);
};

/** The air between two stood in a row beside the throne, past their bodies' least gap (m). */
const COURT_AIR = 0.2;
/** ...and how much nearer the lens each stands for each place further from the King (m). */
const COURT_ARC = 0.35;

/**
 * A wide shot of the court in which the script marks the King among them (`kng(..., @c)` between `@l` and `@r`), all
 * level (none near or far): the others stand beside him at his throne for the shot, in their marks' order across the
 * lens that sees him, each its body's width and a little air from the next. (He holds court from the throne: they
 * come to him, he does not leave it.) Empty when the shot is not so written.
 */
const besideTheThrone = (episode: Episode, bl: Blocking, stage: Stage, cast: number[], swing: number): Cheat[] => {
  const king = cast.find((i) => bl.fixed[i] && lookOf(episode, bl.places[i] as Placement) === "king");
  if (king === undefined || cast.length < 2) {
    return [];
  }
  const markAt = (i: number) => {
    const m = (bl.places[i] as Placement).subject.flags.find((f) => f in MARK_ORDER);
    return m === undefined ? null : (MARK_ORDER[m] ?? 0);
  };
  if (cast.some((i) => markAt(i) === null || bandOf(bl.places[i] as Placement) !== 0 || (i !== king && bl.fixed[i]))) {
    return [];
  }
  const toCam = unit(add(mul(stage.side, Math.cos(swing)), mul(stage.right, Math.sin(swing))));
  const across: V3 = [toCam[2], 0, -toCam[0]];
  const row = [...cast].sort((a, b) => (markAt(a) ?? 0) - (markAt(b) ?? 0) || (bl.places[a]?.x ?? 0) - (bl.places[b]?.x ?? 0));
  const at: number[] = [0];
  for (let k = 1; k < row.length; k += 1) {
    at.push((at[k - 1] ?? 0) + minGap(bl, row[k - 1] ?? 0, row[k] ?? 0) + COURT_AIR);
  }
  const k0 = row.indexOf(king);
  const throne = bl.feet[king] as V3;
  const out: Cheat[] = [];
  for (const [k, i] of row.entries()) {
    if (i === king) {
      continue;
    }
    // (each a step nearer the lens the further from him: they stand round the throne in an arc, not on its line)
    const to = add(add(throne, mul(across, (at[k] ?? 0) - (at[k0] ?? 0))), mul(toCam, COURT_ARC * Math.abs(k - k0)));
    const from = bl.feet[i] as V3;
    out.push({ index: i, by: [to[0] - from[0], 0, to[2] - from[2]], why: "wide" });
  }
  return out;
};

/** A figure staged near or far this much short of its depth (metres) is cheated there; less is left. */
const DEPTH_SLACK = 0.35;

/**
 * Who the script stages `near` or `far` but stands level (they were placed in an earlier shot of the scene): each
 * moved along the lens's own line toward it or away, to the depth a figure new to the scene would be given, measured
 * from the middle of the group. Empty when nobody is so staged, or all already stand so.
 */
const inDepth = (bl: Blocking, cam: WorldCam, cast: number[], before: Cheat[]): Cheat[] => {
  // (only among those free to move: someone the set places, the King at his throne, is near or far of the rest
  // already, and two both staged near of him are level with each other)
  const free = cast.filter((i) => !bl.fixed[i]);
  const banded = free.filter((i) => bandOf(bl.places[i] as Placement) !== 0);
  if (banded.length === 0 || new Set(free.map((i) => bandOf(bl.places[i] as Placement))).size < 2) {
    return [];
  }
  const { back } = axesOf(cam);
  const toward = unit([back[0], 0, back[2]]);
  const feet = cheated(bl.stage, bl.feet, before);
  const middle = meanOf(free.map((j) => feet[j] as V3));
  const depthOf = (i: number) => dot(sub(feet[i] as V3, middle), toward);
  const want = (i: number) => {
    const b = bandOf(bl.places[i] as Placement);
    return b > 0 ? NEAR_B : b < 0 ? FAR_B : 0;
  };
  const mid = free.reduce((a, i) => a + want(i), 0) / free.length;
  const out: Cheat[] = [];
  for (const i of banded) {
    const short = want(i) - mid - depthOf(i);
    if (Math.abs(short) > DEPTH_SLACK) {
      out.push({ index: i, by: mul(toward, short), why: "depth" });
    }
  }
  return out;
};

/**
 * Each group of figures staged level (none, near or far alike), two or more, not set by the set, turned about its
 * middle to stand across the lens, left to right in the 2D layout's order, as far apart as they stood.
 */
const acrossTheLens = (bl: Blocking, cam: WorldCam, cast: number[], tight = 1): Cheat[] => {
  const { right, back } = axesOf(cam);
  const across = unit([right[0], 0, right[2]]);
  // (toward the lens, on the floor: a row of three or more bows toward it at the ends, in the cel finish)
  const toLens = unit([back[0], 0, back[2]]);
  const out: Cheat[] = [];
  for (const band of [1, 0, -1]) {
    // (one held to its place, the crowned before the throne, stays in the row: the rest stand off it, not on it)
    const row = cast.filter((i) => bandOf(bl.places[i] as Placement) === band).sort((a, b) => (bl.places[a]?.x ?? 0) - (bl.places[b]?.x ?? 0));
    if (row.filter((i) => !bl.fixed[i]).length < (row.some((i) => bl.fixed[i]) ? 1 : 2)) {
      continue;
    }
    const held = row.findIndex((i) => bl.fixed[i]);
    const mid = meanOf(row.filter((i) => !bl.fixed[i]).map((i) => bl.feet[i] as V3));
    const at: number[] = [0];
    for (let k = 1; k < row.length; k += 1) {
      const a = bl.feet[row[k - 1] ?? 0] as V3;
      const b = bl.feet[row[k] ?? 0] as V3;
      at.push((at[k - 1] ?? 0) + Math.max(minGap(bl, row[k - 1] ?? 0, row[k] ?? 0) + ROW_AIR, Math.hypot(b[0] - a[0], b[2] - a[2]) * tight));
    }
    const centre = held >= 0 ? (at[held] ?? 0) : (at[at.length - 1] ?? 0) / 2;
    const anchor = held >= 0 ? (bl.feet[row[held] ?? 0] as V3) : mid;
    const half = Math.max(0.01, (at[at.length - 1] ?? 0) / 2);
    const bow = row.length >= 3 && held < 0 ? ROW_BOW : 0;
    for (const [k, i] of row.entries()) {
      if (bl.fixed[i]) {
        continue;
      }
      const off = (at[k] ?? 0) - centre;
      const to = add(add(anchor, mul(across, off)), mul(toLens, bow * ((off / half) ** 2 - 1 / 3)));
      const from = bl.feet[i] as V3;
      out.push({ index: i, by: [to[0] - from[0], 0, to[2] - from[2]], why: "wide" });
    }
  }
  return out;
};

/** The air a row cheated across the lens keeps past its bodies' least gap (m), and how far its ends bow toward the lens (m). */
const ROW_AIR = 0.08;
const ROW_BOW = 0.3;

/** Where the marks stand across the frame, left to right. */
const MARK_ORDER: Record<string, number> = { "@l": -1, "@c": 0, "@r": 1 };

/**
 * Whether a wide lens turned round to the other end of the room sees two the script marks across the frame (`@l`,
 * `@c`, `@r`) the wrong way round: the same court seen from the dais and from the doors would swap sides between the
 * cuts. They are then cheated across the lens in their marks' order, as a wide shot of a row is.
 */
const marksCrossed = (bl: Blocking, cam: WorldCam, cast: number[]): boolean => {
  const marked = cast
    .filter((i) => !bl.fixed[i] && !(bl.places[i] as Placement).subject.flags.includes("fg"))
    .map((i) => {
      const p = bl.places[i] as Placement;
      const m = p.subject.flags.find((f) => f in MARK_ORDER);
      const q = m ? project(cam, add(bl.feet[i] as V3, [0, 1, 0])) : null;
      return m && q ? { at: MARK_ORDER[m] ?? 0, x: q.x } : null;
    })
    .filter((v): v is { at: number; x: number } => v !== null);
  for (const a of marked) {
    for (const b of marked) {
      if (a.at < b.at && a.x > b.x) {
        return true;
      }
    }
  }
  return false;
};

/** How far one of two who stand level (neither near nor far of the other) may tuck behind the other in a wide shot (head radii). */
const LEVEL_TUCK = 0.75;

/** How far forward or back a figure is staged: near the lens, far from it, or level. */
const bandOf = (p: Placement) => (p.subject.flags.includes("near") ? 1 : p.subject.flags.includes("far") ? -1 : 0);

/** Whether two figures are staged level, in one row (neither near nor far of the other, neither seen past): beside each other. */
const besideIn = (world: WorldStage, i: number, j: number): boolean => {
  const pi = world.bl.places[i];
  const pj = world.bl.places[j];
  const past = (p: Placement) => p.subject.flags.some((f) => f === "fg" || f === "silhouette" || f === "lying");
  return Boolean(pi && pj) && bandOf(pi as Placement) === bandOf(pj as Placement) && !past(pi as Placement) && !past(pj as Placement);
};

/** The narrowest clear gap in the frame between two figures staged level, not touching (head radii of the smaller; +inf with none). */
const levelGap = (bl: Blocking, cam: WorldCam, cast: number[]): number => {
  let least = Number.POSITIVE_INFINITY;
  for (const i of cast) {
    for (const j of cast) {
      const pi = bl.places[i];
      const pj = bl.places[j];
      if (j <= i || !(pi && pj) || bandOf(pi) !== bandOf(pj) || bl.touch[i]?.[j]) {
        continue;
      }
      const a = framedOf(bl, cam, i, bl.feet[i] as V3);
      const b = framedOf(bl, cam, j, bl.feet[j] as V3);
      if (a && b) {
        least = Math.min(least, Math.max(b.left - a.right, a.left - b.right) / Math.max(1, Math.min(a.u, b.u)));
      }
    }
  }
  return least;
};

/** The group's lens for one swing off the scene's side (radians toward the line of action). */
/** A head's centre stays this far (of the frame's width) in from either side, and this much of its radius more, while its cast travels. */
const TRAVEL_IN = 0.15;
const TRAVEL_LEAN = 0.6;
/** Someone staged `far` keeps the whole of its body this far in from either side of the frame (px): the feeds' side crop and a little air. */
const FAR_IN = OVERLAYS[0] ? OVERLAYS[0].crop + 26 : 80;

const groupLens = (episode: Episode, shot: Shot, stage: Stage, world: WorldStage, cast: number[], focus: number, a: number): WorldCam => {
  const { bl } = world;
  const base = bl.places;
  const framing = shot.framing;
  const n = cast.length;
  const focal = focalFor(framing);
  const fovY = fovOf(focal);
  const toCam = unit(add(mul(stage.side, Math.cos(a)), mul(stage.right, Math.sin(a))));
  const heads = cast.map((i) => add(bl.feet[i] as V3, [0, headTall(world, i, shot.framing), 0]));
  const centre = meanOf(heads);
  const lead = base[focus] as Placement;
  const ground = (bl.feet[focus] as V3)[1];
  let height = centre[1] - (UNDER_HEAD[framing] ?? 0.15);
  if (lead.subject.flags.includes("low")) {
    height = ground + LOW;
  } else if (lead.subject.flags.includes("high")) {
    height = ground + HIGH;
  } else if (framing === "WS") {
    height = ground + WIDE_HEIGHT;
  }
  const row = Math.min(n, 4) - 1;
  const most = U_MOST[framing]?.[Math.min(row, (U_MOST[framing]?.length ?? 1) - 1)] ?? 110;
  const headY = HEAD_Y[framing]?.[Math.min(row, (HEAD_Y[framing]?.length ?? 1) - 1)] ?? 730;
  const out = SPAN_OUT[framing] ?? 40;
  // (in the cel finish, a cast that lunges or is driven back keeps every head inside the middle 70% of the frame
  // wherever the move takes it, with some of a head's width to spare for the lean)
  const travels = styleNow() === "cel" && framing !== "WS" && n >= 2 && cast.some((i) => (base[i]?.subject.moves ?? []).some((m) => FOLLOWED.has(m.verb)));
  const faceIn = (u: number) => (travels ? Math.max(FACE_IN, W * TRAVEL_IN + u * TRAVEL_LEAN) : FACE_IN);
  const lensAt = (d: number, dx: number): WorldCam => aimAt([centre[0] + toCam[0] * d, height, centre[2] + toCam[2] * d], centre, W / 2 + dx, headY, fovY);
  // where each one stands over the shot as its moves carry it (a walk in or out of the frame aside): the lens frames them all
  const times = [0, 0.25, 0.5, 0.75, 1].map((k) => k * Math.max(0, shot.duration - 0.02));
  const stands = times.map((t) => feetAt(bl, shot, t));
  type Fit = { ok: boolean; lo: number; hi: number; cam: WorldCam };
  const fit = (d: number): Fit => {
    let dx = 0;
    let cam = lensAt(d, 0);
    let lo = 0;
    let hi = W;
    let ok = true;
    // centred across on the bodies' outer edges, not on the heads (a gown or a cape on one side weighs the frame)
    for (let k = 0; k < 4; k += 1) {
      lo = Number.POSITIVE_INFINITY;
      hi = Number.NEGATIVE_INFINITY;
      ok = true;
      for (const feet of stands) {
        for (const i of cast) {
          const f = framedOf(bl, cam, i, feet[i] as V3);
          if (!f) {
            return { ok: false, lo, hi, cam };
          }
          lo = Math.min(lo, f.left);
          hi = Math.max(hi, f.right);
          ok = ok && f.u <= most && f.x - f.u >= faceIn(0) && f.x + f.u <= W - faceIn(0) && f.x >= faceIn(f.u) && f.x <= W - faceIn(f.u);
          // (in the cel finish someone staged `far`, small between the others, stands whole inside what the feeds crop)
          if (stagingCel() && bandOf(base[i] as Placement) < 0) {
            ok = ok && f.left >= FAR_IN && f.right <= W - FAR_IN;
          }
        }
      }
      if (k < 3) {
        dx -= (lo + hi) / 2 - W / 2;
        cam = lensAt(d, dx);
      }
    }
    ok = ok && lo >= -out && hi <= W + out;
    return { ok, lo, hi, cam };
  };
  let near = 0.5;
  let far = 80;
  for (let k = 0; k < 30; k += 1) {
    const mid = (near + far) / 2;
    if (fit(mid).ok) {
      far = mid;
    } else {
      near = mid;
    }
  }
  return fit(far).cam;
};

/** How high someone's head is sitting or kneeling, of its height standing (the rig's postures, near enough). */
const SAT_TALL: Record<string, number> = { floor: 0.44, seiza: 0.5, kneeling: 0.68, seat: 0.66, kerb: 0.55 };
const stagingCel = () => styleNow() === "cel";
/**
 * How high over its feet the lens finds the head of whoever stands at `i`: its height standing, or (the cel finish,
 * a medium shot or closer) sitting or kneeling, that much lower, so that a close shot of someone on the floor frames
 * their face, not the air over it. (A wide shot frames the whole body as it did, the room over a seated figure.)
 */
const headTall = (world: WorldStage, i: number, framing: string) => {
  const sat = stagingCel() && framing !== "WS" ? world.bl.places[i]?.subject.flags.find((f) => f in SAT_TALL) : undefined;
  return (world.tall[i] ?? 1.5) * (sat ? (SAT_TALL[sat] ?? 1) : 1);
};

/**
 * Where an over-the-shoulder puts the shoulder's head (px from the side, down the frame, its size) and the face it
 * looks at. (In the cel finish the shoulder is a dark head and shoulder in its corner no more than about a quarter of
 * the frame wide: smaller than the layout's, its head's middle just off the frame's side and lower down it.)
 */
const OTS_PAST = { inset: 40, y: 1240, u: 250 };
const OTS_PAST_CEL = { inset: -24, y: 1360, u: 168 };
const otsPast = () => (stagingCel() ? OTS_PAST_CEL : OTS_PAST);
/** The lens (focal, px) just behind someone kept where they stand, close to whoever they look at: a wide one. */
const KEPT_PAST_FOCAL = 1500;
const OTS_FACE = 70;
const OTS_GROUP = 120;
/**
 * In the world staging a group past a shoulder in a wide shot stands its faces high over the shoulder's head, which is
 * low in its corner: it is moved off the shoulder's side only this far (px), and its outer elbows may leave the frame
 * as a medium shot's may (head radius 50 px at least for a court of three, shot 33).
 */
const OTS_GROUP_WIDE = 40;
/** ...how much closer together than they stood a row past a shoulder is cheated (times). */
const OTS_ROW_TIGHT = 0.78;
/** ...and no face behind may be in the shoulder's column, under the top of its (softened) head, this many of its head radii up. */
const OTS_CLEAR_UP = 1.9;
/** ...and the shoulder's own size there (head radius, px). */
const OTS_PAST_WIDE_U = 160;
/** ...and its head's middle this far in from the frame's side (px; the cel finish). */
const OTS_PAST_WIDE_INSET = -10;

/**
 * Over the shoulder, with both people standing in the room: the lens frames the face (or the group) it looks at at
 * the framing's size, from the shoulder's side of them, and the shoulder is near the lens, low in its corner, at the
 * layout's size, its feet on the floor. As on a real set the shoulder is cheated: it stays on its own line from the
 * one it faces (the side it is on, the way it looks) but stands as far from them as that lens wants, which is further
 * than it stands in the shots either side. Nothing of its front is seen, so nothing gives the cheat away; the
 * blocking keeps it where it was for the next shot. Null when no such lens is found.
 */
const otsSetup = (episode: Episode, shot: Shot, stage: Stage, world: WorldStage, cast: number[], past: number, focus: number, keep = false): Setup | null => {
  const { bl } = world;
  const base = bl.places;
  const framing = shot.framing;
  // (just behind someone kept where they stand, the lens is a wide one: whoever it looks at stands whole past them)
  const focal = keep ? KEPT_PAST_FOCAL * widen : focalFor(framing);
  const fovY = fovOf(focal);
  const fgFeet = bl.feet[past] as V3;
  // (someone seen past sitting or kneeling has the head that much lower: the lens goes down with it, looking up)
  const sat = (base[past] as Placement).subject.flags.find((f) => f in SAT_TALL);
  const fgTall = (world.tall[past] ?? 1.5) * (sat && stagingCel() ? (SAT_TALL[sat] ?? 1) : 1);
  const F = add(fgFeet, [0, fgTall, 0]);
  const heads = cast.map((i) => add(bl.feet[i] as V3, [0, headTall(world, i, shot.framing), 0]));
  const P = cast.length === 1 ? (heads[0] as V3) : meanOf(heads);
  const toF = sub(F, P);
  if (Math.hypot(toF[0], toF[2]) < 0.2) {
    return null;
  }
  // the shoulder's line from the faces, and across it
  const line = unit([toF[0], 0, toF[2]]);
  const across: V3 = [line[2], 0, -line[0]];
  // the corner the shoulder takes: its mark's side, else the side of the frame it stands on
  const pastPlace = base[past] as Placement;
  const mark = pastPlace.subject.flags.find((f) => f === "@l" || f === "@r" || f === "@c");
  let corner = 0;
  if (mark === "@l") {
    corner = -1;
  } else if (mark === "@r") {
    corner = 1;
  } else {
    corner = Math.sign(dot(toF, stage.right)) || -1;
  }
  const n = cast.length;
  const row = Math.min(n, 4) - 1;
  const most = U_MOST[framing]?.[Math.min(row + 1, (U_MOST[framing]?.length ?? 1) - 1)] ?? 110;
  const headY = HEAD_Y[framing]?.[Math.min(row + 1, (HEAD_Y[framing]?.length ?? 1) - 1)] ?? 730;
  // (one face is set off the shoulder's side; a group is moved off it further, clear of the shoulder's head, and
  // comes down in size until it fits beside it)
  const wideGroup = n > 1 && framing === "WS" && world !== null;
  let aimX = W / 2 - corner * (n === 1 ? OTS_FACE : wideGroup ? OTS_GROUP_WIDE : OTS_GROUP);
  // (past a court in a wide shot, in the cel finish, the shoulder's head stands further in from the frame's side: at
  // its size and softness a head cut in half reads as a blot, not the back of a head)
  const tx = W / 2 + corner * (W / 2 - (wideGroup && stagingCel() ? OTS_PAST_WIDE_INSET : otsPast().inset));
  // (past a court in a wide shot the shoulder is a size smaller, so the court can be bigger beside it)
  const pastU = wideGroup ? OTS_PAST_WIDE_U : otsPast().u;
  const dF = (HEAD_R * focal) / pastU;
  // the lens on a sphere about the faces, at the distance that frames them: swung off the shoulder's line by `az`
  // (toward the lens's right), raised by `el`
  const lensOf = (v: [number, number], dP: number): WorldCam => {
    const [az, el] = v;
    const w = add(mul(add(mul(line, Math.cos(az)), mul(across, Math.sin(az))), Math.cos(el)), [0, Math.sin(el), 0]);
    return aimAt(add(P, mul(w, dP)), P, aimX, headY, fovY);
  };
  /** the shoulder's head where the lens sees it in its corner at the layout's size */
  const shoulderOf = (cam: WorldCam, y: number): V3 => {
    const { right, up, back } = axesOf(cam);
    return add(cam.pos, add(mul(back, -dF), add(mul(right, ((tx - W / 2) / focal) * dF), mul(up, (-(y - H / 2) / focal) * dF))));
  };
  // the shoulder's feet on the floor, and the shoulder on its line from the faces
  const residual = (v: [number, number], dP: number, y: number): [number, number] => {
    const h = shoulderOf(lensOf(v, dP), y);
    return [h[1] - fgTall - stage.floor(h[0], h[2]), dot(sub(h, P), across)];
  };
  const solve = (dP: number, y: number): [number, number] | null => {
    let v: [number, number] = [0, 0.1];
    for (let it = 0; it < 30; it += 1) {
      const r = residual(v, dP, y);
      if (Math.abs(r[0]) < 0.002 && Math.abs(r[1]) < 0.002) {
        return v;
      }
      const e = 1e-4;
      const ra = residual([v[0] + e, v[1]], dP, y);
      const rb = residual([v[0], v[1] + e], dP, y);
      const a = (ra[0] - r[0]) / e;
      const b = (rb[0] - r[0]) / e;
      const c = (ra[1] - r[1]) / e;
      const d = (rb[1] - r[1]) / e;
      const det = a * d - b * c;
      if (Math.abs(det) < 1e-9) {
        return null;
      }
      let da = (-r[0] * d + r[1] * b) / det;
      let de = (-r[1] * a + r[0] * c) / det;
      const step = Math.min(1, 0.3 / Math.max(1e-6, Math.hypot(da, de)));
      da *= step;
      de *= step;
      v = [clamp(v[0] + da, -1.2, 1.2), clamp(v[1] + de, -0.5, 1.2)];
    }
    return null;
  };
  /** a lens no higher over the shoulder's head than a camera over a shoulder stands; past that, the shoulder stands up the frame */
  const settle = (dP: number): { v: [number, number]; y: number } | null => {
    let y = otsPast().y;
    for (let k = 0; k < 10; k += 1) {
      const v = solve(dP, y);
      if (!v) {
        return null;
      }
      const cam = lensOf(v, dP);
      const over = cam.pos[1] - shoulderOf(cam, y)[1];
      if (over <= OTS_CAP + 0.01) {
        return { v, y };
      }
      y -= 60;
    }
    return null;
  };
  // (a wide shot past a shoulder from the far end of the room keeps the row in its marks' order, as a wide does)
  // (and a court seen past a shoulder stands a little closer together than it did, as people do who laugh at someone)
  const rowOf = (cam: WorldCam) => (framing === "WS" && marksCrossed(bl, cam, cast) ? acrossTheLens(bl, cam, cast, wideGroup ? OTS_ROW_TIGHT : 1) : []);
  const span = (cam: WorldCam) => {
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    const feet = cheated(stage, bl.feet, rowOf(cam));
    for (const i of cast) {
      const f = framedOf(bl, cam, i, feet[i] as V3);
      if (!f) {
        return null;
      }
      lo = Math.min(lo, f.left);
      hi = Math.max(hi, f.right);
    }
    return { lo, hi };
  };
  /** whether every face behind is clear of the shoulder's column (beside it, or over the top of its head) */
  const facesClear = (cam: WorldCam, y: number) => {
    const feet = cheated(stage, bl.feet, rowOf(cam));
    const edge = tx - corner * pastU * 1.1;
    const top = y - pastU * OTS_CLEAR_UP;
    return cast.every((i) => {
      const f = framedOf(bl, cam, i, feet[i] as V3);
      return !f || f.y + f.u < top || (corner < 0 ? f.x - f.u > edge : f.x + f.u < edge);
    });
  };
  // a group behind the shoulder must fit across: the size comes down until it does
  // (one kept where it stands, as before doors shut in its face: the lens just behind it, whatever size that makes
  // whoever it looks at)
  let target = keep ? (HEAD_R * focal) / (Math.hypot(toF[0], toF[2]) + dF) : most;
  // (a wide group tries itself further off the shoulder's side before it comes down in size)
  const offsets = wideGroup ? [OTS_GROUP_WIDE, 80, 120, 160] : [aimX];
  for (let k = 0; k < 14 * offsets.length && target > 12; k += 1) {
    const off = offsets[k % offsets.length] ?? 0;
    if (wideGroup) {
      aimX = W / 2 - corner * off;
    }
    const dP = (HEAD_R * focal) / target;
    const got = dP > dF + 0.3 ? settle(dP) : null;
    const cam = got ? lensOf(got.v, dP) : null;
    const sp = cam ? span(cam) : null;
    const out = wideGroup ? (SPAN_OUT.MS ?? 40) : (SPAN_OUT[framing] ?? 40);
    const fits = got && cam && sp && (n === 1 || (sp.lo >= -out && sp.hi <= W + out)) && (!wideGroup || facesClear(cam, got.y));
    if (!fits && k % offsets.length < offsets.length - 1) {
      continue;
    }
    if (got && cam && fits) {
      const head = shoulderOf(cam, got.y);
      const feet: V3 = [head[0], stage.floor(head[0], head[2]), head[2]];
      const focusHead = add(bl.feet[focus] as V3, [0, headTall(world, focus, shot.framing), 0]);
      const s = worldSetup(stage, cam, focal, focus, focusHead, base, world, { index: past, head });
      const shoulder: Cheat = { index: past, by: [feet[0] - fgFeet[0], 0, feet[2] - fgFeet[2]], why: "shoulder" };
      return { ...s, cheats: [shoulder, ...rowOf(cam)] };
    }
    target *= 0.88;
  }
  return null;
};

/** The size a pair staged `near` is seen at from behind, each low in a corner (head radius, px): an over-the-shoulder's. */
const NEAR_PAST_U = 168;
/** ...and how far in from the frame's side its head's middle stands (px). */
const NEAR_PAST_INSET = -24;
/** The size whoever they face, staged `far`, is seen at between them (head radius, px), by framing. */
const FAR_U: Record<string, number> = { WS: 72, MS: 104, CU: 150 };
/** The longest lens a shot past a near pair takes (focal, px): past it the pair is cheated toward the one they face. */
const LONGEST = 6500;

/**
 * Those the script stages `near`, every one playing to someone staged `far`, and nobody else (shot 20: the two
 * summoned, facing the King at his throne): seen from behind them, as over a shoulder, each low in a corner of the
 * frame at a shoulder's size, cut by the frame's edge, and whoever they face between them at the framing's size and
 * in focus. The lens is as long as keeps them where they stand; past the longest, they are cheated along their line
 * toward the one they face, for this shot only (their backs are to the lens: nothing gives it away). Null otherwise.
 */
const pastPairSetup = (shot: Shot, stage: Stage, world: WorldStage, cast: number[]): Setup | null => {
  const { bl } = world;
  const base = bl.places;
  const near = cast.filter((i) => bandOf(base[i] as Placement) > 0);
  const far = cast.filter((i) => bandOf(base[i] as Placement) < 0);
  if (near.length === 0 || near.length > 2 || far.length === 0 || near.length + far.length !== cast.length) {
    return null;
  }
  if (!near.every((i) => far.includes(bl.partner[i] ?? -1))) {
    return null;
  }
  const headOf = (i: number) => add(bl.feet[i] as V3, [0, world.tall[i] ?? 1.5, 0]);
  const P = meanOf(far.map(headOf));
  const N = meanOf(near.map(headOf));
  const toN: V3 = [N[0] - P[0], 0, N[2] - P[2]];
  const dist = Math.hypot(toN[0], toN[2]);
  if (dist < 1) {
    return null;
  }
  const line = unit(toN);
  const farU = (FAR_U[shot.framing] ?? 72) * (far.length > 1 ? 0.85 : 1);
  // the near pair and the far one at their sizes: their distances from the lens go as the sizes, apart by `dist`
  const k = NEAR_PAST_U / farU;
  const focal = Math.min(LONGEST, (farU * (dist * k)) / (k - 1) / HEAD_R) * widen;
  const fovY = fovOf(focal);
  const dP = (HEAD_R * focal) / farU;
  const dF = (HEAD_R * focal) / NEAR_PAST_U;
  const headY = HEAD_Y[shot.framing]?.[0] ?? 700;
  const lensAt = (h: number) => aimAt([P[0] + line[0] * dP, h, P[2] + line[2] * dP], P, W / 2, headY, fovY);
  // left to right as the script has them; with one, on the side it stands
  const order = [...near].sort((a, b) => (base[a]?.x ?? 0) - (base[b]?.x ?? 0));
  const cornerOf = (i: number, k2: number) => {
    if (order.length === 2) {
      return k2 === 0 ? -1 : 1;
    }
    const m = (base[i] as Placement).subject.flags.find((f) => f === "@l" || f === "@r");
    return m === "@l" ? -1 : m === "@r" ? 1 : (base[i]?.x ?? W / 2) < W / 2 ? -1 : 1;
  };
  const xOf = (c: number) => W / 2 + c * (W / 2 - NEAR_PAST_INSET);
  // the lens's height: the pair's heads low in the frame (the shoulder's height in an over-the-shoulder), feet on the floor
  const standsAt = (cam: WorldCam, i: number, c: number, y: number) => {
    const h = unproject(cam, xOf(c), y, dF);
    return h[1] - (world.tall[i] ?? 1.5) - stage.floor(h[0], h[2]);
  };
  const mean = (cam: WorldCam, y: number) => order.reduce((a, i, k2) => a + standsAt(cam, i, cornerOf(i, k2), y), 0) / order.length;
  let lo = 0.4;
  let hi = 4;
  for (let it = 0; it < 40; it += 1) {
    const h = (lo + hi) / 2;
    // (a higher lens sees the pair's heads at their low place higher over the floor)
    if (mean(lensAt(h), otsPast().y) > 0) {
      hi = h;
    } else {
      lo = h;
    }
  }
  const cam = lensAt((lo + hi) / 2);
  const cheats: Cheat[] = [];
  for (const [k2, i] of order.entries()) {
    const c = cornerOf(i, k2);
    // each one's own head height: down the frame until its feet are on the floor
    let y0 = otsPast().y - 300;
    let y1 = otsPast().y + 300;
    for (let it = 0; it < 30; it += 1) {
      const y = (y0 + y1) / 2;
      if (standsAt(cam, i, c, y) > 0) {
        y0 = y;
      } else {
        y1 = y;
      }
    }
    const head = unproject(cam, xOf(c), (y0 + y1) / 2, dF);
    const from = bl.feet[i] as V3;
    cheats.push({ index: i, by: [head[0] - from[0], 0, head[2] - from[2]], why: "shoulder" });
  }
  const focus = far[0] ?? 0;
  const s = worldSetup(stage, cam, focal, focus, P, base, world);
  return { ...s, cheats };
};

/**
 * The world staging's setup: the scene's blocking says where everyone stands, and the lens is stood to frame them.
 * A single, or a figure alone in the foreground, keeps the layout's lens (its size, its lead room, the swing toward
 * the way it faces), stood round where the blocking has it; two or more are framed as a group; one seen past another
 * over the shoulder, behind that shoulder.
 */
const setupWorld = (episode: Episode, shot: Shot): Setup => {
  const stage = stageOf(stageIdOf(episode, shot));
  const base = placesOf(shot);
  const lead = focusOf(base);
  if (!lead) {
    return emptySetup(stage, shot);
  }
  const bl = blockingOf(episode, shot);
  // (a slime beside someone is framed as if it stood as tall as they do: a lens that frames between a head and a
  // blob on the floor loses the head off the top of the frame)
  const blob = (i: number) => Boolean(LOOK_TABLE[episode.cast[(base[i] as Placement).subject.id]?.look ?? ""]?.extras.includes("slime"));
  const heights = bl.fp.map((f) => f.tall);
  const people = heights.filter((_, i) => !blob(i));
  const top = people.length > 0 ? Math.max(...people) : null;
  const world: WorldStage = { shot, bl, tall: top === null ? heights : heights.map((t, i) => (blob(i) ? top : t)) };
  const cast = base.map((_, i) => i).filter((i) => !isFg(base[i] as Placement));
  const past = base.findIndex(isFg);
  const focus = base.indexOf(lead);
  if (isFg(lead) || (cast.length === 1 && past < 0)) {
    return setupPlaced(episode, shot, world);
  }
  // a shape seen through the doors is framed with its doorway, as the layout's lens did
  const doorway = cast.some((i) => (base[i] as Placement).subject.flags.includes("silhouette")) && Boolean(stage.spots.doorway);
  if (past >= 0) {
    // (past someone at the doors, the lens stands behind where they are: the doors are shut in their face)
    const ots = otsSetup(episode, shot, stage, world, cast, past, focus, doorway);
    if (ots) {
      return ots;
    }
  }
  if (doorway) {
    return setupPlaced(episode, shot, world);
  }
  if (past < 0) {
    const pair = pastPairSetup(shot, stage, world, cast);
    if (pair) {
      return pair;
    }
  }
  return groupSetup(episode, shot, stage, world, cast, focus);
};

/**
 * Over the shoulder: the shoulder in front stands where the layout puts it, at the layout's size, low in its corner,
 * its feet on the floor: the lens rises until they are (no more than OTS_CAP over that head; past that, the shoulder
 * stands up the frame instead). Then no face behind may be under it: while one is, the lens trucks away from the
 * shoulder's side, still aimed at the figure in focus, so the shoulder (near) slides further into its corner than the
 * faces (far) move.
 */
const overShoulder = (
  episode: Episode,
  s0: Setup,
  at: (h: number, aside?: number) => Setup,
  head: V3,
  past: Placement,
  cast: Placement[],
  base: Placement[]
): Setup => {
  const stage = s0.stage;
  const pastTall = buildOf(episode, past.subject.id).floorY * HEAD_R;
  const zFg = (HEAD_R * s0.focal) / Math.max(1, past.u);
  /** the shoulder's head on the ray through its layout place, at its layout size */
  const fgHead = (t: Setup, py: number): V3 => {
    const { right, up, back } = axesOf(t.rest);
    return add(t.rest.pos, add(mul(back, -zFg), add(mul(right, ((past.x - W / 2) / t.focal) * zFg), mul(up, (-(py - H / 2) / t.focal) * zFg))));
  };
  /** how far above the floor that head's feet would be */
  const lift = (t: Setup, py: number) => {
    const h = fgHead(t, py);
    return h[1] - pastTall - stage.floor(h[0], h[2]);
  };
  let lo = head[1] - 0.3;
  let hi = head[1] + 1.6;
  for (let i = 0; i < 26; i += 1) {
    const mid = (lo + hi) / 2;
    // the higher the lens, the higher the ray through the corner meets the shoulder's head
    if (lift(at(mid), past.y) < 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  // (a lens over the head it looks past by no more than OTS_CAP: the shoulder's head where it stands then)
  const floorUnder = stage.floor(fgHead(at(lo), past.y)[0], fgHead(at(lo), past.y)[2]);
  const h = Math.min((lo + hi) / 2, floorUnder + pastTall + OTS_CAP);
  let s = at(h);
  let py = past.y;
  if (lift(s, py) < -0.005) {
    // capped: the shoulder stands up the frame until its feet reach the floor
    let a = past.y - 900;
    let b = past.y;
    for (let i = 0; i < 24; i += 1) {
      const mid = (a + b) / 2;
      if (lift(s, mid) < 0) {
        b = mid;
      } else {
        a = mid;
      }
    }
    py = (a + b) / 2;
  }
  const pastHead = fgHead(s, py);
  // the faces it must keep clear of stand where the layout has them whatever the lens (each is stood through it), and
  // the shoulder's head, which stands in the world, lands where the lens sees it
  const clearOf = (t: Setup) => {
    // (placed as seen() places a figure: by its hips, the head 6 radii over them; seen from above and near, the drawn
    // head with its hair spreads about 1.8 of those radii round that place: measured on shots 6 and 33)
    const q = project(t.rest, add(pastHead, [0, -6 * HEAD_R, 0]));
    if (!q) {
      return 1e9;
    }
    const uq = (HEAD_R * t.focal) / q.depth;
    const y = q.y - 6 * uq;
    let worst = 1e9;
    for (const p of cast) {
      // (each face stood on the floor through this lens, as seen() will stand it: where the layout puts it across,
      // the floor saying how high)
      const tall = buildOf(episode, p.subject.id).floorY * HEAD_R;
      const f = project(t.rest, add(standOf(t, p.x, p.u, tall).feet, [0, tall, 0]));
      if (!f) {
        continue;
      }
      const fu = (HEAD_R * t.focal) / f.depth;
      const gap = Math.hypot(q.x - f.x, y - f.y) - (OTS_HEAD * uq + 1.1 * fu + OTS_CLEAR * fu);
      worst = Math.min(worst, gap);
    }
    return worst;
  };
  const away = past.x < W / 2 ? 1 : -1;
  let aside = 0;
  let t = s;
  while (clearOf(t) < 0 && Math.abs(aside) < 2.5) {
    aside += 0.05 * away;
    t = at(h, aside);
  }
  return { ...t, past: { index: base.indexOf(past), head: pastHead }, pastByLens: true };
};

// ---------------------------------------------------------------- moves

/** Moves a close-up's lens pans after, and how much of the way. */
const FOLLOWED = new Set(["recoil", "back", "lunge", "stagger", "advance", "loom", "cower"]);
const PAN_AFTER = 0.7;

/**
 * (The cel finish's world staging) a shot in which someone lunges or is driven back carries the cast across the floor
 * together: the lens pans after the middle of them, this much of the way, trailing them by about a quarter of a
 * second as an operator does, so the frame follows the action and never jumps with it.
 */
const CAST_PAN = 0.65;
const CAST_PAN_LAG = [0, 0.04, 0.08, 0.12, 0.16, 0.2];
type CastPan = { mean: number; centreAt: (t: number) => number };
const castPans = new WeakMap<Setup, CastPan | null>();

/** The middle of the cast across the rest lens's frame over the shot (px), or null for a shot whose cast does not travel. */
const castPanFor = (shot: Shot, s: Setup): CastPan | null => {
  const world = s.world;
  const cast = s.base.flatMap((p, i) => (p.subject.flags.some((f) => f === "fg" || f === "silhouette") ? [] : [i]));
  const travels = cast.some((i) => (s.base[i]?.subject.moves ?? []).some((m) => FOLLOWED.has(m.verb)));
  if (!(world && styleNow() === "cel" && shot.framing !== "WS" && !s.past && !shot.fx.includes("whip") && cast.length >= 2 && travels)) {
    return null;
  }
  const lens = lensFor(s, world);
  const at = new Map<number, number>();
  const centreAt = (t: number): number => {
    const key = Math.round(t * 1000);
    const was = at.get(key);
    if (was !== undefined) {
      return was;
    }
    const feet = feetAt(world.bl, world.shot, t, lens);
    let sum = 0;
    for (const i of cast) {
      sum += project(s.rest, add(feet[i] as V3, [0, world.tall[i] ?? 1.5, 0]))?.x ?? W / 2;
    }
    if (at.size > 4000) {
      at.clear();
    }
    at.set(key, sum / cast.length);
    return sum / cast.length;
  };
  const times = [0, 0.25, 0.5, 0.75, 1].map((k) => k * Math.max(0, shot.duration - 0.02));
  return { mean: times.reduce((sum, t) => sum + centreAt(t), 0) / times.length, centreAt };
};

/** How far (px, the rest lens's) the lens pans after the cast's middle at `localT`: 0 for a shot that does not travel. */
const castPanOf = (shot: Shot, s: Setup, localT: number): number => {
  let pan = castPans.get(s);
  if (pan === undefined) {
    pan = castPanFor(shot, s);
    castPans.set(s, pan);
  }
  if (!pan) {
    return 0;
  }
  const { centreAt } = pan;
  const now = CAST_PAN_LAG.reduce((sum, lag) => sum + centreAt(Math.max(0, localT - lag)), 0) / CAST_PAN_LAG.length;
  return CAST_PAN * (pan.mean - now);
};

/** The lens's resting focal length and position moved by the shot's camera moves at `localT`. */
const movedCam = (shot: Shot, s: Setup, localT: number, staged: Staged[] | null): WorldCam => {
  const has = (name: string) => shot.fx.includes(name);
  const p = clamp(localT / Math.max(shot.duration, 0.001));
  const rest = s.rest;
  let pos = rest.pos;
  let focal = s.focal;
  const toFocus = sub(s.focusHead, rest.pos);
  const dist = len(toFocus);
  // a push or a pull: along the line to the head in focus, so it keeps its place in the frame; past a figure alone in
  // the foreground it is the lens's (a dolly would go into the back of its head): what it looks at comes nearer
  let push = 1;
  if (has("zoom-in")) {
    push = lerp(1, 1.16, smooth(p));
  }
  if (has("zoom-out")) {
    push = lerp(1.18, 1, smooth(p));
  }
  if (has("punch-in")) {
    push *= 1 + 0.16 * easeOutExpo((localT - fxTime(shot, "punch-in", turnTime(shot))) / 0.14);
  }
  if (push !== 1 && s.alonePast) {
    focal *= push;
  } else if (push !== 1) {
    pos = add(pos, mul(toFocus, 1 - 1 / push));
  }
  // a snap-zoom is the lens: from the cut it starts wide and crashes in
  const sinceSnap = localT - fxTime(shot, "snap-zoom");
  if (has("snap-zoom") && sinceSnap >= 0) {
    const from = fxTime(shot, "snap-zoom") > 0 ? 1 : 0.92;
    focal *= lerp(from, 1.3, easeOutExpo(sinceSnap / 0.28)) + p * 0.05;
  }
  // a crane up, still looking where it looked
  let lift = 0;
  if (has("rise")) {
    lift = lerp(-0.45, 0.2, smooth(clamp(p / 0.6))) * (dist / 3);
  }
  // a truck alongside a figure on the move
  let truck = 0;
  if (has("follow") && staged && s.focus >= 0) {
    const was = s.base[s.focus];
    const now = staged[s.focus];
    if (was && now && !now.hidden) {
      truck = clamp(((now.x - was.x) / was.u) * HEAD_R * 0.75, -2.2, 2.2);
    }
  }
  const carried = s.carry ? mul(s.carry.lens, localT) : ([0, 0, 0] as V3);
  const hold = add(add(add(pos, [0, lift, 0]), mul(s.right, truck)), carried);
  // handheld: a small slow wander of where it stands
  let wander: V3 = [0, 0, 0];
  if (has("handheld")) {
    wander = [noise(localT * 0.7, shot.index + 31) * 0.03, noise(localT * 0.6, shot.index + 32) * 0.02, noise(localT * 0.8, shot.index + 33) * 0.03];
  }
  const at = add(hold, wander);
  // where it looks: the rest aim carried with it, turned by pans, a whip, the hand and a jolt
  const restDir = unit(sub(rest.target, rest.pos));
  let yaw = yawOf(restDir);
  let pitch = Math.asin(clamp(restDir[1], -1, 1));
  let roll = rest.roll ?? 0;
  if (has("rise")) {
    // still looking at the figure: the aim tips down as the lens rises
    pitch -= Math.atan2(lift, dist);
  }
  // (the 2D camera's moves, as the picture moves: content carried right by a px is the lens turned left, yaw up;
  // carried down, the lens tipped up)
  const px = (n: number) => n / focal;
  if (has("pan-left")) {
    yaw += px(lerp(50, -50, p));
  }
  if (has("pan-right")) {
    yaw += px(lerp(-50, 50, p));
  }
  if (has("tilt")) {
    roll += lerp(-0.07, -0.05, p);
  }
  if (has("whip")) {
    yaw += px((1 - easeOutExpo(localT / 0.24)) * 260);
  }
  yaw += px(castPanOf(shot, s, localT));
  // a close-up of someone recoiling, backing off or lunging: the lens pans after the head (most of the way, as the
  // move goes), so the face never goes into the side crops
  if ((shot.framing === "CU" || shot.framing === "ECU") && s.focus >= 0) {
    const lead = s.base[s.focus];
    if (lead && (lead.subject.moves ?? []).some((m) => FOLLOWED.has(m.verb))) {
      const now = (staged ?? stageAt(shot, localT))[s.focus];
      if (now && !now.hidden) {
        yaw += px(-PAN_AFTER * (now.x - lead.x) * (focal / s.focal));
      }
    }
  }
  if (has("handheld")) {
    yaw += px(noise(localT * 1.3, shot.index + 21) * 12 + noise(localT * 3.1, shot.index + 22) * 4);
    pitch += px(noise(localT * 1.1, shot.index + 23) * 10 + noise(localT * 2.7, shot.index + 24) * 4);
    roll += noise(localT * 0.9, shot.index + 25) * 0.006;
  }
  for (const jolt of ["shake", "impact"]) {
    const since = localT - fxTime(shot, jolt);
    if (has(jolt) && since >= 0) {
      const decay = Math.max(0, 1 - since / 0.45) ** 2;
      yaw += px(noise(localT * 38, shot.index) * 30 * decay);
      pitch += px(noise(localT * 41, shot.index + 99) * 30 * decay);
      roll += noise(localT * 29, shot.index + 7) * 0.012 * decay;
    }
  }
  if (has("rumble")) {
    yaw += px(noise(localT * 30, shot.index + 7) * 6);
    pitch += px(noise(localT * 33, shot.index + 13) * 6);
  }
  // (a truck, a walk kept pace with or the hand's wander stops at the walls of the set's room, as a dolly does)
  const room = s.stage.room;
  return aimed(room ? intoRoom(room, at) : at, yaw, pitch, fovOf(focal), roll);
};

// ---------------------------------------------------------------- the world of a shot

export type FigureIn3d = {
  /** index into stageAt's list */
  index: number;
  stood: Stood;
  /** the placement as drawn through the lens of the instant (x, y: head centre; u: head radius; px) */
  place: Staged;
  /** distance of its hips from the lens along its axis, metres */
  depth: number;
  /** ...of its feet, and of the top of its head */
  depthFeet: number;
  depthTop: number;
  /** the angle its verticals lean at in the frame (radians, clockwise), about `pivot` */
  angle: number;
  pivot: { x: number; y: number };
  /** the floor under its feet, in the frame; the top of its head; a point half a metre along the floor to the lens's right */
  floor: { x: number; y: number };
  top: { x: number; y: number };
  aside: { x: number; y: number };
  /** how the lens sees it: above it looking down (+) or below (-), and how much nearer parts grow per head radius */
  pitch: number;
  persp: number;
  /** turned to whoever it plays to (the world staging), and where its eyes look at them */
  faced?: Facing;
  eyes?: EyeLine & { other: number };
};

export type ShotWorld = {
  stage: Stage;
  /** the set as drawn at this instant (the doors as far open as they are) */
  setId: string;
  cam: WorldCam;
  rest: WorldCam;
  focal: number;
  /** the lens moves through this instant */
  moving: boolean;
  /** the distance to the figure in focus (metres along the axis), or null */
  focusDepth: number | null;
  figures: FigureIn3d[];
};

const same = (a: WorldCam, b: WorldCam) =>
  a.fovY === b.fovY && (a.roll ?? 0) === (b.roll ?? 0) && a.pos.every((v, i) => Math.abs(v - (b.pos[i] ?? 0)) < 1e-6) && a.target.every((v, i) => Math.abs(v - (b.target[i] ?? 0)) < 1e-6);

/** The world camera of a shot at `localT` seconds into it. */
export const shotCamOf = (episode: Episode, shot: Shot, localT: number): WorldCam => {
  const s = setupOf(episode, shot);
  return movedCam(shot, s, localT, shot.fx.includes("follow") ? stageAt(shot, localT) : null);
};

/** Flags a figure seen through a world lens is drawn with: exactly how far above or below the lens is, and how near. */
const lensFlags = (flags: readonly string[], pitch: number, persp: number) => [
  ...flags.filter((f) => !(f.startsWith("pitch:") || f.startsWith("persp:"))),
  "set3d",
  `pitch:${pitch.toFixed(4)}`,
  `persp:${persp.toFixed(5)}`,
];

/** Feet with the lens's cheats added, each back on the floor. */
const cheated = (stage: Stage, feet: V3[], cheats: Cheat[]): V3[] =>
  feet.map((f, i) => {
    const c = cheats.find((x) => x.index === i);
    if (!c) {
      return f;
    }
    const x = f[0] + c.by[0];
    const z = f[2] + c.by[2];
    return [x, stage.floor(x, z), z] as V3;
  });

/** The last instant's feet of each shot's blocking, so a frame's figures are carried once, not once each. */
const feetCache = new WeakMap<Setup, { t: number; feet: V3[] }>();

/** The resting lens as the blocking's moves need it: which way is across, which way is in, and where a figure is seen. */
const lensFor = (s: Setup, world: WorldStage): LensOf => ({
  right: s.right,
  fwd: s.fwd,
  place: (i, feet) => {
    const q = project(s.rest, add(feet, [0, world.tall[i] ?? 1.5, 0]));
    return q ? { x: q.x, u: (HEAD_R * s.focal) / q.depth, z: q.depth } : null;
  },
});

/** Everyone's feet in the shot at `t`: the blocking, carried by the moves over the floor, stopped at each other. */
const worldFeet = (s: Setup, world: WorldStage, t: number): V3[] => {
  const done = feetCache.get(s);
  if (done && done.t === t) {
    return done.feet;
  }
  const moved = feetAt(world.bl, world.shot, t, lensFor(s, world));
  const cheats = s.cheats ?? [];
  const cheatedFeet = cheats.length > 0 ? cheated(s.stage, moved, cheats) : moved;
  // (whoever takes up a thing lying out of reach goes to it)
  const go = shuffles.get(world.shot);
  const feet = go ? go(t, cheatedFeet) : cheatedFeet;
  feetCache.set(s, { t, feet });
  return feet;
};

/**
 * How far a figure that plays to someone may be cheated round toward the lens from facing them square (radians, at
 * a quarter turn; less when it is turned less): a pair who talk read three-quarter to near profile toward each other.
 */
const CHEAT_MOST = 0.3;
/** The most a body faced round toward someone is turned from the lens and still seen from the front (radians). */
const TURN_MOST = 1.32;
/**
 * Past this far round (radians) whoever it plays to is behind it as the lens sees it: it is seen from behind. (Up
 * to it, drawn from the front no further round than TURN_MOST, it is cheated to the lens at most 0.35 rad.)
 */
const TURN_AWAY = TURN_MOST + 0.35;
/**
 * ...but up to this far round (radians) whoever it plays to stands beside it, a little upstage, not behind it (the
 * end of a group stood in an arc open to the lens, playing to the middle): it is cheated out to TURN_MOST and seen
 * from the front, as an actor at the end of an arc is, not turned to show the lens its back.
 */
const TURN_BESIDE = Math.PI / 2 + 0.35;
/** Moves that turn a figure round or take it out of the frame: its facing is the 2D staging's, not its partner's. */
const TURNS_ROUND = new Set(["turn", "enter-l", "enter-r", "exit-l", "exit-r", "flee", "approach", "away", "walk", "run"]);

/** Where a figure seen in the shot faces over the floor at an instant: who it plays to, and that one's head. */
/** How a figure is turned to whoever it plays to: the body's drawn yaw, which way, whether its back is to the lens, and the turn from the lens the line to them needs (radians). */
export type Facing = { yaw: number; sign: number; away: boolean; want: number };

/** The head (m) of the figure a figure plays to, where the lens stands it at `t` (a shoulder seen past: where the lens put it). */
const partnerHeadOf = (s: Setup, world: WorldStage, j: number, feet: V3[]): V3 | null => {
  if (s.pastByLens && s.past?.index === j) {
    return s.past.head;
  }
  const f = feet[j];
  return f ? add(f, [0, world.tall[j] ?? 1.5, 0]) : null;
};

/**
 * The way the world staging turns a figure that plays to someone: its body round to face them over the floor, as far
 * from the lens as that is, cheated back toward the lens by up to CHEAT_MOST, no further round than TURN_MOST (past
 * TURN_AWAY it has its back to the lens). Null where the 2D staging's turn stands: nobody to play to, `front`,
 * `profile`, a figure seen past or through a doorway, or one turning round or walking out of the frame.
 */
const facingOf = (s: Setup, world: WorldStage, cam: WorldCam, index: number, st: Staged, t: number): Facing | null => {
  const flags = st.subject.flags;
  if (flags.some((f) => f === "front" || f === "profile" || f === "fg" || f === "silhouette" || f === "lying") || st.away) {
    return null;
  }
  if ((st.subject.moves ?? []).some((m) => TURNS_ROUND.has(m.verb))) {
    return null;
  }
  const j = world.bl.partner[index] ?? -1;
  if (j < 0) {
    return null;
  }
  const feet = worldFeet(s, world, t);
  const me = feet[index];
  const them = partnerHeadOf(s, world, j, feet);
  if (!(me && them)) {
    return null;
  }
  let dir: V3 = [them[0] - me[0], 0, them[2] - me[2]];
  if (Math.hypot(dir[0], dir[2]) < 0.05) {
    return null;
  }
  // (going down for a thing on the floor, turned to it)
  const pick = pickTurnOf(s, index, t);
  const toThing: V3 = pick ? [pick.where[0] - me[0], 0, pick.where[2] - me[2]] : [0, 0, 0];
  if (pick && Math.hypot(toThing[0], toThing[2]) > 0.05) {
    dir = add(mul(unit(dir), 1 - pick.k), mul(unit(toThing), pick.k));
    if (Math.hypot(dir[0], dir[2]) < 0.05) {
      dir = toThing;
    }
  }
  const chest = add(me, [0, (world.tall[index] ?? 1.5) - 3 * HEAD_R, 0]);
  const toLens = unit([cam.pos[0] - chest[0], 0, cam.pos[2] - chest[2]]);
  const { right } = axesOf(cam);
  const across = unit([right[0], 0, right[2]]);
  const theta = Math.atan2(dot(dir, across), dot(dir, toLens));
  const a = Math.abs(theta);
  const sign = a < 0.12 ? (st.turn < 0 ? -1 : 1) : Math.sign(theta);
  if (a > TURN_AWAY) {
    // (someone held, by a hand that takes hold from behind, does not turn round to the one holding them: they pull
    // away from the grip, facing the way they faced. A shove is not a hold: whoever is shoved faces the one who shoves)
    const holder = world.bl.places[j];
    if (holder && holdsOn(holder)) {
      return null;
    }
    if (a <= TURN_BESIDE && besideIn(world, index, j)) {
      return { yaw: TURN_MOST, sign, away: false, want: a };
    }
    // whoever it plays to is behind it as the lens sees it: its back, turned as far from square as they are
    return { yaw: clamp(Math.PI - a + CHEAT_MOST * 0.5, yawFor(0), TURN_MOST), sign, away: true, want: a };
  }
  // (in the cel finish a guard with a man by the arm is square to the arm he holds: he is not cheated to the lens)
  const mine = world.bl.places[index];
  const square = styleNow() === "cel" && mine !== undefined && grabsArm(mine);
  const cheat = square ? 0 : CHEAT_MOST * Math.min(1, a / (Math.PI / 2));
  return { yaw: clamp(a - cheat, yawFor(0), TURN_MOST), sign, away: false, want: a };
};

/** One placement of the 2D staging stood on the floor and seen through `cam`. */
const seen = (episode: Episode, s: Setup, cam: WorldCam, focal: number, index: number, st: Staged, localT: number): FigureIn3d | null => {
  const blocked = s.world && !(s.pastByLens && s.past?.index === index) ? s.world : null;
  const tall = blocked ? (blocked.tall[index] ?? 1.5) : buildOf(episode, st.subject.id).floorY * HEAD_R;
  // where it stands: read through the lens at rest from where the 2D staging has it now (its moves included),
  // without the hop or the settle, which go on after; a shoulder seen past stands where the setup put it
  const was = s.base[index];
  let far: number | null = null;
  // a shape seen through the doors stands in the doorway, behind the leaves, whatever size the layout drew it
  const doorway = s.stage.spots.doorway;
  if (doorway && st.subject.flags.includes("silhouette")) {
    far = Math.max(0.5, dot(sub(doorway, s.rest.pos), s.fwd));
  }
  const re = s.reframe?.index === index ? s.reframe : null;
  let spot = re ? standOf(s, st.x + re.dx, st.u * re.k, tall, far) : standOf(s, st.x, st.u, tall, far);
  if (blocked) {
    // where the blocking stands it, carried over the floor by its moves at the instant it is drawn
    const feet = worldFeet(s, blocked, st.clock ?? localT)[index];
    spot = { feet: feet ?? spot.feet, tall };
  } else if (s.past?.index === index && was) {
    // a shoulder seen past stands where the setup stood it, moved as far as the staging moves it
    const d = (HEAD_R * s.focal) / Math.max(1, was.u);
    const moved = sub(standOf(s, st.x, st.u, tall, d * (was.u / Math.max(1, st.u))).feet, standOf(s, was.x, was.u, tall, d).feet);
    const feet = add(sub(s.past.head, [0, tall, 0]), [moved[0], 0, moved[2]]);
    spot = { feet: [feet[0], s.stage.floor(feet[0], feet[2]), feet[2]], tall };
  }
  let stood = spot;
  if (s.carry?.index === index) {
    const went = add(spot.feet, mul(s.carry.v, localT));
    stood = { ...spot, feet: [went[0], s.stage.floor(went[0], went[2]), went[2]] };
  }
  // (a `huge` look is its own build drawn half as big again about its feet: its hips are where the build's are)
  const big = blocked && LOOK_TABLE[episode.cast[st.subject.id]?.look ?? ""]?.extras.includes("huge") ? HUGE : 1;
  const hips = add(stood.feet, [0, tall / big - 6 * HEAD_R, 0]);
  const q = project(cam, hips);
  if (!q) {
    return null;
  }
  const u = (HEAD_R * focal) / q.depth;
  const up = project(cam, add(hips, [0, 0.5, 0]));
  const angle = up ? Math.atan2(up.x - q.x, q.y - up.y) : 0;
  const feet = project(cam, stood.feet);
  const floor = feet ?? { x: q.x, y: q.y + 9 * u };
  const topQ = project(cam, add(stood.feet, [0, tall + HEAD_R, 0]));
  const { right } = axesOf(cam);
  const aside = project(cam, add(stood.feet, mul(unit([right[0], 0, right[2]]), 0.5))) ?? { x: floor.x + 5 * u, y: floor.y };
  // the lens above it or below it, and how near: from its chest
  const chest = add(hips, [0, 3 * HEAD_R, 0]);
  const toCam = sub(cam.pos, chest);
  const pitch = Math.atan2(toCam[1], Math.hypot(toCam[0], toCam[2]));
  const persp = HEAD_R / len(toCam);
  // the hop, the bob, the settle: what the 2D staging drew it off its spot by, at its size here
  const drop = ((st.drop ?? 0) / Math.max(1, st.u)) * u;
  // standing in the room, a figure that plays to someone is turned round to them, as the lens sees the two
  const faced = blocked ? facingOf(s, blocked, cam, index, st, st.clock ?? localT) : null;
  const flags = lensFlags(st.subject.flags, pitch, persp);
  const subject = { ...st.subject, flags: faced ? [...flags, `yaw:${faced.yaw.toFixed(4)}`] : flags };
  const turned = faced ? { turn: faced.sign * Math.max(0.6, Math.abs(st.turn)), ...(faced.away ? { away: true } : {}) } : {};
  const place: Staged = { ...st, ...turned, subject, x: q.x, y: q.y - 6 * u + drop, u };
  // knocked flat (`floored`): tipped over backwards about the hips, which the drop has brought down to the floor
  const roll = st.roll ? -(place.turn < 0 ? -1 : 1) * st.roll : 0;
  return {
    index,
    stood,
    place,
    depth: q.depth,
    depthFeet: feet?.depth ?? q.depth,
    depthTop: topQ?.depth ?? q.depth,
    angle: angle + roll,
    pivot: { x: q.x, y: q.y + (roll === 0 ? 0 : drop) },
    floor,
    top: topQ ?? { x: q.x, y: q.y - 7 * u },
    aside,
    pitch,
    persp,
    ...(faced ? { faced } : {}),
  };
};

/**
 * A hand that points, reaches, hands over or holds a face goes to the one its figure plays to, where the lens now sees
 * that one (the 2D staging aimed it at the layout's places): `other`, in the figure's own head radii from its head.
 */
const aimHands = (world: WorldStage, figures: FigureIn3d[]) => {
  for (const f of figures) {
    const j = world.bl.partner[f.index] ?? -1;
    const o = figures.find((g) => g.index === j);
    if (!o || f.place.hidden || o.place.hidden) {
      continue;
    }
    const facing = f.place.turn >= 0 ? 1 : -1;
    const ahead = (o.place.x - f.place.x) * facing;
    if (ahead <= 0 && f.place.gesture !== "cradle") {
      continue;
    }
    f.place = { ...f.place, other: { x: ahead / Math.max(1, f.place.u), y: (o.place.y - f.place.y) / Math.max(1, f.place.u) } };
  }
};

/**
 * The drawn head on video is one designed three-quarter view (render/head.ts) whatever its body does, and its eyes
 * read in the frame: with the irises a little toward the way the head is turned (head.ts GAZE, `LENS_GAZE` here)
 * it looks into the lens; the irises go from there toward where the other's head is in the frame, the further the
 * more the look turns from the lens, until against the corner of the eye it looks side on (a quarter turn away).
 */
export const LENS_GAZE: [number, number] = [0.3, 0];
/** How far the irises go from LENS_GAZE for a look side on: across (to the corner) and up or down. */
const GAZE_SIDE: [number, number] = [0.7, 0.8];

/** Where a figure's eyes are to look at someone: its gaze (head.ts FaceInputs), the look it wants and the look drawn. */
export type EyeLine = {
  gaze: [number, number];
  /** the turn from the lens of the line to their head, and of the look as drawn (radians) */
  want: number;
  got: number;
  /** the way across the frame to their head and the way the irises go, in frame degrees (0 the way the figure faces, + down) */
  wantDir: number;
  gotDir: number;
  /** the look's miss: the angle between the look as drawn and the line to their head (radians) */
  miss: number;
};

/** A seen figure's head where the world has it: its drawn head's place in the frame, at its own depth. */
const headIn3d = (cam: WorldCam, focal: number, f: FigureIn3d): V3 => {
  const { right, up, back } = axesOf(cam);
  const z = f.depth;
  return add(cam.pos, add(mul(back, -z), add(mul(right, ((f.place.x - W / 2) / focal) * z), mul(up, (-(f.place.y - H / 2) / focal) * z))));
};

/**
 * The look from one seen figure to another's head: how far it turns from the lens, and which way in the frame, and the
 * gaze that aims the drawn eyes there (clamped to what a drawn eye can do: the rest is the miss).
 */
export const eyeLineOf = (cam: WorldCam, focal: number, f: FigureIn3d, o: FigureIn3d): EyeLine =>
  lookLineOf(cam, focal, f, headIn3d(cam, focal, o), o.place);

/** Where a thing taken up off the floor is held, for the eyes: before the chest, toward where it lay (world, m). */
const HELD_OUT = 0.35;
const HELD_DOWN = 0.45;
const heldAt = (f: FigureIn3d, lay: V3): V3 => {
  const feet = f.stood.feet;
  const out = unit([lay[0] - feet[0], 0, lay[2] - feet[2]]);
  return add(add(feet, mul(out, HELD_OUT)), [0, f.stood.tall - HELD_DOWN, 0]);
};

/** The look from a seen figure to a point in the world (`at`, where the frame has it). */
const lookLineOf = (cam: WorldCam, focal: number, f: FigureIn3d, them: V3, at: { x: number; y: number }): EyeLine => {
  const facing = f.place.turn < 0 ? -1 : 1;
  const eye = headIn3d(cam, focal, f);
  const toThem = unit(sub(them, eye));
  const toLens = unit(sub(cam.pos, eye));
  const want = Math.acos(clamp(dot(toThem, toLens), -1, 1));
  // the way across the frame, mirrored with the figure (x the way it faces)
  const dx = (at.x - f.place.x) * facing;
  const dy = at.y - f.place.y;
  const n = Math.hypot(dx, dy) || 1;
  const k = Math.sqrt(clamp(want / (Math.PI / 2)));
  const gx = LENS_GAZE[0] + (dx / n) * GAZE_SIDE[0] * k;
  const gy = LENS_GAZE[1] + (dy / n) * GAZE_SIDE[1] * k;
  const gaze: [number, number] = [clamp(gx, -1, 1), clamp(gy, -1, 1)];
  // the look as drawn, read back: how far the irises went from looking into the lens, and which way
  const ox = (gaze[0] - LENS_GAZE[0]) / GAZE_SIDE[0];
  const oy = (gaze[1] - LENS_GAZE[1]) / GAZE_SIDE[1];
  const got = clamp(Math.hypot(ox, oy)) ** 2 * (Math.PI / 2);
  const wantDir = (Math.atan2(dy, dx) * 180) / Math.PI;
  const gotDir = (Math.atan2(oy, ox) * 180) / Math.PI;
  // the miss on the sphere of looks: between the two looks, each its turn from the lens along its way across the frame
  const dirGap = Math.abs(((((wantDir - gotDir) % 360) + 540) % 360) - 180) * (Math.PI / 180);
  const miss = Math.acos(clamp(Math.cos(want) * Math.cos(got) + Math.sin(want) * Math.sin(got) * Math.cos(dirGap), -1, 1));
  return { gaze, want, got, wantDir, gotDir, miss };
};

/** Each figure that plays to someone looks at them: at their head, where the lens sees it, a shoulder seen past included. */
const aimEyes = (s: Setup, world: WorldStage, cam: WorldCam, focal: number, figures: FigureIn3d[], t: number) => {
  for (const f of figures) {
    const p = f.place;
    if (p.hidden || p.away || p.subject.flags.some((x) => x === "fg" || x === "silhouette" || x === "lying")) {
      continue;
    }
    // (going down for a thing on the floor, the eyes are on it, not on whoever the figure plays to; once it is up in
    // the hand, on it there, before the chest)
    const pick = pickTurnOf(s, f.index, t);
    const held = pick ? add(mul(pick.where, 1 - pick.up), mul(heldAt(f, pick.where), pick.up)) : null;
    const q = pick && held && pick.k > PICK_TURN / 2 ? project(cam, held) : null;
    if (held && q && q.depth > 0) {
      f.place = { ...p, gaze: lookLineOf(cam, focal, f, held, q).gaze };
      continue;
    }
    const o = figures.find((g) => g.index === (world.bl.partner[f.index] ?? -1));
    if (!o || o.place.hidden) {
      continue;
    }
    const line = eyeLineOf(cam, focal, f, o);
    f.place = { ...p, gaze: line.gaze };
    f.eyes = { ...line, other: o.index };
  }
};

/** A shot's setup, its blocking shuffled into the room the first time it is asked for. */
const shuffledSetup = (episode: Episode, shot: Shot) => {
  const s = setupOf(episode, shot);
  if (s.world && !shuffles.has(shot)) {
    shuffleOf(episode, shot);
    feetCache.delete(s);
  }
  return s;
};

/** The lens of a shot at `t`, with the cast as `staged` (stageAt at the drawn time), as shotWorldOf stands it. */
export const lensAt = (episode: Episode, shot: Shot, t: number, staged: Staged[]): WorldCam => movedCam(shot, shuffledSetup(episode, shot), t, staged);

/** Whether two lenses are the same lens. */
export const sameLens = (a: WorldCam, b: WorldCam) => same(a, b);

/**
 * The whole world of a shot at an instant: the set, the lens, and every figure of `staged` (stageAt at the drawn
 * time) stood on the floor and seen through the lens.
 */
export const shotWorldOf = (episode: Episode, shot: Shot, localT: number, staged: Staged[], lensT = localT): ShotWorld => {
  const s = shuffledSetup(episode, shot);
  // (the lens may be asked for at another moment than the rest: a frame between drawings is drawn through the
  // drawing's own lens and moved after, see final.ts)
  const cam = movedCam(shot, s, lensT, staged);
  const before = movedCam(shot, s, Math.max(0, lensT - 1 / 30), shot.fx.includes("follow") ? stageAt(shot, Math.max(0, lensT - 1 / 30)) : null);
  const after = movedCam(shot, s, Math.min(shot.duration, lensT + 1 / 30), shot.fx.includes("follow") ? stageAt(shot, Math.min(shot.duration, lensT + 1 / 30)) : null);
  const moving = !(same(cam, before) && same(cam, after));
  const focal = focalOf(cam);
  const figures: FigureIn3d[] = [];
  let focusDepth: number | null = null;
  for (const [index, st] of staged.entries()) {
    if (!s.base[index]) {
      continue;
    }
    const f = seen(episode, s, cam, focal, index, st, localT);
    if (!f) {
      continue;
    }
    figures.push(f);
    if (index === s.focus && !st.subject.flags.includes("fg")) {
      focusDepth = f.depth;
    }
  }
  if (s.world) {
    aimHands(s.world, figures);
    // a hand goes down for a thing let fall earlier in the scene, and comes up with it
    const picks = picksOf(episode, shot, cam, figures, localT);
    // hands aimed at someone land on them (engine/reach.ts), and whoever shuts doors on himself has his on their edges
    reachHands(episode, shot, figures, s.world.bl.partner, localT, picks, inTheGap(episode, shot, s.stage, cam, figures, localT), blowsOf(episode, shot, figures, s.world.bl.partner, localT));
    // ...and eyes look at them
    aimEyes(s, s.world, cam, focal, figures, localT);
  }
  // past a figure alone in the foreground the focus is on what it looks at: the doors, where the set has them
  const arch = s.stage.arch;
  const lead = s.base[s.focus];
  if (focusDepth === null && arch && lead && isFg(lead)) {
    focusDepth = Math.max(0.5, -dot(sub(arch.face, cam.pos), axesOf(cam).back));
  }
  // ...or on the thing it is looking at
  const looked = s.stage.spots.looked;
  if (focusDepth === null && looked && s.alonePast) {
    focusDepth = Math.max(0.5, -dot(sub(looked, cam.pos), axesOf(cam).back));
  }
  return { stage: s.stage, setId: setIdOf(episode, shot, localT), cam, rest: s.rest, focal, moving, focusDepth, figures };
};

// ---------------------------------------------------------------- things let fall, and taken up again

const modelledOf = (episode: Episode, id: string) => {
  const look = LOOK_TABLE[episode.cast[id]?.look ?? ""];
  return bodyMode() === "3d" && look !== undefined && modelled(look);
};

/** The things a shot's figures do `verb` to (`drops`, `takes`), with who and when. */
const propUses = (shot: Shot, verb: string) =>
  shot.subjects.flatMap((who) =>
    (who.moves ?? []).flatMap((m) => {
      const used = propOfMove(m.verb);
      return used && used.verb === verb ? [{ id: who.id, kind: used.thing, at: m.at ?? turnTime(shot) }] : [];
    })
  );

const rests = new WeakMap<Shot, Map<string, V3 | null>>();

/**
 * Where a thing let fall in the shot comes to rest (world, m): on the floor straight under the hand that let it go,
 * where that hand was when it opened. The world staging only.
 */
export const restOfDrop = (episode: Episode, shot: Shot, kind: string): V3 | null => {
  let memo = rests.get(shot);
  if (!memo) {
    memo = new Map();
    rests.set(shot, memo);
  }
  if (memo.has(kind)) {
    return memo.get(kind) ?? null;
  }
  memo.set(kind, null);
  const use = propUses(shot, "drops").find((d) => d.kind === kind);
  if (!(use && stagingOn())) {
    return null;
  }
  const s = setupOf(episode, shot);
  const staged = stageAt(shot, use.at);
  const w = shotWorldOf(episode, shot, use.at, staged);
  const places = staged.map((st, i) => w.figures.find((g) => g.index === i)?.place ?? st);
  const thing = propsAt(shot, use.at, places, (id) => buildOf(episode, id), (id) => modelledOf(episode, id)).find(
    (p) => p.kind === kind && p.holder.subject.id === use.id
  );
  const f = w.figures.find((g) => g.place.subject.id === use.id);
  if (!(thing && f)) {
    return null;
  }
  const q = unproject(w.cam, thing.x, thing.y, f.depth);
  let at: V3 = [q[0], s.stage.floor(q[0], q[2]), q[2]];
  // ...but let go from a hand held out to someone, it is thrown down at their feet
  const to = w.figures.find((g) => g.index === s.world?.bl.partner[f.index]);
  if (to && !to.place.hidden && THROWN_FROM.has(f.place.gesture ?? "")) {
    const away = sub(f.stood.feet, to.stood.feet);
    const d = Math.hypot(away[0], away[2]);
    if (d > THROWN_SHORT && d < THROWN_MOST) {
      let x = to.stood.feet[0] + (away[0] / d) * THROWN_SHORT;
      let z = to.stood.feet[2] + (away[2] / d) * THROWN_SHORT;
      if (styleNow() === "cel") {
        // (in the cel finish it lands in the open between them, clear of everyone's feet (a seated figure's own feet
        // stand out in front of it), seen whole on the floor and never under a shoe, and within reach of whoever
        // takes it up later in the scene, from where they will be)
        const mid = Math.min(THROWN_SHORT, d / 2);
        const spot = clearSpotOf(episode, shot, kind, w, [to.stood.feet[0] + (away[0] / d) * mid, 0, to.stood.feet[2] + (away[2] / d) * mid], to.stood.feet);
        x = spot[0];
        z = spot[2];
      }
      at = [x, s.stage.floor(x, z), z];
    }
  }
  memo.set(kind, at);
  return at;
};

/** Gestures that hold a hand out to someone: a thing let go from one is thrown down at their feet... */
const THROWN_FROM = new Set(["reach", "offer", "proffer", "thrust", "shoo", "point"]);
/** ...this far short of them (m), if they stand nearer than this. */
const THROWN_SHORT = 0.48;
const THROWN_MOST = 3;
/** (the cel finish) It lands with its middle at least this far from where anyone stands, a seated figure's own feet
 * (this far out in front of its seat) at least this far, and each end of it (this far either side, across the lens)
 * this far from any of those (m)... */
const THROWN_CLEAR = 0.42;
const THROWN_CLEAR_SAT = 0.5;
const SEAT_FEET_OUT = 0.5;
const THROWN_CLEAR_FEET = 0.3;
const THROWN_HALF = 0.3;
const THROWN_CLEAR_END = 0.18;
/** ...searched for this far round where it was thrown, this finely (m)... */
const THROWN_SEARCH = 1.2;
const THROWN_GRID = 0.05;
/** ...and seen whole, both its ends at least this far inside the frame's sides and above its foot (px), through this
 * shot's lens and the taking shot's. */
const THROWN_IN = 70;
/** ...and in front of (this much nearer the lens than) anyone's feet it lies within this of (m). */
const THROWN_BEFORE = 0.1;
const THROWN_BEHIND_NEAR = 0.9;

/**
 * Where a thing thrown down lands (the cel finish): the clear spot on the floor nearest where it was thrown, a little
 * toward whoever takes it up later in the scene. Clear of everyone in the shot as the throw lands and as the shot ends,
 * of their seated feet, and of everyone where the taking shot stands them; whole in the frame of both shots. (Whoever
 * takes it up goes to it, camera.ts worldFeet.) `thrown` and `at` are on the floor (world, m).
 */
const clearSpotOf = (episode: Episode, shot: Shot, kind: string, w: ShotWorld, thrown: V3, at: V3): V3 => {
  const scene = sceneOf(episode, shot);
  const take = scene.find((x) => x.index > shot.index && propUses(x, "takes").some((u) => u.kind === kind));
  const taker = take ? propUses(take, "takes").find((u) => u.kind === kind)?.id : undefined;
  const ts = take ? setupOf(episode, take) : undefined;
  const bl = ts?.world?.bl;
  const ti = bl && taker ? bl.places.findIndex((p) => p.subject.id === taker) : -1;
  const root: V3 = (bl && ti >= 0 ? bl.feet[ti] : undefined) ?? at;
  // what it must keep clear of: [where, how far]; it lies in front of whatever it is near (it is drawn over them)
  const keep: [V3, number][] = [];
  const kerb = kerbOf(episode, shot);
  const end = shotWorldOf(episode, shot, shot.duration, stageAt(shot, shot.duration));
  for (const g of [...w.figures, ...end.figures]) {
    if (g.place.hidden) {
      continue;
    }
    const sat = sits(shot, g.place.subject.id);
    keep.push([g.stood.feet, sat ? THROWN_CLEAR_SAT : THROWN_CLEAR]);
    if (sat && kerb) {
      keep.push([add(g.stood.feet, mul(kerb.forward, SEAT_FEET_OUT)), THROWN_CLEAR_FEET]);
    }
  }
  for (const feet of bl?.feet ?? []) {
    keep.push([feet, THROWN_CLEAR]);
  }
  const toLens = sub(w.cam.pos as V3, thrown);
  const lens = unit([toLens[0], 0, toLens[2]]);
  const across: V3 = [lens[2], 0, -lens[0]];
  const gap = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[2] - q[2]);
  const before = (p: V3) => keep.every(([k]) => gap(p, k) > THROWN_BEHIND_NEAR || dot(sub(p, k), lens) >= THROWN_BEFORE);
  const cams = [w.cam, ...(ts ? [ts.rest] : [])];
  const floor = setupOf(episode, shot).stage.floor;
  const seenWhole = (e: V3) =>
    cams.every((c) => {
      const q = project(c, [e[0], floor(e[0], e[2]), e[2]]);
      return q !== null && q.depth > 0 && q.x > THROWN_IN && q.x < W - THROWN_IN && q.y < H - THROWN_IN;
    });
  const clear = (p: V3) =>
    keep.every(([k, r]) => gap(p, k) >= r) &&
    before(p) &&
    [-1, 1].every((sign) => {
      const e = add(p, mul(across, sign * THROWN_HALF));
      return keep.every(([k]) => gap(e, k) >= THROWN_CLEAR_END) && seenWhole(e);
    });
  let best: V3 = thrown;
  let cost = Number.POSITIVE_INFINITY;
  const n = Math.round(THROWN_SEARCH / THROWN_GRID);
  for (let i = -n; i <= n; i += 1) {
    for (let j = -n; j <= n; j += 1) {
      const p: V3 = [thrown[0] + i * THROWN_GRID, 0, thrown[2] + j * THROWN_GRID];
      const c = gap(p, thrown) + 0.5 * Math.max(0, gap(p, root) - PICK_NEAR);
      if (gap(p, thrown) <= THROWN_SEARCH && c < cost && clear(p)) {
        cost = c;
        best = p;
      }
    }
  }
  return best;
};

/**
 * Things someone in the shot takes up that were let fall earlier in the scene and not taken up since, and where each
 * lies (world, m). A thing let go in the shot just before is thrown across the cut instead (render/final.ts acrossOf).
 */
export const lyingOf = (episode: Episode, shot: Shot): Map<string, V3> => {
  const out = new Map<string, V3>();
  if (!stagingOn()) {
    return out;
  }
  const first = sceneOf(episode, shot)[0]?.index ?? shot.index;
  for (const { kind } of propUses(shot, "takes")) {
    for (let i = shot.index - 1; i >= first; i -= 1) {
      const earlier = episode.shots[i];
      if (!earlier || propUses(earlier, "takes").some((u) => u.kind === kind)) {
        break;
      }
      if (propUses(earlier, "drops").some((u) => u.kind === kind)) {
        const at = i < shot.index - 1 ? restOfDrop(episode, earlier, kind) : null;
        if (at) {
          out.set(kind, at);
        }
        break;
      }
    }
  }
  return out;
};

/** A hand goes down for a thing on the floor over this long before it closes on it, holds, and comes up over this long (s). */
const PICK_DOWN = 0.28;
const PICK_HOLD = 0.08;
const PICK_UP = 0.3;
/**
 * (the cel finish) Whoever takes up a thing lying further off than this (m) goes to it, on their feet or on their
 * knees, until it lies this far off, over this long (s) ending as the hand closes on it, and stays there.
 */
const PICK_NEAR = 0.56;
/** (on the knees the trunk bows no more than about 55 degrees, so the knees go nearer: body.ts KNEEL_TRUNK_MOST) */
const PICK_NEAR_KNEELING = 0.36;
const PICK_GO = 0.36;
const PICK_GO_LEAST = 0.12;

const shuffles = new WeakMap<Shot, ((t: number, feet: V3[]) => V3[]) | null>();

/**
 * (the cel finish) Whoever goes down for a thing on the floor turns to it as they go, so the bow goes over it, not
 * on past it the way they faced; they face it from as they set off until the hand has closed on it, and turn back as
 * the hand comes up. Registered by shuffleOf, read by facingOf and aimEyes.
 */
const pickTurns = new WeakMap<Setup, { i: number; where: V3; at: number; near: number; speaks: boolean }[]>();

/**
 * How far round to the thing on the floor a figure that takes it up is turned at `t` (0 to 1): at most PICK_TURN of
 * the way from whoever it plays to, so a bow toward the lens is still seen three-quarter, not end on. It turns back
 * to them as the hand comes up only if it speaks after; otherwise it stays turned to what it now holds.
 */
const PICK_TURN = 0.6;
const pickTurnAt = (at: number, t: number, back: boolean): number => {
  const start = Math.max(0, at - PICK_GO);
  if (t < at + PICK_HOLD || !back) {
    return PICK_TURN * smooth(clamp((t - start) / Math.max(PICK_GO_LEAST, (at - start) * 0.6)));
  }
  return PICK_TURN * (1 - smooth(clamp((t - at - PICK_HOLD) / PICK_UP)));
};

/**
 * A figure that takes a thing up off the floor at `t`: where it lay, how far round to it the figure is turned, and
 * whether the hand has it up off the floor yet (`up`, 0 to 1).
 */
const pickTurnOf = (s: Setup, index: number, t: number): { where: V3; k: number; up: number } | null => {
  const g = pickTurns.get(s)?.find((x) => x.i === index);
  const k = g ? pickTurnAt(g.at, t, g.speaks) : 0;
  return g && k > 0 ? { where: g.where, k, up: smooth(clamp((t - g.at - PICK_HOLD) / PICK_UP)) } : null;
};

/**
 * How everyone in the shot who takes up a thing lying on the floor has gone to it by `t`: their feet moved toward it
 * (the cel finish). Registered by shotWorldOf (which knows the episode) and read by worldFeet.
 */
const shuffleOf = (episode: Episode, shot: Shot): ((t: number, feet: V3[]) => V3[]) | null => {
  if (shuffles.has(shot)) {
    return shuffles.get(shot) ?? null;
  }
  shuffles.set(shot, null);
  const uses = propUses(shot, "takes");
  const lying = uses.length > 0 && styleNow() === "cel" ? lyingOf(episode, shot) : new Map<string, V3>();
  const bl = setupOf(episode, shot).world?.bl;
  const goes = uses.flatMap((u) => {
    const where = lying.get(u.kind);
    const i = bl ? bl.places.findIndex((p) => p.subject.id === u.id) : -1;
    const near = bl?.places[i]?.subject.flags.includes("kneeling") ? PICK_NEAR_KNEELING : PICK_NEAR;
    const speaks = shot.lines.some((l) => (l.kind === "say" || l.kind === "think") && l.speakerId === u.id && l.end > u.at);
    return where && i >= 0 ? [{ i, where, at: u.at, near, speaks }] : [];
  });
  if (goes.length === 0) {
    return null;
  }
  const setup = setupOf(episode, shot);
  pickTurns.set(setup, goes);
  const fn = (t: number, feet: V3[]): V3[] => {
    const out = feet.slice();
    for (const g of goes) {
      const from = feet[g.i];
      if (!from) {
        continue;
      }
      const off = sub(g.where, from);
      const d = Math.hypot(off[0], off[2]);
      const start = Math.max(0, g.at - PICK_GO);
      const k = smooth(clamp((t - start) / Math.max(PICK_GO_LEAST, g.at - start)));
      if (d > g.near && k > 0) {
        const go = ((d - g.near) / d) * k;
        out[g.i] = [from[0] + off[0] * go, from[1], from[2] + off[2] * go];
      }
    }
    return out;
  };
  shuffles.set(shot, fn);
  return fn;
};

/**
 * Everyone in the shot taking up a thing that lies on the floor: their hand sent down to it (engine/reach.ts) as the
 * moment comes, closed on it at that moment, and brought back up to the gesture the script gives them after.
 */
/** The height up from his feet (m) at which a man shutting doors on himself holds their edges (as final.ts leafGap3d). */
const LEAF_HOLD = 1.12;
/** ...each palm flat on its leaf this far in from the leaf's edge, toward its hinge (m). */
const LEAF_PALM_ON = 0.06;

/**
 * (the cel finish) A man in the gap of doors slammed from behind (`shut@t`, `silhouette`), seen against the light: he
 * stands where the blocking stands him, in the doorway, and does not move with the gap; his palms go flat on the two
 * leaves just in from their meeting edges, where the lens sees them as the set draws them that instant, at the height
 * of his hands and held in his own plane, so his arms go out to them across the frame. The leaves, swinging to in
 * front of him, hide him (render/final.ts occlude). Returns where his hands go; nothing once the leaves have met.
 */
const inTheGap = (episode: Episode, shot: Shot, stage: Stage, cam: WorldCam, figures: FigureIn3d[], localT: number): LeafPush[] => {
  const leaves = stage.leaves;
  if (!(stagingCel() && leaves && shot.fx.includes("shut"))) {
    return [];
  }
  // (the set swings its leaves in twentieths)
  const open = Math.round(doorOpenAt(shot, localT) * 20) / 20;
  if (open <= 0) {
    return [];
  }
  const angle = Math.acos(1 - 0.8 * open);
  const along = leaves.half - 0.01 - LEAF_PALM_ON;
  const out: LeafPush[] = [];
  for (const f of figures) {
    const id = f.place.subject.id;
    if (!(f.place.subject.flags.includes("silhouette") && LOOK_TABLE[episode.cast[id]?.look ?? ""]?.male) || f.place.hidden) {
      continue;
    }
    const y = f.stood.feet[1] + LEAF_HOLD;
    const palm = (side: number) => project(cam, [side * (leaves.half - along * Math.cos(angle)), y, leaves.z + along * Math.sin(angle)]);
    const a = palm(-1);
    const b = palm(1);
    if (!(a && b)) {
      continue;
    }
    out.push({ index: f.index, edges: [{ x: a.x, y: a.y, depth: f.depth }, { x: b.x, y: b.y, depth: f.depth }] });
  }
  return out;
};

/**
 * Everyone in the shot taking up a thing that lies on the floor: their hand sent down to it (engine/reach.ts) as the
 * moment comes, closed on it at that moment, and brought back up to the gesture the script gives them after.
 */
const picksOf = (episode: Episode, shot: Shot, cam: WorldCam, figures: FigureIn3d[], localT: number): FloorPick[] => {
  const lying = lyingOf(episode, shot);
  const out: FloorPick[] = [];
  for (const { id, kind, at } of propUses(shot, "takes")) {
    const where = lying.get(kind);
    const f = figures.find((g) => g.place.subject.id === id);
    const q = where ? project(cam, add(where, [0, 0.03, 0])) : null;
    const k = localT - at;
    if (!(f && q) || k < -PICK_DOWN || k > PICK_HOLD + PICK_UP || f.place.hidden) {
      continue;
    }
    const after = f.place.gesture;
    let weight = 1;
    if (k < 0) {
      weight = smooth(clamp((k + PICK_DOWN) / PICK_DOWN));
      f.place = { ...f.place, gestureFrom: after, gesture: PICK_GESTURE, blend: weight };
    } else if (k < PICK_HOLD) {
      f.place = { ...f.place, gesture: PICK_GESTURE, gestureFrom: undefined, blend: undefined };
    } else {
      const back = smooth(clamp((k - PICK_HOLD) / PICK_UP));
      weight = 1 - back;
      f.place = { ...f.place, gestureFrom: PICK_GESTURE, gesture: after === PICK_GESTURE ? "idle" : after, blend: back };
    }
    out.push({ index: f.index, at: { x: q.x, y: q.y, depth: q.depth }, weight });
  }
  return out;
};

/** How far round the chest is wound back for a blow, and driven through with it (radians on the hips). */
const BLOW_TWIST_BACK = -0.5;
const BLOW_TWIST_IN = 0.42;

/**
 * Everyone in the shot who throws a blow (a `punch`, a `smash`: acting.ts BLOWS) at a slime: the fist goes onto the
 * slime itself, low on the floor, the knees bending and the trunk going down to it as the blow is wound up, the chest
 * wound back and then driven through. A punch lands on the slime's flank, a little over half way up it; a smash comes
 * down over its crown.
 */
const blowsOf = (episode: Episode, shot: Shot, figures: FigureIn3d[], partner: number[], localT: number): Blow[] => {
  const out: Blow[] = [];
  const slime = (g: FigureIn3d) => Boolean(LOOK_TABLE[episode.cast[g.place.subject.id]?.look ?? ""]?.extras.includes("slime"));
  for (const f of figures) {
    if (f.place.hidden || f.place.subject.flags.includes("fg") || slime(f)) {
      continue;
    }
    const g = figures.find((x) => x.index === (partner[f.index] ?? -1)) ?? figures.find((x) => x !== f && slime(x));
    if (!(g && slime(g)) || g.place.hidden) {
      continue;
    }
    for (const blow of blowTimes(shot, f.place.subject)) {
      const s = localT - blow.at;
      const gone = blow.next === null ? 0 : smooth(clamp((localT - blow.next + 0.1) / 0.45));
      if (s < -BLOW_WIND || gone >= 1) {
        continue;
      }
      const down = s < 0 ? smooth(clamp((s + BLOW_WIND) / BLOW_WIND)) : 1 - gone;
      let twist = BLOW_TWIST_IN * (1 - gone);
      if (s < -BLOW_DRIVE) {
        twist = BLOW_TWIST_BACK * smooth(clamp((s + BLOW_WIND) / (BLOW_WIND - BLOW_DRIVE - 0.05)));
      } else if (s < 0) {
        twist = BLOW_TWIST_BACK + (BLOW_TWIST_IN - BLOW_TWIST_BACK) * clamp((s + BLOW_DRIVE) / BLOW_DRIVE);
      }
      const u = g.place.u;
      const toward = f.floor.x >= g.floor.x ? 1 : -1;
      const at =
        blow.gesture === "smash"
          ? { x: g.floor.x + toward * SLIME.half * 0.75 * u, y: g.floor.y - SLIME.tall * 1.2 * u, depth: g.depth }
          : { x: g.floor.x + toward * SLIME.half * 0.45 * u, y: g.floor.y - SLIME.tall * 0.6 * u, depth: g.depth };
      out.push({ index: f.index, gesture: blow.gesture, at, weight: down, twist });
    }
  }
  return out;
};

/**
 * A block of stone someone sits on in a 3D set: its middle on the floor, the way its sitter faced (`forward`) and
 * across that, its half sizes along those two (m) and how high it stands.
 */
export type Kerb = { centre: V3; forward: V3; across: V3; half: [number, number]; height: number };

/**
 * What a figure sits on, by posture (body.ts, in head radii from the body's own axis, its sitter's back to front):
 * `seat` a block a little under knee height, `kerb` a kerbstone a hand high.
 */
const SITS: Record<string, { top: number; back: number; front: number; half: number }> = {
  seat: { top: 2.9, back: -1.45, front: 2.0, half: 4.2 },
  kerb: { top: 1.1, back: -2.3, front: 0.65, half: 4.2 },
};

const kerbs = new Map<Shot, Kerb | null>();

/** How far in front of the kerb someone who sat on it stands (or kneels) once up (m). */
const OFF_KERB = 0.5;

/** Whether this figure sits on something in the shot. */
const sits = (shot: Shot, id: string) => shot.subjects.some((x) => x.id === id && (x.flags.includes("seat") || x.flags.includes("kerb")));

/**
 * The kerb of a scene: where its first sitter sat (on a `seat` or a `kerb`), as that shot's lens stood him. It is part
 * of the set from then on, there in every shot of the scene whether anyone sits on it or not.
 */
export const kerbOf = (episode: Episode, shot: Shot): Kerb | null => {
  const scene = sceneOf(episode, shot);
  const first = scene[0];
  if (!first) {
    return null;
  }
  if (kerbs.has(first)) {
    return kerbs.get(first) ?? null;
  }
  let kerb: Kerb | null = null;
  for (const other of scene) {
    if (other.object || !shotIn3d(other)) {
      continue;
    }
    const index = other.subjects.findIndex((x) => (x.flags.includes("seat") || x.flags.includes("kerb")) && x.pose !== "wheel" && x.pose2 !== "wheel");
    const subject = other.subjects[index];
    if (!subject) {
      continue;
    }
    const sits = SITS[subject.flags.includes("seat") ? "seat" : "kerb"];
    const f = shotWorldOf(episode, other, 0, stageAt(other, 0)).figures.find((g) => g.index === index);
    if (!(sits && f)) {
      continue;
    }
    const { right, back } = axesOf(setupOf(episode, other).rest);
    const yaw = yawFor(f.place.turn) * (f.place.turn < 0 ? -1 : 1);
    const forward = unit([back[0] * Math.cos(yaw) + right[0] * Math.sin(yaw), 0, back[2] * Math.cos(yaw) + right[2] * Math.sin(yaw)]);
    const across: V3 = [forward[2], 0, -forward[0]];
    const mid = ((sits.back + sits.front) / 2) * HEAD_R;
    const feet = f.stood.feet;
    kerb = {
      centre: [feet[0] + forward[0] * mid, feet[1], feet[2] + forward[2] * mid],
      forward,
      across,
      half: [sits.half * HEAD_R, ((sits.front - sits.back) / 2) * HEAD_R],
      height: sits.top * HEAD_R,
    };
    break;
  }
  kerbs.set(first, kerb);
  return kerb;
};

/**
 * Placements of the shot's layout (placeSubjects' order: captions, balloons) as the world lens of `localT` sees them,
 * where it stands them.
 */
export const placesIn3d = <P extends Placement>(episode: Episode, shot: Shot, localT: number, places: P[]): P[] => {
  const s = setupOf(episode, shot);
  const cam = movedCam(shot, s, localT, shot.fx.includes("follow") ? stageAt(shot, localT) : null);
  const focal = focalOf(cam);
  return places.map((p, index) => {
    // (a blocked figure is where it has got to when its last line ends, as a caption has it in the 2D staging)
    const clock = s.world ? captionTimeOf(shot, p.subject.id) : undefined;
    const st = { ...p, drop: 0, ...(clock === undefined ? {} : { clock }) } as unknown as Staged;
    const f = s.base[index] ? seen(episode, s, cam, focal, index, st, localT) : null;
    return f ? { ...p, x: f.place.x, y: f.place.y, u: f.place.u } : p;
  });
};

/** The resting lens's setup, for tools: the episode's key, the scene's set and where it looks. */
export const describeShot = (episode: Episode, shot: Shot) => {
  const s = setupOf(episode, shot);
  return { episode: episodeKeyOf(episode), set: s.stage.id, rest: s.rest, focal: s.focal };
};

// ---------------------------------------------------------------- target points on a placed figure

/** The named points on a figure that hands go to and lenses look at. */
export const TARGETS = ["head", "collar", "chest", "shoulderL", "shoulderR", "handL", "handR", "waist"] as const;
export type TargetName = (typeof TARGETS)[number];

/** A point on a placed figure: where it is in the world (m) and in the 1080 x 1920 frame, and how far in front of the lens. */
export type Target = { world: V3; screen: { x: number; y: number }; depth: number };

/** A placed figure's target points at an instant, and how far it stands from the lens (its hips, its feet). */
export type FigureTargets = { index: number; id: string; depth: number; depthFeet: number; feet: V3; points: Record<TargetName, Target> };

/**
 * Where a frame point at `depth` metres along the lens's axis is in the world: the point on the ray through it.
 * (A figure is drawn flat at its own depth, so its points are put on that plane, the near side of the body a little
 * nearer: `toward`, metres toward the lens.)
 */
const unproject = (cam: WorldCam, x: number, y: number, depth: number): V3 => {
  const { right, up, back } = axesOf(cam);
  const f = focalOf(cam);
  return add(cam.pos, add(mul(back, -depth), add(mul(right, ((x - W / 2) / f) * depth), mul(up, (-(y - H / 2) / f) * depth))));
};

/**
 * The target points of every figure of a shot at `localT` (the world staging's API for the streams that put hands on
 * bodies and stand bodies behind things): head, collar (the front of the neck's root), chest, waist, both shoulders
 * and both hands, L and R as they lie across the frame (L the one further left). Screen points are where the drawn
 * figure has them (its rig, leaned as its verticals lean); world points are those frame points on the figure's own
 * depth, the front of the body (collar, chest, waist) stood out toward the lens by its footprint's depth.
 */
export const targetsOf = (episode: Episode, shot: Shot, localT: number): FigureTargets[] => {
  const drawnT = Math.floor(localT * 12) / 12;
  const world = shotWorldOf(episode, shot, localT, stageAt(shot, drawnT));
  const s = setupOf(episode, shot);
  const out: FigureTargets[] = [];
  for (const f of world.figures) {
    const p = f.place;
    if (p.hidden) {
      continue;
    }
    const build = buildOf(episode, p.subject.id);
    const sk = skeleton({ ...p, turn: 1 }, build, { turn: p.turn, back: p.away, modelled: true });
    const facing = (p.turn < 0 ? -1 : 1) * (p.squash ?? 1);
    const c = Math.cos(sk.lean);
    const sn = Math.sin(sk.lean);
    const ca = Math.cos(f.angle);
    const sa = Math.sin(f.angle);
    const at = (hx: number, hy: number) => {
      // the rig's point in the frame, then turned with the figure's verticals about its hips
      const x0 = p.x + facing * p.u * (hx * c - hy * sn);
      const y0 = p.y + sk.drop * p.u + p.u * (hx * sn + hy * c);
      const dx = x0 - f.pivot.x;
      const dy = y0 - f.pivot.y;
      return { x: f.pivot.x + dx * ca - dy * sa, y: f.pivot.y + dx * sa + dy * ca };
    };
    const front = (s.world?.bl.fp[f.index]?.frontU ?? 0.1) * Math.cos(yawFor(p.turn));
    const point = (hx: number, hy: number, toward = 0): Target => {
      const q = at(hx, hy);
      const depth = Math.max(0.05, f.depth - toward);
      return { world: unproject(world.cam, q.x, q.y, depth), screen: q, depth };
    };
    const arms = [sk.left, sk.right].map((a) => ({ shoulder: at(a.shoulder.x, a.shoulder.y), hand: at(a.hand.x, a.hand.y), raw: a }));
    const [l, r] = (arms[0]?.hand.x ?? 0) <= (arms[1]?.hand.x ?? 0) ? [arms[0], arms[1]] : [arms[1], arms[0]];
    const [sl, sr] = (arms[0]?.shoulder.x ?? 0) <= (arms[1]?.shoulder.x ?? 0) ? [arms[0], arms[1]] : [arms[1], arms[0]];
    const raw = (a: typeof l, which: "hand" | "shoulder") => (a ? point(a.raw[which].x, a.raw[which].y) : point(0, 0));
    out.push({
      index: f.index,
      id: p.subject.id,
      depth: f.depth,
      depthFeet: f.depthFeet,
      feet: f.stood.feet,
      points: {
        head: point(0, 0),
        collar: point(0.3, build.shoulderY - 0.1, front * 0.8),
        chest: point(0.45, build.shoulderY + 1.2, front),
        waist: point(0.2, build.waistY, front * 0.8),
        shoulderL: raw(sl, "shoulder"),
        shoulderR: raw(sr, "shoulder"),
        handL: raw(l, "hand"),
        handR: raw(r, "hand"),
      },
    });
  }
  return out;
};
