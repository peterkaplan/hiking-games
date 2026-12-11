import { toRgb } from "./cel";
import type { Look } from "./looks";

/**
 * One light per scene, shared by the set, the figures and the photography:
 * which way the key comes from, what colour it is, what colour the shadows
 * go, and how the frame is graded. Video only: the print and manga finishes
 * keep their own inks.
 *
 * `key.dir` is in the world (y up, z away from the default lens), the
 * direction toward the light. `screenKey` is the same light for the figures,
 * in screen space (x right, y up, z toward the lens), so every figure in a
 * shot is lit from the same side of the picture whichever way it faces.
 * Colours are 0-1 multipliers.
 */

export type Rgb01 = readonly [number, number, number];
export type V3 = readonly [number, number, number];

export type SceneLight = {
  night: boolean;
  key: { dir: V3; color: Rgb01 };
  screenKey: V3;
  sky: Rgb01;
  ground: Rgb01;
  keyMul: Rgb01;
  shadeMul: Rgb01;
  /** in a 3D set, what the light does to skin, lit and in shade, where it is not keyMul and shadeMul part way */
  skinMul?: Rgb01;
  skinShadeMul?: Rgb01;
  lineTint: Rgb01;
  rim?: { color: string; width: number };
  haze: { color: Rgb01; dist: number };
  /** points of light in the set (lamps, lanterns), world metres */
  points: { pos: V3; color: Rgb01; radius: number }[];
  gobo?: "lattice" | "leaves";
  /** a glossy floor that mirrors the figures, at this strength */
  reflect?: number;
  grade: { median: number };
};

const hex = (h: string): Rgb01 => {
  const [r, g, b] = toRgb(h);
  return [r / 255, g / 255, b / 255];
};

const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** A plain day: the house light, neutral. */
const NEUTRAL: SceneLight = {
  night: false,
  key: { dir: norm([0.4, 0.8, -0.3]), color: [1, 1, 1] },
  screenKey: norm([0.6, 0.8, 0.55]),
  sky: [0.86, 0.88, 0.94],
  ground: [0.8, 0.76, 0.72],
  keyMul: [1, 1, 1],
  shadeMul: [0.84, 0.82, 0.92],
  lineTint: [0.25, 0.2, 0.25],
  haze: { color: [0.9, 0.9, 0.92], dist: 80 },
  points: [],
  grade: { median: 0.6 },
};

const ALLEY: SceneLight = {
  night: true,
  key: { dir: norm([0.2, 0.9, 0.3]), color: [0.55, 0.62, 0.85] },
  screenKey: norm([0.3, 0.8, 0.5]),
  sky: [0.3, 0.36, 0.52],
  ground: [0.2, 0.22, 0.3],
  keyMul: [0.72, 0.8, 1.0],
  shadeMul: [0.48, 0.54, 0.8],
  lineTint: [0.12, 0.14, 0.28],
  // the lantern on its bracket on the left wall (fantasy.ts alleyRain)
  points: [{ pos: [-1.45, 2.5, 7], color: [1.0, 0.71, 0.36], radius: 4 }],
  haze: { color: [0.24, 0.29, 0.4], dist: 12 },
  grade: { median: 0.42 },
};

const LIGHTS: Record<string, SceneLight> = {
  "throne-room": {
    night: false,
    key: { dir: norm([-0.62, 0.7, -0.35]), color: [1.0, 0.95, 0.85] },
    screenKey: norm([-0.5, 0.75, 0.45]),
    sky: [0.82, 0.84, 0.94],
    ground: [0.8, 0.55, 0.5],
    keyMul: [1.0, 0.96, 0.88],
    shadeMul: [0.78, 0.7, 0.86],
    lineTint: [0.35, 0.2, 0.22],
    haze: { color: hex("#EADFCF"), dist: 80 },
    points: [],
    gobo: "lattice",
    grade: { median: 0.62 },
  },
  "alley-rain": ALLEY,
  crossing: {
    ...ALLEY,
    // the street lamps over the crossing (town.ts), and the truck's lights behind
    points: [],
    rim: { color: "#e8f0ff", width: 2.5 },
  },
  doors: {
    night: true,
    key: { dir: norm([0, 0.4, 1]), color: [1.0, 0.82, 0.6] },
    screenKey: norm([0, 0.4, -1]),
    sky: [0.3, 0.3, 0.45],
    ground: [0.25, 0.22, 0.3],
    keyMul: [0.75, 0.78, 0.95],
    shadeMul: [0.45, 0.45, 0.7],
    lineTint: [0.12, 0.1, 0.2],
    rim: { color: "#ffc88c", width: 2.5 },
    haze: { color: [0.3, 0.26, 0.32], dist: 30 },
    points: [],
    grade: { median: 0.42 },
  },
  white: {
    night: false,
    key: { dir: norm([0.3, 0.9, 0.3]), color: [1, 1, 1] },
    screenKey: norm([0.3, 0.9, 0.3]),
    sky: [1, 1, 1],
    ground: [0.95, 0.95, 0.97],
    keyMul: [1, 1, 1],
    shadeMul: [0.86, 0.84, 0.95],
    lineTint: [0.3, 0.26, 0.36],
    haze: { color: [1, 1, 1], dist: 200 },
    points: [],
    reflect: 0.22,
    grade: { median: 0.8 },
  },
  "town-street": {
    night: false,
    key: { dir: norm([0.5, 0.8, -0.3]), color: [1.0, 0.97, 0.9] },
    screenKey: norm([0.5, 0.8, 0.4]),
    sky: [0.83, 0.9, 0.97],
    ground: [0.78, 0.72, 0.62],
    keyMul: [1.0, 0.97, 0.9],
    shadeMul: [0.75, 0.76, 0.9],
    lineTint: [0.3, 0.22, 0.2],
    haze: { color: hex("#D3EAF8"), dist: 35 },
    points: [],
    grade: { median: 0.62 },
  },
  truck: { ...NEUTRAL, grade: { median: 0.5 } },
};

/** The scene's light for a set, as the shot's effects change it (`godrays` turns a day street's key gold). */
export const sceneLightOf = (location: string, fx: readonly string[] = []): SceneLight => {
  const base = LIGHTS[location] ?? NEUTRAL;
  if (fx.includes("godrays") && !base.night) {
    return { ...base, key: { ...base.key, color: [1.0, 0.88, 0.7] }, keyMul: [1.0, 0.9, 0.76] };
  }
  return base;
};

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

const toHex = (c: readonly number[]) => `#${c.map((v) => clamp255(v).toString(16).padStart(2, "0")).join("")}`;

const times = (color: string, k: Rgb01) => {
  const [r, g, b] = toRgb(color);
  return toHex([r * k[0], g * k[1], b * k[2]]);
};

const toward = (color: string, tint: Rgb01, t: number) => {
  const [r, g, b] = toRgb(color);
  return toHex([r + (tint[0] * 255 - r) * t, g + (tint[1] * 255 - g) * t, b + (tint[2] * 255 - b) * t]);
};

/** A light's colour taken only part of the way from white. */
const partWay = (k: Rgb01, t: number): Rgb01 => [1 + (k[0] - 1) * t, 1 + (k[1] - 1) * t, 1 + (k[2] - 1) * t];

const lit = new WeakMap<Look, Map<SceneLight, Look>>();

/**
 * A look in the scene's light: every fill (skin, hair, cloth, trim, eye) times
 * the key's colour, every shade (skin, hair, cloth) times the shadow colour,
 * and the lines pulled toward the scene's line tint. Component-wise in sRGB,
 * clamped. The body, the drawn head, the hands and what they hold then all
 * stand in one light. Skin takes the light only part of the way (60% in the
 * light, 70% in its shade), as a painter keeps a face warm under a blue night;
 * at night the skin's and hair's lines go half way to the tint, so a face is
 * drawn in the night's own dark and not a brown one.
 */
export const sceneLook = (look: Look, light: SceneLight): Look => {
  let byLight = lit.get(look);
  if (!byLight) {
    byLight = new Map();
    lit.set(look, byLight);
  }
  const done = byLight.get(light);
  if (done) {
    return done;
  }
  const k = light.keyMul;
  const s = light.shadeMul;
  const line = light.night ? 0.5 : 0.15;
  const out: Look = {
    ...look,
    skin: times(look.skin, light.skinMul ?? partWay(k, 0.6)),
    hair: times(look.hair, k),
    hairLight: times(look.hairLight, k),
    cloth: times(look.cloth, k),
    trim: times(look.trim, k),
    eye: times(look.eye, k),
    skinShade: times(look.skinShade, light.skinShadeMul ?? partWay(s, 0.7)),
    hairShade: times(look.hairShade, s),
    clothShade: times(look.clothShade, s),
    skinLine: toward(look.skinLine, light.lineTint, line),
    hairLine: toward(look.hairLine, light.lineTint, line),
  };
  byLight.set(light, out);
  return out;
};

/**
 * Where a point of a set lands on the set canvas through the default lens
 * (town.ts: focal 2380 px, the eye 1.08 m up, the horizon at 930, centre
 * 540), in set pixels before any longer lens or camera move. Null behind the
 * lens. The camera stream's `project` replaces this once sets have a camera.
 */
export const projectDefault = (p: V3): { x: number; y: number } | null => {
  if (p[2] <= 0.25) {
    return null;
  }
  return { x: 540 + (2380 * p[0]) / p[2], y: 930 + (2380 * (1.08 - p[1])) / p[2] };
};

// ---------------------------------------------------------------- a 3D set's light

/** The set's light as a 3D set gives it (set3d/index.ts lightOf): only what is read here. */
export type SetLight = {
  keyDir: V3;
  key: Rgb01;
  fill: Rgb01;
  shade: Rgb01;
  rim: Rgb01;
  /** its lamps, the strongest first */
  practicals?: readonly { pos: V3; color: Rgb01; radius: number }[];
};

/** A lens's axes in the world: its right, its up, and back toward whoever looks through it. */
export type LensAxes = { right: V3; up: V3; back: V3 };

const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * How far round toward the lens a figure's key is turned at the least. A set lit from behind its figures (the
 * throne room's windows behind the cast, the doors' lamps beyond them) would leave every face in its shade; a
 * painter cheats the key round onto the face and keeps the light from behind as a rim, which is what this does: the
 * side of the picture the light comes from and how high it is stay the set's.
 */
const KEY_TOWARD_LENS = 0.3;
/** How much of the set's own colour of light the figures take over the house's tuned colours for the location. */
const SET_HUE = 0.5;

const scaleTo = (c: Rgb01, max: number): Rgb01 => {
  const m = Math.max(c[0], c[1], c[2], 1e-3);
  return [(c[0] / m) * max, (c[1] / m) * max, (c[2] / m) * max];
};
const mixRgb = (a: Rgb01, b: Rgb01, t: number): Rgb01 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/**
 * How strong a colour the set's light may lend the figures (its chroma, (max - min) / max). A set lit deep violet or
 * blue (the gloom, a moonlit night) would otherwise turn skin lavender; the set keeps its hue, the skin stays skin.
 */
const SET_CHROMA = 0.3;
const tamed = (c: Rgb01): Rgb01 => {
  const hi = Math.max(c[0], c[1], c[2], 1e-3);
  const chroma = (hi - Math.min(c[0], c[1], c[2])) / hi;
  if (chroma <= SET_CHROMA) {
    return c;
  }
  const y = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  const k = SET_CHROMA / chroma;
  return [y + (c[0] - y) * k, y + (c[1] - y) * k, y + (c[2] - y) * k];
};

/**
 * The scene's light in a 3D set, through one lens: the key's direction from the set's own sun or moon, as the lens
 * sees it (screenKey, for the figures; turned toward the lens at least KEY_TOWARD_LENS), the colours the figures
 * take part of the way from the set's light (the key where it falls on the side the lens sees, the fill, the set's
 * shadow colour), and a rim in the set's light behind them where the key comes from behind. The location's tuned
 * light (`base`) keeps everything else: the grade, the line tint, the haze, its lamps.
 */
export const sceneLightIn3d = (base: SceneLight, set: SetLight, axes: LensAxes): SceneLight => {
  const k = set.keyDir;
  const sx = dot3(k, axes.right);
  const sy = dot3(k, axes.up);
  const sz = dot3(k, axes.back);
  const screenKey = norm([sx, Math.max(sy, 0.2), Math.max(sz, KEY_TOWARD_LENS)]);
  // what the lens sees of a lit figure: the key as much as it falls on the near side, and the fill
  const w = Math.max(0, Math.min(1, 0.5 + 0.5 * sz));
  const lit: Rgb01 = [set.key[0] * w + set.fill[0], set.key[1] * w + set.fill[1], set.key[2] * w + set.fill[2]];
  const keyMax = Math.max(...base.keyMul);
  const keyMul = mixRgb(base.keyMul, scaleTo(tamed(lit), keyMax), SET_HUE);
  const shade = tamed(set.shade);
  const setShade: Rgb01 = [keyMul[0] * shade[0], keyMul[1] * shade[1], keyMul[2] * shade[2]];
  const shadeMul = mixRgb(base.shadeMul, setShade, SET_HUE);
  // skin keeps to skin: the light's hue on it is held to a little (a blue night or a violet gloom would grey it to
  // ash), and at night the warmth of the lamp nearest the action is on it, as the lamp's rim is on its edge
  const lamp = base.night ? warmest(base, set) : null;
  const warmth = lamp ? partWay(scaleTo(lamp, 1), SKIN_LAMP) : ([1, 1, 1] as Rgb01);
  const skinMul = times3(held(partWay(keyMul, 0.6), SKIN_HUE), warmth);
  const skinShadeMul = times3(held(partWay(shadeMul, 0.7), SKIN_SHADE_HUE), partWay(warmth, 0.5));
  const rimRgb = scaleTo(set.rim, 1);
  const rim =
    base.rim ??
    (sz < -0.2
      ? { color: `rgba(${rimRgb.map((c) => Math.round(Math.min(1, c) * 255)).join(",")},1)`, width: 2.5 }
      : undefined);
  return {
    ...base,
    // (the tuned lights' world is x to the right of the default lens; the 3D sets' x is to its left)
    key: { dir: norm([-k[0], k[1], k[2]]), color: scaleTo(set.key, 1) },
    screenKey,
    keyMul,
    shadeMul,
    skinMul,
    skinShadeMul,
    ...(rim ? { rim } : {}),
  };
};

/** How much of a light's own hue skin takes, lit and in shade (of the way from grey). */
const SKIN_HUE = 0.25;
const SKIN_SHADE_HUE = 0.4;
/** How far toward a warm lamp's colour skin goes at night. */
const SKIN_LAMP = 0.03;

/** A colour held to `t` of its hue: the way from its own grey (same luma) to it. */
const held = (c: Rgb01, t: number): Rgb01 => {
  const y = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  return [y + (c[0] - y) * t, y + (c[1] - y) * t, y + (c[2] - y) * t];
};
const times3 = (a: Rgb01, b: Rgb01): Rgb01 => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

/** The night's warm lamp: the scene's own lantern, else the set's strongest lamp that is warm (red over blue). */
const warmest = (base: SceneLight, set: SetLight): Rgb01 | null => {
  const own = base.points[0]?.color;
  if (own && own[0] > own[2]) {
    return own;
  }
  const lamp = (set.practicals ?? []).find((p) => p.color[0] > p.color[2] * 1.15);
  return lamp ? lamp.color : null;
};
