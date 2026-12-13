import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  PerspectiveCamera,
  RGBAFormat,
  Scene,
  ShapeUtils,
  SphereGeometry,
  type Texture,
  UnsignedByteType,
  Vector2,
  Vector3,
} from "three";
import { H, W } from "../../engine/layout";
import { drawFantasySet, isFantasySet } from "../fantasy";
import { type CapturedItem, type CapturedLens, type CaptureSink, captureSet, drawInkedSet, drawTownSet, isTownSet, type ToneName, type V3 } from "../town";
import { type MatSpec, MAX_POINTS, type MirrorSpec, PORT_SHARED, portMaterial, type SkySpec, skyMaterial, TILE, toVec3 } from "./port-paint";
import { bakeLamps, type LampBake } from "./port-bake";
import { aimRain, buildRain, type Rain, type RainSpec } from "./port-rain";
import { isRoom, buildRoom } from "./rooms";
import { LAYER, type Lighting, renderSet, renderShadow, type Timing } from "./toon";

/**
 * Every set as a 3D scene. The sets were built in metres through a pinhole
 * lens (town.ts), so instead of hand-modelling each again the port runs the
 * set's own code with a capture sink installed (town.ts captureSet): every
 * wall, floor, box, beam, sign and lamp it would have drawn is recorded with
 * its material scope and tone, then built here into three.js geometry, one
 * merged mesh per material, painted by port-paint.ts and printed by toon.ts's
 * passes (renderShadow, renderSet) from any lens.
 *
 * What the 2D sets did by drawing order becomes depth: a decal or a painted
 * line laid on a face (a door on a wall, a crossing's stripes on the road) is
 * lifted off it toward the side it was drawn from, a few millimetres per layer.
 * What they drew in screen space becomes 3D: the backdrop a sky dome, a lamp's
 * rings of tone a point light with a halo, a barrel's ellipses a drum.
 *
 * World axes: town.ts's x runs to the right of its lens, three.js's to the
 * left of a lens looking the same way, so the port mirrors x (`toThree`). y
 * is up, z is away from the set's own lens, in metres, in both.
 */

/** A point of a set (town.ts metres) in the 3D scene. */
export const toThree = (v: V3): Vector3 => new Vector3(-v[0], v[1], v[2]);

/** How a captured line is built: a rod (a pole, a wire), a strip laid on the face it lies on (a beam, a joint), or nothing. */
export type LineAs = { as: "rod"; r?: number; k?: number } | { as: "strip"; w?: number; relief?: number } | { as: "skip" };

/** One material of a set's table: the painted material, and what to do with lines and the like in its scope. */
export type MatEntry = MatSpec & {
  line?: LineAs;
  /** leave it out of the 3D set (a printed light pool, a sky strip drawn as a lid) */
  skip?: boolean;
  /** it gives light but casts no shadow (glass, a lamp's head) */
  noShadow?: boolean;
  /** texture coordinates across the face from 0 to 1 (a window's panes), not in metres */
  unit?: boolean;
  /**
   * shaded round, not facet by facet: the normals where faces meet averaged (a tree's crown); a number averages
   * only faces meeting at less than that many degrees, so a turned or swept moulding is round and its corners sharp
   */
  smooth?: boolean | number;
  /** not seen again in a mirror floor (it lies on the floor: its reflection would be itself) */
  noMirror?: boolean;
  /** its pieces lie side by side, not one drawn over another: never lifted off the face they share */
  noLayer?: boolean;
  /** one piece built of many faces (a turned or swept moulding): every face the same tone, not each its own */
  even?: boolean;
  /**
   * "up": lit as the ground it stands on, every normal straight up, whichever way its faces turn (grass and flowers
   * on upright cut-outs, a far tree or a cloud painted on a card: the key is on all of it, or its shadow)
   */
  normal?: "up";
};

/** A scope's materials: one for all its tones, or one per tone. */
export type ScopeEntry = MatEntry | Partial<Record<ToneName | "default", MatEntry>>;

/** How a kind of light shines: colour (linear-ish 0..1, times intensity), reach in metres, and the halo round its bulb. */
export type LightKind = {
  color: string;
  intensity: number;
  radius: number;
  halo?: number;
  lift?: number;
  /** a lamp that shines one way (a headlight): toward where, in town.ts axes, and its cone's half angle in degrees */
  spot?: { dir: [number, number, number]; angle: number };
  /** a spot's cone seen in the air (and the rain in it): how strongly the air near the lamp is lit (about its opacity) */
  beam?: number;
  /** a star of thin rays across the bulb for a lens in its beam: the long rays' length as a share of the frame's width */
  flare?: number;
  /** the halo's radius in pixels of a 1080-wide frame, whatever the distance (instead of `halo`'s metres) */
  haloPx?: number;
};

/** Everything a set needs beyond its geometry: its materials, its light, its air, its sky. */
export type SetRig = {
  materials: Record<string, ScopeEntry>;
  /** the key (sun or moon), the shade and bounce, in town.ts axes; toon.ts's Lighting without the shadow box */
  light: Omit<Lighting, "centre" | "half" | "hazeDensity">;
  keyOn?: number;
  /** the air: its colour, the distance it hides half of, and how much brighter than paper white it glows */
  haze: { color: string; distance: number; gain?: number };
  sky: SkySpec;
  /** the kinds of the lights the set records, by kind */
  lights: Record<string, LightKind>;
  /** lights the 2D set never drew but the place has */
  extraLights?: { at: V3; kind: string; size?: number }[];
  /** the box the sun's depth covers, centred ahead of the lens */
  shadowHalf?: number;
  floorAo?: number;
  /** extra geometry only the 3D set has (a roof the 2D lens never saw) */
  extra?: () => void;
  /** the floor (y = 0) is a still mirror: everything above it is seen again below it, and the sky */
  mirror?: MirrorSpec;
  /** it is raining: streaks in the air, rings on the ground */
  rain?: RainSpec;
  /**
   * how a lamp lies in wet ground: "glints" (the default), broken into dabs by the shiver of the stones it lies on;
   * "strips", as on asphalt: one soft vertical strip per lamp, a white core in its colour, broken in level gaps
   */
  wetStreaks?: "glints" | "strips";
};

type Face = {
  pts: V3[];
  key: string;
  spec: MatEntry;
  seed: number;
  order: number;
  /** a picture laid on it */
  picture?: HTMLCanvasElement;
  uvs?: [number, number][];
  /** lift it off what it lies on, toward the side it was drawn from */
  layered: boolean;
};

type Rod = { a: V3; b: V3; r: number; key: string; spec: MatEntry; seed: number; sides: number };

export type PortLight = {
  at: Vector3;
  color: Vector3;
  radius: number;
  halo: number;
  kind: string;
  dir: Vector3 | null;
  cos: number;
  beam: number;
  flare: number;
  haloPx: number;
  /** how bright the frame must be where the light is for its halo to be drawn (its bulb in sight), 0..1 */
  seen?: number;
  /** its pool is in the set's bake (port-bake.ts), not worked out by the paint */
  baked?: boolean;
};

export type PortedSet = {
  location: string;
  scene: Scene;
  sky: Mesh;
  lens: CapturedLens;
  rig: SetRig;
  lights: PortLight[];
  rain: Rain | null;
  /** the steady lamps' pools, baked when the set was built (null where none is) */
  bake: LampBake | null;
  /** counts, for the report (baked: the lamps in the bake, bake: how long it took, ms) */
  stats: { items: number; faces: number; rods: number; decals: number; meshes: number; triangles: number; lights: number; baked: number; bake: number; build: number };
};

// ---------------------------------------------------------------- capture

const SPAN = { x0: -5000, x1: 6000, y0: -3000, y1: 5000 };
let scratch: HTMLCanvasElement | null = null;

const scratchCtx = () => {
  if (!scratch) {
    scratch = document.createElement("canvas");
    scratch.width = 2048;
    scratch.height = 2048;
  }
  const ctx = scratch.getContext("2d");
  if (!ctx) {
    throw new Error("no 2D context");
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, scratch.width, scratch.height);
  return ctx;
};

/** Is there a 3D port of this location? */
export const canPort = (location: string) => isTownSet(location) || isFantasySet(location) || location === "truck" || isRoom(location);

/** Run a location's own set code with a capture sink installed. */
export const captureLocation = (location: string, fx: string[] = [], p = 0.5): CaptureSink => {
  const ctx = scratchCtx();
  return captureSet(() => {
    if (isRoom(location)) {
      buildRoom(ctx, location, fx, p);
    } else if (isTownSet(location)) {
      drawTownSet(ctx, location, SPAN, fx, p);
    } else if (isFantasySet(location)) {
      drawFantasySet(ctx, location, SPAN, fx, p);
    } else if (location === "truck") {
      drawInkedSet(ctx, "truck", SPAN, p, fx);
    }
  });
};

// ---------------------------------------------------------------- materials

const parseRgb = (s: string): [number, number, number] => {
  const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) {
    return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255];
  }
  if (s.startsWith("#") && s.length >= 7) {
    const v = toVec3(s.slice(0, 7));
    return [v.x, v.y, v.z];
  }
  return [0.6, 0.6, 0.6];
};

const toHex = (c: [number, number, number]) =>
  `#${c
    .map((v) =>
      Math.round(Math.max(0, Math.min(1, v)) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;

/** A set with no table yet still stands: each tone becomes a plain paint of the tone's own hue, lifted off black. */
const fallback = (fill: string): MatEntry => {
  const [r, g, b] = parseRgb(fill);
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  const target = 0.22 + l * 0.68;
  const k = target / Math.max(l, 0.02);
  return { pattern: "plain", albedo: toHex([Math.min(1, r * k), Math.min(1, g * k), Math.min(1, b * k)]) };
};

const resolve = (rig: SetRig, scope: string, tone: ToneName, fill: string): MatEntry & { key: string } => {
  const entry = rig.materials[scope] ?? (scope.includes(".") ? rig.materials[scope.split(".")[0] ?? ""] : undefined);
  if (entry) {
    if ("pattern" in entry) {
      return { ...(entry as MatEntry), key: scope };
    }
    const per = entry as Partial<Record<ToneName | "default", MatEntry>>;
    const m = per[tone] ?? per.default;
    if (m) {
      return { ...m, key: `${scope}:${per[tone] ? tone : "default"}` };
    }
  }
  return { ...fallback(fill), key: `~${fill}` };
};

// ---------------------------------------------------------------- geometry

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const norm = (a: V3): V3 => scale(a, 1 / (len(a) || 1));

/** Newell's normal of a polygon, and twice its area. */
const newell = (pts: V3[]): { n: V3; area: number } => {
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i] as V3;
    const b = pts[(i + 1) % pts.length] as V3;
    nx += (a[1] - b[1]) * (a[2] + b[2]);
    ny += (a[2] - b[2]) * (a[0] + b[0]);
    nz += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const l = Math.hypot(nx, ny, nz);
  return { n: l > 0 ? [nx / l, ny / l, nz / l] : [0, 1, 0], area: l };
};

/** Two axes across a plane: across (horizontal when it can be) and up. */
const planeAxes = (n: V3): [V3, V3] => {
  const up: V3 = Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
  const u = norm(cross(up, n));
  const v = norm(cross(n, u));
  return [u, v];
};

const lensPos = (lens: CapturedLens): V3 => [lens.ox, lens.eye, lens.oz];

const boxFaces = (x: [number, number], y: [number, number], z: [number, number]) => {
  const [x0, x1] = x;
  const [y0, y1] = y;
  const [z0, z1] = z;
  return {
    front: [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y1, z0],
      [x0, y1, z0],
    ] as V3[],
    back: [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ] as V3[],
    left: [
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
      [x0, y1, z0],
    ] as V3[],
    right: [
      [x1, y0, z0],
      [x1, y0, z1],
      [x1, y1, z1],
      [x1, y1, z0],
    ] as V3[],
    top: [
      [x0, y1, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [x0, y1, z1],
    ] as V3[],
    bottom: [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ] as V3[],
  };
};

/** A hash of a number to 0..1, for each piece's own tone. */
const jitter = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43_758.5453;
  return s - Math.floor(s);
};

/** An axis-aligned face a line can lie on. */
type Plane = { axis: 0 | 1 | 2; at: number; lo: [number, number]; hi: [number, number] };

const OTHER: Record<0 | 1 | 2, [0 | 1 | 2, 0 | 1 | 2]> = { 0: [1, 2], 1: [0, 2], 2: [0, 1] };

const planeOf = (pts: V3[], n: V3): Plane | null => {
  for (const axis of [0, 1, 2] as const) {
    if (Math.abs(n[axis]) > 0.995) {
      const [i, j] = OTHER[axis];
      const lo: [number, number] = [Math.min(...pts.map((p) => p[i])), Math.min(...pts.map((p) => p[j]))];
      const hi: [number, number] = [Math.max(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[j]))];
      return { axis, at: (pts[0] as V3)[axis], lo, hi };
    }
  }
  return null;
};

/** The face a line lies flat on, if any: both ends on one axis-aligned face. */
const lyingOn = (planes: Plane[], a: V3, b: V3): Plane | null => {
  for (const axis of [0, 1, 2] as const) {
    if (Math.abs(a[axis] - b[axis]) > 0.01) {
      continue;
    }
    const [i, j] = OTHER[axis];
    let best: Plane | null = null;
    for (const pl of planes) {
      if (pl.axis !== axis || Math.abs(pl.at - a[axis]) > 0.035) {
        continue;
      }
      const inside = (p: V3) => p[i] >= pl.lo[0] - 0.06 && p[i] <= pl.hi[0] + 0.06 && p[j] >= pl.lo[1] - 0.06 && p[j] <= pl.hi[1] + 0.06;
      if (inside(a) && inside(b)) {
        best = pl;
        break;
      }
    }
    if (best) {
      return best;
    }
  }
  return null;
};

/**
 * Build the scene from a capture. Faces are layered (what was drawn later on
 * the same plane is lifted toward the lens it was drawn for), triangulated,
 * and merged into one mesh per material.
 */
export const buildPorted = (location: string, sink: CaptureSink, rig: SetRig): PortedSet => {
  const t0 = performance.now();
  const lens = sink.lens ?? { cx: 540, yaw: 0, ox: 0, oz: 0, eye: 1.08 };
  const eye = lensPos(lens);
  const faces: Face[] = [];
  const rods: Rod[] = [];
  const lights: PortLight[] = [];
  let decals = 0;
  const addLight = (at: V3, kind: string, size: number, color?: string) => {
    const k = rig.lights[kind] ?? rig.lights.default;
    if (!k) {
      return;
    }
    const c = toVec3(color ?? k.color).multiplyScalar(k.intensity);
    // (a lit sign in a deep colour is never as bright as a bulb: its halo asks only as much as its colour can give)
    const m = Math.max(c.x, c.y, c.z, 1e-3);
    const seen = color ? 0.45 * Math.min(1, (0.3 * c.x + 0.59 * c.y + 0.11 * c.z) / m) : 0.62;
    const dir = k.spot ? toThree(k.spot.dir).normalize() : null;
    const cos = k.spot ? Math.cos((k.spot.angle * Math.PI) / 180) : -2;
    lights.push({
      at: toThree([at[0], at[1] + (k.lift ?? 0), at[2]]),
      color: c,
      radius: k.radius * Math.sqrt(size),
      halo: (k.halo ?? 0) * size,
      kind,
      dir,
      cos,
      beam: k.beam ?? 0,
      flare: k.flare ?? 0,
      haloPx: k.haloPx ?? 0,
      seen,
    });
  };
  // what gives off light (MatSpec.emit): a lamp a little out from each piece's face, toward the lens; the two faces
  // of one sign, or the faces of one box, are one lamp
  const emits: { at: V3; kind: string; color?: string }[] = [];
  const emitFrom = (pts: V3[], spec: MatEntry) => {
    if (!spec.emit || pts.length === 0) {
      return;
    }
    const c = scale(
      pts.reduce((acc, p) => add(acc, p), [0, 0, 0] as V3),
      1 / pts.length
    );
    const { n } = newell(pts);
    const toEye = sub(eye, c);
    const out = dot(n, toEye) < 0 ? scale(n, -1) : n;
    const at = add(c, scale(norm(out), 0.15));
    const same = emits.find((e) => e.kind === spec.emit?.kind && Math.hypot(e.at[0] - at[0], e.at[1] - at[1], e.at[2] - at[2]) < 0.4);
    if (!same) {
      emits.push({ at, kind: spec.emit.kind, color: spec.emit.color });
    }
  };
  // first the faces, so lines can find what they lie on
  const items = sink.items;
  const planes: Plane[] = [];
  for (const it of items) {
    if (it.k === "poly") {
      const spec = resolve(rig, it.mat, it.tone, it.fill);
      if (spec.skip) {
        continue;
      }
      faces.push({ pts: it.pts as V3[], key: spec.key, spec, seed: jitter(it.order), order: it.order, layered: !spec.noLayer });
      emitFrom(it.pts as V3[], spec);
    } else if (it.k === "box") {
      const f = boxFaces(it.x, it.y, it.z);
      const on = it.y[0] <= 0.001;
      const parts: [V3[], ToneName][] = [
        [f.front, it.tones.front],
        [f.back, it.tones.front],
        [f.left, it.tones.side],
        [f.right, it.tones.side],
        [f.top, it.tones.top],
      ];
      if (!on) {
        parts.push([f.bottom, it.tones.bottom]);
      }
      let glowing: { pts: V3[]; spec: MatEntry; toward: number } | null = null;
      for (const [pts, tone] of parts) {
        const spec = resolve(rig, it.mat, tone, "");
        if (spec.skip) {
          continue;
        }
        faces.push({ pts, key: spec.key, spec, seed: jitter(it.order), order: it.order, layered: true });
        // (a box gives off its light from the lit face it turns most to the lens)
        if (spec.emit) {
          const c = scale(add(pts[0] as V3, pts[2] as V3), 0.5);
          const mid: V3 = [(it.x[0] + it.x[1]) / 2, (it.y[0] + it.y[1]) / 2, (it.z[0] + it.z[1]) / 2];
          const toward = dot(norm(sub(c, mid)), norm(sub(eye, c)));
          if (!glowing || toward > glowing.toward) {
            glowing = { pts, spec, toward };
          }
        }
      }
      if (glowing) {
        emitFrom(glowing.pts, glowing.spec);
      }
    }
  }
  for (const f of faces) {
    const { n } = newell(f.pts);
    const pl = planeOf(f.pts, n);
    if (pl) {
      planes.push(pl);
    }
  }
  for (const it of items) {
    if (it.k === "line") {
      const spec = resolve(rig, it.mat, it.tone, "");
      const how: LineAs = spec.line ?? { as: "rod" };
      if (spec.skip || how.as === "skip") {
        continue;
      }
      const on = lyingOn(planes, it.a, it.b);
      if (on && how.as !== "rod") {
        const w = how.as === "strip" ? (how.w ?? Math.max(0.012, it.px * 0.012)) : Math.max(0.012, it.px * 0.012);
        const relief = how.as === "strip" ? (how.relief ?? 0) : 0;
        const d = sub(it.b, it.a);
        const nrm: [number, number, number] = [0, 0, 0];
        nrm[on.axis] = Math.sign(eye[on.axis] - on.at) || 1;
        const side = scale(norm(cross(d, nrm)), w / 2);
        const a = it.a;
        const b = it.b;
        if (relief > 0) {
          // a beam standing proud of the wall: a thin box
          const out = scale(nrm, relief);
          const q0 = sub(a, side);
          const q1 = add(a, side);
          const q2 = add(b, side);
          const q3 = sub(b, side);
          const o0 = add(q0, out);
          const o1 = add(q1, out);
          const o2 = add(q2, out);
          const o3 = add(q3, out);
          for (const pts of [
            [o0, o1, o2, o3],
            [q0, q3, o3, o0],
            [q1, q2, o2, o1],
            [q0, q1, o1, o0],
            [q3, q2, o2, o3],
          ] as V3[][]) {
            faces.push({ pts, key: spec.key, spec, seed: jitter(it.order), order: it.order, layered: false });
          }
        } else {
          faces.push({ pts: [sub(a, side), add(a, side), add(b, side), sub(b, side)], key: spec.key, spec, seed: jitter(it.order), order: it.order, layered: true });
        }
      } else {
        const byPx = how.as === "rod" && how.k ? it.px * how.k : Math.max(0.006, it.px * 0.008);
        const r = how.as === "rod" ? (how.r ?? byPx) : Math.max(0.006, it.px * 0.006);
        rods.push({ a: it.a, b: it.b, r, key: spec.key, spec, seed: jitter(it.order), sides: r > 0.05 ? 8 : 5 });
      }
    } else if (it.k === "wire") {
      const spec = resolve(rig, it.mat, "ink", "");
      if (spec.skip) {
        continue;
      }
      for (let i = 0; i + 1 < it.pts.length; i += 1) {
        rods.push({ a: it.pts[i] as V3, b: it.pts[i + 1] as V3, r: 0.012, key: spec.key, spec, seed: 0, sides: 4 });
      }
    } else if (it.k === "decal") {
      const spec = resolve(rig, it.mat, "other", "");
      if (spec.skip) {
        continue;
      }
      const o = it.o;
      const pu = add(o, it.u);
      const pv = add(o, it.v);
      const puv = add(pu, it.v);
      decals += 1;
      // (a cut-out from a sheet shows its own part of the sheet's canvas, and is one mesh with the sheet's others)
      const [u0, v0, u1, v1] = it.uv ?? [0, 0, 1, 1];
      faces.push({
        pts: [o, pu, puv, pv],
        uvs: [
          [u0, 1 - v0],
          [u1, 1 - v0],
          [u1, 1 - v1],
          [u0, 1 - v1],
        ],
        picture: it.canvas,
        key: it.sheet ? `sheet:${it.sheet}` : `decal${it.order}`,
        spec: { ...spec, pattern: "plain" },
        seed: 0.5,
        order: it.order,
        layered: !it.sheet,
      });
    } else if (it.k === "drum") {
      drumFaces(it, rig, faces);
    } else if (it.k === "light") {
      addLight(it.at, it.kind, it.size);
    }
  }
  for (const l of rig.extraLights ?? []) {
    addLight(l.at, l.kind, l.size ?? 1);
  }
  for (const e of emits) {
    addLight(e.at, e.kind, 1, e.color);
  }
  layerFaces(faces, eye);
  const scene = new Scene();
  const groups = new Map<string, { spec: MatEntry; faces: Face[]; rods: Rod[]; picture?: HTMLCanvasElement }>();
  for (const f of faces) {
    const g = groups.get(f.key) ?? { spec: f.spec, faces: [], rods: [], picture: f.picture };
    g.faces.push(f);
    groups.set(f.key, g);
  }
  for (const r of rods) {
    const g = groups.get(r.key) ?? { spec: r.spec, faces: [], rods: [] };
    g.rods.push(r);
    groups.set(r.key, g);
  }
  let triangles = 0;
  let meshes = 0;
  for (const [name, g] of groups) {
    const geo = mergeGeometry(g.faces, g.rods, Boolean(g.spec.unit), g.spec.smooth ?? false, g.spec.normal === "up");
    if (!geo) {
      continue;
    }
    triangles += (geo.getAttribute("position")?.count ?? 0) / 3;
    let tex: Texture | undefined;
    if (g.picture && name.startsWith("sheet:")) {
      tex = sheetTexture(g.picture);
    } else if (g.picture) {
      tex = new CanvasTexture(g.picture);
      tex.minFilter = LinearFilter;
      tex.magFilter = LinearFilter;
      tex.generateMipmaps = false;
    }
    const mesh = new Mesh(geo, portMaterial(g.spec, tex, undefined, name));
    if (!geo.boundingBox) {
      geo.computeBoundingBox();
    }
    // the ground (all of it lying within a kerb's height of the floor) is what the floor's mirror is seen in, not
    // a thing seen in it; it casts nothing worth a shadow
    const flat = (geo.boundingBox?.max.y ?? 1) <= 0.2;
    mesh.layers.set(flat ? LAYER.mirror : g.spec.noShadow || (g.spec.glow ?? 0) > 0 || g.picture ? LAYER.nocast : LAYER.solid);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.updateMatrixWorld();
    scene.add(mesh);
    meshes += 1;
    if (rig.mirror && !g.spec.noMirror) {
      // its reflection in the floor: the same piece turned over the floor's plane, seen through the floor's tint
      const flipped = geo.clone();
      flipped.applyMatrix4(new Matrix4().makeScale(1, -1, 1));
      const seen = new Mesh(flipped, portMaterial(g.spec, tex, rig.mirror, name));
      seen.layers.set(LAYER.nocast);
      seen.userData.noMirror = true;
      seen.matrixAutoUpdate = false;
      seen.updateMatrix();
      seen.updateMatrixWorld();
      scene.add(seen);
      meshes += 1;
      triangles += (flipped.getAttribute("position")?.count ?? 0) / 3;
    }
  }
  // the steady lamps' pools, over the set's box
  const box = new Box3();
  scene.traverse((o) => {
    const g = (o as Mesh).geometry;
    if ((o as Mesh).isMesh && g?.boundingBox) {
      box.union(g.boundingBox);
    }
  });
  const bake = bakeLamps(lights, box);
  for (const l of lights) {
    l.baked = bake?.baked.has(l) ?? false;
  }
  const sd = rig.sky.sunDir;
  const sky = new Mesh(new SphereGeometry(900, 48, 24), skyMaterial({ ...rig.sky, mirror: rig.sky.mirror ?? rig.mirror, sunDir: [-sd[0], sd[1], sd[2]] }));
  sky.layers.set(LAYER.nocast);
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  scene.add(sky);
  let rain: Rain | null = null;
  if (rig.rain) {
    rain = buildRain(rig.rain, LAYER.nocast);
    for (const m of [...rain.streaks, ...rain.splashes]) {
      m.userData.noMirror = true;
    }
    scene.add(...rain.streaks, ...rain.splashes);
  }
  return {
    location,
    scene,
    sky,
    lens,
    rig,
    lights,
    rain,
    bake,
    stats: {
      items: items.length,
      faces: faces.length,
      rods: rods.length,
      decals,
      meshes,
      triangles,
      lights: lights.length,
      baked: bake?.baked.size ?? 0,
      bake: bake?.ms ?? 0,
      build: performance.now() - t0,
    },
  };
};

/** A drum's sides (bulging as a barrel does), its top, and its hoops. */
const drumFaces = (it: Extract<CapturedItem, { k: "drum" }>, rig: SetRig, faces: Face[]) => {
  const body = resolve(rig, it.mat, it.tone, "");
  const top = resolve(rig, it.mat, it.top, "");
  const hoop = resolve(rig, `${it.mat}.hoop`, "ink", "");
  const n = 18;
  const rings = 6;
  const at = (a: number, t: number, grow = 1): V3 => {
    const r = it.rad * (1 + it.bulge * 1.6 * Math.sin(Math.PI * t)) * grow;
    const y = it.y0 + (it.y1 - it.y0) * t;
    if (it.lying) {
      // lying along x, its foot at y = rad
      return [it.x + (t - 0.5) * (it.y1 - it.y0), it.rad + Math.cos(a) * r, it.z + Math.sin(a) * r];
    }
    return [it.x + Math.cos(a) * r, y, it.z + Math.sin(a) * r];
  };
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    for (let j = 0; j < rings; j += 1) {
      const t0 = j / rings;
      const t1 = (j + 1) / rings;
      faces.push({ pts: [at(a0, t0), at(a1, t0), at(a1, t1), at(a0, t1)], key: body.key, spec: body, seed: jitter(it.order + i * 0.1), order: it.order, layered: false });
    }
    for (const h of it.hoops) {
      const lo = Math.max(0, h - 0.025);
      const hi = Math.min(1, h + 0.025);
      faces.push({ pts: [at(a0, lo, 1.015), at(a1, lo, 1.015), at(a1, hi, 1.015), at(a0, hi, 1.015)], key: hoop.key, spec: hoop, seed: 0.5, order: it.order, layered: false });
    }
  }
  for (const t of it.lying ? [0, 1] : [1]) {
    const cap: V3[] = [];
    for (let i = 0; i < n; i += 1) {
      cap.push(at((i / n) * Math.PI * 2, t));
    }
    faces.push({ pts: cap, key: top.key, spec: top, seed: jitter(it.order), order: it.order, layered: false });
  }
};

/**
 * What the 2D set did by drawing one thing over another, done with depth:
 * faces on one plane are lifted off it toward the lens they were drawn for,
 * each a layer above whatever earlier face it overlaps.
 */
const layerFaces = (faces: Face[], eye: V3) => {
  const buckets = new Map<string, { f: Face; n: V3; lo: [number, number]; hi: [number, number]; rank: number }[]>();
  for (const f of faces) {
    if (!f.layered) {
      continue;
    }
    const { n, area } = newell(f.pts);
    if (area < 1e-7) {
      continue;
    }
    const p0 = f.pts[0] as V3;
    // which way is toward the lens
    const s = Math.sign(dot(n, sub(eye, p0))) || 1;
    const nn = scale(n, s);
    const d = dot(nn, p0);
    const key = `${nn.map((v) => Math.round(v * 50)).join(",")}|${Math.round(d / 0.012)}`;
    const [u, v] = planeAxes(nn);
    const us = f.pts.map((p) => dot(p, u));
    const vs = f.pts.map((p) => dot(p, v));
    const entry = { f, n: nn, lo: [Math.min(...us), Math.min(...vs)] as [number, number], hi: [Math.max(...us), Math.max(...vs)] as [number, number], rank: 0 };
    const list = buckets.get(key) ?? [];
    for (const e of list) {
      if (e.rank >= entry.rank && e.lo[0] < entry.hi[0] && e.hi[0] > entry.lo[0] && e.lo[1] < entry.hi[1] && e.hi[1] > entry.lo[1]) {
        entry.rank = e.rank + 1;
      }
    }
    list.push(entry);
    buckets.set(key, list);
  }
  for (const list of buckets.values()) {
    for (const e of list) {
      if (e.rank === 0) {
        continue;
      }
      const c = e.f.pts.reduce((acc, p) => add(acc, p), [0, 0, 0] as V3);
      const far = len(sub(scale(c, 1 / e.f.pts.length), eye));
      const eps = 0.004 * Math.max(1, far / 12);
      const lift = scale(e.n, e.rank * eps);
      e.f.pts = e.f.pts.map((p) => add(p, lift));
    }
  }
};

/**
 * Each vertex's normal the mean of the normals of the faces that meet at its point, or, given a crease angle
 * (degrees), only of those within that angle of its own face's: a turned moulding shades round while the corner
 * where it meets a plinth stays a corner.
 */
const smoothNormals = (pos: number[], nor: number[], crease = 180) => {
  const key = (i: number) => `${Math.round((pos[i] ?? 0) * 500)},${Math.round((pos[i + 1] ?? 0) * 500)},${Math.round((pos[i + 2] ?? 0) * 500)}`;
  const at = new Map<string, number[]>();
  for (let i = 0; i < pos.length; i += 3) {
    const k = key(i);
    const list = at.get(k);
    if (list) {
      list.push(i);
    } else {
      at.set(k, [i]);
    }
  }
  const own = nor.slice();
  const near = Math.cos((Math.min(crease, 180) * Math.PI) / 180) - 1e-6;
  const v = new Vector3();
  for (const list of at.values()) {
    for (const i of list) {
      v.set(0, 0, 0);
      for (const j of list) {
        const d = (own[i] ?? 0) * (own[j] ?? 0) + (own[i + 1] ?? 0) * (own[j + 1] ?? 0) + (own[i + 2] ?? 0) * (own[j + 2] ?? 0);
        if (d >= near) {
          v.x += own[j] ?? 0;
          v.y += own[j + 1] ?? 0;
          v.z += own[j + 2] ?? 0;
        }
      }
      if (v.lengthSq() > 1e-8) {
        v.normalize();
        nor[i] = v.x;
        nor[i + 1] = v.y;
        nor[i + 2] = v.z;
      }
    }
  }
};

/**
 * A sheet of cut-outs as a texture: the colour of each cut-out's rim bled out under the clear part round it (a canvas
 * keeps no colour where it is clear, and the filter would mix black into every edge), and smaller copies of the sheet
 * for the cut-outs seen small, far off, so a field of them does not sparkle.
 */
const sheetTexture = (canvas: HTMLCanvasElement): Texture => {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new CanvasTexture(canvas);
  }
  const px = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  // (rows turned over: a texture's first row is its bottom one)
  for (let y = 0; y < h; y += 1) {
    out.set(px.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
  }
  // each clear pixel takes the colour of the nearest painted one along its row or its column, up to 24 px off
  const reach = 24;
  const far = new Uint8Array(w * h).fill(255);
  for (let i = 0; i < w * h; i += 1) {
    if ((out[i * 4 + 3] ?? 0) >= 128) {
      far[i] = 0;
    }
  }
  const sweep = (count: number, lines: number, at: (line: number, k: number) => number) => {
    for (let line = 0; line < lines; line += 1) {
      for (const dir of [1, -1]) {
        let from = at(line, dir === 1 ? 0 : count - 1);
        for (let n = 1; n < count; n += 1) {
          const i = at(line, dir === 1 ? n : count - 1 - n);
          const d = (far[from] ?? 255) + 1;
          if (d <= reach && d < (far[i] ?? 0)) {
            far[i] = d;
            out[i * 4] = out[from * 4] ?? 0;
            out[i * 4 + 1] = out[from * 4 + 1] ?? 0;
            out[i * 4 + 2] = out[from * 4 + 2] ?? 0;
          }
          from = i;
        }
      }
    }
  };
  sweep(w, h, (y, x) => y * w + x);
  sweep(h, w, (x, y) => y * w + x);
  const tex = new DataTexture(out, w, h, RGBAFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
};

const mergeGeometry = (faces: Face[], rods: Rod[], unit: boolean, smooth: boolean | number = false, up = false): BufferGeometry | null => {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const seed: number[] = [];
  const push = (p: V3, n: V3, t: [number, number], s: number) => {
    pos.push(-p[0], p[1], p[2]);
    nor.push(-n[0], n[1], n[2]);
    uv.push(t[0], t[1]);
    seed.push(s);
  };
  for (const f of faces) {
    const pts = f.pts.filter((p, i) => i === 0 || len(sub(p, f.pts[i - 1] as V3)) > 1e-5);
    if (pts.length < 3) {
      continue;
    }
    const { n, area } = newell(pts);
    if (area < 1e-7) {
      continue;
    }
    const [u, v] = planeAxes(n);
    const flat = pts.map((p) => new Vector2(dot(p, u), dot(p, v)));
    let tris: number[][];
    if (pts.length === 3) {
      tris = [[0, 1, 2]];
    } else {
      tris = ShapeUtils.triangulateShape(flat, []);
    }
    // texture coordinates: the picture's own, across the face 0..1, or metres on the face as the three.js world has it
    const lo = new Vector2(Math.min(...flat.map((q) => q.x)), Math.min(...flat.map((q) => q.y)));
    const hi = new Vector2(Math.max(...flat.map((q) => q.x)), Math.max(...flat.map((q) => q.y)));
    const uvOf = (i: number): [number, number] => {
      if (f.uvs) {
        return f.uvs[i] ?? [0, 0];
      }
      const q = flat[i] as Vector2;
      if (unit) {
        // across the face as the lens sees it, left to right, bottom to top
        const x = (q.x - lo.x) / Math.max(hi.x - lo.x, 1e-6);
        return [Math.abs(n[1]) > 0.9 ? x : 1 - x, (q.y - lo.y) / Math.max(hi.y - lo.y, 1e-6)];
      }
      const p = pts[i] as V3;
      const a = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])];
      if ((a[1] as number) > (a[0] as number) && (a[1] as number) > (a[2] as number)) {
        return [-p[0], p[2]];
      }
      return (a[0] as number) > (a[2] as number) ? [p[2], p[1]] : [-p[0], p[1]];
    };
    for (const t of tris) {
      for (const i of t) {
        push(pts[i] as V3, n, uvOf(i), f.spec.even ? 0.5 : f.seed);
      }
    }
  }
  for (const r of rods) {
    const d = sub(r.b, r.a);
    const l = len(d);
    if (l < 1e-4) {
      continue;
    }
    const ax = norm(d);
    const [u, v] = planeAxes(ax);
    const ring = (i: number): V3 => {
      const a = (i / r.sides) * Math.PI * 2;
      return add(scale(u, Math.cos(a) * r.r), scale(v, Math.sin(a) * r.r));
    };
    for (let i = 0; i < r.sides; i += 1) {
      const o0 = ring(i);
      const o1 = ring(i + 1);
      const n0 = norm(o0);
      const n1 = norm(o1);
      const c = Math.PI * 2 * r.r;
      const s0 = (i / r.sides) * c;
      const s1 = ((i + 1) / r.sides) * c;
      const quad: [V3, V3, [number, number]][] = [
        [add(r.a, o0), n0, [0, s0]],
        [add(r.a, o1), n1, [0, s1]],
        [add(r.b, o1), n1, [l, s1]],
        [add(r.b, o0), n0, [l, s0]],
      ];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [p, n, t] = quad[k] as [V3, V3, [number, number]];
        push(p, n, t, r.seed);
      }
    }
  }
  if (pos.length === 0) {
    return null;
  }
  if (smooth !== false) {
    smoothNormals(pos, nor, smooth === true ? 180 : smooth);
  }
  if (up) {
    for (let i = 0; i < nor.length; i += 3) {
      nor[i] = 0;
      nor[i + 1] = 1;
      nor[i + 2] = 0;
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geo.setAttribute("aSeed", new BufferAttribute(new Float32Array(seed), 1));
  geo.computeBoundingSphere();
  return geo;
};

// ---------------------------------------------------------------- the lens

/** The frame's vertical field of view through town.ts's lens (2380 px focal on a 1920 px frame). */
export const TOWN_FOV = (2 * Math.atan(H / 2 / 2380) * 180) / Math.PI;

export type View = {
  /** where the lens stands and its height, town.ts metres; default the set's own lens */
  at?: [number, number];
  eye?: number;
  /** turn to the left, radians, as town.ts's yaw */
  yaw?: number;
  /** up (+) or down (-), radians */
  pitch?: number;
  roll?: number;
  fov?: number;
};

/** A three.js camera for a view of a ported set, matching town.ts's lens when the view is the set's own. */
export const cameraFor = (lens: CapturedLens, view: View = {}): PerspectiveCamera => {
  const cam = new PerspectiveCamera(view.fov ?? TOWN_FOV, W / H, 0.15, 2000);
  const [ox, oz] = view.at ?? [lens.ox, lens.oz];
  const eye = view.eye ?? lens.eye;
  const yaw = view.yaw ?? lens.yaw;
  const pitch = view.pitch ?? 0;
  cam.position.copy(toThree([ox, eye, oz]));
  const f = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  cam.up.set(0, 1, 0);
  cam.lookAt(cam.position.clone().add(f));
  if (view.roll) {
    cam.rotateZ(view.roll);
  }
  // the lens's centre where town.ts has it: (cx, the horizon at 930)
  cam.setViewOffset(W, H, W / 2 - lens.cx, H / 2 - 930, W, H);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
};

// ---------------------------------------------------------------- printing

let shadowKey = "";

/** Forget whose key depth toon.ts holds (another set has drawn its own since): the next print draws it again. */
export const forgetShadow = () => {
  shadowKey = "";
};

/** The lamps the lens can use: the strongest for where it stands, at most MAX_POINTS. */
const chooseLights = (set: PortedSet, cam: PerspectiveCamera) => {
  const scored = set.lights
    .map((l) => ({ l, s: (l.color.x + l.color.y + l.color.z) * l.radius / Math.max(1, l.at.distanceTo(cam.position) - l.radius) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, MAX_POINTS);
  const u = PORT_SHARED;
  for (let i = 0; i < MAX_POINTS; i += 1) {
    const e = scored[i];
    if (e) {
      u.uPoints.value[i]?.set(e.l.at.x, e.l.at.y, e.l.at.z, e.l.radius);
      u.uPointCol.value[i]?.copy(e.l.color);
      const d = e.l.dir;
      // (a baked lamp tells the paint by its cone: under -2.5)
      u.uPointDir.value[i]?.set(d?.x ?? 0, d?.y ?? -1, d?.z ?? 0, e.l.baked ? -3 : e.l.cos);
    } else {
      u.uPoints.value[i]?.set(0, -100, 0, 0.001);
      u.uPointCol.value[i]?.set(0, 0, 0);
      u.uPointDir.value[i]?.set(0, -1, 0, -2);
    }
  }
  u.uNumPoints.value = scored.length;
  u.uLive.value = scored.reduce((m, e, i) => (e.l.baked ? m : m + 2 ** i), 0);
  return scored.map((e) => e.l);
};

const v3 = (a: readonly [number, number, number]): [number, number, number] => [-a[0], a[1], a[2]];

/** The set's light in three.js axes, its shadow box ahead of the lens. */
export const lightingFor = (set: PortedSet, cam: PerspectiveCamera): Lighting => {
  const half = set.rig.shadowHalf ?? 26;
  const f = new Vector3();
  cam.getWorldDirection(f);
  // (the lens's place snapped to an 8 m grid and the way it looks to a quarter turn, the box half its size ahead of
  // that, so a lens that pans or travels keeps the key's depth it has, drawn again only on a step: its shadows do
  // not swim either)
  const turn = Math.round(Math.atan2(f.x, f.z) / (Math.PI / 2)) * (Math.PI / 2);
  f.set(Math.sin(turn), 0, Math.cos(turn));
  const c = new Vector3(Math.round(cam.position.x / 8) * 8, 0, Math.round(cam.position.z / 8) * 8).addScaledVector(f, half * 0.5);
  const l = set.rig.light;
  return {
    // the port's own shoulder (a rig may set its own): the night's lamps keep their colour well past paper
    // white before they burn toward white, and lit plaster rolls off late
    knee: 0.85,
    burn: [1.3, 2.6],
    // the port's sets stand things a metre off walls (desks, cornices, barrels): a hall's reach would print each
    // one's double on the wall behind it
    aoRadius: 0.4,
    ...l,
    sun: v3(l.sun),
    hazeDensity: 0,
    // (the port's materials read no grid of soft lights: their lamps are baked, port-bake.ts)
    noFill: true,
    centre: [c.x, Math.max(2, half * 0.25), c.z],
    half,
    // the air in the headlights' cones, the nearest first
    beams: set.lights
      .filter((p) => p.beam > 0 && p.dir)
      .sort((a, b) => a.at.distanceTo(cam.position) - b.at.distanceTo(cam.position))
      .slice(0, 4)
      .map((p) => {
        const m = Math.max(p.color.x, p.color.y, p.color.z, 1e-3);
        return {
          pos: [p.at.x, p.at.y, p.at.z] as [number, number, number],
          dir: [p.dir?.x ?? 0, p.dir?.y ?? 0, p.dir?.z ?? -1] as [number, number, number],
          angle: (Math.acos(Math.max(-1, Math.min(1, p.cos))) * 180) / Math.PI,
          color: [p.color.x / m, p.color.y / m, p.color.z / m] as [number, number, number],
          reach: p.radius,
          strength: p.beam,
        };
      }),
  };
};

/** A box in the frame's pixels, from the bottom left as GL counts them. */
type PixBox = [number, number, number, number];

let tileTex: DataTexture | null = null;

/**
 * Which lamps can touch each 32 px tile of the frame, so the paint asks only those: a lamp lights what lies within
 * its reach (and a polish three times as far), and in wet ground lays its streak along the line on the road from
 * under the lens to under the lamp, never more than a fifth of a radian either side of it as the lens sees it.
 * Every lamp that can reach a tile is kept (a cap drops the small near lamps a big far one outranks).
 */
const lampTiles = (set: PortedSet, chosen: PortLight[], cam: PerspectiveCamera, w: number, h: number) => {
  const tx = Math.ceil(w / TILE);
  const ty = Math.ceil(h / TILE);
  // two texels a tile: the lamps whose pool (not baked) or streak can reach it, then those whose glint can
  if (!tileTex || tileTex.image.width !== tx * 2 || tileTex.image.height !== ty) {
    tileTex?.dispose();
    tileTex = new DataTexture(new Uint8Array(tx * 2 * ty * 4), tx * 2, ty, RGBAFormat, UnsignedByteType);
    tileTex.minFilter = NearestFilter;
    tileTex.magFilter = NearestFilter;
  }
  const data = tileTex.image.data as Uint8Array;
  data.fill(0);
  const view = cam.matrixWorldInverse;
  const p00 = cam.projectionMatrix.elements[0] ?? 1;
  const p11 = cam.projectionMatrix.elements[5] ?? 1;
  const all: PixBox = [0, 0, w, h];
  // a point seen through the lens, in pixels, or null behind it
  const pix = (v: Vector3): [number, number] | null => {
    const q = v.clone().applyMatrix4(view);
    if (q.z > -0.05) {
      return null;
    }
    return [((p00 * q.x) / -q.z + 1) * 0.5 * w, ((p11 * q.y) / -q.z + 1) * 0.5 * h];
  };
  const boxOf = (pts: Vector3[]): PixBox | null => {
    let box: PixBox | null = null;
    for (const v of pts) {
      const p = pix(v);
      if (!p) {
        return all;
      }
      box = box ? [Math.min(box[0], p[0]), Math.min(box[1], p[1]), Math.max(box[2], p[0]), Math.max(box[3], p[1])] : [p[0], p[1], p[0], p[1]];
    }
    return box;
  };
  // a ball round the lamp: the box of the cube round it
  const ballBox = (at: Vector3, r: number): PixBox | null => {
    const c = at.clone().applyMatrix4(view);
    if (c.z > r) {
      return null;
    }
    if (-c.z < r * 1.05 + 0.1) {
      return all;
    }
    const pts: Vector3[] = [];
    for (const dx of [-r, r]) {
      for (const dy of [-r, r]) {
        for (const dz of [-r, r]) {
          pts.push(new Vector3(at.x + dx, at.y + dy, at.z + dz));
        }
      }
    }
    return boxOf(pts);
  };
  // (a material, or one of its tones, wet)
  const wetIn = (m: object): boolean => Object.entries(m).some(([k, v]) => (k === "wet" ? Number(v) > 0 : typeof v === "object" && v !== null && !Array.isArray(v) && wetIn(v)));
  const wet = Boolean(set.rain) || wetIn(set.rig.materials);
  // the streak's strip: the road from a little beyond the lamp's foot to under the lens lies in the upright plane
  // through the lens and the lamp, which the lens sees as a line; the strip is that line's pixels and a margin, the
  // shader's own (64 px of a frame 1080 wide either side; stones' glints as far as their shiver throws them, a tenth
  // of a radian), and a tile's half diagonal
  const pxAngle = (2 * Math.tan((cam.fov * Math.PI) / 360)) / h;
  const glints = set.rig.wetStreaks !== "strips";
  const streakStrip = (l: PortLight, mark: Uint8Array) => {
    const foot = new Vector3(l.at.x, 0, l.at.z);
    const base = new Vector3(cam.position.x, 0, cam.position.z);
    if (foot.distanceTo(base) < 0.3) {
      return;
    }
    // (the lamp itself lies on the line too: a raised wet top between it and the lens is seen between the two)
    const top = pix(l.at);
    const seen: [number, number][] = top ? [top] : [];
    for (let t = 1.15; t > 0.004; t *= 0.8) {
      const p = pix(base.clone().lerp(foot, t));
      if (p) {
        seen.push(p);
      }
    }
    const a = seen[0];
    const b = seen.at(-1);
    if (!(a && b)) {
      return;
    }
    const beam = l.cos > -1.5;
    const margin = (beam || !glints ? (64 * w) / 1080 : Math.max((64 * w) / 1080, (0.108 / pxAngle) * 1.3)) + TILE * 0.71;
    // from the far end through the near one on out of the frame (what lies past the last point seen is behind the lens)
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dl = Math.hypot(dx, dy);
    const ux = dl > 1e-3 ? dx / dl : 0;
    const uy = dl > 1e-3 ? dy / dl : -1;
    const run = dl + 2 * (w + h);
    for (let y = 0; y < ty; y += 1) {
      for (let x = 0; x < tx; x += 1) {
        const px = (x + 0.5) * TILE - a[0];
        const py = (y + 0.5) * TILE - a[1];
        const along = Math.max(0, Math.min(run, px * ux + py * uy));
        if (Math.hypot(px - ux * along, py - uy * along) < margin) {
          mark[y * tx + x] = 1;
        }
      }
    }
  };
  const markBox = (b: PixBox | null, mark: Uint8Array) => {
    if (!b || b[2] < 0 || b[3] < 0 || b[0] > w || b[1] > h) {
      return;
    }
    const x0 = Math.max(0, Math.floor(b[0] / TILE));
    const x1 = Math.min(tx - 1, Math.floor(b[2] / TILE));
    const y0 = Math.max(0, Math.floor(b[1] / TILE));
    const y1 = Math.min(ty - 1, Math.floor(b[3] / TILE));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        mark[y * tx + x] = 1;
      }
    }
  };
  const reach = new Uint8Array(tx * ty);
  const shine = new Uint8Array(tx * ty);
  for (const [i, l] of chosen.entries()) {
    reach.fill(0);
    shine.fill(0);
    if (!l.baked) {
      markBox(ballBox(l.at, l.radius), reach);
    }
    if (wet) {
      streakStrip(l, reach);
    }
    // (every chosen lamp can glint: there are at most 24, the bits a tile holds)
    if (i < 24) {
      markBox(ballBox(l.at, l.radius * 3), shine);
    }
    // lamp i is bit i % 8 of byte i / 8; only this lamp sets it, once a texel, so adding it is setting it
    const bit = 2 ** (i % 8);
    const byte = Math.floor(i / 8);
    for (let k = 0; k < tx * ty; k += 1) {
      // (texel 2x of the row for the reach, 2x + 1 for the glint)
      const row = Math.floor(k / tx) * tx * 2 + (k % tx) * 2;
      if (reach[k]) {
        data[row * 4 + byte] = (data[row * 4 + byte] ?? 0) + bit;
      }
      if (shine[k]) {
        data[(row + 1) * 4 + byte] = (data[(row + 1) * 4 + byte] ?? 0) + bit;
      }
    }
  }
  tileTex.needsUpdate = true;
  PORT_SHARED.tTiles.value = tileTex;
  PORT_SHARED.uTiles.value.set(TILE, 1, 0, 0);
};

export type PrintTiming = Timing & { halo: number; total: number };

/**
 * Print a ported set through a lens into `out` (a 1080x1920 canvas): the
 * sun's depth when the lens has moved, toon.ts's passes, then the halos of
 * the lamps the lens can see.
 */
export const printPorted = (set: PortedSet, cam: PerspectiveCamera, out: CanvasRenderingContext2D, scaleBy = 1, seed = 0, time = 0): PrintTiming => {
  const t0 = performance.now();
  const rig = set.rig;
  set.sky.position.copy(cam.position);
  set.sky.updateMatrix();
  set.sky.updateMatrixWorld();
  const chosen = chooseLights(set, cam);
  cam.updateMatrixWorld();
  lampTiles(set, chosen, cam, Math.round(out.canvas.width * scaleBy), Math.round(out.canvas.height * scaleBy));
  const u = PORT_SHARED;
  u.uHazeCol.value.copy(toVec3(rig.haze.color)).multiplyScalar(rig.haze.gain ?? 1);
  u.uHazeDen.value = rig.haze.distance > 0 ? 1 / rig.haze.distance : 0;
  u.uSkyZenith.value.copy(toVec3(rig.sky.zenith));
  u.uSkyHorizon.value.copy(toVec3(rig.sky.horizon));
  u.uKeyOn.value = rig.keyOn ?? 1;
  u.uFloorAo.value = rig.floorAo ?? 0.3;
  u.uRainTime.value = time;
  u.uRainRings.value = set.rain && !set.rain.spec.below ? 1 : 0;
  u.uStrips.value = rig.wetStreaks === "strips" ? 1 : 0;
  // the set's own bake (or none)
  const bake = set.bake;
  if (bake) {
    u.tBake.value = bake.tex;
    u.uBakeMin.value.set(bake.min.x, bake.min.y, bake.min.z, 1);
    u.uBakeSize.value.set(bake.size.x, bake.size.y, bake.size.z, bake.dims[1]);
  } else {
    u.uBakeMin.value.w = 0;
  }
  if (set.rain) {
    aimRain(set.rain, cam, (out.canvas.height * scaleBy) / 2 / Math.tan((cam.fov * Math.PI) / 360), time);
  }
  const light = lightingFor(set, cam);
  const key = `${set.location}|${light.centre.map((v) => v.toFixed(2)).join(",")}`;
  let shadow = 0;
  if (key !== shadowKey) {
    shadow = renderShadow(set.scene, light);
    shadowKey = key;
  }
  const t = renderSet(set.scene, cam, light, out, scaleBy, seed);
  // (the tiles were for this lens only: anything else painting with these materials asks every lamp)
  PORT_SHARED.uTiles.value.y = 0;
  const th = performance.now();
  halos(set, cam, out);
  const halo = performance.now() - th;
  return { ...t, shadow, halo, total: performance.now() - t0 };
};

/** Glow round each lamp the lens sees: only where its bulb is really in view (bright in the picture there). */
const halos = (set: PortedSet, cam: PerspectiveCamera, out: CanvasRenderingContext2D) => {
  const { width, height } = out.canvas;
  const sx = width / W;
  const sy = height / H;
  out.save();
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.globalCompositeOperation = "lighter";
  const focal = H / 2 / Math.tan((cam.fov * Math.PI) / 360);
  for (const l of set.lights) {
    // a lamp that shines one way glows only for a lens inside its beam
    const toLens = cam.position.clone().sub(l.at).normalize();
    if (l.halo <= 0 || (l.dir && toLens.dot(l.dir) < l.cos)) {
      continue;
    }
    const q = l.at.clone().project(cam);
    if (q.z > 1 || q.z < -1) {
      continue;
    }
    const x = ((q.x + 1) / 2) * W * sx;
    const y = ((1 - q.y) / 2) * H * sy;
    if (x < -200 || y < -200 || x > width + 200 || y > height + 200) {
      continue;
    }
    const dist = l.at.distanceTo(cam.position);
    const r = l.haloPx > 0 ? (l.haloPx * width) / 1080 : (l.halo * focal * sx) / Math.max(dist, 0.5);
    // only a lamp whose bulb is in sight: somewhere close round the light the picture is as bright as a light
    // (a lamp with a star looks wider, over the bulbs round it, and its star sits on the brightest)
    let fx = x;
    let fy = y;
    if (x >= 0 && y >= 0 && x < width && y < height) {
      const k = Math.round(l.flare > 0 ? Math.min(48, r * 0.6) : Math.min(12, Math.max(2, r * 0.06)));
      const x0 = Math.max(0, Math.floor(x) - k);
      const y0 = Math.max(0, Math.floor(y) - k);
      const bw = Math.min(width - x0, k * 2 + 1);
      const px = out.getImageData(x0, y0, bw, Math.min(height - y0, k * 2 + 1)).data;
      let lum = 0;
      for (let i = 0; i + 2 < px.length; i += 4) {
        const v = ((px[i] ?? 0) * 0.3 + (px[i + 1] ?? 0) * 0.59 + (px[i + 2] ?? 0) * 0.11) / 255;
        if (v > lum) {
          lum = v;
          fx = x0 + ((i / 4) % bw);
          fy = y0 + Math.floor(i / 4 / bw);
        }
      }
      if (lum < (l.seen ?? 0.62)) {
        continue;
      }
    }
    // the glow is deeper than the lamp (its colour squared toward its strongest channel), and light over the bulb,
    // which already burns: added at full strength over warm glass, an orange glow clips red and climbs green to lemon
    const m = Math.max(l.color.x, l.color.y, l.color.z, 1e-3);
    const deep = (v: number) => Math.round((v / m) ** 1.6 * 255);
    const rgb = `${deep(l.color.x)},${deep(l.color.y)},${deep(l.color.z)}`;
    const g = out.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},0.42)`);
    g.addColorStop(0.08, `rgba(${rgb},0.36)`);
    g.addColorStop(0.2, `rgba(${rgb},0.24)`);
    g.addColorStop(0.45, `rgba(${rgb},0.09)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    out.fillStyle = g;
    out.fillRect(x - r, y - r, r * 2, r * 2);
    if (l.flare > 0) {
      flareAt(out, fx, fy, l.flare * width, r, rgb);
    }
  }
  out.restore();
};

/**
 * A star across a bulb seen up its beam, as an anime lens paints a headlight: two long thin rays level either side,
 * two shorter up and down, four short on the diagonals, each a tapering needle of the lamp's light, white at its root.
 */
const flareAt = (out: CanvasRenderingContext2D, x: number, y: number, long: number, r: number, rgb: string) => {
  const ray = (angle: number, len: number, w: number) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const g = out.createLinearGradient(x, y, x + ca * len, y + sa * len);
    g.addColorStop(0, "rgba(255,255,250,0.9)");
    g.addColorStop(0.15, `rgba(${rgb},0.55)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    out.fillStyle = g;
    out.beginPath();
    out.moveTo(x - sa * w, y + ca * w);
    out.lineTo(x + ca * len, y + sa * len);
    out.lineTo(x + sa * w, y - ca * w);
    out.closePath();
    out.fill();
  };
  const w = Math.max(1.5, r * 0.06);
  for (const s of [0, Math.PI]) {
    ray(s, long, w);
  }
  for (const s of [Math.PI / 2, -Math.PI / 2]) {
    ray(s, long * 0.35, w * 0.8);
  }
  for (const s of [Math.PI / 4, (3 * Math.PI) / 4, -Math.PI / 4, (-3 * Math.PI) / 4]) {
    ray(s, long * 0.16, w * 0.6);
  }
  // the bulb's hot core over the star
  const g = out.createRadialGradient(x, y, 0, x, y, r * 0.35);
  g.addColorStop(0, "rgba(255,255,252,0.85)");
  g.addColorStop(1, `rgba(${rgb},0)`);
  out.fillStyle = g;
  out.fillRect(x - r * 0.35, y - r * 0.35, r * 0.7, r * 0.7);
};

/** Port a location: capture its set and build the scene with its rig. */
export const portLocation = (location: string, rig: SetRig, fx: string[] = [], p = 0.5): PortedSet => {
  const sink = captureLocation(location, fx, p);
  if (rig.extra) {
    const more = captureSet(rig.extra);
    sink.items.push(...more.items.map((it, i) => ({ ...it, order: sink.items.length + i })));
  }
  return buildPorted(location, sink, rig);
};
