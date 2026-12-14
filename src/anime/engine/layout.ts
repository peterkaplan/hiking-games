import type { Reaching } from "./body";
import type { Shot, Subject } from "./types";
import type { PoseSpec } from "./vocab";
import { clamp, easeOutExpo, fxTime, lerp, noise, smooth } from "./util";

/** Everything is drawn in a 1080 x 1920 space (9:16 Reels / TikTok). */
export const W = 1080;
export const H = 1920;

/**
 * What each app lays over a 1080 x 1920 video on a phone, measured off
 * screenshots of the posted episode. Both also scale the video up to fill a
 * taller screen, cropping a strip off each side.
 */
export type Overlay = {
  name: string;
  /** status bar and the app's own controls along the top */
  top: number;
  /** cropped away on each side of a tall phone */
  crop: number;
  /** like, comment, share: the button column down the right */
  rail: { x: number; top: number; bottom: number };
  /** account name, caption and whatever sits under them */
  caption: number;
};

export const OVERLAYS: Overlay[] = [
  { name: "REELS", top: 232, crop: 54, rail: { x: 916, top: 1270, bottom: 1830 }, caption: 1630 },
  // Shorts stacks five labelled buttons, so its column starts higher and is wider
  { name: "SHORTS", top: 226, crop: 54, rail: { x: 888, top: 1130, bottom: 1890 }, caption: 1560 },
];

/** Text keeps inside these margins, clear of every app's controls. */
export const SAFE = { top: 244, bottom: 400, left: 92, right: 198 };

/** The pinned banner sits right under the app's tabs; faces and captions start below it. */
export const BANNER = { top: SAFE.top, height: 168 };
export const CONTENT_TOP = BANNER.top + BANNER.height + 10;

export type Placement = {
  subject: Subject;
  /** head centre */
  x: number;
  y: number;
  /** head radius in px; the whole figure scales from this */
  u: number;
  /** -1 faces screen-left, +1 faces screen-right */
  turn: number;
  /** the pose at this instant, when the figure is mid-gesture */
  pose?: PoseSpec;
  /** lying down and seen from straight above: drawn upright on the bedding */
  above?: boolean;
  /** 0 to 1: how wide the figure is drawn while it turns round; 1 when it is not turning */
  squash?: number;
  /** where the legs are in a walk, in radians, while the figure is walking */
  stride?: number;
  /** while the legs are going: a walk or a run */
  gait?: "walk" | "run";
  /** the gesture being made at this instant, by name, when it is not the subject's own (it picks where the hands go) */
  gesture?: string;
  /** another figure's face, for hands that hold it (`cradle`) or reach, point or hand something to it: in this figure's head radii from its head, x the way it faces, y down */
  other?: { x: number; y: number };
  /** while the hands go from one gesture to the next: the one they are leaving, and how far they have got (0 to 1, a little past as they overshoot) */
  gestureFrom?: string;
  blend?: number;
  /** -1 to 1: the slow rise and fall of breathing, which a held arm moves with */
  breath?: number;
  /** seconds into the shot: a gesture that repeats (a fist pounding) keeps time by it */
  clock?: number;
  /** hands put on someone else, and the trunk leaning into them or pulled by them (engine/reach.ts: the world staging only) */
  reaching?: Reaching;
  /** where the eyes look, as the drawn head takes it (render/head.ts FaceInputs): at whoever it plays to (engine/camera.ts: the world staging only) */
  gaze?: [number, number];
};

type Slot = { u: number; y: number; xs: number[] };

const SLOTS: Record<string, Slot[]> = {
  ECU: [{ u: 440, y: 890, xs: [540] }],
  CU: [
    { u: 232, y: 860, xs: [540] },
    { u: 186, y: 880, xs: [310, 770] },
    { u: 150, y: 900, xs: [220, 540, 860] },
  ],
  MS: [
    { u: 128, y: 710, xs: [540] },
    { u: 116, y: 730, xs: [330, 750] },
    { u: 98, y: 760, xs: [220, 540, 860] },
  ],
  WS: [
    { u: 60, y: 680, xs: [540] },
    { u: 60, y: 680, xs: [380, 700] },
    { u: 58, y: 700, xs: [260, 540, 820] },
    { u: 54, y: 720, xs: [180, 420, 660, 900] },
    // (five: the King held in a wide of his court, shot 33; no shot drew five before)
    { u: 50, y: 730, xs: [150, 345, 540, 735, 930] },
  ],
};

/** How much bigger or smaller a figure is drawn for its distance from the lens. */
const DEPTH: Record<string, number> = { near: 1.24, far: 0.8 };
/** Where a mark is across the room, in wide-shot pixels. */
const MARKS: Record<string, number> = { "@l": 250, "@c": 540, "@r": 830 };
const FRACTION_RE = /^@(\d*\.?\d+)$/;
/** How far off the centre line a lone figure sits, so it looks into the open side of the frame. */
const LEAD: Record<string, number> = { ECU: 44, CU: 92, MS: 124, WS: 170 };
/**
 * The sets are painted from a lens at about waist height: a wide-shot figure
 * (head radius 60) has its eyes at 692 and the room's horizon is at 930. That
 * ratio is what ties a figure of any size to the same floor.
 */
const HORIZON = 930;
const WIDE_EYE = 692;
const WIDE_U = 60;
export const EYE_OVER_HORIZON = (HORIZON - WIDE_EYE) / WIDE_U;
/** A foreground shoulder is the same shape whatever the framing behind it. */
const PAST = { u: 250, y: 1240, inset: 40 };

const depthOf = (subject: Subject) => DEPTH[subject.flags.find((f) => f in DEPTH) ?? ""] ?? 1;
/** A mark written as a fraction across (`@0.62`), 0 to 1, or undefined. */
export const fractionOf = (subject: Subject) => {
  const flag = subject.flags.find((f) => FRACTION_RE.test(f));
  return flag === undefined ? undefined : Number(flag.slice(1));
};
const markOf = (subject: Subject) => {
  const across = fractionOf(subject);
  return across === undefined ? MARKS[subject.flags.find((f) => f in MARKS) ?? ""] : across * W;
};
const isForeground = (subject: Subject) => subject.flags.includes("fg");

/** The figure the shot is about: the first one that is not a foreground shoulder. */
export const focusOf = (places: Placement[]) => places.find((p) => !isForeground(p.subject)) ?? places[0];

/**
 * One figure alone is never on the centre line unless it faces the lens: it
 * sits toward the side it has its back to, with the open frame in front of it.
 */
const aloneX = (shot: Shot, turn: number) => (turn === 0 ? W / 2 : W / 2 - Math.sign(turn) * (LEAD[shot.framing] ?? 0));

/**
 * Figures staged in depth stand on one floor under one lens. The lens is low,
 * so the near figure is bigger and its head higher in the frame; the far one
 * is smaller, lower, and stands back by the wall. A foreground figure (`fg`)
 * is a dark shoulder in the bottom corner that the shot is seen past.
 */
const stageInDepth = (out: Placement[], slot: Slot) => {
  const horizon = slot.y + slot.u * (0.2 + EYE_OVER_HORIZON);
  const past = out.some((p) => isForeground(p.subject));
  const back = out.filter((p) => depthOf(p.subject) < 1);
  let middle = 0;
  for (const p of back) {
    middle += p.x / back.length;
  }
  for (const place of out) {
    const side = place.x < W / 2 ? -1 : 1;
    if (isForeground(place.subject)) {
      // the corner it is asked for, or else the side of the frame it already stands on
      const corner = Math.sign((markOf(place.subject) ?? place.x) - W / 2) || 1;
      place.u = PAST.u;
      place.x = W / 2 + corner * (W / 2 - PAST.inset);
      place.y = PAST.y;
      continue;
    }
    const k = depthOf(place.subject);
    place.u *= k;
    place.y = horizon - place.u * (0.2 + EYE_OVER_HORIZON);
    if (k > 1) {
      place.x += side * (place.u - slot.u) * 0.7;
    } else if (k < 1 && back.length > 1) {
      // people standing back together close up as they shrink
      place.x = middle + (place.x - middle) * k;
    } else if (k < 1) {
      place.x -= side * (slot.u - place.u) * 0.5;
    }
    if (past) {
      place.x -= side * 110;
    }
  }
};

export const placeSubjects = (shot: Shot): Placement[] => {
  const everyone = shot.subjects.filter((s) => s.id !== "crowd");
  // someone lying down is laid out along the bottom, under whoever stands over them
  const people = everyone.filter((s) => !s.flags.includes("lying"));
  const lying = everyone.filter((s) => s.flags.includes("lying"));
  if (lying.length > 0) {
    const row = (SLOTS[shot.framing] ?? [])[0];
    if (!row) {
      return [];
    }
    const tended = people.length > 0;
    if (!tended && shot.framing !== "WS" && shot.framing !== "MS") {
      // a close-up of someone lying down looks straight down at their face
      return lying.map((subject) => ({ subject, x: W / 2, y: row.y + row.u * 0.1, u: row.u, turn: 0.3, above: true }));
    }
    if (!tended) {
      return lying.map((subject) => {
        const u = row.u * (subject.flags.includes("child") ? 0.8 : 1);
        return { subject, x: W / 2 - row.u * 0.3, y: row.y + row.u * 0.2, u, turn: 0.6 };
      });
    }
    // one person bends over the slab from behind it: a staging of its own, mid-sized
    const u = 92;
    // low enough that a caption under the banner clears her face
    const y = 730;
    const out: Placement[] = people.slice(0, 1).map((subject) => ({ subject, x: W / 2 + 50, y, u, turn: -0.6 }));
    for (const subject of lying) {
      const lu = u * (subject.flags.includes("child") ? 0.8 : 1);
      out.push({ subject, x: W / 2 + 50 - lu * 3.3, y: y + u * 7.2, u: lu, turn: 0.6 });
    }
    return out;
  }
  const table = SLOTS[shot.framing] ?? [];
  const slot = table[Math.min(people.length, table.length) - 1];
  if (!slot) {
    return [];
  }
  const n = Math.min(people.length, slot.xs.length);
  const out: Placement[] = [];
  for (let i = 0; i < n; i += 1) {
    const subject = people[i];
    if (!subject) {
      continue;
    }
    const x = slot.xs[i] ?? W / 2;
    let turn = 0.3;
    if (n > 1) {
      const side = x < W / 2 - 1 ? 1 : -1;
      turn = Math.abs(x - W / 2) < 1 ? 0.2 : side * 0.6;
    }
    if (subject.flags.includes("left")) {
      turn = -0.6;
    } else if (subject.flags.includes("right")) {
      turn = 0.6;
    } else if (subject.flags.includes("front")) {
      turn = 0;
    }
    const stagger = n > 1 && i % 2 === 1 ? slot.u * 0.12 : 0;
    const u = slot.u * (subject.flags.includes("child") ? 0.8 : 1);
    out.push({ subject, x: n === 1 ? aloneX(shot, turn) : x, y: slot.y + stagger + (slot.u - u) * 2, u, turn });
  }
  const [a, b] = out;
  if (out.length === 2 && a && b && a.subject.flags.includes("profile") && b.subject.flags.includes("profile") && a.turn > 0 && b.turn < 0) {
    // two faces side on, face to face: a side-on head reaches a head radius in front of itself, so the pair
    // stands a little apart or their noses would meet
    const mid = (a.x + b.x) / 2;
    const half = Math.max((b.x - a.x) / 2, 2.05 * Math.max(a.u, b.u));
    a.x = mid - half;
    b.x = mid + half;
  }
  if (out.some((p) => depthOf(p.subject) !== 1 || isForeground(p.subject))) {
    stageInDepth(out, slot);
  }
  if (shot.framing === "WS") {
    // a wide shot shows the whole room, so a mark is a place on the screen
    for (const place of out) {
      place.x = isForeground(place.subject) ? place.x : (markOf(place.subject) ?? place.x);
    }
  }
  return out;
};

/** How the set is seen behind the cast: `scale` about the room point `from`, which lands on the screen point `to`. */
export type SetView = { scale: number; fromX: number; fromY: number; toX: number; toY: number };

/** Sets that are rooms a lens can move about in; the rest are flat backdrops. */
const ROOMS = new Set([
  "funeral",
  "cathedral",
  "ballroom",
  "office",
  "ward",
  "classroom",
  "courtyard",
  "konbini",
  "konbini-out",
  "crossing",
  "crossing-dawn",
  "footbridge",
  "flat",
  "lift",
  "dentist",
  "waiting-room",
  "throne-room",
  "alley-rain",
  "town-street",
  "guild-hall",
  "forest-road",
  "meadow",
  "goblin-wood",
  "dragon-road",
  "mansion-ruin",
  "mansion",
]);

/**
 * A closer framing is the wide shot seen through a longer lens: the room
 * behind the figure grows with it, and it is the piece of room where that
 * figure stands. Someone facing right stands at the left of the room and
 * looks across it, so each side of a scene keeps its own wall behind it.
 */
export const setViewOf = (shot: Shot, places: Placement[]): SetView | null => {
  const cast = places.filter((p) => !isForeground(p.subject));
  if (shot.location === "courtyard" && places.length === 0) {
    // nobody in the shot: the lens looks up into the belfry, the bell filling it and the clock below the frame
    return { scale: 3, fromX: W / 2, fromY: 600, toX: W / 2, toY: 1050 };
  }
  const focus = cast[0];
  const base = (SLOTS[shot.framing] ?? [])[0];
  if (!(focus && base && ROOMS.has(shot.location)) || shot.fx.includes("mirror")) {
    return null;
  }
  if (places.some((p) => p.subject.flags.includes("lying"))) {
    return null;
  }
  const scale = clamp(base.u / WIDE_U, 1, 3.2);
  if (scale < 1.05) {
    return null;
  }
  // the horizon sits where the figures' own sizes say it is
  let toY = 0;
  let toX = 0;
  for (const p of cast) {
    toY += (p.y + p.u * 0.2 + ((HORIZON - WIDE_EYE) * Math.min(p.u, WIDE_U * 3.2)) / WIDE_U) / cast.length;
    toX += p.x / cast.length;
  }
  const mark = markOf(focus.subject);
  let fromX = W / 2;
  if (mark !== undefined) {
    fromX = mark;
  } else if (cast.length === 1 && focus.turn !== 0) {
    fromX = W / 2 - Math.sign(focus.turn) * 250;
  }
  // never look off the edge of the painting
  fromX = clamp(fromX, toX / scale, W - (W - toX) / scale);
  const fromY = clamp(HORIZON, toY / scale, H - (H - toY) / scale);
  return { scale, fromX, fromY, toX, toY };
};

export type Camera = {
  scale: number;
  tx: number;
  ty: number;
  rot: number;
  /** the point the camera scales and rotates about */
  ox: number;
  oy: number;
};

export const cameraAt = (shot: Shot, localT: number): Camera => {
  const p = clamp(localT / Math.max(shot.duration, 0.001));
  const has = (name: string) => shot.fx.includes(name);
  const places = placeSubjects(shot);
  const first = focusOf(places);
  // a push-in on a shot staged in depth closes on the frame, not on one figure: closing on the far one shoves the near one out
  const staged = places.some((p) => depthOf(p.subject) !== 1);
  const cam: Camera = {
    scale: 1,
    tx: 0,
    ty: 0,
    rot: 0,
    ox: first && !staged ? first.x : W / 2,
    oy: first && shot.framing !== "WS" ? first.y + first.u * 0.2 : H * 0.45,
  };
  // Nothing ever sits perfectly still: a slow push is the default.
  cam.scale = lerp(1.0, 1.045, p);
  if (has("zoom-in")) {
    cam.scale = lerp(1.0, 1.16, smooth(p));
  }
  if (has("zoom-out")) {
    cam.scale = lerp(1.18, 1.0, smooth(p));
  }
  const sinceSnap = localT - fxTime(shot, "snap-zoom");
  if (has("snap-zoom") && sinceSnap >= 0) {
    // from the cut it starts wide and crashes in; given a second, it crashes in from where the camera was
    const from = fxTime(shot, "snap-zoom") > 0 ? cam.scale : 0.92;
    cam.scale = lerp(from, 1.3, easeOutExpo(sinceSnap / 0.28)) + p * 0.05;
  }
  if (has("pan-left")) {
    cam.tx = lerp(50, -50, p);
    cam.scale += 0.08;
  }
  if (has("pan-right")) {
    cam.tx = lerp(-50, 50, p);
    cam.scale += 0.08;
  }
  if (has("tilt")) {
    cam.rot = lerp(-0.07, -0.05, p);
    cam.scale += 0.1;
  }
  for (const jolt of ["shake", "impact"]) {
    const since = localT - fxTime(shot, jolt);
    if (has(jolt) && since >= 0) {
      const decay = Math.max(0, 1 - since / 0.45) ** 2;
      cam.tx += noise(localT * 38, shot.index) * 34 * decay;
      cam.ty += noise(localT * 41, shot.index + 99) * 34 * decay;
    }
  }
  if (has("rumble")) {
    cam.tx += noise(localT * 30, shot.index + 7) * 7;
    cam.ty += noise(localT * 33, shot.index + 13) * 7;
  }
  return cam;
};

type Ctx2D = CanvasRenderingContext2D;

/** Apply the camera. `depth` < 1 makes a layer move less (parallax). */
export const applyCamera = (ctx: Ctx2D, cam: Camera, depth = 1) => {
  const s = 1 + (cam.scale - 1) * depth;
  ctx.translate(cam.ox + cam.tx * depth, cam.oy + cam.ty * depth);
  ctx.rotate(cam.rot * depth);
  ctx.scale(s, s);
  ctx.translate(-cam.ox, -cam.oy);
};
