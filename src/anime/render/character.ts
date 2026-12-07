import type { Placement } from "../engine/layout";
import { type Arm, FEMALE, MALE, type Skeleton, skeleton } from "../engine/rig";
import { hash, noise, TAU } from "../engine/util";
import { drawEmotes, drawHeadBack, drawHeadFront } from "./head";
import type { CharState, Look } from "./looks";
import { brush, flat, ink, LINE, type P, spline, vGrad } from "./pen";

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

/** Pale cloth is inked in warm brown, dark cloth in near-black: never black on white. */
const INK = [70, 34, 40];
const clothLine = (look: Look) => {
  const hex = look.cloth.replace("#", "");
  // the costume's own colour pulled most of the way to a red-brown ink
  const parts = [0, 2, 4].map((at, i) => Math.round(Number.parseInt(hex.slice(at, at + 2), 16) * 0.42 + (INK[i] ?? 0) * 0.58));
  return `rgb(${parts.join(",")})`;
};

// ---------------------------------------------------------------- body

type Pt = { x: number; y: number };

/** A tapered limb segment from `a` to `b`, shaded down its unlit edge. */
type Seg = { a: Pt; b: Pt; w0: number; w1: number };

/**
 * A whole limb as one flowing shape. The centre line runs through the joints
 * with the elbow rounded off, the width tapers along it, and the outline,
 * sleeve cut and shade tone are all taken from that one curve, so nothing
 * breaks at a joint.
 */
const limb = (ctx: Ctx2D, segs: Seg[], fills: string[], line: string) => {
  const first = segs[0];
  const last = segs.at(-1);
  if (!(first && last)) {
    return;
  }
  // control points: each joint softened toward its neighbours, a point mid-segment to hold the taper
  const ctrl: P[] = [[first.a.x, first.a.y]];
  const widths: number[] = [first.w0];
  for (const [i, sg] of segs.entries()) {
    ctrl.push([(sg.a.x + sg.b.x) / 2, (sg.a.y + sg.b.y) / 2]);
    widths.push((sg.w0 + sg.w1) / 2);
    const next = segs[i + 1];
    if (next) {
      const mx = (sg.a.x + sg.b.x + next.a.x + next.b.x) / 4;
      const my = (sg.a.y + sg.b.y + next.a.y + next.b.y) / 4;
      ctrl.push([sg.b.x * 0.82 + mx * 0.18, sg.b.y * 0.82 + my * 0.18]);
      widths.push(sg.w1 * 1.04);
    } else {
      ctrl.push([sg.b.x, sg.b.y]);
      widths.push(sg.w1);
    }
  }
  const STEP = 8;
  const centre = spline(ctrl, false, STEP);
  const count = centre.length;
  const widthAt = (j: number) => {
    const f = Math.min(widths.length - 1, j / STEP);
    const i = Math.min(widths.length - 2, Math.floor(f));
    const w0 = widths[i] ?? 0;
    const w1 = widths[i + 1] ?? w0;
    return w0 + (w1 - w0) * (f - i);
  };
  const normalAt = (j: number): P => {
    const p0 = centre[Math.max(0, j - 1)] ?? [0, 0];
    const p1 = centre[Math.min(count - 1, j + 1)] ?? [0, 0];
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  };
  // the limb's outline from sample `from` to the hand, both ends rounded
  const shape = (grow: number, from = 0) => {
    const left: P[] = [];
    const right: P[] = [];
    for (let j = from; j < count; j += 1) {
      const c = centre[j] ?? [0, 0];
      const n = normalAt(j);
      const w = widthAt(j) + grow;
      left.push([c[0] + n[0] * w, c[1] + n[1] * w]);
      right.push([c[0] - n[0] * w, c[1] - n[1] * w]);
    }
    const cap = (j: number, turn: number): P[] => {
      const c = centre[j] ?? [0, 0];
      const n = normalAt(j);
      const w = widthAt(j) + grow;
      const base = Math.atan2(n[1], n[0]);
      const out: P[] = [];
      for (let k = 1; k < 6; k += 1) {
        const ang = base + turn - (k / 6) * Math.PI;
        out.push([c[0] + Math.cos(ang) * w, c[1] + Math.sin(ang) * w]);
      }
      return out;
    };
    const pts = [...left, ...cap(count - 1, 0), ...right.reverse(), ...(from === 0 ? cap(0, Math.PI) : [])];
    ctx.beginPath();
    for (const [i, pt] of pts.entries()) {
      if (i === 0) {
        ctx.moveTo(pt[0], pt[1]);
      } else {
        ctx.lineTo(pt[0], pt[1]);
      }
    }
    ctx.closePath();
  };
  shape(LINE * 0.9);
  ctx.fillStyle = line;
  ctx.fill();
  shape(0);
  ctx.fillStyle = fills[0] ?? "#fff";
  ctx.fill();
  ctx.save();
  shape(0);
  ctx.clip();
  // a sleeve or glove starts at a clean cut across the limb, just past the joint
  for (const [i, fill] of fills.entries()) {
    if (i > 0 && fill && fill !== fills[0]) {
      shape(LINE, Math.round((i * 2 + 0.35) * STEP));
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }
  // one shade tone down the side turned from the light
  const mid = normalAt(Math.floor(count / 2));
  const side = mid[0] > 0.05 || (Math.abs(mid[0]) <= 0.05 && mid[1] < 0) ? -1 : 1;
  const inner: P[] = [];
  const outer: P[] = [];
  for (let j = 0; j < count; j += 1) {
    const c = centre[j] ?? [0, 0];
    const n = normalAt(j);
    const w = widthAt(j);
    inner.push([c[0] + side * n[0] * w * 0.38, c[1] + side * n[1] * w * 0.38]);
    outer.push([c[0] + side * n[0] * w * 1.6, c[1] + side * n[1] * w * 1.6]);
  }
  ctx.beginPath();
  for (const [i, pt] of [...inner, ...outer.reverse()].entries()) {
    if (i === 0) {
      ctx.moveTo(pt[0], pt[1]);
    } else {
      ctx.lineTo(pt[0], pt[1]);
    }
  }
  ctx.closePath();
  shadeFill(ctx);
  ctx.restore();
};

/**
 * A relaxed hand seen from the side: the fingers read as one tapering shape
 * with a couple of lines between them, the thumb sits apart. Sized like a
 * real hand, about three-quarters of the face.
 */
const drawHand = (ctx: Ctx2D, arm: Arm, hs: number, fill: string, line: string, pointing: boolean) => {
  ctx.save();
  ctx.translate(arm.hand.x, arm.hand.y);
  ctx.rotate(Math.atan2(arm.hand.y - arm.elbow.y, arm.hand.x - arm.elbow.x));
  ctx.scale(hs, hs);
  const sp = (pts: P[]) => spline(pts, false, 8);
  // thumb, behind the palm
  const thumb = sp([[0.15, -0.42], [0.7, -0.78], [1.3, -0.86], [1.52, -0.7], [1.2, -0.5], [0.7, -0.3]]);
  flat(ctx, thumb, fill);
  brush(ctx, thumb, { w: [0.02, 0.07, 0.07, 0.05, 0.02], color: line });
  if (pointing) {
    const finger = sp([[1.1, -0.5], [2.6, -0.46], [3.5, -0.36], [3.66, -0.2], [3.5, -0.06], [2.5, 0.0], [1.3, 0.05]]);
    flat(ctx, finger, fill);
    brush(ctx, finger, { w: [0.03, 0.07, 0.07, 0.06, 0.07, 0.05, 0.02], color: line });
  }
  const reach = pointing ? 1.75 : 2.55;
  const top = sp([[-0.25, -0.46], [0.6, -0.56], [1.4, -0.5], [reach - 0.3, -0.26], [reach, 0.04]]);
  const bottom = sp([[reach, 0.04], [reach - 0.12, 0.3], [reach - 0.7, 0.5], [0.9, 0.62], [-0.25, 0.46]]);
  flat(ctx, [...top, ...bottom], fill);
  brush(ctx, top, { w: [0, 0.06, 0.07, 0.06, 0.05], color: line });
  brush(ctx, bottom, { w: [0.05, 0.07, 0.07, 0.06, 0], color: line });
  // the gaps between fingers: two short strokes that stop before the knuckle
  for (const y of [-0.08, 0.2]) {
    brush(ctx, [[reach - 0.12 - Math.abs(y) * 0.5, y + 0.06], [1.5, y]], { w: [0.05, 0.03, 0], color: line, alpha: 0.7 });
  }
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
  const lineColor = clothLine(look);
  const w = sk.build.armW / 2;
  const sleeved = s.lower !== look.skin;
  const wrist = w * (sleeved ? 0.7 : 0.6);
  drawHand(ctx, arm, w * (look.male ? 1.2 : 1.25), s.hand, lineColor, pointing);
  limb(
    ctx,
    [
      { a: arm.shoulder, b: arm.elbow, w0: w * (sleeved ? 1.16 : 1.0), w1: w * 0.88 },
      { a: arm.elbow, b: arm.hand, w0: w * 0.88, w1: wrist },
    ],
    [s.upper, s.lower],
    lineColor
  );
  if (s.upper !== look.skin) {
    // two creases where the sleeve bunches inside the elbow
    const ux = arm.elbow.x - arm.shoulder.x;
    const uy = arm.elbow.y - arm.shoulder.y;
    const ul = Math.hypot(ux, uy) || 1;
    const nx = -uy / ul;
    const ny = ux / ul;
    for (const [back, reach] of [[0.16, 0.62], [0.42, 0.4]] as const) {
      const bx = arm.elbow.x - (ux / ul) * back;
      const by = arm.elbow.y - (uy / ul) * back;
      brush(
        ctx,
        [
          [bx + nx * w * 0.86, by + ny * w * 0.86],
          [bx + nx * w * 0.3 + (ux / ul) * 0.08, by + ny * w * 0.3 + (uy / ul) * 0.08],
          [bx + nx * w * (0.86 - reach * 1.6), by + ny * w * (0.86 - reach * 1.6)],
        ],
        { w: [0.035, 0.025, 0], color: lineColor, alpha: 0.6 }
      );
    }
  }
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
    ctx.ellipse(arm.shoulder.x * 1.0, arm.shoulder.y + 0.24, 0.36, 0.44, 0, 0, TAU);
    outline(ctx, look.cloth, look.skinLine);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(arm.shoulder.x * 1.0 - 0.26, arm.shoulder.y + 0.44, 0.36, 0.42, 0, 0, TAU);
    shadeFill(ctx);
    ctx.restore();
  }
};

/** Heads are drawn a little large for the body, as the style has them. */
const HEAD = 1.27;

/** How far the head is set down onto the shoulders: a short neck reads younger. */
const NECK = 0.2;

/** Three-quarter torso: the chest is turned, so the far shoulder is shorter. */
const TURN = 0.1;
const FAR = 0.88;

const torsoPath = (ctx: Ctx2D, sk: Skeleton, topY: number, open = false) => {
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
  if (!open) {
    ctx.closePath();
  }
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
    ctx.strokeStyle = trim;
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
  outline(ctx, look.cloth, look.outfit === "gown" ? "#3a0616" : look.skinLine);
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
  const line = clothLine(look);
  const knee = (b.hipY + b.floorY) / 2 - 0.2;
  // the far leg first, so the near one overlaps it
  for (const side of [1, -1]) {
    const hx = side * b.hipW * 0.5 + (side > 0 ? TURN * 0.5 : 0);
    const ax = side * b.hipW * 0.44 + (side > 0 ? TURN : 0);
    const ankle = b.floorY - 0.5;
    // the foot: a boot turned a little toward the camera
    ctx.beginPath();
    ctx.moveTo(ax - 0.3, ankle - 0.1);
    ctx.lineTo(ax + 0.3, ankle - 0.1);
    ctx.quadraticCurveTo(ax + 0.86, ankle + 0.2, ax + 0.9, b.floorY - 0.06);
    ctx.quadraticCurveTo(ax + 0.9, b.floorY + 0.04, ax + 0.74, b.floorY + 0.04);
    ctx.lineTo(ax - 0.32, b.floorY + 0.04);
    ctx.closePath();
    outline(ctx, boots, "#05040a");
    limb(
      ctx,
      [
        { a: { x: hx, y: b.hipY - 0.3 }, b: { x: (hx + ax) / 2 + 0.04, y: knee }, w0: b.hipW * 0.52, w1: 0.4 },
        { a: { x: (hx + ax) / 2 + 0.04, y: knee }, b: { x: ax, y: ankle }, w0: 0.4, w1: 0.29 },
      ],
      [color, boots],
      line
    );
  }
};

const drawOutfit = (ctx: Ctx2D, look: Look, sk: Skeleton, sway: number) => {
  const b = sk.build;
  const line = clothLine(look);

  if (look.outfit === "gown") {
    // bare shoulders: the skin runs up into the neck, so only the sides are inked
    torsoPath(ctx, sk, b.shoulderY - 0.06);
    ctx.fillStyle = look.skin;
    ctx.fill();
    // the slope from the neck out to each shoulder
    const sy = b.shoulderY;
    const nearSlope: P[] = [[-b.shoulderW * 0.86, sy + 0.02], [-0.7, sy - 0.12], [-0.44, sy - 0.3], [-0.4, sy - 0.46]];
    const farSlope: P[] = [[0.0, sy - 0.4], [0.1, sy - 0.26], [0.5, sy - 0.12], [b.shoulderW * 0.8, sy + 0.02]];
    flat(ctx, [...spline(nearSlope, false, 8), [-0.4, sy + 0.02]], look.skin);
    flat(ctx, [...spline(farSlope, false, 8), [0.0, sy + 0.02]], look.skin);
    brush(ctx, spline(nearSlope, false, 8), { w: [0.018, 0.016, 0.012, 0], color: look.skinLine });
    brush(ctx, spline(farSlope, false, 8), { w: [0, 0.012, 0.016, 0.018], color: look.skinLine });
    ctx.save();
    ctx.beginPath();
    ctx.rect(-9, b.shoulderY + 0.05, 18, 20);
    ctx.clip();
    torsoPath(ctx, sk, b.shoulderY - 0.06, true);
    ctx.strokeStyle = look.skinLine;
    ctx.lineWidth = LINE;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    torsoPath(ctx, sk, b.shoulderY - 0.06);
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
    outline(ctx, look.cloth, look.skinLine);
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
      outline(ctx, "#ffffff", look.skinLine);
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
    outline(ctx, look.cloth, line);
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
    highCollar(ctx, b.shoulderY, true, look.cloth, line);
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
    outline(ctx, look.cloth, line);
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
  ctx.strokeStyle = clothLine(look);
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
  if (place.above) {
    // seen from above: the head rolled a little to one side on the pillow
    ctx.rotate(-0.3);
  } else if (place.subject.flags.includes("lying")) {
    // on their back, head to screen-left, face to the ceiling
    ctx.rotate(-Math.PI / 2);
  }
  ctx.scale(place.u * facing, place.u);
  ctx.rotate(Math.abs(sk.lean));
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (state.armsOnly) {
    ctx.translate(0.05, breathe * 4);
    for (const arm of arms) {
      drawArm(ctx, look, arm, sk, false);
    }
    ctx.restore();
    return;
  }
  if (look.extras.includes("fur")) {
    drawCape(ctx, sk, sway);
  }
  ctx.save();
  ctx.translate(0, 1.0 + NECK);
  ctx.rotate(tilt);
  ctx.scale(HEAD, HEAD);
  ctx.translate(0, -1.0);
  drawHeadBack(ctx, look, sway);
  ctx.restore();

  ctx.save();
  ctx.translate(0.05, breathe * 4);
  // arms pressing straight down are in front of the body, not behind it
  const armsFront = place.subject.pose === "pump";
  for (const arm of arms) {
    if (!(arm.raised || armsFront)) {
      drawArm(ctx, look, arm, sk, pointing && arm === sk.right);
    }
  }
  drawOutfit(ctx, look, sk, sway);
  shadeBody(ctx, look, sk);
  if (armsFront) {
    for (const arm of arms) {
      drawArm(ctx, look, arm, sk, false);
    }
  }
  ctx.restore();

  ctx.save();
  ctx.translate(0, 1.0 + NECK);
  ctx.rotate(tilt);
  ctx.scale(HEAD, HEAD);
  ctx.translate(0, -1.0);
  drawHeadFront(ctx, look, state, sway);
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
