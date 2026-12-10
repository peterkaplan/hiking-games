import type { Framing, Shot } from "../../engine/types";
import type { PhotoLook } from "./compositor";

/**
 * What the photography stage knows about a set's light, read off the painted
 * set itself once a shot: its average colour (the ambient the cast is tinted
 * to), the colour of its dark parts (where shadows go), and where its
 * brightest part is (the key: the rim on the figures faces it and the para
 * falls from it).
 */
export type SetLight = {
  ambient: [number, number, number];
  shade: [number, number, number];
  keyCol: [number, number, number];
  /** set uv of the key */
  key: [number, number];
  /** 0 for a dark set, 1 for a bright one */
  level: number;
};

type Rgb = [number, number, number];

const luma = (c: readonly number[]) => 0.299 * (c[0] ?? 0) + 0.587 * (c[1] ?? 0) + 0.114 * (c[2] ?? 0);
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clampRgb = (c: Rgb, lo: number, hi: number): Rgb => [Math.min(hi, Math.max(lo, c[0])), Math.min(hi, Math.max(lo, c[1])), Math.min(hi, Math.max(lo, c[2]))];
const toLuma = (c: Rgb, l: number): Rgb => {
  const k = l / Math.max(luma(c), 1e-3);
  return [c[0] * k, c[1] * k, c[2] * k];
};

const PROBE_W = 12;
const PROBE_H = 18;
let probe: HTMLCanvasElement | null = null;
let probed = "";
let last: SetLight | null = null;

/** Read the set's light. Cheap (the set drawn down to 12x18), and done again only when `key` changes. */
export const setLightOf = (set: HTMLCanvasElement, key: string): SetLight => {
  if (last && key !== "" && key === probed) {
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
  pctx.drawImage(set, 0, 0, PROBE_W, PROBE_H);
  const data = pctx.getImageData(0, 0, PROBE_W, PROBE_H).data;
  let sum: Rgb = [0, 0, 0];
  let keySum: Rgb = [0, 0, 0];
  let darkSum: Rgb = [0, 0, 0];
  let kw = 0;
  let dw = 0;
  let kx = 0;
  let ky = 0;
  const n = PROBE_W * PROBE_H;
  for (let i = 0; i < n; i += 1) {
    const c: Rgb = [(data[i * 4] ?? 0) / 255, (data[i * 4 + 1] ?? 0) / 255, (data[i * 4 + 2] ?? 0) / 255];
    const x = ((i % PROBE_W) + 0.5) / PROBE_W;
    const y = (Math.floor(i / PROBE_W) + 0.5) / PROBE_H;
    sum = [sum[0] + c[0], sum[1] + c[1], sum[2] + c[2]];
    const l = luma(c);
    // light comes from above more often than from the floor
    const wk = l ** 8 * (1.15 - y * 0.6);
    keySum = [keySum[0] + c[0] * wk, keySum[1] + c[1] * wk, keySum[2] + c[2] * wk];
    kw += wk;
    kx += x * wk;
    ky += y * wk;
    const wd = (1 - l) ** 4;
    darkSum = [darkSum[0] + c[0] * wd, darkSum[1] + c[1] * wd, darkSum[2] + c[2] * wd];
    dw += wd;
  }
  const avg: Rgb = [sum[0] / n, sum[1] / n, sum[2] / n];
  const level = Math.min(1, luma(avg) / 0.55);
  // the cast takes on the set's colour, never so much that a face goes green
  const ambient = clampRgb(mixRgb(toLuma(avg, 1), [1, 1, 1], 0.35), 0.78, 1.18);
  const keyRaw: Rgb = kw > 0 ? [keySum[0] / kw, keySum[1] / kw, keySum[2] / kw] : [1, 1, 1];
  const top = Math.max(keyRaw[0], keyRaw[1], keyRaw[2], 1e-3);
  // the key's colour, as bright as it goes, warmed a little: lights in anime are rarely cold white
  const keyCol = clampRgb(mixRgb([keyRaw[0] / top, keyRaw[1] / top, keyRaw[2] / top], [1, 0.93, 0.8], 0.35), 0, 1);
  const dark: Rgb = dw > 0 ? [darkSum[0] / dw, darkSum[1] / dw, darkSum[2] / dw] : [0.5, 0.5, 0.6];
  // shadows go toward the set's own dark colour, cooled toward violet, at three quarters of the light
  const shade = clampRgb(toLuma(mixRgb(toLuma(dark, 1), [0.86, 0.8, 1.2], 0.5), 0.74), 0.45, 1);
  last = { ambient, shade, keyCol, key: kw > 0 ? [kx / kw, ky / kw] : [0.15, 0.05], level };
  probed = key;
  return last;
};

/** Depth of field on the set, by framing: the closer the lens, the softer the room behind. */
const BG_BLUR: Record<Framing, number> = { ECU: 15, CU: 9, MS: 2.8, WS: 1 };
/** The rim's width: thin whatever the framing, so a close-up never grows a halo. */
const RIM_R: Record<Framing, number> = { ECU: 7, CU: 6, MS: 5, WS: 3 };

/** Map set uv back to frame pixels (1080-wide), given the frame-uv-to-set-uv matrix. */
const toFrame = (m: readonly number[], at: readonly [number, number], fw: number, fh: number): [number, number] => {
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = m;
  const det = a * d - b * c || 1;
  const x = at[0] - e;
  const y = at[1] - f;
  const u = (d * x - c * y) / det;
  const v = (-b * x + a * y) / det;
  return [u * fw, v * fh];
};

let override: Partial<PhotoLook> = {};
/** Change any of the photography's settings for every frame from now on (for tuning a look; `{}` puts the house look back). */
export const setPhotoLook = (values: Partial<PhotoLook>) => {
  override = { ...values };
};

/** The look of one frame: the set's light, the framing's depth of field, the house photography. */
export const lookOf = (
  shot: Shot,
  light: SetLight,
  setMatrix: readonly number[],
  frame: { w: number; h: number },
  seed: number,
  figures: boolean
): PhotoLook => {
  const fw = 1080;
  const fh = (1080 * frame.h) / frame.w;
  const keyPx = toFrame(setMatrix, light.key, fw, fh);
  const dark = shot.fx.includes("dark") || light.level < 0.35;
  return {
    bgBlur: figures ? BG_BLUR[shot.framing] : 0,
    nearBlur: shot.framing === "CU" || shot.framing === "ECU" ? 22 : 15,
    keyPx,
    keyCol: light.keyCol,
    ambient: light.ambient,
    shade: light.shade,
    rim: dark ? 0.5 : 0.65,
    rimR: RIM_R[shot.framing],
    wrap: 0.22,
    tint: 0.35,
    shadeK: 0.35,
    diffusion: 0.14,
    bloom: dark ? 0.7 : 0.45,
    bloomThreshold: dark ? 0.62 : 0.82,
    para: dark ? 0.12 : 0.22,
    paraR: 1250,
    haze: dark ? 0.03 : 0.06,
    lift: 0.025,
    saturation: 1.08,
    contrast: 0.12,
    vignette: 0.2,
    grain: 0.012,
    seed: (seed % 997) / 997,
    ...override,
  };
};
