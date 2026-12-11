import { type P, spline } from "./pen";

/**
 * Model sheets. A character's head is designed once, by hand, the way a
 * character designer hands a settei to the animators: this eye, these clumps
 * of fringe, this silhouette. The rig poses and animates the sheet; it does
 * not invent the shapes.
 *
 * Coordinates are face units: origin on the eye line at the middle of the
 * face, the face 1.6 wide, y down, the character looking to screen right.
 */

/**
 * A tapering clump of hair: one edge from root to tip, the other from tip back
 * to the root. `thin` is a strand laid over the others (the edge of the mass
 * ignores it); `gap` is how far above the higher of the two tips the gap on
 * the lock's near side runs (the rig's own depth without it).
 */
export type Clump = { l: P[]; r: P[]; wl: number; wr: number; thin?: boolean; gap?: number };

export type SheetEye = {
  /** upper lid, inner corner to outer */
  upper: P[];
  /** lower lid, outer corner back to inner */
  lower: P[];
  /** width of the lash along the upper lid */
  lash: number[];
  cx: number;
  rx: number;
  ry: number;
  lowerLine: P[];
  crease: P[];
  /** one stray lash at the outer corner */
  flick?: [P, P];
};

export type Sheet = {
  near: SheetEye;
  far: SheetEye;
  dome: P[];
  hairline: P[];
  fringe: Clump[];
  /** shapes of the shade tone inside the front hair */
  shade: P[][];
  /** highlight slashes: a path and its widest point */
  shine: { p: P[]; w: number }[];
  strands: P[][];
  loose: P[][];
  /** clumps that break the outline at the crown and over the ears; part of the mass, they cast no shadow on it */
  crown?: Clump[];
  /** locks hanging from the temples in front of the ears, down the cheeks */
  temple?: Clump[];
  /** no fringe: the forehead is bare to the hairline, which is drawn where it is */
  bare?: boolean;
  /** lines combed back through the mass, inked like the lines of a lock */
  combed?: P[][];
  /** lock lines inside the crown's clumps, each from near a tip back down the clump */
  tipLines?: P[][];
  /** a ring of light over the head (the goddess) */
  halo?: boolean;
  /** how far the ring of light on the hair rides from where it falls on most heads (up is negative) */
  ringLift?: number;
  /** the fringe falls as drawn: a man's locks are not cut short at the brow */
  uncut?: boolean;
  /** the same hair seen from behind (a head without one is drawn from the cut's own default) */
  behind?: Behind;
  back: {
    far: P[];
    near: P[];
    /** corners along the bottom edge, from the far fall to the near one */
    hem?: P[];
    deep: P[];
    strands: P[][];
    flicks: [P[], P[]][];
  };
};

/**
 * A lock of the hair seen from behind, running from the whorl on the crown
 * to `tip`, `wide` across at its widest, bowed out from the middle of the
 * head by `bow` of its length (a lock down the side follows the skull round).
 */
export type BackLock = { tip: P; wide: number; bow?: number };

/** A head seen from behind: the same design turned round. */
export type Behind = {
  /** the hair lying close on the skull, from the left side's nape over the top to the right side's, pulled in over the ears where they show */
  skull: P[];
  /** where the layer beneath ends at the nape, in points, from the right back to the left, closing the skull's outline */
  nape: P[];
  /** locks from the whorl whose tips break the outline down the sides, from left to right */
  sides: BackLock[];
  /**
   * The lower edge of the top layer, from left to right: the points of its
   * locks hanging down, and between them the wedges of the shaded layer
   * beneath reaching up toward the whorl. Drawn for light from the right,
   * the deepest wedge on the side away from it; light from the left turns it round.
   */
  edge: P[];
  /** the ears show beside the locks that hang over them */
  ears: boolean;
  /** clumps standing up off the crown, drawn as from the front (a cowlick, spikes) */
  crown?: Clump[];
  /** where the locks part, or for hair drawn up, where they gather (under a bun); the crown's whorl if not given */
  whorl?: P;
};

/** A short cut from behind: the skull pulled in over the ears. */
const SHORT_SKULL: P[] = [[-0.9, 0.86], [-0.98, 0.5], [-0.98, -0.1], [-1.1, -0.62], [-1.14, -1.1], [-0.72, -1.6], [0.06, -1.76], [0.76, -1.56], [1.12, -1.06], [1.1, -0.6], [0.98, -0.1], [0.98, 0.5], [0.9, 0.86]];

/**
 * A short cut from behind, built as a key animator builds one: nine locks of
 * the top layer from the whorl, three down each side whose tips break the
 * outline over and beside the ear and hook down, and three broad ones down
 * the back whose points hang into the layer beneath. That layer, in the
 * shade tone, ends in points at the nape and shows between the locks over it
 * as four wedges narrowing up toward the whorl, the deepest on the side
 * turned from the light.
 */
export const SHORT_BEHIND: Behind = {
  skull: SHORT_SKULL,
  nape: [[0.9, 0.86], [0.72, 1.12], [0.52, 1.34], [0.36, 1.14], [0.14, 1.42], [-0.06, 1.16], [-0.28, 1.38], [-0.46, 1.12], [-0.68, 1.28], [-0.9, 0.86]],
  sides: [
    { tip: [-1.2, -0.5], wide: 0.5, bow: 0.26 },
    { tip: [-1.1, 0.12], wide: 0.46, bow: 0.2 },
    { tip: [-1.04, 0.64], wide: 0.44, bow: 0.14 },
    { tip: [1.05, 0.64], wide: 0.44, bow: 0.14 },
    { tip: [1.12, 0.14], wide: 0.46, bow: 0.2 },
    { tip: [1.19, -0.46], wide: 0.5, bow: 0.26 },
  ],
  edge: [[-1.6, 0.2], [-1.04, 0.64], [-0.6, -0.34], [-0.44, 0.68], [-0.14, -0.22], [0.1, 0.98], [0.34, -0.24], [0.58, 0.76], [0.78, -0.3], [1.05, 0.64], [1.6, 0.2]],
  ears: true,
};

/** Takeru's from behind: the short cut with its tips pulled out further and the points at the nape longer and sharper, to go with the spikes. */
const HERO_BEHIND: Behind = {
  ...SHORT_BEHIND,
  nape: [[0.9, 0.86], [0.74, 1.2], [0.54, 1.46], [0.38, 1.16], [0.14, 1.54], [-0.06, 1.18], [-0.3, 1.5], [-0.48, 1.14], [-0.7, 1.38], [-0.9, 0.86]],
  sides: [
    { tip: [-1.34, -0.52], wide: 0.5, bow: 0.28 },
    { tip: [-1.2, 0.1], wide: 0.46, bow: 0.22 },
    { tip: [-1.1, 0.66], wide: 0.44, bow: 0.14 },
    { tip: [1.1, 0.66], wide: 0.44, bow: 0.14 },
    { tip: [1.2, 0.12], wide: 0.46, bow: 0.22 },
    { tip: [1.33, -0.48], wide: 0.5, bow: 0.28 },
  ],
  edge: [[-1.6, 0.2], [-1.1, 0.66], [-0.6, -0.34], [-0.42, 0.74], [-0.14, -0.22], [0.1, 1.04], [0.34, -0.26], [0.58, 0.8], [0.78, -0.3], [1.1, 0.66], [1.6, 0.2]],
};

/** The King's from behind: combed back, full over the ears and hiding them, ending in long locks and blunt points at the nape. */
const KING_BEHIND: Behind = {
  skull: [[-1.0, 0.86], [-1.24, 0.5], [-1.32, -0.1], [-1.3, -0.62], [-1.16, -1.12], [-0.72, -1.56], [0.06, -1.66], [0.76, -1.5], [1.14, -1.06], [1.3, -0.6], [1.32, -0.1], [1.24, 0.5], [1.0, 0.86]],
  nape: [[1.0, 0.86], [0.8, 1.2], [0.56, 1.08], [0.3, 1.32], [0.04, 1.12], [-0.24, 1.34], [-0.5, 1.1], [-0.76, 1.24], [-1.0, 0.86]],
  sides: [
    { tip: [-1.46, -0.22], wide: 0.56, bow: 0.24 },
    { tip: [-1.42, 0.46], wide: 0.52, bow: 0.18 },
    { tip: [1.42, 0.46], wide: 0.52, bow: 0.18 },
    { tip: [1.45, -0.2], wide: 0.56, bow: 0.24 },
  ],
  edge: [[-1.8, 0.3], [-1.42, 0.46], [-0.84, -0.32], [-0.56, 0.76], [-0.2, -0.18], [0.06, 0.94], [0.36, -0.22], [0.62, 0.8], [0.9, -0.32], [1.42, 0.46], [1.8, 0.3]],
  ears: false,
};

/** The noble's from behind: slicked close to the skull, so the locks barely break the outline, and drawn together to short points at the nape. */
const NOBLE_BEHIND: Behind = {
  skull: [[-0.88, 0.86], [-0.98, 0.5], [-0.98, -0.1], [-1.06, -0.62], [-1.08, -1.1], [-0.7, -1.54], [0.06, -1.68], [0.74, -1.5], [1.06, -1.06], [1.06, -0.6], [0.98, -0.1], [0.98, 0.5], [0.88, 0.86]],
  nape: [[0.88, 0.86], [0.66, 1.08], [0.44, 1.2], [0.26, 1.08], [0.06, 1.26], [-0.12, 1.08], [-0.32, 1.22], [-0.52, 1.06], [-0.72, 1.12], [-0.88, 0.86]],
  sides: [
    { tip: [-1.17, -0.4], wide: 0.44, bow: 0.22 },
    { tip: [-1.08, 0.36], wide: 0.4, bow: 0.14 },
    { tip: [1.08, 0.36], wide: 0.4, bow: 0.14 },
    { tip: [1.16, -0.36], wide: 0.44, bow: 0.22 },
  ],
  edge: [[-1.6, 0.2], [-1.08, 0.36], [-0.58, -0.34], [-0.38, 0.74], [-0.12, -0.24], [0.08, 0.96], [0.3, -0.24], [0.5, 0.8], [0.74, -0.3], [1.08, 0.36], [1.6, 0.2]],
  ears: true,
};

/**
 * Long hair from behind: the top layer falls in long locks over the hair
 * hanging down the back, its points hanging into the layer beneath, which
 * ends in long points over the fall; the ears are covered.
 */
export const LONG_BEHIND: Behind = {
  skull: [[-1.2, 1.0], [-1.22, 0.4], [-1.2, -0.4], [-1.16, -1.1], [-0.72, -1.62], [0.06, -1.78], [0.76, -1.58], [1.12, -1.08], [1.16, -0.4], [1.18, 0.4], [1.16, 1.0]],
  nape: [[1.16, 1.0], [0.92, 1.56], [0.7, 1.3], [0.44, 1.74], [0.2, 1.4], [-0.06, 1.8], [-0.32, 1.44], [-0.58, 1.76], [-0.84, 1.36], [-1.04, 1.62], [-1.2, 1.0]],
  sides: [
    { tip: [-1.32, -0.18], wide: 0.5, bow: 0.24 },
    { tip: [-1.32, 0.66], wide: 0.5, bow: 0.16 },
    { tip: [1.3, 0.66], wide: 0.5, bow: 0.16 },
    { tip: [1.3, -0.16], wide: 0.5, bow: 0.24 },
  ],
  edge: [[-1.8, 0.5], [-1.3, 0.68], [-0.72, -0.22], [-0.5, 0.98], [-0.16, -0.1], [0.1, 1.22], [0.36, 0.0], [0.6, 1.02], [0.82, -0.12], [1.28, 0.68], [1.8, 0.5]],
  ears: false,
};

const DOME: P[] = [[-1.14, 0.1], [-1.3, -0.6], [-1.08, -1.3], [-0.5, -1.68], [0.15, -1.7], [0.7, -1.42], [0.98, -0.85], [1.0, -0.3]];
const HAIRLINE: P[] = [[0.8, -0.7], [0.3, -1.05], [-0.4, -0.98], [-0.9, -0.5], [-1.14, 0.1]];

const V: P = [0.3, -1.62];
const D: P = [0.2, -1.62];
const H: P = [0.1, -1.64];
const N: P = [0.25, -1.62];

const FAR_SHADE: P[] = [[0.7, -1.7], [0.84, -1.1], [0.9, -0.4], [0.9, 0.9], [1.3, 0.9], [1.3, -1.7]];

/** The far side's shade on a side-parted head, where the fringe sweeps away from the far side and leaves more of it turned from the light. */
const PARTED_FAR: P[] = [[0.52, -1.7], [0.66, -1.1], [0.72, -0.4], [0.74, 0.9], [1.3, 0.9], [1.3, -1.7]];

export const SHEETS: Record<string, Sheet> = {
  // sharp, upturned eyes with a winged lash; a long swept fringe from a far-side parting
  villainess: {
    near: {
      upper: [[-0.071, 0.0], [-0.115, -0.141], [-0.256, -0.22], [-0.414, -0.224], [-0.538, -0.176], [-0.617, -0.185]],
      lower: [[-0.564, -0.106], [-0.546, 0.053], [-0.423, 0.194], [-0.265, 0.22], [-0.133, 0.167], [-0.08, 0.07]],
      lash: [0.008, 0.03, 0.058, 0.07, 0.06, 0],
      cx: -0.3,
      rx: 0.163,
      ry: 0.229,
      lowerLine: [[-0.476, 0.15], [-0.353, 0.22], [-0.212, 0.216]],
      crease: [[-0.142, -0.22], [-0.3, -0.299], [-0.476, -0.273]],
      flick: [[-0.538, -0.114], [-0.634, -0.114]],
    },
    far: {
      upper: [[0.445, 0.0], [0.472, -0.141], [0.564, -0.22], [0.661, -0.224], [0.74, -0.176], [0.784, -0.185]],
      lower: [[0.749, -0.088], [0.731, 0.062], [0.661, 0.185], [0.573, 0.216], [0.494, 0.167], [0.454, 0.07]],
      lash: [0.008, 0.03, 0.05, 0.06, 0.05, 0],
      cx: 0.595,
      rx: 0.11,
      ry: 0.22,
      lowerLine: [[0.511, 0.207], [0.599, 0.22], [0.687, 0.167]],
      crease: [[0.476, -0.229], [0.573, -0.299], [0.687, -0.273]],
    },
    dome: DOME,
    hairline: HAIRLINE,
    fringe: [
      { l: [V, [0.84, -1.24], [1.0, -0.6], [0.99, 0.15], [0.9, 0.82]], r: [[0.9, 0.82], [0.83, 0.2], [0.8, -0.34], [0.66, -0.86], V], wl: 0.02, wr: 0.014 },
      { l: [V, [-0.5, -1.44], [-1.04, -0.84], [-1.1, -0.1], [-0.98, 0.7], [-0.78, 1.18]], r: [[-0.78, 1.18], [-0.86, 0.5], [-0.82, -0.1], [-0.7, -0.52], [-0.2, -1.2], V], wl: 0.022, wr: 0.016 },
      { l: [V, [0.42, -1.0], [0.5, -0.56], [0.6, -0.3]], r: [[0.6, -0.3], [0.74, -0.72], [0.72, -1.1], V], wl: 0.014, wr: 0.014 },
      { l: [V, [-0.34, -1.22], [-0.7, -0.74], [-0.6, -0.26]], r: [[-0.6, -0.26], [-0.4, -0.66], [-0.08, -1.06], V], wl: 0.016, wr: 0.018 },
      { l: [V, [-0.12, -1.04], [-0.26, -0.56], [0.06, -0.14]], r: [[0.06, -0.14], [0.14, -0.56], [0.26, -1.0], V], wl: 0.018, wr: 0.016 },
      { l: [V, [0.26, -0.9], [0.24, -0.5], [0.33, -0.3]], r: [[0.33, -0.3], [0.32, -0.56], [0.33, -0.9], V], wl: 0.01, wr: 0.01 },
    ],
    shade: [
      [[0.55, -1.7], [0.74, -1.1], [0.84, -0.4], [0.86, 0.9], [1.2, 0.9], [1.2, -1.7]],
      [[-0.96, -0.5], [-0.88, 0.3], [-0.76, 1.2], [-0.93, 0.95], [-1.02, 0.2]],
      [[-0.34, -0.9], [-0.5, -0.6], [-0.6, -0.26], [-0.42, -0.6], [-0.2, -0.95]],
      [[0.2, -0.9], [0.12, -0.5], [0.06, -0.14], [0.2, -0.52], [0.27, -0.95]],
    ],
    shine: [
      { p: [[-0.86, -1.0], [-1.0, -0.72], [-1.04, -0.46]], w: 0.07 },
      { p: [[-0.74, -1.02], [-0.86, -0.8], [-0.9, -0.62]], w: 0.03 },
      { p: [[-0.36, -1.14], [-0.52, -0.94], [-0.6, -0.76]], w: 0.06 },
      { p: [[-0.04, -1.16], [-0.12, -0.98], [-0.16, -0.84]], w: 0.05 },
      { p: [[0.1, -1.14], [0.08, -1.0], [0.07, -0.9]], w: 0.022 },
    ],
    strands: [
      [V, [-0.4, -1.5], [-0.96, -1.0], [-1.16, -0.5]],
      [V, [-0.1, -1.4], [-0.56, -1.1]],
      [V, [0.62, -1.4], [0.9, -1.0]],
    ],
    loose: [],
    back: {
      far: [[1.03, -0.1], [1.14, 0.8], [1.04, 1.6], [1.3, 2.4], [1.12, 3.4], [1.2, 5.0], [1.0, 7.4]],
      near: [[-1.5, 7.6], [-1.9, 5.2], [-1.75, 3.4], [-1.82, 2.3], [-1.52, 1.5], [-1.66, 0.8], [-1.2, 0.3]],
      deep: [[-1.1, 0.4], [-0.5, 0.9], [0.4, 0.8], [0.95, 0.3], [1.0, 3.3], [-1.2, 3.3]],
      strands: [
        [[-1.25, 0.5], [-1.45, 1.3], [-1.3, 2.1], [-1.5, 3.2], [-1.4, 5.0]],
        [[-0.95, 0.7], [-1.08, 1.6], [-0.92, 2.4], [-1.05, 3.2], [-0.9, 5.4]],
        [[0.9, 0.5], [0.96, 1.4], [0.84, 2.2], [0.98, 3.1], [0.86, 5.0]],
      ],
      flicks: [
        [[[-1.5, 1.0], [-1.8, 1.5], [-2.2, 1.75]], [[-2.2, 1.75], [-1.82, 1.82], [-1.55, 1.6]]],
        [[[-1.6, 1.9], [-1.85, 2.3], [-2.05, 2.4]], [[-2.05, 2.4], [-1.84, 2.5], [-1.7, 2.35]]],
        [[[1.1, 1.1], [1.3, 1.5], [1.56, 1.62]], [[1.56, 1.62], [1.3, 1.74], [1.08, 1.6]]],
      ],
    },
  },
  // narrow, level eyes under a heavy lid; uneven spikes of fringe, one falling between the eyes
  duke: {
    // lids traced by hand on the lightbox from a turned face
    near: {
      upper: [[-0.149, 0.011], [-0.242, -0.056], [-0.527, -0.078], [-0.67, -0.055]],
      lower: [[-0.665, -0.027], [-0.6, 0.036], [-0.48, 0.068], [-0.342, 0.071], [-0.151, 0.022]],
      lash: [0.02, 0.046, 0.058, 0.058, 0.046, 0.02],
      cx: -0.4,
      rx: 0.115,
      ry: 0.095,
      lowerLine: [[-0.6, 0.036], [-0.48, 0.068], [-0.342, 0.071]],
      crease: [[-0.26, -0.095], [-0.45, -0.122], [-0.62, -0.104]],
    },
    far: {
      upper: [[0.407, -0.018], [0.42, -0.028], [0.503, -0.046], [0.612, -0.063], [0.768, -0.073]],
      lower: [[0.806, -0.008], [0.756, 0.039], [0.496, 0.09], [0.43, 0.045]],
      lash: [0.02, 0.046, 0.058, 0.058, 0.046, 0.02],
      cx: 0.59,
      rx: 0.1,
      ry: 0.095,
      lowerLine: [[0.756, 0.039], [0.496, 0.09]],
      crease: [[0.45, -0.081], [0.6, -0.108], [0.75, -0.113]],
    },
    dome: DOME,
    hairline: HAIRLINE,
    fringe: [
      { l: [D, [0.8, -1.25], [0.98, -0.6], [0.96, 0.1], [0.8, 0.72]], r: [[0.8, 0.72], [0.78, 0.2], [0.76, -0.4], [0.62, -0.9], D], wl: 0.02, wr: 0.014 },
      { l: [D, [-0.55, -1.45], [-1.06, -0.85], [-1.1, -0.1], [-1.05, 0.2], [-0.8, 0.5]], r: [[-0.8, 0.5], [-0.71, 0.15], [-0.68, -0.15], [-0.72, -0.45], [-0.56, -0.82], [-0.2, -1.2], D], wl: 0.022, wr: 0.016 },
      { l: [D, [0.42, -1.0], [0.56, -0.4], [0.7, 0.02]], r: [[0.7, 0.02], [0.76, -0.5], [0.7, -1.05], D], wl: 0.014, wr: 0.014 },
      { l: [D, [-0.4, -1.2], [-0.76, -0.6], [-0.7, 0.08]], r: [[-0.7, 0.08], [-0.5, -0.46], [-0.14, -1.05], D], wl: 0.016, wr: 0.018 },
      { l: [D, [-0.2, -1.1], [-0.46, -0.5], [-0.3, 0.02]], r: [[-0.3, 0.02], [-0.22, -0.4], [-0.02, -1.0], D], wl: 0.014, wr: 0.014 },
      { l: [D, [-0.16, -1.0], [-0.24, -0.4], [0.1, 0.32]], r: [[0.1, 0.32], [0.16, -0.3], [0.24, -0.95], D], wl: 0.018, wr: 0.016 },
      { l: [D, [0.3, -0.9], [0.28, -0.35], [0.36, 0.12]], r: [[0.36, 0.12], [0.38, -0.4], [0.36, -0.9], D], wl: 0.01, wr: 0.01 },
    ],
    shade: [
      [[0.5, -1.7], [0.7, -1.1], [0.8, -0.4], [0.84, 0.5], [1.2, 0.5], [1.2, -1.7]],
      [[-0.84, 0.0], [-0.86, 0.3], [-0.96, 0.52], [-1.0, 0.1]],
    ],
    shine: [
      { p: [[-0.84, -1.0], [-0.98, -0.72], [-1.02, -0.5]], w: 0.06 },
      { p: [[-0.4, -1.14], [-0.56, -0.94], [-0.64, -0.78]], w: 0.05 },
      { p: [[-0.06, -1.14], [-0.14, -0.98], [-0.18, -0.86]], w: 0.04 },
    ],
    strands: [
      [D, [-0.44, -1.5], [-0.98, -1.0], [-1.16, -0.5]],
      [D, [0.56, -1.4], [0.88, -1.0]],
    ],
    loose: [],
    back: {
      far: [[1.03, -0.1], [1.0, 0.25], [0.84, 0.5]],
      near: [[-0.5, 0.78], [-0.98, 0.66], [-1.2, 0.36], [-1.18, 0.2]],
      hem: [[0.5, 0.62], [0.0, 0.72]],
      deep: [],
      strands: [],
      flicks: [],
    },
  },
  // round, gently drooping eyes; a soft bob whose clumps curl in toward the face
  heroine: {
    near: {
      upper: [[-0.064, 0.018], [-0.099, -0.15], [-0.213, -0.246], [-0.389, -0.251], [-0.512, -0.176], [-0.565, -0.07]],
      lower: [[-0.565, -0.018], [-0.53, 0.123], [-0.424, 0.229], [-0.284, 0.255], [-0.143, 0.202], [-0.072, 0.088]],
      lash: [0.01, 0.035, 0.05, 0.055, 0.045, 0.012],
      cx: -0.31,
      rx: 0.176,
      ry: 0.251,
      lowerLine: [[-0.46, 0.211], [-0.319, 0.26], [-0.196, 0.238]],
      crease: [[-0.125, -0.238], [-0.284, -0.317], [-0.46, -0.282]],
      flick: [[-0.556, -0.053], [-0.627, 0.0]],
    },
    far: {
      upper: [[0.451, 0.018], [0.473, -0.15], [0.557, -0.242], [0.653, -0.246], [0.724, -0.176], [0.759, -0.07]],
      lower: [[0.759, -0.018], [0.741, 0.106], [0.671, 0.22], [0.583, 0.246], [0.504, 0.194], [0.46, 0.088]],
      lash: [0.01, 0.03, 0.044, 0.05, 0.04, 0.012],
      cx: 0.605,
      rx: 0.119,
      ry: 0.242,
      lowerLine: [[0.521, 0.229], [0.601, 0.251], [0.689, 0.194]],
      crease: [[0.486, -0.246], [0.583, -0.317], [0.689, -0.282]],
    },
    dome: DOME,
    hairline: HAIRLINE,
    fringe: [
      { l: [H, [0.7, -1.3], [1.0, -0.7], [1.06, 0.0], [0.98, 0.5], [0.8, 0.8]], r: [[0.8, 0.8], [0.86, 0.3], [0.82, -0.3], [0.7, -0.8], H], wl: 0.02, wr: 0.014 },
      { l: [H, [-0.6, -1.45], [-1.1, -0.85], [-1.2, -0.1], [-1.1, 0.6], [-0.8, 0.95]], r: [[-0.8, 0.95], [-0.92, 0.5], [-0.86, -0.1], [-0.74, -0.5], [-0.3, -1.2], H], wl: 0.022, wr: 0.016 },
      { l: [H, [0.3, -1.0], [0.4, -0.6], [0.52, -0.32]], r: [[0.52, -0.32], [0.64, -0.66], [0.56, -1.05], H], wl: 0.014, wr: 0.014 },
      { l: [H, [-0.4, -1.25], [-0.74, -0.8], [-0.64, -0.3]], r: [[-0.64, -0.3], [-0.46, -0.6], [-0.2, -1.05], H], wl: 0.016, wr: 0.018 },
      { l: [H, [-0.22, -1.1], [-0.42, -0.62], [-0.22, -0.26]], r: [[-0.22, -0.26], [-0.1, -0.56], [0.02, -1.0], H], wl: 0.018, wr: 0.016 },
      { l: [H, [0.0, -1.0], [0.0, -0.56], [0.2, -0.3]], r: [[0.2, -0.3], [0.26, -0.6], [0.2, -1.0], H], wl: 0.016, wr: 0.014 },
      { l: [H, [-0.06, -0.9], [-0.08, -0.5], [0.0, -0.2]], r: [[0.0, -0.2], [0.0, -0.5], [0.02, -0.9], H], wl: 0.01, wr: 0.01 },
    ],
    shade: [
      FAR_SHADE,
      [[-0.94, -0.5], [-0.88, 0.2], [-0.8, 0.95], [-0.97, 0.75], [-1.03, 0.1]],
    ],
    shine: [
      { p: [[-0.88, -1.0], [-1.04, -0.72], [-1.1, -0.46]], w: 0.07 },
      { p: [[-0.5, -1.14], [-0.66, -0.94], [-0.72, -0.78]], w: 0.05 },
      { p: [[-0.2, -1.18], [-0.3, -1.0], [-0.34, -0.86]], w: 0.05 },
      { p: [[0.04, -1.16], [0.02, -1.02], [0.02, -0.92]], w: 0.024 },
    ],
    strands: [
      [H, [-0.5, -1.5], [-1.02, -1.0], [-1.2, -0.5]],
      [H, [0.5, -1.45], [0.9, -1.0]],
    ],
    loose: [],
    back: {
      far: [[1.03, -0.1], [1.2, 0.6], [1.1, 1.2], [0.8, 1.55]],
      near: [[-0.9, 1.65], [-1.4, 1.3], [-1.56, 0.7], [-1.2, 0.3]],
      hem: [[0.56, 1.4], [0.4, 1.66], [0.1, 1.5], [-0.2, 1.72], [-0.5, 1.5], [-0.72, 1.74]],
      deep: [],
      strands: [],
      flicks: [
        [[[-1.4, 1.1], [-1.6, 1.45], [-1.86, 1.5]], [[-1.86, 1.5], [-1.6, 1.62], [-1.36, 1.45]]],
        [[[1.05, 1.0], [1.2, 1.3], [1.42, 1.36]], [[1.42, 1.36], [1.2, 1.5], [1.0, 1.38]]],
      ],
    },
  },
  // open, level eyes; a neat side-swept fringe
  prince: {
    // lids traced by hand on the lightbox from a turned face
    near: {
      upper: [[-0.149, 0.012], [-0.242, -0.062], [-0.527, -0.087], [-0.67, -0.061]],
      lower: [[-0.665, -0.03], [-0.6, 0.04], [-0.48, 0.075], [-0.342, 0.079], [-0.151, 0.024]],
      lash: [0.014, 0.03, 0.04, 0.042, 0.036, 0.014],
      cx: -0.4,
      rx: 0.115,
      ry: 0.105,
      lowerLine: [[-0.6, 0.04], [-0.48, 0.075], [-0.342, 0.079]],
      crease: [[-0.26, -0.105], [-0.45, -0.135], [-0.62, -0.115]],
    },
    far: {
      upper: [[0.407, -0.02], [0.42, -0.031], [0.503, -0.051], [0.612, -0.07], [0.768, -0.081]],
      lower: [[0.806, -0.009], [0.756, 0.043], [0.496, 0.1], [0.43, 0.05]],
      lash: [0.014, 0.03, 0.04, 0.042, 0.036, 0.014],
      cx: 0.59,
      rx: 0.1,
      ry: 0.105,
      lowerLine: [[0.756, 0.043], [0.496, 0.1]],
      crease: [[0.45, -0.09], [0.6, -0.12], [0.75, -0.125]],
    },
    dome: DOME,
    hairline: HAIRLINE,
    fringe: [
      { l: [N, [0.8, -1.25], [0.98, -0.7], [0.96, 0.0], [0.82, 0.52]], r: [[0.82, 0.52], [0.8, 0.0], [0.77, -0.5], [0.62, -0.95], N], wl: 0.02, wr: 0.014 },
      { l: [N, [-0.5, -1.46], [-1.04, -0.9], [-1.1, -0.2], [-1.05, 0.15], [-0.82, 0.44]], r: [[-0.82, 0.44], [-0.73, 0.1], [-0.7, -0.2], [-0.78, -0.5], [-0.56, -0.9], [-0.2, -1.25], N], wl: 0.022, wr: 0.016 },
      { l: [N, [0.4, -1.05], [0.5, -0.48], [0.6, 0.0]], r: [[0.6, 0.0], [0.72, -0.52], [0.68, -1.08], N], wl: 0.014, wr: 0.014 },
      { l: [N, [-0.3, -1.3], [-0.74, -0.72], [-0.68, 0.06]], r: [[-0.68, 0.06], [-0.46, -0.42], [-0.1, -1.0], N], wl: 0.018, wr: 0.018 },
      { l: [N, [-0.1, -1.1], [-0.34, -0.52], [-0.22, 0.02]], r: [[-0.22, 0.02], [-0.08, -0.44], [0.12, -1.0], N], wl: 0.016, wr: 0.014 },
      { l: [N, [0.12, -1.0], [0.06, -0.48], [0.16, -0.06]], r: [[0.16, -0.06], [0.24, -0.52], [0.26, -1.0], N], wl: 0.012, wr: 0.012 },
    ],
    shade: [PARTED_FAR, [[-0.86, -0.2], [-0.9, 0.1], [-0.98, 0.3], [-1.04, -0.1]], [[-0.3, -0.95], [-0.5, -0.66], [-0.68, -0.3], [-0.5, -0.62], [-0.2, -1.0]]],
    shine: [
      { p: [[-0.84, -1.02], [-0.98, -0.76], [-1.02, -0.54]], w: 0.06 },
      { p: [[-0.42, -1.16], [-0.58, -0.98], [-0.64, -0.84]], w: 0.05 },
      { p: [[-0.1, -1.18], [-0.18, -1.04], [-0.2, -0.94]], w: 0.03 },
    ],
    strands: [
      [N, [-0.4, -1.5], [-0.96, -1.02], [-1.14, -0.56]],
      [N, [0.6, -1.42], [0.9, -1.02]],
    ],
    loose: [],
    back: {
      far: [[1.03, -0.1], [1.0, 0.25], [0.84, 0.5]],
      near: [[-0.5, 0.78], [-0.98, 0.66], [-1.2, 0.36], [-1.18, 0.2]],
      hem: [[0.5, 0.62], [0.0, 0.72]],
      deep: [],
      strands: [],
      flicks: [],
    },
  },
};

const S: P = [0.05, -1.64];

/**
 * The men's eyes were traced narrow, which reads cold and old at phone size.
 * Open them: the upper lid and its crease lift (by `lid`: the less, the
 * heavier the lid), the lower lid drops a little, and the iris widens with the
 * eye, so it keeps its share of the eye's width.
 */
const openEye = (eye: SheetEye, lid: number): SheetEye => {
  const lift = (pts: P[], f: number): P[] => pts.map(([x, y]) => [x * 1.14, y * f * 1.12 - (f - 1) * 0.03]);
  const [upper, lower] = innerCorner(lift(eye.upper, lid), lift(eye.lower, 1.2));
  return {
    ...eye,
    upper,
    crease: lift(eye.crease, lid),
    lower,
    lowerLine: lift(eye.lowerLine, 1.2),
    rx: eye.rx * 1.14,
    ry: eye.ry * 1.72,
  };
};

/**
 * Close an opened eye's inner corner. Lifting the upper lid and dropping the
 * lower one pulls their inner ends apart, and the white was closed there by a
 * straight upright edge: a box, worst on the far eye, which was traced with
 * its inner end open. Both lids now end at one point, midway between where
 * they were lifted to and on the eye's centre line, which `open` and `lid`
 * never move, so the corner holds at every opening. Toward it the lids close
 * in, over as much of the eye as the corner had to close (the near eye was
 * traced nearly closed and keeps its lids), so the eye tapers into it.
 */
const innerCorner = (upper: P[], lower: P[]): [P[], P[]] => {
  const u = upper.at(0) ?? [0, 0];
  const l = lower.at(-1) ?? [0, 0];
  const corner: P = [(u[0] + l[0]) / 2, (u[1] + l[1]) / 2];
  const width = Math.abs((upper.at(-1)?.[0] ?? corner[0]) - corner[0]);
  const reach = width * 0.42 * Math.min(1, Math.abs(u[1] - l[1]) / 0.08);
  // control points that crowd the old end would put the box back
  const away = (p: P) => Math.abs(p[0] - corner[0]) > 0.03;
  const close = (pts: P[]): P[] =>
    spline(pts, false, 4).map(([x, y]): P => {
      const t = Math.min(1, Math.abs(x - corner[0]) / (reach || 1));
      return [x, corner[1] + (y - corner[1]) * (reach > 0 ? t * (1.6 - 0.6 * t) : 1)];
    });
  return [close([corner, ...upper.slice(1).filter(away)]), close([...lower.slice(0, -1).filter(away), corner])];
};

/** The men's eyes as traced, before they were opened: each new face opens them its own amount. */
const TRACED = {
  duke: { near: SHEETS.duke?.near as SheetEye, far: SHEETS.duke?.far as SheetEye },
  prince: { near: SHEETS.prince?.near as SheetEye, far: SHEETS.prince?.far as SheetEye },
};

for (const name of ["duke", "prince"]) {
  const sheet = SHEETS[name];
  if (sheet) {
    sheet.near = openEye(sheet.near, 1.9);
    sheet.far = openEye(sheet.far, 1.9);
  }
}
// a straight fringe cut level above the eyes, with side locks cut at the jaw
SHEETS.straight = {
  near: SHEETS.heroine?.near as SheetEye,
  far: SHEETS.heroine?.far as SheetEye,
  dome: DOME,
  hairline: HAIRLINE,
  fringe: [
    { l: [S, [0.74, -1.3], [1.0, -0.7], [1.0, 0.1], [0.94, 0.7]], r: [[0.94, 0.7], [0.8, 0.66], [0.8, -0.3], [0.68, -0.8], S], wl: 0.02, wr: 0.014 },
    { l: [S, [-0.6, -1.45], [-1.08, -0.85], [-1.14, -0.1], [-1.06, 0.84]], r: [[-1.06, 0.84], [-0.84, 0.8], [-0.84, -0.1], [-0.74, -0.5], [-0.3, -1.2], S], wl: 0.022, wr: 0.016 },
    { l: [S, [0.3, -1.0], [0.44, -0.6], [0.5, -0.34]], r: [[0.5, -0.34], [0.7, -0.36], [0.62, -1.05], S], wl: 0.014, wr: 0.014 },
    { l: [S, [-0.44, -1.25], [-0.8, -0.8], [-0.78, -0.3]], r: [[-0.78, -0.3], [-0.5, -0.36], [-0.3, -1.05], S], wl: 0.016, wr: 0.016 },
    { l: [S, [-0.26, -1.1], [-0.5, -0.62], [-0.48, -0.34]], r: [[-0.48, -0.34], [-0.16, -0.3], [-0.06, -1.0], S], wl: 0.016, wr: 0.016 },
    { l: [S, [-0.06, -1.0], [-0.16, -0.56], [-0.14, -0.3]], r: [[-0.14, -0.3], [0.18, -0.34], [0.14, -1.0], S], wl: 0.016, wr: 0.014 },
    { l: [S, [0.14, -1.0], [0.18, -0.56], [0.2, -0.36]], r: [[0.2, -0.36], [0.48, -0.32], [0.34, -1.0], S], wl: 0.014, wr: 0.014 },
  ],
  shade: [FAR_SHADE],
  shine: [
    { p: [[-0.88, -1.0], [-1.04, -0.72], [-1.1, -0.46]], w: 0.06 },
    { p: [[-0.5, -1.14], [-0.62, -0.94], [-0.66, -0.78]], w: 0.05 },
    { p: [[-0.16, -1.18], [-0.2, -1.0], [-0.22, -0.86]], w: 0.05 },
    { p: [[0.14, -1.16], [0.16, -1.02], [0.18, -0.92]], w: 0.03 },
  ],
  strands: [
    [S, [-0.5, -1.5], [-1.0, -1.0], [-1.16, -0.5]],
    [S, [0.5, -1.45], [0.9, -1.0]],
  ],
  loose: [],
  back: SHEETS.heroine?.back as Sheet["back"],
};

// ---------------------------------------------------------------- the outline, the temples, and the leads' own heads

/**
 * A clump that breaks out of a dome's outline: `t` along the outline (0 the
 * near side's foot, 1 the far side's), `len` past it, `wide` across its root,
 * its tip hooked away from the parting the way the hair flows.
 */
const tuft = (dome: P[], t: number, len: number, wide = 0.18, parting = 0.25): Clump => {
  const line = spline(dome, false, 12);
  const n = line.length;
  const i = Math.min(n - 2, Math.max(1, Math.round(t * (n - 1))));
  const p = line[i] ?? [0, 0];
  const a = line[i - 1] ?? p;
  const b = line[i + 1] ?? p;
  const len0 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const tx = (b[0] - a[0]) / len0;
  const ty = (b[1] - a[1]) / len0;
  // out of the head, and along the outline away from the parting
  const ox = ty;
  const oy = -tx;
  const flow = p[0] < parting ? -1 : 1;
  const b0: P = [p[0] - (tx * wide) / 2 - ox * 0.07, p[1] - (ty * wide) / 2 - oy * 0.07];
  const b1: P = [p[0] + (tx * wide) / 2 - ox * 0.07, p[1] + (ty * wide) / 2 - oy * 0.07];
  const tip: P = [p[0] + ox * len + tx * flow * len * 1.2, p[1] + oy * len + ty * flow * len * 1.2];
  const [up, down] = flow > 0 ? [b0, b1] : [b1, b0];
  const bend = (from: P, k: number): P => [(from[0] + tip[0]) / 2 + ox * k, (from[1] + tip[1]) / 2 + oy * k];
  return { l: [up, bend(up, 0.035), tip], r: [tip, bend(down, -0.005), down], wl: 0.014, wr: 0.012 };
};

/** Clumps breaking the outline of the shared dome: over the near ear, round the crown, and over the far ear. */
const TUFTS: Clump[] = [
  tuft(DOME, 0.12, 0.1),
  tuft(DOME, 0.29, 0.07, 0.2),
  tuft(DOME, 0.45, 0.12, 0.22),
  tuft(DOME, 0.6, 0.08),
  tuft(DOME, 0.76, 0.1),
  tuft(DOME, 0.9, 0.06, 0.16),
];

/** A woman's hair breaks its outline softly, and only at the sides. */
const SOFT_TUFTS: Clump[] = [tuft(DOME, 0.1, 0.07, 0.2), tuft(DOME, 0.22, 0.05, 0.2), tuft(DOME, 0.82, 0.06, 0.18), tuft(DOME, 0.93, 0.05, 0.16)];

/**
 * A man's temples: on each side two locks hanging from high in the mass, in
 * front of the ear and down the cheek, so the side of the face is framed
 * instead of bare. Each is one curved lock that tapers from a point at its
 * root (so no cut edge shows where it leaves the mass) to a tip that flips
 * out, away from the face, by about a tenth.
 */
const MEN_TEMPLE: Clump[] = [
  // near side: the lock behind, then the front one over the ear, drawn over it
  { l: [[-1.0, -1.2], [-1.26, -0.84], [-1.36, -0.32], [-1.32, 0.06], [-1.4, 0.3]], r: [[-1.4, 0.3], [-1.22, 0.14], [-1.14, -0.3], [-1.06, -0.8], [-0.95, -1.16]], wl: 0.016, wr: 0.014 },
  { l: [[-0.68, -1.2], [-0.98, -0.86], [-1.1, -0.3], [-1.06, 0.2], [-1.13, 0.52]], r: [[-1.13, 0.52], [-0.98, 0.32], [-0.9, -0.06], [-0.88, -0.5], [-0.74, -0.96], [-0.64, -1.18]], wl: 0.016, wr: 0.014 },
  // far side, foreshortened: the one behind, then the one along the far cheek
  { l: [[0.86, -1.12], [0.97, -0.78], [1.03, -0.3], [1.02, 0.05], [1.12, 0.26]], r: [[1.12, 0.26], [0.98, 0.1], [0.97, -0.3], [0.92, -0.76], [0.82, -1.1]], wl: 0.014, wr: 0.012 },
  { l: [[0.58, -1.24], [0.8, -0.96], [0.94, -0.44], [0.97, 0.06], [1.04, 0.44]], r: [[1.04, 0.44], [0.9, 0.2], [0.86, -0.2], [0.78, -0.66], [0.54, -1.2]], wl: 0.014, wr: 0.012 },
];

for (const name of ["duke", "prince"]) {
  const sheet = SHEETS[name];
  if (sheet) {
    sheet.crown = TUFTS;
    sheet.temple = MEN_TEMPLE;
  }
}
for (const name of ["villainess", "heroine", "straight"]) {
  const sheet = SHEETS[name];
  if (sheet) {
    sheet.crown = SOFT_TUFTS;
  }
}

const PRINCE = SHEETS.prince as Sheet;
const DUKE = SHEETS.duke as Sheet;
const HEROINE = SHEETS.heroine as Sheet;

/** The same eye drawn bigger about its own middle. */
const bigger = (e: SheetEye, k: number): SheetEye => {
  const at = ([x, y]: P): P => [e.cx + (x - e.cx) * k, y * k];
  return {
    ...e,
    upper: e.upper.map(at),
    lower: e.lower.map(at),
    lowerLine: e.lowerLine.map(at),
    crease: e.crease.map(at),
    rx: e.rx * k,
    ry: e.ry * k,
    ...(e.flick ? { flick: [at(e.flick[0]), at(e.flick[1])] as [P, P] } : {}),
  };
};

/**
 * A broad lock of fringe, as a key animator draws one: from a point at the
 * parting it swells to `wide` a little past halfway down, and its last 30%
 * bends `hook` sideways along the flow before it ends in a blunt tip, its two
 * edges finishing 0.03 apart (the rig rounds them off). `spine` runs root to
 * tip down the middle of the lock.
 */
const broad = (spine: P[], wide: number, hook: number, wl = 0.018, wr = 0.016): Clump => {
  const mid = spline(spine, false, 4);
  const n = mid.length;
  const acc: number[] = [0];
  for (let i = 1; i < n; i += 1) {
    const a = mid[i - 1] ?? [0, 0];
    const b = mid[i] ?? a;
    acc.push((acc[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = acc.at(-1) || 1;
  // the spine bent sideways over its last 30%, the bend growing toward the tip
  const bent = mid.map(([x, y], i): P => {
    const k = Math.max(0, ((acc[i] ?? 0) / total - 0.7) / 0.3);
    return [x + hook * k * k, y - Math.abs(hook) * 0.25 * k * k];
  });
  // full from a little under halfway to three quarters of the way down, then
  // rounding in to the tip, so the part below the mass reads as a broad lock
  const half = (t: number) => {
    let swell = 1;
    if (t < 0.45) {
      swell = Math.sin((Math.PI / 2) * (t / 0.45)) ** 0.7;
    } else if (t > 0.72) {
      swell = 1 - (1 - 0.03 / wide) * ((t - 0.72) / 0.28) ** 1.8;
    }
    return (wide / 2) * swell;
  };
  const l: P[] = [];
  const r: P[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = bent[Math.max(0, i - 1)] ?? [0, 0];
    const b = bent[Math.min(n - 1, i + 1)] ?? a;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // the normal to the right of travel on screen
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    const w = half((acc[i] ?? 0) / total);
    const [x, y] = bent[i] ?? [0, 0];
    l.push([x + nx * w, y + ny * w]);
    r.push([x - nx * w, y - ny * w]);
  }
  // thinned to a few points: the rig draws each edge as a spline through them
  const pick = (pts: P[]) => pts.filter((_, i) => i === 0 || i === pts.length - 1 || i % 3 === 0);
  return { l: pick(l), r: pick(r).reverse(), wl, wr };
};

/** A lock's outline as one closed shape, for a shade cut in the shape of a lock. */
const lockShape = (c: Clump): P[] => [...spline(c.l, false, 8), ...spline(c.r, false, 8)];

/**
 * The far side of a head turned from the light, cut along the hair's flow:
 * a band in from the far edge whose inner side runs down the head with the
 * locks (`rim`, a spine laid outside the hair, `wide` across so its inner half
 * falls on it), and shaded locks reaching in from it along the flow
 * (`tongues`, each a spine and its width), each ending in a tip hooked away
 * from the parting. No step or notch across the flow: the shade reads as
 * locks turned from the light, not as a tear.
 */
const farShade = (rim: P[], wide: number, tongues: [P[], number][], hook = 0.05): P[][] => [
  lockShape(broad(rim, wide, 0)),
  ...tongues.map(([spine, w]) => lockShape(broad(spine, w, hook))),
];

/**
 * Kaito: the prince's neat fringe on a tired man. A heavier lid (opened less
 * than the prince's), the outline broken by messy tufts, and the only cowlick
 * in the cast, a filled clump standing up off the crown.
 */
const KAITO_DOME: P[] = [[-1.2, 0.22], [-1.42, -0.5], [-1.2, -1.32], [-0.55, -1.78], [0.15, -1.8], [0.76, -1.5], [1.06, -0.88], [1.08, -0.3]];
/** The only cowlick in the cast, standing up off Kaito's crown: seen from behind as from the front. */
const KAITO_COWLICK: Clump = { l: [[-0.05, -1.68], [-0.01, -2.03], [0.23, -2.27], [0.5, -2.17]], r: [[0.5, -2.17], [0.26, -2.12], [0.12, -1.91], [0.14, -1.66]], wl: 0.02, wr: 0.016 };
/** Where Kaito's locks part, a little toward the far side. */
const KW: P = [0.25, -1.62];
SHEETS.kaito = {
  ...PRINCE,
  near: openEye(TRACED.prince.near, 1.6),
  far: openEye(TRACED.prince.far, 1.6),
  // more of it than the prince has, uncut: it sticks out at the nape and over the ears
  dome: KAITO_DOME,
  // five broad locks fanned from the parting, their tips at heights spread
  // over half a unit and hooked away from it: a long one down past the far
  // eye, a short one above it, one between the eyes, one to the brow over the
  // near eye, one beside it; and a thin strand across the near eye
  uncut: true,
  fringe: [
    { ...broad([KW, [0.6, -1.2], [0.86, -0.6], [0.92, -0.1], [0.9, 0.19]], 0.32, 0.1), gap: 0.18 },
    { ...broad([KW, [0.42, -1.18], [0.54, -0.72], [0.56, -0.33]], 0.38, 0.1), gap: 0.24 },
    // the parting opens deep on this one's near side, between the eyes
    { ...broad([KW, [0.26, -1.1], [0.24, -0.5], [0.2, -0.02]], 0.36, 0.1), gap: 0.7 },
    { ...broad([KW, [0.0, -1.22], [-0.22, -0.66], [-0.3, -0.16]], 0.4, -0.1), gap: 0.26 },
    broad([KW, [-0.36, -1.38], [-0.74, -0.84], [-0.88, -0.3], [-0.86, 0.06]], 0.34, -0.1),
    // the strand stops across the upper lash: run on down over the eye it read as a scratch on the iris
    { l: [KW, [-0.18, -0.96], [-0.42, -0.52], [-0.5, -0.12]], r: [[-0.5, -0.12], [-0.44, -0.46], [-0.12, -0.98], KW], wl: 0.01, wr: 0.01, thin: true },
  ],
  crown: [
    KAITO_COWLICK,
    tuft(KAITO_DOME, 0.22, 0.12, 0.22),
    tuft(KAITO_DOME, 0.36, 0.1, 0.22),
    tuft(KAITO_DOME, 0.72, 0.09),
    tuft(KAITO_DOME, 0.86, 0.12, 0.18),
    tuft(KAITO_DOME, 0.97, 0.14, 0.18),
  ],
  temple: MEN_TEMPLE,
  shade: farShade(
    [[0.35, -1.98], [0.9, -1.62], [1.2, -1.0], [1.26, -0.3], [1.2, 0.5]],
    0.8,
    [
      [[[0.36, -1.7], [0.55, -1.4], [0.66, -0.98], [0.64, -0.62]], 0.22],
      [[[0.62, -1.2], [0.74, -0.78], [0.76, -0.36]], 0.18],
    ]
  ),
  behind: { ...SHORT_BEHIND, crown: [KAITO_COWLICK] },
  // the flow from the whorl over the crown, out to both sides
  strands: [
    [KW, [-0.2, -1.56], [-0.7, -1.34], [-1.04, -0.92]],
    [KW, [-0.06, -1.44], [-0.4, -1.16], [-0.58, -0.86]],
    [KW, [0.56, -1.5], [0.84, -1.2], [0.98, -0.82]],
  ],
  loose: [],
};

/**
 * A spike of hair swept up off the crown, as a key animator draws one, from
 * root `a` (its l edge starts there) and root `b` (its r edge ends there) to
 * a tip: each edge five points, the edge toward the parting (`part`)
 * bowed out 0.08 and the other bowed in 0.05, the tip hooked 0.08 away from
 * the parting and pulled `short` back toward the roots. Every spike curves
 * like a flame and none is a straight-sided triangle. Also its lock line: from
 * 0.95 of the way out (just short of the tip) back to 0.35, 60% of the
 * spike's length, nearer its trailing edge.
 */
const swept = (a0: P, b0: P, tip0: P, part: P, short = 0): { clump: Clump; line: P[]; trailing: P[] } => {
  // the roots sunk into the mass, so neighbouring spikes meet in a notch above
  // the skull and no arc of the dome shows between them
  const sink = ([x, y]: P): P => {
    const dx = SPIKE_HUB[0] - x;
    const dy = SPIKE_HUB[1] - y;
    const len = Math.hypot(dx, dy) || 1;
    return [x + (dx / len) * SPIKE_SINK, y + (dy / len) * SPIKE_SINK];
  };
  const a = sink(a0);
  const b = sink(b0);
  const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const len0 = Math.hypot(tip0[0] - mid[0], tip0[1] - mid[1]) || 1;
  const d: P = [(tip0[0] - mid[0]) / len0, (tip0[1] - mid[1]) / len0];
  const tip: P = [tip0[0] - d[0] * short, tip0[1] - d[1] * short];
  // across the spike, pointing away from the parting
  const across: P = [-d[1], d[0]];
  const hx: P = across[0] * (tip[0] - part[0]) + across[1] * (tip[1] - part[1]) > 0 ? across : [-across[0], -across[1]];
  const edge = (root: P, bow: number): P[] =>
    [0, 0.25, 0.5, 0.75, 1].map((t): P => {
      // the bow grows in from the root, where the spike leaves the mass, to its full depth past halfway
      const out = -bow * Math.sin(Math.PI * t) * Math.min(1, t / 0.5) + 0.08 * t * t;
      return [root[0] + (tip[0] - root[0]) * t + hx[0] * out, root[1] + (tip[1] - root[1]) * t + hx[1] * out];
    });
  // which root lies toward the parting: that edge leads
  const aLeads = (a[0] - mid[0]) * hx[0] + (a[1] - mid[1]) * hx[1] < 0;
  const l = edge(a, aLeads ? 0.08 : 0.05);
  const r = edge(b, aLeads ? 0.05 : 0.08).reverse();
  const lead = aLeads ? l : r.slice().reverse();
  const trail = aLeads ? r.slice().reverse() : l;
  const line = [0.95, 0.75, 0.55, 0.35].map((t): P => {
    const i = t * 4;
    const at = (pts: P[]): P => {
      const k = Math.min(3, Math.floor(i));
      const f = i - k;
      const p0 = pts[k] ?? [0, 0];
      const p1 = pts[k + 1] ?? p0;
      return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f];
    };
    const p = at(lead);
    const q = at(trail);
    return [p[0] + (q[0] - p[0]) * 0.62, p[1] + (q[1] - p[1]) * 0.62];
  });
  return { clump: { l, r, wl: 0.022, wr: 0.018 }, line, trailing: trail };
};

/** The spikes' roots are sunk this far into the mass, toward this point in the middle of the head. */
const SPIKE_HUB: P = [0.1, -0.9];
const SPIKE_SINK = 0.2;

/**
 * Takeru's spikes, near side to far: the two outer ones short, the tall ones
 * each split into two overlapping locks whose tips stand 0.2 apart, so no
 * two tips sit on one arc and the outline does not read as a crown.
 */
const HERO_SPIKES = [
  // the lock under the near side's spike, so its outline ends in two tips, not one ear
  swept([-1.12, -0.98], [-1.22, -0.5], [-1.5, -0.8], N),
  swept([-0.95, -1.3], [-1.18, -0.62], [-1.66, -1.36], N),
  swept([-0.62, -1.58], [-0.96, -1.25], [-1.28, -2.2], N, 0.25),
  swept([-0.34, -1.68], [0.0, -1.72], [-0.66, -2.5], N),
  swept([-0.12, -1.72], [0.14, -1.7], [-0.44, -2.38], N, 0.06),
  swept([0.18, -1.7], [0.5, -1.55], [0.42, -2.46], N),
  swept([0.36, -1.66], [0.72, -1.45], [0.6, -2.3], N, 0.04),
  swept([0.72, -1.42], [0.98, -0.9], [1.36, -1.78], N, 0.25),
  // and the far side's
  swept([0.86, -1.08], [1.0, -0.64], [1.3, -1.12], N),
];

/** The far tall spike's shade: a curved sweep up its trailing side, stopping 0.15 short of its tip. */
const tallShade = (): [P[], number] => {
  const trail = (HERO_SPIKES[5] as { trailing: P[] }).trailing;
  const tip = trail.at(-1) ?? [0, 0];
  const root = trail.at(0) ?? tip;
  const len = Math.hypot(tip[0] - root[0], tip[1] - root[1]) || 1;
  const stop = 1 - 0.15 / len;
  // in from the trailing edge a little, so the sweep lies inside the spike
  const spine = [0.08, 0.4, 0.7, stop].map((t): P => {
    const i = t * 4;
    const k = Math.min(3, Math.floor(i));
    const f = i - k;
    const p0 = trail[k] ?? root;
    const p1 = trail[k + 1] ?? p0;
    return [p0[0] + (p1[0] - p0[0]) * f - 0.035, p0[1] + (p1[1] - p0[1]) * f + 0.01];
  });
  return [spine, 0.12];
};

/**
 * Takeru, the Hero: the hair swept up into spikes that break the dome's
 * outline, over a short fringe of four locks.
 */
SHEETS.hero = {
  ...PRINCE,
  // four broad locks, not Kaito's five: the longest falls between the eyes,
  // the shortest stops above the near brow, each tip hooked away from the
  // parting
  uncut: true,
  fringe: [
    { ...broad([N, [0.5, -1.15], [0.66, -0.6], [0.68, -0.12]], 0.38, 0.1), gap: 0.22 },
    { ...broad([N, [0.24, -1.1], [0.2, -0.5], [0.2, 0.13]], 0.34, -0.1), gap: 0.3 },
    { ...broad([N, [-0.04, -1.2], [-0.2, -0.72], [-0.24, -0.38]], 0.36, -0.1), gap: 0.2 },
    { ...broad([N, [-0.3, -1.36], [-0.62, -0.8], [-0.7, -0.1]], 0.38, -0.1), gap: 0.24 },
  ],
  // small tufts where the dome's arc would show between the spikes
  crown: [tuft(DOME, 0.31, 0.1, 0.18), tuft(DOME, 0.47, 0.09, 0.18), ...HERO_SPIKES.map((sp) => sp.clump)],
  tipLines: HERO_SPIKES.map((sp) => sp.line),
  temple: MEN_TEMPLE,
  // from behind the same spikes stand up off the crown
  behind: { ...HERO_BEHIND, crown: HERO_SPIKES.map((sp) => sp.clump) },
  shade: farShade(
    [[0.3, -1.9], [0.85, -1.55], [1.12, -0.95], [1.16, -0.3], [1.1, 0.5]],
    0.76,
    [
      [[[0.3, -1.66], [0.5, -1.3], [0.6, -0.9], [0.58, -0.56]], 0.2],
      // a sweep up the trailing side of the tall far spike, short of its tip
      tallShade(),
    ]
  ),
  loose: [],
};

/**
 * The King: grey hair combed straight back off a bare forehead, full over the
 * ears, and small hooded eyes. The beard and the crown are his own extras.
 */
const KING_DOME: P[] = [[-0.98, 0.3], [-1.44, 0.3], [-1.62, -0.14], [-1.5, -0.66], [-1.16, -1.16], [-0.55, -1.56], [0.15, -1.6], [0.74, -1.36], [1.08, -0.86], [1.3, -0.4], [1.28, 0.02], [0.96, 0.12]];
/** Where the King's front locks part, near side to far: the notches of his hairline. */
const KING_NOTCH: P[] = [[-0.32, -0.97], [0.28, -1.0]];
SHEETS.king = {
  ...DUKE,
  near: openEye(TRACED.duke.near, 1.25),
  far: openEye(TRACED.duke.far, 1.25),
  dome: KING_DOME,
  // not one arc: the fronts of three locks combed back, each dipping onto the
  // forehead (at x 0.5, about 0 with a slight point at 0.1, and -0.6) and
  // parted from the next in a notch
  hairline: [
    [0.96, 0.12],
    [0.94, -0.3],
    [0.84, -0.68],
    [0.66, -0.84],
    [0.5, -0.87],
    [0.38, -0.92],
    KING_NOTCH[1] as P,
    [0.18, -0.92],
    [0.1, -0.86],
    [0.0, -0.88],
    [-0.16, -0.91],
    KING_NOTCH[0] as P,
    [-0.44, -0.84],
    [-0.6, -0.74],
    [-0.76, -0.66],
    [-0.92, -0.42],
    [-0.96, -0.05],
    [-0.98, 0.3],
  ],
  bare: true,
  behind: KING_BEHIND,
  // the ring of light rides up clear of the hairline, so the locks' fronts keep their own edge
  ringLift: -0.2,
  fringe: [],
  // from the notches and the middle of each lock back over 60% of the mass
  combed: [
    [[0.6, -0.92], [0.42, -1.24], [0.0, -1.48], [-0.52, -1.56], [-0.98, -1.4]],
    [[0.26, -1.04], [0.0, -1.3], [-0.46, -1.44], [-0.96, -1.3], [-1.3, -0.96]],
    [[-0.34, -1.0], [-0.62, -1.16], [-1.02, -1.12], [-1.32, -0.82], [-1.46, -0.42]],
    [[-0.66, -0.8], [-0.92, -0.86], [-1.2, -0.62], [-1.36, -0.26]],
  ],
  // the outline broken where locks stand out of it, each hooked back the way it is combed
  crown: [tuft(KING_DOME, 0.2, 0.1, 0.2, 9), tuft(KING_DOME, 0.38, 0.12, 0.24, 9), tuft(KING_DOME, 0.62, 0.08, 0.22, 9), tuft(KING_DOME, 0.85, 0.07, 0.18, 9)],
  // the full side over the ear: two locks a side, each from a point high in the
  // mass to a tip that flips out, the front one over the other
  temple: [
    { l: [[-1.18, -1.0], [-1.48, -0.62], [-1.6, -0.12], [-1.56, 0.22], [-1.66, 0.42]], r: [[-1.66, 0.42], [-1.44, 0.22], [-1.36, -0.2], [-1.26, -0.62], [-1.12, -0.96]], wl: 0.016, wr: 0.014 },
    { l: [[-0.86, -0.86], [-1.16, -0.56], [-1.32, -0.1], [-1.28, 0.22], [-1.38, 0.44]], r: [[-1.38, 0.44], [-1.16, 0.2], [-1.08, -0.16], [-0.98, -0.56], [-0.82, -0.84]], wl: 0.016, wr: 0.014 },
    { l: [[0.9, -1.0], [1.16, -0.66], [1.3, -0.2], [1.26, 0.1], [1.36, 0.3]], r: [[1.36, 0.3], [1.16, 0.1], [1.12, -0.22], [1.04, -0.64], [0.86, -0.96]], wl: 0.014, wr: 0.012 },
    { l: [[0.66, -1.08], [0.94, -0.76], [1.08, -0.3], [1.06, 0.06], [1.14, 0.32]], r: [[1.14, 0.32], [0.98, 0.12], [0.96, -0.28], [0.86, -0.7], [0.62, -1.04]], wl: 0.014, wr: 0.012 },
  ],
  // combed back: the shade's locks run from the far temple back over the crown,
  // and from each notch of the hairline back along the lock that tucks under there
  shade: [
    ...farShade(
      [[0.3, -1.85], [0.95, -1.5], [1.36, -0.9], [1.5, -0.2], [1.45, 0.5]],
      1.0,
      [
        [[[0.98, -0.62], [0.76, -1.1], [0.36, -1.42]], 0.22],
        [[[0.92, -0.2], [0.84, -0.66], [0.6, -1.0]], 0.16],
      ],
      -0.05
    ),
    lockShape(broad([KING_NOTCH[1] as P, [0.1, -1.22], [-0.24, -1.38], [-0.64, -1.4]], 0.13, -0.04)),
    lockShape(broad([KING_NOTCH[0] as P, [-0.56, -1.08], [-0.9, -1.06], [-1.16, -0.84]], 0.12, -0.04)),
  ],
  strands: [],
  loose: [],
};

/**
 * The noble (the duke's look): black hair slicked straight back from a
 * widow's peak, close to the skull, with no fringe at all.
 */
SHEETS.noble = {
  ...DUKE,
  // close to the skull on top, combed back into points behind
  dome: [[-1.0, 0.3], [-1.2, -0.1], [-1.4, -0.46], [-1.66, -0.62], [-1.32, -0.8], [-1.6, -1.06], [-1.16, -1.2], [-0.62, -1.5], [0.1, -1.56], [0.66, -1.32], [0.92, -0.9], [0.96, -0.4], [0.92, -0.1]],
  hairline: [[0.92, -0.1], [0.88, -0.62], [0.52, -1.0], [0.2, -0.86], [-0.14, -1.02], [-0.58, -0.94], [-0.9, -0.6], [-1.0, -0.12], [-1.0, 0.3]],
  bare: true,
  fringe: [],
  combed: [
    [[0.62, -0.98], [0.3, -1.36], [-0.3, -1.54], [-0.84, -1.36]],
    [[0.22, -0.92], [-0.12, -1.24], [-0.66, -1.3], [-1.06, -1.02]],
    [[-0.2, -1.0], [-0.6, -1.06], [-1.0, -0.8], [-1.16, -0.4]],
    [[0.8, -0.7], [0.72, -1.1], [0.4, -1.46]],
  ],
  crown: [tuft(DOME, 0.2, 0.06, 0.22), tuft(DOME, 0.33, 0.05, 0.2)],
  temple: [],
  behind: NOBLE_BEHIND,
  // the far side, and the hair swept back behind the near temple, in the lee of the comb
  shade: [
    ...farShade([[0.1, -1.75], [0.75, -1.5], [1.1, -0.9], [1.14, -0.3], [1.05, 0.3]], 0.6, [[[[0.86, -0.62], [0.66, -1.12], [0.3, -1.42]], 0.18]], -0.04),
    [[-1.4, -1.0], [-1.04, -1.1], [-1.1, -0.86], [-0.9, -0.72], [-1.06, -0.5], [-0.94, -0.3], [-1.14, 0.4], [-1.4, 0.4]]],
  strands: [],
  loose: [],
};

/**
 * The goddess: the biggest eyes in the cast, a fringe parted in the middle
 * and falling away to both temples, two long locks in front of the shoulders,
 * hair to the waist with a wavy hem, and a halo.
 */
const G: P = [0.05, -1.62];
SHEETS.goddess = {
  ...HEROINE,
  near: bigger(HEROINE.near, 1.1),
  far: bigger(HEROINE.far, 1.1),
  fringe: [
    { l: [G, [-0.5, -1.5], [-0.92, -0.95], [-1.06, -0.35], [-0.95, 0.2]], r: [[-0.95, 0.2], [-0.84, -0.22], [-0.62, -0.66], [-0.3, -1.02], [0.02, -1.2], G], wl: 0.02, wr: 0.016 },
    { l: [G, [0.55, -1.45], [0.9, -0.9], [0.98, -0.3], [0.9, 0.1]], r: [[0.9, 0.1], [0.8, -0.28], [0.6, -0.7], [0.34, -1.02], [0.08, -1.2], G], wl: 0.02, wr: 0.016 },
  ],
  temple: [
    { l: [[-0.9, -0.9], [-1.12, -0.2], [-1.16, 0.8], [-1.06, 1.8], [-1.14, 2.6], [-1.02, 3.4]], r: [[-1.02, 3.4], [-0.9, 2.6], [-0.86, 1.8], [-0.92, 0.8], [-0.9, 0.0], [-0.74, -0.8]], wl: 0.02, wr: 0.016 },
    { l: [[0.8, -0.9], [0.98, -0.2], [1.04, 0.8], [0.98, 1.8], [1.06, 2.6], [0.98, 3.4]], r: [[0.98, 3.4], [0.86, 2.6], [0.8, 1.8], [0.84, 0.8], [0.8, 0.0], [0.68, -0.8]], wl: 0.016, wr: 0.014 },
  ],
  // parted in the middle: the forehead shows between the two locks, up to the parting
  hairline: [[1.0, -0.3], [0.9, -0.78], [0.52, -1.08], [0.05, -1.2], [-0.45, -1.1], [-0.86, -0.84], [-1.08, -0.3], [-1.14, 0.1]],
  bare: true,
  crown: SOFT_TUFTS,
  shade: farShade(
    [[0.2, -1.95], [0.85, -1.6], [1.15, -0.9], [1.25, 0.0], [1.3, 1.0], [1.35, 3.0]],
    0.8,
    [[[[0.25, -1.62], [0.6, -1.3], [0.82, -0.8], [0.88, -0.3]], 0.18]]
  ),
  loose: [],
  halo: true,
  back: {
    far: [[1.03, -0.1], [1.22, 0.8], [1.32, 2.0], [1.42, 3.4], [1.46, 4.5], [1.3, 5.0]],
    near: [[-1.5, 5.0], [-1.74, 4.3], [-1.68, 3.1], [-1.56, 1.9], [-1.44, 0.9], [-1.2, 0.3]],
    hem: [[1.0, 4.78], [0.66, 5.06], [0.3, 4.82], [-0.06, 5.1], [-0.44, 4.84], [-0.8, 5.08], [-1.16, 4.84]],
    deep: [[-1.1, 0.4], [-0.5, 0.9], [0.4, 0.8], [0.95, 0.3], [1.05, 4.2], [-1.25, 4.2]],
    strands: [
      [[-1.25, 0.5], [-1.45, 1.6], [-1.32, 2.6], [-1.5, 3.6], [-1.4, 4.7]],
      [[-0.9, 0.9], [-1.0, 2.0], [-0.86, 3.0], [-1.0, 4.0], [-0.9, 4.9]],
      [[0.9, 0.6], [1.02, 1.7], [0.92, 2.8], [1.08, 3.8], [0.98, 4.8]],
    ],
    flicks: [],
  },
};

// the villainess's far side cut along her swept fringe, not down a straight edge
const VILLAINESS = SHEETS.villainess as Sheet;
VILLAINESS.shade = [
  ...farShade([[0.4, -1.95], [0.95, -1.55], [1.25, -0.8], [1.3, 0.2], [1.25, 1.0]], 0.72, [[[[0.4, -1.6], [0.7, -1.25], [0.86, -0.7], [0.9, -0.2]], 0.18]]),
  ...VILLAINESS.shade.slice(1),
];

/** An old man's eyes: the duke's, opened less, under a heavier lid. */
export const ELDER_EYES = { near: openEye(TRACED.duke.near, 1.3), far: openEye(TRACED.duke.far, 1.3) };

/**
 * The head each named character is drawn with, by the look's name in
 * looks.ts: the leads have heads of their own. (A look that names one of
 * these as its `sheet` gets it the same way.)
 */
export const NAMED: Record<string, string> = {
  kaito: "kaito",
  adventurer: "kaito",
  takeru: "hero",
  heartthrob: "hero",
  king: "king",
  goddess: "goddess",
  duke: "noble",
};

/** Characters without a sheet of their own borrow the one nearest their hairstyle. */
export const BORROWED: Record<string, string> = {
  swept: "villainess",
  fluffy: "heroine",
  messy: "duke",
  parted: "prince",
  hime: "straight",
  wispy: "straight",
};
