import {
  CanvasTexture,
  DataTexture,
  DoubleSide,
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  NearestFilter,
  RawShaderMaterial,
  RGBAFormat,
  type Texture,
  UnsignedByteType,
  Vector3,
  Vector4,
} from "three";
import { emptyBake } from "./port-bake";
import { custom, grainOf, pieceOf, SHARED_LIGHT } from "./toon";

/**
 * The painted surface of a ported set (set3d/port.ts): what each captured
 * primitive is made of, lit by the set's key, its sky and bounce, and every
 * lamp, lantern and lit window in it, with wet ground that holds their
 * reflections.
 *
 * It writes the same two targets toon.ts's paint pass writes (the colour; the
 * normal as the lens sees it, the piece's number and the distance), and it
 * shares toon.ts's light uniforms (the sun, the shade, the sun's depth), so
 * toon.ts's renderShadow and renderSet print a ported set exactly as they
 * print the throne room: the cast shadows, the painter's line, the shafts.
 * What toon.ts cannot do yet, this does in its own shader: point lights,
 * night, wet reflections, a sky, and the patterns of a street (plaster,
 * cobbles, bricks, planks, roof tiles, glass). These are requests for the
 * set3d renderer; until it has them, the port paints with this.
 */

/** What a surface is made of: its painted pattern. */
export type Pattern =
  | "plain"
  | "plaster"
  | "ashlar"
  | "brick"
  | "cobble"
  | "flags"
  | "planks"
  | "timber"
  | "asphalt"
  | "concrete"
  | "tiles"
  | "roof"
  | "window"
  | "metal"
  | "cloth"
  | "foliage"
  | "bark"
  | "earth"
  | "grass"
  | "water"
  | "marking"
  | "stripes"
  | "marble"
  | "gold"
  | "carpet"
  | "shutter"
  | "glow"
  | "board"
  | "checker"
  | "lamp"
  | "kanji"
  | "vending"
  | "goods"
  | "fluted"
  | "meadow";

const PATTERN: Record<Pattern, number> = {
  plain: 0,
  plaster: 1,
  ashlar: 2,
  brick: 3,
  cobble: 4,
  flags: 5,
  planks: 6,
  timber: 7,
  asphalt: 8,
  concrete: 9,
  tiles: 10,
  roof: 11,
  window: 12,
  metal: 13,
  cloth: 14,
  foliage: 15,
  bark: 16,
  earth: 17,
  grass: 18,
  water: 19,
  marking: 20,
  stripes: 21,
  marble: 22,
  gold: 23,
  carpet: 24,
  shutter: 25,
  glow: 26,
  board: 27,
  checker: 28,
  lamp: 29,
  kanji: 30,
  vending: 31,
  goods: 32,
  fluted: 33,
  meadow: 40,
};

/** A painted material: what it is, its own colour, and how it takes the light. */
export type MatSpec = {
  pattern: Pattern;
  /** its local colour */
  albedo: string;
  /** a second colour: the joints, the grout, the stripe, the frame */
  albedo2?: string;
  /** the pattern's size against its natural one */
  scale?: number;
  /** the pattern turned a quarter (planks that run up a door, not across it) */
  turn?: boolean;
  /** it gives light: a lit window, a lamp, a sign (1 = as bright as white paper in the sun) */
  glow?: number;
  /** wet: darker, the sky and the lamps in it (0 to 1) */
  wet?: number;
  /** dry shine: polished stone, metal, glass */
  gloss?: number;
  /** how strong the set's own line is on its edges (default by pattern: 0.9, the ground 0.5, lights 0.25, road paint 0) */
  edge?: number;
  /** render only: how deep the weather's streaks run down from the ledges (default 0.1, an old town's; a clean school's 0.03) */
  weather?: number;
  /** a ring of light lying on it (town.ts axes): its centre, radius and colour, glowing out a little either side */
  ringGlow?: { x: number; z: number; r: number; color: string };
  /**
   * a polish on its upward faces: the set seen in it (the floor's mirror, read at a quarter of the size) at this
   * strength, 0 to 1 (a dais polished as its floor is)
   */
  polish?: number;
  /** the set's line only where it stands against something else (its outline), none along its own creases */
  outlineOnly?: boolean;
  /**
   * a worn track across the ground (the `meadow` pattern paints it): a line through these points (town.ts x and z, and
   * the track's half width there in metres; a point of no width lifts the pen), bare earth of this colour
   */
  track?: { pts: [number, number, number][]; color: string };
  /**
   * it gives off light (a lit sign, a marker lamp, a machine's face): each piece of it is also a lamp of this kind of
   * the rig's (SetRig.lights), a little out from its face, in its own colour if given: its halo, its pool, its streak
   * in the wet
   */
  emit?: { kind: string; color?: string };
};

const hex = (h: string): Vector3 => {
  const n = Number.parseInt(h.replace("#", ""), 16);
  // biome-ignore lint/suspicious/noBitwiseOperators: unpacking a colour
  return new Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

export const MAX_POINTS = 24;
/** A worn track (MatSpec.track) is a line through at most this many points. */
const MAX_TRACK = 24;
/** The frame is cut into tiles this many pixels square, each lit only by the lamps that can reach it. */
export const TILE = 32;

/** A tile list of one tile, of no lamps. */
const emptyTiles = () => {
  const t = new DataTexture(new Uint8Array(4).fill(255), 1, 1, RGBAFormat, UnsignedByteType);
  t.minFilter = NearestFilter;
  t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
};

/**
 * The words on the signs over a street: each four characters, read down a sign from the top (the kanji pattern picks
 * one a sign, by the sign's seed and place).
 */
const SIGN_WORDS = [
  "居酒屋台",
  "焼肉食堂",
  "カラオケ",
  "ラーメン",
  "中華料理",
  "歯科医院",
  "不動産屋",
  "深夜営業",
  "薬局本店",
  "珈琲喫茶",
  "寿司割烹",
  "漫画書店",
  "駐車場有",
  "大衆酒場",
  "焼鳥串揚",
  "パチンコ",
];
const GLYPH_LEN = 4;
const GLYPH_WORDS = SIGN_WORDS.length;
/** the atlas is this many characters square */
const GLYPH_GRID = 8;
const GLYPH_PX = 64;
let glyphs: Texture | undefined;

/** The sign words drawn once, white on black, a character to a 64 px cell, row after row. */
const glyphAtlas = (): Texture => {
  if (glyphs) {
    return glyphs;
  }
  if (typeof document === "undefined") {
    glyphs = emptyTiles();
    return glyphs;
  }
  const c = document.createElement("canvas");
  c.width = GLYPH_GRID * GLYPH_PX;
  c.height = GLYPH_GRID * GLYPH_PX;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#000000";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#ffffff";
    g.font = `bold ${Math.round(GLYPH_PX * 0.84)}px "IPAGothic", "IPAPGothic", "Noto Sans CJK JP", "WenQuanYi Zen Hei", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    let slot = 0;
    for (const word of SIGN_WORDS) {
      for (const ch of [...word].slice(0, GLYPH_LEN)) {
        const x = (slot % GLYPH_GRID) * GLYPH_PX + GLYPH_PX / 2;
        const y = Math.floor(slot / GLYPH_GRID) * GLYPH_PX + GLYPH_PX / 2;
        // the long-vowel bar stands upright in a column of writing
        if (ch === "ー") {
          g.fillRect(x - GLYPH_PX * 0.06, y - GLYPH_PX * 0.36, GLYPH_PX * 0.12, GLYPH_PX * 0.72);
        } else {
          g.fillText(ch, x, y + GLYPH_PX * 0.02);
        }
        slot += 1;
      }
    }
  }
  const t = new CanvasTexture(c);
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  glyphs = t;
  return t;
};

/** The light the port adds to toon.ts's: the lamps, the air, the sky the wet ground mirrors. */
export const PORT_SHARED = {
  uPoints: { value: Array.from({ length: MAX_POINTS }, () => new Vector4(0, -100, 0, 0.001)) },
  uPointCol: { value: Array.from({ length: MAX_POINTS }, () => new Vector3()) },
  /** a lamp's direction and the cosine of its cone's half angle; a w under -1.5 shines every way, under -2.5 is baked */
  uPointDir: { value: Array.from({ length: MAX_POINTS }, () => new Vector4(0, -1, 0, -2)) },
  uNumPoints: { value: 0 },
  /** the lamps (a bit each) whose pool is not baked: all the mirror's pass asks */
  uLive: { value: 0 },
  /**
   * The lamps that reach each tile of the frame, worked out each frame (lampTiles): a texel a tile, a bit a lamp
   * across its red, green and blue. uTiles is the tile's size in pixels and whether to use them (the mirror's pass
   * does not).
   */
  tTiles: { value: emptyTiles() as Texture },
  uTiles: { value: new Vector4(TILE, 0, 0, 0) },
  /**
   * The steady lamps' light, baked when the set was built (port-bake.ts): six grids stacked up the texture, their
   * corner and size in metres (xyz), whether there is one (uBakeMin.w) and how many cells high each grid is
   * (uBakeSize.w).
   */
  tBake: { value: emptyBake() as Texture },
  uBakeMin: { value: new Vector4(0, 0, 0, 0) },
  uBakeSize: { value: new Vector4(1, 1, 1, 1) },
  uHazeCol: { value: new Vector3(1, 1, 1) },
  uHazeDen: { value: 0 },
  uSkyZenith: { value: new Vector3(0.4, 0.6, 0.9) },
  uSkyHorizon: { value: new Vector3(0.85, 0.9, 0.95) },
  uKeyOn: { value: 1 },
  uFloorAo: { value: 0.3 },
  /** rain: the time (seconds) its rings in standing water have run, and whether it rains (0 or 1) */
  uRainTime: { value: 0 },
  uRainRings: { value: 0 },
  uStrips: { value: 0 },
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

/** A still mirror of a floor: how much it gives back looking straight down (f0) and at grazing (strength), its own lit colour, the ring of rings round a spot. */
export type MirrorSpec = {
  /** reflectance at grazing */
  strength: number;
  /** reflectance looking straight down (default: strength) */
  f0?: number;
  /** the floor's own colour, lit */
  tint: string;
  /** how much brighter than paper white the floor's own colour is (the finish rolls white off toward grey) */
  gain?: number;
  /** soft ripples round a ring on the floor (town.ts axes): its centre, radius, how far out they reach, and the ring's glow on the floor */
  ripple?: { x: number; z: number; r: number; reach: number; glow?: string };
  /** a thin line of light along the horizon, where the floor meets the sky */
  line?: number;
  /**
   * a polish, not a still pool: what stands on the floor is seen in it fading out by this depth below it
   * (metres; default none: a perfect mirror), so the floor's own colour holds the lower frame
   */
  fade?: number;
  /** how much of the sky the floor gives back (default 1) */
  sky?: number;
  /** the floor laid in square slabs this many metres across: their joints, faint, run off to the horizon */
  slab?: number;
  /** the joints let go by this many metres from the lens (default: they run to the horizon), the far floor all polish */
  slabFade?: number;
};

/** The soft ripples of a mirror floor round a ring: the shading band, and the tilt of the surface. */
const RIPPLE = `
uniform vec4 uRipple;
uniform vec3 uRingGlow;
uniform vec3 uFloorLay;
uniform float uSlabFade;
float uPool = 0.0;
/** The floor's own colour seen el below the horizon (sin of the angle): paler toward the horizon's light; a joint well darker, as the floor is lit past white and the finish rolls a small step there away. */
vec3 floorTint(float el, float band, float joint) {
  float glow = 1.0 + 0.12 * exp(-abs(el) * 14.0);
  return uReflectTint * glow * (1.0 + 0.05 * band + 0.14 * uPool - 0.16 * joint);
}
/** The slab joints at a point on the floor: 1 on a joint, fading out where they would be finer than a pixel. */
float slabJoint(vec2 p) {
  if (uFloorLay.z <= 0.0) {
    return 0.0;
  }
  // (laid off the lens's line: a joint running straight out from under the lens prints as a pole)
  vec2 q = p / uFloorLay.z + vec2(0.3, 0.5);
  vec2 w = fwidth(q);
  vec2 f = abs(fract(q + 0.5) - 0.5);
  // (a hairline: a joint, not a ruled line laid over what the polish shows)
  vec2 line = 1.0 - smoothstep(vec2(0.0025) + w * 0.5, vec2(0.0025) + w * 1.5, f);
  // a joint finer than a pixel only greys the floor: let it go
  vec2 keep = 1.0 - smoothstep(0.05, 0.2, w);
  // and far off the polish is all there is: the joints let go well short of the horizon
  float far = uSlabFade > 0.0 ? 1.0 - smoothstep(uSlabFade * 0.45, uSlabFade, length(p - cameraPos.xz)) : 1.0;
  return max(line.x * keep.x, line.y * keep.y) * far;
}
float rippleAt(vec2 p, out vec2 tilt, out float glowK) {
  tilt = vec2(0.0);
  glowK = 0.0;
  if (uRipple.w <= 0.0) {
    return 0.0;
  }
  vec2 dp = p - uRipple.xy;
  float r = length(dp);
  float off = r - uRipple.z;
  float fall = 1.0 - smoothstep(0.0, uRipple.w, abs(off));
  fall *= fall;
  // rings going out from the gold ring, each a little wider apart, fading by four metres
  float ph = off * 7.5 - off * abs(off) * 0.4;
  tilt = dp / max(r, 1e-3) * cos(ph) * 0.05 * fall;
  glowK = exp(-abs(off) / 0.18) * 0.7 + exp(-abs(off) / 0.9) * 0.25;
  // the light of the place pooling on the floor where they stand: a negative band says "brighter" to the caller
  uPool = exp(-dot(dp, dp) / 45.0);
  return sin(ph) * fall;
}
float fresnelOf(float cosv, float f0, float f90) {
  return f0 + (f90 - f0) * pow(1.0 - clamp(cosv, 0.0, 1.0), 5.0);
}
`;

const VERT = `
precision highp float;
in vec3 position;
in vec3 normal;
in vec2 uv;
in float aSeed;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform mat4 uShadowVP;
uniform float uReflect;
out vec3 vW;
out vec3 vN;
out vec2 vUv;
out vec3 vV;
out vec4 vS;
out float vSeed;
invariant gl_Position;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  vSeed = aSeed;
  vec4 v = viewMatrix * w;
  vV = v.xyz;
  // a reflection in a mirror floor is lit where the thing it mirrors stands
  vS = uShadowVP * (uReflect > 0.0 ? vec4(w.x, -w.y, w.z, 1.0) : w);
  gl_Position = projectionMatrix * v;
}
`;

const FRAG = `
in vec3 vV;
in float vSeed;
uniform vec3 uAlbedo;
uniform vec3 uAlbedo2;
uniform int uPattern;
uniform int uTurn;
uniform float uScale;
uniform float uGlow;
uniform float uWet;
uniform float uGloss;
uniform vec4 uDeck;
uniform vec3 uDeckGlow;
uniform float uWeather;
uniform int uHasPicture;
uniform sampler2D tPicture;
uniform sampler2D tGlyphs;
uniform vec4 uPoints[${MAX_POINTS}];
uniform vec3 uPointCol[${MAX_POINTS}];
uniform vec4 uPointDir[${MAX_POINTS}];
uniform int uNumPoints;
uniform int uLive;
uniform sampler2D tTiles;
uniform vec4 uTiles;
uniform highp sampler3D tBake;
uniform vec4 uBakeMin;
uniform vec4 uBakeSize;
uniform vec3 uHazeCol;
uniform float uHazeDen;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform float uKeyOn;
uniform float uFloorAo;
uniform float uReflect;
uniform float uReflectF0;
uniform vec3 uReflectTint;
uniform float uRainTime;
uniform float uRainRings;
uniform float uStrips;
uniform float uPolish;
uniform vec3 uTrack[${MAX_TRACK}];
uniform int uTrackN;
uniform vec3 uTrackCol;
${NOISE}
${RIPPLE}
/**
 * Rain on standing water: rings opening where drops strike, a few to each half metre, each living about two
 * thirds of a second. Returns the tilt they give the surface (xy) and how much ring crest is here (z).
 */
vec3 rainRings(vec2 p) {
  vec2 g = vec2(0.0);
  float crest = 0.0;
  vec2 cell = floor(p / 0.45);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 c = cell + vec2(float(i), float(j));
      float life = uRainTime * 1.5 + hash12(c * 1.7 + 3.1) * 9.0;
      float cyc = floor(life);
      float ph = fract(life);
      vec2 at = (c + vec2(hash12(c + cyc * 0.37), hash12(c.yx + cyc * 0.71 + 5.0))) * 0.45;
      vec2 dv = p - at;
      float d = length(dv);
      // a crest and a fainter one following it in, wide enough to read when the water is seen at a slant
      float x = (d - 0.03 - ph * 0.32) * 16.0;
      float x2 = x + 2.2;
      float w = (exp(-x * x) + 0.5 * exp(-x2 * x2)) * (1.0 - ph) * (1.0 - ph);
      g += dv / max(d, 1e-3) * (-x * exp(-x * x) - 0.5 * x2 * exp(-x2 * x2)) * (1.0 - ph) * (1.0 - ph);
      crest = max(crest, w);
    }
  }
  return vec3(g, crest);
}
vec2 faceCoords(vec3 n) {
  vec3 a = abs(n);
  if (a.y > a.x && a.y > a.z) {
    return vW.xz;
  }
  return a.x > a.z ? vW.zy : vW.xy;
}
/**
 * The brush: dry-brush dabs laid on the surface in its own metres, two layers of short strokes 3 to 8 cm long at
 * two angles, each a flat step of value with a hard edge (about ±6% in all); where a stroke would be under three
 * pixels on screen they let go, so a far wall is flat paint rather than grain. Returns the change of value.
 */
float dabs(vec2 q) {
  float px = max(length(fwidth(q)), 1e-5);
  float keep = 1.0 - smoothstep(0.01, 0.018, px);
  if (keep <= 0.0) {
    return 0.0;
  }
  float v = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    // strokes dragged along the face, about three times as long as they are wide: 8 by 2.7 cm, and a second
    // layer across them at a slant, 6 by 2 cm
    vec2 size = k == 0 ? vec2(0.08, 0.027) : vec2(0.06, 0.02);
    vec2 r = k == 0 ? q : vec2(q.x * 0.91 - q.y * 0.42, q.x * 0.42 + q.y * 0.91) + 3.7;
    vec2 g = r / size;
    float row = floor(g.y);
    // each row of strokes starts at its own place, as a brush is dragged across again
    g.x += hash12(vec2(row, fk + 2.0)) * 3.0;
    vec2 c = vec2(floor(g.x), row);
    vec2 f = g - c - 0.5;
    float h = hash12(c + fk * 17.0 + uGrain * 0.131);
    float h2 = hash12(c.yx * 1.31 + 5.3 + fk);
    vec2 o = (f - vec2(h - 0.5, h2 - 0.5) * vec2(0.3, 0.2)) * vec2(1.0, 1.25);
    float d = length(o);
    float aa = fwidth(d) * 0.7 + 1e-3;
    float inside = 1.0 - smoothstep(0.45 - aa, 0.45 + aa, d);
    // only some strokes stand out from the ground they lie on
    v += inside * step(0.45, h2) * (h - 0.5) * (k == 0 ? 0.07 : 0.05);
  }
  return v * keep;
}
/** Running bond: (the block's own number, how far to the nearest joint in metres, the course). */
vec3 blocks(vec2 p, vec2 size) {
  float row = floor(p.y / size.y);
  float x = p.x + mod(row, 2.0) * size.x * 0.5;
  float col = floor(x / size.x);
  vec2 f = vec2(fract(x / size.x) * size.x, fract(p.y / size.y) * size.y);
  float j = min(min(f.x, size.x - f.x), min(f.y, size.y - f.y));
  return vec3(hash12(vec2(col, row) + 0.37), j, row);
}
/** Coursed stone: rows of one height, each stone its own length; (the stone's number, to its nearest edge, height up it 0..1). */
vec3 courses(vec2 p, vec2 size) {
  float row = floor(p.y / size.y);
  float x = p.x / size.x + hash12(vec2(row, 7.3)) * 3.0;
  float k = floor(x);
  // the joint after stone k sits within the middle half of its cell
  float e0 = k + 0.25 + 0.5 * hash12(vec2(k, row));
  float lo;
  float hi;
  if (x < e0) {
    lo = k - 1.0 + 0.25 + 0.5 * hash12(vec2(k - 1.0, row));
    hi = e0;
  } else {
    lo = e0;
    hi = k + 1.0 + 0.25 + 0.5 * hash12(vec2(k + 1.0, row));
  }
  float fy = fract(p.y / size.y);
  float j = min(min(x - lo, hi - x) * size.x, min(fy, 1.0 - fy) * size.y);
  return vec3(hash12(vec2(lo, row) + 0.37), j, fy);
}
/** Stones: (to the nearest centre, to the second, the stone's own number); rel, the way to the nearest centre. */
vec3 cellsRel(vec2 p, out vec2 rel) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  float id = 0.0;
  rel = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hash12(i + g), hash12(i + g + 17.3)) * 0.8 + 0.1;
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash12(i + g + 3.7);
        rel = r;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}
vec3 cells(vec2 p) {
  vec2 rel;
  return cellsRel(p, rel);
}
// the steady lamps' light on a surface at p facing nrm, from the bake: the grids of the ways the normal leans toward,
// each by the square of its part that way (a way it hardly leans is let go, and the rest share its part), none
// outside the bake, where no baked lamp reaches
vec3 bakedLamps(vec3 p, vec3 nrm) {
  vec3 q = (p - uBakeMin.xyz) / uBakeSize.xyz;
  if (uBakeMin.w < 0.5 || any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) {
    return vec3(0.0);
  }
  float hy = 0.5 / uBakeSize.w;
  float qy = clamp(q.y, hy, 1.0 - hy);
  vec3 n2 = nrm * nrm;
  n2 *= step(0.04, n2);
  n2 /= max(n2.x + n2.y + n2.z, 1e-4);
  vec3 e = vec3(0.0);
  if (n2.x > 0.0) {
    e += n2.x * texture(tBake, vec3(q.x, (qy + (nrm.x >= 0.0 ? 0.0 : 1.0)) / 6.0, q.z)).rgb;
  }
  if (n2.y > 0.0) {
    e += n2.y * texture(tBake, vec3(q.x, (qy + (nrm.y >= 0.0 ? 2.0 : 3.0)) / 6.0, q.z)).rgb;
  }
  if (n2.z > 0.0) {
    e += n2.z * texture(tBake, vec3(q.x, (qy + (nrm.z >= 0.0 ? 4.0 : 5.0)) / 6.0, q.z)).rgb;
  }
  return e;
}
/** A painted edge: 0 below e, 1 above, as hard as a pixel allows. */
float cutAt(float x, float e) {
  float a = fwidth(x) * 0.75 + 1e-5;
  return smoothstep(e - a, e + a, x);
}
/** How far outside the edge of the ground's worn track a point is, metres (below zero: on it; none: 1000). */
float trackAt(vec2 w) {
  float best = 1e3;
  for (int i = 0; i < ${MAX_TRACK - 1}; i++) {
    if (i + 1 >= uTrackN) {
      break;
    }
    vec3 a = uTrack[i];
    vec3 b = uTrack[i + 1];
    if (a.z <= 0.0 || b.z <= 0.0) {
      continue;
    }
    vec2 ab = b.xy - a.xy;
    float t = clamp(dot(w - a.xy, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    best = min(best, length(w - a.xy - ab * t) - mix(a.z, b.z, t));
  }
  return best;
}
/**
 * A meadow's ground as a background painter lays it, in the ground's own metres (w): the grass in flat tones with
 * ragged hard edges (the lit green, islands of a deeper one with a deeper heart, sun-bleached islands), upright
 * brush marks through it, beds of clover (round leaves, white heads), drifts of small flowers lying in it (white
 * with a yellow eye, yellow, a few pink), and a worn track of bare earth with a dry fringe, pebbles and tufts that
 * hold on in it. Each kind of work lets go where a pixel covers more ground than it is wide, so the far field is
 * flat paint in broad bands under the clouds' shadows.
 */
vec3 meadowAt(vec2 w) {
  // the ground a pixel covers, metres (along the line of sight, where it is longest)
  float px = max(length(fwidth(w)), 1e-4);
  float fine = 1.0 - smoothstep(0.012, 0.04, px);
  float hand = 1.0 - smoothstep(0.05, 0.18, px);
  float broad = 1.0 - smoothstep(0.35, 1.3, px);
  vec2 rel = w - cameraPos.xz;
  float dist = length(rel);
  float rag = (vnoise(w * 6.0) - 0.5) * 0.12 * hand + (vnoise(w * 19.0) - 0.5) * 0.06 * fine;
  // the field's own drift of tone, a field wide
  float lay = fbm(w * 0.035 + 3.7);
  float mid = mix(0.45, fbm(w * 0.5 + 11.3), broad) + (lay - 0.5) * 0.5;
  vec3 c = uAlbedo;
  vec3 deep = uAlbedo2;
  c = mix(c, mix(uAlbedo, deep, 0.5), cutAt(mid + rag, 0.52));
  c = mix(c, deep, cutAt(mid + rag, 0.64) * 0.85);
  // sun-bleached islands, lighter and yellower
  float dry = mix(0.4, fbm(w * 0.37 + 31.0), broad) + rag * 0.8 + (0.5 - lay) * 0.3;
  c = mix(c, uAlbedo * vec3(1.1, 1.05, 0.72) + vec3(0.04, 0.04, 0.0), cutAt(dry, 0.6) * 0.8);
  // brush marks standing up the frame (they run away from the lens on the ground), a step lighter or deeper
  float th = atan(rel.x, rel.y);
  float mark = vnoise(vec2(th * 110.0, log(max(dist, 0.3)) * 7.0 + 3.0 + lay * 9.0));
  c *= 1.0 + (0.07 * cutAt(mark, 0.66) - 0.08 * (1.0 - cutAt(mark, 0.3))) * hand;
  // clover in beds: a cooler, deeper green, round leaves over it, white heads
  float bed = cutAt(mix(0.3, fbm(w * 0.42 + 57.0), broad) + rag * 0.7, 0.62);
  if (bed > 0.0) {
    vec3 bedCol = deep * vec3(0.86, 1.0, 0.9);
    if (fine > 0.0) {
      vec3 lf = cells(w / 0.05);
      float leaf = 1.0 - cutAt(lf.x, 0.4);
      vec3 leafCol = mix(deep * vec3(1.0, 1.12, 0.92), mix(uAlbedo, deep, 0.25) * vec3(0.94, 1.04, 0.86), step(0.45, lf.z));
      // (a pale mark across each leaf's middle)
      leafCol = mix(leafCol, leafCol * 1.16 + 0.03, (1.0 - cutAt(lf.x, 0.15)) * step(0.3, lf.z));
      bedCol = mix(bedCol, mix(bedCol, leafCol, fine), leaf);
      vec3 hd = cells(w / 0.19 + 5.5);
      float head = step(0.6, hd.z) * (1.0 - cutAt(hd.x * 0.19, 0.014 + 0.008 * fract(hd.z * 9.1)));
      bedCol = mix(bedCol, vec3(0.98, 0.97, 0.93), head * fine);
    }
    c = mix(c, bedCol, bed * mix(0.5, 1.0, hand));
  }
  // small flowers lying in the grass, in drifts: each a disc never under a pixel across, white with a yellow eye,
  // yellow, or pink; far off a drift is a paler bloom on the field
  float drift = mix(0.35, fbm(w * 0.23 + 91.0), broad) + (lay - 0.5) * 0.4;
  float many = smoothstep(0.42, 0.75, drift);
  if (many > 0.0) {
    if (hand > 0.0) {
      vec3 fl = cells(w / 0.12 + 21.0);
      float r = max(0.011 + 0.007 * fract(fl.z * 5.3), 0.55 * px);
      float disc = 1.0 - cutAt(fl.x * 0.12, r);
      float kind = fract(fl.z * 17.3);
      vec3 petal = kind < 0.58 ? vec3(0.99, 0.98, 0.95) : (kind < 0.9 ? vec3(1.0, 0.87, 0.25) : vec3(0.98, 0.62, 0.78));
      // the eye of a white one
      petal = mix(petal, vec3(0.98, 0.8, 0.2), (1.0 - cutAt(fl.x * 0.12, r * 0.38)) * step(kind, 0.58) * fine);
      c = mix(c, petal, disc * step(1.0 - many * 0.55, fl.z) * hand);
    }
    c = mix(c, c * 1.05 + vec3(0.05, 0.05, 0.03), many * (1.0 - hand) * 0.6);
  }
  // the worn track
  float td = trackAt(w);
  if (td < 0.9) {
    float tr = td + (vnoise(w * 2.7 + 13.0) - 0.5) * 0.4 * broad + (vnoise(w * 9.0) - 0.5) * 0.14 * hand + (vnoise(w * 31.0) - 0.5) * 0.05 * fine;
    // beside it the grass is trodden thin and dry
    c = mix(c, mix(c, uTrackCol, 0.4) * vec3(1.02, 1.04, 0.86), (1.0 - cutAt(tr, 0.26)) * 0.85);
    vec3 d = uTrackCol;
    // trodden paler down its middle, darker where it holds the damp
    d = mix(d, uTrackCol * 1.08 + 0.04, 1.0 - cutAt(tr, -0.2));
    d = mix(d, uTrackCol * vec3(0.8, 0.77, 0.74), cutAt(fbm(w * 1.9 + 5.0) + rag, 0.58) * 0.75);
    if (fine > 0.0) {
      // pebbles, each lit on top with a dark foot
      vec3 pb = cells(w / 0.085 + 3.0);
      float pr = 0.16 + 0.2 * fract(pb.z * 7.3);
      float peb = step(0.74, pb.z) * (1.0 - cutAt(pb.x, pr));
      vec3 stone = mix(vec3(0.86, 0.84, 0.8), vec3(0.62, 0.6, 0.6), step(0.5, fract(pb.z * 13.7)));
      d = mix(d, stone, peb * fine);
    }
    // tufts that hold on in it
    float isl = cutAt(vnoise(w * 2.1 + 9.0) + (vnoise(w * 8.0) - 0.5) * 0.3 * hand, 0.76) * cutAt(tr, -0.3);
    c = mix(c, d, (1.0 - cutAt(tr, 0.0)) * (1.0 - isl));
  }
  // the shadows of the clouds lying across the far field, broad and soft-edged
  float cloud = smoothstep(0.5, 0.58, fbm(w * 0.011 + 77.0)) * smoothstep(40.0, 110.0, dist);
  c = mix(c, c * vec3(0.7, 0.8, 0.86), cloud * 0.6);
  return c;
}
void main() {
  viewZ = toonDepth();
  vec3 n0 = normalize(vN);
  vec3 toEye = normalize(cameraPos - vW);
  // a pixel's width as an angle (worked out here, where every pixel still runs together): the wet road's streaks are
  // laid in the frame's pixels, whatever the distance; a pixel of the frame 1080 wide, whatever size it is painted at
  // (a frame in motion is painted smaller, and its streaks must be as wide as a held frame's)
  float pxA = max(length(dFdx(toEye)), 1e-5) * max(uFrame.x, 1.0) / 1080.0;
  // whatever way the triangles were wound, the face we see faces us
  if (dot(n0, toEye) < 0.0) {
    n0 = -n0;
  }
  if (uReflect > 0.0) {
    // a reflection is lit as the thing it mirrors
    n0.y = -n0.y;
  }
  vec3 n = n0;
  vec2 p = (uTurn == 1 ? vUv.yx : vUv) / uScale;
  vec3 alb = uAlbedo;
  // standing water (mirror), a joint or groove (shaded, holds water), the shine
  float water = 0.0;
  float joint = 0.0;
  float shine = uGloss;
  float glow = uGlow;
  // a tilt of the surface the pattern makes (a cobble's rounded top), in world axes
  vec3 bump = vec3(0.0);
  // a step the pattern makes in the key's light itself (a flute's wall turned from it): lit * litMul + litAdd
  float litMul = 1.0;
  float litAdd = 0.0;
  bool upright = abs(n0.y) < 0.5;
  if (uPattern == ${PATTERN.plaster}) {
    // render: each building its own wash, soft clouds of tone, rain streaks running down
    alb = mix(alb, uAlbedo2, vSeed * 0.6);
    // weather: streaks run down from every ledge, laid as a painter lays them, with an edge (not a soft cloud)
    float streak = vnoise(vec2(p.x * 3.1 + vSeed * 17.0, p.y * 0.12)) * vnoise(vec2(p.x * 9.0, p.y * 0.3 + 3.0));
    alb *= 1.0 - uWeather * smoothstep(0.4, 0.46, streak);
  } else if (uPattern == ${PATTERN.ashlar}) {
    // dressed stone in courses, each stone its own length and tone, a little warmer or cooler
    vec3 b = courses(p, vec2(0.62, 0.31));
    alb *= 0.84 + 0.28 * b.x;
    alb *= mix(vec3(1.03, 1.0, 0.95), vec3(0.96, 0.99, 1.05), hash12(vec2(b.x * 31.0, 2.0)));
    // the rain has darkened each stone toward its foot
    alb *= 0.93 + 0.07 * smoothstep(0.0, 0.7, b.z);
    // fine mortar joints, the stones' arrises worn round
    joint = 1.0 - smoothstep(0.003, 0.011, b.y);
    alb *= 1.0 + 0.06 * (1.0 - smoothstep(0.011, 0.04, b.y));
    alb = mix(alb, uAlbedo2, joint * 0.85);
  } else if (uPattern == ${PATTERN.brick}) {
    vec3 b = blocks(p, vec2(0.23, 0.075));
    alb *= 0.84 + 0.3 * b.x;
    joint = 1.0 - smoothstep(0.004, 0.009, b.y);
    alb = mix(alb, uAlbedo2, joint);
  } else if (uPattern == ${PATTERN.cobble}) {
    // setts in rough rows: each stone a little wider than deep, its own tone, its top rounded
    vec2 rel;
    vec3 c = cellsRel(vec2(p.x / 0.15, p.y / 0.115), rel);
    float edge = c.y - c.x;
    float stone = smoothstep(0.025, 0.11, edge);
    alb = alb * (0.78 + 0.36 * c.z) * (0.95 + 0.1 * vnoise(p * 23.0));
    alb *= 0.86 + 0.2 * (1.0 - smoothstep(0.1, 0.62, c.x));
    alb = mix(uAlbedo2, alb, stone);
    joint = (1.0 - stone) * 0.7;
    // each stone's top is rounded: its face tilts outward from its middle, more toward its edge,
    // so the key, the sky and the lamps each catch a stone on its own side
    vec2 o = -rel / max(length(rel), 1e-3) * smoothstep(0.12, 0.55, c.x);
    bump = vec3(o.x, 0.0, o.y) * 0.28 * stone;
    // puddles where the stones sink: soft-edged, the stones showing through their shallows
    float pud = smoothstep(0.56, 0.66, fbm(vW.xz * 0.38 + 3.0));
    water = max(water, pud);
    alb = mix(alb, uAlbedo2, pud * 0.5);
  } else if (uPattern == ${PATTERN.flags}) {
    vec3 b = blocks(p, vec2(0.9, 0.6));
    alb *= 0.88 + 0.2 * b.x;
    joint = 1.0 - smoothstep(0.004, 0.014, b.y);
    alb = mix(alb, uAlbedo2, joint * 0.8);
    // shallow water in a few hollows; the joints only damp (a joint full of glints reads as a painted line)
    water = joint * 0.12 + smoothstep(0.62, 0.7, fbm(vW.xz * 0.35 + 9.0));
  } else if (uPattern == ${PATTERN.planks}) {
    vec3 b = blocks(vec2(p.x, p.y), vec2(2.4, 0.16));
    alb *= 0.86 + 0.24 * b.x;
    alb *= 0.9 + 0.14 * vnoise(vec2(p.x * 1.4, p.y * 60.0) + b.x * 10.0);
    joint = 1.0 - smoothstep(0.003, 0.008, b.y);
    alb = mix(alb, uAlbedo2, joint);
  } else if (uPattern == ${PATTERN.timber}) {
    // grain along the piece
    alb *= 0.84 + 0.22 * vnoise(vec2(p.x * 1.3, p.y * 34.0) + vSeed * 13.0);
    alb *= 0.94 + 0.08 * vnoise(vec2(p.x * 9.0, p.y * 3.0));
  } else if (uPattern == ${PATTERN.asphalt}) {
    alb *= 0.94 + 0.06 * (hash12(floor(p * 90.0)) - 0.5);
    water = smoothstep(0.61, 0.67, fbm(vW.xz * 0.22 + 1.7)) * 0.8;
  } else if (uPattern == ${PATTERN.concrete}) {
    vec3 b = blocks(p, vec2(1.6, 1.6));
    alb *= 0.92 + 0.1 * b.x;
    joint = 1.0 - smoothstep(0.006, 0.014, b.y);
    alb = mix(alb, uAlbedo2, joint);
  } else if (uPattern == ${PATTERN.tiles}) {
    vec2 f = fract(p / 0.3);
    float j = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 0.3;
    joint = 1.0 - smoothstep(0.003, 0.008, j);
    alb *= 0.96 + 0.08 * hash12(floor(p / 0.3));
    alb = mix(alb, uAlbedo2, joint);
    shine = max(shine, 0.3);
  } else if (uPattern == ${PATTERN.roof}) {
    // courses of tiles, each lapping the one below; the lower lip in shadow
    float row = floor(p.y / 0.22);
    float fy = fract(p.y / 0.22);
    float x = p.x + mod(row, 2.0) * 0.14;
    float fx = fract(x / 0.28);
    alb *= 0.86 + 0.24 * hash12(vec2(floor(x / 0.28), row));
    alb *= mix(0.72, 1.0, smoothstep(0.0, 0.25, fy));
    joint = 1.0 - smoothstep(0.0, 0.05, min(fx, 1.0 - fx));
    alb = mix(alb, uAlbedo2, joint * 0.7);
  } else if (uPattern == ${PATTERN.window}) {
    // a window: glass in a frame of four panes; lit from inside, or dark and full of the sky
    vec2 f = fract(p);
    vec2 e = min(f, 1.0 - f);
    float mull = 1.0 - smoothstep(0.035, 0.05, min(abs(f.x - 0.5), abs(f.y - 0.5)));
    float frame = 1.0 - smoothstep(0.04, 0.06, min(e.x, e.y));
    if (glow > 0.0) {
      // warm room behind: brighter low, a curtain's edge, a shape of furniture
      alb = mix(uAlbedo, uAlbedo * vec3(1.1, 0.92, 0.75), f.y);
      float curtain = step(0.72 + 0.2 * vSeed, f.x);
      alb = mix(alb, uAlbedo * vec3(0.9, 0.6, 0.45), curtain * 0.6);
      alb = mix(alb, uAlbedo2 * 0.4, max(mull, frame));
      glow *= 1.0 - max(mull, frame) * 0.85;
    } else {
      float r = clamp(reflect(-toEye, n0).y * 1.5 + 0.3, 0.0, 1.0);
      alb = mix(uAlbedo, mix(uSkyHorizon, uSkyZenith, r) * 0.6, 0.5);
      alb = mix(alb, uAlbedo2, max(mull, frame));
      shine = max(shine, 0.6);
    }
  } else if (uPattern == ${PATTERN.metal}) {
    alb *= 0.9 + 0.12 * vnoise(vec2(p.x * 2.0, p.y * 80.0));
    shine = max(shine, 0.5);
  } else if (uPattern == ${PATTERN.cloth}) {
    float fold = sin(p.x * 18.0 + vnoise(p * 2.0) * 3.0);
    alb *= 0.88 + 0.12 * fold;
  } else if (uPattern == ${PATTERN.foliage}) {
    // leaf or blossom in soft masses: clumps of the lit colour over the deep one, each clump tilting the
    // surface so the key's edge wanders round it as a brush would, a scatter of lighter flecks
    vec3 fq = vW * 1.7;
    float m = fbm(fq.xz + fq.y * 0.8);
    float e = 0.12;
    vec3 g = vec3(fbm(fq.xz + vec2(e, 0.0) + fq.y * 0.8) - m, fbm(fq.xz + (fq.y + e) * 0.8) - m, fbm(fq.xz + vec2(0.0, e) + fq.y * 0.8) - m) / e;
    bump = -g * 0.22;
    alb = mix(uAlbedo2, uAlbedo, smoothstep(0.36, 0.6, m));
    vec3 fc = cells(p / 0.07);
    alb = mix(alb, min(uAlbedo * 1.25, vec3(1.0)), step(0.82, fc.z) * smoothstep(0.32, 0.12, fc.x) * 0.7);
    // the mass's rim breaks into scalloped lobes of leaf and petal, a few flecks loose past it: where the surface
    // turns away from the lens it is cut by round cells, so the outline is a run of bites, not a polygon's facets
    float facing = abs(dot(normalize(vN), normalize(cameraPos - vW)));
    vec3 lobe = cells(vec2(dot(vW.xz, vec2(0.8, 0.6)), vW.y) / 0.4);
    float bite = smoothstep(0.2, 0.8, lobe.x) * 0.58;
    if (facing < bite) {
      discard;
    }
  } else if (uPattern == ${PATTERN.bark}) {
    alb *= 0.8 + 0.3 * vnoise(vec2(p.x * 14.0, p.y * 0.9));
  } else if (uPattern == ${PATTERN.earth}) {
    alb *= 0.96 + 0.06 * (hash12(floor(p * 40.0)) - 0.5);
  } else if (uPattern == ${PATTERN.grass}) {
    alb *= 0.86 + 0.2 * vnoise(vec2(p.x * 40.0, p.y * 6.0));
  } else if (uPattern == ${PATTERN.water}) {
    water = 1.0;
  } else if (uPattern == ${PATTERN.marking}) {
    // road paint, worn through to the road here and there: the stones of the asphalt show through it,
    // and the tyres have worn it in bands along the road
    float wear = smoothstep(0.55, 0.8, fbm(p * 2.5));
    float grit = vnoise(p * 38.0);
    float band = smoothstep(0.45, 0.75, vnoise(vec2(vW.x * 0.9, 0.5)));
    alb = mix(alb, uAlbedo2, clamp(wear * 0.4 + band * 0.18 + smoothstep(0.7, 0.85, grit) * 0.22, 0.0, 1.0));
    alb *= 0.96 + 0.05 * grit;
  } else if (uPattern == ${PATTERN.stripes}) {
    float s = step(0.5, fract(p.x / 0.3));
    alb = mix(uAlbedo, uAlbedo2, s * 0.6);
  } else if (uPattern == ${PATTERN.marble}) {
    // veins of the second colour (none when it is the first)
    // veins of the second colour (none when it is the first): thin lines with an edge, not a cloud
    float vs = abs(sin((p.y * 0.7 + fbm(p * 1.3) * 4.0) * 3.1416));
    float vw = fwidth(vs) + 0.004;
    float vein = smoothstep(0.985 - vw, 0.985 + vw, vs);
    alb = mix(alb, uAlbedo2, vein * 0.45);
  } else if (uPattern == ${PATTERN.gold}) {
    shine = max(shine, 1.0);
  } else if (uPattern == ${PATTERN.carpet}) {
    // a woven lozenge lattice in a darker thread, the pile a little uneven
    vec2 q = p / 0.22;
    float l1 = abs(fract((q.x + q.y) * 0.5) - 0.5);
    float l2 = abs(fract((q.x - q.y) * 0.5) - 0.5);
    float lattice = 1.0 - smoothstep(0.025, 0.06, min(l1, l2));
    alb *= (1.0 - lattice * 0.2) * (0.95 + 0.08 * vnoise(p * 40.0));
  } else if (uPattern == ${PATTERN.shutter}) {
    float rib = fract(p.y / 0.1);
    alb *= 0.86 + 0.18 * smoothstep(0.0, 0.5, rib) * smoothstep(1.0, 0.6, rib);
    shine = max(shine, 0.25);
  } else if (uPattern == ${PATTERN.checker}) {
    // polished slabs, alternately the first colour and the second, a fine joint between, a vein or two
    vec2 cell = floor(p);
    vec2 f = fract(p);
    float odd = mod(cell.x + cell.y, 2.0);
    alb = mix(uAlbedo, uAlbedo2, odd);
    alb *= 0.96 + 0.08 * hash12(cell + 3.1);
    float vein = smoothstep(0.9, 1.0, abs(sin((p.y * 0.9 + fbm(p * 1.7) * 3.0) * 3.1416)));
    alb *= 1.0 - vein * 0.05;
    vec2 e = min(f, 1.0 - f);
    joint = 1.0 - smoothstep(0.004, 0.012, min(e.x, e.y));
    alb *= 1.0 - joint * 0.25;
  } else if (uPattern == ${PATTERN.lamp}) {
    // a lantern's glass (texture coordinates across each pane 0..1): the flame's core in its middle so bright it
    // clips, the glass deepening to amber toward the frame
    vec2 f = vUv - 0.5;
    float r = length(f * vec2(1.0, 0.8)) * 2.0;
    float core = exp(-r * r * 2.4);
    alb = mix(uAlbedo2, uAlbedo, smoothstep(1.25, 0.15, r));
    glow *= 0.45 + 1.25 * core;
  } else if (uPattern == ${PATTERN.kanji}) {
    // a sign hung out over a pavement (texture coordinates across it and up it, 0..1): a column of 1/scale characters
    // read from the top, a word of the shop's (one a sign, by its seed: the atlas of SIGN_WORDS) in the first colour on
    // the second, a pale rim
    float nGl = max(1.0, floor(1.0 / uScale + 0.5));
    vec2 f = vUv;
    float cell = floor(f.y * nGl);
    // a face whose texture runs right to left on the screen is seen from its back: read it the right way round
    vec2 g = vec2(dFdx(f.x) < 0.0 ? 1.0 - f.x : f.x, fract(f.y * nGl));
    float word = floor(hash12(vec2(floor(vSeed * 997.0) + 0.5, 7.5)) * ${GLYPH_WORDS}.0);
    float slot = word * ${GLYPH_LEN}.0 + mod(nGl - 1.0 - cell, ${GLYPH_LEN}.0);
    vec2 at = vec2(mod(slot, ${GLYPH_GRID}.0), floor(slot / ${GLYPH_GRID}.0));
    vec2 guv = vec2((at.x + g.x) / ${GLYPH_GRID}.0, 1.0 - (at.y + 1.0 - g.y) / ${GLYPH_GRID}.0);
    // the gradient of the unbroken coordinate, so the jump from one character to the next is not a seam
    vec2 cu = vec2(f.x, f.y * nGl) / ${GLYPH_GRID}.0;
    float ink = textureGrad(tGlyphs, guv, dFdx(cu), dFdy(cu)).r;
    alb = mix(uAlbedo2, uAlbedo, smoothstep(0.25, 0.75, ink));
    vec2 e = min(f, 1.0 - f);
    float rim = 1.0 - smoothstep(0.035, 0.06, min(e.x, e.y * nGl * 0.9));
    alb = mix(alb, vec3(0.92, 0.9, 0.86), rim * 0.6);
  } else if (uPattern == ${PATTERN.vending}) {
    // a drinks machine's face (metres: along it, and up from the ground): rows of dummy cans lit behind plastic in its
    // upper half, a button under each, the body's own colour (the second) below
    float y = p.y;
    float win = step(0.92, y) * step(y, 1.72);
    float fy = fract((y - 0.92) / 0.2667);
    float row = floor((y - 0.92) / 0.2667);
    float col = floor(p.x / 0.105);
    float fx = fract(p.x / 0.105);
    float can = (1.0 - smoothstep(0.32, 0.4, abs(fx - 0.5))) * step(0.24, fy) * step(fy, 0.86);
    // a can in the colours of a drinks maker (red, cream, blue, green, orange, a coffee brown), under the plastic's
    // white, a silver lid and a pale band of its label
    vec3 vpal[6] = vec3[6](vec3(0.8, 0.26, 0.22), vec3(0.93, 0.88, 0.74), vec3(0.3, 0.46, 0.72), vec3(0.36, 0.6, 0.4), vec3(0.9, 0.58, 0.24), vec3(0.5, 0.34, 0.24));
    vec3 hue = mix(vpal[int(floor(hash12(vec2(col, row + 5.0)) * 5.99))], vec3(0.85), 0.18);
    hue = mix(hue, vec3(0.96, 0.95, 0.92), step(0.52, fy) * step(fy, 0.62) * 0.7);
    hue = mix(hue, vec3(0.82, 0.84, 0.88), step(0.8, fy));
    vec3 inner = mix(uAlbedo, hue * uAlbedo, can * 0.85);
    float btn = step(0.07, fy) * step(fy, 0.15) * (1.0 - step(0.14, abs(fx - 0.5)));
    inner = mix(inner, vec3(1.0, 0.42, 0.25), btn * 0.9);
    alb = mix(uAlbedo2, inner, win);
    glow *= win;
  } else if (uPattern == ${PATTERN.goods}) {
    // a shop's lit window (metres: along it, and up): shelves behind the glass, each faced with runs of one product
    // (bottles, boxes or bags, a run of the same packet side by side with a label band across them), in the muted
    // colours of packets under strip light, the shelf's lip with its price strip, the shade under the shelf above,
    // the bright ceiling and its strip lights
    float y = p.y;
    float shelves = step(0.22, y) * step(y, 1.82);
    float row = floor((y - 0.22) / 0.4);
    float fy = fract((y - 0.22) / 0.4);
    float kind = floor(hash12(vec2(row + 3.0, floor(p.x / 2.4) + 0.5)) * 3.0);
    float wid = kind < 0.5 ? 0.075 : (kind < 1.5 ? 0.11 : 0.14);
    // a bay of 0.66 m holds two products, split at a point of its own
    float bay = floor(p.x / 0.66);
    float bx = fract(p.x / 0.66);
    float prod = bay * 2.0 + step(0.3 + 0.4 * hash12(vec2(bay, row + 17.0)), bx);
    float ph = hash12(vec2(prod, row + 29.0));
    float fx = fract(p.x / wid);
    float side = min(fx, 1.0 - fx);
    float top = 0.12 + (0.45 + 0.3 * hash12(vec2(prod, row + 41.0))) * 0.8;
    float packet = step(0.07, side) * step(0.1, fy) * step(fy, top) * step(0.07, hash12(vec2(prod, row + 53.0)));
    // a bottle narrows to its neck; a bag's top is crimped
    float neck = kind < 0.5 ? step(top - 0.09, fy) : 0.0;
    packet *= 1.0 - neck * step(side, 0.3);
    vec3 pal[6] = vec3[6](vec3(0.78, 0.32, 0.27), vec3(0.92, 0.86, 0.7), vec3(0.45, 0.58, 0.74), vec3(0.42, 0.62, 0.45), vec3(0.88, 0.6, 0.3), vec3(0.55, 0.4, 0.3));
    vec3 col = mix(pal[int(floor(ph * 5.99))], vec3(0.82), 0.22);
    float h = (fy - 0.1) / max(top - 0.1, 0.01);
    float label = step(0.38, h) * step(h, 0.64);
    col = mix(col, vec3(0.97, 0.95, 0.9), label * 0.75);
    col = mix(col, vec3(0.92, 0.92, 0.94), neck * step(top - 0.025, fy));
    // the bay's back is the window's own colour, a little in shade; the packets are lit
    vec3 back = uAlbedo * 0.78;
    vec3 goods = mix(back, uAlbedo * col, packet);
    // the shelf's lip and its price strip, and the shelf above shading the tops
    float lip = 1.0 - step(0.08, fy);
    goods = mix(goods, vec3(0.98, 0.96, 0.86) * uAlbedo, lip * step(0.025, fy));
    goods = mix(goods, uAlbedo * 0.35, lip * (1.0 - step(0.025, fy)));
    goods *= 1.0 - 0.28 * smoothstep(0.82, 1.0, fy);
    alb = mix(uAlbedo, goods, shelves);
    glow *= 0.82 + 0.5 * (1.0 - smoothstep(0.0, 0.05, abs(y - 2.3)));
  } else if (uPattern == ${PATTERN.fluted}) {
    // a fluted shaft, turned smooth (its normal turns round it): uScale flutes round it, each a shallow groove between
    // two arrises, painted as a step of value: the groove tilts the surface (so near the terminator the flutes go
    // into shade one by one), its wall turned from the key a step deeper on the lit side, its wall turned to the
    // key a step lighter in the shade (the light the floor throws back)
    float az = atan(n0.z, n0.x);
    float f = fract(az / 6.28318 * uScale);
    float aw = fwidth(f) + 1e-3;
    float g = (f - 0.5) * 2.0;
    float groove = smoothstep(0.12 - aw, 0.12 + aw, f) * (1.0 - smoothstep(0.88 - aw, 0.88 + aw, f));
    vec3 tng = vec3(-sin(az), 0.0, cos(az));
    bump = -tng * g * 0.42 * groove;
    float toKey = dot(-tng * g, normalize(vec3(uSun.x, 0.0, uSun.z)));
    float away = groove * smoothstep(0.05, -0.05, toKey) * smoothstep(0.08, 0.3, abs(g));
    float facing = groove * smoothstep(-0.05, 0.05, toKey) * smoothstep(0.08, 0.3, abs(g));
    // (a step of the albedo alone would be rolled away with the white it lies in: the flute is a step of the light,
    // the groove's far wall half in shade on the lit side, its near wall catching a little in the shade)
    litMul = 1.0 - 0.8 * away;
    litAdd = 0.3 * facing;
  } else if (uPattern == ${PATTERN.meadow}) {
    alb = meadowAt(vW.xz);
  } else if (uPattern == ${PATTERN.board}) {
    // a painted board: a rim of the second colour
    vec2 f = fract(p);
    vec2 e = min(f, 1.0 - f);
    alb = mix(alb, uAlbedo2, 1.0 - smoothstep(0.03, 0.05, min(e.x, e.y)));
  }
  if (uHasPicture == 1) {
    vec4 t = texture(tPicture, vUv);
    if (t.a < 0.5) {
      discard;
    }
    alb = t.rgb;
  }
  // each piece a little its own: a plank, a stone, a sign
  alb *= 0.94 + 0.12 * vSeed;
  // the brush: dry dabs with an edge in the surface's own metres (no cloud of soft noise)
  vec2 fc = faceCoords(n0);
  float dab = glow > 0.0 ? 0.0 : dabs(fc);
  alb *= 1.0 + dab;
  float dist = length(cameraPos - vW);
  float haze = 1.0 - exp(-dist * uHazeDen);
  if (glow > 0.0) {
    // a light: its own colour, brighter than anything it lights, softened only a little by the air
    vec3 c = alb * glow;
    toonOut(mix(c, uHazeCol, haze * 0.5), 1.0, n0);
    return;
  }
  float wet = clamp(uWet, 0.0, 1.0);
  water *= wet;
  // rain on the ground: the surface shivers, except where water stands still; on stones the shiver breaks the lamps'
  // streaks into glints (nr) (on a road they are strips, read off the smooth surface); it only tilts the sky it
  // mirrors a little (n)
  // the pattern's tilt shades and glints (the key, the lamps, their streaks); the sky it mirrors stays smooth
  vec3 nb = normalize(n0 + bump);
  vec3 nr = nb;
  if (wet > 0.0 && n0.y > 0.7) {
    vec2 r = vec2(vnoise(vW.xz * 5.0), vnoise(vW.xz * 5.0 + 7.0)) - 0.5;
    nr = normalize(n0 + bump * 0.25 + vec3(r.x, 0.0, r.y) * 0.1 * (1.0 - water * 0.8));
    n = normalize(n0 + vec3(r.x, 0.0, r.y) * 0.04);
  }
  // rain rings on the standing water: they break the lamps' streaks and the set mirrored in it
  float rings = 0.0;
  vec2 ringTilt = vec2(0.0);
  if (uRainRings > 0.0 && water > 0.05 && n0.y > 0.7) {
    vec3 rg = rainRings(vW.xz);
    nr = normalize(nr + vec3(rg.x, 0.0, rg.y) * 0.35 * water);
    n = normalize(n + vec3(rg.x, 0.0, rg.y) * 0.2 * water);
    rings = rg.z * water;
    ringTilt = rg.xy * water;
  }
  // the key: two tones, the cut wavering as a brush edge does
  float ndl = dot(nb, uSun);
  float edge = 0.05 + dab * 0.6;
  float lit = smoothstep(edge - 0.035, edge + 0.035, ndl) * sunAt(vS, n0) * uKeyOn;
  lit = clamp(lit * litMul + litAdd * uKeyOn, 0.0, 1.0);
  vec3 amb = mix(uBounce, uSky, n0.y * 0.5 + 0.5);
  // occlusion: walls darken toward the floor, joints hold shade
  float ao = 1.0;
  if (upright) {
    ao *= mix(1.0 - uFloorAo, 1.0, smoothstep(0.0, 0.8, vW.y));
  }
  ao *= 1.0 - joint * 0.4;
  vec3 shade = alb * uShade * amb * ao;
  vec3 sun = alb * uSunColor * (0.8 + 0.2 * max(ndl, 0.0)) * mix(0.85, 1.0, ao);
  vec3 col = mix(shade, sun, lit);
  // wet things are darker, and full of the sky; standing water is mostly sky
  bool ground = n0.y > 0.7;
  vec3 rr = reflect(-toEye, n);
  if (wet > 0.0) {
    col *= 1.0 - wet * 0.3 - water * 0.3;
    float fr = 0.04 + 0.96 * pow(1.0 - max(dot(n, toEye), 0.0), 5.0);
    vec3 skyR = mix(uSkyHorizon, uSkyZenith, clamp(rr.y * 1.6, 0.0, 1.0));
    if (ground) {
      // wet ground holds the set itself, upside down (toon's mirror, painted first): the walls, the lamps and the lit
      // windows, broken a little by the rain's shiver where the water is thin, still where it stands
      // (a smooth sine down the frame, its phase wandering slowly: ripples, not the blocks a noise would cut)
      float fy = gl_FragCoord.y / max(uFrame.y, 1.0);
      float ph = fy * 6.28318 * 42.0 + vnoise(vec2(fy * 9.0, 1.7)) * 4.0;
      vec2 shiver = vec2(sin(ph) * mix(0.0045, 0.0015, water), 0.0) + ringTilt * 0.05;
      vec4 m = mirrorAt(vec2(shiver.x, -shiver.y));
      skyR = mix(skyR, m.rgb, smoothstep(0.3, 1.0, m.a));
    }
    col += skyR * wet * (fr * 0.22 + water * (0.25 + 0.6 * fr));
    // each ring's crest catches the light of the sky a little
    col += (skyR + uSkyHorizon * 0.2) * rings * 0.6;
  }
  // a polish laid flat: the set seen in it as the floor sees it (the mirror painted first, at a quarter of the size)
  if (uPolish > 0.0 && ground && uReflect <= 0.0) {
    vec4 m = mirrorAt(vec2(0.0));
    col = mix(col, m.rgb, uPolish * smoothstep(0.3, 1.0, m.a));
  }
  // the lamps: each lights what is near it; on wet ground each lays a long broken streak toward the lens,
  // as a wet street at night does, and polished things take a highlight. A lamp with a direction (a
  // headlight) lights only inside its cone.
  vec3 spec = vec3(0.0);
  vec3 lampAlb = mix(alb, vec3(dot(alb, vec3(0.3, 0.55, 0.15))), 0.55);
  // the steady lamps' pools, baked (a reflection is lit where the thing it mirrors stands)
  col += lampAlb * bakedLamps(uReflect > 0.0 ? vec3(vW.x, -vW.y, vW.z) : vW, nb) * mix(0.7, 1.0, ao);
  // (right under the lens a lamp's reflection is out of the frame; what is left there are stray glints: fewer)
  float streakOn = ground && uPass == 0 ? wet * (0.16 + 1.4 * water) * mix(0.35, 1.0, smoothstep(1.5, 4.5, length(cameraPos - vW))) : 0.0;
  float sv = mix(0.22, 0.5, water);
  vec3 rSmooth = reflect(-toEye, n0);
  // a road's strips are read off the smooth surface (the ripples only break them, in level gaps); stones' glints off
  // the shivered one
  bool strips = uStrips > 0.5;
  vec3 rs = strips ? rSmooth : reflect(-toEye, nr);
  float rsAz = atan(rs.x, rs.z);
  float rsEl = asin(clamp(rs.y, -1.0, 1.0));
  float sh = mix(0.045, 0.022, water);
  // rows as the frame lays the road out (by the inverse of the distance: about as tall near as far), each a ripple
  float rc = 70.0 / max(length(vW - cameraPos), 0.5);
  // a streak lies within a strip about its line as the lens sees it (azimuth): a road's soft strip about 64 px either
  // side (four of its falloffs), stones' glints as far as the shiver throws them
  float azMax = strips ? 64.0 * pxA : max(2.4 * sh, 64.0 * pxA);
  // only the lamps that reach this pixel's tile of the frame (a bit each, worked out each frame: two texels a tile,
  // the first the lamps whose pool or streak can reach it, the second those whose glint can, for a polished thing),
  // or in the mirror's pass, those whose pool is not baked (the mirror takes no streak and no glint)
  int reach24 = uPass == 0 ? 16777215 : uLive;
  if (uTiles.y > 0.5 && uPass == 0) {
    ivec2 tc = ivec2(gl_FragCoord.xy / uTiles.x);
    ivec4 m = ivec4(texelFetch(tTiles, ivec2(tc.x * 2, tc.y), 0) * 255.0 + 0.5);
    reach24 = m.r | (m.g << 8) | (m.b << 16);
    if (shine > 0.0) {
      ivec4 g = ivec4(texelFetch(tTiles, ivec2(tc.x * 2 + 1, tc.y), 0) * 255.0 + 0.5);
      reach24 |= g.r | (g.g << 8) | (g.b << 16);
    }
  }
  // the lamps whose bit is set, the lowest first, and no more
  int bits = reach24 & ((1 << uNumPoints) - 1);
  for (int k = 0; k < ${MAX_POINTS}; k++) {
    if (bits == 0) {
      break;
    }
    int low = bits & -bits;
    int i = int(log2(float(low)) + 0.5);
    bits ^= low;
    vec3 lv = uPoints[i].xyz - vW;
    float r = uPoints[i].w;
    vec4 sd = uPointDir[i];
    // out of its reach a lamp only shows in wet ground or a polish: elsewhere, nothing to do
    // (a polish takes a lamp's glint out to three times as far as its light reaches); a lamp whose pool is baked
    // (a w under -2.5) lays none here
    float d2 = dot(lv, lv);
    bool near = sd.w > -2.5 && d2 < r * r;
    // (a glint shows only where the lamp lies within about 30 degrees of the mirrored line of sight: its highlight is
    // under a hundredth beyond; tested without a root)
    float lr = dot(lv, rr);
    bool glint = shine > 0.0 && uPass == 0 && d2 < r * r * 9.0 && lr > 0.0 && lr * lr > 0.72 * d2;
    // a beam aimed at the lens (a headlight) lays one long unbroken streak, warm, from under the lamp down to the
    // foot of the frame: read off the smooth surface, not the shivered one, and hardly fading toward the lens
    bool beam = sd.w > -1.5;
    vec3 rb = beam ? rSmooth : rs;
    // (a lamp off its strip lays nothing here: the sine of the azimuth between the lamp and the reflection, squared,
    // without a root; a headlight's strip is a road's)
    float am = beam ? 64.0 * pxA : azMax;
    float cr = lv.x * rb.z - lv.z * rb.x;
    bool streaky = streakOn > 0.0 && dot(lv.xz, rb.xz) > 0.0 && cr * cr < am * am * dot(lv.xz, lv.xz) * dot(rb.xz, rb.xz);
    if (!(near || glint || streaky)) {
      continue;
    }
    float d = sqrt(d2);
    vec3 l = lv / max(d, 1e-3);
    streaky = streaky && dot(l, rb) > (beam ? -0.2 : 0.6);
    if (!(near || glint || streaky)) {
      continue;
    }
    float cone = sd.w < -1.5 ? 1.0 : smoothstep(sd.w, sd.w + 0.12, dot(-l, sd.xyz));
    if (near) {
      // a pool: strong close under the lamp, a long soft tail out to its reach
      float x = d / r;
      float a = 1.0 - x * x;
      a = a * a / (1.0 + 9.0 * x * x) * cone;
      float wrap = max(0.0, (dot(nb, l) + 0.3) / 1.3);
      // a painter lays lamplight in the lamp's own hue: the local colour gives up most of its own under it
      col += lampAlb * uPointCol[i] * a * wrap * mix(0.7, 1.0, ao);
    }
    float reach = cone / (1.0 + d2 / (r * r * 1.5));
    if (streaky) {
      // a lamp in the wet: one vertical strip of light down the road toward the lens, a white core about 6 px across
      // in a warm falloff about 30 px, both soft (Gaussian), broken by soft level gaps where the ripples turn the light
      // away, wandering sideways no more than a pixel or two; a headlight's runs from under the truck to the frame's foot
      float el = asin(clamp(l.y, -1.0, 1.0)) - rsEl;
      float az = mod(atan(l.x, l.z) - rsAz + 3.14159, 6.28318) - 3.14159;
      float fi = float(i);
      float wander = (vnoise(vec2(rc * 0.45, fi * 3.1)) - 0.5) * 2.0 * 2.2 * pxA;
      float offPx = (az + wander) / pxA;
      float core = exp(-offPx * offPx / (2.0 * 2.6 * 2.6));
      float soft = exp(-offPx * offPx / (2.0 * 15.0 * 15.0));
      // a gap in some rows (a deep one in a few), and the light swelling and ebbing softly along the run between them
      float rw = rc + fi * 0.37;
      float fr = fract(rw) - 0.5;
      float hg = hash12(vec2(floor(rw), fi * 7.1));
      float deep = hg < 0.22 ? 0.9 : (hg < 0.55 ? 0.4 : 0.0);
      float gaps = (1.0 - deep * exp(-fr * fr / 0.02)) * (0.7 + 0.3 * vnoise(vec2(rw * 0.8, fi * 5.3)));
      vec3 hot = mix(uPointCol[i], vec3(dot(uPointCol[i], vec3(0.33))), 0.6) * vec3(1.0, 0.98, 0.94);
      if (beam) {
        // (from under the lamp on toward the lens, brightest where the bulb itself would be seen in still water)
        vec2 ax = normalize(cameraPos.xz - uPoints[i].xz + vec2(1e-4, 0.0));
        float along = smoothstep(-0.55, -0.2, dot(vW.xz - uPoints[i].xz, ax));
        float near = exp(-(el * el) / 0.5);
        vec3 warm = uPointCol[i] * vec3(1.0, 0.8, 0.5);
        // (the warm let go where the core is, so the core prints white: the finish keeps a colour's hue)
        vec3 sc = warm * 0.9 * max(soft - core, 0.0) + vec3(1.0, 0.98, 0.95) * 2.4 * core;
        spec += sc * gaps * along * (0.5 + 0.5 * near) * wet * (0.55 + 0.6 * water);
      } else if (strips) {
        float vert = exp(-(el * el) / (sv * sv));
        vec3 sc = uPointCol[i] * 0.8 * max(soft - core, 0.0) + hot * 1.4 * core;
        spec += sc * vert * gaps * reach * streakOn;
      } else {
        // on stones: the shivered surface breaks it into dabs with an edge, a little soft light round them
        float s = exp(-(az * az) / (sh * sh) - (el * el) / (sv * sv));
        s = smoothstep(0.12, 0.5, s) * 0.85 + s * 0.15;
        spec += uPointCol[i] * s * reach * streakOn;
      }
    }
    if (glint) {
      vec3 h = normalize(l + toEye);
      float s = pow(max(dot(n, h), 0.0), 120.0);
      spec += uPointCol[i] * s * reach * shine * 0.6;
    }
  }
  // the key's own highlight on polished things
  if (shine > 0.0 && uKeyOn > 0.0) {
    vec3 h = normalize(uSun + toEye);
    float s = smoothstep(0.35, 0.5, pow(max(dot(n, h), 0.0), 40.0));
    spec += uSunColor * s * shine * 0.4 * lit;
  }
  col += spec;
  // a ring of light lying on it: its glow on the surface either side
  if (uDeck.w > 0.0) {
    float off = abs(length(vW.xz - uDeck.xy) - uDeck.z);
    col += uDeckGlow * (exp(-off / 0.12) * 0.6 + exp(-off / 0.7) * 0.22);
  }
  // the air between the lens and the surface
  col = mix(col, uHazeCol, haze);
  // nothing in a set is black: black is the figures' line
  if (uReflect > 0.0) {
    // seen in the floor: where the line of sight meets the floor, the floor gives back more the more it grazes it,
    // its own pale colour the rest, broken into soft rings round the gold ring
    vec3 dv = normalize(vW - cameraPos);
    vec3 fp = cameraPos + dv * (cameraPos.y / max(-dv.y, 1e-4));
    vec2 tilt;
    float gk;
    float band = rippleAt(fp.xz, tilt, gk);
    // a polish: the deeper below the floor a thing is seen, the fainter (a still pool keeps it all)
    float fade = uFloorLay.x > 0.0 ? exp(-max(-vW.y, 0.0) / uFloorLay.x) : 1.0;
    float joint = slabJoint(fp.xz);
    float fr = fresnelOf(-dv.y, uReflectF0, uReflect) * fade * (1.0 - 0.25 * joint);
    col = mix(floorTint(dv.y, band, joint), col * (1.0 + 0.1 * band), fr) + uRingGlow * gk;
  }
  col = max(col, vec3(0.03, 0.03, 0.045));
  toonOut(col, lit, n0);
}
`;

/** A mirror floor's uniforms, shared by what it reflects and by the sky below the horizon. */
const mirrorUniforms = (m?: MirrorSpec) => {
  const rp = m?.ripple;
  return {
    uReflect: { value: m?.strength ?? 0 },
    uReflectF0: { value: m?.f0 ?? m?.strength ?? 0 },
    uReflectTint: { value: hex(m?.tint ?? "#000000").multiplyScalar(m?.gain ?? 1) },
    // three.js's x is town.ts's mirrored
    uRipple: { value: new Vector4(-(rp?.x ?? 0), rp?.z ?? 0, rp?.r ?? 0, rp?.reach ?? 0) },
    uRingGlow: { value: rp?.glow ? hex(rp.glow) : new Vector3() },
    uFloorLay: { value: new Vector3(m?.fade ?? 0, m?.sky ?? 1, m?.slab ?? 0) },
    uSlabFade: { value: m?.slabFade ?? 0 },
  };
};

/** A worn track's uniforms (none for a surface without one: the shader's own zeros). */
const trackUniforms = (track?: MatSpec["track"]): Record<string, { value: unknown }> => {
  if (!track) {
    return {};
  }
  const pts = track.pts.slice(0, MAX_TRACK);
  return {
    // three.js's x is town.ts's mirrored
    uTrack: { value: Array.from({ length: MAX_TRACK }, (_, i) => new Vector3(-(pts[i]?.[0] ?? 0), pts[i]?.[1] ?? 0, pts[i]?.[2] ?? 0)) },
    uTrackN: { value: pts.length },
    uTrackCol: { value: hex(track.color) },
  };
};

/** How strong the set's own line is on a surface's edges: none on lights and road paint, light on the ground. */
const edgeOf = (spec: MatSpec) => {
  if (spec.edge !== undefined) {
    return spec.edge;
  }
  if ((spec.glow ?? 0) > 0) {
    return 0.25;
  }
  switch (spec.pattern) {
    case "marking":
      return 0;
    case "water":
      return 0.3;
    case "cobble":
    case "asphalt":
    case "flags":
    case "tiles":
    case "earth":
    case "grass":
    case "meadow":
      return 0.5;
    default:
      return 0.9;
  }
};

/**
 * A ported surface's material: its pattern painted by FRAG, lit by the set's key (toon's), its lamps and its sky,
 * through toon's passes (custom): a piece of its own for the line, occlusion unless it gives light.
 */
export const portMaterial = (spec: MatSpec, picture?: Texture, reflect?: MirrorSpec, name = ""): RawShaderMaterial =>
  custom({
    vertex: VERT,
    fragment: FRAG,
    // its strokes scattered by what it is (its name in the rig and its paint), never by what was built before it
    grain: grainOf(`${name}|${JSON.stringify(spec)}`),
    // a thing seen in a mirror floor draws no line and gathers no occlusion: as it fades into the polish its
    // outline would be left standing on the floor
    line: reflect ? 0 : edgeOf(spec),
    crease: spec.outlineOnly ? 0 : 1,
    ao: reflect || (spec.glow ?? 0) > 0 ? 0 : 1,
    // wet ground, or a polish, mirrors the set
    mirror: ((spec.wet ?? 0) > 0 || (spec.polish ?? 0) > 0) && (spec.glow ?? 0) <= 0,
    // a picture is cut out where it is clear, so what it lies on shows through
    cutout: Boolean(picture) || spec.pattern === "foliage",
    uniforms: {
      ...PORT_SHARED,
      uAlbedo: { value: hex(spec.albedo) },
      uAlbedo2: { value: hex(spec.albedo2 ?? spec.albedo) },
      uPattern: { value: PATTERN[spec.pattern] },
      uScale: { value: spec.scale ?? 1 },
      uTurn: { value: spec.turn ? 1 : 0 },
      uGlow: { value: spec.glow ?? 0 },
      uWet: { value: spec.wet ?? 0 },
      uGloss: { value: spec.gloss ?? 0 },
      uWeather: { value: spec.weather ?? 0.1 },
      uPolish: { value: reflect ? 0 : (spec.polish ?? 0) },
      uHasPicture: { value: picture ? 1 : 0 },
      tPicture: { value: picture ?? null },
      tGlyphs: { value: spec.pattern === "kanji" ? glyphAtlas() : null },
      // three.js's x is town.ts's mirrored
      uDeck: { value: new Vector4(-(spec.ringGlow?.x ?? 0), spec.ringGlow?.z ?? 0, spec.ringGlow?.r ?? 0, spec.ringGlow ? 1 : 0) },
      uDeckGlow: { value: hex(spec.ringGlow?.color ?? "#000000") },
      ...trackUniforms(spec.track),
      ...mirrorUniforms(reflect),
    },
  });

// ---------------------------------------------------------------- the sky

const SKY_VERT = `
precision highp float;
in vec3 position;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
out vec3 vDir;
out vec3 vV;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vDir = normalize(position);
  vec4 v = viewMatrix * w;
  vV = v.xyz;
  gl_Position = projectionMatrix * v;
}
`;

const SKY_FRAG = `
precision highp float;
in vec3 vDir;
in vec3 vV;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunDir;
uniform vec3 uSunGlow;
uniform float uSunSize;
uniform float uClouds;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform float uStars;
uniform float uGain;
uniform float uHills;
uniform vec3 uHillLit;
uniform vec3 uHillShade;
uniform vec3 uHillFar;
uniform float uHillHeight;
uniform float uBloom;
uniform float uBloomWidth;
uniform float uSkyCurve;
uniform float uCloudGain;
uniform float uCloudLow;
uniform float uGroundSoft;
uniform float uCumulus;
uniform float uCloudAz;
uniform vec3 cameraPos;
uniform float uReflect;
uniform float uReflectF0;
uniform vec3 uReflectTint;
uniform float uHorizonLine;
uniform float uId;
uniform int uPass;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
${NOISE}
${RIPPLE}
/**
 * A heap of cumulus as an anime background painter lays it: a crown of lobes of unequal size along the top of a low
 * body, all on one flat base (heap units: the heap is wide across and tall high at its middle). Returns how far
 * inside it a point is (above zero: inside).
 */
float heapAt(vec2 p, float cx, float wide, float tall, float seed, out float lit) {
  float best = -9.0;
  lit = -9.0;
  // toward the light, high on the left; each lobe's lit part is the lobe and its own copy moved that way, so its
  // shade is a crescent on the far side, cut across by the lit lobes in front of it
  vec2 toLight = normalize(vec2(-0.55, 1.0));
  for (int m = 0; m < 7; m++) {
    float fm = float(m);
    float u = fm / 3.0 - 1.0;
    float hs = hash12(vec2(seed, fm * 3.7 + 1.1));
    float hx = hash12(vec2(seed * 1.3, fm + 9.0));
    // lobes larger toward the middle, each its own size; their tops follow a dome, a little ragged
    float r = (0.06 + 0.1 * hs) * wide * (1.0 - 0.4 * u * u) + 0.015;
    float x = cx + u * 0.4 * wide + (hx - 0.5) * 0.07 * wide;
    float y = tall * (0.3 + 0.12 * hx) * (1.0 - 0.75 * u * u) + r * 0.35;
    vec2 c = vec2(x, y);
    float d = r - length(p - c);
    best = max(best, d);
    lit = max(lit, min(d, r * 0.96 - length(p - c - toLight * r * 0.42)));
  }
  // the body under the crown, its ends rounded: in shade but for its top
  vec2 q = (p - vec2(cx, 0.0)) / vec2(0.47 * wide, 0.2 * tall + 0.04);
  float body = (1.0 - length(q)) * 0.08;
  best = max(best, body);
  vec2 q2 = (p - vec2(cx - 0.05 * wide, 0.12 * tall)) / vec2(0.4 * wide, 0.2 * tall + 0.04);
  lit = max(lit, min(body, (1.0 - length(q2)) * 0.08));
  // the flat base, and a band of shade along it
  lit = min(lit, (p.y - 0.06 * tall - 0.02) * 0.8);
  return min(best, p.y * 0.8);
}

/** How far inside a bank's heaps a point is: a heap or none in each cell along the bank; lit how far inside its lit part. */
float bankAt(vec2 p, int j, out float tallOut, out float litOut) {
  float best = -9.0;
  tallOut = 1.0;
  litOut = -9.0;
  float cu = floor(p.x);
  for (int k = -1; k <= 1; k++) {
    float cell = cu + float(k);
    float h1 = hash12(vec2(cell, float(j) * 7.1 + 1.3));
    if (h1 < (j == 0 ? 0.35 : 0.6)) {
      continue;
    }
    float h2 = hash12(vec2(cell, float(j) * 3.7 + 5.1));
    float h3 = hash12(vec2(cell, float(j) * 9.3 + 2.2));
    float wide = 0.6 + 0.4 * h2;
    float tall = 0.55 + 0.6 * h3;
    float cx = cell + 0.5 + (h1 - 0.65) * 0.5;
    float lit;
    float dd = heapAt(p, cx, wide, tall, cell * 1.7 + float(j) * 5.0, lit);
    if (dd > best) {
      best = dd;
      tallOut = tall;
      litOut = lit;
    }
  }
  return best;
}

/**
 * Cumulus round the horizon: a low bank of big heaps far apart, a few smaller ones higher, each in two flat tones
 * with a hard edge: each lobe lit from high on the left with a crescent of the shade colour on its far side, and a
 * band of shade along the flat underside. Returns (how far inside, how far inside the lit part).
 */
vec2 heapsAt(float az, float el) {
  float best = -9.0;
  float lit = -9.0;
  for (int j = 0; j < 2; j++) {
    float s = j == 0 ? 0.2 : 0.13;
    float base = j == 0 ? 0.012 : 0.2;
    // (three.js's azimuth runs to the left of the lens: turned round, so the light comes from the frame's left)
    vec2 p = vec2(-az / s + float(j) * 17.0, (el - base) / s);
    if (p.y < -0.2 || p.y > 1.6) {
      continue;
    }
    float tall;
    float l;
    float dd = bankAt(p, j, tall, l);
    if (dd > best) {
      best = dd;
      lit = l;
    }
  }
  return vec2(best, lit);
}

/**
 * One big heap of cumulus as a background painter lays it in a luminous void: a dome on a flat base, its outline a
 * run of rounded swellings of unequal size; lit on its upper part, the shade filling its lower part up to a
 * scalloped line (the undersides of the swellings above, each a curve hanging down, meeting the next in a point), the
 * swellings on the outline away from the light each turning into shade along a thin crescent. The shade lies inside
 * the heap, not as a copy offset under it; the base dissolves into the sky.
 * p in heap units (base at y = 0), aa a pixel in them. Returns (how much of it is here, how lit, how near the base).
 */
float domeOf(float x, float tall, float seed) {
  return tall * pow(max(0.0, 1.0 - x * x), 0.55) * (0.9 + 0.1 * sin(x * 2.7 + seed * 5.0));
}
vec3 bigHeapAt(vec2 p, float cx, float wide, float tall, float seed, float aa) {
  vec2 toLight = normalize(vec2(-0.5, 1.0));
  float hw = 0.5 * wide;
  float x = (p.x - cx) / hw;
  // inside the dome, under its swellings (a little narrower than they run, so the outline is all swellings)
  float shape = (domeOf(x * 1.22, tall, seed) * 0.84 - p.y) * 0.6;
  float rim = -9.0;
  float rimLit = -9.0;
  for (int i = 0; i < 13; i++) {
    float fi = float(i);
    float h = hash12(vec2(seed, fi * 2.3 + 0.7));
    // nine along the dome's edge
    float t = -0.92 + 1.84 * (fi + 0.5 + (h - 0.5) * 0.5) / 9.0;
    float r = (0.065 + 0.045 * hash12(vec2(seed * 1.9, fi + 4.0))) * wide * (0.65 + 0.35 * (1.0 - t * t));
    vec2 c = vec2(cx + t * hw * 0.86, max(domeOf(t, tall, seed) * 0.86 - r * 0.35, r * 0.75));
    if (i >= 9) {
      // and four bulging out low on the two sides, over the base, which is drawn in narrower
      float side = mod(fi, 2.0) * 2.0 - 1.0;
      float low = step(10.5, fi);
      r = (0.08 - 0.015 * low + 0.02 * h) * wide;
      c = vec2(cx + side * hw * (0.86 - 0.12 * low), tall * (0.26 - 0.15 * low));
    }
    float d = r - length(p - c);
    rim = max(rim, d);
    rimLit = max(rimLit, min(d, r - length(p - c - toLight * r * 0.32)));
  }
  // undercut: the base is narrower than the body, so the sides are swellings all the way down
  shape = min(shape, (0.62 + 0.5 * p.y / tall - abs(x)) * hw * 0.6);
  shape = max(shape, rim);
  shape = min(shape, p.y + aa);
  float k = smoothstep(-aa, aa, shape);
  // the shade's line: a run of curves hanging down, meeting in points, about two fifths of the way up
  float sw = 0.17 + 0.05 * hash12(vec2(seed, 61.0));
  float sx = (p.x - cx) / (sw * wide) + seed * 0.37;
  float line = tall * (0.2 + 0.1 * sqrt(max(0.0, 1.0 - x * x))) - tall * 0.06 * abs(sin(sx * 3.14159));
  float lit = smoothstep(-aa * 1.5, aa * 1.5, p.y - line);
  // on the outline, a swelling turned from the light shades along its far side
  float onRim = smoothstep(-aa, aa, rim) * (1.0 - smoothstep(-aa, aa, (domeOf(x * 1.22, tall, seed) * 0.84 - p.y) * 0.6 - 0.01));
  lit *= mix(1.0, smoothstep(-aa * 1.5, aa * 1.5, rimLit), onRim);
  // the base: flat, dissolving into the sky over its lowest part
  k *= smoothstep(0.0, 0.12 * tall, p.y);
  return vec3(k, lit, 1.0 - smoothstep(0.0, 0.3 * tall, p.y));
}

/**
 * The void's clouds: one low bank of big heaps far apart, most of them toward the light (azimuth uCloudAz, the
 * frame's left), a few elsewhere. Returns (how much cloud, how lit, how near a base).
 */
vec3 bigHeapsAt(float az, float el, float px) {
  float s = 0.24;
  vec2 p = vec2(-az / s, (el - 0.004) / s);
  if (p.y < -0.05 || p.y > 0.9) {
    return vec3(0.0);
  }
  float aa = px / s;
  vec3 best = vec3(0.0);
  float cu = floor(p.x);
  for (int k = -1; k <= 1; k++) {
    float cell = cu + float(k);
    // toward the light most cells hold a heap; away from it few do
    float da = (cell + 0.5) * s + uCloudAz;
    float want = 0.18 + 0.72 * exp(-da * da / 0.5);
    float h1 = hash12(vec2(cell, 31.3));
    if (h1 > want) {
      continue;
    }
    float h2 = hash12(vec2(cell, 5.1));
    float h3 = hash12(vec2(cell, 2.2));
    float wide = 0.5 + 0.2 * h2;
    float tall = 0.42 + 0.22 * h3;
    float cx = cell + 0.5 + (hash12(vec2(cell, 8.8)) - 0.5) * 0.3;
    vec3 h = bigHeapAt(p, cx, wide, tall, cell * 1.7 + 3.0, aa);
    if (h.x > best.x) {
      best = h;
    }
  }
  return best;
}

/**
 * Thin streaks of high cloud: long, tapering at both ends, a little slanted, hard-edged, with a thin line of the
 * shade colour along the underside. Returns (how far inside, in sine of elevation; 1 on the underside).
 */
vec3 streaksAt(float az, float el) {
  vec2 g = vec2(-az / 0.5, el / 0.05);
  // a pixel's height in these units (worked out before the loop, where every pixel still runs together)
  float px = max(fwidth(g.y), 1e-5);
  vec2 c = floor(g);
  float best = -1e4;
  float under = 0.0;
  float thick = 0.0;
  for (int k = -1; k <= 1; k++) {
    vec2 cc = c + vec2(float(k), 0.0);
    if (hash12(cc + 41.0) < 1.0 - uClouds * 0.8) {
      continue;
    }
    float len = 0.18 + 0.32 * hash12(cc + 7.0);
    float x0 = cc.x + 0.5 + (hash12(cc + 3.0) - 0.5) * 0.5;
    float y0 = cc.y + 0.3 + 0.4 * hash12(cc + 5.0);
    float dx = (g.x - x0) / len;
    if (abs(dx) > 1.0) {
      continue;
    }
    float th = (0.035 + 0.06 * hash12(cc + 11.0)) * (1.0 - dx * dx);
    float dy = g.y - y0 - dx * 0.25 * (hash12(cc + 13.0) - 0.5);
    // in pixels: inside the streak by how many, and how thick it is there
    float inside = (th - abs(dy)) / px;
    if (inside > best) {
      best = inside;
      thick = th / px;
      under = dy < -th * 0.35 ? 1.0 : 0.0;
    }
  }
  return vec3(best, under, thick);
}
void main() {
  vec3 d = normalize(vDir);
  float el0 = d.y;
  // over a mirror floor, below the horizon is the sky above it, seen in the floor, a little rippled round the ring
  bool mirrored = uReflect > 0.0 && d.y < 0.0;
  float fr = 1.0;
  float band = 0.0;
  float gk = 0.0;
  float joint = 0.0;
  if (mirrored) {
    vec3 fp = cameraPos + d * (cameraPos.y / max(-d.y, 1e-4));
    vec2 tilt;
    band = rippleAt(fp.xz, tilt, gk);
    joint = slabJoint(fp.xz);
    fr = fresnelOf(-d.y, uReflectF0, uReflect) * uFloorLay.y * (1.0 - 0.25 * joint);
    d = reflect(d, normalize(vec3(tilt.x, 1.0, tilt.y)));
    d.y = max(abs(d.y), 1e-4);
  }
  float el = d.y;
  // a pixel's height in sine of elevation, found while every pixel still runs together (a derivative of something
  // cut off at a bank's edge would be the cut, not the pixel)
  float pxEl = max(fwidth(el), 1e-6);
  // the dome: deep overhead, pale toward the horizon, the land's glow below it
  float t = pow(clamp(el, 0.0, 1.0), uSkyCurve);
  vec3 c = mix(uHorizon, uZenith, t);
  if (el < 0.0) {
    c = mix(uHorizon, uGround, smoothstep(0.0, uGroundSoft, -el));
  }
  // the sun or the moon, and the glow round it
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  c += uSunGlow * (pow(s, 8.0) * 0.35 + pow(s, 90.0) * 0.6);
  c = mix(c, uSunGlow * 1.3 + vec3(0.1), smoothstep(1.0 - uSunSize * 1.15, 1.0 - uSunSize, s));
  // painted clouds, hard-edged in two flat tones: heaps of cumulus round the horizon (when the sky has them), and
  // thin streaks of high cloud
  if (uClouds > 0.0 && el > 0.0) {
    float az = atan(d.x, d.z);
    if (uCumulus > 1.5) {
      vec3 hp = bigHeapsAt(az, el, pxEl);
      // the lit tops brighter than paper, the shade a lilac deepening a little toward the flat base
      vec3 shadeC = mix(uCloudShade, uCloudShade * vec3(0.9, 0.9, 0.97), hp.z);
      vec3 cc = mix(shadeC, uCloudLit * uCloudGain, hp.y);
      c = mix(c, cc, hp.x);
    } else if (uCumulus > 0.5) {
      vec2 hp = heapsAt(az, el);
      // (a bank's edge, where the heaps' distance jumps, is a cut, not an edge: the smoothing no wider than a pixel
      // or two, or the cut itself prints as a dashed line across the sky)
      float aa = min(fwidth(hp.x), pxEl * 10.0) * 0.8 + 1e-4;
      float shape = smoothstep(-aa, aa, hp.x);
      float la = min(fwidth(hp.y), pxEl * 10.0) * 0.8 + 1e-4;
      vec3 cc = mix(uCloudShade, uCloudLit * uCloudGain, smoothstep(-la, la, hp.y));
      // the lowest heaps melt into the glow of the horizon
      shape *= smoothstep(0.0, 0.02 + uCloudLow, el);
      c = mix(c, cc, shape);
    }
    if (el > 0.06) {
      vec3 st = streaksAt(az, el);
      // a hard edge a pixel wide; where a streak thins under two pixels (its tapering ends) it lets go, rather than
      // breaking into a dotted line
      float shape = clamp(st.x + 0.5, 0.0, 1.0) * smoothstep(1.0, 2.5, st.z) * smoothstep(0.06, 0.16 + uCloudLow, el);
      vec3 cc = mix(uCloudLit * mix(1.0, uCloudGain, 0.6), mix(uCloudLit, uCloudShade, 0.7), st.y);
      c = mix(c, cc, shape * 0.92);
    }
  }
  if (uHills > 0.0) {
    // two ranges of hills round the horizon: a far blue one, and a near one wooded in clumps,
    // each clump lit on its upper side, the valley between them lost in the air
    float az = atan(d.x, d.z);
    float far = uHillHeight * (1.15 + 0.45 * sin(3.0 * az + 1.0) + 0.25 * sin(7.0 * az + 2.0) + 0.1 * sin(17.0 * az));
    float near = uHillHeight * (0.55 + 0.3 * sin(5.0 * az + 2.0) + 0.15 * sin(11.0 * az + 0.5));
    // the trees along the near ridge: a row of rounded tops
    float tq = az * 260.0;
    float tf = fract(tq) - 0.5;
    float tree = sqrt(max(0.0, 0.25 - tf * tf)) * 0.9 * (0.6 + 0.8 * hash12(vec2(floor(tq), 3.0)));
    near += uHillHeight * 0.09 * tree;
    if (el < far) {
      float k = smoothstep(far - uHillHeight * 0.9, far, el);
      c = mix(uHillFar * 0.92, uHillFar, k);
    }
    if (el < near) {
      // the wood in soft masses: the upper side of each mass lit, its underside in the green shade,
      // the whole range paler toward its foot where the valley's air lies
      vec2 hq = vec2(az * 38.0, el * 95.0);
      float m = fbm(hq);
      float top = m - fbm(hq + vec2(0.0, 0.45));
      float litK = smoothstep(0.0, 0.07, top) * smoothstep(0.35, 0.5, m);
      vec3 cl = mix(uHillShade, uHillLit, litK);
      cl *= 0.94 + 0.1 * vnoise(hq * 4.0);
      cl = mix(cl, uHillFar, 0.2 + 0.55 * smoothstep(near - uHillHeight * 0.2, near - uHillHeight * 1.1, el));
      c = cl;
    }
  }
  if (uStars > 0.0 && el > 0.05) {
    vec2 q = vec2(atan(d.z, d.x) * 180.0, el * 300.0);
    float h = hash12(floor(q));
    float star = step(0.997, h) * smoothstep(0.3, 0.0, length(fract(q) - 0.5));
    c += vec3(star) * uStars * smoothstep(0.05, 0.4, el);
  }
  // a glow along the horizon, brighter than paper, as if the light of the place came from there
  c *= 1.0 + uBloom * exp(-abs(el) * uBloomWidth);
  c *= uGain;
  if (mirrored) {
    // the floor's own colour where it gives back little (looking down at it), the sky where it grazes
    c = mix(floorTint(el0, band, joint), c * (1.0 + 0.1 * band), fr) + uRingGlow * gk;
  }
  // a thin line of light where the floor meets the sky
  c += vec3(uHorizonLine) * exp(-abs(el0) / 0.0016);
  if (uPass == 2) {
    // seen in wet ground or a polish: the sky whole, as if it lay at the floor (no fading with height)
    oCol = vec4(c, 1.0);
    oInfo = vec4(0.0);
    return;
  }
  oCol = vec4(c, 1.0);
  // far away, facing the lens, a piece of its own (no line, no occlusion)
  oInfo = vec4(0.5, 0.5, uId, -vV.z);
}
`;

/** What the sky of a set looks like. */
export type SkySpec = {
  zenith: string;
  horizon: string;
  /** below the horizon, where no set covers it */
  ground: string;
  /** toward the sun (or the moon), world space */
  sunDir: [number, number, number];
  sunGlow: string;
  sunSize?: number;
  /** how much brighter than paper white the dome is (a luminous void is) */
  gain?: number;
  /** cover, 0 clear to 1 overcast */
  clouds?: number;
  cloudLit?: string;
  cloudShade?: string;
  stars?: number;
  /** hills round the horizon: the near range's lit and shaded green, the far range's colour, and how high they stand (radians) */
  hills?: { lit: string; shade: string; far: string; height: number };
  /** a mirror floor: the sky below the horizon seen in it */
  mirror?: MirrorSpec;
  /** a glow along the horizon: how much brighter than the gradient it is there */
  bloom?: number;
  /** how quickly the glow fades going up from the horizon (per sine of elevation) */
  bloomWidth?: number;
  /** how quickly the zenith's colour comes in going up: below 1 it fills the sky early (default 0.55) */
  curve?: number;
  /** how much brighter than paper the clouds' lit tops are */
  cloudGain?: number;
  /** how high (in sine of elevation) the clouds keep off the horizon */
  cloudLow?: number;
  /** how far below the horizon (in sine of elevation) the ground's colour takes over: wide for a void with no horizon */
  groundSoft?: number;
  /** clouds as hard-edged cumulus in two flat tones, the lit body over the shade colour underneath */
  cumulus?: boolean;
  /**
   * cumulus as a few big heaps in one low bank, lit caps over shade inside each heap, the base dissolving (a void's
   * sky), most of them toward this azimuth (radians, positive to the frame's left of the set's own lens)
   */
  bigHeaps?: number;
};

export const skyMaterial = (s: SkySpec) =>
  new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    // both sides: the floor's mirror sees the dome through a lens turned inside out, which turns its faces round
    side: DoubleSide,
    depthWrite: true,
    uniforms: {
      uZenith: { value: hex(s.zenith) },
      uHorizon: { value: hex(s.horizon) },
      uGround: { value: hex(s.ground) },
      uSunDir: { value: new Vector3(...s.sunDir).normalize() },
      uSunGlow: { value: hex(s.sunGlow) },
      uSunSize: { value: s.sunSize ?? 0 },
      uClouds: { value: s.clouds ?? 0 },
      uCloudLit: { value: hex(s.cloudLit ?? "#ffffff") },
      uCloudShade: { value: hex(s.cloudShade ?? "#d9d2ea") },
      uStars: { value: s.stars ?? 0 },
      uGain: { value: s.gain ?? 1 },
      uHills: { value: s.hills ? 1 : 0 },
      uHillLit: { value: hex(s.hills?.lit ?? "#000000") },
      uHillShade: { value: hex(s.hills?.shade ?? "#000000") },
      uHillFar: { value: hex(s.hills?.far ?? "#000000") },
      uHillHeight: { value: s.hills?.height ?? 0 },
      ...mirrorUniforms(s.mirror),
      uHorizonLine: { value: s.mirror?.line ?? 0 },
      cameraPos: { value: new Vector3() },
      uBloom: { value: s.bloom ?? 0 },
      uBloomWidth: { value: s.bloomWidth ?? 12 },
      uSkyCurve: { value: s.curve ?? 0.55 },
      uCloudGain: { value: s.cloudGain ?? 1 },
      uCloudLow: { value: s.cloudLow ?? 0 },
      uGroundSoft: { value: s.groundSoft ?? 0.08 },
      uCumulus: { value: s.bigHeaps !== undefined ? 2 : s.cumulus ? 1 : 0 },
      uCloudAz: { value: s.bigHeaps ?? 0 },
      uId: { value: pieceOf(0, 0, 0) },
      uPass: SHARED_LIGHT.uPass,
    },
  });

export const toVec3 = hex;
export const IDENTITY = new Matrix4();
