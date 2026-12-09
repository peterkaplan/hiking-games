import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  DataTexture,
  DoubleSide,
  GLSL3,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  LinearFilter,
  type Matrix4,
  Mesh,
  NearestFilter,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { lineFloor } from "../cel";
import { LINE as HOUSE_LINE } from "../pen";
import { type Mesh as Built, CARD, normalsOf, PAINT } from "./mesh";
import { GROUPS, ID } from "./outfit";

/**
 * Printing a modelled figure back into the drawing, as a cel and not as a
 * lit model. Everything happens on an offscreen WebGL canvas under an
 * orthographic lens that is the 2D context's own transform, so the picture
 * lands pixel for pixel where the drawn body would have been, mirrored,
 * leaning and scaled with it, and nothing foreshortens:
 *
 *   1. cel: each piece in exactly two tones, its fill or its one shadow tone
 *      (the same hexes the drawn body uses), cut hard where it turns from
 *      the key light. The light sees a flattened normal, so a shadow falls
 *      as a few long clean shapes down the far side and never as blotches.
 *      Alongside: the piece's number, its normal, its depth, its ink.
 *   2. line: an edge wherever the figure meets the paper, one piece meets
 *      another, a nearer part crosses a farther one or the cloth folds
 *      sharply. Its weight follows the drawn body's rule: the outline heavy,
 *      inner lines lighter, every line fine where the light hits and heavy
 *      on the shadow side, and a fold or an overlap tapering out where it
 *      fades. Edges are found one pixel wide, then grown to that weight by a
 *      distance search along rows and down columns, with soft edges.
 *
 * Only the figure's own rectangle is read back, and drawn onto the 2D canvas
 * filtered down from the finer print.
 */

/** Toward the key light, in figure space (y up): ahead of the figure, above it, toward the lens; the drawn body's KEY. */
const LIGHT = new Vector3(0.6, 0.8, 0.55).normalize();
/** How far the light's view of a surface is flattened top to bottom: shadows run down the body, not across it. */
const FLATTEN = 0.4;
/** Where the shadow starts, as N.L: a wide, fixed terminator. */
const TERMINATOR = 0.12;
/** Depth is written as 0..1 over this many head radii either side of the figure's middle. */
const DEPTH_SPAN = 8;
/** Line weights, as the drawn body's: the outline, a line inside the figure, a fold. */
const WEIGHT = { outline: 1.6, inner: 0.95, fold: 0.75 } as const;
/** The heaviest half line, in head radii: the outline on the shadow side. */
const HALF = (HOUSE_LINE * WEIGHT.outline * 1.45) / 2;
/** Print up to this many times finer than the canvas and let drawImage filter it down: the antialiasing. */
const SUPER = 2;
/** Never print coarser than this, however much of the frame the figure fills. */
const FLOOR = 1.5;
/** Between the two, the finest print that stays inside this many pixels. */
const BUDGET = 900_000;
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
out vec3 vW;
out vec3 vFill;
out vec3 vShade;
out vec3 vInk;
out float vId;
out float vZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * normal;
  vFill = fill;
  vShade = shade;
  vInk = ink;
  vId = pid;
  vZ = w.z;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** Depth to two bytes: the info target's alpha holds the high one, the ink target's the low one. */
const DEPTH_OUT = `
vec2 depthBytes(float z) {
  float d = clamp(0.5 + z * uDepthScale, 0.0, 1.0) * 255.0;
  return vec2(floor(d) / 255.0, fract(d));
}
`;

const CEL_FRAG = `
precision highp float;
in vec3 vN;
in vec3 vW;
in vec3 vFill;
in vec3 vShade;
in vec3 vInk;
in float vId;
in float vZ;
uniform vec3 uLight;
uniform float uMirror;
uniform float uFlatten;
uniform float uTerminator;
uniform float uDepthScale;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
layout(location = 2) out vec4 oInk;
${DEPTH_OUT}
void main() {
  vec3 n = normalize(vN);
  // the inside of a skirt or a cuff, seen past its edge, is in shadow: which side of the
  // surface is seen comes from the surface itself, whatever way its triangles wind
  vec3 face = cross(dFdx(vW), dFdy(vW));
  bool inside = face.z * uMirror < 0.0;
  // the normal as seen: always toward the lens (a rim's normal can tip a little past it)
  n.z = abs(n.z);
  vec3 seen = normalize(vec3(n.x, n.y * uFlatten, n.z));
  // a drawn trouser leg's shadow is not a straight band down its side: its edge breaks
  // into slanting tongues, the folds of the cloth
  float trousers = step(abs(vId - ${ID.trouserL}.0), 0.5) + step(abs(vId - ${ID.trouserR}.0), 0.5);
  float tongue = smoothstep(0.6, 1.0, fract(vW.y * 0.4 + vW.x * 0.3));
  bool lit = !inside && dot(seen, uLight) > uTerminator + trousers * tongue * 0.42;
  vec2 z = depthBytes(vZ);
  oCol = vec4(lit ? vFill : vShade, 1.0);
  oInfo = vec4(vId / 255.0, n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, z.x);
  oInk = vec4(vInk, z.y);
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

const CARD_VERT = `
precision highp float;
in vec3 position;
in vec2 uv;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
out vec2 vUv;
out float vZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vUv = uv;
  vZ = w.z;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** A drawn piece on a card: its own colours and its own ink, at its place in depth. */
const CARD_FRAG = `
precision highp float;
in vec2 vUv;
in float vZ;
uniform sampler2D tCard;
uniform float uDepthScale;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
layout(location = 2) out vec4 oInk;
${DEPTH_OUT}
void main() {
  vec4 t = texture(tCard, vUv);
  if (t.a < 0.5) {
    discard;
  }
  vec2 z = depthBytes(vZ);
  oCol = vec4(t.rgb, 1.0);
  oInfo = vec4(${CARD}.0 / 255.0, 0.5, 0.5, z.x);
  oInk = vec4(0.0, 0.0, 0.0, z.y);
}
`;

const QUAD_VERT = `
precision highp float;
in vec3 position;
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Edges, one pixel wide, each with its weight (0..1 of the heaviest line).
 * Only the nearer side of an edge is marked, and it carries that side's ink.
 * Pieces sewn together (a sleeve and its blazer) are one piece unless one
 * stands clear of the other; marks and cards are never outlined.
 */
const EDGE_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tCol;
uniform sampler2D tInfo;
uniform sampler2D tInk;
uniform sampler2D tGroup;
uniform vec2 uSize;
uniform float uDepth;
uniform float uJoin;
uniform float uCrease;
uniform vec3 uWeight;
out vec4 oEdge;
vec3 normalOf(vec4 info) {
  vec2 xy = info.gb * 2.0 - 1.0;
  return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
}
int pieceOf(vec4 info) {
  return int(round(info.r * 255.0));
}
int groupOf(int id) {
  return int(round(texelFetch(tGroup, ivec2(id, 0), 0).r * 255.0));
}
const ivec2 NEXT[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
void main() {
  ivec2 size = ivec2(uSize);
  ivec2 p = ivec2(gl_FragCoord.xy);
  oEdge = vec4(0.0);
  if (texelFetch(tCol, p, 0).a < 0.5) {
    return;
  }
  vec4 i0 = texelFetch(tInfo, p, 0);
  int id0 = pieceOf(i0);
  int g0 = groupOf(id0);
  if (g0 == 255) {
    return;
  }
  vec4 k0 = texelFetch(tInk, p, 0);
  float z0 = i0.a + k0.a / 255.0;
  vec3 n0 = normalOf(i0);
  float w = 0.0;
  for (int k = 0; k < 4; k++) {
    ivec2 q = p + NEXT[k];
    if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y || texelFetch(tCol, q, 0).a < 0.5) {
      w = max(w, uWeight.x);
      continue;
    }
    vec4 i1 = texelFetch(tInfo, q, 0);
    float gap = z0 - (i1.a + texelFetch(tInk, q, 0).a / 255.0);
    int id1 = pieceOf(i1);
    int g1 = groupOf(id1);
    if (g1 == 255) {
      // a cuff in front of a drawn hand keeps its line
      if (gap > uJoin) {
        w = max(w, uWeight.y);
      }
      continue;
    }
    if (gap < -0.00002) {
      continue;
    }
    if (g1 != g0) {
      w = max(w, uWeight.y);
    } else if (id1 != id0) {
      // sewn pieces: a line where one stands clear of the other, or where it turns away at its own edge
      w = max(w, uWeight.y * max(smoothstep(uJoin, uJoin * 3.0, gap), smoothstep(0.4, 0.15, abs(n0.z))));
    } else {
      w = max(w, uWeight.y * smoothstep(uDepth, uDepth * 2.0, gap));
      w = max(w, uWeight.z * smoothstep(uCrease, uCrease - 0.35, dot(n0, normalOf(i1))));
    }
  }
  if (w <= 0.0) {
    return;
  }
  // heavier where the surface turns from the light, as the drawn lines are
  float away = clamp(0.25 - (0.6 * n0.x + 0.8 * n0.y), 0.0, 1.0);
  oEdge = vec4(k0.rgb, max(w * (0.5 + 0.95 * away) / 1.45, 2.0 / 255.0));
}
`;

/** Along each row, the edge whose line reaches furthest toward this pixel: its offset and weight. */
const ROW_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tEdge;
uniform vec2 uSize;
uniform int uReach;
uniform float uHalf;
out vec4 oNear;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int w = int(uSize.x);
  oNear = vec4(0.0);
  float best = -1e3;
  for (int d = -uReach; d <= uReach; d++) {
    int x = p.x + d;
    if (x < 0 || x >= w) {
      continue;
    }
    float f = texelFetch(tEdge, ivec2(x, p.y), 0).a;
    float reach = f * uHalf - abs(float(d));
    if (f > 0.0 && reach > best) {
      best = reach;
      oNear = vec4(float(d + 64) / 255.0, f, 0.0, 1.0);
    }
  }
}
`;

/**
 * Down each column, the line that covers this pixel most, with a soft edge,
 * laid over the fill. Written upside down, so the rows read back top first.
 */
const LINE_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tNear;
uniform sampler2D tEdge;
uniform sampler2D tCol;
uniform vec2 uSize;
uniform int uReach;
uniform float uHalf;
out vec4 oColor;
void main() {
  ivec2 size = ivec2(uSize);
  ivec2 p = ivec2(int(gl_FragCoord.x), size.y - 1 - int(gl_FragCoord.y));
  float cover = 0.0;
  ivec2 from = p;
  for (int d = -uReach; d <= uReach; d++) {
    int y = p.y + d;
    if (y < 0 || y >= size.y) {
      continue;
    }
    vec4 n = texelFetch(tNear, ivec2(p.x, y), 0);
    if (n.a > 0.0) {
      float dx = round(n.r * 255.0) - 64.0;
      float c = clamp(n.g * uHalf + 0.5 - sqrt(dx * dx + float(d * d)), 0.0, 1.0);
      if (c > cover) {
        cover = c;
        from = ivec2(p.x + int(dx), y);
      }
    }
  }
  vec4 c0 = texelFetch(tCol, p, 0);
  bool here = c0.a > 0.5;
  if (cover <= 0.0) {
    oColor = here ? vec4(c0.rgb, 1.0) : vec4(0.0);
    return;
  }
  vec3 ink = texelFetch(tEdge, from, 0).rgb;
  oColor = here ? vec4(mix(c0.rgb, ink, cover), 1.0) : vec4(ink, cover);
}
`;

/** A card's own canvas, texture and material, reused frame to frame. */
type CardSlot = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; texture: CanvasTexture; material: RawShaderMaterial };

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
  cards: CardSlot[];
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

const context2d = (canvas: HTMLCanvasElement) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("body3d: no 2D context for an offscreen canvas");
  }
  return ctx;
};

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
  const depthScale = { value: 0.5 / DEPTH_SPAN };
  const cel = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: CEL_VERT,
    fragmentShader: CEL_FRAG,
    uniforms: {
      uLight: { value: LIGHT },
      uMirror: { value: 1 },
      uFlatten: { value: FLATTEN },
      uTerminator: { value: TERMINATOR },
      uDepthScale: depthScale,
    },
    side: DoubleSide,
  });
  const depth = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: CEL_VERT,
    fragmentShader: DEPTH_FRAG,
    side: DoubleSide,
    colorWrite: false,
  });
  const groups = new Uint8Array(256 * 4);
  for (let id = 0; id < 256; id += 1) {
    groups[id * 4] = GROUPS[id] ?? id;
  }
  const groupTexture = new DataTexture(groups, 256, 1, RGBAFormat, UnsignedByteType);
  groupTexture.needsUpdate = true;
  const size = new Vector2();
  const reach = { value: 2 };
  const half = { value: 1 };
  const edge = pass(EDGE_FRAG, {
    tCol: { value: target.textures[0] },
    tInfo: { value: target.textures[1] },
    tInk: { value: target.textures[2] },
    tGroup: { value: groupTexture },
    uSize: { value: size },
    // a fold of one piece over itself, and two pieces sewn together standing apart, in head radii
    uDepth: { value: 0.22 * depthScale.value },
    uJoin: { value: 0.05 * depthScale.value },
    // only a sharp fold is a line
    uCrease: { value: 0.2 },
    uWeight: { value: new Vector3(1, WEIGHT.inner / WEIGHT.outline, WEIGHT.fold / WEIGHT.outline) },
  });
  const row = pass(ROW_FRAG, { tEdge: { value: edges.texture }, uSize: { value: size }, uReach: reach, uHalf: half });
  const line = pass(LINE_FRAG, {
    tNear: { value: rows.texture },
    tEdge: { value: edges.texture },
    tCol: { value: target.textures[0] },
    uSize: { value: size },
    uReach: reach,
    uHalf: half,
  });
  const tri = new BufferGeometry();
  tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new Mesh(tri, line);
  quad.frustumCulled = false;
  const paper = document.createElement("canvas");
  gl = {
    renderer,
    target,
    edges,
    rows,
    out,
    scene: new Scene(),
    camera: new Camera(),
    cel,
    depth,
    edge,
    row,
    line,
    quad,
    pool: [],
    cards: [],
    paper,
    paperCtx: context2d(paper),
  };
  return gl;
};

/** A card's canvas and material, sized to a power of two at least `side` pixels across. */
const cardSlot = (g: Gl, i: number, side: number): CardSlot => {
  const want = 2 ** Math.ceil(Math.log2(Math.max(64, Math.min(1024, side))));
  const old = g.cards[i];
  if (old && old.canvas.width === want) {
    return old;
  }
  old?.texture.dispose();
  old?.material.dispose();
  const canvas = document.createElement("canvas");
  canvas.width = want;
  canvas.height = want;
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: CARD_VERT,
    fragmentShader: CARD_FRAG,
    uniforms: { tCard: { value: texture }, uDepthScale: { value: 0.5 / DEPTH_SPAN } },
    side: DoubleSide,
  });
  const slot = { canvas, ctx: context2d(canvas), texture, material };
  g.cards[i] = slot;
  return slot;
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

/**
 * A drawn piece printed on a card facing the lens: `paint` draws it in the
 * rig's own units (y down) around (x, y), within `reach`; the card stands at
 * depth z (figure space).
 */
export type Card = {
  paint: (ctx: CanvasRenderingContext2D) => void;
  x: number;
  y: number;
  z: number;
  reach: number;
  /** where the card stands, in figure space (y up), when that is not (x, -y): under a lens that draws nearer things bigger */
  at?: [number, number];
  /** the card's own size against its reach, likewise */
  scale?: number;
};

/** The card's square, in figure space (y up), with the texture laid on it the right way up. */
export const cardGeometry = (c: Card): BufferGeometry => {
  const [cx, cy] = c.at ?? [c.x, -c.y];
  const r = c.reach * (c.scale ?? 1);
  const x0 = cx - r;
  const x1 = cx + r;
  const y0 = cy - r;
  const y1 = cy + r;
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array([x0, y0, c.z, x1, y0, c.z, x1, y1, c.z, x0, y1, c.z]), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  return geo;
};

export type Part = {
  geo: BufferGeometry;
  matrix: Matrix4;
  /** drawn only in the pass after the head */
  late: boolean;
  /** a drawn piece on a card instead of a modelled one */
  card?: Card;
};

const corner = new Vector3();

/** The figure space (y up) the printed parts cover: exactly, from their own bounds. */
const extentOf = (parts: Part[], which: "body" | "late", persp: number) => {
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
      // a lens that draws nearer things bigger: the same divide the projection makes
      const w = Math.max(0.4, 1 - corner.z * persp);
      x0 = Math.min(x0, corner.x / w);
      x1 = Math.max(x1, corner.x / w);
      y0 = Math.min(y0, corner.y / w);
      y1 = Math.max(y1, corner.y / w);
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

/** How much finer than the canvas to print: twice for a small figure, never less than FLOOR for one that fills the frame. */
const fineness = (rw: number, rh: number) => Math.min(Math.max(FLOOR, Math.min(SUPER, Math.sqrt(BUDGET / (rw * rh)))), MAX_SIDE / Math.max(rw, rh));

/** Paint a card's piece onto its canvas at the print's own resolution. */
const paintCard = (g: Gl, i: number, card: Card, perUnit: number) => {
  const slot = cardSlot(g, i, 2 * card.reach * perUnit);
  const k = slot.canvas.width / (2 * card.reach);
  slot.ctx.setTransform(1, 0, 0, 1, 0, 0);
  slot.ctx.clearRect(0, 0, slot.canvas.width, slot.canvas.height);
  slot.ctx.setTransform(k, 0, 0, k, -(card.x - card.reach) * k, -(card.y - card.reach) * k);
  card.paint(slot.ctx);
  slot.texture.needsUpdate = true;
  return slot.material;
};

/**
 * Print parts into the 2D context. `which` picks the pass: everything but the
 * late parts, or only the late parts (hidden where the rest is in front).
 */
export const printParts = (ctx: CanvasRenderingContext2D, parts: Part[], which: "body" | "late", persp = 0) => {
  const box = extentOf(parts, which, persp);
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
  const scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
  // room for the outline around the outside
  const pad = 2 + HALF * 2 * scale;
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
  // with `persp`, w = 1 - z * persp divides the figure's own x and y (about its head) but not the rectangle's offset
  const tx = ax * (m.e - dx0) - 1;
  const ty = 1 - ay * (m.f - dy0);
  g.camera.projectionMatrix.set(
    ax * m.a,
    -ax * m.c,
    -persp * tx,
    tx,
    -ay * m.b,
    ay * m.d,
    -persp * ty,
    ty,
    0,
    0,
    -1 / (DEPTH_SPAN * 2),
    0,
    0,
    0,
    -persp,
    1
  );
  g.camera.projectionMatrixInverse.copy(g.camera.projectionMatrix).invert();
  // a mirrored drawing turns every surface over
  if (g.cel.uniforms.uMirror) {
    g.cel.uniforms.uMirror.value = m.a * m.d - m.b * m.c < 0 ? -1 : 1;
  }
  // the scene: pooled meshes, one per part
  g.scene.clear();
  let used = 0;
  let cards = 0;
  for (const part of parts) {
    const hidden = which === "late" && !part.late;
    // the body pass leaves out the late parts; a card never hides anything
    if ((which === "body" && part.late) || (hidden && part.card)) {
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
    if (part.card) {
      mesh.material = paintCard(g, cards, part.card, scale * ss);
      cards += 1;
    } else {
      mesh.material = hidden ? g.depth : g.cel;
    }
    // the parts that only hide go down first
    mesh.renderOrder = hidden ? 0 : 1;
    g.scene.add(mesh);
  }
  const { renderer } = g;
  renderer.setClearColor(0x000000, 0);
  aim(g.target, w, h);
  renderer.setRenderTarget(g.target);
  renderer.clear(true, true, false);
  renderer.render(g.scene, g.camera);
  // the line: edges, then the furthest-reaching line along rows, then down columns
  // a manga page sets a floor under the line (see cel.ts): the outline is at least that, and a half again
  const halfPx = Math.max(HALF * scale, lineFloor() * 0.8) * ss;
  const u = g.line.uniforms;
  (u.uSize?.value as Vector2).set(w, h);
  if (u.uHalf && u.uReach) {
    u.uHalf.value = halfPx;
    u.uReach.value = Math.min(60, Math.ceil(halfPx + 1));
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
  run(g.row, g.rows);
  run(g.line, g.out);
  // back onto paper, and down into the drawing, filtered: the antialiasing
  const paper = g.paper;
  if (paper.width < w || paper.height < h) {
    paper.width = Math.max(paper.width, w);
    paper.height = Math.max(paper.height, h);
  }
  const image = g.paperCtx.createImageData(w, h);
  renderer.readRenderTargetPixels(g.out, 0, 0, w, h, new Uint8Array(image.data.buffer));
  renderer.setRenderTarget(null);
  // the paper is reused: clear a band past this picture too, or the filter draws in the edge of an older one
  g.paperCtx.clearRect(0, 0, Math.min(paper.width, w + 4), Math.min(paper.height, h + 4));
  g.paperCtx.putImageData(image, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(paper, 0, 0, w, h, dx0, dy0, rw, rh);
  ctx.restore();
};
