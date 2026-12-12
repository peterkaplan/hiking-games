import type { V3 } from "../light";

/**
 * Shadows a figure throws, made from the figure's own drawing: where it
 * stands (read off its layer's alpha), the shape it casts on the floor away
 * from the key, the soft dark under each foot, and on a glossy floor its
 * reflection. Each is drawn as coverage: the GPU photography multiplies it
 * in the scene's shade colour; the 2D path does the same with `multiply`.
 */

type Ctx2D = CanvasRenderingContext2D;

/** Where a figure meets the floor, in frame pixels: the feet line, each foot's middle and width, and how tall it stands. */
export type Ground = {
  feetY: number;
  feet: { x: number; w: number }[];
  /** each sole's own lowest pixel, a foot set back higher in the frame than the one in front (the cel finish's sole shadows) */
  soles: { x: number; w: number; y: number }[];
  height: number;
  x0: number;
  x1: number;
};

/** A sole is the lowest pixel of its columns within this share of the figure's height over its lowest pixel. */
const SOLE_BAND = 0.05;

const PROBE = 4;
let probe: HTMLCanvasElement | null = null;
let temp: HTMLCanvasElement | null = null;
let mirror: HTMLCanvasElement | null = null;
let band: HTMLCanvasElement | null = null;

const canvasOf = (c: HTMLCanvasElement | null, w: number, h: number) => {
  const out = c ?? document.createElement("canvas");
  if (out.width !== w || out.height !== h) {
    out.width = w;
    out.height = h;
  }
  return out;
};

/** Runs of columns whose lowest solid pixel lies within `reach` of the figure's lowest row, split where that pixel steps. */
const solesOf = (solid: (x: number, y: number) => boolean, pw: number, bottom: number, reach: number) => {
  const low: number[] = [];
  for (let x = 0; x < pw; x += 1) {
    let y = bottom;
    while (y >= bottom - reach && !solid(x, y)) {
      y -= 1;
    }
    low.push(y >= bottom - reach ? y : -1);
  }
  const soles: { x: number; w: number; y: number }[] = [];
  let from = -1;
  let deepest = -1;
  for (let x = 0; x <= pw; x += 1) {
    const y = x < pw ? (low[x] ?? -1) : -1;
    const prev = x > 0 ? (low[x - 1] ?? -1) : -1;
    const breaks = y < 0 || (from >= 0 && Math.abs(y - prev) > 1);
    if (from >= 0 && breaks) {
      soles.push({ x: ((from + x) / 2) * PROBE, w: (x - from) * PROBE, y: (deepest + 0.75) * PROBE });
      from = -1;
    }
    if (y >= 0 && from < 0) {
      from = x;
      deepest = y;
    } else if (y >= 0) {
      deepest = Math.max(deepest, y);
    }
  }
  // (a sliver a column or two wide is a toe's edge or a hem's corner, not a sole)
  return soles.filter((s) => s.w > PROBE * 2);
};

/**
 * Where the figure on `layer` (alone on it, the frame's size) stands, from a
 * quarter-size copy of its alpha. Null when it does not reach the floor in
 * the frame: cut by the bottom of the frame, or nothing there.
 */
export const groundOf = (layer: HTMLCanvasElement): Ground | null => {
  const pw = Math.max(1, Math.round(layer.width / PROBE));
  const ph = Math.max(1, Math.round(layer.height / PROBE));
  probe = canvasOf(probe, pw, ph);
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  if (!pctx) {
    return null;
  }
  pctx.setTransform(1, 0, 0, 1, 0, 0);
  pctx.globalCompositeOperation = "copy";
  pctx.drawImage(layer, 0, 0, pw, ph);
  pctx.globalCompositeOperation = "source-over";
  const a = pctx.getImageData(0, 0, pw, ph).data;
  const solid = (x: number, y: number) => (a[(y * pw + x) * 4 + 3] ?? 0) > 110;
  let bottom = -1;
  let top = -1;
  for (let y = ph - 1; y >= 0 && bottom < 0; y -= 1) {
    for (let x = 0; x < pw; x += 1) {
      if (solid(x, y)) {
        bottom = y;
        break;
      }
    }
  }
  if (bottom < 0 || bottom >= ph - 2) {
    return null;
  }
  for (let y = 0; y <= bottom && top < 0; y += 1) {
    for (let x = 0; x < pw; x += 1) {
      if (solid(x, y)) {
        top = y;
        break;
      }
    }
  }
  // the feet: runs of the figure along its two lowest rows
  const runs: { x0: number; x1: number }[] = [];
  let open = -1;
  for (let x = 0; x <= pw; x += 1) {
    const on = x < pw && (solid(x, bottom) || (bottom > 0 && solid(x, bottom - 1)));
    if (on && open < 0) {
      open = x;
    } else if (!on && open >= 0) {
      const last = runs.at(-1);
      if (last && open - last.x1 <= 2) {
        last.x1 = x - 1;
      } else {
        runs.push({ x0: open, x1: x - 1 });
      }
      open = -1;
    }
  }
  if (runs.length === 0) {
    return null;
  }
  const x0 = Math.min(...runs.map((r) => r.x0)) * PROBE;
  const x1 = (Math.max(...runs.map((r) => r.x1)) + 1) * PROBE;
  return {
    feetY: (bottom + 0.75) * PROBE,
    feet: runs.map((r) => ({ x: ((r.x0 + r.x1 + 1) / 2) * PROBE, w: (r.x1 - r.x0 + 1) * PROBE })),
    soles: solesOf(solid, pw, bottom, Math.max(2, Math.round((bottom - top + 1) * SOLE_BAND))),
    height: (bottom - top + 1) * PROBE,
    x0,
    x1,
  };
};

/**
 * The figure's shadow on the floor: its own shape squashed to a quarter of its
 * height about the feet line, thrown back (or, against the light, toward the
 * lens) and to the side away from the key, softened, and fading as it leaves
 * the feet. Coverage drawn into `into` at `scale` of the frame's size.
 */
export const castShadow = (into: Ctx2D, layer: HTMLCanvasElement, g: Ground, key: V3, scale: number, strength: number) => {
  const w = into.canvas.width;
  const h = into.canvas.height;
  temp = canvasOf(temp, w, h);
  const tctx = temp.getContext("2d");
  if (!tctx) {
    return;
  }
  // front light throws it back up the frame; light from behind throws it toward the lens
  const sy = key[2] >= -0.1 ? 0.25 : -0.3;
  const sx = Math.max(-1.1, Math.min(1.1, -key[0] / Math.max(0.3, key[1]))) * 0.55;
  const f = g.feetY;
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = "source-over";
  tctx.globalAlpha = 1;
  tctx.clearRect(0, 0, w, h);
  tctx.filter = `blur(${Math.max(1, 2 * scale).toFixed(2)}px)`;
  tctx.setTransform(scale, 0, -sx * scale, sy * scale, sx * f * scale, (1 - sy) * f * scale);
  tctx.drawImage(layer, 0, 0);
  tctx.filter = "none";
  // lighter as it leaves the feet: from full at the feet to under half at its far end
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = "destination-in";
  const far = g.height * Math.abs(sy);
  const fy = f - Math.sign(sy) * far;
  const fx = (g.x0 + g.x1) / 2 + sx * g.height;
  const grad = tctx.createLinearGradient(((g.x0 + g.x1) / 2) * scale, f * scale, fx * scale, fy * scale);
  grad.addColorStop(0, "rgba(0,0,0,1)");
  grad.addColorStop(1, "rgba(0,0,0,0.45)");
  tctx.fillStyle = grad;
  tctx.fillRect(0, 0, w, h);
  tctx.globalCompositeOperation = "source-over";
  into.save();
  into.setTransform(1, 0, 0, 1, 0, 0);
  into.globalAlpha = strength;
  into.drawImage(temp, 0, 0);
  into.restore();
};

/**
 * The soft dark right under each foot, where it meets the floor. `u` is the figure's unit in frame pixels. `hard`: a
 * sole's shadow as the cel finish paints it, a flat dark the shoe's width with a short soft edge, not a blur.
 */
export const contactShadow = (into: Ctx2D, g: Ground, u: number, scale: number, strength: number, hard = false) => {
  into.save();
  into.setTransform(scale, 0, 0, scale, 0, 0);
  if (hard) {
    for (const foot of g.soles) {
      // (wider than the shoe, and half of it below the sole's lowest pixel, so it shows past the shoe it lies under)
      const rx = Math.max(0.28 * u, foot.w / 2 + 0.12 * u);
      const ry = Math.max(2.5, 0.1 * u);
      into.save();
      into.translate(foot.x, foot.y - ry * 0.1);
      into.scale(rx, ry);
      const grad = into.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(0.78, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      into.fillStyle = grad;
      into.beginPath();
      into.arc(0, 0, 1, 0, Math.PI * 2);
      into.fill();
      into.restore();
    }
    into.restore();
    return;
  }
  for (const foot of g.feet) {
    const rx = Math.max(0.3 * u, foot.w / 2 + 0.18 * u);
    const ry = Math.max(3, 0.13 * u);
    const cy = g.feetY - ry * 0.25;
    into.save();
    into.translate(foot.x, cy);
    into.scale(rx, ry);
    const grad = into.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(0.55, `rgba(0,0,0,${(strength * 0.7).toFixed(3)})`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    into.fillStyle = grad;
    into.beginPath();
    into.arc(0, 0, 1, 0, Math.PI * 2);
    into.fill();
    into.restore();
  }
  into.restore();
};

/**
 * The soft dark along the whole foot of something resting on the floor (a kerbstone, a crate): a band under its
 * base line, darkest at the line and gone `reach` x `u` below it, with soft ends a little past its sides.
 */
export const baseShadow = (into: Ctx2D, g: Ground, u: number, scale: number, strength: number, reach = 0.35) => {
  const below = Math.max(4, reach * u);
  const x = g.x0 - below;
  const y = g.feetY - below * 0.2;
  const w = g.x1 - g.x0 + below * 2;
  const h = below * 1.2;
  band = canvasOf(band, Math.max(1, Math.ceil(w * scale)), Math.max(1, Math.ceil(h * scale)));
  const b = band.getContext("2d");
  if (!b) {
    return;
  }
  b.setTransform(band.width / w, 0, 0, band.height / h, 0, 0);
  b.globalCompositeOperation = "copy";
  // across: soft ends
  const across = b.createLinearGradient(0, 0, w, 0);
  const soft = Math.min(0.49, (below / w) * 1.5);
  across.addColorStop(0, "rgba(0,0,0,0)");
  across.addColorStop(soft, `rgba(0,0,0,${strength})`);
  across.addColorStop(1 - soft, `rgba(0,0,0,${strength})`);
  across.addColorStop(1, "rgba(0,0,0,0)");
  b.fillStyle = across;
  b.fillRect(0, 0, w, h);
  // down: from the line to nothing
  b.globalCompositeOperation = "destination-in";
  const down = b.createLinearGradient(0, 0, 0, h);
  down.addColorStop(0, "rgba(0,0,0,1)");
  down.addColorStop(0.25, "rgba(0,0,0,0.9)");
  down.addColorStop(1, "rgba(0,0,0,0)");
  b.fillStyle = down;
  b.fillRect(0, 0, w, h);
  b.globalCompositeOperation = "source-over";
  into.save();
  into.setTransform(1, 0, 0, 1, 0, 0);
  into.drawImage(band, x * scale, y * scale);
  into.restore();
};

/**
 * The figure mirrored in a glossy floor about its feet line, softened, fading
 * out over half its height. Drawn as colour into `into` (the frame's size),
 * under the cast.
 */
export const reflection = (into: Ctx2D, layer: HTMLCanvasElement, g: Ground, strength: number, pixel: number) => {
  const w = into.canvas.width;
  const h = into.canvas.height;
  mirror = canvasOf(mirror, w, h);
  const tctx = mirror.getContext("2d");
  if (!tctx) {
    return;
  }
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = "source-over";
  tctx.globalAlpha = 1;
  tctx.clearRect(0, 0, w, h);
  tctx.filter = `blur(${(2 * pixel).toFixed(2)}px)`;
  tctx.setTransform(1, 0, 0, -1, 0, 2 * g.feetY);
  tctx.drawImage(layer, 0, 0);
  tctx.filter = "none";
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = "destination-in";
  const grad = tctx.createLinearGradient(0, g.feetY, 0, g.feetY + g.height * 0.5);
  grad.addColorStop(0, "rgba(0,0,0,1)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  tctx.fillStyle = grad;
  tctx.fillRect(0, 0, w, h);
  tctx.globalCompositeOperation = "source-over";
  into.save();
  into.setTransform(1, 0, 0, 1, 0, 0);
  into.globalAlpha = strength;
  into.drawImage(mirror, 0, 0);
  into.restore();
};

type P2 = { x: number; y: number };

/** The affine map taking the three points `a` to the three points `b`, as a canvas transform [a, b, c, d, e, f]. */
export const affineOf = (a: readonly [P2, P2, P2], b: readonly [P2, P2, P2]) => {
  const [p0, p1, p2] = a;
  const [q0, q1, q2] = b;
  const ux = p1.x - p0.x;
  const uy = p1.y - p0.y;
  const vx = p2.x - p0.x;
  const vy = p2.y - p0.y;
  const det = ux * vy - uy * vx;
  if (Math.abs(det) < 1e-6) {
    return null;
  }
  // source vectors to target vectors: M [u v] = [u' v']
  const sx = q1.x - q0.x;
  const sy = q1.y - q0.y;
  const tx = q2.x - q0.x;
  const ty = q2.y - q0.y;
  const ma = (sx * vy - tx * uy) / det;
  const mc = (tx * ux - sx * vx) / det;
  const mb = (sy * vy - ty * uy) / det;
  const md = (ty * ux - sy * vx) / det;
  return [ma, mb, mc, md, q0.x - ma * p0.x - mc * p0.y, q0.y - mb * p0.x - md * p0.y] as const;
};

/**
 * A figure's shadow on a 3D set's floor: its drawing stood up as a card on its feet and laid down on the floor along
 * the light, through the lens. `card` is where the card's foot (its middle), a point along its foot and its top are
 * in the frame; `cast` where the same three fall on the floor (the foot stays where it is). The map between them is
 * fitted as an affine one, which holds for a shadow a few metres long. Softened, and lighter as it leaves the feet.
 * Coverage drawn into `into` at `scale` of the frame's size.
 */
export const castShadowOnFloor = (into: Ctx2D, layer: HTMLCanvasElement, card: readonly [P2, P2, P2], cast: readonly [P2, P2, P2], scale: number, strength: number) => {
  const m = affineOf(card, cast);
  if (!m) {
    return;
  }
  const w = into.canvas.width;
  const h = into.canvas.height;
  temp = canvasOf(temp, w, h);
  const tctx = temp.getContext("2d");
  if (!tctx) {
    return;
  }
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = "source-over";
  tctx.globalAlpha = 1;
  tctx.clearRect(0, 0, w, h);
  tctx.filter = `blur(${Math.max(1, 2.5 * scale).toFixed(2)}px)`;
  tctx.setTransform(m[0] * scale, m[1] * scale, m[2] * scale, m[3] * scale, m[4] * scale, m[5] * scale);
  tctx.drawImage(layer, 0, 0);
  tctx.filter = "none";
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = "destination-in";
  const [foot, , top] = cast;
  const grad = tctx.createLinearGradient(foot.x * scale, foot.y * scale, top.x * scale, top.y * scale);
  grad.addColorStop(0, "rgba(0,0,0,1)");
  grad.addColorStop(1, "rgba(0,0,0,0.35)");
  tctx.fillStyle = grad;
  tctx.fillRect(0, 0, w, h);
  tctx.globalCompositeOperation = "source-over";
  into.save();
  into.setTransform(1, 0, 0, 1, 0, 0);
  into.globalAlpha = strength;
  into.drawImage(temp, 0, 0);
  into.restore();
};
