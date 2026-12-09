import type { Placement } from "../engine/layout";
import { FEMALE, MALE, type Skeleton, skeleton } from "../engine/rig";
import { hash, noise, TAU } from "../engine/util";
import { drawEmotes, drawHeadBack, drawHeadFront, EYE_LINE, FACE_SCALE, neckOf } from "./head";
import { designOf, drawPortraitBack, drawPortraitFront } from "./portrait";
import type { CharState, Look } from "./looks";
import type { NeckRig } from "./body3d/limbs";
import { bodyMode } from "./body-mode";
import { modelled } from "./body3d/index";
import { drawBody } from "./figure";
import { drawTurnBack, drawTurnFront, type HeadView, headViewFor, turningHeads, turnNeckOf } from "./turnhead";
import { ink, vGrad } from "./pen";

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
  // the rays, each a long thin wedge from a ring behind the head; they breathe a little
  const n = 44;
  const h0 = hash(seed) * 100;
  ctx.fillStyle = "#26262c";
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
};

// ---------------------------------------------------------------- accessories

const drawAccessories = (ctx: Ctx2D, look: Look, sk: Skeleton) => {
  if (look.extras.includes("crown")) {
    ctx.save();
    ctx.translate(-0.2, -1.17);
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
  if (look.extras.includes("fur")) {
    drawFur(ctx, sk);
  }
};

/** Where the body is drawn against the head: a little to the side, and rising and falling with the breath. */
const bodyShift = (breathe: number): [number, number] => [0.05, breathe * 4];

/** The drawn head's neck in the rig's units, in the frame the body is drawn in (an untilted head). */
const neckFor = (look: Look, breathe: number, view: HeadView | null): NeckRig => {
  const spot = view ? turnNeckOf(look, view) : neckOf(look);
  const [bx, by] = bodyShift(breathe);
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
  const sk = skeleton({ ...place, turn: 1 }, look.male ? MALE : FEMALE, { turn: place.turn, back: Boolean(state.back), modelled: solid && modelled(look) });
  // looking back over the shoulder: the body is seen from behind, the face turned back to the lens
  const lookBack = Boolean(state.back) && place.subject.flags.includes("look-back");
  // hair and skirts drift, and swing through after every move before settling
  const kick = state.kick ?? 9;
  // ...and trail behind a body that is walking
  const step = sk.stride === undefined ? 0 : Math.sin(sk.stride) * 0.16 - 0.1;
  const sway = noise(state.time * 0.7, hash(state.seed) * 100) * 0.07 + Math.exp(-kick * 3.2) * Math.sin(kick * 12) * 0.22 + step;
  const breathe = Math.sin(state.time * 1.9 + hash(state.seed) * 6) * 0.012;
  const nod = state.talking ? Math.sin(state.time * 6.5) * 0.012 : 0;
  const design = designOf(look);
  // on a page the head is drawn in the round and turns with the body, the flags and the face's own tilt;
  // what was a tilt of the drawn head becomes the chin going down or up, with a little of it left as a lean
  const flags = place.subject.flags;
  const view = turningHeads() && !design
    ? headViewFor({ flags, turn: place.turn, back: Boolean(state.back), lookBack, pitch: sk.view?.pitch ?? 0, tilt: state.spec.tilt ?? 0, ...(sk.view ? { bodyYaw: sk.view.yaw } : {}) })
    : null;
  const tilt = view ? (state.spec.tilt ?? 0) * 0.3 + nod : (state.spec.tilt ?? 0) + nod;
  // a work cap stays on unless the flags take it off or a hand has it
  const hat = !(flags.includes("nocap") || (place.subject.moves ?? []).some((m) => m.verb === "cap" || m.verb.endsWith("-cap")));
  // a modelled body brings the neck, set where the drawn head would have put it (in the body's own frame);
  // seen from behind, the drawn head's own neck sits under its hair as before
  const drawsNeck = solid && (modelled(look) || sk.body !== undefined);
  // a head that turns draws its own neck behind the body (turnhead.ts), so the body brings none
  const neck = !(design || state.back || view) && drawsNeck ? neckFor(look, breathe, view) : null;
  const shift = bodyShift(breathe);
  const body = { pose: state.pose ?? place.subject.pose, sway, armsOnly: false, back: Boolean(state.back), turn: place.turn, neck, shift };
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
    ctx.translate(...bodyShift(breathe));
    drawBody(ctx, look, sk, { ...body, armsOnly: true });
    ctx.restore();
    return;
  }
  if (look.extras.includes("glow")) {
    drawGlow(ctx, sk, state.time, state.seed);
  }
  if (look.extras.includes("fur")) {
    drawCape(ctx, sk, sway);
  }
  ctx.save();
  toHead(ctx);
  ctx.translate(0, 1.0 + NECK);
  ctx.rotate(tilt);
  ctx.scale(HEAD, HEAD);
  ctx.translate(0, -1.0);
  if (design) {
    drawPortraitBack(ctx, look, design, sway);
  } else if (view) {
    drawTurnBack(ctx, look, state, view, sway, !neck, { hat });
  } else {
    drawHeadBack(ctx, look, sway, !neck);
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
      drawAccessories(ctx, look, sk);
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
