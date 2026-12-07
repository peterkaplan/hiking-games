import { H, W } from "../engine/layout";
import type { Shot } from "../engine/types";
import { clamp, fxTime, hash, rng, TAU } from "../engine/util";
import { printing } from "./style";

type Ctx2D = CanvasRenderingContext2D;

const star = (ctx: Ctx2D, x: number, y: number, r: number, rot: number) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const rr = i % 2 === 0 ? r : r * 0.16;
    const a = rot + (i / 8) * TAU;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
};

export const drawSparkles = (ctx: Ctx2D, seed: number, time: number) => {
  const r = rng(`sparkle${seed}`);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i += 1) {
    const x = r() * W;
    const y = r() * H * 0.82;
    const size = 16 + r() * 46;
    const phase = r() * TAU;
    const tw = Math.max(0, Math.sin(time * (2.2 + r() * 2.4) + phase));
    if (tw < 0.05) {
      continue;
    }
    const g = ctx.createRadialGradient(x, y, 0, x, y, size * 1.2);
    g.addColorStop(0, `rgba(255,250,220,${0.55 * tw})`);
    g.addColorStop(1, "rgba(255,250,220,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - size * 1.2, y - size * 1.2, size * 2.4, size * 2.4);
    ctx.fillStyle = `rgba(255,255,255,${tw})`;
    star(ctx, x, y, size * tw, 0);
  }
  ctx.restore();
};

export const drawBokeh = (ctx: Ctx2D, seed: number, time: number, tint: string) => {
  const r = rng(`bokeh${seed}`);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 14; i += 1) {
    const x = r() * W + Math.sin(time * 0.4 + i) * 24;
    const y = r() * H - ((time * (12 + r() * 20)) % 200);
    const size = 24 + r() * 70;
    ctx.globalAlpha = 0.04 + r() * 0.08;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

export const drawPetals = (ctx: Ctx2D, seed: number, time: number) => {
  const r = rng(`petal${seed}`);
  for (let i = 0; i < 34; i += 1) {
    const speed = 0.1 + r() * 0.14;
    const k = (r() + time * speed) % 1;
    const x = r() * (W + 300) - 150 + Math.sin(time * 1.4 + i) * 60 - k * 160;
    const y = k * (H + 200) - 100;
    const size = 16 + r() * 22;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * (1 + r() * 2) + i);
    ctx.scale(1, 0.55 + 0.4 * Math.sin(time * 3 + i));
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.bezierCurveTo(size, -size * 0.6, size * 0.7, size * 0.8, 0, size);
    ctx.bezierCurveTo(-size * 0.7, size * 0.8, -size, -size * 0.6, 0, -size);
    ctx.fillStyle = i % 3 === 0 ? "#fff0f5" : "#ff9ebf";
    ctx.globalAlpha = 0.9;
    ctx.fill();
    ctx.restore();
  }
};

const rose = (ctx: Ctx2D, x: number, y: number, size: number, rot: number) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // leaves
  ctx.fillStyle = "#3f8f5f";
  for (const a of [0.6, 2.4, 4.3]) {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(size * 0.7, 0);
    ctx.quadraticCurveTo(size * 1.3, -size * 0.5, size * 1.75, 0);
    ctx.quadraticCurveTo(size * 1.3, size * 0.5, size * 0.7, 0);
    ctx.fill();
    ctx.restore();
  }
  const rings: [number, number, string][] = [
    [1, 7, "#c2183f"],
    [0.74, 6, "#de2b55"],
    [0.5, 5, "#f04a70"],
    [0.28, 4, "#ff7a98"],
  ];
  for (const [k, petals, color] of rings) {
    for (let i = 0; i < petals; i += 1) {
      const a = (i / petals) * TAU + k * 2;
      ctx.beginPath();
      ctx.ellipse(
        Math.cos(a) * size * k * 0.42,
        Math.sin(a) * size * k * 0.42,
        size * k * 0.62,
        size * k * 0.48,
        a,
        0,
        TAU
      );
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "rgba(110,8,36,0.55)";
      ctx.lineWidth = size * 0.035;
      ctx.stroke();
    }
  }
  ctx.restore();
};

export const drawRoseCorners = (ctx: Ctx2D, seed: number, time: number) => {
  const r = rng(`roses${seed}`);
  const spots: [number, number][] = [
    [60, 520],
    [210, 430],
    [-10, 720],
    [1030, 1180],
    [900, 1290],
    [1090, 980],
    [1010, 470],
    [70, 1250],
  ];
  for (const [i, [x, y]] of spots.entries()) {
    const size = 86 + r() * 70;
    const sway = Math.sin(time * 1.1 + i) * 0.06;
    const grow = clamp(time * 3 - i * 0.12 + 1);
    rose(ctx, x, y, size * grow, r() * TAU + sway);
  }
};

export const drawFocusLines = (
  ctx: Ctx2D,
  cx: number,
  cy: number,
  seed: number,
  time: number,
  color: string
) => {
  // re-seed several times a second so the lines jitter like cel animation
  const r = rng(`lines${seed}:${Math.floor(time * 12)}`);
  ctx.fillStyle = color;
  const count = 70;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * TAU + r() * 0.05;
    const inner = 430 + r() * 260;
    const half = 0.006 + r() * 0.016;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a - half) * 2600, cy + Math.sin(a - half) * 2600);
    ctx.lineTo(cx + Math.cos(a + half) * 2600, cy + Math.sin(a + half) * 2600);
    ctx.closePath();
    ctx.fill();
  }
};

export const drawHearts = (ctx: Ctx2D, seed: number, time: number) => {
  const r = rng(`hearts${seed}`);
  for (let i = 0; i < 12; i += 1) {
    const k = (r() + time * (0.12 + r() * 0.1)) % 1;
    const x = r() * W + Math.sin(time * 2 + i) * 30;
    const y = H * 0.85 - k * H * 0.8;
    const s = 22 + r() * 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.fillStyle = "#ff5c8d";
    ctx.beginPath();
    ctx.moveTo(0, s * 0.9);
    ctx.bezierCurveTo(-s * 1.6, -s * 0.3, -s * 0.6, -s * 1.3, 0, -s * 0.4);
    ctx.bezierCurveTo(s * 0.6, -s * 1.3, s * 1.6, -s * 0.3, 0, s * 0.9);
    ctx.fill();
    ctx.restore();
  }
};

export const drawVignette = (ctx: Ctx2D, strength: number, color = "20,8,30") => {
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 420, W / 2, H * 0.45, 1250);
  g.addColorStop(0, `rgba(${color},0)`);
  g.addColorStop(1, `rgba(${color},${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
};

/** Cut-in effects that happen at the very start or end of a shot. */
export const drawTransitions = (ctx: Ctx2D, shot: Shot, localT: number) => {
  const has = (name: string) => shot.fx.includes(name);
  if (has("thunder")) {
    const beat = Math.floor(localT * 9);
    if (hash(`thunder${shot.index}:${beat}`) > 0.72) {
      ctx.fillStyle = "rgba(235,225,255,0.55)";
      ctx.fillRect(0, 0, W, H);
    }
  }
  const hit = localT - fxTime(shot, "impact");
  if (has("impact") && hit >= 0) {
    if (hit < 0.1) {
      // an impact frame: the drawing in negative under one hot colour, black streaks off the centre
      ctx.save();
      ctx.globalCompositeOperation = "difference";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "multiply";
      // a printed page has one hot ink: the negative goes under the spot red, never yellow
      const flare = hit < 0.05 ? "#ffd84a" : "#ff6a4a";
      ctx.fillStyle = printing() ? "#ff3c5a" : flare;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      drawFocusLines(ctx, W / 2, H * 0.46, shot.index, hit * 40, "#0a0612");
    } else if (hit < 0.3) {
      ctx.fillStyle = `rgba(255,255,255,${1 - (hit - 0.1) / 0.2})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
  if (has("whip") && localT < 0.2) {
    // a whip pan: the frame smeared along the way the camera is travelling
    const reach = (1 - localT / 0.2) ** 1.5 * 0.16 * ctx.canvas.width;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const [k, alpha] of [[1, 0.2], [0.66, 0.3], [0.33, 0.45]] as const) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(ctx.canvas, reach * k, 0);
      ctx.drawImage(ctx.canvas, -reach * k * 0.5, 0);
    }
    ctx.restore();
  }
  const lit = localT - fxTime(shot, "flash");
  if (has("flash") && lit >= 0 && lit < 0.45) {
    ctx.fillStyle = `rgba(255,255,255,${(1 - lit / 0.45) ** 1.5})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (has("fade") && localT < 0.5) {
    ctx.fillStyle = `rgba(8,6,14,${1 - localT / 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (has("whiteout")) {
    const left = shot.duration - localT;
    if (left < 0.55) {
      ctx.fillStyle = `rgba(255,255,255,${clamp(1 - left / 0.55) ** 0.7})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
};

/** Record-scratch freeze: drain the colour and frame it like a photo. */
export const drawFreeze = (ctx: Ctx2D, localT: number) => {
  const k = clamp(localT / 0.25);
  ctx.save();
  ctx.globalCompositeOperation = "saturation";
  ctx.fillStyle = `rgba(128,128,128,${0.85 * k})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  ctx.fillStyle = `rgba(60,40,110,${0.22 * k})`;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = `rgba(255,255,255,${0.9 * k})`;
  ctx.lineWidth = 22;
  ctx.strokeRect(34, 34, W - 68, H - 68);
};
