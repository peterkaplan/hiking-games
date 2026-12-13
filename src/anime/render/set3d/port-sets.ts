import type { SetRig } from "./port";
import { GUILD_RIG } from "./guild";
import { alleyExtras, truckExtras } from "./port-extras";
import type { MirrorSpec } from "./port-paint";
import { WHITE_RING } from "./rooms";
import { ROOM_RIGS } from "./port-sets-rooms";
import { WILD_RIGS } from "./wilds";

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
  cumulus: true,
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
    "end.view": { pattern: "plain", albedo: "#ffffff", glow: 1.3, noShadow: true },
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
    // amber glass round a flame whose core clips, behind wooden glazing bars
    lantern: { pattern: "lamp", albedo: "#ff9a3c", albedo2: "#b8541a", glow: 2.0, noShadow: true, unit: true },
    "lantern.wood": { pattern: "timber", albedo: "#3a2418", noShadow: true, line: { as: "rod", r: 0.011 } },
    "junk.crate": { pattern: "planks", albedo: "#6a5444", albedo2: "#2c241e", wet: 0.35, line: { as: "strip", w: 0.07, relief: 0.025 } },
    "junk.barrel": {
      light: { pattern: "planks", albedo: "#7a5c44", albedo2: "#2c241e", wet: 0.35, scale: 0.6 },
      mid: { pattern: "planks", albedo: "#5c4434", albedo2: "#2c241e", wet: 0.35, scale: 0.6 },
      default: { pattern: "timber", albedo: "#3a2c24", wet: 0.4 },
    },
    "junk.barrel.hoop": { pattern: "metal", albedo: "#2a2c34" },
    blade: { pattern: "metal", albedo: "#c9d3de", gloss: 0.9, wet: 0.3 },
    "blade.edge": { pattern: "plain", albedo: "#e6eeff", glow: 0.55, noShadow: true },
    "blade.guard": { pattern: "metal", albedo: "#9a7a44", gloss: 0.8 },
    "blade.grip": { pattern: "cloth", albedo: "#4a2a20", line: { as: "rod", r: 0.016 } },
    // a shield painted in quarters, red and a faded cream, its iron rim and boss
    "junk.shield": {
      mid: { pattern: "planks", albedo: "#8a3428", albedo2: "#3a1a14", wet: 0.3, scale: 0.45, turn: true },
      dark: { pattern: "planks", albedo: "#b8a07a", albedo2: "#4a3e30", wet: 0.3, scale: 0.45, turn: true },
      default: { pattern: "metal", albedo: "#5a5650", gloss: 0.7 },
    },
    "junk.shield.rim": { pattern: "metal", albedo: "#3c3a38", gloss: 0.6, wet: 0.3 },
    "junk.shield.boss": { pattern: "metal", albedo: "#6a665e", gloss: 0.8, wet: 0.3 },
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
  haze: { color: "#2a3450", distance: 60 },
  sky: NIGHT_SKY,
  lights: {
    lantern: { color: "#ffa850", intensity: 3.5, radius: 6, halo: 1.6 },
    window: { color: "#ffbf78", intensity: 0.8, radius: 4.5 },
    arch: { color: "#ffc98a", intensity: 2.6, radius: 12 },
    spill: { color: "#ffc88a", intensity: 0.9, radius: 5.5 },
  },
  // a window over the junk heap left lit, so the broken blades catch something
  extraLights: [{ at: [1.5, 3.3, 5.4], kind: "spill" }],
  extra: alleyExtras,
  rain: {},
  shadowHalf: 24,
  floorAo: 0.35,
};

const SKIP = { pattern: "plain", albedo: "#000000", skip: true } as const;

/** A Japanese street at night, wet: asphalt, concrete tiles, painted lines, tiled and rendered fronts, lit windows. */
const NIGHT_STREET: SetRig["materials"] = {
  joint: SKIP,
  printed: SKIP,
  pavement: { pattern: "tiles", albedo: "#8e8e8c", albedo2: "#5c5c5e", wet: 0.6, scale: 1.3 },
  road: { pattern: "asphalt", albedo: "#3c3e46", wet: 0.9 },
  kerb: { pattern: "concrete", albedo: "#a2a29e", albedo2: "#70706e", wet: 0.5 },
  marking: { pattern: "marking", albedo: "#d2d4d4", albedo2: "#6e7076", wet: 0.6 },
  bldg: { pattern: "plaster", albedo: "#8a8476", albedo2: "#5c6678", wet: 0.15 },
  // each front its own: a beige render, a brown tile, a grey concrete, a pale grey tile
  // (the night's blue light greys them all toward one slate: each is pushed further from the others than by day)
  "bldg.v0": { pattern: "plaster", albedo: "#d0a87a", albedo2: "#b8946a", wet: 0.15 },
  "bldg.v1": { pattern: "tiles", albedo: "#7e4c3a", albedo2: "#5e382c", wet: 0.2, scale: 0.4 },
  "bldg.v2": { pattern: "concrete", albedo: "#4c5258", albedo2: "#3c4248", wet: 0.15, scale: 1.2 },
  "bldg.v3": { pattern: "tiles", albedo: "#dcdcd8", albedo2: "#b4b6b8", wet: 0.2, scale: 0.35 },
  // signs hung out over the pavements, lit from inside: a column of characters, each in its own colours
  "sign.frame": { pattern: "metal", albedo: "#2a2c32", line: { as: "rod", r: 0.025 } },
  "sign.kanji": {
    paper: { pattern: "kanji", albedo: "#c42a1e", albedo2: "#fbf5e8", glow: 1.05, unit: true, scale: 0.25, noShadow: true, emit: { kind: "sign", color: "#ff5a40" } },
    light: { pattern: "kanji", albedo: "#1c1a18", albedo2: "#ffd43c", glow: 1.0, unit: true, scale: 0.25, noShadow: true, emit: { kind: "sign", color: "#ffc840" } },
    mid: { pattern: "kanji", albedo: "#fff6ea", albedo2: "#c8261c", glow: 0.95, unit: true, scale: 0.25, noShadow: true, emit: { kind: "sign", color: "#ffe2cc" } },
    default: { pattern: "kanji", albedo: "#ffffff", albedo2: "#1f4fb0", glow: 0.95, unit: true, scale: 0.25, noShadow: true, emit: { kind: "sign", color: "#c8dcff" } },
  },
  // drinks machines: the lit face rows of cans over a white body
  vend: {
    paper: { pattern: "vending", albedo: "#f2f8ff", albedo2: "#e4e8ee", glow: 1.25, emit: { kind: "vend-face" } },
    default: { pattern: "plain", albedo: "#d8dce4", gloss: 0.4 },
  },
  "vend.slot": { pattern: "plain", albedo: "#14161c", gloss: 0.5 },
  "bldg.parapet": { pattern: "concrete", albedo: "#76726c", albedo2: "#4e4c4a" },
  "bldg.window": {
    paper: { pattern: "window", albedo: "#ffd8a0", albedo2: "#3a3a40", glow: 0.95, unit: true },
    light: { pattern: "window", albedo: "#e4eeff", albedo2: "#3a3a40", glow: 0.8, unit: true },
    default: { pattern: "window", albedo: "#1c2232", albedo2: "#3a3a40", unit: true, gloss: 0.5 },
  },
  "bldg.curtain": { pattern: "cloth", albedo: "#ffcf9a", glow: 0.75, noShadow: true },
  "bldg.rail": { pattern: "metal", albedo: "#4a4e58", line: { as: "rod", r: 0.02 } },
  "bldg.shutter": { pattern: "shutter", albedo: "#8a8c94" },
  "bldg.shutter.rib": SKIP,
  "bldg.sign": {
    paper: { pattern: "board", albedo: "#f6f1e6", albedo2: "#c04a3a", glow: 0.9, unit: true },
    light: { pattern: "board", albedo: "#f0f4ff", albedo2: "#3a6ac0", glow: 0.8, unit: true },
    default: { pattern: "board", albedo: "#c8c0b0", albedo2: "#6a6460", unit: true },
  },
  "bldg.shop": {
    // a lit shop's window full of its shelves, warmer than the konbini's
    light: { pattern: "goods", albedo: "#ffe6c4", glow: 0.95, noShadow: true },
    default: { pattern: "window", albedo: "#1c2232", albedo2: "#3a3a40", unit: true, gloss: 0.5 },
  },
  "lamp.pole": { pattern: "metal", albedo: "#5e626c", line: { as: "rod", k: 0.024 } },
  "lamp.head": { pattern: "glow", albedo: "#fff4e0", glow: 1.7, noShadow: true },
  "signal.pole": { pattern: "metal", albedo: "#8e929a", line: { as: "rod", k: 0.022 } },
  signal: { pattern: "metal", albedo: "#3e424c" },
  "signal.lit": { pattern: "glow", albedo: "#bfe8ff", glow: 1.4, noShadow: true },
  "signal.red": { pattern: "glow", albedo: "#ff5a44", glow: 1.6, noShadow: true },
  "signal.lamp": { pattern: "plain", albedo: "#1a1c22", gloss: 0.6 },
  pole: { pattern: "concrete", albedo: "#9a968c", albedo2: "#6a6660", line: { as: "rod", k: 0.035 } },
  "pole.arm": { pattern: "metal", albedo: "#3a3c42", line: { as: "rod", k: 0.022 } },
  "pole.box": { pattern: "metal", albedo: "#8a8e96" },
  wire: { pattern: "plain", albedo: "#15161a", line: { as: "rod", r: 0.012 } },
  "wire.cable": { pattern: "plain", albedo: "#15161a", line: { as: "rod", r: 0.03 } },
  // the shop's glass full of its lit shelves
  "mart.glass": { pattern: "goods", albedo: "#f4fbff", glow: 1.2, noShadow: true },
  "mart.frame": { pattern: "metal", albedo: "#c8ccd4" },
  "mart.shelf": SKIP,
  "mart.door": { pattern: "glow", albedo: "#e6f2ff", glow: 1.05, noShadow: true },
  "mart.fascia": { pattern: "glow", albedo: "#ffffff", glow: 1.3, noShadow: true },
  "mart.stripe": { pattern: "glow", albedo: "#3a9a74", glow: 0.9, noShadow: true },
  "mart.stripe2": { pattern: "glow", albedo: "#2a5cc0", glow: 0.9, noShadow: true },
  "mart.sign": { pattern: "plain", albedo: "#ffffff" },
};

const NIGHT_LIGHT: SetRig["light"] = {
  sun: [0.3, 0.85, 0.4],
  sunColor: [0.42, 0.48, 0.68],
  shade: [0.82, 0.86, 1.0],
  sky: [0.28, 0.32, 0.46],
  bounce: [0.18, 0.2, 0.26],
  haze: [0.2, 0.24, 0.36],
  shafts: 0,
};

// (rain clouds over a city at night: heaps lit from below by its glow, a shade on top)
const CITY_NIGHT_SKY = { ...NIGHT_SKY, zenith: "#141c3a", horizon: "#4a5280", clouds: 0.35, cloudLit: "#3e4878", cloudShade: "#1e2644", cumulus: true };

const STREET_LIGHTS: SetRig["lights"] = {
  lamp: { color: "#ffe6c0", intensity: 2.6, radius: 15, halo: 1.1 },
  "lamp-small": { color: "#ffe6c0", intensity: 1.2, radius: 6, halo: 0.6 },
  shop: { color: "#eef4ff", intensity: 1.5, radius: 6.5 },
  signal: { color: "#bfe8ff", intensity: 0.5, radius: 2.2, halo: 0.25 },
  "signal-red": { color: "#ff5040", intensity: 0.9, radius: 4.5, halo: 0.35 },
  vend: { color: "#e8f2ff", intensity: 1.1, radius: 3.5 },
  // what glows (MatSpec.emit): a lit sign, a machine's face, each a small halo and a small pool, and a streak in the wet
  // (a sign hangs five to seven metres up: its light reaches the pavement under it; its halo is about its own size)
  sign: { color: "#ffffff", intensity: 0.9, radius: 8.5, halo: 1.5 },
  "vend-face": { color: "#e8f2ff", intensity: 0.5, radius: 1.8, halo: 0.6 },
  marker: { color: "#ffb040", intensity: 0.3, radius: 0.8, halo: 0.16 },
};

/** The crossing at night: Sakuragi-dori wet under its lamps, Hello Mart's glass the brightest thing in it. */
const CROSSING: SetRig = {
  materials: NIGHT_STREET,
  light: NIGHT_LIGHT,
  haze: { color: "#262e4a", distance: 70 },
  sky: CITY_NIGHT_SKY,
  lights: STREET_LIGHTS,
  wetStreaks: "strips",
  shadowHalf: 30,
  floorAo: 0.3,
};

/** The truck's street: the same city at night, the truck's headlights full in the lens. */
const TRUCK: SetRig = {
  materials: {
    ...NIGHT_STREET,
    "marking.centre": { pattern: "marking", albedo: "#b09a58", albedo2: "#5e5646", wet: 0.6 },
    "truck.box": { pattern: "metal", albedo: "#c4c8d0", gloss: 0.3 },
    "truck.marker": { pattern: "glow", albedo: "#ffb648", glow: 1.5, noShadow: true, emit: { kind: "marker" } },
    "truck.under": { pattern: "plain", albedo: "#15171c" },
    "truck.tyre": { pattern: "plain", albedo: "#1c1c20" },
    // the page's flat cab, glass, wipers, mirrors, bumper and grille give way to the cab built round (cabOver)
    "truck.cab": SKIP,
    "truck.visor": { pattern: "plain", albedo: "#1a1c24", gloss: 0.5 },
    "truck.glass": SKIP,
    "truck.streak": SKIP,
    "truck.wiper": SKIP,
    "cab.body": { pattern: "plain", albedo: "#e8e4da", gloss: 0.35 },
    "cab.pillar": { pattern: "plain", albedo: "#dcd8ce", gloss: 0.35 },
    // the raked windscreen full of the city's sky, wet with the rain, the street's light lying across it
    "cab.glass": { pattern: "plain", albedo: "#2c3656", gloss: 0.9, wet: 0.7 },
    "cab.glass.streak": { pattern: "glow", albedo: "#9fb0d8", glow: 0.45, noShadow: true, noLayer: true },
    "cab.rubber": { pattern: "plain", albedo: "#121318" },
    "cab.wiper": { pattern: "plain", albedo: "#15161a", line: { as: "rod", r: 0.012 } },
    "cab.mirror": { pattern: "plain", albedo: "#17181d", gloss: 0.6 },
    "cab.mirror.arm": { pattern: "plain", albedo: "#2a2c32", gloss: 0.5, line: { as: "rod", r: 0.018 } },
    // chrome: a mid steel, and along each piece a band of light it gives back
    "cab.chrome": { pattern: "metal", albedo: "#8e98a8", gloss: 0.9 },
    "cab.chrome.hi": { pattern: "glow", albedo: "#e6ecf6", glow: 0.6, noShadow: true, noLayer: true },
    "cab.chrome.lo": { pattern: "plain", albedo: "#2a2f3c", gloss: 0.6, noShadow: true, noLayer: true },
    "cab.dark": { pattern: "plain", albedo: "#14161b" },
    "truck.badge": { pattern: "metal", albedo: "#c9d3de", gloss: 0.8 },
    "truck.badge.ink": { pattern: "plain", albedo: "#1a2240", gloss: 0.6 },
    // round lenses in chrome rings in a dark housing, an amber lamp at each corner
    "truck.lamp.housing": { pattern: "plain", albedo: "#121318", gloss: 0.6 },
    "truck.lamp.ring": { pattern: "metal", albedo: "#b8c0cc", gloss: 0.9 },
    "truck.amber": { pattern: "glow", albedo: "#ffa030", glow: 1.1, noShadow: true },
    "truck.grille": SKIP,
    "truck.bumper": SKIP,
    "truck.plate": { pattern: "plain", albedo: "#f4f2ea" },
    "truck.mirror": SKIP,
    // each lens hottest at its heart, a little blue toward its rim
    "truck.lamp": { pattern: "lamp", albedo: "#fffbe8", albedo2: "#9ab4dc", glow: 1.5, noShadow: true, unit: true },
  },
  light: NIGHT_LIGHT,
  haze: { color: "#262e4a", distance: 70 },
  sky: CITY_NIGHT_SKY,
  // the headlights: two spots of 22 degrees, warm white, lighting the rain and the air in their cones, each bulb a
  // tight halo and a star for the lens in their beam
  lights: {
    ...STREET_LIGHTS,
    headlight: { color: "#fff2d0", intensity: 2.6, radius: 16, halo: 1, haloPx: 60, flare: 0.24, beam: 0.7, spot: { dir: [0, -0.1, -1], angle: 22 } },
  },
  extra: truckExtras,
  rain: {},
  wetStreaks: "strips",
  shadowHalf: 30,
  floorAo: 0.3,
};

/** The frontier town at noon: cream plaster and brown timber, terracotta and slate roofs, dry cobbles, green hills. */
const TOWN_STREET: SetRig = {
  materials: {
    "ground.joint": SKIP,
    earth: { pattern: "earth", albedo: "#bcaa88" },
    ground: { pattern: "flags", albedo: "#bdb3a2", albedo2: "#8f8574", scale: 0.42 },
    palisade: { pattern: "timber", albedo: "#8a6a4a" },
    gate: { pattern: "timber", albedo: "#5e4432" },
    house: { pattern: "plaster", albedo: "#f2e7d0", albedo2: "#e4d2b0" },
    "house.beam": { pattern: "timber", albedo: "#6a4a32", line: { as: "strip", w: 0.15, relief: 0.05 } },
    "house.timber": { pattern: "timber", albedo: "#6a4a32" },
    "house.door": { pattern: "planks", albedo: "#7a5a3a", albedo2: "#3a2a1c", scale: 0.5 },
    "house.window": {
      ink: { pattern: "window", albedo: "#2c2a2a", albedo2: "#5a4030", unit: true, gloss: 0.5 },
      default: { pattern: "shutter", albedo: "#5e7a56" },
    },
    "house.eave": { pattern: "timber", albedo: "#4a3424" },
    "house.roof": { pattern: "roof", albedo: "#b5563d", albedo2: "#5e2a20" },
    "house.slate": { pattern: "roof", albedo: "#5b6e90", albedo2: "#2a3448" },
    "house.chimney": { pattern: "brick", albedo: "#9a5a44", albedo2: "#d8c8b0" },
    "sign.iron": { pattern: "metal", albedo: "#2a2a2e", line: { as: "rod", r: 0.02 } },
    "sign.board": { pattern: "planks", albedo: "#c8a878", albedo2: "#6a5030", scale: 0.4 },
    well: {
      ink: { pattern: "water", albedo: "#22303a", wet: 1 },
      default: { pattern: "ashlar", albedo: "#aaa292", albedo2: "#6a6458", scale: 0.6 },
    },
    "well.hoop": { pattern: "plain", albedo: "#6a6458" },
    "well.wood": { pattern: "timber", albedo: "#6a4a32", line: { as: "rod", r: 0.06 } },
    "well.roof": { pattern: "planks", albedo: "#6a4a32", albedo2: "#3a2a1c", scale: 0.6 },
    "well.rope": { pattern: "plain", albedo: "#b8a070", line: { as: "rod", r: 0.008 } },
    "well.bucket": { pattern: "planks", albedo: "#7a5a3a", albedo2: "#3a2a1c", scale: 0.3 },
  },
  light: {
    sun: [0.5, 0.8, -0.3],
    sunColor: [1.0, 0.97, 0.9],
    shade: [0.75, 0.76, 0.9],
    sky: [0.86, 0.9, 1.0],
    bounce: [0.78, 0.72, 0.66],
    haze: [0.83, 0.92, 0.97],
    shafts: 0,
  },
  haze: { color: "#d3eaf8", distance: 380 },
  // the hills beyond the palisade: low wooded swells, a bluer range behind, far off
  sky: { ...DAY_SKY, hills: { lit: "#a4c47c", shade: "#5e8664", far: "#a9c8d6", height: 0.04 } },
  lights: {},
  shadowHalf: 34,
  floorAo: 0.25,
};

/**
 * The god's white space: a polished floor, pale where the lens looks down at
 * it and all mirror toward the horizon, running out to a thin line of light;
 * a periwinkle sky of hard-edged white cumulus, lilac underneath, seen again
 * in the floor; giant white columns far off rising out of the frame; a ring
 * of gold glowing on the floor under the goddess, soft ripples round it.
 */
const WHITE_MIRROR: MirrorSpec = {
  // a third of the sky looking down at it, nearly all of it grazing: the polish of a temple floor, the colonnade and
  // the clouds seen whole in it, sharp, far down the frame
  strength: 0.9,
  f0: 0.35,
  tint: "#eef0fa",
  // the floor's own colour about as bright as the light of the place (the finish rolls paper white toward grey), lilac left in it
  gain: 1.12,
  // (no rings of ripples round the dais: on the floor about it they read as more treads)
  line: 0.55,
  // a polish so even that what stands on it is seen in it nearly whole: a column 60 m tall still clear at its head
  fade: 140,
  sky: 1,
  // great slabs 1.2 m square, their joints letting go by 12 m: past that the floor is all polish, melting into the
  // white band of the horizon
  slab: 1.2,
  slabFade: 12,
};

const WHITE: SetRig = {
  materials: {
    // the floor is the mirror: what stands on it is seen again in it (rig.mirror), the sky below the horizon
    floor: { pattern: "plain", albedo: "#000000", skip: true },
    ring: { pattern: "glow", albedo: "#ffd77a", glow: 1.7, noShadow: true, noMirror: true, noLayer: true },
    // each shaft turned smooth, eight flutes round it painted as steps of value: four across the face the lens sees
    column: { pattern: "fluted", albedo: "#fbf9ff", scale: 8, smooth: 60, even: true, noLayer: true },
    // turned and swept: round along the turn or the sweep, the corners of the mouldings kept
    // (one surface each, its faces meeting edge to edge: none lifted off another)
    "column.base": { pattern: "marble", albedo: "#f6f3fd", albedo2: "#e4def2", smooth: 40, even: true, noLayer: true },
    // (its fascias' steps are under a pixel 160 m off: its line only along its outline, or they print as dashes)
    "column.lintel": { pattern: "plain", albedo: "#f6f3fd", smooth: 5, even: true, noLayer: true, outlineOnly: true },
    // the dais: the floor's own white, polished as the floor is, the ring of gold inlaid in its top
    dais: {
      pattern: "plain",
      albedo: "#f2f2fa",
      smooth: 20,
      even: true,
      noLayer: true,
      polish: 0.4,
      noMirror: true,
      // (its fan of thin triangles would print specks of crease line)
      outlineOnly: true,
      ringGlow: { x: WHITE_RING.x, z: WHITE_RING.z, r: WHITE_RING.r, color: "#ffc24a" },
    },
    "dais.riser": { pattern: "plain", albedo: "#eef0fa", smooth: 20, even: true, noLayer: true, noMirror: true },
  },
  // the lit side brighter than paper (the finish rolls anything near white off toward grey), a clear lilac in the shade
  light: {
    // from high on the left and a little behind the lens: each column lit on its left, a cool shade down its right
    // third, the flutes turning into it one by one
    sun: [-0.76, 0.57, -0.31],
    sunColor: [2.1, 2.05, 1.95],
    shade: [0.8, 0.78, 0.9],
    sky: [0.92, 0.92, 1.0],
    bounce: [0.98, 0.95, 1.02],
    haze: [0.97, 0.96, 1.0],
    shafts: 0,
  },
  // thin air: the colonnade 160 m off, and what the floor shows of it, under a fifth of it
  haze: { color: "#eef0ff", distance: 820, gain: 1.15 },
  sky: {
    zenith: "#5574dc",
    horizon: "#e4eaff",
    ground: "#f4f2fa",
    curve: 0.45,
    sunDir: [0, 0.06, 1],
    sunGlow: "#5c5850",
    sunSize: 0,
    bloom: 1.2,
    bloomWidth: 30,
    clouds: 0.3,
    cloudLit: "#ffffff",
    cloudShade: "#cdc8ee",
    cloudGain: 1.9,
    cloudLow: 0.02,
    // a few big heaps in one low bank, most toward the light on the frame's left
    bigHeaps: 0.35,
    gain: 0.98,
  },
  mirror: WHITE_MIRROR,
  lights: {},
  shadowHalf: 40,
  floorAo: 0.1,
};

/** The castle's great doors at night: dark ashlar, a pale moulded arch lined with gold, oak leaves, the hall's light pouring out. */
const DOORS: SetRig = {
  materials: {
    // the rain has the courtyard: wet flags, each holding the doorway's light
    ground: { pattern: "flags", albedo: "#5a5e72", albedo2: "#2c2f40", wet: 0.75, scale: 0.75 },
    step: { pattern: "ashlar", albedo: "#686c80", albedo2: "#33364a", wet: 0.5 },
    wall: { pattern: "ashlar", albedo: "#565a70", albedo2: "#2a2d40", wet: 0.2 },
    // the arch's moulding and its reveal, each one piece turned smooth (no stone pattern cut along its lengths): a
    // voussoir pale, the next a step deeper
    arch: {
      light: { pattern: "plain", albedo: "#8c8ea2", smooth: 40, even: true, noLayer: true },
      default: { pattern: "plain", albedo: "#7a7c90", smooth: 40, even: true, noLayer: true },
    },
    "arch.reveal": {
      light: { pattern: "plain", albedo: "#7e8094", smooth: 30, even: true, noLayer: true },
      default: { pattern: "plain", albedo: "#6e7084", smooth: 30, even: true, noLayer: true },
    },
    "arch.gold": { pattern: "gold", albedo: "#e5b84a", gloss: 0.9, line: { as: "rod", r: 0.035 } },
    door: {
      mid: { pattern: "planks", albedo: "#7a3e24", albedo2: "#2e140c", turn: true, scale: 0.7 },
      default: { pattern: "timber", albedo: "#4a2016" },
    },
    "door.gold": { pattern: "gold", albedo: "#e5b84a", gloss: 0.9 },
    // the hall inside: candlelit gold, the light that comes out to the lens
    "hall.floor": { pattern: "marble", albedo: "#c8a47a", albedo2: "#a8825a", gloss: 0.4 },
    "hall.carpet": { pattern: "carpet", albedo: "#7e2026" },
    "hall.wall": { pattern: "plaster", albedo: "#b48a5c", albedo2: "#a07a50" },
    "hall.far": { pattern: "plaster", albedo: "#c89c68", albedo2: "#b88c5c", noShadow: true },
    "hall.window": { pattern: "glow", albedo: "#ffc87a", glow: 1.05, noShadow: true },
    "hall.window.lead": { pattern: "metal", albedo: "#3a2418", noShadow: true, line: { as: "rod", r: 0.035 } },
    "hall.dado": { pattern: "planks", albedo: "#6a4026", albedo2: "#2e1a10", turn: true, scale: 0.8 },
    "hall.banner": { pattern: "cloth", albedo: "#8e1f26", noShadow: true },
    "hall.banner.gold": { pattern: "gold", albedo: "#e5b84a", gloss: 0.8, noShadow: true },
    "hall.pillar": { pattern: "marble", albedo: "#efe6d6", albedo2: "#d2c4ac" },
    "hall.pillar.base": { pattern: "marble", albedo: "#e4d8c4", albedo2: "#d2c4ac" },
    // the lanterns as the alley's: amber glass hot at its heart, iron, wooden glazing bars
    "lantern.iron": { pattern: "metal", albedo: "#1e2230", line: { as: "rod", r: 0.022 } },
    lantern: { pattern: "lamp", albedo: "#ff9a3c", albedo2: "#b8541a", glow: 2.0, noShadow: true, unit: true },
    "lantern.wood": { pattern: "timber", albedo: "#3a2418", noShadow: true, line: { as: "rod", r: 0.011 } },
  },
  light: {
    // the key is the hall's light, coming out through the doorway toward the lens
    sun: [0, 0.35, 1],
    sunColor: [1.2, 0.92, 0.6],
    shade: [0.8, 0.84, 1.0],
    sky: [0.3, 0.34, 0.5],
    bounce: [0.2, 0.2, 0.28],
    haze: [0.2, 0.22, 0.34],
    shafts: 0,
  },
  haze: { color: "#1e2238", distance: 60 },
  sky: { ...NIGHT_SKY, stars: 0.6, clouds: 0.3 },
  lights: {
    hall: { color: "#ffd9a0", intensity: 2.8, radius: 14 },
    doorway: { color: "#ffd9a0", intensity: 1.2, radius: 6 },
    lantern: { color: "#ffa850", intensity: 3.0, radius: 5, halo: 1.6 },
  },
  shadowHalf: 30,
  floorAo: 0.3,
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
  crossing: CROSSING,
  truck: TRUCK,
  "town-street": TOWN_STREET,
  white: WHITE,
  doors: DOORS,
  "guild-hall": GUILD_RIG,
  ...ROOM_RIGS,
  ...WILD_RIGS,
};

/** A colour "#rrggbb" as 0..1 channels, times k. */
const rgb = (h: string, k = 1): [number, number, number] => {
  const c = (i: number) => (Number.parseInt(h.slice(i, i + 2), 16) / 255) * k;
  return [c(1), c(3), c(5)];
};

/** The red sky's sun: the rig's own bearing, brought down to 15 degrees over the horizon. */
const lowSun = (sun: [number, number, number]): [number, number, number] => {
  const h = Math.hypot(sun[0], sun[2]);
  const [hx, hz] = h > 1e-3 ? [sun[0] / h, sun[2] / h] : [0.83, -0.55];
  const e = (15 * Math.PI) / 180;
  return [hx * Math.cos(e), Math.sin(e), hz * Math.cos(e)];
};

/** The red sky's shadow on a white wall, and its fill from the sky: the shade is the one over the other. */
const RED_FILL = rgb("#7a2a2a");
const RED_SHADOW = rgb("#4a1e2e");

/**
 * An outdoor set's sky and air turned the colour of a storm of blood (the `red-sky` effect), and the ground lit by it:
 * the key a low red-orange sun (#ff8a5c at 0.8, 15 degrees up, from the rig's own bearing), the fill the sky's dark
 * red (#7a2a2a), a white wall in shadow #4a1e2e, the air the sky's red.
 */
const redSky = (rig: SetRig): SetRig => ({
  ...rig,
  light: {
    ...rig.light,
    sun: lowSun(rig.light.sun),
    sunColor: rgb("#ff8a5c", 0.8),
    sky: RED_FILL,
    bounce: rgb("#7a2a2a", 0.7),
    shade: [RED_SHADOW[0] / RED_FILL[0], RED_SHADOW[1] / RED_FILL[1], RED_SHADOW[2] / RED_FILL[2]],
    haze: rgb("#b03a2c"),
  },
  sky: {
    ...rig.sky,
    sunDir: lowSun(rig.light.sun),
    zenith: "#3c0a12",
    horizon: "#c8402e",
    sunGlow: "#ff7048",
    cloudLit: "#e86a50",
    cloudShade: "#5a1418",
    clouds: Math.max(rig.sky.clouds ?? 0, 0.55),
    // the hills under it take its light: the far range red in the air, the near swells dark
    hills: rig.sky.hills ? { ...rig.sky.hills, lit: "#9a5a40", shade: "#4a2224", far: "#b04a38" } : undefined,
  },
  // the air the sky's own red, so the far ground melts into its horizon
  haze: { ...rig.haze, color: "#b03a2c" },
});

/**
 * A location's rig for the states in fx: a variant's own where it has one ("doors" with fx ["church"]: the rig
 * "doors:church"), and with "red-sky" its sky and air turned red.
 */
export const rigFor = (location: string, fx: string[] = []): SetRig => {
  let rig = RIGS[location] ?? GENERIC;
  for (const f of fx) {
    const own = RIGS[`${location}:${f}`];
    if (own) {
      rig = own;
      break;
    }
  }
  return fx.includes("red-sky") ? redSky(rig) : rig;
};

export const hasRig = (location: string) => location in RIGS;

export { DAY_SKY, NIGHT_SKY };
