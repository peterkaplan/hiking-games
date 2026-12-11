import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  type PerspectiveCamera,
  RawShaderMaterial,
  Vector3,
  ZeroFactor,
} from "three";
import { MAX_POINTS, PORT_SHARED, toVec3 } from "./port-paint";

/**
 * Rain in a ported set: what the 2D sets draw as slanting strokes over the
 * frame (fantasy.ts rain() and splashes(), backgrounds.ts rainOver()), as
 * streaks standing in the air between the lens and the set, each turned to
 * face the lens, hidden behind whatever is nearer, coloured by the lamps they
 * fall past, and rings opening on the wet ground.
 *
 * The streaks live in a box laid along the lens's heading (right, up,
 * ahead), wrapped round in world space, so they stay where they are while
 * the lens moves and fall with the time. They add light to the picture
 * (a streak at night is lit water, never a dark line) and leave the
 * normal, piece and distance the line pass reads untouched, so no outline is
 * drawn round a drop.
 *
 * They fall in three bands of depth, as a background painter lays rain: near
 * the lens a few long, broad, soft streaks (out of focus, smeared by their
 * speed), in the middle the ordinary strokes, and far off many short fine
 * ones that are more a veil than strokes. A window of distance from the lens
 * (`rainWindow`) lets the picture hold only the rain behind the figures and
 * paint the rest over them afterwards.
 */

/** How it rains in a set. */
export type RainSpec = {
  /** streaks in the box round the lens (about a third of them fall in the frame) */
  count?: number;
  /** their length in metres, shortest and longest */
  len?: [number, number];
  /** their width in metres (never under a pixel and a half: thinner ones are fainter instead) */
  width?: number;
  /** degrees off vertical */
  tilt?: number;
  /** the way the wind drives them, town.ts axes (x to the right of the set's lens) */
  wind?: [number, number, number];
  /** how far from the lens the box reaches, metres */
  far?: number;
  /** their colour away from any lamp, and near one */
  cool?: string;
  warm?: string;
  /** how far from a lamp (shining every way) a streak takes its colour, metres */
  warmReach?: number;
  /** how much light a streak adds, 0..1 */
  alpha?: number;
  /** how fast they fall, metres a second */
  speed?: number;
  /** rings on the ground: how many, from how near to how far ahead of the lens */
  splashes?: number;
  splashNear?: number;
  splashFar?: number;
  /** no floor stops them: they fall on past where it would be (a void) */
  below?: boolean;
  /** where the near band ends and the far band begins, metres from the lens */
  nearEnd?: number;
  farFrom?: number;
};

/**
 * A band of streaks: how dense against the spec's count spread through the whole depth (`dense`), and their
 * length, width and light against the spec's.
 */
type Band = { from: number; to: number; dense: number; len: number; width: number; alpha: number; soft: number };

const RAIN_VERT = `
precision highp float;
in vec3 position;
in vec4 aSeed;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 cameraPos;
uniform vec3 uRight;
uniform vec3 uFwd;
uniform vec3 uBoxLo;
uniform vec3 uBoxSize;
uniform vec3 uFall;
uniform vec2 uLen;
uniform float uWidth;
uniform float uFocal;
uniform float uAlpha;
uniform float uTime;
uniform float uSpeed;
uniform vec2 uWindow;
uniform vec3 uCool;
uniform vec3 uWarm;
uniform float uWarmReach;
uniform float uHazeDen;
uniform vec4 uPoints[${MAX_POINTS}];
uniform vec3 uPointCol[${MAX_POINTS}];
uniform vec4 uPointDir[${MAX_POINTS}];
uniform int uNumPoints;
out vec3 vCol;
out vec2 vST;
vec3 lampTint(vec3 at, out float k) {
  vec3 warm = vec3(0.0);
  k = 0.0;
  for (int i = 0; i < ${MAX_POINTS}; i++) {
    if (i >= uNumPoints) {
      break;
    }
    vec3 lv = at - uPoints[i].xyz;
    float dl = length(lv);
    vec4 sd = uPointDir[i];
    bool spot = sd.w > -1.5;
    // a lamp that shines every way colours the drops near it; a beam lights them all along its length
    float cone = spot ? smoothstep(sd.w, sd.w + 0.08, dot(lv / max(dl, 1e-3), sd.xyz)) : 1.0;
    float reach = spot ? uPoints[i].w : uWarmReach;
    // a beam lights the drops in it brightest near the lamp, falling off fast along it
    float ki = cone * (spot ? 3.2 * pow(clamp(1.0 - dl / reach, 0.0, 1.0), 2.2) : pow(clamp(1.0 - dl / reach, 0.0, 1.0), 1.4));
    vec3 c = uPointCol[i];
    warm += c / max(max(c.x, c.y), max(c.z, 1e-3)) * ki;
    k += ki;
  }
  if (k <= 0.0) {
    return uCool;
  }
  vec3 tint = mix(uWarm, warm / k, 0.35);
  return mix(uCool, tint, min(k, 1.0)) * (1.0 + 1.4 * min(k, 2.6));
}
void main() {
  // where this drop is in the box, wrapped round in world space, fallen with the time
  vec3 q = aSeed.xyz * uBoxSize;
  q.y -= uTime * uSpeed;
  vec3 c = uBoxLo + mod(q - uBoxLo, uBoxSize);
  vec3 centre = uRight * c.x + vec3(0.0, c.y, 0.0) + uFwd * c.z;
  float len = mix(uLen.x, uLen.y, aSeed.w);
  vec3 p = centre + uFall * (position.y - 0.5) * len;
  vec3 toCam = cameraPos - p;
  float d = length(toCam);
  vec3 side = normalize(cross(uFall, toCam));
  // never thinner than a pixel and a half: a thinner drop is a fainter one
  float px = d / uFocal;
  float w = max(uWidth, 1.5 * px);
  p += side * position.x * w * 0.5;
  float k;
  vec3 col = lampTint(centre, k);
  float a = uAlpha * (uWidth / w) * exp(-d * uHazeDen) * smoothstep(0.6, 2.0, d);
  // only the rain asked for: a window of distance from the lens (behind the figures, or in front of them)
  float along = dot(centre - cameraPos, uFwd);
  a *= step(uWindow.x, along) * step(along, uWindow.y);
  vCol = col * a;
  vST = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const RAIN_FRAG = `
precision highp float;
in vec3 vCol;
in vec2 vST;
uniform float uSoft;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
void main() {
  // a sharp drop is a hard bright core; a near one, out of focus, is a soft wide smear
  float across = mix(1.0 - vST.x * vST.x, exp(-vST.x * vST.x * 3.0) * 0.8, uSoft);
  float along = smoothstep(0.0, mix(0.25, 0.45, uSoft), vST.y) * smoothstep(1.0, mix(0.7, 0.5, uSoft), vST.y);
  oCol = vec4(vCol * across * along, 0.0);
  // the line pass reads what is behind the drop
  oInfo = vec4(0.0);
}
`;

const SPLASH_VERT = `
precision highp float;
in vec3 position;
in vec4 aSeed;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 cameraPos;
uniform vec3 uRight;
uniform vec3 uFwd;
uniform vec2 uRange;
uniform float uUpright;
uniform float uTime;
uniform float uAlpha;
uniform vec2 uWindow;
uniform vec3 uCool;
uniform vec3 uWarm;
uniform float uWarmReach;
uniform float uHazeDen;
uniform vec4 uPoints[${MAX_POINTS}];
uniform vec3 uPointCol[${MAX_POINTS}];
uniform vec4 uPointDir[${MAX_POINTS}];
uniform int uNumPoints;
out vec3 vCol;
out vec2 vXY;
out float vPhase;
out float vCrown;
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 lampTint(vec3 at, out float k) {
  vec3 warm = vec3(0.0);
  k = 0.0;
  for (int i = 0; i < ${MAX_POINTS}; i++) {
    if (i >= uNumPoints) {
      break;
    }
    vec3 lv = at - uPoints[i].xyz;
    float dl = length(lv);
    vec4 sd = uPointDir[i];
    bool spot = sd.w > -1.5;
    float cone = spot ? smoothstep(sd.w, sd.w + 0.08, dot(lv / max(dl, 1e-3), sd.xyz)) : 1.0;
    float reach = spot ? uPoints[i].w : uWarmReach * 1.6;
    float ki = cone * pow(clamp(1.0 - dl / reach, 0.0, 1.0), 1.4);
    vec3 c = uPointCol[i];
    warm += c / max(max(c.x, c.y), max(c.z, 1e-3)) * ki;
    k += ki;
  }
  if (k <= 0.0) {
    return uCool;
  }
  return mix(uCool, mix(uWarm, warm / k, 0.35), min(k, 1.0)) * (1.0 + 1.2 * min(k, 1.5));
}
void main() {
  // each ring lives a third of a second, then opens again somewhere else
  float life = uTime * 3.0 + aSeed.w;
  float cycle = floor(life);
  vPhase = fract(life);
  vCrown = hash12(aSeed.zw * 37.3 + cycle * 0.61);
  vec2 h = vec2(hash12(aSeed.xy * 91.7 + cycle), hash12(aSeed.yz * 53.1 + cycle * 1.7));
  // ahead of the lens, more of them further off where the ground the frame sees is wider
  float f = mix(uRange.x, uRange.y, sqrt(h.y));
  float r = (h.x * 2.0 - 1.0) * (f * 0.24 + 0.25);
  vec3 centre = vec3(cameraPos.x, 0.0, cameraPos.z) + uRight * r + uFwd * f;
  float size = mix(0.04, 0.11, hash12(aSeed.xz * 17.0 + cycle));
  // the ring lies on the ground; the crown the drop throws up stands on it, turned to the lens
  vec3 p = uUpright > 0.5
    ? centre + uRight * position.x * size * 0.9 + vec3(0.0, (position.y * 0.5 + 0.5) * size * 0.7, 0.0) + uFwd * -0.01
    : centre + uRight * position.x * size + uFwd * position.y * size + vec3(0.0, 0.012, 0.0);
  float k;
  vec3 col = lampTint(centre + vec3(0.0, 0.3, 0.0), k);
  float d = length(cameraPos - p);
  vCol = col * uAlpha * exp(-d * uHazeDen) * step(uWindow.x, f) * step(f, uWindow.y);
  vXY = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const SPLASH_FRAG = `
precision highp float;
in vec3 vCol;
in vec2 vXY;
in float vPhase;
in float vCrown;
uniform float uUpright;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
void main() {
  float a = 0.0;
  if (uUpright > 0.5) {
    // the crown, in the first fifth of the ring's life: a cup of five beads thrown up and out from where the
    // drop struck, rising and spreading, then gone; only some drops throw one
    float t = vPhase / 0.2;
    if (t > 1.0) {
      discard;
    }
    vec2 q = vec2(vXY.x, vXY.y * 0.5 + 0.5);
    float spread = 0.25 + 0.55 * sqrt(t);
    float lift = 0.6 * sqrt(t) - 0.35 * t * t;
    float bead = 0.0;
    for (int i = 0; i < 5; i++) {
      float u = (float(i) - 2.0) / 2.0;
      vec2 c = vec2(u * spread, lift * (1.0 - 0.45 * u * u) + 0.08);
      bead = max(bead, 1.0 - smoothstep(0.03, 0.075, length(q - c)));
    }
    a = bead * (1.0 - t) * 0.5 * step(vCrown, 0.3);
  } else {
    // the ring opening out on the water and fading, thinner as it widens
    float rr = length(vXY);
    float radius = mix(0.25, 1.0, sqrt(vPhase));
    float band = 1.0 - smoothstep(0.0, mix(0.1, 0.05, vPhase), abs(rr - radius));
    a = band * pow(1.0 - vPhase, 2.0) * 0.5;
  }
  if (a < 0.003) {
    discard;
  }
  oCol = vec4(vCol * a, 0.0);
  oInfo = vec4(0.0);
}
`;

const additive = {
  transparent: true,
  depthWrite: false,
  depthTest: true,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendEquationAlpha: AddEquation,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;

/** A hash of an index to 0..1. */
const h01 = (i: number, k: number) => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43_758.5453;
  return s - Math.floor(s);
};

const quad = (geo: InstancedBufferGeometry, corners: number[]) => {
  geo.setAttribute("position", new BufferAttribute(new Float32Array(corners), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
};

const seeds = (n: number, salt: number) => {
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) {
    for (let k = 0; k < 4; k += 1) {
      a[i * 4 + k] = h01(i + salt, k + 1);
    }
  }
  return new InstancedBufferAttribute(a, 4);
};

export type Rain = { streaks: Mesh[]; splashes: Mesh[]; spec: Required<RainSpec>; bands: Band[] };

const DEFAULTS: Required<RainSpec> = {
  count: 4800,
  len: [0.6, 0.9],
  width: 0.004,
  tilt: 8,
  wind: [-1, 0, 0.25],
  far: 25,
  cool: "#9fb0d8",
  warm: "#ffd9a0",
  warmReach: 4,
  alpha: 0.35,
  speed: 9,
  splashes: 160,
  splashNear: 1.6,
  splashFar: 8,
  below: false,
  nearEnd: 3,
  farFrom: 10,
};

/** The three bands: near (few, long, broad, soft), mid (as the spec says), far (many, short, fine, faint). */
const bandsOf = (s: Required<RainSpec>): Band[] => [
  { from: 0.3, to: s.nearEnd, dense: 8, len: 2.2, width: 3, alpha: 0.4, soft: 1 },
  { from: s.nearEnd, to: s.farFrom, dense: 2.5, len: 1, width: 1, alpha: 1, soft: 0 },
  { from: s.farFrom, to: Math.max(s.far, s.farFrom + 1), dense: 1, len: 0.7, width: 0.8, alpha: 0.75, soft: 0 },
];

/** Build the rain of a set: its streaks and its splashes, in the glass layer (painted, casting nothing). */
export const buildRain = (given: RainSpec, layer: number): Rain => {
  const spec = { ...DEFAULTS, ...given };
  const shared = {
    cameraPos: { value: new Vector3() },
    uRight: { value: new Vector3(1, 0, 0) },
    uFwd: { value: new Vector3(0, 0, 1) },
    uTime: { value: 0 },
    uCool: { value: toVec3(spec.cool) },
    uWarm: { value: toVec3(spec.warm) },
    uWarmReach: { value: spec.warmReach },
    uHazeDen: PORT_SHARED.uHazeDen,
    uPoints: PORT_SHARED.uPoints,
    uPointCol: PORT_SHARED.uPointCol,
    uPointDir: PORT_SHARED.uPointDir,
    uNumPoints: PORT_SHARED.uNumPoints,
  };
  // the way they fall: down, driven `tilt` degrees along the wind (town.ts x mirrored into three.js)
  const t = Math.tan((spec.tilt * Math.PI) / 180);
  const wind = new Vector3(-spec.wind[0], 0, spec.wind[2]).normalize();
  const fall = new Vector3(0, -1, 0).addScaledVector(wind, t).normalize();
  const bands = bandsOf(spec);
  const streaks = bands.map((b, i) => {
    // the count is for one box as deep as the rain reaches; a band's box is as wide and high as the frame at its far edge
    const n = Math.max(1, Math.round((spec.count * b.dense * b.to * b.to * (b.to - b.from)) / spec.far ** 3));
    const geo = new InstancedBufferGeometry();
    quad(geo, [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]);
    geo.setAttribute("aSeed", seeds(n, i * 104_729));
    geo.instanceCount = n;
    const m = new Mesh(
      geo,
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: RAIN_VERT,
        fragmentShader: RAIN_FRAG,
        ...additive,
        uniforms: {
          ...shared,
          uBoxLo: { value: new Vector3() },
          uBoxSize: { value: new Vector3(1, 1, 1) },
          uFall: { value: fall },
          uLen: { value: [spec.len[0] * b.len, spec.len[1] * b.len] },
          uWidth: { value: spec.width * b.width },
          uFocal: { value: 2380 },
          uAlpha: { value: spec.alpha * b.alpha },
          uSpeed: { value: spec.speed * (b.soft > 0 ? 1.3 : 1) },
          uSoft: { value: b.soft },
          uWindow: { value: [0, 1e6] },
        },
      })
    );
    m.frustumCulled = false;
    m.layers.set(layer);
    m.renderOrder = 20 + i;
    return m;
  });
  const splashes: Mesh[] = [];
  if (spec.splashes > 0) {
    const sg = new InstancedBufferGeometry();
    quad(sg, [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
    sg.setAttribute("aSeed", seeds(spec.splashes, 7919));
    sg.instanceCount = spec.splashes;
    for (const upright of [0, 1]) {
      const m = new Mesh(
        sg,
        new RawShaderMaterial({
          glslVersion: GLSL3,
          vertexShader: SPLASH_VERT,
          fragmentShader: SPLASH_FRAG,
          ...additive,
          uniforms: {
            ...shared,
            uRange: { value: [spec.splashNear, spec.splashFar] },
            uUpright: { value: upright },
            uAlpha: { value: spec.alpha * 1.1 },
            uWindow: { value: [0, 1e6] },
          },
        })
      );
      m.frustumCulled = false;
      m.layers.set(layer);
      m.renderOrder = 24 + upright;
      splashes.push(m);
    }
  }
  return { streaks, splashes, spec, bands };
};

/**
 * Keep only the rain from `from` to `to` metres ahead of the lens (along its heading): [0, Infinity] is all of
 * it; [d, Infinity] the rain behind figures standing d metres off; [0, d] the rain in front of them.
 */
export const rainWindow = (rain: Rain, from = 0, to = Number.POSITIVE_INFINITY) => {
  for (const m of [...rain.streaks, ...rain.splashes]) {
    const w = (m.material as RawShaderMaterial).uniforms.uWindow;
    if (w) {
      w.value = [from, Math.min(to, 1e6)];
    }
  }
};

/**
 * Lay the rain's box along the lens: from just in front of it to `far`
 * ahead, as wide as the frame is there, from the ground to as high as the
 * frame sees. `focal` is the frame's focal length in pixels (for the
 * streaks' least width); `time` in seconds.
 */
export const aimRain = (rain: Rain, cam: PerspectiveCamera, focal: number, time: number) => {
  const dir = new Vector3();
  cam.getWorldDirection(dir);
  const pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  const fwd = new Vector3(dir.x, 0, dir.z);
  if (fwd.lengthSq() < 1e-6) {
    fwd.set(0, 0, 1);
  }
  fwd.normalize();
  const right = new Vector3().crossVectors(fwd, new Vector3(0, 1, 0)).normalize();
  const half = (cam.fov * Math.PI) / 360;
  const aspect = cam.aspect;
  const p = cam.position;
  const along = (axis: Vector3) => p.x * axis.x + p.y * axis.y + p.z * axis.z;
  for (const m of [...rain.streaks, ...rain.splashes]) {
    const u = (m.material as RawShaderMaterial).uniforms;
    (u.cameraPos?.value as Vector3).copy(p);
    (u.uRight?.value as Vector3).copy(right);
    (u.uFwd?.value as Vector3).copy(fwd);
    if (u.uTime) {
      u.uTime.value = time;
    }
  }
  // each band's box: from its near edge to its far one, as wide and as high as the frame is at its far edge
  for (const [i, m] of rain.streaks.entries()) {
    const b = rain.bands[i];
    if (!b) {
      continue;
    }
    const far = b.to;
    const halfW = far * Math.tan(half) * aspect * 1.15 + 0.5;
    const top = p.y + far * Math.tan(Math.min(1.3, pitch + half));
    const low = p.y + far * Math.tan(Math.max(-1.3, pitch - half));
    const bottom = rain.spec.below ? low : Math.max(-0.3, low);
    const yTop = Math.max(p.y + 2, Math.min(top, 40));
    const u = (m.material as RawShaderMaterial).uniforms;
    (u.uBoxLo?.value as Vector3).set(along(right) - halfW, bottom, along(fwd) + b.from);
    (u.uBoxSize?.value as Vector3).set(halfW * 2, Math.max(1, yTop - bottom), far - b.from);
    if (u.uFocal) {
      u.uFocal.value = focal;
    }
  }
};
