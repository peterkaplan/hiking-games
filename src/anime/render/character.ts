import type { Placement } from "../engine/layout";
import { type Skeleton, skeleton } from "../engine/rig";
import { hash, noise, TAU } from "../engine/util";
import { propOfMove, slungOn } from "../engine/vocab";
import { drawBow } from "./bow";
import { drawEmotes, drawHeadBack, drawHeadFront, EYE_LINE, FACE_SCALE, neckOf } from "./head";
import { designOf, drawPortraitBack, drawPortraitFront } from "./portrait";
import { buildOf, type CharState, type Look } from "./looks";
import type { NeckRig } from "./body3d/limbs";
import { bodyMode } from "./body-mode";
import { modelled } from "./body3d/index";
import { drawBody, furLine } from "./figure";
import { drawTurnBack, drawTurnFront, type HeadView, headViewFor, turningHeads, turnNeckOf } from "./turnhead";
import { ink, vGrad } from "./pen";
import { mixColor, toRgb } from "./cel";
import { styleNow } from "./style";

type Ctx2D = CanvasRenderingContext2D;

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

/** Heads are drawn a little large for the body, as the style has them. */
const HEAD = 1.27;

/** How far the head is set down onto the shoulders: a short neck reads younger. */
const NECK = 0.2;

/** Three-quarter torso: the chest is turned, so the far shoulder is shorter. */
const TURN = 0.1;
const FAR = 0.88;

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
      // the tufts in clumps, hooked (figure.ts furLine)
      for (const [k, off] of furLine("top", tufts)) {
        const [x, y] = edge(k, off);
        ctx.lineTo(x, y);
      }
      for (const [k, off] of furLine("hem", tufts)) {
        const [x, y] = edge(k, off);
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
    for (const [k, off] of furLine("shade", tufts)) {
      const [x, y] = edge(k, off);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(x1, y1 + 2);
    ctx.lineTo(x0, y1 + 2);
    ctx.closePath();
    shadeFill(ctx);
    ctx.restore();
  }
};

/** On video a head drawn in the round (`roundhead`) is cheated to the lens: turned no further than this, so its face shows. */
const ROUND_MOST = 0.95;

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

/** A cape hung from the shoulders behind the body, of any length and colour: `cape`, `cloak`, `capelet`, `bigcape`. */
const drawCapeOf = (ctx: Ctx2D, sk: Skeleton, sway: number, fill: string, lining: string, hem: number, spread: number) => {
  const b = sk.build;
  const y1 = b.shoulderY + (b.floorY - b.shoulderY) * hem;
  ctx.beginPath();
  ctx.moveTo(-b.shoulderW - 0.25, b.shoulderY - 0.1);
  ctx.bezierCurveTo(-b.shoulderW - 0.9 * spread + sway, b.shoulderY + 2, -1.9 * spread + sway * 2, y1 - 1, -1.8 * spread + sway * 2, y1);
  for (let i = 1; i <= 6; i += 1) {
    const x = -1.8 * spread + (3.6 * spread * i) / 6 + sway * 2;
    ctx.lineTo(x - 0.3 * spread, y1 + (i % 2 === 0 ? 0 : 0.18));
  }
  ctx.bezierCurveTo(1.9 * spread + sway * 2, y1 - 1, b.shoulderW + 0.9 * spread + sway, b.shoulderY + 2, b.shoulderW + 0.25, b.shoulderY - 0.1);
  ctx.closePath();
  outline(ctx, vGrad(ctx, b.shoulderY, y1, [[0, fill], [1, lining]]), "#05040a");
};

/** A cat's tail (`tail`): from the base of the spine out behind the hip and curling up, in the hair's colour. */
const drawTailOf = (ctx: Ctx2D, sk: Skeleton, look: Look, time: number) => {
  const b = sk.build;
  const flick = Math.sin(time * 2.1) * 0.25;
  type Pt = [number, number];
  const [p0, p1, p2, p3]: [Pt, Pt, Pt, Pt] = [
    [-0.2, b.hipY + 0.1],
    [-1.4, b.hipY + 0.9],
    [-2.5, b.hipY - 0.2 + flick],
    [-2.3, b.hipY - 1.6 + flick],
  ];
  for (const [w, color] of [
    [0.5, look.hairLine],
    [0.36, look.hair],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(...p0);
    ctx.bezierCurveTo(...p1, ...p2, ...p3);
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.stroke();
  }
};

/** A quiver on the back (`quiver`): its mouth over the far shoulder with the fletchings out of it. */
const drawQuiver = (ctx: Ctx2D, sk: Skeleton) => {
  const b = sk.build;
  ctx.save();
  ctx.translate(b.shoulderW * 0.7, b.shoulderY - 0.4);
  ctx.rotate(0.45);
  for (const dx of [-0.16, 0, 0.16]) {
    ctx.beginPath();
    ctx.moveTo(dx, 0);
    ctx.lineTo(dx, -1.1);
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = "#3a2a1a";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dx, -1.4);
    ctx.lineTo(dx - 0.1, -0.95);
    ctx.lineTo(dx + 0.1, -0.95);
    ctx.closePath();
    ink(ctx, "#f4efe2", "#3a2a1a");
  }
  ctx.beginPath();
  ctx.rect(-0.32, -0.2, 0.64, 3.0);
  ink(ctx, "#7a4a24", "#2a1608");
  ctx.restore();
};

/**
 * A bow carried on the back (`slung`): across the back the other way from a quiver, one limb up past the near
 * shoulder and the other out past the far hip, drawn behind the body (over it when the back is to the lens).
 */
const SLUNG_SCALE = 1.7;
const drawSlung = (ctx: Ctx2D, sk: Skeleton, kind: string) => {
  const b = sk.build;
  ctx.save();
  ctx.translate(-0.1, b.shoulderY + 2.2);
  ctx.rotate(-0.42);
  // as long as the archer is tall, so both limbs clear her hair and hips
  ctx.scale(SLUNG_SCALE, SLUNG_SCALE);
  // the broken bow bound with cord, or the whole one (Larkspur mended, its silver string)
  drawBow(ctx, kind === "longbow" ? "whole" : "broken", 0.05 / SLUNG_SCALE);
  ctx.restore();
};

/** Plate on the shoulders (`plate`): a domed pauldron over each, steel with a hard light along its top. */
const drawPauldrons = (ctx: Ctx2D, sk: Skeleton) => {
  const b = sk.build;
  for (const side of [1, -1]) {
    const x = side * (b.shoulderW - 0.05) * (side > 0 ? FAR : 1) + TURN;
    for (const [r, k] of [
      [0.9, 0],
      [0.72, 0.38],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(x + side * 0.05, b.shoulderY + 0.05 + k, r, r * 0.62, side * 0.35, Math.PI, TAU);
      ctx.closePath();
      ink(ctx, vGrad(ctx, b.shoulderY - 0.6, b.shoulderY + 0.6, [[0, "#ffffff"], [0.4, "#c8d0e0"], [1, "#6a7488"]]), "#1a1e2a");
    }
  }
  // the breastplate's ridge and the light down it
  ctx.beginPath();
  ctx.moveTo(TURN, b.shoulderY + 0.3);
  ctx.lineTo(TURN, b.waistY - 0.3);
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
};

/** A belt with a hammer hung from it (`hammer`): the tool of a man whose skill is [Repair]. */
const drawToolBelt = (ctx: Ctx2D, sk: Skeleton) => {
  const b = sk.build;
  const y = b.waistY + 0.35;
  ctx.beginPath();
  ctx.rect(-b.shoulderW * 0.82 + TURN, y - 0.17, b.shoulderW * 1.64, 0.34);
  ink(ctx, "#4a3020", "#150a04");
  ctx.beginPath();
  ctx.rect(TURN - 0.18, y - 0.2, 0.36, 0.4);
  ink(ctx, "#d8b860", "#4a3010");
  // the hammer at the near hip: handle down, head across
  const hx = -b.shoulderW * 0.62 + TURN;
  ctx.beginPath();
  ctx.rect(hx - 0.08, y, 0.16, 1.4);
  ink(ctx, "#9a6a3a", "#2a1608");
  ctx.beginPath();
  ctx.rect(hx - 0.42, y + 1.25, 0.84, 0.32);
  ink(ctx, "#8a909c", "#1a1e2a");
};

/**
 * A slime (`slime`, in place of a body): a round blob sat on the floor, a highlight, two dot eyes and, when
 * happy, a smile. It wobbles with the time and squashes as it breathes.
 */
const drawSlime = (ctx: Ctx2D, sk: Skeleton, look: Look, state: CharState) => {
  const floor = sk.build.floorY;
  const squash = 1 + Math.sin(state.time * 3) * 0.04;
  const w = 2.4 * squash;
  const h = 3.0 / squash;
  ctx.beginPath();
  ctx.moveTo(-w, floor);
  ctx.bezierCurveTo(-w * 1.15, floor - h * 0.9, -w * 0.4, floor - h * 1.1, 0, floor - h);
  ctx.bezierCurveTo(w * 0.4, floor - h * 1.1, w * 1.15, floor - h * 0.9, w, floor);
  ctx.quadraticCurveTo(0, floor + 0.25, -w, floor);
  ctx.closePath();
  ctx.lineWidth = 0.16;
  ink(ctx, vGrad(ctx, floor - h, floor, [[0, look.hairLight], [0.5, look.hair], [1, look.hairShade]]), look.hairLine);
  ctx.beginPath();
  ctx.ellipse(-w * 0.45, floor - h * 0.72, 0.42, 0.24, -0.6, 0, TAU);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.fillStyle = "#14101c";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 0.7 + 0.15, floor - h * 0.5, 0.2, 0.3, 0, 0, TAU);
    ctx.fill();
  }
  if (state.spec.mouth === "smile" || state.spec.mouth === "laugh") {
    ctx.beginPath();
    ctx.arc(0.15, floor - h * 0.36, 0.35, 0.3, Math.PI - 0.3);
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = "#14101c";
    ctx.stroke();
  }
};

/**
 * The light a goddess stands in: the paper left white round her, fading out, and fine rays thrown out from
 * behind her head the way a manga draws a radiance.
 */
const drawGlow = (ctx: Ctx2D, sk: Skeleton, time: number, seed: string) => {
  const hx = sk.head.x;
  const hy = sk.head.y - 0.6;
  const floor = sk.build.floorY;
  const cy = (hy + floor) / 2;
  const tall = (floor - hy) / 2 + 2.5;
  ctx.save();
  ctx.translate(hx * 0.5, cy);
  ctx.scale(0.62, 1);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, tall);
  halo.addColorStop(0, "rgba(255,255,255,1)");
  halo.addColorStop(0.62, "rgba(255,255,255,0.95)");
  halo.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, tall, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the rays, each a long thin wedge from a ring behind the head; they breathe a little. On video in the cel
  // finish they are warm light; the page and the print finish keep the inked burst they had
  const n = 44;
  const h0 = hash(seed) * 100;
  const light = styleNow() === "cel";
  ctx.save();
  ctx.globalAlpha *= light ? 0.5 : 1;
  ctx.fillStyle = light ? "#fff6d8" : "#26262c";
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU + (noise(i * 1.7, h0) - 0.5) * 0.12;
    const r0 = 2.3 + noise(i * 3.1, h0 + 7) * 0.6;
    const r1 = r0 + 2.6 + noise(i * 2.3, h0 + 3 + time * 0.3) * 4.2;
    const w = 0.012 + noise(i * 5.3, h0 + 11) * 0.02;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(hx + ca * r0 - sa * w, hy + sa * r0 + ca * w);
    ctx.lineTo(hx + ca * r1, hy + sa * r1);
    ctx.lineTo(hx + ca * r0 + sa * w, hy + sa * r0 - ca * w);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};

// ---------------------------------------------------------------- accessories

/**
 * Headwear on the drawn head (the round head has its own, turnhead.ts HATS): `helmet`, a guard's iron kettle
 * helmet down to the brow with a stiff brim and a ridge; `servcap`, a servant's soft cap pulled flat over the hair.
 */
/** The colour that, multiplied over `base`, gives `shade`: channel by channel their ratio, never over 1. */
const shareOf = (shade: string, base: string) => {
  const s = toRgb(shade);
  const b = toRgb(base);
  const ch = (k: number) => Math.round(255 * Math.min(1, (s[k] ?? 0) / Math.max(1, b[k] ?? 1)));
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
};

/** The brim's shadow: its lower edge follows the brim's curve, lowest under the middle where the brim stands out. */
const brimShadowPath = (ctx: Ctx2D) => {
  ctx.beginPath();
  ctx.moveTo(-1.4, -0.3);
  ctx.lineTo(1.4, -0.3);
  ctx.lineTo(1.4, 0.02);
  ctx.bezierCurveTo(0.8, 0.2, 0.4, 0.27, 0.04, 0.27);
  ctx.bezierCurveTo(-0.4, 0.27, -0.8, 0.2, -1.4, 0.02);
  ctx.closePath();
};

/** Draws the head (back hair and front) into another context, under the transform that context already has. */
type HeadInto = (into: Ctx2D) => void;

let brimLayer: HTMLCanvasElement | undefined;

/**
 * The brim's shadow over the brow and the eyes: one hard shape of shade laid over the face and the hair alike as a
 * multiply that takes the skin exactly to its shade, so the hair under it darkens by the same share. It falls only
 * where the head is painted: the head is drawn again into a layer the size of the shadow's box, the shadow's colour
 * kept where that layer has paint, and the layer multiplied over the frame, so none of it lands on the background
 * past the hair whichever way the head is turned or tipped. Without a way to draw the head it is clipped to an
 * ellipse inside the head.
 */
const drawBrimShadow = (ctx: Ctx2D, look: Look, headInto?: HeadInto) => {
  const shade = shareOf(mixColor(look.skinShade, look.hairLine, 0.2), look.skin);
  const m = ctx.getTransform();
  const corners = [
    [-1.4, -0.3],
    [1.4, -0.3],
    [1.4, 0.3],
    [-1.4, 0.3],
  ].map(([x = 0, y = 0]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] as const);
  const xs = corners.map((p) => p[0]);
  const ys = corners.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs)) - 2;
  const y0 = Math.floor(Math.min(...ys)) - 2;
  const w = Math.ceil(Math.max(...xs)) + 2 - x0;
  const h = Math.ceil(Math.max(...ys)) + 2 - y0;
  const lc = headInto && w > 0 && h > 0 && w < 4096 && h < 4096 ? layerFor(w, h) : null;
  if (!(headInto && lc)) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-0.08, 0.2, 0.99, 1.3, 0, 0, TAU);
    ctx.clip();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = shade;
    brimShadowPath(ctx);
    ctx.fill();
    ctx.restore();
    return;
  }
  lc.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0);
  headInto(lc);
  lc.globalCompositeOperation = "source-in";
  lc.fillStyle = shade;
  brimShadowPath(lc);
  lc.fill();
  lc.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(lc.canvas, 0, 0, w, h, x0, y0, w, h);
  ctx.restore();
};

/** The reused layer, cleared, at least `w` by `h`. */
const layerFor = (w: number, h: number) => {
  brimLayer = brimLayer ?? document.createElement("canvas");
  if (brimLayer.width < w || brimLayer.height < h) {
    brimLayer.width = Math.max(brimLayer.width, w);
    brimLayer.height = Math.max(brimLayer.height, h);
  }
  const lc = brimLayer.getContext("2d");
  if (!lc) {
    return null;
  }
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.globalCompositeOperation = "source-over";
  lc.globalAlpha = 1;
  lc.clearRect(0, 0, brimLayer.width, brimLayer.height);
  return lc;
};

const drawHeadwear = (ctx: Ctx2D, look: Look, headInto?: HeadInto) => {
  if (look.extras.includes("helmet")) {
    ctx.save();
    drawBrimShadow(ctx, look, headInto);
    ctx.beginPath();
    ctx.moveTo(-1.16, -0.18);
    ctx.bezierCurveTo(-1.24, -1.62, 1.24, -1.62, 1.16, -0.18);
    ctx.closePath();
    ink(ctx, vGrad(ctx, -1.45, -0.18, [[0, "#c9d0dc"], [0.55, "#7c8698"], [1, "#4a5266"]]), "#1c2030");
    // the ridge over the crown, front to back
    ctx.strokeStyle = "#1c2030";
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(0.42, -0.3);
    ctx.quadraticCurveTo(0.3, -1.3, -0.35, -1.3);
    ctx.stroke();
    // the brim, standing out all round at the brow
    ctx.beginPath();
    ctx.ellipse(0.04, -0.18, 1.5, 0.15, 0, 0, TAU);
    ink(ctx, "#6c7588", "#1c2030");
    ctx.restore();
  }
  if (look.extras.includes("servcap")) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-1.12, -0.6);
    ctx.bezierCurveTo(-1.3, -1.5, 1.0, -1.62, 1.2, -0.72);
    ctx.quadraticCurveTo(0.1, -0.5, -1.12, -0.6);
    ctx.closePath();
    ink(ctx, vGrad(ctx, -1.5, -0.55, [[0, "#efe6d2"], [1, "#b8aa8c"]]), "#5a4c34");
    // the band round its foot
    ctx.strokeStyle = "#5a4c34";
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(-1.1, -0.72);
    ctx.quadraticCurveTo(0.1, -0.64, 1.16, -0.82);
    ctx.stroke();
    ctx.restore();
  }
};

/**
 * A king's crown, sitting square on the head: a band set with three jewels and five points over it, the middle one
 * tallest, each tipped with a ball; wider than the face, so the outline says king before the face does.
 */
const CROWN = { w: 1.1, y: -0.85, band: 0.22, points: [0.55, 0.8, 1.0, 0.8, 0.55], jewels: ["#e0263c", "#2a7ad8", "#e0263c"] } as const;

const drawCrown = (ctx: Ctx2D) => {
  const { w, band, points } = CROWN;
  ctx.save();
  ctx.translate(-0.1, CROWN.y);
  ctx.rotate(-0.04);
  const gold = vGrad(ctx, -band - 1.0, 0, [[0, "#fff3b0"], [1, "#e0a92e"]]);
  const xs = points.map((_, i) => -w + (i * 2 * w) / (points.length - 1));
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  for (const [i, h] of points.entries()) {
    const x = xs[i] ?? 0;
    if (i > 0) {
      // the notch between two points comes down nearly to the band
      ctx.lineTo((x + (xs[i - 1] ?? 0)) / 2, -band - 0.12);
    }
    ctx.lineTo(x, -band - h);
  }
  ctx.lineTo(w, 0);
  ctx.quadraticCurveTo(0, 0.08, -w, 0);
  ctx.closePath();
  ink(ctx, gold, "#8c661a");
  for (const [i, h] of points.entries()) {
    ctx.beginPath();
    ctx.arc(xs[i] ?? 0, -band - h, 0.07, 0, TAU);
    ink(ctx, "#fff3b0", "#8c661a");
  }
  // the band, a deeper gold, and its jewels
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  ctx.quadraticCurveTo(0, 0.08, w, 0);
  ctx.lineTo(w, -band);
  ctx.quadraticCurveTo(0, -band + 0.08, -w, -band);
  ctx.closePath();
  ink(ctx, "#d49a2a", "#8c661a");
  for (const [i, color] of CROWN.jewels.entries()) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc((i - 1) * w * 0.55, -band / 2 + 0.03, 0.075, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const drawAccessories = (ctx: Ctx2D, look: Look, sk: Skeleton, headInto?: HeadInto) => {
  drawHeadwear(ctx, look, headInto);
  if (look.extras.includes("crown")) {
    drawCrown(ctx);
  }
  if (look.extras.includes("tiara")) {
    ctx.save();
    ctx.translate(0.2, 0.13);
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
    ctx.translate(-0.82, -0.84);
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
    const cy = sk.build.shoulderY - 0.5;
    ctx.fillStyle = "#1c0a14";
    ctx.beginPath();
    ctx.moveTo(-0.37, cy - 0.02);
    ctx.quadraticCurveTo(-0.14, cy + 0.1, 0.02, cy + 0.03);
    ctx.lineTo(0.02, cy + 0.16);
    ctx.quadraticCurveTo(-0.14, cy + 0.23, -0.38, cy + 0.11);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.1, cy + 0.08);
    ctx.lineTo(-0.03, cy + 0.2);
    ctx.lineTo(-0.1, cy + 0.34);
    ctx.lineTo(-0.17, cy + 0.2);
    ctx.closePath();
    ink(ctx, look.eye, look.trim, 0.012);
  }
  // a look in a modelled kit wears its fur in the model (body3d/costume.ts: the King's ermine, the noble's collar)
  if (look.extras.includes("fur") && !(bodyMode() === "3d" && modelled(look) && look.extras.some((e) => e.startsWith("kit:")))) {
    drawFur(ctx, sk);
  }
};

/**
 * Where the body is drawn against the head: a little to the side. It no longer rises and falls by itself: a
 * figure holds still between the moves the timing gives it (the motion contract, CharState in looks.ts).
 */
const BODY_SHIFT: [number, number] = [0.05, 0];

/** The drawn head's neck in the rig's units, in the frame the body is drawn in (an untilted head). */
const neckFor = (look: Look, view: HeadView | null): NeckRig => {
  const spot = view ? turnNeckOf(look, view) : neckOf(look);
  const [bx, by] = BODY_SHIFT;
  const x = (fx: number) => HEAD * FACE_SCALE * fx - bx;
  const y = (fy: number) => 1.0 + NECK + HEAD * (EYE_LINE - 1.0 + FACE_SCALE * fy) - by;
  return { cx: x(spot.cx), half: HEAD * FACE_SCALE * spot.half, chinX: x(spot.chinX), chinY: y(spot.chinY) };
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
  const solid = bodyMode() === "3d";
  const sk = skeleton({ ...place, turn: 1 }, buildOf(look, place.subject.flags), { turn: place.turn, back: Boolean(state.back), modelled: solid && modelled(look) });
  // looking back over the shoulder: the body is seen from behind, the face turned back to the lens
  const lookBack = Boolean(state.back) && place.subject.flags.includes("look-back");
  // hair, skirt and cape hang still unless the timing swings them (swayParts), and trail behind a body that walks;
  // nothing drifts, breathes or nods by itself
  const step = sk.stride === undefined ? 0 : Math.sin(sk.stride) * 0.16 - 0.1;
  const parts = state.swayParts ?? { hair: 0, skirt: 0, cape: 0 };
  const sway = step + parts.hair;
  const design = designOf(look);
  // on a page the head is drawn in the round and turns with the body, the flags and the face's own tilt;
  // what was a tilt of the drawn head becomes the chin going down or up, with a little of it left as a lean
  const flags = place.subject.flags;
  // (a look with `roundhead` has its head drawn in the round on video too: a monster's bald skull, horns, tusks, ears)
  const view = (turningHeads() || look.extras.includes("roundhead")) && !design
    ? headViewFor({ flags, turn: place.turn, back: Boolean(state.back), lookBack, pitch: sk.view?.pitch ?? 0, tilt: state.spec.tilt ?? 0, ...(sk.view ? { bodyYaw: turningHeads() ? sk.view.yaw : Math.min(sk.view.yaw, ROUND_MOST) } : {}) })
    : null;
  const tilt = view ? (state.spec.tilt ?? 0) * 0.3 : (state.spec.tilt ?? 0);
  // a work cap stays on unless the flags take it off or a hand has it
  const hat = !(flags.includes("nocap") || (place.subject.moves ?? []).some((m) => m.verb === "cap" || m.verb.endsWith("-cap")));
  // a modelled body brings the neck, set where the drawn head would have put it (in the body's own frame);
  // seen from behind, the drawn head's own neck sits under its hair as before
  const drawsNeck = solid && (modelled(look) || sk.body !== undefined);
  // a head that turns draws its own neck behind the body (turnhead.ts), so the body brings none
  const neck = !(design || state.back || view) && drawsNeck ? neckFor(look, view) : null;
  const shift = BODY_SHIFT;
  const body = {
    pose: state.pose ?? place.subject.pose,
    sway: step + parts.skirt,
    armsOnly: false,
    back: Boolean(state.back),
    turn: place.turn,
    neck,
    shift,
    swayParts: { hair: parts.hair, skirt: step + parts.skirt, cape: parts.cape },
  };
  // the drawn head goes to the top of the posed neck, turned with it (a bow, a slump); standing, this is no move at all
  const head = lookBack && !view ? { ...sk.head, x: sk.head.x + 0.5, y: sk.head.y + 0.3, roll: sk.head.roll - 0.14 } : sk.head;
  const toHead = (c: Ctx2D) => {
    c.translate(head.x, head.y);
    c.rotate(head.roll);
    c.scale(head.k, head.k);
    c.translate(0, -1.2);
    if (lookBack && !view) {
      c.scale(-1, 1);
    }
  };

  ctx.save();
  ctx.translate(place.x, place.y + sk.drop * place.u);
  if (place.above) {
    // seen from above: the head rolled a little to one side on the pillow
    ctx.rotate(-0.3);
  } else if (place.subject.flags.includes("lying")) {
    // on their back, head to screen-left, face to the ceiling
    ctx.rotate(-Math.PI / 2);
  }
  ctx.scale(place.u * facing * (place.squash ?? 1), place.u);
  if (state.squash) {
    // a squash or a stretch the timing gives (a landing, a recoil): about the feet, so the figure stays on the floor
    ctx.translate(0, sk.build.floorY);
    ctx.scale(state.squash.sx, state.squash.sy);
    ctx.translate(0, -sk.build.floorY);
  }
  if (look.extras.includes("small") || look.extras.includes("short")) {
    // a child-sized figure (`small`), or a short man (`short`): the same body drawn smaller, standing on the same floor
    const k = look.extras.includes("small") ? 0.78 : 0.9;
    ctx.translate(0, sk.build.floorY);
    ctx.scale(k, k);
    ctx.translate(0, -sk.build.floorY);
  }
  if (look.extras.includes("huge")) {
    // an ogre-sized figure (`huge`): the same body drawn half as big again, standing on the same floor
    ctx.translate(0, sk.build.floorY);
    ctx.scale(1.5, 1.5);
    ctx.translate(0, -sk.build.floorY);
  }
  if (look.extras.includes("slime")) {
    drawSlime(ctx, sk, look, state);
    ctx.restore();
    return;
  }
  if (sk.drop > 2) {
    // kneeling: the shins fold back out of sight behind the knees, so nothing is drawn below the floor
    ctx.beginPath();
    ctx.rect(-40, -40, 80, sk.build.floorY - sk.drop + 40.1);
    ctx.clip();
  }
  ctx.rotate(sk.lean);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (state.armsOnly) {
    ctx.translate(...BODY_SHIFT);
    drawBody(ctx, look, sk, { ...body, armsOnly: true });
    ctx.restore();
    return;
  }
  if (look.extras.includes("glow") && state.glow !== "apart") {
    drawGlow(ctx, sk, state.time, state.seed);
  }
  if (state.glow === "only") {
    ctx.restore();
    return;
  }
  // a look in a modelled kit wears its cape, plate, belt and fur in the model (body3d/costume.ts), not drawn over it
  const kitted = solid && (modelled(look) || sk.body !== undefined) && look.extras.some((e) => e.startsWith("kit:"));
  const ex = kitted ? look.extras.filter((e) => !["fur", "cape", "bigcape", "cloak", "capelet", "plate", "hammer"].includes(e)) : look.extras;
  if (ex.includes("fur")) {
    drawCape(ctx, sk, sway);
  }
  if (ex.includes("tail")) {
    drawTailOf(ctx, sk, look, state.time);
  }
  if (ex.includes("quiver")) {
    drawQuiver(ctx, sk);
  }
  const slung = (place.subject.moves ?? []).map((m) => propOfMove(m.verb)?.thing).find((thing) => thing !== undefined && slungOn(flags, thing));
  if (slung && !state.back) {
    drawSlung(ctx, sk, slung);
  }
  if (ex.includes("bigcape")) {
    drawCapeOf(ctx, sk, sway, "#2a1830", "#8a1020", 1.02, 1.6);
  } else if (ex.includes("cape")) {
    drawCapeOf(ctx, sk, sway, look.trim, mixColor(look.trim, "#000000", 0.45), 0.9, 1.1);
  } else if (ex.includes("cloak")) {
    drawCapeOf(ctx, sk, sway, "#6a5a44", "#3a3024", 0.82, 1.15);
  } else if (ex.includes("capelet")) {
    drawCapeOf(ctx, sk, sway, look.trim, mixColor(look.trim, "#000000", 0.4), 0.38, 0.95);
  }
  ctx.save();
  toHead(ctx);
  ctx.translate(0, 1.0 + NECK);
  ctx.rotate(tilt);
  ctx.scale(HEAD, HEAD);
  ctx.translate(0, -1.0);
  if (design) {
    drawPortraitBack(ctx, look, design, sway, Boolean(state.back) && !lookBack);
  } else if (view) {
    drawTurnBack(ctx, look, state, view, sway, !neck, { hat });
  } else {
    drawHeadBack(ctx, look, sway, !neck, Boolean(state.back) && !lookBack);
  }
  ctx.restore();

  const drawFront = () => {
    ctx.save();
    toHead(ctx);
    ctx.translate(0, 1.0 + NECK);
    ctx.rotate(tilt);
    ctx.scale(HEAD, HEAD);
    ctx.translate(0, -1.0);
    const faceState = lookBack ? { ...state, back: false } : state;
    if (design) {
      drawPortraitFront(ctx, look, design, faceState, sway);
    } else if (view) {
      drawTurnFront(ctx, look, state, view, sway, { hat });
    } else {
      drawHeadFront(ctx, look, faceState, sway);
    }
    if (view) {
      if (Math.cos(view.yaw) > 0) {
        drawEmotes(ctx, state.spec, state.time);
      }
    } else if (!faceState.back) {
      // the head again, for headwear whose shadow falls only on the head as drawn
      const headInto: HeadInto = (into) => {
        if (design) {
          drawPortraitBack(into, look, design, sway, false);
          drawPortraitFront(into, look, design, faceState, sway);
        } else {
          drawHeadBack(into, look, sway, false, false);
          drawHeadFront(into, look, faceState, sway);
        }
      };
      drawAccessories(ctx, look, sk, headInto);
      drawEmotes(ctx, state.spec, state.time);
    }
    ctx.restore();
  };
  // a face turned back over the shoulder goes behind it: the near shoulder cuts across the jaw
  if (lookBack) {
    drawFront();
  }
  ctx.save();
  ctx.translate(...shift);
  const after = drawBody(ctx, look, sk, body);
  if (slung && state.back) {
    drawSlung(ctx, sk, slung);
  }
  if (!state.back && ex.includes("plate")) {
    drawPauldrons(ctx, sk);
  }
  if (!state.back && ex.includes("hammer")) {
    drawToolBelt(ctx, sk);
  }
  ctx.restore();
  if (!lookBack) {
    drawFront();
  }
  ctx.save();
  ctx.translate(...shift);
  after();
  ctx.restore();
  ctx.restore();
};
