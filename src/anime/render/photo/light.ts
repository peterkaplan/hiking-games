import type { Shot } from "../../engine/types";
import type { SceneLight } from "../light";
import type { PhotoLook } from "./compositor";
import { GAMMA_RANGE } from "./grade";

type Rgb = [number, number, number];

const PROBE_W = 12;
const PROBE_H = 18;
let probe: HTMLCanvasElement | null = null;
let probed = "";
let last: Rgb = [0.5, 0.5, 0.5];

/** The set's mean colour (0-1), read off the painted set: cheap (drawn down to 12x18), done again only when `key` changes. */
export const setMeanOf = (set: HTMLCanvasElement, key: string): Rgb => {
  if (key !== "" && key === probed) {
    return last;
  }
  probe = probe ?? document.createElement("canvas");
  probe.width = PROBE_W;
  probe.height = PROBE_H;
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  if (!pctx) {
    throw new Error("photo: no 2D context for the light probe");
  }
  pctx.imageSmoothingQuality = "high";
  pctx.clearRect(0, 0, PROBE_W, PROBE_H);
  pctx.drawImage(set, 0, 0, PROBE_W, PROBE_H);
  const data = pctx.getImageData(0, 0, PROBE_W, PROBE_H).data;
  const sum: Rgb = [0, 0, 0];
  const n = PROBE_W * PROBE_H;
  for (let i = 0; i < n; i += 1) {
    sum[0] += (data[i * 4] ?? 0) / 255;
    sum[1] += (data[i * 4 + 1] ?? 0) / 255;
    sum[2] += (data[i * 4 + 2] ?? 0) / 255;
  }
  last = [sum[0] / n, sum[1] / n, sum[2] / n];
  probed = key;
  return last;
};

/**
 * Depth of field on the set by framing, a Gaussian's sigma in px of a
 * 1080-wide frame: the closer the lens, the softer the room behind. (The
 * camera stream's cocPx(cam, depth) replaces this once shots have a lens.)
 */
const FRAMING_BLUR: Record<string, number> = { ECU: 12, CU: 9, MCU: 6, MS: 4, MLS: 2, WS: 0.8 };

/**
 * The foreground's blur, a Gaussian's sigma in px of a 1080 x 1920 frame: an edge 10-90% about 10 px wide, so the
 * shoulder in its corner reads as a dark head and shoulder, not a grey blot. Softer, a back of the head stops
 * reading as one. It goes a long way into the scene's shade (NEAR_SHADE) and takes little of the set's colour.
 */
const NEAR_BLUR = 4;
const NEAR_SHADE = 0.55;
const NEAR_MIX = 0.05;

/**
 * How much of the light gradient (a window's cream, a lamp's warmth, the sky's) lands on a figure: the figures are
 * lit in the scene's colours already, and the whole of it over them hazes dark cloth to grey felt.
 */
const GRAD_FIG = 0.25;

/**
 * Where the scene's light comes into the frame and how: a window's cream
 * from the window side, a lantern's warmth round the lantern, the sky's from
 * the top of a day exterior. `lamp` is the scene's first point of light in
 * frame pixels, when the caller has projected it.
 */
const gradientOf = (location: string, light: SceneLight, lamp: readonly [number, number] | null, size: number) => {
  const c = (r: number, g: number, b: number): Rgb => [r / 255, g / 255, b / 255];
  if (location === "throne-room") {
    const side = light.screenKey[0] < 0 ? -1 : 1;
    return { gradAt: [540 + side * 820, 380] as const, gradR: 1500, gradCol: c(255, 240, 210), gradK: 0.25 };
  }
  if (lamp) {
    // a lamp lights what is round it as a point does, falling off with the square of the distance, through rain
    // that carries its light a long way (sized by the lens: a longer lens sees the same fall over more of the frame)
    const color = light.points[0]?.color ?? [1, 0.75, 0.5];
    return { gradAt: lamp, gradR: LAMP_REACH * size, gradFall: LAMP_HALF * size, gradCol: [color[0], color[1], color[2]] as Rgb, gradK: LAMP_K };
  }
  if (location === "doors") {
    return { gradAt: [540, 880] as const, gradR: 900, gradCol: c(255, 200, 140), gradK: 0.15 };
  }
  if (location === "white") {
    // the void has no source: it falls off from round the figures into the shade colour toward the frame's edges
    return { gradAt: [540, 900] as const, gradR: 1250, gradCol: c(255, 255, 255), gradK: 0, farK: 1.6 };
  }
  if (light.night || location === "black") {
    return { gradAt: [540, -2000] as const, gradR: 1, gradCol: c(0, 0, 0), gradK: 0 };
  }
  // a day exterior or an ordinary room: the sky's light from the top
  // (a day street's own sky is pale already: more than a touch of it washes the roofs and paving out)
  return { gradAt: [540, -700] as const, gradR: 2100, gradCol: c(255, 250, 235), gradK: location === "town-street" ? 0.1 : 0.2 };
};

/** A lamp's light on what is round it: half strength this far off (px of the wide shot), none past the reach, this strong at the lamp. */
const LAMP_HALF = 160;
const LAMP_REACH = 600;
const LAMP_K = 0.55;

/**
 * How far the grade's mid curve may bend for the figures, either way: they are lit in the scene's colours already,
 * so a set pushed far up or pulled far down does not take their cloth and faces with it.
 */
const FIGURE_GAMMA = [1.0, 1.15] as const;
/** How much of the figures' saturation over 0.5 the grade keeps: a robe dyed deep red reads deep, never clipped. */
const FIGURE_KNEE = 0.3;

let override: Partial<PhotoLook> = {};
/** Change any of the photography's settings for every frame from now on (for tuning a look; `{}` puts the house look back). */
export const setPhotoLook = (values: Partial<PhotoLook>) => {
  override = { ...values };
};

/** The look of one frame: the scene's light, the framing's depth of field, the house photography. */
export const lookOf = (
  shot: Shot,
  light: SceneLight,
  setMean: Rgb,
  opts: { figures: boolean; seed: number; lamp: readonly [number, number] | null; lampSize?: number }
): PhotoLook => {
  const graded = shot.location !== "black";
  // a high-key scene (the white void) is nearly all over the usual bloom threshold, and its blacks sit higher
  const highKey = light.grade.median >= 0.7;
  const black = highKey ? 0.13 : 0.11;
  return {
    bgBlur: opts.figures ? (FRAMING_BLUR[shot.framing] ?? 4) : 0,
    coc: null,
    nearBlur: NEAR_BLUR,
    nearMix: NEAR_MIX,
    nearShade: NEAR_SHADE,
    setMean,
    keyMul: light.keyMul,
    shadeMul: light.shadeMul,
    bloomThreshold: highKey ? 0.9 : 0.78,
    bloomTight: 0.35,
    bloomWide: 0.25,
    bloomSurface: 0.5,
    bloomFigures: 0,
    highKey: 0.75,
    // shafts of sun, a lamp, a blade may light the frame a little, never haze it
    glowCap: 0.03,
    gammaRange: GAMMA_RANGE,
    figureGammaMin: FIGURE_GAMMA[0],
    figureGammaMax: FIGURE_GAMMA[1],
    figureKnee: FIGURE_KNEE,
    farK: graded ? 0.15 : 0,
    gradFall: 0,
    gradFig: GRAD_FIG,
    ...gradientOf(shot.location, light, opts.lamp, opts.lampSize ?? 1),
    median: graded ? light.grade.median : null,
    black: graded ? black : 0,
    vignette: light.night ? 0.08 : 0,
    dither: 0,
    seed: (opts.seed % 997) / 997,
    ...override,
  };
};
