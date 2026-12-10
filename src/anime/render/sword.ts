/**
 * Dragonslayer Gram, the series' sword ("My Skill Is Only [Repair]?!"), drawn
 * the way a manga artist inks a legendary blade: a long double-edged blade
 * tapering to a leaf point, a fuller down its middle with runes cut in it, a
 * bevel line along each edge, a hard white glint; a crossguard of two swept
 * dragon wings with claws gripping the blade; a leather-wrapped grip; a pommel
 * with a gem in claw prongs.
 *
 * One drawing in three states, so they read as the same sword:
 * - `broken`: snapped a third of the way up in a jagged break, chipped edges,
 *   rust, dull grey, the grip's wrap unravelling, the gem dead.
 * - `whole`: clean steel, the gem dark red.
 * - `legendary`: runes lit, a halo of light round the blade with rays and
 *   sparkles, the gem lit.
 *
 * Drawn in the sword's own units: the grip at the origin, the point up (negative
 * y), about 4.7 long from point to pommel. A held sword (props.ts) is drawn at
 * the scale of the hand's head radius; an object insert (page/object.ts) scales
 * it to the panel. `line` is the outline's width in those units: inner lines are
 * finer. Greys become screentone in the manga print pass; white stays paper.
 */
type Ctx2D = CanvasRenderingContext2D;

export type SwordState = "broken" | "whole" | "legendary";

const TAU = Math.PI * 2;
const INK = "#111111";
const PAPER = "#ffffff";

/** Where its parts are, in the sword's own units. `snap` is where the broken blade ends. */
export const GRAM = { tip: -3.75, base: -0.46, snap: -1.55, pommel: 0.66, end: 0.92 } as const;

/** Its length from point to pommel, in its own units. */
export const GRAM_LENGTH = GRAM.end - GRAM.tip;

const BASE_HW = 0.2;
const SHOULDER = -3.05;
const SHOULDER_HW = 0.135;
const FULLER_TOP = -2.85;
const FULLER_BASE = -0.66;
const FULLER_HW = 0.052;

/** The blade's half width at height `y`: straight taper to the shoulder, then a leaf curve to the point. */
const halfWidth = (y: number) => {
  if (y >= SHOULDER) {
    return BASE_HW + ((SHOULDER_HW - BASE_HW) * (GRAM.base - y)) / (GRAM.base - SHOULDER);
  }
  const t = Math.max(0, (y - GRAM.tip) / (SHOULDER - GRAM.tip));
  return SHOULDER_HW * (1 - (1 - t) ** 1.7);
};

const rng = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16_807) % 2_147_483_647;
    return (s - 1) / 2_147_483_646;
  };
};

/** The jagged line of the break, left edge to right, as [x, y] (x as a share of the half width). */
const SNAP_TEETH: [number, number][] = [
  [-1, 0.06],
  [-0.62, -0.1],
  [-0.38, 0.02],
  [-0.12, -0.22],
  [0.08, -0.04],
  [0.3, -0.15],
  [0.55, 0.04],
  [0.78, -0.08],
  [1, 0.02],
];

/** Chips out of the broken blade's edges: [side, y, depth as a share of the half width]. */
const CHIPS: [number, number, number][] = [
  [1, -0.82, 0.35],
  [1, -1.22, 0.28],
  [-1, -1.02, 0.4],
  [-1, -1.38, 0.22],
];

const chipAt = (side: number, y: number) => {
  let cut = 0;
  for (const [s, cy, depth] of CHIPS) {
    if (s === side && Math.abs(y - cy) < 0.07) {
      cut = Math.max(cut, depth * (1 - Math.abs(y - cy) / 0.07));
    }
  }
  return cut;
};

/** The blade's outline as a path: whole to the point, or snapped at the break with chipped edges. */
const bladePath = (ctx: Ctx2D, broken: boolean) => {
  const top = broken ? GRAM.snap : GRAM.tip;
  const step = 0.025;
  ctx.beginPath();
  ctx.moveTo(-BASE_HW, GRAM.base);
  for (let y = GRAM.base; y > top; y -= step) {
    const w = halfWidth(y) * (1 - (broken ? chipAt(-1, y) : 0));
    ctx.lineTo(-w, y);
  }
  if (broken) {
    const w = halfWidth(GRAM.snap);
    for (const [sx, dy] of SNAP_TEETH) {
      ctx.lineTo(sx * w, GRAM.snap + dy);
    }
  } else {
    ctx.lineTo(0, GRAM.tip);
  }
  for (let y = top; y < GRAM.base; y += step) {
    const w = halfWidth(y) * (1 - (broken ? chipAt(1, y) : 0));
    ctx.lineTo(w, y);
  }
  ctx.lineTo(BASE_HW, GRAM.base);
  ctx.closePath();
};

/** The full blade's outline, whatever state: for its shadow and the light of the mending. */
export const gramBladePath = (ctx: Ctx2D) => bladePath(ctx, false);

const strokeIt = (ctx: Ctx2D, width: number, color = INK) => {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
};

let photographed = false;
/** Whether the blade's light is photographed (the cel finish on video, where it blooms): its rays and sparkles are then light, not shapes edged in ink. */
export const setSwordLight = (on: boolean) => {
  photographed = on;
};

/** A four-pointed sparkle, white edged in ink. */
export const sparkle = (ctx: Ctx2D, x: number, y: number, s: number, line: number, edge = INK) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 === 0 ? s * (i % 4 === 0 ? 1 : 0.55) : s * 0.11;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  strokeIt(ctx, line, edge);
};

/** One rune: two or three strokes on a small grid, from a seed. */
const rune = (ctx: Ctx2D, x: number, y: number, s: number, r: () => number) => {
  const pts: [number, number][] = [
    [-0.5, -1],
    [0.5, -1],
    [0, -0.4],
    [-0.5, 0.2],
    [0.5, 0.2],
    [0, 1],
    [-0.5, 1],
    [0.5, 1],
  ];
  ctx.beginPath();
  // a stave down the middle, and two or three twigs off it
  ctx.moveTo(x, y - s);
  ctx.lineTo(x, y + s);
  const twigs = 2 + Math.floor(r() * 2);
  for (let i = 0; i < twigs; i += 1) {
    const a = pts[Math.floor(r() * pts.length)] ?? [0, 0];
    const b = pts[Math.floor(r() * pts.length)] ?? [0, 0];
    ctx.moveTo(x + a[0] * s, y + a[1] * s);
    ctx.lineTo(x + b[0] * s, y + b[1] * s);
  }
  ctx.stroke();
};

/** The runes cut along the fuller, from its base up to `top`. */
const runes = (ctx: Ctx2D, top: number, state: SwordState, line: number) => {
  const r = rng(4242);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const s = FULLER_HW * 0.62;
  const ys: number[] = [];
  for (let y = FULLER_BASE - 0.13; y > top + 0.1; y -= 0.19) {
    ys.push(y);
  }
  const seeds = ys.map(() => Math.floor(r() * 1_000_000) + 1);
  if (state === "legendary") {
    // lit: a soft light round each, then white strokes edged in ink
    ctx.strokeStyle = INK;
    ctx.lineWidth = line * 0.95;
    for (const [i, y] of ys.entries()) {
      rune(ctx, 0, y, s, rng(seeds[i] ?? 1));
    }
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = line * 0.42;
    for (const [i, y] of ys.entries()) {
      rune(ctx, 0, y, s, rng(seeds[i] ?? 1));
    }
  } else {
    // cut into the steel: dark, and on the broken blade worn half away
    ctx.strokeStyle = state === "broken" ? "#3a3632" : INK;
    ctx.lineWidth = line * 0.4;
    for (const [i, y] of ys.entries()) {
      if (state === "broken" && i % 3 === 1) {
        continue;
      }
      rune(ctx, 0, y, s, rng(seeds[i] ?? 1));
    }
  }
  ctx.restore();
};

/** Patches of rust and pitting over the broken sword's steel. */
const rust = (ctx: Ctx2D, line: number) => {
  const r = rng(977);
  ctx.save();
  for (let i = 0; i < 16; i += 1) {
    const side = r() < 0.5 ? -1 : 1;
    const y = GRAM.base - 0.05 - r() * (GRAM.base - GRAM.snap - 0.05);
    const x = side * halfWidth(y) * (0.55 + r() * 0.5);
    const rad = 0.025 + r() * 0.06;
    ctx.beginPath();
    for (let j = 0; j < 9; j += 1) {
      const a = (j / 9) * TAU;
      const rr = rad * (0.6 + r() * 0.6);
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 1.4);
    }
    ctx.closePath();
    ctx.fillStyle = r() < 0.5 ? "#5a4636" : "#6e5a48";
    ctx.fill();
  }
  // pits: specks of ink
  ctx.fillStyle = INK;
  for (let i = 0; i < 40; i += 1) {
    const y = GRAM.base - 0.03 - r() * (GRAM.base - GRAM.snap - 0.05);
    const x = (r() * 2 - 1) * halfWidth(y) * 0.95;
    ctx.beginPath();
    ctx.arc(x, y, line * (0.12 + r() * 0.2), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const blade = (ctx: Ctx2D, state: SwordState, line: number) => {
  const broken = state === "broken";
  const top = broken ? GRAM.snap : GRAM.tip;
  const light = { broken: "#c4c2bc", whole: "#eef1f6", legendary: "#ffffff" }[state];
  const shade = { broken: "#8a8782", whole: "#98a1b2", legendary: "#c8d2e4" }[state];
  ctx.save();
  bladePath(ctx, broken);
  ctx.fillStyle = light;
  ctx.fill();
  ctx.clip();
  // the far half of the blade in shadow, its bevel lighter along the edge
  ctx.fillStyle = shade;
  ctx.fillRect(0, top - 0.3, 0.4, GRAM.base - top + 0.6);
  ctx.beginPath();
  for (let y = GRAM.base; y >= top - 0.2; y -= 0.05) {
    ctx.lineTo(halfWidth(y) * 0.6, y);
  }
  for (let y = top - 0.2; y <= GRAM.base; y += 0.05) {
    ctx.lineTo(halfWidth(y) * 1.2, y);
  }
  ctx.closePath();
  ctx.fillStyle = broken ? "#a3a09a" : "#c2c9d6";
  ctx.fill();
  if (!broken) {
    // the hard glint: a white bar across the blade, and a thinner one after it
    for (const [y0, w] of [
      [-2.05, 0.11],
      [-2.3, 0.035],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(-0.3, y0 + 0.16);
      ctx.lineTo(0.3, y0 - 0.16);
      ctx.lineTo(0.3, y0 - 0.16 - w);
      ctx.lineTo(-0.3, y0 + 0.16 - w);
      ctx.closePath();
      ctx.fillStyle = PAPER;
      ctx.fill();
    }
    // a streak of light down the near edge
    ctx.beginPath();
    for (let y = GRAM.base - 0.1; y >= SHOULDER; y -= 0.05) {
      ctx.lineTo(-halfWidth(y) * 0.86, y);
    }
    ctx.lineWidth = line * 0.7;
    ctx.strokeStyle = PAPER;
    ctx.stroke();
  } else {
    rust(ctx, line);
  }
  // the bevel lines, one in from each edge
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let y = GRAM.base; y >= top - 0.05; y -= 0.05) {
      ctx.lineTo(side * halfWidth(y) * 0.6, y);
    }
    if (!broken) {
      ctx.lineTo(0, GRAM.tip + 0.04);
    }
    strokeIt(ctx, line * 0.32);
  }
  // the fuller: a groove down the middle, dark in its shadowed side, a lit line on the other
  const fTop = broken ? GRAM.snap + 0.05 : FULLER_TOP;
  ctx.beginPath();
  ctx.moveTo(-FULLER_HW, FULLER_BASE);
  ctx.lineTo(-FULLER_HW, fTop + FULLER_HW);
  ctx.arc(0, fTop + FULLER_HW, FULLER_HW, Math.PI, 0);
  ctx.lineTo(FULLER_HW, FULLER_BASE);
  ctx.arc(0, FULLER_BASE, FULLER_HW, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = { broken: "#76736e", whole: "#7c8598", legendary: "#e8eefa" }[state];
  ctx.fill();
  strokeIt(ctx, line * 0.4);
  if (state !== "legendary") {
    ctx.beginPath();
    ctx.moveTo(FULLER_HW * 0.45, FULLER_BASE);
    ctx.lineTo(FULLER_HW * 0.45, fTop + FULLER_HW);
    strokeIt(ctx, line * 0.35, PAPER);
  }
  runes(ctx, fTop, state, line);
  if (!broken) {
    // the ridge from the fuller's end to the point
    ctx.beginPath();
    ctx.moveTo(0, FULLER_TOP - 0.02);
    ctx.lineTo(0, GRAM.tip + 0.06);
    strokeIt(ctx, line * 0.3);
  } else {
    // a crack running down from the break
    ctx.beginPath();
    ctx.moveTo(-0.12 * BASE_HW, GRAM.snap - 0.02);
    ctx.lineTo(-0.02, GRAM.snap + 0.12);
    ctx.lineTo(-0.09, GRAM.snap + 0.22);
    ctx.lineTo(-0.05, GRAM.snap + 0.34);
    strokeIt(ctx, line * 0.4);
  }
  ctx.restore();
  bladePath(ctx, broken);
  ctx.lineJoin = "miter";
  strokeIt(ctx, line);
  if (broken) {
    // the bright raw steel of the break
    ctx.beginPath();
    const w = halfWidth(GRAM.snap);
    for (const [sx, dy] of SNAP_TEETH) {
      ctx.lineTo(sx * w * 0.9, GRAM.snap + dy + 0.035);
    }
    strokeIt(ctx, line * 0.5, PAPER);
  }
};

/** One dragon wing of the guard, the right one: swept up toward the blade, its membrane scalloped between finger bones. */
const wingPath = (ctx: Ctx2D) => {
  ctx.beginPath();
  ctx.moveTo(0.06, -0.5);
  ctx.bezierCurveTo(0.3, -0.56, 0.6, -0.6, 0.78, -0.76);
  ctx.quadraticCurveTo(0.9, -0.88, 1.0, -1.08);
  // the claw at the wing's tip, then down its trailing edge in scallops
  ctx.quadraticCurveTo(0.98, -0.88, 0.94, -0.66);
  ctx.quadraticCurveTo(0.83, -0.66, 0.76, -0.5);
  ctx.quadraticCurveTo(0.64, -0.5, 0.56, -0.36);
  ctx.quadraticCurveTo(0.42, -0.38, 0.34, -0.26);
  ctx.quadraticCurveTo(0.2, -0.3, 0.06, -0.26);
  ctx.closePath();
};

const guard = (ctx: Ctx2D, state: SwordState, line: number) => {
  const metal = { broken: "#7a7064", whole: "#b8a070", legendary: "#e8c860" }[state];
  const shade = { broken: "#5a5248", whole: "#7e6a44", legendary: "#b89030" }[state];
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    wingPath(ctx);
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // the underside of the wing in shadow, the leading edge lit
    ctx.beginPath();
    ctx.moveTo(0, -0.42);
    ctx.quadraticCurveTo(0.6, -0.5, 1.05, -0.9);
    ctx.lineTo(1.1, -0.2);
    ctx.lineTo(0, -0.2);
    ctx.closePath();
    ctx.fillStyle = side < 0 ? shade : "#4e4232";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.08, -0.48);
    ctx.bezierCurveTo(0.3, -0.53, 0.6, -0.57, 0.76, -0.72);
    ctx.quadraticCurveTo(0.88, -0.84, 0.97, -1.0);
    strokeIt(ctx, line * 0.6, state === "broken" ? "#b0a898" : PAPER);
    ctx.restore();
    // the finger bones
    for (const [x, y] of [
      [0.94, -0.66],
      [0.76, -0.5],
      [0.56, -0.36],
      [0.34, -0.26],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(0.12, -0.44);
      ctx.quadraticCurveTo((0.12 + x) / 2, (-0.5 + y) / 2 - 0.05, x, y);
      strokeIt(ctx, line * 0.42);
    }
    wingPath(ctx);
    strokeIt(ctx, line);
    ctx.restore();
  }
  // the boss at the middle: a dragon's brow, an eye in it
  ctx.beginPath();
  ctx.moveTo(0, -0.66);
  ctx.quadraticCurveTo(0.2, -0.56, 0.17, -0.42);
  ctx.quadraticCurveTo(0.12, -0.26, 0, -0.18);
  ctx.quadraticCurveTo(-0.12, -0.26, -0.17, -0.42);
  ctx.quadraticCurveTo(-0.2, -0.56, 0, -0.66);
  ctx.closePath();
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shade;
  ctx.fillRect(0, -0.7, 0.3, 0.6);
  ctx.restore();
  strokeIt(ctx, line);
  ctx.beginPath();
  ctx.ellipse(0, -0.42, 0.085, 0.045, 0, 0, TAU);
  ctx.fillStyle = state === "legendary" ? "#fff2a0" : state === "broken" ? "#3a3430" : "#2a2420";
  ctx.fill();
  strokeIt(ctx, line * 0.5);
  ctx.beginPath();
  ctx.ellipse(0, -0.42, 0.016, 0.04, 0, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  // two claws from the boss gripping the foot of the blade
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(0.1, -0.6);
    ctx.quadraticCurveTo(0.26, -0.7, 0.2, -0.9);
    ctx.quadraticCurveTo(0.17, -0.76, 0.06, -0.66);
    ctx.closePath();
    ctx.fillStyle = metal;
    ctx.fill();
    strokeIt(ctx, line * 0.75);
    ctx.restore();
  }
};

/** The grip: leather wound in a spiral, a twist of wire in each groove; on the broken sword the wrap comes away. */
const grip = (ctx: Ctx2D, state: SwordState, line: number) => {
  const y0 = -0.2;
  const y1 = 0.5;
  const hw = (y: number) => 0.082 + 0.014 * Math.sin(((y - y0) / (y1 - y0)) * Math.PI);
  const outline = () => {
    ctx.beginPath();
    for (let y = y0; y <= y1; y += 0.05) {
      ctx.lineTo(-hw(y), y);
    }
    for (let y = y1; y >= y0; y -= 0.05) {
      ctx.lineTo(hw(y), y);
    }
    ctx.closePath();
  };
  outline();
  ctx.fillStyle = state === "broken" ? "#7a5c40" : "#3e2416";
  ctx.fill();
  ctx.save();
  ctx.clip();
  const unwound = state === "broken" ? 0.2 : y1 + 1;
  if (state === "broken") {
    // the bare wooden core where the wrap has come off: grain lines
    for (const x of [-0.05, 0, 0.05]) {
      ctx.beginPath();
      ctx.moveTo(x, unwound);
      ctx.lineTo(x + 0.01, y1);
      strokeIt(ctx, line * 0.25, "#3a2a1a");
    }
  }
  const pitch = 0.1;
  for (let y = y0 - pitch; y < Math.min(y1, unwound); y += pitch) {
    // one turn of the wrap: lit on the near side, dark on the far
    ctx.beginPath();
    ctx.moveTo(-0.12, y + 0.05);
    ctx.lineTo(0.12, y - 0.03);
    ctx.lineTo(0.12, y + 0.05);
    ctx.lineTo(-0.12, y + 0.13);
    ctx.closePath();
    ctx.fillStyle = state === "broken" ? "#5a3e2a" : "#6a4028";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.12, y + 0.05);
    ctx.lineTo(0.12, y - 0.03);
    strokeIt(ctx, line * 0.45);
    ctx.beginPath();
    ctx.moveTo(-0.07, y + 0.066);
    ctx.lineTo(-0.01, y + 0.046);
    strokeIt(ctx, line * 0.4, state === "broken" ? "#a08060" : "#c89870");
  }
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(0.03, y0, 0.1, y1 - y0);
  ctx.restore();
  outline();
  strokeIt(ctx, line * 0.8);
  if (state === "broken") {
    // the loose end of the wrap, hanging off in a ragged curl
    ctx.beginPath();
    ctx.moveTo(0.09, 0.2);
    ctx.bezierCurveTo(0.3, 0.26, 0.38, 0.5, 0.26, 0.66);
    ctx.bezierCurveTo(0.2, 0.76, 0.3, 0.86, 0.38, 0.84);
    ctx.lineTo(0.36, 0.9);
    ctx.lineTo(0.31, 0.87);
    ctx.lineTo(0.27, 0.93);
    ctx.bezierCurveTo(0.14, 0.86, 0.12, 0.74, 0.2, 0.62);
    ctx.bezierCurveTo(0.28, 0.5, 0.22, 0.34, 0.07, 0.29);
    ctx.closePath();
    ctx.fillStyle = "#5a3e2a";
    ctx.fill();
    strokeIt(ctx, line * 0.6);
  }
  // the collars at each end
  for (const y of [y0 - 0.04, y1]) {
    ctx.beginPath();
    ctx.roundRect(-0.11, y, 0.22, 0.06, 0.02);
    ctx.fillStyle = { broken: "#7a7064", whole: "#b8a070", legendary: "#e8c860" }[state];
    ctx.fill();
    strokeIt(ctx, line * 0.6);
  }
};

/** The pommel: a ring of metal in four claw prongs round the gem, a short spike under it. */
const pommel = (ctx: Ctx2D, state: SwordState, line: number, time: number) => {
  const metal = { broken: "#7a7064", whole: "#b8a070", legendary: "#e8c860" }[state];
  const c = GRAM.pommel + 0.06;
  // the spike
  ctx.beginPath();
  ctx.moveTo(-0.07, c + 0.14);
  ctx.lineTo(0, GRAM.end);
  ctx.lineTo(0.07, c + 0.14);
  ctx.closePath();
  ctx.fillStyle = metal;
  ctx.fill();
  strokeIt(ctx, line * 0.7);
  // the ring
  ctx.beginPath();
  ctx.arc(0, c, 0.18, 0, TAU);
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = state === "broken" ? "#5a5248" : "#7e6a44";
  ctx.fillRect(0.02, c - 0.2, 0.2, 0.4);
  ctx.restore();
  strokeIt(ctx, line);
  // four prongs over the gem
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 0.17, c + Math.sin(a) * 0.17);
    ctx.lineTo(Math.cos(a + 0.25) * 0.09, c + Math.sin(a + 0.25) * 0.09);
    ctx.lineTo(Math.cos(a - 0.2) * 0.12, c + Math.sin(a - 0.2) * 0.12);
    ctx.closePath();
    ctx.fillStyle = metal;
    ctx.fill();
    strokeIt(ctx, line * 0.4);
  }
  // the gem: faceted, its table catching the light
  const g = 0.1;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + Math.PI / 8;
    ctx.lineTo(Math.cos(a) * g, c + Math.sin(a) * g);
  }
  ctx.closePath();
  ctx.fillStyle = { broken: "#3a2226", whole: "#8a1424", legendary: "#ff4a5e" }[state];
  ctx.fill();
  strokeIt(ctx, line * 0.6);
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + Math.PI / 8;
    ctx.lineTo(Math.cos(a) * g * 0.5, c + Math.sin(a) * g * 0.5);
  }
  ctx.closePath();
  ctx.fillStyle = { broken: "#4a2a2e", whole: "#c03040", legendary: "#ffd0d6" }[state];
  ctx.fill();
  strokeIt(ctx, line * 0.3);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + Math.PI / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * g * 0.5, c + Math.sin(a) * g * 0.5);
    ctx.lineTo(Math.cos(a) * g, c + Math.sin(a) * g);
    strokeIt(ctx, line * 0.22);
  }
  if (state === "broken") {
    // the gem cracked and dead
    ctx.beginPath();
    ctx.moveTo(-0.08, c - 0.04);
    ctx.lineTo(-0.01, c + 0.01);
    ctx.lineTo(0.02, c - 0.03);
    ctx.lineTo(0.08, c + 0.05);
    strokeIt(ctx, line * 0.45);
  } else {
    ctx.beginPath();
    ctx.ellipse(-0.035, c - 0.035, 0.03, 0.018, -0.6, 0, TAU);
    ctx.fillStyle = PAPER;
    ctx.fill();
  }
  if (state === "legendary") {
    sparkle(ctx, -0.05, c - 0.05, 0.16 + Math.sin(time * 5) * 0.02, line * 0.4);
  }
};

/** The light round the legendary blade: a soft tone halo it glows out of, white rays through it, sparkles. */
const aura = (ctx: Ctx2D, line: number, time: number, held: boolean) => {
  const cy = (GRAM.tip + GRAM.base) / 2;
  const len = (GRAM.base - GRAM.tip) / 2;
  // in a hand the light keeps close to the blade, off the face beside it
  const spread = held ? 0.4 : 1;
  ctx.save();
  ctx.translate(0, cy);
  ctx.scale(0.42 * (held ? 0.6 : 1), 1);
  const g = ctx.createRadialGradient(0, 0, len * 0.2, 0, 0, len * 1.45);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.42, "rgba(255,255,255,1)");
  g.addColorStop(0.6, photographed ? "rgba(255,255,255,0.4)" : "rgba(150,150,160,0.75)");
  g.addColorStop(1, photographed ? "rgba(255,255,255,0)" : "rgba(150,150,160,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, len * 1.45, 0, TAU);
  ctx.fill();
  ctx.restore();
  // rays off the blade, white wedges edged in a hairline
  const r = rng(733);
  for (let i = 0; i < 22; i += 1) {
    const y = GRAM.tip + 0.3 + r() * (GRAM.base - GRAM.tip - 0.6);
    const side = i % 2 === 0 ? -1 : 1;
    // straight out from the edge, leaning a little toward the point
    const a = (side > 0 ? 0 : Math.PI) - side * (0.25 + r() * 0.35);
    const x = side * (halfWidth(y) + 0.12);
    const reach = (0.45 + r() * 0.8) * spread;
    const half = 0.02 + r() * 0.025;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(x - sa * half, y + ca * half);
    ctx.lineTo(x + ca * reach, y + sa * reach);
    ctx.lineTo(x + sa * half, y - ca * half);
    ctx.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill();
    strokeIt(ctx, line * 0.22, photographed ? PAPER : INK);
  }
  // sparkles about it, the biggest at the point
  const edge = photographed ? PAPER : INK;
  sparkle(ctx, 0, GRAM.tip - 0.05, 0.5 + Math.sin(time * 4) * 0.04, line * 0.4, edge);
  for (let i = 0; i < 9; i += 1) {
    const y = GRAM.tip + 0.3 + r() * (GRAM.base - GRAM.tip);
    const x = (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.6) * spread;
    sparkle(ctx, x, y, 0.07 + r() * 0.12, line * 0.3, edge);
  }
};

/** A glint star on the edge of a clean blade. */
const edgeGlint = (ctx: Ctx2D, line: number) => {
  const y = -2.6;
  sparkle(ctx, -halfWidth(y), y, 0.22, line * 0.35);
};

/** Draw Gram in its own units (grip at the origin, point up), outline `line` units wide; `held` keeps its light close. */
export const drawSword = (ctx: Ctx2D, state: SwordState, time: number, line = 0.045, held = false) => {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (state === "legendary") {
    aura(ctx, line, time, held);
  }
  blade(ctx, state, line);
  guard(ctx, state, line);
  grip(ctx, state, line);
  pommel(ctx, state, line, time);
  if (state !== "broken") {
    edgeGlint(ctx, line);
  }
  ctx.restore();
};

/**
 * The [Repair] light on the sword, in its units: light pours along the blade
 * from the break to the point. Over the broken sword, the missing two thirds
 * stand in light, outlined, with streams of light running up them; over the
 * mended sword the streams run up the whole blade from the break.
 */
export const drawSwordMend = (ctx: Ctx2D, state: SwordState, line: number) => {
  ctx.save();
  ctx.lineCap = "round";
  if (state === "broken") {
    // the blade that is not there yet, as light
    ctx.save();
    ctx.beginPath();
    ctx.rect(-1, GRAM.tip - 0.5, 2, GRAM.snap - GRAM.tip + 0.6);
    ctx.clip();
    bladePath(ctx, false);
    ctx.fillStyle = PAPER;
    ctx.fill();
    strokeIt(ctx, line * 0.8);
    // its fuller and edges sketched in light, the shape it is about to take
    ctx.setLineDash([line * 3, line * 1.6]);
    for (const x of [-FULLER_HW, FULLER_HW]) {
      ctx.beginPath();
      ctx.moveTo(x, GRAM.snap);
      ctx.lineTo(x, FULLER_TOP + FULLER_HW);
      strokeIt(ctx, line * 0.4);
    }
    ctx.setLineDash([]);
    ctx.restore();
  }
  // streams of light running up the blade from the break: long dashes, densest near the break
  const r = rng(1201);
  for (let i = 0; i < 14; i += 1) {
    const x = (r() * 2 - 1) * 0.6;
    const y0 = GRAM.snap + 0.1 - r() * 0.3;
    const y1 = GRAM.tip + 0.25 + r() * 1.2;
    const xs = (y: number) => x * halfWidth(y);
    ctx.beginPath();
    ctx.moveTo(xs(y0), y0);
    ctx.lineTo(xs(y1), y1);
    strokeIt(ctx, line * 0.75, INK);
    ctx.beginPath();
    ctx.moveTo(xs(y0), y0);
    ctx.lineTo(xs(y1), y1);
    strokeIt(ctx, line * 0.35, PAPER);
  }
  // the flare at the break itself
  sparkle(ctx, 0, GRAM.snap - 0.05, 0.42, line * 0.4);
  sparkle(ctx, -0.32, GRAM.snap - 0.45, 0.14, line * 0.3);
  sparkle(ctx, 0.3, GRAM.snap - 0.9, 0.12, line * 0.3);
  ctx.restore();
};

/** The sword's silhouette, for a cast shadow. */
export const swordShadow = (ctx: Ctx2D, state: SwordState) => {
  bladePath(ctx, state === "broken");
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1, -1.05);
  ctx.quadraticCurveTo(-0.6, -0.55, 0, -0.5);
  ctx.quadraticCurveTo(0.6, -0.55, 1, -1.05);
  ctx.lineTo(0.95, -0.66);
  ctx.lineTo(0.34, -0.26);
  ctx.lineTo(0, -0.18);
  ctx.lineTo(-0.34, -0.26);
  ctx.lineTo(-0.95, -0.66);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-0.1, -0.2, 0.2, 0.75);
  ctx.beginPath();
  ctx.arc(0, GRAM.pommel + 0.06, 0.18, 0, TAU);
  ctx.fill();
};
