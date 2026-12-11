import { CanvasTexture, LinearFilter, LinearMipmapNearestFilter, RepeatWrapping, type Texture } from "three";

/**
 * Painted textures, made by code once per set with the 2D context, the way a
 * background painter lays a surface in: a wash of the material's own colour,
 * broad soft blotches where the pigment pooled, strokes that follow the
 * material (stone courses, wood grain, the weave of a carpet), and the
 * material's drawn detail (mortar, veins, lead, joints) in a shade of the
 * surface's own colour, never black. Everything here is deterministic (seeded)
 * and tiles seamlessly unless it is a picture.
 *
 * Each painter returns a canvas; `texture()` wraps one as a mipmapped,
 * repeating three.js texture, cached by its key so a set paints each once.
 *
 *   ashlar   blocks of warm stone, mortar lighter than the stone, worn edges, stains, chips
 *   flags    a checker of polished marble flags with veins and a fine grout
 *   marble   veined marble (pillars, steps, mouldings)
 *   plaster  low-frequency mottle and dry-brush strokes
 *   timber   planks with grain along their length
 *   carpet   a woven runner: field, damask, gold border (u across, v along)
 *   gold     gilding: scrollwork pressed into it, burnish
 *   velvet   button-tufted velvet
 *   leaded   diamond quarries of pale glass in lead
 *   brick, concrete, asphalt, metal, foliage, water (wet ground), sky
 */

export type Rand = () => number;

/** A seeded random stream (Park–Miller), the same numbers every run. */
export const rand = (seed: number): Rand => {
  let s = (Math.floor(Math.abs(seed) * 7919 + 104_729) % 2_147_483_646) + 1;
  return () => {
    s = (s * 16_807) % 2_147_483_647;
    return (s - 1) / 2_147_483_646;
  };
};

export type Rgb = [number, number, number];

export const rgbOf = (hex: string): Rgb => {
  const h = hex.replace("#", "");
  return [Number.parseInt(h.slice(0, 2), 16), Number.parseInt(h.slice(2, 4), 16), Number.parseInt(h.slice(4, 6), 16)];
};

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

/** A colour as a CSS string, with alpha. */
export const css = (c: Rgb, a = 1) => `rgba(${clamp255(c[0])},${clamp255(c[1])},${clamp255(c[2])},${a.toFixed(3)})`;

/** Lighter (k > 1) or darker (k < 1). */
export const tone = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** A colour nudged in value and warmth, as a painter's mix drifts: warm > 0 toward orange, < 0 toward blue. */
export const vary = (c: Rgb, value: number, warm = 0): Rgb => [c[0] * (1 + value + warm * 0.6), c[1] * (1 + value + warm * 0.1), c[2] * (1 + value - warm * 0.8)];

/** A darker, cooler shade of a surface's own colour: what its drawn detail is painted in. */
export const shadeOf = (c: Rgb, k = 0.72): Rgb => [c[0] * k * 0.94, c[1] * k * 0.96, c[2] * k * 1.06];

type Ctx = CanvasRenderingContext2D;

const canvasOf = (w: number, h: number): [HTMLCanvasElement, Ctx] => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) {
    throw new Error("no 2D context");
  }
  return [c, ctx];
};

/** Draw something so it wraps round the tile's edges: drawn again one tile over wherever it crosses an edge. */
const wrapped = (w: number, h: number, x: number, y: number, r: number, draw: (dx: number, dy: number) => void) => {
  const xs = [0];
  const ys = [0];
  if (x - r < 0) {
    xs.push(w);
  }
  if (x + r > w) {
    xs.push(-w);
  }
  if (y - r < 0) {
    ys.push(h);
  }
  if (y + r > h) {
    ys.push(-h);
  }
  for (const dx of xs) {
    for (const dy of ys) {
      draw(dx, dy);
    }
  }
};

/** A soft round blotch of pigment, wrapping. */
const blotch = (ctx: Ctx, w: number, h: number, x: number, y: number, r: number, c: Rgb, a: number, tile = true) => {
  const draw = (dx: number, dy: number) => {
    const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
    g.addColorStop(0, css(c, a));
    g.addColorStop(0.55, css(c, a * 0.55));
    g.addColorStop(1, css(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
  };
  if (tile) {
    wrapped(w, h, x, y, r, draw);
  } else {
    draw(0, 0);
  }
};

/** Broad soft unevenness over the whole tile: the wash a painter lays first. */
const wash = (ctx: Ctx, w: number, h: number, base: Rgb, r: Rand, n: number, size: number, amount: number) => {
  for (let i = 0; i < n; i += 1) {
    const light = r() < 0.5;
    const c = vary(base, light ? amount : -amount, (r() - 0.5) * amount * 1.4);
    blotch(ctx, w, h, r() * w, r() * h, size * (0.5 + r()), c, 0.25 + r() * 0.35);
  }
};

/** A brush stroke: a tapered ribbon along a gentle curve. */
const stroke = (ctx: Ctx, x0: number, y0: number, x1: number, y1: number, width: number, c: Rgb, a: number, bend = 0) => {
  const mx = (x0 + x1) / 2 - (y1 - y0) * bend;
  const my = (y0 + y1) / 2 + (x1 - x0) * bend;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / len) * width * 0.5;
  const ny = ((x1 - x0) / len) * width * 0.5;
  ctx.fillStyle = css(c, a);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx + nx, my + ny, x1, y1);
  ctx.quadraticCurveTo(mx - nx, my - ny, x0, y0);
  ctx.fill();
};

/** Dry-brush strokes laid along a direction, wrapping. */
const dryBrush = (ctx: Ctx, w: number, h: number, base: Rgb, r: Rand, n: number, len: number, width: number, angle: number, amount: number, alpha: number) => {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  for (let i = 0; i < n; i += 1) {
    const x = r() * w;
    const y = r() * h;
    const l = len * (0.5 + r());
    const c = vary(base, (r() - 0.5) * 2 * amount, (r() - 0.5) * amount);
    const wd = width * (0.4 + r());
    wrapped(w, h, x, y, l, (dx, dy) => {
      stroke(ctx, x + dx - ca * l * 0.5, y + dy - sa * l * 0.5, x + dx + ca * l * 0.5, y + dy + sa * l * 0.5, wd, c, alpha * (0.5 + r()), (r() - 0.5) * 0.08);
    });
  }
};

/** A wandering vein, wrapping round the tile: a marble's or a crack's line. */
const vein = (ctx: Ctx, w: number, h: number, r: Rand, c: Rgb, a: number, width: number, steps: number, stepLen: number) => {
  let x = r() * w;
  let y = r() * h;
  let ang = r() * Math.PI * 2;
  const pts: [number, number][] = [[x, y]];
  for (let i = 0; i < steps; i += 1) {
    ang += (r() - 0.5) * 0.9;
    x += Math.cos(ang) * stepLen;
    y += Math.sin(ang) * stepLen;
    pts.push([x, y]);
  }
  for (const dx of [-w, 0, w]) {
    for (const dy of [-h, 0, h]) {
      ctx.beginPath();
      for (const [i, p] of pts.entries()) {
        if (i === 0) {
          ctx.moveTo(p[0] + dx, p[1] + dy);
        } else {
          ctx.lineTo(p[0] + dx, p[1] + dy);
        }
      }
      ctx.strokeStyle = css(c, a);
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  }
};

/**
 * A broad feathered vein, as a painter lays marble: a wide soft stroke of the vein's colour sweeping across
 * the stone, its edges blurred away, with a narrower, slightly stronger heart. Wraps round the tile.
 */
const featherVein = (ctx: Ctx, w: number, h: number, r: Rand, c: Rgb, a: number, width: number, steps: number, stepLen: number) => {
  let x = r() * w;
  let y = r() * h;
  let ang = r() * Math.PI * 2;
  const pts: [number, number][] = [[x, y]];
  for (let i = 0; i < steps; i += 1) {
    ang += (r() - 0.5) * 0.55;
    x += Math.cos(ang) * stepLen;
    y += Math.sin(ang) * stepLen;
    pts.push([x, y]);
  }
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [wk, ak, blur] of [
    [1, 1, 0.45],
    [0.35, 0.6, 0.15],
  ] as [number, number, number][]) {
    ctx.filter = `blur(${(width * blur).toFixed(1)}px)`;
    ctx.strokeStyle = css(c, a * ak);
    ctx.lineWidth = width * wk;
    for (const dx of [-w, 0, w]) {
      for (const dy of [-h, 0, h]) {
        ctx.beginPath();
        ctx.moveTo((pts[0]?.[0] ?? 0) + dx, (pts[0]?.[1] ?? 0) + dy);
        // through the midpoints, so the vein bends smoothly rather than in kinks
        for (let i = 1; i < pts.length - 1; i += 1) {
          const p = pts[i] ?? [0, 0];
          const q = pts[i + 1] ?? p;
          ctx.quadraticCurveTo(p[0] + dx, p[1] + dy, (p[0] + q[0]) / 2 + dx, (p[1] + q[1]) / 2 + dy);
        }
        ctx.stroke();
      }
    }
  }
  ctx.filter = "none";
  ctx.restore();
};

/**
 * The cloudy drift in a stone's value, in three octaves (broad, middling, small), each a scatter of soft
 * blotches a little lighter or darker: about `amount` either way in all. Over (x0, y0, w, h); wraps when `tile`.
 */
const drift = (ctx: Ctx, x0: number, y0: number, w: number, h: number, base: Rgb, r: Rand, amount: number, tile: boolean) => {
  const big = Math.max(w, h);
  for (const [frac, n] of [
    [0.5, 5],
    [0.22, 14],
    [0.09, 44],
  ] as [number, number][]) {
    for (let i = 0; i < n; i += 1) {
      const v = (r() - 0.5) * 2 * amount;
      blotch(ctx, w, h, x0 + r() * w, y0 + r() * h, big * frac * (0.6 + r() * 0.8), vary(base, v, (r() - 0.5) * amount * 0.6), 0.55, tile);
    }
  }
};

const roundRect = (ctx: Ctx, x: number, y: number, w: number, h: number, rad: number) => {
  const q = Math.min(rad, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + q);
  ctx.lineTo(x + w, y + h - q);
  ctx.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
  ctx.lineTo(x + q, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - q);
  ctx.lineTo(x, y + q);
  ctx.quadraticCurveTo(x, y, x + q, y);
  ctx.closePath();
};

/** One block of stone or one brick: its own mix, a soft gradient, worn edges, strokes, and now and then a stain or a chip. */
const block = (ctx: Ctx, x: number, y: number, w: number, h: number, base: Rgb, r: Rand, o: { stain: number; chip: number; wear: number; grain: number }) => {
  const c = vary(base, (r() - 0.5) * 0.08, (r() - 0.5) * 0.06);
  ctx.save();
  roundRect(ctx, x, y, w, h, o.wear);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, css(tone(c, 1.035)));
  g.addColorStop(0.6, css(c));
  g.addColorStop(1, css(tone(c, 0.95)));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // pigment pooled across the face
  for (let i = 0; i < 3; i += 1) {
    blotch(ctx, 0, 0, x + r() * w, y + r() * h, Math.max(w, h) * (0.25 + r() * 0.35), vary(c, (r() - 0.5) * 0.08, (r() - 0.5) * 0.08), 0.35, false);
  }
  // the stone's grain, laid along the course
  for (let i = 0; i < o.grain; i += 1) {
    const yy = y + r() * h;
    const xx = x + r() * w * 0.6;
    stroke(ctx, xx, yy, xx + w * (0.2 + r() * 0.5), yy + (r() - 0.5) * h * 0.1, 1 + r() * 2.5, vary(c, (r() - 0.5) * 0.12), 0.18);
  }
  if (r() < o.stain) {
    // a stain run down from the top or pooled at a corner
    const sx = x + r() * w;
    const sg = ctx.createLinearGradient(sx, y, sx, y + h);
    const sc = mixRgb(c, [150, 120, 95], 0.5);
    sg.addColorStop(0, css(sc, 0.22));
    sg.addColorStop(1, css(sc, 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(sx, y + h * 0.25, w * (0.1 + r() * 0.15), h * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // worn edges: the arris catches the light along the top and left, a hair of shade along the bottom and right
  ctx.save();
  roundRect(ctx, x, y, w, h, o.wear);
  ctx.clip();
  ctx.strokeStyle = css(tone(c, 1.1), 0.55);
  ctx.lineWidth = Math.max(1.5, o.wear * 0.6);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.strokeStyle = css(shadeOf(c, 0.86), 0.5);
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.stroke();
  ctx.restore();
  if (r() < o.chip) {
    // a chipped corner: a bite out of the arris, lighter inside, its lower lip in shade
    const cx = r() < 0.5 ? x : x + w;
    const cy = r() < 0.5 ? y : y + h;
    const s = Math.min(w, h) * (0.12 + r() * 0.12);
    const sx = cx === x ? 1 : -1;
    const sy = cy === y ? 1 : -1;
    ctx.fillStyle = css(tone(c, 1.08));
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + sx * s * (0.8 + r() * 0.6), cy);
    ctx.lineTo(cx + sx * s * 0.4, cy + sy * s * 0.5);
    ctx.lineTo(cx, cy + sy * s * (0.7 + r() * 0.5));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = css(shadeOf(c, 0.8), 0.6);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
};

export type AshlarOpts = { stone: string; mortar: string; cols: number; rows: number; size?: number; seed?: number; stain?: number; chip?: number };

/** Ashlar: courses of dressed stone, each block its own mix, joints a lighter mortar. Tile: `cols` blocks by `rows` courses. */
export const ashlar = (o: AshlarOpts) => {
  const W = o.size ?? 1024;
  const H = W;
  const [c, ctx] = canvasOf(W, H);
  const r = rand(o.seed ?? 11);
  const stone = rgbOf(o.stone);
  ctx.fillStyle = css(rgbOf(o.mortar));
  ctx.fillRect(0, 0, W, H);
  const bw = W / o.cols;
  const bh = H / o.rows;
  const m = Math.max(2, W / 260);
  for (let row = 0; row < o.rows; row += 1) {
    const off = (row % 2) * bw * 0.5;
    for (let col = -1; col < o.cols; col += 1) {
      const x = col * bw + off;
      const y = row * bh;
      // each block also drawn a tile over, so the half blocks at the edges wrap
      const seed = r();
      for (const dx of [0, W]) {
        if (x + dx + bw > 0 && x + dx < W) {
          const rr = rand(seed * 1e6);
          block(ctx, x + dx + m / 2, y + m / 2, bw - m, bh - m, stone, rr, { stain: o.stain ?? 0.14, chip: o.chip ?? 0.1, wear: m * 2.2, grain: 5 });
        }
      }
    }
  }
  return c;
};

export type FlagsOpts = { a: string; b: string; grout: string; n: number; vein?: string; size?: number; seed?: number };

/** Polished flags in a checker of two marbles, veined, with a fine grout. Tile: n by n flags. */
export const flags = (o: FlagsOpts) => {
  const S = o.size ?? 1024;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 23);
  ctx.fillStyle = css(rgbOf(o.grout));
  ctx.fillRect(0, 0, S, S);
  const f = S / o.n;
  const g = Math.max(1.5, S / 420);
  for (let i = 0; i < o.n; i += 1) {
    for (let j = 0; j < o.n; j += 1) {
      const base = rgbOf((i + j) % 2 === 0 ? o.a : o.b);
      const col = vary(base, (r() - 0.5) * 0.05, (r() - 0.5) * 0.04);
      const x = i * f + g / 2;
      const y = j * f + g / 2;
      const s = f - g;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, s, s);
      ctx.clip();
      ctx.fillStyle = css(col);
      ctx.fillRect(x, y, s, s);
      // a cloudy drift in value, about 5% either way, in three octaves
      drift(ctx, x, y, s, s, col, r, 0.05, false);
      // two or three broad feathered veins sweep across the flag, faint: polished stone, not cracks
      const vc = o.vein ? rgbOf(o.vein) : shadeOf(col, 0.55);
      const k1 = s / 512;
      const nv = r() < 0.5 ? 2 : 3;
      for (let k = 0; k < nv; k += 1) {
        ctx.save();
        ctx.translate(x, y);
        featherVein(ctx, s, s, r, vc, 0.08 + r() * 0.04, (6 + r() * 8) * k1 * 1.4, 9, s / 7);
        ctx.restore();
      }
      // the polish: a soft lighter sweep across one corner
      const lg = ctx.createLinearGradient(x, y, x + s, y + s);
      lg.addColorStop(0, css([255, 255, 255], 0.07));
      lg.addColorStop(0.5, css([255, 255, 255], 0));
      ctx.fillStyle = lg;
      ctx.fillRect(x, y, s, s);
      ctx.restore();
      ctx.strokeStyle = css(tone(col, 1.06), 0.5);
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    }
  }
  return c;
};

export type MarbleOpts = { base: string; vein: string; size?: number; seed?: number; veins?: number; cloud?: number };

/** Veined marble, tiling. */
export const marble = (o: MarbleOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 31);
  const base = rgbOf(o.base);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, S, S);
  // a cloudy drift in value, about 5% either way, in three octaves; then a few broad feathered veins
  drift(ctx, 0, 0, S, S, base, r, o.cloud ?? 0.05, true);
  const vc = rgbOf(o.vein);
  const k1 = S / 512;
  for (let i = 0; i < (o.veins ?? 3); i += 1) {
    featherVein(ctx, S, S, r, vc, 0.08 + r() * 0.04, (6 + r() * 8) * k1, 12, S / 9);
  }
  return c;
};

export type PlasterOpts = { base: string; size?: number; seed?: number; amount?: number };

/** Plaster: a low, broad mottle and sparse dry-brush strokes running down the wall. */
export const plaster = (o: PlasterOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 41);
  const base = rgbOf(o.base);
  const k = o.amount ?? 1;
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, S, S);
  wash(ctx, S, S, base, r, 30, S * 0.3, 0.035 * k);
  dryBrush(ctx, S, S, base, r, 70, S * 0.25, S * 0.012, Math.PI / 2, 0.06 * k, 0.12);
  return c;
};

export type TimberOpts = { wood: string; planks: number; size?: number; seed?: number; vertical?: boolean };

/** Planks with grain along their length (across u, along v when vertical). */
export const timber = (o: TimberOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 53);
  const wood = rgbOf(o.wood);
  if (!o.vertical) {
    ctx.translate(S, 0);
    ctx.rotate(Math.PI / 2);
  }
  const pw = S / o.planks;
  for (let i = 0; i < o.planks; i += 1) {
    const col = vary(wood, (r() - 0.5) * 0.14, (r() - 0.5) * 0.08);
    const x = i * pw;
    ctx.fillStyle = css(col);
    ctx.fillRect(x, 0, pw, S);
    // grain: long strokes down the plank, a knot now and then
    for (let k = 0; k < 22; k += 1) {
      const gx = x + r() * pw;
      const gy = r() * S;
      const len = S * (0.2 + r() * 0.6);
      const gc = vary(col, (r() - 0.6) * 0.22, (r() - 0.5) * 0.1);
      for (const dy of [-S, 0, S]) {
        stroke(ctx, gx, gy + dy, gx + (r() - 0.5) * pw * 0.2, gy + len + dy, 1 + r() * 2.5, gc, 0.35, (r() - 0.5) * 0.04);
      }
    }
    if (r() < 0.4) {
      const ky = r() * S;
      const kx = x + pw * (0.3 + r() * 0.4);
      ctx.strokeStyle = css(shadeOf(col, 0.7), 0.45);
      ctx.lineWidth = 1.5;
      for (let k = 1; k <= 3; k += 1) {
        ctx.beginPath();
        ctx.ellipse(kx, ky, pw * 0.05 * k, pw * 0.12 * k, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // the joint between planks: a darker hair, a lighter arris
    ctx.fillStyle = css(shadeOf(col, 0.62), 0.8);
    ctx.fillRect(x, 0, Math.max(1.5, pw * 0.025), S);
    ctx.fillStyle = css(tone(col, 1.12), 0.5);
    ctx.fillRect(x + Math.max(1.5, pw * 0.025), 0, 1.5, S);
  }
  return c;
};

export type CarpetOpts = { field: string; border: string; size?: number; seed?: number; along?: number };

/** Wool's mottle: every pixel a little lighter or darker by a soft noise about `amount` either way, wrapping. */
const mottle = (ctx: Ctx, w: number, h: number, r: Rand, amount: number, cellPx: number) => {
  const gw = Math.max(1, Math.round(w / cellPx));
  const gh = Math.max(1, Math.round(h / cellPx));
  const grid = new Float32Array(gw * gh);
  for (let i = 0; i < grid.length; i += 1) {
    grid[i] = (r() - 0.5) * 2 * amount;
  }
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y += 1) {
    const gy = (y / h) * gh;
    const y0 = Math.floor(gy) % gh;
    const y1 = (y0 + 1) % gh;
    const fy = gy - Math.floor(gy);
    for (let x = 0; x < w; x += 1) {
      const gx = (x / w) * gw;
      const x0 = Math.floor(gx) % gw;
      const x1 = (x0 + 1) % gw;
      const fx = gx - Math.floor(gx);
      const a0 = (grid[y0 * gw + x0] ?? 0) * (1 - fx) + (grid[y0 * gw + x1] ?? 0) * fx;
      const a1 = (grid[y1 * gw + x0] ?? 0) * (1 - fx) + (grid[y1 * gw + x1] ?? 0) * fx;
      const k = 1 + a0 * (1 - fy) + a1 * fy;
      const o = (y * w + x) * 4;
      d[o] = (d[o] ?? 0) * k;
      d[o + 1] = (d[o + 1] ?? 0) * k;
      d[o + 2] = (d[o + 2] ?? 0) * k;
    }
  }
  ctx.putImageData(img, 0, 0);
};

/**
 * A woven runner, u across (0 to 1 is the whole width), v along: the field in a dense half-drop repeat of small
 * medallions (about 0.12 m apart on a 2.3 m runner) in three values (the field, a deep red quatrefoil, a light
 * heart and spacer), gold borders with a running lozenge, and the wool's mottle over all, about 6% either way.
 */
export const carpet = (o: CarpetOpts) => {
  const W = o.size ?? 1024;
  const H = W * (o.along ?? 2);
  const [c, ctx] = canvasOf(W, H);
  const r = rand(o.seed ?? 67);
  const field = rgbOf(o.field);
  const gold = rgbOf(o.border);
  const deep = shadeOf(field, 0.7);
  const light = tone(mixRgb(field, gold, 0.4), 1.12);
  ctx.fillStyle = css(field);
  ctx.fillRect(0, 0, W, H);
  drift(ctx, 0, 0, W, H, field, r, 0.03, true);
  // the field's repeat: a whole number of rows along the tile (and an even one, for the half drop)
  const rows = 2 * Math.round(H / (W * 0.0522) / 2);
  const step = H / rows;
  const fx0 = W * 0.155;
  const fx1 = W * 0.845;
  ctx.save();
  ctx.beginPath();
  ctx.rect(fx0, 0, fx1 - fx0, H);
  ctx.clip();
  const cols = Math.ceil(W / step) + 2;
  for (let row = -1; row <= rows; row += 1) {
    for (let col = -1; col < cols; col += 1) {
      const cx = W * 0.5 + (col - cols / 2) * step + (row % 2 === 0 ? 0 : step * 0.5);
      const cy = row * step;
      if (cx < fx0 - step || cx > fx1 + step) {
        continue;
      }
      // the deep tier: a quatrefoil round a lozenge
      ctx.fillStyle = css(deep, 0.85);
      ctx.beginPath();
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 2;
        ctx.moveTo(cx + Math.cos(a) * step * 0.17 + step * 0.13, cy + Math.sin(a) * step * 0.17);
        ctx.arc(cx + Math.cos(a) * step * 0.17, cy + Math.sin(a) * step * 0.17, step * 0.13, 0, Math.PI * 2);
      }
      ctx.fill();
      // the light tier: the heart, and a small spacer cross between each medallion and the next
      ctx.fillStyle = css(light, 0.9);
      ctx.beginPath();
      ctx.moveTo(cx, cy - step * 0.1);
      ctx.lineTo(cx + step * 0.1, cy);
      ctx.lineTo(cx, cy + step * 0.1);
      ctx.lineTo(cx - step * 0.1, cy);
      ctx.closePath();
      ctx.fill();
      const sx = cx + step * 0.5;
      ctx.fillRect(sx - step * 0.07, cy - step * 0.018, step * 0.14, step * 0.036);
      ctx.fillRect(sx - step * 0.018, cy - step * 0.07, step * 0.036, step * 0.14);
    }
  }
  ctx.restore();
  // the borders: a deep red edge, a gold band with a running lozenge, a fine gold line inside
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : W;
    const dir = side === 0 ? 1 : -1;
    ctx.fillStyle = css(deep);
    ctx.fillRect(Math.min(x0, x0 + dir * W * 0.035), 0, W * 0.035, H);
    const bx = x0 + dir * W * 0.035;
    const bw = W * 0.085;
    ctx.fillStyle = css(gold);
    ctx.fillRect(Math.min(bx, bx + dir * bw), 0, bw, H);
    const mid = bx + dir * bw * 0.5;
    ctx.fillStyle = css(shadeOf(gold, 0.66), 0.85);
    const lz = H / Math.round(H / (bw * 1.2));
    for (let y = 0; y < H; y += lz) {
      ctx.beginPath();
      ctx.moveTo(mid, y);
      ctx.lineTo(mid + bw * 0.32, y + lz * 0.5);
      ctx.lineTo(mid, y + lz);
      ctx.lineTo(mid - bw * 0.32, y + lz * 0.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = css(tone(gold, 1.12), 0.6);
    ctx.fillRect(Math.min(bx, bx + dir * bw), 0, bw, 2);
    const lx = bx + dir * (bw + W * 0.03);
    ctx.fillStyle = css(gold, 0.85);
    ctx.fillRect(lx - W / 256, 0, W / 128, H);
  }
  // the wool: a soft mottle a few threads across, about 6% either way
  mottle(ctx, W, H, r, 0.06, W / 160);
  return c;
};

export type GoldOpts = { base: string; size?: number; seed?: number; scroll?: boolean };

/**
 * Gilding as a background painter lays it: a warm gold wash and long soft
 * burnish streaks, lighter and darker gold, as a polished, slightly uneven
 * leaf catches the room. The value gradient and the two hard bright bands
 * that make it read as metal follow the form, so they are laid in the
 * shader, not here. Carved relief (acanthus runs, beading) only when asked
 * with `scroll`. Tiles both ways.
 */
export const gold = (o: GoldOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 71);
  const base = rgbOf(o.base);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, S, S);
  wash(ctx, S, S, base, r, 18, S * 0.25, 0.05);
  // burnish: long soft streaks along the piece, warm light and a deeper ochre
  dryBrush(ctx, S, S, tone(base, 1.1), r, 22, S * 0.8, S * 0.04, 0.05, 0.03, 0.12);
  dryBrush(ctx, S, S, shadeOf(base, 0.88), r, 14, S * 0.7, S * 0.045, 0.05, 0.03, 0.1);
  if (o.scroll === true) {
    // carved relief: two running acanthus scrolls, each a soft shade under a lit edge, low in contrast
    const deep = shadeOf(base, 0.8);
    const lit = tone(base, 1.14);
    ctx.lineCap = "round";
    for (const row of [0.25, 0.75]) {
      const y0 = row * S;
      for (const [col, w, dy, a] of [
        [deep, S * 0.022, S * 0.006, 0.4],
        [lit, S * 0.008, -S * 0.004, 0.45],
      ] as [Rgb, number, number, number][]) {
        ctx.strokeStyle = css(col, a);
        ctx.lineWidth = w;
        for (const dx of [-S, 0, S]) {
          ctx.beginPath();
          for (let x = 0; x <= S; x += 4) {
            const y = y0 + dy + Math.sin((x / S) * Math.PI * 4) * S * 0.07;
            if (x === 0) {
              ctx.moveTo(x + dx, y);
            } else {
              ctx.lineTo(x + dx, y);
            }
          }
          ctx.stroke();
          // a leaf curling off each wave, alternately up and down
          for (let k = 0; k < 4; k += 1) {
            const x = (k + 0.25) * (S / 4) + dx;
            const up = k % 2 === 0 ? -1 : 1;
            ctx.beginPath();
            ctx.moveTo(x, y0 + dy + up * S * 0.07);
            ctx.quadraticCurveTo(x + S * 0.06, y0 + dy + up * S * 0.16, x + S * 0.1, y0 + dy + up * S * 0.1);
            ctx.stroke();
          }
        }
      }
    }
    // beading between the runs: a row of small lit beads with a soft shade under each
    for (const row of [0, 0.5]) {
      for (let x = 0; x < S; x += S / 24) {
        const y = row * S + S * 0.01;
        ctx.fillStyle = css(deep, 0.3);
        ctx.beginPath();
        ctx.ellipse(x + 1.5, y + 1.5, S * 0.011, S * 0.009, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = css(lit, 0.4);
        ctx.beginPath();
        ctx.ellipse(x, y, S * 0.009, S * 0.007, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return c;
};

export type VelvetOpts = { base: string; size?: number; seed?: number; tuft?: number };

/**
 * Velvet: a deep pile with a broad soft drift and the nap brushed one way, no pattern (the shader darkens its
 * core and lights its rim). With `tuft` (cells across the tile), button tufting: diamond pillows, each full in
 * the middle and sinking into soft valleys, a dimple and a button where four meet, short pleats out of each.
 */
export const velvet = (o: VelvetOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 79);
  const base = rgbOf(o.base);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, S, S);
  drift(ctx, 0, 0, S, S, base, r, 0.05, true);
  // the nap: long faint strokes brushed down the pile
  dryBrush(ctx, S, S, tone(base, 1.08), r, 40, S * 0.5, S * 0.012, Math.PI / 2, 0.03, 0.12);
  dryBrush(ctx, S, S, shadeOf(base, 0.9), r, 30, S * 0.45, S * 0.014, Math.PI / 2, 0.03, 0.1);
  const n = o.tuft ?? 0;
  if (n <= 0) {
    return c;
  }
  const cell = S / n;
  const h = cell / 2;
  const lit = tone(base, 1.22);
  const deep = shadeOf(base, 0.62);
  // the pillows: one centred between every four buttons, lighter toward its upper middle, sinking at its edges
  for (let i = -1; i <= n; i += 1) {
    for (let j = -1; j <= n; j += 1) {
      for (const [px, py] of [
        [(i + 0.5) * cell, j * cell],
        [i * cell, (j + 0.5) * cell],
      ] as [number, number][]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(px, py - h);
        ctx.lineTo(px + h, py);
        ctx.lineTo(px, py + h);
        ctx.lineTo(px - h, py);
        ctx.closePath();
        ctx.clip();
        const g = ctx.createRadialGradient(px - h * 0.15, py - h * 0.25, 0, px, py, h * 0.95);
        g.addColorStop(0, css(lit, 0.5));
        g.addColorStop(0.45, css(base, 0.12));
        g.addColorStop(0.8, css(shadeOf(base, 0.82), 0.35));
        g.addColorStop(1, css(deep, 0.55));
        ctx.fillStyle = g;
        ctx.fillRect(px - h, py - h, cell, cell);
        ctx.restore();
      }
    }
  }
  // at each button: a dimple, four short soft pleats running out along the valleys, the button
  const pleat = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.filter = `blur(${(cell * 0.02).toFixed(1)}px)`;
    stroke(ctx, x0, y0, x1, y1, cell * 0.05, deep, 0.45, 0.04);
    ctx.filter = "none";
  };
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      for (const [bx, by] of [
        [i * cell, j * cell],
        [(i + 0.5) * cell, (j + 0.5) * cell],
      ] as [number, number][]) {
        const d = ctx.createRadialGradient(bx, by, 0, bx, by, cell * 0.16);
        d.addColorStop(0, css(deep, 0.7));
        d.addColorStop(1, css(deep, 0));
        ctx.fillStyle = d;
        ctx.fillRect(bx - cell * 0.16, by - cell * 0.16, cell * 0.32, cell * 0.32);
        for (const [sx, sy] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ] as [number, number][]) {
          pleat(bx, by, bx + sx * h * 0.42, by + sy * h * 0.42);
        }
        ctx.fillStyle = css(shadeOf(base, 0.5));
        ctx.beginPath();
        ctx.arc(bx, by, cell * 0.035, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = css(tone(base, 1.4), 0.7);
        ctx.beginPath();
        ctx.arc(bx - cell * 0.01, by - cell * 0.012, cell * 0.014, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return c;
};

export type LeadedOpts = { glass: string; lead: string; size?: number; seed?: number; n?: number };

/** Diamond quarries of pale glass in lead, each pane its own tint, tiling. */
export const leaded = (o: LeadedOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 83);
  const glass = rgbOf(o.glass);
  const n = o.n ?? 4;
  const cell = S / n;
  ctx.fillStyle = css(glass);
  ctx.fillRect(0, 0, S, S);
  for (let i = -1; i <= n; i += 1) {
    for (let j = -1; j <= n * 2; j += 1) {
      const cx = (i + (j % 2 === 0 ? 0 : 0.5)) * cell;
      const cy = (j * cell) / 2;
      const tint = vary(glass, (r() - 0.5) * 0.08, (r() - 0.5) * 0.12);
      const g = ctx.createLinearGradient(cx - cell / 2, cy - cell / 2, cx + cell / 2, cy + cell / 2);
      g.addColorStop(0, css(tone(tint, 1.04)));
      g.addColorStop(1, css(tone(tint, 0.95)));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy - cell / 2);
      ctx.lineTo(cx + cell / 2, cy);
      ctx.lineTo(cx, cy + cell / 2);
      ctx.lineTo(cx - cell / 2, cy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = css(rgbOf(o.lead));
  ctx.lineWidth = S / 90;
  for (let k = -n * 2; k <= n * 2; k += 1) {
    ctx.beginPath();
    ctx.moveTo(k * cell + cell / 2, 0);
    ctx.lineTo(k * cell + cell / 2 + S, S);
    ctx.moveTo(k * cell + cell / 2 + S, 0);
    ctx.lineTo(k * cell + cell / 2, S);
    ctx.stroke();
  }
  return c;
};

export type StainedOpts = { base: string; lead: string; size?: number; seed?: number };

/**
 * Stained glass: panes of jewel colours (ruby, sapphire, amber, emerald, and
 * the base's own pale glass) in a grid of uneven panes, each a little lighter
 * at its heart, set in dark grey lead (never black).
 */
export const stained = (o: StainedOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 97);
  const pale = rgbOf(o.base);
  const jewels: Rgb[] = [rgbOf("#c8343f"), rgbOf("#2f5bb8"), rgbOf("#e2a93a"), rgbOf("#3f9a6a"), rgbOf("#7a4bb0"), pale, pale];
  const cols = 4;
  const rows = 6;
  const xs = [0];
  for (let i = 1; i < cols; i += 1) {
    xs.push((i / cols + (r() - 0.5) * 0.08) * S);
  }
  xs.push(S);
  for (let j = 0; j < rows; j += 1) {
    const y0 = (j / rows) * S;
    const y1 = ((j + 1) / rows) * S;
    for (let i = 0; i < cols; i += 1) {
      const x0 = xs[i] ?? 0;
      const x1 = xs[i + 1] ?? S;
      const col = jewels[Math.floor(r() * jewels.length)] ?? pale;
      const g = ctx.createRadialGradient((x0 + x1) / 2, (y0 + y1) / 2, 2, (x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0));
      g.addColorStop(0, css(mixRgb(col, [255, 250, 235], 0.35)));
      g.addColorStop(1, css(tone(col, 0.92)));
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      // a diagonal quarry or a roundel in some panes
      if (r() < 0.3) {
        ctx.strokeStyle = css(rgbOf(o.lead), 0.9);
        ctx.lineWidth = S / 150;
        ctx.beginPath();
        ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, Math.min(x1 - x0, y1 - y0) * 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = css(rgbOf(o.lead));
  ctx.lineWidth = S / 80;
  for (const x of xs) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, S);
    ctx.stroke();
  }
  for (let j = 0; j <= rows; j += 1) {
    ctx.beginPath();
    ctx.moveTo(0, (j / rows) * S);
    ctx.lineTo(S, (j / rows) * S);
    ctx.stroke();
  }
  return c;
};

export type BrickOpts = { brick: string; mortar: string; size?: number; seed?: number; cols?: number; rows?: number };

/** Brick in stretcher bond: each brick its own fired colour, mortar a little lighter, worn arrises. */
export const brick = (o: BrickOpts) =>
  ashlar({ stone: o.brick, mortar: o.mortar, cols: o.cols ?? 4, rows: o.rows ?? 12, size: o.size ?? 512, seed: o.seed ?? 89, stain: 0.2, chip: 0.15 });

export type GroundOpts = { base: string; size?: number; seed?: number; speck?: number; cracks?: number; patches?: number };

/** Concrete or asphalt: a broad mottle, a few patched areas, fine speckle the mips soften, and hairline cracks. */
export const ground = (o: GroundOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 97);
  const base = rgbOf(o.base);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, S, S);
  wash(ctx, S, S, base, r, 40, S * 0.25, 0.06);
  for (let i = 0; i < (o.patches ?? 3); i += 1) {
    const x = r() * S;
    const y = r() * S;
    const w = S * (0.15 + r() * 0.25);
    const h = S * (0.1 + r() * 0.2);
    ctx.fillStyle = css(vary(base, (r() - 0.5) * 0.12), 0.35);
    wrapped(S, S, x, y, Math.max(w, h), (dx, dy) => ctx.fillRect(x + dx, y + dy, w, h));
  }
  for (let i = 0; i < (o.speck ?? 900); i += 1) {
    const x = r() * S;
    const y = r() * S;
    ctx.fillStyle = css(vary(base, (r() - 0.5) * 0.3), 0.35);
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  for (let i = 0; i < (o.cracks ?? 3); i += 1) {
    vein(ctx, S, S, r, shadeOf(base, 0.7), 0.45, 1.2, 16, S / 24);
  }
  return c;
};

export type MetalOpts = { base: string; size?: number; seed?: number };

/** Metal: brushed streaks along v, a soft tarnish. */
export const metal = (o: MetalOpts) => {
  const S = o.size ?? 256;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 101);
  const base = rgbOf(o.base);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, S, S);
  dryBrush(ctx, S, S, base, r, 120, S * 0.6, S * 0.01, Math.PI / 2, 0.1, 0.25);
  wash(ctx, S, S, base, r, 10, S * 0.3, 0.06);
  return c;
};

export type FoliageOpts = { inner: string; mid: string; lit: string; size?: number; seed?: number; clumps?: number };

/** Foliage: clumps of leaf-shaped dabs in three tiers (inner shadow, mid, lit crown), jagged at the edge. */
export const foliage = (o: FoliageOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 103);
  const tiers = [rgbOf(o.inner), rgbOf(o.mid), rgbOf(o.lit)];
  ctx.fillStyle = css(tiers[0] ?? [60, 100, 70]);
  ctx.fillRect(0, 0, S, S);
  const clumps = o.clumps ?? 14;
  for (const [t, col] of tiers.entries()) {
    for (let i = 0; i < clumps; i += 1) {
      const cx = r() * S;
      const cy = r() * S;
      const rad = S * (0.08 + r() * 0.08) * (1 - t * 0.2);
      // the lit tier sits up and to the left of each clump's mass
      const ox = -t * rad * 0.25;
      const oy = -t * rad * 0.3;
      for (let k = 0; k < 70; k += 1) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * rad;
        const x = cx + ox + Math.cos(a) * d;
        const y = cy + oy + Math.sin(a) * d;
        const len = S * (0.012 + r() * 0.012);
        const ang = r() * Math.PI;
        const lc = vary(col, (r() - 0.5) * 0.14, (r() - 0.5) * 0.12);
        wrapped(S, S, x, y, len, (dx, dy) => {
          stroke(ctx, x + dx - Math.cos(ang) * len, y + dy - Math.sin(ang) * len, x + dx + Math.cos(ang) * len, y + dy + Math.sin(ang) * len, len * 0.9, lc, 0.9);
        });
      }
    }
  }
  return c;
};

export type WaterOpts = { base: string; sheen: string; size?: number; seed?: number };

/** Wet ground or water: dark base, long horizontal sheen streaks, a few ripple rings. */
export const water = (o: WaterOpts) => {
  const S = o.size ?? 512;
  const [c, ctx] = canvasOf(S, S);
  const r = rand(o.seed ?? 107);
  const base = rgbOf(o.base);
  const sheen = rgbOf(o.sheen);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, S, S);
  wash(ctx, S, S, base, r, 20, S * 0.3, 0.08);
  dryBrush(ctx, S, S, sheen, r, 60, S * 0.4, S * 0.008, 0, 0.1, 0.18);
  ctx.strokeStyle = css(sheen, 0.2);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i += 1) {
    const x = r() * S;
    const y = r() * S;
    const rad = S * (0.02 + r() * 0.05);
    wrapped(S, S, x, y, rad, (dx, dy) => {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, rad, rad * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  return c;
};

export type SkyOpts = { zenith: string; horizon: string; cloud?: string; belly?: string; w?: number; h?: number; seed?: number; clouds?: number };

/** A painted sky, a picture (not tiling): zenith to horizon, soft cumulus lit from above with lilac bellies. */
export const sky = (o: SkyOpts) => {
  const W = o.w ?? 1024;
  const H = o.h ?? 512;
  const [c, ctx] = canvasOf(W, H);
  const r = rand(o.seed ?? 109);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, css(rgbOf(o.zenith)));
  g.addColorStop(1, css(rgbOf(o.horizon)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const top = rgbOf(o.cloud ?? "#ffffff");
  const belly = rgbOf(o.belly ?? "#d9d2ea");
  for (let i = 0; i < (o.clouds ?? 7); i += 1) {
    const cx = r() * W;
    const cy = H * (0.35 + r() * 0.45);
    const w = W * (0.08 + r() * 0.12);
    for (let k = 0; k < 14; k += 1) {
      const x = cx + (r() - 0.5) * w * 2;
      const y = cy - r() * w * 0.4;
      const rad = w * (0.25 + r() * 0.3);
      blotch(ctx, W, H, x, y + rad * 0.3, rad, belly, 0.5, false);
      blotch(ctx, W, H, x - rad * 0.1, y - rad * 0.15, rad * 0.85, top, 0.75, false);
    }
  }
  return c;
};

const CACHE = new Map<string, Texture>();

export type TexOpts = { repeat?: boolean; mip?: boolean; flipY?: boolean };

/** A painted canvas as a texture, cached by `key`: painted once however many surfaces use it. */
export const texture = (key: string, paint: () => HTMLCanvasElement, o: TexOpts = {}): Texture => {
  const had = CACHE.get(key);
  if (had) {
    return had;
  }
  // colours stay as painted (display values), as every colour in the set is given
  const t = new CanvasTexture(paint());
  if (o.repeat !== false) {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
  }
  const mip = o.mip !== false;
  t.generateMipmaps = mip;
  t.minFilter = mip ? LinearMipmapNearestFilter : LinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 1;
  t.flipY = o.flipY ?? true;
  CACHE.set(key, t);
  return t;
};

/** How long the painting of textures has taken so far (ms), and how many: the first frame of a set reports it apart. */
export const PAINTED = { ms: 0, count: 0 };

/** Time a painter. */
export const timed = (paint: () => HTMLCanvasElement) => () => {
  const t0 = performance.now();
  const c = paint();
  PAINTED.ms += performance.now() - t0;
  PAINTED.count += 1;
  return c;
};

/** A picture of `w` by `h` painted with the 2D context, as a texture (not repeating). Cached when given a key. */
export const pictureTexture = (w: number, h: number, draw: (ctx: Ctx, r: Rand) => void, key?: string, seed = 1, repeat = false): Texture => {
  const make = timed(() => {
    const [c, ctx] = canvasOf(w, h);
    draw(ctx, rand(seed));
    return c;
  });
  return texture(key ?? `picture:${w}x${h}:${seed}:${draw.toString().length}`, make, { repeat, mip: true });
};

export const painting = { blotch, wash, stroke, dryBrush, vein, featherVein, drift, wrapped, roundRect };
