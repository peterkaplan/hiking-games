import type { SetRig } from "./port";

/**
 * Materials and light for the rooms of the other series (rooms-more.ts):
 * the palettes of backgrounds.ts's flat paintings, turned into stone,
 * plaster, wood, cloth and glass, and lit as the paintings light them.
 */

type Sky = SetRig["sky"];

const NIGHT: Sky = {
  zenith: "#18264e",
  horizon: "#34467a",
  ground: "#0e1322",
  sunDir: [0.2, 0.9, 0.3],
  sunGlow: "#7d8cc0",
  sunSize: 0,
  clouds: 0.3,
  cloudLit: "#33426e",
  cloudShade: "#202a4a",
  stars: 0.5,
};

const SPRING: Sky = {
  zenith: "#86bde8",
  horizon: "#f3ecdc",
  ground: "#dccfb8",
  sunDir: [0.35, 1.0, -0.45],
  sunGlow: "#fff2d8",
  sunSize: 0.002,
  clouds: 0.4,
  cloudLit: "#ffffff",
  cloudShade: "#dcd6ec",
  cumulus: true,
};



/** The ballroom by night: polished peach marble, cream and gold, crimson drapes, the chandeliers' warm light. */
const BALLROOM: SetRig = {
  materials: {
    floor: { pattern: "checker", albedo: "#f4e6ce", albedo2: "#e6d2b4", scale: 1.1, gloss: 0.55 },
    wall: { pattern: "plaster", albedo: "#f2dfbc", albedo2: "#e8cfa4" },
    "wall.reveal": { pattern: "plaster", albedo: "#e6c18e", albedo2: "#d8ae78" },
    ceiling: { pattern: "plaster", albedo: "#e8c494", albedo2: "#d8b07c" },
    window: { pattern: "plain", albedo: "#ffffff", glow: 1.0, noShadow: true },
    "window.gold": { pattern: "gold", albedo: "#e9c877", gloss: 0.9, line: { as: "rod", r: 0.03 } },
    pillar: { pattern: "marble", albedo: "#f2e4c8", albedo2: "#dcc29c" },
    "pillar.base": { pattern: "gold", albedo: "#e5b84a", gloss: 0.8 },
    cornice: { pattern: "gold", albedo: "#e2b44c", gloss: 0.6 },
    drape: {
      dark: { pattern: "cloth", albedo: "#7c1230" },
      default: { pattern: "cloth", albedo: "#a51a3c" },
    },
    chandelier: { pattern: "gold", albedo: "#e5b84a", gloss: 1, line: { as: "rod", r: 0.012 } },
    "chandelier.candle": { pattern: "glow", albedo: "#fffbe0", glow: 2.0, noShadow: true },
  },
  light: {
    sun: [-0.25, 0.75, -0.6],
    sunColor: [1.05, 0.9, 0.72],
    shade: [0.8, 0.74, 0.88],
    sky: [0.84, 0.78, 0.86],
    bounce: [0.9, 0.8, 0.68],
    haze: [0.97, 0.88, 0.8],
    shafts: 0,
  },
  haze: { color: "#ecd6cc", distance: 90 },
  sky: NIGHT,
  // warm, but not so strong the cream and gold bleach to white round each chandelier
  lights: { chandelier: { color: "#ffe2a8", intensity: 1.5, radius: 8, halo: 1.0 } },
  shadowHalf: 20,
  floorAo: 0.25,
};

/** The office at 3 a.m.: navy dark, the city's glow through the glass, one strip light, the monitor's cyan. */
const OFFICE: SetRig = {
  materials: {
    floor: { pattern: "carpet", albedo: "#1c2032" },
    wall: { pattern: "plaster", albedo: "#1e2440", albedo2: "#181d34" },
    city: { pattern: "plain", albedo: "#ffffff", glow: 0.9, noShadow: true },
    frame: { pattern: "metal", albedo: "#232c55" },
    ceiling: { pattern: "plain", albedo: "#151a30" },
    strip: { pattern: "glow", albedo: "#e6efff", glow: 1.8, noShadow: true },
    "strip.off": { pattern: "plain", albedo: "#1c2444" },
    desk: { pattern: "plain", albedo: "#0e1122", gloss: 0.35 },
    monitor: { pattern: "plain", albedo: "#151a33", gloss: 0.4, line: { as: "rod", r: 0.02 } },
    screen: { pattern: "plain", albedo: "#ffffff", glow: 1.15, noShadow: true },
    "can.red": { pattern: "plain", albedo: "#e8483f", gloss: 0.6 },
    "can.green": { pattern: "plain", albedo: "#35d07f", gloss: 0.6 },
    clock: { pattern: "plain", albedo: "#12172e", line: { as: "rod", r: 0.006 } },
    "clock.face": { pattern: "plain", albedo: "#ffffff", glow: 1.3, noShadow: true },
  },
  light: {
    sun: [0.1, 0.25, 1],
    sunColor: [0.28, 0.36, 0.6],
    shade: [0.7, 0.75, 1.0],
    sky: [0.14, 0.17, 0.3],
    bounce: [0.08, 0.1, 0.18],
    haze: [0.1, 0.13, 0.25],
    shafts: 0,
  },
  haze: { color: "#0e1430", distance: 40 },
  sky: NIGHT,
  lights: {
    strip: { color: "#cfe0ff", intensity: 2.0, radius: 4.5, halo: 0.6 },
    monitor: { color: "#7fd8ff", intensity: 1.8, radius: 2.4, halo: 0 },
  },
  shadowHalf: 14,
  floorAo: 0.35,
};

/** The classroom in the afternoon: cream walls, honey boards, the sun laid across them through the windows. */
const CLASSROOM: SetRig = {
  materials: {
    floor: { pattern: "planks", albedo: "#c9a877", albedo2: "#8a6a48", turn: true },
    wall: { pattern: "plaster", albedo: "#f3e9d6", albedo2: "#e8dcc6", weather: 0.03 },
    ceiling: { pattern: "plaster", albedo: "#f8f2e6", albedo2: "#ece2d0", weather: 0.03 },
    glass: { pattern: "plain", albedo: "#ffffff", glow: 0.92, noShadow: true },
    frame: { pattern: "timber", albedo: "#7a5c40" },
    panel: { pattern: "planks", albedo: "#b98f5e", albedo2: "#8a6a48", turn: true, scale: 0.5 },
    "board.frame": { pattern: "timber", albedo: "#8a6a48" },
    board: { pattern: "plain", albedo: "#2f4a40" },
    "desk.top": { pattern: "timber", albedo: "#e2c08a" },
    "desk.metal": { pattern: "metal", albedo: "#5c4a40", line: { as: "rod", r: 0.012 } },
    chair: { pattern: "timber", albedo: "#b98f5e" },
  },
  light: {
    sun: [0.45, 0.55, 1],
    sunColor: [1.25, 1.08, 0.85],
    shade: [0.95, 0.9, 0.88],
    sky: [1.0, 0.98, 0.95],
    bounce: [1.0, 0.92, 0.8],
    haze: [0.96, 0.93, 0.86],
    // the sun is laid on the floor and the desks; lit air would hang the windows' bars across the ceiling
    shafts: 0,
  },
  haze: { color: "#f3e9d6", distance: 90 },
  sky: SPRING,
  lights: {},
  shadowHalf: 14,
  floorAo: 0.3,
};

/** The academy courtyard on a spring day: pale paving, cream walls and maroon trim, a gold bell, pink blossom. */
const COURTYARD: SetRig = {
  materials: {
    ground: { pattern: "flags", albedo: "#dccfb8", albedo2: "#b8aa92", scale: 0.9 },
    path: { pattern: "flags", albedo: "#efe6d4", albedo2: "#cfc2a8", scale: 0.6 },
    school: { pattern: "plaster", albedo: "#eadcc4", albedo2: "#dccab0", weather: 0.03 },
    "school.trim": { pattern: "plain", albedo: "#8a5560" },
    "school.roof": { pattern: "roof", albedo: "#7a4652", albedo2: "#4a2a32" },
    "school.window": { pattern: "window", albedo: "#5f7f9c", albedo2: "#7a5c50", unit: true },
    tower: { pattern: "plaster", albedo: "#f1e5d0", albedo2: "#e2d2b8", weather: 0.03 },
    belfry: { pattern: "plain", albedo: "#3a2c44" },
    "tower.trim": { pattern: "plain", albedo: "#8a5560" },
    "tower.roof": { pattern: "roof", albedo: "#7a4652", albedo2: "#4a2a32" },
    finial: { pattern: "gold", albedo: "#e2b84a" },
    "bell.yoke": { pattern: "timber", albedo: "#4a3424" },
    bell: { pattern: "gold", albedo: "#e9bd4c", gloss: 0.8 },
    clock: { pattern: "plain", albedo: "#ffffff" },
    "tower.door": { pattern: "planks", albedo: "#6a4c54", albedo2: "#3a2a30", turn: true },
    trunk: { pattern: "bark", albedo: "#6a4c54" },
    blossom: { pattern: "foliage", albedo: "#f4a2bc", albedo2: "#c4708e", smooth: true },
  },
  // the sun low enough across the court that the tower and the trees throw shadows on the paving, the shade blue
  light: {
    sun: [0.6, 0.7, -0.4],
    sunColor: [1.05, 1.0, 0.92],
    shade: [0.62, 0.68, 0.95],
    sky: [0.85, 0.9, 1.0],
    bounce: [0.85, 0.8, 0.72],
    haze: [0.86, 0.92, 0.98],
    shafts: 0,
  },
  haze: { color: "#d8e8f6", distance: 900 },
  // a deeper blue overhead than the rooms' windows show, so the open court has its sky
  sky: { ...SPRING, zenith: "#5ea4e4" },
  lights: {},
  shadowHalf: 44,
  floorAo: 0.2,
};

/** The nave's stone, glass and cloth, shared by the cathedral, the funeral and the coffin. */
const NAVE: SetRig["materials"] = {
  floor: { pattern: "checker", albedo: "#fbeedd", albedo2: "#ecccc4", scale: 0.9, gloss: 0.35 },
  runner: { pattern: "carpet", albedo: "#4a6cc8" },
  "runner.edge": { pattern: "gold", albedo: "#f0c860" },
  column: { pattern: "marble", albedo: "#fbf4ea", albedo2: "#ddd0e0" },
  "column.base": { pattern: "marble", albedo: "#f6eee4", albedo2: "#ddd0e0" },
  arcade: { pattern: "plaster", albedo: "#ece2ea", albedo2: "#ddd0e0" },
  "arcade.soffit": { pattern: "plaster", albedo: "#d8cce0", albedo2: "#cabcd6" },
  aisle: { pattern: "plaster", albedo: "#b3a4d2", albedo2: "#9a8cc4" },
  "aisle.ceiling": { pattern: "plaster", albedo: "#9a8cc4", albedo2: "#8c7eb8" },
  "aisle.recess": { pattern: "plaster", albedo: "#7468ac", albedo2: "#6a5ea0" },
  vault: { pattern: "plaster", albedo: "#e6dcea", albedo2: "#d4c8dc" },
  rib: { pattern: "plaster", albedo: "#fbf4ea", line: { as: "rod", r: 0.07 } },
  apse: { pattern: "plaster", albedo: "#ece2ea", albedo2: "#ddd0e0" },
  "apse.reveal": { pattern: "plaster", albedo: "#e4d8e4" },
  glass: { pattern: "plain", albedo: "#ffffff", glow: 1.25, noShadow: true },
  "apse.trim": { pattern: "marble", albedo: "#fdf7ee", line: { as: "rod", r: 0.06 } },
  banner: { pattern: "cloth", albedo: "#3f62c4" },
  "banner.gold": { pattern: "gold", albedo: "#f0c860", line: { as: "rod", r: 0.015 } },
  "candle.stand": { pattern: "gold", albedo: "#c9a04a", line: { as: "rod", r: 0.012 } },
  candle: { pattern: "plain", albedo: "#fffaf0" },
  "candle.flame": { pattern: "glow", albedo: "#ffb44a", glow: 2.2, noShadow: true },
};

const MOURNING: SetRig["materials"] = {
  ...NAVE,
  runner: { pattern: "carpet", albedo: "#33254f" },
  "runner.edge": { pattern: "plain", albedo: "#cfc6ea" },
  "banner.mourning": { pattern: "cloth", albedo: "#231a3c" },
  "banner.mourning.edge": { pattern: "plain", albedo: "#cfc6ea", line: { as: "rod", r: 0.012 } },
  "banner.lily": { pattern: "plain", albedo: "#ffffff" },
  bier: {
    dark: { pattern: "cloth", albedo: "#241c40" },
    default: { pattern: "cloth", albedo: "#2e2450" },
  },
  "bier.trim": { pattern: "gold", albedo: "#c9a04a", line: { as: "rod", r: 0.012 } },
  casket: { pattern: "timber", albedo: "#6a2028", gloss: 0.7 },
  "casket.lid": { pattern: "timber", albedo: "#5a1a22", gloss: 0.6 },
  "casket.gold": { pattern: "gold", albedo: "#d8b050", gloss: 0.9, line: { as: "rod", r: 0.014 } },
  lily: { pattern: "plain", albedo: "#f8f6ff" },
  "lily.leaf": { pattern: "plain", albedo: "#4a7a4a" },
  "lily.heart": { pattern: "plain", albedo: "#e0b84a" },
};

const NAVE_SKY: Sky = { ...SPRING, sunDir: [0.2, 0.6, 1] };

/** The cathedral in daylight: pale stone, lavender shade, the window's light down the nave. */
const CATHEDRAL: SetRig = {
  materials: NAVE,
  light: {
    sun: [0.2, 0.6, 1],
    sunColor: [1.25, 1.12, 0.9],
    // the shade a step deeper and the air thinner, so the aisles and the banners keep a dark under the lavender
    shade: [0.64, 0.6, 0.86],
    sky: [0.9, 0.86, 1.0],
    bounce: [0.95, 0.85, 0.8],
    haze: [0.9, 0.86, 0.95],
    // no lit air in the nave: the lilac veil it laid over the walls read as fog, not a painting
    shafts: 0,
  },
  haze: { color: "#e8dcec", distance: 0 },
  sky: NAVE_SKY,
  lights: {
    candle: { color: "#ffc878", intensity: 0.8, radius: 1.6, halo: 0.2 },
    window: { color: "#fff2d8", intensity: 1.0, radius: 8, halo: 0 },
  },
  shadowHalf: 22,
  floorAo: 0.25,
};

/** The funeral: the same nave on a grey day, the colour a step down, mourning cloth, the casket. */
const FUNERAL: SetRig = {
  ...CATHEDRAL,
  materials: MOURNING,
  light: {
    sun: [0.2, 0.6, 1],
    sunColor: [0.85, 0.82, 0.9],
    shade: [0.62, 0.58, 0.8],
    sky: [0.7, 0.66, 0.85],
    bounce: [0.7, 0.62, 0.7],
    haze: [0.78, 0.74, 0.86],
    shafts: 0.03,
  },
  haze: { color: "#c8bcd8", distance: 55 },
};

/**
 * The great doors as a church's west doors on the funeral's grey day (doors:church), seen from inside: the nave's
 * pale stone and checkered floor dim on this side, dark oak leaves, the churchyard's daylight beyond coming in
 * through the doorway and lying on the floor.
 */
const DOORS_CHURCH: SetRig = {
  materials: {
    ground: { pattern: "checker", albedo: "#fbeedd", albedo2: "#ecccc4", scale: 0.9, gloss: 0.35 },
    step: { pattern: "marble", albedo: "#f1e8e4", albedo2: "#d8cede" },
    wall: { pattern: "ashlar", albedo: "#e6dce6", albedo2: "#cdc2d8" },
    vault: { pattern: "plaster", albedo: "#e6dcea", albedo2: "#d4c8dc" },
    arch: {
      light: { pattern: "plain", albedo: "#f6f0f2", smooth: 40, even: true, noLayer: true },
      default: { pattern: "plain", albedo: "#e2d8e6", smooth: 40, even: true, noLayer: true },
    },
    "arch.reveal": {
      light: { pattern: "plain", albedo: "#dcd2e2", smooth: 30, even: true, noLayer: true },
      default: { pattern: "plain", albedo: "#cbbfd6", smooth: 30, even: true, noLayer: true },
    },
    "arch.gold": { pattern: "gold", albedo: "#c9a04a", gloss: 0.8, line: { as: "rod", r: 0.03 } },
    door: {
      mid: { pattern: "planks", albedo: "#5e3424", albedo2: "#26120c", turn: true, scale: 0.7 },
      default: { pattern: "timber", albedo: "#3a1a12" },
    },
    "door.gold": { pattern: "metal", albedo: "#3a3640", gloss: 0.5 },
    // the churchyard in daylight
    yard: { pattern: "grass", albedo: "#9cb88a", albedo2: "#6e8e62" },
    path: { pattern: "flags", albedo: "#e2dcd4", albedo2: "#b8b0a8", scale: 0.6 },
    "yard.wall": { pattern: "ashlar", albedo: "#d4ccd0", albedo2: "#a8a0a8", scale: 0.5 },
    yew: { pattern: "foliage", albedo: "#3a5640", albedo2: "#1e3026", smooth: true },
    "yew.trunk": { pattern: "bark", albedo: "#6a4a3e", albedo2: "#3a2620" },
    // the headstones' grey weathered limestone, the edges a step paler where the light catches them
    headstone: { pattern: "plaster", albedo: "#c4bec4", albedo2: "#9c96a4", weather: 0.35 },
    "headstone.edge": { pattern: "plain", albedo: "#d6d0d4" },
    // the lych gate: old oak gone silver-brown, a roof of dark slates
    lych: { pattern: "timber", albedo: "#7a5c48", albedo2: "#4a3428" },
    "lych.board": { pattern: "planks", albedo: "#9a8270", albedo2: "#5a4436", turn: true, scale: 0.5 },
    "lych.barge": { pattern: "timber", albedo: "#c0aa94" },
    "lych.gate": { pattern: "planks", albedo: "#7a5c48", albedo2: "#3a2820", turn: true, scale: 0.6 },
    "lych.roof": { pattern: "roof", albedo: "#5e5662", albedo2: "#2e2a34" },
  },
  light: {
    // the key is the day outside, coming in through the doorway toward the lens
    sun: [0.15, 0.45, 1],
    sunColor: [1.25, 1.24, 1.3],
    shade: [0.62, 0.58, 0.8],
    sky: [0.62, 0.6, 0.78],
    bounce: [0.62, 0.56, 0.66],
    haze: [0.86, 0.84, 0.92],
    shafts: 0,
  },
  haze: { color: "#d8d0e4", distance: 90 },
  sky: { ...NAVE_SKY, sunDir: [0.15, 0.45, 1] },
  lights: {
    doorway: { color: "#eef0ff", intensity: 1.0, radius: 6 },
  },
  shadowHalf: 30,
  floorAo: 0.25,
};

/**
 * The doors as an office tower's glass sliding doors at night (doors:lobby, t2-cleaner's midnight), seen from inside
 * the lobby: a warm lit room of pale stone, a polished floor that gives back the downlights, the desk and the glass,
 * and through the glass the cold blue street. The room's light is its downlights (baked, each a pool on the floor)
 * over a key from the ceiling; the street has only its own lamps and the canopy's.
 */
const DOORS_LOBBY: SetRig = {
  materials: {
    "lobby.floor": { pattern: "checker", albedo: "#d2bea2", albedo2: "#c6b194", scale: 1.4, gloss: 0.5, polish: 0.2 },
    "lobby.wall": { pattern: "ashlar", albedo: "#dccab2", albedo2: "#bba584", scale: 2.4 },
    "lobby.ceiling": { pattern: "plaster", albedo: "#d8ccbc", albedo2: "#ccbfae", weather: 0 },
    "lobby.skirting": { pattern: "plain", albedo: "#4a4238" },
    "lobby.onyx": { pattern: "marble", albedo: "#ffd9a8", albedo2: "#e8a868", glow: 0.85, noShadow: true },
    "lobby.downlight": { pattern: "glow", albedo: "#fff3dc", glow: 1.6, noShadow: true },
    // dark bronze frames: a sheen, not a mirror of every lamp in the room
    "lobby.mullion": { pattern: "plain", albedo: "#4a4036", gloss: 0.25 },
    "lobby.door": { pattern: "plain", albedo: "#4a4036", gloss: 0.25 },
    "lobby.handle": { pattern: "metal", albedo: "#d6d8dc", gloss: 0.9 },
    "lobby.housing": { pattern: "plain", albedo: "#544a40", gloss: 0.25 },
    "lobby.sensor": { pattern: "glow", albedo: "#6cffa8", glow: 1.4, noShadow: true },
    "lobby.threshold": { pattern: "metal", albedo: "#b8bcc4", gloss: 0.7 },
    // glass is not drawn: what is behind it shows, and two glints a pane say it is there
    "lobby.sheen": { pattern: "plain", albedo: "#cfdcff", glow: 0.22, noShadow: true, edge: 0, noMirror: true },
    "lobby.desk": { pattern: "timber", albedo: "#6a4430", albedo2: "#40261a" },
    "lobby.desk.plinth": { pattern: "plain", albedo: "#1e1612" },
    "lobby.desk.top": { pattern: "marble", albedo: "#f4ece2", albedo2: "#dccfc2", gloss: 0.5 },
    "lobby.desk.glow": { pattern: "glow", albedo: "#ffd59a", glow: 1.3, noShadow: true, edge: 0 },
    "lobby.desk.screen": { pattern: "plain", albedo: "#26282e" },
    "lobby.lamp": { pattern: "glow", albedo: "#ffd49a", glow: 1.15, noShadow: true },
    "lobby.lamp.stem": { pattern: "gold", albedo: "#c9a04a", gloss: 0.8, line: { as: "rod", r: 0.012 } },
    "lobby.pot": { pattern: "plain", albedo: "#34363c", gloss: 0.3 },
    "lobby.plant": { pattern: "foliage", albedo: "#4e7c50", albedo2: "#264430", smooth: true },
    "lobby.canopy": { pattern: "plain", albedo: "#2c3038" },
    "lobby.canopy.light": { pattern: "glow", albedo: "#fff0d4", glow: 1.6, noShadow: true },
    // the street at night, cold and dark beside the room
    "street.pave": { pattern: "flags", albedo: "#3c4152", albedo2: "#262a38", scale: 0.8 },
    "street.kerb": { pattern: "concrete", albedo: "#5a5f70", albedo2: "#3a3e4c" },
    "street.road": { pattern: "asphalt", albedo: "#22252f" },
    "street.tower": { pattern: "concrete", albedo: "#2a3048", albedo2: "#1e2238" },
    "street.window.lit": { pattern: "window", albedo: "#ffd59a", albedo2: "#1e2238", glow: 0.9, unit: true, noShadow: true },
    "street.window.dark": { pattern: "window", albedo: "#2c3656", albedo2: "#1a1f30", unit: true },
    "street.pole": { pattern: "metal", albedo: "#2e323c", line: { as: "rod", r: 0.06 } },
    "street.lamp": { pattern: "glow", albedo: "#eef4ff", glow: 1.8, noShadow: true },
  },
  light: {
    // the key is the lobby's ceiling, from over the lens; the downlights lay their pools over it
    sun: [0.15, 1, -0.35],
    sunColor: [0.5, 0.47, 0.42],
    shade: [0.66, 0.64, 0.78],
    sky: [0.4, 0.42, 0.56],
    bounce: [0.55, 0.48, 0.42],
    haze: [0.16, 0.18, 0.3],
    shafts: 0,
  },
  haze: { color: "#1a2038", distance: 90 },
  sky: { ...NIGHT, clouds: 0.25, stars: 0.3 },
  lights: {
    downlight: { color: "#ffe6c4", intensity: 1.9, radius: 6.5, halo: 0.25 },
    // the row by the glass reaches no further than the doors' threshold (a lamp's light passes walls)
    "downlight.near": { color: "#ffe6c4", intensity: 1.9, radius: 4.2, halo: 0.25 },
    desk: { color: "#ffc880", intensity: 1.1, radius: 1.8, halo: 0.4 },
    canopy: { color: "#ffe4b8", intensity: 3.0, radius: 5, halo: 0.35 },
    // (its head is hidden by the lobby's ceiling from inside: no halo to show through it)
    street: { color: "#d4e2ff", intensity: 1.6, radius: 13, halo: 0 },
  },
  shadowHalf: 18,
  floorAo: 0.25,
};

/** The coffin up close: the nave gone dark and soft behind, the candles burning round the bier. */
const COFFIN: SetRig = {
  ...FUNERAL,
  materials: { ...MOURNING, glass: { pattern: "plain", albedo: "#ffffff", glow: 0.42, noShadow: true } },
  light: {
    sun: [0.2, 0.6, 1],
    sunColor: [0.5, 0.46, 0.62],
    shade: [0.45, 0.4, 0.62],
    sky: [0.42, 0.38, 0.58],
    bounce: [0.4, 0.32, 0.42],
    haze: [0.2, 0.15, 0.36],
    shafts: 0,
  },
  haze: { color: "#2a1e52", distance: 16 },
  lights: {
    candle: { color: "#ffc070", intensity: 1.6, radius: 3, halo: 0.6 },
    window: { color: "#d8d0f0", intensity: 0.4, radius: 6, halo: 0 },
    fill: { color: "#ffd8b0", intensity: 1.6, radius: 6, halo: 0 },
  },
};

/** The ward at night with the lights low: pale teal, the strip lights' cool white, the monitor's green. */
const WARD: SetRig = {
  materials: {
    floor: { pattern: "tiles", albedo: "#cfe0e2", albedo2: "#b8ccd2", scale: 2, gloss: 0.45 },
    wall: { pattern: "plaster", albedo: "#c4dcde", albedo2: "#b4ccd2" },
    glass: { pattern: "plain", albedo: "#ffffff", glow: 0.95, noShadow: true },
    frame: { pattern: "plain", albedo: "#f6fbfb" },
    skirting: { pattern: "plain", albedo: "#6f8fa2" },
    ceiling: { pattern: "tiles", albedo: "#dbe9ea", albedo2: "#a8c0c8", scale: 2 },
    strip: { pattern: "glow", albedo: "#f4fbff", glow: 1.6, noShadow: true },
    rail: { pattern: "metal", albedo: "#8a9aa6", line: { as: "rod", r: 0.012 } },
    curtain: {
      dark: { pattern: "cloth", albedo: "#e08c98" },
      default: { pattern: "cloth", albedo: "#f6a6b0" },
    },
    stand: { pattern: "metal", albedo: "#7f93a2", line: { as: "rod", r: 0.015 } },
    monitor: { pattern: "plain", albedo: "#e9f1f2", gloss: 0.3 },
    "monitor.screen": { pattern: "plain", albedo: "#ffffff", glow: 1.2, noShadow: true },
  },
  light: {
    sun: [0.15, 1, 0.25],
    sunColor: [0.8, 0.84, 0.88],
    shade: [0.8, 0.85, 0.94],
    sky: [0.72, 0.78, 0.84],
    bounce: [0.62, 0.66, 0.7],
    haze: [0.66, 0.78, 0.82],
    shafts: 0,
  },
  haze: { color: "#a9c6cf", distance: 60 },
  sky: NIGHT,
  lights: {
    strip: { color: "#e4f6ff", intensity: 1.3, radius: 3.6, halo: 0.4 },
    monitor: { color: "#5cf29a", intensity: 0.7, radius: 1.4, halo: 0 },
  },
  shadowHalf: 12,
  floorAo: 0.3,
};

/** Gloom: violet dark, a wet floor. */
const GLOOM: SetRig = {
  // a void: no floor to end in a line, the dark coming down from above into a violet glow below
  materials: { floor: { pattern: "plain", albedo: "#000000", skip: true } },
  light: {
    sun: [0, 0.6, 1],
    sunColor: [0.35, 0.22, 0.55],
    shade: [0.6, 0.45, 0.9],
    sky: [0.25, 0.16, 0.42],
    bounce: [0.15, 0.1, 0.25],
    haze: [0.3, 0.17, 0.5],
    shafts: 0,
  },
  haze: { color: "#2c1650", distance: 60 },
  sky: {
    zenith: "#0c0718",
    horizon: "#2c1650",
    ground: "#4a2a78",
    groundSoft: 0.45,
    curve: 0.8,
    sunDir: [0, 0.3, 1],
    sunGlow: "#000000",
    sunSize: 0,
    clouds: 0,
  },
  // the 2D gloom's long violet streaks falling slowly through it
  rain: { count: 260, len: [2, 6], width: 0.03, tilt: 0, cool: "#aa8cff", alpha: 0.4, speed: 3, splashes: 0, below: true },
  lights: {},
};

/** Black: nothing. */
const BLACK: SetRig = {
  // nothing at all: not even a floor to meet the dark in a line
  materials: { floor: { pattern: "plain", albedo: "#000000", skip: true } },
  keyOn: 0,
  light: {
    sun: [0, 1, 0],
    sunColor: [0, 0, 0],
    shade: [0.2, 0.2, 0.2],
    sky: [0.05, 0.05, 0.06],
    bounce: [0, 0, 0],
    haze: [0.03, 0.02, 0.05],
    shafts: 0,
  },
  haze: { color: "#07050d", distance: 20 },
  sky: { zenith: "#07050d", horizon: "#07050d", ground: "#07050d", sunDir: [0, 1, 0], sunGlow: "#07050d", sunSize: 0, clouds: 0 },
  lights: {},
};

export const ROOM_RIGS: Record<string, SetRig> = {
  ballroom: BALLROOM,
  office: OFFICE,
  classroom: CLASSROOM,
  courtyard: COURTYARD,
  cathedral: CATHEDRAL,
  funeral: FUNERAL,
  coffin: COFFIN,
  "doors:church": DOORS_CHURCH,
  "doors:lobby": DOORS_LOBBY,
  ward: WARD,
  gloom: GLOOM,
  black: BLACK,
};


