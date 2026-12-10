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
 * bloom, depth of field) is done small, and the one full-size pass takes as
 * few taps as it can, most of them inside a branch that only figure pixels
 * enter.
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
in vec2 uv;
`;

/**
 * Half size: four bilinear taps one source texel off the centre of each 2x2
 * block, a 4x4 tent. With `thr` > 0 only what is brighter than the threshold
 * is kept (for bloom), scaled back to the full range.
 */
export const DOWN = `${HEAD}
uniform sampler2D src;
uniform vec2 texel;
uniform float thr;
out vec4 o;
void main() {
  vec4 c = 0.25 * (
    texture(src, uv + texel * vec2(-1.0, -1.0)) +
    texture(src, uv + texel * vec2(1.0, -1.0)) +
    texture(src, uv + texel * vec2(-1.0, 1.0)) +
    texture(src, uv + texel * vec2(1.0, 1.0)));
  if (thr > 0.0) {
    // a soft knee: brights pass, the rest falls away
    float l = max(c.r, max(c.g, c.b));
    float k = smoothstep(thr - 0.08, 1.0, l);
    c.rgb *= k * k;
  }
  o = c;
}`;

/**
 * One direction of a 9-tap Gaussian taken in five bilinear taps. `dir` is one
 * texel times the spread.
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
 * The whole picture at a quarter of the size, for the wide passes: the set
 * (already soft), what lies on it, the figures, the foreground and the effects.
 * Alpha carries how much of each pixel is figure, so the blur of this picture
 * also gives a soft figure matte for the light wrap.
 */
export const SMALL = `${HEAD}
uniform sampler2D bg;
uniform sampler2D under;
uniform sampler2D mid;
uniform sampler2D nearT;
uniform sampler2D fx;
uniform mat3 cam;
uniform vec2 texel;
uniform float hasUnder;
uniform float hasMid;
uniform float hasNear;
uniform float hasFx;
layout(location = 0) out vec4 o;
layout(location = 1) out vec4 glow;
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
    vec4 u = texture(under, uv);
    col = u.rgb + col * (1.0 - u.a);
  }
  // what can glow: the set's lights and the effects, never a costume (a white shirt is paint, not a lamp)
  vec3 lit = col;
  float a = 0.0;
  float cover = 0.0;
  if (hasMid > 0.5) {
    vec4 f = box(mid);
    col = f.rgb + col * (1.0 - f.a);
    a = f.a;
    cover = f.a;
  }
  if (hasNear > 0.5) {
    vec4 n = texture(nearT, uv);
    col = n.rgb + col * (1.0 - n.a);
    cover = cover + n.a * (1.0 - cover);
  }
  lit *= 1.0 - cover;
  if (hasFx > 0.5) {
    vec4 e = box(fx);
    col = e.rgb + col * (1.0 - e.a);
    lit = e.rgb + lit * (1.0 - e.a);
  }
  o = vec4(col, a);
  glow = vec4(lit, 1.0);
}`;

/**
 * Diffusion and bloom made one layer at a quarter of the size, so the full-size
 * pass takes one tap for both: screening by A then by B is screening by
 * screen(A, B). Alpha keeps the soft figure matte.
 */
export const LIGHT = `${HEAD}
uniform sampler2D diff;
uniform sampler2D bloom;
uniform float diffK;
uniform float bloomK;
out vec4 o;
vec3 screen(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - b); }
void main() {
  vec4 d = texture(diff, uv);
  o = vec4(screen(d.rgb * d.rgb * diffK, texture(bloom, uv).rgb * bloomK), d.a);
}`;

/**
 * The full-size pass: the set through the lens at its depth of field, the
 * figures matched to the set's light (tint, shadow colour, light wrap, a rim
 * on the edges that face the key), the defocused foreground, the effects, and
 * then the photography over the lot: diffusion, bloom, the light's gradient
 * (para), the grade, a vignette and a little grain.
 */
export const FINAL = `${HEAD}
uniform vec2 size;
uniform mat3 cam;
uniform sampler2D bgLo;
uniform sampler2D bgHi;
uniform sampler2D bgWrap;
uniform float bgT;
uniform sampler2D under;
uniform sampler2D mid;
uniform sampler2D nearT;
uniform sampler2D fx;
uniform sampler2D light;
uniform float hasUnder;
uniform float hasMid;
uniform float hasNear;
uniform float hasFx;
uniform vec2 keyPx;
uniform vec3 keyCol;
uniform vec3 ambient;
uniform vec3 shade;
uniform float rimK;
uniform float rimR;
uniform float wrapK;
uniform float tintK;
uniform float shadeK;
uniform float paraK;
uniform float paraR;
uniform float hazeK;
uniform float liftK;
uniform float satK;
uniform float contrastK;
uniform float vigK;
uniform float grainK;
uniform float seed;
out vec4 o;

vec3 screen(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - b); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031 + seed);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  ivec2 hi = ivec2(size) - 1;
  vec2 suv = (cam * vec3(uv, 1.0)).xy;
  vec3 col = texture(bgLo, suv).rgb;
  if (bgT > 0.0) {
    col = mix(col, texture(bgHi, suv).rgb, bgT);
  }
  vec4 d = texture(light, uv);
  if (hasUnder > 0.5) {
    vec4 u = texelFetch(under, px, 0);
    col = u.rgb + col * (1.0 - u.a);
  }
  if (hasMid > 0.5) {
    vec4 f = texelFetch(mid, px, 0);
    if (f.a > 0.002) {
      vec3 c = f.rgb / f.a;
      // a contact shadow or a smear is not a body: it takes the set's colour but no light of its own
      float body = smoothstep(0.5, 0.95, f.a);
      // matched to the set: the set's light over the figure, its shadow colour in the figure's dark tones
      c *= mix(vec3(1.0), ambient, tintK);
      float sh = smoothstep(0.62, 0.18, luma(c));
      c = mix(c, c * shade, sh * shadeK);
      // light wrap: the soft set behind bleeds a little over the figure's edge
      float edgeSoft = clamp(1.0 - d.a, 0.0, 1.0);
      vec3 env = texture(bgWrap, suv).rgb;
      c = mix(c, screen(c, env * env), edgeSoft * wrapK * body);
      // rim: an edge that faces the key catches it, a band as wide as rimR
      vec2 toKey = keyPx - gl_FragCoord.xy;
      vec2 L = toKey / max(length(toKey), 1.0);
      float s1 = texelFetch(mid, clamp(px + ivec2(round(L * rimR * 0.5)), ivec2(0), hi), 0).a;
      float s2 = texelFetch(mid, clamp(px + ivec2(round(L * rimR)), ivec2(0), hi), 0).a;
      float edge = clamp(1.0 - 0.5 * (s1 + s2), 0.0, 1.0);
      c = screen(c, keyCol * (edge * rimK * body));
      col = c * f.a + col * (1.0 - f.a);
    }
  }
  if (hasNear > 0.5) {
    vec4 n = texture(nearT, uv);
    col = n.rgb + col * (1.0 - n.a);
  }
  if (hasFx > 0.5) {
    vec4 e = texelFetch(fx, px, 0);
    col = e.rgb + col * (1.0 - e.a);
  }
  // diffusion (the soft picture screened back over itself, mostly where it is light) and bloom (only the
  // set's lights and the effects, spread wide), screened so a light never burns flat
  col = screen(col, d.rgb);
  // para: the key's light laid across the frame from its side, and the far side a step down into the shade.
  // multiplied, so blacks stay black
  float g = exp(-distance(gl_FragCoord.xy, keyPx) / paraR);
  col *= mix(vec3(1.0), keyCol * 1.3, g * paraK);
  col *= mix(vec3(1.0), shade, (1.0 - g) * paraK * 0.8);
  // ...and the air on the lit side catching it: a haze that does lift the darks
  col = screen(col, keyCol * (g * hazeK));
  // grade: blacks lifted into the set's shadow colour, a gentle curve, a little more colour
  col = col * (1.0 - liftK) + shade * ambient * liftK;
  col = mix(col, col * col * (3.0 - 2.0 * col), contrastK);
  float l = luma(col);
  col = mix(vec3(l), col, satK);
  // vignette, round on the frame
  vec2 q = (uv - vec2(0.5, 0.46)) * vec2(size.x / size.y, 1.0);
  col *= 1.0 - vigK * smoothstep(0.3, 0.75, length(q));
  // grain: under a level, so the flats are not dead and gradients do not band
  col += (hash(gl_FragCoord.xy) - 0.5) * grainK;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
