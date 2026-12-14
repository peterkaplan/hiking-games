import { type Build, FEMALE, MALE } from "../engine/rig";
import type { ExprSpec } from "../engine/vocab";
import { lum, mixColor } from "./cel";

/** A character's own body: the house build for its sex with this one's measurements over it, and a belly. */
export type CastBuild = Build & { belly?: number };

export type Look = {
  /** an extra in a crowd: the print finish keeps their hair pale, so no extra reads as one of the leads */
  extra?: boolean;
  male: boolean;
  /** 0 is a round young face, 1 is a long mature one */
  age: number;
  skin: string;
  skinShade: string;
  skinLine: string;
  hair: string;
  hairShade: string;
  hairLight: string;
  hairLine: string;
  eye: string;
  eyeDark: string;
  eyeLight: string;
  back: "long" | "bob" | "short" | "nape" | "bun";
  bangs: "swept" | "hime" | "parted" | "messy" | "fluffy" | "wispy";
  sides: "drills" | "locks" | "none";
  outfit: "gown" | "blouse" | "uniform" | "dress" | "coat" | "plain" | "suit" | "scrubs" | "school" | "work" | "mart" | "cardigan" | "robe";
  cloth: string;
  clothShade: string;
  trim: string;
  /** caption and name-tag colour */
  accent: string;
  extras: string[];
  /** name of a hand-designed model sheet in sheets.ts, if the character has one */
  sheet?: string;
  /** name of a designed head in portrait.ts: a face, eyes and hair drawn for this character alone */
  design?: "lady" | "dowager" | "counsel";
  /** how the hair is cut, for the head drawn in the round (turnhead.ts); without one it is cut from bangs and back */
  cut?: string;
  /** the bones of this one face, over the build its sex and age give it (turnhead.ts); 1 is the build's own */
  face?: FaceShape;
  /** this character's own body, over the house build for its sex (rig.ts MALE, FEMALE): height, taper, girth */
  build?: Partial<Build> & { belly?: number };
};

/**
 * The body a look is drawn on: the house build for its sex with the look's own measurements over it. Every place
 * that poses, draws or measures a figure takes its build from here, so the king is short and broad everywhere.
 */
export const buildOf = (look: Look, _flags: readonly string[] = []): CastBuild => ({ ...(look.male ? MALE : FEMALE), ...look.build });

/**
 * One person's face, as scales on the house build: what tells two people apart with their hats off. Every field is
 * optional and 1 (or 0 for the additive ones) is the build's own.
 */
export type FaceShape = {
  /** eye height (how open the eye sits at rest) */
  eyeH?: number;
  /** eye width */
  eyeW?: number;
  /** iris size inside the eye */
  iris?: number;
  /** a lid that droops at the outer corner (+) or lifts there (-), in eye units */
  slant?: number;
  /** brow thickness */
  brow?: number;
  /** resting brow angle added to every expression: + is a scowl at rest, - is a worried, mild face */
  browTilt?: number;
  /** brow height: + sits higher on the forehead */
  browUp?: number;
  /** nose length (and its jut) */
  nose?: number;
  /** jaw width below the cheekbones */
  jaw?: number;
  /** length of the face from the cheekbones to the chin */
  chin?: number;
  /** mouth width */
  mouth?: number;
  /** 0 is a smooth face, 0.5 lines beside the nose, 1 lines at the eyes and under them as well */
  lines?: number;
};

const BASE: Record<string, Look> = {
  villainess: {
    male: false,
    age: 0.55,
    skin: "#fbeee6",
    skinShade: "#ecccc2",
    skinLine: "#8a5648",
    hair: "#ded8ea",
    hairShade: "#b3a9cc",
    hairLight: "#ffffff",
    hairLine: "#5a4f72",
    eye: "#b8334f",
    eyeDark: "#4d1424",
    eyeLight: "#e79aa4",
    back: "long",
    bangs: "swept",
    sides: "drills",
    outfit: "gown",
    cloth: "#8a2c40",
    clothShade: "#5a1a2a",
    trim: "#d9bd7a",
    accent: "#ff4d7d",
    extras: ["choker", "tiara"],
    sheet: "villainess",
  },
  officelady: {
    male: false,
    age: 0.35,
    skin: "#faeadf",
    skinShade: "#eaccbc",
    skinLine: "#8a5648",
    hair: "#5a443a",
    hairShade: "#3c2c26",
    hairLight: "#8f7868",
    hairLine: "#20140f",
    eye: "#8a5a32",
    eyeDark: "#3d2413",
    eyeLight: "#d7a66c",
    back: "bun",
    bangs: "hime",
    sides: "locks",
    outfit: "blouse",
    cloth: "#f5f7fc",
    clothShade: "#cbd3e6",
    trim: "#3d6fd1",
    accent: "#7fb2ff",
    extras: ["glasses", "eyebags"],
  },
  prince: {
    male: true,
    age: 0.7,
    skin: "#fbebe0",
    skinShade: "#eaccbc",
    skinLine: "#8a5648",
    hair: "#e6cf8e",
    hairShade: "#c4a25c",
    hairLight: "#fbf3d2",
    hairLine: "#6e5630",
    eye: "#4a78b4",
    eyeDark: "#1e3558",
    eyeLight: "#a9c8e2",
    back: "short",
    bangs: "parted",
    sides: "none",
    outfit: "uniform",
    cloth: "#fbfbff",
    clothShade: "#d3d8ee",
    trim: "#d2b46c",
    accent: "#ffd24d",
    extras: ["crown"],
    sheet: "prince",
  },
  heroine: {
    male: false,
    age: 0.0,
    skin: "#fcefe8",
    skinShade: "#eecfc8",
    skinLine: "#74484c",
    hair: "#eab4c4",
    hairShade: "#d290a6",
    hairLight: "#fbe6ec",
    hairLine: "#7e4a5e",
    eye: "#4e9c84",
    eyeDark: "#1e4a40",
    eyeLight: "#b4dccc",
    back: "bob",
    bangs: "fluffy",
    sides: "locks",
    outfit: "dress",
    cloth: "#fff5f9",
    clothShade: "#f0d0d8",
    trim: "#d98aa2",
    accent: "#ff9ec4",
    extras: ["bow"],
    sheet: "heroine",
  },
  duke: {
    male: true,
    age: 1.0,
    skin: "#f8e9df",
    skinShade: "#e6cbbd",
    skinLine: "#644640",
    hair: "#2e2b36",
    hairShade: "#1c1a22",
    hairLight: "#6a6880",
    hairLine: "#07060c",
    eye: "#6aa6c4",
    eyeDark: "#1e3e58",
    eyeLight: "#c8e0ea",
    back: "nape",
    bangs: "messy",
    sides: "none",
    outfit: "coat",
    cloth: "#2a2834",
    clothShade: "#17161e",
    trim: "#c2cce2",
    accent: "#8fd6ff",
    extras: ["fur"],
    sheet: "duke",
  },
  // the Holy Maiden: pale gold hair, white and gold vestment
  saintess: {
    male: false,
    age: 0.3,
    skin: "#fdf1e8",
    skinShade: "#efd2c4",
    skinLine: "#8a5648",
    hair: "#f3e3b4",
    hairShade: "#d8bf82",
    hairLight: "#fffbe8",
    hairLine: "#7a6230",
    eye: "#3f9c8a",
    eyeDark: "#134a40",
    eyeLight: "#a8e6d6",
    back: "long",
    bangs: "fluffy",
    sides: "locks",
    outfit: "dress",
    cloth: "#fbf7ee",
    clothShade: "#ddd3c0",
    trim: "#d6ac4a",
    accent: "#e0a92e",
    extras: ["tiara"],
    sheet: "heroine",
  },
  // who she was: a night nurse in scrubs
  nurse: {
    male: false,
    age: 0.35,
    skin: "#faeadf",
    skinShade: "#eaccbc",
    skinLine: "#8a5648",
    hair: "#4a3a34",
    hairShade: "#2e2420",
    hairLight: "#8a7468",
    hairLine: "#1c1410",
    eye: "#6a5140",
    eyeDark: "#2a1c14",
    eyeLight: "#b89a80",
    back: "bun",
    bangs: "wispy",
    sides: "none",
    outfit: "scrubs",
    cloth: "#9fd0d6",
    clothShade: "#74aab2",
    trim: "#e9f6f7",
    accent: "#4fb3c0",
    extras: ["eyebags"],
  },
  // the High Priest: silver hair, white robe heavy with gold
  priest: {
    male: true,
    age: 1,
    skin: "#f6e6da",
    skinShade: "#e2c6b6",
    skinLine: "#7a5246",
    hair: "#e4e6ee",
    hairShade: "#b6bacb",
    hairLight: "#ffffff",
    hairLine: "#5c6078",
    eye: "#8a78c8",
    eyeDark: "#32285e",
    eyeLight: "#cfc4f2",
    back: "long",
    bangs: "parted",
    sides: "none",
    outfit: "coat",
    cloth: "#f4efe2",
    clothShade: "#cfc6b0",
    trim: "#c99a2e",
    accent: "#b98ad8",
    extras: [],
    sheet: "duke",
  },
  // the captain of the prince's guard: dark red hair, navy uniform
  knight: {
    male: true,
    age: 0.85,
    skin: "#f4dfcf",
    skinShade: "#dcbca6",
    skinLine: "#74483a",
    hair: "#7a2e2a",
    hairShade: "#52181a",
    hairLight: "#b8605a",
    hairLine: "#2c0c0e",
    eye: "#c9a24a",
    eyeDark: "#5a4214",
    eyeLight: "#f0d898",
    back: "short",
    bangs: "messy",
    sides: "none",
    outfit: "uniform",
    cloth: "#2a3558",
    clothShade: "#18203a",
    trim: "#c9ccd6",
    accent: "#d8605a",
    extras: [],
    sheet: "prince",
  },
  extra: {
    male: false,
    age: 0.4,
    skin: "#fbe6dc",
    skinShade: "#eec6b8",
    skinLine: "#8a5648",
    hair: "#8a6f5c",
    hairShade: "#5f4a3c",
    hairLight: "#c3a892",
    hairLine: "#3a2b22",
    eye: "#6a7fb0",
    eyeDark: "#2c3757",
    eyeLight: "#c2d0f0",
    back: "bob",
    bangs: "hime",
    sides: "none",
    outfit: "plain",
    cloth: "#7d86a8",
    clothShade: "#555d7c",
    trim: "#d8dcec",
    accent: "#d8dcec",
    extras: [],
  },
};

const derive = (from: string, over: Partial<Look>): Look => ({ ...(BASE[from] as Look), ...over });

/** Hair, as [base, shade, light, line]. */
const hair = (h: [string, string, string, string]): Partial<Look> => ({ hair: h[0], hairShade: h[1], hairLight: h[2], hairLine: h[3] });
const eyes = (e: [string, string, string]): Partial<Look> => ({ eye: e[0], eyeDark: e[1], eyeLight: e[2] });

// black hair is a blue-black with a lit tone, so it reads as hair and not a hole at a phone's size
const BLACK: [string, string, string, string] = ["#3a3e54", "#252838", "#8088a8", "#191a28"];
const BROWN: [string, string, string, string] = ["#5a4038", "#3a2822", "#94786a", "#20120e"];
const CHESTNUT: [string, string, string, string] = ["#a0603e", "#74401f", "#d59a72", "#40200e"];
const SILVER: [string, string, string, string] = ["#c9ccd8", "#9a9eb2", "#f4f5fa", "#4c5068"];
const BLONDE: [string, string, string, string] = ["#f0d890", "#cfae5a", "#fdf5d0", "#72582a"];
const ROSE: [string, string, string, string] = ["#e89ab4", "#c06e8e", "#fbdbe6", "#743a52"];
const BROWN_EYES: [string, string, string] = ["#8a5a32", "#3d2413", "#d7a66c"];
const GREY_EYES: [string, string, string] = ["#7a8aa6", "#2c3850", "#c4d0e4"];
const RED_EYES: [string, string, string] = ["#b8334f", "#4d1424", "#e79aa4"];
const GOLD_EYES: [string, string, string] = ["#c9a24a", "#5a4214", "#f0d898"];

/**
 * Builds of the Repair cast (over rig.ts MALE and FEMALE): each lead stands apart by height and taper before a
 * face is seen. Kaito sloped and lean; Takeru the widest shoulders in the room on a narrow waist; the King short and
 * round; the noble tall and thin; a guard a broad block; the servant short and square.
 */
const KAITO_BUILD = { shoulderY: 1.78, shoulderW: 1.95, waistW: 1.24, hipW: 1.32 };
const HERO_BUILD = { shoulderW: 2.08, waistY: 5.45, waistW: 1.12, hipY: 6.6, hipW: 1.24, floorY: 15.9, armW: 0.7 };

/**
 * The modern-day and extra fantasy cast: each is one of the hand-designed
 * model sheets recoloured and redressed, so a new episode can cast without
 * new drawing.
 */
const CAST: Record<string, Look> = {
  ...BASE,
  // the lady: narrow shoulders, a small waist
  // (colour key) a violet gown trimmed in gold: no red, which is the King's
  // the violet gown, and amethyst for her eyes and jewels: saturated red is kept for the King and Kaito's tie; her silver
  // hair cooler and a step darker than the Goddess's pearl, so the two white-haired women are told apart by hue
  villainess: {
    ...(BASE.villainess as Look),
    hair: "#c9c6e2",
    hairShade: "#9893c0",
    hairLight: "#f4f2ff",
    hairLine: "#4a4470",
    eye: "#8a4ab8",
    eyeDark: "#3a1a5a",
    eyeLight: "#d0a8f0",
    accent: "#b070e0",
    cloth: "#5a2a7a",
    clothShade: "#361650",
    trim: "#d9bd7a",
    build: { shoulderW: 1.22, waistW: 0.74 },
  },
  // the noble: the tallest in the room, and thin; ash hair and a bottle-green frock coat, so he never reads as Kaito,
  // with a cape and a fox-fur collar modelled (costume.ts kit:noble)
  duke: {
    ...(BASE.duke as Look),
    ...hair(["#8a7a62", "#5e5040", "#c8b898", "#2a2018"]),
    cloth: "#2f4a3a",
    clothShade: "#1c3024",
    extras: ["fur", "kit:noble"],
    build: { shoulderW: 1.8, waistW: 1.1, hipW: 1.2, floorY: 16.4 },
  },
  // a hotel night cleaner in a plain work dress and apron
  cleaner: derive("saintess", { ...hair(BROWN), ...eyes(BROWN_EYES), outfit: "plain", cloth: "#8fa3c8", clothShade: "#5f7096", trim: "#ffffff", accent: "#7fb2ff", extras: ["apron"] }),
  // a plain young wife: cream cardigan, long skirt
  wife: derive("saintess", { ...hair(CHESTNUT), ...eyes(BROWN_EYES), outfit: "plain", cloth: "#f1e6d2", clothShade: "#8a7a9c", trim: "#ffffff", accent: "#ffb26b", extras: [] }),
  // a widow in black
  widow: derive("saintess", { ...hair(BLACK), ...eyes(GREY_EYES), outfit: "dress", cloth: "#2e2a38", clothShade: "#1c1924", trim: "#9a94aa", accent: "#b9a8ff", extras: ["choker"], design: "lady", hair: "#3b3050", hairShade: "#241b36", hairLight: "#8676a8", hairLine: "#120c1c" }),
  // the other woman: loud pink, loud hair
  mistress: derive("villainess", { ...hair(ROSE), ...eyes(GOLD_EYES), cloth: "#d83a7a", clothShade: "#9c2054", trim: "#ffe08a", accent: "#ff5c9d", extras: ["choker"] }),
  // a mother-in-law who runs the family
  matriarch: derive("villainess", { ...hair(SILVER), ...eyes(GREY_EYES), age: 1, outfit: "dress", cloth: "#4a2a5e", clothShade: "#2e183c", trim: "#d9bd7a", accent: "#c08aff", extras: ["choker"], design: "dowager", sides: "none" }),
  // men in suits
  manager: derive("knight", { ...hair(BLACK), ...eyes(BROWN_EYES), outfit: "suit", cloth: "#7a2338", clothShade: "#531526", trim: "#e2b84a", accent: "#ff6b6b" }),
  ceo: derive("duke", { ...hair(BLACK), ...eyes(GREY_EYES), outfit: "suit", cloth: "#27345a", clothShade: "#18203a", trim: "#b83a4a", accent: "#8fd6ff", extras: [] }),
  butler: derive("duke", { ...hair(SILVER), ...eyes(GREY_EYES), outfit: "suit", cloth: "#24232e", clothShade: "#15141c", trim: "#8a8fa6", accent: "#d8dcec", extras: ["aged"] }),
  lawyer: derive("prince", { ...hair(BROWN), ...eyes(BROWN_EYES), outfit: "suit", cloth: "#4a5068", clothShade: "#30354a", trim: "#2a3558", accent: "#b8c4e0", back: "short", extras: ["glasses"], design: "counsel" }),
  boss: derive("knight", { ...hair(SILVER), ...eyes(BROWN_EYES), age: 1, outfit: "suit", cloth: "#3a3a46", clothShade: "#24242e", trim: "#c0392b", accent: "#ff8a5c", extras: ["aged"] }),
  // a senior doctor in a white coat
  doctor: derive("prince", { extras: [], outfit: "suit", cloth: "#f6f8fc", clothShade: "#cfd6e6", trim: "#3f9c8a", accent: "#6fd0c0" }),
  // a hospital janitor in a work shirt
  janitor: derive("duke", { ...hair(BROWN), ...eyes(GOLD_EYES), outfit: "plain", cloth: "#7f9a90", clothShade: "#4f6a62", trim: "#d8dcec", accent: "#9be0c8", extras: [] }),
  // the same man once he scrubs in
  surgeon: derive("duke", { ...hair(BROWN), ...eyes(GOLD_EYES), outfit: "scrubs", cloth: "#5fae9c", clothShade: "#3f8272", trim: "#e9f6f7", accent: "#9be0c8", extras: [] }),
  // a village girl dressed for sacrifice
  bride: derive("heroine", { ...hair(SILVER), ...eyes(RED_EYES), back: "long", cloth: "#fbf7ee", clothShade: "#ddd3c0", trim: "#c0392b", accent: "#ff7a8a", extras: [] }),
  // academy students: a navy blazer, a red ribbon or tie, grey pleats or trousers
  schoolgirl: derive("heroine", { ...hair(CHESTNUT), ...eyes(BROWN_EYES), outfit: "school", cloth: "#2c3558", clothShade: "#1b2140", trim: "#b8324a", accent: "#ff8fa8", extras: [] }),
  schoolboy: derive("prince", { ...hair(BLACK), ...eyes(GREY_EYES), age: 0.05, back: "short", outfit: "school", cloth: "#2c3558", clothShade: "#1b2140", trim: "#b8324a", accent: "#8fb8ff", extras: [] }),
  // the boy the whole year looks at: another face (the duke's sheet), messy fair hair at the nape, so at phone size he is not Jasper bleached
  heartthrob: derive("duke", { ...hair(BLONDE), ...eyes(GOLD_EYES), age: 0.05, back: "nape", bangs: "messy", outfit: "school", cloth: "#2d4a8c", clothShade: "#1c2f5e", trim: "#c9a040", accent: "#ffd27a", extras: [], build: HERO_BUILD }),
  // Look Both Ways. Apart in black and white by hair and outline: Hamada's cap and dark jacket, Kyoko's tied-back
  // black hair and mid-tone vest, One Beer's flat cap and pale cardigan, the salaryman's grey parted hair and suit,
  // the goddess's pale hair to her waist and white robe.
  // Hamada Tetsuo, 42, night truck driver: tired eyes, a night's stubble, short hair under a work cap, a navy work
  // jacket with his name on a patch, white cotton gloves
  driver: derive("duke", {
    ...hair(BLACK),
    ...eyes(BROWN_EYES),
    age: 0.9,
    skin: "#f4dcc8",
    skinShade: "#dfbca4",
    back: "short",
    bangs: "messy",
    sides: "none",
    cut: "crop",
    outfit: "work",
    cloth: "#33415f",
    clothShade: "#1f2940",
    trim: "#e9ecf4",
    accent: "#8fb8ff",
    extras: ["workcap", "stubble", "tired", "name:HAMADA"],
    // a square, heavy jaw, deep-set narrow eyes under a low thick brow, a broad nose: a face that works nights
    face: { eyeH: 0.78, eyeW: 1.05, iris: 0.82, slant: 0.12, brow: 1.45, browTilt: 0.18, browUp: -0.04, nose: 1.08, jaw: 1.12, chin: 1.02, mouth: 1.15, lines: 0.6 },
  }),
  // Tanabe Kyoko, 34, night-shift clerk at Hello Mart: hair tied back for work, the shop's vest (a stripe and a name
  // badge) over a white shirt, trousers; plain, warm, practical
  clerk: derive("officelady", {
    ...hair(BROWN),
    ...eyes(BROWN_EYES),
    age: 0.5,
    back: "bun",
    bangs: "parted",
    sides: "none",
    cut: "pony",
    outfit: "mart",
    cloth: "#3f8f6a",
    clothShade: "#2a6a4c",
    trim: "#f0a040",
    accent: "#7fe0b0",
    extras: ["name:TANABE"],
    // a long oval face, almond eyes a little down at the outer corner, level mild brows, a long straight nose, a wide mouth
    face: { eyeH: 0.82, eyeW: 1.08, iris: 0.86, slant: 0.1, brow: 1.25, browTilt: -0.12, nose: 1.15, jaw: 0.92, chin: 1.08, mouth: 1.18, lines: 0.3 },
  }),
  // "One Beer", the regular: an old man in a flat cap and a cardigan
  oldman: derive("duke", {
    ...hair(SILVER),
    ...eyes(GREY_EYES),
    age: 1,
    back: "short",
    bangs: "wispy",
    sides: "none",
    cut: "thin",
    outfit: "cardigan",
    cloth: "#b8a888",
    clothShade: "#8a7a60",
    trim: "#f4f1ea",
    accent: "#e0c890",
    extras: ["aged", "flatcap"],
    // narrow, hooded, kindly eyes, thin tufted brows lifted in the middle, a long nose, a narrow fallen jaw, every line
    face: { eyeH: 0.75, eyeW: 0.95, iris: 0.9, slant: 0.28, brow: 0.9, browTilt: -0.3, browUp: 0.05, nose: 1.2, jaw: 0.9, chin: 1.04, mouth: 0.95, lines: 1 },
  }),
  // a salaryman going home: grey suit, umbrella, phone in hand
  salaryman: derive("knight", {
    ...hair(CHESTNUT),
    ...eyes(BROWN_EYES),
    age: 0.6,
    back: "short",
    bangs: "parted",
    sides: "none",
    cut: "neat",
    outfit: "suit",
    cloth: "#6c7080",
    clothShade: "#4a4e5c",
    trim: "#a03040",
    accent: "#b8c4e0",
    extras: ["umbrella"],
    // a narrow tidy face: wide round eyes, thin high brows, a short nose, a pointed chin, a small mouth
    face: { eyeH: 1.15, eyeW: 0.95, iris: 0.95, slant: -0.06, brow: 0.75, browTilt: -0.05, browUp: 0.05, nose: 0.88, jaw: 0.86, chin: 1.06, mouth: 0.82, lines: 0.15 },
  }),
  // the goddess: pale hair to her waist, a white robe, a light round her; the biggest eyes in the cast, lifted at the
  // corners, the biggest irises, fine high brows, a small nose and a small round chin, no line on her
  goddess: derive("saintess", {
    // pearl hair with a pink cast: a different family of hue from Takeru's gold
    ...hair(["#f8ecf2", "#dcc0d2", "#ffffff", "#8a5a74"]),
    cut: "flowing",
    outfit: "robe",
    cloth: "#fbf7ee",
    clothShade: "#ddd3c0",
    trim: "#d6ac4a",
    accent: "#ffe08a",
    extras: ["glow", "halo"],
    build: { floorY: 15.2, waistY: 5.0, hipY: 6.3, waistW: 0.78 },
    face: { eyeH: 1.12, eyeW: 1.06, iris: 1.12, slant: -0.12, brow: 0.7, browTilt: -0.05, browUp: 0.04, nose: 0.85, jaw: 0.97, chin: 0.94, mouth: 0.85, lines: 0 },
  }),
  // ---- My Skill Is Only [Repair]?! (harem/plan.md). Told apart by outline first: ears, tail, horns, a crown,
  // capes of four lengths, plate on the shoulders, a belt with a hammer. The parts are extras any look can take.
  // Kaito Mizuno, 28: messy black hair, a tired office suit (the tie is the house tie: see LIMITS.md)
  kaito: derive("knight", { ...hair(BLACK), ...eyes(BROWN_EYES), age: 0.6, back: "short", bangs: "messy", sides: "none", outfit: "suit", cloth: "#4a4e5c", clothShade: "#30333e", trim: "#b8203a", accent: "#9fc0ff", extras: ["tired", "loosetie"], build: KAITO_BUILD }),
  // the same man in the other world: a plain tunic, a travelling cloak, a belt with a hammer at the hip
  adventurer: derive("knight", { ...hair(BLACK), ...eyes(BROWN_EYES), age: 0.6, back: "short", bangs: "messy", sides: "none", outfit: "plain", cloth: "#8a7458", clothShade: "#5e4c38", trim: "#e8dcc4", accent: "#9fc0ff", extras: ["cloak", "hammer", "boots", "kit:adventurer"], build: KAITO_BUILD }),
  // Takeru Kurogane, 17, the Hero: spiky light hair, plate, a red cape. The plate is a mid steel (its cloth: the kit
  // plates in it, costume.ts) so it prints in the figures' indigo, darker than Kaito's suit (style.ts styleLook maps
  // a cloth's luma ~64 to a mid tone); pale, it printed cream like skin, and he read as a shirtless boy
  takeru: derive("prince", { ...hair(["#f5c542", "#d08a1e", "#fff0b0", "#6a4010"]), ...eyes(GOLD_EYES), age: 0.1, back: "short", bangs: "messy", sides: "none", outfit: "plain", cloth: "#394050", clothShade: "#232836", trim: "#c0283a", accent: "#ffd24d", extras: ["plate", "cape", "kit:hero"], build: HERO_BUILD }),
  // the castle's servant: shorter than the cast, ash-grey hair under a cloth cap, stubble, a brown tunic; never Kaito
  servant: derive("duke", { ...hair(["#a49e94", "#6e685e", "#d6d0c6", "#2a2620"]), ...eyes(BROWN_EYES), age: 0.7, back: "short", bangs: "parted", sides: "none", outfit: "plain", extra: true, cloth: mixColor("#5e4e3a", "#808080", 0.35), clothShade: mixColor("#3e3224", "#808080", 0.35), trim: "#d8ccb0", accent: "#c8b088", extras: ["servcap", "stubble"], build: { shoulderY: 1.85, shoulderW: 1.6, waistW: 1.42, floorY: 13.9 } }),
  // a castle guard: an iron kettle helmet over chestnut hair (it prints grey, not Kaito's black), a slate livery
  // tunic, the brim's shadow over the eyes; three of them are three guards, not three Kaitos, and none a lead
  guard: derive("knight", { ...hair(CHESTNUT), ...eyes(GREY_EYES), age: 0.5, back: "short", bangs: "parted", sides: "none", outfit: "plain", extra: true, cloth: "#4a5260", clothShade: "#2e3440", trim: "#9aa2b4", accent: "#c4d0e4", extras: ["helmet"], build: { shoulderW: 2.2, waistW: 1.6, hipW: 1.55, floorY: 15.7, armW: 0.78 } }),
  // King Albrecht III: crown, grey beard, red robe under an ermine mantle
  king: derive("priest", { ...hair(["#a8a4a0", "#7a7670", "#dcd8d2", "#3a3630"]), ...eyes(GREY_EYES), age: 1, back: "short", bangs: "parted", outfit: "robe", cloth: "#9a2030", clothShade: "#661420", trim: "#e0b850", accent: "#ffd24d", extras: ["crown", "beard", "fur", "aged", "kit:king"], build: { shoulderW: 1.95, waistY: 5.4, waistW: 2.2, hipY: 6.5, hipW: 2.05, floorY: 14.2, armW: 0.76, belly: 0.7 } }),
  // Elowen, the elf archer: long straight pale hair, pointed ears, a short green cape, a quiver
  elowen: derive("saintess", { ...hair(["#eef0e0", "#c4caa8", "#ffffff", "#5a6440"]), ...eyes(["#3f9c5a", "#134a24", "#a8e6b8"]), cut: "flowing", outfit: "plain", cloth: "#4a7a44", clothShade: "#2e5a2c", trim: "#2e5a3a", accent: "#9be0a0", extras: ["elf-ears", "capelet", "quiver", "boots", "kit:ranger"] }),
  // Mimi, the beastkin: short dark hair, cat ears, a tail
  mimi: derive("heroine", { ...hair(["#4a3a4a", "#2c2030", "#8a7a90", "#100810"]), ...eyes(GOLD_EYES), back: "short", bangs: "messy", sides: "none", outfit: "plain", cloth: "#c06a3a", clothShade: "#8a4420", trim: "#f4e0c0", accent: "#ffb26b", extras: ["cat-ears", "tail", "boots", "kit:thief"] }),
  // Princess Lenore, the princess knight: a long blonde ponytail, full plate
  lenore: derive("saintess", { ...hair(BLONDE), ...eyes(["#4a78b4", "#1e3558", "#a9c8e2"]), cut: "pony", outfit: "plain", cloth: "#d8dde8", clothShade: "#9aa2b4", trim: "#2a4a9a", accent: "#7fb2ff", extras: ["plate", "cape", "kit:knight"] }),
  // Lilith, the Demon Lord: small, long black hair, horns, a cape far too big for her
  lilith: derive("heroine", { ...hair(BLACK), ...eyes(RED_EYES), age: 0, back: "long", bangs: "hime", sides: "none", outfit: "robe", cloth: "#2a2234", clothShade: "#1a1420", trim: "#b8203a", accent: "#ff5c7a", extras: ["horns", "bigcape", "small", "kit:demon"] }),
  // Miss Sarah, the guild receptionist: glasses, a bob, a blouse and waistcoat
  sarah: derive("officelady", { ...hair(CHESTNUT), ...eyes(BROWN_EYES), age: 0.3, back: "bob", bangs: "hime", sides: "none", outfit: "blouse", cloth: "#f5f7fc", clothShade: "#cbd3e6", trim: "#2a5a4a", accent: "#7fe0b0", extras: ["glasses", "kit:guild"] }),
  // Pururu the slime: no body, a blue blob with two dot eyes (drawn in character.ts from the hair colours)
  slime: derive("extra", { ...hair(["#7ac0f0", "#3a80c8", "#dff2ff", "#1a3a6a"]), extras: ["slime"] }),
  // a goblin: small and squat, bright green and bare to the waist, bald, ears like ragged leaves, small tusks, yellow
  // eyes, a big nose and a wide mouth, dark hide breeches; give it `club`. An extra, so a crowd keeps it pale
  goblin: derive("duke", {
    ...hair(["#86b84e", "#5a8a34", "#b4dc7a", "#1e3410"]),
    ...eyes(["#f0d030", "#7a5a08", "#fff4a0"]),
    age: 0.2,
    skin: "#86b84e",
    skinShade: "#5a8a34",
    skinLine: "#1e3410",
    back: "short",
    bangs: "wispy",
    sides: "none",
    cut: "bald",
    outfit: "plain",
    cloth: "#5a4230",
    clothShade: "#3a2a1c",
    trim: "#2a1c12",
    accent: "#9be05a",
    extras: ["goblin-ears", "small", "trousers", "bare", "tusks", "roundhead"],
    build: { shoulderY: 1.7, shoulderW: 1.9, waistY: 4.6, waistW: 1.7, hipY: 5.5, hipW: 1.6, floorY: 11.6, upperArm: 2.5, foreArm: 2.3, armW: 0.7, belly: 0.5 },
    face: { eyeH: 0.85, eyeW: 1.25, iris: 0.6, slant: -0.25, brow: 1.7, browTilt: 0.3, browUp: -0.08, nose: 1.5, jaw: 1.15, chin: 0.8, mouth: 1.5, lines: 0.5 },
  }),
  // one of the demon horde: drawn near black all over, horns and a ragged cape, so a rank of them is a silhouette
  demon: derive("duke", {
    ...hair(["#1a1620", "#0e0c12", "#3a3444", "#000000"]),
    ...eyes(["#e02040", "#600010", "#ff8090"]),
    skin: "#3a3440",
    skinShade: "#241f2a",
    skinLine: "#000000",
    back: "short",
    bangs: "messy",
    outfit: "plain",
    cloth: "#201c26",
    clothShade: "#121016",
    trim: "#2a2430",
    accent: "#e02040",
    extras: ["horns", "bigcape", "trousers"],
  }),
  // ---- chapter 2 (harem/ch02-story.md)
  // the big man at the guild's nearest table: bigger than anyone in the hall, broad as a door, a full beard, a tankard
  // in his fist; brown hair, not Kaito's black, and a leather-brown tunic. An extra, so a crowd keeps him pale
  bigman: derive("knight", {
    ...hair(["#6a4a36", "#46301f", "#a0806a", "#20140c"]),
    ...eyes(BROWN_EYES),
    age: 0.85,
    skin: "#f2d6bf",
    skinShade: "#d9b096",
    back: "short",
    bangs: "messy",
    sides: "none",
    outfit: "plain",
    extra: true,
    cloth: "#7a5a3e",
    clothShade: "#4e3824",
    trim: "#d8c8a8",
    accent: "#ffb26b",
    extras: ["beard", "fullbeard", "trousers", "boots"],
    build: { shoulderY: 1.9, shoulderW: 2.7, waistY: 6.0, waistW: 2.15, hipY: 7.0, hipW: 2.0, floorY: 16.8, upperArm: 2.8, foreArm: 2.5, armW: 0.98, belly: 0.45 },
    // a broad heavy face: small deep eyes under a thick low brow, a big nose, a wide jaw
    face: { eyeH: 0.8, eyeW: 0.95, iris: 0.85, slant: 0.05, brow: 1.6, browTilt: 0.1, browUp: -0.05, nose: 1.15, jaw: 1.18, chin: 1.0, mouth: 1.15, lines: 0.5 },
  }),
  // an ogre: half as big again as a man and twice as broad, brick red and bare to the waist, bald, two bone horns and
  // tusks, tiger-yellow hide breeches; give it `club-big`
  ogre: derive("knight", {
    ...hair(["#ece6da", "#b4ac9c", "#ffffff", "#4a3020"]),
    ...eyes(["#f4d020", "#6a4a08", "#fff0a0"]),
    age: 0.85,
    skin: "#c8553c",
    skinShade: "#963426",
    skinLine: "#3a0e08",
    back: "short",
    bangs: "messy",
    sides: "none",
    outfit: "plain",
    extra: true,
    cloth: "#d8a030",
    clothShade: "#9a6a18",
    trim: "#2a2018",
    accent: "#ff7a4a",
    cut: "bald",
    extras: ["ogre-horns", "elf-ears", "tusks", "trousers", "bare", "huge", "roundhead"],
    build: { shoulderY: 1.9, shoulderW: 3.5, waistY: 6.0, waistW: 2.9, hipY: 7.0, hipW: 2.5, floorY: 15.6, upperArm: 3.1, foreArm: 2.8, armW: 1.35, belly: 0.75 },
    face: { eyeH: 0.7, eyeW: 0.9, iris: 0.7, slant: -0.2, brow: 2.0, browTilt: 0.35, browUp: -0.1, nose: 1.35, jaw: 1.3, chin: 1.05, mouth: 1.4, lines: 0.6 },
  }),
  // ---- the hunters of episode 4's opening: three strangers, told apart by size, colour and outline
  // a rookie slime hunter: a short girl, carrot-red hair in a bob with a big bow, a leaf-green ranger's vest
  rookie: derive("heroine", {
    ...hair(["#f07a2a", "#b84e14", "#ffc890", "#5a2408"]),
    ...eyes(["#3fa860", "#14502a", "#a8e6b8"]),
    age: 0,
    back: "bob",
    bangs: "fluffy",
    sides: "none",
    outfit: "plain",
    cloth: "#6aa84a",
    clothShade: "#447a2e",
    trim: "#f4e6b0",
    accent: "#b8f07a",
    extras: ["bow", "short", "boots", "kit:ranger"],
    face: { eyeH: 1.15, eyeW: 1.08, iris: 1.1, slant: -0.06, brow: 0.8, browTilt: -0.1, nose: 0.82, jaw: 0.95, chin: 0.9, mouth: 0.95, lines: 0 },
  }),
  // a goblin hunter, a professional: a tall dark-skinned woman, white hair to the waist, a midnight thief's jacket
  huntress: derive("saintess", {
    ...hair(["#f2f2f6", "#b8bccc", "#ffffff", "#4a4e60"]),
    ...eyes(["#e04848", "#6a1010", "#ffb0a0"]),
    age: 0.7,
    skin: "#b07a52",
    skinShade: "#825436",
    skinLine: "#3a2010",
    cut: "flowing",
    outfit: "plain",
    cloth: "#2a3350",
    clothShade: "#181e34",
    trim: "#e04848",
    accent: "#ff8a7a",
    extras: ["boots", "kit:thief"],
    build: { floorY: 15.6 },
    face: { eyeH: 0.8, eyeW: 1.1, iris: 0.85, slant: -0.18, brow: 1.2, browTilt: 0.2, nose: 1.08, jaw: 0.95, chin: 1.04, mouth: 1.05, lines: 0.1 },
  }),
  // an ogre slayer, S rank: a huge old man, a silver mane and a full silver beard, black plate, a purple cape
  slayer: derive("knight", {
    ...hair(["#d4d8e0", "#9aa0ae", "#ffffff", "#3a3e4a"]),
    ...eyes(GREY_EYES),
    age: 1,
    skin: "#e6c4a4",
    skinShade: "#c49a7a",
    back: "short",
    bangs: "swept",
    sides: "none",
    outfit: "plain",
    cloth: "#26262e",
    clothShade: "#14141a",
    trim: "#7a3ab0",
    accent: "#c89aff",
    extras: ["plate", "cape", "beard", "fullbeard", "aged", "kit:knight"],
    build: { shoulderY: 1.9, shoulderW: 2.8, waistY: 6.0, waistW: 2.1, hipY: 7.0, hipW: 2.0, floorY: 16.8, upperArm: 2.8, foreArm: 2.5, armW: 1.0, belly: 0.3 },
    face: { eyeH: 0.72, eyeW: 0.95, iris: 0.85, slant: 0.1, brow: 1.7, browTilt: 0.2, browUp: -0.05, nose: 1.2, jaw: 1.2, chin: 1.02, mouth: 1.1, lines: 1 },
  }),
  // a party's mage: a small woman, a teal bob, round glasses, a plum robe under a cape with a high collar
  mage: derive("heroine", {
    ...hair(["#3ab0a8", "#1e7a78", "#a8f0e6", "#0a3a3a"]),
    ...eyes(["#8a5ad0", "#3a1e6a", "#d8c0ff"]),
    age: 0.3,
    back: "bob",
    bangs: "hime",
    sides: "none",
    outfit: "robe",
    cloth: "#5a3a7a",
    clothShade: "#3a2254",
    trim: "#e8c85a",
    accent: "#c8a0ff",
    extras: ["glasses", "bigcape", "kit:demon"],
    face: { eyeH: 1.05, eyeW: 1.0, iris: 1.0, slant: 0.08, brow: 0.8, browTilt: -0.2, nose: 0.9, jaw: 0.92, chin: 0.95, mouth: 0.9, lines: 0 },
  }),
  // Elowen at nine or so: the same long straight pale hair and pointed ears, a round small face, a plain pale tunic,
  // a child's body (short, narrow, a big head on it)
  "elowen-child": derive("saintess", {
    ...hair(["#eef0e0", "#c4caa8", "#ffffff", "#5a6440"]),
    ...eyes(["#3f9c5a", "#134a24", "#a8e6b8"]),
    age: 0,
    cut: "flowing",
    outfit: "plain",
    cloth: "#e4dcc4",
    clothShade: "#b0a688",
    trim: "#8a9a6a",
    accent: "#9be0a0",
    extras: ["elf-ears", "boots"],
    build: { shoulderY: 1.45, shoulderW: 1.0, waistY: 3.9, waistW: 0.78, hipY: 4.7, hipW: 0.92, floorY: 10.0, upperArm: 1.7, foreArm: 1.5, armW: 0.4 },
    face: { eyeH: 1.12, eyeW: 1.02, iris: 1.1, slant: -0.05, brow: 0.8, browTilt: 0, nose: 0.8, jaw: 0.92, chin: 0.86, mouth: 0.85, lines: 0 },
  }),
  // Elowen's mother: an elf woman grown, the same pale hair worn in one long braid, so she never reads as Elowen; a
  // long dove-grey dress under a brown travelling cloak. In the book mostly her hand is seen
  "elowen-mother": derive("saintess", {
    ...hair(["#e6e8d6", "#b8bea0", "#ffffff", "#525a3a"]),
    ...eyes(["#3f9c5a", "#134a24", "#a8e6b8"]),
    age: 0.7,
    cut: "braid",
    outfit: "robe",
    cloth: "#8a96a8",
    clothShade: "#5e6a7c",
    trim: "#d8d0b4",
    accent: "#9be0a0",
    extras: ["elf-ears", "cloak"],
    build: { floorY: 14.9 },
    face: { eyeH: 0.92, eyeW: 1.04, iris: 0.95, slant: 0.05, brow: 0.85, browTilt: -0.1, nose: 1.02, jaw: 0.96, chin: 1.06, mouth: 0.95, lines: 0.25 },
  }),
};

/**
 * What a look gets wrong for the screen: hair whose shade is too close to its base to read as a shadow (their lumas
 * less than 0.07 apart). The charsheet prints these.
 */
export const checkLooks = (): string[] =>
  Object.entries(LOOK_TABLE).flatMap(([id, look]) => {
    const gap = Math.abs(lum(look.hair) - lum(look.hairShade));
    return gap < 0.07 ? [`${id}: hair ${look.hair} and its shade ${look.hairShade} are only ${gap.toFixed(3)} apart in luma`] : [];
  });

/** The Hello Mart vest, its stripe, and what the trainee's badge says. */
export const MART = { vest: "#3f8f6a", shade: "#2a6a4c", stripe: "#f0a040" };

/**
 * Skin is a warm peach under any light, and the eye white is the only pure
 * white on a face: pale skins are pulled warm here so the eyes have something
 * to sit in.
 */
const warmed = (look: Look): Look =>
  lum(look.skin) > 0.9
    ? { ...look, skin: mixColor(look.skin, "#f3d2b6", 0.42), skinShade: mixColor(look.skinShade, "#dfae96", 0.35) }
    : look;

export const LOOK_TABLE: Record<string, Look> = Object.fromEntries(Object.entries(CAST).map(([id, look]) => [id, warmed(look)]));

const flaggedLooks = new Map<string, Look>();

/**
 * A look as a subject's flags dress it (PAGES.md): `coat` puts an outdoor coat over whatever is worn, `vest` puts the
 * driver into a Hello Mart vest with a TRAINEE badge (`nocap` is the head's business: see character.ts). The same
 * look and flags always give the same object, so what is cached by look stays cached.
 */
export const flaggedLook = (look: Look, flags: readonly string[]): Look => {
  const coat = flags.includes("coat");
  const vest = flags.includes("vest");
  if (!(coat || vest)) {
    return look;
  }
  const key = `${JSON.stringify(look)}|${coat}|${vest}`;
  const done = flaggedLooks.get(key);
  if (done) {
    return done;
  }
  let out: Look = { ...look, extras: [...look.extras] };
  if (vest) {
    out = { ...out, outfit: "mart", cloth: MART.vest, clothShade: MART.shade, trim: MART.stripe, extras: [...out.extras.filter((e) => !e.startsWith("name:")), "name:TRAINEE"] };
  }
  if (coat) {
    out = { ...out, extras: [...out.extras, "coat"] };
  }
  flaggedLooks.set(key, out);
  return out;
};

export type CharState = {
  /** episode time in seconds; drives blinking, hair sway and breathing */
  time: number;
  /** true while this character has a spoken line on screen */
  talking: boolean;
  /** the mouth of a recorded line at this instant; without it a talking mouth just flaps */
  mouth?: { open: number; round: boolean };
  spec: ExprSpec;
  silhouette: boolean;
  seed: string;
  /** seconds since this figure last struck a pose or was cut to; hair and cloth swing from it */
  kick?: number;
  /** draw only the arms: a second pass that puts hands on top of whoever they are touching */
  armsOnly?: boolean;
  /**
   * a look's light round the body (`glow`: the goddess) drawn apart from the body: "apart" leaves it out, "only"
   * draws nothing else, so the caller can put it behind everyone in the shot (standing in the room, final.ts)
   */
  glow?: "apart" | "only";
  /** the gesture being made at this instant, when it is not the one the shot opened on: it picks the hands */
  pose?: string;
  /** back to the lens: nothing worn on the front is drawn */
  back?: boolean;
  /** where the eyes look, -1..1 each way (+ toward where the head is turned, and down) */
  gaze?: [number, number];
  /** the upper lids, 0 open to 1 shut; without it the head blinks on its own */
  lid?: number;
  /** which mouth drawing is up: 0 shut, 1 half, 2 open (mouth.round picks the 'o' set) */
  mouthLevel?: 0 | 1 | 2;
  /** the key light on screen for this figure, already mirrored with it */
  key?: [number, number];
  /** each loose part's swing (hair, skirt, cape), worked out by the caller; given, the figure has no idle sway of its own */
  swayParts?: { hair: number; skirt: number; cape: number };
  /** squash and stretch about the feet */
  squash?: { sx: number; sy: number };
};
