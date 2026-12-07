import type { Shot, Subject } from "./types";
import type { PoseSpec } from "./vocab";
import { clamp, easeOutExpo, lerp, noise, smooth } from "./util";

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
  ],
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
    out.push({ subject, x, y: slot.y + stagger + (slot.u - u) * 2, u, turn });
  }
  return out;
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
  const first = placeSubjects(shot)[0];
  const cam: Camera = {
    scale: 1,
    tx: 0,
    ty: 0,
    rot: 0,
    ox: first ? first.x : W / 2,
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
  if (has("snap-zoom")) {
    const snap = easeOutExpo(localT / 0.28);
    cam.scale = lerp(0.92, 1.3, snap) + p * 0.05;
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
  if (has("shake") || has("impact")) {
    const decay = Math.max(0, 1 - localT / 0.45) ** 2;
    cam.tx += noise(localT * 38, shot.index) * 34 * decay;
    cam.ty += noise(localT * 41, shot.index + 99) * 34 * decay;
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
