import type { PropAt } from "../engine/stage";
import { clamp, TAU } from "../engine/util";
import { BOW, drawBow, SCREEN_BOW } from "./bow";
import { fistOnGrip } from "./cel";
import { BALL, type CrystalState, drawCrystal } from "./crystal";
import { drawSword } from "./sword";

type Ctx2D = CanvasRenderingContext2D;

/**
 * Things in hands. Each is drawn in head radii about its own centre, upright,
 * in flat ink shapes like the figures: the caller has already moved to the
 * hand, tilted and scaled.
 */
const INK = "#1b1220";
const ROSE = "#d8324f";
const CREAM = "#f6f0dc";
const GOLD = "#f6e7b0";

/** A phone's size in head radii: about a palm long, half that wide, and thin. */
const PHONE_W = 0.52;
const PHONE_H = 1.04;
const PHONE_T = 0.075;

/** The lit screen and a thread on it: one bubble in the spot colour when a text has just landed. */
const phoneScreen = (ctx: Ctx2D, prop: PropAt, w: number) => {
  const k = w / PHONE_W;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -PHONE_H / 2, w, PHONE_H, 0.09 * k);
  ctx.fill();
  ctx.fillStyle = prop.buzz > 0 ? "#fffdf2" : CREAM;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 0.04 * k, -PHONE_H / 2 + 0.07, w - 0.08 * k, PHONE_H - 0.14, 0.04 * k);
  ctx.fill();
  ctx.fillStyle = prop.buzz > 0 ? ROSE : "#b9b1a0";
  ctx.beginPath();
  ctx.roundRect(-0.18 * k, -0.34, 0.3 * k, 0.15, 0.05 * k);
  ctx.fill();
  ctx.fillStyle = "#cfc8b6";
  ctx.beginPath();
  ctx.roundRect(-0.12 * k, -0.12, 0.26 * k, 0.11, 0.04 * k);
  ctx.fill();
};

/** The back: a dark case, a sheen across it and the camera in its top corner, so it reads as a phone turned round. */
const phoneBack = (ctx: Ctx2D, w: number, dir: number) => {
  const k = w / PHONE_W;
  ctx.fillStyle = "#3b3744";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -PHONE_H / 2, w, PHONE_H, 0.09 * k);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#6a6475";
  ctx.beginPath();
  ctx.moveTo(-w / 2, -0.1);
  ctx.lineTo(w / 2, -0.38);
  ctx.lineTo(w / 2, -0.26);
  ctx.lineTo(-w / 2, 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // the camera: a raised block with two lenses, at the top on the side away from the hand
  const cx = -dir * (w / 2 - 0.15 * k);
  ctx.fillStyle = "#24212b";
  ctx.beginPath();
  ctx.roundRect(cx - 0.11 * k, -PHONE_H / 2 + 0.06, 0.22 * k, 0.3, 0.05 * k);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#8f8aa0";
  for (const y of [-PHONE_H / 2 + 0.14, -PHONE_H / 2 + 0.27]) {
    ctx.beginPath();
    ctx.ellipse(cx, y, 0.045 * k, 0.045, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
};

/**
 * A phone in a hand. `prop.face` says which side is to the lens: the screen (+1), the back (-1), or between,
 * seen along its edge (0); its thickness shows as a band down one side. The hand's fingers are drawn round it:
 * from the back they lie across the case, from the front the thumb is on the screen and the fingertips come
 * round the far edge.
 */
const phone = (ctx: Ctx2D, prop: PropAt, hand: HandSkin) => {
  const f = prop.face ?? 1;
  const a = Math.abs(f);
  const dir = prop.holder.turn < 0 ? -1 : 1;
  // the face narrows as it turns from the lens, never to nothing
  const w = PHONE_W * Math.max(0.16, a);
  // its edge, as thick as it is, on the side it turns toward
  const band = PHONE_T * (0.45 + 1.4 * Math.sqrt(1 - a * a));
  const side = f >= 0 ? dir : -dir;
  if (prop.glow) {
    // read in the dark, the screen's light falls up over the hand and the face above it
    const g = ctx.createRadialGradient(dir * 0.2, -1.3, 0.2, dir * 0.2, -1.3, 2.6);
    g.addColorStop(0, "rgba(226, 240, 255, 0.2)");
    g.addColorStop(0.5, "rgba(226, 240, 255, 0.08)");
    g.addColorStop(1, "rgba(226, 240, 255, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(dir * 0.2, -1.3, 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.lineWidth = 0.035;
  ctx.strokeStyle = INK;
  ctx.fillStyle = "#77717f";
  ctx.beginPath();
  ctx.roundRect(side > 0 ? w / 2 - 0.06 : -w / 2 - band, -PHONE_H / 2 + 0.02, band + 0.06, PHONE_H - 0.04, 0.06);
  ctx.fill();
  ctx.stroke();
  if (f > 0) {
    phoneScreen(ctx, prop, w);
  } else {
    phoneBack(ctx, w, dir);
  }
  if (prop.grip && prop.shown >= 1) {
    const near = -side * (w / 2);
    const far = side * (w / 2 + band);
    if (f > 0) {
      // the thumb along the screen from the near edge; the fingertips round the far one
      ctx.save();
      ctx.translate(near - side * 0.04, 0.32);
      ctx.rotate(-side * 0.5);
      fingertip(ctx, 0, 0, side * Math.max(0.2, Math.min(0.42, w * 0.85)), hand);
      ctx.restore();
      for (const [i, y] of [0.06, 0.2, 0.34].entries()) {
        fingertip(ctx, far + side * 0.02, y, far - side * (0.1 - i * 0.015), hand);
      }
    } else {
      // the fingers wrapped round from the near edge across the back, the little one lowest and shortest
      for (const [i, y] of [0.02, 0.17, 0.32, 0.46].entries()) {
        const reach = Math.max(0.12, (w + band) * (0.8 - i * 0.12));
        fingertip(ctx, near - side * 0.05, y, near - side * 0.05 + side * reach, hand);
      }
    }
  }
  if (prop.buzz > 0) {
    // it shakes in the hand: short arcs either side
    ctx.strokeStyle = INK;
    ctx.lineCap = "round";
    ctx.lineWidth = 0.06;
    ctx.globalAlpha = prop.buzz;
    for (const s of [-1, 1]) {
      for (const r of [0.56, 0.76]) {
        ctx.beginPath();
        ctx.arc(0, 0, r, s > 0 ? -0.5 : Math.PI - 0.5, s > 0 ? 0.5 : Math.PI + 0.5);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
};

/** A four-point glint, the way a jewel is lit in print. */
const glint = (ctx: Ctx2D, x: number, y: number, r: number) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    const k = i % 2 === 0 ? r : r * 0.2;
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.03;
  ctx.stroke();
};

const ring = (ctx: Ctx2D, _prop: PropAt, time: number) => {
  // drawn over life size, but no bigger than the fingers that hold it: the glint is what finds the eye
  ctx.scale(1.05, 1.05);
  // the band: a slim hoop of light metal with the ink line outside and in
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.13;
  ctx.beginPath();
  ctx.ellipse(0, 0.08, 0.2, 0.22, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 0.07;
  ctx.stroke();
  // the stone, in its claws
  ctx.beginPath();
  ctx.moveTo(-0.19, -0.24);
  ctx.lineTo(-0.1, -0.38);
  ctx.lineTo(0.1, -0.38);
  ctx.lineTo(0.19, -0.24);
  ctx.lineTo(0, -0.06);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.04;
  ctx.stroke();
  glint(ctx, 0.2, -0.44, 0.3 + 0.09 * Math.sin(time * 9));
};

const paper = (ctx: Ctx2D) => {
  ctx.fillStyle = "#fbf8ee";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.rect(-0.8, -1.05, 1.6, 2.1);
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = "butt";
  // a heading, the clauses, and the line to sign on
  ctx.lineWidth = 0.13;
  ctx.beginPath();
  ctx.moveTo(-0.55, -0.74);
  ctx.lineTo(0.55, -0.74);
  ctx.stroke();
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = "#8c869c";
  for (const [i, w] of [1.1, 1.2, 0.9, 1.15].entries()) {
    ctx.beginPath();
    ctx.moveTo(-0.6, -0.42 + i * 0.22);
    ctx.lineTo(-0.6 + w, -0.42 + i * 0.22);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-0.3, 0.72);
  ctx.lineTo(0.6, 0.72);
  ctx.stroke();
  ctx.strokeStyle = ROSE;
  ctx.lineWidth = 0.08;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-0.58, 0.56);
  ctx.lineTo(-0.4, 0.74);
  ctx.moveTo(-0.4, 0.56);
  ctx.lineTo(-0.58, 0.74);
  ctx.stroke();
};

/** An old page of instructions: a bell at its head so it reads as being about the bell, lines of writing, one underlined in red. */
const page = (ctx: Ctx2D) => {
  ctx.fillStyle = "#f3e9cf";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.rect(-0.8, -1.05, 1.6, 2.1);
  ctx.fill();
  ctx.stroke();
  // the bell: a dome, its lip, and the clapper under it
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-0.3, -0.42);
  ctx.quadraticCurveTo(-0.27, -0.86, 0, -0.88);
  ctx.quadraticCurveTo(0.27, -0.86, 0.3, -0.42);
  ctx.closePath();
  ctx.fill();
  ctx.lineCap = "round";
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.moveTo(-0.38, -0.42);
  ctx.lineTo(0.38, -0.42);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -0.33, 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = "butt";
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = "#8c869c";
  for (const [i, w] of [1.15, 1.05, 1.2, 0.95, 1.1].entries()) {
    ctx.beginPath();
    ctx.moveTo(-0.6, -0.12 + i * 0.2);
    ctx.lineTo(-0.6 + w, -0.12 + i * 0.2);
    ctx.stroke();
  }
  ctx.strokeStyle = ROSE;
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  ctx.moveTo(-0.6, 0.86);
  ctx.lineTo(0.5, 0.86);
  ctx.stroke();
};

/** A love letter: a sealed envelope, the seal a heart. */
const letter = (ctx: Ctx2D) => {
  ctx.fillStyle = "#fbf8ee";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.032;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.rect(-0.95, -0.62, 1.9, 1.24);
  ctx.fill();
  ctx.stroke();
  // the flap
  ctx.beginPath();
  ctx.moveTo(-0.95, -0.62);
  ctx.lineTo(0, 0.12);
  ctx.lineTo(0.95, -0.62);
  ctx.stroke();
  // the heart that seals it
  ctx.fillStyle = ROSE;
  ctx.beginPath();
  ctx.moveTo(0, 0.42);
  ctx.bezierCurveTo(-0.52, 0.06, -0.3, -0.3, 0, -0.04);
  ctx.bezierCurveTo(0.3, -0.3, 0.52, 0.06, 0, 0.42);
  ctx.fill();
};

/** A sheet folded in three, opened enough to read: the creases catch the light differently, so the panels read as folds. */
const folded = (ctx: Ctx2D) => {
  const w = 0.62;
  const top = -0.88;
  const third = 0.59;
  ctx.lineJoin = "round";
  const panels: [number, number, string][] = [
    [-0.04, 0.0, "#fbf8ee"],
    [0.05, 0.04, "#e9e4d6"],
    [-0.03, 0.0, "#fbf8ee"],
  ];
  for (const [i, [skew, inset, fill]] of panels.entries()) {
    const y0 = top + i * third;
    const y1 = y0 + third;
    ctx.beginPath();
    ctx.moveTo(-w + inset + skew, y0);
    ctx.lineTo(w - inset + skew, y0);
    ctx.lineTo(w - inset - skew, y1);
    ctx.lineTo(-w + inset - skew, y1);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.035;
    ctx.stroke();
  }
  // the writing: a heading, then lines, one block to a panel
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.moveTo(-0.38, top + 0.17);
  ctx.lineTo(0.32, top + 0.17);
  ctx.stroke();
  ctx.lineWidth = 0.04;
  ctx.strokeStyle = "#6c667c";
  for (const [i, wide] of [0.9, 0.78, 0.86, 0.6, 0.9, 0.82, 0.7].entries()) {
    const y = top + 0.34 + i * 0.2 + (i >= 1 ? 0.06 : 0) + (i >= 4 ? 0.06 : 0);
    ctx.beginPath();
    ctx.moveTo(-0.44, y);
    ctx.lineTo(-0.44 + wide, y);
    ctx.stroke();
  }
};

/** The rebirth order's sheet, in head radii: an A4 page at life size. The torn sheet is this one, torn. */
const ORDER_W = 1.9;
const ORDER_H = 2.7;

/**
 * The face of a rebirth order, on a sheet with its top left at (x, y): a black
 * band across its head with the title in white, a framed photo of a woman at
 * the top right (a face under a dark crown of hair, shoulders in a vest), the
 * rows of print beside and under it, one row (the wish) set heavier. The same
 * layout as the order lettered in a close-up (`SYSTEM (sheet):`), so the sheet
 * in a hand and the sheet read in close-up are one thing.
 */
const orderFace = (ctx: Ctx2D, x: number, y: number) => {
  const w = ORDER_W;
  const h = ORDER_H;
  // the band and its title
  ctx.fillStyle = INK;
  ctx.fillRect(x + w * 0.06, y + h * 0.05, w * 0.88, h * 0.1);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${h * 0.065}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("REBIRTH ORDER", x + w / 2, y + h * 0.1, w * 0.8);
  // the photo: a frame, a face, the hair, the shoulders
  const px = x + w * 0.6;
  const py = y + h * 0.2;
  const pw = w * 0.32;
  const ph = h * 0.27;
  ctx.fillStyle = "#e6e1d4";
  ctx.fillRect(px, py, pw, ph);
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  ctx.fillStyle = "#6c667c";
  ctx.beginPath();
  ctx.ellipse(px + pw / 2, py + ph * 1.02, pw * 0.48, ph * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#f7e6d6";
  ctx.beginPath();
  ctx.ellipse(px + pw / 2, py + ph * 0.48, pw * 0.24, ph * 0.24, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.025;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(px + pw / 2, py + ph * 0.36, pw * 0.27, ph * 0.15, 0, Math.PI, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px + pw * 0.4, py + ph * 0.5, pw * 0.025, 0, TAU);
  ctx.arc(px + pw * 0.6, py + ph * 0.5, pw * 0.025, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.05;
  ctx.strokeRect(px, py, pw, ph);
  // the rows: beside the photo, then the full width, the wish set heavier
  ctx.lineCap = "butt";
  ctx.strokeStyle = "#6c667c";
  const row = (y0: number, x1: number, weight: number) => {
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y + h * y0);
    ctx.lineTo(x + w * x1, y + h * y0);
    ctx.stroke();
  };
  row(0.23, 0.5, 0.075);
  row(0.31, 0.44, 0.05);
  row(0.38, 0.5, 0.05);
  row(0.56, 0.7, 0.05);
  ctx.strokeStyle = INK;
  row(0.66, 0.9, 0.08);
  row(0.73, 0.62, 0.08);
  ctx.strokeStyle = "#6c667c";
  row(0.84, 0.86, 0.05);
};

/** The rebirth order, held up by its lower edge with its face to the reader. */
const order = (ctx: Ctx2D) => {
  ctx.fillStyle = "#fbf8ee";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.rect(-ORDER_W / 2, -ORDER_H / 2, ORDER_W, ORDER_H);
  ctx.fill();
  ctx.stroke();
  orderFace(ctx, -ORDER_W / 2, -ORDER_H / 2);
};

/**
 * One half of the order torn down the middle, in its own frame: the top of the
 * rip at 0,0 under the fist, the half running out to `side` and down, its
 * inner edge jagged where it tore, the band, the photo and the rows cut
 * through at the rip.
 */
const tornHalf = (ctx: Ctx2D, side: -1 | 1, hand: HandSkin) => {
  const w = ORDER_W / 2;
  const top = -0.2;
  const h = ORDER_H;
  // the rip: a ragged line from the top to the bottom, a little in and out
  const rip: [number, number][] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i += 1) {
    const y = top + (h * i) / steps;
    const nudge = ((i * 37 + (side > 0 ? 11 : 3)) % 7) / 7;
    rip.push([side * (0.02 + nudge * 0.09), y]);
  }
  ctx.beginPath();
  ctx.moveTo(rip[0]?.[0] ?? 0, top);
  ctx.lineTo(side * w, top);
  ctx.lineTo(side * w, top + h);
  for (let i = rip.length - 1; i >= 0; i -= 1) {
    const [x, y] = rip[i] ?? [0, 0];
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "#fbf8ee";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.045;
  ctx.stroke();
  // the order's face, cut off at the rip
  ctx.save();
  ctx.clip();
  orderFace(ctx, -w, top);
  ctx.restore();
  // the fist's thumb over the top edge, beside the rip
  thumb(ctx, side * 0.22, false, hand, -top);
};

/** A sheet torn in two: a half in each fist, swinging away from the rip between them. */
const tornSheet = (ctx: Ctx2D, grips: [number, number][], hand: HandSkin) => {
  const sorted = [...grips].sort((a, b) => a[0] - b[0]);
  const left = sorted[0] ?? [-0.3, 0];
  const right = sorted.at(-1) ?? [0.3, 0];
  for (const [side, [gx, gy]] of [
    [-1, left],
    [1, right],
  ] as const) {
    ctx.save();
    // each half hangs from its fist, the top of the rip a little inside it
    ctx.translate(gx - side * 0.12, gy);
    ctx.rotate(-side * 0.32);
    tornHalf(ctx, side, hand);
    ctx.restore();
  }
};

/** A work cap hung by its peak: the peak up into the fist, the crown hanging under it, the opening to the back. */
const cap = (ctx: Ctx2D, prop: PropAt, _time: number, k = 1, grip: [number, number] = [0, -0.5]) => {
  // the size of the head it came off: about a head deep from the peak to the back of the band
  ctx.save();
  ctx.translate(grip[0], grip[1]);
  ctx.scale(CAP_SIZE, CAP_SIZE);
  ctx.translate(-grip[0], -grip[1]);
  capAtGrip(ctx, prop, k, grip);
  ctx.restore();
};

const CAP_SIZE = 1.6;

const capAtGrip = (ctx: Ctx2D, prop: PropAt, k: number, grip: [number, number]) => {
  const [gx, gy] = grip;
  const tip: [number, number] = [gx, gy + 0.3 * k];
  const root: [number, number] = [gx + 0.06, tip[1] + 0.5];
  const out = prop.holder.turn < 0 ? -1 : 1;
  // the same cloth as the cap on the head (turnhead.ts, workcap), so it reads as his cap against the navy jacket
  const cloth = "#6f7d92";
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.035;
  // the crown: a dome from the front of the band (up, at the peak) to the back of it
  ctx.beginPath();
  ctx.moveTo(root[0], root[1]);
  ctx.bezierCurveTo(root[0] + out * 0.72, root[1] + 0.05, root[0] + out * 0.74, root[1] + 1.05, root[0] - out * 0.02, root[1] + 1.12);
  ctx.closePath();
  ctx.fillStyle = cloth;
  ctx.fill();
  ctx.stroke();
  // a seam down the crown, and the button at its top
  ctx.strokeStyle = "#8a90a8";
  ctx.lineWidth = 0.025;
  ctx.beginPath();
  ctx.moveTo(root[0] + out * 0.08, root[1] + 0.12);
  ctx.quadraticCurveTo(root[0] + out * 0.5, root[1] + 0.5, root[0] + out * 0.1, root[1] + 1.0);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(root[0] + out * 0.55, root[1] + 0.55, 0.06, 0, TAU);
  ctx.fill();
  // the band's edge: the opening is turned away
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(root[0], root[1]);
  ctx.lineTo(root[0] - out * 0.02, root[1] + 1.12);
  ctx.stroke();
  // the peak, stiff and a little curved, up into the hand
  ctx.beginPath();
  ctx.moveTo(root[0] - out * 0.04, root[1] + 0.02);
  ctx.quadraticCurveTo(tip[0] - out * 0.12, (tip[1] + root[1]) / 2, tip[0] - out * 0.05, tip[1]);
  ctx.lineTo(tip[0] + out * 0.1, tip[1]);
  ctx.quadraticCurveTo(tip[0] + out * 0.06, (tip[1] + root[1]) / 2, root[0] + out * 0.12, root[1] + 0.06);
  ctx.closePath();
  ctx.fillStyle = "#59657a";
  ctx.fill();
  ctx.lineWidth = 0.035;
  ctx.stroke();
};

/** A shopping bag on its handles: a soft-sided carrier, a leek standing out of the top. */
const bag = (ctx: Ctx2D, prop: PropAt, _time: number, k = 1, grip: [number, number] = [0, -0.5]) => {
  const [gx, gy] = grip;
  const fist = gy + 0.36 * k;
  const top = fist + 0.62;
  const half = 0.62;
  const deep = 2.1;
  const out = prop.holder.turn < 0 ? -1 : 1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // the leek, behind the near side of the bag
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.035;
  ctx.fillStyle = "#f4f4ec";
  ctx.beginPath();
  ctx.moveTo(gx + out * 0.15, top + 0.5);
  ctx.lineTo(gx + out * 0.42, top - 0.55);
  ctx.lineTo(gx + out * 0.58, top - 0.5);
  ctx.lineTo(gx + out * 0.36, top + 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#55704a";
  for (const lean of [-0.25, 0.1, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(gx + out * 0.44, top - 0.5);
    ctx.quadraticCurveTo(gx + out * (0.5 + lean), top - 0.95, gx + out * (0.62 + lean * 1.6), top - 1.12);
    ctx.quadraticCurveTo(gx + out * (0.56 + lean), top - 0.9, gx + out * 0.56, top - 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // the handles, up into the fist
  ctx.lineWidth = 0.06;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(gx + side * half * 0.62, top + 0.06);
    ctx.quadraticCurveTo(gx + side * half * 0.55, fist + 0.12, gx + side * 0.05, fist);
    ctx.stroke();
  }
  // the bag: wider at the bottom where the shopping sits, its sides soft
  ctx.lineWidth = 0.04;
  ctx.fillStyle = "#fbfbf6";
  ctx.beginPath();
  ctx.moveTo(gx - half * 0.8, top);
  ctx.quadraticCurveTo(gx, top + 0.1, gx + half * 0.8, top);
  ctx.quadraticCurveTo(gx + half * 1.18, top + deep * 0.55, gx + half, top + deep);
  ctx.quadraticCurveTo(gx, top + deep + 0.08, gx - half, top + deep);
  ctx.quadraticCurveTo(gx - half * 1.18, top + deep * 0.55, gx - half * 0.8, top);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the creases of thin plastic pulled by the weight
  ctx.strokeStyle = "#8c869c";
  ctx.lineWidth = 0.025;
  for (const [x0, x1] of [
    [-0.3, -0.12],
    [0.28, 0.1],
    [0.02, -0.04],
  ]) {
    ctx.beginPath();
    ctx.moveTo(gx + x0, top + 0.15);
    ctx.quadraticCurveTo(gx + (x0 + x1) / 2 + 0.06, top + deep * 0.4, gx + x1, top + deep * 0.62);
    ctx.stroke();
  }
};

/** A rice ball: a rounded triangle of rice, its point away from the hand, a strip of seaweed round its base, a bite out of it. */
const onigiri = (ctx: Ctx2D) => {
  ctx.lineJoin = "round";
  const tri = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0.58);
    ctx.quadraticCurveTo(0.1, 0.62, 0.2, 0.46);
    ctx.lineTo(0.5, -0.18);
    ctx.quadraticCurveTo(0.6, -0.42, 0.34, -0.44);
    ctx.lineTo(-0.34, -0.44);
    ctx.quadraticCurveTo(-0.6, -0.42, -0.5, -0.18);
    ctx.lineTo(-0.2, 0.46);
    ctx.quadraticCurveTo(-0.1, 0.62, 0, 0.58);
    ctx.closePath();
  };
  tri();
  ctx.fillStyle = "#fdfdf8";
  ctx.fill();
  ctx.save();
  tri();
  ctx.clip();
  ctx.fillStyle = "#15151c";
  ctx.fillRect(-0.24, -0.5, 0.48, 0.5);
  // the bite: a scalloped gap at the point
  ctx.fillStyle = "#ffffff";
  ctx.globalCompositeOperation = "destination-out";
  for (const [x, y] of [
    [-0.1, 0.6],
    [0.08, 0.62],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 0.13, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  tri();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.035;
  ctx.stroke();
  // a few grains at the edge of the bite
  ctx.fillStyle = INK;
  for (const [x, y] of [
    [-0.02, 0.43],
    [0.14, 0.45],
    [-0.17, 0.44],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 0.035, 0.022, 0.4, 0, TAU);
    ctx.fill();
  }
};

/** A cup of tea with no handle, held in both hands: the tea's surface at the rim, a band round it, steam off the top. */
const tea = (ctx: Ctx2D, _prop: PropAt, time: number) => {
  const rimY = -0.38;
  const rx = 0.44;
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.035;
  ctx.fillStyle = "#f2efe6";
  ctx.beginPath();
  ctx.moveTo(-rx, rimY);
  ctx.lineTo(-rx * 0.8, 0.46);
  ctx.quadraticCurveTo(0, 0.54, rx * 0.8, 0.46);
  ctx.lineTo(rx, rimY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // a glazed band
  ctx.fillStyle = "#4a5a78";
  ctx.beginPath();
  ctx.moveTo(-rx * 0.95, -0.08);
  ctx.quadraticCurveTo(0, 0.0, rx * 0.95, -0.08);
  ctx.lineTo(rx * 0.92, 0.08);
  ctx.quadraticCurveTo(0, 0.16, -rx * 0.92, 0.08);
  ctx.closePath();
  ctx.fill();
  // the rim and the tea in it
  ctx.fillStyle = "#f2efe6";
  ctx.beginPath();
  ctx.ellipse(0, rimY, rx, 0.11, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#8a7a52";
  ctx.beginPath();
  ctx.ellipse(0, rimY + 0.015, rx * 0.84, 0.075, 0, 0, TAU);
  ctx.fill();
  // steam: two soft rising strokes
  ctx.strokeStyle = "#8c869c";
  ctx.lineWidth = 0.035;
  ctx.lineCap = "round";
  for (const [x, phase] of [
    [-0.12, 0],
    [0.14, 1.7],
  ]) {
    const sway = Math.sin(time * 2 + phase) * 0.05;
    ctx.beginPath();
    ctx.moveTo(x, rimY - 0.14);
    ctx.bezierCurveTo(x + 0.14 + sway, rimY - 0.36, x - 0.14 - sway, rimY - 0.58, x + 0.05, rimY - 0.82);
    ctx.stroke();
  }
};

/**
 * A furled umbrella hanging from the fist by its crook: the crook above the hand, then the shaft, the canopy rolled
 * tight round it with its strap, and the tip just off the floor.
 */
const umbrella = (ctx: Ctx2D, prop: PropAt, _time: number, k = 1, grip: [number, number] = [0, -0.5]) => {
  const [gx, gy] = grip;
  const out = prop.holder.turn < 0 ? -1 : 1;
  const fist = gy + 0.3 * k;
  const length = 6.1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  // the crook, out of the top of the fist and over toward the front
  ctx.lineWidth = 0.13;
  ctx.beginPath();
  ctx.moveTo(gx, gy - 0.1 * k);
  ctx.lineTo(gx, gy - 0.42);
  ctx.arc(gx + out * 0.2, gy - 0.42, 0.2, Math.PI, 0, out < 0);
  ctx.lineTo(gx + out * 0.4, gy - 0.3);
  ctx.stroke();
  ctx.strokeStyle = "#7a5a3c";
  ctx.lineWidth = 0.07;
  ctx.stroke();
  // the shaft below the fist
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  ctx.moveTo(gx, fist);
  ctx.lineTo(gx, fist + 0.9);
  ctx.stroke();
  // the rolled canopy: a long spindle, widest near its top
  const top = fist + 0.75;
  const tip = gy + length - 0.3;
  const wide = 0.27;
  const at = (t: number) => wide * Math.sin(Math.PI * Math.min(1, t * 2.4) * 0.5) * (1 - t * 0.82);
  const spindle = () => {
    ctx.beginPath();
    ctx.moveTo(gx, top);
    for (let i = 0; i <= 20; i += 1) {
      const t = i / 20;
      ctx.lineTo(gx + at(t), top + (tip - top) * t);
    }
    for (let i = 20; i >= 0; i -= 1) {
      const t = i / 20;
      ctx.lineTo(gx - at(t), top + (tip - top) * t);
    }
    ctx.closePath();
  };
  spindle();
  ctx.fillStyle = "#3c4150";
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the light down one side, and the folds wound round it
  ctx.fillStyle = "#8c92a4";
  ctx.fillRect(gx - out * 0.2 - 0.04, top, 0.08, tip - top);
  ctx.strokeStyle = "#141418";
  ctx.lineWidth = 0.03;
  for (let i = 0; i < 4; i += 1) {
    const y0 = top + 0.4 + i * 0.95;
    ctx.beginPath();
    ctx.moveTo(gx - 0.3, y0);
    ctx.quadraticCurveTo(gx, y0 + 0.35, gx + 0.3, y0 + 0.75);
    ctx.stroke();
  }
  ctx.restore();
  spindle();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.04;
  ctx.stroke();
  // the strap round it
  const sy = top + 1.5;
  ctx.fillStyle = "#24262e";
  ctx.fillRect(gx - at(1.5 / (tip - top)) - 0.02, sy, at(1.5 / (tip - top)) * 2 + 0.04, 0.16);
  ctx.strokeRect(gx - at(1.5 / (tip - top)) - 0.02, sy, at(1.5 / (tip - top)) * 2 + 0.04, 0.16);
  // the tip
  ctx.lineWidth = 0.06;
  ctx.beginPath();
  ctx.moveTo(gx, tip);
  ctx.lineTo(gx, gy + length);
  ctx.stroke();
};

// ---------------------------------------------------------------- fantasy things (harem/plan.md)

const shape = (ctx: Ctx2D, pts: [number, number][], fill: string, line = INK, w = 0.05) => {
  ctx.beginPath();
  for (const [x, y] of pts) {
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = w;
  ctx.strokeStyle = line;
  ctx.stroke();
};

/** Gram held point up (sword.ts): `sword-broken` snapped a third of the way up, `sword`, `sword-legendary` lit. */
const swordOf = (state: "broken" | "whole" | "legendary") => (ctx: Ctx2D, _prop: PropAt, time: number) => {
  drawSword(ctx, state, time, 0.05, true);
};

/** A longbow held upright by its grip, the string drawn straight. */
const longbow = (ctx: Ctx2D) => {
  ctx.beginPath();
  ctx.moveTo(0.3, -2.6);
  ctx.quadraticCurveTo(-0.7, 0, 0.3, 2.6);
  ctx.lineWidth = 0.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 0.12;
  ctx.strokeStyle = "#8a5a2a";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.3, -2.6);
  ctx.lineTo(0.3, 2.6);
  ctx.lineWidth = 0.025;
  ctx.strokeStyle = INK;
  ctx.stroke();
};

/** Twin daggers: one in the fist point up, its twin crossed behind it. */
const daggers = (ctx: Ctx2D) => {
  for (const a of [0.6, 0]) {
    ctx.save();
    ctx.rotate(a);
    shape(ctx, [[-0.12, -0.35], [-0.1, -1.5], [0, -1.8], [0.1, -1.5], [0.12, -0.35]], "#e4e8f0");
    shape(ctx, [[-0.36, -0.4], [0.36, -0.4], [0.36, -0.28], [-0.36, -0.28]], "#5a4a3a");
    shape(ctx, [[-0.08, -0.28], [0.08, -0.28], [0.08, 0.35], [-0.08, 0.35]], "#2a1a14");
    ctx.restore();
  }
};

/** The guild's crystal ball on its stand, held up in the palm: `crystal`, or `crystal-cracked` split across. */
const crystalOf = (cracked: boolean) => (ctx: Ctx2D, _prop: PropAt, time: number) => {
  shape(ctx, [[-0.5, 0.1], [0.5, 0.1], [0.36, -0.25], [-0.36, -0.25]], "#7a5a34");
  ctx.beginPath();
  ctx.arc(0, -0.95, 0.75, 0, TAU);
  const g = ctx.createRadialGradient(-0.25, -1.25, 0.05, 0, -0.95, 0.75);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.5, cracked ? "#9ab0c8" : "#a8d8ff");
  g.addColorStop(1, cracked ? "#4a5a70" : "#3a78c8");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = INK;
  ctx.stroke();
  if (cracked) {
    ctx.beginPath();
    ctx.moveTo(-0.6, -1.3);
    ctx.lineTo(-0.2, -1.0);
    ctx.lineTo(-0.3, -0.75);
    ctx.lineTo(0.15, -0.6);
    ctx.lineTo(0.1, -0.35);
    ctx.moveTo(-0.2, -1.0);
    ctx.lineTo(0.3, -1.45);
    ctx.lineWidth = 0.05;
    ctx.stroke();
  } else {
    ctx.globalAlpha = 0.4 + Math.sin(time * 3) * 0.15;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0.1, -0.9, 0.25, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
};

/** A leather coin pouch hanging from its drawstring. */
const pouch = (ctx: Ctx2D) => {
  ctx.beginPath();
  ctx.moveTo(-0.15, 0.1);
  ctx.quadraticCurveTo(-0.75, 0.6, -0.55, 1.1);
  ctx.quadraticCurveTo(0, 1.4, 0.55, 1.1);
  ctx.quadraticCurveTo(0.75, 0.6, 0.15, 0.1);
  ctx.closePath();
  ctx.fillStyle = "#9a6a3a";
  ctx.fill();
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.22, 0.25);
  ctx.lineTo(0.22, 0.25);
  ctx.lineWidth = 0.06;
  ctx.strokeStyle = "#e0c070";
  ctx.stroke();
};

/** Three copper coins on an open palm, large enough to count. */
const coins = (ctx: Ctx2D) => {
  for (const [x, y] of [
    [-0.32, -0.15],
    [0.3, -0.18],
    [0, -0.42],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x, y, 0.24, 0.17, 0, 0, TAU);
    ctx.fillStyle = "#c87a3a";
    ctx.fill();
    ctx.lineWidth = 0.04;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, 0.12, 0.08, 0, 0, TAU);
    ctx.strokeStyle = "#8a4a1a";
    ctx.stroke();
  }
};

/** A whole fish held up in the hand, big enough to read as pay: a silver-blue body, a pale belly, a forked tail, one round eye. */
const fish = (ctx: Ctx2D) => {
  ctx.save();
  ctx.rotate(-0.35);
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = INK;
  // the tail
  ctx.beginPath();
  ctx.moveTo(0.52, 0);
  ctx.lineTo(0.92, -0.3);
  ctx.quadraticCurveTo(0.8, 0, 0.92, 0.3);
  ctx.closePath();
  ctx.fillStyle = "#5f8fc4";
  ctx.fill();
  ctx.stroke();
  // the body
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-0.78, 0);
    ctx.quadraticCurveTo(-0.3, -0.46, 0.56, -0.04);
    ctx.lineTo(0.56, 0.04);
    ctx.quadraticCurveTo(-0.3, 0.46, -0.78, 0);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = "#7fb0e0";
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  ctx.fillStyle = "#eef6ff";
  ctx.fillRect(-0.8, 0.06, 1.4, 0.4);
  ctx.restore();
  body();
  ctx.stroke();
  // the back fin, the gill and the eye
  ctx.beginPath();
  ctx.moveTo(-0.2, -0.27);
  ctx.quadraticCurveTo(0, -0.5, 0.22, -0.2);
  ctx.fillStyle = "#5f8fc4";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-0.34, 0, 0.24, -0.9, 0.9);
  ctx.lineWidth = 0.035;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-0.52, -0.06, 0.075, 0, TAU);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-0.53, -0.06, 0.035, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.restore();
};

/** A clay pot stood on the hand: a round belly, a short neck, a rolled rim, a painted band; `cracked`, a black fork down the belly and a chip out of the rim. */
const potOf = (cracked: boolean) => (ctx: Ctx2D) => {
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = INK;
  const belly = () => {
    ctx.beginPath();
    ctx.moveTo(-0.26, -0.78);
    ctx.quadraticCurveTo(-0.7, -0.6, -0.62, -0.2);
    ctx.quadraticCurveTo(-0.52, 0.2, -0.26, 0.22);
    ctx.lineTo(0.26, 0.22);
    ctx.quadraticCurveTo(0.52, 0.2, 0.62, -0.2);
    ctx.quadraticCurveTo(0.7, -0.6, 0.26, -0.78);
    ctx.closePath();
  };
  belly();
  ctx.fillStyle = "#c8744a";
  ctx.fill();
  ctx.save();
  belly();
  ctx.clip();
  // the shade side, and the painted band
  ctx.fillStyle = "#9a4f30";
  ctx.fillRect(0.2, -0.9, 0.6, 1.2);
  ctx.fillStyle = "#f2dcae";
  ctx.fillRect(-0.8, -0.42, 1.6, 0.12);
  ctx.restore();
  belly();
  ctx.stroke();
  // the neck and the rim
  ctx.beginPath();
  ctx.rect(-0.26, -0.92, 0.52, 0.16);
  ctx.fillStyle = "#b5633c";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -0.94, 0.33, 0.08, 0, 0, TAU);
  ctx.fillStyle = "#3a2218";
  ctx.fill();
  ctx.stroke();
  if (cracked) {
    ctx.beginPath();
    ctx.moveTo(-0.12, -0.9);
    ctx.lineTo(-0.02, -0.62);
    ctx.lineTo(-0.2, -0.4);
    ctx.lineTo(0.04, -0.16);
    ctx.lineTo(-0.1, 0.08);
    ctx.moveTo(-0.2, -0.4);
    ctx.lineTo(-0.42, -0.3);
    ctx.moveTo(0.04, -0.16);
    ctx.lineTo(0.3, -0.06);
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = "#1a0f0a";
    ctx.stroke();
    // a chip out of the rim
    ctx.beginPath();
    ctx.moveTo(-0.3, -1.0);
    ctx.lineTo(-0.16, -0.86);
    ctx.lineTo(-0.04, -1.0);
    ctx.closePath();
    ctx.fillStyle = "#1a0f0a";
    ctx.fill();
  }
};

/** A gold goblet of red wine, its stem in the fist at the origin: the bowl above, the foot below. */
const goblet = (ctx: Ctx2D) => {
  const gold = "#e8c050";
  const line = "#5a3a08";
  ctx.lineWidth = 0.035;
  ctx.lineJoin = "round";
  // the foot, below the fist
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 0.24, 0.07, 0, 0, TAU);
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.stroke();
  // the stem
  shape(ctx, [[-0.045, 0.48], [-0.045, -0.24], [0.045, -0.24], [0.045, 0.48]], gold, line);
  // the bowl: a deep cup on the stem, a band of shine down one side
  shape(ctx, [[-0.32, -0.86], [-0.3, -0.5], [-0.12, -0.27], [0.12, -0.27], [0.3, -0.5], [0.32, -0.86]], gold, line);
  ctx.beginPath();
  ctx.moveTo(-0.2, -0.8);
  ctx.quadraticCurveTo(-0.2, -0.46, -0.08, -0.36);
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = "#fff3c4";
  ctx.stroke();
  // the rim and the wine in it
  ctx.beginPath();
  ctx.ellipse(0, -0.86, 0.32, 0.08, 0, 0, TAU);
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.lineWidth = 0.035;
  ctx.strokeStyle = line;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -0.855, 0.26, 0.055, 0, 0, TAU);
  ctx.fillStyle = "#7a1428";
  ctx.fill();
};

/** A gold crown held in the hand: `crown`, or `crown-cracked`, split down the front. */
const crownOf = (cracked: boolean) => (ctx: Ctx2D) => {
  shape(ctx, [[-0.7, 0], [-0.8, -0.8], [-0.4, -0.35], [0, -0.95], [0.4, -0.35], [0.8, -0.8], [0.7, 0]], "#e8c050", "#6a4a10");
  ctx.beginPath();
  ctx.arc(0, -0.2, 0.1, 0, TAU);
  ctx.fillStyle = "#c0263c";
  ctx.fill();
  if (cracked) {
    ctx.beginPath();
    ctx.moveTo(0, -0.95);
    ctx.lineTo(0.08, -0.6);
    ctx.lineTo(-0.06, -0.35);
    ctx.lineTo(0.05, 0);
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = "#2a1a08";
    ctx.stroke();
  }
};

/** A wooden bucket hanging from its handle. */
const bucket = (ctx: Ctx2D) => {
  ctx.beginPath();
  ctx.moveTo(-0.7, 0.7);
  ctx.quadraticCurveTo(0, -0.4, 0.7, 0.7);
  ctx.lineWidth = 0.06;
  ctx.strokeStyle = INK;
  ctx.stroke();
  shape(ctx, [[-0.75, 0.7], [0.75, 0.7], [0.6, 1.9], [-0.6, 1.9]], "#a87a4a");
  for (const y of [0.95, 1.65]) {
    ctx.beginPath();
    ctx.moveTo(-0.72, y);
    ctx.lineTo(0.72, y);
    ctx.lineWidth = 0.07;
    ctx.strokeStyle = "#4a4a54";
    ctx.stroke();
  }
};

/** A goblin's club: a crude knotted stick, thick at the far end. */
const club = (ctx: Ctx2D) => {
  shape(ctx, [[-0.12, 0.4], [-0.14, -0.6], [-0.38, -1.7], [-0.2, -2.1], [0.25, -2.05], [0.4, -1.6], [0.14, -0.6], [0.12, 0.4]], "#8a6a42");
  for (const [x, y] of [
    [-0.1, -1.6],
    [0.15, -1.2],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 0.07, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
  }
};

/** A much bigger club: the same crude stick twice the size, its head studded with spikes. */
const clubBig = (ctx: Ctx2D) => {
  shape(ctx, [[-0.14, 0.4], [-0.17, -1.2], [-0.62, -3.1], [-0.4, -3.9], [0.45, -3.85], [0.68, -3.0], [0.17, -1.2], [0.14, 0.4]], "#7a5a36");
  for (const [x, y, dir] of [
    [-0.5, -2.7, -1],
    [-0.5, -3.4, -1],
    [0.56, -2.6, 1],
    [0.56, -3.3, 1],
  ] as const) {
    shape(ctx, [[x, y - 0.16], [x + dir * 0.42, y], [x, y + 0.16]], "#d8dce6");
  }
  shape(ctx, [[-0.16, -3.88], [0.02, -4.3], [0.2, -3.86]], "#d8dce6");
  for (const [x, y] of [
    [-0.12, -2.9],
    [0.2, -2.2],
    [0.05, -3.4],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 0.09, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
  }
};

/** The chapter-2 guild ball (crystal.ts) in its three states, by prop name. */
const CRYSTAL_HELD: Record<string, CrystalState> = { "crystal-old": "old", "crystal-old-cracked": "cracked", "crystal-clear": "clear" };
/** The ball's radius in head radii, held: with its stand it is a little taller than a head. */
const BALL_HELD = 0.62;
/**
 * The guild's crystal ball on its stand (crystal.ts), held: its stand's foot on the palm, or held up in both hands
 * by the plinth (`cup`), the fingers round its ends.
 */
const crystalHeldOf =
  (state: CrystalState, screen = false) =>
  (ctx: Ctx2D, _prop: PropAt, time: number) => {
    ctx.save();
    ctx.translate(0, 0.1 - BALL.foot * BALL_HELD);
    ctx.scale(BALL_HELD, BALL_HELD);
    drawCrystal(ctx, state, { line: 0.05 / BALL_HELD, time, held: true, ...(screen ? { screen } : {}) });
    ctx.restore();
  };

/**
 * Elowen's bow snapped at the grip and bound with cord (bow.ts), held upright by the lower limb just under the
 * binding, so the cord, the splinters and the upper half bent off true all stand clear above the fist. On video
 * (`screen`, the cel finish) it is drawn as bow.ts's SCREEN_BOW: bent hard at the break, so it reads as snapped
 * at phone size.
 */
const longbowBrokenOf = (screen: boolean) => (ctx: Ctx2D) => {
  ctx.save();
  ctx.translate(0, -(BOW.bindBottom + 0.3));
  drawBow(ctx, "broken", 0.05, screen ? SCREEN_BOW : undefined);
  ctx.restore();
};

/**
 * A big wooden tankard held by its handle: staves bound with two iron hoops, a head of foam over the rim. The fist
 * round the handle is at the origin and the body stands out beyond it the way the holder faces; the handle is left
 * open where the fingers close round it, so the fist reads in front of it.
 */
const tankard = (ctx: Ctx2D, prop: PropAt) => {
  const dir = prop.holder.turn < 0 ? -1 : 1;
  const line = 0.05 / 1.3;
  const wood = "#a87a4c";
  const woodShade = "#6e4a2a";
  const iron = "#4a4a52";
  ctx.save();
  // a big man's big tankard: a third larger than a cup in the same hand
  ctx.scale(dir * 1.3, 1.3);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const x0 = 0.2;
  const x1 = 1.02;
  const top = -0.66;
  const bottom = 0.5;
  const flare = 0.05;
  // the handle: a heavy loop from the body's side round through the fist, broken where the fingers are
  for (const [a0, a1] of [
    [-Math.PI / 2, -0.62],
    [0.62, Math.PI / 2],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x0 + 0.02, -0.08, 0.3, 0.42, 0, a0 + Math.PI, a1 + Math.PI);
    ctx.lineWidth = 0.17;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 0.17 - line * 1.6;
    ctx.strokeStyle = woodShade;
    ctx.stroke();
  }
  // the body: staves, a little wider at the foot
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(x0, top);
    ctx.lineTo(x1, top);
    ctx.lineTo(x1 + flare, bottom);
    ctx.lineTo(x0 - flare, bottom);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // its far side in shadow, and the joints between the staves
  ctx.fillStyle = woodShade;
  ctx.fillRect(x1 - 0.24, top, 0.4, bottom - top);
  ctx.strokeStyle = woodShade;
  ctx.lineWidth = line * 0.5;
  for (const k of [0.22, 0.45, 0.66]) {
    ctx.beginPath();
    ctx.moveTo(x0 + (x1 - x0) * k, top);
    ctx.lineTo(x0 - flare + (x1 - x0 + 2 * flare) * k, bottom);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x0 + 0.1, top + 0.2);
  ctx.lineTo(x0 + 0.08, bottom - 0.2);
  ctx.lineWidth = line * 0.9;
  ctx.strokeStyle = "#e8c89a";
  ctx.stroke();
  // two iron hoops round it
  for (const y of [top + 0.2, bottom - 0.18]) {
    ctx.fillStyle = iron;
    ctx.fillRect(x0 - 0.2, y - 0.055, x1 - x0 + 0.4, 0.11);
    ctx.fillStyle = "#9a9aa4";
    ctx.fillRect(x0 - 0.2, y - 0.055, x1 - x0 + 0.4, 0.025);
  }
  ctx.restore();
  body();
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the head of foam heaped over the rim, a drip of it down the side
  ctx.beginPath();
  ctx.moveTo(x0 - 0.04, top + 0.02);
  for (const [cx, r] of [
    [x0 + 0.08, 0.13],
    [x0 + 0.3, 0.17],
    [x0 + 0.56, 0.15],
    [x0 + 0.78, 0.13],
  ] as const) {
    ctx.arc(cx, top - 0.02, r, Math.PI, 0);
  }
  ctx.lineTo(x1 + 0.04, top + 0.02);
  ctx.quadraticCurveTo(x1 + 0.06, top + 0.2, x1 - 0.06, top + 0.24);
  ctx.quadraticCurveTo(x1 - 0.12, top + 0.1, x1 - 0.2, top + 0.06);
  ctx.closePath();
  ctx.fillStyle = "#fffdf6";
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
};

const DRAW: Record<string, (ctx: Ctx2D, prop: PropAt, time: number) => void> = {
  "crystal-old": crystalHeldOf("old"),
  "crystal-old-cracked": crystalHeldOf("cracked"),
  "crystal-clear": crystalHeldOf("clear"),
  "longbow-broken": longbowBrokenOf(false),
  tankard,
  club,
  "club-big": clubBig,
  "sword-broken": swordOf("broken"),
  sword: swordOf("whole"),
  "sword-legendary": swordOf("legendary"),
  longbow,
  daggers,
  crystal: crystalOf(false),
  "crystal-cracked": crystalOf(true),
  pouch,
  coins,
  fish,
  pot: potOf(false),
  "pot-cracked": potOf(true),
  crown: crownOf(false),
  "crown-cracked": crownOf(true),
  bucket,
  // drawn with the hand round it in drawProp
  phone: () => undefined,
  ring,
  paper,
  page,
  letter,
  folded,
  order,
  // drawn from both grips in drawProp
  torn: () => undefined,
  cap,
  bag,
  onigiri,
  tea,
  goblet,
  umbrella,
};

/** The few things drawn otherwise on video, in the cel finish, so that they read at phone size (see drawProp). */
const SCREEN_DRAW: Record<string, (ctx: Ctx2D, prop: PropAt, time: number) => void> = {
  "crystal-old": crystalHeldOf("old", true),
  "crystal-old-cracked": crystalHeldOf("cracked", true),
  "crystal-clear": crystalHeldOf("clear", true),
  "longbow-broken": longbowBrokenOf(true),
};

/** The skin of the hand holding a thing: a thumb laid over it is drawn in it. */
export type HandSkin = { skin: string; shade: string; line: string };

const PALE_HAND: HandSkin = { skin: "#f7e6d6", shade: "#e8c9b8", line: INK };

/**
 * A thumb over the letter's top or bottom edge where the hand holds it: it comes in
 * from outside the edge, leaning toward the middle, a nail at its tip and its far side
 * in shadow, so it reads as a thumb and not as a pale egg stuck on the paper.
 */
const thumb = (ctx: Ctx2D, lx: number, below: boolean, hand: HandSkin, edge = 0.62) => {
  ctx.save();
  ctx.translate(lx, below ? edge : -edge);
  // pointing into the letter, leaning toward its middle
  ctx.rotate((below ? 0 : Math.PI) + (lx > 0 ? -0.28 : 0.28) * (below ? 1 : -1));
  const w = 0.12;
  const reach = 0.34;
  // its root is the edge of the paper: the rest of the hand is behind the letter
  const root = 0.035;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(-w, root);
    ctx.lineTo(-w, -reach + w);
    ctx.arc(0, -reach + w, w, Math.PI, 0);
    ctx.lineTo(w * 1.1, root);
  };
  outline();
  ctx.closePath();
  ctx.fillStyle = hand.skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the side away from the light, in the skin's shadow tone
  ctx.fillStyle = hand.shade;
  ctx.fillRect(w * 0.25, -reach - 0.05, w, reach + 0.25);
  ctx.restore();
  // inked down its sides and round its tip, open at the root
  outline();
  ctx.strokeStyle = hand.line;
  ctx.lineWidth = 0.032;
  ctx.stroke();
  // the nail
  ctx.beginPath();
  ctx.moveTo(-w * 0.55, -reach + w * 1.5);
  ctx.quadraticCurveTo(-w * 0.55, -reach + w * 0.35, 0, -reach + w * 0.3);
  ctx.quadraticCurveTo(w * 0.55, -reach + w * 0.35, w * 0.55, -reach + w * 1.5);
  ctx.lineWidth = 0.022;
  ctx.stroke();
  ctx.restore();
};

/**
 * One held thing where the stage says it is. In a wide shot it is drawn a little large, or it would be a speck.
 * `screen` is the video's cel finish (render/final.ts passes it): the broken bow and the old crystal ball are drawn
 * for a phone there, and as the manga page draws them everywhere else.
 */
export const drawProp = (ctx: Ctx2D, prop: PropAt, time: number, hand: HandSkin = PALE_HAND, screen = false) => {
  const draw = (screen ? SCREEN_DRAW[prop.kind] : undefined) ?? DRAW[prop.kind];
  if (!draw || prop.shown <= 0) {
    return;
  }
  // (not one that reaches the floor)
  const size = prop.u * (prop.u < 80 && prop.kind !== "umbrella" ? 1.35 : 1) * prop.shown;
  ctx.save();
  ctx.translate(prop.x + (prop.buzz > 0 ? Math.sin(time * 90) * prop.u * 0.05 * prop.buzz : 0), prop.y);
  ctx.rotate(prop.angle);
  ctx.scale(size, size);
  ctx.lineJoin = "round";
  // a point in px, in the prop's own units
  const local = (g: { x: number; y: number }): [number, number] => {
    const dx = (g.x - prop.x) / size;
    const dy = (g.y - prop.y) / size;
    return [dx * Math.cos(prop.angle) + dy * Math.sin(prop.angle), -dx * Math.sin(prop.angle) + dy * Math.cos(prop.angle)];
  };
  // a head radius, in the prop's units
  const k = prop.u / size;
  const hung = { bag, cap, umbrella }[prop.kind as "bag"];
  if (prop.kind === "torn") {
    tornSheet(ctx, (prop.grips ?? []).map(local), hand);
  } else if (prop.kind === "phone") {
    phone(ctx, prop, hand);
  } else if (hung && prop.grip) {
    // hung from the fist: drawn from where the fist is, so the handles go up into it
    hung(ctx, prop, time, k, local(prop.grip));
  } else {
    draw(ctx, prop, time);
  }
  if ((prop.kind === "letter" || prop.kind === "folded" || prop.kind === "order") && prop.grip && !prop.grips && prop.shown >= 1) {
    // a thumb over the edge where the hand is, so the letter is held and not stuck on
    const [gx, gy] = local(prop.grip);
    const edge = { folded: 0.89, order: ORDER_H / 2 }[prop.kind as "folded"] ?? 0.62;
    thumb(ctx, clamp(gx, -0.7, 0.7), gy >= 0, hand, edge);
  }
  if ((prop.kind.startsWith("sword") || prop.kind.startsWith("club") || prop.kind === "goblet") && prop.grip && prop.shown >= 1) {
    swordFist(ctx, hand, prop.grip ? local(prop.grip) : undefined);
  }
  if (prop.kind === "onigiri" && prop.grip && prop.shown >= 1) {
    // pinched at its base: the thumb up its face from below, two fingertips round its far corner
    const dir = prop.holder.turn < 0 ? 1 : -1;
    thumb(ctx, dir * 0.14, false, hand, 0.5);
    for (const [i, y] of [-0.36, -0.2].entries()) {
      fingertip(ctx, -dir * (0.6 - i * 0.06), y, -dir * (0.36 - i * 0.04), hand);
    }
  }
  if ((prop.kind === "order" || prop.kind === "paper" || prop.kind === "letter" || prop.kind === "folded") && prop.grips && prop.shown >= 1) {
    // held in both hands: a thumb over the lower edge at each
    const edge = { folded: 0.89, order: ORDER_H / 2 }[prop.kind as "folded"] ?? 0.62;
    for (const g of prop.grips) {
      const [gx] = local(g);
      thumb(ctx, clamp(gx, -0.8, 0.8), true, hand, edge);
    }
  }
  if (CRYSTAL_HELD[prop.kind] && prop.grips && prop.shown >= 1) {
    // held up in both hands by the plinth: the fingers of each round its end
    const end = 1.12 * BALL_HELD;
    for (const g of prop.grips) {
      const [gx] = local(g);
      const side = gx < 0 ? -1 : 1;
      for (const [i, y] of [-0.04, 0.08].entries()) {
        fingertip(ctx, side * (end + 0.14), y, side * (end - 0.12 - i * 0.03), hand);
      }
    }
  }
  if (prop.kind === "tea" && prop.grips && prop.shown >= 1) {
    // the fingers of each hand round its side
    for (const g of prop.grips) {
      const [gx] = local(g);
      const side = gx < 0 ? -1 : 1;
      for (const [i, y] of [-0.1, 0.06, 0.22].entries()) {
        fingertip(ctx, side * (0.47 - i * 0.02), y, side * (0.24 - i * 0.02), hand);
      }
    }
  }
  ctx.restore();
};

/** A fist round Gram's grip (sword.ts units): four fingers wrapped across it, the thumb over the top one, the pommel showing below; one shape (cel.ts). */
const swordFist = (ctx: Ctx2D, hand: HandSkin, wrist?: [number, number]) => fistOnGrip(ctx, hand.skin, hand.shade, hand.line, wrist);

/** A fingertip laid over the edge of a held thing, from `x` reaching in to `tipX`: rounded, a nail at its end, its lower side in shadow. */
const fingertip = (ctx: Ctx2D, x: number, y: number, tipX: number, hand: HandSkin) => {
  const h = 0.075;
  const dir = Math.sign(tipX - x) || 1;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(tipX - dir * h, y - h);
    ctx.arc(tipX - dir * h, y, h, -Math.PI / 2, Math.PI / 2, dir < 0);
    ctx.lineTo(x, y + h);
  };
  shape();
  ctx.closePath();
  ctx.fillStyle = hand.skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = hand.shade;
  ctx.fillRect(Math.min(x, tipX) - 0.1, y + h * 0.25, Math.abs(tipX - x) + 0.2, h);
  ctx.restore();
  shape();
  ctx.strokeStyle = hand.line;
  ctx.lineWidth = 0.026;
  ctx.stroke();
};
