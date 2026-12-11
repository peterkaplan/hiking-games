import { floorAt, type Vec3, viewOf, type WorldCam } from "../render/set3d/index";
import { LOOK_TABLE } from "../render/looks";
import { focusOf, H, type Placement, placeSubjects, W } from "./layout";
import { episodeKeyOf, type Stage, setIdOf, stageIdOf, stageOf } from "./marks";
import { FEMALE, MALE } from "./rig";
import { type Staged, stageAt } from "./stage";
import type { Episode, Shot } from "./types";
import { clamp, easeOutExpo, fxTime, lerp, noise, smooth } from "./util";
import { turnTime } from "./acting";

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
/** How far round toward the way a lone figure faces the lens swings off square to the line (radians). */
const SWING: Record<string, number> = { WS: 0.3, MS: 0.5, CU: 0.45, ECU: 0.4 };
/** ...and for an over-the-shoulder, behind the shoulder of the figure in front. */
const OTS_SWING = 0.62;
/** The lens's height off the floor for a wide shot, and below the head of the figure in focus for a closer one. */
const WIDE_HEIGHT = 1.3;
const UNDER_HEAD: Record<string, number> = { MS: 0.2, CU: 0.12, ECU: 0.06 };
const LOW = 0.55;
const HIGH = 2.7;
/** An over-the-shoulder lens stands at most this far over the head it looks past (m). */
const OTS_ABOVE = 0.3;
/** A lens looking past a lone figure in the foreground stands this far over its head (m). */
const PAST_ABOVE = 0.1;
/** How much of the frame's height a doorway someone is seen through fills. */
const DOORWAY_FILL = 0.62;
/** How far off what a figure alone in the foreground looks at stands, when it is not a doorway (m). */
const LOOK_AWAY = 14;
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
  /** the lens's horizontal axes at rest: what a placement's x and size are read through */
  fwd: V3;
  right: V3;
  /** the placements the lens was set up for (placeSubjects) */
  base: Placement[];
  /** the figure seen past in the foreground (index), and how far from the lens it stands at its size in the layout */
  past: { index: number; depth: number } | null;
  /** a walk or a run on the spot: that figure (index) goes forward over the floor at this velocity (m/s), the lens with it */
  carry: { index: number; v: V3 } | null;
};

const setups = new WeakMap<Shot, Setup>();

/** Where a placement (x across, u its size) stands through a lens at rest: on the floor, so far off (or `far` metres). */
const standOf = (s: Pick<Setup, "rest" | "focal" | "fwd" | "right" | "stage">, x: number, u: number, tall: number, far: number | null = null): Stood => {
  const depth = far ?? (HEAD_R * s.focal) / Math.max(1, u);
  const across = ((x - W / 2) / s.focal) * depth;
  const at = add(add(s.rest.pos, mul(s.fwd, depth)), mul(s.right, across));
  const y = floorAt(s.stage.handle, at[0], at[2]);
  return { feet: [at[0], y, at[2]], tall };
};

/** An empty set (an insert, a set with nobody in it): its own view, the lens longer for a closer framing. */
const emptySetup = (stage: Stage, shot: Shot): Setup => {
  const view = viewOf(stage.handle);
  const k = { WS: 1, MS: 1.5, CU: 2, ECU: 2.6 }[shot.framing] ?? 1;
  const focal = focalOf(view) * k;
  const rest: WorldCam = { pos: view.pos, target: view.target, fovY: fovOf(focal) };
  const { right, back } = axesOf(rest);
  return { stage, rest, focal, focus: -1, focusHead: rest.target, fwd: unit([-back[0], 0, -back[2]]), right: unit([right[0], 0, right[2]]), base: [], past: null, carry: null };
};

/** Seen from behind: it stands with its back to the lens, or runs away from it. */
const fromBehind = (p: Placement) => (p.subject.moves ?? []).some((m) => m.verb === "away" || m.verb === "flee");

/** Moves that take a figure across the frame or into it: with one of these a walk is not on the spot. */
const TRAVELS = new Set(["enter-l", "enter-r", "exit-l", "exit-r", "advance", "back", "flee", "approach"]);

/**
 * A walk or a run on the spot (stage.ts: the figure stays on its mark, the camera moving with it): in a world that
 * is the figure going forward over the floor, its back to the lens, toward it or across it as it faces, and the lens
 * keeping pace, so its feet stay where they fall and the set goes by.
 */
const carryOf = (lead: Placement, s: Setup): V3 | null => {
  const verbs = (lead.subject.moves ?? []).map((m) => m.verb);
  const kind = verbs.includes("run") ? "run" : verbs.includes("walk") ? "walk" : null;
  if (!kind || verbs.some((v) => TRAVELS.has(v))) {
    return null;
  }
  const speed = kind === "run" ? RUN_SPEED : WALK_SPEED;
  if (fromBehind(lead)) {
    return mul(s.fwd, speed);
  }
  if (lead.turn === 0 || lead.subject.flags.includes("front")) {
    return mul(s.fwd, -speed);
  }
  return mul(s.right, Math.sign(lead.turn) * speed);
};

const setupOf = (episode: Episode, shot: Shot): Setup => {
  const done = setups.get(shot);
  if (done) {
    return done;
  }
  const stage = stageOf(stageIdOf(episode, shot));
  const base = placeSubjects(shot);
  const lead = focusOf(base);
  if (!lead) {
    const s = emptySetup(stage, shot);
    setups.set(shot, s);
    return s;
  }
  const focus = base.indexOf(lead);
  // a figure alone in the foreground: the shot is what it looks at, seen past it from just behind its head
  const alonePast = isFg(lead);
  const focal = FOCAL[shot.framing] ?? 3000;
  const fovY = fovOf(focal);
  const build = buildOf(episode, lead.subject.id);
  const tall = build.floorY * HEAD_R;
  const flags = lead.subject.flags;
  const cast = base.filter((p) => !isFg(p));
  const past = base.find(isFg);
  // where the figure in focus stands: before the throne if it wears the crown, in the doorway if it is a shape
  // seen through the doors, else on the line of action: a lone figure on the side it faces from, a group about
  // the middle as the layout spreads it
  const look = episode.cast[lead.subject.id]?.look ?? "";
  let anchor: V3;
  const inDoorway = flags.includes("silhouette") && Boolean(stage.spots.doorway);
  if (look === "king" && stage.spots.throne) {
    anchor = stage.spots.throne;
  } else if (inDoorway && stage.spots.doorway) {
    anchor = stage.spots.doorway;
  } else {
    const across = ((lead.x - W / 2) / lead.u) * HEAD_R;
    const alone = cast.length === 1 && lead.turn !== 0 ? -Math.sign(lead.turn) * 0.45 : 0;
    anchor = add(stage.centre, mul(stage.right, across + alone));
  }
  // the side the lens looks from: square to the line, swung toward the way a lone figure faces (behind the
  // shoulder of one in the foreground); a shape in a doorway is seen square on, the lit doorway framing it
  const facing = lead.turn === 0 || flags.includes("front") || alonePast || inDoorway || fromBehind(lead) ? 0 : Math.sign(lead.turn);
  const swing = past ? OTS_SWING : cast.length === 1 ? (SWING[shot.framing] ?? 0.4) : 0;
  const a = swing * facing;
  const toCam = unit(add(mul(stage.side, Math.cos(a)), mul(stage.right, Math.sin(a))));
  // a figure alone in the foreground of a set with a doorway looks at the doors: it stands back far enough for the
  // doorway to stand whole in the frame past its head
  if (alonePast && stage.arch && cast.length === 0) {
    const stand = (focal * stage.arch.height) / (DOORWAY_FILL * H) - (HEAD_R * focal) / lead.u;
    anchor = add(sub(anchor, mul(toCam, dot(sub(anchor, stage.arch.face), toCam))), mul(toCam, stand));
  }
  anchor = [anchor[0], floorAt(stage.handle, anchor[0], anchor[2]), anchor[2]];
  const head = add(anchor, [0, tall, 0]);
  // (a shape seen through a doorway in a wide shot, or past someone, is as far off as the doorway needs to stand whole
  // in the frame, not as big as the layout drew it; a closer framing is of the shape itself, the doorway behind it)
  const arch = inDoorway && (shot.framing === "WS" || past) ? stage.arch : null;
  const depth = arch ? Math.abs(dot(sub(head, arch.face), toCam)) + (focal * arch.height) / (DOORWAY_FILL * H) : (HEAD_R * focal) / lead.u;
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
    return head[1] - (UNDER_HEAD[shot.framing] ?? 0.15);
  };
  const at = (h: number, aside = 0): Setup => {
    const pos: V3 = [head[0] + toCam[0] * depth + stage.right[0] * aside, h, head[2] + toCam[2] * depth + stage.right[2] * aside];
    const rest = aimAt(pos, head, lead.x, lead.y, fovY);
    const { right, back } = axesOf(rest);
    return { stage, rest, focal, focus, focusHead: head, fwd: unit([-back[0], 0, -back[2]]), right: unit([right[0], 0, right[2]]), base, past: null, carry: null };
  };
  let s = at(heightFor());
  if (alonePast && cast.length === 0) {
    // ...and the lens stands off to the side of the head, so that past it what it looks at stands in the middle of
    // the frame: the doorway, or the set as its own view runs away from the lens
    const looked = stage.arch ? add(stage.arch.face, [0, stage.arch.height / 2, 0]) : add(head, mul(toCam, -LOOK_AWAY));
    const xOf = (aside: number) => project(at(heightFor(), aside).rest, looked)?.x ?? W / 2;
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
    s = at(heightFor(), (lo + hi) / 2);
  }
  if (past && !alonePast && !flags.includes("low") && !flags.includes("high")) {
    // over the shoulder: the lens rises until the shoulder in front sits where the layout puts it, low in a corner,
    // but no more than a little over that head; the rest of the way the shoulder comes nearer the lens
    const pastTall = buildOf(episode, past.subject.id).floorY * HEAD_R;
    const headY = (t: Setup, far: number | null) => {
      const stood = standOf(t, past.x, past.u, pastTall, far);
      const q = project(t.rest, add(stood.feet, [0, pastTall, 0]));
      return q ? q.y : -1e3;
    };
    let lo = head[1] - 0.3;
    let hi = head[1] + 1.2;
    for (let i = 0; i < 18; i += 1) {
      const mid = (lo + hi) / 2;
      // the higher the lens, the lower in the frame the shoulder in front of it
      if (headY(at(mid), null) < past.y) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const pastHead = standOf(at(lo), past.x, past.u, pastTall).feet[1] + pastTall;
    s = at(Math.min((lo + hi) / 2, pastHead + OTS_ABOVE));
    // how near the shoulder stands so that it sits where the layout has it, from 0.4 m to where the layout's size puts it
    const sized = (HEAD_R * s.focal) / Math.max(1, past.u);
    let best = sized;
    let miss = Math.abs(headY(s, sized) - past.y);
    for (let i = 0; i <= 48; i += 1) {
      const far = 0.4 * (sized / 0.4) ** (i / 48);
      const m = Math.abs(headY(s, far) - past.y);
      if (m < miss - 0.5) {
        miss = m;
        best = far;
      }
    }
    s = { ...s, past: { index: base.indexOf(past), depth: best } };
  }
  const v = carryOf(lead, s);
  if (v) {
    s = { ...s, carry: { index: focus, v } };
  }
  setups.set(shot, s);
  return s;
};

// ---------------------------------------------------------------- moves

/** The lens's resting focal length and position moved by the shot's camera moves at `localT`. */
const movedCam = (shot: Shot, s: Setup, localT: number, staged: Staged[] | null): WorldCam => {
  const has = (name: string) => shot.fx.includes(name);
  const p = clamp(localT / Math.max(shot.duration, 0.001));
  const rest = s.rest;
  let pos = rest.pos;
  let focal = s.focal;
  const toFocus = sub(s.focusHead, rest.pos);
  const dist = len(toFocus);
  // a push or a pull: along the line to the head in focus, so it keeps its place in the frame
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
  if (push !== 1) {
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
  const carried = s.carry ? mul(s.carry.v, localT) : ([0, 0, 0] as V3);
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
  return aimed(at, yaw, pitch, fovOf(focal), roll);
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

/** One placement of the 2D staging stood on the floor and seen through `cam`. */
const seen = (episode: Episode, s: Setup, cam: WorldCam, focal: number, index: number, st: Staged, localT: number): FigureIn3d | null => {
  const tall = buildOf(episode, st.subject.id).floorY * HEAD_R;
  // where it stands: read through the lens at rest from where the 2D staging has it now (its moves included),
  // without the hop or the settle, which go on after; a shoulder seen past stands where the setup put it
  const was = s.base[index];
  let far = s.past?.index === index && was ? s.past.depth * (was.u / Math.max(1, st.u)) : null;
  // a shape seen through the doors stands in the doorway, behind the leaves, whatever size the layout drew it
  const doorway = s.stage.spots.doorway;
  if (doorway && st.subject.flags.includes("silhouette")) {
    far = Math.max(0.5, dot(sub(doorway, s.rest.pos), s.fwd));
  }
  const spot = standOf(s, st.x, st.u, tall, far);
  let stood = spot;
  if (s.carry?.index === index) {
    const went = add(spot.feet, mul(s.carry.v, localT));
    stood = { ...spot, feet: [went[0], floorAt(s.stage.handle, went[0], went[2]), went[2]] };
  }
  const hips = add(stood.feet, [0, tall - 6 * HEAD_R, 0]);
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
  const subject = { ...st.subject, flags: lensFlags(st.subject.flags, pitch, persp) };
  const place: Staged = { ...st, subject, x: q.x, y: q.y - 6 * u + drop, u };
  return {
    index,
    stood,
    place,
    depth: q.depth,
    depthFeet: feet?.depth ?? q.depth,
    depthTop: topQ?.depth ?? q.depth,
    angle,
    pivot: { x: q.x, y: q.y },
    floor,
    top: topQ ?? { x: q.x, y: q.y - 7 * u },
    aside,
    pitch,
    persp,
  };
};

/**
 * The whole world of a shot at an instant: the set, the lens, and every figure of `staged` (stageAt at the drawn
 * time) stood on the floor and seen through the lens.
 */
export const shotWorldOf = (episode: Episode, shot: Shot, localT: number, staged: Staged[]): ShotWorld => {
  const s = setupOf(episode, shot);
  const cam = movedCam(shot, s, localT, staged);
  const before = movedCam(shot, s, Math.max(0, localT - 1 / 30), shot.fx.includes("follow") ? stageAt(shot, Math.max(0, localT - 1 / 30)) : null);
  const after = movedCam(shot, s, Math.min(shot.duration, localT + 1 / 30), shot.fx.includes("follow") ? stageAt(shot, Math.min(shot.duration, localT + 1 / 30)) : null);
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
  // past a figure alone in the foreground the focus is on what it looks at: the doors, where the set has them
  const arch = s.stage.arch;
  const lead = s.base[s.focus];
  if (focusDepth === null && arch && lead && isFg(lead)) {
    focusDepth = Math.max(0.5, -dot(sub(arch.face, cam.pos), axesOf(cam).back));
  }
  return { stage: s.stage, setId: setIdOf(episode, shot, localT), cam, rest: s.rest, focal, moving, focusDepth, figures };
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
    const st = { ...p, drop: 0 } as unknown as Staged;
    const f = s.base[index] ? seen(episode, s, cam, focal, index, st, localT) : null;
    return f ? { ...p, x: f.place.x, y: f.place.y, u: f.place.u } : p;
  });
};

/** The resting lens's setup, for tools: the episode's key, the scene's set and where it looks. */
export const describeShot = (episode: Episode, shot: Shot) => {
  const s = setupOf(episode, shot);
  return { episode: episodeKeyOf(episode), set: s.stage.id, rest: s.rest, focal: s.focal };
};
