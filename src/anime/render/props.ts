import type { PropAt } from "../engine/stage";
import { clamp, TAU } from "../engine/util";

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

const phone = (ctx: Ctx2D, prop: PropAt) => {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(-0.33, -0.62, 0.66, 1.24, 0.11);
  ctx.fill();
  ctx.fillStyle = prop.buzz > 0 ? "#fffdf2" : CREAM;
  ctx.beginPath();
  ctx.roundRect(-0.26, -0.53, 0.52, 1.06, 0.05);
  ctx.fill();
  // a thread on the screen: one bubble in the spot colour when a text has just landed
  ctx.fillStyle = prop.buzz > 0 ? ROSE : "#b9b1a0";
  ctx.beginPath();
  ctx.roundRect(-0.2, -0.36, 0.34, 0.17, 0.06);
  ctx.fill();
  ctx.fillStyle = "#cfc8b6";
  ctx.beginPath();
  ctx.roundRect(-0.2, -0.12, 0.26, 0.12, 0.05);
  ctx.fill();
  if (prop.buzz > 0) {
    // it shakes in the hand: short arcs either side
    ctx.strokeStyle = INK;
    ctx.lineCap = "round";
    ctx.lineWidth = 0.06;
    ctx.globalAlpha = prop.buzz;
    for (const side of [-1, 1]) {
      for (const r of [0.56, 0.76]) {
        ctx.beginPath();
        ctx.arc(0, 0, r, side > 0 ? -0.5 : Math.PI - 0.5, side > 0 ? 0.5 : Math.PI + 0.5);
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

const DRAW: Record<string, (ctx: Ctx2D, prop: PropAt, time: number) => void> = { phone, ring, paper, page, letter };

/** The skin of the hand holding a thing: a thumb laid over it is drawn in it. */
export type HandSkin = { skin: string; shade: string; line: string };

const PALE_HAND: HandSkin = { skin: "#f7e6d6", shade: "#e8c9b8", line: INK };

/**
 * A thumb over the letter's top or bottom edge where the hand holds it: it comes in
 * from outside the edge, leaning toward the middle, a nail at its tip and its far side
 * in shadow, so it reads as a thumb and not as a pale egg stuck on the paper.
 */
const thumb = (ctx: Ctx2D, lx: number, below: boolean, hand: HandSkin) => {
  ctx.save();
  ctx.translate(lx, below ? 0.62 : -0.62);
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

/** One held thing where the stage says it is. In a wide shot it is drawn a little large, or it would be a speck. */
export const drawProp = (ctx: Ctx2D, prop: PropAt, time: number, hand: HandSkin = PALE_HAND) => {
  const draw = DRAW[prop.kind];
  if (!draw || prop.shown <= 0) {
    return;
  }
  const size = prop.u * (prop.u < 80 ? 1.35 : 1) * prop.shown;
  ctx.save();
  ctx.translate(prop.x + (prop.buzz > 0 ? Math.sin(time * 90) * prop.u * 0.05 * prop.buzz : 0), prop.y);
  ctx.rotate(prop.angle);
  ctx.scale(size, size);
  ctx.lineJoin = "round";
  draw(ctx, prop, time);
  if (prop.kind === "letter" && prop.grip && prop.shown >= 1) {
    // a thumb over the edge where the hand is, so the letter is held and not stuck on
    const dx = (prop.grip.x - prop.x) / size;
    const dy = (prop.grip.y - prop.y) / size;
    const lx = clamp(dx * Math.cos(prop.angle) + dy * Math.sin(prop.angle), -0.7, 0.7);
    const ly = -dx * Math.sin(prop.angle) + dy * Math.cos(prop.angle);
    thumb(ctx, lx, ly >= 0, hand);
  }
  ctx.restore();
};
