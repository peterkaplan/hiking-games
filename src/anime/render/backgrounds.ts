import { styleLook, styleNow } from "./style";
import { EXPRESSIONS, type ExprSpec } from "../engine/vocab";
import { drawCharacter } from "./character";
import { type Look, LOOK_TABLE } from "./looks";
import { H, W } from "../engine/layout";
import type { Shot } from "../engine/types";
import { clamp, easeOutCubic, fxTime, hash, noise, rng, TAU } from "../engine/util";
import { drawTownFront, drawTownSet, hasSetFront, isTownSet } from "./town";

type Ctx2D = CanvasRenderingContext2D;

/** Backgrounds overdraw the frame so camera moves never show an edge. */
const SPAN = { x0: -260, x1: W + 260, y0: -300, y1: H + 300 };
let X0 = SPAN.x0;
let X1 = SPAN.x1;
let Y0 = SPAN.y0;
let Y1 = SPAN.y1;

/**
 * Paint the sets over a wider stretch of the world than the frame and its
 * margin: a landscape manga panel looks at more of the street than a phone
 * screen does. The span only ever grows; `resetSetSpan` puts it back.
 */
export const setSetSpan = (x0: number, x1: number, y0: number, y1: number) => {
  X0 = Math.min(SPAN.x0, x0);
  X1 = Math.max(SPAN.x1, x1);
  Y0 = Math.min(SPAN.y0, y0);
  Y1 = Math.max(SPAN.y1, y1);
};

export const resetSetSpan = () => {
  X0 = SPAN.x0;
  X1 = SPAN.x1;
  Y0 = SPAN.y0;
  Y1 = SPAN.y1;
};

const fillAll = (ctx: Ctx2D, style: string | CanvasGradient) => {
  ctx.fillStyle = style;
  ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
};

const vertical = (ctx: Ctx2D, stops: [number, string][]) => {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  for (const [at, color] of stops) {
    g.addColorStop(at, color);
  }
  return g;
};

const glow = (
  ctx: Ctx2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 1
) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
};

const chandelier = (ctx: Ctx2D, x: number, y: number, s: number, time: number) => {
  ctx.strokeStyle = "#b98a2e";
  ctx.lineWidth = 6 * s;
  ctx.beginPath();
  ctx.moveTo(x, Y0);
  ctx.lineTo(x, y);
  ctx.stroke();
  glow(ctx, x, y + 40 * s, 420 * s, "rgba(255,236,170,0.9)", 0.75);
  for (let tier = 0; tier < 3; tier += 1) {
    const w = (150 - tier * 38) * s;
    const ty = y + tier * 52 * s;
    ctx.beginPath();
    ctx.ellipse(x, ty, w, 16 * s, 0, 0, TAU);
    ctx.fillStyle = "#e5b84a";
    ctx.fill();
    ctx.strokeStyle = "#9c6f1c";
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    const lights = 7 - tier * 2;
    for (let i = 0; i < lights; i += 1) {
      const lx = x + ((i / (lights - 1)) * 2 - 1) * w * 0.92;
      const flicker = 0.8 + 0.2 * Math.sin(time * 7 + i * 2.1 + tier);
      glow(ctx, lx, ty - 22 * s, 34 * s, "rgba(255,255,235,1)", flicker);
      ctx.fillStyle = "#fffbe0";
      ctx.beginPath();
      ctx.ellipse(lx, ty - 22 * s, 5 * s, 11 * s, 0, 0, TAU);
      ctx.fill();
    }
  }
};

const ballroom = (ctx: Ctx2D, time: number) => {
  const horizon = 1260;
  fillAll(
    ctx,
    vertical(ctx, [
      [0, "#5a3a78"],
      [0.25, "#c98fa8"],
      [0.5, "#f8d9a8"],
      [0.66, "#f1c184"],
    ])
  );
  // arched windows onto the night
  for (let i = -1; i <= 3; i += 1) {
    const x = 60 + i * 400;
    const w = 220;
    ctx.beginPath();
    ctx.moveTo(x, horizon - 40);
    ctx.lineTo(x, 520);
    ctx.arc(x + w / 2, 520, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, horizon - 40);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 400, 0, horizon);
    g.addColorStop(0, "#1c2a6b");
    g.addColorStop(1, "#7a6fc0");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "#e9c877";
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, 410);
    ctx.lineTo(x + w / 2, horizon - 40);
    for (const y of [640, 860, 1060]) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
    }
    ctx.stroke();
    const r = rng(`star${i}`);
    ctx.fillStyle = "#fff";
    for (let s = 0; s < 10; s += 1) {
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.5 + s));
      ctx.fillRect(x + 20 + r() * (w - 40), 450 + r() * 500, 4, 4);
    }
    ctx.globalAlpha = 1;
    // pillar between windows
    const px = x + w + 50;
    const pg = ctx.createLinearGradient(px, 0, px + 80, 0);
    pg.addColorStop(0, "#f7e3bd");
    pg.addColorStop(0.5, "#fffaf0");
    pg.addColorStop(1, "#d9b88a");
    ctx.fillStyle = pg;
    ctx.fillRect(px, Y0, 80, horizon - Y0);
    ctx.fillStyle = "#e5b84a";
    ctx.fillRect(px - 14, horizon - 60, 108, 60);
    ctx.fillRect(px - 14, 330, 108, 36);
  }
  // crimson drapes
  for (const side of [-1, 1]) {
    const dx = side < 0 ? X0 : X1;
    ctx.beginPath();
    ctx.moveTo(dx, Y0);
    ctx.lineTo(dx - side * 380, Y0);
    ctx.quadraticCurveTo(dx - side * 330, 700, dx - side * 90, 1000);
    ctx.lineTo(dx, 1100);
    ctx.closePath();
    const g = ctx.createLinearGradient(dx, 0, dx - side * 380, 0);
    g.addColorStop(0, "#5c0a24");
    g.addColorStop(1, "#a51a3c");
    ctx.fillStyle = g;
    ctx.fill();
  }
  // marble floor
  const fg = ctx.createLinearGradient(0, horizon, 0, Y1);
  fg.addColorStop(0, "#f6dcb4");
  fg.addColorStop(1, "#c98e7a");
  ctx.fillStyle = fg;
  ctx.fillRect(X0, horizon, X1 - X0, Y1 - horizon);
  ctx.save();
  ctx.beginPath();
  ctx.rect(X0, horizon, X1 - X0, Y1 - horizon);
  ctx.clip();
  ctx.strokeStyle = "rgba(160,96,84,0.45)";
  ctx.lineWidth = 3;
  for (let i = -14; i <= 14; i += 1) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 60, horizon);
    ctx.lineTo(W / 2 + i * 300, Y1);
    ctx.stroke();
  }
  for (let j = 0; j < 9; j += 1) {
    const y = horizon + 14 * (j + 1) ** 2;
    ctx.beginPath();
    ctx.moveTo(X0, y);
    ctx.lineTo(X1, y);
    ctx.stroke();
  }
  glow(ctx, W / 2, horizon + 120, 700, "rgba(255,246,214,0.9)", 0.6);
  ctx.restore();
  chandelier(ctx, 170, 250, 0.8, time);
  chandelier(ctx, 880, 180, 1.05, time + 2);
  // warm haze pushes the set back behind the cast
  fillAll(ctx, "rgba(255,226,190,0.08)");
};

const office = (ctx: Ctx2D, time: number) => {
  fillAll(
    ctx,
    vertical(ctx, [
      [0, "#080c1c"],
      [0.6, "#131b3a"],
      [1, "#0a0e20"],
    ])
  );
  // window wall with the city outside
  const r = rng("office");
  for (let col = -1; col < 5; col += 1) {
    const x = col * 260 + 40;
    ctx.fillStyle = "#0e1a44";
    ctx.fillRect(x, 300, 230, 720);
    for (let n = 0; n < 34; n += 1) {
      const lit = r() > 0.45;
      const wx = x + 12 + Math.floor(r() * 9) * 23;
      const wy = 520 + Math.floor(r() * 20) * 24;
      if (lit) {
        ctx.fillStyle = r() > 0.5 ? "#ffd98a" : "#9fd0ff";
        ctx.globalAlpha = 0.35 + r() * 0.5;
        ctx.fillRect(wx, wy, 13, 10);
      }
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#232c55";
    ctx.lineWidth = 12;
    ctx.strokeRect(x, 300, 230, 720);
  }
  // ceiling strip lights, mostly off
  for (let i = 0; i < 3; i += 1) {
    const on = i === 1;
    ctx.fillStyle = on ? "#dfe9ff" : "#1c2444";
    ctx.fillRect(160 + i * 300, 150, 200, 16);
    if (on) {
      glow(ctx, 260 + i * 300, 158, 330, "rgba(190,210,255,0.55)", 0.7 + 0.1 * Math.sin(time * 23));
    }
  }
  // desk, monitor and its glow
  ctx.fillStyle = "#0a0d1c";
  ctx.fillRect(X0, 1290, X1 - X0, Y1 - 1290);
  ctx.fillStyle = "#151a33";
  ctx.fillRect(-60, 990, 380, 270);
  ctx.fillStyle = "#bfeaff";
  ctx.fillRect(-40, 1010, 340, 230);
  ctx.fillStyle = "#2b3b78";
  for (let row = 0; row < 8; row += 1) {
    ctx.fillRect(-24, 1028 + row * 26, 120 + hash(`row${row}`) * 180, 10);
  }
  glow(ctx, 130, 1120, 760, "rgba(120,215,255,0.6)", 0.8);
  // cans of energy drink
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i % 2 ? "#35d07f" : "#e8483f";
    ctx.fillRect(780 + i * 62, 1200 - (i % 2) * 14, 44, 92 + (i % 2) * 14);
    ctx.fillStyle = "#cfd6e6";
    ctx.fillRect(780 + i * 62, 1196 - (i % 2) * 14, 44, 10);
  }
  // wall clock
  ctx.fillStyle = "#12172e";
  ctx.fillRect(760, 380, 250, 92);
  ctx.fillStyle = "#ff4d4d";
  ctx.font = '700 64px ui-monospace, Menlo, monospace';
  ctx.textAlign = "center";
  ctx.fillText(Math.floor(time * 2) % 2 ? "3:07" : "3 07", 885, 450);
};

/** The truck's cab at night, from inside: the windscreen onto a wet road in the headlights, the dash, the wheel's rim, the air freshener. */
const cab = (ctx: Ctx2D, time: number) => {
  fillAll(ctx, vertical(ctx, [[0, "#0b0c18"], [1, "#161828"]]));
  const top = 150;
  const bottom = 1080;
  const vx = W / 2;
  const vy = 640;
  // the windscreen and what it sees
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(70, top);
  ctx.lineTo(W - 70, top);
  ctx.lineTo(W + 30, bottom);
  ctx.lineTo(-30, bottom);
  ctx.closePath();
  ctx.clip();
  fillAll(ctx, vertical(ctx, [[0, "#0d1024"], [0.3, "#232a50"], [0.34, "#2e3560"], [0.6, "#3a4064"]]));
  // the road, lit by the beams, running to the vanishing point
  ctx.fillStyle = "#4b5276";
  ctx.beginPath();
  ctx.moveTo(vx - 30, vy);
  ctx.lineTo(vx + 30, vy);
  ctx.lineTo(W + 120, bottom);
  ctx.lineTo(-120, bottom);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,244,200,0.22)";
  ctx.beginPath();
  ctx.moveTo(vx - 18, vy + 8);
  ctx.lineTo(vx + 18, vy + 8);
  ctx.lineTo(vx + 420, bottom);
  ctx.lineTo(vx - 420, bottom);
  ctx.closePath();
  ctx.fill();
  // the centre line coming at us
  ctx.strokeStyle = "#e9d27a";
  for (let i = 0; i < 7; i += 1) {
    const k = (i / 7 + time * 0.9) % 1;
    const y = vy + k * k * (bottom - vy);
    ctx.lineWidth = 3 + k * 18;
    ctx.beginPath();
    ctx.moveTo(vx, y);
    ctx.lineTo(vx, y + 8 + k * 70);
    ctx.stroke();
  }
  // street lamps going by on both sides
  for (let i = 0; i < 5; i += 1) {
    const k = (i / 5 + time * 0.5) % 1;
    for (const side of [-1, 1]) {
      const lx = vx + side * (40 + k * k * 700);
      const ly = vy - 40 - k * k * 420;
      glow(ctx, lx, ly, 30 + k * 90, "rgba(255,226,160,1)", 0.9);
    }
  }
  // rain on the glass
  ctx.strokeStyle = "rgba(210,225,255,0.45)";
  ctx.lineWidth = 3;
  const r = rng("cab-rain");
  for (let i = 0; i < 60; i += 1) {
    const x = r() * W;
    const y = top + ((r() + time * (0.4 + r() * 0.5)) % 1) * (bottom - top);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 26 + r() * 20);
    ctx.stroke();
  }
  ctx.restore();
  // the frame of the windscreen: roof rail and pillars
  ctx.fillStyle = "#1a1c2c";
  ctx.fillRect(0, 0, W, top);
  // each pillar runs from the frame's edge to the glass's edge
  for (const [edge, glassTop, glassBottom] of [
    [0, 70, -30],
    [W, W - 70, W + 30],
  ]) {
    ctx.beginPath();
    ctx.moveTo(edge, top);
    ctx.lineTo(glassTop, top);
    ctx.lineTo(glassBottom, bottom);
    ctx.lineTo(edge, bottom);
    ctx.closePath();
    ctx.fill();
  }
  // the dash, glowing
  ctx.fillStyle = "#24273c";
  ctx.fillRect(0, bottom, W, H - bottom);
  ctx.fillStyle = "#30344e";
  ctx.fillRect(0, bottom, W, 26);
  for (const gx of [W * 0.2, W * 0.32]) {
    glow(ctx, gx, bottom + 150, 90, "rgba(255,190,90,1)", 0.7);
    ctx.strokeStyle = "#ffcf8a";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(gx, bottom + 150, 46, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();
  }
  // the wheel's rim rising out of the bottom of the frame
  ctx.strokeStyle = "#3a3e58";
  ctx.lineWidth = 54;
  ctx.beginPath();
  ctx.arc(W * 0.26, H + 260, 560, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  // the little tree air freshener on its string, swinging
  const ax = W * 0.74;
  const swing = Math.sin(time * 2.2) * 0.12;
  ctx.save();
  ctx.translate(ax, top - 6);
  ctx.rotate(swing);
  ctx.strokeStyle = "#c9cde0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 120);
  ctx.stroke();
  ctx.fillStyle = "#4fbf7a";
  ctx.beginPath();
  ctx.moveTo(0, 110);
  ctx.lineTo(38, 190);
  ctx.lineTo(18, 190);
  ctx.lineTo(44, 250);
  ctx.lineTo(-44, 250);
  ctx.lineTo(-18, 190);
  ctx.lineTo(-38, 190);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

/**
 * A country road at night, seen from its verge: a moonlit sky over a line of
 * hills, the road running off to the hills, a guard rail down its near side,
 * poles and their wires down the far side, and one street lamp. Everything
 * runs on sideways past the frame, so a landscape panel can look along it.
 */
const ROAD_VP = { x: W / 2 + 140, y: 930 };

const road = (ctx: Ctx2D, time: number) => {
  const { x: vx, y: vy } = ROAD_VP;
  fillAll(ctx, vertical(ctx, [[0, "#0e1434"], [0.36, "#2a3364"], [0.484, "#6a74a2"], [0.485, "#2a3150"], [1, "#363d5c"]]));
  // stars, thinning toward the horizon
  const r = rng("road-stars");
  ctx.fillStyle = "#ffffff";
  const span = X1 - X0;
  for (let i = 0; i < Math.round(span / 9); i += 1) {
    const x = X0 + r() * span;
    const y = Y0 + r() ** 1.6 * (vy - 160 - Y0);
    const size = 2 + r() * 4;
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 1.3 + i));
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;
  // the moon
  glow(ctx, W * 0.8, 330, 260, "rgba(220,228,255,0.9)", 0.55);
  ctx.fillStyle = "#f4f2e6";
  ctx.beginPath();
  ctx.arc(W * 0.8, 330, 64, 0, TAU);
  ctx.fill();
  // hills along the horizon, in two ranges
  for (const [lift, color, seed] of [[120, "#1e2548", "far"], [60, "#151a36", "near"]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(X0, vy + 4);
    for (let x = X0; x <= X1 + 40; x += 40) {
      const h = lift * (0.45 + 0.55 * (noise(x / 420, hash(seed) * 50) * 0.5 + 0.5));
      ctx.lineTo(x, vy - h);
    }
    ctx.lineTo(X1 + 40, vy + 4);
    ctx.closePath();
    ctx.fill();
  }
  // the road: asphalt to the vanishing point, its edges lined in white
  const bottom = Y1;
  const spread = (y: number) => (y - vy) / (bottom - vy);
  const edge = (side: number, y: number) => vx + side * (8 + spread(y) * 1500);
  ctx.fillStyle = "#59607e";
  ctx.beginPath();
  ctx.moveTo(edge(-1, vy), vy);
  ctx.lineTo(edge(1, vy), vy);
  ctx.lineTo(edge(1, bottom), bottom);
  ctx.lineTo(edge(-1, bottom), bottom);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#e8eaf2";
  for (const side of [-1, 1]) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(edge(side, vy) - side * 2, vy);
    ctx.lineTo(edge(side, bottom) - side * 60, bottom);
    ctx.stroke();
  }
  // the centre line in dashes that grow as they come near
  ctx.fillStyle = "#f2e6a8";
  for (let i = 0; i < 14; i += 1) {
    const k0 = (i + 0.15) / 14;
    const k1 = (i + 0.55) / 14;
    const y0 = vy + k0 ** 2.2 * (bottom - vy);
    const y1 = vy + k1 ** 2.2 * (bottom - vy);
    const w0 = 1 + spread(y0) * 26;
    const w1 = 1 + spread(y1) * 26;
    ctx.beginPath();
    ctx.moveTo(vx - w0, y0);
    ctx.lineTo(vx + w0, y0);
    ctx.lineTo(vx + w1, y1);
    ctx.lineTo(vx - w1, y1);
    ctx.closePath();
    ctx.fill();
  }
  // the guard rail down the near side: posts and a pale band
  const railAt = (k: number) => {
    const y = vy + k * (bottom - vy);
    return { x: edge(-1, y) - spread(y) * 240, y, s: spread(y) };
  };
  ctx.fillStyle = "#1a1f38";
  for (let i = 1; i < 26; i += 1) {
    const k = (i / 26) ** 2;
    const p = railAt(k);
    const h = 8 + p.s * 230;
    ctx.fillRect(p.x - (1 + p.s * 12), p.y - h, 2 + p.s * 24, h);
  }
  ctx.fillStyle = "#b8bed6";
  ctx.beginPath();
  const top0 = railAt(0);
  const top1 = railAt(1);
  ctx.moveTo(top0.x, top0.y - 8);
  ctx.lineTo(top1.x, top1.y - 230);
  ctx.lineTo(top1.x, top1.y - 140);
  ctx.lineTo(top0.x, top0.y - 4);
  ctx.closePath();
  ctx.fill();
  // poles and their sagging wires down the far side
  const poles: { x: number; top: number; y: number; s: number }[] = [];
  for (let i = 0; i < 9; i += 1) {
    const k = ((i + 0.6) / 9) ** 2.1;
    const y = vy + k * (bottom - vy) * 0.62;
    const s = spread(y);
    const x = edge(1, y) + 40 + s * 700;
    poles.push({ x, top: y - (60 + s * 1500), y, s });
  }
  ctx.strokeStyle = "#0f1328";
  for (const pole of poles) {
    ctx.lineWidth = 3 + pole.s * 30;
    ctx.beginPath();
    ctx.moveTo(pole.x, pole.y);
    ctx.lineTo(pole.x, pole.top);
    ctx.stroke();
    ctx.lineWidth = 2 + pole.s * 12;
    ctx.beginPath();
    ctx.moveTo(pole.x - (8 + pole.s * 110), pole.top + 6 + pole.s * 40);
    ctx.lineTo(pole.x + (8 + pole.s * 110), pole.top + 6 + pole.s * 40);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  for (const wire of [-1, 1]) {
    ctx.beginPath();
    for (const [i, pole] of poles.entries()) {
      const wx = pole.x + wire * (8 + pole.s * 100);
      const wy = pole.top + 6 + pole.s * 40;
      if (i === 0) {
        ctx.moveTo(wx, wy);
      } else {
        const prev = poles[i - 1] ?? pole;
        const px = prev.x + wire * (8 + prev.s * 100);
        const py = prev.top + 6 + prev.s * 40;
        ctx.quadraticCurveTo((px + wx) / 2, Math.max(py, wy) + 10 + pole.s * 60, wx, wy);
      }
    }
    ctx.stroke();
  }
  // one street lamp on the near verge, throwing a pool of light across the road
  const lx = vx - 900;
  ctx.fillStyle = "rgba(255,246,214,0.32)";
  ctx.beginPath();
  ctx.moveTo(lx + 150, 520);
  ctx.lineTo(lx + 210, 520);
  ctx.lineTo(lx + 760, 1560);
  ctx.lineTo(lx - 380, 1560);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#0f1328";
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(lx, 1500);
  ctx.lineTo(lx, 560);
  ctx.quadraticCurveTo(lx, 500, lx + 90, 505);
  ctx.lineTo(lx + 170, 510);
  ctx.stroke();
  glow(ctx, lx + 180, 524, 120, "rgba(255,248,220,1)", 0.9);
  ctx.fillStyle = "#fffbea";
  ctx.beginPath();
  ctx.ellipse(lx + 180, 520, 40, 14, 0, 0, TAU);
  ctx.fill();
};

const truck = (ctx: Ctx2D, p: number, time: number) => {
  fillAll(
    ctx,
    vertical(ctx, [
      [0, "#05060f"],
      [0.5, "#161a35"],
      [0.56, "#0b0c16"],
      [1, "#1c1d2a"],
    ])
  );
  // the wet road, a shade lighter than the dark round it, running to the horizon
  ctx.fillStyle = "#262a40";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 60, 1060);
  ctx.lineTo(W / 2 + 60, 1060);
  ctx.lineTo(W + 260, H);
  ctx.lineTo(-260, H);
  ctx.closePath();
  ctx.fill();
  // road markings rushing past
  ctx.strokeStyle = "#e9d27a";
  ctx.lineWidth = 16;
  for (let i = 0; i < 6; i += 1) {
    const k = (i / 6 + time * 1.4) % 1;
    const y = 1080 + k * k * 900;
    ctx.globalAlpha = k;
    ctx.beginPath();
    ctx.moveTo(W / 2, y);
    ctx.lineTo(W / 2, y + 30 + k * 120);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // the truck comes on, but stops short of filling the frame, so a still of any moment shows a truck
  const grow = easeOutCubic(p) ** 1.6;
  const s = 0.55 + grow * 0.75;
  const cy = 900 + grow * 90;
  const x0 = W / 2 - 330 * s;
  const cw = 660 * s;
  // the beams on the wet road
  ctx.fillStyle = "rgba(255,244,200,0.16)";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 260 * s, cy + 60 * s);
  ctx.lineTo(W / 2 + 260 * s, cy + 60 * s);
  ctx.lineTo(W / 2 + 620 * s, H);
  ctx.lineTo(W / 2 - 620 * s, H);
  ctx.closePath();
  ctx.fill();
  if (styleNow() === "manga") {
    inkedTruck(ctx, s, cy, x0, cw);
    rainOver(ctx, time);
    return;
  }
  // box and cab, a mid tone with a cold rim, so it stands off the night in any finish
  ctx.fillStyle = "#3b4264";
  ctx.fillRect(x0 + 40 * s, cy - 640 * s, cw - 80 * s, 200 * s);
  ctx.fillStyle = "#4a5378";
  ctx.fillRect(x0, cy - 470 * s, cw, 640 * s);
  ctx.strokeStyle = "#9aa8d8";
  ctx.lineWidth = Math.max(3, 7 * s);
  ctx.strokeRect(x0, cy - 470 * s, cw, 640 * s);
  // windscreen, lit from the dash, split down the middle
  ctx.fillStyle = "#8fa0d0";
  ctx.fillRect(x0 + 50 * s, cy - 430 * s, cw - 100 * s, 230 * s);
  ctx.fillStyle = "#4a5378";
  ctx.fillRect(W / 2 - 8 * s, cy - 430 * s, 16 * s, 230 * s);
  // grille
  ctx.fillStyle = "#23283e";
  ctx.fillRect(W / 2 - 150 * s, cy - 150 * s, 300 * s, 170 * s);
  ctx.strokeStyle = "#7c88b4";
  ctx.lineWidth = Math.max(2, 6 * s);
  for (let i = 1; i < 6; i += 1) {
    const gx = W / 2 - 150 * s + i * 50 * s;
    ctx.beginPath();
    ctx.moveTo(gx, cy - 140 * s);
    ctx.lineTo(gx, cy + 10 * s);
    ctx.stroke();
  }
  // bumper
  ctx.fillStyle = "#6a7398";
  ctx.fillRect(x0 - 20 * s, cy + 110 * s, cw + 40 * s, 70 * s);
  // headlights: two hard discs in a tight glow
  for (const side of [-1, 1]) {
    const hx = W / 2 + side * 235 * s;
    glow(ctx, hx, cy - 60 * s, 240 * s, "rgba(255,244,200,1)", 0.85);
    ctx.fillStyle = "#fffbe8";
    ctx.beginPath();
    ctx.arc(hx, cy - 60 * s, 58 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  rainOver(ctx, time);
};

const rainOver = (ctx: Ctx2D, time: number) => {
  ctx.strokeStyle = "rgba(200,220,255,0.35)";
  ctx.lineWidth = 3;
  const r = rng("rain");
  for (let i = 0; i < 70; i += 1) {
    const x = r() * (W + 400) - 200;
    const y = ((r() + time * (1.6 + r())) % 1) * (H + 200) - 100;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 22, y + 80);
    ctx.stroke();
  }
};

/**
 * The truck as a manga page inks it at night: a black mass cut out of the dark
 * by white rim lines, the windscreen a pale sheet with two glints, the grille
 * barred in white, and the headlights two hard white discs with a ring of
 * light tone, not a soft glow (a glow prints as a grey smear on a dot screen).
 */
const inkedTruck = (ctx: Ctx2D, s: number, cy: number, x0: number, cw: number) => {
  const rim = Math.max(3, 6 * s);
  const black = "#050508";
  const paper = "#ffffff";
  // the box over the cab, then the cab
  ctx.fillStyle = black;
  ctx.fillRect(x0 + 40 * s, cy - 640 * s, cw - 80 * s, 200 * s);
  ctx.fillRect(x0, cy - 470 * s, cw, 640 * s);
  ctx.strokeStyle = paper;
  ctx.lineWidth = rim;
  ctx.strokeRect(x0 + 40 * s, cy - 640 * s, cw - 80 * s, 200 * s);
  ctx.strokeRect(x0, cy - 470 * s, cw, 640 * s);
  // panel seams on the box, thin
  ctx.lineWidth = rim * 0.5;
  for (const k of [0.25, 0.5, 0.75]) {
    const x = x0 + 40 * s + (cw - 80 * s) * k;
    ctx.beginPath();
    ctx.moveTo(x, cy - 630 * s);
    ctx.lineTo(x, cy - 450 * s);
    ctx.stroke();
  }
  // windscreen: a pale sheet, the pillar down the middle, two glints across it
  ctx.fillStyle = "#c4cbe0";
  ctx.fillRect(x0 + 50 * s, cy - 430 * s, cw - 100 * s, 230 * s);
  ctx.strokeStyle = paper;
  ctx.lineWidth = rim;
  ctx.strokeRect(x0 + 50 * s, cy - 430 * s, cw - 100 * s, 230 * s);
  ctx.fillStyle = black;
  ctx.fillRect(W / 2 - 10 * s, cy - 430 * s, 20 * s, 230 * s);
  ctx.fillStyle = paper;
  for (const gx of [x0 + 110 * s, W / 2 + 70 * s]) {
    ctx.beginPath();
    ctx.moveTo(gx, cy - 205 * s);
    ctx.lineTo(gx + 40 * s, cy - 205 * s);
    ctx.lineTo(gx + 130 * s, cy - 425 * s);
    ctx.lineTo(gx + 90 * s, cy - 425 * s);
    ctx.closePath();
    ctx.fill();
  }
  // grille: white bars in a white frame
  ctx.strokeStyle = paper;
  ctx.lineWidth = rim * 0.8;
  ctx.strokeRect(W / 2 - 150 * s, cy - 150 * s, 300 * s, 170 * s);
  for (let i = 1; i < 6; i += 1) {
    const gx = W / 2 - 150 * s + i * 50 * s;
    ctx.beginPath();
    ctx.moveTo(gx, cy - 140 * s);
    ctx.lineTo(gx, cy + 10 * s);
    ctx.stroke();
  }
  // bumper: a band of light tone
  ctx.fillStyle = "#9aa0b8";
  ctx.fillRect(x0 - 20 * s, cy + 110 * s, cw + 40 * s, 70 * s);
  ctx.strokeStyle = paper;
  ctx.lineWidth = rim * 0.7;
  ctx.strokeRect(x0 - 20 * s, cy + 110 * s, cw + 40 * s, 70 * s);
  // headlights: a ring of light tone, then the hard white disc, then a cross of light
  for (const side of [-1, 1]) {
    const hx = W / 2 + side * 235 * s;
    const hy = cy - 60 * s;
    ctx.fillStyle = "#d6d8e4";
    ctx.beginPath();
    ctx.arc(hx, hy, 104 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.arc(hx, hy, 66 * s, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      const r = i % 2 === 0 ? 190 * s : 70 * s;
      ctx.lineTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r * 0.55);
    }
    ctx.closePath();
    ctx.fill();
  }
};

/** The great doors: the arch they hang in, and how far each leaf has swung. */
const DOOR = { left: 190, right: W - 190, top: 330, floor: 1420 };
const doorOpen = (swing: number) => easeOutCubic(clamp(swing * 1.6));

/** `shut` slams them in the first third of a second; a silhouette waits while they open; anyone else finds them open. */
const doorSwing = (shot: Shot, localT: number) => {
  if (shot.fx.includes("shut")) {
    // open until the second they are given, then slammed in a third of a second
    return (1 - clamp((localT - fxTime(shot, "shut")) / 0.3)) * 0.6;
  }
  if (shot.fx.includes("closed")) {
    return 0;
  }
  if (shot.fx.includes("ajar")) {
    // open far enough to show a head and a shoulder, and it moves: someone is behind it
    return 0.064 + Math.sin(localT * 2.1) * 0.006;
  }
  // whoever has their back to the lens, or is seen past in the foreground, is on this side of them
  const inside = (subject: Shot["subjects"][number]) =>
    subject.flags.includes("fg") || (subject.moves ?? []).some((move) => move.verb === "away" || move.verb === "flee");
  const beyond = shot.subjects.filter((subject) => !inside(subject));
  const waiting = beyond.length > 0 && beyond.every((subject) => subject.flags.includes("silhouette"));
  // they creak open over the first 1.4 s, slow to start, so the sound word has gone before whoever waits is seen whole
  return waiting ? clamp(localT / 1.4) ** 1.6 * 0.625 : 1;
};

/** Half the width of the gap between the leaves, in set pixels: what of a figure in the doorway can be seen. */
export const doorGap = (shot: Shot, localT: number) =>
  ((DOOR.right - DOOR.left) / 2) * 0.8 * doorOpen(doorSwing(shot, localT));

/** Where the doors' floor line is, for a shadow thrown through them. */
export const DOOR_FLOOR = DOOR.floor;

const doors = (ctx: Ctx2D, p: number, time: number) => {
  fillAll(
    ctx,
    vertical(ctx, [
      [0, "#120a22"],
      [0.6, "#2a1740"],
      [1, "#150b24"],
    ])
  );
  const open = doorOpen(p);
  const { left, right, top, floor } = DOOR;
  // light pouring through
  const lg = ctx.createLinearGradient(0, top, 0, floor);
  lg.addColorStop(0, "#ffffff");
  lg.addColorStop(1, "#bfe6ff");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(left, floor);
  ctx.lineTo(left, top + 180);
  ctx.arc(W / 2, top + 180, (right - left) / 2, Math.PI, 0);
  ctx.lineTo(right, floor);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  // each leaf swings on its jamb: open, it is seen nearly edge-on and still stands in the arch
  const leaf = (right - left) / 2;
  for (const side of [-1, 1]) {
    const wide = leaf * (1 - open * 0.8);
    const x = side < 0 ? left : right - wide;
    const g = ctx.createLinearGradient(x, 0, x + wide, 0);
    g.addColorStop(0, "#5a2a1c");
    g.addColorStop(0.5, "#8a4a2a");
    g.addColorStop(1, "#4a2016");
    ctx.fillStyle = g;
    ctx.fillRect(x, top - 200, wide, floor - top + 200);
    const inset = 40 * (wide / leaf);
    ctx.strokeStyle = "#e5b84a";
    ctx.lineWidth = 10;
    ctx.strokeRect(x + inset, top + 60, wide - inset * 2, 420);
    ctx.strokeRect(x + inset, top + 540, wide - inset * 2, 470);
    // the meeting edge and its handle
    const edge = side < 0 ? x + wide : x;
    ctx.fillStyle = "#2a100c";
    ctx.fillRect(edge - 5, top - 200, 10, floor - top + 200);
    ctx.fillStyle = "#e9c877";
    ctx.beginPath();
    ctx.ellipse(edge + side * 34 * (wide / leaf), top + 520, 15 * (wide / leaf) + 3, 44, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the floor the doors stand on
  ctx.fillStyle = "rgba(233,200,119,0.16)";
  ctx.fillRect(0, floor, W, Y1 - floor);
  ctx.fillStyle = "#e9c877";
  ctx.fillRect(0, floor - 5, W, 10);
  // frame
  ctx.strokeStyle = "#e9c877";
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(left, floor);
  ctx.lineTo(left, top + 180);
  ctx.arc(W / 2, top + 180, (right - left) / 2, Math.PI, 0);
  ctx.lineTo(right, floor);
  ctx.stroke();
  // light rays and floor spill
  if (open > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 9; i += 1) {
      const ang = -Math.PI / 2 + (i - 4) * 0.2 + Math.sin(time + i) * 0.03;
      ctx.beginPath();
      ctx.moveTo(W / 2, 900);
      ctx.lineTo(W / 2 + Math.cos(ang - 0.05) * 2200, 900 + Math.sin(ang - 0.05) * 2200);
      ctx.lineTo(W / 2 + Math.cos(ang + 0.05) * 2200, 900 + Math.sin(ang + 0.05) * 2200);
      ctx.closePath();
      ctx.fillStyle = `rgba(190,225,255,${0.1 * open})`;
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    const gap = open * leaf * 0.8;
    ctx.moveTo(W / 2 - gap, floor);
    ctx.lineTo(W / 2 + gap, floor);
    ctx.lineTo(W / 2 + gap * 2.6, Y1);
    ctx.lineTo(W / 2 - gap * 2.6, Y1);
    ctx.closePath();
    ctx.fillStyle = "rgba(200,232,255,0.4)";
    ctx.fill();
    glow(ctx, W / 2, 900, 900, "rgba(220,240,255,0.9)", 0.5 * open);
  }
};

const voidSpace = (ctx: Ctx2D, time: number) => {
  const g = ctx.createRadialGradient(W / 2, 860, 60, W / 2, 860, 1300);
  g.addColorStop(0, "#f6e9ff");
  g.addColorStop(0.25, "#9b6fe0");
  g.addColorStop(1, "#150a33");
  fillAll(ctx, g);
  ctx.save();
  ctx.translate(W / 2, 860);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 5;
  for (const [radius, speed, sides] of [
    [420, 0.25, 6],
    [330, -0.4, 3],
    [520, 0.12, 12],
  ] as const) {
    ctx.save();
    ctx.rotate(time * speed);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    for (let i = 0; i <= sides; i += 1) {
      const a = (i / sides) * TAU;
      ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  const r = rng("void");
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 90; i += 1) {
    ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(time * 2 + i));
    ctx.fillRect(r() * W, r() * H, 5, 5);
  }
  ctx.globalAlpha = 1;
};

const roses = (ctx: Ctx2D, time: number) => {
  fillAll(
    ctx,
    vertical(ctx, [
      [0, "#ffe9f1"],
      [0.5, "#ffc2d8"],
      [1, "#ff8fba"],
    ])
  );
  // screentone dots fading down the frame
  ctx.fillStyle = "#ffffff";
  for (let y = 0; y < 44; y += 1) {
    const size = 13 * (1 - y / 44);
    for (let x = 0; x < 26; x += 1) {
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(x * 46 + (y % 2) * 23 - 20, y * 46 - 40, size, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const r = rng("rosebg");
  for (let i = 0; i < 16; i += 1) {
    const x = r() * W;
    const y = r() * H;
    const drift = Math.sin(time * 0.6 + i) * 20;
    glow(ctx, x + drift, y, 90 + r() * 150, "rgba(255,255,255,0.9)", 0.55);
  }
};

const gloom = (ctx: Ctx2D, time: number) => {
  fillAll(
    ctx,
    vertical(ctx, [
      [0, "#0c0718"],
      [0.6, "#2c1650"],
      [1, "#4a2a78"],
    ])
  );
  const r = rng("gloom");
  ctx.strokeStyle = "rgba(170,140,255,0.4)";
  for (let i = 0; i < 46; i += 1) {
    const x = X0 + r() * (X1 - X0);
    const len = 200 + r() * 700;
    const y = ((r() + time * (0.08 + r() * 0.1)) % 1) * (H + 900) - 900;
    ctx.lineWidth = 2 + r() * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + len);
    ctx.stroke();
  }
};

const spotlight = (ctx: Ctx2D) => {
  fillAll(ctx, "#07050d");
  ctx.beginPath();
  ctx.moveTo(W / 2 - 90, Y0);
  ctx.lineTo(W / 2 + 90, Y0);
  ctx.lineTo(W / 2 + 620, 1500);
  ctx.lineTo(W / 2 - 620, 1500);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, 1500);
  g.addColorStop(0, "rgba(255,244,214,0.75)");
  g.addColorStop(1, "rgba(255,244,214,0.16)");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(W / 2, 1500, 620, 130, 0, 0, TAU);
  ctx.fillStyle = "rgba(255,240,200,0.4)";
  ctx.fill();
};

const sky = (ctx: Ctx2D, time: number) => {
  fillAll(
    ctx,
    vertical(ctx, [
      [0, "#8fc4ff"],
      [0.5, "#d6c8ff"],
      [0.8, "#ffd0e0"],
      [1, "#fff0d8"],
    ])
  );
  glow(ctx, 820, 420, 720, "rgba(255,255,255,0.95)", 0.8);
  const r = rng("sky");
  for (let i = 0; i < 7; i += 1) {
    const cx = ((r() * 1600 + time * (8 + r() * 14)) % 1600) - 260;
    const cy = 250 + r() * 1300;
    const s = 0.7 + r() * 1.1;
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    for (let b = 0; b < 6; b += 1) {
      ctx.beginPath();
      ctx.ellipse(cx + (b - 2.5) * 70 * s, cy - Math.sin(b * 1.3) * 26 * s, 90 * s, 54 * s, 0, 0, TAU);
      ctx.fill();
    }
  }
};

/**
 * The cathedral: a pale stone nave in daylight, one tall window of coloured glass over the
 * altar, candles down both sides. `lit` (0..1) is the sun breaking through.
 */
const GLASS = ["#c8433a", "#2f5fb8", "#e0a92e", "#3a9c78", "#7a4ab0", "#d9742e"];
const archPath = (ctx: Ctx2D, x: number, half: number, top: number, bottom: number) => {
  ctx.beginPath();
  ctx.moveTo(x - half, bottom);
  ctx.lineTo(x - half, top + half * 1.2);
  ctx.quadraticCurveTo(x - half, top + half * 0.16, x, top - half * 0.24);
  ctx.quadraticCurveTo(x + half, top + half * 0.16, x + half, top + half * 1.2);
  ctx.lineTo(x + half, bottom);
  ctx.closePath();
};

const cathedral = (ctx: Ctx2D, time: number, lit: number) => {
  const FLOOR = 1380;
  // pale stone in daylight: cool before the miracle, gold once the sun comes
  fillAll(ctx, vertical(ctx, [[0, "#b3a4d2"], [0.4, "#d4c2d0"], [0.72, "#e4cfb4"], [1, "#d2bab6"]]));
  // the vault: ribs fanning up from the columns
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      ctx.strokeStyle = i % 2 === 0 ? "rgba(150,134,190,0.55)" : "rgba(255,250,240,0.7)";
      ctx.lineWidth = 12 - i * 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 + side * (300 + i * 150), 620);
      ctx.quadraticCurveTo(W / 2 + side * (280 + i * 150), 60 - i * 50, W / 2, -220 - i * 40);
      ctx.stroke();
    }
  }
  // side aisles: tall arches falling back into cool shade
  for (const side of [-1, 1]) {
    for (let i = 1; i >= 0; i -= 1) {
      const x = W / 2 + side * (470 + i * 240);
      archPath(ctx, x, 104, 470 + i * 60, FLOOR);
      ctx.fillStyle = vertical(ctx, [[0, "#7468ac"], [0.6, "#9a8cc4"], [1, "#c2b2d2"]]);
      ctx.fill();
      ctx.strokeStyle = "#fbf4ea";
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.strokeStyle = "rgba(128,110,170,0.6)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  // the apse: a deep arch that frames the great window
  const wx = W / 2;
  const top = 300;
  const bottom = 1200;
  const half = 250;
  archPath(ctx, wx, half + 64, top - 70, FLOOR);
  ctx.fillStyle = vertical(ctx, [[0, "#8f80c0"], [0.6, "#b3a2d0"], [1, "#d0bcd0"]]);
  ctx.fill();
  ctx.strokeStyle = "#fdf7ee";
  ctx.lineWidth = 20;
  ctx.stroke();
  ctx.strokeStyle = "rgba(128,110,170,0.7)";
  ctx.lineWidth = 3;
  ctx.stroke();
  // the window: leaded panes with the sky behind them
  ctx.save();
  archPath(ctx, wx, half, top, bottom);
  ctx.clip();
  ctx.fillStyle = vertical(ctx, [[0, "#bfe4ff"], [0.6, "#f4fbff"], [1, "#fff4d6"]]);
  ctx.fillRect(wx - half, top - 80, half * 2, bottom - top + 80);
  const r = rng("glass");
  const cols = 6;
  const rows = 13;
  const pw = (half * 2) / cols;
  const ph = (bottom - top + 80) / rows;
  for (let cx = 0; cx < cols; cx += 1) {
    for (let cy = 0; cy < rows; cy += 1) {
      ctx.fillStyle = GLASS[Math.floor(r() * GLASS.length)] ?? "#c8433a";
      // the border panes carry the colour; the middle stays light
      const edge = cx === 0 || cx === cols - 1 || cy < 2 || cy > rows - 3;
      ctx.globalAlpha = (edge ? 0.78 : 0.3 + 0.3 * r()) * (1 - lit * 0.25);
      ctx.fillRect(wx - half + cx * pw, top - 80 + cy * ph, pw + 1, ph + 1);
    }
  }
  ctx.globalAlpha = 1;
  // a pale figure in the glass, arms open
  ctx.fillStyle = "rgba(255,250,232,0.92)";
  ctx.beginPath();
  ctx.ellipse(wx, top + 250, 46, 54, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(wx - 190, top + 380);
  ctx.quadraticCurveTo(wx, top + 300, wx + 190, top + 380);
  ctx.lineTo(wx + 120, bottom);
  ctx.lineTo(wx - 120, bottom);
  ctx.closePath();
  ctx.fill();
  // a halo of gold glass behind the figure's head
  ctx.strokeStyle = "rgba(240,190,80,0.9)";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(wx, top + 250, 84, 0, TAU);
  ctx.stroke();
  // the leading
  ctx.strokeStyle = "#6f5f8f";
  ctx.lineWidth = 5;
  for (let cx = 1; cx < cols; cx += 1) {
    ctx.beginPath();
    ctx.moveTo(wx - half + cx * pw, top - 80);
    ctx.lineTo(wx - half + cx * pw, bottom);
    ctx.stroke();
  }
  for (let cy = 1; cy < rows; cy += 1) {
    ctx.beginPath();
    ctx.moveTo(wx - half, top - 80 + cy * ph);
    ctx.lineTo(wx + half, top - 80 + cy * ph);
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(255,250,225,${0.12 + lit * 0.5})`;
  ctx.fillRect(wx - half, top - 80, half * 2, bottom - top + 80);
  ctx.restore();
  archPath(ctx, wx, half, top, bottom);
  ctx.strokeStyle = "#fdf7ee";
  ctx.lineWidth = 22;
  ctx.stroke();
  ctx.strokeStyle = "#8a78b0";
  ctx.lineWidth = 4;
  ctx.stroke();
  // the sill under the glass
  ctx.fillStyle = "#fdf7ee";
  ctx.fillRect(wx - half - 40, bottom - 6, half * 2 + 80, 34);
  ctx.fillStyle = "rgba(128,110,170,0.5)";
  ctx.fillRect(wx - half - 40, bottom + 28, half * 2 + 80, 10);
  glow(ctx, wx, 700, 900, "rgba(255,246,220,0.3)", 0.5 + lit * 0.5);
  // columns: lit on the window side, lavender in shade, with capitals and bases
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i += 1) {
      const x = W / 2 + side * (356 + i * 240);
      const g = ctx.createLinearGradient(x - 50, 0, x + 50, 0);
      g.addColorStop(side < 0 ? 1 : 0, "#fffaf0");
      g.addColorStop(0.45, "#efe4e6");
      g.addColorStop(side < 0 ? 0 : 1, "#b9abd4");
      ctx.fillStyle = g;
      ctx.fillRect(x - 46, Y0, 92, FLOOR + 80 - Y0);
      // fluting
      ctx.strokeStyle = "rgba(140,122,180,0.35)";
      ctx.lineWidth = 3;
      for (const dx of [-22, 0, 22]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, Y0);
        ctx.lineTo(x + dx, FLOOR + 60);
        ctx.stroke();
      }
      for (const [y, h, wd] of [[560, 44, 132], [604, 18, 108], [FLOOR + 40, 26, 116], [FLOOR + 66, 44, 144]] as const) {
        ctx.fillStyle = "#fdf7ee";
        ctx.fillRect(x - wd / 2, y, wd, h);
        ctx.fillStyle = "rgba(128,110,170,0.45)";
        ctx.fillRect(x - wd / 2, y + h - 7, wd, 7);
      }
      // a long banner on each inner column
      if (i === 0) {
        ctx.fillStyle = "#3f62c4";
        ctx.beginPath();
        ctx.moveTo(x - 38, 640);
        ctx.lineTo(x + 38, 640);
        ctx.lineTo(x + 38, 1090);
        ctx.lineTo(x, 1150);
        ctx.lineTo(x - 38, 1090);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#f0c860";
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.fillStyle = "#f0c860";
        ctx.beginPath();
        ctx.arc(x, 860, 17, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(30,30,110,0.25)";
        ctx.fillRect(side < 0 ? x - 38 : x + 8, 644, 30, 450);
      }
    }
  }
  // the floor: pale tiles running back to the altar, carrying the window's colours
  ctx.fillStyle = vertical(ctx, [[0, "#fbeedd"], [0.7, "#f6e6d6"], [1, "#e2cfd6"]]);
  ctx.fillRect(X0, FLOOR, X1 - X0, Y1 - FLOOR);
  ctx.save();
  ctx.beginPath();
  ctx.rect(X0, FLOOR, X1 - X0, Y1 - FLOOR);
  ctx.clip();
  const vanish = FLOOR - 520;
  for (let row = 0; row < 9; row += 1) {
    const y0 = FLOOR + (row / 9) ** 1.7 * (Y1 - FLOOR);
    const y1 = FLOOR + ((row + 1) / 9) ** 1.7 * (Y1 - FLOOR);
    for (let col = -9; col < 9; col += 1) {
      if ((row + col) % 2 === 0) {
        continue;
      }
      const at = (c: number, y: number) => wx + (c * 130 * (y - vanish)) / (FLOOR - vanish + 260);
      ctx.fillStyle = "rgba(222,176,168,0.42)";
      ctx.beginPath();
      ctx.moveTo(at(col, y0), y0);
      ctx.lineTo(at(col + 1, y0), y0);
      ctx.lineTo(at(col + 1, y1), y1);
      ctx.lineTo(at(col, y1), y1);
      ctx.closePath();
      ctx.fill();
    }
  }
  // the glass thrown across the stone
  const spill = rng("spill");
  // the window's own grid of panes, laid down the floor and pulled to one side by the sun
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      ctx.fillStyle = GLASS[Math.floor(spill() * GLASS.length)] ?? "#c8433a";
      ctx.globalAlpha = (col === 0 || col === 5 || row === 0 ? 0.34 : 0.14) + lit * 0.14;
      const y0 = FLOOR + 40 + row * 86;
      const y1 = y0 + 78;
      const at = (c: number, y: number) => wx - 90 + (c - 3) * (64 + (y - FLOOR) * 0.16) + (y - FLOOR) * 0.5;
      ctx.beginPath();
      ctx.moveTo(at(col, y0) + 4, y0);
      ctx.lineTo(at(col + 1, y0) - 4, y0);
      ctx.lineTo(at(col + 1, y1) - 4, y1);
      ctx.lineTo(at(col, y1) + 4, y1);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // where wall meets floor
  ctx.fillStyle = "rgba(128,110,170,0.4)";
  ctx.fillRect(X0, FLOOR - 4, X1 - X0, 8);
  // a blue runner up the aisle
  ctx.fillStyle = "#4a6cc8";
  ctx.beginPath();
  ctx.moveTo(wx - 150, FLOOR);
  ctx.lineTo(wx + 150, FLOOR);
  ctx.lineTo(wx + 330, Y1);
  ctx.lineTo(wx - 330, Y1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#f0c860";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(wx - 150, FLOOR);
  ctx.lineTo(wx - 330, Y1);
  ctx.moveTo(wx + 150, FLOOR);
  ctx.lineTo(wx + 330, Y1);
  ctx.stroke();
  // candles
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const x = W / 2 + side * (250 + i * 30);
      const y = 1300 - i * 22;
      ctx.fillStyle = "#c9a04a";
      ctx.fillRect(x - 3, y + 50, 6, FLOOR - y - 40);
      ctx.fillStyle = "#fffaf0";
      ctx.fillRect(x - 7, y, 14, 56);
      const flick = 0.75 + 0.25 * Math.sin(time * 9 + i * 1.7 + side);
      glow(ctx, x, y - 12, 60, "rgba(255,214,130,0.8)", flick);
      ctx.fillStyle = "#ffb44a";
      ctx.beginPath();
      ctx.ellipse(x, y - 12, 6, 14 * flick, 0, 0, TAU);
      ctx.fill();
    }
  }
  // daylight slanting in: faint always, a flood once the sun comes
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 7; i += 1) {
    const x0 = wx - half + (i + 0.5) * ((half * 2) / 7);
    const spread = (i - 3) * 190 + Math.sin(time * 0.6 + i) * 24;
    const g = ctx.createLinearGradient(x0, top, x0 + spread, H);
    g.addColorStop(0, `rgba(255,240,190,${0.05 + 0.5 * lit})`);
    g.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - 28, top + 60);
    ctx.lineTo(x0 + 28, top + 60);
    ctx.lineTo(x0 + spread + 150, H + 200);
    ctx.lineTo(x0 + spread - 150, H + 200);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (lit > 0) {
    ctx.fillStyle = `rgba(255,214,140,${lit * 0.14})`;
    ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  }
};

/** One white lily, seen from above: six pointed petals about a gold heart. */
const lily = (ctx: Ctx2D, x: number, y: number, r: number, turn: number) => {
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.strokeStyle = "rgba(128,116,176,0.75)";
  for (let i = 0; i < 6; i += 1) {
    const a = turn + (i / 6) * TAU;
    ctx.fillStyle = i % 2 === 0 ? "#fffdf6" : "#ece6f6";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a - 0.5) * r * 0.62, y + Math.sin(a - 0.5) * r * 0.62, x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.quadraticCurveTo(x + Math.cos(a + 0.5) * r * 0.62, y + Math.sin(a + 0.5) * r * 0.62, x, y);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "#e9b53a";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.17, 0, TAU);
  ctx.fill();
};

const WOOD = { lit: "#93495c", mid: "#6a2c40", deep: "#451828", ink: "#260c18", gold: "#edc463", goldDeep: "#a9782c" };

const quad = (ctx: Ctx2D, pts: (readonly [number, number])[]) => {
  ctx.beginPath();
  for (const [i, [x, y]] of pts.entries()) {
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
};

/**
 * A coffin on a draped bier, seen side-on. The origin is the middle of the foot of the
 * coffin; it is 880 wide before `s`. `lift` (0..1) throws the lid up at the near end,
 * as if something under it had struck it.
 */
const casket = (ctx: Ctx2D, cx: number, baseY: number, s: number, lift: number) => {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(s, s);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // the bier: a dark cloth falling in folds to the floor
  ctx.fillStyle = "rgba(30,18,60,0.4)";
  ctx.beginPath();
  ctx.ellipse(0, 250, 520, 34, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-476, -6);
  ctx.lineTo(476, -6);
  ctx.lineTo(492, 226);
  for (let i = 7; i >= 0; i -= 1) {
    const x0 = -492 + (i + 0.5) * 123;
    ctx.quadraticCurveTo(x0 + 30, 262, x0 - 61.5, 226);
  }
  ctx.closePath();
  ctx.fillStyle = "#3b2c66";
  ctx.fill();
  ctx.save();
  ctx.clip();
  // folds: a shaded side to each fall of the cloth
  for (let i = 0; i < 8; i += 1) {
    const x0 = -492 + i * 123;
    ctx.fillStyle = "#2a1e50";
    quad(ctx, [[x0 + 70, -6], [x0 + 123, -6], [x0 + 123, 270], [x0 + 92, 270]]);
    ctx.fill();
    ctx.fillStyle = "rgba(150,132,214,0.32)";
    quad(ctx, [[x0 + 14, -6], [x0 + 30, -6], [x0 + 22, 270], [x0 + 6, 270]]);
    ctx.fill();
  }
  // the shadow the coffin throws on its own cloth
  ctx.fillStyle = "rgba(20,10,44,0.5)";
  ctx.fillRect(-500, -6, 1000, 34);
  ctx.restore();
  ctx.strokeStyle = "#1c1238";
  ctx.lineWidth = 6;
  ctx.stroke();
  // a gold band near the hem
  ctx.strokeStyle = WOOD.gold;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-486, 176);
  ctx.lineTo(486, 176);
  ctx.stroke();

  // the body of the coffin
  const body: (readonly [number, number])[] = [[-430, -240], [430, -240], [412, -8], [-412, -8]];
  quad(ctx, body);
  ctx.fillStyle = WOOD.mid;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = WOOD.deep;
  ctx.fillRect(-440, -92, 880, 90);
  ctx.fillStyle = "rgba(255,214,190,0.16)";
  ctx.fillRect(-440, -240, 880, 16);
  // three sunk panels, each with a lit lip below and a shadow above
  for (const px of [-282, 0, 282]) {
    ctx.fillStyle = WOOD.deep;
    ctx.beginPath();
    ctx.roundRect(px - 118, -214, 236, 170, 14);
    ctx.fill();
    ctx.fillStyle = "#57202f";
    ctx.beginPath();
    ctx.roundRect(px - 118, -200, 236, 156, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,190,170,0.35)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px - 104, -46);
    ctx.lineTo(px + 104, -46);
    ctx.stroke();
  }
  ctx.restore();
  quad(ctx, body);
  ctx.strokeStyle = WOOD.ink;
  ctx.lineWidth = 6;
  ctx.stroke();
  // the foot moulding
  ctx.fillStyle = WOOD.deep;
  ctx.beginPath();
  ctx.roundRect(-444, -30, 888, 30, 6);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = WOOD.gold;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-436, -22);
  ctx.lineTo(436, -22);
  ctx.stroke();
  // the brass rail and its brackets
  for (const bx of [-330, -110, 110, 330]) {
    ctx.fillStyle = WOOD.goldDeep;
    ctx.beginPath();
    ctx.roundRect(bx - 15, -148, 30, 46, 6);
    ctx.fill();
    ctx.fillStyle = WOOD.gold;
    ctx.beginPath();
    ctx.arc(bx, -134, 9, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = WOOD.ink;
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(-362, -108);
  ctx.lineTo(362, -108);
  ctx.stroke();
  ctx.strokeStyle = WOOD.gold;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,250,220,0.8)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-356, -111);
  ctx.lineTo(356, -111);
  ctx.stroke();

  // the dark under the lid: all that shows of the inside
  ctx.fillStyle = "#07040c";
  quad(ctx, [[-432, -252 - lift * 70], [432, -252], [432, -236], [-432, -236]]);
  ctx.fill();

  // the lid, hinged at the far end
  ctx.save();
  ctx.translate(446, -240);
  ctx.rotate(lift * 0.075);
  ctx.translate(-446, 240);
  const slope: (readonly [number, number])[] = [[-446, -266], [446, -266], [404, -352], [-404, -352]];
  const crown: (readonly [number, number])[] = [[-404, -352], [404, -352], [372, -394], [-372, -394]];
  quad(ctx, slope);
  ctx.fillStyle = WOOD.mid;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = WOOD.deep;
  ctx.fillRect(-460, -296, 920, 34);
  // a long shine along the slope, broken once
  ctx.fillStyle = "rgba(255,226,214,0.42)";
  quad(ctx, [[-360, -338], [60, -338], [70, -324], [-368, -324]]);
  ctx.fill();
  quad(ctx, [[96, -338], [210, -338], [216, -324], [104, -324]]);
  ctx.fill();
  ctx.restore();
  quad(ctx, slope);
  ctx.strokeStyle = WOOD.ink;
  ctx.lineWidth = 6;
  ctx.stroke();
  quad(ctx, crown);
  ctx.fillStyle = WOOD.lit;
  ctx.fill();
  ctx.stroke();
  // the lip of the lid, with its gold line
  ctx.fillStyle = WOOD.deep;
  ctx.beginPath();
  ctx.roundRect(-452, -270, 904, 28, 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = WOOD.gold;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-442, -256);
  ctx.lineTo(442, -256);
  ctx.stroke();
  // a spray of lilies laid on the lid, tied with a pale ribbon
  const r = rng("lilies");
  ctx.strokeStyle = "#2f6b4a";
  ctx.lineWidth = 7;
  for (let i = 0; i < 9; i += 1) {
    const lx = -250 + i * 62;
    ctx.fillStyle = i % 2 === 0 ? "#3f8a5c" : "#2f6b4a";
    ctx.beginPath();
    ctx.ellipse(lx, -382 - (i % 3) * 8, 46, 13, -0.5 + r() * 1, 0, TAU);
    ctx.fill();
  }
  for (const [lx, ly, lr] of [[-216, -404, 40], [-128, -420, 46], [-34, -408, 42], [56, -424, 48], [150, -406, 42], [236, -396, 34], [-80, -384, 30], [104, -384, 30]] as const) {
    lily(ctx, lx, ly, lr, r() * TAU);
  }
  // the ribbon that ties them: a bow and two tails down the slope
  ctx.fillStyle = "#f4ecff";
  ctx.strokeStyle = "rgba(128,116,176,0.8)";
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    quad(ctx, [[296, -384], [296 + side * 44, -408], [296 + side * 50, -366]]);
    ctx.fill();
    ctx.stroke();
    quad(ctx, [[290 + side * 4, -380], [302 + side * 4, -380], [310 + side * 30, -306], [292 + side * 30, -318]]);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(296, -384, 10, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
};

/** The same nave dressed for a funeral: mourning cloth on the columns, a dark runner, the coffin before the altar. */
const funeral = (ctx: Ctx2D, time: number) => {
  cathedral(ctx, time, 0);
  const FLOOR = 1380;
  // mourning cloth over the banners
  for (const side of [-1, 1]) {
    const x = W / 2 + side * 356;
    ctx.fillStyle = "#231a3c";
    ctx.beginPath();
    ctx.moveTo(x - 42, 636);
    ctx.lineTo(x + 42, 636);
    ctx.lineTo(x + 42, 1094);
    ctx.lineTo(x, 1156);
    ctx.lineTo(x - 42, 1094);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#cfc6ea";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = "rgba(150,132,214,0.3)";
    ctx.fillRect(side < 0 ? x + 10 : x - 34, 642, 24, 450);
    lily(ctx, x, 850, 30, 0.3);
  }
  // the runner goes dark
  ctx.fillStyle = "#33254f";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 150, FLOOR);
  ctx.lineTo(W / 2 + 150, FLOOR);
  ctx.lineTo(W / 2 + 330, Y1);
  ctx.lineTo(W / 2 - 330, Y1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#cfc6ea";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 150, FLOOR);
  ctx.lineTo(W / 2 - 330, Y1);
  ctx.moveTo(W / 2 + 150, FLOOR);
  ctx.lineTo(W / 2 + 330, Y1);
  ctx.stroke();
  // the day is grey: the colour comes down a step
  ctx.fillStyle = "rgba(58,50,104,0.2)";
  ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  casket(ctx, W / 2, FLOOR + 20, 0.52, 0);
  glow(ctx, W / 2, FLOOR - 120, 420, "rgba(255,244,214,0.26)");
};

let naveBack: HTMLCanvasElement | null = null;

/** Seconds into the shot at which the lid is struck from below. */
const KNOCKS = [0.06, 0.36, 0.66, 1.36, 1.66, 1.96];

/** How far the lid is thrown at `t`: each knock kicks it and it drops back. */
export const lidLift = (t: number) => {
  let lift = 0;
  for (const at of KNOCKS) {
    if (t >= at) {
      lift = Math.max(lift, Math.exp(-(t - at) * 8));
    }
  }
  return lift;
};

/** The coffin up close, the nave soft and dark behind it. Its lid jumps to each knock. */
const coffin = (ctx: Ctx2D, localT: number, time: number) => {
  if (!naveBack) {
    // the nave is painted once, small, and blown up: it should be out of focus
    naveBack = document.createElement("canvas");
    naveBack.width = 270;
    naveBack.height = 480;
    const back = naveBack.getContext("2d");
    if (back) {
      back.scale(0.25, 0.25);
      back.translate(W / 2, 1240);
      back.scale(1.9, 1.9);
      back.translate(-W / 2, -1240);
      funeral(back, 0);
    }
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(naveBack, X0, Y0 + 300, X1 - X0, ((X1 - X0) * 480) / 270);
  fillAll(ctx, vertical(ctx, [[0, "rgba(26,18,58,0.62)"], [0.5, "rgba(40,28,80,0.5)"], [1, "rgba(22,14,50,0.74)"]]));
  // the floor under the bier
  ctx.fillStyle = vertical(ctx, [[0, "rgba(30,20,62,0)"], [0.72, "rgba(30,20,62,0)"], [0.8, "#2a1e52"], [1, "#1a1238"]]);
  ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  // candles either side, burning behind it
  for (const [x, y] of [[96, 850], [984, 850], [214, 910], [866, 910]] as const) {
    ctx.fillStyle = "#b08a3c";
    ctx.fillRect(x - 5, y + 96, 10, 700);
    ctx.fillStyle = "#fbf3e2";
    ctx.fillRect(x - 13, y, 26, 100);
    const flick = 0.78 + 0.22 * Math.sin(time * 9 + x);
    glow(ctx, x, y - 22, 190, "rgba(255,206,120,0.55)", flick);
    ctx.fillStyle = "#ffb44a";
    ctx.beginPath();
    ctx.ellipse(x, y - 24, 11, 26 * flick, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#fff6d0";
    ctx.beginPath();
    ctx.ellipse(x, y - 16, 5, 12 * flick, 0, 0, TAU);
    ctx.fill();
  }
  const lift = lidLift(localT);
  const jolt = Math.sin(localT * 90) * lift * 5;
  glow(ctx, W / 2, 1130, 760, "rgba(255,236,200,0.2)");
  casket(ctx, W / 2 + jolt, 1420 - lift * 5, 1.1, lift);
  // the blow shows where the lid parts: short bright strokes and a breath of dust
  if (lift > 0.04) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = `rgba(255,252,236,${Math.min(1, lift * 1.3)})`;
    for (let i = 0; i < 9; i += 1) {
      const a = -Math.PI * (0.08 + (i / 8) * 0.84);
      const ox = 150 + (i % 3) * 46;
      const oy = 1140 - lift * 40;
      const r0 = 26 + (1 - lift) * 70;
      const r1 = r0 + 40 + (i % 2) * 34;
      ctx.lineWidth = 9 - (i % 3) * 2;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * r0, oy + Math.sin(a) * r0 * 0.8);
      ctx.lineTo(ox + Math.cos(a) * r1, oy + Math.sin(a) * r1 * 0.8);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(226,214,255,${lift * 0.26})`;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(60 + i * 84 + (i % 2) * 22, 1150 + (i % 3) * 16 - (1 - lift) * 44, 20 + (i % 3) * 9 + (1 - lift) * 30, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // the corners fall off into the dark
  const edge = ctx.createRadialGradient(W / 2, 1130, 420, W / 2, 1130, 1250);
  edge.addColorStop(0, "rgba(10,6,30,0)");
  edge.addColorStop(1, "rgba(10,6,30,0.72)");
  ctx.fillStyle = edge;
  ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
};

/** A hospital ward at night: a dim corridor, a curtain, a monitor tracing a heartbeat. */
const ward = (ctx: Ctx2D, time: number) => {
  const FLOOR = 1420;
  // a night ward with the lights on low: pale teal walls, a dark window, one bed bay
  fillAll(ctx, vertical(ctx, [[0, "#9fc0cf"], [0.5, "#c4dcde"], [1, "#a9c6cf"]]));
  // ceiling: tiles and two strip lights running away from us
  ctx.fillStyle = "#dbe9ea";
  ctx.fillRect(X0, Y0, X1 - X0, 330 - Y0);
  ctx.strokeStyle = "rgba(110,150,170,0.4)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i += 1) {
    const x = W / 2 + (i - 4) * 150;
    ctx.beginPath();
    ctx.moveTo(x, 330);
    ctx.lineTo(W / 2 + (i - 4) * 420, Y0);
    ctx.stroke();
  }
  for (const y of [120, 240]) {
    ctx.beginPath();
    ctx.moveTo(X0, y);
    ctx.lineTo(X1, y);
    ctx.stroke();
  }
  for (const [x, w] of [[W / 2 - 250, 300], [W / 2 + 190, 220]] as const) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, 200, w, 34);
    glow(ctx, x + w / 2, 217, w, "rgba(220,246,255,0.7)", 0.85 + 0.15 * Math.sin(time * 17 + x));
  }
  ctx.fillStyle = "rgba(70,110,140,0.45)";
  ctx.fillRect(X0, 326, X1 - X0, 10);
  // the window: night outside, a few lit windows across the street
  const wx = 600;
  const wy = 470;
  ctx.fillStyle = "#1c2c50";
  ctx.fillRect(wx, wy, 420, 520);
  const r = rng("ward-city");
  for (let i = 0; i < 26; i += 1) {
    ctx.fillStyle = r() > 0.4 ? "rgba(255,222,150,0.9)" : "rgba(160,200,255,0.7)";
    ctx.fillRect(wx + 20 + r() * 370, wy + 220 + r() * 270, 14, 20);
  }
  ctx.fillStyle = "#f4f0d8";
  ctx.beginPath();
  ctx.arc(wx + 320, wy + 96, 38, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#f6fbfb";
  ctx.lineWidth = 22;
  ctx.strokeRect(wx, wy, 420, 520);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(wx + 210, wy);
  ctx.lineTo(wx + 210, wy + 520);
  ctx.stroke();
  ctx.fillStyle = "#f6fbfb";
  ctx.fillRect(wx - 30, wy + 520, 480, 30);
  ctx.fillStyle = "rgba(70,110,140,0.4)";
  ctx.fillRect(wx - 30, wy + 550, 480, 10);
  // the bed bay: a curtain on its rail
  ctx.fillStyle = "#8a9aa6";
  ctx.fillRect(X0, 400, 560 - X0, 12);
  ctx.fillStyle = "#f2c8c0";
  ctx.fillRect(X0, 412, 470 - X0, FLOOR - 470);
  for (let x = X0 + 30; x < 470; x += 62) {
    ctx.fillStyle = "rgba(190,110,120,0.35)";
    ctx.beginPath();
    ctx.moveTo(x, 412);
    ctx.lineTo(x + 26, 412);
    ctx.lineTo(x + 34, FLOOR - 58);
    ctx.lineTo(x + 4, FLOOR - 58);
    ctx.closePath();
    ctx.fill();
  }
  // the monitor on its stand, the trace still running
  const mx = 660;
  const my = 1060;
  ctx.fillStyle = "#7f93a2";
  ctx.fillRect(mx + 140, my + 200, 20, FLOOR - my - 200);
  ctx.fillRect(mx + 80, FLOOR - 16, 140, 16);
  ctx.fillStyle = "#e9f1f2";
  ctx.beginPath();
  ctx.roundRect(mx - 14, my - 14, 328, 228, 18);
  ctx.fill();
  ctx.fillStyle = "#10202c";
  ctx.fillRect(mx, my, 300, 200);
  ctx.strokeStyle = "#5cf29a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i <= 270; i += 6) {
    const k = (i / 270 + time * 0.55) % 1;
    const beat = k > 0.42 && k < 0.5 ? Math.sin((k - 0.42) * 39.3 * 2) * 56 : 0;
    const x = mx + 15 + i;
    const y = my + 104 - beat;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
  // skirting and a floor that carries the strip lights
  ctx.fillStyle = "#6f8fa2";
  ctx.fillRect(X0, FLOOR - 26, X1 - X0, 26);
  ctx.fillStyle = vertical(ctx, [[0, "#cfe0e2"], [0.74, "#cfe0e2"], [1, "#b2c8d2"]]);
  ctx.fillRect(X0, FLOOR, X1 - X0, Y1 - FLOOR);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  for (const [x, w] of [[W / 2 - 260, 320], [W / 2 + 200, 240]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR + 60);
    ctx.lineTo(x + w, FLOOR + 60);
    ctx.lineTo(x + w + 60, FLOOR + 230);
    ctx.lineTo(x - 60, FLOOR + 230);
    ctx.closePath();
    ctx.fill();
  }
  // night: the whole room sits under a cool blue
  ctx.fillStyle = "rgba(60,90,160,0.16)";
  ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
};


/** Chalk on a blackboard: a few lines of writing, the same every frame. */
const chalk = (ctx: Ctx2D, x: number, y: number, w: number, rows: number) => {
  ctx.strokeStyle = "rgba(240,244,236,0.75)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (let row = 0; row < rows; row += 1) {
    const len = w * (0.45 + hash(`chalk${row}`) * 0.5);
    ctx.beginPath();
    for (let i = 0; i <= 12; i += 1) {
      const px = x + (len * i) / 12;
      const py = y + row * 62 + Math.sin(i * 2.3 + row) * 7;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
  }
};

/** An academy classroom in the afternoon: the blackboard at the left, tall windows at the right, desks along the wall. */
const classroom = (ctx: Ctx2D, time: number) => {
  const FLOOR = 1400;
  const CORNER = 400;
  fillAll(ctx, vertical(ctx, [[0, "#eadfca"], [0.6, "#f3e9d6"], [1, "#dccbb0"]]));
  // ceiling and its edge
  ctx.fillStyle = "#f8f2e6";
  ctx.fillRect(X0, Y0, X1 - X0, 300 - Y0);
  ctx.fillStyle = "rgba(120,96,70,0.5)";
  ctx.fillRect(X0, 296, X1 - X0, 10);
  // the front wall sits a tone darker than the window wall, and they meet in a corner
  ctx.fillStyle = "rgba(120,96,70,0.14)";
  ctx.fillRect(X0, 306, CORNER - X0, FLOOR - 306);
  ctx.fillStyle = "rgba(90,70,50,0.5)";
  ctx.fillRect(CORNER - 3, 306, 6, FLOOR - 306);
  // blackboard, its frame and chalk tray
  ctx.fillStyle = "#8a6a48";
  ctx.fillRect(X0, 500, CORNER - 60 - X0, 520);
  ctx.fillStyle = "#2f4a40";
  ctx.fillRect(X0, 520, CORNER - 80 - X0, 470);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(X0, 520, CORNER - 80 - X0, 120);
  chalk(ctx, -120, 610, 380, 5);
  ctx.fillStyle = "#6a4e34";
  ctx.fillRect(X0, 1020, CORNER - 40 - X0, 22);
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(210, 1008, 44, 12);
  ctx.fillStyle = "#e89aa6";
  ctx.fillRect(270, 1008, 30, 12);
  // tall windows: sky, slow clouds, the top of a tree
  for (let i = 0; i < 3; i += 1) {
    const x = CORNER + 70 + i * 330;
    const y = 400;
    const w = 270;
    const h = 660;
    ctx.fillStyle = vertical(ctx, [[0.2, "#a9d4f2"], [0.56, "#eef8ff"]]);
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    for (let c = 0; c < 2; c += 1) {
      const cx = x + ((hash(`cloud${i}${c}`) * w + time * 6) % (w + 240)) - 120;
      const cy = y + 110 + c * 170 + hash(`cy${i}${c}`) * 60;
      for (const [dx, r] of [[-60, 38], [0, 56], [64, 42]] as const) {
        ctx.beginPath();
        ctx.ellipse(cx + dx, cy, r * 1.3, r * 0.7, 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.fillStyle = "#86b48a";
    for (let leaf = 0; leaf < 5; leaf += 1) {
      ctx.beginPath();
      ctx.arc(x + leaf * 70 - 10, y + h - 40 - hash(`leaf${i}${leaf}`) * 110, 86, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = "#7a5c40";
    ctx.lineWidth = 14;
    ctx.strokeRect(x, y, w, h);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.moveTo(x, y + h * 0.36);
    ctx.lineTo(x + w, y + h * 0.36);
    ctx.stroke();
    ctx.fillStyle = "#8a6a48";
    ctx.fillRect(x - 18, y + h, w + 36, 22);
  }
  // panelling under the windows
  ctx.fillStyle = "rgba(150,116,80,0.3)";
  ctx.fillRect(X0, 1130, X1 - X0, FLOOR - 1130);
  ctx.fillStyle = "rgba(90,70,50,0.45)";
  ctx.fillRect(X0, 1126, X1 - X0, 8);
  // the floor: boards running away from us
  ctx.fillStyle = "#c9a877";
  ctx.fillRect(X0, FLOOR, X1 - X0, Y1 - FLOOR);
  ctx.strokeStyle = "rgba(110,80,48,0.45)";
  ctx.lineWidth = 4;
  for (let i = -9; i <= 9; i += 1) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 120, FLOOR);
    ctx.lineTo(W / 2 + i * 330, Y1);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(90,66,40,0.55)";
  ctx.fillRect(X0, FLOOR - 4, X1 - X0, 10);
  // afternoon sun through the windows, laid across the boards
  ctx.fillStyle = "rgba(255,248,214,0.42)";
  for (let i = 0; i < 3; i += 1) {
    const x = CORNER + 70 + i * 330;
    ctx.beginPath();
    ctx.moveTo(x - 40, FLOOR + 16);
    ctx.lineTo(x + 230, FLOOR + 16);
    ctx.lineTo(x + 40, FLOOR + 330);
    ctx.lineTo(x - 330, FLOOR + 330);
    ctx.closePath();
    ctx.fill();
  }
  // a row of desks and chairs against the wall, seen from the side
  for (let i = 0; i < 4; i += 1) {
    const x = CORNER + 40 + i * 250;
    const top = FLOOR - 196;
    ctx.fillStyle = "#5c4a40";
    ctx.fillRect(x + 12, top, 12, 214);
    ctx.fillRect(x + 150, top, 12, 214);
    ctx.fillRect(x + 12, FLOOR - 40, 150, 10);
    ctx.fillStyle = "#b98f5e";
    ctx.fillRect(x + 10, top + 18, 156, 56);
    ctx.fillStyle = "#e2c08a";
    ctx.fillRect(x, top, 176, 20);
    // the chair behind it
    ctx.fillStyle = "#5c4a40";
    ctx.fillRect(x + 196, top - 120, 10, 338);
    ctx.fillRect(x + 196, FLOOR - 96, 60, 10);
    ctx.fillRect(x + 250, FLOOR - 96, 10, 114);
    ctx.fillStyle = "#b98f5e";
    ctx.fillRect(x + 190, top - 122, 22, 84);
  }
};

/**
 * The academy courtyard under the old clock tower. `toll` is how long ago the
 * bell was struck, in seconds, or less than zero while it hangs still; `force`
 * is 1 for a full toll, less for a small chime, and under 0.3 for a stir that
 * rocks the bell without ringing it.
 */
const courtyard = (ctx: Ctx2D, time: number, toll: number, force: number) => {
  const GROUND = 1400;
  const cx = W / 2;
  fillAll(ctx, vertical(ctx, [[0, "#86bde8"], [0.45, "#cfe6f6"], [0.72, "#fbead4"]]));
  ctx.fillStyle = "#ffffff";
  for (let c = 0; c < 4; c += 1) {
    const x = ((hash(`sky${c}`) * 1500 + time * 9) % 1700) - 300;
    const y = 240 + c * 150;
    for (const [dx, r] of [[-90, 50], [0, 78], [96, 56]] as const) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y, r * 1.4, r * 0.62, 0, 0, TAU);
      ctx.fill();
    }
  }
  // the school behind the tower: two long wings with rows of windows
  ctx.fillStyle = "#eadcc4";
  ctx.fillRect(X0, 930, X1 - X0, GROUND - 930);
  ctx.fillStyle = "#8a5560";
  ctx.fillRect(X0, 890, X1 - X0, 46);
  ctx.fillStyle = "rgba(96,70,84,0.5)";
  ctx.fillRect(X0, 934, X1 - X0, 8);
  for (let row = 0; row < 2; row += 1) {
    for (let i = -2; i < 9; i += 1) {
      const x = 20 + i * 150;
      if (x > cx - 250 && x < cx + 170) {
        continue;
      }
      ctx.fillStyle = "#5f7f9c";
      ctx.fillRect(x, 990 + row * 190, 84, 120);
      ctx.strokeStyle = "#7a5c50";
      ctx.lineWidth = 7;
      ctx.strokeRect(x, 990 + row * 190, 84, 120);
      ctx.beginPath();
      ctx.moveTo(x + 42, 990 + row * 190);
      ctx.lineTo(x + 42, 1110 + row * 190);
      ctx.stroke();
    }
  }
  // the tower
  const half = 150;
  // the belfry sits below the banner pinned across the top of the frame
  const top = 430;
  ctx.fillStyle = "#f1e5d0";
  ctx.fillRect(cx - half, top, half * 2, GROUND - top);
  ctx.fillStyle = "rgba(120,92,96,0.2)";
  ctx.fillRect(cx + half - 70, top, 70, GROUND - top);
  ctx.strokeStyle = "#6a4c54";
  ctx.lineWidth = 8;
  ctx.strokeRect(cx - half, top, half * 2, GROUND - top + 20);
  ctx.fillStyle = "#8a5560";
  ctx.fillRect(cx - half - 22, top + 260, half * 2 + 44, 26);
  ctx.fillRect(cx - half - 22, top - 14, half * 2 + 44, 26);
  // its roof and finial
  ctx.beginPath();
  ctx.moveTo(cx - half - 40, top - 12);
  ctx.lineTo(cx, top - 300);
  ctx.lineTo(cx + half + 40, top - 12);
  ctx.closePath();
  ctx.fillStyle = "#7a4652";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#e2b84a";
  ctx.beginPath();
  ctx.arc(cx, top - 312, 16, 0, TAU);
  ctx.fill();
  // the belfry: an open arch with the bell hanging in it
  const by = top + 44;
  ctx.fillStyle = "#3a2c44";
  ctx.beginPath();
  ctx.moveTo(cx - 92, by + 200);
  ctx.lineTo(cx - 92, by + 70);
  ctx.arc(cx, by + 70, 92, Math.PI, 0);
  ctx.lineTo(cx + 92, by + 200);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const rung = toll >= 0;
  // a stir rocks the bell hard and slowly without a note: it has to read on a phone with the sound off
  const stir = force < 0.3;
  const amp = stir ? 0.35 : 0.5 * force;
  const decay = stir ? 1.1 : force < 1 ? 2.2 : 0.8;
  const swing = rung ? Math.sin(toll * (stir ? 5 : 7.5)) * Math.exp(-toll * decay) * amp : 0;
  ctx.save();
  ctx.translate(cx, by + 6);
  ctx.rotate(swing);
  ctx.fillStyle = "#e9bd4c";
  ctx.strokeStyle = "#6a4a14";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-16, 18);
  ctx.quadraticCurveTo(-30, 96, -66, 150);
  ctx.lineTo(66, 150);
  ctx.quadraticCurveTo(30, 96, 16, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff3c4";
  ctx.fillRect(-34, 126, 68, 10);
  ctx.fillStyle = "#6a4a14";
  ctx.beginPath();
  ctx.arc(-swing * 70, 162, 15, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the clock: a white face, twelve marks, two hands
  const ky = top + 490;
  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  ctx.arc(cx, ky, 112, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = "#3a2c44";
  ctx.lineWidth = 6;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 84, ky + Math.sin(a) * 84);
    ctx.lineTo(cx + Math.cos(a) * 98, ky + Math.sin(a) * 98);
    ctx.stroke();
  }
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, ky);
  ctx.lineTo(cx, ky - 76);
  ctx.moveTo(cx, ky);
  ctx.lineTo(cx + 46, ky + 28);
  ctx.stroke();
  // the door at its foot
  ctx.fillStyle = "#6a4c54";
  ctx.beginPath();
  ctx.moveTo(cx - 62, GROUND);
  ctx.lineTo(cx - 62, GROUND - 150);
  ctx.arc(cx, GROUND - 150, 62, Math.PI, 0);
  ctx.lineTo(cx + 62, GROUND);
  ctx.closePath();
  ctx.fill();
  // trees at either side, blossom in them
  for (const side of [-1, 1]) {
    const tx = cx + side * 470;
    ctx.fillStyle = "#6a4c54";
    ctx.fillRect(tx - 18, 1120, 36, GROUND - 1120);
    for (const [dx, dy, r] of [[-110, 0, 130], [0, -90, 160], [110, 10, 130], [0, 60, 150]] as const) {
      ctx.fillStyle = "#c98a9c";
      ctx.beginPath();
      ctx.arc(tx + dx, 1010 + dy, r, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.beginPath();
    ctx.arc(tx - 40, 930, 90, 0, TAU);
    ctx.fill();
  }
  // paving, and the path that runs to the tower door
  ctx.fillStyle = "#dccfb8";
  ctx.fillRect(X0, GROUND, X1 - X0, Y1 - GROUND);
  ctx.fillStyle = "#efe6d4";
  ctx.beginPath();
  ctx.moveTo(cx - 70, GROUND);
  ctx.lineTo(cx + 70, GROUND);
  ctx.lineTo(cx + 420, Y1);
  ctx.lineTo(cx - 420, Y1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(120,96,84,0.4)";
  ctx.lineWidth = 4;
  for (let i = -8; i <= 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 140, GROUND);
    ctx.lineTo(cx + i * 420, Y1);
    ctx.stroke();
  }
  for (const y of [GROUND + 60, GROUND + 170, GROUND + 340]) {
    ctx.beginPath();
    ctx.moveTo(X0, y);
    ctx.lineTo(X1, y);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(96,70,84,0.5)";
  ctx.fillRect(X0, GROUND - 4, X1 - X0, 10);
  // falling petals
  ctx.fillStyle = "#f7c6d2";
  for (let p = 0; p < 16; p += 1) {
    const px = (hash(`px${p}`) * (W + 300) + Math.sin(time * 0.8 + p) * 50 + time * 20) % (W + 300) - 150;
    const py = (hash(`py${p}`) * 1700 + time * (70 + hash(`pv${p}`) * 60)) % 1700;
    ctx.beginPath();
    ctx.ellipse(px, py, 11, 6, time * 2 + p, 0, TAU);
    ctx.fill();
  }
  // the bell is heard: rings of sound spread from the belfry, in ink so every finish prints them; a stir is not heard
  if (rung && force >= 0.3) {
    const last = force < 1 ? 0.9 : 1.7;
    for (let k = 0; k < (force < 1 ? 1 : 3); k += 1) {
      const age = toll - k * 0.38;
      if (age > 0 && age < last) {
        const fade = 1 - age / last;
        ctx.strokeStyle = `rgba(74,30,60,${(0.8 * fade).toFixed(3)})`;
        ctx.lineWidth = (14 * fade + 4) * (force < 1 ? 0.6 : 1);
        ctx.setLineDash([120, 46]);
        ctx.lineDashOffset = k * 60;
        ctx.beginPath();
        ctx.arc(cx, by + 110, 120 + age * 520 * (force < 1 ? 0.5 : 1), 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    glow(ctx, cx, by + 110, 300 * force, "rgba(255,240,180,0.9)", clamp(1 - toll / 1.2) * 0.8);
  }
};

export const drawBackground = (ctx: Ctx2D, shot: Shot, localT: number, time: number) => {
  const p = clamp(localT / Math.max(shot.duration, 0.001));
  if (isTownSet(shot.location)) {
    // the one-shot's sets: inked line and flat tone, in town.ts
    drawTownSet(ctx, shot.location, { x0: X0, x1: X1, y0: Y0, y1: Y1 }, shot.fx, p);
    return;
  }
  switch (shot.location) {
    case "ballroom":
      ballroom(ctx, time);
      break;
    case "office":
      office(ctx, time);
      break;
    case "classroom":
      classroom(ctx, time);
      break;
    case "courtyard":
      if (shot.fx.includes("toll")) {
        courtyard(ctx, time, localT - fxTime(shot, "toll"), 1);
      } else {
        const bell = shot.fx.includes("chime") ? "chime" : "stir";
        courtyard(ctx, time, shot.fx.includes(bell) ? localT - fxTime(shot, bell) : -1, bell === "chime" ? 0.4 : 0.25);
      }
      break;
    case "cathedral":
      cathedral(ctx, time, shot.fx.includes("godrays") ? clamp(localT / 0.9) : 0);
      break;
    case "funeral":
      funeral(ctx, time);
      break;
    case "coffin":
      coffin(ctx, localT, time);
      break;
    case "ward":
      ward(ctx, time);
      break;
    case "road":
      road(ctx, time);
      break;
    case "truck":
      truck(ctx, p, time);
      break;
    case "cab":
      cab(ctx, time);
      break;
    case "doors":
      doors(ctx, doorSwing(shot, localT), time);
      break;
    case "void":
      voidSpace(ctx, time);
      break;
    case "roses":
      roses(ctx, time);
      break;
    case "gloom":
      gloom(ctx, time);
      break;
    case "spotlight":
      spotlight(ctx);
      break;
    case "sky":
      sky(ctx, time);
      break;
    case "white":
      fillAll(ctx, "#ffffff");
      break;
    case "black":
      fillAll(ctx, "#08060e");
      break;
    default: {
      const hue = Math.floor(hash(shot.location) * 360);
      fillAll(
        ctx,
        vertical(ctx, [
          [0, `hsl(${hue} 45% 78%)`],
          [1, `hsl(${(hue + 40) % 360} 50% 52%)`],
        ])
      );
    }
  }
};

/** Does the set have a counter that someone standing back (`far`) is behind? */
export const setHasFront = (shot: Shot) => hasSetFront(shot.location);

/** The counter of such a set, to be painted again over whoever stands behind it, under the same lens as the set. */
export const drawSetFront = (ctx: Ctx2D, shot: Shot) => {
  drawTownFront(ctx, shot.location);
};

/** A gasping crowd of nobles for reaction shots. */
const CROWD_HAIR: [string, string, string, string][] = [
  ["#5a443a", "#3c2c26", "#8f7868", "#20140f"],
  ["#d9c08a", "#b4945a", "#f6ecc8", "#6e5630"],
  ["#8a5a48", "#643c30", "#b98a76", "#3a2018"],
  ["#c9c4d8", "#a29ab8", "#f4f2fa", "#5a4f72"],
  ["#3a3a4c", "#262634", "#70708a", "#0c0c14"],
];
const CROWD_CLOTH: [string, string][] = [
  ["#6b5a8a", "#4a3c66"],
  ["#4a5f8a", "#334466"],
  ["#8a5066", "#643648"],
  ["#4f7a72", "#365850"],
  ["#8a744a", "#645232"],
];

/** What mourners wear. */
const MOURNING: [string, string][] = [
  ["#2f2c3c", "#1d1b28"],
  ["#3b3548", "#272230"],
  ["#2e3546", "#1e2331"],
  ["#42323e", "#2b2029"],
];

const FAIR_HAIR = [
  ["#c9a878", "#a07e4e", "#f0dcb0", "#5a4020"],
  ["#b98a6a", "#8e6244", "#e6c4a4", "#4e3020"],
  ["#d8d2c4", "#aaa394", "#ffffff", "#5c5648"],
];

/** A gasping bystander, built from the same rig and the same drawn heads as the cast. */
type Cut = Pick<Look, "back" | "bangs" | "sides">;

/** Haircuts for the girls of a school crowd. */
const GIRL_CUTS: Cut[] = [
  { back: "bob", bangs: "hime", sides: "locks" },
  { back: "long", bangs: "swept", sides: "locks" },
  { back: "bun", bangs: "wispy", sides: "none" },
  { back: "nape", bangs: "fluffy", sides: "locks" },
  { back: "long", bangs: "hime", sides: "none" },
];
/** ...and for the boys, all short at the back: Felix's fair hair is the only boy's grown to the nape */
const BOY_CUTS: Cut[] = [
  { back: "short", bangs: "parted", sides: "none" },
  { back: "short", bangs: "messy", sides: "none" },
  { back: "short", bangs: "fluffy", sides: "none" },
  { back: "short", bangs: "wispy", sides: "none" },
];

/** A student in the crowd: the academy uniform, their own head of hair. */
const student = (seed: string): Look => {
  const place = Number(seed.split(":").at(-1) ?? 0);
  const row = seed.slice(0, seed.lastIndexOf(":"));
  // boys and girls go in pairs along a row (boy, girl, girl, boy, boy...), so that neighbours turned
  // to each other in twos are a boy and a girl, and each sex faces both ways down the row
  const male = (Math.floor((place + 1) / 2) + Math.floor(hash(`${row}m`) * 2)) % 2 === 0;
  const base = (male ? LOOK_TABLE.schoolboy : LOOK_TABLE.schoolgirl) as Look;
  // neighbours never share a cut or a colour: both step through their list by place in the row
  const cuts = male ? BOY_CUTS : GIRL_CUTS;
  const style = cuts[(place + Math.floor(hash(`${row}s`) * cuts.length)) % cuts.length] ?? cuts[0];
  const list = male ? CROWD_HAIR : FAIR_HAIR;
  const hair = list[(place + Math.floor(hash(`${row}h`) * list.length)) % list.length] ?? list[0];
  return {
    ...base,
    ...style,
    male,
    extra: true,
    extras: [],
    hair: hair?.[0] ?? base.hair,
    hairShade: hair?.[1] ?? base.hairShade,
    hairLight: hair?.[2] ?? base.hairLight,
    hairLine: hair?.[3] ?? base.hairLine,
  };
};

const bystander = (seed: string, mourning: boolean, school = false): Look => {
  if (school) {
    return student(seed);
  }
  const base = LOOK_TABLE.extra as Look;
  // neighbours in a row never share a head of hair: step through the list by place in the row
  const place = Number(seed.split(":").at(-1) ?? 0);
  const row = seed.slice(0, seed.lastIndexOf(":"));
  const hair = CROWD_HAIR[(place + Math.floor(hash(`${row}h`) * CROWD_HAIR.length)) % CROWD_HAIR.length] ?? CROWD_HAIR[0];
  const wardrobe = mourning ? MOURNING : CROWD_CLOTH;
  const cloth = wardrobe[Math.floor(hash(`${seed}c`) * wardrobe.length)] ?? wardrobe[0];
  // nor a build: men and women alternate along a row, and so do their cuts
  const male = (place + Math.floor(hash(`${row}m`) * 2)) % 2 === 0;
  const pick = (Math.floor(place / 2) + Math.floor(hash(`${row}s`) * 2)) % 2 === 0 ? 0.8 : 0.2;
  const style: Pick<Look, "back" | "bangs" | "sides"> = male
    ? { back: "short", bangs: pick > 0.5 ? "parted" : "messy", sides: "none" }
    : { back: pick > 0.5 ? "bob" : "long", bangs: pick > 0.25 ? "hime" : "swept", sides: "locks" };
  const fair = FAIR_HAIR[(place + Math.floor(hash(`${row}f`) * FAIR_HAIR.length)) % FAIR_HAIR.length] ?? FAIR_HAIR[0];
  const elder = hash(`${seed}e`) > 0.72;
  // the dowager's head is Madam Vale's alone: in the pews it read as her
  return {
    ...base,
    ...style,
    male,
    design: male ? "counsel" : "lady",
    age: elder ? 0.9 : 0.4,
    // nobody in the pews wears the lawyer's glasses or the widow's black hair: a mourner must not read as a lead
    extras: [],
    ...(male ? { age: 0.8 } : {}),
    hair: (male ? hair?.[0] : fair?.[0]) ?? base.hair,
    hairShade: (male ? hair?.[1] : fair?.[1]) ?? base.hairShade,
    hairLight: (male ? hair?.[2] : fair?.[2]) ?? base.hairLight,
    hairLine: (male ? hair?.[3] : fair?.[3]) ?? base.hairLine,
    cloth: cloth?.[0] ?? base.cloth,
    clothShade: cloth?.[1] ?? base.clothShade,
  };
};

/** The faces a crowd wears around the one it was asked for: a room of people never all pull the same one. */
const CROWD_MOODS: Record<string, string[]> = {
  shock: ["shock", "talk", "cold", "shock", "cold"],
  panic: ["panic", "shock", "panic", "shock"],
};
/** ...and a schoolyard's, for the faces it pulls at its classmates */
const SCHOOL_MOODS: Record<string, string[]> = {
  smirk: ["smirk", "smile", "smirk", "happy", "smile"],
  happy: ["happy", "smile", "happy", "blush", "smile"],
};

/** One face of a crowd, never quite its neighbour's: brows, lids and irises each a little their own. */
const ownFace = (spec: ExprSpec, seed: string): ExprSpec => ({
  ...spec,
  brow: spec.brow + (hash(`${seed}b`) - 0.5) * 0.3,
  browUp: spec.browUp + (hash(`${seed}r`) - 0.5) * 0.2,
  open: spec.open * (0.88 + hash(`${seed}o`) * 0.24),
  iris: spec.iris * (0.9 + hash(`${seed}i`) * 0.2),
});

/** A row of desks in front of a row of the class, so the class reads as sitting at them. */
/** How far a sitting figure's head drops, in head radii, and where its desk top is. */
const SIT_DROP = 3.8;
const deskTop = (row: { y: number; u: number }) => row.y + 30 + row.u * 7.7;

const deskRow = (ctx: Ctx2D, row: { y: number; u: number; n: number }) => {
  const pitch = (W + 160) / row.n;
  const top = deskTop(row);
  for (let i = 0; i < row.n; i += 1) {
    const x = (i + 0.5) * pitch - 80;
    const w = pitch * 0.84;
    ctx.fillStyle = "#5c4a40";
    ctx.fillRect(x - w / 2 + row.u * 0.2, top, row.u * 0.3, row.u * 6.3);
    ctx.fillRect(x + w / 2 - row.u * 0.5, top, row.u * 0.3, row.u * 6.3);
    ctx.fillStyle = "#b98f5e";
    ctx.fillRect(x - w / 2 + row.u * 0.1, top + row.u * 0.3, w - row.u * 0.2, row.u * 2.2);
    ctx.fillStyle = "#e2c08a";
    ctx.fillRect(x - w / 2, top, w, row.u * 0.5);
    ctx.strokeStyle = "#4a3830";
    ctx.lineWidth = Math.max(2, row.u * 0.06);
    ctx.strokeRect(x - w / 2, top, w, row.u * 0.5);
  }
};

const CROWD_ROWS_WIDE = [
  { y: 760, u: 36, n: 9 },
  { y: 716, u: 48, n: 7 },
];
const CROWD_ROWS = [
  { y: 780, u: 84, n: 5 },
  { y: 1000, u: 112, n: 4 },
];

/**
 * A crowd in two rows. `part` picks the back row (people too far off to have
 * faces), the front row, or both. `crowd(panic, reach)` is a crowd running:
 * everyone turns for the door, some with an arm out ahead of them, and the rows
 * slide out of frame as the shot goes on.
 */
export const drawCrowd = (ctx: Ctx2D, shot: Shot, time: number, part: "all" | "back" | "front" = "all") => {
  const lead = shot.subjects.find((subject) => subject.id === "crowd");
  const running = lead?.pose === "reach";
  const since = Math.max(0, time - shot.start);
  // a chain of faces, `happy>panic@0.3`, turns the whole crowd at its second (an untimed stage lands on its share of the shot)
  const chain = lead?.exprs ?? (lead?.expr2 ? [{ name: lead.expr }, { name: lead.expr2 }] : []);
  const turned = chain.filter((beat, i) => i === 0 || (beat.at ?? (shot.duration * i) / chain.length) <= since).at(-1)?.name;
  const mood = turned ?? lead?.expr ?? "shock";
  const school = shot.location === "courtyard" || shot.location === "classroom";
  const moods = (school ? SCHOOL_MOODS[mood] : undefined) ?? CROWD_MOODS[mood] ?? [mood];
  // behind leads in a wide shot the crowd stands on their floor, at their size and smaller
  const wideCast = shot.framing === "WS" && shot.subjects.some((s) => s.id !== "crowd");
  for (const [ri, row] of (wideCast ? CROWD_ROWS_WIDE : CROWD_ROWS).entries()) {
    const back = ri === 0;
    if ((part === "back" && !back) || (part === "front" && back)) {
      continue;
    }
    // a class sits: each figure drops by a thigh and is cut off at its desk top
    const seated = shot.location === "classroom" && !running;
    ctx.save();
    if (seated) {
      ctx.beginPath();
      ctx.rect(X0, Y0, X1 - X0, deskTop(row) + row.u * 0.2 - Y0);
      ctx.clip();
    }
    for (let i = 0; i < row.n + (running ? 2 : 0); i += 1) {
      const seed = `${shot.index}:${ri}:${i}`;
      const expr = back ? mood : (moods[Math.floor(hash(`${seed}x`) * moods.length)] ?? mood);
      const spec = EXPRESSIONS[expr] ?? EXPRESSIONS.neutral;
      if (!spec) {
        continue;
      }
      const u = row.u * (back ? 1 : 0.86 + hash(`${seed}u`) * 0.3);
      // running, the row keeps coming in at one side as it leaves at the other
      const flee = running ? (220 + hash(`${seed}v`) * 160) * since : 0;
      const x = ((i + 0.5) / row.n) * (W + 160) - 80 + (hash(seed) - 0.5) * 60 - flee;
      const bob = Math.sin(time * (running ? 15 : 9) + hash(seed) * 6) * (running ? 12 : 5);
      // students stand with their feet on one line, so a bigger one is a taller one and not a nearer one
      const tall = school && !back ? (u - row.u) * 7 : 0;
      const y = row.y + hash(`${seed}y`) * 60 + bob + (seated ? u * SIT_DROP : 0) - tall;
      // standing, neighbours turn to each other to whisper; running, everyone faces the door
      const whisper = (i % 2 === 0 ? 1 : -1) * (0.3 + hash(`${seed}t`) * 0.3);
      const pose = running && (back || hash(`${seed}p`) > 0.3) ? "reach" : "idle";
      // a runner leans into the run: the whole figure tips about its hips toward the door
      ctx.save();
      if (running) {
        ctx.translate(x, y + u * 4);
        ctx.rotate(-0.26 - hash(`${seed}l`) * 0.12);
        ctx.translate(-x, -(y + u * 4));
      }
      drawCharacter(
        ctx,
        {
          subject: { id: seed, expr, pose, flags: [] },
          x,
          y,
          u,
          turn: running ? -0.85 : whisper,
        },
        styleLook(bystander(seed, shot.location === "funeral" || shot.location === "coffin", school)),
        {
          time,
          talking: false,
          // a runner's mouth is open: a shut one on a leaning body is a queue, not a stampede
          spec: running
            ? // a runner's face is all fright: brows up and in, eyes wide, mouth open
              { ...spec, brow: -0.9, browUp: 0.6, open: 1.3, mouth: "grit", sweat: true, tilt: (spec.tilt ?? 0) + (hash(`${seed}k`) - 0.5) * 0.16 + 0.1 }
            : { ...(school ? ownFace(spec, seed) : spec), tilt: (spec.tilt ?? 0) + (hash(`${seed}k`) - 0.5) * 0.16 },
          silhouette: back && part !== "all",
          seed,
        }
      );
      ctx.restore();
    }
    ctx.restore();
    if (seated) {
      deskRow(ctx, row);
    }
    // each row sits in a little more haze than the one in front
    if (back && styleNow() === "cel") {
      ctx.fillStyle = "rgba(255,226,190,0.3)";
      ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    }
  }
};
