import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  DataTexture,
  DepthTexture,
  DoubleSide,
  GLSL3,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  LinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  SphereGeometry,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { lineFloor, screenKeyNow, setScreenKey, toRgb } from "../cel";
import { type Digest, digest, digestBytes, digestKey, digestNumber, digestString } from "../digest";
import { LINE as HOUSE_LINE, setFramePx } from "../pen";
import { styleNow } from "../style";
import { printHouse, setHouseKeyLight } from "./house";
import { type Mesh as Built, CARD, MARK, normalsOf, PAINT } from "./mesh";
import { type Material, MATERIALS, materialOf } from "./material";
import { GROUPS, ID } from "./outfit";

/**
 * Printing a modelled figure back into the drawing, as a cel and not as a
 * lit model. Everything happens on an offscreen WebGL canvas under an
 * orthographic lens that is the 2D context's own transform, so the picture
 * lands pixel for pixel where the drawn body would have been, mirrored,
 * leaning and scaled with it, and nothing foreshortens:
 *
 *   1. cel: each piece in its fill and, alongside, its one shadow tone (the
 *      same hexes the drawn body uses), with where N.L says it turns from the
 *      key. Metal keeps its plates to three tones (fill, shade, one hard
 *      streak where the light glances off); leather is a step darker with a
 *      sheen and a stitch. Long skirts get drape folds. A cape's lining is
 *      its inside, in shadow. Alongside: the piece's number, its normal, its
 *      depth, its ink.
 *   2. shadow: where the shadow falls is designed, not lit. Before the cel
 *      pass the figure (and a stand-in for the drawn head and its hair) is
 *      printed from the key's side into a depth map; a pixel the key cannot
 *      see is in shadow, so the head shadows the collar, an arm the side under
 *      it, a jacket the shirt below its hem. Where nearer cloth stands over
 *      the surface round a pixel (under a lapel, in an armpit, between the
 *      legs) it is a crevice and in shadow too, and so is a valley in the
 *      cloth. That mask is blurred within each piece and cut again at half:
 *      the shadow's shapes come out large, rounded and in one piece, the way
 *      they are drawn, never stepping with the mesh.
 *   3. line: an edge wherever the figure meets the paper, one piece meets
 *      another, a nearer part crosses a farther one or the cloth folds
 *      sharply or folds inward into a valley. On video the pen is the
 *      screen's: the outline 1.6 to 2.6 pixels on a 1080 frame whatever the
 *      shot, inner lines finer, every line a little finer where the light
 *      hits, each in the darker shade of its own fill. On a manga page the
 *      weights follow the head as they always did. Edges are found one pixel
 *      wide, then grown to their weight by a distance search along rows and
 *      down columns, with soft edges. A backlit set lays a band of its light
 *      inside the outline on the side facing the key, under the line.
 *
 * Only the figure's own rectangle is read back, and drawn onto the 2D canvas
 * filtered down from the finer print.
 */

/** Toward the key light, in figure space (y up): ahead of the figure, above it, toward the lens; the drawn body's KEY. */
const LIGHT = new Vector3(0.6, 0.8, 0.55).normalize();
const HOUSE_LIGHT = LIGHT.clone();

/**
 * Light the next prints from `dir` (figure space: toward the light, x the way the figure faces), so a figure stands
 * in the light of a set built in 3D (set3d/); `null` puts back the house light.
 */
export const setKeyLight = (dir: readonly [number, number, number] | null) => {
  setHouseKeyLight(dir);
  if (dir === null) {
    LIGHT.copy(HOUSE_LIGHT);
    return;
  }
  LIGHT.set(dir[0], dir[1], dir[2]).normalize();
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** How far the light's view of a surface is flattened top to bottom: a little, so tops and undersides still turn. */
const FLATTEN = 0.8;
/** Where the shadow starts, as N.L: wide enough that every turned side is in shadow. */
const TERMINATOR = 0.32;
/** How far a torso's light turns from its cut toward a round section (see CEL_FRAG). */
const ROUND = 0.85;
/**
 * And how much of its tip up it keeps there (a torso's shadow runs down it more than across it); turned down, as a
 * hem flares, it keeps none, so the hem's facets do not saw the shadow's edge.
 */
const ROUND_TIP = 0.5;
/** How far a backlit set's rim goes toward its own colour, inside the line on the side facing the light. */
const RIM_STRENGTH = 0.75;
/** Depth is written as 0..1 over this many head radii either side of the figure's middle. */
const DEPTH_SPAN = 8;
/** Line weights, as the drawn body's: the outline, a line inside the figure, a fold. */
const WEIGHT = { outline: 1.6, inner: 0.95, fold: 0.75 } as const;
/** The heaviest half line, in head radii: the outline on the shadow side. */
const HALF = (HOUSE_LINE * WEIGHT.outline * 1.45) / 2;
/**
 * The screen's pen (video): half the outline's width in pixels of a 1080-wide frame, the head's weight held
 * between these, and the same for a line inside the figure and a drape fold.
 */
const PEN = { outline: [0.8, 1.3], inner: [0.55, 0.7], fold: 0.6 } as const;
/**
 * Print up to this many times finer than the canvas and let drawImage filter it down: the antialiasing. (SUPER and
 * BUDGET lowered from 2 and 900 000 in December 2026 to render faster, with no difference the art director could see on
 * small and middle figures; FLOOR stays at 1.5, since at 1.25 a close-up's thin armour lines broke into dashes.)
 */
const SUPER = 1.75;
/** Never print coarser than this, however much of the frame the figure fills. */
const FLOOR = 1.5;
/** Between the two, the finest print that stays inside this many pixels. */
const BUDGET = 700_000;
const MAX_SIDE = 4096;

/** The key's depth map: its side, and how far behind what the key sees a surface must be to be in its shadow (head radii). */
const SHADOW_MAP = 1024;
const SHADOW_BIAS = 0.03;
/**
 * On the screen only what stands well off a surface casts on it (an arm, the head, a hand): a lapel or a pocket flap
 * lying on the coat would cast a ragged sliver the drawing has no use for.
 */
const SHADOW_BIAS_SCREEN = 0.08;
/**
 * The shirt showing in a V between lapels or a vest's fronts is a narrow inset of white: on the screen the form's
 * line turns it to shade only when it is turned well past that line (`slack`, as N.L), and only a caster standing
 * further off it than the lapels beside it do (`clear`, head radii: the head) shadows it, so it reads white below a
 * short shadow under the chin instead of a grey strip from collar to button. Its shadow on the screen is only what
 * the key cannot see and a band `band` wide (head radii) along a lapel's edge where the lapel stands between it and
 * the key, rounded by a blur `sigma` wide (head radii) before it is cut: flat white with one crisp shadow.
 */
const INSET = { slack: 0.22, clear: 0.14, band: 0.05, sigma: 0.1 } as const;
/** A crevice: nearer cloth standing this far (head radii) over the surface round a pixel, on a ring this wide, on this share of it. */
const CREVICE = { ring: 0.12, near: 0.04, share: 0.35 } as const;
/** The mask's blur, in head radii: what rounds the shadow's shapes. */
const SIGMA = 0.05;
/** The drawn head's stand-in: its radii as shares of the head's radius, and the hair over it. */
const HEAD_PROXY = { r: [0.82, 0.98, 0.8], hair: 1.12 } as const;

/**
 * On video, how firm a line inside a figure must be to be drawn at all: a crease between facets by how far its
 * normals part (0 to 1 of the crease's full weight), a fold by its valley's depth (the page draws from 1.6). Below
 * these a line flickers along its length into dots.
 */
const INNER_FIRM = { crease: 0.5, valley: 2.3 } as const;
/** Segment slots: upper and lower bone of the left arm, the right arm, the left leg, the right leg. */
const LIMB_SEGS = 8;
/**
 * On the screen an arm raised (its upper bone rising by `raised`, as the rise of its unit direction) has the root of
 * its sleeve, the first `root` of the bone, set back from the lens by up to `back` (figure units): the root's
 * underside, stretched down past the armpit, otherwise stands through a cape or a robe lying over the shoulder as a
 * flap of sleeve. The cloth over the shoulder covers the root, and the sleeve comes out from under it.
 */
const SLEEVE_ROOT = { raised: [0.1, 0.6], root: [0.12, 0.4], back: 0.2 } as const;
const CEL_VERT = `
precision highp float;
in vec3 position;
in vec3 normal;
in vec3 fill;
in vec3 shade;
in vec3 ink;
in float pid;
in float aBias;
in vec4 aPlate;
in float aRidge;
in vec3 aRound;
in vec4 aLame;
in float aLimb;
in vec3 aDrape;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 uLight;
uniform float uVideo;
uniform vec3 uSegA[${LIMB_SEGS}];
uniform vec3 uSegB[${LIMB_SEGS}];
uniform vec4 uSegF[${LIMB_SEGS}];
flat out float vLimb;
out float vDrape;
out vec2 vDrapeAt;
out vec2 vDrapeWay;
out vec3 vN;
out vec3 vW;
out vec3 vP;
out vec3 vFill;
out vec3 vShade;
out vec3 vInk;
out float vId;
out float vZ;
out float vBias;
out float vPlate;
out float vPlateV;
out float vPlateLen;
out float vRidge;
out vec3 vRound;
out vec4 vLame;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vLimb = aLimb;
  // hanging cloth (DRAPE): how far down it, and the way out from its middle there, as it was cut and as it stands
  // now, with the way round it across the picture
  vDrape = aDrape.x;
  vDrapeAt = aDrape.yz;
  vec3 out1 = mat3(modelMatrix) * vec3(aDrape.y, 0.0, aDrape.z);
  vec3 round1 = mat3(modelMatrix) * vec3(aDrape.z, 0.0, -aDrape.y);
  vDrapeWay = vec2(out1.x / max(length(out1.xz), 1e-4), round1.x);
  vLame = vec4(mat3(modelMatrix) * aLame.xyz, aLame.w);
  // across a plate, counted from its edge on the key's side of the picture: the way round it the normal turns
  vPlate = -1.0;
  vPlateV = aPlate.z;
  vPlateLen = aPlate.w;
  if (aPlate.x >= 0.0) {
    vec3 across = mat3(modelMatrix) * vec3(cos(aPlate.y), 0.0, -sin(aPlate.y));
    vPlate = across.x * uLight.x > 0.0 ? 1.0 - aPlate.x : aPlate.x;
  }
  vRidge = aRidge < 0.0 ? -1.0 : aPlate.x >= 0.0 && vPlate != aPlate.x ? 1.0 - aRidge : aRidge;
  vW = w.xyz;
  vP = position;
  vN = mat3(modelMatrix) * normal;
  vFill = fill;
  vShade = shade;
  vInk = ink;
  vId = pid;
  // a raised arm's sleeve root set back under the cloth over the shoulder (SLEEVE_ROOT), on the screen
  int piece = int(round(pid));
  int arm = int(round(aLimb));
  if (uVideo > 0.5 && (arm == 1 || arm == 2) && (piece == ${ID.sleeveL} || piece == ${ID.sleeveR})) {
    int j = (arm - 1) * 2;
    if (uSegF[j].w >= 0.0) {
      vec3 ab = uSegB[j] - uSegA[j];
      float l2 = max(dot(ab, ab), 1e-6);
      float raised = smoothstep(${SLEEVE_ROOT.raised[0].toFixed(2)}, ${SLEEVE_ROOT.raised[1].toFixed(2)}, ab.y / sqrt(l2));
      float t = dot(w.xyz - uSegA[j], ab) / l2;
      w.z -= ${SLEEVE_ROOT.back.toFixed(3)} * raised * (1.0 - smoothstep(${SLEEVE_ROOT.root[0].toFixed(2)}, ${SLEEVE_ROOT.root[1].toFixed(2)}, t));
    }
  }
  vZ = w.z;
  vBias = aBias;
  vRound = mat3(modelMatrix) * aRound;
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

/** Each material as the number the shaders read from the material table. */
const MAT = { cloth: 0, metal: 1, leather: 2, fur: 3, skin: 4 } as const satisfies Record<Material, number>;

/** Bare skin when nobody registered it otherwise: the hands, the legs, the neck. */
const SKIN_BY_DEFAULT: number[] = [ID.handL, ID.handR, ID.legL, ID.legR, ID.neck];

const MATERIAL_OF = `
int materialOf(int id) {
  return int(round(texelFetch(tMat, ivec2(id, 0), 0).r * 255.0));
}
`;

/** The shadow and gloss flags the cel pass leaves in its shade target's alpha. */
const DARK_BIT = 128;
const GLOSS_BIT = 64;

/**
 * A limb on video: its side turned to the body's midline is pushed into shadow, by `depth` of N.L as the normal
 * turns `from`..`to` of the way toward it; the leg in shadow (away from the key, see uFarSide) moves its shadow line
 * up by `far` and keeps no lit side of its own, so only what turns well to the key stays lit on it.
 */
const LIMB_INNER = { from: 0.1, to: 0.6, depth: 0.4, far: 0.35 } as const;
/** A key turned to one side of the body by more than this (its sideways component along the hips) puts the leg on the other side in shadow. */
const KEY_SIDE = 0.15;

/**
 * A limb's shadow on video, drawn as a key animator draws one rather than lit from the limb's normals. The side
 * away from the key is chosen once for each bone (toward the body's middle when the key lies along the bone), and
 * the shadow is a band running in from the limb's outline on that side. On each bone it is a leaf, never a stripe of
 * one width: its share of the limb's width is `arm` or `leg` times a profile along the bone, `root` of it at the
 * shoulder or the hip (arm, leg), swelling to `swell` of it over `swellAt` of the bone, easing to `joint` of it at the
 * elbow or the knee from either side and to `cuff` at the wrist or the ankle, so its edge curves and pinches at the
 * joint. There a wedge of shadow `notch` of the width deep (straight to fully bent, the straight limb's floor at least)
 * and `notchLen` long either side (figure units: a quarter of a head's radius at least) runs from the inside of the
 * bend; on the band's own side it runs on past the band's edge, so even a straight limb breaks at its elbow or knee.
 * From the wedge's tip a fold line (the pen's fold weight) crosses `crease` of the limb's width, tapering out and
 * bowing `bow` of the wedge's length toward the hand or the foot. A painted shadow bias (the mesh's `bias`) widens the
 * band by `bias` of it (a bias of -0.3 under an elbow takes 0.18 more of the width). Bare skin's band is `skin` of
 * the width times the same profile. A limb on the side of the body
 * away from the key is in shadow all over, so the far arm, the far side of the torso and the far leg read as one
 * shadow and the near limbs as lit forms with one shaped band each.
 */
const LIMB_BAND = {
  arm: 0.3,
  leg: 0.32,
  root: [0.6, 0.75],
  swell: 1.35,
  swellAt: [0.45, 0.65],
  joint: 0.9,
  cuff: 0.85,
  notch: [0.15, 0.32],
  notchLen: 0.24,
  notchMin: 0.25 * 1.27,
  crease: 0.4,
  bow: 0.35,
  bias: 0.6,
  skin: 0.35,
} as const;
/**
 * Cloth that hangs on video (a skirt or a robe below the waist, a cape), drawn as a key animator draws it rather
 * than lit from its normals. The side away from the key is chosen once for the figure; the shadow is a band running
 * in from the outline on that side, `waist` of the half-width at the top widening to `hem` at the hem. Round the
 * cloth stand `folds` fold wedges, each rising from the hem `len` of the way up (a share of the cloth's length, by
 * fold), `wide` across at the hem (radians round the cloth) and tapering to a point; each is shade on its side away
 * from the key with a fine line down its other edge, from the hem to `line` of its length; at its foot the hem is
 * notched `notch` of the length deep and `notchWide` of the wedge's width across, so the fold breaks the outline.
 */
const DRAPE = { waist: 0.15, hem: 0.45, folds: 6, len: [0.3, 0.5], wide: [0.16, 0.26], line: 0.85, notch: 0.045, notchWide: 0.7, lean: 0.2 } as const;
/** The cel pass's code for hanging cloth (see LIMB_CODE): past every limb's. */
const DRAPE_CODE = 8;
/**
 * Hanging cloth under what lies over it at its top (a belt, a sash, a coat's hem, an arm): in shadow for `reach`
 * (figure units) below it, unless that stands more than `gap` further from the lens.
 */
const DRAPE_CAST = { reach: 0.14, gap: 0.05 } as const;
/**
 * A leg under hanging cloth (a skirt, a coat's hem): the cloth's shadow straight down it for `reach` (figure units:
 * 0.18 of a head's radius), `lit` of that on the leg's side toward the key and `shade` of it on the side away.
 */
const LEG_CAST = { reach: 0.18 * 1.27, lit: 0.75, shade: 1.25 } as const;
/**
 * The cel pass marks a limb's pixels by its alpha: 1 - (code + 1) / LIMB_CODE, the code being the limb (0..3 as the
 * slots go) plus 4 within RIM_ACROSS of the limb's own outline as the lens sees it; 1 off the limbs.
 */
const LIMB_CODE = 32;
/** How far across a limb (0 down its middle, 1 at its outline) a pixel counts as on the limb's own outline. */
const RIM_ACROSS = 0.72;
/** Which limb a cel pass pixel is on (-1 for none), and whether it lies along the limb's own outline, from its colour's alpha. */
const LIMB_OF = `
int limbCode(float a) {
  return a > 0.99 ? -1 : int(round((1.0 - a) * ${LIMB_CODE}.0)) - 1;
}
int limbOf(float a) {
  int c = limbCode(a);
  return c < 0 || c >= ${DRAPE_CODE} ? -1 : c - (c / 4) * 4;
}
bool drapeOf(float a) {
  return limbCode(a) == ${DRAPE_CODE};
}
bool limbRim(float a) {
  int c = limbCode(a);
  return c >= 4 && c < ${DRAPE_CODE};
}
`;
/**
 * Which limbs are on the body's shadow side (LIMB_BAND): those across the picture from the key, when the hips' line
 * runs at least `broad` across the picture and the key at least `key` across it.
 */
const LIMB_SIDE = { broad: 0.3, key: 0.2 } as const;
/**
 * The shadow a piece standing in front of a limb casts on it, on video: a band along that piece's edge on the side
 * away from the key and below it (the key's way across the picture turned `up` of the way toward straight up, so a
 * coat's hem casts down the leg under a key from the side as well), this deep (figure units) where the limb faces
 * the key and where it turns from it, so under a coat's hem the shadow runs deeper down the leg's shadow side and
 * joins its band in one shape; a piece only casts when it stands `gap` nearer the lens than the limb.
 */
const LIMB_CAST = { lit: 0.3, shade: 0.55, gap: 0.03, up: 0.8 } as const;
/**
 * The cloth an arm lies over, on video: in shadow for `reach` (figure units) out from the arm's contour wherever the
 * arm stands at least `gap` nearer the lens and lies toward the key from it or beside it (the way to the arm at most
 * `side` against the key's way across the picture), so the arm's own shadow side and the coat beside it read as one
 * shape either side of the arm's line, as the crevice between a sleeve and the body is drawn.
 */
const ARM_SHADE = { reach: 0.14, gap: 0.02, side: -0.35 } as const;
/**
 * An ermine collar on video, drawn instead of shaded: its lower edge is cut into pointed tufts `spacing` apart along
 * the roll (figure units, wandering by `jitter` of that), each `len` of the strip below `cut` long (cut as a normal's
 * downward share; the top edge the same, shallower, above `top`), its point hooked `hook` of a spacing outward from
 * the body, its sides swelling and its tip curving out; the shadow is one shape over the roll's lower part, below
 * `shade` (a normal's upward share), its top edge one scallop per `clump` (figure units) along the roll, `scallop`
 * lower at a clump's middle, and the side turned from the key, its edge there in lobes `lobes` apart (as a normal's
 * upward share) and `edge` deep (as N.L), one per tuft stacked up the roll; and roughly every
 * `every`th tuft carries a black tail, a teardrop `tail` wide and tall (figure units) with its point up, in place of
 * the modelled spots (`color`, flagged by geometryOf `fur`).
 */
const ERMINE = {
  clump: 0.5,
  shade: -0.3,
  scallop: 0.15,
  lobes: 0.45,
  edge: 0.3,
  spacing: 0.2,
  jitter: 0.3,
  len: [0.55, 1.0],
  cut: 0.45,
  top: 0.8,
  hook: 0.3,
  every: 0.3,
  tail: [0.075, 0.16],
  color: [26, 26, 34],
  roll: -2,
  spot: -1,
  band: -3,
  foot: 0.16,
  bandShade: 0.2,
  tailAt: 0.27,
} as const;

/**
 * The ermine roll's edge on video: rounded lobes `wide` apart along the roll (figure units, the width wandering by
 * `wander` of a lobe), hanging `deep` of the way down its underside past ERMINE's `cut` (0.65 to 1: 0.08 to 0.13 of a
 * head's radius on the screen), so 5 to 7 lobes across a king's shoulders, not a row of teeth; the top in smaller
 * lobes `topWide` apart, `topDeep` of its top share high.
 */
const ROLL_LOBE = { wide: 0.75, wander: 0.18, deep: [0.65, 1.0], topWide: 0.38, topDeep: 0.8 } as const;
/**
 * The head's shadow on the roll under the chin: `wide` of the head's radius either side of the chin, set `shift` of
 * it away from the key, bitten down from the roll's top to `low` (the normal's upward share) at its middle, its
 * bottom rounded as a U (`round`: the power of its edge's curve).
 */
const ROLL_CHIN = { wide: 0.5, shift: 0.25, low: -0.05, round: 2.5 } as const;

/**
 * A plate's streak on video, where the key glints back at the lens: down the plate where its normal turns, round
 * the plate, to the half way between the key and the lens, on the key's half of it; `half` wide either side
 * (figure units) at its widest, from `top` to `bottom` of the plate's length and tapering to points at both, its
 * colour `white` of the way to white. Beside it on the shadow side, `gap` off, a `hair` wide hairline a third as
 * long (`hairAt`). The ridge down a breastplate's middle reads as an edge standing up: a `ridge` wide lit line on
 * its key side and its ink on the side away. On the screen the streak is a hard-edged shape `lens` of the way from the
 * plate's colour to white, and only on a plate at least `long` from top to foot (1.2 head radii: a breastplate, a
 * backplate, a greave's shin): on a shorter one (a sabaton's toe, a gauntlet's cuff, a knee cop, 0.4 to 0.9 of a head's
 * radius) it is a white oval, a glint, which only the sword has. Down the
 * breastplate's streak on its shadow side runs one band in the plate's shadow tone, `band` wide (figure units) but
 * never under `bandPx[0]` or over `bandPx[1]` pixels at its widest.
 */
/** How far a plate's normal turns from one edge to the other, taken as the same for every plate (radians). */
const PLATE_RANGE = 2.2;
const STREAK = {
  half: 0.09,
  top: 0.14,
  bottom: 0.8,
  white: 0.75,
  gap: 0.12,
  hair: 0.022,
  hairAt: [0.42, 0.64],
  ridge: 0.038,
  lens: 0.85,
  long: 1.2 * 1.27,
  band: 0.04 * 1.27,
  bandPx: [4, 6],
} as const;
/** The mask's blur group of lame k (1..63): past every piece number, so each lame is a group of its own. */
const LAME_GROUP = 160;
/**
 * How the cel pass numbers lames and narrow pieces for the mask (the low six bits of its shade target's alpha): lames
 * 1..55, narrow pieces the 8 after. Each is a group of its own in the mask's blur and has no crevice; a narrow piece
 * takes no cast shadow either, so its one tone is its normal's.
 */
const LAME_NO = { lames: 55, narrow: 8 } as const;
/**
 * A lame on video, drawn and not lit by facets: all of it in shadow when the way it faces as a whole is turned from
 * the key, and on every lame its lower `foot` share (down the plate, platesOf) in the plate's shadow tone, the edge it
 * stands out over the next by. Each vertex's normal is counted `besides` over how square it faces the front.
 */
const LAME_SHADE = { foot: 0.35, besides: 0.25 } as const;

/**
 * A plate's shadow against the plate as it is seen lit: this share of its lightness (OKLab) and this much more of
 * its own colour, in its own hue, so a steel plate shades to a deeper blue-grey of itself, not to the navy cloth
 * under it.
 */
const METAL_SHADE_TONE = { light: 0.72, chroma: 1.5 } as const;

/** A plate's shadow tone (see METAL_SHADE_TONE), worked in OKLab. */
const METAL_SHADE = `
vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 toSrgb(vec3 c) {
  c = max(c, vec3(0.0));
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
vec3 metalShade(vec3 fill) {
  vec3 c = toLinear(fill);
  vec3 lms = pow(mat3(0.4122214708, 0.2119034982, 0.0883024619, 0.5363325363, 0.6806995451, 0.2817188376, 0.0514459929, 0.1073969566, 0.6299787005) * c, vec3(1.0 / 3.0));
  vec3 lab = mat3(0.2104542553, 1.9779984951, 0.0259040371, 0.7936177850, -2.4285922050, 0.7827717662, -0.0040720468, 0.4505937099, -0.8086757660) * lms;
  lab *= vec3(${METAL_SHADE_TONE.light.toFixed(2)}, ${METAL_SHADE_TONE.chroma.toFixed(2)}, ${METAL_SHADE_TONE.chroma.toFixed(2)});
  vec3 l3 = mat3(1.0, 1.0, 1.0, 0.3963377774, -0.1055613458, -0.0894841775, 0.2158037573, -0.0638541728, -1.2914855480) * lab;
  vec3 back = mat3(4.0767416621, -1.2684380046, -0.0041960863, -3.3077115913, 2.6097574011, -0.7034186147, 0.2309699292, -0.3413193965, 1.7076147010) * (l3 * l3 * l3);
  return toSrgb(back);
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
in float vBias;
in float vPlate;
in float vPlateV;
in float vPlateLen;
in float vRidge;
in vec4 vLame;
in vec3 vRound;
uniform vec3 uLight;
uniform float uMirror;
uniform float uFlatten;
uniform float uTerminator;
uniform float uDepthScale;
uniform sampler2D tMat;
uniform vec2 uDrape;
uniform float uFoldHalf;
uniform float uVideo;
uniform vec3 uMidAt;
uniform vec3 uMidSide;
uniform float uFarSide;
uniform float uLimbOn;
uniform vec4 uHead;
uniform vec3 uSegA[${LIMB_SEGS}];
uniform vec3 uSegB[${LIMB_SEGS}];
uniform vec3 uSegP[${LIMB_SEGS}];
uniform vec3 uSegC[${LIMB_SEGS}];
uniform vec4 uSegF[${LIMB_SEGS}];
uniform float uDrapeSide;
flat in float vLimb;
in float vDrape;
in vec2 vDrapeAt;
in vec2 vDrapeWay;
in vec3 vP;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
layout(location = 2) out vec4 oInk;
layout(location = 3) out vec4 oShade;
${DEPTH_OUT}
${MATERIAL_OF}
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
/**
 * Long cloth hanging from the hips: a few drape folds running down to the hem from staggered
 * heights, wavering a little, fine where they start and full at the hem.
 */
float drapeFolds(vec3 p, float px) {
  float top = uDrape.x;
  float hem = uDrape.y;
  if (top <= hem || p.y > top) {
    return 0.0;
  }
  float ang = atan(p.z, p.x);
  float rad = length(p.xz);
  const float N = 11.0;
  float phase = ang * N / 6.28318 + 0.18 * sin(p.y * 1.9 + ang * 3.0);
  float cell = floor(phase + 0.5);
  float start = top - (top - hem) * (0.18 + 0.5 * hash(vec2(cell, 7.0)));
  if (p.y > start || hash(vec2(cell, 3.0)) < 0.25) {
    return 0.0;
  }
  float t = (start - p.y) / max(start - hem, 1e-4);
  float e = abs(phase - cell) * 6.28318 * rad / N;
  float hw = uFoldHalf * (0.25 + 0.75 * smoothstep(0.0, 0.35, t));
  return clamp((hw - e) / px + 0.5, 0.0, 1.0);
}
${METAL_SHADE}
/** The share of a limb's width its band of shadow covers, a share t of the way along its upper or lower bone (LIMB_BAND). */
float limbShare(bool arm, bool lower, float t) {
  float base = arm ? ${LIMB_BAND.arm.toFixed(3)} : ${LIMB_BAND.leg.toFixed(3)};
  float from = lower ? ${LIMB_BAND.joint.toFixed(3)} : arm ? ${LIMB_BAND.root[0].toFixed(3)} : ${LIMB_BAND.root[1].toFixed(3)};
  float to = lower ? ${LIMB_BAND.cuff.toFixed(3)} : ${LIMB_BAND.joint.toFixed(3)};
  float p = t < ${LIMB_BAND.swellAt[0].toFixed(3)}
    ? mix(from, ${LIMB_BAND.swell.toFixed(3)}, smoothstep(0.0, ${LIMB_BAND.swellAt[0].toFixed(3)}, t))
    : mix(${LIMB_BAND.swell.toFixed(3)}, to, smoothstep(${LIMB_BAND.swellAt[1].toFixed(3)}, 1.0, t));
  return base * p;
}
/**
 * Which bone of the limb mesh (vLimb: 1 left arm, 2 right arm, 3 the legs) this point is on: its slot (-1 for
 * none) and how far along it, 0 at its root end.
 */
int boneAt(int limb, out float along) {
  int from = limb == 3 ? 4 : (limb - 1) * 2;
  int to = limb == 3 ? 8 : from + 2;
  int best = -1;
  float near = 1e9;
  along = 0.0;
  for (int j = from; j < to; j++) {
    if (uSegF[j].w < 0.0) {
      continue;
    }
    vec3 a = uSegA[j];
    vec3 ab = uSegB[j] - a;
    float t = clamp(dot(vW - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    float d = distance(vW, a + ab * t);
    if (d < near) {
      near = d;
      best = j;
      along = t;
    }
  }
  return best;
}
void main() {
  vec3 n = normalize(vN);
  // on video a limb's shadow is a drawn shape (LIMB_BAND): the creases and the hem's shadow modelled on it give way
  int limbMesh = int(round(vLimb));
  bool drawnLimb = uVideo > 0.5 && uLimbOn > 0.5 && limbMesh > 0;
  if (drawnLimb && abs(vId - ${MARK}.0) < 0.5) {
    discard;
  }
  // an ermine collar's modelled spots give way on video to drawn tails (ERMINE)
  if (uVideo > 0.5 && limbMesh == ${ERMINE.spot}) {
    discard;
  }
  bool roll = uVideo > 0.5 && limbMesh == ${ERMINE.roll};
  bool rollTail = false;
  // where along the roll's lobes this is (ROLL_LOBE): -1 to 1 across a lobe, for its edge and its shadow's
  float lobeU = 0.0;
  if (roll) {
    // the roll's lower edge in rounded lobes (ROLL_LOBE), its top in smaller ones, with a black tail hanging here and
    // there
    float s = vW.x;
    float hook = vW.x < uMidAt.x ? -1.0 : 1.0;
    float sp = ${ERMINE.spacing.toFixed(3)};
    float ny = normalize(vN).y;
    float low = clamp((-ny - ${ERMINE.cut.toFixed(2)}) / ${(1 - ERMINE.cut).toFixed(2)}, 0.0, 1.0);
    float high = clamp((ny - ${ERMINE.top.toFixed(2)}) / ${(1 - ERMINE.top).toFixed(2)}, 0.0, 1.0);
    // a lobe's cell, its width wandering a little along the roll
    float w = s / ${ROLL_LOBE.wide.toFixed(3)} + ${ROLL_LOBE.wander.toFixed(2)} * sin(s * 2.3 + 0.7);
    float cl = floor(w);
    lobeU = 2.0 * fract(w) - 1.0;
    float deep = mix(${ROLL_LOBE.deep[0].toFixed(2)}, ${ROLL_LOBE.deep[1].toFixed(2)}, hash(vec2(cl, 17.0)));
    float wt = s / ${ROLL_LOBE.topWide.toFixed(3)} + 0.31;
    float ut = 2.0 * fract(wt) - 1.0;
    bool keep = low <= deep * sqrt(max(0.0, 1.0 - lobeU * lobeU)) && high <= ${ROLL_LOBE.topDeep.toFixed(2)} * sqrt(max(0.0, 1.0 - ut * ut));
    float c0 = floor(s / sp);
    for (int k = -1; k <= 1; k++) {
      float c = c0 + float(k);
      float at = (c + 0.5 + ${ERMINE.jitter.toFixed(2)} * (2.0 * hash(vec2(c, 5.0)) - 1.0)) * sp;
      // a black tail, its point up, hanging from every so many tufts, on the side seen
      if (hash(vec2(c, 9.0)) < ${ERMINE.every.toFixed(2)} && n.z > 0.35) {
        float v0 = 0.12 + 0.18 * hash(vec2(c, 13.0));
        float dy = (ny - v0) / ${(ERMINE.tail[1] / 0.6).toFixed(3)};
        float dx = (s - at - hook * 0.1 * sp + hook * 0.25 * ${(ERMINE.tail[0] / 2).toFixed(3)} * dy) / ${(ERMINE.tail[0] / 2).toFixed(3)};
        rollTail = rollTail || (dy < 0.0 ? dx * dx + dy * dy < 1.0 : dy < 1.0 && abs(dx) < pow(1.0 - dy, 1.3));
      }
    }
    if (!keep) {
      discard;
    }
  }
  // an ermine band round a skirt's hem: its foot cut into the same hooked tufts as the collar's (foot deep), its
  // lower part in one scalloped shade, black tails in place of the modelled spots
  bool furBand = uVideo > 0.5 && limbMesh == ${ERMINE.band};
  float bandSc = 0.0;
  if (furBand) {
    float h = -2.0 - vDrape;
    float s = vW.x;
    float hook = vW.x < uMidAt.x ? -1.0 : 1.0;
    float sp = ${ERMINE.spacing.toFixed(3)};
    float wide = 0.5 * sp;
    float low = clamp((${ERMINE.foot.toFixed(2)} - h) / ${ERMINE.foot.toFixed(2)}, 0.0, 1.0);
    bool keep = low <= 0.0;
    float c0 = floor(s / sp);
    for (int k = -1; k <= 1; k++) {
      float c = c0 + float(k);
      float at = (c + 0.5 + ${ERMINE.jitter.toFixed(2)} * (2.0 * hash(vec2(c, 5.0)) - 1.0)) * sp;
      float len = mix(${ERMINE.len[0].toFixed(2)}, ${ERMINE.len[1].toFixed(2)}, hash(vec2(c, 11.0)));
      float f = min(low / len, 1.0);
      float x = s - at - hook * ${ERMINE.hook.toFixed(2)} * sp * f * f;
      keep = keep || (low > 0.0 && low < len && abs(x) < wide * (1.0 - pow(f, 1.6)));
      if (hash(vec2(c, 9.0)) < ${ERMINE.every.toFixed(2)}) {
        float dy = (h - ${ERMINE.tailAt.toFixed(2)}) / ${(ERMINE.tail[1] / 2).toFixed(3)};
        float dx = (s - at) / ${(ERMINE.tail[0] / 2).toFixed(3)};
        rollTail = rollTail || (dy < 0.0 ? dx * dx + dy * dy < 1.0 : dy < 1.0 && abs(dx) < pow(1.0 - dy, 1.3));
      }
    }
    if (!keep) {
      discard;
    }
    float lc = fract(s / ${ERMINE.clump.toFixed(3)} + 0.37);
    bandSc = ${ERMINE.bandShade.toFixed(2)} - 0.07 * pow(sin(3.14159265 * lc), 0.7) - h;
  }
  // the inside of a skirt or a cuff, seen past its edge, is in shadow: a triangle seen from its back (a mirrored
  // drawing turns every triangle over), decided once for the whole triangle, so it never flickers pixel by pixel
  // where the surface turns edge on
  bool back = gl_FrontFacing == (uMirror < 0.0);
  // a cape and its lining lie a hair apart: each is drawn only from its own side (the lining's triangles face in),
  // so where the cape turns edge on they never fight pixel by pixel over which is nearer
  bool lining = abs(vId - ${ID.capeLining}.0) < 0.5;
  if (back && (lining || abs(vId - ${ID.cape}.0) < 0.5 || abs(vId - ${ID.capeCollar}.0) < 0.5)) {
    discard;
  }
  // and a cape's lining is its inside, wherever it is seen
  bool inside = back || lining;
  // the normal as seen: always toward the lens (a rim's normal can tip a little past it)
  n.z = abs(n.z);
  // the light reads a torso as rounder than its boxy cut: round the upright, its normal turns part of the way to
  // the one its body's own section has there, keeping how far it tips up or down, so the shadow comes in across
  // the front as a curve instead of stopping at the side seams
  vec3 nl = n;
  bool rounded = dot(vRound, vRound) > 0.25;
  if (rounded) {
    vec3 r = normalize(vec3(vRound.x, 0.0, vRound.z));
    r.z = abs(r.z);
    float tip = max(n.y, 0.0) * ${ROUND_TIP.toFixed(2)};
    vec3 ring = vec3(r.x, 0.0, r.z) * sqrt(max(0.0, 1.0 - tip * tip)) + vec3(0.0, tip, 0.0);
    nl = normalize(mix(n, ring, ${ROUND.toFixed(2)}));
  }
  vec3 seen = normalize(vec3(nl.x, nl.y * uFlatten, nl.z));
  int mat = materialOf(int(round(vId)));
  // N.L, pushed on or off by the shadow bias painted on the mesh
  float d = dot(seen, uLight) + vBias;
  // on video a lame, and a narrow piece, is shaded from one normal for all of it (LAME_SHADE)
  int lameNo = 0;
  if (uVideo > 0.5 && dot(vLame.xyz, vLame.xyz) > 1e-6) {
    vec3 ln = normalize(vLame.xyz);
    ln.z = abs(ln.z);
    d = dot(normalize(vec3(ln.x, ln.y * uFlatten, ln.z)), uLight) + vBias;
    lameNo = int(round(vLame.w));
  }
  // and a lame's foot is its shadow, the edge it stands out over the next by
  bool lameFoot = lameNo > 0 && lameNo <= ${LAME_NO.lames} && vPlateV >= ${(1 - LAME_SHADE.foot).toFixed(2)};
  int pid = int(round(vId));
  // the line placed to shape the figure is the torso's; a limb is a tube, and a tube under a raised line is lit
  // only down its middle, a stripe with shadow on both sides. On video a limb keeps the house line and its side
  // toward the key stays lit, so it has one shadow edge, on its far side.
  bool limb = !rounded && ((pid >= ${ID.legL} && pid <= ${ID.sockR}) || (pid >= ${ID.trousers} && pid <= ${ID.cuffR}) ||
    (pid >= ${ID.shirtCuffL} && pid <= ${ID.trouserR}) || (pid >= ${ID.gauntletL} && pid <= ${ID.kneeR}) ||
    pid == ${ID.bootL} || pid == ${ID.bootR} || pid == ${ID.bracerL} || pid == ${ID.bracerR});
  bool limbVideo = limb && uVideo > 0.5;
  bool inset = uVideo > 0.5 && pid == ${ID.shirt};
  // a limb's side turned to the body's midline (an arm's toward the torso, a leg's toward the other leg) is in
  // shadow, and so is most of the leg further from the lens: one shadow between the legs, not a stripe down each
  bool leg = (pid >= ${ID.legL} && pid <= ${ID.shoeR}) || pid == ${ID.trousers} || pid == ${ID.trouserL} || pid == ${ID.trouserR} ||
    (pid >= ${ID.greaveL} && pid <= ${ID.kneeR}) || pid == ${ID.bootL} || pid == ${ID.bootR};
  float side = dot(vW - uMidAt, uMidSide);
  vec3 nw = normalize(vN);
  float inner = limbVideo ? smoothstep(${LIMB_INNER.from.toFixed(2)}, ${LIMB_INNER.to.toFixed(2)}, -sign(side) * dot(nw.xz, uMidSide.xz)) : 0.0;
  bool farLeg = limbVideo && leg && uFarSide != 0.0 && side * uFarSide > 0.0;
  float limbLine = ${TERMINATOR.toFixed(2)} + (farLeg ? ${LIMB_INNER.far.toFixed(2)} : 0.0);
  bool dark = inside || lameFoot || (limbVideo ? d - ${LIMB_INNER.depth.toFixed(2)} * inner < limbLine : d < (inset ? uTerminator - ${INSET.slack.toFixed(2)} : uTerminator));
  if (limbVideo && !farLeg && !inside && inner < 0.25 && length(n.xy) > 0.2 && dot(normalize(n.xy), uLight.xy) > 0.0) {
    dark = false;
  }
  // the drawn limb: a band down the side chosen for the bone, a notch at the elbow or knee, or all of it in shadow
  // (everything on the limb's mesh but its plates' lames, shaded as lames, and the shoes, which are not tubes)
  int bone = -1;
  bool limbRimHere = false;
  float limbInk = 0.0;
  if (drawnLimb && lameNo == 0 && pid != ${ID.shoeL} && pid != ${ID.shoeR}) {
    float t;
    bone = boneAt(limbMesh, t);
    if (bone >= 0) {
      vec4 f = uSegF[bone];
      bool lower = bone - (bone / 2) * 2 == 1;
      bool arm = bone < 4;
      // a leaf down each bone (LIMB_BAND), widened where the mesh is painted to take more shadow
      // (bare skin a little wider, LIMB_BAND skin)
      float skinWide = mat == ${MAT.skin} ? ${LIMB_BAND.skin.toFixed(2)} / (arm ? ${LIMB_BAND.arm.toFixed(2)} : ${LIMB_BAND.leg.toFixed(2)}) : 1.0;
      float share = f.x > 0.5 ? 1.0 : limbShare(arm, lower, t) * skinWide - ${LIMB_BAND.bias.toFixed(2)} * vBias;
      // how far across the limb as the lens sees it, -1 to 1 from one side of its outline to the other: the point's
      // offset from the bone's line (carried on past the joint, so a shoulder's or a knee's ball reads as more of the
      // tube), across the picture, over its length; the band always runs in from the outline on its side
      vec3 ab = uSegB[bone] - uSegA[bone];
      vec3 off = vW - (uSegA[bone] + ab * dot(vW - uSegA[bone], ab) / max(dot(ab, ab), 1e-6));
      float ol = max(length(off), 1e-4);
      float across = dot(off.xy, uSegP[bone].xy) / ol;
      bool band = across > 1.0 - 2.0 * share;
      limbRimHere = abs(across) > ${RIM_ACROSS.toFixed(2)};
      float len = distance(uSegA[bone], uSegB[bone]);
      float fromJoint = (lower ? t : 1.0 - t) * len;
      // the notch is the sleeve's or the leg's own fold: not on a cuff or a gauntlet that the bend comes close to
      bool cuff = (pid >= ${ID.cuffL} && pid <= ${ID.cuffR}) || pid == ${ID.shirtCuffL} || pid == ${ID.shirtCuffR} ||
        pid == ${ID.gauntletL} || pid == ${ID.gauntletR} || pid == ${ID.bracerL} || pid == ${ID.bracerR};
      float fade = max(0.0, 1.0 - fromJoint / f.z);
      float deep = cuff ? 0.0 : f.y * fade;
      // across the limb toward the inside of the bend; on the band's own side the wedge runs on past the band's edge
      // (the band's share at the joint), so a straight limb's elbow or knee still breaks its shadow
      float acrossC = dot(off.xy, uSegC[bone].xy) / ol;
      bool inBand = dot(uSegC[bone].xy, uSegP[bone].xy) > 0.5 && f.x < 0.5;
      float shareJ = inBand ? limbShare(arm, lower, lower ? 0.0 : 1.0) : 0.0;
      bool notch = deep > 0.0 && acrossC > 1.0 - 2.0 * (shareJ + deep);
      // the fold line from the wedge's tip at the joint, across the limb (LIMB_BAND crease), tapering out and bowing
      // toward the hand or the foot
      if (!cuff && f.x < 0.5 && fromJoint < f.z && mat != ${MAT.metal}) {
        float tip = 1.0 - 2.0 * (shareJ + f.y);
        float q = (tip - acrossC) / ${(2 * LIMB_BAND.crease).toFixed(3)};
        if (q > 0.0 && q < 1.0) {
          float along = lower ? fromJoint : -fromJoint;
          float bow = ${LIMB_BAND.bow.toFixed(3)} * f.z * q * q;
          float px = max(length(fwidth(vW.xy)), 1e-4);
          // a brush stroke: half its weight where it leaves the wedge, full a fifth of the way, tapering out to its end
          float qc = clamp(q, 0.0, 1.0);
          float hw = 1.2 * uFoldHalf * (qc < 0.2 ? mix(0.5, 1.0, qc / 0.2) : pow(1.0 - (qc - 0.2) / 0.8, 0.8));
          limbInk = clamp((hw - abs(along - bow)) / px + 0.5, 0.0, 1.0);
        }
      }
      // a plate on the limb (a gauntlet, a greave) takes the limb's band and notch, as the sleeve would
      dark = inside || band || notch;
    }
  }
  // hanging cloth on video (DRAPE): a band in from the outline on the side away from the key, fold wedges from the
  // hem, a notch at each wedge's foot and a line down its edge; no N.L, no drape folds of the page's
  bool drape = uVideo > 0.5 && uDrapeSide != 0.0 && vDrape >= 0.0 && (mat == ${MAT.cloth} || mat == ${MAT.leather});
  float drapeInk = 0.0;
  if (drape && !inside) {
    float t = clamp(vDrape, 0.0, 1.0);
    // across the cloth from its middle: a skirt's from its own middle; a cape, flaring out from the body it hangs
    // from, by the way it faces, so the part of it standing out on the body's shadow side is shadow
    vec3 nf = normalize(vN);
    float across = uDrapeSide * (pid == ${ID.cape} ? nf.x / max(length(nf.xz), 1e-3) : vDrapeWay.x);
    bool band = across > 1.0 - mix(${DRAPE.waist.toFixed(2)}, ${DRAPE.hem.toFixed(2)}, t);
    float up = 1.0 - t;
    float th = atan(vDrapeAt.x, vDrapeAt.y);
    float tw = max(fwidth(th), 1e-5);
    float px = max(length(fwidth(vW.xy)), 1e-4);
    // the way round the cloth that runs away from the key across the picture
    float away = uDrapeSide * sign(vDrapeWay.y);
    bool wedge = false;
    for (int k = 0; k < ${DRAPE.folds}; k++) {
      float fk = float(k);
      float len = mix(${DRAPE.len[0].toFixed(2)}, ${DRAPE.len[1].toFixed(2)}, hash(vec2(fk, 31.0)));
      if (up >= len) {
        continue;
      }
      float at = (fk + 0.5 + 0.35 * (hash(vec2(fk, 37.0)) - 0.5)) * ${((2 * Math.PI) / DRAPE.folds).toFixed(5)} - 3.14159265;
      float d = th - at - ${DRAPE.lean.toFixed(2)} * up * (hash(vec2(fk, 41.0)) - 0.5);
      d = d - 6.28318531 * floor(d / 6.28318531 + 0.5);
      float wide = mix(${DRAPE.wide[0].toFixed(2)}, ${DRAPE.wide[1].toFixed(2)}, hash(vec2(fk, 43.0)));
      float w = wide * pow(1.0 - up / len, 0.85);
      // the hem notched at the wedge's foot, so the fold breaks the outline
      float notch = ${DRAPE.notch.toFixed(3)};
      if (!back && up < notch && abs(d) < wide * ${DRAPE.notchWide.toFixed(2)} * 0.5 * (1.0 - up / notch)) {
        discard;
      }
      if (d * away > 0.0 && abs(d) < w) {
        wedge = true;
      }
      // the fold's line down the wedge's edge toward the key, from the hem, tapering out
      float lineTo = len * ${DRAPE.line.toFixed(2)};
      if (up < lineTo) {
        float hw = uFoldHalf * (1.0 - up / lineTo);
        float e = abs(d) / tw * px;
        drapeInk = max(drapeInk, clamp((hw - e) / px + 0.5, 0.0, 1.0));
      }
    }
    dark = band || wedge;
  }
  vec3 lit = vFill;
  vec3 shade = vShade;
  if (roll) {
    // the shadow on an ermine roll is drawn, not lit: its underside, its top edge a scallop following the lobes below
    // (lowest at a lobe's middle, where the fur bulges out toward the light), and the head's shadow under the chin, a
    // U bitten down into the roll's top a little away from the key (ROLL_CHIN); nowhere the key's own edge
    float sc = sqrt(max(0.0, 1.0 - lobeU * lobeU));
    float ny = normalize(vN).y;
    dark = inside || ny < ${ERMINE.shade.toFixed(2)} - ${ERMINE.scallop.toFixed(2)} * sc;
    if (uHead.w > 0.0) {
      float keyX = length(uLight.xy) > 1e-3 ? normalize(uLight.xy).x : 0.0;
      float half1 = ${ROLL_CHIN.wide.toFixed(2)} * uHead.w;
      float dx = (vW.x - (uHead.x - keyX * ${ROLL_CHIN.shift.toFixed(2)} * uHead.w)) / half1;
      dark = dark || (abs(dx) < 1.0 && ny > ${ROLL_CHIN.low.toFixed(2)} + ${(1 - ROLL_CHIN.low).toFixed(2)} * pow(abs(dx), ${ROLL_CHIN.round.toFixed(2)}));
    }
    if (rollTail) {
      lit = vec3(${ERMINE.color.map((c) => (c / 255).toFixed(3)).join(", ")});
      shade = lit;
    }
  }
  if (furBand) {
    dark = dark || bandSc > 0.0;
    if (rollTail) {
      lit = vec3(${ERMINE.color.map((c) => (c / 255).toFixed(3)).join(", ")});
      shade = lit;
    }
  }
  // where the key glances straight back at the lens: metal's streak, leather's sheen
  float spec = dot(n, normalize(uLight + vec3(0.0, 0.0, 1.0)));
  bool gloss = false;
  if (mat == ${MAT.metal}) {
    // a key from well round the side still glances off a plate facing the lens: the half way is taken nearer it
    vec3 glance = normalize(uLight + vec3(0.0, 0.0, 2.0));
    spec = dot(n, glance);
    // on video a plate is lighter than the cloth under it, so it reads as metal and its edge as an edge, and its
    // shadow is its own colour darkened, not the cloth's under it
    lit = mix(vFill, vec3(1.0), 0.28 * uVideo);
    if (uVideo > 0.5) {
      shade = metalShade(lit);
    }
    // one streak down each plate, a quarter of the way across from its edge on the key's side of the picture: on
    // video a lens running out to points a tenth of the way down the plate and seven tenths of the way, widest
    // between, the same on every plate; on the page, widest where the plate bulges up a little toward the key. Not
    // on the narrow lames (pauldrons, faulds, tassets, a gorget), whose few facets would step it
    int id = pid;
    bool lame = (id >= ${ID.fauld} && id <= ${ID.pauldron2R}) || id == ${ID.gorget};
    if (uVideo > 0.5) {
      // how far across the plate (figure units, toward its shadow side) from where its normal turns to the half way
      // between the key and the lens: the angle between, over how fast the angle turns across the picture
      // (the plate taken as turning evenly across, through PLATE_RANGE: the glint's share of the way across, counted
      // from its edge on the key's side, kept on that half)
      vec3 h = normalize(uLight + vec3(0.0, 0.0, 1.0));
      float glint = clamp(0.5 - abs(atan(h.x, h.z)) / ${PLATE_RANGE.toFixed(2)}, 0.12, 0.45);
      float upp = max(length(fwidth(vW.xy)), 1e-5);
      float ppp = max(length(vec2(dFdx(vPlate), dFdy(vPlate))), 1e-5);
      float toShade = (vPlate - glint) / ppp * upp;
      float t = (vPlateV - ${STREAK.top.toFixed(2)}) / ${(STREAK.bottom - STREAK.top).toFixed(2)};
      float taper = t > 0.0 && t < 1.0 ? sin(3.14159265 * t) : 0.0;
      // drawn here, not through the mask, so its edge is the pixel's and not the blur's: lit only, as the mask's
      // shadow takes the shade over it
      bool plate = !lame && !inside && !dark && vPlate >= 0.0 && vPlate < 0.55 && vPlateLen >= ${STREAK.long.toFixed(3)};
      float half1 = ${STREAK.half.toFixed(3)} * taper;
      float lens = plate ? clamp((half1 - abs(toShade)) / upp + 0.5, 0.0, 1.0) : 0.0;
      // the dark band down its shadow side, on the breastplate
      bool chest = pid == ${ID.breastplate} || pid == ${ID.breastplate2};
      float bandEnd = half1 + clamp(${STREAK.band.toFixed(3)}, ${STREAK.bandPx[0].toFixed(1)} * upp, ${STREAK.bandPx[1].toFixed(1)} * upp) * sqrt(taper);
      float band = plate && chest && taper > 0.0 ? clamp((toShade - half1) / upp + 0.5, 0.0, 1.0) * clamp((bandEnd - toShade) / upp + 0.5, 0.0, 1.0) : 0.0;
      lit = mix(lit, metalShade(lit), band);
      lit = mix(lit, mix(vFill, vec3(1.0), ${STREAK.lens.toFixed(2)}), lens);
      // the hairline beside it, too fine for the mask: drawn in the plate's own colour (past the band, on the chest)
      float th = (vPlateV - ${STREAK.hairAt[0].toFixed(2)}) / ${(STREAK.hairAt[1] - STREAK.hairAt[0]).toFixed(2)};
      float hairTaper = th > 0.0 && th < 1.0 ? sin(3.14159265 * th) : 0.0;
      if (plate && !chest && abs(toShade - ${STREAK.gap.toFixed(3)}) < ${(STREAK.hair / 2).toFixed(3)} * hairTaper) {
        lit = mix(lit, vec3(1.0), ${STREAK.white.toFixed(2)});
      }
      // the ridge down a breastplate (geometryOf ridgesOf): a lit line along its key side, its shadow along the other
      if (vRidge >= 0.0 && vPlate >= 0.0 && !inside && vPlateV > 0.06) {
        float fromRidge = (vRidge - vPlate) / ppp * upp;
        if (fromRidge > 0.004 && fromRidge < ${STREAK.ridge.toFixed(3)}) {
          lit = mix(lit, vec3(1.0), 0.55);
        } else if (fromRidge < 0.0 && fromRidge > -${(STREAK.ridge * 0.6).toFixed(3)}) {
          lit = mix(lit, shade, 0.85);
        }
      }
    } else {
      float across = abs(vPlate - 0.25);
      float halfWidth = 0.045 * smoothstep(-0.1, 0.12, n.y) * (1.0 - smoothstep(0.3, 0.55, n.y));
      gloss = !lame && !inside && !dark && vPlate >= 0.0 && across < halfWidth;
    }
  } else if (mat == ${MAT.leather}) {
    // darker than cloth, with a sheen and a stitch line set in from the edge
    lit = mix(vFill, vShade, 0.45);
    shade = mix(vShade, vInk, 0.3);
    gloss = !inside && spec > 0.93;
  }
  float ink = 0.0;
  if ((mat == ${MAT.cloth} || mat == ${MAT.leather} || mat == ${MAT.fur}) && !inside) {
    float px = max(length(fwidth(vW.xy)), 1e-4);
    bool skirt = abs(vId - ${ID.skirt}.0) < 0.5 || abs(vId - ${ID.skirtFold}.0) < 0.5;
    if (skirt && !drape) {
      ink = max(ink, drapeFolds(vP, px));
    }
    if (drape) {
      ink = max(ink, drapeInk);
    }
  }
  if (!inside) {
    ink = max(ink, limbInk);
  }
  if (mat == ${MAT.leather} && !inside) {
    float rim = abs(n.z - 0.42);
    float dash = step(0.45, fract((vW.x + vW.y) * 14.0));
    if (rim < 0.035 && dash > 0.5) {
      ink = 1.0;
    }
  }
  lit = mix(lit, vInk, ink);
  shade = mix(shade, vInk, ink);
  vec2 z = depthBytes(vZ);
  // which limb this is, for the passes after (LIMB_CODE): the cast of what stands in front of it, no creases
  float code = bone >= 0 ? float(bone / 2 + (limbRimHere ? 4 : 0) + 1) : drape ? ${DRAPE_CODE + 1}.0 : 0.0;
  oCol = vec4(lit, 1.0 - code / ${LIMB_CODE}.0);
  oInfo = vec4(vId / 255.0, n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, z.x);
  oInk = vec4(vInk, z.y);
  oShade = vec4(shade, ((dark ? ${DARK_BIT}.0 : 0.0) + (gloss ? ${GLOSS_BIT}.0 : 0.0) + float(lameNo)) / 255.0);
}
`;

/**
 * The piece number a part drawn only to hide (the body under a late arm) leaves behind, with its ink and depth, in a
 * pixel that stays empty: a drawn hand cut by it gets that part's line along the cut (see EDGE_FRAG).
 */
const HIDER = 249;
const DEPTH_FRAG = `
precision highp float;
in vec3 vInk;
in float vZ;
uniform float uDepthScale;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oInfo;
layout(location = 2) out vec4 oInk;
layout(location = 3) out vec4 oShade;
${DEPTH_OUT}
void main() {
  vec2 z = depthBytes(vZ);
  oCol = vec4(0.0);
  oInfo = vec4(${HIDER}.0 / 255.0, 0.5, 0.5, z.x);
  oInk = vec4(vInk, z.y);
  oShade = vec4(0.0);
}
`;

/** The key's view: only where things are, as depth. */
const SHADOW_VERT = `
precision highp float;
in vec3 position;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
void main() {
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}
`;

const SHADOW_FRAG = `
precision highp float;
out vec4 oCol;
void main() {
  oCol = vec4(1.0);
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
layout(location = 3) out vec4 oShade;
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
  oShade = vec4(t.rgb, 0.0);
}
`;

const QUAD_VERT = `
precision highp float;
in vec3 position;
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** Reading the cel pass back: the piece, its group, its normal, its depth in head radii. */
/**
 * On the screen a cape seen only as a thin strip between the open card and a piece standing in front of it (the
 * cape over a shoulder turned from the lens, past its pauldron; its lining over the collar) is not drawn: no fill and
 * no outline round it. The strip is at most `wide` across (figure units) and the piece in front stands at least `gap`
 * nearer (figure units): the pauldron's own outline is the edge there. (A strip faded out by its width left its
 * outline standing as a ghost line; cut, it is gone whole.) A scrap of cape less than `island` across every way, shut
 * in by the strip on two sides or by the open card on one, goes too: what is left of a strip where it widens, the
 * lining seen in the gap under a raised arm. Kept, its outline was a row of dashes floating past the shoulder, or a
 * sticker. Worked out once a pixel, the strip in SLIVER_FRAG and the scraps in ISLAND_FRAG, and read by the edge and
 * line passes.
 */
const CAPE_SLIVER = { wide: 0.12, gap: 0.0, steps: 12, ways: 16, coarse: 4, island: 0.14, down: 2 } as const;
const CAPE_OF = `
bool capeOf(int id) {
  return id == ${ID.cape} || id == ${ID.capeLining} || id == ${ID.capeCollar};
}
`;
const SLIVER_OF = `
float packedDepth(ivec2 q) {
  return texelFetch(tInfo, q, 0).a + texelFetch(tInk, q, 0).a / 255.0;
}
/** 1 where a cape's pixel is in a strip past a nearer piece (CAPE_SLIVER), else 0. */
float capeSliver(ivec2 p, ivec2 size) {
  if (uSliver <= 0.0 || !capeOf(int(round(texelFetch(tInfo, p, 0).r * 255.0)))) {
    return 0.0;
  }
  // first a look round at every so much of the strip's width (CAPE_SLIVER coarse): cape all round is no strip, and
  // most of a cape is that, so the full walk is only made near its borders
  bool near = false;
  for (int k = 0; k < ${CAPE_SLIVER.ways}; k++) {
    float a = float(k) * ${((2 * Math.PI) / CAPE_SLIVER.ways).toFixed(7)};
    vec2 dir = vec2(cos(a), sin(a));
    for (int j = 1; j <= ${CAPE_SLIVER.coarse}; j++) {
      ivec2 q = p + ivec2(round(dir * uSliver * float(j) / ${CAPE_SLIVER.coarse}.0));
      if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y || !capeOf(int(round(texelFetch(tInfo, q, 0).r * 255.0)))) {
        near = true;
        break;
      }
    }
    if (near) {
      break;
    }
  }
  if (!near) {
    return 0.0;
  }
  float z = packedDepth(p);
  float step = uSliver / ${CAPE_SLIVER.steps}.0;
  for (int k = 0; k < ${CAPE_SLIVER.ways}; k++) {
    float a = float(k) * ${((2 * Math.PI) / CAPE_SLIVER.ways).toFixed(7)};
    vec2 dir = vec2(cos(a), sin(a));
    float open = -1.0;
    for (int j = 1; j <= ${CAPE_SLIVER.steps}; j++) {
      ivec2 q = p + ivec2(round(dir * step * float(j)));
      if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) {
        open = step * float(j);
        break;
      }
      // a cape's pixel is one look; only off the cape is the card told from a piece
      if (capeOf(int(round(texelFetch(tInfo, q, 0).r * 255.0)))) {
        continue;
      }
      if (texelFetch(tCol, q, 0).a < 0.5) {
        open = step * float(j);
      }
      break;
    }
    if (open < 0.0) {
      continue;
    }
    for (int j = 1; j <= ${CAPE_SLIVER.steps}; j++) {
      float t = step * float(j);
      if (open + t > uSliver) {
        break;
      }
      ivec2 q = p - ivec2(round(dir * t));
      if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y || texelFetch(tCol, q, 0).a < 0.5) {
        break;
      }
      if (!capeOf(int(round(texelFetch(tInfo, q, 0).r * 255.0)))) {
        if (packedDepth(q) > z + uSliverGap) {
          return 1.0;
        }
        break;
      }
    }
  }
  return 0.0;
}
`;
/** The cape's pixels in a strip past a nearer piece (red), and every cape pixel (green): SLIVER_OF, once a pixel. */
const SLIVER_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tCol;
uniform sampler2D tInfo;
uniform sampler2D tInk;
uniform vec2 uSize;
uniform float uSliver;
uniform float uSliverGap;
out vec4 oSliver;
${CAPE_OF}
${SLIVER_OF}
void main() {
  // one pixel of this pass to each block of the print's (CAPE_SLIVER down): a block all of cape is worked out at one
  // pixel; one on the cape's edge (where a strip is) at each of its cape pixels, and is in the strip if any is
  ivec2 size = ivec2(uSize);
  ivec2 b = ivec2(gl_FragCoord.xy) * ${CAPE_SLIVER.down};
  oSliver = vec4(0.0);
  if (uSliver <= 0.0) {
    return;
  }
  bool cape[${CAPE_SLIVER.down * CAPE_SLIVER.down}];
  bool all = true;
  bool any = false;
  for (int k = 0; k < ${CAPE_SLIVER.down * CAPE_SLIVER.down}; k++) {
    ivec2 p = b + ivec2(k - (k / ${CAPE_SLIVER.down}) * ${CAPE_SLIVER.down}, k / ${CAPE_SLIVER.down});
    cape[k] = p.x < size.x && p.y < size.y && texelFetch(tCol, p, 0).a >= 0.5 && capeOf(int(round(texelFetch(tInfo, p, 0).r * 255.0)));
    all = all && cape[k];
    any = any || cape[k];
  }
  if (!any) {
    return;
  }
  oSliver = vec4(0.0, 1.0, 0.0, 1.0);
  for (int k = 0; k < ${CAPE_SLIVER.down * CAPE_SLIVER.down}; k++) {
    if (!cape[k]) {
      continue;
    }
    ivec2 p = b + ivec2(k - (k / ${CAPE_SLIVER.down}) * ${CAPE_SLIVER.down}, k / ${CAPE_SLIVER.down});
    if (capeSliver(p, size) > 0.5) {
      oSliver.r = 1.0;
      return;
    }
    if (all) {
      return;
    }
  }
}
`;
/** 1 where a cape's pixel is not drawn on the screen: in a strip past a nearer piece, or a scrap left in one (CAPE_SLIVER). */
const ISLAND_OF = `
const ivec2 EIGHT[8] = ivec2[8](ivec2(1, 0), ivec2(1, 1), ivec2(0, 1), ivec2(-1, 1), ivec2(-1, 0), ivec2(-1, -1), ivec2(0, -1), ivec2(1, -1));
bool capeAt(ivec2 q) {
  return texelFetch(tCol, q, 0).a >= 0.5 && capeOf(int(round(texelFetch(tInfo, q, 0).r * 255.0)));
}
bool stripAt(ivec2 q) {
  return texelFetch(tSliver, q / ${CAPE_SLIVER.down}, 0).r > 0.5;
}
float capeCut(ivec2 p, ivec2 size) {
  if (!capeAt(p)) {
    return 0.0;
  }
  if (stripAt(p)) {
    return 1.0;
  }
  if (uIsland <= 0.0) {
    return 0.0;
  }
  int strip = 0;
  int open = 0;
  float step = uIsland / 8.0;
  for (int k = 0; k < 8; k++) {
    vec2 dir = normalize(vec2(EIGHT[k]));
    bool shut = false;
    for (int j = 1; j <= 8; j++) {
      ivec2 q = p + ivec2(round(dir * step * float(j)));
      if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y || texelFetch(tCol, q, 0).a < 0.5) {
        shut = true;
        open += 1;
        break;
      }
      if (!capeAt(q)) {
        shut = true;
        break;
      }
      if (stripAt(q)) {
        shut = true;
        strip += 1;
        break;
      }
    }
    // the cape runs on past the scrap's size this way: it is the cape, not a scrap
    if (!shut) {
      return 0.0;
    }
  }
  return strip >= 2 || (open >= 1 && open < 8) ? 1.0 : 0.0;
}
`;
/** ISLAND_OF, once a pixel, for the edge and line passes to read (CUT_OF). */
const ISLAND_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tCol;
uniform sampler2D tInfo;
uniform sampler2D tSliver;
uniform vec2 uSize;
uniform float uIsland;
out vec4 oCut;
${CAPE_OF}
${ISLAND_OF}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  oCut = vec4(capeCut(p, ivec2(uSize)), 0.0, 0.0, 1.0);
}
`;
/** A cape's pixel not drawn on the screen, as ISLAND_FRAG worked it out. */
const CUT_OF = `
float capeCut(ivec2 p, ivec2 size) {
  return texelFetch(tCut, p, 0).r;
}
`;

const READ = `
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
/**
 * How sharply the cloth folds inward at p, in turns per head radius: the normal
 * swinging toward the middle from both sides, as at the inside of a bent elbow
 * or knee, or down a valley of hanging cloth. Zero off the piece or across a seam.
 */
float valley(ivec2 p, int id, ivec2 size) {
  int r = int(uFoldReach);
  ivec2 a = p + ivec2(r, 0);
  ivec2 b = p - ivec2(r, 0);
  ivec2 c = p + ivec2(0, r);
  ivec2 e = p - ivec2(0, r);
  if (a.x >= size.x || b.x < 0 || c.y >= size.y || e.y < 0) {
    return 0.0;
  }
  vec4 ia = texelFetch(tInfo, a, 0);
  vec4 ib = texelFetch(tInfo, b, 0);
  vec4 ic = texelFetch(tInfo, c, 0);
  vec4 ie = texelFetch(tInfo, e, 0);
  if (pieceOf(ia) != id || pieceOf(ib) != id || pieceOf(ic) != id || pieceOf(ie) != id) {
    return 0.0;
  }
  // a fold is a valley, not a step in depth: two layers overlapping are already a line
  float za = ia.a;
  float zb = ib.a;
  float zc = ic.a;
  float ze = ie.a;
  if (abs(za - zb) > 0.02 || abs(zc - ze) > 0.02) {
    return 0.0;
  }
  float div = uMirror * (normalOf(ia).x - normalOf(ib).x) + (normalOf(ic).y - normalOf(ie).y);
  return -div / (2.0 * float(r)) * uFoldK;
}
`;

/**
 * Where the shadow falls, at the mask's own resolution (coarser than the print: it is blurred next): N.L from
 * the cel pass, what the key cannot see in its depth map (3x3 taps, so the edge is already soft), crevices and
 * valleys. Red is the shadow, green the piece's group (0 where nothing is masked), blue the gloss.
 */
const MASK_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tCol;
uniform sampler2D tInfo;
uniform sampler2D tInk;
uniform sampler2D tShade;
uniform sampler2D tGroup;
uniform sampler2D tMat;
uniform sampler2D tShadow;
uniform vec2 uSize;
uniform float uQ;
uniform vec4 uInv;
uniform vec2 uT;
uniform float uPersp;
uniform float uDepthScale;
uniform mat4 uLightMat;
uniform float uShadowOn;
uniform float uBias;
uniform float uInsetClear;
uniform float uRing;
uniform float uNear;
uniform float uShare;
uniform float uMirror;
uniform float uFoldReach;
uniform float uFoldK;
uniform float uBand;
uniform vec2 uKeyPx;
uniform vec2 uKeyFig;
uniform vec2 uCastPx;
uniform float uLimbPx;
uniform float uLimbGap;
uniform vec2 uUpPx;
out vec4 oMask;
${MATERIAL_OF}
${READ}
${LIMB_OF}
float depthAt(ivec2 p) {
  float hi = texelFetch(tInfo, p, 0).a;
  float lo = texelFetch(tInk, p, 0).a;
  return ((hi * 255.0 + lo) / 255.0 - 0.5) / uDepthScale;
}
/** A print pixel's offset as an offset in figure space (y up), at depth z. */
vec2 figureStep(vec2 d, float z) {
  vec2 ndc = 2.0 * d / uSize * (1.0 - uPersp * z);
  return vec2(uInv.x * ndc.x + uInv.y * ndc.y, uInv.z * ndc.x + uInv.w * ndc.y);
}
void main() {
  ivec2 size = ivec2(uSize);
  ivec2 m = ivec2(gl_FragCoord.xy);
  ivec2 p = min(ivec2((vec2(m) + 0.5) / uQ), size - 1);
  oMask = vec4(0.0);
  if (texelFetch(tCol, p, 0).a < 0.5) {
    return;
  }
  vec4 info = texelFetch(tInfo, p, 0);
  int id = pieceOf(info);
  int g = groupOf(id);
  if (g == 255) {
    return;
  }
  float code = round(texelFetch(tShade, p, 0).a * 255.0);
  float dark = code >= ${DARK_BIT}.0 ? 1.0 : 0.0;
  float gloss = mod(code, ${DARK_BIT}.0) >= ${GLOSS_BIT}.0 ? 1.0 : 0.0;
  // which lame this is (cel pass, video only): its own group in the blur, so no shadow runs from one lame onto the
  // next, and no crevice where each stands over the next
  int lameNo = int(mod(code, ${GLOSS_BIT}.0));
  if (lameNo > 0) {
    g = ${LAME_GROUP} + lameNo;
  }
  bool narrow = lameNo > ${LAME_NO.lames};
  // the shirt in a V on the screen: no shadow from its own turn, no crevice, no valley (see INSET)
  bool inset = uBand > 0.0 && id == ${ID.shirt};
  if (inset) {
    dark = 0.0;
  }
  float z0 = depthAt(p);
  vec3 n0 = normalOf(info);
  // what the figure sits on or holds (a kerb, a car seat, a wheel) is a set piece, not cloth: no shadow falls on
  // it from the figure and no crevice is found against it, only the face turned from the key is in shadow
  if (id == ${ID.seat} || id == ${ID.wheel} || id == ${ID.hub}) {
    oMask = vec4(dark, float(g + 1) / 255.0, gloss, 1.0);
    return;
  }
  int limb = limbOf(texelFetch(tCol, p, 0).a);
  if (limb >= 0 && uLimbPx > 0.0) {
    // a drawn limb (LIMB_BAND): its own shadow is the cel pass's shape; what stands in front of it (a coat's hem, a
    // sleeve, a pauldron) casts a band along its edge on the side away from the key, deeper where the limb turns from
    // it (LIMB_CAST). No depth map, crevice or valley: their ragged edges are what the drawn shape replaces.
    if (dark < 1.0) {
      float away = length(n0.xy) > 1e-3 ? dot(normalize(n0.xy), -uKeyFig) : 0.0;
      float reach = mix(${LIMB_CAST.lit.toFixed(3)}, ${LIMB_CAST.shade.toFixed(3)}, smoothstep(-0.6, 0.8, away)) * uLimbPx;
      for (int k = 1; k <= 64; k++) {
        float t = float(k) / uQ;
        if (t > reach) {
          break;
        }
        ivec2 q = p + ivec2(round(uCastPx * t));
        if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) {
          break;
        }
        float aq = texelFetch(tCol, q, 0).a;
        if (aq < 0.5) {
          break;
        }
        if (limbOf(aq) == limb) {
          continue;
        }
        if (depthAt(q) > z0 + uLimbGap) {
          dark = 1.0;
          break;
        }
      }
    }
    // a leg under a skirt or a coat's hem: that cloth's shadow straight down it (LEG_CAST), deeper on its side away
    // from the key
    if (dark < 1.0 && limb >= 2) {
      float away = length(n0.xy) > 1e-3 ? dot(normalize(n0.xy), -uKeyFig) : 0.0;
      float reach = ${LEG_CAST.reach.toFixed(3)} * mix(${LEG_CAST.lit.toFixed(2)}, ${LEG_CAST.shade.toFixed(2)}, smoothstep(-0.6, 0.8, away)) * uLimbPx;
      for (int k = 1; k <= 24; k++) {
        float t = reach * float(k) / 24.0;
        ivec2 q = p + ivec2(round(uUpPx * t));
        if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) {
          break;
        }
        float aq = texelFetch(tCol, q, 0).a;
        if (aq < 0.5) {
          break;
        }
        if (drapeOf(aq)) {
          dark = depthAt(q) > z0 - ${DRAPE_CAST.gap.toFixed(3)} ? 1.0 : 0.0;
          break;
        }
      }
    }
    oMask = vec4(dark, float(g + 1) / 255.0, gloss, 1.0);
    return;
  }
  bool hangs = drapeOf(texelFetch(tCol, p, 0).a);
  if (dark < 1.0 && hangs && uLimbPx > 0.0) {
    // hanging cloth under a belt, a sash, a hem or an arm standing in front of it (DRAPE_CAST)
    float reach = ${DRAPE_CAST.reach.toFixed(3)} * uLimbPx;
    for (int k = 1; k <= 24; k++) {
      float t = reach * float(k) / 24.0;
      ivec2 q = p + ivec2(round(uUpPx * t));
      if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) {
        break;
      }
      float aq = texelFetch(tCol, q, 0).a;
      if (aq < 0.5) {
        break;
      }
      if (!drapeOf(aq) && groupOf(pieceOf(texelFetch(tInfo, q, 0))) != 255 && depthAt(q) > z0 - ${DRAPE_CAST.gap.toFixed(3)}) {
        dark = 1.0;
        break;
      }
    }
  }
  if (dark < 1.0 && uLimbPx > 0.0 && !narrow && lameNo == 0) {
    // beside an arm lying over this cloth (ARM_SHADE): on the side of it away from the key
    float reach = ${ARM_SHADE.reach.toFixed(3)} * uLimbPx;
    for (int k = 0; k < 12 && dark < 1.0; k++) {
      float a = float(k) * 0.5235988;
      vec2 dir = vec2(cos(a), sin(a));
      if (dot(dir, uKeyPx) < ${ARM_SHADE.side.toFixed(2)}) {
        continue;
      }
      for (int j = 1; j <= 3; j++) {
        ivec2 q = p + ivec2(round(dir * reach * float(j) / 3.0));
        if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) {
          break;
        }
        float aq = texelFetch(tCol, q, 0).a;
        if (aq < 0.5) {
          break;
        }
        int lq = limbOf(aq);
        if ((lq == 0 || lq == 1) && depthAt(q) > z0 + ${ARM_SHADE.gap.toFixed(3)}) {
          dark = 1.0;
          break;
        }
      }
    }
  }
  if (dark < 1.0 && uShadowOn > 0.5 && !narrow) {
    // what the key cannot see: the point in figure space, carried into the key's depth map
    vec2 w = ((vec2(p) + 0.5) / uSize * 2.0 - 1.0 - uT) * (1.0 - uPersp * z0);
    vec2 xy = vec2(uInv.x * w.x + uInv.y * w.y, uInv.z * w.x + uInv.w * w.y);
    vec4 lp = uLightMat * vec4(xy, z0, 1.0);
    vec2 sz = vec2(textureSize(tShadow, 0));
    vec2 st = (lp.xy * 0.5 + 0.5) * sz - 0.5;
    ivec2 s0 = ivec2(floor(st + 0.5));
    float here = lp.z * 0.5 + 0.5;
    // a surface turned from the key needs more room before it shadows itself
    float bias = uBias * (1.0 + 2.0 * (1.0 - n0.z)) + (id == ${ID.shirt} ? uInsetClear : 0.0);
    float hit = 0.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        ivec2 q = clamp(s0 + ivec2(i, j), ivec2(0), ivec2(sz) - 1);
        hit += here > texelFetch(tShadow, q, 0).r + bias ? 1.0 : 0.0;
      }
    }
    dark = max(dark, hit / 9.0);
  }
  if (inset) {
    // a band along the edge of a lapel (or the coat's front) standing between it and the key
    for (int k = 1; k <= 24; k++) {
      float t = float(k);
      if (t > uBand) {
        break;
      }
      ivec2 q = p + ivec2(round(uKeyPx * t));
      if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y || texelFetch(tCol, q, 0).a < 0.5) {
        break;
      }
      int iq = pieceOf(texelFetch(tInfo, q, 0));
      if (iq == ${ID.lapel} || iq == ${ID.blazerL} || iq == ${ID.blazerR} || iq == ${ID.collar} || iq == ${ID.vest} || iq == ${ID.jacket}) {
        dark = 1.0;
        break;
      }
    }
    oMask = vec4(dark, float(g + 1) / 255.0, gloss, 1.0);
    return;
  }
  if (dark < 1.0 && uRing >= 1.0 && lameNo == 0) {
    // a crevice: nearer cloth standing over the surface's own tangent plane on enough of a ring round it
    float nz = max(n0.z, 0.35);
    float count = 0.0;
    for (int k = 0; k < 12; k++) {
      float a = float(k) * 0.5235988;
      vec2 o = vec2(cos(a), sin(a)) * uRing;
      ivec2 q = p + ivec2(round(o));
      if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y || texelFetch(tCol, q, 0).a < 0.5) {
        continue;
      }
      vec2 f = figureStep(o, z0);
      float plane = z0 - (n0.x * f.x + n0.y * f.y) / nz;
      count += depthAt(q) - plane > uNear ? 1.0 : 0.0;
    }
    if (count / 12.0 > uShare) {
      dark = 1.0;
    }
  }
  int mat = materialOf(id);
  // hanging cloth on video has its folds drawn (DRAPE), not found in its normals
  if (dark < 1.0 && (mat == ${MAT.cloth} || mat == ${MAT.leather}) && !drapeOf(texelFetch(tCol, p, 0).a)) {
    // a valley in the cloth: shadow down its length
    if (valley(p, id, size) > 1.6) {
      dark = 1.0;
    }
  }
  oMask = vec4(dark, float(g + 1) / 255.0, gloss, 1.0);
}
`;

/**
 * One direction of the mask's blur: a Gaussian that never reaches across into another group of pieces, so a
 * shadow stops at the seam it should stop at and a piece's own shadow is rounded, not shrunk, at its edge.
 */
const BLUR_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tSrc;
uniform vec2 uSize;
uniform vec2 uDir;
uniform int uRadius;
uniform float uSigma;
uniform float uWideG;
uniform int uWideRadius;
uniform float uWideSigma;
out vec4 oMask;
void main() {
  ivec2 size = ivec2(uSize);
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 c = texelFetch(tSrc, p, 0);
  oMask = vec4(0.0);
  ivec2 dir = ivec2(uDir);
  if (c.g <= 0.0) {
    // none of the figure's cloth here (a mark, a card, or past the figure's edge): it carries the shadow of the cloth
    // beside it, so the print's filtered read of the mask is not pulled toward the light along a mark's edge (a lit
    // sliver of the trousers under the hem's band of shadow)
    float s = 0.0;
    float n = 0.0;
    for (int k = -2; k <= 2; k++) {
      ivec2 q = p + dir * k;
      if (k == 0 || q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) {
        continue;
      }
      vec4 t = texelFetch(tSrc, q, 0);
      if (t.g > 0.0) {
        float w = 1.0 / float(k * k);
        s += t.r * w;
        n += w;
      }
    }
    oMask = vec4(n > 0.0 ? s / n : c.r, 0.0, 0.0, 1.0);
    return;
  }
  float sr = 0.0;
  float sb = 0.0;
  float sw = 0.0;
  // and every piece's, for a sliver
  float ar = 0.0;
  float aw = 0.0;
  // the shirt's (uWideG: its group) is rounded wider before it is cut
  bool wide = uWideG > 0.0 && abs(c.g - uWideG) < 0.5 / 255.0;
  float sigma = wide ? uWideSigma : uSigma;
  int radius = wide ? uWideRadius : uRadius;
  float k2 = -0.5 / (sigma * sigma);
  for (int k = -radius; k <= radius; k++) {
    ivec2 q = p + dir * k;
    if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) {
      continue;
    }
    vec4 t = texelFetch(tSrc, q, 0);
    if (t.g <= 0.0) {
      continue;
    }
    float w = exp(float(k * k) * k2);
    ar += t.r * w;
    aw += w;
    if (abs(t.g - c.g) > 0.5 / 255.0) {
      continue;
    }
    sr += t.r * w;
    sb += t.b * w;
    sw += w;
  }
  // a sliver of a piece showing between two others (a waistband under a hem) is too thin to have a shadow of its
  // own: it takes the shadow round it, or it is a broken line of light along the seam
  float own = smoothstep(0.12, 0.3, sw / aw);
  oMask = vec4(mix(ar / aw, sr / sw, own), c.g, sb / sw, 1.0);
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
uniform sampler2D tMat;
uniform float uMirror;
uniform float uFoldReach;
uniform float uFoldK;
uniform float uScreen;
uniform float uInnerK;
uniform vec3 uLight;
uniform sampler2D tShade;
uniform sampler2D tCut;
out vec4 oEdge;
${MATERIAL_OF}
${READ}
${LIMB_OF}
${CUT_OF}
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
  if (uScreen > 0.5 && id0 == ${CARD}) {
    // a drawn hand cut where a piece stands in front of it (a hand hanging behind the thigh), or a part drawn only to
    // hide (the body under a late arm): that piece's outline along the cut, in its ink, on the hand's side of it too,
    // so the line runs down the cut and not only a hair's width of it on the piece's side
    float zc = i0.a + texelFetch(tInk, p, 0).a / 255.0;
    for (int k = 0; k < 4; k++) {
      ivec2 q = p + NEXT[k];
      if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) {
        continue;
      }
      vec4 iq = texelFetch(tInfo, q, 0);
      vec4 kq = texelFetch(tInk, q, 0);
      int idq = pieceOf(iq);
      bool solid = texelFetch(tCol, q, 0).a >= 0.5;
      bool cuts = solid ? groupOf(idq) != 255 : idq == ${HIDER};
      if (cuts && iq.a + kq.a / 255.0 > zc + uJoin * 0.1) {
        oEdge = vec4(kq.rgb, 1.0);
        return;
      }
    }
    return;
  }
  int g0 = groupOf(id0);
  float hide0 = capeCut(p, size);
  if (g0 == 255 || hide0 >= 1.0) {
    return;
  }
  vec4 k0 = texelFetch(tInk, p, 0);
  float z0 = i0.a + k0.a / 255.0;
  vec3 n0 = normalOf(i0);
  vec4 col0 = texelFetch(tCol, p, 0);
  vec3 c0 = col0.rgb;
  // a drawn limb on the screen has no creases of its own: its folds are drawn (LIMB_BAND), not found in its normals
  bool drawnLimb = uScreen > 0.5 && limbOf(col0.a) >= 0;
  float w = 0.0;
  float seam = 0.0;
  for (int k = 0; k < 4; k++) {
    ivec2 q = p + NEXT[k];
    if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y || texelFetch(tCol, q, 0).a < 0.5 || capeCut(q, size) > hide0) {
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
    // on the screen a trim's edge where it lies on the plate or cloth it edges is the trim's own line, in its ink,
    // whichever of the two stands a hair nearer: drawn on whichever side was nearer it came and went as the tube
    // rolled under the plate's edge and out again, a row of dashes in two inks
    if (uScreen > 0.5 && (id0 == ${ID.trim}) != (id1 == ${ID.trim})) {
      if (id0 == ${ID.trim} ? gap > -uJoin * 3.0 : gap > uJoin * 3.0) {
        w = max(w, uWeight.y);
      }
      continue;
    }
    if (gap < -0.00002) {
      continue;
    }
    // where a piece meets the same cloth (a lapel on its coat, a seam) the line is lighter than where cloths meet
    bool same = distance(c0, texelFetch(tCol, q, 0).rgb) < 0.12;
    if (g1 != g0) {
      if (same) {
        seam = max(seam, uWeight.y);
      } else {
        w = max(w, uWeight.y);
      }
    } else if (id1 != id0) {
      // sewn pieces: a line where one stands clear of the other, or where it turns away at its own edge; on the
      // screen from a smaller gap, so a hem lying close on the cloth under it is one line, not a dash wherever it
      // happens to stand clear
      float join = uScreen > 0.5 ? uJoin * 0.3 : uJoin;
      float sewn = uWeight.y * max(smoothstep(join, uJoin * 3.0, gap), smoothstep(0.4, 0.15, abs(n0.z)));
      // on the screen a sleeve's contour where it lies on its coat, and one trouser leg's against the other, is the
      // limb's own outline: always drawn, in the ink, however close the two stand
      // (along the sleeve's own outline, not across the shoulder where it is set in and the two meshes cross)
      bool sleeve0 = id0 == ${ID.sleeveL} || id0 == ${ID.sleeveR};
      bool sleeve1 = id1 == ${ID.sleeveL} || id1 == ${ID.sleeveR};
      bool rim = sleeve0 ? limbRim(col0.a) : limbRim(texelFetch(tCol, q, 0).a);
      bool legs = (id0 == ${ID.trouserL} && id1 == ${ID.trouserR}) || (id0 == ${ID.trouserR} && id1 == ${ID.trouserL});
      if (uScreen > 0.5 && ((sleeve0 != sleeve1 && rim) || legs)) {
        w = max(w, uWeight.y);
        continue;
      }
      if (same) {
        seam = max(seam, sewn);
      } else {
        w = max(w, sewn);
      }
    } else {
      w = max(w, uWeight.y * smoothstep(uDepth, uDepth * 2.0, gap));
      if (!drawnLimb) {
        // on the screen a crease is drawn only where it is firm (INNER_FIRM): a weak one comes and goes along its
        // length as the facets turn, a line of dots
        float crease = smoothstep(uCrease, uCrease - 0.35, dot(n0, normalOf(i1)));
        if (uScreen < 0.5 || crease > ${INNER_FIRM.crease.toFixed(2)}) {
          w = max(w, uWeight.z * crease);
        }
      }
    }
  }
  int mat = materialOf(id0);
  bool outline = w >= uWeight.x;
  // the seam's lighter ink, unless a heavier line runs here too
  vec3 inkHere = k0.rgb;
  if (seam > w) {
    w = seam;
    // on the screen from the shadow tone, so a seam in shadow is never lighter than the shadow round it
    inkHere = mix(uScreen > 0.5 ? texelFetch(tShade, p, 0).rgb : c0, k0.rgb, 0.75);
  }
  // nor does hanging cloth: its folds are drawn as wedges from the hem (DRAPE)
  if ((mat == ${MAT.cloth} || mat == ${MAT.leather}) && !drawnLimb && !(uScreen > 0.5 && drapeOf(col0.a))) {
    // a fold: a crest of the valley, one pixel wide, its weight fading out where the valley
    // shallows, so each stroke tapers at both ends
    float v0 = valley(p, id0, size);
    if (v0 > (uScreen > 0.5 ? ${INNER_FIRM.valley.toFixed(2)} : 1.6)) {
      // the crest is the highest across the valley, which is the way the valley bends most sharply; along it
      // the valley hardly changes, and a crest looked for that way too is a scatter of dots
      float xa = valley(p + ivec2(1, 0), id0, size);
      float xb = valley(p - ivec2(1, 0), id0, size);
      float ya = valley(p + ivec2(0, 1), id0, size);
      float yb = valley(p - ivec2(0, 1), id0, size);
      bool across = 2.0 * v0 - xa - xb >= 2.0 * v0 - ya - yb;
      // and a crest of a narrow valley: across a broad one the valley hardly changes, and the highest pixel is
      // wherever the normals' rounding puts it, a scatter of dots down the middle of the cloth
      ivec2 off = across ? ivec2(int(uFoldReach), 0) : ivec2(0, int(uFoldReach));
      float wide = max(valley(p + off, id0, size), valley(p - off, id0, size));
      if ((across ? v0 >= max(xa, xb) : v0 >= max(ya, yb)) && wide < v0 * 0.7) {
        w = max(w, uWeight.z * smoothstep(1.6, 3.2, v0));
      }
    }
  }
  if (w <= 0.0) {
    return;
  }
  // heavier where the surface turns from the light, as the drawn lines are
  float away = clamp(0.25 - dot(n0.xy, normalize(uLight.xy + vec2(1e-4))), 0.0, 1.0);
  if (uScreen > 0.5) {
    // the screen's pen: the outline at its full weight on the shadow side and seven tenths of it where the light
    // hits; a line inside the figure the same, at its own finer weight, tapering with its edge
    float lean = 0.7 + 0.3 * away;
    float f = outline ? 1.0 : uInnerK * min(1.0, w / uWeight.y);
    oEdge = vec4(inkHere, max(f * lean, 2.0 / 255.0));
    return;
  }
  // the page's pen: the silhouette heavier still against the lines inside it, and metal's edge the heaviest, as
  // the sword's is
  float heavy = outline ? (mat == ${MAT.metal} ? 1.35 : 1.25) : 0.8;
  float lean = outline ? 0.7 + 0.75 * away : 0.5 + 0.95 * away;
  oEdge = vec4(inkHere, max(min(1.0, w * heavy * lean / 1.45), 2.0 / 255.0));
}
`;

/**
 * On the screen a line inside the figure shorter than `run` (figure units: about 0.15 of a head's radius) is
 * dropped: a crease or fold that comes and goes along its length leaves dashes and dots, not a stroke. The lines are
 * first boiled down to blocks of `block` pixels a side (each block the strongest kind of line in it: none, a line
 * inside the figure, an outline), and each block of a line inside the figure is walked both ways, a block at a time to
 * the neighbour most nearly straight on (turning no more than a right angle, `cone`, so a lame's edge goes round its
 * corner into the next), its length how far the walk gets from where it set off, up to `most` blocks. A line that
 * runs into an outline is kept however short, as a fold running in from the silhouette is drawn. A line inside the
 * figure is lighter than `inner` on the screen and an outline never is (EDGE_FRAG's screen pen: 0.69 of the outline
 * at most). The line's own pixels are kept or dropped with their block (ROW_FRAG). A kept line narrows to a point over
 * the last `taper` of its length at each end that does not run into an outline (its length as far as the walk goes).
 */
const INNER_RUN = { run: 0.19, inner: 0.695, most: 24, cone: 0.0, block: 2, taper: 0.15 } as const;
/** Each block of the edges as the kind of line in it (PRUNE_FRAG): r 0 none, 0.5 inside the figure, 1 an outline. */
const BLOCK_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tEdge;
uniform vec2 uSize;
out vec4 oKind;
void main() {
  ivec2 b = ivec2(gl_FragCoord.xy);
  ivec2 size = ivec2(uSize);
  float k = 0.0;
  for (int y = 0; y < ${INNER_RUN.block}; y++) {
    for (int x = 0; x < ${INNER_RUN.block}; x++) {
      ivec2 q = b * ${INNER_RUN.block} + ivec2(x, y);
      if (q.x < size.x && q.y < size.y) {
        float a = texelFetch(tEdge, q, 0).a;
        k = max(k, a <= 0.0 ? 0.0 : (a >= ${INNER_RUN.inner} ? 1.0 : 0.5));
      }
    }
  }
  oKind = vec4(k, 0.0, 0.0, 1.0);
}
`;
/** Whether each block's line inside the figure is kept (r 1) or dropped (r 0), walked on the blocks (BLOCK_FRAG). */
const PRUNE_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tKind;
uniform vec2 uBlocks;
uniform float uRun;
out vec4 oKeep;
// 0: nothing, 1: a line inside the figure, 2: an outline
int kindAt(ivec2 q, ivec2 size) {
  if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) {
    return 0;
  }
  return int(round(texelFetch(tKind, q, 0).r * 2.0));
}
// how far the line runs from p setting off along dir, in blocks; past uRun if it meets an outline
float runFrom(ivec2 p, vec2 dir, ivec2 size) {
  ivec2 at = p;
  float len = 0.0;
  for (int i = 0; i < ${INNER_RUN.most}; i++) {
    if (len >= uRun) {
      break;
    }
    ivec2 best = ivec2(0);
    float most = -2.0;
    for (int dy = -1; dy <= 1; dy++) {
      for (int dx = -1; dx <= 1; dx++) {
        if (dx == 0 && dy == 0) {
          continue;
        }
        vec2 o = vec2(float(dx), float(dy));
        float on = dot(o, dir) / length(o);
        if (on < ${INNER_RUN.cone.toFixed(2)}) {
          continue;
        }
        int got = kindAt(at + ivec2(dx, dy), size);
        if (got == 2) {
          return uRun + 1.0;
        }
        if (got == 1 && on > most) {
          most = on;
          best = ivec2(dx, dy);
        }
      }
    }
    if (most < -1.0) {
      break;
    }
    at += best;
    len = max(len, length(vec2(at - p)));
    dir = normalize(dir + normalize(vec2(best)));
  }
  return len;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  oKeep = vec4(1.0);
  ivec2 size = ivec2(uBlocks);
  if (uRun <= 0.0 || kindAt(p, size) != 1) {
    return;
  }
  // the first of the four ways through this block that runs long enough, and how near this is to its nearer end: a
  // stroke tapers to a point over its last INNER_RUN taper of its length (an end running into an outline is not an
  // end: its walk comes back past uRun)
  for (int k = 0; k < 4; k++) {
    float a = 0.7853982 * float(k);
    vec2 dir = vec2(cos(a), sin(a));
    float ahead = runFrom(p, dir, size);
    float behind = runFrom(p, -dir, size);
    float len = ahead + behind + 1.0;
    if (len >= uRun) {
      oKeep = vec4(1.0, clamp((min(ahead, behind) + 0.5) / max(${INNER_RUN.taper.toFixed(2)} * len, 1.0), 0.0, 1.0), 0.0, 1.0);
      return;
    }
  }
  oKeep = vec4(0.0, 0.0, 0.0, 1.0);
}
`;

/**
 * Along each row, the edge whose line reaches furthest toward this pixel: its offset and weight. A line inside the
 * figure whose block was dropped (PRUNE_FRAG) is not there.
 */
const ROW_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tEdge;
uniform sampler2D tKeep;
uniform float uPrune;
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
    if (uPrune > 0.5 && f > 0.0 && f < ${INNER_RUN.inner}) {
      // dropped, or tapering toward its end
      vec4 keep = texelFetch(tKeep, ivec2(x, p.y) / ${INNER_RUN.block}, 0);
      f = keep.r < 0.5 ? 0.0 : f * keep.g;
    }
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
 * laid over the fill or its shadow tone (whichever the cleaned mask says),
 * with metal's streak and a backlit set's rim under it. Written upside down,
 * so the rows read back top first.
 */
const LINE_FRAG = `
precision highp float;
precision highp int;
uniform sampler2D tNear;
uniform sampler2D tEdge;
uniform sampler2D tCol;
uniform sampler2D tShade;
uniform sampler2D tMask;
uniform sampler2D tInfo;
uniform sampler2D tGroup;
uniform sampler2D tMat;
uniform vec2 uSize;
uniform int uReach;
uniform float uHalf;
uniform vec4 uMaskUv;
uniform vec4 uRim;
uniform vec2 uRimDir;
uniform float uRimReach;
uniform float uMetalWhite;
uniform float uTaper;
uniform sampler2D tInk;
uniform sampler2D tCut;
out vec4 oColor;
${MATERIAL_OF}
int groupOf(int id) {
  return int(round(texelFetch(tGroup, ivec2(id, 0), 0).r * 255.0));
}
${CUT_OF}
/** A threshold at a half, antialiased over the pixel. */
float cut(float v) {
  return clamp((v - 0.5) / max(fwidth(v), 1e-3) + 0.5, 0.0, 1.0);
}
void main() {
  ivec2 size = ivec2(uSize);
  ivec2 p = ivec2(int(gl_FragCoord.x), size.y - 1 - int(gl_FragCoord.y));
  vec2 uv = min((vec2(p) + 0.5) * uMaskUv.xy, uMaskUv.zw);
  vec4 mask = texture(tMask, uv);
  float shadow = cut(mask.r);
  float gloss = cut(mask.b);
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
      // (on video a line narrower than a pixel, as at a stroke's tapered end, fades as it narrows, not to a half-tone dot)
      float thin = uTaper > 0.5 ? clamp(n.g * uHalf * 2.0, 0.0, 1.0) : 1.0;
      float c = clamp(n.g * uHalf + 0.5 - sqrt(dx * dx + float(d * d)), 0.0, 1.0) * thin;
      if (c > cover) {
        cover = c;
        from = ivec2(p.x + int(dx), y);
      }
    }
  }
  vec4 c0 = texelFetch(tCol, p, 0);
  float sliver = c0.a > 0.5 ? capeCut(p, size) : 0.0;
  bool here = c0.a > 0.5 && sliver < 1.0;
  vec3 base = c0.rgb;
  if (here) {
    int id = int(round(texelFetch(tInfo, p, 0).r * 255.0));
    if (groupOf(id) != 255) {
      base = mix(c0.rgb, texelFetch(tShade, p, 0).rgb, shadow);
      if (gloss > 0.0) {
        float white = materialOf(id) == ${MAT.metal} ? uMetalWhite : 0.45;
        base = mix(base, mix(c0.rgb, vec3(1.0), white), gloss * (1.0 - shadow));
      }
    }
    if (uRim.a > 0.0) {
      // the set's light behind the figure: a band inside the outline wherever the outline faces it
      for (int k = 1; k <= 24; k++) {
        float t = float(k);
        if (t > uRimReach) {
          break;
        }
        ivec2 q = p + ivec2(round(uRimDir * t));
        if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y || texelFetch(tCol, q, 0).a < 0.5) {
          base = mix(base, uRim.rgb, uRim.a);
          break;
        }
      }
    }
  }
  if (cover <= 0.0) {
    oColor = here ? vec4(base, 1.0 - sliver) : vec4(0.0);
    return;
  }
  vec3 ink = texelFetch(tEdge, from, 0).rgb;
  oColor = here ? vec4(mix(base, ink, cover), mix(1.0 - sliver, 1.0, cover)) : vec4(ink, cover);
}
`;

/** A card's own canvas, texture and material, reused frame to frame. */
type CardSlot = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; texture: CanvasTexture; material: RawShaderMaterial };

type Gl = {
  renderer: WebGLRenderer;
  /** the cel pass: fill, piece and normal and depth, ink, shadow tone and flags */
  target: WebGLRenderTarget;
  /** the key's depth map */
  shadow: WebGLRenderTarget;
  /** the shadow mask, raw then blurred one way, then the other (back into the first) */
  maskA: WebGLRenderTarget;
  maskB: WebGLRenderTarget;
  /** the cape's pixels not drawn on the screen (SLIVER_FRAG) */
  slivers: WebGLRenderTarget;
  /** the cape's pixels not drawn on the screen, scraps included (ISLAND_FRAG) */
  islands: WebGLRenderTarget;
  edges: WebGLRenderTarget;
  /** the edges in blocks, and which blocks' lines inside the figure are kept (INNER_RUN) */
  blocks: WebGLRenderTarget;
  keep: WebGLRenderTarget;
  rows: WebGLRenderTarget;
  out: WebGLRenderTarget;
  scene: Scene;
  camera: Camera;
  /** the key's lens, and what stands in its view */
  keyCamera: Camera;
  keyScene: Scene;
  keyPool: Mesh[];
  /** the drawn head and its hair, as the key sees them */
  head: Mesh;
  hair: Mesh;
  cel: RawShaderMaterial;
  depth: RawShaderMaterial;
  keyDepth: RawShaderMaterial;
  mask: RawShaderMaterial;
  blur: RawShaderMaterial;
  cut: RawShaderMaterial;
  isle: RawShaderMaterial;
  edge: RawShaderMaterial;
  block: RawShaderMaterial;
  prune: RawShaderMaterial;
  row: RawShaderMaterial;
  line: RawShaderMaterial;
  quad: Mesh;
  /** each piece's material, as MAT numbers, and the table it was built from */
  matTexture: DataTexture;
  matKey: string;
  pool: Mesh[];
  cards: CardSlot[];
  /** the printed figure comes back through here on its way to the drawing */
  paper: HTMLCanvasElement;
  paperCtx: CanvasRenderingContext2D;
};

let gl: Gl | null = null;

const flat = (count: number, filter: typeof NearestFilter | typeof LinearFilter = NearestFilter) =>
  new WebGLRenderTarget(512, 512, {
    count,
    type: UnsignedByteType,
    minFilter: filter,
    magFilter: filter,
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
  const target = flat(4);
  const shadow = new WebGLRenderTarget(SHADOW_MAP, SHADOW_MAP, {
    type: UnsignedByteType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: true,
    depthTexture: new DepthTexture(SHADOW_MAP, SHADOW_MAP),
    generateMipmaps: false,
  });
  const maskA = flat(1, LinearFilter);
  const maskB = flat(1);
  const slivers = flat(1);
  const islands = flat(1);
  const edges = flat(1);
  const blocks = flat(1);
  const keep = flat(1);
  const rows = flat(1);
  const out = flat(1);
  const depthScale = { value: 0.5 / DEPTH_SPAN };
  const light = { value: LIGHT.clone() };
  const cel = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: CEL_VERT,
    fragmentShader: CEL_FRAG,
    uniforms: {
      uLight: light,
      uMirror: { value: 1 },
      uFlatten: { value: FLATTEN },
      uTerminator: { value: TERMINATOR },
      uDepthScale: depthScale,
      uDrape: { value: new Vector2() },
      uFoldHalf: { value: (HOUSE_LINE * WEIGHT.fold) / 2 },
      uVideo: { value: 1 },
      uMidAt: { value: new Vector3() },
      uMidSide: { value: new Vector3() },
      uHead: { value: new Vector4() },
      uFarSide: { value: 0 },
      uLimbOn: { value: 0 },
      uDrapeSide: { value: 0 },
      uSegA: { value: Array.from({ length: LIMB_SEGS }, () => new Vector3()) },
      uSegB: { value: Array.from({ length: LIMB_SEGS }, () => new Vector3()) },
      uSegP: { value: Array.from({ length: LIMB_SEGS }, () => new Vector3()) },
      uSegC: { value: Array.from({ length: LIMB_SEGS }, () => new Vector3()) },
      uSegF: { value: Array.from({ length: LIMB_SEGS }, () => new Vector4(0, 0, 1, -1)) },
    },
    side: DoubleSide,
  });
  const depth = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: CEL_VERT,
    fragmentShader: DEPTH_FRAG,
    side: DoubleSide,
    uniforms: { uDepthScale: depthScale },
  });
  const keyDepth = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: SHADOW_VERT,
    fragmentShader: SHADOW_FRAG,
    side: DoubleSide,
    colorWrite: false,
  });
  const groups = new Uint8Array(256 * 4);
  for (let id = 0; id < 256; id += 1) {
    groups[id * 4] = GROUPS[id] ?? id;
  }
  const groupTexture = new DataTexture(groups, 256, 1, RGBAFormat, UnsignedByteType);
  groupTexture.needsUpdate = true;
  const matTexture = new DataTexture(new Uint8Array(256 * 4), 256, 1, RGBAFormat, UnsignedByteType);
  cel.uniforms.tMat = { value: matTexture };
  const mirror = cel.uniforms.uMirror ?? { value: 1 };
  const size = new Vector2();
  const reach = { value: 2 };
  const half = { value: 1 };
  const foldReach = { value: 3 };
  const foldK = { value: 100 };
  const read = {
    tCol: { value: target.textures[0] },
    tInfo: { value: target.textures[1] },
    tInk: { value: target.textures[2] },
    tGroup: { value: groupTexture },
    tMat: { value: matTexture },
    uSize: { value: size },
    uMirror: mirror,
    uFoldReach: foldReach,
    uFoldK: foldK,
  };
  const mask = pass(MASK_FRAG, {
    ...read,
    tShade: { value: target.textures[3] },
    tShadow: { value: shadow.depthTexture },
    uQ: { value: 1 },
    uInv: { value: new Vector4(1, 0, 0, 1) },
    uT: { value: new Vector2() },
    uPersp: { value: 0 },
    uDepthScale: depthScale,
    uLightMat: { value: new Matrix4() },
    uShadowOn: { value: 1 },
    uBias: { value: 0 },
    uInsetClear: { value: 0 },
    uRing: { value: 0 },
    uNear: { value: CREVICE.near },
    uShare: { value: CREVICE.share },
    uBand: { value: 0 },
    uKeyPx: { value: new Vector2() },
    uKeyFig: { value: new Vector2() },
    uCastPx: { value: new Vector2() },
    uLimbPx: { value: 0 },
    uLimbGap: { value: 0 },
    uUpPx: { value: new Vector2() },
  });
  const blur = pass(BLUR_FRAG, {
    tSrc: { value: maskA.texture },
    uSize: { value: new Vector2() },
    uDir: { value: new Vector2(1, 0) },
    uRadius: { value: 1 },
    uSigma: { value: 1 },
    uWideG: { value: 0 },
    uWideRadius: { value: 1 },
    uWideSigma: { value: 1 },
  });
  // a cape's strip past a nearer piece, and a scrap left in one (CAPE_SLIVER), in print pixels; 0 off the screen
  const sliver = { value: 0 };
  const island = { value: 0 };
  const cut = pass(SLIVER_FRAG, {
    tCol: { value: target.textures[0] },
    tInfo: { value: target.textures[1] },
    tInk: { value: target.textures[2] },
    uSize: { value: size },
    uSliver: sliver,
    uSliverGap: { value: CAPE_SLIVER.gap * depthScale.value },
  });
  const isle = pass(ISLAND_FRAG, {
    tCol: { value: target.textures[0] },
    tInfo: { value: target.textures[1] },
    tSliver: { value: slivers.texture },
    uSize: { value: size },
    uIsland: island,
  });
  const edge = pass(EDGE_FRAG, {
    ...read,
    // a fold of one piece over itself, and two pieces sewn together standing apart, in head radii
    uDepth: { value: 0.22 * depthScale.value },
    uJoin: { value: 0.05 * depthScale.value },
    // only a sharp fold is a line
    uCrease: { value: 0.2 },
    uWeight: { value: new Vector3(1, WEIGHT.inner / WEIGHT.outline, WEIGHT.fold / WEIGHT.outline) },
    uScreen: { value: 1 },
    uInnerK: { value: 0.69 },
    uLight: light,
    tShade: { value: target.textures[3] },
    tCut: { value: islands.texture },
  });
  const block = pass(BLOCK_FRAG, { tEdge: { value: edges.texture }, uSize: { value: size } });
  const prune = pass(PRUNE_FRAG, { tKind: { value: blocks.texture }, uBlocks: { value: new Vector2() }, uRun: { value: 0 } });
  const row = pass(ROW_FRAG, { tEdge: { value: edges.texture }, tKeep: { value: keep.texture }, uPrune: { value: 0 }, uSize: { value: size }, uReach: reach, uHalf: half });
  const line = pass(LINE_FRAG, {
    tInk: { value: target.textures[2] },
    tCut: { value: islands.texture },
    tNear: { value: rows.texture },
    tEdge: { value: edges.texture },
    tCol: { value: target.textures[0] },
    tShade: { value: target.textures[3] },
    tMask: { value: maskA.texture },
    tInfo: { value: target.textures[1] },
    tGroup: { value: groupTexture },
    tMat: { value: matTexture },
    uSize: { value: size },
    uReach: reach,
    uHalf: half,
    uMaskUv: { value: new Vector4(1, 1, 1, 1) },
    uRim: { value: new Vector4() },
    uRimDir: { value: new Vector2() },
    uRimReach: { value: 0 },
    uMetalWhite: { value: 0.85 },
    uTaper: { value: 0 },
  });
  const tri = new BufferGeometry();
  tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new Mesh(tri, line);
  quad.frustumCulled = false;
  const ball = new SphereGeometry(1, 20, 14);
  const head = new Mesh(ball, keyDepth);
  const hair = new Mesh(ball, keyDepth);
  for (const m of [head, hair]) {
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
  }
  const paper = document.createElement("canvas");
  gl = {
    renderer,
    target,
    shadow,
    maskA,
    maskB,
    slivers,
    islands,
    edges,
    blocks,
    keep,
    rows,
    out,
    scene: new Scene(),
    camera: new Camera(),
    keyCamera: new Camera(),
    keyScene: new Scene(),
    keyPool: [],
    head,
    hair,
    cel,
    depth,
    keyDepth,
    mask,
    blur,
    cut,
    isle,
    edge,
    block,
    prune,
    row,
    line,
    quad,
    matTexture,
    matKey: "",
    pool: [],
    cards: [],
    paper,
    paperCtx: context2d(paper),
  };
  return gl;
};

/** Bring the material table up to date with MATERIALS: pieces can be registered at any time. */
const refreshMaterials = (g: Gl) => {
  const key = [...MATERIALS].map(([id, m]) => `${id}${m}`).join(",");
  if (key === g.matKey && g.matKey !== "") {
    return;
  }
  const data = g.matTexture.image.data as Uint8Array;
  for (let id = 0; id < 256; id += 1) {
    const own = MATERIALS.has(id) || !SKIN_BY_DEFAULT.includes(id) ? materialOf(id) : "skin";
    data[id * 4] = MAT[own];
  }
  g.matTexture.needsUpdate = true;
  g.matKey = key || "-";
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

/** A plate turning through less than this (radians) round its middle is flat: it gets no streak. */
const PLATE_TURN = 0.3;

/**
 * Where one plate's vertices [a, b) sit across it: how far along the plate's own horizontal (square to its
 * middle normal), as 0..1 from one edge to the other, and that middle's angle (model space). Measured by place,
 * not by how far the normal has turned, so on a boxy plate whose turn is all at its corners a share of the way
 * across is still that share of its width; a streak drawn there runs down the plate's length. Third, how far down
 * the plate the vertex is (0 at its top, 1 at its foot), so the streak's lens is placed on the plate itself. Fourth,
 * how long the plate is from top to foot (figure units).
 */
const plateRun = (n: Float32Array, pos: readonly number[], out: Float32Array, a: number, b: number) => {
  let sx = 0;
  let sz = 0;
  for (let i = a; i < b; i += 1) {
    sx += n[i * 3] ?? 0;
    sz += n[i * 3 + 2] ?? 0;
  }
  const mid = Math.atan2(sx, sz);
  const c = Math.cos(mid);
  const s = Math.sin(mid);
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  let at0 = Number.POSITIVE_INFINITY;
  let at1 = Number.NEGATIVE_INFINITY;
  for (let i = a; i < b; i += 1) {
    const x = n[i * 3] ?? 0;
    const z = n[i * 3 + 2] ?? 0;
    // where across it the vertex stands, along the plate's own horizontal
    const at = (pos[i * 3] ?? 0) * c - (pos[i * 3 + 2] ?? 0) * s;
    at0 = Math.min(at0, at);
    at1 = Math.max(at1, at);
    // a normal pointing up or down says nothing about how far the plate turns
    if (Math.hypot(x, z) < 0.3) {
      continue;
    }
    const turn = Math.atan2(x * c - z * s, z * c + x * s);
    lo = Math.min(lo, turn);
    hi = Math.max(hi, turn);
  }
  if (!(hi - lo > PLATE_TURN && at1 > at0)) {
    return;
  }
  // and how far down it, 0 at its top and 1 at its foot
  let y0 = Number.POSITIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (let i = a; i < b; i += 1) {
    const y = pos[i * 3 + 1] ?? 0;
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  for (let i = a; i < b; i += 1) {
    const at = (pos[i * 3] ?? 0) * c - (pos[i * 3 + 2] ?? 0) * s;
    out[i * 4] = clamp((at - at0) / (at1 - at0), 0, 1);
    out[i * 4 + 1] = mid;
    out[i * 4 + 2] = y1 > y0 ? (y1 - (pos[i * 3 + 1] ?? 0)) / (y1 - y0) : 0;
    out[i * 4 + 3] = y1 - y0;
  }
};

/** Pieces that are halves of one plate (a breastplate in two halves meeting on its ridge): one streak across both. */
const PLATE_OF: Record<number, number> = { [ID.breastplate2]: ID.breastplate };

/** Each vertex's place across and down its plate (see plateRun), or -1 off metal; a plate is a run of one metal piece. */
const platesOf = (m: Built, normals: Float32Array): Float32Array => {
  const count = m.pos.length / 3;
  const out = new Float32Array(count * 4).fill(-1);
  const plateOf = (v: number) => {
    const id = Math.round(m.paint[v * PAINT + 9] ?? 0);
    return PLATE_OF[id] ?? id;
  };
  let start = 0;
  while (start < count) {
    const id = plateOf(start);
    let end = start + 1;
    while (end < count && plateOf(end) === id) {
      end += 1;
    }
    if (materialOf(id) === "metal") {
      plateRun(normals, m.pos, out, start, end);
    }
    start = end;
  }
  return out;
};

/**
 * Where across a breastplate its two halves meet (the ridge down its middle), on every vertex of both halves, as
 * platesOf counts across: -1 off them.
 */
const ridgesOf = (m: Built, plates: Float32Array): Float32Array => {
  const count = m.pos.length / 3;
  const out = new Float32Array(count).fill(-1);
  const half: number[] = [ID.breastplate, ID.breastplate2];
  const span = half.map(() => ({ lo: Number.POSITIVE_INFINITY, hi: Number.NEGATIVE_INFINITY, sum: 0, n: 0 }));
  for (let v = 0; v < count; v += 1) {
    const k = half.indexOf(Math.round(m.paint[v * PAINT + 9] ?? 0));
    const at = plates[v * 4] ?? -1;
    const sp = span[k];
    if (sp && at >= 0) {
      sp.lo = Math.min(sp.lo, at);
      sp.hi = Math.max(sp.hi, at);
      sp.sum += at;
      sp.n += 1;
    }
  }
  const [a, b] = span;
  if (!(a && b && a.n > 0 && b.n > 0)) {
    return out;
  }
  const ridge = a.sum / a.n < b.sum / b.n ? (a.hi + b.lo) / 2 : (b.hi + a.lo) / 2;
  for (let v = 0; v < count; v += 1) {
    if (half.includes(Math.round(m.paint[v * PAINT + 9] ?? 0)) && (plates[v * 4] ?? -1) >= 0) {
      out[v] = ridge;
    }
  }
  return out;
};

/** Bands of plate, each standing over the next: on video each is shaded from a normal that turns only along its length. */
const LAMES = new Set<number>([ID.fauld, ID.fauld2, ID.tasset, ID.tasset2, ID.pauldronL, ID.pauldronR, ID.pauldron2L, ID.pauldron2R, ID.gorget]);
/** A plate thinner than this (head radii), or any trim, takes one tone on video: its few facets would step its shadow. */
const NARROW = 0.08;

/** The unit axis along which a symmetric 3x3 matrix (row major) is least: Jacobi sweeps. */
const leastAxis = (c: number[]): [number, number, number] => {
  const a = [...c];
  const v = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (let sweep = 0; sweep < 8; sweep += 1) {
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      const apq = a[p * 3 + q] ?? 0;
      if (Math.abs(apq) < 1e-12) {
        continue;
      }
      const app = a[p * 3 + p] ?? 0;
      const aqq = a[q * 3 + q] ?? 0;
      const th = 0.5 * Math.atan2(2 * apq, aqq - app);
      const cs = Math.cos(th);
      const sn = Math.sin(th);
      for (let k = 0; k < 3; k += 1) {
        const akp = a[k * 3 + p] ?? 0;
        const akq = a[k * 3 + q] ?? 0;
        a[k * 3 + p] = cs * akp - sn * akq;
        a[k * 3 + q] = sn * akp + cs * akq;
      }
      for (let k = 0; k < 3; k += 1) {
        const apk = a[p * 3 + k] ?? 0;
        const aqk = a[q * 3 + k] ?? 0;
        a[p * 3 + k] = cs * apk - sn * aqk;
        a[q * 3 + k] = sn * apk + cs * aqk;
      }
      for (let k = 0; k < 3; k += 1) {
        const vkp = v[k * 3 + p] ?? 0;
        const vkq = v[k * 3 + q] ?? 0;
        v[k * 3 + p] = cs * vkp - sn * vkq;
        v[k * 3 + q] = sn * vkp + cs * vkq;
      }
    }
  }
  const d = [a[0] ?? 0, a[4] ?? 0, a[8] ?? 0];
  const i = d.indexOf(Math.min(...d));
  return [v[i] ?? 0, v[3 + i] ?? 0, v[6 + i] ?? 0];
};

/** The spread of a set of vectors about their mean, as a row-major 3x3, and that mean. */
const spreadOf = (at: (k: number) => [number, number, number], verts: number[]) => {
  const mean = [0, 0, 0];
  for (const k of verts) {
    const p = at(k);
    mean[0] += p[0];
    mean[1] += p[1];
    mean[2] += p[2];
  }
  const n = Math.max(1, verts.length);
  const m: [number, number, number] = [(mean[0] ?? 0) / n, (mean[1] ?? 0) / n, (mean[2] ?? 0) / n];
  const c = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const k of verts) {
    const p = at(k);
    const d = [p[0] - m[0], p[1] - m[1], p[2] - m[2]];
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        c[i * 3 + j] = (c[i * 3 + j] ?? 0) + (d[i] ?? 0) * (d[j] ?? 0);
      }
    }
  }
  return { c, m };
};

/**
 * The normal each vertex of a lame or a narrow piece is shaded from on video (xyz; 0 elsewhere), and which one it
 * is (w, see LAME_NO; 0 for none), so the mask's blur keeps each one's shadow to itself. A lame (a band of plate round a
 * shoulder, the hips, the neck) is shaded from its normal with the turn down its height taken out, so the shadow
 * crosses it as one cut from edge to edge; a piece thinner than NARROW from the mean of its normals turned to the
 * lens, so it is all lit or all in shadow. A piece is one connected run of triangles of one piece number.
 */
const lamesOf = (m: Built, normals: Float32Array): Float32Array => {
  const count = m.pos.length / 3;
  const out = new Float32Array(count * 4);
  const idOf = (v: number) => Math.round(m.paint[v * PAINT + 9] ?? 0);
  const wanted = (id: number) => LAMES.has(id) || id === ID.trim || materialOf(id) === "metal";
  const parent = new Int32Array(count).map((_, i) => i);
  const find = (i: number) => {
    let r = i;
    while (parent[r] !== r) {
      r = parent[r] ?? r;
    }
    let k = i;
    while (parent[k] !== r) {
      const next = parent[k] ?? r;
      parent[k] = r;
      k = next;
    }
    return r;
  };
  for (let t = 0; t + 2 < m.idx.length; t += 3) {
    const a = m.idx[t] ?? 0;
    const id = idOf(a);
    if (!wanted(id)) {
      continue;
    }
    for (const b of [m.idx[t + 1] ?? 0, m.idx[t + 2] ?? 0]) {
      if (idOf(b) === id) {
        parent[find(b)] = find(a);
      }
    }
  }
  const pieces = new Map<number, number[]>();
  for (let v = 0; v < count; v += 1) {
    if (wanted(idOf(v))) {
      const r = find(v);
      const list = pieces.get(r);
      if (list) {
        list.push(v);
      } else {
        pieces.set(r, [v]);
      }
    }
  }
  const pos = (k: number): [number, number, number] => [m.pos[k * 3] ?? 0, m.pos[k * 3 + 1] ?? 0, m.pos[k * 3 + 2] ?? 0];
  const nrm = (k: number): [number, number, number] => [normals[k * 3] ?? 0, normals[k * 3 + 1] ?? 0, normals[k * 3 + 2] ?? 0];
  let lame = 0;
  let narrow = 0;
  for (const verts of pieces.values()) {
    if (verts.length < 3) {
      continue;
    }
    const id = idOf(verts[0] ?? 0);
    // how thin it is: its extent along the way it is least
    const ps = spreadOf(pos, verts);
    const thin = leastAxis(ps.c);
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const k of verts) {
      const p = pos(k);
      const t = p[0] * thin[0] + p[1] * thin[1] + p[2] * thin[2];
      lo = Math.min(lo, t);
      hi = Math.max(hi, t);
    }
    if (hi - lo < NARROW || id === ID.trim) {
      // one tone: the mean of its normals, each counted by how square it faces the lens (a tube's would all cancel)
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (const k of verts) {
        const n = nrm(k);
        const w = Math.max(0, n[2]);
        sx += n[0] * w;
        sy += n[1] * w;
        sz += n[2] * w;
      }
      const l = Math.hypot(sx, sy, sz);
      if (l > 1e-6) {
        narrow = (narrow + 1) % LAME_NO.narrow;
        for (const k of verts) {
          out.set([sx / l, sy / l, sz / l, LAME_NO.lames + 1 + narrow], k * 4);
        }
      }
      continue;
    }
    if (!LAMES.has(id)) {
      continue;
    }
    // a lame is lit or in shadow as one (LAME_SHADE): the mean of its normals, each counted by how square it faces
    // the figure's front and a little besides, so a ring round the neck still has a way it faces
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const k of verts) {
      const n = nrm(k);
      const w = Math.max(0, n[2]) + LAME_SHADE.besides;
      sx += n[0] * w;
      sy += n[1] * w;
      sz += n[2] * w;
    }
    const l = Math.hypot(sx, sy, sz) || 1;
    lame = (lame % LAME_NO.lames) + 1;
    for (const k of verts) {
      out.set([sx / l, sy / l, sz / l, lame], k * 4);
    }
  }
  return out;
};

/** An ermine collar's roll and its modelled spots, flagged in the limb slot for the cel pass (ERMINE). */
const furOf = (m: Built, limb: Float32Array) => {
  const [r, g, b] = ERMINE.color.map((c) => c / 255);
  for (let v = 0; v < limb.length; v += 1) {
    const at = v * PAINT;
    const id = m.paint[at + 9];
    if (id === ID.ermine) {
      limb[v] = ERMINE.roll;
    } else if (id === MARK && Math.abs((m.paint[at] ?? 0) - (r ?? 0)) < 0.01 && Math.abs((m.paint[at + 1] ?? 0) - (g ?? 0)) < 0.01 && Math.abs((m.paint[at + 2] ?? 0) - (b ?? 0)) < 0.01) {
      limb[v] = ERMINE.spot;
    }
  }
};

/**
 * The ermine on a skirt (a band round the hem, one down the front), flagged for the cel pass (ERMINE.band) with each
 * vertex's height over the band's foot (figure units) in its drape slot as -2 less the height (a drape slot under -1
 * is not hanging cloth); the modelled spots on it, as on the collar.
 */
const bandOf = (m: Built, limb: Float32Array, drape: Float32Array) => {
  let y0 = Number.POSITIVE_INFINITY;
  for (let v = 0; v < limb.length; v += 1) {
    if (m.paint[v * PAINT + 9] === ID.ermine) {
      y0 = Math.min(y0, m.pos[v * 3 + 1] ?? 0);
    }
  }
  if (!Number.isFinite(y0)) {
    return;
  }
  const spots = new Float32Array(limb.length);
  furOf(m, spots);
  for (let v = 0; v < limb.length; v += 1) {
    if (spots[v] === ERMINE.spot) {
      limb[v] = ERMINE.spot;
    } else if (m.paint[v * PAINT + 9] === ID.ermine) {
      limb[v] = ERMINE.band;
      drape[v * 3] = -2 - ((m.pos[v * 3 + 1] ?? 0) - y0);
    }
  }
};

/**
 * A built mesh as a three geometry with the paint attributes the cel pass reads. A mesh may carry `bias` (one
 * number per vertex, added to N.L: below zero pulls the shadow over the vertex, above pushes it off), painted
 * where the cloth tucks under (a collar, an armpit, a hem) or faces the light square on; without it, 0. It may carry
 * its own `normals`.
 */
/** Pieces of a skirt's mesh that are not its cloth: trims, fur, belts, marks. */
const NOT_DRAPE = new Set<number>([ID.ermine, ID.trim, ID.belt, ID.buckle, ID.pouch, ID.sash, MARK, CARD]);

/**
 * Hanging cloth's place on it (DRAPE): per vertex, how far down it (0 at its top, 1 at its hem) and the way out from
 * its middle there as it was cut (x and z, unit), or -1 off it. A skirt's mesh is hanging cloth all over but for its
 * trims; on any mesh, a cape and its lining are.
 */
const drapeOf = (m: Built, skirt: boolean): Float32Array => {
  const count = m.pos.length / 3;
  const out = new Float32Array(count * 3).fill(0);
  // a cape is taken round the body it hangs from (the whole mesh's middle), not its own, which a cape over one
  // shoulder pulls to that side
  const groups: { on: (id: number) => boolean; vs: number[]; body: boolean }[] = [
    { on: (id) => skirt && !NOT_DRAPE.has(id), vs: [], body: false },
    { on: (id) => id === ID.cape || id === ID.capeLining, vs: [], body: true },
  ];
  for (let v = 0; v < count; v += 1) {
    out[v * 3] = -1;
    const id = m.paint[v * PAINT + 9] ?? 0;
    const g = groups.find((x) => x.on(id));
    g?.vs.push(v);
  }
  for (const g of groups) {
    if (g.vs.length === 0) {
      continue;
    }
    let x0 = Number.POSITIVE_INFINITY;
    let x1 = Number.NEGATIVE_INFINITY;
    let y0 = Number.POSITIVE_INFINITY;
    let y1 = Number.NEGATIVE_INFINITY;
    let z0 = Number.POSITIVE_INFINITY;
    let z1 = Number.NEGATIVE_INFINITY;
    for (const v of g.vs) {
      const y = m.pos[v * 3 + 1] ?? 0;
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    for (let v = 0; v < count; v += 1) {
      if (!g.body && m.paint[v * PAINT + 9] !== undefined && !g.on(m.paint[v * PAINT + 9] ?? 0)) {
        continue;
      }
      const x = m.pos[v * 3] ?? 0;
      const z = m.pos[v * 3 + 2] ?? 0;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    for (const v of g.vs) {
      const dx = (m.pos[v * 3] ?? 0) - cx;
      const dz = (m.pos[v * 3 + 2] ?? 0) - cz;
      const l = Math.hypot(dx, dz) || 1;
      // the mesh's y is up: its top is its greatest y
      out.set([clamp((y1 - (m.pos[v * 3 + 1] ?? 0)) / Math.max(1e-6, y1 - y0), 0, 1), dx / l, dz / l], v * 3);
    }
  }
  return out;
};

export const geometryOf = (m: Built & { bias?: number[]; round?: Float32Array; normals?: Float32Array; limb?: number; fur?: boolean; skirt?: boolean }): BufferGeometry => {
  const geo = new BufferGeometry();
  // a mesh moved after it was cut (trousers kept inside a coat) can keep the normals of its cut, so the light reads
  // the cloth as it was cut, not the step it was moved by
  const normals = m.normals && m.normals.length === m.pos.length ? m.normals : normalsOf(m);
  geo.setAttribute("position", new BufferAttribute(new Float32Array(m.pos), 3));
  geo.setAttribute("normal", new BufferAttribute(normals, 3));
  const plates = platesOf(m, normals);
  geo.setAttribute("aPlate", new BufferAttribute(plates, 4));
  geo.setAttribute("aRidge", new BufferAttribute(ridgesOf(m, plates), 1));
  geo.setAttribute("aLame", new BufferAttribute(lamesOf(m, normals), 4));
  const paint = new InterleavedBuffer(new Float32Array(m.paint), PAINT);
  geo.setAttribute("fill", new InterleavedBufferAttribute(paint, 3, 0));
  geo.setAttribute("shade", new InterleavedBufferAttribute(paint, 3, 3));
  geo.setAttribute("ink", new InterleavedBufferAttribute(paint, 3, 6));
  geo.setAttribute("pid", new InterleavedBufferAttribute(paint, 1, 9));
  const count = m.pos.length / 3;
  const bias = new Float32Array(count);
  if (m.bias) {
    bias.set(m.bias.slice(0, count));
  }
  geo.setAttribute("aBias", new BufferAttribute(bias, 1));
  // a torso's round section's normal at each vertex, which the light turns its own toward (0: none)
  geo.setAttribute("aRound", new BufferAttribute(m.round && m.round.length === count * 3 ? m.round : new Float32Array(count * 3), 3));
  // which limb the mesh is (LIMB_MESH), so its shadow is drawn from the limb's bones on video
  const limb = new Float32Array(count).fill(m.limb ?? 0);
  if (m.fur) {
    furOf(m, limb);
  }
  const drape = drapeOf(m, Boolean(m.skirt));
  if (m.skirt) {
    bandOf(m, limb, drape);
  }
  geo.setAttribute("aLimb", new BufferAttribute(limb, 1));
  geo.setAttribute("aDrape", new BufferAttribute(drape, 3));
  geo.setIndex(new BufferAttribute(new Uint32Array(m.idx), 1));
  // whether it holds any of a cape, so a print with none skips the cape's passes (CAPE_SLIVER)
  const capes: number[] = [ID.cape, ID.capeLining, ID.capeCollar];
  let cape = false;
  for (let v = 0; v < count && !cape; v++) {
    cape = capes.includes(Math.round(m.paint[v * PAINT + 9] ?? 0));
  }
  geo.userData.cape = cape;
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

type P3 = readonly [number, number, number];

/** A joint the cloth folds at, in figure space (y up): the joint, the far ends of its two bones, the limb's radius. */
export type Bend = { joint: P3; a: P3; b: P3; r: number; /** how deep the folds are, 0..1, when not from the angle */ amount?: number };

/** Where the cloth of one print folds: at its bends, and down a skirt hanging between two heights (figure space). */
export type Folds = { bends: Bend[]; drape?: readonly [number, number] };

/** The drawn head, as the key sees it: its middle in figure space (y up), its radius and roll (rig units). */
export type HeadProxy = { at: P3; r: number; roll: number };

/** The light a print stands in, in screen space (x right, y up, z toward the lens), and a backlit set's rim. */
export type PrintLight = { screenKey: P3; rim?: { color: string; width: number } };

/**
 * The body's midline, in the printed parts' space: a point on it, the body's own sideways axis (unit, toward its
 * +1 side), and which side's leg is further from the lens (+1, -1, or 0 for neither).
 */
export type PrintMid = { at: P3; side: P3; far: number };

/**
 * An arm or a leg as the printed parts see it: its root (shoulder, hip), its middle joint (elbow, knee), its end
 * (wrist, ankle), its radius (head radii) and which side of the body it is on (-1, +1). On video its shadow is drawn
 * from these, not from its normals (see LIMB_BAND).
 */
export type PrintLimb = { kind: "arm" | "leg"; side: number; root: P3; joint: P3; end: P3; r: number };

export type PrintOpts = {
  persp?: number;
  /** where the body's midline is, so a limb's inner side and the far leg are shaded on video */
  mid?: PrintMid | null;
  /** the arms and legs, so each limb's shadow is a drawn shape on video */
  limbs?: PrintLimb[] | null;
  folds?: Folds | undefined;
  /** the drawn head, so it shadows the collar and the shoulders */
  head?: HeadProxy | null;
  /** the shot's light; without it the key is the figure's own (ahead of it, above it) */
  light?: PrintLight | null;
};

/** Load the cloth's drape and the pen's fold width into the cel pass. */
const loadFolds = (g: Gl, folds: Folds | undefined, foldHalf: number) => {
  const u = g.cel.uniforms;
  (u.uDrape?.value as Vector2).set(folds?.drape?.[0] ?? 0, folds?.drape?.[1] ?? 0);
  if (u.uFoldHalf) {
    u.uFoldHalf.value = foldHalf;
  }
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

/**
 * Paint a card's piece onto its canvas at the print's own resolution. `frameUnit` is pixels of a 1080-wide frame per
 * unit, so the pen draws the card's lines at the screen's weight, not the card's.
 */
const paintCard = (g: Gl, i: number, card: Card, perUnit: number, frameUnit: number, key: readonly [number, number] | null) => {
  const slot = cardSlot(g, i, 2 * card.reach * perUnit);
  const k = slot.canvas.width / (2 * card.reach);
  slot.ctx.setTransform(1, 0, 0, 1, 0, 0);
  slot.ctx.clearRect(0, 0, slot.canvas.width, slot.canvas.height);
  slot.ctx.setTransform(k, 0, 0, k, -(card.x - card.reach) * k, -(card.y - card.reach) * k);
  setFramePx(k / frameUnit);
  // the card is laid in the figure's own transform (mirrored, leaning): its drawing takes the shot's key as seen there
  const shot = screenKeyNow();
  if (shot && key) {
    setScreenKey(key);
  }
  card.paint(slot.ctx);
  setScreenKey(shot);
  setFramePx(null);
  slot.texture.needsUpdate = true;
  return slot.material;
};

const lightView = { r: new Vector3(), u: new Vector3(), f: new Vector3() };

/**
 * The key's lens: an orthographic view along the key onto everything that casts (the modelled parts and the
 * head), fitted to their bounds. Returns its projection, or null when nothing casts.
 */
const keyLens = (parts: Part[], head: HeadProxy | null | undefined, key: Vector3): Matrix4 | null => {
  const { r, u, f } = lightView;
  f.copy(key).normalize();
  r.set(0, 1, 0).cross(f);
  if (r.lengthSq() < 1e-6) {
    r.set(1, 0, 0);
  }
  r.normalize();
  u.copy(f).cross(r).normalize();
  const lo = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const hi = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  const take = (p: Vector3) => {
    const v = [p.dot(r), p.dot(u), p.dot(f)];
    for (let i = 0; i < 3; i += 1) {
      lo[i] = Math.min(lo[i] ?? 0, v[i] ?? 0);
      hi[i] = Math.max(hi[i] ?? 0, v[i] ?? 0);
    }
  };
  for (const part of parts) {
    if (part.card) {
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
      take(corner.set(i % 2 ? b.max.x : b.min.x, i % 4 > 1 ? b.max.y : b.min.y, i > 3 ? b.max.z : b.min.z).applyMatrix4(part.matrix));
    }
  }
  if (head) {
    const s = head.r * HEAD_PROXY.hair * 1.2;
    for (let i = 0; i < 8; i += 1) {
      take(corner.set(head.at[0] + (i % 2 ? s : -s), head.at[1] + (i % 4 > 1 ? s : -s), head.at[2] + (i > 3 ? s : -s)));
    }
  }
  const [x0 = 0, y0 = 0, z0 = 0] = lo;
  const [x1 = 1, y1 = 1, z1 = 1] = hi;
  if (!(x1 > x0 && y1 > y0)) {
    return null;
  }
  const dx = (x1 - x0) * 1.02 + 1e-3;
  const dy = (y1 - y0) * 1.02 + 1e-3;
  const dz = z1 - z0 + 0.2;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  // nearer the key is shallower in the map
  return new Matrix4().set(
    (2 * r.x) / dx,
    (2 * r.y) / dx,
    (2 * r.z) / dx,
    (-2 * cx) / dx,
    (2 * u.x) / dy,
    (2 * u.y) / dy,
    (2 * u.z) / dy,
    (-2 * cy) / dy,
    (-2 * f.x) / dz,
    (-2 * f.y) / dz,
    (-2 * f.z) / dz,
    (2 * (z1 + 0.1)) / dz - 1,
    0,
    0,
    0,
    1
  );
};

/** Print the key's depth map: every modelled part (both passes cast) and the stand-in for the drawn head. */
const printKey = (g: Gl, parts: Part[], head: HeadProxy | null | undefined, lens: Matrix4) => {
  g.keyScene.clear();
  let used = 0;
  for (const part of parts) {
    if (part.card) {
      continue;
    }
    let mesh = g.keyPool[used];
    if (!mesh) {
      mesh = new Mesh(part.geo, g.keyDepth);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      g.keyPool.push(mesh);
    }
    used += 1;
    mesh.geometry = part.geo;
    mesh.matrix.copy(part.matrix);
    mesh.matrixWorld.copy(part.matrix);
    g.keyScene.add(mesh);
  }
  if (head) {
    const [hx, hy, hz] = head.at;
    const [rx, ry, rz] = HEAD_PROXY.r.map((k) => k * head.r) as [number, number, number];
    const turn = new Matrix4().makeRotationZ(-head.roll);
    g.head.matrix.makeTranslation(hx, hy, hz).multiply(turn).multiply(new Matrix4().makeScale(rx, ry, rz));
    // the hair sits over the crown and the back of the head, not under the chin
    const s = HEAD_PROXY.hair;
    g.hair.matrix
      .makeTranslation(hx, hy, hz)
      .multiply(turn)
      .multiply(new Matrix4().makeTranslation(0, ry * 0.12, -rz * 0.06))
      .multiply(new Matrix4().makeScale(rx * s, ry * s * 0.92, rz * s));
    for (const m of [g.head, g.hair]) {
      m.matrixWorld.copy(m.matrix);
      g.keyScene.add(m);
    }
  }
  g.keyCamera.projectionMatrix.copy(lens);
  g.keyCamera.projectionMatrixInverse.copy(lens).invert();
  const { renderer } = g;
  g.shadow.viewport.set(0, 0, SHADOW_MAP, SHADOW_MAP);
  g.shadow.scissorTest = false;
  renderer.setRenderTarget(g.shadow);
  renderer.clear(true, true, false);
  renderer.render(g.keyScene, g.keyCamera);
};

const RGBA_FN = /^rgba?\(([^)]+)\)$/i;

/** What each print since the last call cost: its milliseconds, the print's size in pixels and its shadow line (for measuring). */
const times: { ms: number; w: number; h: number; t: number }[] = [];
let lastTerminator = TERMINATOR;
export const printTimes = () => times.splice(0, times.length);


/**
 * Print parts into the 2D context. `which` picks the pass: everything but the
 * late parts, or only the late parts (hidden where the rest is in front).
 */
export const printParts = (ctx: CanvasRenderingContext2D, parts: Part[], which: "body" | "late", o: PrintOpts = {}) => {
  // every finish but the cel prints as it was approved (house.ts); this stream's shadow shapes, pen and key are the cel's
  if (styleNow() !== "cel") {
    printHouse(ctx, parts, which, o.persp ?? 0, o.folds);
    return;
  }
  const t0 = performance.now();
  const size = print(ctx, parts, which, o);
  if (size) {
    times.push({ ms: performance.now() - t0, w: size[0], h: size[1], t: lastTerminator });
    if (times.length > 256) {
      times.shift();
    }
  }
};

const keyNow = new Vector3();
/**
 * On the screen what casts a shadow casts it from higher and further in front than the key that turns the forms
 * (its side scaled, a floor under its height, a step toward the lens): an arm or the head throws a short shape below
 * and beside it, and a glancing key does not drag a long ragged one off every lapel and flap.
 */
const CAST = { side: 0.55, high: 0.6, front: 0.45 } as const;
const castKey = new Vector3();

/** The share of a figure's torso the shadow covers by the key's turn alone (casts and crevices add to it), and how far the line may move to get it. */
const SHADE_SHARE = 0.45;
const TERMINATOR_RANGE = [-0.15, 0.55] as const;
/** How far round its front (the sine of the turn from the lens) the torso counts as seen between the arms. */
const FRONT = 0.75;

/**
 * Where the shadow line falls on this figure, as N.L: so that about SHADE_SHARE of its visible surface (by its area
 * on the screen) is turned from the key, whichever way it stands to it. A key in the figure's face would light it
 * flat and one behind it would leave a sliver lit; the line is a drawing's, placed where it shapes the figure.
 */
const designedTerminator = (parts: Part[], key: Vector3): number => {
  const ds: number[] = [];
  const ws: number[] = [];
  const n = new Vector3();
  const r = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  for (const part of parts) {
    if (part.card) {
      continue;
    }
    const pos = part.geo.getAttribute("position");
    const nor = part.geo.getAttribute("normal");
    const rnd = part.geo.getAttribute("aRound");
    const pid = part.geo.getAttribute("pid");
    const index = part.geo.getIndex();
    // the torso is the mass the eye reads the light on (limbs are tubes, half in shadow whatever the key)
    if (!(pos && nor && index && rnd) || (rnd.count > 0 && rnd.getX(0) === 0 && rnd.getZ(0) === 0)) {
      continue;
    }
    const m = part.matrix;
    const e = m.elements;
    for (let t = 0; t + 2 < index.count; t += 3) {
      const i0 = index.getX(t);
      const i1 = index.getX(t + 1);
      const i2 = index.getX(t + 2);
      const id = pid ? Math.round(pid.getX(i0)) : 0;
      if (id === ID.seat || id === ID.wheel || id === ID.hub) {
        continue;
      }
      a.fromBufferAttribute(pos, i0).applyMatrix4(m);
      b.fromBufferAttribute(pos, i1).applyMatrix4(m);
      c.fromBufferAttribute(pos, i2).applyMatrix4(m);
      const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
      if (area <= 0) {
        continue;
      }
      n.fromBufferAttribute(nor, i0).add(r.fromBufferAttribute(nor, i1)).add(r.fromBufferAttribute(nor, i2));
      n.set(e[0] * n.x + e[4] * n.y + e[8] * n.z, e[1] * n.x + e[5] * n.y + e[9] * n.z, e[2] * n.x + e[6] * n.y + e[10] * n.z).normalize();
      // only what faces the lens is seen
      if (n.z <= 0.05) {
        continue;
      }
      if (rnd) {
        r.fromBufferAttribute(rnd, i0);
        if (r.lengthSq() > 0.25) {
          r.set(e[0] * r.x + e[4] * r.y + e[8] * r.z, 0, e[2] * r.x + e[6] * r.y + e[10] * r.z).normalize();
          // the front between the arms is what is seen of it: its sides are mostly behind the sleeves, and its back
          // half (a cape hanging behind, the backplate) behind the body
          if (Math.abs(r.x) > FRONT || r.z < 0) {
            continue;
          }
          const tip = Math.max(n.y, 0) * ROUND_TIP;
          const flat = Math.sqrt(Math.max(0, 1 - tip * tip));
          r.set(r.x * flat, tip, r.z * flat);
          n.lerp(r, ROUND).normalize();
        }
      }
      const d = (n.x * key.x + n.y * FLATTEN * key.y + n.z * key.z) / Math.hypot(n.x, n.y * FLATTEN, n.z);
      ds.push(d);
      ws.push(area);
    }
  }
  if (ds.length === 0) {
    return TERMINATOR;
  }
  const order = ds.map((_, i) => i).sort((p, q) => (ds[p] ?? 0) - (ds[q] ?? 0));
  const total = ws.reduce((sum, w) => sum + w, 0);
  let run = 0;
  for (const i of order) {
    run += ws[i] ?? 0;
    if (run >= total * SHADE_SHARE) {
      return clamp(ds[i] ?? TERMINATOR, TERMINATOR_RANGE[0], TERMINATOR_RANGE[1]);
    }
  }
  return TERMINATOR;
};

/**
 * Load the limbs' bones into the cel pass (LIMB_BAND), in the printed parts' space with `key` toward the key light:
 * for each bone the side its band of shadow runs down, the inside of the bend at its middle joint and how deep the
 * notch is there, and whether the whole limb is on the body's shadow side. Off video, or without limbs, the cel pass
 * keeps lighting limbs from their normals.
 */
const loadLimbs = (g: Gl, limbs: PrintLimb[] | null | undefined, key: Vector3, mid: PrintMid | null | undefined, video: boolean) => {
  const u = g.cel.uniforms;
  const A = u.uSegA?.value as Vector3[];
  const B = u.uSegB?.value as Vector3[];
  const P = u.uSegP?.value as Vector3[];
  const C = u.uSegC?.value as Vector3[];
  const F = u.uSegF?.value as Vector4[];
  for (const f of F) {
    f.set(0, 0, 1, -1);
  }
  const on = video && Boolean(limbs?.length);
  if (u.uLimbOn) {
    u.uLimbOn.value = on ? 1 : 0;
  }
  if (!(on && limbs)) {
    return;
  }
  const kl = Math.hypot(key.x, key.y);
  // the body's shadow side, as the torso's shadow falls: across the picture from the key, when the body is seen
  // broad enough for its two sides to stand apart there; seen side on, the side turned from the key
  const across = mid ? mid.side[0] : 0;
  const toward = mid ? mid.side[0] * key.x + mid.side[2] * key.z : 0;
  const keySide =
    Math.abs(across) > LIMB_SIDE.broad && Math.abs(key.x) > LIMB_SIDE.key
      ? Math.sign(across * key.x)
      : Math.abs(toward) > KEY_SIDE
        ? Math.sign(toward)
        : 0;
  for (const limb of limbs) {
    const slot = (limb.kind === "arm" ? 0 : 2) + (limb.side < 0 ? 0 : 1);
    const full = keySide !== 0 && Math.sign(limb.side) === -keySide;
    // the bend at the middle joint: how far, and which way its inside faces
    const u0 = new Vector3(...limb.root).sub(new Vector3(...limb.joint)).normalize();
    const u1 = new Vector3(...limb.end).sub(new Vector3(...limb.joint)).normalize();
    const bend = Math.acos(clamp(-u0.dot(u1), -1, 1));
    const amount = clamp(bend / 1.2, 0, 1);
    const inside = new Vector3(u0.x + u1.x, u0.y + u1.y, 0);
    const bones: [P3, P3][] = [
      [limb.root, limb.joint],
      [limb.joint, limb.end],
    ];
    for (const [k, [a, b]] of bones.entries()) {
      const j = slot * 2 + k;
      const ax = b[0] - a[0];
      const ay = b[1] - a[1];
      const al = Math.hypot(ax, ay);
      const whole = Math.hypot(ax, ay, b[2] - a[2]);
      // across the bone as the lens sees it; a bone pointing at the lens takes the way away from the key
      let px = al > 0.25 * whole ? -ay / al : kl > 1e-3 ? -key.x / kl : 1;
      let py = al > 0.25 * whole ? ax / al : kl > 1e-3 ? -key.y / kl : 0;
      const kd = kl > 1e-3 ? (px * key.x + py * key.y) / kl : 0;
      const mx = (mid?.at[0] ?? 0) - (a[0] + b[0]) / 2;
      const my = (mid?.at[1] ?? 0) - (a[1] + b[1]) / 2;
      // the side away from the key; when the key lies along the bone, the side toward the body's middle
      if (Math.abs(kd) > 0.25 ? kd > 0 : px * mx + py * my < 0) {
        px = -px;
        py = -py;
      }
      A[j]?.set(...a);
      B[j]?.set(...b);
      P[j]?.set(px, py, 0);
      const il = Math.hypot(inside.x, inside.y);
      if (amount > 0.08 && il > 0.2 * Math.max(1e-6, inside.length())) {
        C[j]?.set(inside.x / il, inside.y / il, 0);
      } else {
        // a straight limb notches on its shadow side: the elbow's or the knee's crease
        C[j]?.set(px, py, 0);
      }
      const notch = LIMB_BAND.notch[0] + (LIMB_BAND.notch[1] - LIMB_BAND.notch[0]) * amount;
      F[j]?.set(full ? 1 : 0, notch, Math.max(LIMB_BAND.notchMin, LIMB_BAND.notchLen * Math.max(0.6, limb.r / 0.6)), limb.kind === "arm" ? 0 : 1);
    }
  }
};

const print = (ctx: CanvasRenderingContext2D, parts: Part[], which: "body" | "late", o: PrintOpts): [number, number] | null => {
  const persp = o.persp ?? 0;
  const box = extentOf(parts, which, persp);
  if (!box) {
    return null;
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
    return null;
  }
  const g = setup();
  refreshMaterials(g);
  const ss = fineness(rw, rh);
  // the screen's pen on video; a manga page sets a floor under the line (see cel.ts) and keeps the head's weights
  const video = lineFloor() === 0;
  const px = ctx.canvas.width / 1080;
  const outline = video ? clamp(HALF * scale, PEN.outline[0], PEN.outline[1]) * px : Math.max(HALF * scale, lineFloor() * 0.8);
  const inner = video ? clamp(HALF * scale * 0.69, PEN.inner[0], PEN.inner[1]) * px : outline;
  if (g.cel.uniforms.uVideo) {
    g.cel.uniforms.uVideo.value = video ? 1 : 0;
  }
  if (g.line.uniforms.uMetalWhite) {
    g.line.uniforms.uMetalWhite.value = video ? STREAK.white : 0.85;
  }
  if (g.line.uniforms.uTaper) {
    g.line.uniforms.uTaper.value = video ? 1 : 0;
  }
  // a fold is a fine line, but never finer than the page's floor under the line
  loadFolds(g, o.folds, video ? (PEN.fold * px) / scale : Math.max((HOUSE_LINE * WEIGHT.fold * 1.45) / 2, (lineFloor() * 0.6) / scale));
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
  const mirror = m.a * m.d - m.b * m.c < 0 ? -1 : 1;
  if (g.cel.uniforms.uMirror) {
    g.cel.uniforms.uMirror.value = mirror;
  }
  // the key: the shot's, from the same side of the picture for everyone in it (a figure facing left is drawn
  // mirrored, so its own x runs the other way), or the figure's own
  const sk = o.light?.screenKey;
  if (sk) {
    keyNow.set(sk[0] * mirror, sk[1], sk[2]).normalize();
  } else {
    keyNow.copy(LIGHT);
  }
  (g.cel.uniforms.uLight?.value as Vector3).copy(keyNow);
  const mid = o.mid;
  (g.cel.uniforms.uMidAt?.value as Vector3).set(...(mid?.at ?? ([0, 0, 0] as const)));
  (g.cel.uniforms.uMidSide?.value as Vector3).set(...(mid?.side ?? ([0, 0, 0] as const)));
  // the head, for its shadow under the chin on an ermine roll (ROLL_CHIN): x, y and z, its radius (0 for none)
  (g.cel.uniforms.uHead?.value as Vector4).set(o.head?.at[0] ?? 0, o.head?.at[1] ?? 0, o.head?.at[2] ?? 0, o.head?.r ?? 0);
  if (g.cel.uniforms.uFarSide) {
    // the leg in shadow is the one on the side away from the key, as a drawing lights a pair of legs: one lit, the
    // other and the gap between them in shadow; with the key nearly in the figure's face, the one deeper from the lens
    const toward = mid ? mid.side[0] * keyNow.x + mid.side[2] * keyNow.z : 0;
    g.cel.uniforms.uFarSide.value = Math.abs(toward) > KEY_SIDE ? -Math.sign(toward) : (mid?.far ?? 0);
  }
  loadLimbs(g, o.limbs, keyNow, mid, video);
  if (g.cel.uniforms.uDrapeSide) {
    // hanging cloth's shadow side (DRAPE): across the figure from the key; with the key nearly in its face, the
    // side its far leg is on
    const side = Math.abs(keyNow.x) > KEY_SIDE ? -Math.sign(keyNow.x) : mid?.far ? Math.sign(mid.far * (mid.side[0] || 1)) : -1;
    g.cel.uniforms.uDrapeSide.value = video ? side : 0;
  }
  if (g.cel.uniforms.uTerminator) {
    // on the screen the shadow line is placed to shape the figure; the page keeps the house line
    lastTerminator = video ? designedTerminator(parts, keyNow) : TERMINATOR;
    g.cel.uniforms.uTerminator.value = lastTerminator;
  }
  // the key's depth map, from everything that casts
  const lens = keyLens(parts, o.head, video ? castKey.set(keyNow.x * CAST.side, Math.max(keyNow.y, CAST.high), keyNow.z + CAST.front) : keyNow);
  const mu = g.mask.uniforms;
  if (mu.uShadowOn) {
    mu.uShadowOn.value = lens ? 1 : 0;
  }
  if (lens) {
    (mu.uLightMat?.value as Matrix4).copy(lens);
    // the bias, as a share of the map's depth range (the lens maps it onto -1..1)
    if (mu.uBias) {
      mu.uBias.value = (video ? SHADOW_BIAS_SCREEN : SHADOW_BIAS) * Math.hypot(lens.elements[2] ?? 0, lens.elements[6] ?? 0, lens.elements[10] ?? 0) * 0.5;
    }
    if (mu.uInsetClear) {
      mu.uInsetClear.value = video ? INSET.clear * Math.hypot(lens.elements[2] ?? 0, lens.elements[6] ?? 0, lens.elements[10] ?? 0) * 0.5 : 0;
    }
  }
  // the shot's key carried into the rig's units (y down) under this transform, as a card's own unmirrored
  // drawing reads it (cel.ts keyIn)
  const shotKey = screenKeyNow();
  let cardKey: [number, number] | null = null;
  if (shotKey) {
    const det = m.a * m.d - m.b * m.c || 1;
    const kx = (m.d * shotKey[0] + m.c * shotKey[1]) / det;
    const ky = (-m.b * shotKey[0] - m.a * shotKey[1]) / det;
    const l = Math.hypot(kx, ky) || 1;
    cardKey = [kx / l, -ky / l];
  }
  // what this print is given, so one asked for again is drawn from the one kept (see keptPrints)
  const d = digest();
  digestString(d, `${which}|${JSON.stringify(o)}|${JSON.stringify(screenKeyNow())}|${g.matKey}`);
  for (const v of [ctx.canvas.width, ctx.canvas.height, m.a, m.b, m.c, m.d, m.e, m.f, lineFloor(), LIGHT.x, LIGHT.y, LIGHT.z, dx0, dy0, rw, rh, w, h]) {
    digestNumber(d, v);
  }
  if (lens) {
    digestMatrix(d, lens);
  }
  for (const part of parts) {
    digestNumber(d, part.late ? 1 : 0);
    digestMatrix(d, part.matrix);
    if (part.card) {
      const { paint: _, ...where } = part.card;
      digestString(d, JSON.stringify(where));
    } else {
      digestGeometry(d, part.geo);
    }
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
      mesh.material = paintCard(g, cards, part.card, scale * ss, (scale * 1080) / ctx.canvas.width, cardKey);
      digestCard(d, g.cards[cards]);
      cards += 1;
    } else {
      mesh.material = hidden ? g.depth : g.cel;
    }
    // the parts that only hide go down first
    mesh.renderOrder = hidden ? 0 : 1;
    g.scene.add(mesh);
  }
  const key = digestKey(d);
  const was = keptPrint(key);
  if (was) {
    layPrint(ctx, g, was, w, h, dx0, dy0, rw, rh);
    return [w, h];
  }
  if (lens) {
    printKey(g, parts, o.head, lens);
  }
  const { renderer } = g;
  renderer.setClearColor(0x000000, 0);
  aim(g.target, w, h);
  renderer.setRenderTarget(g.target);
  renderer.clear(true, true, false);
  renderer.render(g.scene, g.camera);
  const perUnit = scale * ss;
  // the shadow mask, at a resolution where its blur is a few pixels wide
  const q = clamp(2.5 / (SIGMA * perUnit), 1 / 3, 1);
  const mw = Math.max(1, Math.ceil(w * q));
  const mh = Math.max(1, Math.ceil(h * q));
  const size = g.line.uniforms.uSize?.value as Vector2;
  size.set(w, h);
  // a fold is measured across a twentieth of a head radius, in print pixels
  const e = g.edge.uniforms;
  if (e.uFoldReach && e.uFoldK) {
    e.uFoldReach.value = Math.max(2, Math.round(perUnit * 0.05));
    e.uFoldK.value = perUnit;
  }
  const cu = g.cut.uniforms;
  const iu = g.isle.uniforms;
  const caped = video && parts.some((part) => part.geo.userData.cape === true);
  if (cu.uSliver && iu.uIsland) {
    cu.uSliver.value = caped ? CAPE_SLIVER.wide * perUnit : 0;
    iu.uIsland.value = caped ? CAPE_SLIVER.island * perUnit : 0;
  }
  if (mu.uQ && mu.uRing && mu.uPersp) {
    mu.uQ.value = mw / w;
    mu.uRing.value = CREVICE.ring * perUnit;
    mu.uPersp.value = persp;
  }
  // print pixels back to figure space: the lens's 2x2 inverted, and its offset
  const a11 = ax * m.a;
  const a12 = -ax * m.c;
  const a21 = -ay * m.b;
  const a22 = ay * m.d;
  const det = a11 * a22 - a12 * a21 || 1;
  // the shirt in a V: its band along a lapel, toward the key across the print (see INSET), on the screen only
  const kx = (a11 * keyNow.x + a12 * keyNow.y) * w;
  const ky = (a21 * keyNow.x + a22 * keyNow.y) * h;
  const kl = Math.hypot(kx, ky);
  if (mu.uBand && mu.uKeyPx) {
    mu.uBand.value = video && kl > 1e-6 ? INSET.band * perUnit : 0;
    (mu.uKeyPx.value as Vector2).set(kl > 1e-6 ? kx / kl : 0, kl > 1e-6 ? ky / kl : 0);
  }
  // a drawn limb's cast (LIMB_CAST): its reach in print pixels per figure unit, and the key across the figure
  const keyFig = Math.hypot(keyNow.x, keyNow.y);
  (mu.uKeyFig?.value as Vector2).set(keyFig > 1e-6 ? keyNow.x / keyFig : 0, keyFig > 1e-6 ? keyNow.y / keyFig : 0);
  // and the way it casts across the print: the key's way turned toward the figure's up
  const ux = a12 * w;
  const uy = a22 * h;
  const ul = Math.hypot(ux, uy) || 1;
  const cx = (kl > 1e-6 ? kx / kl : 0) + (LIMB_CAST.up * ux) / ul;
  const cy = (kl > 1e-6 ? ky / kl : 0) + (LIMB_CAST.up * uy) / ul;
  const cl = Math.hypot(cx, cy) || 1;
  (mu.uCastPx?.value as Vector2).set(cx / cl, cy / cl);
  (mu.uUpPx?.value as Vector2).set(ux / ul, uy / ul);
  if (mu.uLimbPx && mu.uLimbGap) {
    mu.uLimbPx.value = video && o.limbs?.length && kl > 1e-6 ? perUnit : 0;
    mu.uLimbGap.value = LIMB_CAST.gap;
  }
  (mu.uInv?.value as Vector4).set(a22 / det, -a12 / det, -a21 / det, a11 / det);
  (mu.uT?.value as Vector2).set(tx, ty);
  g.scene.clear();
  g.scene.add(g.quad);
  const run = (material: RawShaderMaterial, into: WebGLRenderTarget, rw2 = w, rh2 = h) => {
    g.quad.material = material;
    aim(into, rw2, rh2);
    renderer.setRenderTarget(into);
    renderer.render(g.scene, g.camera);
  };
  run(g.mask, g.maskA, mw, mh);
  const bu = g.blur.uniforms;
  const sigma = SIGMA * perUnit * (mw / w);
  (bu.uSize?.value as Vector2).set(mw, mh);
  if (bu.uSigma && bu.uRadius && bu.tSrc && bu.uDir) {
    bu.uSigma.value = sigma;
    bu.uRadius.value = Math.min(12, Math.max(1, Math.ceil(sigma * 2.5)));
    const wide = video ? sigma * (INSET.sigma / SIGMA) : sigma;
    if (bu.uWideG && bu.uWideSigma && bu.uWideRadius) {
      bu.uWideG.value = video ? ((GROUPS[ID.shirt] ?? ID.shirt) + 1) / 255 : 0;
      bu.uWideSigma.value = wide;
      bu.uWideRadius.value = Math.min(24, Math.max(1, Math.ceil(wide * 2.5)));
    }
    bu.tSrc.value = g.maskA.texture;
    (bu.uDir.value as Vector2).set(1, 0);
    run(g.blur, g.maskB, mw, mh);
    bu.tSrc.value = g.maskB.texture;
    (bu.uDir.value as Vector2).set(0, 1);
    run(g.blur, g.maskA, mw, mh);
  }
  // the line: edges, then the furthest-reaching line along rows, then down columns
  const halfPx = outline * ss;
  const u = g.line.uniforms;
  if (u.uHalf && u.uReach) {
    u.uHalf.value = halfPx;
    u.uReach.value = Math.min(60, Math.ceil(halfPx + 1));
  }
  if (e.uScreen && e.uInnerK) {
    e.uScreen.value = video ? 1 : 0;
    e.uInnerK.value = inner / outline;
  }
  (u.uMaskUv?.value as Vector4).set(mw / w / g.maskA.width, mh / h / g.maskA.height, (mw - 0.5) / g.maskA.width, (mh - 0.5) / g.maskA.height);
  const rim = o.light?.rim;
  const rimOn = Boolean(rim && sk);
  if (rim && sk && u.uRimReach) {
    const c = rimColor(rim.color);
    (u.uRim?.value as Vector4).set(c[0], c[1], c[2], RIM_STRENGTH * c[3]);
    const l = Math.hypot(sk[0], sk[1]) || 1;
    (u.uRimDir?.value as Vector2).set(sk[0] / l, sk[1] / l);
    u.uRimReach.value = outline * ss + rim.width * px * ss;
  }
  if (!rimOn) {
    (u.uRim?.value as Vector4).set(0, 0, 0, 0);
  }
  if (caped) {
    run(g.cut, g.slivers, Math.ceil(w / CAPE_SLIVER.down), Math.ceil(h / CAPE_SLIVER.down));
    run(g.isle, g.islands);
  } else {
    // no cape in the print: nothing of one to cut, without the passes that find it
    aim(g.islands, w, h);
    renderer.setRenderTarget(g.islands);
    renderer.clear(true, false, false);
  }
  run(g.edge, g.edges);
  // the short lines inside the figure, found on blocks of the edges and dropped as the rows are read
  const run0 = video ? Math.min(INNER_RUN.most, (INNER_RUN.run * perUnit) / INNER_RUN.block) : 0;
  if (g.row.uniforms.uPrune) {
    g.row.uniforms.uPrune.value = run0 > 0 ? 1 : 0;
  }
  if (run0 > 0 && g.prune.uniforms.uRun) {
    const bw = Math.ceil(w / INNER_RUN.block);
    const bh = Math.ceil(h / INNER_RUN.block);
    (g.prune.uniforms.uBlocks?.value as Vector2).set(bw, bh);
    g.prune.uniforms.uRun.value = run0;
    run(g.block, g.blocks, bw, bh);
    run(g.prune, g.keep, bw, bh);
  }
  run(g.row, g.rows);
  run(g.line, g.out);
  const image = g.paperCtx.createImageData(w, h);
  renderer.readRenderTargetPixels(g.out, 0, 0, w, h, new Uint8Array(image.data.buffer));
  renderer.setRenderTarget(null);
  keepPrint(key, image);
  layPrint(ctx, g, image, w, h, dx0, dy0, rw, rh);
  return [w, h];
};

/** A print's pixels back onto paper, and down into the drawing, filtered: the antialiasing. */
const layPrint = (ctx: CanvasRenderingContext2D, g: Gl, image: ImageData, w: number, h: number, dx0: number, dy0: number, rw: number, rh: number) => {
  const paper = g.paper;
  if (paper.width < w || paper.height < h) {
    paper.width = Math.max(paper.width, w);
    paper.height = Math.max(paper.height, h);
  }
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

/**
 * Prints kept to be drawn again. A figure is drawn twelve times a second while the frame is thirty, so most prints
 * are the one the frame before made: asked for again with exactly what it was given (the parts' geometry and
 * matrices, the cards as painted, the transform, the light, the options; see print), the print is laid in from its
 * kept pixels instead of being made again. The oldest go first past KEPT_BYTES.
 */
const KEPT_BYTES = 192 * 1024 * 1024;
const kept = new Map<string, ImageData>();
let keptBytes = 0;
const keptStats = { hits: 0, misses: 0 };
/** How many prints were laid in from the kept ones and how many were made, since the last call (for measuring). */
export const printKeptStats = () => {
  const out = { ...keptStats };
  keptStats.hits = 0;
  keptStats.misses = 0;
  return out;
};

const keptPrint = (key: string) => {
  const image = kept.get(key);
  if (!image) {
    keptStats.misses += 1;
    return null;
  }
  keptStats.hits += 1;
  // the most recently used goes to the back of the queue
  kept.delete(key);
  kept.set(key, image);
  return image;
};

const keepPrint = (key: string, image: ImageData) => {
  kept.set(key, image);
  keptBytes += image.data.byteLength;
  for (const [old, was] of kept) {
    if (keptBytes <= KEPT_BYTES || old === key) {
      break;
    }
    kept.delete(old);
    keptBytes -= was.data.byteLength;
  }
};

const digestMatrix = (d: Digest, m: Matrix4) => {
  for (const v of m.elements) {
    digestNumber(d, v);
  }
};

/** A geometry by what is in it: every attribute's numbers, the index, the draw range and groups, and its notes. */
const digestGeometry = (d: Digest, geo: BufferGeometry) => {
  for (const name of Object.keys(geo.attributes).sort()) {
    const a = geo.attributes[name];
    if (!a) {
      continue;
    }
    digestString(d, name);
    digestNumber(d, a.itemSize);
    digestNumber(d, a.normalized ? 1 : 0);
    if (a instanceof InterleavedBufferAttribute) {
      digestNumber(d, a.offset);
      digestNumber(d, a.data.stride);
      digestBytes(d, a.data.array as unknown as ArrayBufferView);
    } else {
      digestBytes(d, a.array as unknown as ArrayBufferView);
    }
  }
  if (geo.index) {
    digestBytes(d, geo.index.array as unknown as ArrayBufferView);
  }
  digestString(d, `${geo.drawRange.start},${geo.drawRange.count}|${JSON.stringify(geo.groups)}|${JSON.stringify(geo.userData)}`);
};

/** A card by its painted pixels. */
const digestCard = (d: Digest, slot: CardSlot | undefined) => {
  if (!slot) {
    return;
  }
  digestBytes(d, slot.ctx.getImageData(0, 0, slot.canvas.width, slot.canvas.height).data);
};

/** A CSS colour as 0..1 channels and its alpha. */
const rimColor = (color: string): [number, number, number, number] => {
  const [r, g, b] = toRgb(color);
  const alpha = Number(RGBA_FN.exec(color)?.[1]?.split(",")[3] ?? 1);
  return [r / 255, g / 255, b / 255, Number.isFinite(alpha) ? alpha : 1];
};
