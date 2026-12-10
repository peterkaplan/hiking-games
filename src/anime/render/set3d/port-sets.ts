import type { SetRig } from "./port";

/**
 * What each ported set is made of and how it is lit: a material for each of
 * the set's material scopes (town.ts setMat) and tone sheets, a key, the shade
 * and bounce, the air, the sky, and how its lamps shine. Light directions are
 * in town.ts's axes (x to the right of the set's own lens).
 *
 * The values follow the photo stream's light rigs where it had one for the
 * place, and the set3d brief's palettes.
 */

const NIGHT_SKY = {
  zenith: "#18264e",
  horizon: "#34467a",
  ground: "#0e1322",
  sunDir: [0.2, 0.9, 0.3] as [number, number, number],
  sunGlow: "#7d8cc0",
  sunSize: 0.0016,
  clouds: 0.5,
  cloudLit: "#33426e",
  cloudShade: "#202a4a",
};

const DAY_SKY = {
  zenith: "#4f9be6",
  horizon: "#d3eaf8",
  ground: "#b9af9f",
  sunDir: [0.5, 0.8, -0.3] as [number, number, number],
  sunGlow: "#fff2d8",
  sunSize: 0.002,
  clouds: 0.45,
  cloudLit: "#ffffff",
  cloudShade: "#d9d2ea",
};

/** The rainy alley at night: wet dark stone, timber and slate, one warm lantern, a few lit windows, the lit street through the arch. */
const ALLEY: SetRig = {
  materials: {
    sky: { pattern: "plain", albedo: "#000000", skip: true },
    pool: { pattern: "plain", albedo: "#000000", skip: true },
    "ground.joint": { pattern: "plain", albedo: "#000000", skip: true },
    end: {
      ink: { pattern: "ashlar", albedo: "#3a4262", albedo2: "#1c2236", wet: 0.3 },
      light: { pattern: "glow", albedo: "#ffcf96", glow: 1.25, noShadow: true },
    },
    ground: { pattern: "cobble", albedo: "#46506c", albedo2: "#1a2032", wet: 1 },
    // the 2D set's puddles are discs of tone; the 3D cobbles hold their own water where the stones sink
    puddle: { pattern: "plain", albedo: "#000000", skip: true },
    wall: { pattern: "plaster", albedo: "#5e6c8e", albedo2: "#4a5676", wet: 0.25 },
    "wall.beam": { pattern: "timber", albedo: "#2e3550", wet: 0.3, line: { as: "strip", w: 0.17, relief: 0.06 } },
    "wall.jut": { pattern: "timber", albedo: "#2a3048" },
    "wall.window": {
      paper: { pattern: "window", albedo: "#ffc27a", albedo2: "#2e3550", glow: 1.15, unit: true },
      light: { pattern: "window", albedo: "#ffb870", albedo2: "#2e3550", glow: 0.95, unit: true },
      default: { pattern: "window", albedo: "#1c2438", albedo2: "#262c44", unit: true, gloss: 0.6 },
    },
    "wall.window.bar": { pattern: "plain", albedo: "#000000", skip: true },
    "wall.roof": { pattern: "roof", albedo: "#3c4764", albedo2: "#161b2c", wet: 0.7 },
    "lantern.iron": { pattern: "metal", albedo: "#1e2230", line: { as: "rod", r: 0.022 } },
    lantern: { pattern: "glow", albedo: "#ffb65c", glow: 1.6, noShadow: true },
    "junk.crate": { pattern: "planks", albedo: "#6a5444", albedo2: "#2c241e", wet: 0.35, line: { as: "strip", w: 0.07, relief: 0.025 } },
    "junk.barrel": {
      light: { pattern: "planks", albedo: "#7a5c44", albedo2: "#2c241e", wet: 0.35, scale: 0.6 },
      mid: { pattern: "planks", albedo: "#5c4434", albedo2: "#2c241e", wet: 0.35, scale: 0.6 },
      default: { pattern: "timber", albedo: "#3a2c24", wet: 0.4 },
    },
    "junk.barrel.hoop": { pattern: "metal", albedo: "#2a2c34" },
    blade: { pattern: "metal", albedo: "#c9d3de", gloss: 0.9 },
    "blade.guard": { pattern: "metal", albedo: "#3a3a44", line: { as: "rod", r: 0.014 } },
    "blade.grip": { pattern: "timber", albedo: "#3a2a22", line: { as: "rod", r: 0.016 } },
    "junk.shield": {
      mid: { pattern: "planks", albedo: "#6e4a3a", albedo2: "#2c1e18", wet: 0.3, scale: 0.5 },
      default: { pattern: "metal", albedo: "#b8a070", gloss: 0.7 },
    },
    "junk.spear": { pattern: "timber", albedo: "#5a4232", line: { as: "rod", r: 0.02 } },
  },
  light: {
    sun: [0.2, 0.9, 0.3],
    sunColor: [0.55, 0.62, 0.85],
    shade: [0.82, 0.86, 1.0],
    sky: [0.3, 0.36, 0.52],
    bounce: [0.2, 0.22, 0.3],
    haze: [0.24, 0.29, 0.4],
    shafts: 0,
  },
  haze: { color: "#2a3450", distance: 30 },
  sky: NIGHT_SKY,
  lights: {
    lantern: { color: "#ffb65c", intensity: 2.4, radius: 5.5, halo: 0.9 },
    window: { color: "#ffbf78", intensity: 0.75, radius: 2.6 },
    arch: { color: "#ffd8a0", intensity: 1.6, radius: 7 },
    spill: { color: "#ffc88a", intensity: 0.9, radius: 3.2 },
  },
  // a window over the junk heap left lit, so the broken blades catch something
  extraLights: [{ at: [1.5, 3.3, 5.4], kind: "spill" }],
  shadowHalf: 24,
  floorAo: 0.35,
};

/** A set with no table of its own: each tone a plain paint of its own hue, a soft day light. */
export const GENERIC: SetRig = {
  materials: {},
  light: {
    sun: [0.5, 0.8, -0.3],
    sunColor: [1.0, 0.97, 0.9],
    shade: [0.75, 0.76, 0.9],
    sky: [0.62, 0.66, 0.76],
    bounce: [0.5, 0.46, 0.44],
    haze: [0.83, 0.92, 0.97],
    shafts: 0,
  },
  haze: { color: "#d3eaf8", distance: 120 },
  sky: DAY_SKY,
  lights: { default: { color: "#ffd9a0", intensity: 1.2, radius: 4, halo: 0.5 } },
};

const RIGS: Record<string, SetRig> = {
  "alley-rain": ALLEY,
};

export const rigFor = (location: string): SetRig => RIGS[location] ?? GENERIC;

export const hasRig = (location: string) => location in RIGS;

export { DAY_SKY, NIGHT_SKY };
