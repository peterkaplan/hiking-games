import { ashlar, brick, carpet, flags, foliage, gold, ground, leaded, marble, metal, plaster, sky, stained, timber, velvet, water } from "./textures";

/**
 * The material library every 3D set is painted from. A material kind is what
 * a thing is made of: its local colour (the colour it really is, given as a
 * display hex), its painted texture (made by code in textures.ts, in that
 * colour, once per set), how the texture is laid on (in world metres on the
 * face, or along the mesh's own uv), and how it takes light and line:
 *
 *   gloss/spec  a painted highlight (a hard-edged band where the key glints)
 *   sheen       velvet's and cloth's light along the rim
 *   reflect     how much of the room a polished floor or wet ground shows
 *   line        how strong the background's own line is on its edges (0 none)
 *   ao          how much it darkens in corners and under ledges
 *   grime       how much darker it is low down, near the floor (walls)
 *   drift       how far its value and warmth drift across a big surface
 *
 * Any field of a kind can be overridden per use in `paint({ kind, albedo, ... })`
 * (toon.ts); a different `albedo`/`albedo2` repaints the kind's texture in that
 * colour. The shader kinds (`SHADER`) are the few behaviours the paint shader
 * switches on; everything else is data.
 */

export type Kind =
  // spike B's kinds, kept: they map onto the library below
  | "plain"
  | "floor"
  | "carpet"
  | "wall"
  | "marble"
  | "gold"
  | "glass"
  | "picture"
  | "wood"
  | "vault"
  | "rose"
  // the library
  | "ashlar"
  | "plaster"
  | "stone"
  | "timber"
  | "velvet"
  | "tufted"
  | "cloth"
  | "stained"
  | "brick"
  | "concrete"
  | "asphalt"
  | "metal"
  | "foliage"
  | "water"
  | "sky"
  | "flame";

/** The behaviours the paint shader switches on (uKind). */
export const SHADER = {
  plain: 0,
  pattern: 1,
  marble: 4,
  gold: 5,
  glass: 6,
  picture: 7,
  vault: 9,
  rose: 10,
  velvet: 11,
  water: 12,
  sky: 13,
  flame: 14,
  foliage: 15,
  metal: 16,
} as const;

export type KindDef = {
  /** the local colour, and a second (mortar, veins, border...) */
  albedo: string;
  albedo2?: string;
  /** paint the texture in these colours (a canvas), or none */
  painter?: (a: string, b: string, seed: number) => HTMLCanvasElement;
  /** metres a tile covers along the face (world) or tiles per uv unit (uv) */
  scale: [number, number];
  map: "world" | "uv" | "none";
  /** blocks in a tile (cols, rows), for a value jitter per block that does not repeat with the tile */
  block?: [number, number];
  shader: number;
  gloss: number;
  spec: number;
  sheen: number;
  drift: number;
  reflect: number;
  line: number;
  ao: number;
  grime: number;
  glow: number;
};

const base: Omit<KindDef, "albedo" | "scale" | "map" | "shader"> = { gloss: 0, spec: 0, sheen: 0, drift: 0.08, reflect: 0, line: 1, ao: 1, grime: 0, glow: 0 };

/** The library. Colours from the background palettes of the diagnosis; scales in metres. */
export const KINDS: Record<Kind, KindDef> = {
  plain: { ...base, albedo: "#d8d0c4", scale: [1, 1], map: "none", shader: SHADER.plain },
  ashlar: {
    ...base,
    albedo: "#e9ddc9",
    albedo2: "#f4ecdf",
    painter: (a, b, s) => ashlar({ stone: a, mortar: b, cols: 4, rows: 8, size: 1024, seed: s }),
    scale: [2.4, 2.2],
    map: "world",
    block: [4, 8],
    shader: SHADER.pattern,
    grime: 0.12,
  },
  wall: {
    ...base,
    albedo: "#e9ddc9",
    albedo2: "#f4ecdf",
    painter: (a, b, s) => ashlar({ stone: a, mortar: b, cols: 4, rows: 8, size: 1024, seed: s }),
    scale: [2.4, 2.2],
    map: "world",
    block: [4, 8],
    shader: SHADER.pattern,
    grime: 0.12,
  },
  plaster: { ...base, albedo: "#f2e7d0", painter: (a, _b, s) => plaster({ base: a, seed: s }), scale: [3, 3], map: "world", shader: SHADER.pattern, grime: 0.08 },
  stone: {
    ...base,
    albedo: "#e6dccb",
    albedo2: "#cdbfab",
    painter: (a, b, s) => flags({ a, b, grout: "#efe7da", n: 2, seed: s }),
    scale: [2.4, 2.4],
    map: "world",
    block: [2, 2],
    shader: SHADER.pattern,
    gloss: 40,
    spec: 0.25,
    reflect: 0.32,
    line: 0.5,
    drift: 0.06,
  },
  floor: {
    ...base,
    albedo: "#e6dccb",
    albedo2: "#cdbfab",
    painter: (a, b, s) => flags({ a, b, grout: "#efe7da", n: 2, seed: s }),
    scale: [2.4, 2.4],
    map: "world",
    block: [2, 2],
    shader: SHADER.pattern,
    gloss: 40,
    spec: 0.25,
    reflect: 0.32,
    line: 0.5,
    drift: 0.06,
  },
  marble: {
    ...base,
    albedo: "#f2eee6",
    albedo2: "#c9bfb8",
    painter: (a, b, s) => marble({ base: a, vein: b, seed: s }),
    scale: [1.6, 1.6],
    map: "world",
    shader: SHADER.marble,
    gloss: 30,
    spec: 0.18,
    drift: 0.05,
  },
  gold: { ...base, albedo: "#d8b04e", painter: (a, _b, s) => gold({ base: a, seed: s }), scale: [0.45, 0.45], map: "world", shader: SHADER.gold, gloss: 18, spec: 0.7, drift: 0.04 },
  carpet: {
    ...base,
    albedo: "#b3263a",
    albedo2: "#d8b04e",
    painter: (a, b, s) => carpet({ field: a, border: b, seed: s }),
    scale: [1, 0.5],
    map: "uv",
    shader: SHADER.pattern,
    sheen: 0.12,
    line: 0.6,
    ao: 0.6,
  },
  velvet: { ...base, albedo: "#a3213a", painter: (a, _b, s) => velvet({ base: a, seed: s }), scale: [0.6, 0.6], map: "world", shader: SHADER.velvet, sheen: 0.55, line: 0.8 },
  // button-tufted velvet (a throne's back, a cushion): three pillows across a half-metre tile
  tufted: { ...base, albedo: "#a3213a", painter: (a, _b, s) => velvet({ base: a, seed: s, tuft: 3 }), scale: [0.5, 0.5], map: "world", shader: SHADER.velvet, sheen: 0.45, line: 0.8 },
  cloth: { ...base, albedo: "#2f4e9e", painter: (a, _b, s) => plaster({ base: a, seed: s, amount: 0.6 }), scale: [1.5, 1.5], map: "world", shader: SHADER.velvet, sheen: 0.25 },
  timber: { ...base, albedo: "#8a5a3a", painter: (a, _b, s) => timber({ wood: a, planks: 4, seed: s, vertical: true }), scale: [1.2, 1.2], map: "world", shader: SHADER.pattern, gloss: 20, spec: 0.08 },
  wood: { ...base, albedo: "#8a5a3a", painter: (a, _b, s) => timber({ wood: a, planks: 4, seed: s, vertical: true }), scale: [1.2, 1.2], map: "world", shader: SHADER.pattern, gloss: 20, spec: 0.08 },
  glass: {
    ...base,
    albedo: "#cfe6f6",
    albedo2: "#7d8aa0",
    painter: (a, b, s) => leaded({ glass: a, lead: b, seed: s }),
    scale: [0.6, 0.6],
    map: "world",
    shader: SHADER.glass,
    glow: 1.05,
    line: 0.4,
    ao: 0,
    drift: 0,
  },
  stained: { ...base, albedo: "#eef3f6", albedo2: "#4d5260", painter: (a, b, s) => stained({ base: a, lead: b, seed: s }), scale: [1, 1], map: "uv", shader: SHADER.glass, glow: 1.0, line: 0.4, ao: 0, drift: 0 },
  rose: { ...base, albedo: "#ffffff", scale: [1, 1], map: "none", shader: SHADER.rose, glow: 1.0, line: 0.4, ao: 0, drift: 0 },
  picture: { ...base, albedo: "#ffffff", scale: [1, 1], map: "uv", shader: SHADER.picture, drift: 0.04 },
  vault: { ...base, albedo: "#e9e1d2", scale: [1, 1], map: "uv", shader: SHADER.vault, drift: 0.05 },
  brick: { ...base, albedo: "#a65b43", albedo2: "#d8cbbb", painter: (a, b, s) => brick({ brick: a, mortar: b, seed: s }), scale: [1.0, 0.9], map: "world", block: [4, 12], shader: SHADER.pattern, grime: 0.1 },
  concrete: { ...base, albedo: "#b9b5ab", painter: (a, _b, s) => ground({ base: a, seed: s, speck: 600, cracks: 2 }), scale: [3, 3], map: "world", shader: SHADER.pattern, grime: 0.06 },
  asphalt: { ...base, albedo: "#5d6068", painter: (a, _b, s) => ground({ base: a, seed: s, speck: 1600, cracks: 4, patches: 5 }), scale: [3, 3], map: "world", shader: SHADER.pattern, reflect: 0.05 },
  metal: { ...base, albedo: "#c9d3de", painter: (a, _b, s) => metal({ base: a, seed: s }), scale: [1, 1], map: "world", shader: SHADER.metal, gloss: 30, spec: 0.6 },
  foliage: {
    ...base,
    albedo: "#6fa25a",
    albedo2: "#3e6b4a",
    painter: (a, b, s) => foliage({ inner: b, mid: a, lit: "#b7d56a", seed: s }),
    scale: [2, 2],
    map: "world",
    shader: SHADER.foliage,
    line: 0.5,
  },
  water: { ...base, albedo: "#3e4964", albedo2: "#8b9cc0", painter: (a, b, s) => water({ base: a, sheen: b, seed: s }), scale: [2, 2], map: "world", shader: SHADER.water, gloss: 60, spec: 0.5, reflect: 0.6, line: 0.3 },
  sky: {
    ...base,
    albedo: "#4f9be6",
    albedo2: "#d3eaf8",
    painter: (a, b, s) => sky({ zenith: a, horizon: b, seed: s }),
    scale: [1, 1],
    map: "uv",
    shader: SHADER.sky,
    line: 0,
    ao: 0,
    drift: 0,
  },
  flame: { ...base, albedo: "#ffd98a", scale: [1, 1], map: "none", shader: SHADER.flame, glow: 1.4, line: 0, ao: 0, drift: 0 },
};

/** The kinds a set can name, for a swatch sheet. */
export const LIBRARY: Kind[] = ["ashlar", "plaster", "marble", "stone", "timber", "velvet", "cloth", "carpet", "gold", "glass", "stained", "brick", "concrete", "asphalt", "metal", "foliage", "water", "sky"];
