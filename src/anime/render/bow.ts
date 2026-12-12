/**
 * Larkspur, Elowen's bow ("My Skill Is Only [Repair]?!", chapter 2), drawn the
 * way Gram is (sword.ts): one drawing in two states, so they read as the same
 * bow.
 *
 * - `broken`: snapped at the grip and unstrung, the upper half kinked off true
 *   at the break, splinters standing out of it, the two halves bound together
 *   over the break with cord wound tight, a knot and its two loose ends.
 * - `whole`: long and pale, a leather grip, horn nocks at its recurved tips,
 *   and a silver string.
 *
 * Drawn in the bow's own units: the grip at the origin, the bow upright (the
 * tips at y = -BOW.tip and +BOW.tip), its belly and string toward +x. A held
 * bow (props.ts) is drawn at the scale of the hand's head radius; an object
 * insert (page/object.ts) scales it to the panel. `line` is the outline's
 * width in those units. Greys become screentone in the manga print pass.
 */
type Ctx2D = CanvasRenderingContext2D;

export type BowState = "broken" | "whole";

const TAU = Math.PI * 2;
const INK = "#111111";
const PAPER = "#ffffff";

/** Where its parts are, in its own units: the tips, the end of the grip's wrap, the cord's reach either side of the break. */
export const BOW = { tip: 3.2, grip: 0.34, bindTop: -0.5, bindBottom: 0.44, snap: -0.04 } as const;

/**
 * How the bow is drawn: the page's way (the default), or the video's (`SCREEN_BOW`, which props.ts passes in the cel
 * finish only). A phone shows a held bow a few pixels wide, so there the break has to be told by the shape: the upper
 * half bent well off true and stepped aside at the break, the limbs wider and darker so the raw splinters and the pale
 * cord stand out of them, a split running up out of the binding.
 */
export type BowLook = {
  /** how far the broken bow's upper half is turned off true at the break, in radians */
  kink: number;
  /** how far that half is stepped aside at the break */
  step: number;
  /** the limbs' width, times the page's */
  thick: number;
  /** the wood: its body, its shaded belly, its lit back, the grain */
  wood: string;
  belly: string;
  back: string;
  grain: string;
  /** the splinters: how long, times the page's, and the raw wood inside */
  splinter: number;
  raw: string;
  /** the cord: its body, the light on each turn, and how far the binding stands out of the limb, times the page's */
  cord: string;
  cordLit: string;
  bind: number;
  /** the video's own marks: the split up the upper limb, the ends of the cord hanging longer */
  screen: boolean;
};

const PAGE_BOW: BowLook = {
  kink: 0.2,
  step: 0,
  thick: 1,
  wood: "#e8dcc4",
  belly: "#b8a684",
  back: PAPER,
  grain: "#8a7454",
  splinter: 1,
  raw: "#f2ead8",
  cord: "#cfc2a4",
  cordLit: "#f4ecd8",
  bind: 1,
  screen: false,
};

/** The broken bow on video: bent hard at the break, dark wood, raw splinters and a pale cord (see BowLook). */
export const SCREEN_BOW: BowLook = {
  kink: 0.62,
  step: 0.07,
  thick: 1.45,
  wood: "#9c6a3a",
  belly: "#64401f",
  back: "#d8aa72",
  grain: "#4e3016",
  splinter: 2.4,
  raw: "#fff6dc",
  cord: "#efe4c4",
  cordLit: "#ffffff",
  bind: 1.35,
  screen: true,
};

const ss = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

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

/** The bow's middle line at height y: a deep D strung, nearly straight unstrung, the tips curling back. */
const centre = (state: BowState, y: number, look = PAGE_BOW): [number, number] => {
  const t = Math.abs(y) / BOW.tip;
  const x = (state === "whole" ? 0.5 : 0.1) * t * t - 0.12 * ss(0.84, 1, t);
  if (state === "broken" && y < BOW.snap) {
    // the upper half turned off true about the break (and on video stepped aside there too)
    const dy = y - BOW.snap;
    const k = look.kink;
    return [x * Math.cos(k) - dy * Math.sin(k) + 0.02 + look.step, BOW.snap + x * Math.sin(k) + dy * Math.cos(k)];
  }
  return [x, y];
};

/** Half the limb's width at height y: thick through the grip, tapering to the tips. */
const halfWidth = (y: number, look = PAGE_BOW) => {
  const a = Math.abs(y);
  if (a <= BOW.grip) {
    return 0.12 * look.thick;
  }
  const t = Math.min(1, (a - BOW.grip) / (BOW.tip - BOW.grip));
  return (0.036 + 0.074 * (1 - t) ** 0.85 + 0.01 * (1 - ss(0, 0.12, t))) * look.thick;
};

/** One limb's outline from `y0` to `y1` along the middle line, as a closed path. */
const limbPath = (ctx: Ctx2D, state: BowState, y0: number, y1: number, look = PAGE_BOW) => {
  const n = 60;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= n; i += 1) {
    const y = y0 + ((y1 - y0) * i) / n;
    const [x, yy] = centre(state, y, look);
    const [xa, ya] = centre(state, y - 0.01, look);
    const [xb, yb] = centre(state, y + 0.01, look);
    const l = Math.hypot(xb - xa, yb - ya) || 1;
    const nx = (yb - ya) / l;
    const ny = -(xb - xa) / l;
    const w = halfWidth(y, look);
    left.push([x - nx * w, yy - ny * w]);
    right.push([x + nx * w, yy + ny * w]);
  }
  ctx.beginPath();
  for (const [x, y] of left) {
    ctx.lineTo(x, y);
  }
  for (const [x, y] of right.reverse()) {
    ctx.lineTo(x, y);
  }
  ctx.closePath();
};

/** A run of the bow's middle line offset across the limb by `k` of its half width. */
const along = (ctx: Ctx2D, state: BowState, y0: number, y1: number, k: number, look = PAGE_BOW) => {
  ctx.beginPath();
  const n = 40;
  for (let i = 0; i <= n; i += 1) {
    const y = y0 + ((y1 - y0) * i) / n;
    const [x, yy] = centre(state, y, look);
    ctx.lineTo(x + k * halfWidth(y, look), yy);
  }
};

/** A limb of pale wood: lit on its back, in shadow down its belly, the grain along it. */
const limb = (ctx: Ctx2D, state: BowState, y0: number, y1: number, line: number, look = PAGE_BOW) => {
  limbPath(ctx, state, y0, y1, look);
  ctx.fillStyle = look.wood;
  ctx.fill();
  ctx.save();
  ctx.clip();
  along(ctx, state, y0, y1, 0.55, look);
  stroke(ctx, (Math.abs(y1 - y0) > 1 ? 0.07 : 0.05) * look.thick, look.belly);
  along(ctx, state, y0, y1, -0.5, look);
  stroke(ctx, 0.03 * look.thick, look.back);
  for (const k of [-0.15, 0.2]) {
    along(ctx, state, y0 + Math.sign(y1 - y0) * 0.2, y1 - Math.sign(y1 - y0) * 0.5, k, look);
    stroke(ctx, line * 0.22, look.grain);
  }
  ctx.restore();
  limbPath(ctx, state, y0, y1, look);
  stroke(ctx, line);
};

/** A horn nock capping a tip, where the string's loop sits. */
const nock = (ctx: Ctx2D, state: BowState, side: number, line: number, look = PAGE_BOW) => {
  const y = side * (BOW.tip - 0.08);
  const [x, yy] = centre(state, y, look);
  ctx.beginPath();
  ctx.ellipse(x, yy, 0.055, 0.12, 0, 0, TAU);
  ctx.fillStyle = "#3a3028";
  ctx.fill();
  stroke(ctx, line * 0.7);
  ctx.beginPath();
  ctx.ellipse(x - 0.015, yy - side * 0.03, 0.015, 0.04, 0, 0, TAU);
  ctx.fillStyle = "#9a8a78";
  ctx.fill();
};

/** The grip: leather wound round the middle of the bow, a band of it in each turn. */
const grip = (ctx: Ctx2D, state: BowState, line: number) => {
  const outline = () => {
    ctx.beginPath();
    for (let y = -BOW.grip; y <= BOW.grip; y += 0.02) {
      const [x, yy] = centre(state, y);
      ctx.lineTo(x - 0.135, yy);
    }
    for (let y = BOW.grip; y >= -BOW.grip; y -= 0.02) {
      const [x, yy] = centre(state, y);
      ctx.lineTo(x + 0.135, yy);
    }
    ctx.closePath();
  };
  outline();
  ctx.fillStyle = "#4e3828";
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let y = -BOW.grip - 0.05; y < BOW.grip + 0.05; y += 0.07) {
    const [x] = centre(state, y);
    ctx.beginPath();
    ctx.moveTo(x - 0.15, y + 0.035);
    ctx.lineTo(x + 0.15, y - 0.02);
    stroke(ctx, line * 0.45);
    ctx.beginPath();
    ctx.moveTo(x - 0.1, y + 0.05);
    ctx.lineTo(x - 0.02, y + 0.035);
    stroke(ctx, line * 0.35, "#a8865e");
  }
  ctx.restore();
  outline();
  stroke(ctx, line * 0.9);
};

/** The string, silver: white edged in ink, from nock to nock. */
const string = (ctx: Ctx2D, line: number) => {
  const [x0, y0] = centre("whole", -(BOW.tip - 0.08));
  const [x1, y1] = centre("whole", BOW.tip - 0.08);
  ctx.beginPath();
  ctx.moveTo(x0 + 0.02, y0);
  ctx.lineTo(x1 + 0.02, y1);
  stroke(ctx, line * 1.05);
  ctx.beginPath();
  ctx.moveTo(x0 + 0.02, y0);
  ctx.lineTo(x1 + 0.02, y1);
  stroke(ctx, line * 0.45, PAPER);
};

/** Splinters standing out of the break either side of the cord. */
const splinters = (ctx: Ctx2D, line: number, look = PAGE_BOW) => {
  const s = look.splinter;
  for (const [side, dy, len, lean] of [
    [-1, 0.0, 0.16, -0.5],
    [-1, 0.05, 0.1, 0.3],
    [1, -0.03, 0.14, 0.4],
    [1, 0.04, 0.09, -0.2],
  ] as const) {
    const [x, y] = centre("broken", BOW.snap + dy, look);
    const bx = x + side * 0.15 * look.bind;
    // (on video each a long raw shard, wider at its root)
    const root = 0.025 * (look.screen ? 1.8 : 1);
    ctx.beginPath();
    ctx.moveTo(bx, y - root);
    ctx.lineTo(bx + side * len * s, y + lean * len * s);
    ctx.lineTo(bx, y + root);
    ctx.closePath();
    ctx.fillStyle = look.raw;
    ctx.fill();
    stroke(ctx, line * 0.55);
  }
};

/** On video: the split the break has run up the upper limb, a dark crack out of the top of the binding. */
const split = (ctx: Ctx2D, line: number, look: BowLook) => {
  const y0 = BOW.bindTop + 0.04;
  const y1 = BOW.bindTop - 0.75;
  ctx.beginPath();
  for (let i = 0; i <= 12; i += 1) {
    const y = y0 + ((y1 - y0) * i) / 12;
    const [x, yy] = centre("broken", y, look);
    // a crack wanders: a little either side of the middle, closing toward its end
    const k = (i % 2 === 0 ? 0.18 : -0.12) * (1 - i / 14);
    ctx.lineTo(x + k * halfWidth(y, look), yy);
  }
  stroke(ctx, line * 0.9);
};

/** The cord the halves are bound with: tight turns over the break, a knot, two loose ends. */
const cord = (ctx: Ctx2D, line: number, loose: number, look = PAGE_BOW) => {
  const top = BOW.bindTop;
  const bottom = BOW.bindBottom;
  const half = 0.16 * look.bind;
  const sleeve = () => {
    ctx.beginPath();
    for (let y = top; y <= bottom; y += 0.02) {
      const [x, yy] = centre("broken", y, look);
      ctx.lineTo(x - half, yy);
    }
    for (let y = bottom; y >= top; y -= 0.02) {
      const [x, yy] = centre("broken", y, look);
      ctx.lineTo(x + half, yy);
    }
    ctx.closePath();
  };
  sleeve();
  ctx.fillStyle = look.cord;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the turns, each a little ridge of light and a dark groove (on video fewer and fatter, so they read as cord)
  const pitch = look.screen ? 0.075 : 0.042;
  for (let y = top - 0.04; y < bottom + 0.04; y += pitch) {
    const [x, yy] = centre("broken", y, look);
    const tilt = 0.035 * look.bind;
    ctx.beginPath();
    ctx.moveTo(x - 0.17 * look.bind, yy + tilt);
    ctx.lineTo(x + 0.17 * look.bind, yy - tilt);
    stroke(ctx, line * 0.42 * (look.screen ? 1.5 : 1));
    ctx.beginPath();
    ctx.moveTo(x - 0.15 * look.bind, yy + tilt - 0.014);
    ctx.lineTo(x + 0.06 * look.bind, yy - 0.006);
    stroke(ctx, line * 0.3, look.cordLit);
  }
  ctx.fillStyle = "rgba(60,40,20,0.35)";
  ctx.fillRect(0.06, top - 0.2, 0.2, bottom - top + 0.4);
  ctx.restore();
  sleeve();
  stroke(ctx, line * 0.9);
  // the knot at the foot of the binding, and its two ends hanging off it
  const [kx, ky] = centre("broken", bottom - 0.02, look);
  ctx.beginPath();
  ctx.ellipse(kx + 0.13, ky, 0.075, 0.06, 0.3, 0, TAU);
  ctx.fillStyle = look.cord;
  ctx.fill();
  stroke(ctx, line * 0.8);
  ctx.beginPath();
  ctx.moveTo(kx + 0.1, ky - 0.03);
  ctx.lineTo(kx + 0.17, ky + 0.03);
  stroke(ctx, line * 0.4);
  const r = rng(73);
  // (on video the ends hang longer and thicker, so the binding reads as cord tied by hand)
  const hang = look.screen ? 1.7 : 1;
  const thick = look.screen ? 1.4 : 1;
  for (const [i, [dx, len0]] of [
    [0.16, 0.42],
    [0.1, 0.3],
  ].entries()) {
    const len = len0 * hang;
    const sway = (r() - 0.5) * 0.1 + loose * (i === 0 ? 0.5 : -0.3);
    ctx.beginPath();
    ctx.moveTo(kx + dx, ky + 0.04);
    ctx.bezierCurveTo(kx + dx + 0.12 + sway, ky + len * 0.35, kx + dx - 0.04 + sway, ky + len * 0.7, kx + dx + 0.06 + sway * 1.6, ky + len);
    stroke(ctx, line * 1.25 * thick);
    ctx.beginPath();
    ctx.moveTo(kx + dx, ky + 0.04);
    ctx.bezierCurveTo(kx + dx + 0.12 + sway, ky + len * 0.35, kx + dx - 0.04 + sway, ky + len * 0.7, kx + dx + 0.06 + sway * 1.6, ky + len);
    stroke(ctx, line * 0.6 * thick, look.cord);
  }
};

/**
 * Draw the bow in its own units (the grip at the origin, upright), outline `line` units wide; `look` is the page's
 * unless the video's cel finish passes SCREEN_BOW.
 */
export const drawBow = (ctx: Ctx2D, state: BowState, line = 0.045, look = PAGE_BOW) => {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (state === "whole") {
    string(ctx, line);
    limb(ctx, state, -BOW.tip, -BOW.grip + 0.02, line, look);
    limb(ctx, state, BOW.grip - 0.02, BOW.tip, line, look);
    grip(ctx, state, line);
    nock(ctx, state, -1, line, look);
    nock(ctx, state, 1, line, look);
  } else {
    // the two halves, each to the break, the grip's wrap torn there
    limb(ctx, state, -BOW.tip, BOW.snap, line, look);
    limb(ctx, state, BOW.snap + 0.005, BOW.tip, line, look);
    nock(ctx, state, -1, line, look);
    nock(ctx, state, 1, line, look);
    if (look.screen) {
      split(ctx, line, look);
    }
    splinters(ctx, line, look);
    cord(ctx, line, 0, look);
  }
  ctx.restore();
};

/**
 * The [Repair] light over the bow, in its units: the whole bow it is about to
 * be stands over the broken one in light, outlined, its string a line of
 * light; streams of light run from the break up both limbs to the tips.
 */
export const drawBowMend = (ctx: Ctx2D, state: BowState, line: number) => {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (state === "broken") {
    limbPath(ctx, "whole", -BOW.tip, BOW.tip);
    ctx.fillStyle = PAPER;
    ctx.fill();
    stroke(ctx, line * 0.8);
    ctx.setLineDash([line * 3, line * 1.6]);
    const [x0, y0] = centre("whole", -(BOW.tip - 0.08));
    const [x1, y1] = centre("whole", BOW.tip - 0.08);
    ctx.beginPath();
    ctx.moveTo(x0 + 0.02, y0);
    ctx.lineTo(x1 + 0.02, y1);
    stroke(ctx, line * 0.6);
    ctx.setLineDash([]);
  }
  // streams of light from the break toward each tip
  const r = rng(1203);
  for (let i = 0; i < 16; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const k = (r() * 2 - 1) * 0.7;
    const y0 = BOW.snap + side * (0.1 + r() * 0.2);
    const y1 = side * (BOW.tip - 0.2 - r() * 1.2);
    ctx.beginPath();
    const n = 20;
    for (let j = 0; j <= n; j += 1) {
      const y = y0 + ((y1 - y0) * j) / n;
      const [x, yy] = centre(state, y);
      ctx.lineTo(x + k * halfWidth(y) * 1.6, yy);
    }
    stroke(ctx, line * 0.75);
    ctx.beginPath();
    for (let j = 0; j <= n; j += 1) {
      const y = y0 + ((y1 - y0) * j) / n;
      const [x, yy] = centre(state, y);
      ctx.lineTo(x + k * halfWidth(y) * 1.6, yy);
    }
    stroke(ctx, line * 0.35, PAPER);
  }
  ctx.restore();
};

/** The bow's silhouette, for a cast shadow. */
export const bowShadow = (ctx: Ctx2D, state: BowState) => {
  if (state === "whole") {
    limbPath(ctx, state, -BOW.tip, BOW.tip);
    ctx.fill();
    return;
  }
  limbPath(ctx, state, -BOW.tip, BOW.snap);
  ctx.fill();
  limbPath(ctx, state, BOW.snap, BOW.tip);
  ctx.fill();
  ctx.fillRect(-0.18, BOW.bindTop, 0.36, BOW.bindBottom - BOW.bindTop);
};
