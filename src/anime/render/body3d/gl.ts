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
const LINE = 0.0105;
/** Render this many times finer than the canvas and let drawImage filter it down: the antialiasing. */
const SUPER = 2;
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

const LINE_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tCol;
uniform sampler2D tInfo;
uniform sampler2D tInk;
uniform vec2 uOrigin;
uniform vec2 uSize;
uniform float uR;
uniform float uDepth;
uniform float uCrease;
out vec4 oColor;

vec3 normalOf(vec4 info) {
  vec2 xy = info.gb * 2.0 - 1.0;
  return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
}

void main() {
  ivec2 size = ivec2(uSize);
  ivec2 p = ivec2(gl_FragCoord.xy - uOrigin);
  vec4 c0 = texelFetch(tCol, p, 0);
  vec4 i0 = texelFetch(tInfo, p, 0);
  vec4 k0 = texelFetch(tInk, p, 0);
  bool here = c0.a > 0.5;
  vec3 n0 = normalOf(i0);
  float best = 1e4;
  vec3 ink = k0.rgb;
  float lit = k0.a;
  float reach = uR * 1.35;
  for (int s = 1; s <= 3; s++) {
    float rad = max(1.0, reach * float(s) / 3.0);
    for (int k = 0; k < 8; k++) {
      float a = float(k) * 0.7853982;
      ivec2 q = clamp(p + ivec2(round(vec2(cos(a), sin(a)) * rad)), ivec2(0), size - 1);
      vec4 c1 = texelFetch(tCol, q, 0);
      bool there = c1.a > 0.5;
      bool edge = here != there;
      vec4 i1 = texelFetch(tInfo, q, 0);
      if (here && there) {
        edge = abs(i1.r - i0.r) > 0.002 || abs(i1.a - i0.a) > uDepth || dot(n0, normalOf(i1)) < uCrease;
      }
      if (edge && rad < best) {
        best = rad;
        // the line takes the ink of whichever piece is in front
        if (there && (!here || i1.a > i0.a + 0.001)) {
          vec4 k1 = texelFetch(tInk, q, 0);
          ink = k1.rgb;
          lit = k1.a;
        }
      }
    }
    if (best < 1e3) {
      break;
    }
  }
  float width = lit > 0.75 ? uR * 0.8 : uR * 1.35;
  if (best <= width + 0.01) {
    oColor = vec4(ink, 1.0);
  } else if (here) {
    oColor = vec4(c0.rgb, 1.0);
  } else {
    oColor = vec4(0.0);
  }
}
`;

type Gl = {
  renderer: WebGLRenderer;
  target: WebGLRenderTarget;
  scene: Scene;
  camera: Camera;
  cel: RawShaderMaterial;
  depth: RawShaderMaterial;
  line: RawShaderMaterial;
  quad: Mesh;
  pool: Mesh[];
};

let gl: Gl | null = null;

const setup = (): Gl => {
  if (gl) {
    return gl;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.sortObjects = true;
  const target = new WebGLRenderTarget(512, 512, {
    count: 3,
    type: UnsignedByteType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: true,
    generateMipmaps: false,
  });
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
  const line = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: QUAD_VERT,
    fragmentShader: LINE_FRAG,
    uniforms: {
      tCol: { value: target.textures[0] },
      tInfo: { value: target.textures[1] },
      tInk: { value: target.textures[2] },
      uOrigin: { value: new Vector2() },
      uSize: { value: new Vector2() },
      uR: { value: 2 },
      uDepth: { value: 0.22 / (2 * DEPTH_SPAN) },
      uCrease: { value: 0.55 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const tri = new BufferGeometry();
  tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new Mesh(tri, line);
  quad.frustumCulled = false;
  gl = { renderer, target, scene: new Scene(), camera: new Camera(), cel, depth, line, quad, pool: [] };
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

/** Where on the canvas the figure goes, in the figure's own units (the rig's: y down). */
export type Box = { x0: number; y0: number; x1: number; y1: number };

const grow = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(256, n)));

/**
 * Print parts into the 2D context. `which` picks the pass: everything but the
 * late parts, or only the late parts (hidden where the rest is in front).
 */
export const printParts = (ctx: CanvasRenderingContext2D, parts: Part[], box: Box, which: "body" | "late") => {
  const m = ctx.getTransform();
  const corners = [
    [box.x0, box.y0],
    [box.x1, box.y0],
    [box.x0, box.y1],
    [box.x1, box.y1],
  ].map(([x = 0, y = 0]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] as const);
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const dx0 = Math.max(0, Math.floor(Math.min(...xs)));
  const dy0 = Math.max(0, Math.floor(Math.min(...ys)));
  const dx1 = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs)));
  const dy1 = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys)));
  const rw = dx1 - dx0;
  const rh = dy1 - dy0;
  if (rw < 2 || rh < 2) {
    return;
  }
  const g = setup();
  const ss = Math.min(SUPER, MAX_SIDE / Math.max(rw, rh));
  const w = Math.max(1, Math.round(rw * ss));
  const h = Math.max(1, Math.round(rh * ss));
  const canvas = g.renderer.domElement;
  if (canvas.width < w || canvas.height < h) {
    g.renderer.setSize(Math.max(canvas.width, grow(w)), Math.max(canvas.height, grow(h)), false);
  }
  if (g.target.width < w || g.target.height < h) {
    g.target.setSize(Math.max(g.target.width, grow(w)), Math.max(g.target.height, grow(h)));
  }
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
  const { renderer, target } = g;
  // a render target carries its own viewport: the figure goes in its bottom-left corner
  target.viewport.set(0, 0, w, h);
  target.scissor.set(0, 0, w, h);
  target.scissorTest = true;
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear(true, true, false);
  renderer.render(g.scene, g.camera);
  // the line pass, into the top-left of the visible canvas
  const scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
  const u = g.line.uniforms;
  const origin = u.uOrigin?.value as Vector2;
  origin.set(0, canvas.height - h);
  (u.uSize?.value as Vector2).set(w, h);
  if (u.uR) {
    u.uR.value = Math.max(0.7 * ss, LINE * scale * ss);
  }
  renderer.setRenderTarget(null);
  renderer.setViewport(0, canvas.height - h, w, h);
  renderer.setScissor(0, canvas.height - h, w, h);
  renderer.setScissorTest(true);
  g.scene.clear();
  g.scene.add(g.quad);
  renderer.render(g.scene, g.camera);
  renderer.setScissorTest(false);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, w, h, dx0, dy0, rw, rh);
  ctx.restore();
};
