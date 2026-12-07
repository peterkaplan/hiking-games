import type { ExprSpec } from "../engine/vocab";

export type Look = {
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
  outfit: "gown" | "blouse" | "uniform" | "dress" | "coat" | "plain" | "suit" | "scrubs";
  cloth: string;
  clothShade: string;
  trim: string;
  /** caption and name-tag colour */
  accent: string;
  extras: string[];
  /** name of a hand-designed model sheet in sheets.ts, if the character has one */
  sheet?: string;
};

export const LOOK_TABLE: Record<string, Look> = {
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
};
