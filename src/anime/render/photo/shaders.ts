/**
 * The photography stage's fragment shaders (GLSL ES 3.00, WebGL2).
 *
 * Every texture and target here is stored top row first, as a canvas is: row
 * 0 of a framebuffer is the top of the picture, so `gl_FragCoord.y` and `uv.y`
 * both grow downwards and `readPixels` hands back rows in canvas order.
 *
 * Costs on this machine's software rasteriser (SwiftShader, no GPU), for a
 * 1080x1920 pass: about 16 ms for the pass itself with one bilinear tap,
 * +7.5 ms for each further bilinear tap, +2.7 ms for each `texelFetch`. A pass
 * at a quarter of the size costs about a sixteenth. So everything wide (blurs,
 * bloom, depth of field) is done small, and the one full-size pass takes one
 * tap per layer, and only for the layers a frame has.
 */

export const VERTEX = `#version 300 es
in vec2 p;
out vec2 uv;
void main() {
  uv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
in vec2 uv;
`;

/**
 * Half size: four bilinear taps one source texel off the centre of each 2x2
 * block, a 4x4 tent.
 */
export const DOWN = `${HEAD}
uniform sampler2D src;
uniform vec2 texel;
out vec4 o;
void main() {
  o = 0.25 * (
    texture(src, uv + texel * vec2(-1.0, -1.0)) +
    texture(src, uv + texel * vec2(1.0, -1.0)) +
    texture(src, uv + texel * vec2(-1.0, 1.0)) +
    texture(src, uv + texel * vec2(1.0, 1.0)));
}`;

/**
 * One direction of a 9-tap Gaussian taken in five bilinear taps. `dir` is one
 * texel times the spread; sigma is about 1.4 x spread texels.
 */
export const BLUR = `${HEAD}
uniform sampler2D src;
uniform vec2 dir;
out vec4 o;
void main() {
  vec4 c = texture(src, uv) * 0.2270270270;
  c += texture(src, uv + dir * 1.3846153846) * 0.3162162162;
  c += texture(src, uv - dir * 1.3846153846) * 0.3162162162;
  c += texture(src, uv + dir * 3.2307692308) * 0.0702702703;
  c += texture(src, uv - dir * 3.2307692308) * 0.0702702703;
  o = c;
}`;

/**
 * The light laid across the frame from the scene's source (a window, a
 * lantern, the sky), screened, and the far side a step down into the scene's
 * shade, multiplied so blacks stay black. Shared by the small pass (for the
 * meter and the bloom) and the full-size one.
 */
const GRADIENT = `
// light in the air (shafts, a lamp's spill) is mostly behind the figure nearest the lens: this much of it is cut there
const float NEAR_AIR = 0.75;
uniform vec2 gradAt;
uniform float gradR;
uniform vec3 gradCol;
uniform float gradK;
uniform float farK;
uniform vec3 shadeMul;
// 0: a broad smooth fall from the source (a window, the sky); over 0, a lamp's: 1 / (1 + (d / gradFall)^2), the
// tail taken off so it is 0 at gradR
uniform float gradFall;
// how much of the gradient lands on a figure (a figure is lit by the scene's light already: the rest would haze it)
uniform float gradFig;
vec3 screen(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - b); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 gradient(vec3 col, vec2 px, float fig) {
  float d = distance(px, gradAt);
  float g;
  if (gradFall > 0.0) {
    float q = d / gradFall;
    float tail = 1.0 / (1.0 + (gradR / gradFall) * (gradR / gradFall));
    g = max(0.0, (1.0 / (1.0 + q * q) - tail) / (1.0 - tail));
  } else {
    g = clamp(1.0 - d / gradR, 0.0, 1.0);
    g = g * g * (3.0 - 2.0 * g);
  }
  // the light only part way onto a figure; the far side's fall into the shade onto everything
  return screen(col, gradCol * (g * gradK * mix(1.0, gradFig, fig))) * mix(vec3(1.0), shadeMul, (1.0 - g) * farK);
}
`;

/**
 * The whole picture at a quarter of the size: the set (already soft), what
 * lies on it, the figures, the foreground, the effects and the screened light,
 * with the scene's light gradient. Two outputs: the picture (read back small
 * to meter the frame's median for the grade) and its brights for the bloom,
 * b = max(0, (L - thr) / (1 - thr)) times the pixel's own colour times `surf`,
 * plus every screened light (lamps, glows), which bloom whatever their level:
 * a lamp or a blade spills far, a white shirt or an eye's white only a little,
 * so a line drawn between two whites is not washed out.
 */
export const SMALL = `${HEAD}
uniform sampler2D bg;
uniform sampler2D under;
uniform sampler2D shade;
uniform sampler2D mid;
uniform sampler2D nearT;
uniform sampler2D fx;
uniform sampler2D glow;
uniform mat3 cam;
uniform vec2 texel;
uniform vec2 size;
uniform float hasUnder;
uniform float hasShade;
uniform float hasMid;
uniform float hasNear;
uniform float hasFx;
uniform float hasGlow;
uniform float thr;
uniform float surf;
uniform float figSurf;
uniform float glowK;
${GRADIENT}
layout(location = 0) out vec4 o;
layout(location = 1) out vec4 bright;
vec4 box(sampler2D t) {
  return 0.25 * (
    texture(t, uv + texel * vec2(-1.0, -1.0)) +
    texture(t, uv + texel * vec2(1.0, -1.0)) +
    texture(t, uv + texel * vec2(-1.0, 1.0)) +
    texture(t, uv + texel * vec2(1.0, 1.0)));
}
void main() {
  vec3 col = texture(bg, (cam * vec3(uv, 1.0)).xy).rgb;
  if (hasUnder > 0.5) {
    vec4 u = box(under);
    col = u.rgb + col * (1.0 - u.a);
  }
  if (hasShade > 0.5) {
    col *= mix(vec3(1.0), shadeMul, texture(shade, uv).a);
  }
  // how much of the pixel is a figure: a figure's surface does not bloom (only what gives off light does)
  float fig = 0.0;
  float nearA = 0.0;
  if (hasMid > 0.5) {
    vec4 f = box(mid);
    col = f.rgb + col * (1.0 - f.a);
    fig = f.a;
  }
  // the effects (sparkles, a flash, the rain) are in the room, behind the figure nearest the lens
  if (hasFx > 0.5) {
    vec4 e = box(fx);
    col = e.rgb + col * (1.0 - e.a);
    fig *= 1.0 - e.a;
  }
  if (hasNear > 0.5) {
    vec4 n = texture(nearT, uv);
    col = n.rgb + col * (1.0 - n.a);
    fig = 1.0 - (1.0 - fig) * (1.0 - n.a);
    nearA = n.a;
  }
  vec3 lights = vec3(0.0);
  if (hasGlow > 0.5) {
    lights = box(glow).rgb * glowK * (1.0 - nearA * NEAR_AIR);
    col = screen(col, lights);
  }
  col = gradient(col, uv * size, fig);
  // alpha: how much of the pixel the meter reads (the foreground is out of the exposure, as a camera's meter
  // reads the scene past a shoulder)
  o = vec4(col, 1.0 - nearA);
  float b = max(0.0, (luma(col) - thr) / (1.0 - thr));
  bright = vec4(col * b * surf * mix(1.0, figSurf, fig) + lights * 0.6, 1.0);
}`;

/**
 * The small picture with its bloom on it, as the full-size pass will lay it (added), taken down to the meter's
 * size: what the lights do to the frame's median, measured before it is printed.
 */
export const LIT = `${HEAD}
uniform sampler2D small;
uniform sampler2D bloom;
out vec4 o;
void main() {
  vec4 c = texture(small, uv);
  o = vec4(c.rgb + texture(bloom, uv).rgb, c.a);
}`;

/**
 * A frame between two drawings in a camera move: the picture as the drawing's own lens saw it, moved to where this
 * frame's lens sees it (`warp` takes this frame's pixel to the drawing's, clamped at the edges), and only then its
 * dither, the same grain as an unmoved frame's.
 */
export const WARP = `${HEAD}
uniform sampler2D src;
uniform mat3 warp;
uniform vec2 size;
uniform float dither;
uniform float seed;
out vec4 o;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031 + seed);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec3 q = warp * vec3(gl_FragCoord.xy, 1.0);
  vec2 at = q.xy / q.z;
  vec3 col = texture(src, at / size).rgb;
  col += (hash(gl_FragCoord.xy) - 0.5) * dither;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

/** The two blooms, a tight one and a wide one, laid together and tinted by the key: one tap in the full-size pass. */
export const BLOOM = `${HEAD}
uniform sampler2D tight;
uniform sampler2D wide;
uniform float tightK;
uniform float wideK;
uniform vec3 tint;
out vec4 o;
void main() {
  o = vec4((texture(tight, uv).rgb * tightK + texture(wide, uv).rgb * wideK) * tint, 1.0);
}`;

/**
 * The full-size pass: the set through the lens at its depth of field, what
 * lies on it, the floor shadows multiplied in the scene's shade, the figures
 * as drawn, the soft foreground, the effects, the screened lights, the bloom,
 * the light gradient, then the grade (a 33x33x33 table: tone curve, split
 * tone, saturation knee), a neutral vignette at night and a dither.
 */
export const FINAL = `${HEAD}
uniform vec2 size;
uniform mat3 cam;
uniform sampler2D bgLo;
uniform sampler2D bgHi;
uniform sampler2D bgDepth;
uniform float hasDepth;
uniform vec4 coc;
uniform sampler2D bgL1;
uniform sampler2D bgL2;
uniform sampler2D under;
uniform sampler2D shade;
uniform sampler2D mid;
uniform sampler2D nearT;
uniform sampler2D fx;
uniform sampler2D glow;
uniform sampler2D bloom;
uniform sampler3D lut;
uniform sampler3D lutFig;
uniform float figLut;
uniform float hasUnder;
uniform float hasShade;
uniform float hasMid;
uniform float hasNear;
uniform float hasFx;
uniform float hasGlow;
uniform float hasBloom;
uniform float thr;
uniform float bloomK;
uniform float figSurf;
uniform float glowK;
uniform vec3 tint;
uniform vec3 setMean;
uniform float nearMix;
uniform float nearShade;
uniform float vigK;
uniform float dither;
uniform float seed;
${GRADIENT}
out vec4 o;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031 + seed);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/** The set with depth: how soft each pixel is from how far it is, between the blurred copies either side. */
vec3 deepSet(vec2 suv) {
  float inv = texture(bgDepth, suv).r;
  // coc.x: blur (frame px) per unit of inverse depth off the focus; coc.y: the focus's inverse depth;
  // coc.z, coc.w: the sigma of the two blurred copies
  float sigma = coc.x * abs(inv - coc.y);
  vec3 sharp = texture(bgLo, suv).rgb;
  if (sigma < 0.6) {
    return sharp;
  }
  if (sigma < coc.z) {
    return mix(sharp, texture(bgL1, suv).rgb, smoothstep(0.6, coc.z, sigma));
  }
  return mix(texture(bgL1, suv).rgb, texture(bgL2, suv).rgb, clamp((sigma - coc.z) / (coc.w - coc.z), 0.0, 1.0));
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec2 suv = (cam * vec3(uv, 1.0)).xy;
  vec3 col = hasDepth > 0.5 ? deepSet(suv) : texture(bgLo, suv).rgb;
  if (hasUnder > 0.5) {
    vec4 u = texelFetch(under, px, 0);
    col = u.rgb + col * (1.0 - u.a);
  }
  if (hasShade > 0.5) {
    col *= mix(vec3(1.0), shadeMul, texture(shade, uv).a);
  }
  float fig = 0.0;
  float nearA = 0.0;
  if (hasMid > 0.5) {
    vec4 f = texelFetch(mid, px, 0);
    col = f.rgb + col * (1.0 - f.a);
    fig = f.a;
  }
  // the effects (sparkles, a flash, the rain) are in the room, behind the figure nearest the lens
  if (hasFx > 0.5) {
    vec4 e = texelFetch(fx, px, 0);
    col = e.rgb + col * (1.0 - e.a);
    fig *= 1.0 - e.a;
  }
  if (hasNear > 0.5) {
    // the foreground, nearest the lens and out of focus: its own colours, a little of the set's air over it, a
    // little into the shade
    vec4 n = texture(nearT, uv);
    vec3 c = mix(n.rgb, setMean * n.a, nearMix) * mix(vec3(1.0), shadeMul, nearShade);
    col = c + col * (1.0 - n.a);
    fig = 1.0 - (1.0 - fig) * (1.0 - n.a);
    nearA = n.a;
  }
  if (hasGlow > 0.5) {
    col = screen(col, texture(glow, uv).rgb * glowK * (1.0 - nearA * NEAR_AIR));
  }
  col = gradient(clamp(col, 0.0, 1.0), uv * size, fig);
  if (hasBloom > 0.5) {
    // the bloom is light spilling past a bright edge: where the pixel is as bright as the light around it there is
    // no spill, so a white wall or a pale face is not hazed, only what is next to a light is lit by it
    float b = max(0.0, (luma(col) - thr) / (1.0 - thr));
    col += max(texture(bloom, uv).rgb - col * b * bloomK * mix(1.0, figSurf, fig) * tint, 0.0);
  }
  vec3 cell = clamp(col, 0.0, 1.0) * (32.0 / 33.0) + 0.5 / 33.0;
  col = texture(lut, cell).rgb;
  if (figLut > 0.5 && fig > 0.0) {
    // the figures through their own grade (a pale set pulled down further than they are)
    col = mix(col, texture(lutFig, cell).rgb, fig);
  }
  if (vigK > 0.0) {
    vec2 q = (uv - vec2(0.5, 0.48)) * vec2(size.x / size.y, 1.0);
    col *= 1.0 - vigK * smoothstep(0.32, 0.8, length(q));
  }
  col += (hash(gl_FragCoord.xy) - 0.5) * dither;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
