import { BufferAttribute, type BufferGeometry, Matrix4, Vector3 } from "three";
import { type Body, PITCH_PIVOT, pitched, perspAt, restOf, type Seat, toView, type View } from "../../engine/body";
import type { Build, Skeleton } from "../../engine/rig";
import { lineFloor, setScreenKey } from "../cel";
import type { Look } from "../looks";
import { styleNow } from "../style";
import { type Bend, type Card, cardGeometry, type Folds, geometryOf, type HeadProxy, type Part, type PrintLimb, type PrintMid, type PrintOpts, printParts } from "./gl";
import { armMesh, legMesh, type NeckRig, neckMesh } from "./limbs";
import { add, cross, dot, len, madd, mix, mul, norm, rotateAbout, smoothstep, sub, type V3, yawed } from "./math";
import { garmentsFor } from "./costume";
import { clothPaint, type Garments, ID, MODELLED } from "./outfit";
import { MARK, type Mesh, normalsOf, PAINT, type Paint, newMesh, polygon, tubeAlong } from "./mesh";
import { type Arm3, type Leg3, type Pose3, poseOf } from "./pose";
import { eased, type Section, sectionAt } from "./shape";

/**
 * The modelled body (the default; `BODY=2d` draws the old one): a 3D body and clothes posed from the rig and
 * printed into the 2D picture in the cel look, between the back of the head
 * and the face, exactly where the drawn body would have been.
 *
 * Per look, the torso and everything on it is built once and kept; per
 * frame, only the arms, hands, legs and the swing of the skirt are rebuilt.
 */

/**
 * The light of the shot the figures stand in, in screen space: `screenKey` points toward the key (x right, y up,
 * z toward the lens), so every figure in a shot is lit from the same side of the picture whichever way it faces;
 * `rim` is a backlit set's light caught inside the line on the side facing the key (width in print pixels).
 */
export type FigureLight = { screenKey: readonly [number, number, number]; rim?: { color: string; width: number } };

let figureLight: FigureLight | null = null;

/**
 * Light the next prints by the shot's light; `null` goes back to each figure's own key (ahead of it, above it).
 * The drawn pieces (cel.ts: hands, a drawn body) take the same key.
 */
export const setFigureLight = (light: FigureLight | null) => {
  figureLight = light;
  setScreenKey(light ? [light.screenKey[0], light.screenKey[1]] : null);
};

/**
 * Where each set's key is, seen from the lens, well round to one side and a little in front, so a torso turns
 * into its shadow on the far side and the near side is lit (a key further in front lights a figure flat): the windows
 * of the throne room up to the left, the hall beyond the
 * doors behind the figures (a backlit set, so its warm light is caught inside the line), the truck's lamps at the
 * crossing, the alley's lamp up to the right. A set not here keeps each figure's own key.
 */
const SET_LIGHT: Record<string, FigureLight> = {
  "throne-room": { screenKey: [-0.7, 0.6, 0.35] },
  white: { screenKey: [-0.7, 0.6, 0.35] },
  "town-street": { screenKey: [-0.7, 0.6, 0.35] },
  "alley-rain": { screenKey: [0.7, 0.55, 0.35] },
  doors: { screenKey: [0.45, 0.55, -0.7], rim: { color: "rgba(255,196,124,1)", width: 5 } },
  crossing: { screenKey: [0.75, 0.3, -0.45], rim: { color: "rgba(255,232,186,1)", width: 3 } },
};

/** The light the figures stand in on a set (see SET_LIGHT), or null for their own. */
export const figureLightOf = (location: string): FigureLight | null => SET_LIGHT[location] ?? null;

/** The shot's light, if one is set. */
export const figureLightNow = () => figureLight;

/** A kerb a figure sits on, as the photography wants it: printed into `sink`, its top and its faces in these fills. */
export type SeatStone = { sink: CanvasRenderingContext2D; top: string; side: string };
let seatStone: SeatStone | null = null;
/** Print a sat figure's kerb apart, in the scene's light (the photography lays it with the set, under the shadows); null prints it with the figure. */
export const setSeatStone = (stone: SeatStone | null) => {
  seatStone = stone;
};

/** How far each loose part of a figure swings this frame (character.ts): the hair, a skirt's hem, a cape's. */
export type SwayParts = { hair: number; skirt: number; cape: number };

export type Body3dOpts = {
  pose: string;
  sway: number;
  /** each loose part's own swing, when the caller works them out separately; otherwise `sway` swings the skirt */
  swayParts?: SwayParts;
  armsOnly: boolean;
  back: boolean;
  /** the figure's turn: its size is how far the body is turned to three-quarter */
  turn: number;
  /** the drawn hands, each painted in the rig's units at its own hand point; side -1 is the left arm */
  hands: { side: number; paint: (ctx: CanvasRenderingContext2D) => void }[];
  /** where the drawn head wants its neck; null when the head draws its own */
  neck: NeckRig | null;
  /** where the body is drawn against the head (character.ts's bodyShift), in the rig's units */
  shift?: [number, number];
};

/** Which way a label at a point faces, out of the torso. */
const labelNormal = (g: Garments, p: V3): V3 => (g.labels ?? []).find((l) => l.at === p)?.normal ?? [0, 0, 1];

/** How far round its hand point a drawn hand may reach, in head radii (figure.ts draws hands 1.35 times the rig's size). */
const HAND_REACH = 1.9;
/** The house finish's hands (every finish but the cel) are the size they were, within this of their hand point. */
const HOUSE_HAND_REACH = 1.4;

/**
 * This stream's drawing is the cel finish's: every other finish (print, ink, wash, the manga page) draws a figure as
 * it was approved (gl.ts hands their prints to house.ts), so its cape hangs still, its hands are not cut at the cuff
 * and its light is each figure's own.
 */
const celLook = () => styleNow() === "cel";
/** The cel finish on the screen (not a page with a floor under its lines). */
const celVideo = () => celLook() && lineFloor() === 0;

/**
 * A drawn hand cut where it goes into its sleeve: what lies back along the forearm, inside the sleeve's width, is
 * inside the sleeve. The cut follows the mouth's ellipse as the lens sees it: a forearm toward the lens shows the
 * wrist inside the mouth, one turned away hides the hand just past the mouth behind its rim. `toPaint` takes a point
 * of the arm's space to the card's paint units (x right, y down) and its depth (toward the lens is more).
 */
const cuffClip = (g: Garments, arm: Arm3, toPaint: (p: V3) => V3) => {
  const i = arm.side < 0 ? 0 : 1;
  const r = (g.build.armW / 2) * g.arm.ease;
  const fore = norm(sub(arm.hand, arm.elbow));
  // the outermost tube at the mouth: a shirt cuff showing past the sleeve, a band, or the sleeve's own end
  const shirt = g.arm.shirtCuff?.[i];
  const radius = shirt ? r * 0.72 : g.arm.cuff?.[i] ? r * 0.9 : r * 0.84;
  const mouth = toPaint(madd(arm.hand, fore, shirt ? 0.1 : 0.05));
  const h = toPaint(arm.hand);
  const ahead = toPaint(madd(arm.hand, fore, 1));
  const side = toPaint(add(arm.hand, [1, 0, 0]));
  const scale = Math.hypot(side[0] - h[0], side[1] - h[1]);
  const f: V3 = norm(sub(ahead, h));
  const flat = Math.hypot(f[0], f[1]);
  if (flat < 0.05) {
    // straight at the lens or away from it: the hand is all in front of its sleeve, or all behind it
    return null;
  }
  const u: [number, number] = [f[0] / flat, f[1] / flat];
  const v: [number, number] = [-u[1], u[0]];
  const a = radius * scale;
  const b = a * Math.abs(f[2]);
  const toward = f[2] > 0;
  const [mx, my] = mouth;
  const at = (s: number, t: number): [number, number] => [mx + u[0] * s + v[0] * t, my + u[1] * s + v[1] * t];
  return (ctx: CanvasRenderingContext2D) => {
    ctx.beginPath();
    // everything, less the sleeve's width back along the forearm from the mouth
    ctx.rect(mx - 50, my - 50, 100, 100);
    const strip = [at(0, a * 1.06), at(-4, a * 1.06), at(-4, -a * 1.06), at(0, -a * 1.06)];
    ctx.moveTo(...(strip[0] as [number, number]));
    for (const q of strip.slice(1)) {
      ctx.lineTo(...q);
    }
    ctx.closePath();
    // the half of the mouth's ellipse on the forearm's side (shown again: the wrist seen inside the mouth), or on
    // the hand's side (hidden: behind the rim)
    const steps = 16;
    for (let k = 0; k <= steps; k += 1) {
      const t = Math.PI / 2 + (Math.PI * k) / steps;
      const q = at(Math.cos(t) * b * (toward ? 1 : -1), Math.sin(t) * a);
      if (k === 0) {
        ctx.moveTo(...q);
      } else {
        ctx.lineTo(...q);
      }
    }
    ctx.closePath();
    ctx.clip("evenodd");
  };
};

/** A hand's paint inside its cut at the cuff. */
const clipped = (paint: (ctx: CanvasRenderingContext2D) => void, clip: ((ctx: CanvasRenderingContext2D) => void) | null) =>
  clip
    ? (ctx: CanvasRenderingContext2D) => {
        ctx.save();
        clip(ctx);
        paint(ctx);
        ctx.restore();
      }
    : paint;

/** The drawn head's radius in the rig's units (character.ts's HEAD): its stand-in in the key's view is this big. */
const HEAD_R = 1.27;

/**
 * The drawn head as the key sees it, in the body's figure space (y up): its middle is a head's radius above the top
 * of its neck, rolled with it, at depth `z`.
 */
const headProxy = (sk: Skeleton, shift: readonly [number, number] | undefined, z: number): HeadProxy => {
  const [bx, by] = shift ?? [0, 0];
  const { x, y, roll, k } = sk.head;
  const r = HEAD_R * k;
  return { at: [x + r * Math.sin(roll) - bx, -(y - r * Math.cos(roll) - by), z], r, roll };
};

/** What one print needs besides its parts: the lens's depth, the cloth's folds, the head, the shot's light, the limbs. */
const printOpts = (persp: number, folds: Folds, head: HeadProxy, mid: PrintMid | null = null, limbs: PrintLimb[] | null = null): PrintOpts => {
  const light = figureLight;
  return { persp, folds, head, mid, limbs, light: light ? { screenKey: light.screenKey, ...(light.rim ? { rim: light.rim } : {}) } : null };
};

/** Which limb a limb mesh is, for the cel pass (gl.ts geometryOf `limb`): the left arm, the right arm, the legs. */
const LIMB_MESH = { armL: 1, armR: 2, legs: 3 } as const;

/** A leg's radius at mid-thigh in its trousers, as the drawn shadow measures its notch (head radii; limbs.ts legMesh). */
const LEG_R = 0.6;

/** The arms and legs as the printed parts see them, carried by `place`: so each limb's shadow is drawn from its bones. */
const limbsOf = (pose: Pose3, g: Garments, place: (p: V3) => V3): PrintLimb[] => [
  ...pose.arms.map((a) => ({
    kind: "arm" as const,
    side: a.side,
    root: place(a.shoulder),
    joint: place(a.elbow),
    end: place(a.hand),
    r: (g.build.armW / 2) * g.arm.ease,
  })),
  ...pose.legs.map((l) => ({ kind: "leg" as const, side: l.side, root: place(l.hip), joint: place(l.knee), end: place(l.ankle), r: LEG_R })),
];

/** Legs whose depths differ by less than this (head radii, averaged down the leg) are side by side: neither is the far one. */
const FAR_LEG = 0.12;

/**
 * The body's midline as the printed parts see it (gl.ts PrintMid), from the hips of its two legs carried by `place`
 * into the parts' space: so a limb's side turned to the body is shaded, and so is most of the leg further from the lens.
 */
const midOf = (legs: readonly Leg3[], place: (p: V3) => V3): PrintMid | null => {
  const a = legs.find((l) => l.side < 0);
  const b = legs.find((l) => l.side > 0);
  if (!(a && b)) {
    return null;
  }
  const ha = place(a.hip);
  const hb = place(b.hip);
  const dx = hb[0] - ha[0];
  const dz = hb[2] - ha[2];
  const l = Math.hypot(dx, dz);
  if (l < 1e-4) {
    return null;
  }
  // nearer the lens is further along z
  const depth = (leg: Leg3) => (place(leg.hip)[2] + place(leg.knee)[2] + place(leg.ankle)[2]) / 3;
  const dd = depth(b) - depth(a);
  const far = Math.abs(dd) < FAR_LEG ? 0 : dd < 0 ? 1 : -1;
  return { at: mix(ha, hb, 0.5), side: [dx / l, 0, dz / l], far };
};

/** A cape's points in the torso mesh, each with how far down the cape it is (0 at the shoulder, 1 at the hem). */
type Cape = { at: Uint32Array; s: Float32Array; rest: Float32Array; swung: boolean; lining: Uint8Array };

type Kept = {
  garments: Garments;
  torso: BufferGeometry;
  /** the torso's round normals at rest (roundOf) */
  round: Float32Array;
  skirt: BufferGeometry | null;
  rest: Float32Array | null;
  cape: Cape | null;
};

const CAPE_IDS = new Set<number>([ID.cape, ID.capeLining, ID.capeCollar]);

const capeOf = (m: Mesh, shoulderY: number): Cape | null => {
  const at: number[] = [];
  for (let v = 0; v < m.pos.length / 3; v += 1) {
    if (CAPE_IDS.has(m.paint[v * PAINT + 9] ?? -1)) {
      at.push(v);
    }
  }
  if (at.length === 0) {
    return null;
  }
  // the rig's y runs down and the mesh's up (shape.ts onSection): the hem is the cape's lowest point, the greatest
  // rig y. (Read as the rig's, every point was past the hem and the whole cape swung as one, shoulders and all.)
  const rigY = (v: number) => -(m.pos[v * 3 + 1] ?? 0);
  const hem = Math.max(...at.map(rigY));
  const s = at.map((v) => Math.min(1, Math.max(0, (rigY(v) - shoulderY) / Math.max(0.1, hem - shoulderY))));
  const lining = Uint8Array.from(at.map((v) => (m.paint[v * PAINT + 9] === ID.capeLining ? 1 : 0)));
  return { at: Uint32Array.from(at), s: Float32Array.from(s), rest: Float32Array.from(m.pos), swung: false, lining };
};

/**
 * On video a cape clears the shoulders it hangs from. Its points inside what a shoulder fills (a pauldron's cap and
 * lames as limbs.ts pauldronOn builds them, or the head of the sleeve) are pushed out to that shape's radius plus
 * `gap` (figure units: 0.04 head radii; its lining, under it, to `lining`, so the two never meet in one surface and
 * fight over which is in front), so a pauldron never shows through a hole in it and no sliver of it spikes
 * over a sleeve. The push eases in over `soft` outside that, so the cloth bends over the shoulder instead of
 * creasing where the pushed points meet the rest. Its sway takes hold only from `from` to `to` of the way down, so
 * the line over the shoulders stays put while the hem swings.
 */
const CAPE_CLEAR = {
  gap: 0.04 * HEAD_R,
  lining: 0.02 * HEAD_R,
  soft: 0.04 * HEAD_R,
  from: 0.15,
  to: 0.6,
  sleeve: 1.3,
  top: [0.2, 0.7],
  far: [0.05, 0.3],
} as const;

/**
 * What a shoulder fills, in the torso's own frame: the run from `a` to `b` (one point for a pauldron) and how far
 * out from it a point must stand, by the direction it stands in (0 where nothing is there to clear).
 */
type Shoulder = { a: V3; b: V3; reach: (d: V3) => number; far: number; cam: V3 };

/**
 * A shoulder turned from the lens (CAPE_CLEAR.far, by its outside's way against the lens's): the cape over it is
 * seen past the pauldron, so it is pushed back along the lens's line, not out round the pauldron, where it would
 * stand above the pauldron's edge as a sliver of cloth and lining with an outline round it.
 */
const farOf = (side: number, cam: V3) => smoothstep(CAPE_CLEAR.far[0], CAPE_CLEAR.far[1], -side * cam[0]);

const shouldersOf = (g: Garments, arms: Arm3[], toTorso: (p: V3) => V3, cam: V3): Shoulder[] =>
  arms.map((arm) => {
    const side = arm.side < 0 ? -1 : 1;
    const far = farOf(side, cam);
    const r = (g.build.armW / 2) * g.arm.ease;
    const p = g.arm.pauldron;
    if (p) {
      // limbs.ts pauldronOn: a ball's cap with its rolled rim, and the lames below it each a little wider, round the
      // outside of the shoulder only (not over toward the neck)
      const u = norm(sub(arm.elbow, arm.shoulder));
      const top = norm(add(mul(u, -0.55), norm([side * 0.42, 1, 0])));
      const out0: V3 = [side, 0, 0];
      const e1 = norm(sub(out0, mul(top, dot(out0, top))));
      const e2 = norm(cross(top, e1));
      const R = r * p.size;
      const c = madd(madd(arm.shoulder, top, -R * 0.42), [-side, 0, 0], R * 0.12);
      const [t, x, y] = [toTorso(add(c, top)), toTorso(add(c, e1)), toTorso(add(c, e2))];
      const at = toTorso(c);
      const [T, X, Y] = [sub(t, at), sub(x, at), sub(y, at)];
      const lower = 1.05 + (p.lames - 1) * 0.3 + 0.42;
      return {
        a: at,
        b: at,
        far,
        cam,
        reach: (d: V3) => {
          const th = Math.acos(Math.max(-1, Math.min(1, dot(d, T))));
          const psi = Math.atan2(dot(d, Y) * side, dot(d, X));
          if (Math.abs(psi) > 2.4 || th > lower) {
            return 0;
          }
          if (th <= 1.05) {
            return R * 1.1;
          }
          const k = Math.min(p.lames, Math.floor((th - 1.05) / 0.3) + 1);
          return R * (1 + k * p.flare) * 1.05;
        },
      };
    }
    // limbs.ts armMesh: the sleeve set in below the shoulder's line, its head the widest of it
    const inward = arm.inward ?? norm([-arm.shoulder[0], 0, -arm.shoulder[2]]);
    const s = toTorso(madd(add(arm.shoulder, [0, -0.1, 0]), inward, 0.06));
    // round its outside and below, not over its top, where a collar (the King's ermine) lies on the cape
    return { a: s, b: s, far, cam, reach: (d: V3) => r * CAPE_CLEAR.sleeve * (1 - smoothstep(CAPE_CLEAR.top[0], CAPE_CLEAR.top[1], d[1])) };
  });

/** Push the cape's points out of what the shoulders fill (CAPE_CLEAR), in place. */
const clearShoulders = (out: Float32Array | number[], cape: Cape, shoulders: Shoulder[]) => {
  for (const [i, v] of cape.at.entries()) {
    const gap = cape.lining[i] ? CAPE_CLEAR.lining : CAPE_CLEAR.gap;
    let p: V3 = [out[v * 3] ?? 0, out[v * 3 + 1] ?? 0, out[v * 3 + 2] ?? 0];
    for (const { a, b, reach, far, cam } of shoulders) {
      const ab = sub(b, a);
      const l2 = dot(ab, ab);
      const q = l2 > 1e-9 ? madd(a, ab, Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2))) : a;
      const off = sub(p, q);
      const l = len(off);
      if (l < 1e-6) {
        continue;
      }
      const d = mul(off, 1 / l);
      const need = reach(d);
      // a soft max of where it is and where it must be, over `soft` either side
      const x = (l - need - gap) / CAPE_CLEAR.soft;
      if (need > 0 && x < 1) {
        const out1 = madd(q, d, need + gap + CAPE_CLEAR.soft * (x < -1 ? 0 : (x + 1) ** 2 / 4));
        // turned from the lens: back along the lens's line until it is clear of the shoulder (round it as a ball of
        // the reach in this way), so it stays where it was on the print, behind the pauldron
        const rho = need + gap;
        const oc = dot(off, cam);
        const back = l < rho ? oc + Math.sqrt(Math.max(0, oc * oc - l * l + rho * rho)) : 0;
        const out2 = madd(p, cam, -back);
        p = far > 0 ? add(mul(out1, 1 - far), mul(out2, far)) : out1;
      }
    }
    out[v * 3] = p[0];
    out[v * 3 + 1] = p[1];
    out[v * 3 + 2] = p[2];
  }
};

/**
 * A cape swings as the skirt does (swingSkirt): its points carried across by `sway` more the further down they hang,
 * and lifted back off the body as it swings. Written into `out`, the torso's points. On video the swing takes hold
 * below the shoulders only (CAPE_CLEAR).
 */
const capeSwing = (cape: Cape, sway: number, out: Float32Array | number[], video: boolean) => {
  for (const [i, v] of cape.at.entries()) {
    const s = cape.s[i] ?? 0;
    const w = video ? smoothstep(CAPE_CLEAR.from, CAPE_CLEAR.to, s) : s;
    out[v * 3] = (cape.rest[v * 3] ?? 0) + sway * (video ? w : s ** 1.4);
    out[v * 3 + 1] = cape.rest[v * 3 + 1] ?? 0;
    out[v * 3 + 2] = (cape.rest[v * 3 + 2] ?? 0) - 0.3 * Math.abs(sway) * w;
  }
};

/** Swing the kept torso's cape (character.ts gives the sway: swayParts.cape), and on video clear the shoulders. */
const swingCape = (k: Kept, sway: number, shoulders: Shoulder[]) => {
  const cape = k.cape;
  if (!cape || (sway === 0 && shoulders.length === 0 && !cape.swung)) {
    return;
  }
  const attr = k.torso.getAttribute("position") as BufferAttribute;
  const video = shoulders.length > 0;
  capeSwing(cape, sway, attr.array as Float32Array, video);
  clearShoulders(attr.array as Float32Array, cape, shoulders);
  attr.needsUpdate = true;
  k.torso.computeBoundingBox();
  cape.swung = sway !== 0 || video;
};

/** The torso mesh with its cape swung, for a posed body that is carried point by point (drawPosed). */
const capeSwung = (k: Kept, sway: number, video: boolean): Mesh => {
  const m = k.garments.torso;
  if (!k.cape || sway === 0) {
    return m;
  }
  const pos = m.pos.slice();
  capeSwing(k.cape, sway, pos, video);
  return { ...m, pos };
};

const kept = new Map<string, Kept>();
const KEEP = 48;

const keyOf = (look: Look, b: Build) =>
  [styleNow(), look.outfit, look.male, look.cloth, look.clothShade, look.trim, look.skin, look.skinShade, look.skinLine, look.extras.join(","), JSON.stringify(b)].join("|");

/**
 * The words on the clothes (a name patch, a badge), each printed on a card where its patch is, squeezed as the patch
 * turns from the lens and left out once it is turned too far to read.
 */
const labelCards = (g: Garments, turn: number, place: (p: V3) => { at: V3; facing: number; k?: number }): { card: Card; geo: BufferGeometry }[] => {
  // the body is drawn facing right and mirrored for a figure facing left: its words are mirrored back
  const flip = turn < 0 ? -1 : 1;
  const out: { card: Card; geo: BufferGeometry }[] = [];
  for (const l of g.labels ?? []) {
    const { at, facing, k = 1 } = place(l.at);
    if (facing < 0.55) {
      continue;
    }
    const x = at[0] * k;
    const y = -at[1] * k;
    const paint = (c: CanvasRenderingContext2D) => {
      c.save();
      c.translate(x, y);
      c.scale((l.h / 100) * facing * flip, l.h / 100);
      c.font = "bold 100px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      const wide = c.measureText(l.text).width;
      c.scale(Math.min(1, (l.w / (l.h / 100)) / Math.max(1, wide)), 1);
      c.fillStyle = l.color;
      c.fillText(l.text, 0, 0);
      c.restore();
    };
    const w = 1 / k;
    const card: Card = { paint, x, y, z: at[2] + 0.12, reach: Math.max(l.w, l.h), ...(k === 1 ? {} : { at: [x * w, -y * w] as [number, number], scale: w }) };
    out.push({ card, geo: cardGeometry(card) });
  }
  return out;
};

/** Outfits modelled beyond MODELLED in this render (the page renderer adds every garmented outfit). */
const alsoModelled = new Set<Look["outfit"]>();
export const modelAlso = (outfits: readonly Look["outfit"][]) => {
  for (const o of outfits) {
    alsoModelled.add(o);
  }
};
export const modelled = (look: Look) => MODELLED.has(look.outfit) || alsoModelled.has(look.outfit);

/**
 * At each vertex of a torso, the normal its body's section would have there were the section a plain ellipse
 * (figure space, y up, flat round the upright): what the cel light turns a boxy cut's normal toward (gl.ts), so the
 * shadow wraps the front in a curve.
 */
const roundOf = (m: Mesh, stations: Section[]): Float32Array => {
  const out = new Float32Array(m.pos.length);
  for (let i = 0; i < m.pos.length; i += 3) {
    const x = m.pos[i] ?? 0;
    const z = m.pos[i + 2] ?? 0;
    const s = sectionAt(stations, -(m.pos[i + 1] ?? 0));
    const dz = z - s.cz;
    const depth = Math.max(0.05, dz >= 0 ? s.zf : s.zb);
    const rx = Math.max(0.05, s.rx);
    const nx = x / (rx * rx);
    const nz = dz / (depth * depth);
    const l = Math.hypot(nx, nz) || 1;
    out[i] = nx / l;
    out[i + 2] = nz / l;
  }
  return out;
};

const keptFor = (look: Look, sk: Skeleton): Kept => {
  const key = keyOf(look, sk.build);
  let k = kept.get(key);
  if (!k) {
    const garments = garmentsFor(look, sk.build);
    const skirt = garments.skirt ? geometryOf({ ...garments.skirt.mesh, skirt: true }) : null;
    const round = roundOf(garments.torso, garments.stations);
    k = {
      garments,
      torso: geometryOf({ ...garments.torso, round, fur: true }),
      round,
      skirt,
      rest: skirt ? Float32Array.from(garments.skirt?.mesh.pos ?? []) : null,
      cape: capeOf(garments.torso, sk.build.shoulderY),
    };
    if (kept.size >= KEEP) {
      const oldest = kept.keys().next().value;
      if (oldest !== undefined) {
        const gone = kept.get(oldest);
        gone?.torso.dispose();
        gone?.skirt?.dispose();
        kept.delete(oldest);
      }
    }
    kept.set(key, k);
  }
  return k;
};

/** The skirt swings with the figure and is pushed out wherever a leg would come through it. */
const swingSkirt = (k: Kept, sway: number, yaw: number, thighs: [V3, V3, number][]) => {
  const geo = k.skirt;
  const rest = k.rest;
  const swing = k.garments.skirt?.swing;
  if (!(geo && rest && swing)) {
    return;
  }
  const attr = geo.getAttribute("position") as BufferAttribute;
  const out = attr.array as Float32Array;
  // the legs, carried into the skirt's own (unturned) space
  const legs = thighs.map(([a, b, r]) => [yawed(a, -yaw), yawed(b, -yaw), r] as const);
  for (let v = 0; v < swing.length; v += 1) {
    const s = swing[v] ?? 0;
    let x = (rest[v * 3] ?? 0) + sway * s ** 1.6;
    const y = rest[v * 3 + 1] ?? 0;
    let z = rest[v * 3 + 2] ?? 0;
    if (s > 0.15) {
      for (const [a, b, r] of legs) {
        const ab = sub(b, a);
        const t = Math.max(0, Math.min(1, ((x - a[0]) * ab[0] + (y - a[1]) * ab[1] + (z - a[2]) * ab[2]) / Math.max(1e-6, ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)));
        const cx = a[0] + ab[0] * t;
        const cy = a[1] + ab[1] * t;
        const cz = a[2] + ab[2] * t;
        const d = Math.hypot(x - cx, y - cy, z - cz);
        if (d < r && d > 1e-6) {
          x = cx + ((x - cx) / d) * r;
          z = cz + ((z - cz) / d) * r;
        }
      }
    }
    out[v * 3] = x;
    out[v * 3 + 1] = y;
    out[v * 3 + 2] = z;
  }
  attr.needsUpdate = true;
  geo.computeBoundingBox();
};

// ---------------------------------------------------------------- a posed body

/** Body space as the lens sees it: turned, put back to front, tipped about the hips. */
const viewMatrix = (v: View) => {
  const m = new Matrix4();
  if (v.pitch !== 0) {
    m.multiply(new Matrix4().makeTranslation(0, -PITCH_PIVOT, 0));
    m.multiply(new Matrix4().makeRotationX(v.pitch));
    m.multiply(new Matrix4().makeTranslation(0, PITCH_PIVOT, 0));
  }
  if (v.back) {
    m.multiply(new Matrix4().makeScale(1, 1, -1));
  }
  return m.multiply(new Matrix4().makeRotationY(v.yaw));
};

/** The turn that takes a thigh hanging straight down to where the posed one points. */
const thighTurn = (from: V3, to: V3) => {
  const a = norm(from);
  const b = norm(to);
  const axis = cross(a, b);
  const s = len(axis);
  const angle = Math.atan2(s, dot(a, b));
  return (v: V3): V3 => (s < 1e-6 ? v : rotateAbout(v, mul(axis, 1 / s), angle));
};

/**
 * Carry a point of the standing body to the posed one: the chest turns about
 * the waist, the pelvis about the hips, and below the hips the cloth goes
 * with the thigh on its side (a skirt over a lap, the seat of the trousers).
 */
const skinner = (body: Body, b: Build, drape = false) => {
  const rest = restOf(b);
  const waist = add(body.hips, pitched(sub(rest.waist, rest.hips), body.pelvis));
  const floor = -b.floorY + 0.06;
  const thighs = body.legs.map((leg) => {
    const hip0 = rest.hip(leg.side);
    const knee0: V3 = [hip0[0], -((b.hipY + b.floorY) / 2 - 0.2), 0];
    const thigh = sub(leg.mid, leg.root);
    return { hip0, hip: leg.root, knee: leg.mid, axis: norm(thigh), long: len(thigh), turn: thighTurn(sub(knee0, hip0), thigh) };
  });
  const low = rest.hips[1];
  /**
   * Cloth below the hips on a seated body: carried down the thigh to the
   * knee, taken in close to it, and past the knee let fall straight to the
   * floor, the way a skirt lies over a lap and hangs from the knees.
   */
  const fall = (p: V3, th: (typeof thighs)[number]): V3 => {
    const rel = sub(p, th.hip0);
    const along = Math.max(0, -rel[1]);
    const round = mul(th.turn([rel[0], 0, rel[2]]), 0.78);
    if (along <= th.long) {
      return add(add(th.hip, mul(th.axis, along)), round);
    }
    const hang = add(add(th.knee, round), [0, -(along - th.long), 0]);
    return [hang[0], Math.max(floor, hang[1]), hang[2]];
  };
  // the cloth of the seat is pressed flat on what it sits on
  const sitOn = body.seat ? body.seat.y + 0.04 : Number.NEGATIVE_INFINITY;
  return (p: V3): V3 => {
    const pel = add(body.hips, pitched(sub(p, rest.hips), body.pelvis));
    const ch = add(waist, pitched(sub(p, rest.waist), body.chest));
    let q = mix(pel, ch, smoothstep(-b.waistY - 0.9, -b.waistY + 0.9, p[1]));
    // what is in front goes with the thighs; the seat behind stays with the pelvis and is pressed flat on the seat
    // sat, or bent far forward at the hips (a bow): below the hips the cloth goes with the thighs, not the pelvis
    const legsLead = body.sat > 0 ? 1 : smoothstep(0.35, 0.7, body.pelvis);
    // standing bent over, nothing sits on the seat: its lower half (and the hem over it) rounds into the
    // backs of the thighs too, instead of standing out behind them in a step
    const bowed = body.sat > 0 ? 0 : legsLead * 0.75;
    const behind = drape ? 1 : Math.max(smoothstep(rest.hips[2] - 0.8, rest.hips[2] - 0.1, p[2]), bowed);
    const t = legsLead > 0 ? smoothstep(low + 0.1, low - 1.0, p[1]) * behind * legsLead : 0;
    if (t > 0) {
      const [l, r] = thighs.map((th) => (drape ? fall(p, th) : add(th.hip, th.turn(sub(p, th.hip0)))));
      q = mix(q, mix(l as V3, r as V3, smoothstep(-0.35, 0.35, p[0])), t);
    }
    if (body.sat > 0 && q[1] < sitOn && q[2] < (body.seat?.front ?? 0)) {
      q = [q[0], sitOn, q[2]];
    }
    return body.sat > 0 && q[1] < floor ? [q[0], floor, q[2]] : q;
  };
};

const skinned = (mesh: Mesh, skin: (p: V3) => V3): Mesh => {
  const pos = new Array<number>(mesh.pos.length);
  for (let v = 0; v < mesh.pos.length; v += 3) {
    const q = skin([mesh.pos[v] ?? 0, mesh.pos[v + 1] ?? 0, mesh.pos[v + 2] ?? 0]);
    pos[v] = q[0];
    pos[v + 1] = q[1];
    pos[v + 2] = q[2];
  }
  return { ...mesh, pos };
};

/**
 * Trouser legs are cut full at the seat, and near a coat's hem they stood outside it and tore through its edge in a
 * ragged line, with the band of shadow the hem lays on them (limbs.ts hemShadow) standing proud of them. Where a
 * coat hangs over the trousers, above its hem the trousers are kept inside it, no further off the body than the coat
 * stands less `clear`, easing back to their own cut over `ease` below the hem, and the band goes with the trousers
 * under it, `proud` of them as it was cut and `lift` more where they are kept in (so it stays over the seat of the
 * trousers the coat covers, whose facets are not the band's): so the coat's own edge is the line, inked where it
 * stands clear of the band, and the legs come out from under it.
 */
const HEM_IN = { clear: 0.12, proud: 0.022, lift: 0.03, least: 0.03, ease: 0.35, slack: 0.2 } as const;

/** The pieces of a top that can hang over the trousers. */
const COAT_PIECES = new Set<number>([ID.blazerL, ID.blazerR, ID.top]);

/** How far (x, z) at rig height y stands off a section, measured out from its middle: negative inside it. */
const offSection = (s: Section, x: number, z: number): number => {
  const dz = z - s.cz;
  const r = Math.hypot(x, dz);
  if (r < 1e-6) {
    return -1;
  }
  const f = (Math.abs(x) / Math.max(1e-6, s.rx)) ** s.p + (Math.abs(dz) / Math.max(1e-6, dz >= 0 ? s.zf : s.zb)) ** s.p;
  return r * (1 - f ** (-1 / s.p));
};

/** (x, z) at rig height y brought in toward the section's middle until it is inside it. */
const intoSection = (s: Section, x: number, z: number): [number, number] => {
  const dz = z - s.cz;
  const f = (Math.abs(x) / Math.max(1e-6, s.rx)) ** s.p + (Math.abs(dz) / Math.max(1e-6, dz >= 0 ? s.zf : s.zb)) ** s.p;
  if (f <= 1) {
    return [x, z];
  }
  const t = f ** (-1 / s.p);
  return [x * t, s.cz + dz * t];
};

/**
 * How far the coat stands off the bare body over the last stretch above its hem (its least ease there), or null
 * when no top reaches down to the hem (a shirt tucked into the trousers: the trousers are outside it).
 */
const coatEase = (g: Garments, hemY: number): number | null => {
  const t = g.torso;
  let reach = Number.NEGATIVE_INFINITY;
  let least = Number.POSITIVE_INFINITY;
  for (let v = 0; v * 3 < t.pos.length; v += 1) {
    if (!COAT_PIECES.has(Math.round(t.paint[v * PAINT + 9] ?? -1))) {
      continue;
    }
    const y = -(t.pos[v * 3 + 1] ?? 0);
    reach = Math.max(reach, y);
    if (y < hemY - 0.6 || y > hemY + 0.02) {
      continue;
    }
    least = Math.min(least, offSection(sectionAt(g.stations, y), t.pos[v * 3] ?? 0, t.pos[v * 3 + 2] ?? 0));
  }
  return reach >= hemY - 0.08 && Number.isFinite(least) ? least : null;
};

/** The nearest point to `p` on a path. */
const nearestOn = (path: V3[], p: V3): V3 => {
  let best: V3 = path[0] ?? p;
  let bestD = Number.POSITIVE_INFINITY;
  for (let j = 1; j < path.length; j += 1) {
    const a = path[j - 1] ?? p;
    const ab = sub(path[j] ?? a, a);
    const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(1e-9, dot(ab, ab))));
    const c = madd(a, ab, t);
    const d = len(sub(p, c));
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
};

/**
 * The legs of a standing body with the trousers and the hem's band of shadow kept inside the coat (see HEM_IN).
 * `toRest` carries a point of the legs into the torso's own space at rest, where the coat's sections are, and
 * `fromRest` carries it back.
 */
const hemInside = (m: Mesh, g: Garments, legs: Leg3[], toRest: (p: V3) => V3, fromRest: (p: V3) => V3): Mesh & { normals?: Float32Array } => {
  const hem = g.leg.hem;
  const trousers = g.leg.trousers;
  if (!(hem && trousers)) {
    return m;
  }
  const coat = coatEase(g, hem.y);
  if (coat === null) {
    return m;
  }
  // the light reads the trousers as they were cut: kept in, they would turn where they come out from under the hem,
  // and the shadow's edge with them
  const normals = normalsOf(m);
  const own = new Set(trousers.map((t) => t.id));
  const nearer = (p: V3) => {
    // the nearer leg's axis (the seat above the hip, then the thigh), and how far down it from the hip the point is
    let d = Number.POSITIVE_INFINITY;
    let axis: V3 = p;
    let along = 0;
    let drop = 0;
    for (const leg of legs) {
      const c = nearestOn([add(leg.hip, [0, 0.35, 0]), leg.hip, leg.knee], p);
      const dc = len(sub(p, c));
      if (dc < d) {
        d = dc;
        axis = c;
        const thigh = sub(leg.knee, leg.hip);
        along = dot(sub(c, leg.hip), thigh) / Math.max(1e-6, len(thigh));
        drop = Math.max(0, hem.y + toRest(leg.hip)[1]);
      }
    }
    return { axis, along, drop };
  };
  /** A point of the trousers kept inside the coat, and how far it is kept in (0..1). */
  const keep = (p: V3): [V3, number] => {
    // in the torso's own space, where the coat's sections are: everything above the hem is kept in, easing out below it
    const r = toRest(p);
    const high = 1 - smoothstep(hem.y, hem.y + HEM_IN.ease, -r[1]);
    if (high <= 0) {
      return [p, 0];
    }
    // but a thigh raised well out in front of the coat (a run, a kick) is not under it: how far down the thigh the
    // point is, against how far below the hip the hem hangs
    const { along, drop } = nearer(p);
    const k = Math.min(high, 1 - smoothstep(drop + HEM_IN.slack, drop + HEM_IN.slack + HEM_IN.ease, along));
    if (k <= 0) {
      return [p, 0];
    }
    const [x, z] = intoSection(eased(sectionAt(g.stations, -r[1]), Math.max(HEM_IN.least, coat - HEM_IN.clear)), r[0], r[2]);
    return [fromRest(mix(r, [x, r[1], z], k)), k];
  };
  for (let v = 0; v * 3 < m.pos.length; v += 1) {
    const id = Math.round(m.paint[v * PAINT + 9] ?? -1);
    if (!(id === MARK || own.has(id))) {
      continue;
    }
    const p: V3 = [m.pos[v * 3] ?? 0, m.pos[v * 3 + 1] ?? 0, m.pos[v * 3 + 2] ?? 0];
    let [q] = keep(p);
    if (id === MARK) {
      // a mark on the trousers goes where the trousers under it go, and stays as proud of them
      const { axis } = nearer(p);
      const out = sub(p, axis);
      const l = len(out);
      if (l > HEM_IN.proud) {
        const u = mul(out, 1 / l);
        const [under, k] = keep(madd(p, u, -HEM_IN.proud));
        q = madd(under, u, HEM_IN.proud + HEM_IN.lift * k);
      }
    }
    m.pos[v * 3] = q[0];
    m.pos[v * 3 + 1] = q[1];
    m.pos[v * 3 + 2] = q[2];
  }
  return { ...m, normals };
};

/**
 * A pauldron's lames (limbs.ts pauldronOn) each stand a little wider than the one above, so each one's top edge is
 * the hard edge over the one above it; but a lame's lower edge also kicks out in a lip, and under the next lame that
 * lip lay exactly on it and came through in dashes (a dashed line across the middle of a lame in shadow). A lip
 * with a lame below it is laid back on its own lame (its last row carried straight on from the two before), so it
 * stays under the next one; the last lame keeps its lip.
 */
const LAME = { rows: 7, across: 23 } as const;
const PAULDRON_PIECES = new Set<number>([ID.pauldronL, ID.pauldronR, ID.pauldron2L, ID.pauldron2R]);

const tuckLames = (m: Mesh): Mesh => {
  const block = LAME.rows * LAME.across;
  const count = m.pos.length / 3;
  const idOf = (v: number) => Math.round(m.paint[v * PAINT + 9] ?? -1);
  let v = 0;
  while (v < count) {
    if (!PAULDRON_PIECES.has(idOf(v))) {
      v += 1;
      continue;
    }
    // a run of the pauldron's own pieces: its sheets one after another, each one piece through
    let end = v;
    while (end < count && PAULDRON_PIECES.has(idOf(end))) {
      end += 1;
    }
    const sheets: number[] = [];
    for (let b = v; b + block <= end; b += block) {
      const id = idOf(b);
      let one = true;
      for (let j = b; j < b + block; j += 1) {
        one &&= idOf(j) === id;
      }
      // each sheet is one piece and the next is the other (cap, lame, cap, lame): otherwise this is not a run of lames
      if (!one || (sheets.length > 0 && idOf(sheets.at(-1) ?? 0) === id)) {
        break;
      }
      sheets.push(b);
    }
    for (const [k, b] of sheets.entries()) {
      // the cap has no lip, and the last lame keeps its own
      if (k === 0 || k === sheets.length - 1) {
        continue;
      }
      for (let j = 0; j < LAME.across; j += 1) {
        const at = (row: number) => (b + row * LAME.across + j) * 3;
        const last = at(LAME.rows - 1);
        const a = at(LAME.rows - 2);
        const c = at(LAME.rows - 3);
        for (let x = 0; x < 3; x += 1) {
          m.pos[last + x] = 2 * (m.pos[a + x] ?? 0) - (m.pos[c + x] ?? 0);
        }
      }
    }
    v = end;
  }
  return m;
};

/** The torso's round normals (roundOf) carried by the skin: each the way a short step along it at rest is carried. */
const skinnedRound = (k: Kept, skin: (p: V3) => V3): Float32Array => {
  const rest = k.garments.torso.pos;
  const out = new Float32Array(k.round.length);
  for (let v = 0; v < rest.length; v += 3) {
    const p: V3 = [rest[v] ?? 0, rest[v + 1] ?? 0, rest[v + 2] ?? 0];
    const r: V3 = [k.round[v] ?? 0, 0, k.round[v + 2] ?? 0];
    const d = norm(sub(skin(madd(p, r, 0.08)), skin(p)));
    out[v] = d[0];
    out[v + 1] = d[1];
    out[v + 2] = d[2];
  }
  return out;
};

/** The skirt on a posed body: swung, carried with the pelvis and the thighs, and pushed off the legs. */
const poseSkirt = (k: Kept, sway: number, skin: (p: V3) => V3, legs: Pose3["legs"], sat: boolean) => {
  const geo = k.skirt;
  const rest = k.rest;
  const swing = k.garments.skirt?.swing;
  if (!(geo && rest && swing)) {
    return;
  }
  const attr = geo.getAttribute("position") as BufferAttribute;
  const out = attr.array as Float32Array;
  const thighs = legs.map((leg) => [leg.hip, leg.knee, 0.6] as const);
  // (in the cel finish a long skirt also clears the shins: a step forward under a gown to the floor stays under it,
  // its calf never coming through the cloth below the knee)
  const shins = !sat && styleNow() === "cel" ? legs.map((leg) => [leg.knee, leg.ankle, 0.5] as const) : [];
  const limbs = [...thighs, ...shins];
  const inside = (p: V3) =>
    limbs.some(([a, b2, r]) => {
      const ab = sub(b2, a);
      const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(1e-6, dot(ab, ab))));
      return len(sub(p, madd(a, ab, t))) < r;
    });
  const mid = mix(legs[0].hip, legs[1].hip, 0.5);
  // a knee drawn up (a run's drive): letting the cloth out sideways never clears a thigh that runs forward
  const raised = thighs.filter(([a, b2]) => {
    const t = sub(b2, a);
    return -t[1] / Math.max(1e-6, len(t)) < Math.cos(0.75);
  });
  for (let v = 0; v < swing.length; v += 1) {
    const s = swing[v] ?? 0;
    let p = skin([(rest[v * 3] ?? 0) + sway * s ** 1.6, rest[v * 3 + 1] ?? 0, rest[v * 3 + 2] ?? 0]);
    if (!sat) {
      if (s > 0.15) {
        // a striding skirt stays one tube: let out straight from the middle until it clears both legs
        const out = norm([p[0] - mid[0], 0, p[2] - mid[2]]);
        for (let i = 0; i < 40 && inside(p); i += 1) {
          p = madd(p, out, 0.05);
        }
      }
      // ...and what a drawn-up thigh still runs through rides up over the top of it
      for (const [a, b2, r] of raised) {
        const ab = sub(b2, a);
        const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(1e-6, dot(ab, ab))));
        const c = madd(a, ab, t);
        const off = sub(p, c);
        if (len(off) < r) {
          p = madd(c, norm(add(off, [0, r, 0])), r * 1.04);
        }
      }
    } else if (s > 0.15) {
      for (const [a, b2, r] of thighs) {
        const ab = sub(b2, a);
        const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(1e-6, dot(ab, ab))));
        const c = madd(a, ab, t);
        const d = len(sub(p, c));
        if (d < r && d > 1e-6) {
          p = madd(c, sub(p, c), r / d);
        }
      }
    }
    out[v * 3] = p[0];
    out[v * 3 + 1] = p[1];
    out[v * 3 + 2] = p[2];
  }
  attr.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeVertexNormals();
};

/** A box from eight corners (bit 0 x, bit 1 y, bit 2 z), each face wound to face out; `top` paints the face at y1. */
const block = (m: Mesh, c: V3[], paint: Paint, top = paint) => {
  const centre = mul(c.reduce((acc, p) => add(acc, p), [0, 0, 0] as V3), 1 / c.length);
  const faces = [
    [0, 1, 3, 2],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 3, 7, 6],
    [0, 2, 6, 4],
    [1, 3, 7, 5],
  ];
  for (const f of faces) {
    const pts = f.map((i) => c[i] as V3);
    const [a, b2, d] = pts as [V3, V3, V3];
    const n = cross(sub(b2, a), sub(d, a));
    const mean = mul(pts.reduce((acc, p) => add(acc, p), [0, 0, 0] as V3), 0.25);
    polygon(m, pts, f[0] === 2 && f[3] === 6 ? top : paint, dot(n, sub(mean, centre)) < 0);
  }
};

const boxCorners = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, lean = 0): V3[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((i): V3 => {
    const y = i % 4 >= 2 ? y1 : y0;
    return [i % 2 === 1 ? x1 : x0, y, (i >= 4 ? z1 : z0) - lean * (y - y0)];
  });

/** What a sat figure sits on: a kerbstone running out either side, or a car seat with its back. */
const seatMesh = (seat: Seat, b: Build): Mesh => {
  const m = newMesh();
  const floor = -b.floorY;
  if (seat.kind === "kerb") {
    const stone = clothPaint(seatStone?.side ?? "#c8c8c8", ID.seat);
    const top = seatStone ? { ...clothPaint(seatStone.top, ID.seat), ink: stone.ink } : stone;
    block(m, boxCorners(-4.2, 4.2, floor, seat.y, seat.back, seat.front), stone, top);
    return m;
  }
  const cloth = clothPaint("#5a5a66", ID.seat);
  block(m, boxCorners(-1.9, 1.9, seat.y - 1.1, seat.y, seat.back, seat.front), cloth);
  // the back, leant back a little behind the shoulders
  block(m, boxCorners(-1.8, 1.8, seat.y - 0.2, seat.y + 6.2, seat.back - 0.9, seat.back, 0.16), cloth);
  return m;
};

let withCab = true;

/**
 * Whether a body at the wheel brings its own car seat and wheel. On by
 * default; the printed page turns it off while it draws a driver in a cab set
 * that has its seat and wheel drawn round him (`cab-in`).
 */
export const cabParts = (on: boolean) => {
  withCab = on;
};

/** A steering wheel: the rim, two spokes, the boss, and the column going away into the dash. */
const wheelMesh = (w: NonNullable<Body["wheel"]>): Mesh => {
  const m = newMesh();
  const rim = clothPaint("#3a3a44", ID.wheel);
  const boss = clothPaint("#4a4a56", ID.hub);
  const across = norm(cross(w.up, w.normal));
  const ring: V3[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const a = (i / 40) * Math.PI * 2;
    ring.push(madd(madd(w.centre, across, Math.cos(a) * w.r), w.up, Math.sin(a) * w.r));
  }
  tubeAlong(m, ring, ring.map(() => 0.13), rim, { sides: 10 });
  for (const a of [Math.PI * 1.15, Math.PI * 1.85, Math.PI * 1.5]) {
    const end = madd(madd(w.centre, across, Math.cos(a) * w.r * 0.94), w.up, Math.sin(a) * w.r * 0.94);
    tubeAlong(m, [w.centre, end], [0.1, 0.08], boss, { sides: 8, aspect: 0.5, up: w.normal });
  }
  tubeAlong(m, [madd(w.centre, w.normal, 0.05), madd(w.centre, w.normal, -0.22)], [0.42, 0.38], boss, { sides: 16, capStart: 0.08 });
  const column = madd(madd(w.centre, w.normal, -2.4), w.up, -0.6);
  tubeAlong(m, [madd(w.centre, w.normal, -0.2), column], [0.22, 0.26], boss, { sides: 12 });
  return m;
};

/** A skirt longer than this, in head radii, is long cloth and hangs in drape folds. */
const LONG_CLOTH = 4.5;
/** A skirt whose hem is this much wider than its hips flares, and hangs in drape folds however long it is. */
const FLARE = 1.15;

/**
 * Where the cloth folds: each elbow, knee and armpit, carried into figure space by `place`, with
 * the skirt's hang (its top and hem, in its own space) when there is one.
 */
const foldsOf = (pose: Pose3, build: Build, place: (p: V3) => V3, skirt: BufferGeometry | null): Folds => {
  const arm = build.armW / 2;
  const leg = build.hipW * 0.24;
  const bends: Bend[] = [];
  for (const a of pose.arms) {
    bends.push({ joint: place(a.elbow), a: place(a.shoulder), b: place(a.hand), r: arm });
    const hip = pose.legs.find((l) => Math.sign(l.side) === Math.sign(a.side))?.hip;
    // the armpit only folds where the arm is lifted clear of the side
    const lift = hip ? dot(norm(sub(a.elbow, a.shoulder)), norm(sub(hip, a.shoulder))) : 1;
    if (hip && lift < 0.35) {
      bends.push({ joint: place(a.shoulder), a: place(a.elbow), b: place(hip), r: arm, amount: Math.min(1, 0.4 + (0.35 - lift) * 0.5) });
    }
  }
  for (const l of pose.legs) {
    bends.push({ joint: place(l.knee), a: place(l.hip), b: place(l.ankle), r: leg });
  }
  if (!skirt) {
    return { bends };
  }
  if (!skirt.boundingBox) {
    skirt.computeBoundingBox();
  }
  const box = skirt.boundingBox;
  if (!box) {
    return { bends };
  }
  // only cloth that hangs free falls in folds: a long skirt or one that flares; a straight pencil skirt stays smooth
  const pos = skirt.getAttribute("position");
  // the widest the skirt is across the hips, against the width of its hem
  const span = { top: [0, 0], hem: [0, 0] };
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const at = y > box.min.y + (box.max.y - box.min.y) * 0.45 ? span.top : y < box.min.y + 0.3 ? span.hem : null;
    if (at) {
      at[0] = Math.min(at[0] ?? 0, x);
      at[1] = Math.max(at[1] ?? 0, x);
    }
  }
  const top = (span.top[1] ?? 0) - (span.top[0] ?? 0);
  const hem = (span.hem[1] ?? 0) - (span.hem[0] ?? 0);
  const hangs = box.max.y - box.min.y > LONG_CLOTH && hem > top * FLARE;
  return hangs ? { bends, drape: [box.max.y - 0.25, box.min.y] } : { bends };
};

/** (the cel finish) A body on its knees bowed this far (radians, from and to) has a neck this far below its chin. */
const NECK_BOWED = [0.25, 0.6, 0.3] as const;

/**
 * Draw a body posed in depth (engine/body.ts): seated, kneeling, bowed,
 * striding, a hand at the cheek. The torso is carried to the pose point by
 * point; the limbs are built where they are; the drawn head has been moved to
 * the top of the posed neck, so the neck is carried there with it.
 */
const drawPosed = (ctx: CanvasRenderingContext2D, look: Look, sk: Skeleton, o: Body3dOpts, pose: Pose3, body: Body, view: View): (() => void) => {
  const k = keptFor(look, sk);
  const g = k.garments;
  const toLens = viewMatrix(view);
  const skin = skinner(body, sk.build);
  poseSkirt(k, o.swayParts?.skirt ?? o.sway, skinner(body, sk.build, true), pose.legs, body.sat > 0);
  const [left, right] = pose.arms;
  const holds = (side: number) => o.hands.some((hand) => Math.sign(hand.side) === side);
  const video = celVideo();
  const torsoMesh = skinned(capeSwung(k, celLook() ? (o.swayParts?.cape ?? 0) : 0, video), skin);
  if (video && k.cape) {
    const cam = new Vector3(0, 0, 1).transformDirection(toLens.clone().invert());
    clearShoulders(torsoMesh.pos, k.cape, shouldersOf(g, pose.arms, (p) => p, [cam.x, cam.y, cam.z]));
  }
  const torso = geometryOf({ ...torsoMesh, round: skinnedRound(k, skin), fur: true });
  // standing, with the cloth below the hips going with the pelvis (see skinner), the coat is the rest coat tipped
  // with the pelvis, and the trousers are kept inside it; a seated, kneeling or bowed body's thighs are not under
  // its hem the way a standing body's are
  const rest = restOf(sk.build);
  const legMeshNow = legMesh(g, pose.legs);
  const standing = body.sat <= 0 && body.pelvis <= 0.35;
  const legsNow = standing
    ? hemInside(
        legMeshNow,
        g,
        pose.legs,
        (p) => add(rest.hips, pitched(sub(p, body.hips), -body.pelvis)),
        (p) => add(body.hips, pitched(sub(p, rest.hips), body.pelvis))
      )
    : legMeshNow;
  const fresh = [
    torso,
    geometryOf({ ...legsNow, limb: LIMB_MESH.legs }),
    geometryOf({ ...tuckLames(armMesh(g, left, !holds(-1))), limb: LIMB_MESH.armL }),
    geometryOf({ ...tuckLames(armMesh(g, right, !holds(1))), limb: LIMB_MESH.armR }),
  ];
  const [, legs, armL, armR] = fresh as [BufferGeometry, BufferGeometry, BufferGeometry, BufferGeometry];
  const arms = o.armsOnly;
  const parts: Part[] = [];
  const [bx, by] = o.shift ?? [0, 0];
  if (o.neck && !view.back) {
    // the neck goes where the drawn head went: to the top of the posed neck, turned with it
    const n = toView(body.neck, [0, 0, 0], view);
    const head = sk.head;
    // (in the cel finish a body bowed forward on its knees, for a thing on the floor, has its trunk out from under the
    // drawn head: the neck stops just under the chin instead of hanging on down over the chest to the collar's height)
    const bowed = video && body.posture === "kneel" ? smoothstep(NECK_BOWED[0], NECK_BOWED[1], body.chest) : 0;
    const rig = bowed > 0 ? { ...o.neck, bottom: g.build.shoulderY + 0.3 + (o.neck.chinY + NECK_BOWED[2] - g.build.shoulderY - 0.3) * bowed } : o.neck;
    const neck = geometryOf(neckMesh(g, rig));
    fresh.push(neck);
    const matrix = new Matrix4()
      .makeTranslation(head.x - bx, -(head.y - by), n[2])
      .multiply(new Matrix4().makeRotationZ(-head.roll))
      .multiply(new Matrix4().makeScale(head.k, head.k, head.k))
      .multiply(new Matrix4().makeTranslation(bx, 1.2 - by, 0));
    parts.push({ geo: neck, matrix, late: false });
  }
  parts.push(
    { geo: torso, matrix: toLens, late: false },
    ...(k.skirt ? [{ geo: k.skirt, matrix: toLens, late: false }] : []),
    { geo: legs, matrix: toLens, late: false },
    { geo: armL, matrix: toLens, late: arms || left.late },
    { geo: armR, matrix: toLens, late: arms || right.late }
  );
  if (body.seat && (body.seat.kind === "kerb" || (body.seat.kind === "car" && withCab))) {
    const seat = geometryOf(seatMesh(body.seat, sk.build));
    fresh.push(seat);
    if (seatStone && body.seat.kind === "kerb") {
      seatStone.sink.setTransform(ctx.getTransform());
      printParts(seatStone.sink, [{ geo: seat, matrix: toLens, late: false }], "body", { persp: view.persp, light: figureLight ? { screenKey: figureLight.screenKey } : null });
    } else {
      parts.push({ geo: seat, matrix: toLens, late: false });
    }
  }
  if (body.wheel && withCab) {
    const wheel = geometryOf(wheelMesh(body.wheel));
    fresh.push(wheel);
    parts.push({ geo: wheel, matrix: toLens, late: false });
  }
  const persp = view.persp;
  const lensPoint = new Vector3();
  const folds = foldsOf(pose, sk.build, (p) => lensPoint.set(...p).applyMatrix4(toLens).toArray() as V3, k.skirt);
  const toPrint = (p: V3) => lensPoint.set(...p).applyMatrix4(toLens).toArray() as V3;
  const opts = printOpts(persp, folds, headProxy(sk, o.shift, toView(body.neck, [0, 0, 0], view)[2]), midOf(pose.legs, toPrint), limbsOf(pose, g, toPrint));
  if (!(view.back || arms)) {
    for (const { card, geo } of labelCards(g, o.turn, (p) => {
      const q = skin(p);
      const at = toView(q, [0, 0, 0], view);
      const n = norm(sub(toView(skin(add(p, mul(labelNormal(g, p), 0.1))), [0, 0, 0], view), at));
      return { at, facing: n[2], k: perspAt(at[2], view) };
    })) {
      fresh.push(geo);
      parts.push({ geo, matrix: new Matrix4(), late: false, card });
    }
  }
  for (const hand of o.hands) {
    const arm = hand.side < 0 ? left : right;
    const at = toView(arm.hand, [0, 0, 0], view);
    // the drawn hand is painted at the rig's hand point, which the lens has already drawn bigger or smaller
    const kk = perspAt(at[2], view);
    const w = 1 / kk;
    const clip = celLook()
      ? cuffClip(g, arm, (p) => {
          const q = toView(p, [0, 0, 0], view);
          return [q[0] * kk, -q[1] * kk, q[2]];
        })
      : null;
    const card: Card = {
      paint: clipped(hand.paint, clip),
      x: at[0] * kk,
      y: -at[1] * kk,
      z: at[2] + 0.02,
      reach: celLook() ? HAND_REACH : HOUSE_HAND_REACH,
      at: [at[0] * kk * w, at[1] * kk * w],
      scale: w,
    };
    const geo = cardGeometry(card);
    fresh.push(geo);
    parts.push({ geo, matrix: new Matrix4(), late: arms || arm.late, card });
  }
  const done = () => {
    for (const geo of fresh) {
      geo.dispose();
    }
  };
  if (arms) {
    printParts(ctx, parts, "late", opts);
    done();
    return () => undefined;
  }
  printParts(ctx, parts, "body", opts);
  if (!(left.late || right.late)) {
    done();
    return () => undefined;
  }
  return () => {
    printParts(ctx, parts, "late", opts);
    done();
  };
};

/**
 * Draw the body below the neck. Returns what has to be drawn after the head:
 * arms up by the face or thrown above it.
 */
export const drawBody3d = (ctx: CanvasRenderingContext2D, look: Look, sk: Skeleton, o: Body3dOpts): (() => void) => {
  const k = keptFor(look, sk);
  const g = k.garments;
  const pose = poseOf(sk, { turn: o.turn, back: o.back, pose: o.pose, male: look.male, sway: o.sway });
  if (pose.posed) {
    return drawPosed(ctx, look, sk, o, pose, pose.posed.body, pose.posed.view);
  }
  const root = o.back ? new Matrix4().makeScale(1, 1, -1) : new Matrix4();
  const body = root.clone().multiply(new Matrix4().makeRotationY(pose.yaw));
  swingSkirt(
    k,
    o.swayParts?.skirt ?? o.sway,
    pose.yaw,
    pose.legs.map((leg) => [leg.hip, leg.knee, 0.56] as [V3, V3, number])
  );
  // the lens's way, in the torso's own frame
  const cam = yawed([0, 0, o.back ? -1 : 1], -pose.yaw);
  swingCape(k, celLook() ? (o.swayParts?.cape ?? 0) : 0, celVideo() ? shouldersOf(g, pose.arms, (p) => yawed(p, -pose.yaw), cam) : []);
  const [left, right] = pose.arms;
  // a sleeve with no drawn hand at its mouth (hands joined, or none) is closed, so it never shows its inside
  const holds = (side: number) => o.hands.some((hand) => Math.sign(hand.side) === side);
  const fresh = [
    geometryOf({ ...hemInside(legMesh(g, pose.legs), g, pose.legs, (p) => yawed(p, -pose.yaw), (p) => yawed(p, pose.yaw)), limb: LIMB_MESH.legs }),
    geometryOf({ ...tuckLames(armMesh(g, left, !holds(-1))), limb: LIMB_MESH.armL }),
    geometryOf({ ...tuckLames(armMesh(g, right, !holds(1))), limb: LIMB_MESH.armR }),
  ];
  const [legs, armL, armR] = fresh as [BufferGeometry, BufferGeometry, BufferGeometry];
  const arms = o.armsOnly;
  const parts: Part[] = [];
  const folds = foldsOf(pose, sk.build, (p) => (o.back ? [p[0], p[1], -p[2]] : p), k.skirt);
  if (o.neck) {
    // the neck stands under the head, unturned (see neckMesh)
    const neck = geometryOf(neckMesh(g, o.neck));
    fresh.push(neck);
    parts.push({ geo: neck, matrix: root, late: false });
  }
  parts.push(
    { geo: k.torso, matrix: body, late: false },
    ...(k.skirt ? [{ geo: k.skirt, matrix: body, late: false }] : []),
    { geo: legs, matrix: root, late: false },
    { geo: armL, matrix: root, late: arms || left.late },
    { geo: armR, matrix: root, late: arms || right.late }
  );
  if (!(o.back || arms)) {
    for (const { card, geo } of labelCards(g, o.turn, (p) => ({ at: yawed(p, pose.yaw), facing: yawed(labelNormal(g, p), pose.yaw)[2] }))) {
      fresh.push(geo);
      parts.push({ geo, matrix: root, late: false, card });
    }
  }
  // each drawn hand on a card at its hand point, just in front of the sleeve's mouth
  for (const hand of o.hands) {
    const arm = hand.side < 0 ? left : right;
    const flip = o.back ? -1 : 1;
    const clip = celLook() ? cuffClip(g, arm, (p) => [p[0], -p[1], p[2] * flip]) : null;
    const card = { paint: clipped(hand.paint, clip), x: arm.hand[0], y: -arm.hand[1], z: arm.hand[2] + 0.02, reach: celLook() ? HAND_REACH : HOUSE_HAND_REACH };
    const geo = cardGeometry(card);
    fresh.push(geo);
    parts.push({ geo, matrix: root, late: arms || arm.late, card });
  }
  const done = () => {
    for (const geo of fresh) {
      geo.dispose();
    }
  };
  const place = (p: V3): V3 => (o.back ? [p[0], p[1], -p[2]] : p);
  const opts = printOpts(0, folds, headProxy(sk, o.shift, 0), midOf(pose.legs, place), limbsOf(pose, g, place));
  if (arms) {
    printParts(ctx, parts, "late", opts);
    done();
    return () => undefined;
  }
  printParts(ctx, parts, "body", opts);
  if (!(left.late || right.late)) {
    done();
    return () => undefined;
  }
  return () => {
    printParts(ctx, parts, "late", opts);
    done();
  };
};
