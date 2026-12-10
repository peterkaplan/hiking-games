import { rng, TAU } from "../engine/util";

/**
 * The fantasy series' effects on a manga page, drawn in ink and paper on the
 * panel's own canvas after the set is printed, so their lines stay crisp over
 * its screentone. Each works in canvas pixels; `k` is canvas pixels per page
 * pixel, so a line is the same weight in a big panel as in a small one.
 * `tone` is a screentone fill (a dot pattern) for the dark round a light.
 *
 * - `magicCircle`: a ring of runes, on the floor (squashed) or in the air.
 * - `repairBurst` behind the cast and `repairGlints` in front of it: the
 *   [Repair] flash, a blaze of rays round the thing being mended and a halo
 *   of sparkles over it.
 * - `slash`: a sword's crescent across the panel with its trails.
 * - `redSky`: storm bands over the sky of an outdoor set (drawn on the set,
 *   before it is printed).
 */

type Ctx2D = CanvasRenderingContext2D;
type Pt = { x: number; y: number };
type Tone = string | CanvasPattern;

const INK = "#000000";
const PAPER = "#ffffff";

/** One rune: a few strokes on a small grid, different for every seed. */
const rune = (ctx: Ctx2D, x: number, y: number, s: number, angle: number, r: () => number) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  const pts: Pt[] = [
    { x: -0.5, y: -0.6 },
    { x: 0.5, y: -0.6 },
    { x: 0, y: 0 },
    { x: -0.5, y: 0.6 },
    { x: 0.5, y: 0.6 },
    { x: 0, y: -0.6 },
    { x: 0, y: 0.6 },
  ];
  const strokes = 2 + Math.floor(r() * 2);
  for (let i = 0; i < strokes; i += 1) {
    const a = pts[Math.floor(r() * pts.length)] ?? { x: 0, y: 0 };
    const b = pts[Math.floor(r() * pts.length)] ?? { x: 0, y: 0 };
    ctx.moveTo(a.x * s, a.y * s);
    ctx.lineTo(b.x * s, b.y * s);
  }
  if (r() < 0.4) {
    ctx.moveTo(s * 0.22, 0);
    ctx.arc(0, 0, s * 0.22, 0, TAU);
  }
  ctx.stroke();
  ctx.restore();
};

/** Stroke the current path twice: a broad white glow, then a fine white line edged in black so it reads on paper too. */
const glowStroke = (ctx: Ctx2D, w: number) => {
  ctx.strokeStyle = INK;
  ctx.lineWidth = w * 2.2;
  ctx.stroke();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = w;
  ctx.stroke();
};

/**
 * A magic circle centred on `c`, radius `R`, squashed to `squash` of its
 * height (about 0.3 lying on a floor, 1 standing in the air): a dark tone
 * under it, two rings with runes between, a six-pointed star, an inner ring
 * and, on the floor, light rising from its rim.
 */
export const magicCircle = (ctx: Ctx2D, c: Pt, R: number, squash: number, seed: string, k: number, tone: Tone) => {
  const r = rng(`magic:${seed}`);
  ctx.save();
  // the dark it glows out of
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, R * 1.22, R * 1.22 * squash, 0, 0, TAU);
  ctx.fill();
  ctx.translate(c.x, c.y);
  ctx.scale(1, squash);
  const w = Math.max(2.2 * k, R * 0.016);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const rr of [1, 0.86, 0.5, 0.42]) {
    ctx.beginPath();
    ctx.arc(0, 0, R * rr, 0, TAU);
    glowStroke(ctx, w * (rr === 1 ? 1.6 : 1));
  }
  // the hexagram
  ctx.beginPath();
  for (const turn of [0, Math.PI / 3]) {
    for (let i = 0; i <= 3; i += 1) {
      const a = turn + (i / 3) * TAU - Math.PI / 2;
      const x = Math.cos(a) * R * 0.86;
      const y = Math.sin(a) * R * 0.86;
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
  }
  glowStroke(ctx, w);
  // the runes round the band between the outer rings, and a ring of dots inside
  const n = 22;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    ctx.lineWidth = w * 2;
    ctx.strokeStyle = INK;
    rune(ctx, Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, R * 0.07, a + Math.PI / 2, rng(`rune:${seed}:${i}`));
    ctx.lineWidth = w * 0.9;
    ctx.strokeStyle = PAPER;
    rune(ctx, Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, R * 0.07, a + Math.PI / 2, rng(`rune:${seed}:${i}`));
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * R * 0.46, Math.sin(a) * R * 0.46, w * 1.6, 0, TAU);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.lineWidth = w * 0.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
  if (squash < 0.6) {
    // light rising off the rim: thin white blades standing up from the ring, tallest at the back
    ctx.save();
    for (let i = 0; i < 22; i += 1) {
      const a = (i / 22) * TAU + r() * 0.1;
      const x = c.x + Math.cos(a) * R;
      const y = c.y + Math.sin(a) * R * squash;
      const h = R * (0.12 + r() * 0.3) * (Math.sin(a) < 0 ? 1.2 : 0.8);
      const half = (1.5 + r() * 2) * k;
      ctx.beginPath();
      ctx.moveTo(x - half, y);
      ctx.lineTo(x, y - h);
      ctx.lineTo(x + half, y);
      ctx.closePath();
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 0.8 * k;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.restore();
  }
};

/** A four-pointed sparkle, white in a hairline. */
const star = (ctx: Ctx2D, x: number, y: number, s: number, k: number) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 === 0 ? s * (i % 4 === 0 ? 1 : 0.6) : s * 0.12;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 1.2 * k;
  ctx.strokeStyle = INK;
  ctx.stroke();
};

/**
 * The [Repair] flash behind the cast: the panel round the mended thing goes
 * dark tone, and white rays blaze out of it in a ragged star, so whoever
 * holds it stands against the light.
 */
export const repairBurst = (ctx: Ctx2D, w: number, h: number, at: Pt, R: number, seed: string, k: number, tone: Tone) => {
  const r = rng(`repair:${seed}`);
  ctx.save();
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, w, h);
  const far = Math.hypot(w, h);
  const n = 44;
  ctx.fillStyle = PAPER;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU + r() * 0.06;
    const spread = (TAU / n) * (0.25 + r() * 0.4);
    const len = far * (0.45 + r() * 0.6);
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(at.x + Math.cos(a - spread / 2) * len, at.y + Math.sin(a - spread / 2) * len);
    ctx.lineTo(at.x + Math.cos(a + spread / 2) * len, at.y + Math.sin(a + spread / 2) * len);
    ctx.closePath();
    ctx.fill();
  }
  // the white heart, its edge broken into points
  ctx.beginPath();
  const m = 26;
  for (let i = 0; i < m; i += 1) {
    const a = (i / m) * TAU;
    const rr = R * (i % 2 === 0 ? 1.15 + r() * 0.5 : 0.75);
    ctx.lineTo(at.x + Math.cos(a) * rr, at.y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  // fine ink rings spreading out from it, broken
  ctx.strokeStyle = INK;
  for (const [rr, dash] of [
    [1.5, 0],
    [2.1, 14],
    [2.9, 8],
  ] as const) {
    ctx.lineWidth = 1.2 * k;
    ctx.setLineDash(dash ? [dash * k, dash * 0.6 * k] : []);
    ctx.beginPath();
    ctx.arc(at.x, at.y, R * rr, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
};

/** The [Repair] flash in front of the cast: a ring of light round the thing, sparkles about it, glints rising off it. */
export const repairGlints = (ctx: Ctx2D, at: Pt, R: number, seed: string, k: number) => {
  const r = rng(`glint:${seed}`);
  ctx.save();
  // the halo ring: white edged in black, open in two places
  for (const [a0, a1] of [
    [0.2, 2.9],
    [3.3, 6.0],
  ]) {
    ctx.beginPath();
    ctx.arc(at.x, at.y, R * 0.95, a0, a1);
    ctx.lineCap = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6 * k;
    ctx.stroke();
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 3.4 * k;
    ctx.stroke();
  }
  // big sparkles on the ring, small ones round it
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU + r() * 0.5;
    star(ctx, at.x + Math.cos(a) * R * 0.95, at.y + Math.sin(a) * R * 0.95, (14 + r() * 14) * k, k);
  }
  for (let i = 0; i < 16; i += 1) {
    const a = r() * TAU;
    const d = R * (0.4 + r() * 1.3);
    star(ctx, at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, (5 + r() * 9) * k, k);
  }
  // little square motes rising off it, turned like diamonds
  for (let i = 0; i < 12; i += 1) {
    const x = at.x + (r() - 0.5) * R * 1.6;
    const y = at.y - R * (0.2 + r() * 1.4);
    const s = (2.5 + r() * 4) * k;
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s, y);
    ctx.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.lineWidth = 1 * k;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
};

/**
 * A sword slash across the panel: a white crescent from one corner toward
 * the other, outlined in ink, with trailing arcs inside it and a spray of
 * sparks where it ends.
 */
export const slash = (ctx: Ctx2D, w: number, h: number, seed: string, k: number) => {
  const r = rng(`slash:${seed}`);
  const R = Math.hypot(w, h) * 0.62;
  const c = { x: w * 0.05, y: h * 1.15 };
  const a0 = -1.45;
  const a1 = -0.12;
  ctx.save();
  // the crescent: an outer arc and an inner one off-centre, so it is fat in the middle and sharp at both ends
  const inner = { x: c.x - R * 0.07, y: c.y + R * 0.16 };
  ctx.beginPath();
  ctx.arc(c.x, c.y, R, a0, a1);
  ctx.arc(inner.x, inner.y, R * 0.98, a1 + 0.02, a0 - 0.02, true);
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 2.6 * k;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // trails behind it
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i += 1) {
    const rr = R * (0.8 + r() * 0.15);
    const s0 = a0 + 0.1 + r() * 0.3;
    const s1 = a1 - 0.1 - r() * 0.4;
    ctx.beginPath();
    ctx.arc(c.x, c.y + R * 0.05, rr, s0, s1);
    ctx.lineWidth = (1 + r() * 2.5) * k;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  // sparks at its tip
  const tip = { x: c.x + Math.cos(a1) * R, y: c.y + Math.sin(a1) * R };
  for (let i = 0; i < 10; i += 1) {
    const a = a1 + Math.PI / 2 + (r() - 0.5) * 1.6;
    const len = (20 + r() * 50) * k;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x + Math.cos(a) * len, tip.y + Math.sin(a) * len);
    ctx.lineWidth = 1.4 * k;
    ctx.stroke();
  }
  ctx.restore();
};

/**
 * The sky turned red, on an outdoor set before it is printed: everything
 * above the horizon is darkened toward blood red (on the manga page a dark
 * tone), and long torn bands of cloud are drawn across it. Works in the set's
 * own pixels: `x0..x1` and `top` are the span to cover, `horizon` its line.
 */
export const redSky = (ctx: Ctx2D, x0: number, x1: number, top: number, horizon: number, seed: string) => {
  const r = rng(`redsky:${seed}`);
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  const g = ctx.createLinearGradient(0, top, 0, horizon);
  g.addColorStop(0, "#3a0808");
  g.addColorStop(0.6, "#8a1a14");
  g.addColorStop(1, "#d04a2a");
  ctx.fillStyle = g;
  ctx.fillRect(x0, top, x1 - x0, horizon - top);
  ctx.globalCompositeOperation = "source-over";
  // torn bands of cloud, darker still, and white cracks of light between them
  for (let i = 0; i < 9; i += 1) {
    const y = top + (horizon - top) * (0.1 + r() * 0.6);
    const thick = 14 + r() * 40;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    for (let x = x0; x <= x1; x += 60) {
      ctx.lineTo(x, y + Math.sin(x / 140 + i) * thick * 0.6 - r() * thick * 0.4);
    }
    for (let x = x1; x >= x0; x -= 60) {
      ctx.lineTo(x, y + thick + Math.sin(x / 110 + i) * thick * 0.4);
    }
    ctx.closePath();
    ctx.fillStyle = "#1a0303";
    ctx.fill();
  }
  ctx.strokeStyle = "#ffd0b0";
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i += 1) {
    const y = top + (horizon - top) * (0.15 + r() * 0.6);
    ctx.beginPath();
    ctx.moveTo(x0 + r() * (x1 - x0), y);
    ctx.lineTo(x0 + r() * (x1 - x0), y + (r() - 0.5) * 30);
    ctx.stroke();
  }
  ctx.restore();
};
