import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  DoubleSide,
  GLSL3,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  type Matrix4,
  Mesh,
  NearestFilter,
  RawShaderMaterial,
  Scene,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { type Mesh as Built, normalsOf, PAINT } from "./mesh";

/**
 * Printing a modelled figure back into the drawing. Two passes on an
 * offscreen WebGL canvas, both under an orthographic lens that is the 2D
 * context's own transform, so the picture lands pixel for pixel where the
 * drawn body would have been, mirrored, leaning and scaled with it:
 *
 *   1. cel: each piece in its flat fill, or its one shadow tone where it is
 *      turned from the key light (a hard cut, no gradient); alongside, the
 *      piece's number, its normal and its depth, and its ink.
 *   2. line: ink wherever the figure meets the paper, one piece meets
 *      another, a nearer part crosses a farther one, or the surface folds
 *      sharply (pleats, knuckles); heavier on the side away from the light.
 *
 * The result is drawn onto the 2D canvas with `drawImage`.
 */

/** Toward the key light, in figure space: ahead of the figure (screen-right), above it, toward the lens. */
const LIGHT = new Vector3(0.55, 0.66, 0.52).normalize();
/** Depth is written as 0..1 over this many head radii either side of the figure's middle. */
const DEPTH_SPAN = 8;
/** Half the house line, in head radii, where the light falls on it. */
const LINE = 0.016;
/** Render this many times finer than the canvas and let drawImage filter it down: the antialiasing. */
const SUPER = 2;
/** At most this many pixels printed per figure: past it, print less finely. */
const BUDGET = 1_200_000;
const MAX_SIDE = 4096;

const CEL_VERT = `
precision highp float;
in vec3 position;
in vec3 normal;
in vec3 fill;
in vec3 shade;
in vec3 ink;
in float pid;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
out vec3 vN;
out vec3 vFill;
out vec3 vShade;
out vec3 vInk;
out float vId;
out float vZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vN = mat3(modelMatrix) * normal;
  vFill = fill;
  vShade = shade;
  vInk = ink;
  vId = pid;
  vZ = w.z;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const CEL_FRAG = `
precision highp float;
in vec3 vN;
in vec3 vFill;
in vec3 vShade;
in vec3 vInk;
in float vId;
in float vZ;
uniform vec3 uLight;
uniform float uDepthScale;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
layout(location = 2) out vec4 oInk;
void main() {
  vec3 n = normalize(vN);
  // the inside of a skirt or a cuff, seen past its edge
  bool inside = n.z < -0.08;
  bool lit = !inside && dot(n, uLight) > 0.1;
  vec3 c = lit ? vFill : vShade;
  if (inside) {
    c = vShade * 0.78;
    n = -n;
  }
  oCol = vec4(c, 1.0);
  oInfo = vec4(vId / 255.0, n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, clamp(0.5 + vZ * uDepthScale, 0.0, 1.0));
  oInk = vec4(vInk, lit ? 1.0 : 0.5);
}
`;

const DEPTH_FRAG = `
precision highp float;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
layout(location = 2) out vec4 oInk;
void main() {
  oCol = vec4(0.0);
  oInfo = vec4(0.0);
  oInk = vec4(0.0);
}
`;

const QUAD_VERT = `
precision highp float;
in vec3 position;
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const NORMAL_OF = `
vec3 normalOf(vec4 info) {
  vec2 xy = info.gb * 2.0 - 1.0;
  return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
}
`;

/**
 * Edges, one pixel wide: a pixel of the figure whose neighbour is paper,
 * another piece, a part well behind it or a sharp fold. Only the nearer side
 * of an edge is marked, and it carries that side's ink.
 */
const EDGE_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tCol;
uniform sampler2D tInfo;
uniform sampler2D tInk;
uniform vec2 uSize;
uniform float uDepth;
uniform float uCrease;
out vec4 oEdge;
${NORMAL_OF}
const ivec2 NEXT[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
void main() {
  ivec2 size = ivec2(uSize);
  ivec2 p = ivec2(gl_FragCoord.xy);
  oEdge = vec4(0.0);
  vec4 c0 = texelFetch(tCol, p, 0);
  if (c0.a < 0.5) {
    return;
  }
  vec4 i0 = texelFetch(tInfo, p, 0);
  vec3 n0 = normalOf(i0);
  bool edge = false;
  for (int k = 0; k < 4; k++) {
    ivec2 q = p + NEXT[k];
    if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y || texelFetch(tCol, q, 0).a < 0.5) {
      edge = true;
      break;
    }
    vec4 i1 = texelFetch(tInfo, q, 0);
    bool apart = abs(i1.r - i0.r) > 0.002 || abs(i1.a - i0.a) > uDepth || dot(n0, normalOf(i1)) < uCrease;
    if (apart && i0.a + 0.001 >= i1.a) {
      edge = true;
      break;
    }
  }
  if (edge) {
    vec4 k0 = texelFetch(tInk, p, 0);
    oEdge = vec4(k0.rgb, k0.a > 0.75 ? 1.0 : 0.5);
  }
}
`;

/** Along each row, the nearest edge within reach: its ink, how far, and whether it is lit. */
const ROW_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tEdge;
uniform vec2 uSize;
uniform int uReach;
out vec4 oNear;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int w = int(uSize.x);
  oNear = vec4(0.0);
  int best = 1000;
  for (int d = 0; d <= uReach && d < best; d++) {
    for (int s = -1; s <= 1; s += 2) {
      int x = p.x + d * s;
      if (x < 0 || x >= w) {
        continue;
      }
      vec4 e = texelFetch(tEdge, ivec2(x, p.y), 0);
      if (e.a > 0.0 && d < best) {
        best = d;
        oNear = vec4(e.rgb, (float(d) + 1.0 + (e.a > 0.75 ? 32.0 : 0.0)) / 255.0);
      }
      if (d == 0) {
        break;
      }
    }
  }
}
`;

/**
 * Down each column, the nearest edge of all (the rows already hold their
 * nearest), then ink within the line's half width of it, else the fill.
 * Written upside down, so the rows read back top first.
 */
const LINE_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tNear;
uniform sampler2D tCol;
uniform vec2 uSize;
uniform int uReach;
uniform vec2 uWidth;
out vec4 oColor;
void main() {
  ivec2 size = ivec2(uSize);
  ivec2 p = ivec2(int(gl_FragCoord.x), size.y - 1 - int(gl_FragCoord.y));
  float best = 1e6;
  vec3 ink = vec3(0.0);
  float width = 0.0;
  for (int d = -uReach; d <= uReach; d++) {
    int y = p.y + d;
    if (y < 0 || y >= size.y || float(d * d) >= best) {
      continue;
    }
    vec4 n = texelFetch(tNear, ivec2(p.x, y), 0);
    if (n.a > 0.0) {
      int code = int(round(n.a * 255.0));
      float dx = float(code % 32 - 1);
      float d2 = dx * dx + float(d * d);
      if (d2 < best) {
        best = d2;
        ink = n.rgb;
        width = code >= 32 ? uWidth.x : uWidth.y;
      }
    }
  }
  if (best <= (width + 0.01) * (width + 0.01)) {
    oColor = vec4(ink, 1.0);
    return;
  }
  vec4 c0 = texelFetch(tCol, p, 0);
  oColor = c0.a > 0.5 ? vec4(c0.rgb, 1.0) : vec4(0.0);
}
`;

type Gl = {
  renderer: WebGLRenderer;
  /** the cel pass: fill, piece and normal and depth, ink */
  target: WebGLRenderTarget;
  edges: WebGLRenderTarget;
  rows: WebGLRenderTarget;
  out: WebGLRenderTarget;
  scene: Scene;
  camera: Camera;
  cel: RawShaderMaterial;
  depth: RawShaderMaterial;
  edge: RawShaderMaterial;
  row: RawShaderMaterial;
  line: RawShaderMaterial;
  quad: Mesh;
  pool: Mesh[];
  /** the printed figure comes back through here on its way to the drawing */
  paper: HTMLCanvasElement;
  paperCtx: CanvasRenderingContext2D;
};

let gl: Gl | null = null;

const flat = (count: number) =>
  new WebGLRenderTarget(512, 512, {
    count,
    type: UnsignedByteType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: count > 1,
    generateMipmaps: false,
  });

const pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
  new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: QUAD_VERT,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });

const setup = (): Gl => {
  if (gl) {
    return gl;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.sortObjects = true;
  const target = flat(3);
  const edges = flat(1);
  const rows = flat(1);
  const out = flat(1);
  const cel = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: CEL_VERT,
    fragmentShader: CEL_FRAG,
    uniforms: { uLight: { value: LIGHT }, uDepthScale: { value: 0.5 / DEPTH_SPAN } },
    side: DoubleSide,
  });
  const depth = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: CEL_VERT,
    fragmentShader: DEPTH_FRAG,
    side: DoubleSide,
    colorWrite: false,
  });
  const size = new Vector2();
  const reach = { value: 2 };
  const edge = pass(EDGE_FRAG, {
    tCol: { value: target.textures[0] },
    tInfo: { value: target.textures[1] },
    tInk: { value: target.textures[2] },
    uSize: { value: size },
    uDepth: { value: 0.22 / (2 * DEPTH_SPAN) },
    uCrease: { value: 0.55 },
  });
  const row = pass(ROW_FRAG, { tEdge: { value: edges.texture }, uSize: { value: size }, uReach: reach });
  const line = pass(LINE_FRAG, {
    tNear: { value: rows.texture },
    tCol: { value: target.textures[0] },
    uSize: { value: size },
    uReach: reach,
    uWidth: { value: new Vector2() },
  });
  const tri = new BufferGeometry();
  tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new Mesh(tri, line);
  quad.frustumCulled = false;
  const paper = document.createElement("canvas");
  const paperCtx = paper.getContext("2d");
  if (!paperCtx) {
    throw new Error("body3d: no 2D context for the paper canvas");
  }
  gl = { renderer, target, edges, rows, out, scene: new Scene(), camera: new Camera(), cel, depth, edge, row, line, quad, pool: [], paper, paperCtx };
  return gl;
};

/** A built mesh as a three geometry with the paint attributes the cel pass reads. */
export const geometryOf = (m: Built): BufferGeometry => {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(m.pos), 3));
  geo.setAttribute("normal", new BufferAttribute(normalsOf(m), 3));
  const paint = new InterleavedBuffer(new Float32Array(m.paint), PAINT);
  geo.setAttribute("fill", new InterleavedBufferAttribute(paint, 3, 0));
  geo.setAttribute("shade", new InterleavedBufferAttribute(paint, 3, 3));
  geo.setAttribute("ink", new InterleavedBufferAttribute(paint, 3, 6));
  geo.setAttribute("pid", new InterleavedBufferAttribute(paint, 1, 9));
  geo.setIndex(new BufferAttribute(new Uint32Array(m.idx), 1));
  return geo;
};

export type Part = {
  geo: BufferGeometry;
  matrix: Matrix4;
  /** drawn only in the pass after the head */
  late: boolean;
};

const corner = new Vector3();

/** The figure space (y up) the printed parts cover: exactly, from their own bounds. */
const extentOf = (parts: Part[], which: "body" | "late") => {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const part of parts) {
    // the body pass prints what is not late; the late pass only the late parts
    if (part.late !== (which === "late")) {
      continue;
    }
    if (!part.geo.boundingBox) {
      part.geo.computeBoundingBox();
    }
    const b = part.geo.boundingBox;
    if (!b) {
      continue;
    }
    for (let i = 0; i < 8; i += 1) {
      corner.set(i % 2 ? b.max.x : b.min.x, i % 4 > 1 ? b.max.y : b.min.y, i > 3 ? b.max.z : b.min.z).applyMatrix4(part.matrix);
      x0 = Math.min(x0, corner.x);
      x1 = Math.max(x1, corner.x);
      y0 = Math.min(y0, corner.y);
      y1 = Math.max(y1, corner.y);
    }
  }
  return x0 < x1 && y0 < y1 ? { x0, y0, x1, y1 } : null;
};

const grow = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(256, n)));

/** Point a render target at its bottom-left w by h, growing it if it is too small. */
const aim = (t: WebGLRenderTarget, w: number, h: number) => {
  if (t.width < w || t.height < h) {
    t.setSize(Math.max(t.width, grow(w)), Math.max(t.height, grow(h)));
  }
  t.viewport.set(0, 0, w, h);
  t.scissor.set(0, 0, w, h);
  t.scissorTest = true;
};

/** How much finer than the canvas to print: twice for a small figure, less for one that fills the frame. */
const fineness = (rw: number, rh: number) => Math.max(1, Math.min(SUPER, Math.sqrt(BUDGET / (rw * rh)), MAX_SIDE / Math.max(rw, rh)));

/**
 * Print parts into the 2D context. `which` picks the pass: everything but the
 * late parts, or only the late parts (hidden where the rest is in front).
 */
export const printParts = (ctx: CanvasRenderingContext2D, parts: Part[], which: "body" | "late") => {
  const box = extentOf(parts, which);
  if (!box) {
    return;
  }
  const m = ctx.getTransform();
  // the rig's y runs down the canvas, figure space's up
  const corners = [
    [box.x0, -box.y0],
    [box.x1, -box.y0],
    [box.x0, -box.y1],
    [box.x1, -box.y1],
  ].map(([x = 0, y = 0]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] as const);
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  // room for the outline around the outside
  const pad = 2 + LINE * 2 * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
  const dx0 = Math.max(0, Math.floor(Math.min(...xs) - pad));
  const dy0 = Math.max(0, Math.floor(Math.min(...ys) - pad));
  const dx1 = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs) + pad));
  const dy1 = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys) + pad));
  const rw = dx1 - dx0;
  const rh = dy1 - dy0;
  if (rw < 2 || rh < 2) {
    return;
  }
  const g = setup();
  const ss = fineness(rw, rh);
  const w = Math.max(1, Math.round(rw * ss));
  const h = Math.max(1, Math.round(rh * ss));
  // the lens: figure space (y up) through the canvas transform into this rectangle, as clip space
  const ax = 2 / rw;
  const ay = 2 / rh;
  g.camera.projectionMatrix.set(
    ax * m.a,
    -ax * m.c,
    0,
    ax * (m.e - dx0) - 1,
    -ay * m.b,
    ay * m.d,
    0,
    1 - ay * (m.f - dy0),
    0,
    0,
    -1 / (DEPTH_SPAN * 2),
    0,
    0,
    0,
    0,
    1
  );
  g.camera.projectionMatrixInverse.copy(g.camera.projectionMatrix).invert();
  // the scene: pooled meshes, one per part
  g.scene.clear();
  let used = 0;
  for (const part of parts) {
    if (which === "body" && part.late) {
      continue;
    }
    let mesh = g.pool[used];
    if (!mesh) {
      mesh = new Mesh(part.geo, g.cel);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      g.pool.push(mesh);
    }
    used += 1;
    mesh.geometry = part.geo;
    mesh.matrix.copy(part.matrix);
    mesh.matrixWorld.copy(part.matrix);
    const hidden = which === "late" && !part.late;
    mesh.material = hidden ? g.depth : g.cel;
    // the parts that only hide go down first
    mesh.renderOrder = hidden ? 0 : 1;
    g.scene.add(mesh);
  }
  const P = (globalThis as unknown as { __prof?: number[] }).__prof ?? [];
  const glc = g.renderer.getContext();
  let T = performance.now();
  const lap = (i: number) => { glc.readPixels(0, 0, 1, 1, glc.RGBA, glc.UNSIGNED_BYTE, new Uint8Array(4)); const t = performance.now(); P[i] = (P[i] ?? 0) + t - T; T = t; };
  const { renderer } = g;
  renderer.setClearColor(0x000000, 0);
  aim(g.target, w, h);
  renderer.setRenderTarget(g.target);
  renderer.clear(true, true, false);
  renderer.render(g.scene, g.camera);
  lap(3);
  // the line: edges, then the nearest edge along rows, then down columns
  const scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
  const half = Math.max(0.7 * ss, LINE * scale * ss);
  const lit = half * 0.8;
  const shaded = half * 1.35;
  const u = g.line.uniforms;
  (u.uSize?.value as Vector2).set(w, h);
  (u.uWidth?.value as Vector2).set(lit, shaded);
  if (u.uReach) {
    u.uReach.value = Math.min(30, Math.ceil(shaded));
  }
  g.scene.clear();
  g.scene.add(g.quad);
  const run = (material: RawShaderMaterial, into: WebGLRenderTarget) => {
    g.quad.material = material;
    aim(into, w, h);
    renderer.setRenderTarget(into);
    renderer.render(g.scene, g.camera);
  };
  run(g.edge, g.edges);
  lap(4);
  run(g.row, g.rows);
  lap(5);
  run(g.line, g.out);
  lap(6);
  // back onto paper, and down into the drawing, filtered: the antialiasing
  const paper = g.paper;
  if (paper.width < w || paper.height < h) {
    paper.width = Math.max(paper.width, w);
    paper.height = Math.max(paper.height, h);
  }
  const image = g.paperCtx.createImageData(w, h);
  renderer.readRenderTargetPixels(g.out, 0, 0, w, h, new Uint8Array(image.data.buffer));
  lap(7);
  renderer.setRenderTarget(null);
  g.paperCtx.putImageData(image, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(paper, 0, 0, w, h, dx0, dy0, rw, rh);
  ctx.restore();
  ctx.getImageData(0, 0, 1, 1);
  lap(8);
  P[9] = (P[9] ?? 0) + w * h;
};
