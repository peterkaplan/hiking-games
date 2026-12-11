import { printing, styleNow } from "./style";
import type { ExprSpec } from "../engine/vocab";
import { clamp, TAU } from "../engine/util";
import { KEY, mixColor } from "./cel";
import { drawBehind, drawMouth, EYE_LINE, type Fall, FACE_SCALE, type FaceState, lidOf } from "./head";
import type { CharState, Look } from "./looks";
import { brush, flat, type P, pen, smooth, spline, trace } from "./pen";
import { type Behind, LONG_BEHIND, SHORT_BEHIND } from "./sheets";

/**
 * Designed heads. Each head here is one character design drawn on its own:
 * its skull and jaw, the shape of its eyes, its hair lock by lock. Nothing is
 * shared between them but the painting: the code fills, shades and inks what
 * the design gives it, and moves the lids, brows and mouth between the key
 * shapes of each emotion. A grown woman, an old woman and a man are three
 * drawings, not one face with lines added.
 *
 * Coordinates are face units: origin on the eye line at the middle of the
 * face, the face 1.6 wide, y down, the character looking to screen right.
 */

type Ctx2D = CanvasRenderingContext2D;

/** A tapering lock of hair: one edge from root to tip, the other from the tip back. */
type Lock = { out: P[]; back: P[] };

type EyeDesign = {
  /** half the width of the eye, and the unit its lids are drawn in */
  a: number;
  b: number;
  /** how far the outer corner sits below (+) or above (-) the inner one, in b */
  tilt: number;
  /** upper lid, inner corner to outer, and lower lid, outer back toward the inner */
  upper: P[];
  lower: P[];
  /** thickness of the lash along the upper lid, in b */
  lash: number[];
  flick: boolean;
  iris: { rx: number; ry: number; cy: number };
  /** how far above the lid its fold is drawn, in b; 0 for none */
  fold: number;
  /** a heavy lid that hangs over the outer corner */
  hood?: boolean;
  /** draw the whole lower lid as a line */
  lowerLine?: boolean;
};

type BrowDesign = { pts: P[]; w: number[] };

type Design = {
  near: P;
  far: P;
  farScale: number;
  eye: EyeDesign;
  brow: BrowDesign;
  /** far temple, cheek, chin, jaw, near temple */
  contour: P[];
  /** how far along the contour the chin is, 0..1 */
  chin: number;
  /** the plane of the face turned from the light */
  sideShade: P[];
  ear?: P[];
  nose: "tip" | "fine" | "bridge";
  nosePt: P;
  mouth: P;
  /** neck edges, top to shoulder: near side, far side */
  neck: [P[], P[]];
  hairBack: P[][];
  backLocks: Lock[];
  cap: P[];
  locks: Lock[];
  /** shadow shapes inside the hair */
  hairShade: P[][];
  /** the band of light across the crown, as short strokes laid along the fall of the hair */
  shine: P[][];
  /** drawn lines inside the hair: strands, the parting */
  strands: P[][];
  /** strokes of another tone, such as grey at the temples */
  streak?: P[][];
  bun?: { x: number; y: number; r: number };
  /** lines of age, drawn as structure */
  creases?: P[][];
  earring?: P;
  lip?: string;
  /** the same hair seen from behind */
  behind: Behind;
  /** long hair down the back, as seen from behind */
  fall?: Fall;
};

// ------------------------------------------------------------------ designs

/** Rin's hair from behind: the long cut over a fall that reaches the shoulder blades, as her back hair does from the front. */
const LADY_FALL: Fall = { profile: [[0.3, 1.18], [1.0, 1.24], [1.8, 1.3], [2.5, 1.32], [3.05, 1.24]] };

/**
 * Madam Vale's from behind: drawn up off the nape into the knot, so her locks
 * gather under it instead of parting at the crown; close to the skull, the ears
 * and the nape bare, the hairline at the nape in short wisps.
 */
const DOWAGER_BEHIND: Behind = {
  skull: [[-0.9, 0.7], [-0.98, 0.4], [-1.0, -0.1], [-1.08, -0.62], [-1.1, -1.1], [-0.7, -1.56], [0.04, -1.7], [0.74, -1.52], [1.08, -1.08], [1.08, -0.6], [1.0, -0.1], [0.98, 0.4], [0.9, 0.7]],
  nape: [[0.9, 0.7], [0.72, 0.84], [0.54, 0.76], [0.34, 0.9], [0.14, 0.78], [-0.06, 0.92], [-0.26, 0.78], [-0.46, 0.88], [-0.66, 0.76], [-0.9, 0.7]],
  sides: [
    { tip: [-1.12, -0.36], wide: 0.42, bow: 0.16 },
    { tip: [-1.02, 0.34], wide: 0.4, bow: 0.12 },
    { tip: [1.02, 0.34], wide: 0.4, bow: 0.12 },
    { tip: [1.12, -0.34], wide: 0.42, bow: 0.16 },
  ],
  edge: [[-1.6, 0.1], [-1.02, 0.34], [-0.62, -0.12], [-0.42, 0.62], [-0.14, 0.0], [0.08, 0.74], [0.3, -0.02], [0.52, 0.64], [0.76, -0.1], [1.02, 0.34], [1.6, 0.1]],
  ears: true,
  whorl: [0.04, -1.06],
};

/** Mr Crane's from behind: the short cut, combed, so its tips lie close to the skull and its points at the nape are short. */
const COUNSEL_BEHIND: Behind = {
  ...SHORT_BEHIND,
  nape: [[0.9, 0.86], [0.72, 1.04], [0.52, 1.18], [0.36, 1.06], [0.14, 1.24], [-0.06, 1.08], [-0.28, 1.22], [-0.46, 1.06], [-0.68, 1.14], [-0.9, 0.86]],
  sides: [
    { tip: [-1.14, -0.5], wide: 0.5, bow: 0.24 },
    { tip: [-1.06, 0.12], wide: 0.46, bow: 0.18 },
    { tip: [-1.0, 0.62], wide: 0.44, bow: 0.13 },
    { tip: [1.01, 0.62], wide: 0.44, bow: 0.13 },
    { tip: [1.08, 0.14], wide: 0.46, bow: 0.18 },
    { tip: [1.13, -0.46], wide: 0.5, bow: 0.24 },
  ],
};

/** Rin: early twenties. A soft oval, large gentle eyes whose outer corners fall, long dark hair parted off-centre. */
const LADY: Design = {
  near: [-0.3, 0.1],
  far: [0.57, 0.1],
  farScale: 0.8,
  eye: {
    a: 0.25,
    b: 0.24,
    tilt: 0.1,
    upper: [[-1, 0.14], [-0.6, -0.5], [-0.05, -0.74], [0.55, -0.6], [1, -0.02]],
    lower: [[0.95, 0.2], [0.5, 0.66], [-0.12, 0.74], [-0.72, 0.5]],
    lash: [0.05, 0.15, 0.2, 0.24, 0.16],
    flick: true,
    iris: { rx: 0.6, ry: 0.84, cy: 0.02 },
    fold: 0.3,
  },
  brow: { pts: [[-0.9, -1.26], [-0.2, -1.5], [0.5, -1.5], [1.2, -1.2]], w: [0, 0.03, 0.034, 0.022, 0] },
  contour: [
    [0.78, -0.72],
    [0.845, -0.36],
    [0.835, -0.08],
    [0.8, 0.1],
    [0.815, 0.3],
    [0.775, 0.54],
    [0.665, 0.74],
    [0.525, 0.88],
    [0.39, 0.96],
    [0.27, 0.995],
    [0.15, 1.0],
    [0.03, 0.97],
    [-0.13, 0.895],
    [-0.33, 0.775],
    [-0.52, 0.63],
    [-0.66, 0.42],
    [-0.73, 0.12],
    [-0.75, -0.4],
  ],
  chin: 0.56,
  sideShade: [[-0.8, -0.5], [-0.62, -0.2], [-0.56, 0.2], [-0.5, 0.52], [-0.3, 0.74], [-0.02, 0.91], [0.2, 1.0], [0.0, 1.1], [-0.5, 0.92], [-0.9, 0.5]],
  nose: "tip",
  nosePt: [0.33, 0.44],
  mouth: [0.21, 0.69],
  neck: [
    [[-0.52, 0.5], [-0.5, 1.1], [-0.5, 1.6], [-0.6, 1.98], [-0.92, 2.3], [-1.4, 2.5]],
    [[0.14, 0.9], [0.12, 1.3], [0.14, 1.66], [0.26, 2.0], [0.58, 2.3], [1.04, 2.5]],
  ],
  hairBack: [
    [[0.9, -0.5], [0.98, 0.2], [1.02, 1.0], [0.96, 1.8], [0.7, 2.3], [0.2, 2.5], [-0.5, 2.5], [-1.1, 2.3], [-1.4, 1.6], [-1.42, 0.8], [-1.34, 0.0], [-1.2, -0.7], [-0.4, -1.2], [0.5, -1.1]],
  ],
  backLocks: [
    { out: [[-1.3, 1.2], [-1.46, 1.9], [-1.4, 2.5], [-1.56, 3.0]], back: [[-1.56, 3.0], [-1.2, 2.7], [-1.06, 2.2], [-1.0, 1.6]] },
    { out: [[-0.9, 2.0], [-0.86, 2.6], [-0.98, 3.1]], back: [[-0.98, 3.1], [-0.62, 2.8], [-0.5, 2.3]] },
    { out: [[0.76, 1.6], [0.96, 2.2], [0.9, 2.76], [1.06, 3.1]], back: [[1.06, 3.1], [0.64, 2.86], [0.44, 2.4], [0.4, 2.0]] },
    { out: [[-0.3, 2.2], [-0.2, 2.7], [-0.3, 3.0]], back: [[-0.3, 3.0], [0.0, 2.8], [0.12, 2.3]] },
  ],
  cap: [
    [0.84, -0.2],
    [0.93, -0.76],
    [0.79, -1.3],
    [0.42, -1.62],
    [-0.1, -1.73],
    [-0.62, -1.6],
    [-1.06, -1.22],
    [-1.27, -0.6],
    [-1.26, 0.1],
    [-1.16, 0.7],
    [-0.9, 0.5],
    [-0.8, -0.2],
    [-0.62, -0.7],
    [-0.2, -0.98],
    [0.34, -1.02],
    [0.62, -0.84],
    [0.8, -0.5],
  ],
  locks: [
    // the far side falls past the temple to the cheek
    { out: [[0.4, -1.1], [0.74, -0.9], [0.92, -0.42], [0.93, 0.1], [0.84, 0.58]], back: [[0.84, 0.58], [0.8, 0.1], [0.76, -0.36], [0.6, -0.76], [0.38, -0.98]] },
    // a short lock over the far brow
    { out: [[0.4, -1.06], [0.58, -0.9], [0.68, -0.6], [0.66, -0.3]], back: [[0.66, -0.3], [0.55, -0.52], [0.48, -0.8], [0.38, -0.96]] },
    // the long lock that frames the near cheek, in front of the ear
    { out: [[0.36, -1.1], [-0.2, -1.22], [-0.68, -0.98], [-0.9, -0.5], [-0.93, 0.0], [-0.86, 0.5], [-0.7, 0.9]], back: [[-0.7, 0.9], [-0.74, 0.5], [-0.72, 0.0], [-0.64, -0.4], [-0.46, -0.72], [-0.1, -0.94], [0.36, -1.0]] },
    // the fringe: four clumps rooted along the hairline, all falling toward the near brow, no two alike
    { out: [[0.52, -1.08], [0.44, -0.8], [0.34, -0.5], [0.23, -0.27]], back: [[0.23, -0.27], [0.15, -0.5], [0.13, -0.8], [0.2, -1.08]] },
    { out: [[0.26, -1.1], [0.14, -0.8], [0.0, -0.44], [-0.13, -0.14]], back: [[-0.13, -0.14], [-0.2, -0.44], [-0.21, -0.8], [-0.16, -1.1]] },
    { out: [[-0.1, -1.1], [-0.22, -0.78], [-0.38, -0.46], [-0.52, -0.22]], back: [[-0.52, -0.22], [-0.52, -0.5], [-0.46, -0.8], [-0.36, -1.06]] },
    { out: [[0.08, -1.08], [0.02, -0.84], [-0.03, -0.64]], back: [[-0.03, -0.64], [-0.06, -0.84], [-0.04, -1.08]] },
  ],
  hairShade: [
    [[-1.3, -0.7], [-1.0, -0.9], [-0.94, -0.3], [-1.0, 0.3], [-0.96, 0.8], [-1.3, 0.8]],
    [[0.74, -1.4], [0.98, -0.9], [0.98, -0.2], [0.86, -0.2], [0.84, -0.8], [0.66, -1.2]],
  ],
  shine: [
    [[-1.1, -0.9], [-1.02, -1.04], [-0.9, -1.16]],
    [[-0.92, -0.84], [-0.8, -1.02], [-0.66, -1.16]],
    [[-0.66, -0.98], [-0.52, -1.16], [-0.4, -1.26]],
    [[-0.34, -1.12], [-0.22, -1.26], [-0.1, -1.32]],
    [[0.5, -1.3], [0.62, -1.18], [0.7, -1.0]],
    [[0.66, -1.26], [0.78, -1.1], [0.83, -0.92]],
  ],
  strands: [
    [[0.38, -1.06], [0.3, -1.4], [0.16, -1.68]],
    [[0.34, -1.1], [-0.3, -1.42], [-0.9, -1.2], [-1.18, -0.6]],
    [[0.44, -1.1], [0.7, -1.3], [0.86, -0.96]],
    [[-1.1, 0.2], [-1.2, 0.9], [-1.14, 1.5]],
  ],
  behind: LONG_BEHIND,
  fall: LADY_FALL,
};

/** Madam Vale: sixties. A long face with high cheekbones and a firm chin, narrow lidded eyes that slant up, silver hair drawn back off the brow. */
const DOWAGER: Design = {
  near: [-0.31, 0.0],
  far: [0.55, 0.0],
  farScale: 0.8,
  eye: {
    a: 0.225,
    b: 0.158,
    tilt: -0.3,
    upper: [[-1, 0.26], [-0.6, -0.4], [-0.05, -0.7], [0.55, -0.64], [1, -0.06]],
    lower: [[0.95, 0.1], [0.5, 0.56], [-0.12, 0.64], [-0.72, 0.5]],
    lash: [0.06, 0.2, 0.26, 0.3, 0.22],
    flick: true,
    iris: { rx: 0.5, ry: 1.02, cy: 0.0 },
    fold: 0.5,
    hood: true,
  },
  brow: { pts: [[-0.86, -1.5], [-0.1, -2.1], [0.6, -2.16], [1.24, -1.6]], w: [0, 0.026, 0.026, 0.016, 0] },
  contour: [
    [0.76, -0.74],
    [0.835, -0.38],
    [0.82, -0.08],
    [0.775, 0.1],
    [0.805, 0.3],
    [0.74, 0.52],
    [0.655, 0.72],
    [0.6, 0.88],
    [0.5, 1.0],
    [0.37, 1.13],
    [0.25, 1.2],
    [0.12, 1.185],
    [-0.06, 1.08],
    [-0.28, 0.93],
    [-0.48, 0.75],
    [-0.62, 0.5],
    [-0.72, 0.16],
    [-0.75, -0.4],
  ],
  chin: 0.58,
  sideShade: [[-0.8, -0.5], [-0.62, -0.16], [-0.54, 0.2], [-0.46, 0.5], [-0.3, 0.84], [-0.04, 1.06], [0.24, 1.2], [0.0, 1.3], [-0.5, 1.1], [-0.9, 0.5]],
  ear: [[-0.74, -0.14], [-0.86, -0.24], [-0.97, -0.1], [-0.98, 0.14], [-0.9, 0.38], [-0.8, 0.46], [-0.74, 0.34]],
  nose: "fine",
  nosePt: [0.36, 0.46],
  mouth: [0.22, 0.79],
  neck: [
    [[-0.5, 0.5], [-0.46, 1.1], [-0.46, 1.6], [-0.56, 1.98], [-0.88, 2.3], [-1.36, 2.5]],
    [[0.14, 0.9], [0.1, 1.3], [0.12, 1.66], [0.24, 2.0], [0.56, 2.3], [1.02, 2.5]],
  ],
  hairBack: [[[-0.5, -1.3], [-1.0, -1.1], [-1.22, -0.5], [-1.16, 0.0], [-0.98, 0.18], [-0.7, 0.1], [-0.5, -0.3]]],
  backLocks: [],
  cap: [
    [0.84, -0.3],
    [0.9, -0.8],
    [0.75, -1.3],
    [0.38, -1.58],
    [-0.12, -1.67],
    [-0.64, -1.54],
    [-1.05, -1.17],
    [-1.21, -0.62],
    [-1.17, -0.16],
    [-1.1, 0.06],
    [-1.02, -0.1],
    [-0.98, -0.26],
    [-0.86, -0.4],
    [-0.74, -0.6],
    [-0.5, -0.86],
    [-0.12, -1.02],
    [0.16, -0.98],
    [0.27, -0.84],
    [0.42, -0.98],
    [0.66, -0.84],
    [0.8, -0.56],
  ],
  locks: [],
  hairShade: [
    [[-1.24, -0.7], [-0.96, -0.86], [-0.86, -0.3], [-0.92, 0.3], [-1.2, 0.4]],
    [[0.7, -1.4], [0.96, -0.9], [0.92, -0.3], [0.8, -0.56], [0.7, -0.9], [0.5, -1.06]],
  ],
  shine: [
    [[-1.06, -0.86], [-0.96, -1.02], [-0.84, -1.14]],
    [[-0.86, -0.82], [-0.72, -1.04], [-0.58, -1.18]],
    [[-0.54, -1.02], [-0.4, -1.2], [-0.26, -1.28]],
    [[0.46, -1.3], [0.6, -1.18], [0.68, -1.02]],
  ],
  strands: [
    [[0.27, -0.86], [0.1, -1.3], [-0.3, -1.62]],
    [[-0.1, -1.0], [-0.4, -1.36], [-0.86, -1.44]],
    [[-0.5, -0.86], [-0.8, -1.1], [-1.12, -1.0]],
    [[-0.74, -0.56], [-0.98, -0.66], [-1.2, -0.5]],
    [[0.44, -0.98], [0.5, -1.3], [0.34, -1.58]],
    [[0.66, -0.84], [0.8, -1.1], [0.74, -1.3]],
  ],
  bun: { x: -0.86, y: -1.5, r: 0.52 },
  creases: [
    // the fold from the nose past the corner of the mouth
    [[0.08, 0.5], [-0.02, 0.66], [0.0, 0.84]],
    // under the near eye: one line ages a face, five make a mask
    [[-0.5, 0.25], [-0.32, 0.3], [-0.14, 0.25]],
  ],
  earring: [-0.85, 0.57],
  lip: "#8e3a4e",
  behind: DOWAGER_BEHIND,
};

/** Mr Crane: fifties. A long face with a square jaw, small level eyes behind glasses, short hair parted at the side and grey at the temple. */
const COUNSEL: Design = {
  near: [-0.32, 0.0],
  far: [0.56, 0.0],
  farScale: 0.8,
  eye: {
    a: 0.2,
    b: 0.15,
    tilt: -0.06,
    upper: [[-1, 0.2], [-0.6, -0.44], [-0.05, -0.62], [0.55, -0.54], [1, 0.0]],
    lower: [[0.95, 0.18], [0.5, 0.56], [-0.12, 0.6], [-0.72, 0.42]],
    lash: [0.1, 0.22, 0.28, 0.28, 0.16],
    flick: false,
    iris: { rx: 0.52, ry: 0.94, cy: 0.0 },
    fold: 0.45,
    lowerLine: true,
  },
  brow: { pts: [[-0.96, -1.62], [-0.2, -1.84], [0.6, -1.8], [1.2, -1.48]], w: [0.02, 0.05, 0.05, 0.032, 0] },
  contour: [
    [0.8, -0.74],
    [0.86, -0.36],
    [0.845, -0.08],
    [0.8, 0.12],
    [0.815, 0.34],
    [0.775, 0.6],
    [0.71, 0.84],
    [0.6, 1.04],
    [0.47, 1.18],
    [0.32, 1.25],
    [0.15, 1.26],
    [0.0, 1.22],
    [-0.2, 1.1],
    [-0.42, 0.95],
    [-0.6, 0.78],
    [-0.68, 0.5],
    [-0.74, 0.14],
    [-0.77, -0.4],
  ],
  chin: 0.57,
  sideShade: [[-0.82, -0.5], [-0.62, -0.14], [-0.55, 0.2], [-0.5, 0.5], [-0.42, 0.78], [-0.2, 1.0], [0.0, 1.16], [0.16, 1.26], [-0.1, 1.36], [-0.6, 1.1], [-0.9, 0.5]],
  ear: [[-0.74, -0.16], [-0.87, -0.28], [-0.99, -0.12], [-1.0, 0.16], [-0.92, 0.42], [-0.8, 0.5], [-0.73, 0.36]],
  nose: "fine",
  nosePt: [0.38, 0.52],
  mouth: [0.2, 0.86],
  neck: [
    [[-0.5, 0.6], [-0.44, 1.2], [-0.44, 1.64], [-0.54, 2.0], [-0.86, 2.3], [-1.34, 2.5]],
    [[0.2, 1.0], [0.16, 1.36], [0.18, 1.68], [0.3, 2.0], [0.62, 2.3], [1.08, 2.5]],
  ],
  hairBack: [[[-0.5, -1.3], [-1.0, -1.1], [-1.21, -0.5], [-1.16, 0.02], [-1.0, 0.26], [-0.78, 0.3], [-0.6, 0.1], [-0.5, -0.3]]],
  backLocks: [],
  cap: [
    [0.86, -0.36],
    [0.92, -0.8],
    [0.77, -1.3],
    [0.4, -1.58],
    [-0.12, -1.66],
    [-0.64, -1.53],
    [-1.04, -1.15],
    [-1.19, -0.6],
    [-1.15, -0.14],
    [-1.09, 0.08],
    [-1.03, -0.08],
    [-0.99, -0.24],
    [-0.88, -0.38],
    [-0.8, -0.34],
    [-0.76, -0.1],
    [-0.7, -0.44],
    [-0.56, -0.8],
    [-0.3, -0.98],
    [0.1, -1.06],
    [0.5, -1.0],
    [0.74, -0.78],
    [0.84, -0.52],
  ],
  locks: [
    // combed across from the parting, lifting off the brow at the far side
    { out: [[-0.36, -1.0], [0.0, -1.26], [0.5, -1.2], [0.82, -0.9], [0.9, -0.6]], back: [[0.9, -0.6], [0.72, -0.78], [0.44, -0.94], [0.06, -0.98], [-0.32, -0.94]] },
    { out: [[-0.32, -0.98], [0.1, -1.04], [0.44, -0.9], [0.56, -0.7]], back: [[0.56, -0.7], [0.32, -0.82], [0.0, -0.9], [-0.3, -0.92]] },
  ],
  hairShade: [
    [[-1.22, -0.7], [-0.96, -0.86], [-0.9, -0.3], [-0.98, 0.3], [-1.2, 0.4]],
    [[0.72, -1.4], [0.98, -0.9], [0.94, -0.36], [0.82, -0.6], [0.7, -0.9], [0.5, -1.1]],
  ],
  shine: [
    [[-0.16, -1.2], [0.06, -1.34], [0.3, -1.36]],
    [[0.14, -1.18], [0.36, -1.26], [0.56, -1.2]],
    [[0.5, -1.3], [0.64, -1.2], [0.72, -1.06]],
  ],
  strands: [
    [[-0.36, -1.0], [-0.5, -1.36], [-0.44, -1.62]],
    [[-0.3, -1.0], [0.1, -1.44], [0.6, -1.36]],
    [[-0.44, -0.98], [-0.86, -1.1], [-1.12, -0.7]],
    [[-0.6, -0.8], [-0.9, -0.76], [-1.14, -0.36]],
  ],
  streak: [
    [[-0.94, -0.8], [-0.8, -0.66], [-0.73, -0.48]],
    [[-1.04, -0.66], [-0.92, -0.52], [-0.86, -0.36]],
    [[-1.1, -0.46], [-1.02, -0.32], [-0.99, -0.18]],
  ],
  // no lines down the cheeks: at this size they read as scratches, not age
  creases: [],
  behind: COUNSEL_BEHIND,
};

const DESIGNS: Record<string, Design> = { lady: LADY, dowager: DOWAGER, counsel: COUNSEL };

export const designOf = (look: Look): Design | undefined => (look.design ? DESIGNS[look.design] : undefined);

// ------------------------------------------------------------------ painting

const toFace = (ctx: Ctx2D) => {
  ctx.translate(0, EYE_LINE);
  ctx.scale(FACE_SCALE, FACE_SCALE);
};

const lockPoly = (lock: Lock, sway: number): P[] => {
  const swing = (pts: P[], tipLast: boolean): P[] =>
    pts.map(([x, y], i): P => {
      const t = tipLast ? i / Math.max(1, pts.length - 1) : 1 - i / Math.max(1, pts.length - 1);
      return [x + sway * t * t * 0.1, y];
    });
  return [...smooth(swing(lock.out, true), 8), ...smooth(swing(lock.back, false), 8)];
};

const hairInk = (look: Look) => (printing() ? look.hairLine : mixColor(look.hairShade, "#2a1626", 0.5));

/** Several shapes painted as one mass: every outline first, then every fill, so no seam shows between them. */
const mass = (ctx: Ctx2D, shapes: P[][], fill: string, line: string, width: number) => {
  ctx.lineJoin = "round";
  ctx.strokeStyle = line;
  ctx.lineWidth = width;
  for (const shape of shapes) {
    ctx.beginPath();
    trace(ctx, shape);
    ctx.closePath();
    ctx.stroke();
  }
  for (const shape of shapes) {
    flat(ctx, shape, fill);
  }
};

const clipTo = (ctx: Ctx2D, shapes: P[][]) => {
  ctx.beginPath();
  for (const shape of shapes) {
    trace(ctx, shape);
    ctx.closePath();
  }
  ctx.clip();
};

/**
 * The neck seen from behind, under a head seen from behind: straight down the
 * middle, the hair throwing its shadow on the nape in the shape of its points.
 */
const drawNapeNeck = (ctx: Ctx2D, look: Look, d: Design) => {
  const side: P[] = [[0.42, 0.4], [0.4, 1.1], [0.42, 1.6], [0.54, 1.98], [0.88, 2.3], [1.36, 2.5]];
  const left = spline(side.map(([x, y]): P => [-x, y]), false, 8);
  const right = spline(side, false, 8);
  const neck: P[] = [...left, ...right.slice().reverse()];
  flat(ctx, neck, look.skin);
  ctx.save();
  clipTo(ctx, [neck]);
  // the hair's shadow, cut to its points and dropped a little below them
  flat(ctx, [[-1.4, -1], [1.4, -1], ...d.behind.nape.map(([x, y]): P => [x, y + 0.16])], look.skinShade);
  ctx.restore();
  brush(ctx, left.slice(0, Math.round(left.length * 0.8)), { w: [0, 0.015, 0.013, 0], color: look.skinLine });
  brush(ctx, right.slice(0, Math.round(right.length * 0.8)), { w: [0, 0.015, 0.013, 0], color: look.skinLine });
};

/** Hair and neck: what sits behind the shoulders. `behind`: the head is seen from behind, and only its neck is drawn here. */
export const drawPortraitBack = (ctx: Ctx2D, look: Look, d: Design, sway: number, behind = false) => {
  ctx.save();
  toFace(ctx);
  if (behind && styleNow() !== "manga") {
    drawNapeNeck(ctx, look, d);
    ctx.restore();
    return;
  }
  const line = hairInk(look);
  const shapes = [...d.hairBack.map((s) => spline(s, true, 8)), ...d.backLocks.map((l) => lockPoly(l, sway))];
  if (d.bun) {
    const { x, y, r } = d.bun;
    shapes.push(spline([[x - r, y], [x - r * 0.72, y - r * 0.7], [x, y - r], [x + r * 0.74, y - r * 0.66], [x + r, y + r * 0.1], [x + r * 0.6, y + r * 0.8], [x - r * 0.2, y + r * 0.94], [x - r * 0.8, y + r * 0.6]], true, 8));
  }
  mass(ctx, shapes, look.hair, line, 0.05);
  ctx.save();
  clipTo(ctx, shapes);
  // hair behind the head is in the head's own shadow
  ctx.fillStyle = look.hairShade;
  ctx.beginPath();
  ctx.ellipse(-0.05, 0.9, 1.5, 1.5, 0, 0, TAU);
  ctx.fill();
  if (d.bun) {
    const { x, y, r } = d.bun;
    flat(ctx, spline([[x - r, y + r * 0.1], [x - r * 0.3, y + r * 0.4], [x + r * 0.5, y + r * 0.2], [x + r, y + r * 0.4], [x + r, y + r * 1.2], [x - r, y + r * 1.2]], true, 8), look.hairShade);
    flat(ctx, spline([[x - r * 0.5, y - r * 0.62], [x - r * 0.1, y - r * 0.78], [x + r * 0.2, y - r * 0.66], [x - r * 0.1, y - r * 0.5]], true, 6), look.hairLight);
    for (const k of [0.34, 0.66]) {
      pen(ctx, smooth([[x - r * 0.9, y + r * (k - 0.5)], [x - r * 0.2, y - r * (0.9 - k)], [x + r * 0.7, y - r * (0.5 - k * 0.6)]], 8), { w: 0.016, color: line, in: 0.3, out: 0.3, alpha: 0.8 });
    }
  }
  // long hair catches the light again where it falls clear of the shoulders
  for (const lock of d.backLocks) {
    const poly = lockPoly(lock, sway);
    ctx.save();
    clipTo(ctx, [poly]);
    flat(ctx, poly.map(([x, y]): P => [x + 0.07, y - 0.1]), look.hair);
    ctx.restore();
  }
  ctx.restore();
  for (const lock of d.backLocks) {
    pen(ctx, smooth(lock.back, 8), { w: 0.016, color: line, in: 0.2, out: 0.4, alpha: 0.7 });
  }
  // the neck comes down from behind the jaw, not from under the chin
  const [nearSide, farSide] = d.neck;
  const neck: P[] = [...spline(nearSide, false, 8), ...spline(farSide.slice().reverse(), false, 8)];
  flat(ctx, neck, look.skin);
  ctx.save();
  clipTo(ctx, [neck]);
  const chinY = Math.max(...d.contour.map((p) => p[1]));
  // the jaw throws one hard shadow, its edge following the chin
  flat(ctx, spline([[-1.2, 0.3], [0.6, 0.3], [0.5, chinY - 0.14], [0.3, chinY + 0.08], [0.04, chinY + 0.17], [-0.26, chinY + 0.06], [-0.7, chinY - 0.16]], true, 8), look.skinShade);
  ctx.restore();
  brush(ctx, spline(nearSide.slice(1, 5), false, 8), { w: [0, 0.015, 0.013, 0], color: look.skinLine });
  brush(ctx, spline(farSide.slice(1, 5), false, 8), { w: [0, 0.012, 0.011, 0], color: look.skinLine });
  ctx.restore();
};

// ------------------------------------------------------------------ eyes

type Lids = { upper: P[]; lower: P[] };

/** How each emotion moves the lids, as offsets (in the eye's own units) from the eye at rest. */
const KEYS: Record<"glare" | "hood" | "wide" | "sad", { upper: P[]; lower: P[] }> = {
  // anger: the lid comes down flat and slants toward the nose
  glare: { upper: [[0, 0.06], [0, 0.46], [0, 0.48], [0, 0.18], [0, -0.18]], lower: [[0, -0.06], [0, -0.1], [0, -0.12], [0, -0.06]] },
  // contempt or calm: half shut, level
  hood: { upper: [[0, 0], [0, 0.3], [0, 0.4], [0, 0.3], [0, 0]], lower: [[0, 0], [0, -0.06], [0, -0.08], [0, -0.04]] },
  // shock: both lids pull clear of the iris
  wide: { upper: [[0, -0.03], [-0.02, -0.12], [0, -0.14], [0, -0.13], [0, -0.05]], lower: [[0, 0], [0, 0.02], [0, 0.02], [0, 0.01]] },
  // grief: the inner end lifts, the outer end falls
  sad: { upper: [[0, -0.16], [0, -0.08], [0, 0.06], [0, 0.2], [0, 0.18]], lower: [[0, 0.1], [0, 0.03], [0, 0], [0, 0]] },
};

const SHUT: Lids = { upper: [[-1, 0.2], [-0.6, 0.42], [-0.05, 0.52], [0.55, 0.44], [1, 0.2]], lower: [[0.95, 0.24], [0.5, 0.47], [-0.12, 0.55], [-0.72, 0.45]] };
const JOY: Lids = { upper: [[-1, 0.34], [-0.6, 0.0], [-0.05, -0.16], [0.55, -0.02], [1, 0.32]], lower: [[0.95, 0.34], [0.5, 0.02], [-0.12, -0.12], [-0.72, 0.06]] };

type Mood = { glare: number; hood: number; wide: number; sad: number };

/** Read the emotion off the expression: which way the lids go and how far. */
const moodOf = (spec: ExprSpec): Mood => {
  const wide = clamp((spec.open - 1) * 4);
  const shut = clamp((1 - spec.open) / 0.4);
  const cross = clamp(spec.brow);
  return {
    glare: cross * (1 - wide),
    hood: shut * (1 - cross * 0.6),
    wide,
    sad: clamp(-spec.brow) * (1 - wide * 0.5),
  };
};

/** The lids for an expression, with the upper lid `lid` of the way down (0 open, 1 shut). */
const lidsFor = (eye: EyeDesign, spec: ExprSpec, lid: number): Lids => {
  if (lid > 0.95) {
    return SHUT;
  }
  if (spec.happyEyes) {
    return JOY;
  }
  const mood = moodOf(spec);
  const move = (rest: P[], which: "upper" | "lower"): P[] =>
    rest.map(([x, y], i): P => {
      let dx = 0;
      let dy = 0;
      for (const name of ["glare", "hood", "wide", "sad"] as const) {
        const k = KEYS[name][which][i] ?? [0, 0];
        dx += k[0] * mood[name];
        dy += k[1] * mood[name];
      }
      return [x + dx, y + dy];
    });
  const upper = move(eye.upper, "upper");
  const down = lid > 0 ? upper.map(([x, y], i): P => [x, y + lid * ((SHUT.upper[i] ?? [x, y])[1] - y)]) : upper;
  return { upper: down, lower: move(eye.lower, "lower") };
};

const drawEye = (ctx: Ctx2D, look: Look, d: Design, spec: ExprSpec, lid: number, side: -1 | 1) => {
  const eye = d.eye;
  const [cx, cy] = side < 0 ? d.near : d.far;
  const a = eye.a * (side < 0 ? 1 : d.farScale);
  const b = eye.b;
  // eye units to face units: u runs toward the outer corner, whichever side that is
  const at = ([u, v]: P): P => [cx + side * u * a, cy + (v + eye.tilt * u) * b];
  const lids = lidsFor(eye, spec, lid);
  const upper = smooth(lids.upper.map(at), 10);
  const lower = smooth(lids.lower.map(at), 10);
  const lashColor = printing() ? "#000000" : mixColor(look.hairShade, "#2a1622", look.male ? 0.75 : 0.62);
  const closed = lid > 0.95 || Boolean(spec.happyEyes);
  if (!closed) {
    const opening = [...upper, ...lower];
    // the white is never pure: a warm paper white, with the lid's shadow cut hard across the top
    flat(ctx, opening, look.male ? "#f1ebe6" : "#fbf5ef");
    ctx.save();
    clipTo(ctx, [opening]);
    const iris = eye.iris;
    // a shocked iris shrinks only a little and stays hung from the upper lid: a
    // small disc loose in the white is a doll's eye, white under it is a fright
    const small = spec.iris < 1 ? 1 - (1 - clamp(spec.iris, 0.4, 1)) * 0.45 : Math.min(spec.iris, 1.1);
    const rx = iris.rx * a * (side < 0 ? 1 : 1.12) * small;
    const ry = iris.ry * b * small;
    // looking where the head is turned: a little toward screen right
    const ix = cx + a * 0.07;
    const iy = cy + (iris.cy - moodOf(spec).wide * 0.08) * b;
    const dark = mixColor(look.eyeDark, "#120a16", 0.35);
    ctx.fillStyle = look.eye;
    ctx.beginPath();
    ctx.ellipse(ix, iy, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.clip();
    // two flat tones: the upper half sits in the lid's shadow
    ctx.fillStyle = look.eyeDark;
    ctx.beginPath();
    ctx.ellipse(ix, iy - ry * 0.62, rx * 1.3, ry * 0.86, 0, 0, TAU);
    ctx.fill();
    // light coming back up through the bottom of the iris
    ctx.fillStyle = look.eyeLight;
    ctx.beginPath();
    ctx.ellipse(ix, iy + ry * 0.86, rx * 0.74, ry * 0.36, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(ix, iy - ry * 0.04, rx * 0.4, ry * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // the lid's shadow across the white and the top of the iris
    ctx.fillStyle = "rgba(70,48,96,0.3)";
    ctx.beginPath();
    trace(ctx, upper);
    trace(ctx, upper.map(([x, y]): P => [x, y + b * 0.3]).reverse(), false);
    ctx.closePath();
    ctx.fill();
    // one clean highlight toward the light, one small answer below
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(ix + rx * 0.36, iy - ry * 0.4, rx * 0.4, ry * 0.27, -0.5, 0, TAU);
    ctx.fill();
    if (!look.male) {
      ctx.beginPath();
      ctx.ellipse(ix - rx * 0.36, iy + ry * 0.44, rx * 0.13, ry * 0.09, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // the lash: a shaped stroke, thin at the nose, heaviest past the middle
  const far = side > 0 ? 0.86 : 1;
  brush(ctx, upper, { w: eye.lash.map((w) => w * b * far), color: lashColor });
  if (eye.flick && !closed) {
    const tip = at([1.26, (lids.upper.at(-1)?.[1] ?? 0) - 0.34]);
    const root = at([0.82, (lids.upper.at(-2)?.[1] ?? 0) + 0.22]);
    const end = upper.at(-1) ?? tip;
    flat(ctx, [root, end, tip], lashColor);
  }
  if (closed) {
    return;
  }
  if (eye.hood) {
    // a heavy lid: its fold runs past the outer corner and down
    pen(ctx, smooth([at([-0.7, lids.upper[1]?.[1] ?? 0]), at([0.0, (lids.upper[2]?.[1] ?? 0) - eye.fold]), at([0.8, (lids.upper[3]?.[1] ?? 0) - eye.fold * 0.5]), at([1.3, (lids.upper[4]?.[1] ?? 0) + 0.3])], 8), {
      w: 0.014,
      color: look.skinLine,
      in: 0.2,
      out: 0.3,
      alpha: 0.85,
    });
  } else if (eye.fold > 0) {
    pen(ctx, smooth([at([-0.3, (lids.upper[2]?.[1] ?? 0) - eye.fold * 0.8]), at([0.3, (lids.upper[2]?.[1] ?? 0) - eye.fold]), at([0.86, (lids.upper[3]?.[1] ?? 0) - eye.fold * 0.7])], 8), {
      w: 0.011,
      color: look.skinLine,
      in: 0.3,
      out: 0.4,
      alpha: 0.7,
    });
  }
  // the lower lid is only hinted, under the outer half
  const lowerPts = eye.lowerLine ? lower : lower.slice(Math.floor(lower.length * 0.12), Math.floor(lower.length * 0.62));
  pen(ctx, lowerPts, { w: eye.lowerLine ? 0.014 : 0.011, color: look.male ? lashColor : look.skinLine, in: 0.3, out: 0.4, alpha: 0.8 });
};

/** A tear: a bead brimming on the lower lid, a thin run down the cheek, a drop let go at the jaw. */
const drawTear = (ctx: Ctx2D, d: Design, side: -1 | 1, time: number) => {
  const [cx, cy] = side < 0 ? d.near : d.far;
  const x = cx + side * d.eye.a * 0.3;
  const top = cy + d.eye.b * 0.72;
  const run = smooth([[x, top], [x - 0.03, top + 0.2], [x - 0.01, top + 0.44], [x + 0.03, top + 0.66]], 8);
  const wet = printing() ? "#8a8a8a" : "rgba(112,170,226,0.9)";
  brush(ctx, run, { w: [0.03, 0.018, 0.016, 0.03, 0.012], color: wet });
  brush(ctx, run, { w: [0.016, 0.008, 0.007, 0.016, 0.004], color: "#f2fbff" });
  ctx.fillStyle = "#eaf7ff";
  ctx.strokeStyle = wet;
  ctx.lineWidth = 0.011;
  ctx.beginPath();
  ctx.ellipse(x, top, 0.05, 0.03, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  const fall = (time * 1.2) % 1;
  const dy = top + 0.7 + fall * 0.5;
  ctx.globalAlpha = 1 - fall;
  ctx.beginPath();
  ctx.moveTo(x + 0.03, dy - 0.07);
  ctx.quadraticCurveTo(x + 0.085, dy + 0.03, x + 0.03, dy + 0.045);
  ctx.quadraticCurveTo(x - 0.025, dy + 0.03, x + 0.03, dy - 0.07);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
};

const drawBrow = (ctx: Ctx2D, look: Look, d: Design, spec: ExprSpec, side: -1 | 1, alpha: number) => {
  const [cx, cy] = side < 0 ? d.near : d.far;
  const a = d.eye.a * (side < 0 ? 1 : d.farScale);
  const b = d.eye.b;
  const mood = moodOf(spec);
  const n = d.brow.pts.length - 1;
  const pts = d.brow.pts.map(([u, v], i): P => {
    const t = i / n;
    // anger pulls the inner end down onto the lid; grief lifts it; surprise lifts the whole brow
    const cross = mood.glare * (0.62 - t * 0.78) * (0.22 / b);
    const grief = mood.sad * (t * 0.5 - 0.42) * (0.2 / b);
    const lift = (spec.browUp * 0.14) / b;
    return [cx + side * u * a, cy + (v + d.eye.tilt * u + cross + grief - lift) * b];
  });
  brush(ctx, smooth(pts, 8), { w: d.brow.w, color: printing() ? "#000000" : mixColor(look.hairShade, look.hairLine, 0.4), alpha });
};

const drawNose = (ctx: Ctx2D, look: Look, d: Design) => {
  const [x, y] = d.nosePt;
  if (d.nose === "tip") {
    // a young face: only the shadow under the tip and a touch of line
    flat(ctx, [[x - 0.035, y + 0.012], [x + 0.03, y - 0.004], [x + 0.004, y + 0.05]], look.skinShade);
    pen(ctx, smooth([[x + 0.012, y - 0.07], [x + 0.036, y - 0.02], [x + 0.016, y + 0.016]], 6), { w: 0.012, color: look.skinLine, in: 0.4, out: 0.3, alpha: 0.75 });
    return;
  }
  const top: P = d.nose === "bridge" ? [x - 0.13, y - 0.56] : [x - 0.07, y - 0.36];
  const line = smooth([top, [x - 0.04, y - 0.26], [x + 0.03, y - 0.06], [x + 0.045, y], [x - 0.02, y + 0.05], [x - 0.09, y + 0.04]], 8);
  // the side of the nose turned from the light, as one flat plane
  flat(ctx, [...smooth([[x - 0.07, y - 0.2], [x - 0.03, y - 0.1], [x + 0.01, y - 0.01], [x - 0.03, y + 0.05]], 6), [x - 0.12, y + 0.05], [x - 0.11, y - 0.06]], look.skinShade);
  brush(ctx, line, { w: d.nose === "bridge" ? [0, 0.012, 0.016, 0.02, 0.016, 0] : [0, 0.008, 0.012, 0.016, 0.012, 0], color: look.skinLine, alpha: 0.9 });
};

const drawGlasses = (ctx: Ctx2D, d: Design) => {
  const frame = "#2b2a3a";
  const lens = (cx: number, cy: number, w: number) => {
    const h = 0.225;
    ctx.beginPath();
    ctx.roundRect(cx - w, cy - h * 0.86, w * 2, h * 1.86, 0.1);
  };
  const nearW = d.eye.a * 1.42;
  const farW = d.eye.a * d.farScale * 1.42;
  const [nx, ny] = d.near;
  const [fx, fy] = d.far;
  for (const [cx, cy, w] of [[nx, ny, nearW], [fx, fy, farW]] as const) {
    lens(cx, cy + 0.02, w);
    ctx.fillStyle = "rgba(210,228,255,0.16)";
    ctx.fill();
    // light sliding across the glass: one hard bar
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.2, cy - 0.3);
    ctx.lineTo(cx + w * 0.16, cy - 0.3);
    ctx.lineTo(cx - w * 0.5, cy + 0.3);
    ctx.lineTo(cx - w * 0.86, cy + 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    lens(cx, cy + 0.02, w);
    ctx.strokeStyle = frame;
    ctx.lineWidth = 0.034;
    ctx.stroke();
  }
  ctx.strokeStyle = frame;
  ctx.lineWidth = 0.03;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(nx + nearW, ny - 0.02);
  ctx.quadraticCurveTo((nx + nearW + fx - farW) / 2, ny - 0.1, fx - farW, fy - 0.02);
  // the arm back to the ear
  ctx.moveTo(nx - nearW, ny - 0.04);
  ctx.lineTo(-0.86, ny - 0.1);
  ctx.stroke();
};

const drawFrontHair = (ctx: Ctx2D, look: Look, d: Design, sway: number) => {
  const line = hairInk(look);
  const cap = spline(d.cap, true, 8);
  const locks = d.locks.map((l) => lockPoly(l, sway));
  const shapes = [cap, ...locks];
  mass(ctx, shapes, look.hair, line, 0.05);
  ctx.save();
  clipTo(ctx, shapes);
  for (const shade of d.hairShade) {
    flat(ctx, spline(shade, true, 8), look.hairShade);
  }
  for (const streak of d.streak ?? []) {
    brush(ctx, smooth(streak, 8), { w: [0, 0.05, 0.06, 0.03, 0], color: mixColor(look.hair, "#d4d6e2", 0.55) });
  }
  ctx.restore();
  // each lock sits on the one behind it: a hard shadow under its lower edge, then the lock again on top
  for (const [i, lock] of d.locks.entries()) {
    const poly = locks[i] ?? [];
    ctx.save();
    clipTo(ctx, shapes);
    flat(ctx, poly.map(([x, y]): P => [x - 0.035, y + 0.06]), look.hairShade);
    ctx.restore();
    flat(ctx, poly, look.hair);
    // the side of the lock turned from the light
    ctx.save();
    clipTo(ctx, [poly]);
    flat(ctx, poly.map(([x, y]): P => [x - 0.07, y - 0.02]), look.hair);
    ctx.fillStyle = look.hairShade;
    ctx.beginPath();
    trace(ctx, poly);
    ctx.closePath();
    trace(ctx, poly.map(([x, y]): P => [x + 0.05, y - 0.03]));
    ctx.closePath();
    ctx.fill("evenodd");
    flat(ctx, poly.map(([x, y]): P => [x + 0.05, y - 0.03]), look.hair);
    ctx.restore();
    pen(ctx, smooth(lock.back, 8), { w: 0.018, color: line, in: 0.15, out: 0.35 });
    pen(ctx, smooth(lock.out, 8), { w: 0.012, color: line, in: 0.3, out: 0.15, alpha: 0.8 });
  }
  ctx.save();
  clipTo(ctx, shapes);
  for (const [i, shine] of d.shine.entries()) {
    brush(ctx, smooth(shine, 8), { w: [0, 0.05 + (i % 2) * 0.02, 0.07, 0.04, 0], color: mixColor(look.hair, look.hairLight, 0.72) });
  }
  ctx.restore();
  for (const strand of d.strands) {
    pen(ctx, smooth(strand, 8), { w: 0.013, color: line, in: 0.2, out: 0.5, alpha: 0.6 });
  }
};

/**
 * A designed head seen from behind: the same hair turned round, painted as
 * its front is (flat colour, one shade tone, the shine broken where the locks
 * part, its own ink), with its fall, its knot, its earrings and its grey.
 */
const drawPortraitBehind = (ctx: Ctx2D, look: Look, d: Design, state: FaceState, sway: number) => {
  ctx.save();
  toFace(ctx);
  const paint = { lit: look.hair, shade: look.hairShade, ring: mixColor(look.hair, look.hairLight, 0.72), ringAlpha: 1, dark: true, line: hairInk(look) };
  drawBehind(ctx, look, d.behind, sway, state.key ?? KEY, {
    paint,
    ...(d.fall ? { fall: d.fall } : {}),
    // seen from behind the knot sits on the middle of the crown, where from the front it sat at the back of the head
    ...(d.bun ? { bun: { x: 0.04, y: d.bun.y, r: d.bun.r } } : {}),
    earring: Boolean(d.earring),
    ...(d.streak ? { streak: mixColor(look.hair, "#d4d6e2", 0.55) } : {}),
  });
  ctx.restore();
};

/** Face, features, and the hair in front of them. */
export const drawPortraitFront = (ctx: Ctx2D, look: Look, d: Design, state: FaceState, sway: number) => {
  const { spec } = state;
  if (state.back && styleNow() !== "manga") {
    drawPortraitBehind(ctx, look, d, state, sway);
    return;
  }
  // the lid, on the cast's blink (none through a scream or a fright)
  const lid = lidOf(state);
  ctx.save();
  toFace(ctx);
  if (d.ear) {
    const ear = spline(d.ear, true, 8);
    flat(ctx, ear, mixColor(look.skin, look.skinShade, 0.5));
    brush(ctx, [...ear, ear.at(0) ?? [0, 0]], { w: [0.012, 0.016, 0.016, 0.012, 0.008], color: look.skinLine, alpha: 0.9 });
    const [ex, ey] = d.ear[3] ?? [0, 0];
    pen(ctx, smooth([[ex + 0.12, ey - 0.22], [ex + 0.05, ey - 0.06], [ex + 0.1, ey + 0.14]], 6), { w: 0.012, color: look.skinLine, in: 0.3, out: 0.3, alpha: 0.7 });
    if (d.earring) {
      const [px, py] = d.earring;
      ctx.fillStyle = "#f6f1ea";
      ctx.strokeStyle = "#8c84a4";
      ctx.lineWidth = 0.014;
      ctx.beginPath();
      ctx.arc(px, py, 0.075, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px + 0.02, py - 0.025, 0.022, 0, TAU);
      ctx.fill();
    }
  }
  const edge = smooth(d.contour, 12);
  const first = d.contour.at(0) ?? [0, 0];
  const last = d.contour.at(-1) ?? [0, 0];
  const face: P[] = [...edge, [last[0], -1.3], [first[0], -1.3]];
  flat(ctx, face, look.skin);
  ctx.save();
  clipTo(ctx, [face]);
  // one shadow tone, hard-edged: the side of the face turned from the light
  flat(ctx, spline(d.sideShade, true, 8), look.skinShade);
  // and the shadow the hair throws on the brow, cut to the hair's own shape
  for (const lock of d.locks) {
    flat(ctx, lockPoly(lock, sway).map(([x, y]): P => [x - 0.03, y + 0.075]), look.skinShade);
  }
  flat(ctx, spline(d.cap, true, 8).map(([x, y]): P => [x - 0.02, y + 0.07]), look.skinShade);
  if (spec.shade) {
    // a brow lowered in menace puts the eyes in shadow
    ctx.fillStyle = mixColor(look.skinShade, "#5a4a7a", 0.4);
    ctx.globalAlpha = clamp(spec.shade) * 0.75;
    // its lower edge sags between the eyes and lifts at the temples, as a shadow thrown by a fringe does
    const low = d.eye.b * 1.2;
    ctx.beginPath();
    ctx.moveTo(-1.3, -1.5);
    ctx.lineTo(1.3, -1.5);
    ctx.lineTo(1.3, low - 0.16);
    ctx.bezierCurveTo(0.8, low + 0.02, 0.5, low + 0.05, 0.2, low - 0.06);
    ctx.bezierCurveTo(-0.1, low + 0.06, -0.5, low + 0.04, -1.3, low - 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // blush is drawn, not sprayed: a pale flat patch and three strokes
  const flush = clamp(0.12 + (spec.blush ?? 0) * 0.9);
  const blushAt = (x: number, y: number, w: number) => {
    // printed, the flush is one flat patch in the set's own light
    ctx.fillStyle = printing() ? "#d9d9d9" : `rgba(238,120,120,${0.16 * flush + 0.03})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.42, 0, 0, TAU);
    ctx.fill();
    if (flush > 0.3) {
      for (const k of [-1, 0, 1]) {
        pen(ctx, [[x + k * w * 0.36 + 0.03, y - 0.04], [x + k * w * 0.36, y], [x + k * w * 0.36 - 0.03, y + 0.045]], { w: 0.012, color: "#e0707a", in: 0.3, out: 0.3, alpha: 0.7 * flush });
      }
    }
  };
  if (!look.male && !d.creases) {
    blushAt(d.near[0] - 0.08, d.near[1] + 0.36, 0.17);
    blushAt(d.far[0] + 0.04, d.far[1] + 0.36, 0.12);
  }
  if (spec.slapped) {
    // where the hand landed: four red strokes across the cheek
    const [sx, sy] = [d.near[0] - 0.06, d.near[1] + 0.42];
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const x = sx + k * 0.075;
      pen(ctx, [[x + 0.05, sy - 0.1], [x, sy], [x - 0.05, sy + 0.1]], { w: 0.03, color: "#e02c4a", in: 0.25, out: 0.25, alpha: clamp(spec.slapped) });
    }
  }
  ctx.restore();
  // the line of the face: lighter down the lit cheek, firm from the chin round the jaw
  const cut = Math.round(edge.length * d.chin);
  brush(ctx, edge.slice(0, cut + 1), { w: [0, 0.009, 0.012, 0.014, 0.017], color: look.skinLine, alpha: 0.9 });
  brush(ctx, edge.slice(cut), { w: [0.017, 0.02, 0.019, 0.015, 0.008, 0], color: look.skinLine });
  for (const crease of d.creases ?? []) {
    pen(ctx, smooth(crease, 8), { w: 0.013, color: look.skinLine, in: 0.3, out: 0.35, alpha: 0.6 });
  }
  drawEye(ctx, look, d, spec, lid, 1);
  drawEye(ctx, look, d, spec, lid, -1);
  drawBrow(ctx, look, d, spec, 1, 1);
  drawBrow(ctx, look, d, spec, -1, 1);
  drawNose(ctx, look, d);
  // the mouth keeps the rig's own units, so recorded lip movement still drives it
  ctx.save();
  ctx.scale(1 / FACE_SCALE, 1 / FACE_SCALE);
  const mx = d.mouth[0] * FACE_SCALE;
  const my = d.mouth[1] * FACE_SCALE;
  ctx.save();
  if (look.male || d.lip) {
    ctx.translate(mx, my);
    ctx.scale(spec.mouth === "flat" ? 1.9 : 1.35, 1);
    ctx.translate(-mx, -my);
  }
  let mouthSpec = spec;
  if (spec.mouth === "wavy") {
    // a crying mouth on a drawn face trembles shut; it is not a squiggle
    mouthSpec = { ...spec, mouth: "frown" };
  } else if (spec.mouth === "grit") {
    // and a cry of fury is an open mouth with the corners down, not a box of teeth
    mouthSpec = { ...spec, mouth: "open", brow: Math.max(spec.brow, 0.6) };
  }
  // in print a painted mouth is the one place the red ink goes
  const lip = printing() ? "#e02c4a" : d.lip;
  drawMouth(ctx, d.lip && lip ? { ...look, skinLine: lip } : look, mouthSpec, mx, my, state);
  ctx.restore();
  ctx.restore();
  if (spec.tears) {
    drawTear(ctx, d, -1, state.time);
    drawTear(ctx, d, 1, state.time + 0.5);
  }
  drawFrontHair(ctx, look, d, sway);
  // brows read through whatever hair falls over them
  drawBrow(ctx, look, d, spec, 1, 0.4);
  drawBrow(ctx, look, d, spec, -1, 0.4);
  if (look.extras.includes("glasses")) {
    drawGlasses(ctx, d);
  }
  ctx.restore();
};
