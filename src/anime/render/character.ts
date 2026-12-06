import type { Placement } from "../engine/layout";
import { type Arm, FEMALE, MALE, type Skeleton, skeleton } from "../engine/rig";
import { hash, noise, TAU } from "../engine/util";
import {
  drawBackHead,
  drawEmotes,
  drawFrontHead,
  drawMouth,
  drawTears,
  FAR_EYE,
  faceGeo,
  ink,
  LINE,
  NEAR_EYE,
  unitScale,
  vGrad,
} from "./head";
import type { CharState, Look } from "./looks";

type Ctx2D = CanvasRenderingContext2D;

/** Multiplied over any colour to get its shadow tone. */
const SHADOW = "#c8b6dc";

/** Fill the current path as a shadow over whatever is already painted. */
const shadeFill = (ctx: Ctx2D) => {
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = SHADOW;
  ctx.fill();
  ctx.restore();
};

const outline = ink;

const drawNeck = (ctx: Ctx2D, look: Look, bottom: number) => {
  const f = faceGeo(look);
  const w = look.male ? 0.33 : 0.23;
  ctx.beginPath();
  ctx.moveTo(-0.08 - w, 0.7);
  ctx.quadraticCurveTo(-0.06 - w, bottom - 0.4, -0.2 - w, bottom);
  ctx.lineTo(0.3 + w, bottom);
  ctx.quadraticCurveTo(0.14 + w, bottom - 0.4, 0.12 + w, 0.8);
  ctx.closePath();
  ink(ctx, look.skin, look.skinLine);
  ctx.save();
  ctx.clip();
  // the head's cast shadow
  ctx.beginPath();
  ctx.moveTo(-1, 0.6);
  ctx.lineTo(1, 0.6);
  ctx.lineTo(1, f.chinY + 0.22);
  ctx.quadraticCurveTo(0.2, f.chinY + 0.5, -1, f.chinY + 0.18);
  ctx.closePath();
  ctx.fillStyle = look.skinShade;
  ctx.fill();
  ctx.restore();
};

// ---------------------------------------------------------------- body

type Pt = { x: number; y: number };

/** A tapered limb segment from `a` to `b`, shaded down its unlit edge. */
const segment = (
  ctx: Ctx2D,
  a: Pt,
  b: Pt,
  w0: number,
  w1: number,
  fill: string,
  line: string,
  capEnd = true
) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  // keep the normal pointing away from the light (screen-left, then down)
  if (nx > 0.05 || (Math.abs(nx) <= 0.05 && ny < 0)) {
    nx = -nx;
    ny = -ny;
  }
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
    ctx.lineTo(b.x + nx * w1, b.y + ny * w1);
    ctx.lineTo(b.x - nx * w1, b.y - ny * w1);
    ctx.lineTo(a.x - nx * w0, a.y - ny * w0);
    ctx.closePath();
    ctx.moveTo(a.x + w0, a.y);
    ctx.arc(a.x, a.y, w0, 0, TAU);
    if (capEnd) {
      ctx.moveTo(b.x + w1, b.y);
      ctx.arc(b.x, b.y, w1, 0, TAU);
    }
  };
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = LINE;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
  ctx.lineTo(b.x + nx * w1, b.y + ny * w1);
  ctx.moveTo(a.x - nx * w0, a.y - ny * w0);
  ctx.lineTo(b.x - nx * w1, b.y - ny * w1);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
  ctx.lineTo(b.x + nx * w1, b.y + ny * w1);
  ctx.lineTo(b.x - nx * w1, b.y - ny * w1);
  ctx.lineTo(a.x - nx * w0, a.y - ny * w0);
  ctx.closePath();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(a.x + nx * w0 * 1.6, a.y + ny * w0 * 1.6);
  ctx.lineTo(b.x + nx * w1 * 1.6, b.y + ny * w1 * 1.6);
  ctx.lineTo(b.x + nx * w1 * 0.25, b.y + ny * w1 * 0.25);
  ctx.lineTo(a.x + nx * w0 * 0.25, a.y + ny * w0 * 0.25);
  ctx.closePath();
  shadeFill(ctx);
  ctx.restore();
};

/** A mitten hand with a thumb, pointing the way the forearm does. */
const drawHand = (ctx: Ctx2D, arm: Arm, hs: number, fill: string, line: string, pointing: boolean) => {
  ctx.save();
  ctx.translate(arm.hand.x, arm.hand.y);
  ctx.rotate(Math.atan2(arm.hand.y - arm.elbow.y, arm.hand.x - arm.elbow.x));
  ctx.beginPath();
  ctx.ellipse(0.9 * hs, -0.8 * hs, 0.6 * hs, 0.24 * hs, 0.5, 0, TAU);
  ink(ctx, fill, line);
  if (pointing) {
    ctx.beginPath();
    ctx.moveTo(1.4 * hs, -0.62 * hs);
    ctx.lineTo(3.7 * hs, -0.5 * hs);
    ctx.quadraticCurveTo(4.0 * hs, -0.3 * hs, 3.7 * hs, -0.12 * hs);
    ctx.lineTo(1.4 * hs, -0.05 * hs);
    ctx.closePath();
    ink(ctx, fill, line);
  }
  const reach = pointing ? 1.9 : 2.5;
  ctx.beginPath();
  ctx.moveTo(-0.2 * hs, -0.6 * hs);
  ctx.bezierCurveTo(0.8 * hs, -0.98 * hs, 1.7 * hs, -0.8 * hs, reach * hs, -0.25 * hs);
  ctx.quadraticCurveTo((reach + 0.2) * hs, 0.15 * hs, (reach - 0.3) * hs, 0.45 * hs);
  ctx.bezierCurveTo(1.5 * hs, 0.9 * hs, 0.7 * hs, 0.8 * hs, -0.2 * hs, 0.6 * hs);
  ctx.closePath();
  ink(ctx, fill, line);
  ctx.strokeStyle = line;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = LINE * 0.8;
  ctx.beginPath();
  for (const y of [-0.18, 0.12]) {
    ctx.moveTo(1.55 * hs, y * hs);
    ctx.lineTo((reach - 0.15) * hs, (y + 0.08) * hs);
  }
  ctx.stroke();
  ctx.restore();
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
  const w = sk.build.armW / 2;
  const sleeved = s.lower !== look.skin;
  const wrist = w * (sleeved ? 0.78 : 0.6);
  drawHand(ctx, arm, w * (look.male ? 0.6 : 0.52), s.hand, lineColor, pointing);
  segment(ctx, arm.elbow, arm.hand, w * 0.86, wrist, s.lower, lineColor);
  segment(ctx, arm.shoulder, arm.elbow, w * 1.05, w * 0.88, s.upper, lineColor, s.upper === s.lower);
  if (look.outfit === "uniform" || look.outfit === "coat") {
    const dx = arm.hand.x - arm.elbow.x;
    const dy = arm.hand.y - arm.elbow.y;
    const len = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = look.trim;
    ctx.lineCap = "butt";
    ctx.lineWidth = wrist * 2.1;
    ctx.beginPath();
    ctx.moveTo(arm.hand.x - (dx / len) * 0.34, arm.hand.y - (dy / len) * 0.34);
    ctx.lineTo(arm.hand.x - (dx / len) * 0.12, arm.hand.y - (dy / len) * 0.12);
    ctx.stroke();
    ctx.lineCap = "round";
  }
  if (look.outfit === "dress") {
    ctx.beginPath();
    ctx.ellipse(arm.shoulder.x * 1.02, arm.shoulder.y + 0.28, 0.44, 0.52, 0, 0, TAU);
    outline(ctx, look.cloth, look.trim);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(arm.shoulder.x * 1.02 - 0.3, arm.shoulder.y + 0.5, 0.44, 0.5, 0, 0, TAU);
    shadeFill(ctx);
    ctx.restore();
  }
};

/** Three-quarter torso: the chest is turned, so the far shoulder is shorter. */
const TURN = 0.1;
const FAR = 0.88;

const torsoPath = (ctx: Ctx2D, sk: Skeleton, topY: number) => {
  const b = sk.build;
  const sw = b.shoulderW;
  ctx.beginPath();
  ctx.moveTo(TURN - 0.34, topY);
  ctx.quadraticCurveTo(-sw * 0.8, b.shoulderY - 0.1, -sw - 0.08, b.shoulderY + 0.22);
  ctx.quadraticCurveTo(-sw - 0.1, b.shoulderY + 0.9, -sw * 0.84, b.shoulderY + 1.25);
  ctx.quadraticCurveTo(-b.waistW * 0.92, b.waistY - 0.9, -b.waistW, b.waistY);
  ctx.quadraticCurveTo(-b.hipW * 0.98, b.waistY + 0.5, -b.hipW, b.hipY);
  ctx.lineTo(b.hipW, b.hipY);
  ctx.quadraticCurveTo(b.hipW * 0.98, b.waistY + 0.5, b.waistW, b.waistY);
  ctx.quadraticCurveTo(b.waistW * 0.98, b.waistY - 0.9, sw * 0.84 * FAR + TURN, b.shoulderY + 1.25);
  ctx.quadraticCurveTo(sw * FAR + 0.1 + TURN, b.shoulderY + 0.9, sw * FAR + 0.06 + TURN, b.shoulderY + 0.22);
  ctx.quadraticCurveTo(sw * 0.8 * FAR + TURN, b.shoulderY - 0.1, TURN + 0.34, topY);
  ctx.closePath();
};

/** A stand-up collar open at the throat. */
const highCollar = (ctx: Ctx2D, sy: number, male: boolean, fill: string, trim: string) => {
  const w = male ? 0.33 : 0.23;
  for (const [x0, x1, lift] of [
    [-0.24 - w, 0.1, 0.02],
    [0.34 + w, 0.16, -0.02],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, sy + 0.16);
    ctx.lineTo(x0 + Math.sign(x1 - x0) * 0.1, sy - 0.56 + lift);
    ctx.quadraticCurveTo((x0 + x1) / 2, sy - 0.5, x1, sy - 0.3);
    ctx.lineTo(x1 + 0.02, sy + 0.22);
    ctx.closePath();
    outline(ctx, fill, trim);
  }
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
  ctx.save();
  ctx.clip();
  const mid = (b.waistY + hem) / 2;
  for (const [k, fat] of [
    [-0.95, 0.5],
    [-0.5, 0.16],
    [-0.12, 0.1],
    [0.3, 0.13],
    [0.7, 0.1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(k * b.waistW, b.waistY + 0.2);
    ctx.quadraticCurveTo(k * width * 0.72 - fat * width * 0.4, mid, k * width - fat * width + sway, hem + 0.6);
    ctx.lineTo(k * width + fat * width * 0.5 + sway, hem + 0.6);
    ctx.quadraticCurveTo(k * width * 0.8, mid, k * b.waistW, b.waistY + 0.2);
    ctx.closePath();
    shadeFill(ctx);
  }
  ctx.restore();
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
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.rect(side < 0 ? -b.hipW : 0.02, b.hipY - 0.4, side < 0 ? b.hipW * 0.5 : 0.36, b.floorY);
    shadeFill(ctx);
    ctx.restore();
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
  drawNeck(ctx, look, b.shoulderY + 0.1);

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
      const top = b.hipY + 3.2;
      ctx.beginPath();
      ctx.moveTo(side * 0.5 - 0.3, top);
      ctx.bezierCurveTo(side * 0.5 - 0.34, top + 2, side * 0.42 - 0.14, b.floorY - 1.6, side * 0.4 - 0.13, b.floorY - 0.5);
      ctx.lineTo(side * 0.4 + 0.13, b.floorY - 0.5);
      ctx.bezierCurveTo(side * 0.42 + 0.14, b.floorY - 1.6, side * 0.5 + 0.34, top + 2, side * 0.5 + 0.3, top);
      ctx.closePath();
      outline(ctx, look.skin, look.skinLine);
      ctx.beginPath();
      ctx.moveTo(side * 0.4 - 0.16, b.floorY - 0.55);
      ctx.lineTo(side * 0.4 + 0.16, b.floorY - 0.55);
      ctx.lineTo(side * 0.4 + 0.5, b.floorY);
      ctx.lineTo(side * 0.4 - 0.18, b.floorY);
      ctx.closePath();
      outline(ctx, "#2b2b3c", "#05040a");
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
    highCollar(ctx, b.shoulderY, true, look.cloth, look.trim);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * (b.shoulderW - 0.12) * (side > 0 ? FAR : 1) + (side > 0 ? TURN : 0), b.shoulderY + 0.12, 0.4, 0.16, side * 0.25, 0, TAU);
      outline(ctx, look.trim, "#8c661a");
      ctx.strokeStyle = look.trim;
      ctx.lineWidth = 0.05;
      for (let i = 0; i < 5; i += 1) {
        const x = side * (b.shoulderW - 0.42 + i * 0.15) * (side > 0 ? FAR : 1) + (side > 0 ? TURN : 0);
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
    highCollar(ctx, b.shoulderY, true, look.cloth, look.trim);
  } else {
    drawLegs(ctx, look, sk, look.clothShade, "#2b2b3c");
    torsoPath(ctx, sk, b.shoulderY - 0.3);
    outline(ctx, look.cloth, line);
  }
};

/** A fur mantle: two shaggy bands draped from the neck over each shoulder. */
const drawFur = (ctx: Ctx2D, sk: Skeleton) => {
  const b = sk.build;
  for (const side of [-1, 1]) {
    const x0 = TURN + side * 0.42;
    const y0 = b.shoulderY - 0.42;
    const x1 = side * (b.shoulderW + 0.3) * (side > 0 ? FAR : 1) + TURN;
    const y1 = b.shoulderY + 0.62;
    const tufts = 7;
    const edge = (k: number, off: number): [number, number] => {
      const sag = Math.sin(k * Math.PI) * 0.12;
      return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - sag + off];
    };
    const trace = () => {
      ctx.beginPath();
      for (let i = 0; i <= tufts * 2; i += 1) {
        const k = i / (tufts * 2);
        const [x, y] = edge(k, i % 2 === 0 ? -0.34 : -0.2 - hash(`fu${i}`) * 0.06);
        ctx.lineTo(x, y);
      }
      for (let i = tufts * 2 + 1; i >= 0; i -= 1) {
        const k = i / (tufts * 2 + 1);
        const [x, y] = edge(k, i % 2 === 0 ? 0.56 + hash(`fd${i}`) * 0.16 : 0.3);
        ctx.lineTo(x - side * 0.08, y);
      }
      ctx.closePath();
    };
    trace();
    ink(ctx, vGrad(ctx, y0 - 0.3, y1 + 0.7, [[0, "#f6f7fd"], [1, "#c9cede"]]), "#4a4d66");
    ctx.save();
    trace();
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i <= tufts; i += 1) {
      const [x, y] = edge(i / tufts, i % 2 === 0 ? 0.22 : 0.08);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(x1, y1 + 2);
    ctx.lineTo(x0, y1 + 2);
    ctx.closePath();
    shadeFill(ctx);
    ctx.restore();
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

const drawAccessories = (ctx: Ctx2D, look: Look, sk: Skeleton) => {
  if (look.extras.includes("crown")) {
    ctx.save();
    ctx.translate(-0.2, -1.36);
    ctx.rotate(-0.2);
    ctx.beginPath();
    ctx.moveTo(-0.36, 0.12);
    ctx.lineTo(-0.4, -0.3);
    ctx.lineTo(-0.2, -0.08);
    ctx.lineTo(0, -0.42);
    ctx.lineTo(0.2, -0.08);
    ctx.lineTo(0.4, -0.3);
    ctx.lineTo(0.36, 0.12);
    ctx.closePath();
    ink(ctx, vGrad(ctx, -0.42, 0.12, [[0, "#fff3b0"], [1, "#e0a92e"]]), "#8c661a");
    ctx.fillStyle = "#e0263c";
    ctx.beginPath();
    ctx.arc(0, -0.05, 0.07, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (look.extras.includes("tiara")) {
    ctx.save();
    ctx.translate(0.2, 0);
    ctx.beginPath();
    ctx.moveTo(-0.62, -0.84);
    ctx.quadraticCurveTo(-0.25, -1.04, -0.12, -1.06);
    ctx.lineTo(0.02, -1.36);
    ctx.lineTo(0.14, -1.05);
    ctx.quadraticCurveTo(0.3, -1.0, 0.6, -0.8);
    ctx.quadraticCurveTo(0, -1.08, -0.62, -0.84);
    ctx.closePath();
    ink(ctx, look.trim, "#8c661a");
    ctx.fillStyle = look.eye;
    ctx.beginPath();
    ctx.arc(0.02, -1.1, 0.07, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (look.extras.includes("bow")) {
    ctx.save();
    ctx.translate(-0.82, -0.98);
    ctx.rotate(-0.55);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 0.3, -0.5, side * 0.85, -0.36, side * 0.7, 0.02);
      ctx.bezierCurveTo(side * 0.85, 0.3, side * 0.3, 0.3, 0, 0);
      ink(ctx, look.trim, look.hairLine);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 0.14, 0, TAU);
    ink(ctx, look.trim, look.hairLine);
    ctx.restore();
  }
  if (look.extras.includes("choker")) {
    ctx.fillStyle = "#1c0a14";
    ctx.beginPath();
    ctx.moveTo(-0.36, 1.42);
    ctx.quadraticCurveTo(0.1, 1.56, 0.42, 1.44);
    ctx.lineTo(0.43, 1.6);
    ctx.quadraticCurveTo(0.1, 1.72, -0.38, 1.58);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.12, 1.52);
    ctx.lineTo(0.22, 1.66);
    ctx.lineTo(0.12, 1.84);
    ctx.lineTo(0.02, 1.66);
    ctx.closePath();
    ink(ctx, look.eye, look.trim);
  }
  if (look.extras.includes("fur")) {
    drawFur(ctx, sk);
  }
};

/** Hard shadows over the costume: the head's cast shadow and the unlit side. */
const shadeBody = (ctx: Ctx2D, look: Look, sk: Skeleton) => {
  const b = sk.build;
  const sy = b.shoulderY;
  ctx.save();
  torsoPath(ctx, sk, sy - 0.42);
  ctx.clip();
  // the side of the ribcage that turns away
  ctx.beginPath();
  ctx.moveTo(-b.shoulderW - 1, sy - 1);
  ctx.lineTo(-b.shoulderW * 0.72, sy - 1);
  ctx.bezierCurveTo(-b.shoulderW * 0.5, sy + 1.2, -b.waistW * 0.75, b.waistY - 0.8, -b.waistW * 0.5, b.waistY);
  if (look.outfit === "gown" || look.outfit === "dress") {
    ctx.lineTo(-b.shoulderW - 1, b.waistY);
  } else {
    ctx.quadraticCurveTo(-b.hipW * 0.6, b.waistY + 0.6, -b.hipW * 0.45, b.hipY + 0.5);
    ctx.lineTo(-b.shoulderW - 1, b.hipY + 0.5);
  }
  ctx.closePath();
  shadeFill(ctx);
  if (!look.male) {
    // under the bust
    const y = sy + 1.5;
    ctx.beginPath();
    ctx.moveTo(-b.waistW * 0.9, y - 0.1);
    ctx.quadraticCurveTo(-0.25, y + 0.3, TURN + 0.05, y + 0.12);
    ctx.quadraticCurveTo(0.5, y + 0.3, b.waistW * 0.95, y - 0.12);
    ctx.quadraticCurveTo(0.45, y + 0.5, TURN, y + 0.34);
    ctx.quadraticCurveTo(-0.3, y + 0.52, -b.waistW * 0.9, y - 0.1);
    ctx.closePath();
    shadeFill(ctx);
  }
  // pulls in the cloth at the waist
  ctx.strokeStyle = look.outfit === "coat" ? "#05040a" : look.skinLine;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = LINE * 0.9;
  ctx.beginPath();
  ctx.moveTo(-b.waistW * 0.98, b.waistY - 0.28);
  ctx.quadraticCurveTo(-b.waistW * 0.5, b.waistY - 0.4, -b.waistW * 0.2, b.waistY - 0.7);
  ctx.moveTo(b.waistW * 0.98, b.waistY - 0.3);
  ctx.quadraticCurveTo(b.waistW * 0.6, b.waistY - 0.42, b.waistW * 0.35, b.waistY - 0.62);
  ctx.stroke();
  ctx.restore();
};

// ---------------------------------------------------------------- entry

/**
 * Draw one character. The context must already carry the camera transform;
 * this adds the figure's own position, head-radius scale and facing.
 */
export const drawCharacter = (
  ctx: Ctx2D,
  place: Placement,
  look: Look,
  state: CharState
) => {
  const facing = place.turn < 0 ? -1 : 1;
  const sk = skeleton({ ...place, turn: 1 }, look.male ? MALE : FEMALE);
  const sway = noise(state.time * 0.7, hash(state.seed) * 100) * 0.07;
  const breathe = Math.sin(state.time * 1.9 + hash(state.seed) * 6) * 0.012;
  const nod = state.talking ? Math.sin(state.time * 6.5) * 0.012 : 0;
  const tilt = (state.spec.tilt ?? 0) + nod;
  const pointing = place.subject.pose === "point";
  const arms = [sk.left, sk.right];

  ctx.save();
  ctx.translate(place.x, place.y + sk.drop * place.u);
  ctx.scale(place.u * facing, place.u);
  ctx.rotate(Math.abs(sk.lean));
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (look.extras.includes("fur")) {
    drawCape(ctx, sk, sway);
  }
  const scale = unitScale(ctx);
  const who = state.seed;
  ctx.save();
  ctx.translate(0, 1.0);
  ctx.rotate(tilt);
  ctx.translate(0, -1.0);
  // the painted hair is a still image, so sway it with a gentle shear
  ctx.transform(1, 0, sway * 0.5, 1, 0, 0);
  drawBackHead(ctx, look, who, scale);
  ctx.restore();

  ctx.save();
  ctx.translate(0.05, breathe * 4);
  for (const arm of arms) {
    if (!arm.raised) {
      drawArm(ctx, look, arm, sk, pointing && arm === sk.right);
    }
  }
  drawOutfit(ctx, look, sk, sway);
  shadeBody(ctx, look, sk);
  ctx.restore();

  ctx.save();
  ctx.translate(0, 1.0);
  ctx.rotate(tilt);
  ctx.translate(0, -1.0);
  const { spec } = state;
  const blinkPhase = (state.time + hash(state.seed) * 3) % 3.4;
  drawFrontHead(ctx, look, who, { expr: place.subject.expr, spec, blink: blinkPhase > 3.26 }, scale);
  const face = faceGeo(look);
  drawMouth(ctx, look, spec, 0.3, face.mouthY, state);
  ctx.translate(0, face.eyeY - 0.22);
  if (spec.tears) {
    drawTears(ctx, NEAR_EYE.x, state.time, 0);
    drawTears(ctx, FAR_EYE.x - 0.02, state.time, 0.5);
  }
  if (spec.shade && spec.shade > 0.7) {
    // a cold glint in the eye of someone scheming
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? 0.22 : 0.035;
      const ang = (i / 8) * TAU + state.time * 0.8;
      ctx.lineTo(NEAR_EYE.x + Math.cos(ang) * r, NEAR_EYE.y + Math.sin(ang) * r);
    }
    ctx.fill();
  }
  ctx.translate(0, 0.22 - face.eyeY);
  drawAccessories(ctx, look, sk);
  drawEmotes(ctx, state.spec, state.time);
  ctx.restore();
  for (const arm of arms) {
    if (arm.raised) {
      drawArm(ctx, look, arm, sk, false);
    }
  }
  ctx.restore();
};
