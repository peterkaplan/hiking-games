import { gammaFor, LUT_N, lutFor, medianOf, toneOf } from "./grade";
import { BLOOM, BLUR, DOWN, FINAL, LIT, SMALL, VERTEX, WARP } from "./shaders";

/**
 * The photography stage on the GPU (WebGL2): the frame's layers go up as
 * textures, the shaders in shaders.ts put them together and grade them, and
 * the finished picture comes back into the 2D canvas with one `readPixels`.
 *
 * Its own WebGL context, apart from the body's three.js one. Every target has
 * a fixed size and is wholly overwritten each frame, so a frame never depends
 * on what the page drew before it.
 */

type GL = WebGL2RenderingContext;
type Tex = { tex: WebGLTexture; w: number; h: number };
type Target = Tex & { fb: WebGLFramebuffer };
type Rgb = readonly [number, number, number];

/** Layers of one frame, each a canvas the size of the frame (the set is bigger, the shade half the size). */
export type PhotoLayers = {
  /**
   * The set, with its bleed: painted in 2D, or rendered elsewhere (a 3D set). Uploaded and blurred again only
   * when `setKey` (or the blur asked for) changes; "" means every frame.
   */
  set: HTMLCanvasElement;
  setKey: string;
  /** frame uv (0..1, y down) to set uv: [a, b, c, d, e, f] for u' = a u + c v + e, v' = b u + d v + f */
  setMatrix: readonly [number, number, number, number, number, number];
  /**
   * The set's depth, when it has one (a set rendered in 3D): the set's size, red = near / z (1 at the near
   * plane, 0 at infinity), so the blur, which goes as |1/z - 1/focus|, is linear in it. With it the depth of
   * field comes from `look.coc` pixel by pixel instead of the framing's one blur.
   */
  setDepth?: HTMLCanvasElement | null;
  /** what lies on the set, under the cast (a crowd, a magic circle's back, focus lines) */
  under: HTMLCanvasElement | null;
  /** the cast as drawn */
  mid: HTMLCanvasElement | null;
  /** the foreground the shot is seen past: defocused here */
  near: HTMLCanvasElement | null;
  /** effects over everything (a circle's front, the [Repair] flash, a slash, overlays, rain in front) */
  fx: HTMLCanvasElement | null;
  /** light screened over everything and bloomed whatever its level (lamps, shafts of light, a blade's glow) */
  glow: HTMLCanvasElement | null;
  /** floor shadows at half the frame's size: alpha is how far into the scene's shade colour */
  shade: HTMLCanvasElement | null;
  /**
   * A frame between drawings in a camera move: the layers are as the drawing's lens saw them, and this takes each
   * pixel of the frame to where that lens saw it, in canvas pixels: a homography [h11 .. h33], row by row, for
   * x' = (h11 x + h12 y + h13) / w, y' = (h21 x + h22 y + h23) / w, w = h31 x + h32 y + h33. Absent or null, the
   * frame is the layers' own.
   */
  warp?: readonly [number, number, number, number, number, number, number, number, number] | null;
};

/** How the frame is photographed. Lengths are in pixels of a 1080-wide frame. */
export type PhotoLook = {
  /** the set's depth of field from the framing: a Gaussian's sigma */
  bgBlur: number;
  /** with a depth layer: sigma per unit of inverse depth (near / z) off the focus, and the focus's own */
  coc: { k: number; focus: number } | null;
  /** the foreground's sigma */
  nearBlur: number;
  /** how far the foreground goes toward the set's mean colour, and into the shade */
  nearMix: number;
  nearShade: number;
  setMean: Rgb;
  keyMul: Rgb;
  shadeMul: Rgb;
  /** bloom: from luma over this, a tight one (6 px) and a wide one (24 px), tinted by the key */
  bloomThreshold: number;
  bloomTight: number;
  bloomWide: number;
  /** how much a bright surface blooms, beside a screened light (lamp, glow), which always blooms at 0.6 */
  bloomSurface: number;
  /** how much of that a figure's surface blooms (a white dress, an eye's white): 0, only what gives off light does */
  bloomFigures: number;
  /**
   * a frame metered brighter than this (a pale set in full light) is high key: nothing but the lights blooms, and
   * only from `HIGH_KEY_THRESHOLD`
   */
  highKey: number;
  /**
   * the most the screened lights (shafts of sun, lamps, a blade's glow) may lift the frame's median, bloom
   * included, as printed (through the grade); 0 for no limit. The exposure is read off the scene without them.
   */
  glowCap: number;
  /** how far the grade's mid curve may bend to reach `median`: the exponent's range */
  gammaRange: readonly [number, number];
  /**
   * the figures' grade bends no further than these either way (their own curve where the set's goes past it): a
   * pale set pulled far down does not take their faces with it, a dark set pushed far up does not haze dark cloth
   */
  figureGammaMin: number;
  figureGammaMax: number;
  /** the figures' saturation knee (how much over 0.5 is kept); unset, the set's */
  figureKnee?: number;
  /** the light gradient: screened from `gradAt` (frame px) out to `gradR`, and the far side into the shade */
  gradAt: readonly [number, number];
  gradR: number;
  gradCol: Rgb;
  gradK: number;
  /** 0 for a broad fall from the source; over 0, a lamp's (inverse square), half strength at this many px */
  gradFall: number;
  /** how much of the gradient falls on a figure (0-1) */
  gradFig: number;
  farK: number;
  /** where the grade puts the frame's median luma; null keeps the mid curve straight */
  median: number | null;
  black: number;
  /** a neutral vignette (night sets only) */
  vignette: number;
  /** +-half this, in 0-1, of noise over the finished frame so gradients do not band */
  dither: number;
  seed: number;
};

/** What the last frame measured and chose, for checking. */
export type PhotoMeter = { median: number; gamma: number; figGamma: number; glowGain: number; highKeyed: boolean };

/** A high-key frame's bloom threshold: only its whitest whites. */
const HIGH_KEY_THRESHOLD = 0.9;

const TEXEL = { tight: 6, wide: 24 } as const;

type SetState = {
  sharp: Tex;
  sw: number;
  sh: number;
  key: string;
  /** the set at the framing's blur, or the sharp set itself */
  soft: Tex;
  /** for a set with depth: blurred copies at two sigmas, and the depth */
  deep: { l1: Target; l2: Target; depth: Tex; s1: number; s2: number } | null;
  /** targets by size, kept */
  pool: Map<string, Target>;
};

type State = {
  gl: GL;
  w: number;
  h: number;
  progs: Record<"down" | "blur" | "small" | "bloom" | "lit" | "final" | "warp", WebGLProgram>;
  uniforms: Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>;
  layer: Record<"under" | "mid" | "near" | "fx" | "glow", Tex>;
  shade: Tex;
  set: SetState | null;
  nearQ: Target;
  nearTmp: Target;
  small: Target;
  bright: Target;
  smallTmp: Target;
  meter: Target;
  meterPx: Uint8Array;
  tight: Target;
  wide: Target;
  wideTmp: Target;
  bloom: Target;
  lut: WebGLTexture;
  lutKey: string;
  /** the figures' grade, when it differs from the set's */
  lutFig: WebGLTexture;
  lutFigKey: string;
  out: Target;
  /** the frame moved by `warp`, made when first wanted */
  warped: Target | null;
  pixels: ImageData;
};

let state: State | null = null;
/** The look of the last frame photographed, for checking. */
export let photoLast: (PhotoLook & PhotoMeter) | null = null;
/** Time spent in each step of the last frame, in ms, for measuring. */
export const photoTimes: Record<string, number> = {};
let profiling = false;
/** Wait for the GPU after each step, so `photoTimes` says where the time goes (slower: for measuring only). */
export const setPhotoProfiling = (on: boolean) => {
  profiling = on;
};

const compile = (gl: GL, fs: string) => {
  const prog = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const sh = gl.createShader(type);
    if (!sh) {
      throw new Error("photo: could not create a shader");
    }
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(`photo: shader did not compile: ${gl.getShaderInfoLog(sh)}`);
    }
    gl.attachShader(prog, sh);
  }
  gl.bindAttribLocation(prog, 0, "p");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`photo: program did not link: ${gl.getProgramInfoLog(prog)}`);
  }
  return prog;
};

const texture = (gl: GL, w: number, h: number): Tex => {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { tex, w, h };
};

const target = (gl: GL, w: number, h: number): Target => {
  const t = texture(gl, Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  return { ...t, fb };
};

/** A target writing two outputs at once: `a` (location 0) and `b` (location 1), each also a texture on its own. */
const pair = (gl: GL, w: number, h: number): [Target, Target] => {
  const a = target(gl, w, h);
  const b = target(gl, w, h);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.tex, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b.tex, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  return [{ ...a, fb }, b];
};

const setup = (w: number, h: number): State => {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
  if (!gl) {
    throw new Error("photo: WebGL2 is not available");
  }
  const progs = { down: compile(gl, DOWN), blur: compile(gl, BLUR), small: compile(gl, SMALL), bloom: compile(gl, BLOOM), lit: compile(gl, LIT), final: compile(gl, FINAL), warp: compile(gl, WARP) };
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const q = (k: number) => [w / k, h / k] as const;
  const [small, bright] = pair(gl, ...q(4));
  const meter = target(gl, ...q(8));
  const lut3d = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, LUT_N, LUT_N, LUT_N);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    return t;
  };
  const lut = lut3d();
  const lutFig = lut3d();
  return {
    gl,
    w,
    h,
    progs,
    uniforms: new Map(),
    layer: { under: texture(gl, w, h), mid: texture(gl, w, h), near: texture(gl, w, h), fx: texture(gl, w, h), glow: texture(gl, w, h) },
    shade: texture(gl, Math.round(w / 2), Math.round(h / 2)),
    set: null,
    nearQ: target(gl, ...q(4)),
    nearTmp: target(gl, ...q(4)),
    small,
    bright,
    smallTmp: target(gl, ...q(4)),
    meter,
    meterPx: new Uint8Array(meter.w * meter.h * 4),
    tight: target(gl, ...q(4)),
    wide: target(gl, ...q(8)),
    wideTmp: target(gl, ...q(8)),
    bloom: target(gl, ...q(4)),
    lut,
    lutKey: "",
    lutFig,
    lutFigKey: "",
    out: target(gl, w, h),
    warped: null,
    pixels: new ImageData(w, h),
  };
};

const loc = (s: State, prog: WebGLProgram, name: string) => {
  let table = s.uniforms.get(prog);
  if (!table) {
    table = new Map();
    s.uniforms.set(prog, table);
  }
  if (!table.has(name)) {
    table.set(name, s.gl.getUniformLocation(prog, name));
  }
  return table.get(name) ?? null;
};

type Uniform = number | readonly number[] | { mat3: readonly number[] };

/** One full-screen pass: `textures` bound to units in order, `values` set, drawn into `into`. */
const pass = (s: State, prog: WebGLProgram, into: Target, textures: Record<string, Tex | { tex3d: WebGLTexture }>, values: Record<string, Uniform>) => {
  const { gl } = s;
  gl.useProgram(prog);
  let unit = 0;
  for (const [name, t] of Object.entries(textures)) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    if ("tex3d" in t) {
      gl.bindTexture(gl.TEXTURE_3D, t.tex3d);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
    }
    gl.uniform1i(loc(s, prog, name), unit);
    unit += 1;
  }
  for (const [name, v] of Object.entries(values)) {
    const at = loc(s, prog, name);
    if (typeof v === "number") {
      gl.uniform1f(at, v);
    } else if ("mat3" in v) {
      gl.uniformMatrix3fv(at, false, v.mat3);
    } else if (v.length === 2) {
      gl.uniform2f(at, v[0] ?? 0, v[1] ?? 0);
    } else if (v.length === 3) {
      gl.uniform3f(at, v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
    } else {
      gl.uniform4f(at, v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
  gl.viewport(0, 0, into.w, into.h);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

const down = (s: State, from: Tex, into: Target) => pass(s, s.progs.down, into, { src: from }, { texel: [1 / from.w, 1 / from.h] });

/** A separable Gaussian of `sigma` texels of `t`, in as many 9-tap passes as keep the taps close. */
const blur = (s: State, t: Target, tmp: Target, sigma: number) => {
  if (sigma < 0.2) {
    return;
  }
  const passes = Math.max(1, Math.ceil(sigma / 1.5));
  const spread = sigma / Math.sqrt(passes) / 1.4;
  for (let i = 0; i < passes; i += 1) {
    pass(s, s.progs.blur, tmp, { src: t }, { dir: [spread / t.w, 0] });
    pass(s, s.progs.blur, t, { src: tmp }, { dir: [0, spread / t.h] });
  }
};

const upload = (s: State, t: Tex, from: HTMLCanvasElement) => {
  const { gl } = s;
  gl.bindTexture(gl.TEXTURE_2D, t.tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, from);
};

const pooled = (s: State, set: SetState, w: number, h: number, tag: string) => {
  const key = `${tag}:${Math.round(w)}x${Math.round(h)}`;
  let t = set.pool.get(key);
  if (!t) {
    t = target(s.gl, w, h);
    set.pool.set(key, t);
  }
  return t;
};

/** How soft a copy taken down by `f` already is, in full-size pixels (the tent filters down, bilinear back up). */
const baseSigma = (f: number) => 0.55 * f;

/** The set taken down by `f` (2, 4, 8) and blurred on to `sigma` full-size pixels, into a pooled target. */
const softCopy = (s: State, set: SetState, sigma: number, tag: string) => {
  let f = 2;
  for (const k of [4, 8]) {
    if (baseSigma(k) <= sigma * 0.9) {
      f = k;
    }
  }
  let from: Tex = set.sharp;
  let size = 1;
  let into: Target | null = null;
  while (size < f) {
    size *= 2;
    into = pooled(s, set, set.sw / size, set.sh / size, `${tag}${size}`);
    down(s, from, into);
    from = into;
  }
  const soft = into as Target;
  const extra = Math.sqrt(Math.max(0, sigma * sigma - baseSigma(f) ** 2)) / f;
  blur(s, soft, pooled(s, set, set.sw / f, set.sh / f, `${tag}tmp${f}`), extra);
  return { soft, sigma: Math.max(sigma, baseSigma(f)) };
};

/**
 * The set, once a shot (every frame for a set that moves): uploaded, then
 * softened to the framing's depth of field, or, for a set with depth, two
 * blurred copies for the per-pixel blur.
 */
const prepareSet = (s: State, layers: PhotoLayers, sigma: number) => {
  const { gl } = s;
  const sw = layers.set.width;
  const sh = layers.set.height;
  if (!s.set || s.set.sw !== sw || s.set.sh !== sh) {
    const sharp = texture(gl, sw, sh);
    s.set = { sharp, sw, sh, key: "", soft: sharp, deep: null, pool: new Map() };
  }
  const set = s.set;
  const depth = layers.setDepth ?? null;
  const key = `${layers.setKey}|${sigma.toFixed(2)}|${depth ? "d" : ""}`;
  if (layers.setKey !== "" && set.key === key) {
    return set;
  }
  upload(s, set.sharp, layers.set);
  set.soft = set.sharp;
  set.deep = null;
  if (depth) {
    const one = softCopy(s, set, 5, "d1");
    const two = softCopy(s, set, 14, "d2");
    const dt = set.pool.get("depth") ?? target(gl, sw, sh);
    set.pool.set("depth", dt);
    upload(s, dt, depth);
    set.deep = { l1: one.soft, l2: two.soft, depth: dt, s1: one.sigma, s2: two.sigma };
  } else if (sigma >= 1.6) {
    set.soft = softCopy(s, set, sigma, "s").soft;
  } else if (sigma >= 0.5) {
    // under 1.6 px the half-size copy filtered back up is soft enough on its own
    const half = pooled(s, set, sw / 2, sh / 2, "s2");
    down(s, set.sharp, half);
    set.soft = half;
  }
  set.key = layers.setKey === "" ? "" : key;
  return set;
};

const stamp = () => performance.now();

/**
 * Photograph the layers into `ctx` (its whole canvas, which must be the size
 * the layers were drawn at). Throws if WebGL2 is missing.
 */
export const photograph = (ctx: CanvasRenderingContext2D, layers: PhotoLayers, look: PhotoLook) => {
  const { width: w, height: h } = ctx.canvas;
  if (!state || state.w !== w || state.h !== h) {
    state = setup(w, h);
  }
  const s = state;
  const { gl } = s;
  let t0 = stamp();
  const sync = new Uint8Array(4);
  const lap = (name: string) => {
    if (profiling) {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sync);
    }
    const t = stamp();
    photoTimes[name] = t - t0;
    t0 = t;
  };
  const px = w / 1080;
  const set = prepareSet(s, layers, look.bgBlur * px);
  lap("set");
  const has = {
    under: Boolean(layers.under),
    mid: Boolean(layers.mid),
    near: Boolean(layers.near),
    fx: Boolean(layers.fx),
    glow: Boolean(layers.glow),
    shade: Boolean(layers.shade),
  };
  for (const name of ["under", "mid", "near", "fx", "glow"] as const) {
    const from = layers[name];
    if (from) {
      upload(s, s.layer[name], from);
    }
  }
  if (layers.shade) {
    upload(s, s.shade, layers.shade);
  }
  lap("upload");
  const [a, b, c, d, e, f] = layers.setMatrix;
  const cam = { mat3: [a, b, 0, c, d, 0, e, f, 1] };
  const flags = {
    hasUnder: Number(has.under),
    hasMid: Number(has.mid),
    hasNear: Number(has.near),
    hasFx: Number(has.fx),
    hasGlow: Number(has.glow),
    hasShade: Number(has.shade),
  };
  const gradient = {
    gradAt: [look.gradAt[0] * px, look.gradAt[1] * px],
    gradR: look.gradR * px,
    gradCol: look.gradCol,
    gradK: look.gradK,
    gradFall: look.gradFall * px,
    gradFig: look.gradFig,
    farK: look.farK,
    shadeMul: look.shadeMul,
  };
  if (has.near) {
    // the foreground out of focus: taken down to a quarter in one step (four bilinear taps cover each 4x4 block), blurred there, laid back in big
    down(s, s.layer.near, s.nearQ);
    blur(s, s.nearQ, s.nearTmp, Math.max(0.3, Math.sqrt(Math.max(0, (look.nearBlur * px) ** 2 - baseSigma(4) ** 2)) / 4));
  }
  // the small picture: the set at the softness of the frame's own, all the layers, the light gradient
  const small = set.deep ? set.deep.l1 : set.soft;
  const smallPass = (thr: number, surf: number, glowK: number, glowOn: boolean) =>
    pass(
      s,
      s.progs.small,
      s.small,
      { bg: small, under: s.layer.under, shade: s.shade, mid: s.layer.mid, nearT: s.nearQ, fx: s.layer.fx, glow: s.layer.glow },
      {
        ...flags,
        hasGlow: Number(has.glow && glowOn),
        ...gradient,
        cam,
        texel: [1 / w, 1 / h],
        size: [w, h],
        thr,
        surf,
        figSurf: look.bloomFigures,
        glowK,
      }
    );
  // the meter: the frame's median below the title band, from an eighth-size copy of the small picture (or of the
  // small picture with its bloom on it)
  const meter = (lit = false) => {
    if (lit) {
      pass(s, s.progs.lit, s.meter, { small: s.small, bloom: s.bloom }, {});
    } else {
      down(s, s.small, s.meter);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.meter.fb);
    gl.readPixels(0, 0, s.meter.w, s.meter.h, gl.RGBA, gl.UNSIGNED_BYTE, s.meterPx);
    return medianOf(s.meterPx, s.meter.w, s.meter.h, Math.ceil((420 / 1920) * s.meter.h));
  };
  // bloom: the brights blurred tight at a quarter and wide at an eighth
  const bloomOn = look.bloomTight > 0 || look.bloomWide > 0;
  const bloom = () => {
    pass(s, s.progs.down, s.tight, { src: s.bright }, { texel: [0.25 / s.bright.w, 0.25 / s.bright.h] });
    blur(s, s.tight, s.smallTmp, (TEXEL.tight * px) / 4);
    down(s, s.bright, s.wide);
    blur(s, s.wide, s.wideTmp, Math.sqrt((TEXEL.wide * px) ** 2 - baseSigma(8) ** 2) / 8);
    pass(s, s.progs.bloom, s.bloom, { tight: s.tight, wide: s.wide }, { tightK: look.bloomTight, wideK: look.bloomWide, tint: look.keyMul });
  };
  let thr = look.bloomThreshold;
  let surf = look.bloomSurface;
  let glowGain = 1;
  // the exposure is read off the scene, not its lights: a shaft of sun or a lamp lights the frame, it does not
  // turn the rest of it down
  smallPass(thr, surf, 1, false);
  const median = meter();
  lap("small");
  const highKeyed = look.median !== null && median > look.highKey && (surf > 0 || thr < HIGH_KEY_THRESHOLD);
  if (highKeyed) {
    // a pale set in full light: its surfaces stop blooming, and the lights bloom only from their whitest
    thr = Math.max(thr, HIGH_KEY_THRESHOLD);
    surf = 0;
  }
  const gamma = look.median === null ? 1 : gammaFor(median, look.median, look.black, look.gammaRange);
  const load = (tex: WebGLTexture, gammaOf: number, was: string, knee?: number) => {
    const table = lutFor({ gamma: gammaOf, shadeMul: look.shadeMul, keyMul: look.keyMul, black: look.black, ...(knee === undefined ? {} : { knee }) });
    if (table.key !== was) {
      gl.bindTexture(gl.TEXTURE_3D, tex);
      // (a 3D upload takes no unpacking options: the layers' premultiply is off for it)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, LUT_N, LUT_N, LUT_N, gl.RGBA, gl.UNSIGNED_BYTE, table.data);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    }
    return table.key;
  };
  s.lutKey = load(s.lut, gamma, s.lutKey);
  // the figures are lit in the scene's colours already: a pale set pulled far down does not take their faces with it
  const figGamma = Math.min(Math.max(gamma, look.figureGammaMin), Math.max(look.figureGammaMax, look.gammaRange[0]));
  // (and their own saturation knee: a dyed robe is not to clip where a lit wall would not)
  const figLut = (figGamma !== gamma || look.figureKnee !== undefined) && (has.mid || has.near);
  if (figLut) {
    s.lutFigKey = load(s.lutFig, figGamma, s.lutFigKey, look.figureKnee);
  }
  lap("meter");
  if (has.glow && look.glowCap > 0) {
    // what the lights add to the median as printed, bloom included, turned down to the cap
    const printed = (m: number) => (look.median === null ? m : toneOf(m, gamma, look.black));
    smallPass(thr, surf, 1, false);
    if (bloomOn) {
      bloom();
    }
    const without = printed(meter(bloomOn));
    smallPass(thr, surf, 1, true);
    if (bloomOn) {
      bloom();
    }
    let lift = printed(meter(bloomOn)) - without;
    // (twice: through the tone curve's shoulder the lift is not quite in proportion to the light)
    for (let i = 0; i < 2 && lift > look.glowCap * 1.02; i += 1) {
      glowGain *= look.glowCap / lift;
      smallPass(thr, surf, glowGain, true);
      if (bloomOn) {
        bloom();
      }
      lift = i === 0 ? printed(meter(bloomOn)) - without : 0;
    }
  } else {
    if (has.glow || highKeyed) {
      // (the picture metered had no lights in it, or bloomed from another threshold)
      smallPass(thr, surf, 1, true);
    }
    if (bloomOn) {
      bloom();
    }
  }
  lap("bloom");
  const deep = set.deep;
  const sharpOrSoft = deep ? set.sharp : set.soft;
  pass(
    s,
    s.progs.final,
    s.out,
    {
      bgLo: sharpOrSoft,
      bgHi: sharpOrSoft,
      bgDepth: deep ? deep.depth : sharpOrSoft,
      bgL1: deep ? deep.l1 : sharpOrSoft,
      bgL2: deep ? deep.l2 : sharpOrSoft,
      under: s.layer.under,
      shade: s.shade,
      mid: s.layer.mid,
      // (a foreground asked to be sharp is laid in at full size)
      nearT: look.nearBlur < 0.5 ? s.layer.near : s.nearQ,
      fx: s.layer.fx,
      glow: s.layer.glow,
      bloom: s.bloom,
      lut: { tex3d: s.lut },
      lutFig: { tex3d: s.lutFig },
    },
    {
      ...flags,
      ...gradient,
      hasBloom: Number(bloomOn),
      thr,
      bloomK: (look.bloomTight + look.bloomWide) * surf,
      figSurf: look.bloomFigures,
      glowK: glowGain,
      figLut: Number(figLut),
      tint: look.keyMul,
      hasDepth: Number(Boolean(deep && look.coc)),
      coc: deep && look.coc ? [look.coc.k * px, look.coc.focus, deep.s1, deep.s2] : [0, 0, 1, 2],
      size: [w, h],
      cam,
      setMean: look.setMean,
      nearMix: look.nearMix,
      nearShade: look.nearShade,
      vigK: look.vignette,
      // (a frame moved after it is made takes its dither after the move)
      dither: layers.warp ? 0 : look.dither,
      seed: look.seed,
    }
  );
  let done = s.out;
  if (layers.warp) {
    // row-major in, column-major to GL
    const [h11, h12, h13, h21, h22, h23, h31, h32, h33] = layers.warp;
    s.warped = s.warped ?? target(gl, w, h);
    pass(s, s.progs.warp, s.warped, { src: s.out }, { warp: { mat3: [h11, h21, h31, h12, h22, h32, h13, h23, h33] }, size: [w, h], dither: look.dither, seed: look.seed });
    done = s.warped;
  }
  lap("final");
  gl.bindFramebuffer(gl.FRAMEBUFFER, done.fb);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(s.pixels.data.buffer));
  lap("read");
  ctx.putImageData(s.pixels, 0, 0);
  lap("put");
  photoLast = { ...look, bloomThreshold: thr, bloomSurface: surf, median, gamma, figGamma, glowGain, highKeyed };
};
