import { BLUR, DOWN, FINAL, LIGHT, SMALL, VERTEX } from "./shaders";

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

/** Layers of one frame, each a canvas the size of the frame (the set is bigger). */
export type PhotoLayers = {
  /** the painted set, with its bleed; uploaded and blurred again only when `setKey` changes */
  set: HTMLCanvasElement;
  setKey: string;
  /** frame uv (0..1, y down) to set uv: [a, b, c, d, e, f] for u' = a u + c v + e, v' = b u + d v + f */
  setMatrix: readonly [number, number, number, number, number, number];
  under: HTMLCanvasElement | null;
  mid: HTMLCanvasElement | null;
  near: HTMLCanvasElement | null;
  fx: HTMLCanvasElement | null;
};

/** How the frame is photographed. Lengths are in pixels of a 1080-wide frame. */
export type PhotoLook = {
  /** depth of field on the set: the Gaussian's sigma */
  bgBlur: number;
  /** the defocused foreground's sigma */
  nearBlur: number;
  /** where the key light is, in frame pixels (may be off the frame) */
  keyPx: readonly [number, number];
  keyCol: Rgb;
  /** the set's average light, normalised to luminance 1 */
  ambient: Rgb;
  /** the colour shadows go to on this set, as a multiplier */
  shade: Rgb;
  rim: number;
  rimR: number;
  wrap: number;
  tint: number;
  shadeK: number;
  diffusion: number;
  bloom: number;
  bloomThreshold: number;
  para: number;
  paraR: number;
  /** light in the air on the key's side, screened (lifts blacks, unlike para) */
  haze: number;
  lift: number;
  saturation: number;
  contrast: number;
  vignette: number;
  grain: number;
  seed: number;
};

/** Sigma of each blurred copy of the set, roughly, in full-size pixels (from the kernels in prepareSet). */
const SET_LEVELS = [0, 2, 12, 26] as const;

type State = {
  gl: GL;
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  progs: Record<"down" | "blur" | "small" | "light" | "final", WebGLProgram>;
  uniforms: Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>;
  vao: WebGLVertexArrayObject;
  layer: Record<"under" | "mid" | "near" | "fx", Tex>;
  set: { sharp: Tex; levels: Target[]; tmp: Target[]; key: string; sw: number; sh: number } | null;
  nearQ: Target;
  nearTmp: Target;
  small: Target;
  /** the small picture's second output: only what may glow */
  smallGlow: Target;
  smallTmp: Target;
  diff: Target;
  /** diffusion and bloom together, with the soft figure matte in alpha */
  light: Target;
  eighth: Target;
  eighthTmp: Target;
  bloom: Target;
  out: Target;
  pixels: ImageData;
};

let state: State | null = null;
/** The look of the last frame photographed, for checking. */
export let photoLast: PhotoLook | null = null;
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
  const progs = { down: compile(gl, DOWN), blur: compile(gl, BLUR), small: compile(gl, SMALL), light: compile(gl, LIGHT), final: compile(gl, FINAL) };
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
  const [small, smallGlow] = pair(gl, ...q(4));
  return {
    gl,
    canvas,
    w,
    h,
    progs,
    uniforms: new Map(),
    vao,
    layer: { under: texture(gl, w, h), mid: texture(gl, w, h), near: texture(gl, w, h), fx: texture(gl, w, h) },
    set: null,
    nearQ: target(gl, ...q(4)),
    nearTmp: target(gl, ...q(4)),
    small,
    smallGlow,
    smallTmp: target(gl, ...q(4)),
    diff: target(gl, ...q(4)),
    light: target(gl, ...q(4)),
    eighth: target(gl, ...q(8)),
    eighthTmp: target(gl, ...q(8)),
    bloom: target(gl, ...q(8)),
    out: target(gl, w, h),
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
const pass = (s: State, prog: WebGLProgram, into: Target, textures: Record<string, Tex>, values: Record<string, Uniform>) => {
  const { gl } = s;
  gl.useProgram(prog);
  let unit = 0;
  for (const [name, t] of Object.entries(textures)) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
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
    } else {
      gl.uniform3f(at, v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
  gl.viewport(0, 0, into.w, into.h);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

const down = (s: State, from: Tex, into: Target, thr = 0) => pass(s, s.progs.down, into, { src: from }, { texel: [1 / from.w, 1 / from.h], thr });

/** A separable Gaussian, `spread` texels per tap step: sigma is about 1.4 x spread texels of `t`. */
const blur = (s: State, t: Target, tmp: Target, spread: number) => {
  pass(s, s.progs.blur, tmp, { src: t }, { dir: [spread / t.w, 0] });
  pass(s, s.progs.blur, t, { src: tmp }, { dir: [0, spread / t.h] });
};

const upload = (s: State, t: Tex, from: HTMLCanvasElement) => {
  const { gl } = s;
  gl.bindTexture(gl.TEXTURE_2D, t.tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, from);
};

/**
 * The set, once a shot (every frame for a set that moves): uploaded, then
 * taken down to three softer copies at half, a quarter and an eighth of its
 * size. The half copy is only filtered down, not blurred: a blur at that size
 * costs more than the rest of the frame's passes together.
 */
const prepareSet = (s: State, layers: PhotoLayers) => {
  const { gl } = s;
  const sw = layers.set.width;
  const sh = layers.set.height;
  if (!s.set || s.set.sw !== sw || s.set.sh !== sh) {
    s.set = {
      sharp: texture(gl, sw, sh),
      levels: [target(gl, sw / 2, sh / 2), target(gl, sw / 4, sh / 4), target(gl, sw / 8, sh / 8)],
      tmp: [target(gl, sw / 4, sh / 4), target(gl, sw / 8, sh / 8)],
      key: "",
      sw,
      sh,
    };
  }
  const set = s.set;
  if (layers.setKey !== "" && set.key === layers.setKey) {
    return set;
  }
  upload(s, set.sharp, layers.set);
  const [l1, l2, l3] = set.levels as [Target, Target, Target];
  const [t2, t3] = set.tmp as [Target, Target];
  down(s, set.sharp, l1);
  down(s, l1, l2);
  blur(s, l2, t2, 2.2);
  down(s, l2, l3);
  blur(s, l3, t3, 1.6);
  set.key = layers.setKey;
  return set;
};

const stamp = () => performance.now();

/**
 * Photograph the layers into `ctx` (its whole canvas, which must be the size
 * the layers were drawn at). Throws if WebGL2 is missing; the caller falls
 * back to the 2D passes.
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
  photoLast = look;
  const set = prepareSet(s, layers);
  lap("set");
  const has = { under: Boolean(layers.under), mid: Boolean(layers.mid), near: Boolean(layers.near), fx: Boolean(layers.fx) };
  for (const name of ["under", "mid", "near", "fx"] as const) {
    const from = layers[name];
    if (from) {
      upload(s, s.layer[name], from);
    }
  }
  lap("upload");
  const [a, b, c, d, e, f] = layers.setMatrix;
  const cam = { mat3: [a, b, 0, c, d, 0, e, f, 1] };
  const flags = { hasUnder: Number(has.under), hasMid: Number(has.mid), hasNear: Number(has.near), hasFx: Number(has.fx) };
  if (has.near) {
    // the foreground out of focus: taken down to a quarter in one step (four bilinear taps cover each 4x4 block), blurred there, laid back in big
    down(s, s.layer.near, s.nearQ);
    blur(s, s.nearQ, s.nearTmp, Math.max(0.5, (look.nearBlur * px) / 4 / 1.4));
  }
  const [l1, l2, l3] = set.levels as [Target, Target, Target];
  pass(s, s.progs.small, s.small, { bg: l2, under: s.layer.under, mid: s.layer.mid, nearT: s.nearQ, fx: s.layer.fx }, { ...flags, cam, texel: [1 / w, 1 / h] });
  // diffusion at a quarter: about 12 px of soft
  pass(s, s.progs.blur, s.smallTmp, { src: s.small }, { dir: [2.2 / s.small.w, 0] });
  pass(s, s.progs.blur, s.diff, { src: s.smallTmp }, { dir: [0, 2.2 / s.small.h] });
  // bloom at an eighth: only the brights, about 40 px wide
  down(s, s.smallGlow, s.eighth, look.bloomThreshold);
  pass(s, s.progs.blur, s.eighthTmp, { src: s.eighth }, { dir: [3 / s.eighth.w, 0] });
  pass(s, s.progs.blur, s.bloom, { src: s.eighthTmp }, { dir: [0, 3 / s.eighth.h] });
  pass(s, s.progs.light, s.light, { diff: s.diff, bloom: s.bloom }, { diffK: look.diffusion, bloomK: look.bloom });
  lap("small");
  // the set's depth of field: the two blurred copies either side of the sigma asked for
  const levels: Tex[] = [set.sharp, l1, l2, l3];
  const sigma = Math.max(0, look.bgBlur * px);
  let lo = 0;
  while (lo < SET_LEVELS.length - 2 && sigma > (SET_LEVELS[lo + 1] ?? 0)) {
    lo += 1;
  }
  const span = (SET_LEVELS[lo + 1] ?? 1) - (SET_LEVELS[lo] ?? 0);
  let bgT = Math.min(1, Math.max(0, (sigma - (SET_LEVELS[lo] ?? 0)) / span));
  // within a tenth of a level, take that level alone: a full-size tap saved
  if (bgT > 0.9) {
    lo += 1;
    bgT = 0;
  } else if (bgT < 0.1) {
    bgT = 0;
  }
  pass(
    s,
    s.progs.final,
    s.out,
    {
      bgLo: levels[lo] as Tex,
      bgHi: levels[Math.min(lo + 1, levels.length - 1)] as Tex,
      bgWrap: l3,
      under: s.layer.under,
      mid: s.layer.mid,
      nearT: s.nearQ,
      fx: s.layer.fx,
      light: s.light,
    },
    {
      ...flags,
      size: [w, h],
      cam,
      bgT,
      keyPx: [look.keyPx[0] * px, look.keyPx[1] * px],
      keyCol: look.keyCol,
      ambient: look.ambient,
      shade: look.shade,
      rimK: look.rim,
      rimR: look.rimR * px,
      wrapK: look.wrap,
      tintK: look.tint,
      shadeK: look.shadeK,
      paraK: look.para,
      paraR: look.paraR * px,
      hazeK: look.haze,
      liftK: look.lift,
      satK: look.saturation,
      contrastK: look.contrast,
      vigK: look.vignette,
      grainK: look.grain,
      seed: look.seed,
    }
  );
  lap("final");
  gl.bindFramebuffer(gl.FRAMEBUFFER, s.out.fb);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(s.pixels.data.buffer));
  lap("read");
  ctx.putImageData(s.pixels, 0, 0);
  lap("put");
};
