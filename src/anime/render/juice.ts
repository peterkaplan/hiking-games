import { applyCamera, type Camera, H, W } from "../engine/layout";
import type { Shot } from "../engine/types";
import { clamp, fxTime, hash, lerp, noise, rng, TAU } from "../engine/util";
import { ageOf, REPAIR_AT, REPAIR_DONE } from "./spell";

/**
 * `JUICE: on` (Episode.juice): the finish of the whole frame, and what hangs in the air. final.ts calls
 * `finishFrame` once a frame, after the picture is drawn and before any lettering (subtitles, windows, name cards,
 * the banner), so the words stay as crisp as they were. In order:
 *
 *   1. the living camera (engine/stage.ts livingCamera): the finished picture is laid back moved, and in the same
 *      draw graded: more saturation, then an S-curve (the picture soft-lit by itself) that sets the darks down and
 *      leaves the lights;
 *   2. the air (drawAir): dust in the light indoors, pollen and a few leaves outdoors by day, embers rising in a
 *      `dark` or `red-sky` shot; big soft ones near the lens, small sharp ones far, never across a face;
 *   3. on the frames a blow lands (`impact`, `slash`, `repair`, `flash`): the red pulled off the green and blue;
 *   4. halation: the frame's brights, at a quarter of its size, blurred and screened back, more as a blow lands;
 *   5. a soft vignette and a faint grain that changes every frame.
 *
 * Everything is a pure function of the shot and the time: the grain and the air are seeded, and every scratch
 * canvas is wholly overwritten each frame. No canvas is made after the first frame.
 */

type Ctx2D = CanvasRenderingContext2D;

export type JuiceFrame = {
  shot: Shot;
  localT: number;
  /** seconds into the episode */
  time: number;
  /** the living camera's move of the finished picture */
  cam: Camera;
  /** the faces in the frame once it is moved (centre and radius, frame px): nothing in the air crosses one */
  faces: readonly { x: number; y: number; r: number }[];
  /** a night scene: its darks are set down less, and less light is needed to glow */
  night: boolean;
};

// ---------------------------------------------------------------- scratch canvases

type Scratch = { canvas: HTMLCanvasElement; ctx: Ctx2D };

const scratches = new Map<string, Scratch>();

/** A canvas kept by name at this size (made once; its contents are whatever the last frame left). */
const scratch = (name: string, width: number, height: number): Scratch => {
  let s = scratches.get(name);
  if (!s) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("juice: no 2D context for a scratch canvas");
    }
    s = { canvas, ctx };
    scratches.set(name, s);
  }
  if (s.canvas.width !== width || s.canvas.height !== height) {
    s.canvas.width = width;
    s.canvas.height = height;
  }
  return s;
};

/** `canvas` laid into the whole of `into`, replacing what was there, through `filter`. */
const copyInto = (into: Scratch, canvas: HTMLCanvasElement, filter = "none") => {
  const { ctx } = into;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "copy";
  ctx.filter = filter;
  ctx.drawImage(canvas, 0, 0, into.canvas.width, into.canvas.height);
  ctx.filter = "none";
  ctx.globalCompositeOperation = "source-over";
};

// ---------------------------------------------------------------- the grade

/** How much richer the colour is (CSS saturate), by day and by night. */
const SATURATE = { day: 1.24, night: 1.16 } as const;
/** How far into the S-curve (the picture soft-lit by itself: 0.25 goes to 0.16, 0.75 to 0.81 at 1). */
const CURVE = { day: 0.5, night: 0.24 } as const;

// ---------------------------------------------------------------- blows

/** How long the colours stay split after a blow lands (4 frames), and how long the glow stays up. */
const SPLIT_FOR = 4 / 30;
const KICK_FOR = 0.32;
/** How far the red is pulled off the green and blue as the blow lands, px of a 1080-wide frame. */
const SPLIT_PX = 9;

/** Seconds since the last blow landed in this shot (`impact`, `flash`, `slash`, `repair` and its second flash); Infinity if none has. */
export const blowAge = (shot: Shot, localT: number) => {
  const ages = [
    shot.fx.includes("impact") ? localT - fxTime(shot, "impact") : -1,
    shot.fx.includes("flash") ? localT - fxTime(shot, "flash") : -1,
    ageOf(shot, "slash", localT, 0.1),
    ageOf(shot, "repair", localT, REPAIR_AT),
    ageOf(shot, "repair", localT, REPAIR_AT) - REPAIR_DONE,
  ];
  let last = Number.POSITIVE_INFINITY;
  for (const age of ages) {
    if (age >= 0 && age < last) {
      last = age;
    }
  }
  return last;
};

/** The red of the frame pulled `d` canvas px off its green and blue, the way `way` (the frame's edges stay covered). */
const splitColours = (ctx: Ctx2D, d: number, way: number) => {
  const { width, height } = ctx.canvas;
  const red = scratch("frame", width, height);
  copyInto(red, ctx.canvas);
  red.ctx.globalCompositeOperation = "multiply";
  red.ctx.fillStyle = "#ff0000";
  red.ctx.fillRect(0, 0, width, height);
  red.ctx.globalCompositeOperation = "source-over";
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "#00ffff";
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "lighter";
  // (drawn a little bigger about the middle, so the pull never bares an edge)
  const grow = 1 + (2 * d + 2) / width;
  ctx.drawImage(red.canvas, (-(grow - 1) * width) / 2 + way * d, (-(grow - 1) * height) / 2, width * grow, height * grow);
  ctx.globalCompositeOperation = "source-over";
};

// ---------------------------------------------------------------- halation

/** Luma over this glows, by day and by night; how strongly the tight glow and the wide one are screened back. */
const GLOW_FROM = { day: 0.74, night: 0.5 } as const;
const GLOW_TIGHT = 0.3;
const GLOW_WIDE = 0.26;
/** ...and how much more as a blow lands. */
const GLOW_KICK = 0.55;
/** The glow is warmed a little, as film halation is. */
const GLOW_TINT = "#ffe9d2";

const grey = (v: number) => {
  const c = Math.round(clamp(v) * 255);
  return `rgb(${c},${c},${c})`;
};

/** The frame's brights, blurred at a quarter and an eighth of its size, screened back over it. */
const halate = (ctx: Ctx2D, from: number, gain: number) => {
  const { width, height } = ctx.canvas;
  const qw = Math.ceil(width / 4);
  const qh = Math.ceil(height / 4);
  const small = scratch("quarter", qw, qh);
  small.ctx.imageSmoothingQuality = "medium";
  copyInto(small, ctx.canvas);
  // the mask: its luma, cut at the threshold and stretched to white (a colour burn by a grey does both)
  const mask = scratch("mask", qw, qh);
  copyInto(mask, small.canvas, "grayscale(1)");
  mask.ctx.globalCompositeOperation = "color-burn";
  mask.ctx.fillStyle = grey(1 - from);
  mask.ctx.fillRect(0, 0, qw, qh);
  mask.ctx.globalCompositeOperation = "source-over";
  // the brights alone, in their own colour, warmed
  small.ctx.globalCompositeOperation = "multiply";
  small.ctx.drawImage(mask.canvas, 0, 0);
  small.ctx.fillStyle = GLOW_TINT;
  small.ctx.fillRect(0, 0, qw, qh);
  small.ctx.globalCompositeOperation = "source-over";
  const px = width / W;
  const tight = scratch("tight", qw, qh);
  copyInto(tight, small.canvas, `blur(${(2.5 * px).toFixed(2)}px)`);
  const wide = scratch("wide", Math.ceil(width / 8), Math.ceil(height / 8));
  copyInto(wide, small.canvas, `blur(${(4 * px).toFixed(2)}px)`);
  ctx.globalCompositeOperation = "screen";
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = clamp(GLOW_TIGHT * gain);
  ctx.drawImage(tight.canvas, 0, 0, width, height);
  ctx.globalAlpha = clamp(GLOW_WIDE * gain);
  ctx.drawImage(wide.canvas, 0, 0, width, height);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
};

// ---------------------------------------------------------------- vignette and grain

/** How dark the frame's corners go (multiplied), and its colour there. */
const VIGNETTE = 0.3;
const VIGNETTE_INK = "26,14,44";

/** The vignette, made once at a quarter of the frame: white in the middle, falling to the corners. */
const vignetteOf = (width: number, height: number) => {
  const qw = Math.ceil(width / 4);
  const qh = Math.ceil(height / 4);
  const made = scratches.get("vignette");
  if (made && made.canvas.width === qw && made.canvas.height === qh) {
    return made.canvas;
  }
  const { canvas, ctx } = scratch("vignette", qw, qh);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, qw, qh);
  // (an ellipse the frame's shape, its middle where the faces are)
  ctx.translate(qw / 2, qh * 0.46);
  ctx.scale(qw / 2, qh / 2);
  const g = ctx.createRadialGradient(0, 0, 0.62, 0, 0, 1.58);
  g.addColorStop(0, `rgba(${VIGNETTE_INK},0)`);
  g.addColorStop(0.45, `rgba(${VIGNETTE_INK},${(VIGNETTE * 0.3).toFixed(3)})`);
  g.addColorStop(1, `rgba(${VIGNETTE_INK},${VIGNETTE})`);
  ctx.fillStyle = g;
  ctx.fillRect(-2, -2, 4, 4);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
};

const GRAIN_TILE = 256;
/** How strong the grain is (overlaid: none on pure black or white). */
const GRAIN = 0.075;

let grainPattern: CanvasPattern | null = null;

/** The grain's tile, made once from a seeded generator. */
const grainOf = (ctx: Ctx2D) => {
  if (grainPattern) {
    return grainPattern;
  }
  const tile = scratch("grain", GRAIN_TILE, GRAIN_TILE);
  const img = tile.ctx.createImageData(GRAIN_TILE, GRAIN_TILE);
  const r = rng("juice-grain");
  for (let i = 0; i < img.data.length; i += 4) {
    // (two throws: most of it near the middle grey)
    const v = 128 + (r() + r() - 1) * 110;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  tile.ctx.putImageData(img, 0, 0);
  grainPattern = ctx.createPattern(tile.canvas, "repeat");
  return grainPattern;
};

// ---------------------------------------------------------------- the air

type Air = "dust" | "pollen" | "embers" | "night";

/** Sets under the open sky by day, and by night with no rain: what hangs in their air. Every other set is a room. */
const OPEN_AIR: Record<string, Air> = {
  "town-street": "pollen",
  courtyard: "pollen",
  "crossing-dawn": "pollen",
  footbridge: "pollen",
  "mansion-ruin": "pollen",
  mansion: "pollen",
  "forest-road": "pollen",
  meadow: "pollen",
  "goblin-wood": "pollen",
  "dragon-road": "pollen",
  road: "night",
  truck: "night",
  crossing: "night",
  "konbini-out": "night",
};
/** Backdrops with no air in them at all. */
const NO_AIR = ["white", "black", "void", "roses", "gloom", "spotlight", "sky", "waiting-room"];

/** What hangs in a shot's air, or null (a backdrop, or rain). */
export const airOf = (shot: Shot): Air | null => {
  if (shot.fx.includes("dark") || shot.fx.includes("red-sky")) {
    return "embers";
  }
  if (NO_AIR.includes(shot.location) || shot.location === "alley-rain" || shot.fx.includes("rain")) {
    return null;
  }
  return OPEN_AIR[shot.location] ?? "dust";
};

type Mote = {
  /** where it starts, frame px (the field is wider than the frame, and wraps) */
  x: number;
  y: number;
  /** 0 far to 1 at the lens */
  z: number;
  /** radius, frame px */
  r: number;
  alpha: number;
  phase: number;
  rate: number;
  /** a leaf (its colour's index), not a mote */
  leaf: number;
};

/** How many motes each air has, how many of them are big soft ones near the lens, and how many leaves. */
const AIR_COUNT: Record<Air, { far: number; near: number; leaves: number }> = {
  dust: { far: 20, near: 3, leaves: 0 },
  pollen: { far: 22, near: 4, leaves: 3 },
  embers: { far: 20, near: 4, leaves: 0 },
  night: { far: 12, near: 2, leaves: 0 },
};
/** The motes' light: warm dust by day, cool at night, the embers' glow and their hot heart. */
const AIR_INK: Record<Air, string> = { dust: "255,243,214", pollen: "255,246,208", night: "214,228,255", embers: "255,128,44" };
const EMBER_HEART = "255,236,170";
const LEAF_INKS = ["#86b356", "#b4c860", "#d9b24c"] as const;
/** The field the motes drift in: this far past the frame's sides, top and bottom. */
const AIR_PAD = 120;

const fields = new Map<string, Mote[]>();

/** A shot's motes: the same for every frame of it. */
const fieldOf = (air: Air, index: number) => {
  const key = `${air}:${index}`;
  const made = fields.get(key);
  if (made) {
    return made;
  }
  if (fields.size > 48) {
    fields.clear();
  }
  const r = rng(`air:${key}`);
  const count = AIR_COUNT[air];
  const motes: Mote[] = [];
  for (let i = 0; i < count.far + count.near + count.leaves; i += 1) {
    const near = i >= count.far && i < count.far + count.near;
    const leaf = i >= count.far + count.near;
    let z = r() * 0.7;
    let radius = lerp(1.5, 3.3, z / 0.7);
    let alpha = lerp(0.5, 0.8, r());
    if (near) {
      z = lerp(0.86, 1, r());
      radius = lerp(16, 38, r());
      alpha = lerp(0.1, 0.17, r());
    } else if (leaf) {
      z = lerp(0.35, 0.8, r());
      radius = lerp(11, 22, z);
      alpha = 0.92;
    }
    motes.push({
      x: lerp(-AIR_PAD, W + AIR_PAD, r()),
      // (leaves cross a field twice the frame's height: each is in the picture about half the time)
      y: leaf ? lerp(-H, H, r()) : lerp(-AIR_PAD, H + AIR_PAD, r()),
      z,
      r: radius,
      alpha,
      phase: r() * TAU,
      rate: lerp(0.5, 1.3, r()),
      leaf: leaf ? Math.floor(r() * LEAF_INKS.length) : -1,
    });
  }
  fields.set(key, motes);
  return motes;
};

const SPRITE = 64;

/** A soft round light in this colour, made once: bright at the heart, gone at the rim. */
const glowSprite = (ink: string) => {
  const name = `glow:${ink}`;
  const made = scratches.get(name);
  if (made) {
    return made.canvas;
  }
  const { canvas, ctx } = scratch(name, SPRITE, SPRITE);
  const g = ctx.createRadialGradient(SPRITE / 2, SPRITE / 2, 0, SPRITE / 2, SPRITE / 2, SPRITE / 2);
  g.addColorStop(0, `rgba(${ink},1)`);
  g.addColorStop(0.35, `rgba(${ink},0.72)`);
  g.addColorStop(0.7, `rgba(${ink},0.2)`);
  g.addColorStop(1, `rgba(${ink},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SPRITE, SPRITE);
  return canvas;
};

/** A leaf in this colour, made once: a pointed blade with its midrib, lit along one side. */
const leafSprite = (ink: string) => {
  const name = `leaf:${ink}`;
  const made = scratches.get(name);
  if (made) {
    return made.canvas;
  }
  const { canvas, ctx } = scratch(name, SPRITE, SPRITE);
  const c = SPRITE / 2;
  ctx.translate(c, c);
  ctx.beginPath();
  ctx.moveTo(-c * 0.9, 0);
  ctx.quadraticCurveTo(-c * 0.1, -c * 0.62, c * 0.92, 0);
  ctx.quadraticCurveTo(-c * 0.1, c * 0.62, -c * 0.9, 0);
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-c * 0.9, 0);
  ctx.quadraticCurveTo(-c * 0.1, -c * 0.62, c * 0.92, 0);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,220,0.28)";
  ctx.fill();
  ctx.strokeStyle = "rgba(40,60,20,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-c * 0.9, 0);
  ctx.lineTo(c * 0.92, 0);
  ctx.stroke();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
};

const wrap = (v: number, lo: number, hi: number) => lo + ((((v - lo) % (hi - lo)) + (hi - lo)) % (hi - lo));

/**
 * What hangs in the air of the shot, drawn in frame px over the finished picture. Each mote drifts with the shot's
 * wind (the other way on the next shot), bobs, and turns in and out of the light; the near ones travel faster, and
 * move more with the living camera, so the air has depth. A mote fades out as it comes to a face.
 */
export const drawAir = (ctx: Ctx2D, f: JuiceFrame) => {
  const air = airOf(f.shot);
  if (!air) {
    return;
  }
  const { cam, time, faces } = f;
  const way = f.shot.index % 2 === 0 ? 1 : -1;
  const sprite = glowSprite(AIR_INK[air]);
  const heart = air === "embers" ? glowSprite(EMBER_HEART) : null;
  const m = cam.scale - 1;
  ctx.save();
  for (const [i, mote] of fieldOf(air, f.shot.index).entries()) {
    const { z } = mote;
    const leaf = mote.leaf >= 0;
    // where it has drifted to
    let x = mote.x;
    let y = mote.y;
    if (air === "embers") {
      x += way * (8 + 22 * z) * time + Math.sin(time * mote.rate * 1.9 + mote.phase) * (14 + 18 * z);
      y -= (70 + 130 * z) * mote.rate * time;
    } else if (leaf) {
      x += way * (90 + 60 * z) * time + Math.sin(time * mote.rate * 1.3 + mote.phase) * 40;
      y += (55 + 40 * z) * time + Math.sin(time * mote.rate * 2.1 + mote.phase * 2) * 18;
    } else if (air === "pollen") {
      x += way * (14 + 52 * z) * time + Math.sin(time * mote.rate * 0.9 + mote.phase) * (10 + 14 * z);
      y += (3 + 9 * z) * mote.rate * time + Math.sin(time * mote.rate * 0.7 + mote.phase * 2) * (8 + 10 * z);
    } else {
      x += way * (3 + 10 * z) * time + Math.sin(time * mote.rate * 0.6 + mote.phase) * (6 + 10 * z);
      y += (mote.phase > Math.PI ? 1 : -1) * (2 + 5 * z) * time + Math.sin(time * mote.rate * 0.5 + mote.phase * 2) * (5 + 8 * z);
    }
    x = wrap(x, -AIR_PAD, W + AIR_PAD);
    y = leaf ? wrap(y, -H, H + AIR_PAD) : wrap(y, -AIR_PAD, H + AIR_PAD);
    // the living camera moves what is near the lens more
    const depth = 0.4 + 2.2 * z;
    x = cam.ox + (x - cam.ox) * (1 + m * depth) + cam.tx * depth;
    y = cam.oy + (y - cam.oy) * (1 + m * depth) + cam.ty * depth;
    const r = mote.r * (1 + m * depth);
    if (x < -r * 2 || x > W + r * 2 || y < -r * 2 || y > H + r * 2) {
      continue;
    }
    // in and out of the light; an ember flickers and burns out as it rises
    let alpha = mote.alpha * (0.62 + 0.38 * Math.sin(time * mote.rate * 1.7 + mote.phase * 3));
    if (air === "embers") {
      alpha = mote.alpha * (0.55 + 0.45 * noise(time * 7 * mote.rate, i + 40)) * clamp(y / (H * 0.5) + 0.15);
    } else if (leaf) {
      alpha = mote.alpha;
    } else if (air === "dust") {
      // (dust shows where the light comes down: more of it high in the frame)
      alpha *= lerp(1, 0.55, clamp(y / H));
    }
    // never across a face
    for (const face of faces) {
      alpha *= clamp((Math.hypot(x - face.x, y - face.y) - face.r * 1.3 - r) / (face.r * 0.7));
    }
    if (alpha < 0.02) {
      continue;
    }
    ctx.globalAlpha = clamp(alpha);
    if (leaf) {
      // a leaf tumbles: it turns in the frame, and flips edge on
      const ink = LEAF_INKS[mote.leaf] ?? LEAF_INKS[0];
      const flip = Math.cos(time * mote.rate * 2.6 + mote.phase);
      ctx.globalCompositeOperation = "source-over";
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * mote.rate * 1.1 * way + mote.phase);
      ctx.scale(1, 0.25 + 0.75 * Math.abs(flip));
      ctx.drawImage(leafSprite(ink), -r, -r, r * 2, r * 2);
      ctx.restore();
      continue;
    }
    ctx.globalCompositeOperation = air === "embers" ? "lighter" : "screen";
    // (the sprite's light is gone by its rim: drawn bigger than the mote's radius)
    const half = r * 1.5;
    ctx.drawImage(sprite, x - half, y - half, half * 2, half * 2);
    if (heart) {
      ctx.drawImage(heart, x - half * 0.45, y - half * 0.45, half * 0.9, half * 0.9);
    }
  }
  ctx.restore();
};

// ---------------------------------------------------------------- the frame

/**
 * Finish the frame in `ctx` (see the note at the top). `ctx` is in frame px (1080 x 1920) as drawFrame leaves it;
 * the passes that work on the whole canvas set their own transform and put it back.
 */
export const finishFrame = (ctx: Ctx2D, f: JuiceFrame) => {
  const { width, height } = ctx.canvas;
  const px = width / W;
  const { cam, night } = f;
  const frame = Math.round(f.time * 30);
  const blow = blowAge(f.shot, f.localT);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";

  // 1. the picture laid back through the living camera, graded as it goes
  const still = cam.scale === 1 && cam.tx === 0 && cam.ty === 0 && cam.rot === 0;
  const was = scratch("frame", width, height);
  copyInto(was, ctx.canvas);
  ctx.setTransform(px, 0, 0, px, 0, 0);
  if (!still) {
    applyCamera(ctx, cam);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.filter = `saturate(${night ? SATURATE.night : SATURATE.day})`;
  ctx.drawImage(was.canvas, 0, 0, W, H);
  ctx.filter = "none";
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = night ? CURVE.night : CURVE.day;
  ctx.drawImage(was.canvas, 0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";

  // 2. the air
  ctx.setTransform(px, 0, 0, px, 0, 0);
  drawAir(ctx, f);

  // 3. a blow lands: the colours split
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (blow < SPLIT_FOR) {
    splitColours(ctx, SPLIT_PX * px * (1 - blow / SPLIT_FOR), f.shot.index % 2 === 0 ? -1 : 1);
  }

  // 4. halation, kicked up by the blow
  const kick = Math.max(0, 1 - blow / KICK_FOR);
  halate(ctx, lerp(night ? GLOW_FROM.night : GLOW_FROM.day, 0.45, kick * 0.6), 1 + GLOW_KICK * kick);

  // 5. the vignette, and grain that moves every frame
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(vignetteOf(width, height), 0, 0, width, height);
  const pattern = grainOf(ctx);
  if (pattern) {
    const gx = Math.floor(hash(`grain-x:${frame}`) * GRAIN_TILE);
    const gy = Math.floor(hash(`grain-y:${frame}`) * GRAIN_TILE);
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = GRAIN;
    ctx.translate(-gx, -gy);
    ctx.fillStyle = pattern;
    ctx.fillRect(gx, gy, width, height);
  }
  ctx.restore();
};
