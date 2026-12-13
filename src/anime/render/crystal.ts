/**
 * The Fernwick guild's reading crystal ("My Skill Is Only [Repair]?!", chapter
 * 2), drawn the way Gram is (sword.ts): one drawing in several states, so they
 * read as the same ball.
 *
 * - `old`: cloudy all through, chipped at its rim, a brass band clamped round it
 *   over an earlier crack whose ends show past the band, and the guild's crest
 *   on the front of its stand worn to a blur.
 * - `cracked`: the same, with a new crack forking out from under the band and
 *   light spitting out of it.
 * - `clear`: mended to the state it was made in: clear as water, no chips, no
 *   band, the crest sharp.
 *
 * The stand (a brass cradle on a turned wooden base with a plaque, on a plinth)
 * and the crest's shape are the same in every state: that is what says it is
 * the same ball.
 *
 * Drawn in the ball's own units: the ball's radius is 1 and its middle is the
 * origin, y down; the plinth's foot is at BALL.foot. `line` is the outline's
 * width in those units. Greys become screentone in the manga print pass; white
 * stays paper.
 */
type Ctx2D = CanvasRenderingContext2D;

export type CrystalState = "old" | "cracked" | "clear";
/** Where the band is: clamped round the ball, springing off it (the repair), or gone. */
export type BandAt = "on" | "flying" | "off";

const TAU = Math.PI * 2;
const INK = "#111111";
const PAPER = "#ffffff";

/** Where the stand's parts are, in ball units below the ball's middle. */
export const BALL = { cradle: 0.6, neck: 0.98, plaqueY: 1.3, base: 1.66, foot: 1.82 } as const;
/** The middle of the whole drawing, ball top to plinth foot: an insert centres on this. */
export const BALL_MID = (BALL.foot - 1) / 2;
/** The whole drawing's height, ball top to plinth foot. */
export const BALL_HEIGHT = BALL.foot + 1;

/** The band: a great circle tipped toward the lens, seen as an ellipse, turned a little. */
const BAND = { ry: 0.3, turn: -0.16, w: 0.17, y: 0.04 } as const;

/** Where the new crack starts, just under the band: the [Repair] flash centres here. */
export const CRACK_AT = { x: 0.16, y: 0.42 } as const;

const rng = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16_807) % 2_147_483_647;
    return (s - 1) / 2_147_483_646;
  };
};

const stroke = (ctx: Ctx2D, width: number, color = INK) => {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
};

let blurScratch: HTMLCanvasElement | null = null;

/**
 * `paint` drawn through a blur of `blur` px, as `ctx.filter` would draw it, inside the square of half side `reach`
 * (in the current units) round the origin. A canvas blurs a filtered draw over the whole canvas, every call, which
 * on a full frame costs a frame's time for a crest a few dozen px across: so it is painted on a scratch canvas just
 * that big, aligned to whole pixels of `ctx` (the same strokes land on the same pixels), and laid on in one draw.
 */
const blurredOnScratch = (ctx: Ctx2D, blur: number, reach: number, paint: (c: Ctx2D) => void) => {
  const m = ctx.getTransform();
  const xs = [-reach, reach].flatMap((x) => [-reach, reach].map((y) => m.a * x + m.c * y + m.e));
  const ys = [-reach, reach].flatMap((x) => [-reach, reach].map((y) => m.b * x + m.d * y + m.f));
  const pad = Math.ceil(blur * 4) + 4;
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - pad);
  const y0 = Math.max(0, Math.floor(Math.min(...ys)) - pad);
  const x1 = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs)) + pad);
  const y1 = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys)) + pad);
  if (x1 <= x0 || y1 <= y0) {
    return;
  }
  blurScratch = blurScratch ?? document.createElement("canvas");
  if (blurScratch.width < x1 - x0 || blurScratch.height < y1 - y0) {
    blurScratch.width = Math.max(blurScratch.width, x1 - x0);
    blurScratch.height = Math.max(blurScratch.height, y1 - y0);
  }
  const s = blurScratch.getContext("2d");
  if (!s) {
    return;
  }
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(0, 0, x1 - x0, y1 - y0);
  s.globalAlpha = 1;
  s.globalCompositeOperation = "source-over";
  s.lineCap = ctx.lineCap;
  s.lineJoin = ctx.lineJoin;
  s.miterLimit = ctx.miterLimit;
  s.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0);
  s.filter = `blur(${blur.toFixed(2)}px)`;
  paint(s);
  s.filter = "none";
  s.setTransform(1, 0, 0, 1, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = "none";
  ctx.drawImage(blurScratch, 0, 0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
};

/** Chips out of the old ball's rim: [angle, depth, half width in radians]. */
const CHIPS: [number, number, number][] = [
  [-2.5, 0.09, 0.09],
  [-0.62, 0.06, 0.07],
  [2.55, 0.07, 0.08],
];

/** The ball's outline: a circle, or with chips bitten out of its rim. */
const ballPath = (ctx: Ctx2D, chipped: boolean) => {
  ctx.beginPath();
  if (!chipped) {
    ctx.arc(0, 0, 1, 0, TAU);
    return;
  }
  const n = 220;
  for (let i = 0; i <= n; i += 1) {
    const a = -Math.PI + (TAU * i) / n;
    let r = 1;
    for (const [ca, depth, half] of CHIPS) {
      const d = Math.abs(Math.atan2(Math.sin(a - ca), Math.cos(a - ca)));
      if (d < half) {
        // a flat-bottomed bite, steeper on one side
        r = Math.min(r, 1 - depth * Math.min(1, (half - d) / (half * 0.45)));
      }
    }
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
};

/** A point on the band's middle line at angle t (0 at the right edge, PI/2 at the front, PI at the left). */
const bandPoint = (t: number, off = 0): [number, number] => {
  // the band's own width runs across it, foreshortened toward the ball's edge
  const x = Math.cos(t);
  const y = Math.sin(t) * BAND.ry + off * (0.25 + 0.75 * Math.sin(t)) + BAND.y;
  const c = Math.cos(BAND.turn);
  const s = Math.sin(BAND.turn);
  return [x * c - y * s, x * s + y * c];
};

const bandShape = (ctx: Ctx2D) => {
  ctx.beginPath();
  const n = 48;
  for (let i = 0; i <= n; i += 1) {
    const [x, y] = bandPoint((Math.PI * i) / n, -BAND.w / 2);
    ctx.lineTo(x * 1.012, y);
  }
  for (let i = n; i >= 0; i -= 1) {
    const [x, y] = bandPoint((Math.PI * i) / n, BAND.w / 2);
    ctx.lineTo(x * 1.012, y);
  }
  ctx.closePath();
};

/** The band's metal: the page's dull grey-brown, or on video a warmer brass, so it reads as a fitting on glass. */
type Metal = { body: string; lit: string; dark: string; scratch: string; rivet: string; clamp: string; bolt: string; nut: string };
const DULL: Metal = { body: "#8a8070", lit: "#d8d0c0", dark: "#5a5248", scratch: "#3a342c", rivet: "#c8c0b0", clamp: "#7a7062", bolt: "#b0a898", nut: "#6a6256" };
const BRASS: Metal = { body: "#a08448", lit: "#f0dc9c", dark: "#5e4a22", scratch: "#3e3016", rivet: "#e6d08e", clamp: "#8a6e36", bolt: "#d2bc7c", nut: "#6a5426" };

/**
 * The brass band, clamped round the ball: a strap of dull metal across its
 * front, a lit edge along its top, rivets, and a clamp with a bolt through it
 * where its ends meet. Drawn in ball units about the ball's middle.
 */
const band = (ctx: Ctx2D, line: number, metal = DULL) => {
  ctx.save();
  bandShape(ctx);
  ctx.fillStyle = metal.body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the lit upper edge and the dark under it
  ctx.beginPath();
  for (let i = 0; i <= 40; i += 1) {
    const [x, y] = bandPoint((Math.PI * i) / 40, -BAND.w * 0.2);
    ctx.lineTo(x, y);
  }
  stroke(ctx, BAND.w * 0.32, metal.lit);
  ctx.beginPath();
  for (let i = 0; i <= 40; i += 1) {
    const [x, y] = bandPoint((Math.PI * i) / 40, BAND.w * 0.42);
    ctx.lineTo(x, y);
  }
  stroke(ctx, BAND.w * 0.3, metal.dark);
  // dents and scratches in the old metal
  const r = rng(51);
  for (let i = 0; i < 9; i += 1) {
    const t = 0.25 + r() * (Math.PI - 0.5);
    const [x, y] = bandPoint(t, (r() - 0.5) * BAND.w * 0.6);
    ctx.beginPath();
    ctx.moveTo(x - 0.04, y);
    ctx.lineTo(x + 0.03, y + 0.01);
    stroke(ctx, line * 0.3, metal.scratch);
  }
  ctx.restore();
  bandShape(ctx);
  stroke(ctx, line * 0.9);
  // rivets along it
  for (const t of [0.5, 0.95, 1.4, 2.25, 2.7]) {
    const [x, y] = bandPoint(t);
    const s = 0.035 * (0.4 + 0.6 * Math.sin(t));
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.85, 0, 0, TAU);
    ctx.fillStyle = metal.rivet;
    ctx.fill();
    stroke(ctx, line * 0.4);
  }
  // the clamp: a block across the band where its two ends are drawn together, a bolt through it
  const [cx, cy] = bandPoint(1.88);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(BAND.turn + 0.18);
  ctx.beginPath();
  ctx.roundRect(-0.11, -BAND.w * 0.85, 0.22, BAND.w * 1.7, 0.025);
  ctx.fillStyle = metal.clamp;
  ctx.fill();
  stroke(ctx, line * 0.8);
  ctx.beginPath();
  ctx.moveTo(0, -BAND.w * 0.85);
  ctx.lineTo(0, BAND.w * 0.85);
  stroke(ctx, line * 0.5);
  // the bolt: its head and the thread standing out of the nut
  ctx.beginPath();
  ctx.roundRect(-0.2, -0.035, 0.4, 0.07, 0.02);
  ctx.fillStyle = metal.bolt;
  ctx.fill();
  stroke(ctx, line * 0.55);
  for (const x of [-0.2, 0.2]) {
    ctx.beginPath();
    ctx.roundRect(x - 0.035, -0.06, 0.07, 0.12, 0.015);
    ctx.fillStyle = metal.nut;
    ctx.fill();
    stroke(ctx, line * 0.5);
  }
  ctx.restore();
  ctx.restore();
};

/** The crack the band was clamped over, years ago: only its ends show, above and below the band. */
const oldCrack = (ctx: Ctx2D, line: number) => {
  ctx.save();
  ctx.lineJoin = "miter";
  for (const pts of [
    [
      [-0.36, -0.12],
      [-0.42, -0.24],
      [-0.38, -0.32],
      [-0.47, -0.45],
    ],
    [
      [-0.3, 0.3],
      [-0.26, 0.4],
      [-0.32, 0.5],
      [-0.27, 0.58],
    ],
  ] as [number, number][][]) {
    ctx.beginPath();
    for (const [x, y] of pts) {
      ctx.lineTo(x, y);
    }
    stroke(ctx, line * 0.55, "#2a2a2a");
  }
  ctx.restore();
};

/**
 * The new crack, forking out from under the band: as polylines from CRACK_AT, across the glass between the band
 * and the cradle's lip both ways, and one branch that runs on under the band and out above it.
 */
const NEW_CRACK: [number, number][][] = [
  [
    [CRACK_AT.x, CRACK_AT.y],
    [0.28, 0.5],
    [0.24, 0.58],
    [0.4, 0.64],
    [0.38, 0.7],
  ],
  [
    [CRACK_AT.x, CRACK_AT.y],
    [0.02, 0.5],
    [-0.12, 0.48],
    [-0.22, 0.58],
    [-0.42, 0.6],
    [-0.52, 0.68],
  ],
  [
    [0.28, 0.5],
    [0.46, 0.47],
    [0.56, 0.54],
    [0.72, 0.5],
    [0.84, 0.42],
  ],
  [
    [0.62, 0.2],
    [0.66, 0.0],
    [0.58, -0.18],
    [0.67, -0.36],
    [0.56, -0.56],
  ],
  [
    [0.66, 0.0],
    [0.8, -0.1],
  ],
  [
    [0.4, 0.64],
    [0.52, 0.7],
  ],
  [
    [-0.22, 0.58],
    [-0.26, 0.7],
  ],
];

const crackPath = (ctx: Ctx2D, run: [number, number][]) => {
  ctx.beginPath();
  for (const [x, y] of run) {
    ctx.lineTo(x, y);
  }
};

/** The new crack: a white seam of light edged in ink, light spitting out of it in shards. */
const newCrack = (ctx: Ctx2D, line: number, lit: boolean) => {
  ctx.save();
  ctx.lineJoin = "miter";
  ctx.lineCap = "round";
  const r = rng(907);
  // the shards of light spat out along it: white wedges, edged in a hairline
  for (const run of NEW_CRACK) {
    for (let i = 1; i < run.length; i += 1) {
      const [ax, ay] = run[i - 1] ?? [0, 0];
      const [bx, by] = run[i] ?? [0, 0];
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      const n = Math.atan2(by - ay, bx - ax) + (r() < 0.5 ? -1 : 1) * Math.PI / 2;
      const reach = (lit ? 0.22 : 0.12) + r() * (lit ? 0.22 : 0.12);
      const half = 0.025 + r() * 0.02;
      const a = n + (r() - 0.5) * 0.7;
      ctx.beginPath();
      ctx.moveTo(mx - Math.sin(a) * half, my + Math.cos(a) * half);
      ctx.lineTo(mx + Math.cos(a) * reach, my + Math.sin(a) * reach);
      ctx.lineTo(mx + Math.sin(a) * half, my - Math.cos(a) * half);
      ctx.closePath();
      ctx.fillStyle = PAPER;
      ctx.fill();
      stroke(ctx, line * 0.25);
    }
  }
  // the seam: ink, then white inside it
  for (const run of NEW_CRACK) {
    crackPath(ctx, run);
    stroke(ctx, line * (lit ? 1.9 : 1.6));
  }
  for (const run of NEW_CRACK) {
    crackPath(ctx, run);
    stroke(ctx, line * (lit ? 1.0 : 0.8), PAPER);
  }
  // specks of light thrown off where it starts
  for (let i = 0; i < 7; i += 1) {
    const a = -Math.PI * 0.1 + r() * Math.PI * 1.1;
    const d = 0.12 + r() * 0.22;
    const x = CRACK_AT.x + Math.cos(a) * d;
    const y = CRACK_AT.y + Math.sin(a) * d * 0.8 + 0.06;
    const s = 0.018 + r() * 0.02;
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s, y);
    ctx.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill();
    stroke(ctx, line * 0.22);
  }
  ctx.restore();
};

/** A four-pointed sparkle, white edged in ink. */
const sparkle = (ctx: Ctx2D, x: number, y: number, s: number, line: number) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 === 0 ? s * (i % 4 === 0 ? 1 : 0.55) : s * 0.11;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  stroke(ctx, line);
};

/** Cloud through the old ball: soft pale and dark drifts, and swirls of milk in it. */
const cloud = (ctx: Ctx2D, line: number, held: boolean) => {
  const g = ctx.createRadialGradient(-0.35, -0.4, 0.1, 0, 0, 1);
  g.addColorStop(0, "#b4b4b4");
  g.addColorStop(0.6, "#8a8a8a");
  g.addColorStop(1, "#5a5a5a");
  ctx.fillStyle = g;
  ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
  const r = rng(313);
  for (let i = 0; i < 12; i += 1) {
    const x = (r() - 0.5) * 1.6;
    const y = (r() - 0.5) * 1.6;
    const rad = 0.2 + r() * 0.35;
    const light = r() < 0.6;
    const cg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    cg.addColorStop(0, light ? "rgba(225,225,225,0.55)" : "rgba(60,60,60,0.5)");
    cg.addColorStop(1, light ? "rgba(225,225,225,0)" : "rgba(60,60,60,0)");
    ctx.fillStyle = cg;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  if (held) {
    return;
  }
  // milky swirls, pale strokes curling through it
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i += 1) {
    const x = (r() - 0.5) * 1.1;
    const y = (r() - 0.5) * 1.1;
    const rad = 0.18 + r() * 0.3;
    const a0 = r() * TAU;
    ctx.beginPath();
    ctx.arc(x, y, rad, a0, a0 + 1.6 + r() * 1.4);
    stroke(ctx, line * (0.9 + r() * 0.8), "rgba(240,240,240,0.85)");
  }
};

/**
 * On video (`screen`): the old ball's glass as a phone can tell it from metal. Milky and cool rather than grey, paler
 * toward the light, the cloud drifting in it, and a little of whatever is behind it showing through.
 */
const glassBody = (ctx: Ctx2D, line: number) => {
  ctx.save();
  ctx.globalAlpha = 0.88;
  const g = ctx.createRadialGradient(-0.35, -0.42, 0.05, 0, 0, 1.02);
  g.addColorStop(0, "#f4f7fb");
  g.addColorStop(0.45, "#c6cedb");
  g.addColorStop(0.85, "#8e99ad");
  g.addColorStop(1, "#6c7790");
  ctx.fillStyle = g;
  ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
  ctx.restore();
  const r = rng(313);
  for (let i = 0; i < 12; i += 1) {
    const x = (r() - 0.5) * 1.6;
    const y = (r() - 0.5) * 1.6;
    const rad = 0.2 + r() * 0.35;
    const light = r() < 0.6;
    const cg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    cg.addColorStop(0, light ? "rgba(250,252,255,0.55)" : "rgba(70,78,104,0.45)");
    cg.addColorStop(1, light ? "rgba(250,252,255,0)" : "rgba(70,78,104,0)");
    ctx.fillStyle = cg;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // milk curling through it
  ctx.lineCap = "round";
  for (const [x, y, rad, a0, run] of [
    [-0.2, 0.3, 0.38, 3.6, 2.2],
    [0.25, -0.35, 0.3, 0.4, 2.0],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, rad, a0, a0 + run);
    stroke(ctx, line * 1.6, "rgba(255,255,255,0.6)");
  }
};

/**
 * On video: the light on and in the old ball's glass, placed as the clear ball's is (clearGlass) so they read as one
 * ball. A curved window of light over the top left with its hard highlight; a rim of light inside its far edge, the
 * light it gathers through itself; a fine bright line round its lit edge.
 */
const glassLights = (ctx: Ctx2D, line: number) => {
  // the rim of light inside the far edge
  ctx.beginPath();
  ctx.arc(-0.02, -0.02, 0.84, -0.55, 1.2);
  stroke(ctx, 0.2, "rgba(255,255,255,0.3)");
  ctx.beginPath();
  ctx.arc(-0.02, -0.02, 0.87, -0.4, 1.05);
  stroke(ctx, 0.075, "rgba(255,255,255,0.92)");
  // the window of light and its hard highlight
  ctx.beginPath();
  ctx.moveTo(-0.76, -0.26);
  ctx.quadraticCurveTo(-0.7, -0.76, -0.22, -0.86);
  ctx.quadraticCurveTo(-0.5, -0.62, -0.58, -0.2);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-0.4, -0.5, 0.15, 0.09, -0.7, 0, TAU);
  ctx.fillStyle = PAPER;
  ctx.fill();
  // the lit edge
  ctx.beginPath();
  ctx.arc(0, 0, 0.965, 3.5, 4.9);
  stroke(ctx, line * 0.8, "rgba(255,255,255,0.85)");
};

/** The clear ball: water-clear glass, a tone at its rim, a curved window of light and a hard highlight. */
const clearGlass = (ctx: Ctx2D, line: number, time: number) => {
  // the rim: glass seen edge on is darker, most on the shadowed lower right
  const g = ctx.createRadialGradient(-0.12, -0.15, 0.55, 0, 0, 1.02);
  g.addColorStop(0, "rgba(150,150,150,0)");
  g.addColorStop(0.75, "rgba(150,150,150,0.25)");
  g.addColorStop(1, "rgba(110,110,110,0.9)");
  ctx.fillStyle = g;
  ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
  // the room seen upside down through it: a band of tone across its lower part
  ctx.beginPath();
  ctx.ellipse(0.05, 0.5, 0.78, 0.26, -0.08, 0, TAU);
  ctx.fillStyle = "rgba(140,140,140,0.55)";
  ctx.fill();
  // the light it gathers, bright under the band of tone
  ctx.beginPath();
  ctx.ellipse(0.1, 0.72, 0.42, 0.1, -0.08, 0, TAU);
  ctx.fillStyle = PAPER;
  ctx.fill();
  // a curved window of light over the top left, and its hard highlight
  ctx.beginPath();
  ctx.moveTo(-0.72, -0.28);
  ctx.quadraticCurveTo(-0.66, -0.72, -0.24, -0.82);
  ctx.quadraticCurveTo(-0.5, -0.6, -0.56, -0.22);
  ctx.closePath();
  ctx.fillStyle = "rgba(120,120,120,0.55)";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-0.42, -0.52, 0.13, 0.08, -0.7, 0, TAU);
  ctx.fillStyle = PAPER;
  ctx.fill();
  stroke(ctx, line * 0.35);
  sparkle(ctx, -0.42, -0.52, 0.3 + Math.sin(time * 4) * 0.02, line * 0.35);
  // a crisp reflection line along the far rim
  ctx.beginPath();
  ctx.arc(0, 0, 0.88, 0.25, 1.25);
  stroke(ctx, line * 0.5, PAPER);
};

/** The guild's crest: a shield with a sword crossed over a key, a star over them. */
const crestPath = (ctx: Ctx2D) => {
  ctx.beginPath();
  ctx.moveTo(-0.2, -0.22);
  ctx.lineTo(0.2, -0.22);
  ctx.lineTo(0.2, 0.02);
  ctx.quadraticCurveTo(0.18, 0.18, 0, 0.27);
  ctx.quadraticCurveTo(-0.18, 0.18, -0.2, 0.02);
  ctx.closePath();
};

const crestCharges = (ctx: Ctx2D, line: number, ink: string) => {
  ctx.save();
  ctx.lineCap = "round";
  // the sword, point up and to the right
  ctx.save();
  ctx.rotate(0.6);
  ctx.beginPath();
  ctx.moveTo(0, -0.21);
  ctx.lineTo(0.022, -0.17);
  ctx.lineTo(0.022, 0.07);
  ctx.lineTo(-0.022, 0.07);
  ctx.lineTo(-0.022, -0.17);
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  stroke(ctx, line * 0.5, ink);
  ctx.beginPath();
  ctx.moveTo(-0.07, 0.07);
  ctx.lineTo(0.07, 0.07);
  ctx.moveTo(0, 0.07);
  ctx.lineTo(0, 0.14);
  stroke(ctx, line * 0.75, ink);
  ctx.restore();
  // the key, crossed over it the other way
  ctx.save();
  ctx.rotate(-0.6);
  ctx.beginPath();
  ctx.arc(0, -0.15, 0.045, 0, TAU);
  stroke(ctx, line * 0.6, ink);
  ctx.beginPath();
  ctx.moveTo(0, -0.105);
  ctx.lineTo(0, 0.13);
  ctx.moveTo(0, 0.1);
  ctx.lineTo(0.045, 0.1);
  ctx.moveTo(0, 0.13);
  ctx.lineTo(0.045, 0.13);
  stroke(ctx, line * 0.6, ink);
  ctx.restore();
  // the star over them
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? 0.045 : 0.019;
    ctx.lineTo(Math.cos(a) * rr, -0.16 + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.restore();
};

/** The stand under the ball: the cradle's back, then, after the ball, its front, the turned base, the plaque and the plinth. */
const cradleBack = (ctx: Ctx2D, line: number) => {
  ctx.beginPath();
  ctx.ellipse(0, BALL.cradle, 0.74, 0.15, 0, Math.PI, TAU);
  stroke(ctx, line * 0.8);
};

const stand = (ctx: Ctx2D, state: CrystalState, line: number) => {
  const brass = "#8a7c62";
  const brassShade = "#5a4e3c";
  const wood = "#7a6450";
  const woodShade = "#4e3e30";
  // the plinth
  ctx.beginPath();
  ctx.roundRect(-1.12, BALL.base, 2.24, BALL.foot - BALL.base, 0.03);
  ctx.fillStyle = woodShade;
  ctx.fill();
  stroke(ctx, line);
  ctx.beginPath();
  ctx.moveTo(-1.08, BALL.base + 0.04);
  ctx.lineTo(1.08, BALL.base + 0.04);
  stroke(ctx, line * 0.45, "#a08a70");
  // the turned base: wider at its foot, a moulding round its top
  const base = () => {
    ctx.beginPath();
    ctx.moveTo(-0.5, BALL.neck);
    ctx.bezierCurveTo(-0.62, BALL.neck + 0.12, -0.9, BALL.base - 0.22, -0.96, BALL.base);
    ctx.lineTo(0.96, BALL.base);
    ctx.bezierCurveTo(0.9, BALL.base - 0.22, 0.62, BALL.neck + 0.12, 0.5, BALL.neck);
    ctx.closePath();
  };
  base();
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.save();
  base();
  ctx.clip();
  // its shadowed right side, the light down its left, and the grain
  ctx.fillStyle = woodShade;
  ctx.fillRect(0.46, BALL.neck, 0.6, BALL.base - BALL.neck);
  ctx.beginPath();
  ctx.moveTo(-0.62, BALL.neck + 0.12);
  ctx.quadraticCurveTo(-0.78, BALL.base - 0.3, -0.84, BALL.base);
  stroke(ctx, line * 0.9, "#b49a7e");
  const r = rng(61);
  for (let i = 0; i < 7; i += 1) {
    const x = -0.8 + r() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, BALL.neck + 0.05);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 0.1, (BALL.neck + BALL.base) / 2, x * 1.2, BALL.base);
    stroke(ctx, line * 0.25, "#3e3024");
  }
  ctx.restore();
  base();
  stroke(ctx, line);
  // the cradle: a brass cup holding the ball's foot, its front lip over the glass
  const cradle = () => {
    ctx.beginPath();
    ctx.moveTo(-0.74, BALL.cradle);
    ctx.ellipse(0, BALL.cradle, 0.74, 0.15, 0, Math.PI, 0, true);
    ctx.lineTo(0.74, BALL.cradle);
    ctx.bezierCurveTo(0.72, BALL.cradle + 0.24, 0.58, BALL.neck - 0.06, 0.5, BALL.neck);
    ctx.lineTo(-0.5, BALL.neck);
    ctx.bezierCurveTo(-0.58, BALL.neck - 0.06, -0.72, BALL.cradle + 0.24, -0.74, BALL.cradle);
    ctx.closePath();
  };
  cradle();
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = brassShade;
  ctx.fillRect(0.3, BALL.cradle - 0.2, 0.6, 0.7);
  ctx.beginPath();
  ctx.ellipse(-0.36, BALL.cradle + 0.17, 0.12, 0.05, 0.3, 0, TAU);
  ctx.fillStyle = "#e0d8c8";
  ctx.fill();
  ctx.restore();
  cradle();
  stroke(ctx, line);
  // its lip, a lit edge along the front of the rim
  ctx.beginPath();
  ctx.ellipse(0, BALL.cradle, 0.74, 0.15, 0, Math.PI * 0.95, Math.PI * 0.15, true);
  stroke(ctx, line * 0.5, "#e8e0cc");
  // the plaque on the base's front, and the crest on it
  ctx.save();
  ctx.translate(0, BALL.plaqueY);
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.36, 0.3, 0, 0, TAU);
  ctx.fillStyle = state === "clear" ? "#ece6da" : "#c4bcae";
  ctx.fill();
  stroke(ctx, line * 0.9);
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.32, 0.26, 0, 0, TAU);
  stroke(ctx, line * 0.35);
  if (state === "clear") {
    crestPath(ctx);
    ctx.fillStyle = "#f4f0e8";
    ctx.fill();
    stroke(ctx, line * 0.8);
    crestCharges(ctx, line, INK);
  } else {
    // worn to a blur: rubbed shallow, the shield's shape still there as a darker patch (broad enough that the print
    // pass keeps it as a tone of its own, where a thin worn line would be lost), the charges on it a smudge
    crestPath(ctx);
    ctx.fillStyle = "#6e685c";
    ctx.fill();
    stroke(ctx, line * 0.5, "#6a6458");
    ctx.save();
    const px = Math.hypot(ctx.getTransform().a, ctx.getTransform().b);
    ctx.scale(1.08, 1.08);
    // (the charges lie within 0.25 of the plaque's middle, their strokes a line or two wider)
    blurredOnScratch(ctx, Math.max(0.6, px * 0.012), 0.3 + line * 3, (s) => crestCharges(s, line * 2, "#2e2a24"));
    ctx.restore();
    // scuffs across it
    const r2 = rng(83);
    for (let i = 0; i < 6; i += 1) {
      const x = (r2() - 0.5) * 0.5;
      const y = (r2() - 0.5) * 0.36;
      ctx.beginPath();
      ctx.moveTo(x - 0.06, y - 0.01);
      ctx.lineTo(x + 0.06, y + 0.02);
      stroke(ctx, line * 0.3, "#e4ded2");
    }
  }
  ctx.restore();
};

/** The band flung off the ball by the repair, turning in the air up and to the right, with the strokes of its flight. */
const bandFlying = (ctx: Ctx2D, line: number) => {
  ctx.save();
  // the strokes it leaves, back toward where it was
  ctx.lineCap = "round";
  for (const [dy, len] of [
    [-0.12, 0.7],
    [0, 0.95],
    [0.12, 0.6],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(0.95 - len * 0.6, -0.55 + dy + len * 0.32);
    ctx.lineTo(0.95, -0.55 + dy);
    stroke(ctx, line * 0.9);
    ctx.beginPath();
    ctx.moveTo(0.95 - len * 0.6, -0.55 + dy + len * 0.32);
    ctx.lineTo(0.95, -0.55 + dy);
    stroke(ctx, line * 0.4, PAPER);
  }
  ctx.translate(1.35, -0.85);
  ctx.rotate(-0.75);
  ctx.scale(0.62, 0.62);
  // seen nearly flat as it turns: the whole hoop, its back half darker
  ctx.beginPath();
  ctx.ellipse(0, 0, 1, 0.34, 0, Math.PI, TAU);
  stroke(ctx, BAND.w * 0.8, INK);
  ctx.beginPath();
  ctx.ellipse(0, 0, 1, 0.34, 0, Math.PI, TAU);
  stroke(ctx, BAND.w * 0.55, "#5a5248");
  ctx.translate(0, -BAND.y);
  ctx.rotate(-BAND.turn);
  band(ctx, line / 0.62);
  ctx.restore();
};

/** `screen`: drawn for the video's cel finish (props.ts passes it there only), where the old ball is drawn as glass for a phone. */
export type CrystalOpts = { line: number; time?: number; band?: BandAt; held?: boolean; screen?: boolean };

/** Draw the ball on its stand in its own units (the ball's middle at the origin, radius 1). */
export const drawCrystal = (ctx: Ctx2D, state: CrystalState, opts: CrystalOpts) => {
  const { line } = opts;
  const time = opts.time ?? 0;
  const held = opts.held ?? false;
  const clear = state === "clear";
  // on video the old ball is drawn as clouded glass (glassBody, glassLights) and its band as brass
  const glass = opts.screen === true && !clear;
  const bandAt: BandAt = opts.band ?? (clear ? "off" : "on");
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  cradleBack(ctx, line);
  // the glass
  ballPath(ctx, !clear);
  ctx.fillStyle = clear ? PAPER : "#a0a0a0";
  if (!glass) {
    ctx.fill();
  }
  ctx.save();
  ctx.clip();
  if (clear) {
    clearGlass(ctx, line, time);
  } else if (glass) {
    glassBody(ctx, line);
    if (bandAt !== "off" || state === "cracked") {
      oldCrack(ctx, line);
    }
    glassLights(ctx, line);
  } else {
    cloud(ctx, line, held);
    // a dull light on it, soft and small
    const hg = ctx.createRadialGradient(-0.42, -0.5, 0, -0.42, -0.5, 0.28);
    hg.addColorStop(0, "rgba(255,255,255,0.85)");
    hg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hg;
    ctx.fillRect(-0.8, -0.9, 0.8, 0.8);
    if (bandAt !== "off" || state === "cracked") {
      oldCrack(ctx, line);
    }
  }
  ctx.restore();
  ballPath(ctx, !clear);
  stroke(ctx, line * 1.1);
  if (!clear) {
    // the raw glass where it chipped: a bright facet in each bite
    for (const [a, depth] of CHIPS) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.05) * (1 - depth * 0.7), Math.sin(a - 0.05) * (1 - depth * 0.7));
      ctx.lineTo(Math.cos(a + 0.04) * (1 - depth * 0.6), Math.sin(a + 0.04) * (1 - depth * 0.6));
      stroke(ctx, line * 0.6, PAPER);
    }
  }
  if (state === "cracked") {
    newCrack(ctx, line, false);
  }
  if (bandAt === "on") {
    band(ctx, line, glass ? BRASS : DULL);
  }
  stand(ctx, state, line);
  if (bandAt === "flying") {
    bandFlying(ctx, line);
  }
  if (clear && !held) {
    // it shines like new: sparkles off its rim
    sparkle(ctx, 0.78, -0.78, 0.2, line * 0.35);
    sparkle(ctx, -0.92, 0.3, 0.12, line * 0.3);
    sparkle(ctx, 0.95, 0.2, 0.09, line * 0.3);
  }
  ctx.restore();
};

/**
 * The [Repair] light over the ball, in its units: the crack lit white and
 * running back into nothing, streams of light across the glass from it, the
 * flare where it started.
 */
export const drawCrystalMend = (ctx: Ctx2D, state: CrystalState, line: number) => {
  ctx.save();
  ctx.lineCap = "round";
  ballPath(ctx, false);
  ctx.clip();
  const r = rng(1777);
  for (let i = 0; i < 16; i += 1) {
    const a = r() * TAU;
    const len = 0.5 + r() * 0.9;
    const x1 = CRACK_AT.x + Math.cos(a) * len;
    const y1 = CRACK_AT.y + Math.sin(a) * len;
    ctx.beginPath();
    ctx.moveTo(CRACK_AT.x, CRACK_AT.y);
    ctx.lineTo(x1, y1);
    stroke(ctx, line * 0.7);
    ctx.beginPath();
    ctx.moveTo(CRACK_AT.x, CRACK_AT.y);
    ctx.lineTo(x1, y1);
    stroke(ctx, line * 0.32, PAPER);
  }
  ctx.restore();
  if (state === "cracked") {
    newCrack(ctx, line, true);
  }
  sparkle(ctx, CRACK_AT.x, CRACK_AT.y, 0.36, line * 0.4);
  sparkle(ctx, CRACK_AT.x - 0.4, CRACK_AT.y - 0.5, 0.13, line * 0.3);
  sparkle(ctx, CRACK_AT.x + 0.42, CRACK_AT.y - 0.25, 0.1, line * 0.3);
};

/** The ball's silhouette with its stand, for a cast shadow. */
export const crystalShadow = (ctx: Ctx2D) => {
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.fillRect(-1.12, BALL.base, 2.24, BALL.foot - BALL.base);
  ctx.beginPath();
  ctx.moveTo(-0.74, BALL.cradle);
  ctx.lineTo(0.74, BALL.cradle);
  ctx.lineTo(0.96, BALL.base);
  ctx.lineTo(-0.96, BALL.base);
  ctx.closePath();
  ctx.fill();
};

/**
 * The brass band lying on the counter after it sprang off: the hoop on its
 * side, seen from above at a slant, its inside face and outside face, the
 * rivets and the clamp with its bolt. Radius 1 in its own units.
 */
export const drawLooseBand = (ctx: Ctx2D, line: number) => {
  const ry = 0.5;
  const h = 0.2;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // the inside face of the far half, in shadow
  ctx.beginPath();
  ctx.ellipse(0, 0, 1, ry, 0, Math.PI, TAU);
  ctx.lineTo(1, h);
  ctx.ellipse(0, h, 1, ry, 0, TAU, Math.PI, true);
  ctx.closePath();
  ctx.fillStyle = "#5a5248";
  ctx.fill();
  stroke(ctx, line * 0.8);
  // the outside face of the near half, lit along its top
  ctx.beginPath();
  ctx.ellipse(0, 0, 1, ry, 0, 0, Math.PI);
  ctx.lineTo(-1, h);
  ctx.ellipse(0, h, 1, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fillStyle = "#8a8070";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(0, 0.03, 1, ry, 0, 0, Math.PI);
  stroke(ctx, h * 0.45, "#d8d0c0");
  ctx.beginPath();
  ctx.ellipse(0, h - 0.02, 1, ry, 0, 0.1, Math.PI - 0.1);
  stroke(ctx, h * 0.3, "#5a5248");
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0, 0, 1, ry, 0, 0, Math.PI);
  ctx.lineTo(-1, h);
  ctx.ellipse(0, h, 1, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  stroke(ctx, line);
  // the top edge of the far half
  ctx.beginPath();
  ctx.ellipse(0, 0, 1, ry, 0, Math.PI, TAU);
  stroke(ctx, line);
  // rivets on the near face
  for (const t of [0.35, 0.8, 1.3, 1.85, 2.35, 2.8]) {
    const x = Math.cos(t);
    const y = Math.sin(t) * ry + h * 0.5;
    const s = 0.03 * (0.4 + 0.6 * Math.sin(t));
    ctx.beginPath();
    ctx.ellipse(x, y, s, s, 0, 0, TAU);
    ctx.fillStyle = "#c8c0b0";
    ctx.fill();
    stroke(ctx, line * 0.4);
  }
  // the clamp, its bolt, and a dent where it was pulled tight
  const ct = 1.15;
  ctx.save();
  ctx.translate(Math.cos(ct), Math.sin(ct) * ry + h * 0.5);
  ctx.beginPath();
  ctx.roundRect(-0.1, -h * 0.75, 0.2, h * 1.5, 0.02);
  ctx.fillStyle = "#7a7062";
  ctx.fill();
  stroke(ctx, line * 0.8);
  ctx.beginPath();
  ctx.roundRect(-0.07, -h * 0.75 - 0.2, 0.14, 0.24, 0.02);
  ctx.fillStyle = "#b0a898";
  ctx.fill();
  stroke(ctx, line * 0.55);
  ctx.beginPath();
  ctx.roundRect(-0.1, -h * 0.75 - 0.27, 0.2, 0.09, 0.02);
  ctx.fillStyle = "#6a6256";
  ctx.fill();
  stroke(ctx, line * 0.5);
  ctx.restore();
  ctx.restore();
};

/** The loose band's silhouette, for its shadow: a ring as wide as the hoop stands. */
export const looseBandShadow = (ctx: Ctx2D) => {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0.1, 1.08, 0.58, 0, 0, TAU);
  ctx.ellipse(0, 0.1, 0.84, 0.38, 0, TAU, 0, true);
  ctx.fill("evenodd");
  ctx.restore();
};
