import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  DepthTexture,
  DoubleSide,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  type PerspectiveCamera,
  RawShaderMaterial,
  type Scene,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";

/**
 * A set built in three dimensions and printed as an anime background is
 * painted, not as a lit model (spike B, `spike/3d-sets-toon`).
 *
 *   1. shadow: the sun's depth, seen along the sun from outside the hall, so
 *      light comes in only where the walls have windows.
 *   2. paint: every surface in two tones, lit or in shade, cut where it turns
 *      from the sun or the sun is blocked; the cut wavers like a brush edge.
 *      The shade is a cool tone, not black. Each surface carries its own
 *      painted pattern (tiles, carpet border, stone courses, marble, gold),
 *      broken by brush noise in world space. Alongside: the normal as the lens
 *      sees it, the piece's number and the distance from the lens.
 *   3. air: a quarter-size pass marching each pixel's line of sight through
 *      the sun's depth: the shafts of light through the windows, with the
 *      pillars' shadows cut out of them.
 *   4. finish: a thin line where depth, normal or piece change (coloured, not
 *      black, and fading with distance, as a background painter draws it),
 *      the haze of the room's air, the shafts added, and the paper's grain.
 */

export type Kind = "plain" | "floor" | "carpet" | "wall" | "marble" | "gold" | "glass" | "picture" | "wood" | "vault" | "rose";

const KIND: Record<Kind, number> = { plain: 0, floor: 1, carpet: 2, wall: 3, marble: 4, gold: 5, glass: 6, picture: 7, wood: 8, vault: 9, rose: 10 };

export type Paint = { kind: Kind; albedo: string; albedo2?: string; picture?: Texture; glow?: number };

/** The light of a set: where the sun is, its colour, the shade's colour, the air. */
export type Lighting = {
  /** toward the sun, world space */
  sun: [number, number, number];
  sunColor: [number, number, number];
  /** the shade's tone multiplies the albedo: what a background painter's shadow colour is */
  shade: [number, number, number];
  /** sky light from above and bounce from below, added in the shade */
  sky: [number, number, number];
  bounce: [number, number, number];
  haze: [number, number, number];
  /** haze per metre */
  hazeDensity: number;
  /** shafts: brightness of the lit air */
  shafts: number;
  /** the box the sun's depth covers: centre and half size */
  centre: [number, number, number];
  half: number;
};

const SHADOW_SIZE = 2048;

const hex = (h: string): Vector3 => {
  const n = Number.parseInt(h.replace("#", ""), 16);
  // biome-ignore lint/suspicious/noBitwiseOperators: unpacking a colour
  return new Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

const NOISE = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return s;
}
`;

const PAINT_VERT = `
precision highp float;
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform mat4 uShadowVP;
out vec3 vW;
out vec3 vN;
out vec2 vUv;
out vec3 vV;
out vec4 vS;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  vec4 v = viewMatrix * w;
  vV = v.xyz;
  vS = uShadowVP * w;
  gl_Position = projectionMatrix * v;
}
`;

const PAINT_FRAG = `
precision highp float;
in vec3 vW;
in vec3 vN;
in vec2 vUv;
in vec3 vV;
in vec4 vS;
uniform mat4 viewMatrix;
uniform vec3 cameraPos;
uniform vec3 uAlbedo;
uniform vec3 uAlbedo2;
uniform int uKind;
uniform float uId;
uniform float uGlow;
uniform sampler2D tPicture;
uniform sampler2D tShadow;
uniform vec3 uSun;
uniform vec3 uSunColor;
uniform vec3 uShade;
uniform vec3 uSky;
uniform vec3 uBounce;
uniform float uTexel;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
${NOISE}
float sunAt(vec4 s, vec3 n) {
  vec3 p = s.xyz / s.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) {
    return 1.0;
  }
  float bias = 0.0015 + 0.002 * (1.0 - abs(dot(n, uSun)));
  // the edge of a cast shadow wavers a little, as a brush edge does
  vec2 j = (vec2(vnoise(vW.xz * 3.0 + vW.y), vnoise(vW.zy * 3.0 + 7.0)) - 0.5) * uTexel * 3.0;
  float lit = 0.0;
  lit += p.z - bias > texture(tShadow, p.xy + j + vec2(-0.5, -0.5) * uTexel).r ? 0.0 : 0.25;
  lit += p.z - bias > texture(tShadow, p.xy + j + vec2(0.5, -0.5) * uTexel).r ? 0.0 : 0.25;
  lit += p.z - bias > texture(tShadow, p.xy + j + vec2(-0.5, 0.5) * uTexel).r ? 0.0 : 0.25;
  lit += p.z - bias > texture(tShadow, p.xy + j + vec2(0.5, 0.5) * uTexel).r ? 0.0 : 0.25;
  return lit;
}
/** The surface's own 2D coordinates: across a wall, across a floor. */
vec2 faceCoords(vec3 n) {
  vec3 a = abs(n);
  if (a.y > a.x && a.y > a.z) {
    return vW.xz;
  }
  return a.x > a.z ? vW.zy : vW.xy;
}
vec3 patternOf(vec3 n, out float sheen) {
  sheen = 0.0;
  vec3 c = uAlbedo;
  if (uKind == ${KIND.floor}) {
    // marble flags laid on the diagonal, two tones, a fine grout line
    vec2 q = vec2(vW.x + vW.z, vW.x - vW.z) * (0.7071 / 1.2);
    vec2 cell = floor(q);
    vec2 f = fract(q);
    float odd = mod(cell.x + cell.y, 2.0);
    c = mix(uAlbedo, uAlbedo2, odd);
    float grout = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    c = mix(c * 0.78, c, smoothstep(0.006, 0.02, grout));
    sheen = 1.0;
  } else if (uKind == ${KIND.carpet}) {
    // crimson runner: a gold band in from each edge, a darker field pattern
    float x = abs(vW.x);
    float edge = 1.15 - x;
    c = uAlbedo;
    float motif = step(0.55, vnoise(vec2(vW.x * 6.0, vW.z * 3.0)));
    c *= 1.0 - motif * 0.06;
    if (edge < 0.2 && edge > 0.08) {
      c = uAlbedo2;
    } else if (edge < 0.05) {
      c = uAlbedo2 * 0.85;
    }
  } else if (uKind == ${KIND.wall}) {
    // stone courses over a panelled dado with a gold rail
    vec2 q = faceCoords(n);
    float course = 0.55;
    float row = floor(q.y / course);
    float along = q.x + mod(row, 2.0) * 0.6;
    float fy = fract(q.y / course);
    float fx = fract(along / 1.2);
    float joint = min(min(fy, 1.0 - fy) * course, min(fx, 1.0 - fx) * 1.2);
    c = mix(c * 0.9, c, smoothstep(0.004, 0.018, joint));
    c *= 0.97 + 0.06 * hash12(vec2(row, floor(along / 1.2)));
    if (q.y < 1.25) {
      c = uAlbedo2;
      float px = fract(q.x / 1.6);
      float panel = min(min(px, 1.0 - px) * 1.6, min(q.y - 0.12, 1.1 - q.y));
      c *= panel > 0.08 ? 1.0 : 0.86;
    }
    if (abs(q.y - 1.25) < 0.04) {
      c = vec3(0.86, 0.68, 0.32);
      sheen = 1.0;
    }
  } else if (uKind == ${KIND.marble}) {
    // white marble, fluted round a pillar (its uv runs round it)
    float vein = smoothstep(0.86, 1.0, abs(sin((vW.y * 0.7 + fbm(vW.xz * 1.3 + vW.y * 0.4) * 4.0) * 3.1416)));
    c *= 1.0 - vein * 0.07;
    if (uAlbedo2.r > 0.0) {
      float flute = 0.5 + 0.5 * cos(vUv.x * 6.2832 * 16.0);
      c *= 1.0 - 0.09 * smoothstep(0.6, 1.0, flute);
    }
    sheen = 0.6;
  } else if (uKind == ${KIND.gold}) {
    sheen = 2.0;
  } else if (uKind == ${KIND.wood}) {
    // dark doors: planks, and gold studs in rows
    vec2 q = faceCoords(n);
    float plank = fract(q.x / 0.32);
    c *= 0.92 + 0.08 * vnoise(vec2(floor(q.x / 0.32) * 7.0, q.y * 0.6));
    c *= plank < 0.04 ? 0.7 : 1.0;
    vec2 g = fract(q / vec2(0.32, 0.6)) - 0.5;
    if (length(g * vec2(0.32, 0.6)) < 0.03) {
      c = vec3(0.85, 0.66, 0.3);
      sheen = 2.0;
    }
  } else if (uKind == ${KIND.vault}) {
    // a painted vault: deep blue, gold stars scattered over it
    vec2 q = vec2(atan(vW.y - 9.5, vW.x) * 6.5, vW.z);
    vec2 cell = floor(q / 0.9);
    vec2 f = fract(q / 0.9) - 0.5;
    float h = hash12(cell);
    if (h > 0.6 && length(f) < 0.07) {
      c = vec3(0.9, 0.75, 0.42);
    }
  }
  return c;
}
void main() {
  vec3 n = normalize(vN);
  vec3 toEye = normalize(cameraPos - vW);
  // whatever way the triangles were wound, the face we see faces us
  if (dot(n, toEye) < 0.0) {
    n = -n;
  }
  float sheen;
  vec3 albedo = patternOf(n, sheen);
  if (uKind == ${KIND.picture}) {
    vec4 t = texture(tPicture, vUv);
    if (t.a < 0.5) {
      discard;
    }
    albedo = t.rgb;
  }
  // the brush: broad unevenness, and strokes running along the surface
  vec2 fc = faceCoords(n);
  // pigment pooling in big soft blotches, a finer mottle, and strokes laid along the surface
  float broad = fbm(fc * 0.35 + vec2(uId * 3.1, 0.0));
  float mottle = fbm(fc * 1.9 + vec2(11.0, uId));
  bool upright = abs(n.y) < 0.5;
  float stroke = upright ? vnoise(vec2(fc.x * 7.0, fc.y * 0.55)) : vnoise(vec2(fc.x * 0.6, fc.y * 7.0));
  albedo *= 0.86 + 0.22 * broad + 0.07 * (mottle - 0.5) + 0.08 * (stroke - 0.5);
  // ...and the hue drifts warm and cool across it, as mixed paint does
  albedo = mix(albedo, albedo * vec3(1.05, 0.98, 0.92), clamp((broad - 0.35) * 2.0, -1.0, 1.0) * 0.5);
  if (uKind == ${KIND.glass} || uKind == ${KIND.rose}) {
    // a window seen from inside is the brightest thing in the room: leaded panes over a pale sky
    vec3 c = uAlbedo;
    if (uKind == ${KIND.rose}) {
      vec2 d = vW.xy - vec2(0.0, 10.2);
      float r = length(d);
      float a = atan(d.y, d.x);
      float petal = cos(a * 12.0);
      c = r < 0.45 ? vec3(1.0, 0.86, 0.5) : (petal > 0.3 ? vec3(0.55, 0.72, 1.0) : vec3(1.0, 0.6, 0.55));
      c = mix(c, vec3(1.0, 0.97, 0.9), 0.35);
      float lead = min(abs(fract(r / 0.38) - 0.5), abs(fract(a * 12.0 / 6.2832) - 0.5) * r);
      c *= smoothstep(0.0, 0.05, lead) * 0.5 + 0.5;
    } else {
      vec2 q = faceCoords(n) / 0.3;
      vec2 dq = vec2(q.x + q.y, q.x - q.y);
      vec2 f = abs(fract(dq) - 0.5);
      float lead = min(f.x, f.y);
      c = mix(c, vec3(1.0), smoothstep(5.0, 9.0, vW.y) * 0.4);
      c *= mix(0.72, 1.0, smoothstep(0.02, 0.06, lead));
    }
    oCol = vec4(c * uGlow, 1.0);
    oInfo = vec4((viewMatrix * vec4(n, 0.0)).xy * 0.5 + 0.5, uId / 64.0, -vV.z);
    return;
  }
  // two tones: in the sun or in the shade, the cut wavering as a brush edge does
  float ndl = dot(n, uSun);
  float edge = 0.08 + (broad - 0.5) * 0.18;
  float facing = smoothstep(edge - 0.03, edge + 0.03, ndl);
  float lit = facing * sunAt(vS, n);
  // the shade is lit by the sky and the bounce off the floor, and by the room's own air
  vec3 ambient = mix(uBounce, uSky, n.y * 0.5 + 0.5);
  // higher up the walls and into the vault the room falls darker, as a painter grades it
  float rise = smoothstep(1.0, 14.0, vW.y);
  // ...and low down the shade is warmed by the light thrown back off the floor
  float low = 1.0 - smoothstep(0.0, 3.5, vW.y);
  vec3 shade = albedo * uShade * ambient * (1.0 - 0.35 * rise) * (1.0 + 0.1 * low * vec3(1.0, 0.85, 0.7));
  vec3 sun = albedo * uSunColor * (0.82 + 0.18 * ndl);
  vec3 col = mix(shade, sun, lit);
  // polished surfaces: the sun's bright band
  if (sheen > 0.0) {
    vec3 h = normalize(uSun + toEye);
    float s = pow(max(dot(n, h), 0.0), sheen > 1.5 ? 24.0 : 60.0);
    float band = smoothstep(0.35, 0.45, s);
    col += uSunColor * band * (sheen > 1.5 ? 0.55 : 0.18) * max(lit, sheen > 1.5 ? 0.35 : 0.0);
    // gold in shade still glints dully
    if (sheen > 1.5) {
      col = mix(col, albedo * 0.55, (1.0 - lit) * smoothstep(0.1, -0.3, dot(n, toEye) - 0.5));
    }
  }
  col += albedo * uGlow;
  oCol = vec4(col, 1.0);
  oInfo = vec4((viewMatrix * vec4(n, 0.0)).xy * 0.5 + 0.5, uId / 64.0, -vV.z);
}
`;

const DEPTH_VERT = `
precision highp float;
in vec3 position;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
void main() {
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}
`;

const DEPTH_FRAG = `
precision highp float;
out vec4 oCol;
void main() {
  oCol = vec4(1.0);
}
`;

const QUAD_VERT = `
precision highp float;
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** The shafts: march the line of sight through the sun's depth, at a quarter of the size. */
const AIR_FRAG = `
precision highp float;
in vec2 vUv;
uniform sampler2D tInfo;
uniform sampler2D tShadow;
uniform mat4 uProjInv;
uniform mat4 uViewInv;
uniform mat4 uShadowVP;
uniform vec3 uSun;
uniform float uFar;
uniform float uSeed;
out vec4 oAir;
${NOISE}
void main() {
  vec4 info = texture(tInfo, vUv);
  float depth = info.a > 0.0 ? info.a : uFar;
  vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize(v.xyz / v.w);
  // view-space depth to distance along the ray
  float len = min(depth / max(-dir.z, 1e-3), uFar);
  vec3 o = (uViewInv * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 d = normalize((uViewInv * vec4(dir, 0.0)).xyz);
  const int N = 28;
  float jitter = hash12(gl_FragCoord.xy + uSeed);
  float sum = 0.0;
  for (int i = 0; i < N; i++) {
    float t = (float(i) + jitter) / float(N) * len;
    vec3 p = o + d * t;
    vec4 s = uShadowVP * vec4(p, 1.0);
    vec3 q = s.xyz / s.w * 0.5 + 0.5;
    if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) {
      continue;
    }
    float lit = q.z - 0.002 > texture(tShadow, q.xy).r ? 0.0 : 1.0;
    // the dust is thicker low in the room and thins toward the vault
    sum += lit * (1.0 - smoothstep(2.0, 13.0, p.y) * 0.6);
  }
  float amount = sum / float(N) * len;
  // more light scattered toward the lens when looking into the sun
  float phase = 0.55 + 1.2 * pow(max(dot(d, uSun), 0.0), 3.0);
  oAir = vec4(vec3(amount * phase), 1.0);
}
`;

/** The finish: the painter's line, the air, the shafts, the grain. */
const FINISH_FRAG = `
precision highp float;
in vec2 vUv;
uniform sampler2D tCol;
uniform sampler2D tInfo;
uniform sampler2D tAir;
uniform vec2 uSize;
uniform vec3 uHaze;
uniform float uHazeDensity;
uniform vec3 uSunColor;
uniform float uShafts;
uniform float uLine;
uniform int uDebug;
out vec4 oColor;
${NOISE}
vec3 normalOf(vec4 i) {
  vec2 xy = i.xy * 2.0 - 1.0;
  return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 size = ivec2(uSize);
  vec3 c = texelFetch(tCol, p, 0).rgb;
  vec4 i0 = texelFetch(tInfo, p, 0);
  float d0 = i0.a;
  vec3 n0 = normalOf(i0);
  float edge = 0.0;
  // the four neighbours, a pixel and a half out at full size, a pixel at less
  const ivec2 NEXT[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
  for (int k = 0; k < 4; k++) {
    ivec2 q = clamp(p + NEXT[k] * int(uLine), ivec2(0), size - 1);
    vec4 i1 = texelFetch(tInfo, q, 0);
    float d1 = i1.a;
    // only the nearer side of a step in depth carries the line
    float step = (d1 - d0) / max(d0, 0.1);
    edge = max(edge, smoothstep(0.03, 0.09, step));
    edge = max(edge, smoothstep(0.75, 0.45, dot(n0, normalOf(i1))) * 0.7);
    if (abs(i1.b - i0.b) > 0.5 / 64.0 && d1 >= d0 - 0.05) {
      edge = max(edge, 0.55);
    }
  }
  // a background painter's line: the surface's own colour, darker and cooler, and finer far off
  float far = smoothstep(6.0, 30.0, d0);
  vec3 ink = c * vec3(0.42, 0.37, 0.5);
  c = mix(c, ink, edge * mix(0.9, 0.4, far));
  // the room's air between the lens and the surface
  float haze = 1.0 - exp(-d0 * uHazeDensity);
  c = mix(c, uHaze, haze);
  // the shafts of light
  float air = texture(tAir, vUv).r;
  if (uDebug == 1) {
    oColor = vec4(vec3(air / 8.0), 1.0);
    return;
  }
  if (uDebug == 2) {
    oColor = vec4(vec3(d0 / 30.0), 1.0);
    return;
  }
  c += uSunColor * air * uShafts;
  // a soft roll-off so the brightest things never clip flat
  c = c / (1.0 + max(c - 0.85, 0.0) * 0.9);
  c += (hash12(vec2(p)) - 0.5) * 0.018;
  oColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

type Gl = {
  renderer: WebGLRenderer;
  canvas: HTMLCanvasElement;
  shadow: WebGLRenderTarget;
  shadowCam: OrthographicCamera;
  gbuf: WebGLRenderTarget;
  air: WebGLRenderTarget;
  depthMat: RawShaderMaterial;
  airMat: RawShaderMaterial;
  finishMat: RawShaderMaterial;
  quad: Mesh;
  quadCam: Camera;
};

let gl: Gl | null = null;

const quadPass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
  new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: QUAD_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });

const setup = (): Gl => {
  if (gl) {
    return gl;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 4;
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  const shadow = new WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, {
    depthTexture: new DepthTexture(SHADOW_SIZE, SHADOW_SIZE),
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
  const gbuf = new WebGLRenderTarget(4, 4, { count: 2, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: true });
  const air = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const depthMat = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: DoubleSide });
  const airMat = quadPass(AIR_FRAG, {
    tInfo: { value: gbuf.textures[1] },
    tShadow: { value: shadow.depthTexture },
    uProjInv: { value: new Matrix4() },
    uViewInv: { value: new Matrix4() },
    uShadowVP: { value: new Matrix4() },
    uSun: { value: new Vector3() },
    uFar: { value: 60 },
    uSeed: { value: 0 },
  });
  const finishMat = quadPass(FINISH_FRAG, {
    tCol: { value: gbuf.textures[0] },
    tInfo: { value: gbuf.textures[1] },
    tAir: { value: air.texture },
    uSize: { value: new Vector2() },
    uHaze: { value: new Vector3() },
    uHazeDensity: { value: 0.02 },
    uSunColor: { value: new Vector3() },
    uShafts: { value: 0.03 },
    uLine: { value: 1 },
    uDebug: { value: 0 },
  });
  const tri = new BufferGeometry();
  tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new Mesh(tri, finishMat);
  quad.frustumCulled = false;
  gl = {
    renderer,
    canvas,
    shadow,
    shadowCam: new OrthographicCamera(-1, 1, 1, -1, 0.5, 120),
    gbuf,
    air,
    depthMat,
    airMat,
    finishMat,
    quad,
    quadCam: new Camera(),
  };
  return gl;
};

/** Shared uniforms of every painted surface: the light, and the sun's depth. */
const SHARED = {
  tShadow: { value: null as Texture | null },
  uShadowVP: { value: new Matrix4() },
  uSun: { value: new Vector3(1, 1, 0).normalize() },
  uSunColor: { value: new Vector3(1, 0.95, 0.85) },
  uShade: { value: new Vector3(0.6, 0.6, 0.75) },
  uSky: { value: new Vector3(1, 1, 1) },
  uBounce: { value: new Vector3(1, 1, 1) },
  uTexel: { value: 1 / SHADOW_SIZE },
};

let nextId = 1;

/** A painted surface's material. Each gets its own number, so the line finds where one piece meets another. */
export const paint = (p: Paint): RawShaderMaterial => {
  const id = nextId;
  nextId = (nextId % 60) + 1;
  return new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: PAINT_VERT,
    fragmentShader: PAINT_FRAG,
    side: DoubleSide,
    uniforms: {
      ...SHARED,
      uAlbedo: { value: hex(p.albedo) },
      uAlbedo2: { value: p.albedo2 ? hex(p.albedo2) : new Vector3(0, 0, 0) },
      uKind: { value: KIND[p.kind] },
      uId: { value: id },
      uGlow: { value: p.glow ?? 0 },
      tPicture: { value: p.picture ?? null },
      cameraPos: { value: new Vector3() },
    },
  });
};

/** A picture painted with the 2D context (a banner's crest), for a `picture` surface. */
export const picture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): Texture => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    draw(ctx);
  }
  const t = new CanvasTexture(c);
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = false;
  t.flipY = true;
  return t;
};

/** Layers: 0 is painted and casts shadow, 1 is painted only (glass), 2 casts shadow only (stand-ins for figures). */
export const LAYER = { solid: 0, glass: 1, caster: 2 } as const;

const v3 = (a: [number, number, number]) => new Vector3(...a);

export type Timing = { shadow: number; paint: number; air: number; finish: number; read: number };

const now = () => performance.now();

/** Render the sun's depth: only when the set or a stand-in moves. */
export const renderShadow = (scene: Scene, light: Lighting) => {
  const g = setup();
  const sun = v3(light.sun).normalize();
  const centre = v3(light.centre);
  const cam = g.shadowCam;
  cam.left = -light.half;
  cam.right = light.half;
  cam.top = light.half;
  cam.bottom = -light.half;
  cam.near = 1;
  cam.far = light.half * 4 + 60;
  cam.position.copy(centre).addScaledVector(sun, light.half * 2 + 20);
  cam.up.set(0, 0, 1);
  cam.lookAt(centre);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  cam.layers.set(LAYER.solid);
  cam.layers.enable(LAYER.caster);
  SHARED.uShadowVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  SHARED.tShadow.value = g.shadow.depthTexture;
  const t0 = now();
  g.renderer.setRenderTarget(g.shadow);
  g.renderer.setClearColor(0x000000, 1);
  g.renderer.clear(true, true, false);
  const was = scene.overrideMaterial;
  scene.overrideMaterial = g.depthMat;
  g.renderer.render(scene, cam);
  scene.overrideMaterial = was;
  g.renderer.setRenderTarget(null);
  g.renderer.readRenderTargetPixels(g.shadow, 0, 0, 1, 1, new Uint8Array(4));
  return now() - t0;
};

/**
 * Paint the set as the lens sees it into `out` (a 2D canvas of the frame's
 * size), at `scale` of that size. Returns how long each pass took.
 */
/** Show a buffer instead of the picture: 1 the shafts, 2 the depth. */
export const debugView = (which: number) => {
  const g = setup();
  if (g.finishMat.uniforms.uDebug) {
    g.finishMat.uniforms.uDebug.value = which;
  }
};

export const renderSet = (scene: Scene, camera: PerspectiveCamera, light: Lighting, out: CanvasRenderingContext2D, scale = 1, seed = 0): Timing => {
  const g = setup();
  const W = Math.round(out.canvas.width * scale);
  const H = Math.round(out.canvas.height * scale);
  if (g.canvas.width !== W || g.canvas.height !== H) {
    g.renderer.setSize(W, H, false);
  }
  if (g.gbuf.width !== W || g.gbuf.height !== H) {
    g.gbuf.setSize(W, H);
  }
  const aw = Math.max(1, Math.round(W / 4));
  const ah = Math.max(1, Math.round(H / 4));
  if (g.air.width !== aw || g.air.height !== ah) {
    g.air.setSize(aw, ah);
  }
  SHARED.uSun.value.copy(v3(light.sun).normalize());
  SHARED.uSunColor.value.copy(v3(light.sunColor));
  SHARED.uShade.value.copy(v3(light.shade));
  SHARED.uSky.value.copy(v3(light.sky));
  SHARED.uBounce.value.copy(v3(light.bounce));
  camera.updateMatrixWorld();
  camera.layers.set(LAYER.solid);
  camera.layers.enable(LAYER.glass);
  scene.traverse((o) => {
    const m = (o as Mesh).material as RawShaderMaterial | undefined;
    if (m?.uniforms?.cameraPos) {
      (m.uniforms.cameraPos.value as Vector3).copy(camera.position);
    }
  });
  const t: Timing = { shadow: 0, paint: 0, air: 0, finish: 0, read: 0 };
  // a one-pixel read waits for the pass to be done, so the time measured is the pass's own (finish() does not wait)
  const raw = g.renderer.getContext();
  const half = new Uint16Array(4);
  const byte = new Uint8Array(4);
  const sync = (target: WebGLRenderTarget | null) => {
    if (target === null) {
      raw.readPixels(0, 0, 1, 1, raw.RGBA, raw.UNSIGNED_BYTE, byte);
    } else {
      g.renderer.readRenderTargetPixels(target, 0, 0, 1, 1, target === g.gbuf || target === g.air ? half : byte);
    }
  };
  let t0 = now();
  g.renderer.setRenderTarget(g.gbuf);
  g.renderer.setClearColor(0x000000, 0);
  g.renderer.clear(true, true, false);
  g.renderer.render(scene, camera);
  sync(g.gbuf);
  t.paint = now() - t0;
  t0 = now();
  const a = g.airMat.uniforms;
  (a.uProjInv?.value as Matrix4).copy(camera.projectionMatrixInverse);
  (a.uViewInv?.value as Matrix4).copy(camera.matrixWorld);
  (a.uShadowVP?.value as Matrix4).copy(SHARED.uShadowVP.value);
  (a.uSun?.value as Vector3).copy(SHARED.uSun.value);
  if (a.uSeed) {
    a.uSeed.value = seed;
  }
  g.quad.material = g.airMat;
  g.renderer.setRenderTarget(g.air);
  g.renderer.render(g.quad, g.quadCam);
  sync(g.air);
  t.air = now() - t0;
  t0 = now();
  const f = g.finishMat.uniforms;
  (f.uSize?.value as Vector2).set(W, H);
  (f.uHaze?.value as Vector3).copy(v3(light.haze));
  (f.uSunColor?.value as Vector3).copy(SHARED.uSunColor.value);
  if (f.uHazeDensity && f.uShafts && f.uLine) {
    f.uHazeDensity.value = light.hazeDensity;
    f.uShafts.value = light.shafts;
    f.uLine.value = 1;
  }
  g.quad.material = g.finishMat;
  g.renderer.setRenderTarget(null);
  g.renderer.render(g.quad, g.quadCam);
  sync(null);
  t.finish = now() - t0;
  t0 = now();
  out.save();
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.imageSmoothingEnabled = true;
  out.imageSmoothingQuality = "high";
  out.drawImage(g.canvas, 0, 0, out.canvas.width, out.canvas.height);
  out.restore();
  t.read = now() - t0;
  return t;
};
