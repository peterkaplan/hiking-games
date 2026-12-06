import type { Placement } from "../engine/layout";
import { type Arm, FEMALE, MALE, type Skeleton, skeleton } from "../engine/rig";
import { hash, noise, TAU } from "../engine/util";
import type { ExprSpec } from "../engine/vocab";

type Ctx2D = CanvasRenderingContext2D;

export type Look = {
  male: boolean;
  skin: string;
  skinShade: string;
  skinLine: string;
  hair: string;
  hairShade: string;
  hairLight: string;
  hairLine: string;
  eye: string;
  eyeDark: string;
  eyeLight: string;
  back: "long" | "bob" | "short" | "nape" | "bun";
  bangs: "swept" | "hime" | "parted" | "messy" | "fluffy";
  sides: "drills" | "locks" | "none";
  outfit: "gown" | "blouse" | "uniform" | "dress" | "coat" | "plain";
  cloth: string;
  clothShade: string;
  trim: string;
  /** caption and name-tag colour */
  accent: string;
  extras: string[];
};

export const LOOK_TABLE: Record<string, Look> = {
  villainess: {
    male: false,
    skin: "#fdeae3",
    skinShade: "#f4c9c4",
    skinLine: "#a3565a",
    hair: "#e6e0f6",
    hairShade: "#b4a8dc",
    hairLight: "#ffffff",
    hairLine: "#6a5c9e",
    eye: "#dc1f4e",
    eyeDark: "#6b0728",
    eyeLight: "#ff9aa8",
    back: "long",
    bangs: "swept",
    sides: "drills",
    outfit: "gown",
    cloth: "#9a1236",
    clothShade: "#5e0a24",
    trim: "#edc66c",
    accent: "#ff4d7d",
    extras: ["choker", "tiara"],
  },
  officelady: {
    male: false,
    skin: "#fbe4d8",
    skinShade: "#efc4b4",
    skinLine: "#9c5c4c",
    hair: "#54392b",
    hairShade: "#33221a",
    hairLight: "#9a745c",
    hairLine: "#20140f",
    eye: "#8a5a32",
    eyeDark: "#3d2413",
    eyeLight: "#d7a66c",
    back: "bun",
    bangs: "hime",
    sides: "locks",
    outfit: "blouse",
    cloth: "#f5f7fc",
    clothShade: "#cbd3e6",
    trim: "#3d6fd1",
    accent: "#7fb2ff",
    extras: ["glasses", "eyebags"],
  },
  prince: {
    male: true,
    skin: "#fde7da",
    skinShade: "#f1c7b4",
    skinLine: "#a2624c",
    hair: "#f7d96e",
    hairShade: "#d6a93a",
    hairLight: "#fffbd6",
    hairLine: "#8c661a",
    eye: "#2f80e4",
    eyeDark: "#12397a",
    eyeLight: "#a8d8ff",
    back: "short",
    bangs: "parted",
    sides: "none",
    outfit: "uniform",
    cloth: "#fbfbff",
    clothShade: "#d3d8ee",
    trim: "#e3b94c",
    accent: "#ffd24d",
    extras: ["crown"],
  },
  heroine: {
    male: false,
    skin: "#ffece5",
    skinShade: "#f8cbc6",
    skinLine: "#b0606a",
    hair: "#ffaac8",
    hairShade: "#ee7ba6",
    hairLight: "#ffe6ef",
    hairLine: "#b34a76",
    eye: "#2fb98c",
    eyeDark: "#0e5c46",
    eyeLight: "#b0f5d6",
    back: "bob",
    bangs: "fluffy",
    sides: "locks",
    outfit: "dress",
    cloth: "#fff5f9",
    clothShade: "#ffcfe0",
    trim: "#ff7fae",
    accent: "#ff9ec4",
    extras: ["bow"],
  },
  duke: {
    male: true,
    skin: "#f8e4da",
    skinShade: "#e6bfb2",
    skinLine: "#8e5648",
    hair: "#262233",
    hairShade: "#13111c",
    hairLight: "#6a64a0",
    hairLine: "#07060c",
    eye: "#58c8ff",
    eyeDark: "#134f80",
    eyeLight: "#e0f8ff",
    back: "nape",
    bangs: "messy",
    sides: "none",
    outfit: "coat",
    cloth: "#211f30",
    clothShade: "#0e0d17",
    trim: "#c2cce2",
    accent: "#8fd6ff",
    extras: ["fur"],
  },
  extra: {
    male: false,
    skin: "#fbe6dc",
    skinShade: "#eec6b8",
    skinLine: "#9c5c4c",
    hair: "#8a6f5c",
    hairShade: "#5f4a3c",
    hairLight: "#c3a892",
    hairLine: "#3a2b22",
    eye: "#6a7fb0",
    eyeDark: "#2c3757",
    eyeLight: "#c2d0f0",
    back: "bob",
    bangs: "hime",
    sides: "none",
    outfit: "plain",
    cloth: "#7d86a8",
    clothShade: "#555d7c",
    trim: "#d8dcec",
    accent: "#d8dcec",
    extras: [],
  },
};

export type CharState = {
  /** episode time in seconds; drives blinking, hair sway and breathing */
  time: number;
  /** true while this character has a spoken line on screen */
  talking: boolean;
  spec: ExprSpec;
  silhouette: boolean;
  seed: string;
};

const LINE = 0.045;
const DARK = "#2a1626";

const outline = (ctx: Ctx2D, fill: string | CanvasGradient, stroke: string) => {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = LINE;
  ctx.stroke();
};

const vGrad = (
  ctx: Ctx2D,
  y0: number,
  y1: number,
  stops: [number, string][]
) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) {
    g.addColorStop(at, color);
  }
  return g;
};

// ---------------------------------------------------------------- hair

const drawDrill = (ctx: Ctx2D, look: Look, x: number, side: number, sway: number) => {
  const turns = 5;
  for (let i = turns - 1; i >= 0; i -= 1) {
    const k = i / (turns - 1);
    const cx = x + side * (0.1 + k * 0.12) + sway * k * 0.5;
    const cy = 0.75 + i * 0.5;
    const rx = 0.36 - k * 0.14;
    const ry = 0.33 - k * 0.07;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(side * -0.38);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
    g.addColorStop(0, look.hairLight);
    g.addColorStop(0.45, look.hair);
    g.addColorStop(1, look.hairShade);
    outline(ctx, g, look.hairLine);
    ctx.beginPath();
    ctx.ellipse(0, ry * 0.35, rx * 0.72, ry * 0.5, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.strokeStyle = look.hairShade;
    ctx.lineWidth = 0.05;
    ctx.stroke();
    ctx.restore();
  }
  // tapered tip
  ctx.beginPath();
  const ty = 0.75 + turns * 0.5 - 0.3;
  const tx = x + side * 0.24 + sway * 0.5;
  ctx.moveTo(tx - 0.14, ty - 0.1);
  ctx.quadraticCurveTo(tx + side * 0.06, ty + 0.3, tx + side * 0.12, ty + 0.5);
  ctx.quadraticCurveTo(tx + side * 0.2, ty + 0.2, tx + 0.16, ty - 0.1);
  outline(ctx, look.hairShade, look.hairLine);
};

const drawBackHair = (ctx: Ctx2D, look: Look, sway: number, turn: number) => {
  const shift = -turn * 0.12;
  const fill = vGrad(ctx, -1.2, 6, [
    [0, look.hair],
    [0.35, look.hairShade],
    [1, look.hairShade],
  ]);
  ctx.beginPath();
  if (look.back === "long") {
    ctx.moveTo(shift - 1.12, -0.3);
    ctx.bezierCurveTo(shift - 1.5, 1.2, -1.75 + sway, 3.6, -1.55 + sway * 1.6, 6.4);
    ctx.quadraticCurveTo(-1.0 + sway * 1.6, 6.9, -0.7 + sway * 1.4, 6.3);
    ctx.quadraticCurveTo(-0.2 + sway, 7.1, 0.25 + sway * 1.4, 6.4);
    ctx.quadraticCurveTo(0.9 + sway * 1.5, 7.0, 1.5 + sway * 1.6, 6.3);
    ctx.bezierCurveTo(1.8 + sway, 3.6, shift + 1.5, 1.2, shift + 1.12, -0.3);
  } else if (look.back === "bob") {
    ctx.moveTo(shift - 1.15, -0.3);
    ctx.bezierCurveTo(shift - 1.55, 0.6, -1.5 + sway, 1.5, -1.05 + sway, 1.85);
    ctx.quadraticCurveTo(-0.6, 2.05, -0.3, 1.6);
    ctx.lineTo(0.3, 1.6);
    ctx.quadraticCurveTo(0.6, 2.05, 1.05 + sway, 1.85);
    ctx.bezierCurveTo(1.5 + sway, 1.5, shift + 1.55, 0.6, shift + 1.15, -0.3);
  } else if (look.back === "nape") {
    ctx.moveTo(shift - 1.1, -0.3);
    ctx.bezierCurveTo(shift - 1.16, 0.4, -0.95, 0.9, -0.8 + sway, 1.5);
    ctx.lineTo(-0.62, 1.15);
    ctx.lineTo(-0.45 + sway, 1.6);
    ctx.lineTo(-0.25, 1.1);
    ctx.lineTo(0.25, 1.1);
    ctx.lineTo(0.45 + sway, 1.6);
    ctx.lineTo(0.62, 1.15);
    ctx.lineTo(0.8 + sway, 1.5);
    ctx.bezierCurveTo(0.95, 0.9, shift + 1.16, 0.4, shift + 1.1, -0.3);
  } else if (look.back === "bun") {
    ctx.ellipse(shift * 2.4, -1.02, 0.52, 0.44, 0, 0, TAU);
    ctx.moveTo(shift - 1.08, -0.3);
    ctx.bezierCurveTo(shift - 1.15, 0.4, -0.95, 0.9, -0.8, 1.1);
    ctx.lineTo(0.8, 1.1);
    ctx.bezierCurveTo(0.95, 0.9, shift + 1.15, 0.4, shift + 1.08, -0.3);
  } else {
    ctx.moveTo(shift - 1.08, -0.3);
    ctx.bezierCurveTo(shift - 1.1, 0.2, -0.95, 0.5, -0.7, 0.8);
    ctx.lineTo(0.7, 0.8);
    ctx.bezierCurveTo(0.95, 0.5, shift + 1.1, 0.2, shift + 1.08, -0.3);
  }
  ctx.closePath();
  outline(ctx, fill, look.hairLine);
  if (look.back === "long") {
    ctx.strokeStyle = look.hairLine;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 0.03;
    for (const x of [-1.1, -0.55, 0.6, 1.15]) {
      ctx.beginPath();
      ctx.moveTo(x * 0.9, 1.6);
      ctx.quadraticCurveTo(x * 1.15 + sway, 4, x + sway * 1.5, 6.2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
};

/** Fringe tips as [x, tipY]; valleys sit between them. */
const BANGS: Record<Look["bangs"], { tips: [number, number][]; valley: number; round: boolean }> = {
  swept: {
    tips: [
      [-0.98, 0.5],
      [-0.72, 0.16],
      [-0.42, 0.04],
      [-0.1, -0.02],
      [0.3, 0.1],
      [0.7, 0.3],
      [1.0, 0.56],
    ],
    valley: -0.4,
    round: false,
  },
  hime: {
    tips: [
      [-0.98, 0.62],
      [-0.66, 0.02],
      [-0.4, 0.04],
      [-0.13, 0.03],
      [0.13, 0.03],
      [0.4, 0.04],
      [0.66, 0.02],
      [0.98, 0.62],
    ],
    valley: -0.12,
    round: false,
  },
  parted: {
    tips: [
      [-0.98, 0.12],
      [-0.78, 0.06],
      [-0.5, -0.06],
      [-0.18, -0.34],
      [0.34, -0.1],
      [0.72, 0.1],
      [0.98, 0.12],
    ],
    valley: -0.55,
    round: false,
  },
  messy: {
    tips: [
      [-0.98, 0.2],
      [-0.74, 0.3],
      [-0.46, 0.12],
      [-0.2, 0.34],
      [0.08, 0.16],
      [0.36, 0.38],
      [0.68, 0.24],
      [0.98, 0.2],
    ],
    valley: -0.28,
    round: false,
  },
  fluffy: {
    tips: [
      [-1.0, 0.6],
      [-0.66, 0.1],
      [-0.3, 0.14],
      [0.08, 0.1],
      [0.46, 0.16],
      [0.78, 0.12],
      [1.0, 0.6],
    ],
    valley: -0.2,
    round: true,
  },
};

const bangsPath = (ctx: Ctx2D, look: Look, sway: number, turn: number) => {
  const style = BANGS[look.bangs];
  const shift = turn * 0.1;
  const tips = style.tips.map(([x, y], i): [number, number] => {
    const edge = i === 0 || i === style.tips.length - 1;
    return [x + (edge ? 0 : shift + sway * (0.4 + y)), y];
  });
  const first = tips[0] ?? [-1, 0.5];
  const last = tips.at(-1) ?? [1, 0.5];
  ctx.beginPath();
  ctx.moveTo(first[0] - 0.05, first[1]);
  ctx.bezierCurveTo(-1.2, -0.45, -0.9, -1.27, 0, -1.27);
  ctx.bezierCurveTo(0.9, -1.27, 1.2, -0.45, last[0] + 0.05, last[1]);
  for (let i = tips.length - 1; i > 0; i -= 1) {
    const a = tips[i] ?? last;
    const b = tips[i - 1] ?? first;
    const vx = (a[0] + b[0]) / 2;
    const vy = style.valley + Math.abs(vx) * 0.12;
    if (i === tips.length - 1) {
      ctx.lineTo(a[0], a[1]);
    }
    if (style.round) {
      ctx.bezierCurveTo(a[0] - 0.14, a[1] + 0.1, vx + 0.1, vy + 0.2, vx, vy);
      ctx.bezierCurveTo(vx - 0.06, vy + 0.2, b[0] + 0.16, b[1] + 0.1, b[0], b[1]);
    } else {
      ctx.quadraticCurveTo(vx + 0.1, vy + 0.16, vx, vy);
      ctx.quadraticCurveTo(vx + 0.02, vy + 0.24, b[0], b[1]);
    }
  }
  ctx.closePath();
};

const drawBangs = (ctx: Ctx2D, look: Look, sway: number, turn: number) => {
  bangsPath(ctx, look, sway, turn);
  const fill = vGrad(ctx, -1.4, 0.6, [
    [0, look.hair],
    [0.55, look.hair],
    [1, look.hairShade],
  ]);
  outline(ctx, fill, look.hairLine);
  ctx.save();
  bangsPath(ctx, look, sway, turn);
  ctx.clip();
  // angel-ring highlight
  ctx.strokeStyle = look.hairLight;
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 0.13;
  ctx.setLineDash([0.22, 0.09, 0.4, 0.07, 0.15, 0.1]);
  ctx.beginPath();
  ctx.moveTo(-0.95, -0.42);
  ctx.quadraticCurveTo(turn * 0.2, -0.98, 0.95, -0.42);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  ctx.moveTo(-0.85, -0.22);
  ctx.quadraticCurveTo(turn * 0.2, -0.76, 0.85, -0.22);
  ctx.stroke();
  // strands from the crown
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = look.hairLine;
  ctx.lineWidth = 0.025;
  const crownX = look.bangs === "parted" ? 0.1 : -0.15;
  for (const x of [-0.8, -0.45, -0.1, 0.3, 0.7]) {
    ctx.beginPath();
    ctx.moveTo(crownX, -1.25);
    ctx.quadraticCurveTo(x * 0.9, -0.8, x + turn * 0.1, -0.1);
    ctx.stroke();
  }
  ctx.restore();
};

const drawSideLocks = (ctx: Ctx2D, look: Look, sway: number) => {
  const length = look.outfit === "blouse" ? 1.05 : 1.35;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.86, -0.1);
    ctx.bezierCurveTo(
      side * 1.14,
      0.3,
      side * 1.08 + sway,
      length * 0.7,
      side * 0.92 + sway * 1.4,
      length
    );
    ctx.bezierCurveTo(
      side * 0.84 + sway,
      length * 0.6,
      side * 0.8,
      0.5,
      side * 0.74,
      0.1
    );
    ctx.closePath();
    outline(ctx, look.hair, look.hairLine);
  }
};

// ---------------------------------------------------------------- face

const facePath = (ctx: Ctx2D, look: Look, turn: number) => {
  const chinY = look.male ? 1.12 : 1.04;
  const jaw = look.male ? 0.6 : 0.52;
  const chinX = turn * 0.1;
  const near = 1 - Math.max(0, turn) * 0.07;
  const far = 1 - Math.max(0, -turn) * 0.07;
  ctx.beginPath();
  ctx.moveTo(-0.95 * far, -0.2);
  ctx.bezierCurveTo(-0.97 * far, 0.42, -jaw * far + chinX, 0.88, chinX, chinY);
  ctx.bezierCurveTo(jaw * near + chinX, 0.88, 0.97 * near, 0.42, 0.95 * near, -0.2);
  ctx.bezierCurveTo(0.95, -1.12, -0.95, -1.12, -0.95 * far, -0.2);
  ctx.closePath();
};

type EyeGeo = { a: number; b: number; c: number };

const lidPath = (ctx: Ctx2D, g: EyeGeo) => {
  ctx.beginPath();
  ctx.moveTo(-g.a, 0.06);
  ctx.bezierCurveTo(-g.a * 0.6, -g.b * 1.1, g.a * 0.5, -g.b * 1.15, g.a, -g.b * 0.2);
  ctx.bezierCurveTo(g.a * 0.75, g.c, -g.a * 0.5, g.c * 1.1, -g.a, 0.06);
  ctx.closePath();
};

const drawIris = (
  ctx: Ctx2D,
  look: Look,
  spec: ExprSpec,
  g: EyeGeo,
  side: number,
  gaze: number,
  time: number
) => {
  const rx = g.a * 0.62 * spec.iris;
  const ry = Math.max(look.male ? 0.17 : 0.24, (g.b + g.c) * 0.56) * spec.iris;
  const ix = gaze * side;
  const iy = look.male ? 0.0 : 0.02;
  ctx.beginPath();
  ctx.ellipse(ix, iy, rx, ry, 0, 0, TAU);
  ctx.fillStyle = vGrad(ctx, iy - ry, iy + ry, [
    [0, look.eyeDark],
    [0.45, look.eye],
    [1, look.eyeLight],
  ]);
  ctx.fill();
  ctx.strokeStyle = look.eyeDark;
  ctx.lineWidth = 0.03;
  ctx.stroke();
  // pupil
  ctx.beginPath();
  ctx.ellipse(ix, iy - ry * 0.05, rx * 0.42, ry * 0.46, 0, 0, TAU);
  ctx.fillStyle = look.eyeDark;
  ctx.fill();
  // lid shadow on the top of the iris
  ctx.beginPath();
  ctx.ellipse(ix, iy - ry * 0.9, rx * 1.3, ry * 0.62, 0, 0, TAU);
  ctx.fillStyle = "rgba(20,8,30,0.38)";
  ctx.fill();
  // glow crescent at the bottom
  ctx.beginPath();
  ctx.ellipse(ix, iy + ry * 0.55, rx * 0.62, ry * 0.26, 0, 0, TAU);
  ctx.fillStyle = look.eyeLight;
  ctx.globalAlpha = 0.75;
  ctx.fill();
  ctx.globalAlpha = 1;
  // catchlights stay on the same side of both eyes
  const twinkle = spec.sparkle ? 1 + 0.12 * Math.sin(time * 9) : 1;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(ix - rx * 0.42 * side, iy - ry * 0.42, rx * 0.36 * twinkle, ry * 0.3 * twinkle, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix + rx * 0.4 * side, iy + ry * 0.36, rx * 0.16, 0, TAU);
  ctx.fill();
  if (spec.sparkle) {
    ctx.beginPath();
    ctx.arc(ix + rx * 0.1 * side, iy + ry * 0.62, rx * 0.1, 0, TAU);
    ctx.arc(ix - rx * 0.5 * side, iy + ry * 0.2, rx * 0.09, 0, TAU);
    ctx.fill();
  }
};

const drawEye = (
  ctx: Ctx2D,
  look: Look,
  spec: ExprSpec,
  opts: { x: number; y: number; side: number; squash: number; open: number; gaze: number; time: number }
) => {
  const lash = look.male ? look.hairLine : DARK;
  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.side * opts.squash, 1);
  const a = look.male ? 0.29 : 0.31;
  if (spec.happyEyes || opts.open < 0.18) {
    ctx.beginPath();
    if (spec.happyEyes) {
      ctx.moveTo(-a, 0.1);
      ctx.quadraticCurveTo(0, -0.26, a, 0.1);
    } else {
      ctx.moveTo(-a, 0.04);
      ctx.quadraticCurveTo(0, 0.14, a, 0.02);
    }
    ctx.strokeStyle = lash;
    ctx.lineWidth = 0.075;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
    return;
  }
  const g: EyeGeo = {
    a,
    b: (look.male ? 0.17 : 0.3) * opts.open,
    c: (look.male ? 0.1 : 0.19) * opts.open,
  };
  lidPath(ctx, g);
  ctx.fillStyle = vGrad(ctx, -g.b, g.c, [
    [0, "#d9d6ea"],
    [0.5, "#ffffff"],
    [1, "#ffffff"],
  ]);
  ctx.fill();
  ctx.save();
  lidPath(ctx, g);
  ctx.clip();
  if (spec.blank) {
    ctx.strokeStyle = "rgba(60,60,90,0.5)";
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.ellipse(0, 0.02, g.a * 0.55, g.b * 0.8, 0, 0, TAU);
    ctx.stroke();
  } else {
    drawIris(ctx, look, spec, g, opts.side, opts.gaze, opts.time);
  }
  ctx.restore();
  // upper lash
  const thick = look.male ? 0.07 : 0.085;
  ctx.beginPath();
  ctx.moveTo(-g.a - 0.02, 0.08);
  ctx.bezierCurveTo(-g.a * 0.6, -g.b * 1.1, g.a * 0.5, -g.b * 1.15, g.a, -g.b * 0.2);
  if (look.male) {
    ctx.lineTo(g.a + 0.06, -g.b * 0.2 - 0.02);
  } else {
    ctx.lineTo(g.a + 0.13, -g.b * 0.62);
    ctx.lineTo(g.a + 0.02, -g.b * 0.5);
    ctx.lineTo(g.a + 0.08, -g.b * 0.95);
  }
  ctx.bezierCurveTo(
    g.a * 0.5,
    -g.b * 1.15 - thick * 1.3,
    -g.a * 0.6,
    -g.b * 1.1 - thick,
    -g.a - 0.02,
    0.08
  );
  ctx.closePath();
  ctx.fillStyle = lash;
  ctx.fill();
  // lower lid and crease
  ctx.strokeStyle = lash;
  ctx.lineCap = "round";
  ctx.lineWidth = 0.03;
  ctx.beginPath();
  ctx.moveTo(g.a * 0.85, g.c * 0.45);
  ctx.quadraticCurveTo(g.a * 0.35, g.c * 1.08, -g.a * 0.25, g.c * 0.98);
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = look.skinLine;
  ctx.beginPath();
  ctx.moveTo(-g.a * 0.55, -g.b * 1.05 - 0.13);
  ctx.quadraticCurveTo(g.a * 0.2, -g.b * 1.3 - 0.13, g.a * 0.85, -g.b * 0.75 - 0.1);
  ctx.stroke();
  ctx.restore();
};

const drawBrow = (
  ctx: Ctx2D,
  look: Look,
  spec: ExprSpec,
  x: number,
  side: number
) => {
  const tilt = spec.brow * 0.15;
  const y = -0.3 - spec.browUp * 0.2 + (look.male ? 0.06 : 0);
  ctx.beginPath();
  ctx.moveTo(x - side * 0.26, y + tilt);
  ctx.quadraticCurveTo(x + side * 0.02, y - 0.07 - tilt * 0.2, x + side * 0.3, y - tilt + 0.03);
  ctx.strokeStyle = look.hairLine;
  ctx.lineCap = "round";
  ctx.lineWidth = look.male ? 0.085 : 0.05;
  ctx.stroke();
};

const drawMouth = (
  ctx: Ctx2D,
  look: Look,
  spec: ExprSpec,
  x: number,
  state: CharState
) => {
  const y = look.male ? 0.72 : 0.68;
  const flap = state.talking ? Math.abs(Math.sin(state.time * 13)) : 0;
  let shape = spec.mouth;
  const closed = shape === "flat" || shape === "smile" || shape === "smirk" || shape === "frown" || shape === "tiny";
  if (closed && flap > 0.45) {
    shape = "open";
  }
  ctx.strokeStyle = look.skinLine;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.04;
  const inside = "#8c2740";
  ctx.beginPath();
  if (shape === "flat") {
    ctx.moveTo(x - 0.13, y);
    ctx.quadraticCurveTo(x, y + 0.02, x + 0.13, y);
    ctx.stroke();
  } else if (shape === "tiny") {
    ctx.moveTo(x - 0.05, y + 0.01);
    ctx.quadraticCurveTo(x, y + 0.04, x + 0.05, y + 0.01);
    ctx.stroke();
  } else if (shape === "smile") {
    ctx.moveTo(x - 0.17, y - 0.03);
    ctx.quadraticCurveTo(x, y + 0.11, x + 0.17, y - 0.03);
    ctx.stroke();
  } else if (shape === "smirk") {
    ctx.moveTo(x - 0.15, y + 0.03);
    ctx.quadraticCurveTo(x + 0.02, y + 0.07, x + 0.19, y - 0.08);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 0.19, y - 0.12);
    ctx.lineTo(x + 0.21, y - 0.05);
    ctx.stroke();
  } else if (shape === "frown") {
    ctx.moveTo(x - 0.14, y + 0.05);
    ctx.quadraticCurveTo(x, y - 0.05, x + 0.14, y + 0.05);
    ctx.stroke();
  } else if (shape === "wavy") {
    ctx.moveTo(x - 0.2, y + 0.02);
    ctx.bezierCurveTo(x - 0.12, y - 0.1, x - 0.06, y + 0.12, x, y);
    ctx.bezierCurveTo(x + 0.06, y - 0.12, x + 0.12, y + 0.1, x + 0.2, y - 0.02);
    ctx.stroke();
  } else if (shape === "o") {
    ctx.ellipse(x, y + 0.03, 0.09, 0.12, 0, 0, TAU);
    outline(ctx, inside, look.skinLine);
  } else if (shape === "grit") {
    ctx.moveTo(x - 0.22, y - 0.07);
    ctx.quadraticCurveTo(x, y - 0.02, x + 0.22, y - 0.07);
    ctx.quadraticCurveTo(x + 0.24, y + 0.08, x + 0.18, y + 0.12);
    ctx.quadraticCurveTo(x, y + 0.07, x - 0.18, y + 0.12);
    ctx.quadraticCurveTo(x - 0.24, y + 0.08, x - 0.22, y - 0.07);
    outline(ctx, "#fff", look.skinLine);
    ctx.beginPath();
    ctx.moveTo(x - 0.21, y + 0.03);
    ctx.quadraticCurveTo(x, y + 0.01, x + 0.21, y + 0.03);
    for (const dx of [-0.1, 0, 0.1]) {
      ctx.moveTo(x + dx, y - 0.04);
      ctx.lineTo(x + dx, y + 0.09);
    }
    ctx.lineWidth = 0.025;
    ctx.stroke();
  } else {
    const wide = shape === "laugh" ? 0.24 : 0.17;
    const tall = (shape === "laugh" ? 0.24 : 0.2) * (state.talking ? 0.45 + flap * 0.55 : 1);
    ctx.moveTo(x - wide, y - 0.05);
    ctx.quadraticCurveTo(x, y - 0.02, x + wide, y - 0.05);
    ctx.bezierCurveTo(x + wide * 0.9, y + tall, x - wide * 0.9, y + tall, x - wide, y - 0.05);
    ctx.closePath();
    outline(ctx, inside, look.skinLine);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(x, y + tall * 0.95, wide * 0.7, tall * 0.42, 0, 0, TAU);
    ctx.fillStyle = "#f4849a";
    ctx.fill();
    ctx.restore();
  }
};

const drawTears = (ctx: Ctx2D, x: number, side: number, time: number) => {
  const ex = x + side * 0.08;
  ctx.beginPath();
  ctx.moveTo(ex - 0.1, 0.36);
  ctx.bezierCurveTo(ex - 0.16, 0.6, ex - 0.02 + side * 0.08, 0.8, ex + side * 0.1, 1.0);
  ctx.lineTo(ex + side * 0.2 + 0.06, 0.96);
  ctx.bezierCurveTo(ex + 0.16, 0.76, ex + 0.14, 0.56, ex + 0.1, 0.36);
  ctx.closePath();
  ctx.fillStyle = "rgba(170,225,255,0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(90,160,220,0.9)";
  ctx.lineWidth = 0.025;
  ctx.stroke();
  // a drop that falls on a loop
  const fall = (time * 1.3 + (side > 0 ? 0.5 : 0)) % 1;
  const dy = 1.02 + fall * 0.7;
  ctx.globalAlpha = 1 - fall;
  ctx.beginPath();
  ctx.moveTo(ex + side * 0.16, dy - 0.12);
  ctx.quadraticCurveTo(ex + side * 0.16 + 0.1, dy + 0.06, ex + side * 0.16, dy + 0.08);
  ctx.quadraticCurveTo(ex + side * 0.16 - 0.1, dy + 0.06, ex + side * 0.16, dy - 0.12);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  // welling highlights at the lower lid
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(ex, 0.4, 0.05, 0, TAU);
  ctx.fill();
};

const drawEmotes = (ctx: Ctx2D, spec: ExprSpec, turn: number, time: number) => {
  if (spec.gloom) {
    ctx.strokeStyle = "rgba(60,50,120,0.55)";
    ctx.lineWidth = 0.035;
    for (let i = 0; i < 9; i += 1) {
      const x = -0.72 + i * 0.18;
      const len = 0.25 + hash(`gloom${i}`) * 0.45;
      ctx.beginPath();
      ctx.moveTo(x, -0.95);
      ctx.lineTo(x, -0.95 + len);
      ctx.stroke();
    }
  }
  if (spec.sweat) {
    const sx = (turn >= 0 ? -1 : 1) * 0.92;
    const sy = -0.35 + ((time * 0.5) % 1) * 0.3;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 0.22);
    ctx.bezierCurveTo(sx + 0.16, sy, sx + 0.12, sy + 0.16, sx, sy + 0.16);
    ctx.bezierCurveTo(sx - 0.12, sy + 0.16, sx - 0.16, sy, sx, sy - 0.22);
    ctx.fillStyle = "rgba(190,232,255,0.92)";
    ctx.fill();
    ctx.strokeStyle = "#5a9fdc";
    ctx.lineWidth = 0.03;
    ctx.stroke();
  }
  if (spec.vein) {
    const vx = (turn >= 0 ? -1 : 1) * 0.78;
    const pulse = 1 + 0.12 * Math.sin(time * 14);
    ctx.save();
    ctx.translate(vx, -0.86);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = "#e0263c";
    ctx.lineWidth = 0.07;
    ctx.lineCap = "round";
    for (let q = 0; q < 4; q += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0.21, 0.21, 0.14, Math.PI, Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.restore();
  }
};

const drawGlasses = (ctx: Ctx2D, fx: number) => {
  ctx.strokeStyle = "#3b3550";
  ctx.lineWidth = 0.05;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(fx + side * 0.43, 0.2, 0.36, 0.3, 0, 0, TAU);
    ctx.fillStyle = "rgba(200,225,255,0.16)";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fx + side * 0.2, 0.02);
    ctx.lineTo(fx + side * 0.36, -0.03);
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 0.035;
    ctx.stroke();
    ctx.strokeStyle = "#3b3550";
    ctx.lineWidth = 0.05;
  }
  ctx.beginPath();
  ctx.moveTo(fx - 0.08, 0.16);
  ctx.quadraticCurveTo(fx, 0.1, fx + 0.08, 0.16);
  ctx.stroke();
};

const drawFace = (ctx: Ctx2D, look: Look, turn: number, state: CharState) => {
  const { spec } = state;
  const fx = turn * 0.15;
  // ears
  if (look.sides === "none") {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 0.95 - turn * 0.06, 0.3, 0.13, 0.22, 0, 0, TAU);
      outline(ctx, look.skinShade, look.skinLine);
    }
  }
  facePath(ctx, look, turn);
  outline(ctx, look.skin, look.skinLine);
  ctx.save();
  facePath(ctx, look, turn);
  ctx.clip();
  // soft shadow under the fringe and down the far cheek
  ctx.fillStyle = look.skinShade;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(0, -0.5, 1.2, 0.52, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (spec.shade) {
    ctx.fillStyle = vGrad(ctx, -1, 0.75, [
      [0, `rgba(38,16,62,${spec.shade})`],
      [0.6, `rgba(38,16,62,${spec.shade * 0.85})`],
      [1, "rgba(38,16,62,0)"],
    ]);
    ctx.fillRect(-1.2, -1.2, 2.4, 2.2);
  }
  if (spec.blush) {
    for (const side of [-1, 1]) {
      const bx = fx + side * 0.55;
      const g = ctx.createRadialGradient(bx, 0.52, 0, bx, 0.52, 0.3);
      g.addColorStop(0, `rgba(255,110,130,${0.55 * spec.blush})`);
      g.addColorStop(1, "rgba(255,110,130,0)");
      ctx.fillStyle = g;
      ctx.fillRect(bx - 0.4, 0.2, 0.8, 0.64);
      ctx.strokeStyle = `rgba(230,80,110,${0.7 * spec.blush})`;
      ctx.lineWidth = 0.025;
      for (const dx of [-0.1, 0, 0.1]) {
        ctx.beginPath();
        ctx.moveTo(bx + dx + 0.04, 0.46);
        ctx.lineTo(bx + dx - 0.04, 0.58);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  if (look.extras.includes("eyebags")) {
    ctx.strokeStyle = "rgba(110,80,140,0.6)";
    ctx.lineWidth = 0.035;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(fx + side * 0.43, 0.22, 0.3, Math.PI * 0.25, Math.PI * 0.75);
      ctx.stroke();
    }
  }

  const blinkPhase = (state.time + hash(state.seed) * 3) % 3.4;
  const blink = blinkPhase > 3.26 ? 0.05 : 1;
  const open = spec.open * blink;
  const eyeY = look.male ? 0.2 : 0.22;
  for (const side of [-1, 1]) {
    const farSide = Math.sign(turn) === side;
    const squash = farSide ? 1 - Math.abs(turn) * 0.24 : 1;
    const x = fx + side * (farSide ? 0.43 - Math.abs(turn) * 0.05 : 0.43);
    drawEye(ctx, look, spec, { x, y: eyeY, side, squash, open, gaze: turn * 0.04, time: state.time });
    drawBrow(ctx, look, spec, x, side);
    if (spec.tears) {
      drawTears(ctx, x, side, state.time);
    }
  }
  if (spec.shade && spec.shade > 0.7) {
    // a hard glint for the scheming face
    const gx = fx + 0.43 * (turn >= 0 ? 1 : -1);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? 0.2 : 0.035;
      const ang = (i / 8) * TAU + state.time * 0.8;
      ctx.lineTo(gx + Math.cos(ang) * r, eyeY - 0.02 + Math.sin(ang) * r);
    }
    ctx.fill();
  }
  // nose
  ctx.strokeStyle = look.skinLine;
  ctx.lineWidth = 0.035;
  ctx.lineCap = "round";
  ctx.beginPath();
  const nx = fx + turn * 0.1;
  ctx.moveTo(nx + (turn >= 0 ? 0.02 : -0.02), 0.44);
  ctx.lineTo(nx + (turn >= 0 ? 0.05 : -0.05), 0.5);
  ctx.stroke();
  drawMouth(ctx, look, spec, fx + turn * 0.04, state);
  if (look.extras.includes("glasses")) {
    drawGlasses(ctx, fx);
  }
};

// ---------------------------------------------------------------- body

const limb = (ctx: Ctx2D, arm: Arm, width: number, colors: { upper: string; lower: string; line: string }) => {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = colors.line;
  ctx.lineWidth = width + LINE * 2;
  ctx.beginPath();
  ctx.moveTo(arm.shoulder.x, arm.shoulder.y);
  ctx.lineTo(arm.elbow.x, arm.elbow.y);
  ctx.lineTo(arm.hand.x, arm.hand.y);
  ctx.stroke();
  ctx.strokeStyle = colors.upper;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(arm.shoulder.x, arm.shoulder.y);
  ctx.lineTo(arm.elbow.x, arm.elbow.y);
  ctx.stroke();
  ctx.strokeStyle = colors.lower;
  ctx.lineWidth = width * 0.88;
  ctx.beginPath();
  ctx.moveTo(arm.elbow.x, arm.elbow.y);
  ctx.lineTo(arm.hand.x, arm.hand.y);
  ctx.stroke();
};

const drawArm = (ctx: Ctx2D, look: Look, arm: Arm, sk: Skeleton, pointing: boolean) => {
  const sleeves: Record<Look["outfit"], { upper: string; lower: string; hand: string }> = {
    gown: { upper: look.skin, lower: look.clothShade, hand: look.clothShade },
    blouse: { upper: look.cloth, lower: look.cloth, hand: look.skin },
    uniform: { upper: look.cloth, lower: look.cloth, hand: "#ffffff" },
    dress: { upper: look.cloth, lower: look.skin, hand: look.skin },
    coat: { upper: look.cloth, lower: look.cloth, hand: "#15131f" },
    plain: { upper: look.cloth, lower: look.cloth, hand: look.skin },
  };
  const s = sleeves[look.outfit];
  const lineColor = look.outfit === "coat" ? "#05040a" : look.skinLine;
  limb(ctx, arm, sk.build.armW, { upper: s.upper, lower: s.lower, line: lineColor });
  if (look.outfit === "uniform" || look.outfit === "coat") {
    // cuff
    const dx = arm.hand.x - arm.elbow.x;
    const dy = arm.hand.y - arm.elbow.y;
    const len = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = look.trim;
    ctx.lineCap = "butt";
    ctx.lineWidth = sk.build.armW * 0.92;
    ctx.beginPath();
    ctx.moveTo(arm.hand.x - (dx / len) * 0.5, arm.hand.y - (dy / len) * 0.5);
    ctx.lineTo(arm.hand.x - (dx / len) * 0.28, arm.hand.y - (dy / len) * 0.28);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(arm.hand.x, arm.hand.y, sk.build.armW * 0.56, 0, TAU);
  outline(ctx, s.hand, lineColor);
  if (pointing) {
    const dx = arm.hand.x - arm.elbow.x;
    const dy = arm.hand.y - arm.elbow.y;
    const len = Math.hypot(dx, dy) || 1;
    ctx.lineCap = "round";
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 0.19;
    ctx.beginPath();
    ctx.moveTo(arm.hand.x, arm.hand.y - 0.04);
    ctx.lineTo(arm.hand.x + (dx / len) * 0.5, arm.hand.y + (dy / len) * 0.5 - 0.04);
    ctx.stroke();
    ctx.strokeStyle = s.hand;
    ctx.lineWidth = 0.11;
    ctx.stroke();
  }
  if (look.outfit === "dress") {
    ctx.beginPath();
    ctx.ellipse(arm.shoulder.x * 1.04, arm.shoulder.y + 0.3, 0.5, 0.56, 0, 0, TAU);
    outline(ctx, look.cloth, look.trim);
  }
};

const torsoPath = (ctx: Ctx2D, sk: Skeleton, topY: number) => {
  const b = sk.build;
  ctx.beginPath();
  ctx.moveTo(-0.34, topY);
  ctx.quadraticCurveTo(-b.shoulderW * 0.8, b.shoulderY - 0.12, -b.shoulderW - 0.12, b.shoulderY + 0.2);
  ctx.quadraticCurveTo(-b.shoulderW - 0.16, b.shoulderY + 0.9, -b.shoulderW * 0.86, b.shoulderY + 1.2);
  ctx.quadraticCurveTo(-b.waistW * 0.95, b.waistY - 0.8, -b.waistW, b.waistY);
  ctx.lineTo(-b.hipW, b.hipY);
  ctx.lineTo(b.hipW, b.hipY);
  ctx.lineTo(b.waistW, b.waistY);
  ctx.quadraticCurveTo(b.waistW * 0.95, b.waistY - 0.8, b.shoulderW * 0.86, b.shoulderY + 1.2);
  ctx.quadraticCurveTo(b.shoulderW + 0.16, b.shoulderY + 0.9, b.shoulderW + 0.12, b.shoulderY + 0.2);
  ctx.quadraticCurveTo(b.shoulderW * 0.8, b.shoulderY - 0.12, 0.34, topY);
  ctx.closePath();
};

const drawSkirt = (ctx: Ctx2D, look: Look, sk: Skeleton, sway: number, width: number, hem: number) => {
  const b = sk.build;
  ctx.beginPath();
  ctx.moveTo(-b.waistW, b.waistY - 0.05);
  ctx.bezierCurveTo(-b.hipW * 1.6, b.hipY, -width + sway, hem - 3, -width + sway, hem);
  const scallops = 6;
  for (let i = 0; i < scallops; i += 1) {
    const x0 = -width + (i / scallops) * width * 2 + sway;
    const x1 = -width + ((i + 1) / scallops) * width * 2 + sway;
    ctx.quadraticCurveTo((x0 + x1) / 2, hem + 0.45, x1, hem);
  }
  ctx.bezierCurveTo(width + sway, hem - 3, b.hipW * 1.6, b.hipY, b.waistW, b.waistY - 0.05);
  ctx.closePath();
  const fill = vGrad(ctx, b.waistY, hem, [
    [0, look.cloth],
    [1, look.clothShade],
  ]);
  outline(ctx, fill, look.outfit === "gown" ? "#3a0616" : look.trim);
  ctx.strokeStyle = look.clothShade;
  ctx.lineWidth = 0.06;
  ctx.globalAlpha = 0.8;
  for (const k of [-0.62, -0.25, 0.2, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(k * b.waistW, b.waistY + 0.3);
    ctx.quadraticCurveTo(k * width * 0.8, (b.waistY + hem) / 2, k * width + sway, hem);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
};

const drawLegs = (ctx: Ctx2D, look: Look, sk: Skeleton, color: string, boots: string) => {
  const b = sk.build;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.04, b.hipY - 0.2);
    ctx.lineTo(side * b.hipW, b.hipY - 0.3);
    ctx.lineTo(side * b.hipW * 0.82, b.floorY - 0.5);
    ctx.lineTo(side * 0.3, b.floorY - 0.5);
    ctx.closePath();
    outline(ctx, color, look.outfit === "coat" ? "#05040a" : look.skinLine);
    ctx.beginPath();
    ctx.moveTo(side * 0.26, b.floorY - 2.6);
    ctx.lineTo(side * b.hipW * 0.9, b.floorY - 2.6);
    ctx.lineTo(side * (b.hipW * 0.86 + 0.35), b.floorY);
    ctx.lineTo(side * 0.24, b.floorY);
    ctx.closePath();
    outline(ctx, boots, "#05040a");
  }
};

const drawOutfit = (ctx: Ctx2D, look: Look, sk: Skeleton, sway: number) => {
  const b = sk.build;
  const line = look.outfit === "coat" ? "#05040a" : look.skinLine;
  // neck
  ctx.beginPath();
  ctx.rect(-0.27, 0.8, 0.54, b.shoulderY - 0.5);
  ctx.fillStyle = look.skin;
  ctx.fill();
  ctx.fillStyle = look.skinShade;
  ctx.fillRect(-0.27, 0.8, 0.54, 0.55);
  ctx.strokeStyle = look.skinLine;
  ctx.lineWidth = LINE;
  ctx.beginPath();
  ctx.moveTo(-0.27, 0.9);
  ctx.lineTo(-0.27, b.shoulderY - 0.1);
  ctx.moveTo(0.27, 0.9);
  ctx.lineTo(0.27, b.shoulderY - 0.1);
  ctx.stroke();

  if (look.outfit === "gown") {
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    outline(ctx, look.skin, look.skinLine);
    ctx.save();
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    ctx.clip();
    // collarbones
    ctx.strokeStyle = look.skinLine;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(-0.2, b.shoulderY + 0.12);
    ctx.quadraticCurveTo(-0.5, b.shoulderY + 0.18, -0.8, b.shoulderY + 0.08);
    ctx.moveTo(0.2, b.shoulderY + 0.12);
    ctx.quadraticCurveTo(0.5, b.shoulderY + 0.18, 0.8, b.shoulderY + 0.08);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // sweetheart bodice
    const top = b.shoulderY + 0.95;
    ctx.beginPath();
    ctx.moveTo(-2, top + 0.1);
    ctx.quadraticCurveTo(-0.6, top - 0.42, 0, top + 0.12);
    ctx.quadraticCurveTo(0.6, top - 0.42, 2, top + 0.1);
    ctx.lineTo(2, b.hipY + 0.2);
    ctx.lineTo(-2, b.hipY + 0.2);
    ctx.closePath();
    outline(ctx, vGrad(ctx, top, b.waistY, [[0, look.cloth], [1, look.clothShade]]), "#3a0616");
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(-2, top + 0.2);
    ctx.quadraticCurveTo(-0.6, top - 0.32, 0, top + 0.22);
    ctx.quadraticCurveTo(0.6, top - 0.32, 2, top + 0.2);
    ctx.moveTo(0, top + 0.3);
    ctx.lineTo(0, b.waistY);
    ctx.stroke();
    ctx.restore();
    drawSkirt(ctx, look, sk, sway, 3.1, b.floorY);
    // waist sash
    ctx.fillStyle = look.trim;
    ctx.fillRect(-b.waistW - 0.02, b.waistY - 0.14, b.waistW * 2 + 0.04, 0.2);
  } else if (look.outfit === "dress") {
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    outline(ctx, look.cloth, look.trim);
    drawSkirt(ctx, look, sk, sway, 2.5, b.floorY - 1.2);
    ctx.fillStyle = look.trim;
    ctx.fillRect(-b.waistW - 0.02, b.waistY - 0.16, b.waistW * 2 + 0.04, 0.22);
    // round collar and ribbon
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, b.shoulderY + 0.55);
      ctx.quadraticCurveTo(side * 0.7, b.shoulderY + 0.62, side * 0.62, b.shoulderY - 0.12);
      ctx.lineTo(side * 0.28, b.shoulderY - 0.28);
      ctx.closePath();
      outline(ctx, "#ffffff", look.trim);
      ctx.beginPath();
      ctx.moveTo(0, b.shoulderY + 0.62);
      ctx.lineTo(side * 0.62, b.shoulderY + 0.36);
      ctx.lineTo(side * 0.56, b.shoulderY + 1.0);
      ctx.closePath();
      outline(ctx, look.trim, look.hairLine);
    }
    ctx.beginPath();
    ctx.arc(0, b.shoulderY + 0.64, 0.13, 0, TAU);
    outline(ctx, look.trim, look.hairLine);
  } else if (look.outfit === "blouse") {
    // pencil skirt and legs
    ctx.beginPath();
    ctx.moveTo(-b.waistW, b.waistY);
    ctx.lineTo(-b.hipW - 0.1, b.hipY + 0.3);
    ctx.lineTo(-b.hipW * 0.8, b.hipY + 3.3);
    ctx.lineTo(b.hipW * 0.8, b.hipY + 3.3);
    ctx.lineTo(b.hipW + 0.1, b.hipY + 0.3);
    ctx.lineTo(b.waistW, b.waistY);
    ctx.closePath();
    outline(ctx, "#3a4160", "#1c2036");
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.rect(side * 0.42 - 0.22, b.hipY + 3.3, 0.44, b.floorY - b.hipY - 3.3);
      outline(ctx, look.skin, look.skinLine);
    }
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    outline(ctx, vGrad(ctx, b.shoulderY, b.waistY, [[0, look.cloth], [1, look.clothShade]]), "#8d97b5");
    // collar, placket, lanyard
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, b.shoulderY + 0.5);
      ctx.lineTo(side * 0.6, b.shoulderY + 0.2);
      ctx.lineTo(side * 0.3, b.shoulderY - 0.36);
      ctx.closePath();
      outline(ctx, "#ffffff", "#8d97b5");
    }
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(-0.4, b.shoulderY - 0.1);
    ctx.lineTo(0.05, b.waistY - 0.9);
    ctx.lineTo(0.42, b.shoulderY - 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(-0.25, b.waistY - 0.95, 0.6, 0.78);
    outline(ctx, "#ffffff", look.trim);
  } else if (look.outfit === "uniform") {
    drawLegs(ctx, look, sk, look.cloth, "#2b2b3c");
    torsoPath(ctx, sk, b.shoulderY - 0.42);
    outline(ctx, vGrad(ctx, b.shoulderY, b.hipY, [[0, look.cloth], [1, look.clothShade]]), "#8a8fae");
    ctx.save();
    torsoPath(ctx, sk, b.shoulderY - 0.42);
    ctx.clip();
    // sash
    ctx.beginPath();
    ctx.moveTo(-b.shoulderW - 0.2, b.shoulderY + 0.1);
    ctx.lineTo(-b.shoulderW + 0.55, b.shoulderY - 0.2);
    ctx.lineTo(b.waistW + 0.2, b.waistY - 0.1);
    ctx.lineTo(b.waistW - 0.5, b.waistY + 0.4);
    ctx.closePath();
    ctx.fillStyle = "#2f5fd0";
    ctx.fill();
    ctx.fillStyle = look.trim;
    ctx.fillRect(-2, b.waistY, 4, 0.26);
    ctx.restore();
    ctx.fillStyle = look.trim;
    for (let i = 0; i < 4; i += 1) {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 0.3, b.shoulderY + 0.7 + i * 0.55, 0.085, 0, TAU);
        ctx.fill();
      }
    }
    // high collar and epaulettes
    ctx.beginPath();
    ctx.rect(-0.36, b.shoulderY - 0.62, 0.72, 0.5);
    outline(ctx, look.cloth, look.trim);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * (b.shoulderW - 0.12), b.shoulderY + 0.12, 0.4, 0.16, side * 0.25, 0, TAU);
      outline(ctx, look.trim, "#8c661a");
      ctx.strokeStyle = look.trim;
      ctx.lineWidth = 0.05;
      for (let i = 0; i < 5; i += 1) {
        const x = side * (b.shoulderW - 0.42 + i * 0.15);
        ctx.beginPath();
        ctx.moveTo(x, b.shoulderY + 0.3);
        ctx.lineTo(x + side * 0.03, b.shoulderY + 0.5);
        ctx.stroke();
      }
    }
  } else if (look.outfit === "coat") {
    drawLegs(ctx, look, sk, look.cloth, "#0a0911");
    torsoPath(ctx, sk, b.shoulderY - 0.42);
    outline(ctx, vGrad(ctx, b.shoulderY, b.hipY, [[0, look.cloth], [1, look.clothShade]]), "#05040a");
    ctx.save();
    torsoPath(ctx, sk, b.shoulderY - 0.42);
    ctx.clip();
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(0.12, b.shoulderY - 0.3);
    ctx.lineTo(0.12, b.hipY);
    ctx.stroke();
    ctx.fillStyle = "#6f1226";
    ctx.fillRect(-2, b.waistY - 0.1, 4, 0.3);
    ctx.restore();
    ctx.fillStyle = look.trim;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(-0.2, b.shoulderY + 0.9 + i * 0.6, 0.08, 0, TAU);
      ctx.fill();
      ctx.fillRect(-0.2, b.shoulderY + 0.88 + i * 0.6, 0.5, 0.04);
    }
    ctx.beginPath();
    ctx.rect(-0.38, b.shoulderY - 0.66, 0.76, 0.52);
    outline(ctx, look.cloth, look.trim);
  } else {
    drawLegs(ctx, look, sk, look.clothShade, "#2b2b3c");
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    outline(ctx, look.cloth, line);
  }
};

const drawFur = (ctx: Ctx2D, sk: Skeleton) => {
  const b = sk.build;
  const tufts: [number, number, number][] = [];
  for (let i = 0; i <= 10; i += 1) {
    const k = i / 10;
    const x = (k - 0.5) * (b.shoulderW * 2 + 0.5);
    const y = b.shoulderY + 0.15 - Math.sin(k * Math.PI) * 0.1 + Math.abs(k - 0.5) * 0.5;
    tufts.push([x, y, 0.27 + hash(`fur${i}`) * 0.1]);
  }
  for (const pass of [0, 1]) {
    for (const [x, y, r] of tufts) {
      if (Math.abs(x) < 0.34) {
        continue;
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      if (pass === 0) {
        ctx.strokeStyle = "#3a3d52";
        ctx.lineWidth = LINE * 2;
        ctx.stroke();
      } else {
        const g = ctx.createRadialGradient(x - 0.1, y - 0.14, 0.02, x, y, r);
        g.addColorStop(0, "#f4f6ff");
        g.addColorStop(1, "#a9b0c8");
        ctx.fillStyle = g;
        ctx.fill();
      }
    }
  }
};

const drawCape = (ctx: Ctx2D, sk: Skeleton, sway: number) => {
  const b = sk.build;
  ctx.beginPath();
  ctx.moveTo(-b.shoulderW - 0.3, b.shoulderY);
  ctx.bezierCurveTo(-b.shoulderW - 1.3 + sway, 5, -2.6 + sway * 2, 9, -2.3 + sway * 2, b.floorY - 0.6);
  ctx.lineTo(2.3 + sway * 2, b.floorY - 0.6);
  ctx.bezierCurveTo(2.6 + sway * 2, 9, b.shoulderW + 1.3 + sway, 5, b.shoulderW + 0.3, b.shoulderY);
  ctx.closePath();
  outline(ctx, vGrad(ctx, b.shoulderY, b.floorY, [[0, "#3a0d1c"], [1, "#16060d"]]), "#05040a");
};

// ---------------------------------------------------------------- accessories

const drawAccessories = (ctx: Ctx2D, look: Look, turn: number, sk: Skeleton) => {
  if (look.extras.includes("crown")) {
    ctx.save();
    ctx.translate(0.34 + turn * 0.1, -1.3);
    ctx.rotate(0.22);
    ctx.beginPath();
    ctx.moveTo(-0.36, 0.12);
    ctx.lineTo(-0.4, -0.3);
    ctx.lineTo(-0.2, -0.08);
    ctx.lineTo(0, -0.42);
    ctx.lineTo(0.2, -0.08);
    ctx.lineTo(0.4, -0.3);
    ctx.lineTo(0.36, 0.12);
    ctx.closePath();
    outline(ctx, vGrad(ctx, -0.42, 0.12, [[0, "#fff3b0"], [1, "#e0a92e"]]), "#8c661a");
    ctx.fillStyle = "#e0263c";
    ctx.beginPath();
    ctx.arc(0, -0.05, 0.07, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (look.extras.includes("tiara")) {
    ctx.beginPath();
    ctx.moveTo(-0.5, -0.86);
    ctx.quadraticCurveTo(-0.25, -1.0, -0.14, -1.02);
    ctx.lineTo(0, -1.3);
    ctx.lineTo(0.14, -1.02);
    ctx.quadraticCurveTo(0.25, -1.0, 0.5, -0.86);
    ctx.quadraticCurveTo(0, -1.04, -0.5, -0.86);
    ctx.closePath();
    outline(ctx, look.trim, "#8c661a");
    ctx.fillStyle = look.eye;
    ctx.beginPath();
    ctx.arc(0, -1.07, 0.07, 0, TAU);
    ctx.fill();
  }
  if (look.extras.includes("bow")) {
    ctx.save();
    ctx.translate(-0.78, -1.02);
    ctx.rotate(-0.5);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 0.3, -0.5, side * 0.85, -0.36, side * 0.7, 0.02);
      ctx.bezierCurveTo(side * 0.85, 0.3, side * 0.3, 0.3, 0, 0);
      outline(ctx, look.trim, look.hairLine);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 0.14, 0, TAU);
    outline(ctx, look.trim, look.hairLine);
    ctx.restore();
  }
  if (look.extras.includes("choker")) {
    ctx.fillStyle = "#1c0a14";
    ctx.fillRect(-0.28, 1.22, 0.56, 0.16);
    ctx.beginPath();
    ctx.moveTo(0, 1.24);
    ctx.lineTo(0.1, 1.38);
    ctx.lineTo(0, 1.56);
    ctx.lineTo(-0.1, 1.38);
    ctx.closePath();
    outline(ctx, look.eye, look.trim);
  }
  if (look.extras.includes("fur")) {
    drawFur(ctx, sk);
  }
};

// ---------------------------------------------------------------- entry

/**
 * Draw one character. The context must already carry the camera transform;
 * this adds the figure's own position and head-radius scale.
 */
export const drawCharacter = (
  ctx: Ctx2D,
  place: Placement,
  look: Look,
  state: CharState
) => {
  const sk = skeleton(place, look.male ? MALE : FEMALE);
  const turn = place.turn;
  const sway = noise(state.time * 0.7, hash(state.seed) * 100) * 0.07;
  const breathe = Math.sin(state.time * 1.9 + hash(state.seed) * 6) * 0.012;
  const pointing = place.subject.pose === "point";
  const lead = sk.leadSide === 1 ? sk.right : sk.left;
  const arms = [sk.left, sk.right];

  ctx.save();
  ctx.translate(place.x, place.y + sk.drop * place.u);
  ctx.rotate(sk.lean);
  ctx.scale(place.u, place.u);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (look.extras.includes("fur")) {
    drawCape(ctx, sk, sway);
  }
  drawBackHair(ctx, look, sway, turn);
  ctx.save();
  ctx.translate(0, breathe * 4);
  for (const arm of arms) {
    if (!arm.raised) {
      drawArm(ctx, look, arm, sk, pointing && arm === lead);
    }
  }
  drawOutfit(ctx, look, sk, sway);
  ctx.restore();

  if (look.sides === "drills") {
    drawDrill(ctx, look, -1.2, -1, sway);
    drawDrill(ctx, look, 1.2, 1, sway);
  }
  drawFace(ctx, look, turn, state);
  if (look.sides === "locks") {
    drawSideLocks(ctx, look, sway);
  }
  drawBangs(ctx, look, sway, turn);
  drawAccessories(ctx, look, turn, sk);
  drawEmotes(ctx, state.spec, turn, state.time);
  for (const arm of arms) {
    if (arm.raised) {
      drawArm(ctx, look, arm, sk, false);
    }
  }
  ctx.restore();
};
