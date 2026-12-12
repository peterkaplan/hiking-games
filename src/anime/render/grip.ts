/**
 * The grip of Elowen's bow seen close ("My Skill Is Only [Repair]?!", chapter
 * 2), for the page's object inserts (page/object.ts): the bare wood where her
 * mother cut the words, the leather wound either side of it, the limbs running
 * on out of the frame, and the hands on it.
 *
 * - `worn`: old wood, nicked, a pale patch rubbed smooth where a thumb has
 *   rested for years (drawWornPatch, over the words worn to ghosts); the bow
 *   is broken, so past the wood on one side the cord binds the break.
 * - `carved`: mended: clean wood, the words sharp (they are lettered by the
 *   insert, cut into the wood).
 * - `fresh`: new: darker oiled wood, the words just cut and pale.
 *
 * Drawn in the grip's own units: the bare wood is 1 high (y from -0.5 to 0.5)
 * and runs along x, centred on the origin. `face` is half its length, `half`
 * how far the grip runs either way before the frame cuts it. `line` is the
 * outline's width in those units. Greys become screentone in the print pass.
 */
type Ctx2D = CanvasRenderingContext2D;

export type GripState = "worn" | "carved" | "fresh";
/**
 * On video only (page/object.ts passes it in the cel finish): what tells a phone that this is the grip of a bow and
 * not a rod or a rolling pin. The limbs leave the grip and bend away toward the string as they run out of the frame;
 * the mended bow (`carved`, `fresh`) is strung, the string cheated much closer than life so that it crosses the frame
 * under the grip, its serving and nocking point in the middle; the broken one (`worn`) has no string, and on the side
 * clear of the hand the cord binds the break, raw splinters stand out of it, and the limb beyond goes off at a wrong
 * angle. `string` is where the string runs (y, under the grip), `broken` the side of the break (-1 left, 1 right),
 * `run` how far the limbs and the string go, past the frame's edge.
 */
export type GripBow = { string: number; broken: -1 | 1; run: number };
export type GripFrame = { state: GripState; face: number; half: number; leather: number; line: number; bow?: GripBow };

const TAU = Math.PI * 2;
const INK = "#111111";
const PAPER = "#ffffff";

/** The wood of each state: its body, its lit top, its shaded underside, its grain. */
const WOOD: Record<GripState, { body: string; lit: string; dark: string; grain: string }> = {
  worn: { body: "#b89468", lit: "#d8bc94", dark: "#7a5c3a", grain: "#8a6a46" },
  carved: { body: "#c8a678", lit: "#ead2a8", dark: "#86643e", grain: "#9a7a52" },
  fresh: { body: "#9a6e44", lit: "#c09060", dark: "#5e3e20", grain: "#6e4a28" },
};

/** Where the worn patch is, and how big: the pale oval a thumb has rubbed into the wood. */
export const PATCH = { x: -0.05, y: 0.02, rx: 0.82, ry: 0.36 } as const;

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

/** A length of round wood from x0 to x1, `r` half high: lit along its top, shaded under, grain along it. */
const roundWood = (ctx: Ctx2D, state: GripState, x0: number, x1: number, r0: number, r1: number, line: number, seed: number, lift = 0) => {
  const wood = WOOD[state];
  const mx = (x0 + x1) / 2;
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(x0, -r0);
    ctx.quadraticCurveTo(mx, -(r0 + r1) / 2 + lift * 0.3, x1, lift - r1);
    ctx.lineTo(x1, lift + r1);
    ctx.quadraticCurveTo(mx, (r0 + r1) / 2 + lift * 0.3, x0, r0);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = wood.body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(0, -Math.max(r0, r1) + Math.min(0, lift), 0, Math.max(r0, r1) + Math.max(0, lift));
  g.addColorStop(0, wood.dark);
  g.addColorStop(0.12, wood.lit);
  g.addColorStop(0.32, wood.body);
  g.addColorStop(0.72, wood.body);
  g.addColorStop(1, wood.dark);
  ctx.fillStyle = g;
  ctx.fillRect(Math.min(x0, x1), -Math.max(r0, r1) - Math.abs(lift), Math.abs(x1 - x0), 2 * (Math.max(r0, r1) + Math.abs(lift)));
  // the grain: long wavering lines along the wood
  const r = rng(seed);
  for (let i = 0; i < 9; i += 1) {
    const y = (r() * 2 - 1) * 0.85;
    const a = r() * 0.05;
    ctx.beginPath();
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 0.05) {
      const t = (x - x0) / (x1 - x0);
      const rr = r0 + (r1 - r0) * t;
      ctx.lineTo(x, y * rr + lift * t * t + Math.sin(x * 3.1 + i) * a);
    }
    stroke(ctx, line * 0.32, wood.grain);
  }
  ctx.restore();
  body();
  stroke(ctx, line);
};

/** Leather wound round the grip from x0 to x1: a strap in tight turns, each lapping over the last, a little proud of the wood (`r` half high). */
const leather = (ctx: Ctx2D, x0: number, x1: number, state: GripState, line: number, r = 0.56) => {
  const lo = Math.min(x0, x1);
  const span = Math.abs(x1 - x0);
  const wrap = () => {
    ctx.beginPath();
    ctx.roundRect(lo, -r, span, 2 * r, 0.06);
  };
  wrap();
  ctx.fillStyle = state === "fresh" ? "#7a5232" : "#6e5038";
  ctx.fill();
  ctx.save();
  ctx.clip();
  // each turn of the strap: a lit edge where it laps over the one before, a dark seam under that
  for (let x = lo - 0.5; x < lo + span + 0.5; x += 0.24) {
    ctx.beginPath();
    ctx.moveTo(x - 0.18, r);
    ctx.lineTo(x + 0.18, -r);
    stroke(ctx, line * 0.8);
    ctx.beginPath();
    ctx.moveTo(x - 0.1, r);
    ctx.lineTo(x + 0.26, -r);
    stroke(ctx, line * 1.3, state === "worn" ? "#a08262" : "#b8926a");
  }
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, "rgba(0,0,0,0.25)");
  g.addColorStop(0.2, "rgba(255,255,255,0.2)");
  g.addColorStop(0.55, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.3)");
  ctx.fillStyle = g;
  ctx.fillRect(lo, -r, span, 2 * r);
  ctx.restore();
  wrap();
  stroke(ctx, line);
};

/** The cord the broken bow is bound with, wound tight over the break from x0 to x1, its ends hanging. */
const cordBinding = (ctx: Ctx2D, x0: number, x1: number, line: number) => {
  const r = 0.6;
  const sleeve = () => {
    ctx.beginPath();
    ctx.roundRect(Math.min(x0, x1), -r, Math.abs(x1 - x0), 2 * r, 0.1);
  };
  sleeve();
  ctx.fillStyle = "#cfc2a4";
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let x = Math.min(x0, x1) - 0.2; x < Math.max(x0, x1) + 0.2; x += 0.075) {
    ctx.beginPath();
    ctx.moveTo(x - 0.05, r);
    ctx.lineTo(x + 0.05, -r);
    stroke(ctx, line * 0.55);
    ctx.beginPath();
    ctx.moveTo(x - 0.02, r * 0.5);
    ctx.lineTo(x + 0.02, -r * 0.6);
    stroke(ctx, line * 0.35, "#f4ecd8");
  }
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, "rgba(60,40,20,0.45)");
  g.addColorStop(0.25, "rgba(60,40,20,0)");
  g.addColorStop(0.7, "rgba(60,40,20,0)");
  g.addColorStop(1, "rgba(60,40,20,0.5)");
  ctx.fillStyle = g;
  ctx.fillRect(Math.min(x0, x1), -r, Math.abs(x1 - x0), 2 * r);
  ctx.restore();
  sleeve();
  stroke(ctx, line);
  // the knot under it and the two loose ends
  const kx = (x0 + x1) / 2;
  ctx.beginPath();
  ctx.ellipse(kx, r + 0.04, 0.12, 0.09, 0, 0, TAU);
  ctx.fillStyle = "#cfc2a4";
  ctx.fill();
  stroke(ctx, line * 0.8);
  for (const [dx, len] of [
    [-0.05, 0.6],
    [0.07, 0.45],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(kx + dx, r + 0.1);
    ctx.bezierCurveTo(kx + dx + 0.12, r + len * 0.4, kx + dx - 0.1, r + len * 0.7, kx + dx + 0.05, r + len);
    stroke(ctx, line * 1.6);
    ctx.beginPath();
    ctx.moveTo(kx + dx, r + 0.1);
    ctx.bezierCurveTo(kx + dx + 0.12, r + len * 0.4, kx + dx - 0.1, r + len * 0.7, kx + dx + 0.05, r + len);
    stroke(ctx, line * 0.8, "#cfc2a4");
  }
};

/**
 * The pale patch a thumb has worn into the wood over the years: smooth, lighter, a soft sheen. Drawn over the
 * worn words, so they fade into it.
 */
export const drawWornPatch = (ctx: Ctx2D, line: number) => {
  ctx.save();
  ctx.translate(PATCH.x, PATCH.y);
  ctx.scale(PATCH.rx, PATCH.ry);
  const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
  g.addColorStop(0, "rgba(246,234,212,0.62)");
  g.addColorStop(0.7, "rgba(240,226,200,0.45)");
  g.addColorStop(1, "rgba(240,226,200,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
  // its sheen: a long soft light across it
  ctx.beginPath();
  ctx.ellipse(PATCH.x - 0.1, PATCH.y - 0.14, PATCH.rx * 0.55, 0.035, -0.02, 0, TAU);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fill();
  // scuffs at its edge, where the thumb slid
  for (const [x, y, a] of [
    [-0.78, 0.12, 0.2],
    [0.74, -0.1, -0.3],
    [0.6, 0.24, 0.1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(PATCH.x + x - 0.07 * Math.cos(a), PATCH.y + y - 0.07 * Math.sin(a));
    ctx.lineTo(PATCH.x + x + 0.07 * Math.cos(a), PATCH.y + y + 0.07 * Math.sin(a));
    stroke(ctx, line * 0.35, "#8a6a46");
  }
};

/** Nicks and dents in the old wood. */
const nicks = (ctx: Ctx2D, face: number, line: number) => {
  const r = rng(907);
  for (let i = 0; i < 7; i += 1) {
    const x = (r() * 2 - 1) * face * 0.95;
    const y = (r() * 2 - 1) * 0.36;
    const a = (r() - 0.5) * 1.2;
    const len = 0.04 + r() * 0.08;
    // none in the patch: the thumb has rubbed it smooth
    if (Math.abs(x - PATCH.x) >= PATCH.rx * 0.9) {
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * len, y - Math.sin(a) * len);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      stroke(ctx, line * 0.45, "#5a4028");
    }
  }
};

/**
 * The grip close, in its units: the limbs running out of the frame both ways,
 * the leather either side, the bare wood in the middle (the cord over the break
 * on the worn, broken bow's right).
 */
export const drawGrip = (ctx: Ctx2D, f: GripFrame) => {
  if (f.bow) {
    drawGripBow(ctx, f, f.bow);
    return;
  }
  const { state, face, half, leather: wrap, line } = f;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // the limbs beyond the leather, narrowing away
  const out = face + wrap;
  if (half > out) {
    // the limbs taper and curve away (toward the back of the bow) past the leather
    const run = half + 0.2 - out;
    roundWood(ctx, state, -out, -half - 0.2, 0.46, Math.max(0.26, 0.46 - run * 0.16), line, 31, -run * 0.14);
    roundWood(ctx, state, out, half + 0.2, 0.46, Math.max(0.26, 0.46 - run * 0.16), line, 37, -run * 0.14);
  }
  roundWood(ctx, state, -face - 0.02, face + 0.02, 0.5, 0.5, line, 11);
  if (state === "worn") {
    nicks(ctx, face, line);
  }
  leather(ctx, -face - wrap, -face, state, line);
  if (state === "worn") {
    // the bow snapped just past the grip: the cord binds the break where the leather was
    cordBinding(ctx, face, face + wrap, line);
  } else {
    leather(ctx, face, face + wrap, state, line);
  }
  ctx.restore();
};

/** The grip's silhouette, for a cast shadow. */
export const gripShadow = (ctx: Ctx2D, f: GripFrame) => {
  if (f.bow) {
    // on video: the grip and the limbs as they bend away
    const out = f.face + f.leather;
    ctx.fillRect(-out, -0.5, 2 * out, 1.05);
    for (const side of [-1, 1] as const) {
      limbShape(ctx, limbOf(f, f.bow, side), side);
      ctx.fill();
    }
    return;
  }
  ctx.fillRect(-f.half - 0.2, -0.5, 2 * f.half + 0.4, 1.1);
};

// ---------------------------------------------------------------- the rest of the bow, on video

/** A point along a limb: where it is, the way it heads (radians below level, going outward), half its thickness. */
type LimbPt = { x: number; y: number; a: number; h: number };

/** A limb's middle line from (x0, y0) outward on `side`, `run` long, heading `bend(t)` and `thick(t)` half thick `t` along it. */
const limbLine = (side: number, x0: number, y0: number, run: number, bend: (t: number) => number, thick: (t: number) => number) => {
  const n = 48;
  const ds = run / n;
  const pts: LimbPt[] = [];
  let x = x0;
  let y = y0;
  for (let i = 0; i <= n; i += 1) {
    const t = i * ds;
    const a = bend(t);
    pts.push({ x: side * x, y, a, h: thick(t) });
    x += Math.cos(a) * ds;
    y += Math.sin(a) * ds;
  }
  return pts;
};

/** Where a limb's edge is, `k` of its half thickness off the middle: -1 the top (its back), 1 the bottom (its belly). */
const edgeOf = (p: LimbPt, side: number, k: number): [number, number] => [p.x - k * side * Math.sin(p.a) * p.h, p.y + k * Math.cos(p.a) * p.h];

const limbShape = (ctx: Ctx2D, pts: LimbPt[], side: number) => {
  ctx.beginPath();
  for (const p of pts) {
    ctx.lineTo(...edgeOf(p, side, -1));
  }
  for (const p of [...pts].reverse()) {
    ctx.lineTo(...edgeOf(p, side, 1));
  }
  ctx.closePath();
};

/** A whole limb: out of the leather a little slimmer than the grip, tapering and bending down toward the string. */
const BEND = (t: number) => 0.1 + 1.5 * Math.min(t, 0.6);
const TAPER = (t: number) => 0.24 + 0.18 * (1 - Math.min(1, t / 0.5)) ** 1.2;
/** The broken limb past the binding: stepped up at the break and gone off straight at a wrong angle, away from the string. */
const KINKED = () => -0.72;
const KINK_TAPER = (t: number) => 0.24 + 0.14 * (1 - Math.min(1, t / 0.8));
/** How long the cord's binding over the break is, and how far the limb is stepped at the break. */
const BIND = 0.24;
const STEP = -0.07;

const limbOf = (f: GripFrame, bow: GripBow, side: -1 | 1) => {
  const broken = f.state === "worn" && side === bow.broken;
  return broken ? limbLine(side, f.face + BIND, STEP, bow.run, KINKED, KINK_TAPER) : limbLine(side, f.face + f.leather - 0.02, 0, bow.run, BEND, TAPER);
};

/** A limb of the bow, lit along its back, shaded along its belly, the grain running along it. */
const bowLimb = (ctx: Ctx2D, state: GripState, pts: LimbPt[], side: number, line: number) => {
  const wood = WOOD[state];
  const along = (k: number) => {
    ctx.beginPath();
    for (const p of pts) {
      ctx.lineTo(...edgeOf(p, side, k));
    }
  };
  limbShape(ctx, pts, side);
  ctx.fillStyle = wood.body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const h = pts[0]?.h ?? 0.4;
  along(0.78);
  stroke(ctx, h * 0.55, wood.dark);
  along(-0.6);
  stroke(ctx, h * 0.28, wood.lit);
  for (const k of [-0.25, 0.12, 0.42]) {
    along(k);
    stroke(ctx, line * 0.32, wood.grain);
  }
  ctx.restore();
  limbShape(ctx, pts, side);
  stroke(ctx, line);
};

/** Raw splinters standing out of the break from under the binding, from `x` (its outer end) on `side`: pale new wood edged in ink. */
const breakSplinters = (ctx: Ctx2D, x: number, side: number, line: number) => {
  for (const [y, len, lean, root] of [
    [-0.3, 0.4, -0.7, 0.08],
    [0.02, 0.3, 0.05, 0.07],
    [0.3, 0.36, 0.55, 0.08],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(side * x, y - root);
    ctx.lineTo(side * (x + len * Math.cos(lean)), y + len * Math.sin(lean));
    ctx.lineTo(side * x, y + root);
    ctx.closePath();
    ctx.fillStyle = "#fbf1d6";
    ctx.fill();
    stroke(ctx, line * 0.8);
  }
  // and slivers sprung out over the cord, top and bottom
  for (const [dx, up, len, lean] of [
    [0.18, -1, 0.2, 0.4],
    [0.1, 1, 0.18, 0.3],
  ] as const) {
    const bx = side * (x - BIND + dx);
    const by = up * 0.5;
    ctx.beginPath();
    ctx.moveTo(bx - 0.035, by);
    ctx.lineTo(bx + side * lean * len, by + up * len);
    ctx.lineTo(bx + 0.035, by);
    ctx.closePath();
    ctx.fillStyle = "#fbf1d6";
    ctx.fill();
    stroke(ctx, line * 0.7);
  }
};

/** Where the split along the broken limb wanders, across it, every few points out from the binding. */
const SPLIT = [0.05, 0.16, 0.06, 0.22, 0.14, 0.24];

/** The split the break has run along the broken limb: a dark crack out from the binding, opening a little at its root. */
const limbSplit = (ctx: Ctx2D, pts: LimbPt[], side: number, line: number) => {
  ctx.beginPath();
  for (const [i, k] of SPLIT.entries()) {
    const p = pts[i * 5];
    if (p) {
      ctx.lineTo(...edgeOf(p, side, k));
    }
  }
  stroke(ctx, line * 1.2);
  // the split gaping where it leaves the binding
  const p0 = pts[0];
  const p1 = pts[5];
  if (p0 && p1) {
    ctx.beginPath();
    ctx.moveTo(...edgeOf(p0, side, -0.12));
    ctx.lineTo(...edgeOf(p1, side, 0.2));
    ctx.lineTo(...edgeOf(p0, side, 0.25));
    ctx.closePath();
    ctx.fillStyle = INK;
    ctx.fill();
  }
};

/**
 * The string, cheated close under the grip: silver edged in ink, across the whole frame; in its middle the serving
 * (thread wound over it where the arrow sits) and the brass nocking point.
 */
const bowString = (ctx: Ctx2D, y: number, run: number, line: number) => {
  const across = (x0: number, x1: number, w: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    stroke(ctx, w, color);
  };
  across(-run, run, 0.034, INK);
  across(-run, run, 0.014, "#eef0f2");
  // the serving
  across(-0.3, 0.3, 0.06, INK);
  across(-0.3, 0.3, 0.036, "#4a4038");
  for (let x = -0.28; x <= 0.28; x += 0.045) {
    ctx.beginPath();
    ctx.moveTo(x - 0.012, y - 0.02);
    ctx.lineTo(x + 0.012, y + 0.02);
    stroke(ctx, line * 0.35, "#8a7a68");
  }
  // the nocking point: a brass bead clamped on the serving
  ctx.beginPath();
  ctx.roundRect(0.04, y - 0.05, 0.06, 0.1, 0.02);
  ctx.fillStyle = "#c8a048";
  ctx.fill();
  stroke(ctx, line * 0.6);
};

/** The grip close on video (see GripBow): the bow round it, so it reads as a bow at phone size. */
const drawGripBow = (ctx: Ctx2D, f: GripFrame, bow: GripBow) => {
  const { state, face, leather: wrap, line } = f;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const broken = state === "worn";
  const left = limbOf(f, bow, -1);
  const right = limbOf(f, bow, 1);
  bowLimb(ctx, state, left, -1, line);
  bowLimb(ctx, state, right, 1, line);
  if (broken) {
    limbSplit(ctx, bow.broken < 0 ? left : right, bow.broken, line);
  }
  roundWood(ctx, state, -face - 0.02, face + 0.02, 0.5, 0.5, line, 11);
  if (broken) {
    nicks(ctx, face, line);
  }
  for (const side of [-1, 1] as const) {
    if (!(broken && side === bow.broken)) {
      leather(ctx, side * face, side * (face + wrap), state, line, 0.52);
    }
  }
  if (broken) {
    // the bow snapped just past the grip: the splinters out of the break, and the cord over it
    breakSplinters(ctx, face + BIND, bow.broken, line);
    cordBinding(ctx, bow.broken * face, bow.broken * (face + BIND), line);
  } else {
    bowString(ctx, bow.string, bow.run + face, line);
  }
  ctx.restore();
};

// ---------------------------------------------------------------- hands

/** Skin: the grown woman (Elowen now, her mother), the child. */
export const SKIN = { woman: "#f6e2d0", child: "#f8e6d6", shade: "#e2c2aa" } as const;

/**
 * A thumb lying on the wood, seen from its back: its tip (the middle of the
 * rounded end) at the origin, running out along +x to its base `len` away,
 * `wide` across, the nail toward the tip.
 */
const thumbShape = (ctx: Ctx2D, len: number, wide: number) => {
  const r = wide / 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.bezierCurveTo(len * 0.35, -r * 1.02, len * 0.7, -r * 1.12, len, -r * 1.18);
  ctx.lineTo(len, r * 1.18);
  ctx.bezierCurveTo(len * 0.7, r * 1.12, len * 0.35, r * 1.02, 0, r);
  ctx.closePath();
};

/**
 * A thumb resting on the grip, its tip at (x, y), running back toward its
 * hand at angle `a` (radians, 0 along +x), `wide` across: back of the thumb,
 * nail and knuckle.
 */
export const drawThumb = (ctx: Ctx2D, x: number, y: number, a: number, wide: number, line: number, skin: string) => {
  const len = wide * 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  // its shadow on the wood
  ctx.save();
  ctx.translate(wide * 0.08, wide * 0.14);
  thumbShape(ctx, len, wide);
  ctx.fillStyle = "rgba(40,24,10,0.45)";
  ctx.fill();
  ctx.restore();
  thumbShape(ctx, len, wide);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the side away from the light
  ctx.beginPath();
  ctx.rect(-wide, wide * 0.18, len + wide * 2, wide);
  ctx.fillStyle = SKIN.shade;
  ctx.fill();
  ctx.restore();
  thumbShape(ctx, len, wide);
  stroke(ctx, line);
  // the nail
  const r = wide / 2;
  ctx.beginPath();
  ctx.moveTo(r * 0.15, -r * 0.6);
  ctx.quadraticCurveTo(-r * 0.62, -r * 0.5, -r * 0.62, 0);
  ctx.quadraticCurveTo(-r * 0.62, r * 0.5, r * 0.15, r * 0.6);
  ctx.quadraticCurveTo(r * 1.05, r * 0.58, r * 1.15, 0);
  ctx.quadraticCurveTo(r * 1.05, -r * 0.58, r * 0.15, -r * 0.6);
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  stroke(ctx, line * 0.6);
  ctx.beginPath();
  ctx.arc(r * 1.25, 0, r * 0.5, Math.PI * 0.7, Math.PI * 1.3);
  stroke(ctx, line * 0.4);
  // the knuckle's creases
  for (const dx of [0, 0.12]) {
    ctx.beginPath();
    ctx.arc(wide * 1.9 + dx * wide, 0, r * 0.55, Math.PI * 0.75, Math.PI * 1.25);
    stroke(ctx, line * 0.45);
  }
  ctx.restore();
};

/**
 * The hand the grip lies across (`on=hands`): the palm behind and under it,
 * drawn before the grip. `c` is the hand's middle along the grip, `wide` a
 * finger's width.
 */
export const drawPalm = (ctx: Ctx2D, c: number, wide: number, line: number, skin: string) => {
  const span = wide * 4.4;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c - span * 0.55, 0.2);
  ctx.bezierCurveTo(c - span * 0.62, 0.9, c - span * 0.4, 1.6, c - span * 0.2, 3);
  ctx.lineTo(c + span * 0.65, 3);
  ctx.bezierCurveTo(c + span * 0.7, 1.4, c + span * 0.72, 0.8, c + span * 0.6, 0.2);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = SKIN.shade;
  ctx.fillRect(c - span, 0.2, span * 2, 0.5);
  ctx.restore();
  stroke(ctx, line);
  // the crease across the palm
  ctx.beginPath();
  ctx.moveTo(c - span * 0.4, 0.95);
  ctx.quadraticCurveTo(c, 0.78, c + span * 0.45, 0.85);
  stroke(ctx, line * 0.45);
  ctx.restore();
};

/**
 * The fingers closed round the grip from behind, their tips curled over its
 * top edge onto the wood, nails toward us: drawn after the grip.
 */
export const drawFingers = (ctx: Ctx2D, c: number, wide: number, line: number, skin: string) => {
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    const x = c - wide * 1.6 + i * wide * 1.05;
    const reach = [0.1, 0.16, 0.15, 0.08][i] ?? 0.1;
    const top = -1.4;
    const tip = -0.5 + reach;
    const finger = () => {
      ctx.beginPath();
      ctx.moveTo(x - wide / 2, top);
      ctx.lineTo(x - wide / 2, tip - wide / 2);
      ctx.arc(x, tip - wide / 2, wide / 2, Math.PI, 0, true);
      ctx.lineTo(x + wide / 2, top);
      ctx.closePath();
    };
    finger();
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = SKIN.shade;
    ctx.fillRect(x + wide * 0.15, top, wide, 2);
    ctx.restore();
    finger();
    stroke(ctx, line);
    // the nail, and the joint above it
    ctx.beginPath();
    ctx.ellipse(x, tip - wide * 0.42, wide * 0.3, wide * 0.36, 0, 0, TAU);
    ctx.fillStyle = PAPER;
    ctx.fill();
    stroke(ctx, line * 0.55);
    ctx.beginPath();
    ctx.arc(x, tip - wide * 1.6, wide * 0.3, Math.PI * 0.2, Math.PI * 0.8);
    stroke(ctx, line * 0.4);
  }
  ctx.restore();
};

/**
 * A grown woman's hand letting go of the bow (the flashback, `fresh`): from
 * above the grip at `x`, fingers open, their tips just off the wood, two
 * strokes for the moment it left.
 */
export const drawLettingGo = (ctx: Ctx2D, x: number, wide: number, line: number) => {
  ctx.save();
  ctx.translate(x, -0.5);
  ctx.rotate(-0.3);
  // the back of the hand, coming in from above and to the left
  ctx.beginPath();
  ctx.moveTo(-wide * 4.2, -3);
  ctx.bezierCurveTo(-wide * 3.6, -1.6, -wide * 2.6, -1.05, -wide * 2.2, -0.95);
  ctx.lineTo(wide * 2.2, -0.95);
  ctx.bezierCurveTo(wide * 2.5, -1.4, wide * 2.4, -2.2, wide * 2.2, -3);
  ctx.closePath();
  ctx.fillStyle = SKIN.woman;
  ctx.fill();
  stroke(ctx, line);
  // four fingers, open and lifted, each a little apart
  for (let i = 0; i < 4; i += 1) {
    const fx = -wide * 1.6 + i * wide * 1.1;
    const lean = (i - 1.5) * 0.12;
    const tipY = -0.22 - Math.abs(i - 1.5) * 0.04;
    ctx.save();
    ctx.translate(fx, -1.0);
    ctx.rotate(lean);
    const len = 1.0 + tipY;
    ctx.beginPath();
    ctx.moveTo(-wide * 0.45, 0);
    ctx.lineTo(-wide * 0.42, len - wide * 0.45);
    ctx.arc(0, len - wide * 0.45, wide * 0.42, Math.PI, 0, true);
    ctx.lineTo(wide * 0.45, 0);
    ctx.closePath();
    ctx.fillStyle = SKIN.woman;
    ctx.fill();
    stroke(ctx, line);
    ctx.beginPath();
    ctx.ellipse(0, len - wide * 0.5, wide * 0.26, wide * 0.32, 0, 0, TAU);
    ctx.fillStyle = PAPER;
    ctx.fill();
    stroke(ctx, line * 0.5);
    ctx.restore();
  }
  // the moment it left: short strokes between the fingertips and the wood
  for (const dx of [-wide * 1.1, wide * 0.6, wide * 2.2]) {
    ctx.beginPath();
    ctx.moveTo(dx, -0.12);
    ctx.lineTo(dx, -0.04);
    stroke(ctx, line * 0.8);
  }
  ctx.restore();
};
