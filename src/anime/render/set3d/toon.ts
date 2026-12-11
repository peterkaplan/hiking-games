import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  Color,
  Data3DTexture,
  DataTexture,
  DataUtils,
  DepthTexture,
  DoubleSide,
  FloatType,
  GLSL3,
  HalfFloatType,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PerspectiveCamera,
  RawShaderMaterial,
  RepeatWrapping,
  RGBAFormat,
  type Scene,
  type Side,
  type Texture,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { type Kind, KINDS, SHADER } from "./materials";
import { PAINTED, texture, timed } from "./textures";

/**
 * THE SET PAINTER: every 3D set is printed through here as a painted TV-anime
 * background (spike B's renderer, made the house library).
 *
 * PUBLIC API (stable; add to it, do not rename)
 *   paint(p: Paint): Material        a painted surface of a library kind (materials.ts):
 *                                    { kind, albedo, albedo2?, picture?, glow?, ...overrides }
 *   picture(w, h, draw): Texture     a picture painted with the 2D context (crests, signs)
 *   custom(c: Custom): Material      a surface painted by a set's own shader through every pass
 *                                    here: its fragment stage follows SURFACE_HEAD (the key,
 *                                    glass, fill and mirror reads, toonOut), its piece in the
 *                                    finish's table (line, occlusion), `mirror` to read the
 *                                    floor's mirror, `cutout` if it discards (kept out of the
 *                                    depth laid first). The port's sets (port-paint.ts) are
 *                                    painted this way.
 *   SURFACE_HEAD, pieceOf(line, reflect?, ao?)
 *                                    what custom() puts before a fragment stage; a piece number
 *   grainOf(name): number            a surface's own number for scattering its brushwork (custom's
 *                                    grain, uGrain in the head), the same whatever was built first
 *   LAYER                            solid (painted, casts), glass (painted, lets light through,
 *                                    tinting it), caster (casts only: figures' stand-ins),
 *                                    mirror (painted, casts nothing, not seen in reflections:
 *                                    the reflecting floor and what lies flat on it), nocast
 *                                    (painted, casts nothing: lamps, signs, a sky)
 *   Lighting                         the set's light rig (sun or night key, shade, sky and
 *                                    bounce, haze, shafts, points: lamps, candles, windows as
 *                                    soft fills; rise: darker up into a vault). Per set, not
 *                                    global: knee (the shoulder), burn (where a light's colour
 *                                    lets go to white), aoRadius (occlusion's reach)
 *   readDepth()                      the last frame's distance from the lens, read back
 *   renderShadow(scene, light)       the key's depth and the glass's colour seen from the key;
 *                                    again only when the set or a stand-in moves
 *   renderSet(scene, cam, light, out, scale?, seed?, opts?)
 *                                    paint the set through `cam` into the 2D canvas `out`;
 *                                    opts.focus/opts.blur defocus by distance
 *   prepareSet(scene, cam, light)    upload textures and compile shaders ahead (first-frame cost)
 *   setLens(opts)                    the defocus used when renderSet is given no opts
 *   debugView(n)                     1 shafts, 2 depth, 3 occlusion, 4 reflection, 5 line
 *
 * Coordinates: three.js world, right-handed, y up, metres. A town.ts set is
 * left-handed (x to the right of a lens looking down +z), so a direction or
 * place from town.ts or from the scene-light table (light.ts) is (−x, y, z) here.
 *
 * THE PASSES
 *   1. key (renderShadow): the sun's depth, and the colour of any glass the sun
 *      passes on its way in (leaded panes, stained glass): the light that falls
 *      through a window carries its tracery and its colours.
 *   2. paint: each surface in its painted texture and local colour, per-block
 *      and broad drift in value and warmth, lit by designed light: the key
 *      through the shadow map and the glass, a painted (soft) terminator, a cool
 *      shade lit by sky and warm bounce, soft fills (windows, candles), darker up
 *      into the vault and low on the walls, a painted highlight on gold, polish
 *      and metal, velvet's rim. Alongside: view normal, piece, distance.
 *   3. mirror (quarter size): the room reflected in the floor, for the polish.
 *   4. air (quarter size): the shafts, marched through the key's depth and the
 *      glass's colour; occlusion in corners and under ledges; then softened,
 *      with the glow round lamps and flames worked out alongside.
 *   5. finish: edges smoothed (FXAA), then the background's own line (a darker,
 *      cooler shade of each surface's own colour, thin, only on silhouettes and
 *      major creases, fading with distance; never black), occlusion, the floor's
 *      reflection, the haze of the room's air, the shafts, the glows, a soft
 *      shoulder so nothing clips flat. No grain.
 *   6. lens (quarter size, only when defocused): blur by distance from the
 *      focus, then laid over the sharp picture by each pixel's own blur.
 * Every buffer is a fixed size per frame size and fully cleared, so a repeat
 * render matches byte for byte.
 */

export type { Kind } from "./materials";

export type Paint = {
  kind: Kind;
  /** the local colour */
  albedo: string;
  /** a second colour (mortar, veins, border...) */
  albedo2?: string;
  /** a picture on the mesh's own uv (banners, crests, stained glass, a runner) */
  picture?: Texture;
  /** glass: what the key takes in with it, when the picture also shows what lies beyond (the view without the garden) */
  through?: Texture;
  glow?: number;
  /** lay this texture instead of the kind's painted one */
  texture?: Texture;
  /** metres a tile covers (world), or tiles per uv unit (uv) */
  scale?: [number, number];
  map?: "world" | "uv" | "none";
  /** turn a world-laid texture on its face (a floor laid on the diagonal), radians */
  rot?: number;
  /** flutes round a column (its uv.x runs round it) */
  flute?: number;
  gloss?: number;
  spec?: number;
  sheen?: number;
  drift?: number;
  reflect?: number;
  line?: number;
  ao?: number;
  grime?: number;
  /** cut out where the picture is transparent */
  alphaTest?: boolean;
  /** which painting of the kind (each seed is painted once) */
  seed?: number;
};

/** A lamp, a candle, a window's daylight: a soft light without shadow, and a glow round it when `glow` > 0. */
export type PointLight = { pos: [number, number, number]; color: [number, number, number]; radius: number; glow?: number };

/**
 * A beam: the air lit inside a spot's cone (a headlight's in the rain), brightest near the lamp, fading by `reach`
 * metres; `angle` its half-angle in degrees, `strength` how much light the lit air at the lamp adds (about how
 * opaque the beam looks there).
 */
export type Beam = { pos: [number, number, number]; dir: [number, number, number]; angle: number; color: [number, number, number]; reach: number; strength: number };

/** The light of a set: where the sun is, its colour, the shade's colour, the air. */
export type Lighting = {
  /** toward the sun (or moon), world space */
  sun: [number, number, number];
  sunColor: [number, number, number];
  /** the shade's tone multiplies the albedo: what a background painter's shadow colour is */
  shade: [number, number, number];
  /** sky light from above and bounce from below, tinting the shade */
  sky: [number, number, number];
  bounce: [number, number, number];
  haze: [number, number, number];
  /** haze per metre (spike B); `hazeDistance` takes over when given */
  hazeDensity: number;
  /** shafts: brightness of the lit air */
  shafts: number;
  /** the box the sun's depth covers: centre and half size */
  centre: [number, number, number];
  half: number;
  /** haze = 1 − exp(−d / hazeDistance), metres (80 m in a hall, 35 m outside by day, 12 m in night rain) */
  hazeDistance?: number;
  /** how strong the key and the shade are (default 0.6 and 1) */
  sunStrength?: number;
  ambient?: number;
  /** soft lights: windows, lamps, candles (at most 64; summed ahead into a grid, so their number costs nothing per frame) */
  points?: PointLight[];
  /**
   * the set's own materials read no grid of soft lights and broad drift (tFill): it is not worked out (a grid follows
   * the shadow's box, and a lens that moves would ask for a new one every step)
   */
  noFill?: boolean;
  /** the air lit in spots' cones (at most 4), worked out at a quarter of the frame's size with the glows */
  beams?: Beam[];
  /** darker up into the roof: from y0 to y1 the shade falls by `amount` */
  rise?: { from: number; to: number; amount: number };
  /** how much the polished floor reflects overall (default 1: as each material says) */
  reflect?: number;
  /** air density low and high (shafts thin toward the roof) */
  shaftTop?: number;
  /** what lies wholly above this height (m) is left out of the floor's reflection (default 7.5) */
  mirrorTop?: number;
  /**
   * how far up (m) a thing stays seen in the floor's polish: its reflection fades as exp(−height / mirrorFade)
   * (default 3.5); a painted polish shows the foot of a pillar and lets its top go
   */
  mirrorFade?: number;
  /**
   * how much of the shade's hue a painted surface takes (default 0.55): a
   * background painter keeps the shade's value and leans it cool, rather than
   * dyeing the whole set the shade's colour. Figures take all of it.
   */
  shadeChroma?: number;
  /** how much a painted surface's chroma is lifted where the key does not reach it (default 0: as lit) */
  shadeSat?: number;
  /** the soft shoulder's knee: values above it roll off, keeping their hue (default 0.8) */
  knee?: number;
  /**
   * where a colour still past the top after the shoulder lets go toward a warm white, by its largest channel
   * (default [0.95, 1.6]: a flame orange with a white heart); a night street's red signal wants it later
   */
  burn?: [number, number];
  /**
   * the floor's light thrown up the walls (a painter's gradient on every upright surface): `color` at the foot,
   * gone by `height` metres; a lit floor makes the foot of a wall light and warm, the wall cooling as it rises
   */
  wallBounce?: { color: [number, number, number]; height: number };
  /**
   * how far occlusion reaches from a surface, metres (default 0.85, a hall's); in a small room with things standing
   * a metre off its walls a shorter reach keeps a chair's or a cornice's occlusion from printing its double on the wall
   */
  aoRadius?: number;
};

export type SetOpts = {
  /** metres from the lens to what is in focus */
  focus?: number;
  /** blur, frame pixels at 1080 wide, of what is very far behind the focus */
  blur?: number;
};

const SHADOW_SIZE = 4096;
/** the light grid holds 0 to this in its colour channels (the throne room's brightest cell is about 0.6) */
const FILL_RANGE = 1.5;
const TRANS_SIZE = 1024;
const MAXP = 64;
const MAXG = 8;
const MAX_IDS = 1024;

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
  for (int i = 0; i < 3; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return s / 0.875;
}
float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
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
out vec4 vS;
invariant gl_Position;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  vec4 v = viewMatrix * w;
  vS = uShadowVP * w;
  gl_Position = projectionMatrix * v;
}
`;

/**
 * The head every painted surface's fragment stage starts with (toon's own, and any set's custom surface: see
 * `custom`): the varyings, the set's light, the key's depth and glass, the soft lights' grid, and the functions
 * that write a surface into whichever pass is running. Its names are the contract; keep them.
 */
export const SURFACE_HEAD = `
precision highp float;
in vec3 vW;
in vec3 vN;
in vec2 vUv;
in vec4 vS;
uniform mat4 viewMatrix;
uniform vec3 cameraPos;
uniform float uId;
uniform float uGrain;
uniform int uPass;
uniform highp sampler2DShadow tShadow;
uniform sampler2D tTrans;
uniform vec3 uSun;
uniform vec3 uSunColor;
uniform vec3 uShade;
uniform vec3 uSky;
uniform vec3 uBounce;
uniform float uSunK;
uniform float uAmbK;
uniform float uTexel;
uniform vec4 uRise;
uniform float uShadeSat;
uniform vec4 uWallBounce;
uniform highp sampler3D tFill;
uniform vec3 uFillMin;
uniform vec3 uFillSize;
uniform sampler2D tMirror;
uniform vec3 uFrame;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
// how far in front of the lens (worked out per pixel rather than carried from the vertices: one varying fewer);
// a surface's main() sets it first, with toonDepth()
float viewZ;
float toonDepth() {
  return -dot(vec4(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z, viewMatrix[3].z), vec4(vW, 1.0));
}
// twelve taps in a Poisson disc, the four most spread first
const vec2 POISSON[12] = vec2[12](
  vec2(-0.840, -0.074), vec2(0.962, -0.195), vec2(0.519, 0.767), vec2(-0.322, -0.933),
  vec2(-0.326, -0.406), vec2(-0.696, 0.457), vec2(-0.203, 0.621), vec2(0.473, -0.480),
  vec2(0.185, -0.893), vec2(0.507, 0.064), vec2(0.896, 0.412), vec2(-0.792, -0.598));
float sunAt(vec4 s, vec3 n) {
  vec3 p = s.xyz / s.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) {
    return 1.0;
  }
  float z = p.z - 0.0012 - 0.002 * (1.0 - abs(dot(n, uSun)));
  if (uPass == 2 || viewZ > 14.0) {
    // in the floor's reflection, and far off where an edge is a pixel or two, one tap is plenty
    return texture(tShadow, vec3(p.xy, z));
  }
  // a clean, slightly soft edge, as a painter cuts a patch of light: a fixed Poisson disc of twelve taps, each a
  // hardware compare blending four texels, so the map's stairs melt into a penumbra of a couple of centimetres (the
  // sun's own) and never jitter. Four spread taps first: where they agree the point is plainly lit or in shadow.
  float u = uTexel * 1.8;
  float lit = texture(tShadow, vec3(p.xy + POISSON[0] * u, z));
  lit += texture(tShadow, vec3(p.xy + POISSON[1] * u, z));
  lit += texture(tShadow, vec3(p.xy + POISSON[2] * u, z));
  lit += texture(tShadow, vec3(p.xy + POISSON[3] * u, z));
  if (lit < 0.001 || lit > 3.999) {
    return lit * 0.25;
  }
  for (int k = 4; k < 12; k++) {
    lit += texture(tShadow, vec3(p.xy + POISSON[k] * u, z));
  }
  return lit / 12.0;
}
/** The colour the key has after passing glass on its way in (white where it passed none). */
vec3 glassAt(vec4 s) {
  vec3 p = s.xyz / s.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) {
    return vec3(1.0);
  }
  vec4 t = texture(tTrans, p.xy);
  return p.z - 0.003 > t.a ? t.rgb : vec3(1.0);
}
/** The soft lights (windows, lamps, candles) summed ahead into a grid round the set, and in .a the paint's broad drift (0..1). */
vec4 fillAt(vec3 w) {
  vec4 g = texture(tFill, (w - uFillMin) / uFillSize);
  return vec4(g.rgb * ${FILL_RANGE.toFixed(2)}, g.a);
}
/**
 * What the set's floor mirrors at this pixel, offset by d (frame fractions, for ripples): the colour, and in .a
 * the mirrored thing's height above the floor plus one (zero: nothing there). Only in the frame's pass; the mirror is
 * painted first, at a quarter of the size, only when some surface asks for it (custom with mirror: true).
 */
vec4 mirrorAt(vec2 d) {
  if (uPass != 0 || uFrame.z < 0.5) {
    return vec4(0.0);
  }
  return texture(tMirror, gl_FragCoord.xy / uFrame.xy + d);
}
/**
 * Write the surface for the pass that is running: 0 the frame (colour and how lit by the key; the normal as the lens
 * sees it, the piece and the distance), 1 the key through glass (a surface that is not glass lets it by untouched),
 * 2 the floor's mirror (colour, and the height above the floor plus one).
 */
void toonOut(vec3 col, float lit, vec3 n) {
  if (uPass == 1) {
    discard;
  }
  if (uPass == 2) {
    oCol = vec4(col, vW.y + 1.0);
    oInfo = vec4(0.0);
    return;
  }
  vec3 viewN = (viewMatrix * vec4(n, 0.0)).xyz;
  oCol = vec4(col, lit);
  oInfo = vec4(viewN.xy * 0.5 + 0.5, uId, viewZ);
}
`;

const PAINT_FRAG = `
${SURFACE_HEAD}
uniform int uKind;
uniform vec3 uAlbedo;
uniform vec3 uAlbedo2;
uniform sampler2D tTex;
uniform sampler2D tThru;
uniform int uMap;
uniform vec2 uScale;
uniform float uRot;
uniform vec3 uBlock;
uniform vec4 uResp;
uniform float uGrime;
uniform float uFlute;
uniform float uGlow;
${NOISE}
/** The surface's own 2D coordinates, metres: across a wall (along it, up it), across a floor. */
vec2 faceCoords(vec3 n) {
  vec3 a = abs(n);
  if (a.y > a.x && a.y > a.z) {
    return vec2(vW.x, -vW.z);
  }
  return a.x > a.z ? vec2(vW.z * sign(n.x), vW.y) : vec2(-vW.x * sign(n.z), vW.y);
}
void main() {
  viewZ = toonDepth();
  vec3 n = normalize(vN);
  vec3 toEye = normalize(cameraPos - vW);
  // whatever way the triangles were wound, the face we see faces us
  if (dot(n, toEye) < 0.0) {
    n = -n;
  }
  vec2 fc = faceCoords(n);
  vec2 q = fc;
  vec4 tex = vec4(uAlbedo, 1.0);
  if (uMap == 1) {
    float c = cos(uRot);
    float s = sin(uRot);
    q = vec2(c * fc.x - s * fc.y, s * fc.x + c * fc.y);
    tex = texture(tTex, q / uScale);
  } else if (uMap == 2) {
    tex = texture(tTex, vUv * uScale);
  }
#ifdef ALPHA_TEST
  if (tex.a < 0.5) {
    discard;
  }
#endif
  vec3 albedo = tex.rgb;
  // each block its own mix, on a longer repeat than the texture's
  if (uBlock.x > 0.0) {
    float row = floor(q.y / uBlock.y);
    float off = mod(row + 1.0, 2.0) * uBlock.z * uBlock.x;
    float col = floor((q.x - off) / uBlock.x);
    float h = hash12(vec2(col, row) + uGrain * 0.37);
    float h2 = hash12(vec2(row * 1.7, col * 3.1) + 3.1);
    albedo *= 0.968 + 0.064 * h;
    // and its own warmth, a little toward ochre or toward grey-blue (±0.04)
    albedo *= vec3(1.0 + (h2 - 0.5) * 0.08, 1.0 + (h2 - 0.5) * 0.02, 1.0 - (h2 - 0.5) * 0.08);
  }
  // pigment pooled broadly across a big surface: value and warmth drift together
  // (read from the light grid's fourth channel, with the soft lights)
  vec4 grid = texture(tFill, (vW - uFillMin) / uFillSize);
  float broad = grid.a;
  float drift = (broad - 0.5) * 2.0 * uResp.w;
  albedo *= vec3(1.0 + drift * 1.25, 1.0 + drift, 1.0 + drift * 0.7);
  // grime low on walls and posts
  float upright = 1.0 - abs(n.y);
  albedo *= 1.0 - uGrime * upright * (1.0 - smoothstep(0.0, 1.9, vW.y));
  // flutes round a column: each catches the light on one side
  if (uFlute > 0.0) {
    // painted, each flute a lit half and a shaded half with a clean edge between (a square wave, its edge as soft as
    // the flute is small on screen), not a rendered ripple
    float a = vUv.x * 6.2832 * uFlute;
    float fs = sin(a);
    float fw = fwidth(fs) + 0.12;
    float sq = smoothstep(-fw, fw, fs) * 2.0 - 1.0;
    vec3 t = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-4));
    n = normalize(n + t * sq * 0.42);
    albedo *= 0.965 + 0.035 * sq;
  }
  vec3 viewN = (viewMatrix * vec4(n, 0.0)).xyz;
  // glass, sky and flame give light rather than take it
  if (uKind == ${SHADER.glass} || uKind == ${SHADER.rose}) {
    vec3 c = albedo;
    if (uKind == ${SHADER.rose}) {
      vec2 d = vW.xy - vec2(0.0, 10.2);
      float r = length(d);
      float a = atan(d.y, d.x);
      float petal = cos(a * 12.0);
      c = r < 0.45 ? vec3(1.0, 0.86, 0.5) : (petal > 0.3 ? vec3(0.55, 0.72, 1.0) : vec3(1.0, 0.6, 0.55));
      c = mix(c, vec3(1.0, 0.97, 0.9), 0.35);
      float lead = min(abs(fract(r / 0.38) - 0.5), abs(fract(a * 12.0 / 6.2832) - 0.5) * r);
      c *= smoothstep(0.0, 0.05, lead) * 0.5 + 0.5;
    }
    if (uPass == 1) {
      // what the key becomes through it: the panes' colours, read from a coarse mip so the quarries' fine lead
      // averages into the light instead of printing a blotchy lattice on the floor
      if (uMap == 2 && uKind == ${SHADER.glass}) {
        c = texture(tThru, vUv * uScale, 3.0).rgb;
      }
      float m = max(max(uAlbedo.r, uAlbedo.g), max(uAlbedo.b, 0.3));
      vec3 t = clamp(c / m, 0.0, 1.0);
      // old glass warms the light a little on its way through
      oCol = vec4(t * t * vec3(1.15, 1.08, 0.95), gl_FragCoord.z);
      oInfo = vec4(0.0);
      return;
    }
    // brighter toward the top of a tall window, where it sees more sky
    c *= uGlow * (0.92 + 0.12 * smoothstep(2.0, 9.0, vW.y));
    oCol = vec4(c, uPass == 2 ? vW.y + 1.0 : 1.0);
    oInfo = vec4(viewN.xy * 0.5 + 0.5, uId, viewZ);
    return;
  }
  if (uKind == ${SHADER.sky} || uKind == ${SHADER.flame}) {
    vec3 c = albedo * max(uGlow, 1.0);
    if (uKind == ${SHADER.flame}) {
      // a flame as it is painted: a deep orange skin, a yellow body, a white heart where it faces the lens
      float core = smoothstep(0.35, 0.95, dot(n, toEye));
      vec3 skin = vec3(1.0, 0.5, 0.12);
      vec3 body = albedo;
      c = mix(skin, body, smoothstep(0.0, 0.6, core));
      c = mix(c, vec3(1.0, 0.97, 0.86), smoothstep(0.7, 1.0, core)) * max(uGlow, 1.0) * 0.85;
    }
    oCol = vec4(c, uPass == 2 ? vW.y + 1.0 : 1.0);
    oInfo = vec4(viewN.xy * 0.5 + 0.5, uId, viewZ);
    return;
  }
  if (uKind == ${SHADER.vault} && uMap == 0) {
    // a painted vault without a picture: gold stars over its colour
    vec2 qq = vec2(atan(vW.y - 9.5, vW.x) * 6.5, vW.z);
    vec2 cell = floor(qq / 0.9);
    vec2 f = fract(qq / 0.9) - 0.5;
    if (hash12(cell) > 0.6 && length(f) < 0.07) {
      albedo = vec3(0.9, 0.75, 0.42);
    }
  }
  // THE LIGHT
  float ndl = dot(n, uSun);
  // a painted terminator: a lit tone and a shade tone with a clean edge between (a short soft turn only on velvet
  // and cloth, whose pile rounds it), never the smooth ramp of a rendered cylinder
  bool soft = uKind == ${SHADER.velvet};
  float facing = soft ? smoothstep(-0.04, 0.32, ndl) : smoothstep(-0.02, 0.06, ndl);
  float vis = facing > 0.0 ? sunAt(vS, n) : 0.0;
  float lit = facing * vis;
  vec3 through = lit > 0.0 ? glassAt(vS) : vec3(1.0);
  // the sky and the bounce lean the shade's hue; the shade keeps its value
  vec3 hemi = mix(uBounce, uSky, n.y * 0.5 + 0.5);
  hemi /= max(luma(hemi), 0.05);
  float rise = 1.0 - uRise.z * smoothstep(uRise.x, uRise.y, vW.y);
  vec3 amb = uShade * hemi * uAmbK * rise;
  // the soft lights (windows, lamps, candles), gathered ahead into a grid round the room: one read
  vec3 fill = grid.rgb * ${FILL_RANGE.toFixed(2)};
  // the lit side in two flat steps: full where the key strikes square, a half-tone band a step darker before the
  // terminator (a painter's three values: lit, half-tone, shade); a floor under a high sun keeps the 0.94 it had
  float kf = soft ? 0.8 + 0.2 * ndl : 0.94 * mix(0.86, 1.0, smoothstep(0.3, 0.36, ndl));
  vec3 key = uSunColor * uSunK * kf * lit * through;
  // the floor's light up the walls: strongest at the foot, gone by uWallBounce.w
  float foot = 1.0 - smoothstep(0.0, uWallBounce.w, vW.y);
  vec3 wall = uWallBounce.rgb * upright * foot * foot;
  // where the sun falls, a warm pigment goes toward yellow as a painter mixes it (a red runner's pool is
  // scarlet-orange, not a paler pink); cool and neutral pigments keep their hue, and velvet's deep pile less
  vec3 sunAlb = albedo + vec3(0.0, 0.35, -0.15) * max(albedo.r - albedo.g, 0.0) * (1.0 - min(uResp.z, 0.8));
  // a round thing (a column, a torus of its base) is painted in the shade as it is in the sun: a lit side, a shade
  // side a clean step darker away from the key, one bright band down the side toward it; not the smooth ramp the
  // soft lights alone would leave round it. A flat wall, whose normal does not turn, takes none of it.
  vec3 ng = normalize(vN);
  float curv = length(fwidth(ng)) / max(length(fwidth(vW)), 1e-4);
  float round = soft ? 0.0 : smoothstep(0.6, 1.6, curv) * upright;
  float form = 1.0;
  if (round > 0.0) {
    float side = dot(normalize(n.xz + vec2(1e-4)), normalize(uSun.xz + vec2(1e-4)));
    form = mix(1.0, mix(0.84, 1.0, smoothstep(-0.3, -0.22, side)) * (1.0 + 0.08 * smoothstep(0.78, 0.84, side)), round);
  }
  vec3 col = albedo * (amb + (fill + wall) * rise) * form + sunAlb * key;
  float ndv = max(dot(n, toEye), 0.0);
  // velvet and cloth: light gathers along the rim
  if (uResp.z > 0.0) {
    float rim = pow(1.0 - ndv, 2.2) * uResp.z;
    col += albedo * rim * (amb + key * 0.8 + vec3(0.25, 0.2, 0.2));
    // and the pile facing the eye is its darkest: the core
    col *= 1.0 - 0.45 * uResp.z * ndv * ndv;
  }
  if (uKind == ${SHADER.foliage}) {
    col += albedo * uSunColor * max(-ndl, 0.0) * 0.35 * vis;
  }
  // a painted highlight: a band with a hard edge where the key glints, laid on, not rendered
  bool metallic = uKind == ${SHADER.gold} || uKind == ${SHADER.metal};
  // stone, plaster, wood, a column take one hard band and nothing else: no ramp of a specular round it; a floor
  // takes none (its polish is the mirror's), only gold and metal (and glass, water, wet ground) shine
  if (uResp.y > 0.0 && (metallic || n.y < 0.7)) {
    vec3 h = normalize(uSun + toEye);
    float s = pow(max(dot(n, h), 0.0), uResp.x);
    float band = metallic ? smoothstep(0.42, 0.5, s) + 0.35 * s : smoothstep(0.44, 0.5, s) * 0.8;
    col += uSunColor * band * uResp.y * (0.25 + 0.75 * lit) * through;
    if (metallic) {
      // metal shows the bright room above it and the darker floor below
      vec3 r = reflect(-toEye, n);
      float env = smoothstep(-0.15, 0.5, r.y);
      col = mix(col, col * 0.72, (1.0 - env) * 0.5);
      col += mix(albedo, vec3(1.0, 0.96, 0.86), 0.45) * env * uResp.y * 0.28;
      if (uKind == ${SHADER.gold}) {
        // gilding as it is painted: over that gradient, two hard bright bands laid by the turn of the form as the
        // eye sees it (two stripes down a round, from any height of lens); a slow drift with position makes them
        // cross a flat face on a slant rather than light it whole
        float t = dot(viewN.xy, vec2(0.6, 0.8)) + 0.3 * sin(dot(vW, vec3(1.3, 0.9, 1.1)));
        col *= 0.8 + 0.32 * smoothstep(-0.5, 0.4, t);
        float b1 = smoothstep(-0.16, -0.13, t) - smoothstep(-0.07, -0.04, t);
        float b2 = smoothstep(0.2, 0.23, t) - smoothstep(0.27, 0.3, t);
        col = mix(col, mix(albedo, vec3(1.0, 0.97, 0.88), 0.7) * 1.12, b1 * 0.8 + b2 * 0.55);
      }
    }
  }
  // the shade keeps its local colour: a painter mixes a shadow from the surface's own pigment, so where the key
  // does not reach the colour is lifted in chroma (not greyed toward the shade's tint)
  float shaded = 1.0 - lit;
  col = max(mix(vec3(luma(col)), col, 1.0 + uShadeSat * shaded), 0.0);
  col += albedo * uGlow;
  if (uPass == 2) {
    // in the floor's reflection alpha is the height above the floor plus one (zero: nothing there)
    oCol = vec4(col, vW.y + 1.0);
    oInfo = vec4(0.0);
    return;
  }
  oCol = vec4(col, lit);
  oInfo = vec4(viewN.xy * 0.5 + 0.5, uId, viewZ);
}
`;

const DEPTH_VERT = `
precision highp float;
in vec3 position;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
invariant gl_Position;
void main() {
  // the same arithmetic as the painted surface's, so a depth laid first is met exactly
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec4 v = viewMatrix * w;
  gl_Position = projectionMatrix * v;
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

/** The finish's own vertex stage: the view ray of each corner, which interpolates exactly across the frame. */
const FINISH_VERT = `
precision highp float;
in vec3 position;
uniform mat4 uProjInv;
out vec2 vUv;
out vec3 vRay;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  vRay = (uProjInv * vec4(position.xy, 1.0, 1.0)).xyz;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** The shafts, marched through the key's depth and the glass's colour; and the occlusion in corners. Quarter size. */
const AIR_FRAG = `
precision highp float;
in vec2 vUv;
uniform sampler2D tInfo;
uniform highp sampler2DShadow tShadow;
uniform sampler2D tTrans;
uniform mat4 uProj;
uniform mat4 uProjInv;
uniform mat4 uViewInv;
uniform mat4 uShadowVP;
uniform vec3 uSun;
uniform float uFar;
uniform float uSeed;
uniform vec2 uFull;
uniform float uTop;
uniform float uAoRadius;
uniform float uMarch;
out vec4 oAir;
${NOISE}
vec3 viewAt(vec2 uv, float depth) {
  vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = v.xyz / v.w;
  return dir * (depth / max(-dir.z, 1e-4));
}
float depthAt(vec2 uv) {
  ivec2 p = clamp(ivec2(uv * uFull), ivec2(0), ivec2(uFull) - 1);
  float d = texelFetch(tInfo, p, 0).a;
  return d > 0.0 ? d : uFar;
}
void main() {
  ivec2 fp = clamp(ivec2(vUv * uFull), ivec2(0), ivec2(uFull) - 1);
  vec4 info = texelFetch(tInfo, fp, 0);
  float depth = info.a > 0.0 ? info.a : uFar;
  vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize(v.xyz / v.w);
  float len = min(depth / max(-dir.z, 1e-3), uFar);
  vec3 o = (uViewInv * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 d = normalize((uViewInv * vec4(dir, 0.0)).xyz);
  const int N = 8;
  // interleaved-gradient jitter: an even, fine pattern the air's own blur pass melts away (white noise left grain)
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uSeed * 7.0, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0);
  // the key's camera is orthographic, so a point's place in its map moves in a straight line along the ray
  vec3 q0 = (uShadowVP * vec4(o, 1.0)).xyz * 0.5 + 0.5;
  vec3 qd = (uShadowVP * vec4(d, 0.0)).xyz * 0.5;
  // (a set with no shafts marches nothing)
  for (int i = 0; i < N; i++) {
    if (uMarch < 0.5) {
      break;
    }
    float t = (float(i) + jitter) / float(N) * len;
    vec3 q = q0 + qd * t;
    float py = o.y + d.y * t;
    if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) {
      continue;
    }
    float lit = texture(tShadow, vec3(q.xy, q.z - 0.002));
    if (lit <= 0.0) {
      continue;
    }
    vec4 g = texture(tTrans, q.xy);
    vec3 through = q.z - 0.003 > g.a ? g.rgb : vec3(1.0);
    // the dust is thicker low in the room and thins toward the roof; and a beam is not painted across the lens
    // itself (the air in the first few metres, lit, would lay a white plume over the picture's foot)
    sum += through * lit * (1.0 - smoothstep(1.5, uTop, py) * 0.7) * smoothstep(0.8, 3.5, t);
  }
  vec3 amount = sum / float(N) * len;
  // more light scattered toward the lens when looking into the sun
  float phase = 0.5 + 1.3 * pow(max(dot(d, uSun), 0.0), 3.0);
  // occlusion: how much of the hemisphere over the surface the room closes in
  float ao = 1.0;
  if (info.a > 0.0) {
    vec3 P = viewAt(vUv, depth);
    vec2 nxy = info.xy * 2.0 - 1.0;
    vec3 N3 = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
    vec3 T = normalize(abs(N3.y) < 0.9 ? cross(N3, vec3(0.0, 1.0, 0.0)) : cross(N3, vec3(1.0, 0.0, 0.0)));
    vec3 B = cross(N3, T);
    // the spiral turned a quarter and its radii stepped on in a two by two pattern of texels, which the soft pass's
    // tent (1-2-1 each way) averages exactly: four spirals' worth of directions and reaches with no grain (one spiral
    // for every pixel laid a copy of each edge a sample's reach away from it, a ghost bar beside a corner)
    float ph = mod(floor(gl_FragCoord.x), 2.0) + 2.0 * mod(floor(gl_FragCoord.y), 2.0);
    float rot = 0.7 + ph * 1.5708;
    float occ = 0.0;
    const int K = 6;
    for (int k = 0; k < K; k++) {
      float fk = float(k);
      float a = rot + fk * 2.39996;
      float r = (fk + (ph + 0.5) / 4.0) / float(K);
      float h = sqrt(1.0 - r * r);
      vec3 dirK = T * cos(a) * r + B * sin(a) * r + N3 * h;
      float rad = uAoRadius * (0.25 + 0.75 * r * r + 0.15);
      vec3 S = P + dirK * rad;
      vec4 c = uProj * vec4(S, 1.0);
      // a sample past the frame's side reads the side (depthAt clamps): the wall running out of the frame still
      // closes the corner in, where skipping it left the corner open and shaded a strip further off; past the top or
      // the foot it is skipped (the floor under the lens is not a wall)
      vec2 suv = c.xy / c.w * 0.5 + 0.5;
      if (suv.y < 0.0 || suv.y > 1.0) {
        continue;
      }
      float sd = depthAt(suv);
      float diff = -S.z - sd;
      // something stands in front of the sample, close enough to shade
      occ += step(0.03, diff) * (1.0 - smoothstep(uAoRadius * 0.6, uAoRadius * 2.0, diff));
    }
    ao = 1.0 - occ / float(K);
  }
  oAir = vec4(amount * phase, ao);
}
`;

/**
 * The air softened: a tent over three by three of its quarter-size texels, so the march's jitter and the
 * occlusion's spiral leave no grain. And the glow round lamps and flames, which is soft everywhere, worked out
 * here at a quarter of the size rather than for every pixel of the frame (behind nothing nearer than them).
 */
const AIR_SOFT_FRAG = `
precision highp float;
in vec2 vUv;
uniform sampler2D tAir;
uniform sampler2D tInfo;
uniform vec2 uStep;
uniform vec2 uFull;
uniform vec4 uGlowAt[${MAXG}];
uniform vec4 uGlowCol[${MAXG}];
uniform int uGlows;
uniform vec4 uBeamPos[4];
uniform vec4 uBeamDir[4];
uniform vec4 uBeamCol[4];
uniform int uBeams;
uniform mat4 uProjInv;
uniform mat4 uViewInv;
layout(location = 0) out vec4 oAir;
layout(location = 1) out vec4 oGlow;
/**
 * The light a ray from the lens gathers crossing a beam's cone before it meets the set at depth len, over
 * the stretch of it within the beam's reach: the air lit by how near the lamp (the sum along the ray exact) and how
 * far inside the cone (a soft edge, hottest on the axis; sampled in twelve steps round the ray's nearest pass), the
 * sum laid as a cover of the beam's colour up to its strength.
 */
vec3 beamsAlong(vec3 o, vec3 d, float len) {
  vec3 sum = vec3(0.0);
  for (int b = 0; b < 4; b++) {
    if (b >= uBeams) {
      break;
    }
    vec3 p = uBeamPos[b].xyz;
    float reach = uBeamPos[b].w;
    vec3 a = uBeamDir[b].xyz;
    float c = uBeamDir[b].w;
    float tc = dot(p - o, d);
    float h2 = dot(p - o, p - o) - tc * tc;
    if (h2 > reach * reach) {
      continue;
    }
    float hl = sqrt(reach * reach - h2);
    float t0 = max(0.4, tc - hl);
    float t1 = min(len, tc + hl);
    if (t1 <= t0) {
      continue;
    }
    // the air's light falls off as the inverse fourth power of the distance from the lamp past a metre: its sum
    // along the ray worked out whole, and how much of that lies inside the cone found by sampling where it counts
    float aa = 1.0 + h2;
    float ra = sqrt(aa);
    float u0 = t0 - tc;
    float u1 = t1 - tc;
    float whole = (u1 / (2.0 * aa * (aa + u1 * u1)) + atan(u1 / ra) / (2.0 * aa * ra)) - (u0 / (2.0 * aa * (aa + u0 * u0)) + atan(u0 / ra) / (2.0 * aa * ra));
    float lo = max(t0, tc - 3.0 * ra);
    float hi = min(t1, tc + 3.0 * ra);
    if (hi <= lo) {
      lo = t0;
      hi = t1;
    }
    const int N = 12;
    float dt = (hi - lo) / float(N);
    float wsum = 1e-6;
    float isum = 0.0;
    for (int i = 0; i < N; i++) {
      float t = lo + (float(i) + 0.5) * dt;
      vec3 v = o + d * t - p;
      float dist = length(v);
      float ca = dot(v, a) / max(dist, 1e-3);
      // hottest down the beam's axis, a soft edge at the cone's
      float inside = smoothstep(c - 0.03, c + 0.02, ca) * (0.45 + 0.55 * smoothstep(c, 1.0, ca));
      float f = 1.0 / ((1.0 + dist * dist) * (1.0 + dist * dist));
      wsum += f;
      isum += inside * f;
    }
    // how much of the light behind the beam it covers there: at most the beam's strength
    float cover = 1.0 - exp(-max(whole, 0.0) * isum / wsum * 5.0);
    sum += uBeamCol[b].rgb * uBeamCol[b].w * cover;
  }
  return sum;
}
void main() {
  vec2 d = uStep * 0.5;
  vec4 s = texture(tAir, vUv + vec2(-d.x, -d.y)) + texture(tAir, vUv + vec2(d.x, -d.y));
  s += texture(tAir, vUv + vec2(-d.x, d.y)) + texture(tAir, vUv + vec2(d.x, d.y));
  oAir = s * 0.25;
  vec3 glow = vec3(0.0);
  if (uGlows > 0) {
    vec2 fp = vUv * uFull;
    float d0 = texelFetch(tInfo, clamp(ivec2(fp), ivec2(0), ivec2(uFull) - 1), 0).a;
    d0 = d0 > 0.0 ? d0 : 200.0;
    for (int g = 0; g < ${MAXG}; g++) {
      if (g >= uGlows) {
        break;
      }
      vec4 at = uGlowAt[g];
      float r = length(fp - at.xy) / at.z;
      if (r > 2.2 || (d0 + 0.25 < at.w && r < 0.25)) {
        continue;
      }
      glow += uGlowCol[g].rgb * (exp(-r * r * 3.0) * 0.55 + exp(-r * 9.0) * 0.6);
    }
  }
  if (uBeams > 0) {
    vec2 fp = vUv * uFull;
    float d0 = texelFetch(tInfo, clamp(ivec2(fp), ivec2(0), ivec2(uFull) - 1), 0).a;
    vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec3 dir = normalize(v.xyz / v.w);
    float len = d0 > 0.0 ? d0 / max(-dir.z, 1e-3) : 400.0;
    vec3 o = (uViewInv * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 d = normalize((uViewInv * vec4(dir, 0.0)).xyz);
    glow += beamsAlong(o, d, len);
  }
  oGlow = vec4(glow, 1.0);
}
`;

/** The finish: the background's line, occlusion, the floor's reflection, the air, the shafts, the glows. */
const FINISH_FRAG = `
precision highp float;
in vec2 vUv;
in vec3 vRay;
uniform sampler2D tCol;
uniform sampler2D tInfo;
uniform sampler2D tAir;
uniform sampler2D tRefl;
uniform sampler2D tMat;
uniform vec2 uSize;
uniform vec3 uHaze;
uniform float uHazeDist;
uniform vec3 uSunColor;
uniform vec3 uShade;
uniform float uShafts;
uniform float uLine;
uniform float uReflect;
uniform sampler2D tGlow;
uniform int uDebug;
uniform float uKnee;
uniform vec2 uBurn;
uniform float uMirrorFade;
out vec4 oColor;
${NOISE}
vec3 normalOf(vec4 i) {
  vec2 xy = i.xy * 2.0 - 1.0;
  return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
}
vec4 matOf(float id) {
  return texelFetch(tMat, ivec2(int(id + 0.5), 0), 0);
}
float edgeTo(ivec2 q, ivec2 size, vec4 i0, float d0, vec3 n0, vec4 m0) {
  vec4 i1 = texelFetch(tInfo, clamp(q, ivec2(0), size - 1), 0);
  float d1 = i1.a > 0.0 ? i1.a : 200.0;
  // most pixels meet their own piece: the other piece's weight is fetched only at a seam
  float w1 = m0.r;
  float seam = 0.0;
  if (abs(i1.b - i0.b) > 0.5) {
    w1 = matOf(i1.b).r;
    seam = 0.6 * min(m0.r, w1);
  }
  // (within one piece that asks for its outline only, no crease, and no line at its own small steps either, which
  // along a long sweep come and go as the step nears the threshold: only where it passes in front of itself)
  float creases = abs(i1.b - i0.b) > 0.5 ? 1.0 : 1.0 - m0.a;
  float st = abs(d1 - d0) / max(min(d0, d1), 0.1);
  float e = smoothstep(mix(0.05, 0.3, 1.0 - creases), mix(0.14, 0.6, 1.0 - creases), st) * (d0 <= d1 ? m0.r : w1);
  vec2 xy = i1.xy * 2.0 - 1.0;
  float crease = dot(n0.xy, xy) + n0.z * sqrt(max(0.0, 1.0 - dot(xy, xy)));
  e = max(e, smoothstep(0.55, 0.25, crease) * 0.75 * max(m0.r, w1) * creases);
  return max(e, seam);
}
vec3 colAt(ivec2 q, ivec2 size) {
  return texelFetch(tCol, clamp(q, ivec2(0), size - 1), 0).rgb;
}
/**
 * Edges smoothed before the line is drawn over them (FXAA): the four diagonal neighbours give the edge's
 * direction, and two or four filtered reads along it blend the stair away. Most pixels sit on a plain surface
 * and leave at once.
 */
vec3 smoothed(ivec2 p, ivec2 size, vec3 cM) {
  float lM = luma(cM);
  float lNW = luma(colAt(p + ivec2(-1, 1), size));
  float lNE = luma(colAt(p + ivec2(1, 1), size));
  float lSW = luma(colAt(p + ivec2(-1, -1), size));
  float lSE = luma(colAt(p + ivec2(1, -1), size));
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.05, lMax * 0.12)) {
    return cM;
  }
  vec2 px = 1.0 / uSize;
  vec2 uv = (vec2(p) + 0.5) * px;
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), vec2(-8.0), vec2(8.0)) * px;
  vec3 a = 0.5 * (texture(tCol, uv - dir / 6.0).rgb + texture(tCol, uv + dir / 6.0).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture(tCol, uv - dir * 0.5).rgb + texture(tCol, uv + dir * 0.5).rgb);
  float lB = luma(b);
  return (lB < lMin || lB > lMax) ? a : b;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 size = ivec2(uSize);
  vec4 c0 = texelFetch(tCol, p, 0);
  vec3 c = smoothed(p, size, c0.rgb);
  vec4 i0 = texelFetch(tInfo, p, 0);
  float d0 = i0.a > 0.0 ? i0.a : 200.0;
  vec3 n0 = normalOf(i0);
  vec4 m0 = matOf(i0.b);
  // THE LINE: at a step in depth, a sharp crease, or the meeting of two pieces, in the nearer piece's weight.
  // Two neighbours (right, above) find every edge once; the line is a pixel wide, on one side or the other.
  float edge = max(edgeTo(p + ivec2(int(uLine), 0), size, i0, d0, n0, m0), edgeTo(p + ivec2(0, int(uLine)), size, i0, d0, n0, m0));
  // it thins away into the distance
  edge *= mix(1.0, 0.25, smoothstep(5.0, 28.0, d0));
  if (uDebug == 5) {
    oColor = vec4(vec3(1.0 - edge), 1.0);
    return;
  }
  // a darker, slightly cooler shade of the surface's own colour, never black
  vec3 ink = c * vec3(0.66, 0.64, 0.69);
  c = mix(c, ink, clamp(edge, 0.0, 1.0) * 0.8);
  // occlusion in corners and under ledges, cooler where the key does not reach
  vec4 air = texture(tAir, vUv);
  // (squared: a corner closes in darkly, an open wall stays clean)
  // The dark is a glaze of the surface's own colour leaning to the shade's, not a grey: a cream corner goes a
  // deeper warm stone, not lilac dirt.
  float ao = mix(1.0, air.a * air.a, m0.b);
  vec3 own = c / max(max(c.r, max(c.g, c.b)), 1e-3);
  vec3 glaze = mix(uShade, own, 0.6) * 0.78;
  c *= mix(vec3(1.0), glaze, (1.0 - ao) * (1.0 - 0.55 * c0.a));
  // the polished floor: the room reflected, softly, strongest at a grazing look
  if (m0.g > 0.0) {
    vec4 r = texture(tRefl, vUv);
    vec3 v = normalize(vRay);
    float graze = pow(1.0 - abs(dot(n0, v)), 2.0);
    // alpha is the reflected thing's height plus one; below one, partly or wholly nothing
    float k = m0.g * uReflect * mix(0.35, 1.0, graze) * exp(-max(r.a - 1.0, 0.0) / uMirrorFade) * smoothstep(0.3, 1.0, r.a);
    c = mix(c, r.rgb, clamp(k, 0.0, 0.85));
  }
  // the room's air between the lens and the surface
  float haze = 1.0 - exp(-d0 / uHazeDist);
  c = mix(c, uHaze, haze);
  if (uDebug == 1) {
    oColor = vec4(air.rgb / 8.0, 1.0);
    return;
  }
  if (uDebug == 2) {
    oColor = vec4(vec3(d0 / 30.0), 1.0);
    return;
  }
  if (uDebug == 3) {
    oColor = vec4(vec3(air.a), 1.0);
    return;
  }
  if (uDebug == 4) {
    oColor = vec4(texture(tRefl, vUv).rgb, 1.0);
    return;
  }
  // the shafts of light, a soft knee so they glow and never fog; the lit air takes the colour of what it lies over
  // (over the carpet a warm scarlet glow, not a white veil that turns it pink)
  vec3 sh = uSunColor * air.rgb * uShafts;
  c += sh * mix(vec3(1.0), c / max(luma(c), 1e-3), 0.6) / (1.0 + luma(sh) * 1.5);
  // glow round lamps and flames (worked out at a quarter of the size with the air)
  c += texture(tGlow, vUv).rgb;
  // a soft shoulder so the brightest things never clip flat: rolled off by value, so a lit cream stays cream
  // instead of bleaching toward white channel by channel
  float lum = luma(c);
  float rolled = lum > uKnee ? uKnee + (lum - uKnee) / (1.0 + (lum - uKnee) * 2.2) : lum;
  c *= rolled / max(lum, 1e-4);
  // and whatever still runs past the top is scaled by its largest channel, keeping its hue, then let go toward a
  // warm white as it burns (a flame orange with a white heart; never a channel clipped alone, which turns it lime)
  float mx = max(c.r, max(c.g, c.b));
  if (mx > 0.95) {
    c = mix(c / mx * 0.95, vec3(0.98, 0.96, 0.9), smoothstep(uBurn.x, uBurn.y, mx));
  }
  oColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

/** The lens: blur by distance from the focus, at a quarter of the size. */
const BLUR_FRAG = `
precision highp float;
in vec2 vUv;
uniform sampler2D tSharp;
uniform sampler2D tInfo;
uniform vec2 uFull;
uniform float uFocus;
uniform float uBlur;
out vec4 oBlur;
${NOISE}
float cocAt(vec2 uv) {
  ivec2 p = clamp(ivec2(uv * uFull), ivec2(0), ivec2(uFull) - 1);
  float d = texelFetch(tInfo, p, 0).a;
  d = d > 0.0 ? d : 200.0;
  return uBlur * clamp(abs(1.0 - uFocus / d), 0.0, 1.0);
}
void main() {
  float coc = cocAt(vUv);
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  const int K = 12;
  // one fixed spiral, at least as wide as the four by four pixels this texel stands for: a smooth blur, never grain
  float reach = max(coc, 2.6);
  for (int k = 0; k < K; k++) {
    float fk = float(k) + 0.5;
    float r = sqrt(fk / float(K));
    float a = 0.4 + fk * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * r * reach / uFull;
    vec2 uv = vUv + o;
    // a nearer, sharper pixel does not spill onto a blurred one behind it
    float w = smoothstep(0.0, 1.0, cocAt(uv) / max(coc, 0.5) + 0.25);
    sum += texture(tSharp, uv).rgb * w;
    wsum += w;
  }
  oBlur = vec4(sum / max(wsum, 1e-4), coc);
}
`;

const COMPOSE_FRAG = `
precision highp float;
in vec2 vUv;
uniform sampler2D tSharp;
uniform sampler2D tBlur;
uniform sampler2D tInfo;
uniform vec2 uFull;
uniform float uFocus;
uniform float uBlur;
out vec4 oColor;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 sharp = texelFetch(tSharp, p, 0).rgb;
  float d = texelFetch(tInfo, p, 0).a;
  d = d > 0.0 ? d : 200.0;
  float coc = uBlur * clamp(abs(1.0 - uFocus / d), 0.0, 1.0);
  vec3 blur = texture(tBlur, vUv).rgb;
  oColor = vec4(mix(sharp, blur, smoothstep(0.4, 2.0, coc)), 1.0);
}
`;

type Gl = {
  renderer: WebGLRenderer;
  canvas: HTMLCanvasElement;
  shadow: WebGLRenderTarget;
  trans: WebGLRenderTarget;
  shadowCam: OrthographicCamera;
  gbuf: WebGLRenderTarget;
  refl: WebGLRenderTarget;
  air: WebGLRenderTarget;
  airSoft: WebGLRenderTarget;
  sharp: WebGLRenderTarget;
  blur: WebGLRenderTarget;
  depthMat: RawShaderMaterial;
  airMat: RawShaderMaterial;
  airSoftMat: RawShaderMaterial;
  finishMat: RawShaderMaterial;
  blurMat: RawShaderMaterial;
  composeMat: RawShaderMaterial;
  quad: Mesh;
  quadCam: Camera;
  mirrorCam: PerspectiveCamera;
};

let gl: Gl | null = null;

const quadPass = (fragmentShader: string, vertexOrUniforms: string | Record<string, { value: unknown }>, maybeUniforms?: Record<string, { value: unknown }>) => {
  const vertexShader = typeof vertexOrUniforms === "string" ? vertexOrUniforms : QUAD_VERT;
  const uniforms = typeof vertexOrUniforms === "string" ? (maybeUniforms ?? {}) : vertexOrUniforms;
  return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false });
};

/** The material table the finish reads by piece: line weight, reflection, occlusion. */
const MAT_DATA = new Float32Array(MAX_IDS * 4);
const MAT_TEX = new DataTexture(MAT_DATA, MAX_IDS, 1, RGBAFormat, FloatType);
MAT_TEX.minFilter = NearestFilter;
MAT_TEX.magFilter = NearestFilter;
MAT_TEX.needsUpdate = true;

const setup = (): Gl => {
  if (gl) {
    return gl;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 4;
  // not premultiplied: a clear colour keeps its colour whatever its alpha (the floor's mirror is cleared to the haze, alpha 0)
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  // nearest first, whatever the material, so the depth test spares the far walls' painting
  type Item = { groupOrder: number; renderOrder: number; z: number; id: number };
  renderer.setOpaqueSort((a: Item, b: Item) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);
  // the key's depth is read through compare taps, each blending four texels, so a cast edge is soft and never stepped
  const depth = new DepthTexture(SHADOW_SIZE, SHADOW_SIZE);
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = LinearFilter;
  depth.magFilter = LinearFilter;
  const shadow = new WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, {
    depthTexture: depth,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
  const trans = new WebGLRenderTarget(TRANS_SIZE, TRANS_SIZE, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true });
  const gbuf = new WebGLRenderTarget(4, 4, { count: 2, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: true });
  // the colour is read filtered where edges are smoothed (everything else fetches whole texels)
  const colTex = gbuf.textures[0];
  if (colTex) {
    colTex.minFilter = LinearFilter;
    colTex.magFilter = LinearFilter;
  }
  const refl = new WebGLRenderTarget(4, 4, { count: 2, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true });
  const air = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const airSoft = new WebGLRenderTarget(4, 4, { count: 2, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const sharp = new WebGLRenderTarget(4, 4, { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const blur = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const depthMat = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: DoubleSide });
  const airMat = quadPass(AIR_FRAG, {
    tInfo: { value: gbuf.textures[1] },
    tShadow: { value: shadow.depthTexture },
    tTrans: { value: trans.texture },
    uProj: { value: new Matrix4() },
    uProjInv: { value: new Matrix4() },
    uViewInv: { value: new Matrix4() },
    uShadowVP: { value: new Matrix4() },
    uSun: { value: new Vector3() },
    uFar: { value: 60 },
    uSeed: { value: 0 },
    uFull: { value: new Vector2() },
    uTop: { value: 13 },
    uAoRadius: { value: 0.85 },
    uMarch: { value: 1 },
  });
  const airSoftMat = quadPass(AIR_SOFT_FRAG, {
    tAir: { value: air.texture },
    tInfo: { value: gbuf.textures[1] },
    uStep: { value: new Vector2() },
    uFull: { value: new Vector2() },
    uGlowAt: { value: Array.from({ length: MAXG }, () => new Vector4()) },
    uGlowCol: { value: Array.from({ length: MAXG }, () => new Vector4()) },
    uGlows: { value: 0 },
    uBeamPos: { value: Array.from({ length: 4 }, () => new Vector4()) },
    uBeamDir: { value: Array.from({ length: 4 }, () => new Vector4()) },
    uBeamCol: { value: Array.from({ length: 4 }, () => new Vector4()) },
    uBeams: { value: 0 },
    uProjInv: { value: new Matrix4() },
    uViewInv: { value: new Matrix4() },
  });
  const finishMat = quadPass(FINISH_FRAG, FINISH_VERT, {
    tCol: { value: gbuf.textures[0] },
    tInfo: { value: gbuf.textures[1] },
    tAir: { value: airSoft.textures[0] },
    tGlow: { value: airSoft.textures[1] },
    tRefl: { value: refl.textures[0] },
    tMat: { value: MAT_TEX },
    uSize: { value: new Vector2() },
    uHaze: { value: new Vector3() },
    uHazeDist: { value: 80 },
    uSunColor: { value: new Vector3() },
    uShade: { value: new Vector3() },
    uShafts: { value: 0.03 },
    uLine: { value: 1 },
    uReflect: { value: 1 },
    uProjInv: { value: new Matrix4() },
    uDebug: { value: 0 },
    uKnee: { value: 0.8 },
    uBurn: { value: new Vector2(0.95, 1.6) },
    uMirrorFade: { value: 3.5 },
  });
  const blurMat = quadPass(BLUR_FRAG, {
    tSharp: { value: sharp.texture },
    tInfo: { value: gbuf.textures[1] },
    uFull: { value: new Vector2() },
    uFocus: { value: 3 },
    uBlur: { value: 0 },
  });
  const composeMat = quadPass(COMPOSE_FRAG, {
    tSharp: { value: sharp.texture },
    tBlur: { value: blur.texture },
    tInfo: { value: gbuf.textures[1] },
    uFull: { value: new Vector2() },
    uFocus: { value: 3 },
    uBlur: { value: 0 },
  });
  const tri = new BufferGeometry();
  tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new Mesh(tri, finishMat);
  quad.frustumCulled = false;
  const mirrorCam = new PerspectiveCamera();
  mirrorCam.matrixAutoUpdate = false;
  mirrorCam.matrixWorldAutoUpdate = false;
  gl = {
    renderer,
    canvas,
    shadow,
    trans,
    shadowCam: new OrthographicCamera(-1, 1, 1, -1, 0.5, 120),
    gbuf,
    refl,
    air,
    airSoft,
    sharp,
    blur,
    depthMat,
    airMat,
    airSoftMat,
    finishMat,
    blurMat,
    composeMat,
    quad,
    quadCam: new Camera(),
    mirrorCam,
  };
  return gl;
};

/**
 * A tiling noise, read instead of computed: r and g a broad drift on two
 * scales, b and a a fine waver. Made once, from a fixed seed.
 */
const NOISE_SIZE = 256;
const noiseTexture = (): DataTexture => {
  const n = NOISE_SIZE;
  let seed = 12_345;
  const rnd = () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  const grid = (cells: number) => {
    const g = new Float32Array(cells * cells);
    for (let i = 0; i < g.length; i++) {
      g[i] = rnd();
    }
    return g;
  };
  const sample = (g: Float32Array, cells: number, x: number, y: number) => {
    const fx = (x / n) * cells;
    const fy = (y / n) * cells;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const at = (i: number, j: number) => g[((j % cells) * cells + (i % cells)) % g.length] ?? 0;
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
  const octaves = (cells: number[]) => {
    const gs = cells.map((c) => grid(c));
    return (x: number, y: number) => {
      let s = 0;
      let w = 0;
      let a = 1;
      for (const [k, c] of cells.entries()) {
        s += a * sample(gs[k] ?? new Float32Array(1), c, x, y);
        w += a;
        a *= 0.5;
      }
      return s / w;
    };
  };
  const broad = octaves([4, 8, 16]);
  const broad2 = octaves([6, 12, 24]);
  const fineA = octaves([32, 64]);
  const fineB = octaves([32, 64]);
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      // stretch each octave sum back toward the full range
      const st = (v: number) => Math.round(Math.min(1, Math.max(0, (v - 0.5) * 1.7 + 0.5)) * 255);
      data[i] = st(broad(x, y));
      data[i + 1] = st(broad2(x, y));
      data[i + 2] = st(fineA(x, y));
      data[i + 3] = st(fineB(x, y));
    }
  }
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
};

/** Shared uniforms of every painted surface: the light, and the key's depth and glass. */
const SHARED = {
  tShadow: { value: null as Texture | null },
  tTrans: { value: null as Texture | null },
  tNoise: { value: noiseTexture() as Texture },
  uShadowVP: { value: new Matrix4() },
  uSun: { value: new Vector3(1, 1, 0).normalize() },
  uSunColor: { value: new Vector3(1, 0.95, 0.85) },
  uShade: { value: new Vector3(0.6, 0.6, 0.75) },
  uSky: { value: new Vector3(1, 1, 1) },
  uBounce: { value: new Vector3(1, 1, 1) },
  uSunK: { value: 0.6 },
  uAmbK: { value: 1 },
  uTexel: { value: 1 / SHADOW_SIZE },
  uRise: { value: new Vector4(0, 1, 0, 0) },
  uShadeSat: { value: 0 },
  uWallBounce: { value: new Vector4(0, 0, 0, 1) },
  tFill: { value: null as Texture | null },
  uFillMin: { value: new Vector3() },
  uFillSize: { value: new Vector3(1, 1, 1) },
  uPass: { value: 0 },
  /** the floor's mirror, painted first when a surface reads it (custom with mirror: true) */
  tMirror: { value: null as Texture | null },
  /** the frame's size, and 1 when the mirror is there to read */
  uFrame: { value: new Vector3(1, 1, 0) },
};

/** The light every painted surface shares (the very uniforms toon's passes update): for a custom shader's own uniforms that must follow the pass. */
export const SHARED_LIGHT = SHARED;

let nextId = 1;
const MATS = new Map<string, RawShaderMaterial>();

const v2 = (a: [number, number]) => new Vector2(a[0], a[1]);

/**
 * A painted surface's material, of a library kind, in its local colour. The
 * same paint twice is the same material (one texture, one piece number).
 */
export const paint = (p: Paint): RawShaderMaterial => {
  const def = KINDS[p.kind];
  // spike B marked a fluted column with a near-black second colour
  const legacyFlute = p.kind === "marble" && p.albedo2 === "#010000";
  const a2 = legacyFlute ? (def.albedo2 ?? p.albedo) : (p.albedo2 ?? def.albedo2 ?? p.albedo);
  const seed = p.seed ?? 1;
  const own = p.texture ?? p.picture ?? p.through;
  const key = own ? null : JSON.stringify({ ...p, albedo2: a2 });
  if (key) {
    const had = MATS.get(key);
    if (had) {
      return had;
    }
  }
  let tex: Texture | null = own ?? null;
  const painter = def.painter;
  let map = p.map ?? def.map;
  if (!tex && painter && map !== "none") {
    tex = texture(`${p.kind}|${p.albedo}|${a2}|${seed}`, timed(() => painter(p.albedo, a2, seed)));
  }
  if (!tex) {
    map = "none";
  }
  const scale = p.scale ?? def.scale;
  const block = def.block && map === "world" ? new Vector3(scale[0] / def.block[0], scale[1] / def.block[1], p.kind === "stone" || p.kind === "floor" ? 0 : 0.5) : new Vector3(0, 0, 0);
  const reflect = p.reflect ?? def.reflect;
  const id = pieceOf(p.line ?? def.line, reflect, p.ao ?? def.ao);
  const m = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: PAINT_VERT,
    fragmentShader: PAINT_FRAG,
    side: DoubleSide,
    defines: p.alphaTest ? { ALPHA_TEST: 1 } : {},
    uniforms: {
      ...SHARED,
      uAlbedo: { value: hex(p.albedo) },
      uAlbedo2: { value: hex(a2) },
      uKind: { value: p.kind === "carpet" && map === "none" ? SHADER.plain : def.shader },
      tTex: { value: tex },
      tThru: { value: p.through ?? tex },
      uMap: { value: map === "world" ? 1 : map === "uv" ? 2 : 0 },
      uScale: { value: v2(scale) },
      uRot: { value: p.rot ?? (p.kind === "floor" ? Math.PI / 4 : 0) },
      uBlock: { value: block },
      uResp: { value: new Vector4(p.gloss ?? def.gloss, p.spec ?? def.spec, p.sheen ?? def.sheen, p.drift ?? def.drift) },
      uGrime: { value: p.grime ?? def.grime },
      uFlute: { value: p.flute ?? (legacyFlute ? 16 : 0) },
      uGlow: { value: p.glow ?? def.glow },
      uId: { value: id },
      uGrain: { value: grainOf(key ?? `${p.kind}|${p.albedo}|${a2}|${seed}`) },
      cameraPos: { value: new Vector3() },
    },
  });
  m.userData.toonMirror = reflect > 0;
  if (key) {
    MATS.set(key, m);
  }
  return m;
};

/**
 * A surface's own number for scattering its brushwork (which block is a little warmer, which stroke stands out), from
 * what it is: the same surface gets the same number whatever was built before it. Not the piece number, which counts
 * up across every set loaded, so a set painted after another would come out a little different.
 */
export const grainOf = (name: string): number => {
  let h = 7;
  for (const ch of name) {
    h = (h * 31 + (ch.codePointAt(0) ?? 0)) % 9973;
  }
  return h % 997;
};

/**
 * A piece number in the finish's table: how strong the set's line is on its edges (0 none, 1 full), how much of the
 * floor's mirror the finish lays over it (toon's polished floors), how much it darkens in corners (0 none, 1 full),
 * and whether the line follows its own creases (1) or only its outline against other things (0: a moulding swept
 * far off, whose steps under a pixel would print as dashes).
 * Every painted surface needs one: the line finds where one piece meets another by it.
 */
export const pieceOf = (line: number, reflect = 0, ao = 1, crease = 1): number => {
  const id = nextId;
  nextId = (nextId % (MAX_IDS - 1)) + 1;
  MAT_DATA[id * 4] = line;
  MAT_DATA[id * 4 + 1] = reflect;
  MAT_DATA[id * 4 + 2] = ao;
  // stored as its complement, so the table's zero (a piece never given one) is "creases drawn"
  MAT_DATA[id * 4 + 3] = 1 - crease;
  MAT_TEX.needsUpdate = true;
  return id;
};

/** A surface a set paints with its own shader, through every pass of toon's (see `custom`). */
export type Custom = {
  /**
   * The fragment stage, after SURFACE_HEAD (which it must not repeat): its own uniforms, functions and main().
   * main() sets "viewZ = toonDepth();" first, lights the surface with what the head gives (sunAt, glassAt, fillAt,
   * mirrorAt and the light's uniforms) and ends in "toonOut(colour, lit, normal);".
   */
  fragment: string;
  /**
   * Its own vertex stage (default toon's): it must write vW (world place), vN (world normal), vUv and vS
   * (uShadowVP times the world place), and keep "invariant gl_Position" with the same arithmetic as toon's
   * (modelMatrix, then viewMatrix, then projectionMatrix), so the depth laid first is met exactly.
   */
  vertex?: string;
  uniforms?: Record<string, { value: unknown }>;
  /** the finish's table for this piece (pieceOf) */
  line?: number;
  ao?: number;
  /** its line along its own creases too (1, the default), or only its outline (0) */
  crease?: number;
  /** its own number for scattering brushwork, uGrain in the head (grainOf; default 0) */
  grain?: number;
  /** it reads the floor's mirror (mirrorAt): the set's mirror is painted first, at a quarter of the size */
  mirror?: boolean;
  /** which faces are drawn (default both) */
  side?: Side;
  transparent?: boolean;
  /** it discards where its picture is clear (a sign's letters, a decal): kept out of the depth laid first */
  cutout?: boolean;
};

/**
 * A custom surface's material: toon's vertex stage (or its own), SURFACE_HEAD before its fragment stage, the set's
 * light shared with every toon surface, and a piece number in the finish's table. Put its mesh in LAYER.solid
 * (casts), LAYER.nocast (casts nothing: lamps, signs, the sky) or LAYER.mirror; it never tints the key, so it does
 * not belong in LAYER.glass.
 */
export const custom = (c: Custom): RawShaderMaterial => {
  const m = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: c.vertex ?? PAINT_VERT,
    fragmentShader: `${SURFACE_HEAD}\n${c.fragment}`,
    side: c.side ?? DoubleSide,
    transparent: c.transparent ?? false,
    uniforms: {
      ...SHARED,
      ...c.uniforms,
      uId: { value: pieceOf(c.line ?? 1, 0, c.ao ?? 1, c.crease ?? 1) },
      uGrain: { value: c.grain ?? 0 },
      cameraPos: { value: new Vector3() },
    },
  });
  m.userData.toonMirror = Boolean(c.mirror);
  m.userData.toonCut = Boolean(c.cutout);
  return m;
};

/** A picture painted with the 2D context (a banner's crest), for a `picture` surface. */
export const picture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): Texture => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    const t0 = performance.now();
    draw(ctx);
    PAINTED.ms += performance.now() - t0;
    PAINTED.count += 1;
  }
  const t = new CanvasTexture(c);
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = false;
  t.flipY = true;
  return t;
};

/**
 * Layers: 0 painted and casts, 1 glass (painted, tints the key), 2 casts only (stand-ins for figures), 3 the mirror
 * floor (painted, casts nothing, not seen in the floor's mirror), 4 painted and casts nothing (lamps, signs, a sky).
 */
export const LAYER = { solid: 0, glass: 1, caster: 2, mirror: 3, nocast: 4 } as const;

const v3 = (a: [number, number, number]) => new Vector3(...a);

export type Timing = { shadow: number; paint: number; air: number; finish: number; read: number; reflect?: number; dof?: number };

const now = () => performance.now();

/** Render the key's depth and the colour of the glass it passes: only when the set or a stand-in moves. */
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
  SHARED.uShadowVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  SHARED.tShadow.value = g.shadow.depthTexture;
  SHARED.tTrans.value = g.trans.texture;
  SHARED.uSun.value.copy(sun);
  const t0 = now();
  cam.layers.set(LAYER.solid);
  cam.layers.enable(LAYER.caster);
  g.renderer.setRenderTarget(g.shadow);
  g.renderer.setClearColor(0x000000, 1);
  g.renderer.clear(true, true, false);
  const was = scene.overrideMaterial;
  scene.overrideMaterial = g.depthMat;
  g.renderer.render(scene, cam);
  scene.overrideMaterial = was;
  // the glass the key passes: its colour, and how far along the key it is
  cam.layers.set(LAYER.glass);
  SHARED.uPass.value = 1;
  // the glass is drawn into the very buffer the painted surfaces read it from: unbind it meanwhile
  SHARED.tTrans.value = null;
  g.renderer.setRenderTarget(g.trans);
  g.renderer.setClearColor(0xffffff, 1);
  g.renderer.clear(true, true, false);
  g.renderer.render(scene, cam);
  SHARED.uPass.value = 0;
  SHARED.tTrans.value = g.trans.texture;
  g.renderer.setRenderTarget(null);
  g.renderer.readRenderTargetPixels(g.shadow, 0, 0, 1, 1, new Uint8Array(4));
  return now() - t0;
};

/**
 * The last frame's distance from the lens, read back: metres along the lens's axis for each pixel of the size the
 * frame was painted at (top row first), 0 where nothing was drawn. A read waits for the GPU: a few tens of ms.
 */
export const readDepth = (): { width: number; height: number; data: Float32Array } => {
  const g = setup();
  const { width, height } = g.gbuf;
  const raw = new Uint16Array(width * height * 4);
  g.renderer.readRenderTargetPixels(g.gbuf, 0, 0, width, height, raw, undefined, 1);
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const src = (height - 1 - y) * width;
    for (let x = 0; x < width; x += 1) {
      data[y * width + x] = DataUtils.fromHalfFloat(raw[(src + x) * 4 + 3] ?? 0);
    }
  }
  return { width, height, data };
};

/** Show a buffer instead of the picture: 1 the shafts, 2 the depth, 3 occlusion, 4 the floor's mirror, 5 the line. */
export const debugView = (which: number) => {
  const g = setup();
  if (g.finishMat.uniforms.uDebug) {
    g.finishMat.uniforms.uDebug.value = which;
  }
};

let lensDefault: SetOpts = {};

/** The defocus renderSet uses when it is not given one. */
export const setLens = (opts: SetOpts) => {
  lensDefault = { ...opts };
};

type Fill = { key: string; irr: Data3DTexture; min: Vector3; size: Vector3; ms: number };
let fillCache: Fill | null = null;
const FILL_CELL = 0.4;
const FILL_MAX = 40;
/** a soft light falls on a surface from every side at once, on average: half the turn toward it */
const FILL_FACING = 0.65;

/** A smooth 3D value noise from a fixed seed, 0..1, for the drift laid into the grid. */
const noise3 = (x: number, y: number, z: number) => {
  const h = (i: number, j: number, k: number) => {
    const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43_758.545_3;
    return v - Math.floor(v);
  };
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const fx = s(x - xi);
  const fy = s(y - yi);
  const fz = s(z - zi);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const plane = (k: number) => lerp(lerp(h(xi, yi, k), h(xi + 1, yi, k), fx), lerp(h(xi, yi + 1, k), h(xi + 1, yi + 1, k), fx), fy);
  return lerp(plane(zi), plane(zi + 1), fz);
};

/**
 * The soft lights summed ahead into a grid over the set (the box the key
 * covers; a cell about 0.4 to 0.6 m): a surface then reads one texel instead
 * of adding up every lamp. Its fourth channel is the broad drift of the paint
 * (value and warmth pooling across a big surface), so that costs nothing more.
 * Made again only when the lights or the box change.
 */
const fillOf = (points: PointLight[], centre: [number, number, number], halfSize: number): Fill => {
  const pts = points.slice(0, MAXP);
  const key = JSON.stringify({ pts, centre, halfSize });
  if (fillCache?.key === key) {
    return fillCache;
  }
  const t0 = now();
  const lo = new Vector3(centre[0] - halfSize, Math.max(centre[1] - halfSize, -2), centre[2] - halfSize);
  const hi = new Vector3(centre[0] + halfSize, centre[1] + halfSize, centre[2] + halfSize);
  const size = hi.clone().sub(lo);
  const nx = Math.min(FILL_MAX, Math.max(2, Math.ceil(size.x / FILL_CELL)));
  const ny = Math.min(FILL_MAX, Math.max(2, Math.ceil(size.y / FILL_CELL)));
  const nz = Math.min(FILL_MAX, Math.max(2, Math.ceil(size.z / FILL_CELL)));
  const irr = new Uint8Array(nx * ny * nz * 4);
  // eight bits a channel over 0 to FILL_RANGE (a step of 0.006, smooth once filtered): the read is the most
  // frequent in the paint, and a byte texel filters fastest
  const half = (v: number) => Math.round(Math.min(1, Math.max(0, v / FILL_RANGE)) * 255);
  const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let k = 0; k < nz; k++) {
    const z = lo.z + ((k + 0.5) / nz) * size.z;
    for (let j = 0; j < ny; j++) {
      const y = lo.y + ((j + 0.5) / ny) * size.y;
      for (let i = 0; i < nx; i++) {
        const x = lo.x + ((i + 0.5) / nx) * size.x;
        let r = 0;
        let g = 0;
        let b = 0;
        for (const p of pts) {
          const ex = p.pos[0] - x;
          const ey = p.pos[1] - y;
          const ez = p.pos[2] - z;
          const f = Math.max(0, 1 - Math.sqrt(ex * ex + ey * ey + ez * ez) / p.radius);
          r += p.color[0] * f * f;
          g += p.color[1] * f * f;
          b += p.color[2] * f * f;
        }
        // the drift: pools a few metres across, with a smaller ripple in them
        const drift = noise3(x / 5.5, y / 5.5, z / 5.5) * 0.68 + noise3(x / 2.1 + 7.3, y / 2.1, z / 2.1) * 0.32;
        const o = ((k * ny + j) * nx + i) * 4;
        irr[o] = half(r * FILL_FACING);
        irr[o + 1] = half(g * FILL_FACING);
        irr[o + 2] = half(b * FILL_FACING);
        irr[o + 3] = byte((drift - 0.5) * 1.6 + 0.5);
      }
    }
  }
  const t = new Data3DTexture(irr, nx, ny, nz);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  fillCache?.irr.dispose();
  fillCache = { key, irr: t, min: lo, size, ms: now() - t0 };
  return fillCache;
};

const setLight = (light: Lighting) => {
  SHARED.uSun.value.copy(v3(light.sun).normalize());
  SHARED.uSunColor.value.copy(v3(light.sunColor));
  // the shade keeps its value and only some of its hue
  const shade = v3(light.shade);
  const sl = shade.x * 0.2126 + shade.y * 0.7152 + shade.z * 0.0722;
  const chroma = light.shadeChroma ?? 0.55;
  SHARED.uShade.value.set(sl + (shade.x - sl) * chroma, sl + (shade.y - sl) * chroma, sl + (shade.z - sl) * chroma);
  SHARED.uSky.value.copy(v3(light.sky));
  SHARED.uBounce.value.copy(v3(light.bounce));
  SHARED.uSunK.value = light.sunStrength ?? 0.6;
  SHARED.uAmbK.value = light.ambient ?? 1;
  SHARED.uShadeSat.value = light.shadeSat ?? 0;
  const wb = light.wallBounce;
  SHARED.uWallBounce.value.set(wb?.color[0] ?? 0, wb?.color[1] ?? 0, wb?.color[2] ?? 0, Math.max(0.01, wb?.height ?? 1));
  const rise = light.rise ?? { from: 0, to: 1, amount: 0 };
  SHARED.uRise.value.set(rise.from, rise.to, rise.amount, 0);
  if (!light.noFill) {
    const fill = fillOf(light.points ?? [], light.centre, light.half);
    SHARED.tFill.value = fill.irr;
    SHARED.uFillMin.value.copy(fill.min);
    SHARED.uFillSize.value.copy(fill.size);
  }
};

/** Upload every texture and compile every shader ahead, so the first frame's cost is reported apart. */
export const prepareSet = (scene: Scene, camera: PerspectiveCamera, light: Lighting) => {
  const g = setup();
  setLight(light);
  const t0 = now();
  scene.traverse((o) => {
    const m = (o as Mesh).material as RawShaderMaterial | undefined;
    const t = m?.uniforms?.tTex?.value as Texture | null | undefined;
    if (t) {
      g.renderer.initTexture(t);
    }
  });
  const upload = now() - t0;
  const t1 = now();
  camera.layers.set(LAYER.solid);
  camera.layers.enable(LAYER.glass);
  camera.layers.enable(LAYER.mirror);
  camera.layers.enable(LAYER.nocast);
  g.renderer.compile(scene, camera);
  for (const m of [g.airMat, g.airSoftMat, g.finishMat, g.blurMat, g.composeMat]) {
    g.quad.material = m;
    g.renderer.compile(g.quad, g.quadCam);
  }
  return { upload, compile: now() - t1, painted: PAINTED.ms, textures: PAINTED.count, fills: fillCache?.ms ?? 0 };
};

/** Above this height (m) a thing is left out of the floor's reflection, whose strength falls as exp(−height / 3.5). */
const MIRROR_TOP = 7.5;
const LOWEST = new WeakMap<Mesh, number>();
const lowestOf = (m: Mesh) => {
  const had = LOWEST.get(m);
  if (had !== undefined) {
    return had;
  }
  m.updateWorldMatrix(true, false);
  const g = m.geometry;
  if (!g.boundingBox) {
    g.computeBoundingBox();
  }
  const box = (g.boundingBox ?? new Box3()).clone().applyMatrix4(m.matrixWorld);
  LOWEST.set(m, box.min.y);
  return box.min.y;
};

/**
 * A small piece dense with triangles (a carved arm, a curtain's folds) hides little behind it but costs the
 * depth pass as much as a wall: it is left out of the depth pass and painted with an ordinary depth test.
 */
const DENSE = new WeakMap<Mesh, boolean>();
const denseOf = (m: Mesh) => {
  const had = DENSE.get(m);
  if (had !== undefined) {
    return had;
  }
  const g = m.geometry;
  if (!g.boundingSphere) {
    g.computeBoundingSphere();
  }
  const tris = g.index ? g.index.count / 3 : (g.getAttribute("position")?.count ?? 0) / 3;
  const r = g.boundingSphere?.radius ?? 0;
  const dense = tris > 600 && r < 5;
  DENSE.set(m, dense);
  return dense;
};

/** Glows round points that ask for one, as the lens sees them: frame pixels, radius, depth. */
const glowsOf = (light: Lighting, camera: PerspectiveCamera, W: number, H: number) => {
  const out: { at: Vector4; col: Vector4 }[] = [];
  for (const p of light.points ?? []) {
    if (!p.glow || out.length >= MAXG) {
      continue;
    }
    const w = v3(p.pos);
    const view = w.clone().applyMatrix4(camera.matrixWorldInverse);
    if (view.z > -0.2) {
      continue;
    }
    const s = w.clone().project(camera);
    const focal = H / 2 / Math.tan(((camera.fov * Math.PI) / 180) / 2);
    const radius = (p.glow * focal) / -view.z;
    out.push({ at: new Vector4(((s.x + 1) / 2) * W, ((s.y + 1) / 2) * H, Math.max(2, radius), -view.z), col: new Vector4(p.color[0], p.color[1], p.color[2], 0) });
  }
  return out;
};

/**
 * Paint the set as the lens sees it into `out` (a 2D canvas of the frame's
 * size), at `scale` of that size. Returns how long each pass took.
 */
export const renderSet = (scene: Scene, camera: PerspectiveCamera, light: Lighting, out: CanvasRenderingContext2D, scale = 1, seed = 0, opts?: SetOpts): Timing => {
  const g = setup();
  const lens = opts ?? lensDefault;
  const W = Math.round(out.canvas.width * scale);
  const H = Math.round(out.canvas.height * scale);
  if (g.canvas.width !== W || g.canvas.height !== H) {
    g.renderer.setSize(W, H, false);
  }
  if (g.gbuf.width !== W || g.gbuf.height !== H) {
    g.gbuf.setSize(W, H);
    g.sharp.setSize(W, H);
  }
  const aw = Math.max(1, Math.round(W / 4));
  const ah = Math.max(1, Math.round(H / 4));
  if (g.air.width !== aw || g.air.height !== ah) {
    g.air.setSize(aw, ah);
    g.airSoft.setSize(aw, ah);
    g.refl.setSize(aw, ah);
    g.blur.setSize(aw, ah);
  }
  setLight(light);
  camera.updateMatrixWorld();
  const eyes: Vector3[] = [];
  const cut: Mesh[] = [];
  const high: Mesh[] = [];
  const top = light.mirrorTop ?? MIRROR_TOP;
  let wantMirror = false;
  scene.traverse((o) => {
    const mesh = o as Mesh;
    const m = mesh.material as RawShaderMaterial | undefined;
    if (m?.uniforms?.cameraPos) {
      eyes.push(m.uniforms.cameraPos.value as Vector3);
    }
    if (!(mesh.isMesh && o.visible)) {
      return;
    }
    // cut-outs (which a depth alone cannot cut), small dense pieces (which hide little) and what is laid over the
    // picture (rain: it hides nothing) wait for the paint
    if (m?.defines?.ALPHA_TEST || m?.transparent || m?.userData?.toonCut || denseOf(mesh)) {
      cut.push(mesh);
    }
    // what hangs high is too faint in the polish to be worth painting there; nor what asks to be left out of it
    if (lowestOf(mesh) > top || o.userData.noMirror) {
      high.push(mesh);
    }
    if (m?.userData?.toonMirror) {
      wantMirror = true;
    }
  });
  const setEye = (p: Vector3) => {
    for (const e of eyes) {
      e.copy(p);
    }
  };
  const t: Timing = { shadow: 0, paint: 0, air: 0, finish: 0, read: 0, reflect: 0, dof: 0 };
  // a one-pixel read waits for the pass to be done, so the time measured is the pass's own (finish() does not wait)
  const raw = g.renderer.getContext();
  const half = new Uint16Array(4);
  const byte = new Uint8Array(4);
  const sync = (target: WebGLRenderTarget | null) => {
    if (target === null) {
      raw.readPixels(0, 0, 1, 1, raw.RGBA, raw.UNSIGNED_BYTE, byte);
    } else {
      g.renderer.readRenderTargetPixels(target, 0, 0, 1, 1, target === g.sharp ? byte : half);
    }
  };
  const hz = v3(light.haze);
  // the set in the floor's polish (or its wet ground): the set mirrored about y = 0, seen from the same lens, painted
  // first so that a surface can read it while it is painted (mirrorAt); only when something reflects
  let t0 = now();
  SHARED.tMirror.value = null;
  SHARED.uFrame.value.set(W, H, 0);
  if (wantMirror) {
    const mirror = new Matrix4().makeScale(1, -1, 1);
    const mc = g.mirrorCam;
    mc.projectionMatrix.copy(camera.projectionMatrix);
    mc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mc.matrixWorld.multiplyMatrices(mirror, camera.matrixWorld);
    mc.matrixWorldInverse.copy(mc.matrixWorld).invert();
    mc.layers.set(LAYER.solid);
    mc.layers.enable(LAYER.glass);
    mc.layers.enable(LAYER.nocast);
    setEye(camera.position.clone().setY(-camera.position.y));
    SHARED.uPass.value = 2;
    g.renderer.setRenderTarget(g.refl);
    // where the polish sees nothing: the haze's colour, so an edge fading into it does not darken
    g.renderer.setClearColor(new Color(hz.x, hz.y, hz.z), 0);
    g.renderer.clear(true, true, false);
    for (const m of high) {
      m.visible = false;
    }
    g.renderer.render(scene, mc);
    for (const m of high) {
      m.visible = true;
    }
    SHARED.uPass.value = 0;
    sync(g.refl);
    SHARED.tMirror.value = g.refl.textures[0] ?? null;
    SHARED.uFrame.value.set(W, H, 1);
  }
  setEye(camera.position);
  t.reflect = now() - t0;
  t0 = now();
  camera.layers.set(LAYER.solid);
  camera.layers.enable(LAYER.glass);
  camera.layers.enable(LAYER.mirror);
  camera.layers.enable(LAYER.nocast);
  g.renderer.setRenderTarget(g.gbuf);
  g.renderer.setClearColor(0x000000, 0);
  g.renderer.clear(true, true, false);
  // the depth first, so each pixel is painted once
  for (const m of cut) {
    m.visible = false;
  }
  const was = scene.overrideMaterial;
  g.depthMat.colorWrite = false;
  scene.overrideMaterial = g.depthMat;
  g.renderer.render(scene, camera);
  scene.overrideMaterial = was;
  g.depthMat.colorWrite = true;
  for (const m of cut) {
    m.visible = true;
  }
  g.renderer.render(scene, camera);
  sync(g.gbuf);
  t.paint = now() - t0;
  t0 = now();
  const a = g.airMat.uniforms;
  (a.uProj?.value as Matrix4).copy(camera.projectionMatrix);
  (a.uProjInv?.value as Matrix4).copy(camera.projectionMatrixInverse);
  (a.uViewInv?.value as Matrix4).copy(camera.matrixWorld);
  (a.uShadowVP?.value as Matrix4).copy(SHARED.uShadowVP.value);
  (a.uSun?.value as Vector3).copy(SHARED.uSun.value);
  (a.uFull?.value as Vector2).set(W, H);
  if (a.uMarch) {
    a.uMarch.value = light.shafts > 0 ? 1 : 0;
  }
  if (a.uAoRadius) {
    a.uAoRadius.value = light.aoRadius ?? 0.85;
  }
  if (a.uSeed && a.uTop) {
    a.uSeed.value = seed;
    a.uTop.value = light.shaftTop ?? 13;
  }
  g.quad.material = g.airMat;
  g.renderer.setRenderTarget(g.air);
  g.renderer.render(g.quad, g.quadCam);
  const sm = g.airSoftMat.uniforms;
  (sm.uStep?.value as Vector2).set(1 / aw, 1 / ah);
  (sm.uFull?.value as Vector2).set(W, H);
  const glows = glowsOf(light, camera, W, H);
  for (const [i, gw] of glows.entries()) {
    (sm.uGlowAt?.value as Vector4[])[i]?.copy(gw.at);
    (sm.uGlowCol?.value as Vector4[])[i]?.copy(gw.col);
  }
  if (sm.uGlows) {
    sm.uGlows.value = glows.length;
  }
  const beams = (light.beams ?? []).slice(0, 4);
  for (const [i, b] of beams.entries()) {
    const dir = v3(b.dir).normalize();
    (sm.uBeamPos?.value as Vector4[])[i]?.set(...v3(b.pos).toArray(), b.reach);
    (sm.uBeamDir?.value as Vector4[])[i]?.set(dir.x, dir.y, dir.z, Math.cos((b.angle * Math.PI) / 180));
    (sm.uBeamCol?.value as Vector4[])[i]?.set(b.color[0], b.color[1], b.color[2], b.strength);
  }
  if (sm.uBeams) {
    sm.uBeams.value = beams.length;
  }
  (sm.uProjInv?.value as Matrix4).copy(camera.projectionMatrixInverse);
  (sm.uViewInv?.value as Matrix4).copy(camera.matrixWorld);
  g.quad.material = g.airSoftMat;
  g.renderer.setRenderTarget(g.airSoft);
  g.renderer.render(g.quad, g.quadCam);
  sync(g.airSoft);
  t.air = now() - t0;
  t0 = now();
  if (MAT_TEX.needsUpdate) {
    g.renderer.initTexture(MAT_TEX);
  }
  const f = g.finishMat.uniforms;
  (f.uSize?.value as Vector2).set(W, H);
  (f.uHaze?.value as Vector3).copy(hz);
  (f.uSunColor?.value as Vector3).copy(SHARED.uSunColor.value);
  (f.uShade?.value as Vector3).copy(SHARED.uShade.value);
  (f.uProjInv?.value as Matrix4).copy(camera.projectionMatrixInverse);
  if (f.uKnee) {
    f.uKnee.value = light.knee ?? 0.8;
  }
  (f.uBurn?.value as Vector2).set(...(light.burn ?? [0.95, 1.6]));
  if (f.uMirrorFade) {
    f.uMirrorFade.value = light.mirrorFade ?? 3.5;
  }
  if (f.uHazeDist && f.uShafts && f.uLine && f.uReflect) {
    f.uHazeDist.value = light.hazeDistance ?? 1 / Math.max(1e-4, light.hazeDensity);
    f.uShafts.value = light.shafts;
    f.uLine.value = Math.max(1, Math.round(W / 1080));
    f.uReflect.value = light.reflect ?? 1;
  }
  const blurPx = (lens.blur ?? 0) * (W / 1080);
  const defocus = blurPx > 0.3 && (lens.focus ?? 0) > 0;
  g.quad.material = g.finishMat;
  g.renderer.setRenderTarget(defocus ? g.sharp : null);
  g.renderer.render(g.quad, g.quadCam);
  sync(defocus ? g.sharp : null);
  t.finish = now() - t0;
  if (defocus) {
    t0 = now();
    for (const m of [g.blurMat, g.composeMat]) {
      const u = m.uniforms;
      (u.uFull?.value as Vector2).set(W, H);
      if (u.uFocus && u.uBlur) {
        u.uFocus.value = lens.focus ?? 3;
        u.uBlur.value = blurPx;
      }
    }
    g.quad.material = g.blurMat;
    g.renderer.setRenderTarget(g.blur);
    g.renderer.render(g.quad, g.quadCam);
    g.quad.material = g.composeMat;
    g.renderer.setRenderTarget(null);
    g.renderer.render(g.quad, g.quadCam);
    sync(null);
    t.dof = now() - t0;
  }
  t0 = now();
  out.save();
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.imageSmoothingEnabled = true;
  // (a frame painted smaller, in motion, is drawn up plainly: the finer filter costs more than it shows there)
  out.imageSmoothingQuality = W === out.canvas.width ? "high" : "low";
  out.drawImage(g.canvas, 0, 0, out.canvas.width, out.canvas.height);
  out.restore();
  t.read = now() - t0;
  return t;
};
