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
export const BOW = { tip: 2.8, grip: 0.34, bindTop: -0.5, bindBottom: 0.44, snap: -0.04 } as const;

/** How far the broken bow's upper half is turned off true at the break, in radians. */
const KINK = 0.09;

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
const centre = (state: BowState, y: number): [number, number] => {
  const t = Math.abs(y) / BOW.tip;
  const x = (state === "whole" ? 0.5 : 0.1) * t * t - 0.12 * ss(0.84, 1, t);
  if (state === "broken" && y < BOW.snap) {
    // the upper half turned off true about the break
    const dy = y - BOW.snap;
    return [x * Math.cos(KINK) - dy * Math.sin(KINK) + 0.02, BOW.snap + x * Math.sin(KINK) + dy * Math.cos(KINK)];
  }
  return [x, y];
};

/** Half the limb's width at height y: thick through the grip, tapering to the tips. */
const halfWidth = (y: number) => {
  const a = Math.abs(y);
  if (a <= BOW.grip) {
    return 0.12;
  }
  const t = Math.min(1, (a - BOW.grip) / (BOW.tip - BOW.grip));
  return 0.036 + 0.074 * (1 - t) ** 0.85 + 0.01 * (1 - ss(0, 0.12, t));
};

/** One limb's outline from `y0` to `y1` along the middle line, as a closed path. */
const limbPath = (ctx: Ctx2D, state: BowState, y0: number, y1: number) => {
  const n = 60;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= n; i += 1) {
    const y = y0 + ((y1 - y0) * i) / n;
    const [x, yy] = centre(state, y);
    const [xa, ya] = centre(state, y - 0.01);
    const [xb, yb] = centre(state, y + 0.01);
    const l = Math.hypot(xb - xa, yb - ya) || 1;
    const nx = (yb - ya) / l;
    const ny = -(xb - xa) / l;
    const w = halfWidth(y);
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
const along = (ctx: Ctx2D, state: BowState, y0: number, y1: number, k: number) => {
  ctx.beginPath();
  const n = 40;
  for (let i = 0; i <= n; i += 1) {
    const y = y0 + ((y1 - y0) * i) / n;
    const [x, yy] = centre(state, y);
    ctx.lineTo(x + k * halfWidth(y), yy);
  }
};

/** A limb of pale wood: lit on its back, in shadow down its belly, the grain along it. */
const limb = (ctx: Ctx2D, state: BowState, y0: number, y1: number, line: number) => {
  limbPath(ctx, state, y0, y1);
  ctx.fillStyle = "#e8dcc4";
  ctx.fill();
  ctx.save();
  ctx.clip();
  along(ctx, state, y0, y1, 0.55);
  stroke(ctx, (Math.abs(y1 - y0) > 1 ? 0.07 : 0.05), "#b8a684");
  along(ctx, state, y0, y1, -0.5);
  stroke(ctx, 0.03, PAPER);
  for (const k of [-0.15, 0.2]) {
    along(ctx, state, y0 + Math.sign(y1 - y0) * 0.2, y1 - Math.sign(y1 - y0) * 0.5, k);
    stroke(ctx, line * 0.22, "#8a7454");
  }
  ctx.restore();
  limbPath(ctx, state, y0, y1);
  stroke(ctx, line);
};

/** A horn nock capping a tip, where the string's loop sits. */
const nock = (ctx: Ctx2D, state: BowState, side: number, line: number) => {
  const y = side * (BOW.tip - 0.08);
  const [x, yy] = centre(state, y);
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
const splinters = (ctx: Ctx2D, line: number) => {
  for (const [side, dy, len, lean] of [
    [-1, 0.0, 0.16, -0.5],
    [-1, 0.05, 0.1, 0.3],
    [1, -0.03, 0.14, 0.4],
    [1, 0.04, 0.09, -0.2],
  ] as const) {
    const [x, y] = centre("broken", BOW.snap + dy);
    const bx = x + side * 0.15;
    ctx.beginPath();
    ctx.moveTo(bx, y - 0.025);
    ctx.lineTo(bx + side * len, y + lean * len);
    ctx.lineTo(bx, y + 0.025);
    ctx.closePath();
    ctx.fillStyle = "#f2ead8";
    ctx.fill();
    stroke(ctx, line * 0.55);
  }
};

/** The cord the halves are bound with: tight turns over the break, a knot, two loose ends. */
const cord = (ctx: Ctx2D, line: number, loose: number) => {
  const top = BOW.bindTop;
  const bottom = BOW.bindBottom;
  const sleeve = () => {
    ctx.beginPath();
    for (let y = top; y <= bottom; y += 0.02) {
      const [x, yy] = centre("broken", y);
      ctx.lineTo(x - 0.16, yy);
    }
    for (let y = bottom; y >= top; y -= 0.02) {
      const [x, yy] = centre("broken", y);
      ctx.lineTo(x + 0.16, yy);
    }
    ctx.closePath();
  };
  sleeve();
  ctx.fillStyle = "#cfc2a4";
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the turns, each a little ridge of light and a dark groove
  for (let y = top - 0.04; y < bottom + 0.04; y += 0.042) {
    const [x, yy] = centre("broken", y);
    const tilt = 0.035;
    ctx.beginPath();
    ctx.moveTo(x - 0.17, yy + tilt);
    ctx.lineTo(x + 0.17, yy - tilt);
    stroke(ctx, line * 0.42);
    ctx.beginPath();
    ctx.moveTo(x - 0.15, yy + tilt - 0.014);
    ctx.lineTo(x + 0.06, yy - 0.006);
    stroke(ctx, line * 0.3, "#f4ecd8");
  }
  ctx.fillStyle = "rgba(60,40,20,0.35)";
  ctx.fillRect(0.06, top - 0.2, 0.2, bottom - top + 0.4);
  ctx.restore();
  sleeve();
  stroke(ctx, line * 0.9);
  // the knot at the foot of the binding, and its two ends hanging off it
  const [kx, ky] = centre("broken", bottom - 0.02);
  ctx.beginPath();
  ctx.ellipse(kx + 0.13, ky, 0.075, 0.06, 0.3, 0, TAU);
  ctx.fillStyle = "#cfc2a4";
  ctx.fill();
  stroke(ctx, line * 0.8);
  ctx.beginPath();
  ctx.moveTo(kx + 0.1, ky - 0.03);
  ctx.lineTo(kx + 0.17, ky + 0.03);
  stroke(ctx, line * 0.4);
  const r = rng(73);
  for (const [i, [dx, len]] of [
    [0.16, 0.42],
    [0.1, 0.3],
  ].entries()) {
    const sway = (r() - 0.5) * 0.1 + loose * (i === 0 ? 0.5 : -0.3);
    ctx.beginPath();
    ctx.moveTo(kx + dx, ky + 0.04);
    ctx.bezierCurveTo(kx + dx + 0.12 + sway, ky + len * 0.35, kx + dx - 0.04 + sway, ky + len * 0.7, kx + dx + 0.06 + sway * 1.6, ky + len);
    stroke(ctx, line * 1.25);
    ctx.beginPath();
    ctx.moveTo(kx + dx, ky + 0.04);
    ctx.bezierCurveTo(kx + dx + 0.12 + sway, ky + len * 0.35, kx + dx - 0.04 + sway, ky + len * 0.7, kx + dx + 0.06 + sway * 1.6, ky + len);
    stroke(ctx, line * 0.6, "#cfc2a4");
  }
};

/** Draw the bow in its own units (the grip at the origin, upright), outline `line` units wide. */
export const drawBow = (ctx: Ctx2D, state: BowState, line = 0.045) => {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (state === "whole") {
    string(ctx, line);
    limb(ctx, state, -BOW.tip, -BOW.grip + 0.02, line);
    limb(ctx, state, BOW.grip - 0.02, BOW.tip, line);
    grip(ctx, state, line);
    nock(ctx, state, -1, line);
    nock(ctx, state, 1, line);
  } else {
    // the two halves, each to the break, the grip's wrap torn there
    limb(ctx, state, -BOW.tip, BOW.snap, line);
    limb(ctx, state, BOW.snap + 0.005, BOW.tip, line);
    nock(ctx, state, -1, line);
    nock(ctx, state, 1, line);
    splinters(ctx, line);
    cord(ctx, line, 0);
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
