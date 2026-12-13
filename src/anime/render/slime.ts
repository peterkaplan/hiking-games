import { SLIME, type SlimeAct } from "../engine/slime";
import { TAU, clamp, hash, lerp } from "../engine/util";
import type { ExprSpec } from "../engine/vocab";

/**
 * THE SLIME, DRAWN. A blob of gel in the cel finish's manner: one flat tone, a hard shade cut from its own shape on
 * the side turned from the light and along its foot, a darker rim just inside its line, a paler core where the light
 * comes through it, one big glossy highlight and a small one, and a face of a few marks that squash and stretch with
 * the body. What it has swallowed is seen inside it through the gel. engine/slime.ts says what it is doing.
 *
 * Drawn in its own units: the origin on the floor under its middle, y down, one unit a head radius of the people it
 * stands beside (SLIME.half wide each way and SLIME.tall high at rest).
 */

type Ctx2D = CanvasRenderingContext2D;

/** The gel's colours as lit: its tone, its shade, the pale of its core, its line; and the dark of its face. */
export type SlimeInks = { base: string; shade: string; pale: string; line: string; face: string; white: string };

export type SlimePaint = {
  inks: SlimeInks;
  spec: ExprSpec;
  act: SlimeAct;
  /** the way it looks: -1 screen-left, 1 screen-right, 0 into the lens */
  facing: number;
  /** the way to the one it plays to across the frame (-1, 1): its lean and its nub go by it */
  toward: number;
  /** the side of the frame the light comes from (-1 left, 1 right) */
  key: number;
  time: number;
  seed: string;
  /** draws what is inside it, in these units (the gel is laid over it after) */
  inside?: (ctx: Ctx2D) => void;
  /** nothing of a face: seen from behind */
  back?: boolean;
};

const N = 44;

/** The outline as points from its right foot over the crown to its left foot (x, y up negative). */
const outlineOf = (act: SlimeAct, toward: number): [number, number][] => {
  const w = SLIME.half * act.sx;
  const h = SLIME.tall * act.sy;
  const lean = act.lean * toward;
  const nub = clamp(act.wobble, -1.2, 1.2) * toward;
  const pts: [number, number][] = [];
  for (let i = 0; i <= N; i += 1) {
    const a = (i / N) * Math.PI;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // a little boxy at the sides, tucked in at the foot where it meets the floor
    const tuck = 0.9 + 0.1 * Math.min(1, s * 3.2);
    let x = w * Math.sign(c) * Math.abs(c) ** 0.78 * tuck;
    let y = -h * s ** 0.88;
    // the nub on its crown, which lags behind the body
    const d = (a - Math.PI / 2) / 0.2;
    const bump = Math.exp(-d * d);
    y -= 0.5 * bump * Math.min(1.4, act.sy ** 1.5);
    x += nub * 0.55 * bump;
    // tipped the way it goes: sheared from its foot
    x += Math.sin(lean) * -y * 0.55;
    pts.push([x, y]);
  }
  return pts;
};

const trace = (ctx: Ctx2D, pts: [number, number][]) => {
  ctx.beginPath();
  const first = pts[0];
  const last = pts.at(-1);
  if (!(first && last)) {
    return;
  }
  ctx.moveTo(first[0], first[1]);
  for (let i = 1; i < pts.length; i += 1) {
    const p = pts[i] as [number, number];
    ctx.lineTo(p[0], p[1]);
  }
  // its foot: a shallow curve under it
  ctx.quadraticCurveTo((first[0] + last[0]) / 2, 0.34, first[0], first[1]);
  ctx.closePath();
};

const anger = (ctx: Ctx2D, x: number, y: number, r: number, ink: string) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = ink;
  ctx.lineWidth = r * 0.3;
  ctx.lineCap = "round";
  for (let q = 0; q < 4; q += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.arc(r * 0.72, r * 0.72, r * 0.52, Math.PI, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
};

/** The face: two eyes and a mouth, as the expression has them. `cx`, `cy` its middle; `ew` half the eyes' spread. */
const drawFace = (ctx: Ctx2D, p: SlimePaint, cx: number, cy: number, w: number, h: number) => {
  const { spec, inks, act } = p;
  const ink = inks.face;
  const gulping = act.gulp > 0.3;
  const flat = spec.open < 0.1 || Boolean(spec.blank && spec.gloom);
  const wide = !flat && (gulping || Boolean(spec.blank) || spec.open > 1.15 || (spec.iris < 0.6 && spec.brow < 0.5));
  const ew = w * 0.3;
  const rx = w * 0.082;
  const ry = Math.min(h * 0.12, w * 0.15) * (wide ? 1.2 : clamp(spec.open, 0.55, 1.1));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const side of [-1, 1]) {
    const ex = cx + side * ew;
    const ey = cy;
    if (flat) {
      ctx.beginPath();
      ctx.moveTo(ex - rx * 1.5, ey);
      ctx.lineTo(ex + rx * 1.5, ey);
      ctx.lineWidth = rx * 0.75;
      ctx.strokeStyle = ink;
      ctx.stroke();
    } else if (spec.happyEyes) {
      ctx.beginPath();
      ctx.arc(ex, ey + ry * 0.5, rx * 1.6, Math.PI * 1.12, Math.PI * 1.88);
      ctx.lineWidth = rx * 0.8;
      ctx.strokeStyle = ink;
      ctx.stroke();
    } else if (spec.squint) {
      ctx.beginPath();
      ctx.moveTo(ex - side * rx * 1.4, ey - ry * 0.8);
      ctx.lineTo(ex + side * rx * 1.2, ey);
      ctx.lineTo(ex - side * rx * 1.4, ey + ry * 0.8);
      ctx.lineWidth = rx * 0.7;
      ctx.strokeStyle = ink;
      ctx.stroke();
    } else if (wide) {
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx * 1.9, ry * 1.25, 0, 0, TAU);
      ctx.fillStyle = inks.white;
      ctx.fill();
      ctx.lineWidth = rx * 0.4;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, ey, rx * 0.55, 0, TAU);
      ctx.fillStyle = ink;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, TAU);
      ctx.fillStyle = ink;
      ctx.fill();
      // a glint in each
      ctx.beginPath();
      ctx.ellipse(ex - p.key * rx * 0.25, ey - ry * 0.42, rx * 0.36, ry * 0.26, 0, 0, TAU);
      ctx.fillStyle = inks.white;
      ctx.fill();
    }
    // brows: slanted down to the middle for anger, up for worry
    if (spec.brow >= 0.3 || spec.brow <= -0.5) {
      const tilt = clamp(spec.brow, -1, 1.2) * 0.55;
      const by = ey - ry * (flat ? 2.2 : wide ? 1.9 : 1.05) - rx * 0.5 - spec.browUp * rx;
      ctx.lineWidth = rx * 0.85;
      ctx.strokeStyle = ink;
      // the slant runs from the outer end down to the inner one (anger), the same on both eyes mirrored
      ctx.beginPath();
      ctx.moveTo(ex + side * rx * 2.1, by - tilt * rx * 2.1);
      ctx.lineTo(ex - side * rx * 2.1, by + tilt * rx * 2.1);
      ctx.stroke();
    }
    if ((spec.blush ?? 0) > 0.2) {
      ctx.beginPath();
      ctx.ellipse(ex + side * rx * 1.6, ey + ry * 1.55 + rx, rx * 1.5, rx * 0.8, 0, 0, TAU);
      ctx.fillStyle = `rgba(255,120,150,${(0.55 * clamp(spec.blush ?? 0)).toFixed(3)})`;
      ctx.fill();
    }
  }
  // the mouth
  const my = cy + Math.min(h * 0.17, w * 0.24);
  const mw = w * 0.16;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = rx * 0.62;
  const evil = spec.mouth === "smirk" && (spec.shade ?? 0) >= 0.6;
  let mouth: string = spec.mouth;
  if (gulping) {
    mouth = "gulp";
  } else if (flat && spec.blank) {
    mouth = "wavy";
  } else if (evil) {
    mouth = "grin";
  }
  switch (mouth) {
    case "gulp": {
      ctx.beginPath();
      ctx.ellipse(cx, my + mw * 0.2, mw * (0.9 + 0.5 * act.gulp), mw * (0.9 + 0.9 * act.gulp), 0, 0, TAU);
      ctx.fillStyle = "#3a1626";
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "smile": {
      ctx.beginPath();
      ctx.arc(cx, my - mw * 0.9, mw * 1.15, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
      break;
    }
    case "laugh": {
      ctx.beginPath();
      ctx.moveTo(cx - mw * 1.15, my - mw * 0.3);
      ctx.quadraticCurveTo(cx, my + mw * 1.9, cx + mw * 1.15, my - mw * 0.3);
      ctx.closePath();
      ctx.fillStyle = "#7a2238";
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "smirk": {
      ctx.beginPath();
      ctx.moveTo(cx - mw * 0.9, my);
      ctx.quadraticCurveTo(cx + mw * 0.2, my + mw * 0.5, cx + mw * 1.2, my - mw * 0.55);
      ctx.stroke();
      break;
    }
    case "grin": {
      // a wide grin full of teeth, up at both ends
      ctx.beginPath();
      ctx.moveTo(cx - mw * 1.7, my - mw * 0.55);
      ctx.quadraticCurveTo(cx, my + mw * 0.5, cx + mw * 1.7, my - mw * 0.55);
      ctx.quadraticCurveTo(cx, my + mw * 1.9, cx - mw * 1.7, my - mw * 0.55);
      ctx.closePath();
      ctx.fillStyle = inks.white;
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.clip();
      ctx.lineWidth = rx * 0.34;
      for (let k = -3; k <= 3; k += 1) {
        ctx.beginPath();
        ctx.moveTo(cx + k * mw * 0.45, my - mw);
        ctx.lineTo(cx + k * mw * 0.45, my + mw * 2);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case "grit": {
      ctx.beginPath();
      ctx.roundRect(cx - mw * 1.2, my - mw * 0.45, mw * 2.4, mw * 0.95, mw * 0.3);
      ctx.fillStyle = inks.white;
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = rx * 0.34;
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(cx + k * mw * 0.6, my - mw * 0.45);
        ctx.lineTo(cx + k * mw * 0.6, my + mw * 0.5);
        ctx.stroke();
      }
      break;
    }
    case "o":
    case "open": {
      ctx.beginPath();
      ctx.ellipse(cx, my + mw * 0.25, mw * 0.6, mw * (mouth === "o" ? 0.85 : 0.7), 0, 0, TAU);
      ctx.fillStyle = "#5a1a2c";
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "frown": {
      ctx.beginPath();
      ctx.arc(cx, my + mw * 1.3, mw * 1.1, Math.PI * 1.22, Math.PI * 1.78);
      ctx.stroke();
      break;
    }
    case "wavy": {
      ctx.beginPath();
      ctx.moveTo(cx - mw * 1.1, my);
      ctx.bezierCurveTo(cx - mw * 0.6, my - mw * 0.6, cx - mw * 0.3, my + mw * 0.6, cx, my);
      ctx.bezierCurveTo(cx + mw * 0.3, my - mw * 0.6, cx + mw * 0.6, my + mw * 0.6, cx + mw * 1.1, my);
      ctx.stroke();
      break;
    }
    case "tiny": {
      ctx.beginPath();
      ctx.arc(cx, my, rx * 0.4, 0, TAU);
      ctx.fill();
      break;
    }
    default: {
      // a flat mouth: none at all on a face at rest, a short hard line on one that is set
      if (spec.brow >= 0.3) {
        ctx.beginPath();
        ctx.moveTo(cx - mw * 0.7, my);
        ctx.lineTo(cx + mw * 0.7, my);
        ctx.stroke();
      }
    }
  }
  if (spec.vein) {
    anger(ctx, cx + w * 0.52, cy - h * 0.2, rx * 2.1, "#d8263c");
  }
  if (spec.sweat) {
    const sx = cx - w * 0.56;
    const sy = cy - h * 0.12;
    ctx.beginPath();
    ctx.moveTo(sx, sy - rx * 1.6);
    ctx.quadraticCurveTo(sx + rx * 1.1, sy + rx * 0.6, sx, sy + rx * 1.1);
    ctx.quadraticCurveTo(sx - rx * 1.1, sy + rx * 0.6, sx, sy - rx * 1.6);
    ctx.fillStyle = "rgba(235,248,255,0.92)";
    ctx.fill();
    ctx.lineWidth = rx * 0.3;
    ctx.strokeStyle = ink;
    ctx.stroke();
  }
  if (spec.gloom) {
    ctx.lineWidth = rx * 0.3;
    ctx.strokeStyle = ink;
    for (let k = -2; k <= 2; k += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + k * rx * 1.3, cy - ry * 2.6 - rx * 2.6);
      ctx.lineTo(cx + k * rx * 1.3, cy - ry * 2.6 - rx * (0.6 + 0.5 * Math.abs(k)));
      ctx.stroke();
    }
  }
};

/** Bubbles rising in the gel round what it is dissolving: `n` of them, `life` 0 to 1 through the dissolving. */
const drawBubbles = (ctx: Ctx2D, p: SlimePaint, w: number, h: number, life: number) => {
  const n = 9;
  ctx.lineWidth = 0.06;
  for (let i = 0; i < n; i += 1) {
    const r0 = hash(`${p.seed}:b${i}`);
    const r1 = hash(`${p.seed}:c${i}`);
    // each rises from by the thing to the crown, over and over, a little out of step
    const rise = (p.time * (0.7 + r1 * 0.8) + r0) % 1;
    const x = (r0 - 0.5) * w * 1.1 + Math.sin((rise + r1) * TAU) * 0.12;
    const y = -h * (0.22 + 0.6 * rise);
    const r = (0.1 + 0.16 * r1) * (1 - 0.5 * rise) * Math.sin(Math.PI * clamp(life * 1.15));
    if (r <= 0.02) {
      continue;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.stroke();
  }
};

/** Paint the slime at the origin (its foot), in its own units. */
export const paintSlime = (ctx: Ctx2D, p: SlimePaint) => {
  const { act, inks } = p;
  const w = SLIME.half * act.sx;
  const h = SLIME.tall * act.sy;
  const pts = outlineOf(act, p.toward);
  const lean = Math.sin(act.lean * p.toward) * 0.55;
  // a point of the body's own space carried with its lean
  const at = (x: number, up: number): [number, number] => [x + lean * up, -up];
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  trace(ctx, pts);
  ctx.fillStyle = inks.base;
  ctx.fill();
  if (p.inside) {
    p.inside(ctx);
  }
  ctx.save();
  trace(ctx, pts);
  ctx.clip();
  if (p.inside) {
    // the gel over what is in it
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = inks.base;
    ctx.fillRect(-w * 2, -h * 1.6, w * 4, h * 2);
    ctx.globalAlpha = 1;
  }
  // the shade: everything outside one lit oval, so it lies along the foot and up the side turned from the light
  const [lx, ly] = at(p.key * w * 0.16, h * 0.6);
  ctx.beginPath();
  ctx.rect(-w * 2, -h * 1.7, w * 4, h * 2.2);
  ctx.ellipse(lx, ly, w * 0.9, h * 0.55, p.key * 0.2 + lean * 0.5, 0, TAU);
  ctx.globalAlpha = p.inside ? 0.72 : 1;
  ctx.fillStyle = inks.shade;
  ctx.fill("evenodd");
  ctx.globalAlpha = 1;
  // the light coming back up into it off the floor: a thin paler band along the foot
  ctx.beginPath();
  ctx.ellipse(0, 0.05, w * 0.72, h * 0.085, 0, Math.PI, TAU);
  ctx.strokeStyle = inks.pale;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 0.16;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // the paler core, where the light comes through
  const [qx, qy] = at(-p.key * w * 0.08, h * 0.4);
  const core = ctx.createRadialGradient(qx, qy, 0, qx, qy, w * 0.62);
  core.addColorStop(0, inks.pale);
  core.addColorStop(0.55, inks.pale);
  core.addColorStop(1, "rgba(255,255,255,0)");
  ctx.save();
  ctx.translate(qx, qy);
  ctx.scale(1, (h * 0.36) / (w * 0.62));
  ctx.translate(-qx, -qy);
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(qx, qy, w * 0.62, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
  // the darker rim just inside its line
  trace(ctx, pts);
  ctx.strokeStyle = inks.line;
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 0.62;
  ctx.stroke();
  ctx.globalAlpha = 1;
  const eating = act.inside.find((s) => s.taken);
  if (eating) {
    drawBubbles(ctx, p, w, h, clamp(eating.come * 0.3 + eating.gone));
  }
  // the gloss: one big highlight high on the lit side, a small one under it
  const [gx, gy] = at(p.key * w * 0.46, h * 0.76);
  ctx.fillStyle = inks.white;
  ctx.beginPath();
  ctx.ellipse(gx, gy, w * 0.27, h * 0.105, p.key * 0.62 + lean * 0.5, 0, TAU);
  ctx.fill();
  const [dx, dy] = at(p.key * w * 0.7, h * 0.52);
  ctx.beginPath();
  ctx.ellipse(dx, dy, w * 0.07, h * 0.05, p.key * 0.9, 0, TAU);
  ctx.fill();
  if ((p.spec.shade ?? 0) >= 0.4 && !p.back) {
    // a brow that means harm is in shadow
    const [bx, by] = at(0, h);
    const g = ctx.createLinearGradient(bx, by, bx, by + h * 0.62);
    g.addColorStop(0, inks.line);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 0.34 * clamp(p.spec.shade ?? 0);
    ctx.fillStyle = g;
    ctx.fillRect(-w * 2, -h * 1.7, w * 4, h * 2);
    ctx.globalAlpha = 1;
  }
  if (!p.back) {
    // the face, a little toward the way it looks, carried with the lean
    const [fx, fy] = at(p.facing * w * 0.2, h * lerp(0.47, 0.5, clamp(act.sy - 1, 0, 1)));
    drawFace(ctx, p, fx, fy, w, h);
  }
  ctx.restore();
  trace(ctx, pts);
  ctx.strokeStyle = inks.line;
  ctx.lineWidth = 0.13;
  ctx.stroke();
  ctx.restore();
};

/** The burst of stars where a tackle lands: `s` seconds after it, at the origin, in the slime's units. */
export const paintHit = (ctx: Ctx2D, s: number, shows: number) => {
  const k = clamp(s / shows);
  const out = 1 - (1 - k) ** 3;
  ctx.save();
  ctx.lineJoin = "round";
  // the flash itself: a spiked star for the first two drawings
  if (k < 0.5) {
    const r = 1.2 + 2.6 * out;
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * TAU + 0.2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = "#fff6c8";
    ctx.fill();
    ctx.lineWidth = 0.16;
    ctx.strokeStyle = "#f08a1e";
    ctx.stroke();
  }
  // small five-pointed stars thrown out from it
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i - 2) * 0.72 + 0.2 * Math.sin(i * 3.1);
    const d = 1.4 + (3.4 + (i % 2) * 1.2) * out;
    const r = (0.62 + 0.2 * (i % 3)) * (1 - 0.6 * k);
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d + 1.6 * k * k);
    ctx.rotate(k * 3 + i);
    ctx.beginPath();
    for (let j = 0; j < 10; j += 1) {
      const b = (j / 10) * TAU - Math.PI / 2;
      const rr = j % 2 === 0 ? r : r * 0.45;
      ctx.lineTo(Math.cos(b) * rr, Math.sin(b) * rr);
    }
    ctx.closePath();
    ctx.globalAlpha = clamp((1 - k) * 2.2);
    ctx.fillStyle = "#ffe14a";
    ctx.fill();
    ctx.lineWidth = 0.11;
    ctx.strokeStyle = "#b8600a";
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
};
