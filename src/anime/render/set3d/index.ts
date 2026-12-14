import { Box3, type Mesh, type Object3D, PerspectiveCamera, Raycaster, type Scene, Vector3 } from "three";
import { parseScript } from "../../engine/parse";
import { EPISODES } from "../../episodes/index";
import { GUILD_MARKS } from "./guild";
import { canPort, forgetShadow, type PortedSet, portLocation, printPorted } from "./port";
import { rainWindow } from "./port-rain";
import { rigFor } from "./port-sets";
import { prepareSet, readDepth, renderSet as paintSet, renderShadow, setLens, type Timing } from "./toon";
import { THRONE_LIGHT, throneRoom } from "./throne";

/**
 * THE SETS: every location the episodes shoot in, as a 3D scene painted as a
 * TV-anime background by one renderer (toon.ts). This module is the whole of
 * what the episode render needs; nothing else in set3d/ is for it to import.
 *
 *   setIds(): string[]
 *       every set there is: repair-ep01's first (throne-room, alley-rain,
 *       white, doors, town-street, crossing, truck), then every other
 *       location an episode shoots in, then the variants ("doors:ajar",
 *       "doors:shut", "town-street:red-sky", ...). An id is "location" or
 *       "location:variant"; give either to loadSet.
 *   loadSet(location, variant?): SetHandle
 *       builds the set once (0.1 to 3 s) and keeps it; the same handle after.
 *       A variant is a state of the place: "open" (the doors' default),
 *       "ajar", "shut", "door=0.4" (how open, 0 to 1), "red-sky" (an outdoor
 *       set's sky turned blood red), "church" (the doors as a church's, from
 *       the nave in daylight), "lobby" (the doors as an office tower's glass
 *       sliding doors, from its lit lobby at night); join two with "+".
 *   variantFor(episode, location): string | null
 *       the variant an episode means by a location ("church" for
 *       t7-funeral's doors, "lobby" for t2-cleaner's), to join to the shot's
 *       state for loadSet.
 *   renderSet(handle, cam, t, out, opts?): { depth?, timing }
 *       paints the set through `cam` into the 2D canvas `out`, the whole of
 *       it, clearing it first: a frame never depends on what was drawn
 *       before. `t` is seconds into the shot (the rain falls by it; a set
 *       without moving parts ignores it). The same camera, t-state, size and
 *       options as the handle's last frame are drawn again from a cache (a
 *       frame painted `moving` is not kept).
 *       opts.depth asks for each pixel's distance from the lens back.
 *       opts.rain = { from, to } keeps only the rain between those distances
 *       (metres along the lens): { from: 4 } for the rain behind figures
 *       standing 4 m off, the near rain left for the caller to lay over them.
 *       opts.scale paints at a fraction of out's size (0.5: a quarter of the
 *       pixels), drawn up to fill it. opts.moving says the lens moves through
 *       this frame: it is painted at 0.75 of the size unless opts.scale says
 *       otherwise (the first frame held still again is painted at full size).
 *   lightOf(handle): SceneLightLike
 *       the set's light for figures to be lit to match: the key's direction
 *       and colour, the fill (sky) and bounce, the shade's colour, the rim's,
 *       the haze, and the main practical lights (lamps, candles, windows).
 *   marksOf(handle): SetMarks
 *       where people stand: the floor's height, three lanes across (l, c, r
 *       as the set's own view sees them), near and far marks, the focus,
 *       the set's bounds.
 *   viewOf(handle): WorldCam
 *       the set's own view (the 2D set's lens, or the throne room's wide).
 *   floorAt(handle, x, z): number
 *       the height of what a foot meets at (x, z): the floor, a dais, a step.
 *
 * Coordinates: three.js world, metres, +y up, right-handed. A camera looking
 * down +z has +x on its left. WorldCam.fovY is in degrees, roll in radians
 * (positive turns the picture clockwise). Timing is in milliseconds.
 */

export type Vec3 = [number, number, number];
export type XZ = [number, number];

/** A camera in the world: where it is, what it looks at, its vertical field of view (degrees) and roll (radians). */
export type WorldCam = { pos: Vec3; target: Vec3; up?: Vec3; fovY: number; roll?: number };

/** A built set. Opaque: pass it back to the functions here. */
export type SetHandle = {
  readonly id: string;
  readonly location: string;
  readonly variant: string | null;
  /** it moves by itself (rain), so a frame depends on t */
  readonly animated: boolean;
};

export type RenderOpts = {
  /** return each pixel's distance from the lens (metres along its axis; the sky reads far, beyond 500 m) */
  depth?: boolean;
  /** keep only the rain between these distances from the lens, metres along its axis */
  rain?: { from?: number; to?: number };
  /** paint at this fraction of out's size, drawn up to fill it (default 1; 0.75 for a frame that is `moving`) */
  scale?: number;
  /**
   * the lens moves through this frame (a pan, a push, a handheld shot): painted at 0.75 of out's size unless `scale`
   * says otherwise, all of it (the lines, the finish) at that size and drawn up to fill out. The first frame the lens
   * holds still again is painted at full size (and kept for the frames after it).
   */
  moving?: boolean;
  /** keep a frame in motion all the same: a drawing's lens, which the frames between drawings are seen through */
  keep?: boolean;
  /** defocus: metres to what is sharp, and the blur (frame pixels at 1080 wide) of what is very far behind it (default 0) */
  focus?: number;
  blur?: number;
};

export type SetTiming = {
  /** the whole call, ms */
  total: number;
  /** drawn again from the cache: the camera, t-state, size and options were the last frame's */
  cached: boolean;
  /** toon.ts's passes (0 when cached) */
  shadow: number;
  paint: number;
  reflect: number;
  air: number;
  finish: number;
  read: number;
  /** lamps' halos and the depth read back */
  extra: number;
};

/** A practical light: a lamp, a candle, a lit window. Colour is linear, times its strength. */
export type Practical = { pos: Vec3; color: Vec3; radius: number };

/** The set's light, for figures lit to match it. Colours are linear RGB, about 0 to 1.5. */
export type SceneLightLike = {
  /** toward the key (sun or moon), unit, world */
  keyDir: Vec3;
  /** the key's colour times its strength (0 where the set has no key: a void, a room lit by its lamps) */
  key: Vec3;
  /** the light from above where the key does not reach (sky, or a room's walls and vault) */
  fill: Vec3;
  /** the light thrown up from the floor */
  bounce: Vec3;
  /** what a painter's shadow colour multiplies a local colour by */
  shade: Vec3;
  /** the colour to edge a figure with against this set (its brightest light behind the figures) */
  rim: Vec3;
  /** the air's colour, and the distance (m) that hides about two thirds of what is behind it */
  haze: Vec3;
  hazeDistance: number;
  /** the main practical lights, strongest first (at most 8) */
  practicals: Practical[];
};

export type SetMarks = {
  floorY: number;
  /** stage left, centre and right as the set's own view sees them, where a wide shot stands people */
  lanes: { l: XZ; c: XZ; r: XZ };
  /** a mark close to the set's own lens, and one deep in the set */
  near: XZ;
  far: XZ;
  /** where the set's own view looks */
  focus: XZ;
  bounds: { min: Vec3; max: Vec3 };
};

// ---------------------------------------------------------------- the sets

const FIRST = ["throne-room", "alley-rain", "white", "doors", "town-street", "crossing", "truck"];
/** Sets built for a series, there before any episode of it is listed. */
const ALSO = ["meadow", "goblin-wood", "dragon-road"];
const VARIANTS = [
  "doors:ajar",
  "doors:shut",
  "doors:church",
  "doors:church+ajar",
  "doors:church+shut",
  "doors:lobby",
  "doors:lobby+shut",
  "town-street:red-sky",
  "courtyard:red-sky",
];

/**
 * A place an episode means by a location the castle's or another's set draws by default: the doors of t7-funeral's
 * church, and of t2-cleaner's hotel tower (its lobby's glass doors at midnight).
 */
const EPISODE_VARIANTS: Record<string, Record<string, string>> = {
  "t2-cleaner": { doors: "lobby" },
  "t7-funeral": { doors: "church" },
};

/**
 * The variant of a location an episode means, to join (with "+") to the shot's own state before loadSet: "church"
 * for t7-funeral's doors (a church's doors from the nave in daylight, not the castle's at night), "lobby" for
 * t2-cleaner's (a hotel tower's glass doors from its lobby at midnight), null where the location's own set is the
 * place (t5-demon's and villainess-ep01's doors are the castle's).
 */
export const variantFor = (episode: string, location: string): string | null => EPISODE_VARIANTS[episode]?.[location] ?? null;

type Built = {
  handle: SetHandle;
  scene: Scene;
  /** the port's set, or null for the throne room */
  ported: PortedSet | null;
  view: WorldCam;
  marks: SetMarks;
  last: { key: string; canvas: HTMLCanvasElement; depth?: Float32Array } | null;
  /** the canvas the held frame is kept in */
  keep: HTMLCanvasElement | null;
  floor: Map<string, number>;
  solids: Object3D[];
};

const built = new Map<string, Built>();
const byHandle = new WeakMap<SetHandle, Built>();
/** whose key depth toon.ts holds now */
let shadowOwner = "";

const isThrone = (location: string) => location === "throne-room";

/** Every location an episode shoots in that has a 3D set, repair-ep01's first, then the variants. */
export const setIds = (): string[] => {
  const seen = new Set<string>(FIRST);
  for (const text of Object.values(EPISODES)) {
    for (const shot of parseScript(text).shots) {
      if (!seen.has(shot.location) && (isThrone(shot.location) || canPort(shot.location))) {
        seen.add(shot.location);
      }
    }
  }
  for (const id of ALSO) {
    seen.add(id);
  }
  return [...seen, ...VARIANTS];
};

const v3 = (v: Vector3): Vec3 => [v.x, v.y, v.z];

/** The set's own view, as a WorldCam. */
const portView = (set: PortedSet): WorldCam => {
  const { lens } = set;
  const pos = new Vector3(-lens.ox, lens.eye, lens.oz);
  const f = new Vector3(-Math.sin(lens.yaw), 0, Math.cos(lens.yaw));
  return { pos: v3(pos), target: v3(pos.clone().addScaledVector(f, 10)), fovY: (2 * Math.atan(1920 / 2 / 2380) * 180) / Math.PI };
};

const THRONE_VIEW: WorldCam = { pos: [0.6, 1.75, 1.3], target: [0, 2.6, 20], fovY: 58 };

/** What a foot or a ray can meet: the set's meshes but its sky, its rain and what only glows. */
const solidsOf = (scene: Scene, skip: Set<Object3D>) => {
  const out: Object3D[] = [];
  scene.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh && !skip.has(o) && !(m.material as { transparent?: boolean }).transparent) {
      out.push(o);
    }
  });
  return out;
};

const boundsOf = (solids: Object3D[]) => {
  const box = new Box3();
  for (const o of solids) {
    box.expandByObject(o);
  }
  return { min: v3(box.min), max: v3(box.max) };
};

/** How far a ray from `from` along `dir` goes before it meets the set (Infinity if it does not). */
const reach = (b: Built, from: Vector3, dir: Vector3, far = 200) => {
  const r = new Raycaster(from, dir.clone().normalize(), 0.05, far);
  // (every layer: what lies on the floor, a dais or a kerb, is on the mirror's layer, not the default one)
  r.layers.enableAll();
  const hit = r.intersectObjects(b.solids, false)[0];
  return hit ? hit.distance : Number.POSITIVE_INFINITY;
};

const floorOf = (b: Built, x: number, z: number, floorY: number) => {
  const k = `${x.toFixed(2)},${z.toFixed(2)}`;
  const known = b.floor.get(k);
  if (known !== undefined) {
    return known;
  }
  // the highest thing below half a metre over the floor: the floor itself, a dais, a step, a kerb (not a desk, a
  // ceiling or a lintel); where nothing is met (a floor that is only the sky's mirror), the ground, y = 0
  const top = Math.max(0, floorY) + 0.5;
  const d = reach(b, new Vector3(x, top, z), new Vector3(0, -1, 0), 30);
  const y = Number.isFinite(d) ? top - d : 0;
  b.floor.set(k, y);
  return y;
};

/** Marks for people along the set's own view: lanes where a wide shot stands them, short of the first wall. */
const marksFor = (b: Built, view: WorldCam, floorY: number): SetMarks => {
  const pos = new Vector3(...view.pos);
  const f = new Vector3(...view.target).sub(pos).setY(0).normalize();
  const left = new Vector3(f.z, 0, -f.x);
  const open = reach(b, pos.clone().setY(floorY + 0.6), f);
  const d = Math.max(2.5, Math.min(6, (Number.isFinite(open) ? open : 40) * 0.6));
  const at = (k: number, side: number): XZ => {
    const p = pos.clone().addScaledVector(f, k).addScaledVector(left, side);
    return [p.x, p.z];
  };
  const lane = Math.min(1.7, d * 0.3);
  return {
    floorY,
    lanes: { l: at(d, lane), c: at(d, 0), r: at(d, -lane) },
    near: at(Math.min(2.5, d * 0.5), 0),
    far: at(Math.max(d + 2, Math.min(d * 2.2, (Number.isFinite(open) ? open : 40) * 0.9)), 0),
    focus: at(d, 0),
    bounds: boundsOf(b.solids),
  };
};

/**
 * Marks a set gives itself where the ray along its own view would stand people wrongly (town.ts metres, as its
 * builder has them: x to the right of its own lens), on a floor that is flat everywhere a foot goes: the guild hall's
 * counter stops that ray at its front, and its `far` mark is behind it (set3d/guild.ts GUILD_MARKS); a stool or a
 * hearth is never stood on.
 */
const OWN_MARKS: Record<string, { focus: XZ; lane: number; near: XZ; far: XZ }> = {
  "guild-hall": GUILD_MARKS,
};

/** A set's own marks in the world (the port mirrors town.ts's x). */
const ownMarks = (b: Built, own: { focus: XZ; lane: number; near: XZ; far: XZ }): SetMarks => {
  const at = ([x, z]: XZ, dx = 0): XZ => [-(x + dx), z];
  return {
    floorY: 0,
    lanes: { l: at(own.focus, -own.lane), c: at(own.focus), r: at(own.focus, own.lane) },
    near: at(own.near),
    far: at(own.far),
    focus: at(own.focus),
    bounds: boundsOf(b.solids),
  };
};

/** Build a set once and keep it: the same handle every time after. */
export const loadSet = (location: string, variant?: string): SetHandle => {
  const [loc, fromId] = location.includes(":") ? (location.split(":") as [string, string]) : [location, undefined];
  const v = variant ?? fromId ?? null;
  const id = v ? `${loc}:${v}` : loc;
  const known = built.get(id);
  if (known) {
    return known.handle;
  }
  const fx = (v ?? "").split("+").filter((s) => s && s !== "open" && s !== "red-sky");
  let scene: Scene;
  let ported: PortedSet | null = null;
  let view: WorldCam;
  const skip = new Set<Object3D>();
  if (isThrone(loc)) {
    scene = throneRoom();
    view = THRONE_VIEW;
  } else if (canPort(loc)) {
    ported = portLocation(loc, rigFor(loc, (v ?? "").split("+")), fx);
    scene = ported.scene;
    view = portView(ported);
    skip.add(ported.sky);
    for (const m of [...(ported.rain?.streaks ?? []), ...(ported.rain?.splashes ?? [])]) {
      skip.add(m);
    }
  } else {
    throw new Error(`no 3D set for "${loc}"`);
  }
  const handle: SetHandle = { id, location: loc, variant: v, animated: Boolean(ported?.rain) };
  const b: Built = { handle, scene, ported, view, marks: null as unknown as SetMarks, last: null, keep: null, floor: new Map(), solids: solidsOf(scene, skip) };
  const own = OWN_MARKS[loc];
  if (own) {
    b.marks = ownMarks(b, own);
  } else {
    b.marks = marksFor(b, view, 0);
    b.marks.floorY = floorOf(b, ...b.marks.focus, 0);
  }
  built.set(id, b);
  byHandle.set(handle, b);
  return handle;
};

const builtOf = (h: SetHandle) => {
  const b = byHandle.get(h);
  if (!b) {
    throw new Error("not a set from loadSet");
  }
  return b;
};

const cameraOf = (b: Built, cam: WorldCam, aspect: number) => {
  const c = b.ported ? new PerspectiveCamera(cam.fovY, aspect, 0.15, 2000) : new PerspectiveCamera(cam.fovY, aspect, 0.1, 120);
  c.position.set(...cam.pos);
  c.up.set(...(cam.up ?? [0, 1, 0]));
  c.lookAt(...cam.target);
  if (cam.roll) {
    c.rotateZ(-cam.roll);
  }
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  return c;
};

const zero = () => ({ shadow: 0, paint: 0, air: 0, finish: 0, read: 0, reflect: 0 });

/** A frame in motion is painted at this fraction of the frame's size (RenderOpts.moving). */
const MOVING_SCALE = 0.75;

/**
 * Paint the set through `cam` at `t` seconds into `out` (all of it, cleared first). Drawn from the handle's cache
 * when the camera, t-state, size and options are the last frame's.
 */
const keyOf = (handle: SetHandle, cam: WorldCam, t: number, out: CanvasRenderingContext2D, opts: RenderOpts) => {
  const { keep: _keep, ...asked } = opts;
  return JSON.stringify([cam, handle.animated ? Math.round(t * 1000) : 0, out.canvas.width, out.canvas.height, asked]);
};

/** The depth renderSet would give for these arguments when it has the frame kept, without painting it; else null. */
export const keptDepth = (handle: SetHandle, cam: WorldCam, t: number, out: CanvasRenderingContext2D, opts: RenderOpts = {}): Float32Array | null => {
  const last = builtOf(handle).last;
  return last?.depth && last.key === keyOf(handle, cam, t, out, opts) ? last.depth : null;
};

export const renderSet = (handle: SetHandle, cam: WorldCam, t: number, out: CanvasRenderingContext2D, opts: RenderOpts = {}): { depth?: Float32Array; timing: SetTiming } => {
  const t0 = performance.now();
  const b = builtOf(handle);
  const { width, height } = out.canvas;
  const scale = opts.scale ?? (opts.moving ? MOVING_SCALE : 1);
  const keepMoving = opts.keep === true;
  const key = keyOf(handle, cam, t, out, opts);
  out.save();
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.globalCompositeOperation = "copy";
  if (b.last?.key === key) {
    out.drawImage(b.last.canvas, 0, 0);
    out.restore();
    const total = performance.now() - t0;
    return { depth: b.last.depth, timing: { ...zero(), total, cached: true, extra: 0 } };
  }
  out.clearRect(0, 0, width, height);
  out.restore();
  const camera = cameraOf(b, cam, width / height);
  setLens({ focus: opts.focus, blur: opts.blur ?? 0 });
  let t1: Timing;
  if (b.ported) {
    const rain = b.ported.rain;
    if (rain) {
      rainWindow(rain, opts.rain?.from ?? 0, opts.rain?.to ?? Number.POSITIVE_INFINITY);
    }
    if (shadowOwner !== handle.id) {
      forgetShadow();
      shadowOwner = handle.id;
    }
    t1 = printPorted(b.ported, camera, out, scale, 0, t);
  } else {
    let shadow = 0;
    if (shadowOwner !== handle.id) {
      const s0 = performance.now();
      prepareSet(b.scene, camera, THRONE_LIGHT);
      renderShadow(b.scene, THRONE_LIGHT);
      shadow = performance.now() - s0;
      shadowOwner = handle.id;
    }
    t1 = { ...paintSet(b.scene, camera, THRONE_LIGHT, out, scale, 0), shadow };
  }
  const e0 = performance.now();
  const depth = opts.depth ? readDepth().data : undefined;
  // keep the frame for a held camera (a frame in motion is not kept: the next one has moved on, and the first one held
  // still is painted at full size), and for a drawing's lens in motion, which the frames between drawings are seen
  // through; a frame in motion leaves the kept one where it is, for the next frame between the same drawings
  if (!opts.moving || keepMoving) {
    const keep = b.keep?.width === width && b.keep.height === height ? b.keep : document.createElement("canvas");
    keep.width = width;
    keep.height = height;
    const kc = keep.getContext("2d");
    if (kc) {
      kc.globalCompositeOperation = "copy";
      kc.drawImage(out.canvas, 0, 0);
    }
    b.keep = keep;
    b.last = { key, canvas: keep, depth };
  }
  const done = performance.now();
  const halo = (t1 as { halo?: number }).halo ?? 0;
  return {
    depth,
    timing: { total: done - t0, cached: false, shadow: t1.shadow, paint: t1.paint, reflect: t1.reflect ?? 0, air: t1.air, finish: t1.finish, read: t1.read, extra: halo + (done - e0) },
  };
};

// ---------------------------------------------------------------- light and marks

const lum = (c: Vec3) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
const times = (c: Vec3, k: number): Vec3 => [c[0] * k, c[1] * k, c[2] * k];

/** The set's light, for figures lit to match it. */
export const lightOf = (handle: SetHandle): SceneLightLike => {
  const b = builtOf(handle);
  if (!b.ported) {
    const l = THRONE_LIGHT;
    const practicals = (l.points ?? []).map((p) => ({ pos: p.pos, color: p.color, radius: p.radius })).sort((a, c) => lum(c.color) * c.radius - lum(a.color) * a.radius);
    const key = times(l.sunColor, l.sunStrength ?? 0.6);
    return {
      keyDir: v3(new Vector3(...l.sun).normalize()),
      key,
      fill: times(l.sky, l.ambient ?? 1),
      bounce: l.bounce,
      shade: l.shade,
      rim: l.sunColor,
      haze: l.haze,
      hazeDistance: l.hazeDistance ?? 80,
      practicals: practicals.slice(0, 8),
    };
  }
  const { rig, lights } = b.ported;
  const l = rig.light;
  const keyOn = rig.keyOn ?? 1;
  const key = times(l.sunColor, (l.sunStrength ?? 0.6) * keyOn);
  const practicals = [...lights]
    .sort((a, c) => (c.color.x + c.color.y + c.color.z) * c.radius - (a.color.x + a.color.y + a.color.z) * a.radius)
    .slice(0, 8)
    .map((p) => ({ pos: v3(p.at), color: v3(p.color), radius: p.radius }));
  // the rim: the key's colour by day; at night (or with no key) the strongest lamp's, by its hue
  const lamp = practicals[0];
  const night = lum(key) < 0.35;
  const m = lamp ? Math.max(...lamp.color, 1e-3) : 1;
  const rim: Vec3 = night && lamp ? times(lamp.color, 1 / m) : l.sunColor;
  const haze = rig.haze.color.replace("#", "");
  const n = Number.parseInt(haze, 16);
  return {
    keyDir: v3(new Vector3(-l.sun[0], l.sun[1], l.sun[2]).normalize()),
    key,
    fill: times(l.sky, l.ambient ?? 1),
    bounce: l.bounce,
    shade: l.shade,
    rim,
    haze: [Math.floor(n / 65_536) / 255, (Math.floor(n / 256) % 256) / 255, (n % 256) / 255],
    hazeDistance: rig.haze.distance,
    practicals,
  };
};

/** Where people stand in the set, and where its own view looks. */
export const marksOf = (handle: SetHandle): SetMarks => builtOf(handle).marks;

/** The set's own view. */
export const viewOf = (handle: SetHandle): WorldCam => builtOf(handle).view;

/** The height of what a foot meets at (x, z). */
export const floorAt = (handle: SetHandle, x: number, z: number): number => {
  const b = builtOf(handle);
  if (OWN_MARKS[b.handle.location]) {
    return b.marks.floorY;
  }
  return floorOf(b, x, z, b.marks.floorY);
};
