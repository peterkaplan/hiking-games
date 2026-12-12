/**
 * Object inserts: one thing filling a panel, lying on a surface that says
 * where we are (`object=phone:ring on=zebra view=low time=night`). The
 * surface is printed as the set is (its tones go through the plate pass), the
 * object on a layer of its own as a figure is, and the words on the object are
 * lettered last, crisp, never smaller than MIN_TEXT page pixels, which is what
 * reads at a 540 px wide page.
 */
import { BOW, type BowState, bowShadow, drawBow, drawBowMend } from "../render/bow";
import { BALL, BALL_HEIGHT, BALL_MID, CRACK_AT, type CrystalState, drawCrystal, drawCrystalMend, drawLooseBand, looseBandShadow } from "../render/crystal";
import { drawFingers, drawGrip, drawLettingGo, drawPalm, drawThumb, drawWornPatch, type GripFrame, type GripState, gripShadow, PATCH, SKIN } from "../render/grip";
import { type Mood, toneSheet, treatFigure, treatPlate } from "../render/style";
import { drawSword, drawSwordMend, GRAM, GRAM_LENGTH, type SwordState, swordShadow } from "../render/sword";
import { repairBurst, repairGlints } from "./magic";
import type { ObjectShot, Surface } from "./types";

type Ctx2D = CanvasRenderingContext2D;

/** The smallest text that reads on a page shown 540 px wide (9 px there), in page pixels. */
export const MIN_TEXT = 20;
/** A page 1200 px wide shown at 540. */
export const PHONE_SCALE = 540 / 1200;

const SANS = '"Nunito", system-ui, sans-serif';
const INK = "#111111";
const PAPER = "#ffffff";

type Time = "night" | "day" | "dawn";
/** `screen`: drawn for the video's cel finish (render/spell.ts asks for it), where a few things are drawn for a phone. */
type Look = { obj: ObjectShot; on: Surface; time: Time; rows: string[]; w: number; h: number; seed: number; mend: boolean; screen: boolean };

/**
 * Chapter 2's things ("My Skill Is Only [Repair]?!"): the guild's crystal ball, the band that springs off it, the
 * cord off the bow, Elowen's bow broken and whole, and its grip seen close. In the guild they lie on its counter
 * (`bar`) unless the writer says otherwise, and they are lit as by day unless the shot is `dark` or says `time=`.
 */
const CH02_KINDS = new Set(["crystal", "band", "cord", "longbow-broken", "longbow", "bow-grip"]);
/** Things that stand up off the surface, seen from the side over a low view of it. */
const STANDING = new Set(["crystal"]);
/** Things as long as a sword, laid along the panel's diagonal as the sword is. */
const LONG = new Set(["longbow-broken", "longbow"]);
/** Things the [Repair] can strike, besides the sword: the flash centres on the crack or the break. */
const MENDS = new Set(["crystal", "longbow-broken", "longbow"]);
/** How far each is turned on the surface, when not along the diagonal. */
const TURN: Record<string, number> = { crystal: 0, band: 0.1, cord: 0.25, "bow-grip": -0.05 };

const rand = (seed: number) => {
  let s = seed % 2_147_483_647 || 1;
  return () => {
    s = (s * 16_807) % 2_147_483_647;
    return (s - 1) / 2_147_483_646;
  };
};

const hash = (text: string) => {
  let h = 7;
  for (const ch of text) {
    h = (h * 31 + (ch.codePointAt(0) ?? 0)) % 1_000_003;
  }
  return h;
};

/** Where the set's name says we are, when the writer did not say what the object lies on. */
export const surfaceOf = (location: string, kind: string): Surface => {
  if (kind === "bow-grip") {
    // a grip seen this close is in someone's hands
    return "hands";
  }
  if (CH02_KINDS.has(kind) && location.startsWith("guild")) {
    return "bar";
  }
  if (location.startsWith("crossing")) {
    return "zebra";
  }
  if (location.startsWith("konbini") && !location.includes("out")) {
    return "counter";
  }
  if (location.includes("alley")) {
    return "junk";
  }
  if (kind.startsWith("sword")) {
    return "ground";
  }
  if (location.includes("room") || location.includes("flat") || location.includes("home")) {
    return kind === "phone" ? "bed" : "table";
  }
  return "road";
};

const moodOf = (time: Time): Mood => (time === "night" ? "night" : "day");

// ---------------------------------------------------------------- surfaces

const SURFACE_TONE: Record<Surface, string> = {
  road: "#7a7a7a",
  zebra: "#454545",
  counter: "#d8d4cc",
  table: "#a98c6a",
  floor: "#c9c1b2",
  bed: "#eeeeee",
  junk: "#4a4a4a",
  ground: "#b0aa9e",
  bar: "#a88a64",
  hands: "#8c8c8c",
};

/** The ground plane, in page px: straight down, or low with a horizon a third of the way down. */
const plane = (ctx: Ctx2D, look: Look, low: boolean) => {
  const { w, h, on } = look;
  const r = rand(look.seed);
  const top = low ? h * 0.3 : 0;
  ctx.fillStyle = SURFACE_TONE[on];
  ctx.fillRect(0, top, w, h - top);
  // in a low view, stripes and boards run toward a point on the horizon
  const vx = w * 0.62;
  const vy = top - h * 0.5;
  const toFloor = (x: number, y: number) => {
    if (!low) {
      return { x, y };
    }
    const d = (y - vy) / (h - vy);
    return { x: vx + (x - vx) * d, y: top + (y - top) };
  };
  const quad = (pts: [number, number][]) => {
    ctx.beginPath();
    for (const [i, [x, y]] of pts.entries()) {
      const p = toFloor(x, y);
      if (i === 0) {
        ctx.moveTo(p.x, p.y);
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.closePath();
    ctx.fill();
  };
  if (on === "road" || on === "zebra") {
    // grit
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    for (let i = 0; i < (w * h) / 900; i += 1) {
      ctx.fillRect(r() * w, top + r() * (h - top), 2 + r() * 2, 2 + r() * 2);
    }
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    for (let i = 0; i < (w * h) / 1400; i += 1) {
      ctx.fillRect(r() * w, top + r() * (h - top), 2, 2);
    }
  }
  if (on === "zebra") {
    // the crossing's broad white bars, worn at their edges, running across the road
    const bar = Math.max(w, h) * 0.17;
    ctx.fillStyle = "#f4f4f4";
    for (let x = -bar * 0.4; x < w + bar; x += bar * 1.9) {
      quad([
        [x, top - (low ? 0 : 0)],
        [x + bar, top],
        [x + bar * (low ? 1 : 1.12), h],
        [x + bar * (low ? 0 : 0.12), h],
      ]);
    }
    ctx.fillStyle = SURFACE_TONE.zebra;
    for (let i = 0; i < (w * h) / 700; i += 1) {
      ctx.fillRect(r() * w, top + r() * (h - top), 3, 3);
    }
  } else if (on === "road") {
    // a cracked seam and a stop line's edge
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    let x = w * 0.1;
    let y = top + (h - top) * 0.85;
    ctx.moveTo(x, y);
    for (let i = 0; i < 8; i += 1) {
      x += w * 0.12;
      y += (r() - 0.55) * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#eeeeee";
    quad([
      [0, top + (h - top) * 0.06],
      [w, top + (h - top) * 0.02],
      [w, top + (h - top) * 0.1],
      [0, top + (h - top) * 0.14],
    ]);
  } else if (on === "table" || on === "floor") {
    // boards (a table) or tiles (a floor)
    ctx.strokeStyle = on === "table" ? "rgba(60,30,10,0.55)" : "rgba(0,0,0,0.35)";
    ctx.lineWidth = 2.5;
    const step = on === "table" ? Math.max(w, h) * 0.16 : Math.max(w, h) * 0.2;
    for (let x = -w; x < w * 2; x += step) {
      const a = toFloor(x, top);
      const b = toFloor(x, h);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    if (on === "floor") {
      for (let y = top; y < h; y += step * (low ? 0.5 : 1)) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    } else {
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 40; i += 1) {
        const x = r() * w * 1.4 - w * 0.2;
        const a = toFloor(x, top + r() * h * 0.3);
        const b = toFloor(x + (r() - 0.5) * 12, h);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  } else if (on === "bed") {
    // a sheet in soft folds
    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i += 1) {
      const y = top + (h - top) * r();
      ctx.beginPath();
      ctx.moveTo(-10, y);
      ctx.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 80, w * 0.6, y + (r() - 0.5) * 80, w + 10, y + (r() - 0.5) * 60);
      ctx.stroke();
    }
  } else if (on === "counter") {
    counter(ctx, look, low, top);
  } else if (on === "junk" || on === "ground") {
    cobbles(ctx, look, top);
    if (on === "junk") {
      junk(ctx, look, top);
    }
  } else if (on === "bar") {
    bar(ctx, look, low, top);
  } else if (on === "hands") {
    backdrop(ctx, look);
  }
  if (low && on !== "hands") {
    horizon(ctx, look, top);
  }
  if (low && on === "bar") {
    guildWall(ctx, look, top);
  }
};

/** The guild's counter (`bar`): broad old boards running along it, dark seams, grain, a knot, its thick front edge at the foot. */
const bar = (ctx: Ctx2D, look: Look, low: boolean, top: number) => {
  const { w, h } = look;
  const r = rand(look.seed + 17);
  // the seams between the boards, closer together toward the horizon in a low view
  ctx.strokeStyle = "rgba(50,28,10,0.7)";
  ctx.lineWidth = 3;
  const boards = 5;
  for (let i = 1; i <= boards; i += 1) {
    const t = i / (boards + 1);
    const y = low ? top + (h - top) * t ** 1.5 : h * t;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + (r() - 0.5) * 4);
    ctx.stroke();
  }
  // the grain along the boards
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = "rgba(70,40,14,0.4)";
  for (let i = 0; i < 46; i += 1) {
    const y = top + r() * (h - top);
    const x0 = r() * w - w * 0.2;
    const len = w * (0.2 + r() * 0.5);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.bezierCurveTo(x0 + len * 0.3, y + (r() - 0.5) * 6, x0 + len * 0.7, y + (r() - 0.5) * 6, x0 + len, y + (r() - 0.5) * 4);
    ctx.stroke();
  }
  // a knot, the grain swirling round it
  const kx = w * (0.08 + r() * 0.2);
  const ky = top + (h - top) * (0.55 + r() * 0.3);
  ctx.strokeStyle = "rgba(60,30,10,0.55)";
  for (const s of [1, 1.8, 2.6]) {
    ctx.beginPath();
    ctx.ellipse(kx, ky, 7 * s, 3.2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // the counter's front edge: a thick rounded board along the foot, lit along its top
  const edge = h * 0.07;
  ctx.fillStyle = "#6a4a2c";
  ctx.fillRect(0, h - edge, w, edge);
  ctx.fillStyle = "rgba(255,240,210,0.6)";
  ctx.fillRect(0, h - edge, w, edge * 0.2);
};

/** Behind the guild's counter in a low view: the timber of its back wall, a shelf of tankards and bottles, soft. */
const guildWall = (ctx: Ctx2D, look: Look, top: number) => {
  const { w } = look;
  const r = rand(look.seed + 29);
  ctx.fillStyle = "#8a7258";
  ctx.fillRect(0, 0, w, top);
  ctx.strokeStyle = "rgba(40,24,10,0.45)";
  ctx.lineWidth = 2;
  for (let x = r() * 40; x < w; x += 46 + r() * 20) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, top);
    ctx.stroke();
  }
  const sy = top * 0.55;
  ctx.fillStyle = "#4e3a28";
  ctx.fillRect(0, sy, w, top * 0.06);
  ctx.fillStyle = "#5e4a38";
  let x = 10 + r() * 30;
  while (x < w) {
    if (r() < 0.5) {
      // a bottle
      const bw = top * 0.07;
      const bh = top * (0.22 + r() * 0.08);
      ctx.fillRect(x, sy - bh, bw, bh);
      ctx.fillRect(x + bw * 0.32, sy - bh * 1.35, bw * 0.36, bh * 0.4);
      x += bw;
    } else {
      // a tankard
      const bw = top * 0.12;
      const bh = top * 0.16;
      ctx.fillRect(x, sy - bh, bw, bh);
      x += bw;
    }
    x += 18 + r() * 60;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, top);
  ctx.lineTo(w, top);
  ctx.stroke();
};

/** Nothing under a thing held in the hands (`hands`): a soft dim ground, lighter round the thing. */
const backdrop = (ctx: Ctx2D, look: Look) => {
  const { w, h } = look;
  const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, "#c4c4c4");
  g.addColorStop(1, "#5e5e5e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};

/** The shop counter: laminate, its rounded front edge at the foot of the panel, the till at the back. */
const counter = (ctx: Ctx2D, look: Look, low: boolean, top: number) => {
  const { w, h } = look;
  // the counter's front edge: a dark band along the foot
  const edge = h * 0.1;
  ctx.fillStyle = "#5a5650";
  ctx.fillRect(0, h - edge, w, edge);
  ctx.fillStyle = "#f6f4ef";
  ctx.fillRect(0, h - edge, w, edge * 0.18);
  // the till, its corner in the top right (straight down) or standing at the back (low)
  const tw = w * 0.42;
  const th = low ? h * 0.36 : h * 0.3;
  const tx = w - tw * 0.85;
  const ty = low ? top - th * 0.55 : -th * 0.2;
  ctx.fillStyle = "#3a3a3a";
  ctx.fillRect(tx, ty, tw, th);
  ctx.fillStyle = "#cfd6d0";
  ctx.fillRect(tx + tw * 0.08, ty + th * 0.12, tw * 0.5, th * 0.26);
  ctx.fillStyle = "#777777";
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      ctx.fillRect(tx + tw * (0.1 + j * 0.15), ty + th * (0.46 + i * 0.12), tw * 0.11, th * 0.08);
    }
  }
  // a receipt curling out of it, and the coin tray
  ctx.fillStyle = PAPER;
  ctx.fillRect(tx + tw * 0.68, ty + th * 0.2, tw * 0.2, th * 0.95);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(tx + tw * 0.68, ty + th * 0.2, tw * 0.2, th * 0.95);
  ctx.fillStyle = "#9a9a9a";
  ctx.beginPath();
  ctx.ellipse(w * 0.14, low ? top + (h - top) * 0.25 : h * 0.16, w * 0.1, h * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
};

/** Wet cobbles (`junk`) or worn stone (`ground`): rounded setts in rows, dark seams, puddles that catch the light. */
const cobbles = (ctx: Ctx2D, look: Look, top: number) => {
  const { w, h } = look;
  const r = rand(look.seed + 11);
  const size = Math.max(w, h) * 0.06;
  ctx.lineWidth = 2;
  for (let y = top; y < h + size; y += size * 0.8) {
    const shift = (Math.round((y - top) / (size * 0.8)) % 2) * size * 0.5;
    for (let x = -size + shift; x < w + size; x += size) {
      ctx.beginPath();
      ctx.ellipse(x + (r() - 0.5) * size * 0.12, y, size * 0.44, size * 0.34, (r() - 0.5) * 0.3, 0, Math.PI * 2);
      const dark = r() < 0.5;
      if (look.on === "junk") {
        ctx.fillStyle = dark ? "#3e3e3e" : "#444444";
      } else {
        ctx.fillStyle = dark ? "#c4beb2" : "#ccc6ba";
      }
      ctx.fill();
      ctx.strokeStyle = look.on === "junk" ? "rgba(0,0,0,0.6)" : "rgba(0,0,0,0.3)";
      ctx.stroke();
      // a wet glint on its top edge
      ctx.beginPath();
      ctx.ellipse(x - size * 0.08, y - size * 0.14, size * 0.2, size * 0.06, -0.2, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.fill();
    }
  }
  if (look.on === "junk") {
    // puddles with rain rings in them
    for (let i = 0; i < 4; i += 1) {
      const px = r() * w;
      const py = top + r() * (h - top);
      const pr = Math.max(w, h) * (0.06 + r() * 0.08);
      ctx.beginPath();
      ctx.ellipse(px, py, pr, pr * 0.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#808080";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 1.5;
      for (let j = 0; j < 3; j += 1) {
        ctx.beginPath();
        ctx.ellipse(px + (r() - 0.5) * pr, py + (r() - 0.5) * pr * 0.4, pr * 0.18, pr * 0.07, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
};

/** Is a point on the panel's diagonal, where the sword lies? Junk keeps off it so the sword reads. */
const onDiagonal = (look: Look, x: number, y: number, pad: number) => {
  const { w, h } = look;
  const d = Math.hypot(w, h);
  // the line from the bottom left to the top right, through the middle
  return Math.abs((x - w / 2) * (h / d) + (y - h / 2) * (w / d)) < pad;
};

const crate = (ctx: Ctx2D, s: number) => {
  // a split crate: boards, one broken off short
  ctx.fillStyle = "#a09078";
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.lineWidth = 2;
  for (let b = 1; b < 4; b += 1) {
    ctx.beginPath();
    ctx.moveTo(-s / 2, -s / 2 + (b * s) / 4);
    ctx.lineTo(s / 2, -s / 2 + (b * s) / 4);
    ctx.stroke();
  }
  ctx.fillStyle = "#2a2622";
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s / 2);
  ctx.lineTo(s * 0.35, -s / 2);
  ctx.lineTo(s * 0.2, -s * 0.2);
  ctx.lineTo(s * 0.05, -s * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};

const shield = (ctx: Ctx2D, s: number) => {
  // a dented round shield, its boss and rim
  ctx.fillStyle = "#8e8e8e";
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#9a9a9a";
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.1, -s * 0.4);
  ctx.lineTo(s * 0.2, -s * 0.2);
  ctx.lineTo(s * 0.12, -s * 0.05);
  ctx.stroke();
};

/** A snapped spear shaft (`wood`) or a rusted broken blade with no hilt. */
const shard = (ctx: Ctx2D, s: number, wood: boolean) => {
  ctx.fillStyle = wood ? "#a88e6c" : "#aaa6a0";
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.06);
  ctx.lineTo(s * 0.5, -s * 0.06);
  ctx.lineTo(s * 0.6, -s * 0.13);
  ctx.lineTo(s * 0.56, 0);
  ctx.lineTo(s * 0.68, s * 0.06);
  ctx.lineTo(-s, s * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!wood) {
    ctx.fillStyle = "#4a3a2e";
    ctx.fillRect(-s * 0.3, -s * 0.03, s * 0.14, s * 0.07);
  }
};

/** A heap of junk round the edges of the panel, kept off the sword's diagonal: split crates, spear shafts, a shield, broken blades. */
const junk = (ctx: Ctx2D, look: Look, top: number) => {
  const { w, h } = look;
  const r = rand(look.seed + 29);
  const m = Math.min(w, h);
  const spots: { x: number; y: number }[] = [];
  for (let i = 0; i < 80 && spots.length < 14; i += 1) {
    const x = r() * w;
    const y = top + r() * (h - top);
    if (!onDiagonal(look, x, y, m * 0.24) && spots.every((p) => Math.hypot(p.x - x, p.y - y) > m * 0.15)) {
      spots.push({ x, y });
    }
  }
  ctx.lineJoin = "miter";
  for (const [i, p] of spots.entries()) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((r() - 0.5) * 1.6);
    const s = m * (0.16 + r() * 0.12);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    const kind = i % 4;
    if (kind === 0) {
      crate(ctx, s);
    } else if (kind === 2) {
      shield(ctx, s);
    } else {
      shard(ctx, s, kind === 1);
    }
    ctx.restore();
  }
};

/** Rain over the whole panel: long slanting streaks, white in an ink hairline. */
const rain = (ctx: Ctx2D, look: Look) => {
  const { w, h } = look;
  const r = rand(look.seed + 41);
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < (w * h) / 5000; i += 1) {
    const x = r() * w * 1.2;
    const y = r() * h;
    const len = 30 + r() * 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.25, y + len);
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
};

/** Above the horizon of a low view: the street at night, the sky at dawn, a wall indoors. */
const horizon = (ctx: Ctx2D, look: Look, top: number) => {
  const { w, on, time } = look;
  const r = rand(look.seed + 3);
  const outdoor = on === "road" || on === "zebra" || on === "junk" || on === "ground";
  const g = ctx.createLinearGradient(0, 0, 0, top);
  if (time === "night") {
    g.addColorStop(0, "#151515");
    g.addColorStop(1, outdoor ? "#3a3a3a" : "#4a4a4a");
  } else if (time === "dawn") {
    g.addColorStop(0, "#8a8a8a");
    g.addColorStop(1, "#f2f2f2");
  } else {
    g.addColorStop(0, outdoor ? "#d8d8d8" : "#cccccc");
    g.addColorStop(1, "#f4f4f4");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, top);
  if (outdoor) {
    // the far side of the street: buildings low against the sky, out of focus
    ctx.fillStyle = time === "night" ? "#0c0c0c" : "#5c5c5c";
    let x = 0;
    while (x < w) {
      const bw = 40 + r() * 90;
      const bh = top * (0.25 + r() * 0.5);
      ctx.fillRect(x, top - bh, bw, bh);
      x += bw + 4;
    }
    if (time === "night") {
      // street lamps and windows as soft discs
      for (let i = 0; i < 9; i += 1) {
        const cx = r() * w;
        const cy = top * (0.4 + r() * 0.5);
        const rad = 6 + r() * 16;
        const lg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad * 2);
        lg.addColorStop(0, "rgba(255,255,255,0.9)");
        lg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = lg;
        ctx.fillRect(cx - rad * 2, cy - rad * 2, rad * 4, rad * 4);
      }
    }
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, top);
  ctx.lineTo(w, top);
  ctx.stroke();
};

/** The time of day over the surface: night sinks it and lets the screen light a pool; dawn slants warm light in from one side. */
const lightOver = (ctx: Ctx2D, look: Look, glow: { x: number; y: number; r: number } | null) => {
  const { w, h, time } = look;
  if (time === "night") {
    ctx.fillStyle = "rgba(0,0,10,0.45)";
    ctx.fillRect(0, 0, w, h);
  } else if (time === "dawn") {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "rgba(255,255,255,0.35)");
    g.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (glow) {
    const g = ctx.createRadialGradient(glow.x, glow.y, glow.r * 0.3, glow.x, glow.y, glow.r * 1.6);
    g.addColorStop(0, `rgba(255,255,255,${time === "night" ? 0.42 : 0.2})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
};

// ---------------------------------------------------------------- lettering

/** Break words to a width at a size; the size steps down to MIN_TEXT before lines are dropped. */
const fit = (ctx: Ctx2D, rows: string[], width: number, height: number, size: number, weight = 700) => {
  let s = size;
  for (;;) {
    ctx.font = `${weight} ${s}px ${SANS}`;
    const lines: string[] = [];
    for (const row of rows) {
      let line = "";
      for (const word of row.split(" ")) {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > width && line) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      }
      lines.push(line);
    }
    if (lines.length * s * 1.25 <= height || s <= MIN_TEXT) {
      return { size: s, lines: lines.slice(0, Math.max(1, Math.floor(height / (s * 1.25)))), cut: lines.length * s * 1.25 > height };
    }
    s = Math.max(MIN_TEXT, s * 0.9);
  }
};

const roundRect = (ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

// ---------------------------------------------------------------- objects

/** Each object drawn centred on the origin, about `u` page px long, straight down; text is lettered by `words` after the tone pass. */
type Drawn = { words?: (ctx: Ctx2D) => void; glow?: number; extent: { w: number; h: number }; note?: string };

const shadowOf = (ctx: Ctx2D, look: Look, draw: () => void) => {
  const d = look.time === "dawn" ? 26 : 12;
  ctx.save();
  ctx.translate(d, d * (look.time === "dawn" ? 0.5 : 1));
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.strokeStyle = "rgba(0,0,0,0)";
  draw();
  ctx.restore();
};

const phone = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const st = look.obj.states;
  const pw = u * 0.5;
  const ph = u;
  const body = () => {
    roundRect(ctx, -pw / 2, -ph / 2, pw, ph, pw * 0.12);
    ctx.fill();
  };
  shadowOf(ctx, look, body);
  ctx.fillStyle = "#1a1a1a";
  body();
  const sw = pw * 0.9;
  const sh = ph * 0.9;
  const off = st.includes("off");
  const ring = st.includes("ring");
  ctx.fillStyle = off ? "#050505" : ring ? "#2b2b2b" : "#f7f7f7";
  roundRect(ctx, -sw / 2, -sh / 2, sw, sh, pw * 0.08);
  ctx.fill();
  if (off) {
    // a dead screen: the sky in it as a streak
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.moveTo(-sw / 2, sh * 0.1);
    ctx.lineTo(sw / 2, -sh * 0.3);
    ctx.lineTo(sw / 2, -sh * 0.15);
    ctx.lineTo(-sw / 2, sh * 0.25);
    ctx.fill();
  }
  const rows = look.rows.length > 0 ? look.rows : ring ? ["From: Home"] : [];
  const fromRow = rows.find((x) => x.toLowerCase().startsWith("from:"));
  const who = fromRow ? fromRow.slice(5).trim() : "";
  const said = rows.filter((x) => x !== fromRow);
  const words = (c: Ctx2D) => {
    if (off) {
      return;
    }
    c.textAlign = "center";
    c.textBaseline = "top";
    if (ring) {
      c.fillStyle = "#ffffff";
      c.font = `600 ${MIN_TEXT}px ${SANS}`;
      c.fillText("incoming call", 0, -sh * 0.42);
      const name = fit(c, [who || "Unknown"], sw * 0.86, sh * 0.2, Math.max(MIN_TEXT * 1.6, sw * 0.17), 800);
      c.font = `800 ${name.size}px ${SANS}`;
      for (const [i, line] of name.lines.entries()) {
        c.fillText(line, 0, -sh * 0.34 + i * name.size * 1.15);
      }
      if (said.length > 0) {
        // the message on the lock screen, in a white card
        const card = fit(c, said, sw * 0.78, sh * 0.3, Math.max(MIN_TEXT, sw * 0.1));
        const chh = card.lines.length * card.size * 1.25 + 20;
        c.fillStyle = "#ffffff";
        roundRect(c, -sw * 0.44, -sh * 0.06, sw * 0.88, chh, 12);
        c.fill();
        c.fillStyle = INK;
        c.font = `700 ${card.size}px ${SANS}`;
        for (const [i, line] of card.lines.entries()) {
          c.fillText(line, 0, -sh * 0.06 + 10 + i * card.size * 1.25);
        }
      }
      // answer and decline
      for (const [x, col] of [
        [-sw * 0.25, "#e8e8e8"],
        [sw * 0.25, "#8a8a8a"],
      ] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, sh * 0.36, sw * 0.11, 0, Math.PI * 2);
        c.fill();
      }
    } else {
      // a thread: who it is from in a bar, the messages in bubbles
      c.fillStyle = "#dddddd";
      c.fillRect(-sw / 2, -sh / 2 + pw * 0.04, sw, sh * 0.13);
      c.fillStyle = INK;
      const bar = fit(c, [who || "Messages"], sw * 0.9, sh * 0.1, Math.max(MIN_TEXT, sw * 0.1), 800);
      c.font = `800 ${bar.size}px ${SANS}`;
      c.fillText(bar.lines[0] ?? "", 0, -sh / 2 + sh * 0.035);
      let y = -sh / 2 + sh * 0.18;
      for (const row of said) {
        const b = fit(c, [row], sw * 0.7, sh * 0.5, Math.max(MIN_TEXT, sw * 0.095));
        const bh = b.lines.length * b.size * 1.25 + 16;
        c.fillStyle = "#e4e4e4";
        c.strokeStyle = INK;
        c.lineWidth = 2;
        roundRect(c, -sw * 0.44, y, sw * 0.8, bh, 14);
        c.fill();
        c.stroke();
        c.fillStyle = INK;
        c.textAlign = "left";
        c.font = `700 ${b.size}px ${SANS}`;
        for (const [i, line] of b.lines.entries()) {
          c.fillText(line, -sw * 0.4, y + 8 + i * b.size * 1.25);
        }
        y += bh + 12;
      }
    }
  };
  if (st.includes("cracked")) {
    const cracks = (c: Ctx2D) => {
      const r = rand(look.seed + 11);
      c.strokeStyle = "rgba(255,255,255,0.85)";
      c.lineWidth = 2;
      const ox = sw * 0.18;
      const oy = sh * 0.22;
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * Math.PI * 2 + r() * 0.4;
        c.beginPath();
        c.moveTo(ox, oy);
        let x = ox;
        let y = oy;
        for (let j = 0; j < 4; j += 1) {
          x += Math.cos(a + (r() - 0.5) * 0.6) * sw * 0.16;
          y += Math.sin(a + (r() - 0.5) * 0.6) * sw * 0.16;
          c.lineTo(Math.max(-sw / 2, Math.min(sw / 2, x)), Math.max(-sh / 2, Math.min(sh / 2, y)));
        }
        c.stroke();
      }
    };
    return { words: (c) => {
      words(c);
      cracks(c);
    }, glow: off ? 0 : u * 0.8, extent: { w: pw, h: ph } };
  }
  return { words, glow: off ? 0 : u * 0.8, extent: { w: pw, h: ph } };
};

const sheet = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const sw = u * 0.72;
  const sh = u;
  const photo = look.obj.states.includes("photo");
  const page = () => ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
  shadowOf(ctx, look, page);
  ctx.fillStyle = PAPER;
  page();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
  // the band its title is printed in
  ctx.fillStyle = "#2a2a2a";
  ctx.fillRect(-sw / 2, -sh / 2, sw, sh * 0.13);
  const pr = { x: sw * 0.12, y: -sh / 2 + sh * 0.17, w: sw * 0.3, h: sh * 0.26 };
  if (photo) {
    // a photo clipped on: a head and shoulders against a pale ground
    ctx.fillStyle = "#cfcfcf";
    ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
    ctx.fillStyle = "#4a4a4a";
    ctx.beginPath();
    ctx.ellipse(pr.x + pr.w / 2, pr.y + pr.h * 0.4, pr.w * 0.2, pr.h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(pr.x + pr.w / 2, pr.y + pr.h, pr.w * 0.42, pr.h * 0.32, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeRect(pr.x, pr.y, pr.w, pr.h);
  }
  const [title = "", ...rest] = look.rows;
  const words = (c: Ctx2D) => {
    c.textBaseline = "top";
    c.textAlign = "center";
    c.fillStyle = "#ffffff";
    const t = fit(c, [title], sw * 0.9, sh * 0.11, Math.max(MIN_TEXT * 1.2, sh * 0.06), 800);
    c.font = `800 ${t.size}px ${SANS}`;
    c.fillText(t.lines[0] ?? "", 0, -sh / 2 + (sh * 0.13 - t.size) / 2);
    c.textAlign = "left";
    c.fillStyle = INK;
    const left = -sw / 2 + sw * 0.07;
    const top = -sh / 2 + sh * 0.17;
    // rows beside the photo are narrower until they pass under it
    const body = fit(c, rest, (photo ? sw * 0.5 : sw * 0.86), sh * 0.8, Math.max(MIN_TEXT, sh * 0.042));
    c.font = `700 ${body.size}px ${SANS}`;
    for (const [i, line] of body.lines.entries()) {
      c.fillText(line, left, top + i * body.size * 1.35);
    }
  };
  return { words, extent: { w: sw, h: sh } };
};

const photoOf = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const framed = look.obj.kind === "frame";
  const fw = u * 0.82;
  const fh = u * 0.66;
  const edge = framed ? fw * 0.08 : fw * 0.05;
  const box = () => ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
  shadowOf(ctx, look, box);
  ctx.fillStyle = framed ? "#2a2a2a" : PAPER;
  box();
  const iw = fw - edge * 2;
  const ih = fh - edge * 2 - (framed ? 0 : MIN_TEXT * 1.7);
  const ix = -iw / 2;
  const iy = -fh / 2 + edge;
  const sky = ctx.createLinearGradient(0, iy, 0, iy + ih);
  sky.addColorStop(0, "#9a9a9a");
  sky.addColorStop(1, "#e6e6e6");
  ctx.fillStyle = sky;
  ctx.fillRect(ix, iy, iw, ih);
  // two people, a big one and a small one, as shapes against the sky
  ctx.fillStyle = "#3a3a3a";
  for (const [x, s] of [
    [-0.15, 1],
    [0.18, 0.62],
  ] as const) {
    const cx = ix + iw * (0.5 + x);
    const base = iy + ih;
    ctx.beginPath();
    ctx.ellipse(cx, base - ih * 0.62 * s, ih * 0.11 * s, ih * 0.12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, base, ih * 0.22 * s, ih * 0.46 * s, 0, Math.PI, 0);
    ctx.fill();
  }
  if (framed) {
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.moveTo(ix, iy + ih * 0.3);
    ctx.lineTo(ix + iw * 0.3, iy);
    ctx.lineTo(ix + iw * 0.4, iy);
    ctx.lineTo(ix, iy + ih * 0.42);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-fw / 2, -fh / 2, fw, fh);
  const words = (c: Ctx2D) => {
    if (look.rows.length === 0) {
      return;
    }
    // a caption written in the photo's white foot, or on a card tucked in the frame
    const cap = fit(c, [look.rows.join(" ")], iw * 0.9, framed ? ih * 0.2 : fh - ih - edge, Math.max(MIN_TEXT, fh * 0.07));
    c.textAlign = "center";
    c.textBaseline = "top";
    if (framed) {
      const ch = cap.lines.length * cap.size * 1.25 + 10;
      c.fillStyle = PAPER;
      c.fillRect(-iw * 0.4, iy + ih - ch - 8, iw * 0.8, ch);
    }
    c.fillStyle = INK;
    c.font = `700 ${cap.size}px ${SANS}`;
    for (const [i, line] of cap.lines.entries()) {
      const y = framed ? iy + ih - (cap.lines.length * cap.size * 1.25 + 10) - 3 + i * cap.size * 1.25 : iy + ih + edge * 0.4 + i * cap.size * 1.25;
      c.fillText(line, 0, y);
    }
  };
  return { words, extent: { w: fw, h: fh } };
};

/** A label on an object: a white sticker with the panel's words. */
const label = (look: Look, x: number, y: number, w: number, h: number) => (c: Ctx2D) => {
  if (look.rows.length === 0) {
    return;
  }
  const t = fit(c, look.rows, w * 0.9, h * 0.9, Math.max(MIN_TEXT, h * 0.4), 800);
  const lh = t.lines.length * t.size * 1.2 + 10;
  c.fillStyle = PAPER;
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.fillRect(x - w / 2, y - lh / 2, w, lh);
  c.strokeRect(x - w / 2, y - lh / 2, w, lh);
  c.fillStyle = INK;
  c.textAlign = "center";
  c.textBaseline = "top";
  c.font = `800 ${t.size}px ${SANS}`;
  for (const [i, line] of t.lines.entries()) {
    c.fillText(line, x, y - lh / 2 + 5 + i * t.size * 1.2);
  }
};

const onigiri = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const s = u * 0.7;
  const tri = () => {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.5);
    ctx.quadraticCurveTo(s * 0.62, s * 0.4, s * 0.45, s * 0.45);
    ctx.lineTo(-s * 0.45, s * 0.45);
    ctx.quadraticCurveTo(-s * 0.62, s * 0.4, 0, -s * 0.5);
    ctx.fill();
  };
  shadowOf(ctx, look, tri);
  ctx.fillStyle = "#f8f8f8";
  tri();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#1c1c1c";
  ctx.fillRect(-s * 0.2, s * 0.02, s * 0.4, s * 0.43);
  return { words: label(look, 0, -s * 0.05, s * 0.8, s * 0.3), extent: { w: s, h: s } };
};

const cup = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const can = look.obj.kind === "can";
  if (can) {
    // a can on its side: a cylinder, its label across it
    const cw = u * 0.9;
    const ch = u * 0.4;
    const body = () => {
      roundRect(ctx, -cw / 2, -ch / 2, cw, ch, ch * 0.2);
      ctx.fill();
    };
    shadowOf(ctx, look, body);
    const g = ctx.createLinearGradient(0, -ch / 2, 0, ch / 2);
    g.addColorStop(0, "#9a9a9a");
    g.addColorStop(0.35, "#f2f2f2");
    g.addColorStop(1, "#5a5a5a");
    ctx.fillStyle = g;
    body();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#cfcfcf";
    ctx.beginPath();
    ctx.ellipse(cw / 2 - ch * 0.08, 0, ch * 0.12, ch * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return { words: label(look, -cw * 0.06, 0, cw * 0.62, ch * 0.8), extent: { w: cw, h: ch } };
  }
  const r = u * 0.3;
  const disc = () => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  };
  shadowOf(ctx, look, disc);
  ctx.fillStyle = "#ffffff";
  disc();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#3a2a1a";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.3, r * 0.25, r * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();
  return { words: label(look, 0, r * 1.25, u * 0.7, r * 0.5), extent: { w: r * 2, h: r * 2.6 } };
};

const keys = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const ring = u * 0.16;
  const key = (a: number, len: number) => {
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, ring);
    ctx.beginPath();
    ctx.arc(0, len * 0.14, len * 0.14, 0, Math.PI * 2);
    ctx.rect(-len * 0.05, len * 0.2, len * 0.1, len * 0.75);
    ctx.rect(len * 0.05, len * 0.62, len * 0.08, len * 0.06);
    ctx.rect(len * 0.05, len * 0.78, len * 0.1, len * 0.06);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  const all = () => {
    key(0.4, u * 0.5);
    key(-0.3, u * 0.42);
    key(1.2, u * 0.36);
  };
  ctx.strokeStyle = "rgba(0,0,0,0)";
  shadowOf(ctx, look, all);
  ctx.fillStyle = "#c8c8c8";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  all();
  ctx.beginPath();
  ctx.arc(0, 0, ring, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.stroke();
  // the tag on the ring
  return { words: label(look, -u * 0.3, -u * 0.18, u * 0.42, u * 0.2), extent: { w: u * 0.9, h: u * 0.9 } };
};

const umbrella = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const len = u * 1.1;
  const furled = () => {
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.lineTo(len * 0.2, -u * 0.09);
    ctx.lineTo(len * 0.32, 0);
    ctx.lineTo(len * 0.2, u * 0.09);
    ctx.closePath();
    ctx.fill();
  };
  shadowOf(ctx, look, furled);
  ctx.fillStyle = "#2a2a2a";
  furled();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = "#777777";
  ctx.lineWidth = 2;
  for (const d of [-0.04, 0.03]) {
    ctx.beginPath();
    ctx.moveTo(-len * 0.4, 0);
    ctx.lineTo(len * 0.2, u * d);
    ctx.stroke();
  }
  // shaft and the crook of its handle
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(len * 0.32, 0);
  ctx.lineTo(len * 0.46, 0);
  ctx.arc(len * 0.46, u * 0.07, u * 0.07, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  return { words: label(look, 0, u * 0.22, u * 0.5, u * 0.16), extent: { w: len, h: u * 0.3 } };
};

const cap = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const r = u * 0.36;
  const whole = () => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.ellipse(0, r * 0.9, r * 0.9, r * 0.55, 0, 0, Math.PI);
    ctx.fill();
  };
  shadowOf(ctx, look, whole);
  // the brim, then the crown in six panels to a button
  ctx.fillStyle = "#3a3a3a";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.75, r * 0.95, r * 0.62, 0, 0, Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#5a5a5a";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.fillStyle = "#222222";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  // the badge on its front panel
  return { words: label(look, 0, r * 0.55, r * 1.2, r * 0.36), extent: { w: r * 2, h: r * 2.4 } };
};

/** An iron kettle helmet seen from the side and a little above: a dome with a ridge over a stiff brim, rivets round its band. */
const helmetShape = (ctx: Ctx2D, r: number) => {
  // the brim, its far side seen over the top
  ctx.fillStyle = "#6c7588";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.35, r * 1.35, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // the dome
  const dome = ctx.createLinearGradient(-r, -r, r, r * 0.4);
  dome.addColorStop(0, "#d4dae4");
  dome.addColorStop(0.45, "#8a93a6");
  dome.addColorStop(1, "#444c60");
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.moveTo(-r, r * 0.35);
  ctx.bezierCurveTo(-r * 1.04, -r * 1.05, r * 1.04, -r * 1.05, r, r * 0.35);
  ctx.ellipse(0, r * 0.35, r, r * 0.26, 0, 0, Math.PI);
  ctx.fill();
  ctx.stroke();
  // the ridge over the crown, and a hard glint beside it
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.12, -r * 0.62);
  ctx.quadraticCurveTo(-r * 0.04, -r * 0.1, -r * 0.02, r * 0.6);
  ctx.stroke();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = r * 0.06;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.3);
  ctx.quadraticCurveTo(-r * 0.45, -r * 0.55, -r * 0.24, -r * 0.62);
  ctx.stroke();
  // rivets round the band
  ctx.fillStyle = INK;
  for (let i = 1; i < 8; i += 1) {
    const a = Math.PI * (i / 8);
    ctx.beginPath();
    ctx.arc(-Math.cos(a) * r * 0.92, r * 0.35 + Math.sin(a) * r * 0.22 - r * 0.08, r * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** `helmet`: an iron helmet lying on its brim. */
const helmet = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const r = u * 0.38;
  shadowOf(ctx, look, () => {
    ctx.beginPath();
    ctx.ellipse(0, r * 0.35, r * 1.35, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  helmetShape(ctx, r);
  return { extent: { w: r * 2.7, h: r * 2 } };
};

/** `helmet-split`: the same helmet cut clean in two down the ridge, the halves fallen apart, the cut edges bright. */
const helmetSplit = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const r = u * 0.38;
  const cut = 0.12;
  const gap = r * 0.32;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * gap, side * gap * 0.25);
    ctx.rotate(side * 0.1);
    // the half on this side of the cut, a line through the ridge leaning a little
    ctx.beginPath();
    const far = r * 3;
    ctx.moveTo(Math.sin(cut) * -far, -far);
    ctx.lineTo(Math.sin(cut) * far, far);
    ctx.lineTo(side * far, far);
    ctx.lineTo(side * far, -far);
    ctx.closePath();
    ctx.clip();
    shadowOf(ctx, look, () => {
      ctx.beginPath();
      ctx.ellipse(0, r * 0.35, r * 1.35, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    helmetShape(ctx, r);
    // the cut face: a bright clean edge along the line
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    ctx.moveTo(Math.sin(cut) * -r * 0.75, -r * 0.75);
    ctx.lineTo(Math.sin(cut) * r * 0.78, r * 0.78);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
  return { extent: { w: r * 3.4, h: r * 2 } };
};

const SWORD_STATES: Record<string, SwordState> = { sword: "whole", "sword-broken": "broken", "sword-legendary": "legendary" };

/**
 * From the insert's frame (centred, u page px long) into Gram's own units. The
 * whole sword's middle sits on the origin, so a before and after line up; the
 * broken sword on its own (`close`) is framed on what is left of it, larger.
 */
const swordFrame = (ctx: Ctx2D, u: number, close: boolean) => {
  const sc = close ? (u * 0.84) / (GRAM.end - GRAM.snap + 0.4) : u / GRAM_LENGTH;
  ctx.scale(sc, sc);
  ctx.translate(0, close ? -(GRAM.snap + GRAM.end) / 2 : -(GRAM.tip + GRAM.end) / 2);
  return sc;
};

/** Its outline in the sword's units at scale `sc`: firm enough for a full page. */
const swordLine = (u: number, sc: number) => Math.max(2.6, u * 0.0032) / sc;

/** `sword-broken` alone is framed close on the break; `:whole` (or the repair) frames the whole sword. */
const isClose = (look: Look) => look.obj.kind === "sword-broken" && !look.mend && !look.obj.states.includes("whole");

/** Gram lying along the panel's diagonal, point to the top right (sword.ts). */
const sword = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const state = SWORD_STATES[look.obj.kind] ?? "whole";
  shadowOf(ctx, look, () => {
    ctx.save();
    swordFrame(ctx, u, isClose(look));
    swordShadow(ctx, state);
    ctx.restore();
  });
  ctx.save();
  const sc = swordFrame(ctx, u, isClose(look));
  drawSword(ctx, state, 0, swordLine(u, sc));
  ctx.restore();
  return { extent: { w: u * 0.45, h: u } };
};

// ---------------------------------------------------------------- chapter 2

/** Its outline in a thing's own units at scale `sc`: as firm as the sword's, a little firmer on a big ball. */
const inkLine = (u: number, sc: number, k = 0.0032) => Math.max(2.6, u * k) / sc;

const crystalStateOf = (states: string[]): CrystalState => {
  if (states.includes("clear")) {
    return "clear";
  }
  return states.includes("cracked") ? "cracked" : "old";
};

/** From the insert's frame into the ball's units: `u` is the whole drawing's height, ball top to plinth foot. */
const crystalFrame = (ctx: Ctx2D, u: number) => {
  const sc = u / BALL_HEIGHT;
  ctx.scale(sc, sc);
  ctx.translate(0, -BALL_MID);
  return sc;
};

/**
 * The guild's crystal ball standing on the counter (crystal.ts), seen from the side: `crystal:old`,
 * `crystal:old:cracked` (or `crystal:cracked`), `crystal:clear`. Under the repair the band springs off it.
 */
const crystalInsert = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const state = crystalStateOf(look.obj.states);
  ctx.save();
  const sc = crystalFrame(ctx, u);
  // its shadow on the counter under the plinth
  ctx.beginPath();
  ctx.ellipse(0.3, BALL.foot - 0.02, 1.55, 0.17, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fill();
  drawCrystal(ctx, state, { line: inkLine(u, sc, 0.0055), ...(look.mend && state !== "clear" ? { band: "flying" as const } : {}) });
  ctx.restore();
  return { extent: { w: u * 0.8, h: u } };
};

/** The brass band lying on the counter where it fell, on its side (crystal.ts). */
const bandInsert = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const s = u * 0.42;
  shadowOf(ctx, look, () => {
    ctx.save();
    ctx.scale(s, s);
    looseBandShadow(ctx);
    ctx.restore();
  });
  ctx.save();
  ctx.scale(s, s);
  drawLooseBand(ctx, inkLine(u, s, 0.004));
  ctx.restore();
  return { extent: { w: s * 2, h: s * 1.2 } };
};

/** The cord cut off the bow, lying in loose loops, its ends frayed: through these points, in `u`. */
const CORD: [number, number][] = [
  [-0.48, -0.16],
  [-0.3, -0.3],
  [-0.04, -0.22],
  [0.1, 0.02],
  [-0.06, 0.2],
  [-0.22, 0.06],
  [0.04, -0.08],
  [0.28, 0.08],
  [0.46, 0.26],
];

const cordPath = (ctx: Ctx2D, u: number) => {
  ctx.beginPath();
  const p = CORD.map(([x, y]) => [x * u, y * u] as const);
  const first = p[0];
  if (!first) {
    return;
  }
  ctx.moveTo(first[0], first[1]);
  // a smooth line through the points (Catmull-Rom as Beziers)
  for (let i = 0; i < p.length - 1; i += 1) {
    const p0 = p[Math.max(0, i - 1)] ?? first;
    const p1 = p[i] ?? first;
    const p2 = p[i + 1] ?? first;
    const p3 = p[Math.min(p.length - 1, i + 2)] ?? p2;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
};

const cordInsert = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  shadowOf(ctx, look, () => {
    cordPath(ctx, u);
    ctx.lineWidth = u * 0.03;
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.stroke();
  });
  cordPath(ctx, u);
  ctx.lineWidth = u * 0.034;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = u * 0.024;
  ctx.strokeStyle = "#cfc2a4";
  ctx.stroke();
  // its twist: short dark turns all along it
  ctx.setLineDash([u * 0.006, u * 0.012]);
  ctx.lineWidth = u * 0.022;
  ctx.strokeStyle = "#7a6a4a";
  ctx.stroke();
  ctx.setLineDash([]);
  // the frayed ends
  for (const [i, dir] of [
    [0, -1],
    [CORD.length - 1, 1],
  ] as const) {
    const [x, y] = CORD[i] ?? [0, 0];
    for (const a of [-0.5, -0.15, 0.2, 0.55]) {
      ctx.beginPath();
      ctx.moveTo(x * u, y * u);
      ctx.lineTo(x * u + dir * Math.cos(a) * u * 0.05, y * u + Math.sin(a) * u * 0.05);
      ctx.lineWidth = u * 0.006;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
  return { extent: { w: u, h: u * 0.6 } };
};

const BOW_STATES: Record<string, BowState> = { "longbow-broken": "broken", longbow: "whole" };

/** From the insert's frame into the bow's units: tip to tip along `u`, the grip at the middle. */
const bowFrame = (ctx: Ctx2D, u: number) => {
  const sc = u / (2 * BOW.tip + 0.3);
  ctx.scale(sc, sc);
  return sc;
};

/** Elowen's bow lying along the diagonal, the top tip to the top right (bow.ts): `longbow-broken`, or `longbow` mended. */
const bowInsert = (ctx: Ctx2D, look: Look, u: number): Drawn => {
  const state = BOW_STATES[look.obj.kind] ?? "broken";
  shadowOf(ctx, look, () => {
    ctx.save();
    bowFrame(ctx, u);
    bowShadow(ctx, state);
    ctx.restore();
  });
  ctx.save();
  const sc = bowFrame(ctx, u);
  drawBow(ctx, state, inkLine(u, sc));
  ctx.restore();
  return { extent: { w: u * 0.2, h: u } };
};

/** Where the repair strikes a chapter 2 thing, and the light it pours through it, in its frame. */
const mendPoint = (ctx: Ctx2D, kind: string, u: number) => {
  if (STANDING.has(kind)) {
    crystalFrame(ctx, u);
    return ctx.getTransform().transformPoint(new DOMPoint(CRACK_AT.x, CRACK_AT.y));
  }
  bowFrame(ctx, u);
  return ctx.getTransform().transformPoint(new DOMPoint(0, BOW.snap));
};

const drawMendOf = (ctx: Ctx2D, look: Look, u: number) => {
  if (STANDING.has(look.obj.kind)) {
    const sc = crystalFrame(ctx, u);
    drawCrystalMend(ctx, crystalStateOf(look.obj.states), inkLine(u, sc, 0.0055));
    return;
  }
  const sc = bowFrame(ctx, u);
  drawBowMend(ctx, BOW_STATES[look.obj.kind] ?? "broken", inkLine(u, sc));
};

/** The words her mother cut into the grip, when the panel's SYSTEM line does not give them. */
const GRIP_WORDS = ["To whoever mends this bow:", "She'll never say thank you. So: thank you.", "Look after her. I can't. \u2014 Her mother"];

const gripStateOf = (states: string[]): GripState => {
  if (states.includes("carved")) {
    return "carved";
  }
  return states.includes("fresh") ? "fresh" : "worn";
};

/**
 * The grip of the bow close, across the panel (grip.ts), `g` page px high: `bow-grip:worn` (a grown woman's
 * thumb on the worn patch, over the ghosts of the words), `bow-grip:carved` (the words cut sharp; `:thumb` rests
 * her thumb beside the last line, never over it), `bow-grip:fresh` (the words new and pale, a child's thumb over
 * them, her mother's hand letting go). `:nothumb` takes the thumb off. `on=hands` lays it across a palm, the
 * fingers closed round it. The words are the panel's SYSTEM rows, else the mother's three lines.
 */
const gripInsert = (ctx: Ctx2D, look: Look, g: number): Drawn => {
  const st = look.obj.states;
  const state = gripStateOf(st);
  const held = look.on === "hands";
  const thumb = !st.includes("nothumb") && (state !== "carved" || st.includes("thumb") || held);
  const child = state === "fresh";
  const wide = child ? 0.42 : 0.6;
  const skin = child ? SKIN.child : SKIN.woman;
  const reach = look.w / 2 / g;
  const leatherW = Math.min(0.9, reach * 0.24);
  const face = Math.max(reach * 0.62, reach - leatherW - 0.25);
  // the words: left-aligned on the bare wood, as wide as it is
  const beside = state === "carved" && thumb;
  const pad = 0.12;
  // on video the words keep the page's size and place, and the rest of the bow is drawn round them (grip.ts GripBow):
  // the bare wood only just wider than the words and the leather slim, so the limbs show leaving it; the string under
  // the grip; the break on the side clear of the hand
  const wood = look.screen ? face - pad + 0.03 : face;
  const frame: GripFrame = look.screen
    ? { state, face: wood, half: reach + 0.4, leather: 0.1, line: inkLine(g, g, 0.012), bow: { string: 0.8, broken: -1, run: reach + 0.7 - wood } }
    : { state, face, half: reach + 0.4, leather: leatherW, line: inkLine(g, g, 0.012) };
  const rows = look.rows.length > 0 ? look.rows : GRIP_WORDS;
  const width = (2 * face - 2 * pad) * g;
  const text = fit(ctx, rows, width, g * 0.86, g * 0.17, 800);
  const lead = text.size * 1.3;
  const left = (-face + pad) * g;
  const top = (-text.lines.length * lead) / 2;
  const yOf = (i: number) => top + lead * (i + 0.5);
  const lettering = (c: Ctx2D, draw: (line: string, x: number, y: number) => void) => {
    c.save();
    c.font = `800 ${text.size}px ${SANS}`;
    c.textBaseline = "middle";
    c.textAlign = "left";
    for (const [i, line] of text.lines.entries()) {
      draw(line, left, yOf(i));
    }
    c.restore();
  };
  if (!held) {
    shadowOf(ctx, look, () => {
      ctx.save();
      ctx.scale(g, g);
      gripShadow(ctx, frame);
      ctx.restore();
    });
  }
  // where the hand is along the grip: under the patch, or beside the words
  let tip = { x: PATCH.x - 0.22, y: PATCH.y - 0.04, a: 0.62 };
  if (child) {
    tip = { x: -0.12, y: -0.06, a: 0.72 };
  }
  if (beside) {
    // beside the last line, just after its end and a little low, so its tip clears the line above too
    ctx.font = `800 ${text.size}px ${SANS}`;
    const n = text.lines.length;
    const endOf = (i: number) => (left + ctx.measureText(text.lines[i] ?? "").width) / g;
    const r = wide / 2;
    tip = { x: endOf(n - 1) + 0.12 + r, y: yOf(n - 1) / g + r * 0.6, a: 0.7 };
    // ...and never under the line above: if that runs on over the tip, the thumb rests lower
    const above = n > 1 ? (yOf(n - 2) + text.size * 0.6) / g : Number.NEGATIVE_INFINITY;
    if (n > 1 && endOf(n - 2) > tip.x - r && tip.y - r < above) {
      tip.y = above + r + 0.02;
    }
  }
  // (on video a hand with no thumb on the words closes round the middle of the wood, clear of the limbs)
  const handAt = look.screen && !thumb ? 0.05 : tip.x + 0.75;
  ctx.save();
  ctx.scale(g, g);
  if (held) {
    drawPalm(ctx, handAt, child ? 0.2 : 0.27, frame.line, skin);
  }
  drawGrip(ctx, frame);
  ctx.restore();
  if (state === "worn") {
    // the words worn to ghosts: faint, broken, fading into the patch
    lettering(ctx, (line, x, y) => {
      ctx.fillStyle = "rgba(60,36,14,0.45)";
      ctx.fillText(line, x, y);
    });
    const r = rand(look.seed + 5);
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < 130; i += 1) {
      const x = left + r() * width;
      const y = top + r() * text.lines.length * lead;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + text.size * (0.3 + r() * 0.6), y + (r() - 0.5) * text.size * 0.2);
      ctx.lineWidth = text.size * (0.1 + r() * 0.12);
      ctx.strokeStyle = "rgba(196,164,118,0.85)";
      ctx.stroke();
    }
    ctx.restore();
  }
  if (state === "fresh") {
    // the words just cut: pale new wood in each stroke
    lettering(ctx, (line, x, y) => {
      ctx.fillStyle = "#3a2410";
      ctx.fillText(line, x - text.size * 0.05, y - text.size * 0.05);
      ctx.fillStyle = "#f8efdc";
      ctx.fillText(line, x, y);
    });
  }
  ctx.save();
  ctx.scale(g, g);
  if (state === "worn") {
    if (look.screen) {
      // (on video the wood is only as long as the words: the patch stays on it)
      ctx.save();
      ctx.beginPath();
      ctx.rect(-wood, -0.5, 2 * wood, 1);
      ctx.clip();
      drawWornPatch(ctx, frame.line);
      ctx.restore();
    } else {
      drawWornPatch(ctx, frame.line);
    }
  }
  if (held) {
    drawFingers(ctx, handAt, child ? 0.2 : 0.27, frame.line, skin);
  }
  if (thumb) {
    drawThumb(ctx, tip.x, tip.y, tip.a, wide, frame.line, skin);
  }
  if (state === "fresh") {
    drawLettingGo(ctx, -face * 0.62, 0.27, frame.line);
  }
  ctx.restore();
  const words =
    state === "carved"
      ? (c: Ctx2D) =>
          lettering(c, (line, x, y) => {
            // cut into the wood: the far wall of each cut catches the light, the cut itself dark
            c.fillStyle = "#f8ecd2";
            c.fillText(line, x + text.size * 0.06, y + text.size * 0.07);
            c.fillStyle = "#24140a";
            c.fillText(line, x, y);
          })
      : undefined;
  return {
    ...(words ? { words } : {}),
    extent: { w: look.w, h: g },
    ...(text.cut ? { note: `object=bow-grip: the words cut into the grip do not fit at ${MIN_TEXT} px; give the panel more room or fewer words.` } : {}),
  };
};

const OBJECTS: Record<string, (ctx: Ctx2D, look: Look, u: number) => Drawn> = {
  sword,
  "sword-broken": sword,
  "sword-legendary": sword,
  phone,
  sheet,
  paper: sheet,
  order: sheet,
  photo: photoOf,
  frame: photoOf,
  onigiri,
  cup,
  can: cup,
  keys,
  umbrella,
  cap,
  helmet,
  "helmet-split": helmetSplit,
  crystal: crystalInsert,
  band: bandInsert,
  cord: cordInsert,
  "longbow-broken": bowInsert,
  longbow: bowInsert,
  "bow-grip": gripInsert,
};

export const OBJECT_KINDS = new Set(Object.keys(OBJECTS));

/** How big the object is drawn, in page px, for a panel of this size: a phone or a sheet fills most of the panel's height. */
const sizeFor = (kind: string, w: number, h: number, low: boolean) => {
  const tall = kind === "phone" || kind === "sheet" || kind === "paper" || kind === "order";
  const fill = low ? 0.62 : 0.84;
  if (kind.startsWith("sword")) {
    // along the panel's diagonal, the pommel and the point near its corners
    return Math.hypot(w, h) * (low ? 0.7 : 0.8);
  }
  if (tall) {
    // the long side along the panel's height, unless the panel is very wide
    return Math.min(h * fill, w * fill * (kind === "phone" ? 1.9 : 1.3));
  }
  return Math.min(w, h) * fill * 1.05;
};

/**
 * Never smaller than its words need at MIN_TEXT: in a small panel (an inset)
 * the thing runs off the frame, its top, where the words begin, kept in.
 */
const SMALLEST: Record<string, number> = { phone: MIN_TEXT * 15, sheet: MIN_TEXT * 22, paper: MIN_TEXT * 22, order: MIN_TEXT * 22 };

/**
 * Where chapter 2's things stand: the ball upright on the counter, the bow on the diagonal, the grip across the middle
 * (on video, `screen`, a little high, so the string under it clears the balloons along the foot of the frame; the
 * broken one, `worn`, a little to the right, so the break on its left is in the frame).
 */
const placeCh02 = (obj: ObjectShot, w: number, h: number, screen = false) => {
  const low = obj.view === "low";
  if (STANDING.has(obj.kind)) {
    // ball top to plinth foot, the foot near the counter's front edge
    const u = Math.min(h * 0.8, (w * 0.86 * BALL_HEIGHT) / 2.3);
    return { u, cx: w * 0.5, cy: h * 0.88 - u / 2, squash: 1 };
  }
  if (LONG.has(obj.kind)) {
    return { u: Math.hypot(w, h) * (low ? 0.7 : 0.8), cx: w * 0.5, cy: low ? h * 0.64 : h * 0.5, squash: low ? 0.78 : 1 };
  }
  if (obj.kind === "bow-grip") {
    const u = Math.min(h * 0.5, w * 0.45);
    const broken = screen && !obj.states.includes("carved") && !obj.states.includes("fresh");
    return { u, cx: w * 0.5 + (broken ? u * 0.12 : 0), cy: h * (screen ? 0.4 : 0.5), squash: 1 };
  }
  return null;
};

/** Where the object lies in the panel and how big: a little lower in a low view, laid back but cheated upright enough that its words still read. */
const placeOf = (obj: ObjectShot, w: number, h: number, screen = false) => {
  const ch02 = placeCh02(obj, w, h, screen);
  if (ch02) {
    return ch02;
  }
  const low = obj.view === "low";
  const u = Math.max(sizeFor(obj.kind, w, h, low), SMALLEST[obj.kind] ?? 0);
  const squash = low ? 0.78 : 1;
  const tall = u * squash;
  const cy = tall > h * 0.9 ? h * 0.04 + tall / 2 : low ? h * 0.64 : h * 0.5;
  return { u, cx: w * 0.5, cy, squash };
};

/**
 * Draw an object insert over the whole picture canvas (`k` canvas px per page
 * px). Returns warnings: words that could not be fitted at the smallest
 * readable size. `opts.screen` is for the video's cel finish only (render/spell.ts): the page never passes it.
 */
export const drawObjectPanel = (
  canvas: HTMLCanvasElement,
  obj: ObjectShot,
  location: string,
  night: boolean,
  rows: string[],
  k: number,
  fx: string[] = [],
  opts: { screen?: boolean } = {}
): string[] => {
  const ctx = canvas.getContext("2d");
  const notes: string[] = [];
  if (!ctx) {
    return notes;
  }
  const w = canvas.width / k;
  const h = canvas.height / k;
  let time: Time = night ? "night" : "day";
  if (CH02_KINDS.has(obj.kind) && !fx.includes("dark")) {
    time = "day";
  }
  if (location.endsWith("-dawn")) {
    time = "dawn";
  }
  time = obj.time ?? time;
  const look: Look = {
    obj,
    on: obj.on ?? surfaceOf(location, obj.kind),
    time,
    rows,
    w,
    h,
    seed: hash(`${obj.kind}${location}${rows.join()}`),
    mend: fx.includes("repair"),
    screen: opts.screen === true,
  };
  const low = obj.view === "low" || STANDING.has(obj.kind);
  const draw = OBJECTS[obj.kind];
  if (!draw) {
    notes.push(`object=${obj.kind} is not an object I can draw (${[...OBJECT_KINDS].join(", ")}).`);
  }
  const { u, cx, cy, squash } = placeOf(obj, w, h, look.screen);
  const isSword = obj.kind.startsWith("sword");
  // a sword lies along the diagonal, point to the top right; anything else turned a little
  const turn = isSword || LONG.has(obj.kind) ? Math.atan2(w, h * squash) : (TURN[obj.kind] ?? (look.seed % 2 === 0 ? 1 : -1) * (obj.kind === "phone" || obj.kind === "sheet" ? 0.12 : 0.35));
  ctx.setTransform(k, 0, 0, k, 0, 0);
  plane(ctx, look, low);
  const screenOn = obj.kind === "phone" && !obj.states.includes("off");
  lightOver(ctx, look, screenOn ? { x: cx, y: cy, r: u * 0.8 } : null);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  treatPlate(ctx, moodOf(time));
  const swordState = SWORD_STATES[obj.kind];
  // the [Repair] flash on a sword: centred on the break, the panel dark tone, rays out of it
  const mending = (swordState !== undefined || MENDS.has(obj.kind)) && fx.includes("repair");
  const snapAt = () => {
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.translate(cx, cy);
    ctx.scale(1, squash);
    ctx.rotate(turn);
    let p: DOMPoint;
    if (swordState) {
      swordFrame(ctx, u, false);
      p = ctx.getTransform().transformPoint(new DOMPoint(0, GRAM.snap));
    } else {
      p = mendPoint(ctx, obj.kind, u);
    }
    ctx.restore();
    return { x: p.x, y: p.y };
  };
  if (mending) {
    const tone = toneSheet(ctx, 0.62, 4.4 * k) ?? "rgba(0,0,0,0.6)";
    repairBurst(ctx, canvas.width, canvas.height, snapAt(), u * 0.16 * k, look.seed.toString(), k, tone);
  }
  // the object on a layer of its own, printed as a figure is
  const layer = document.createElement("canvas");
  layer.width = canvas.width;
  layer.height = canvas.height;
  const lctx = layer.getContext("2d");
  if (!(lctx && draw)) {
    return notes;
  }
  const place = (c: Ctx2D) => {
    c.setTransform(k, 0, 0, k, 0, 0);
    c.translate(cx, cy);
    c.scale(1, squash);
    c.rotate(turn);
  };
  place(lctx);
  const drawn = draw(lctx, look, u);
  if (drawn.note) {
    notes.push(drawn.note);
  }
  if (time === "night" && !screenOn && !mending && swordState !== "legendary") {
    // the object picks up only what light there is (a sword, the hero of its panel, a little more)
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = "source-atop";
    lctx.fillStyle = swordState ? "rgba(0,0,20,0.12)" : "rgba(0,0,20,0.35)";
    lctx.fillRect(0, 0, layer.width, layer.height);
    lctx.globalCompositeOperation = "source-over";
  }
  if (mending && swordState) {
    // light pouring along the blade from the break to the point
    lctx.save();
    place(lctx);
    const sc = swordFrame(lctx, u, false);
    drawSwordMend(lctx, swordState, swordLine(u, sc));
    lctx.restore();
  } else if (mending) {
    lctx.save();
    place(lctx);
    drawMendOf(lctx, look, u);
    lctx.restore();
  }
  treatFigure(layer, 0, moodOf(time));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
  if (mending) {
    repairGlints(ctx, snapAt(), u * 0.16 * k, look.seed.toString(), k);
  }
  if (look.on === "junk") {
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    rain(ctx, look);
    ctx.restore();
  }
  if (drawn.words) {
    ctx.save();
    place(ctx);
    drawn.words(ctx);
    ctx.restore();
  }
  if (squash * MIN_TEXT < MIN_TEXT * 0.75) {
    notes.push(`object=${obj.kind}: its words are laid back too far to read at 540 px.`);
  }
  // buzz marks round a ringing phone
  if (obj.kind === "phone" && obj.states.includes("ring")) {
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.strokeStyle = time === "night" ? "#ffffff" : INK;
    ctx.lineWidth = 4;
    const ext = drawn.extent;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        const x = cx + side * (ext.w / 2 + 16 + i * 14);
        ctx.beginPath();
        ctx.moveTo(x, cy - ext.h * 0.18 * squash + i * 5);
        ctx.lineTo(x, cy + ext.h * 0.18 * squash - i * 5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  return notes;
};

/**
 * Where a sword insert's break, point and pommel fall, in the panel's page px,
 * framed whole (as under the repair): for the video's repair, which pours its
 * light from the break to the point.
 */
export const swordPoints = (obj: ObjectShot, w: number, h: number) => {
  const { u, cx, cy, squash } = placeOf(obj, w, h);
  const turn = Math.atan2(w, h * squash);
  const sc = u / GRAM_LENGTH;
  const at = (y: number) => {
    const yy = (y - (GRAM.tip + GRAM.end) / 2) * sc;
    // rotate (0, yy) by turn, squash, then move to the centre
    return { x: cx - Math.sin(turn) * yy, y: cy + Math.cos(turn) * yy * squash };
  };
  return { snap: at(GRAM.snap), tip: at(GRAM.tip), pommel: at(GRAM.end), u };
};

/** Where an object insert's object is, as a circle in the panel's page px, for keeping balloons off it. */
export const objectKeep = (obj: ObjectShot, w: number, h: number) => {
  const { u, cx, cy } = placeOf(obj, w, h);
  if (STANDING.has(obj.kind)) {
    // the ball, above its stand
    return { x: cx, y: cy - u * 0.15, r: u * 0.42 };
  }
  if (obj.kind === "bow-grip") {
    // the words run the width of the panel: keep the middle of it
    return { x: cx, y: cy, r: Math.min(w * 0.5, u * 0.9) };
  }
  // a sword (or a bow) is long and thin: keep only round its middle
  return { x: cx, y: cy, r: u * (obj.kind.startsWith("sword") || LONG.has(obj.kind) ? 0.22 : 0.5) };
};
