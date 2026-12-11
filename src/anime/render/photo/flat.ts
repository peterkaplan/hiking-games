import type { PhotoLayers, PhotoLook } from "./compositor";
import { gammaFor, gradeCanvas, medianOf } from "./grade";

/**
 * The cel finish's photography in Canvas 2D (`PHOTO=2d`), the escape hatch
 * when WebGL2 is not there: the same light gradient, bloom and grade as the
 * GPU's (the grade from the same table), the layers put together in 2D
 * first: slower, and the foreground's tint is only near the GPU's.
 */

type Ctx2D = CanvasRenderingContext2D;

let small: HTMLCanvasElement | null = null;
let wide: HTMLCanvasElement | null = null;
let bloomQ: HTMLCanvasElement | null = null;
let bloomFull: HTMLCanvasElement | null = null;

const canvasOf = (c: HTMLCanvasElement | null, w: number, h: number) => {
  const out = c ?? document.createElement("canvas");
  if (out.width !== w || out.height !== h) {
    out.width = w;
    out.height = h;
  }
  return out;
};

const rgba = (c: readonly number[], a: number) => `rgba(${Math.round((c[0] ?? 0) * 255)},${Math.round((c[1] ?? 0) * 255)},${Math.round((c[2] ?? 0) * 255)},${a.toFixed(3)})`;

let tint: HTMLCanvasElement | null = null;

/** A layer's shape in one colour, at `alpha`, into the tint canvas (the layer's size). */
const shapeIn = (layer: HTMLCanvasElement, color: string, blur: number) => {
  tint = canvasOf(tint, layer.width, layer.height);
  const tctx = tint.getContext("2d");
  if (!tctx) {
    return null;
  }
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = "copy";
  tctx.filter = blur > 0 ? `blur(${blur.toFixed(2)}px)` : "none";
  tctx.drawImage(layer, 0, 0);
  tctx.filter = "none";
  if (color !== "") {
    tctx.globalCompositeOperation = "source-in";
    tctx.fillStyle = color;
    tctx.fillRect(0, 0, layer.width, layer.height);
  }
  tctx.globalCompositeOperation = "source-over";
  return tint;
};

/** The layers put together as the GPU puts them: the set softened, what lies on it, the shadows, the cast, the foreground, the effects, the light. */
const composite = (ctx: Ctx2D, layers: PhotoLayers, look: PhotoLook) => {
  const { width, height } = ctx.canvas;
  const px = width / 1080;
  const sw = layers.set.width;
  const sh = layers.set.height;
  const [a, b, c, d, e, f] = layers.setMatrix;
  // frame px to set px, then back: the set drawn through the lens
  const toSet = new DOMMatrix([(a * sw) / width, (b * sh) / width, (c * sw) / height, (d * sh) / height, e * sw, f * sh]);
  ctx.setTransform(toSet.inverse());
  ctx.filter = look.bgBlur > 0.3 ? `blur(${(look.bgBlur * px).toFixed(2)}px)` : "none";
  ctx.drawImage(layers.set, 0, 0);
  ctx.filter = "none";
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (layers.under) {
    ctx.drawImage(layers.under, 0, 0);
  }
  if (layers.shade) {
    // coverage into the scene's shade colour: multiply by a shade-coloured copy of it
    const shade = shapeIn(layers.shade, rgba(look.shadeMul, 1), 0);
    if (shade) {
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(shade, 0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
    }
  }
  if (layers.mid) {
    ctx.drawImage(layers.mid, 0, 0);
  }
  // the effects are in the room, behind the figure nearest the lens
  if (layers.fx) {
    ctx.drawImage(layers.fx, 0, 0);
  }
  if (layers.near) {
    // the foreground out of focus, a little into the set's colour
    const near = shapeIn(layers.near, "", look.nearBlur * px);
    if (near) {
      const nctx = near.getContext("2d");
      if (nctx) {
        nctx.globalCompositeOperation = "source-atop";
        nctx.fillStyle = rgba(look.setMean, look.nearMix);
        nctx.fillRect(0, 0, near.width, near.height);
        nctx.fillStyle = rgba([0, 0, 0], look.nearShade * 0.5);
        nctx.fillRect(0, 0, near.width, near.height);
        nctx.globalCompositeOperation = "source-over";
      }
      ctx.drawImage(near, 0, 0);
    }
  }
  if (layers.glow) {
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(layers.glow, 0, 0);
    ctx.globalCompositeOperation = "source-over";
  }
};

/** The layers put together, then the light gradient, bloom, grade and the night vignette, over the whole of `ctx`'s canvas. */
export const photograph2d = (ctx: Ctx2D, layers: PhotoLayers, look: PhotoLook) => {
  const { width, height } = ctx.canvas;
  const px = width / 1080;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = "none";
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  composite(ctx, layers, look);
  // the light gradient: screened from the source, the far side multiplied into the shade
  if (look.gradK > 0 || look.farK > 0) {
    const [gx, gy] = [look.gradAt[0] * px, look.gradAt[1] * px];
    const r = look.gradR * px;
    if (look.gradK > 0) {
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, rgba(look.gradCol, look.gradK));
      g.addColorStop(0.5, rgba(look.gradCol, look.gradK * 0.5));
      g.addColorStop(1, rgba(look.gradCol, 0));
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }
    if (look.farK > 0) {
      const shade = look.shadeMul.map((v) => 1 - (1 - v) * look.farK);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(r, 1));
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(1, rgba(shade, 1));
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }
  }
  // bloom: the brights at a quarter, blurred tight and wide, added
  const sw = Math.round(width / 4);
  const sh = Math.round(height / 4);
  small = canvasOf(small, sw, sh);
  const sctx = small.getContext("2d", { willReadFrequently: true });
  if (!sctx) {
    ctx.restore();
    return;
  }
  sctx.globalCompositeOperation = "copy";
  sctx.drawImage(ctx.canvas, 0, 0, sw, sh);
  sctx.globalCompositeOperation = "source-over";
  const img = sctx.getImageData(0, 0, sw, sh);
  const median = medianOf(img.data, sw, sh, Math.ceil((420 / 1920) * sh));
  const d = img.data;
  const thr = look.bloomThreshold;
  for (let i = 0; i < d.length; i += 4) {
    const r = (d[i] ?? 0) / 255;
    const g = (d[i + 1] ?? 0) / 255;
    const b = (d[i + 2] ?? 0) / 255;
    const k = Math.max(0, (0.2126 * r + 0.7152 * g + 0.0722 * b - thr) / (1 - thr)) * look.bloomSurface;
    d[i] = r * k * 255 * (look.keyMul[0] ?? 1);
    d[i + 1] = g * k * 255 * (look.keyMul[1] ?? 1);
    d[i + 2] = b * k * 255 * (look.keyMul[2] ?? 1);
    d[i + 3] = 255;
  }
  sctx.putImageData(img, 0, 0);
  // the screened lights bloom whatever their level, as on the GPU
  if (layers.glow) {
    sctx.globalCompositeOperation = "lighter";
    sctx.globalAlpha = 0.6;
    sctx.drawImage(layers.glow, 0, 0, sw, sh);
    sctx.globalAlpha = 1;
    sctx.globalCompositeOperation = "source-over";
  }
  // the two blurs laid together at a quarter, then filtered up to the frame's size
  wide = canvasOf(wide, sw, sh);
  bloomQ = canvasOf(bloomQ, sw, sh);
  bloomFull = canvasOf(bloomFull, width, height);
  const wctx = wide.getContext("2d");
  const qctx = bloomQ.getContext("2d");
  const fctx = bloomFull.getContext("2d", { willReadFrequently: true });
  let spill: Uint8ClampedArray | null = null;
  if (wctx && qctx && fctx) {
    qctx.globalCompositeOperation = "copy";
    qctx.fillStyle = "#000";
    qctx.fillRect(0, 0, sw, sh);
    qctx.globalCompositeOperation = "lighter";
    for (const [sigma, k] of [
      [6, look.bloomTight],
      [24, look.bloomWide],
    ] as const) {
      wctx.globalCompositeOperation = "copy";
      wctx.filter = `blur(${((sigma * px) / 4).toFixed(2)}px)`;
      wctx.drawImage(small, 0, 0);
      wctx.filter = "none";
      qctx.globalAlpha = k;
      qctx.drawImage(wide, 0, 0);
    }
    qctx.globalAlpha = 1;
    fctx.imageSmoothingQuality = "high";
    fctx.globalCompositeOperation = "copy";
    fctx.drawImage(bloomQ, 0, 0, width, height);
    spill = fctx.getImageData(0, 0, width, height).data;
  }
  // the grade, from the same table as the GPU's, with the bloom spilled past bright edges as the GPU spills it
  const gamma = look.median === null ? 1 : gammaFor(median, look.median, look.black);
  gradeCanvas(
    ctx,
    { gamma, shadeMul: look.shadeMul, keyMul: look.keyMul, black: look.black },
    spill
      ? { data: spill, thr: look.bloomThreshold, k: (look.bloomTight + look.bloomWide) * look.bloomSurface, tint: look.keyMul }
      : null
  );
  if (look.vignette > 0) {
    const g = ctx.createRadialGradient(width / 2, height * 0.48, Math.min(width, height) * 0.32, width / 2, height * 0.48, Math.hypot(width, height) * 0.5);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${look.vignette})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
};
