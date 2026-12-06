import { H, type Placement, SAFE, W } from "../engine/layout";
import type { Episode, Line, Shot } from "../engine/types";
import { clamp, easeOutBack, easeOutCubic, easeOutExpo, hash, noise } from "../engine/util";
import { LOOK_TABLE } from "./looks";
import {
  FONT_COMIC,
  FONT_IMPACT,
  FONT_SERIF,
  isLoud,
  roundRect,
  wrapWords,
} from "./text";

type Ctx2D = CanvasRenderingContext2D;

const CX = (SAFE.left + W - SAFE.right) / 2;
const TEXT_W = W - SAFE.left - SAFE.right - 40;
const CAPTION_BOTTOM = H - SAFE.bottom - 30;
const INFO_BOTTOM = 1300;
const INK = "#1b1220";
const PAPER = "#fffdf8";
const ROSE = "#d8324f";

const accentFor = (episode: Episode, id: string | null) => {
  const look = id ? episode.cast[id]?.look : null;
  return (look ? LOOK_TABLE[look]?.accent : null) ?? "#ffffff";
};

type Pt = [number, number];

const fillPoly = (ctx: Ctx2D, pts: Pt[], color: string) => {
  ctx.beginPath();
  for (const [i, [x, y]] of pts.entries()) {
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
};

/**
 * A balloon drawn the way a letterer inks one: never a true ellipse. The
 * outline is the gap between two slightly different wobbly shapes, so the
 * line is heavier in some places than others.
 */
const balloonShape = (a: number, b: number, seed: string, grow: number, spiky: boolean): Pt[] => {
  const pts: Pt[] = [];
  const n = spiky ? 44 : 72;
  const s = hash(seed) * 100;
  for (let i = 0; i < n; i += 1) {
    const t = (i / n) * Math.PI * 2;
    const c = Math.cos(t);
    const q = Math.sin(t);
    // squarer than an ellipse, as hand balloons are
    const sx = Math.sign(c) * Math.abs(c) ** 0.8;
    const sy = Math.sign(q) * Math.abs(q) ** 0.8;
    let r = 1 + noise(i * 0.16 + s, 7) * 0.035 + noise(i * 0.5 + s, 8) * 0.012;
    if (spiky) {
      r = i % 2 === 0 ? 1.2 + hash(`${seed}:${i}`) * 0.2 : 0.96;
    }
    const lean = grow * (1 + noise(i * 0.21 + s, 9) * 0.5);
    pts.push([sx * (a * r + lean), sy * (b * r + lean)]);
  }
  return pts;
};

const tailShape = (a: number, b: number, tx: number, ty: number, grow: number): Pt[] => {
  // root on the balloon's edge in the direction of the mouth
  const ang = Math.atan2(ty / b, tx / a);
  const half = 0.2;
  const root = (t: number): Pt => [Math.cos(t) * (a - 8), Math.sin(t) * (b - 8)];
  const [x0, y0] = root(ang - half);
  const [x1, y1] = root(ang + half);
  const k = grow > 0 ? 1.06 : 1;
  return [
    [x0 - grow * Math.sin(ang) * -1, y0 - grow * Math.cos(ang)],
    [tx * k, ty * k],
    [x1 + grow * Math.sin(ang) * -1, y1 + grow * Math.cos(ang)],
  ];
};

type Lettered = { lines: ReturnType<typeof wrapWords>; lh: number; width: number; height: number; size: number };

const letter = (ctx: Ctx2D, text: string, size: number, maxW: number, font: string, caps = false): Lettered => {
  ctx.font = font.replace("SIZE", String(size));
  const lines = wrapWords(ctx, caps ? text.toUpperCase() : text, maxW);
  if (caps) {
    // set in capitals, but only the words the script shouted are emphasised
    const loud = text.split(/\s+/).filter(Boolean).map(isLoud);
    let i = 0;
    for (const l of lines) {
      for (const word of l.words) {
        word.loud = loud[i] ?? false;
        i += 1;
      }
    }
  }
  const lh = size * 1.14;
  return { lines, lh, width: Math.max(...lines.map((l) => l.width)), height: lines.length * lh, size };
};

const SHOUT_RE = /[A-Z]{2,}[^a-z]*!/;

/** Dialogue sits in an inked balloon whose tail finds the speaker. */
const drawSpeech = (ctx: Ctx2D, line: Line, age: number, places: Placement[]) => {
  const font = `700 SIZEpx ${FONT_COMIC}`;
  const body = letter(ctx, line.text, 54, 640, font, true);
  const shout = SHOUT_RE.test(line.text);
  const a = Math.min(body.width / 2 + 78, 450);
  const b = body.height / 2 + (shout ? 62 : 50);
  const who = places.find((pl) => pl.subject.id === line.speakerId);
  // lean the balloon toward whoever is talking, but keep it on the safe area
  const side = who ? clamp((who.x - CX) / 300, -1, 1) : 0;
  const cx = clamp(CX + side * 90 + (hash(line.text) - 0.5) * 50, SAFE.left + a + 14, W - SAFE.right - a - 14);
  const cy = CAPTION_BOTTOM - b - 6;
  const pop = 0.82 + 0.18 * easeOutBack(clamp(age / 0.16));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((hash(`${line.text}r`) - 0.5) * 0.05);
  ctx.scale(pop, pop);
  ctx.globalAlpha = clamp(age * 12);
  const outer = balloonShape(a, b, line.text, 7, shout);
  const inner = balloonShape(a, b, line.text, 0, shout);
  let tail: Pt | null = null;
  if (who) {
    const mx = who.x - cx;
    const my = who.y + who.u * 0.55 - cy;
    const d = Math.hypot(mx, my) || 1;
    // the tail points at the mouth but stops well short of the face
    const edge = 1 / Math.hypot(mx / d / a, my / d / b);
    const reach = Math.min(d - who.u * 0.5, edge + 84);
    if (reach > edge + 24) {
      tail = [(mx / d) * reach, (my / d) * reach];
    }
  }
  fillPoly(ctx, outer, INK);
  if (tail) {
    fillPoly(ctx, tailShape(a, b, tail[0], tail[1], 7), INK);
  }
  fillPoly(ctx, inner, PAPER);
  if (tail) {
    fillPoly(ctx, tailShape(a, b, tail[0], tail[1], 0), PAPER);
  }
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  for (const [li, l] of body.lines.entries()) {
    const y = -body.height / 2 + (li + 1) * body.lh - body.size * 0.24;
    for (const word of l.words) {
      // emphasis the way comics do it: heavier and leaning, not a new colour
      ctx.font = `${word.loud ? "italic " : ""}700 ${body.size}px ${FONT_COMIC}`;
      const wx = -l.width / 2 + word.x + word.w / 2;
      if (word.loud) {
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = INK;
        ctx.strokeText(word.text, wx, y);
      }
      ctx.fillText(word.text, wx, y);
    }
  }
  ctx.restore();
  return cy - b - 30;
};

/** Inner voice has no balloon: staggered lines floating on a strip of shade. */
const drawThought = (ctx: Ctx2D, episode: Episode, line: Line, age: number) => {
  const font = `italic 800 SIZEpx ${FONT_SERIF}`;
  const body = letter(ctx, line.text, 58, 700, font);
  const step = 34;
  const blockW = body.width + step * (body.lines.length - 1);
  const top = CAPTION_BOTTOM - body.height - 26;
  const accent = accentFor(episode, line.speakerId);
  ctx.save();
  const fade = clamp(age * 5);
  const band = ctx.createLinearGradient(0, top - 70, 0, CAPTION_BOTTOM + 50);
  band.addColorStop(0, "rgba(30,14,40,0)");
  band.addColorStop(0.3, `rgba(30,14,40,${0.62 * fade})`);
  band.addColorStop(0.75, `rgba(30,14,40,${0.62 * fade})`);
  band.addColorStop(1, "rgba(30,14,40,0)");
  ctx.fillStyle = band;
  ctx.fillRect(0, top - 70, W, CAPTION_BOTTOM + 120 - top);
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  for (const [li, l] of body.lines.entries()) {
    const a = clamp((age - li * 0.16) * 5);
    if (a <= 0) {
      continue;
    }
    const x = CX - blockW / 2 + li * step - (1 - easeOutCubic(a)) * 24;
    const y = top + (li + 1) * body.lh - body.size * 0.22;
    ctx.globalAlpha = a;
    ctx.strokeStyle = "rgba(24,10,34,0.75)";
    ctx.lineWidth = 9;
    for (const word of l.words) {
      ctx.strokeText(word.text, x + word.x, y);
    }
    for (const word of l.words) {
      ctx.fillStyle = word.loud ? accent : "#fffaf4";
      ctx.fillText(word.text, x + word.x, y);
    }
  }
  ctx.restore();
  return top - 60;
};

/** A box with an inked edge and a flat drop of colour, set a little crooked. */
const paperBox = (ctx: Ctx2D, x: number, y: number, w: number, h: number, drop: string) => {
  ctx.fillStyle = drop;
  ctx.fillRect(x + 10, y + 12, w, h);
  ctx.fillStyle = INK;
  ctx.fillRect(x - 5, y - 5, w + 10, h + 10);
  ctx.fillStyle = PAPER;
  ctx.fillRect(x, y, w, h);
};

const drawNarration = (ctx: Ctx2D, line: Line, age: number, shot: Shot) => {
  const page = shot.location === "white";
  ctx.save();
  if (page) {
    // a page of the novel itself
    const w = 800;
    const body = letter(ctx, line.text, 60, w - 150, `italic 800 SIZEpx ${FONT_SERIF}`);
    const h = body.height + 330;
    const x = CX - w / 2;
    const y = 960 - h / 2;
    ctx.globalAlpha = clamp(age * 4);
    ctx.translate(CX, 960);
    ctx.rotate(-0.018);
    ctx.translate(-CX, -960);
    ctx.fillStyle = "rgba(60,40,30,0.18)";
    ctx.fillRect(x + 14, y + 18, w, h);
    ctx.fillStyle = "#fbf5e6";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#b9aa90";
    ctx.fillRect(x + 70, y + 92, w - 140, 2);
    ctx.fillRect(x + 70, y + h - 104, w - 140, 2);
    ctx.textAlign = "center";
    ctx.fillStyle = "#8a7b62";
    ctx.font = `italic 800 30px ${FONT_SERIF}`;
    ctx.fillText("Chapter 300", CX, y + 70);
    ctx.fillText("— 4,812 —", CX, y + h - 54);
    ctx.fillStyle = "#2a2018";
    ctx.font = `italic 800 60px ${FONT_SERIF}`;
    const shown = (age - 0.25) * 2.6;
    for (const [i, l] of body.lines.entries()) {
      ctx.globalAlpha = clamp(age * 4) * clamp(shown - i * 0.5);
      ctx.fillText(l.words.map((w2) => w2.text).join(" "), CX, y + 190 + i * body.lh + 30);
    }
    ctx.restore();
    return;
  }
  const body = letter(ctx, line.text, 44, TEXT_W - 120, `italic 800 SIZEpx ${FONT_SERIF}`);
  const bw = body.width + 64;
  const bh = body.height + 40;
  const x = SAFE.left + 20;
  const y = SAFE.top + 200;
  ctx.globalAlpha = clamp(age * 6);
  paperBox(ctx, x, y, bw, bh, "rgba(27,18,32,0.35)");
  ctx.fillStyle = INK;
  ctx.textAlign = "left";
  for (const [i, l] of body.lines.entries()) {
    ctx.fillText(l.words.map((w2) => w2.text).join(" "), x + 32, y + 30 + (i + 1) * body.lh - 14);
  }
  ctx.restore();
};

/** The character card: a caption box pasted on crooked, as in a manga intro. */
const drawTag = (ctx: Ctx2D, episode: Episode, line: Line, age: number, places: Placement[], bottom: number) => {
  const first = places[0];
  const accent = accentFor(episode, first?.subject.id ?? null);
  const cut = line.text.indexOf(". ");
  const head = (cut > 0 ? line.text.slice(0, cut) : line.text).toUpperCase();
  const tail = cut > 0 ? line.text.slice(cut + 2) : "";
  const slide = easeOutExpo(age / 0.3);
  ctx.save();
  ctx.globalAlpha = clamp(age * 6);
  ctx.font = `400 50px ${FONT_IMPACT}`;
  const headW = ctx.measureText(head).width;
  const tailBody = tail ? letter(ctx, tail, 38, 600, `italic 700 SIZEpx ${FONT_COMIC}`) : null;
  const bw = Math.max(headW, tailBody?.width ?? 0) + 64;
  const bh = 92 + (tailBody ? tailBody.height + 16 : 0);
  const x = SAFE.left + 26 - (1 - slide) * 420;
  const y = bottom - bh - 10;
  ctx.translate(x, y + bh);
  ctx.rotate(-0.035);
  paperBox(ctx, 0, -bh, bw, bh, accent);
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `400 50px ${FONT_IMPACT}`;
  ctx.fillText(head, 32, -bh + 66);
  if (tailBody) {
    ctx.fillRect(32, -bh + 84, bw - 64, 3);
    ctx.font = `italic 700 38px ${FONT_COMIC}`;
    for (const [i, l] of tailBody.lines.entries()) {
      ctx.fillText(l.words.map((w2) => w2.text).join(" "), 32, -bh + 98 + (i + 1) * tailBody.lh - 10);
    }
  }
  ctx.restore();
};

/** The game's own window: an otome menu, not a terminal. */
const drawSystem = (ctx: Ctx2D, line: Line, age: number, time: number, bottom: number) => {
  const rows = line.text.split(" / ");
  const isError = /^error/i.test(line.text);
  const gold = isError ? "#e2607a" : "#b58a48";
  const panel = isError ? "rgba(46,10,24,0.95)" : "rgba(255,247,238,0.96)";
  const ink = isError ? "#ffe9ee" : "#3a2230";
  const open = easeOutCubic(age / 0.2);
  const bw = 780;
  const bh = 92 + rows.length * 66;
  const x = CX - bw / 2;
  const y = bottom - bh - 24;
  ctx.save();
  ctx.translate(CX, y + bh / 2);
  if (isError) {
    ctx.translate(noise(time * 24, 2) * 5, 0);
    ctx.rotate(0.012);
  }
  ctx.scale(1, open);
  ctx.translate(-CX, -(y + bh / 2));
  ctx.fillStyle = "rgba(40,20,40,0.28)";
  ctx.fillRect(x + 10, y + 14, bw, bh);
  ctx.fillStyle = panel;
  ctx.fillRect(x, y, bw, bh);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 5;
  ctx.strokeRect(x, y, bw, bh);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 12, y + 12, bw - 24, bh - 24);
  // little diamonds pin the corners
  ctx.fillStyle = gold;
  for (const [dx, dy] of [[x, y], [x + bw, y], [x, y + bh], [x + bw, y + bh]] as const) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-9, -9, 18, 18);
    ctx.restore();
  }
  // the title plaque sits across the top edge
  ctx.font = `italic 800 30px ${FONT_SERIF}`;
  const title = isError ? "Route Error" : "Status";
  const pw = ctx.measureText(title).width + 90;
  ctx.fillRect(CX - pw / 2, y - 24, pw, 48);
  ctx.fillStyle = isError ? "#2e0a18" : "#fff7ee";
  ctx.textAlign = "center";
  ctx.fillText(`✦ ${title} ✦`, CX, y + 10);
  if (open >= 1) {
    const typed = Math.floor((age - 0.2) * 40);
    let used = 0;
    for (const [i, row] of rows.entries()) {
      const visible = row.slice(0, Math.max(0, typed - used));
      used += row.length;
      const cutAt = row.indexOf(": ");
      const ry = y + 96 + i * 66;
      ctx.textAlign = "left";
      if (cutAt > 0) {
        const key = visible.slice(0, cutAt + 1);
        ctx.font = `italic 800 38px ${FONT_SERIF}`;
        ctx.fillStyle = gold;
        ctx.fillText(key, x + 56, ry);
        const kw = ctx.measureText(`${row.slice(0, cutAt + 1)} `).width;
        ctx.font = `italic 800 50px ${FONT_SERIF}`;
        ctx.fillStyle = i === rows.length - 1 && rows.length > 1 ? ROSE : ink;
        ctx.fillText(visible.slice(cutAt + 2), x + 56 + kw, ry);
      } else {
        ctx.font = `italic 800 50px ${FONT_SERIF}`;
        ctx.fillStyle = ink;
        ctx.fillText(visible, x + 56, ry);
      }
    }
  }
  ctx.restore();
};

/**
 * Sound words are drawn letter by letter, each a little off the line and a
 * little off size, the way a brush leaves them.
 */
const drawLetters = (
  ctx: Ctx2D,
  text: string,
  size: number,
  maxW: number,
  passes: { dx: number; dy: number; stroke?: string; width?: number; fill?: string }[]
) => {
  ctx.font = `400 ${size}px ${FONT_IMPACT}`;
  const natural = ctx.measureText(text).width;
  const fitted = natural > maxW ? (size * maxW) / natural : size;
  const chars = [...text];
  const glyphs = chars.map((ch, i) => {
    const s = fitted * (0.9 + hash(`${text}:${i}:s`) * 0.26);
    ctx.font = `400 ${s}px ${FONT_IMPACT}`;
    return { ch, s, w: ctx.measureText(ch).width * 0.94, rot: (hash(`${text}:${i}:r`) - 0.5) * 0.16, dy: (hash(`${text}:${i}:y`) - 0.5) * fitted * 0.16 };
  });
  const total = glyphs.reduce((n, g) => n + g.w, 0);
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  for (const pass of passes) {
    let x = -total / 2;
    for (const g of glyphs) {
      ctx.save();
      ctx.translate(x + g.w / 2 + pass.dx, g.dy + pass.dy);
      ctx.rotate(g.rot);
      ctx.font = `400 ${g.s}px ${FONT_IMPACT}`;
      if (pass.stroke) {
        ctx.strokeStyle = pass.stroke;
        ctx.lineWidth = pass.width ?? 10;
        ctx.strokeText(g.ch, 0, 0);
      }
      if (pass.fill) {
        ctx.fillStyle = pass.fill;
        ctx.fillText(g.ch, 0, 0);
      }
      ctx.restore();
      x += g.w;
    }
  }
};

const drawBig = (ctx: Ctx2D, line: Line, age: number, shot: Shot) => {
  const slam = easeOutExpo(age / 0.16);
  const scale = 2.6 - 1.6 * slam;
  const y = shot.subjects.length > 0 ? 1210 : 700;
  ctx.save();
  ctx.translate(W / 2 + noise(age * 40, 3) * 14 * (1 - clamp(age / 0.4)), y);
  ctx.rotate(-0.07);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(age * 14) * clamp((line.end - line.start - age) * 8);
  drawLetters(ctx, line.text, 170, 880, [
    { dx: 12, dy: 14, stroke: ROSE, width: 40, fill: ROSE },
    { dx: 0, dy: 0, stroke: INK, width: 40 },
    { dx: 0, dy: 0, fill: PAPER },
  ]);
  ctx.restore();
};

const drawSfx = (ctx: Ctx2D, line: Line, age: number, shot: Shot) => {
  const grow = easeOutBack(clamp(age / 0.25));
  ctx.save();
  const y = shot.subjects.length > 0 ? 570 : 1010;
  ctx.translate(W / 2 + noise(age * 30, 5) * 10, y + noise(age * 30, 9) * 10);
  ctx.rotate(0.09);
  ctx.scale(0.5 + 0.5 * grow, 0.5 + 0.5 * grow);
  ctx.globalAlpha = clamp((line.end - line.start - age) * 6);
  // ink letters with a paper edge, as sound words sit on a manga page
  drawLetters(ctx, line.text, 130, 800, [
    { dx: 0, dy: 0, stroke: PAPER, width: 30 },
    { dx: 0, dy: 0, fill: INK },
  ]);
  ctx.restore();
};

/**
 * The novel, on her phone. Every narration line of the shot is a paragraph on
 * the page, and they arrive in order, as if she were scrolling.
 */
const drawPhone = (ctx: Ctx2D, shot: Shot, localT: number) => {
  const paras = shot.lines.filter((l) => l.kind === "narr");
  const pw = 760;
  const ph = 1140;
  const x = CX - pw / 2;
  const y = 440;
  const rise = easeOutCubic(localT / 0.35);
  ctx.save();
  ctx.translate(CX, y + ph / 2 + (1 - rise) * 240);
  ctx.rotate(-0.03 + (1 - rise) * 0.05);
  ctx.translate(-CX, -(y + ph / 2));
  // the glow of the screen on a dark room
  const glow = ctx.createRadialGradient(CX, y + ph / 2, 200, CX, y + ph / 2, 900);
  glow.addColorStop(0, "rgba(255,236,200,0.28)");
  glow.addColorStop(1, "rgba(255,236,200,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-200, 0, W + 400, H);
  ctx.fillStyle = "#15121c";
  roundRect(ctx, x - 26, y - 26, pw + 52, ph + 52, 70);
  ctx.fill();
  ctx.save();
  roundRect(ctx, x, y, pw, ph, 46);
  ctx.clip();
  ctx.fillStyle = "#fbf5e6";
  ctx.fillRect(x, y, pw, ph);
  // the reading app's header: which book, which chapter
  ctx.fillStyle = "#efe4cc";
  ctx.fillRect(x, y, pw, 190);
  ctx.textAlign = "center";
  ctx.fillStyle = "#3a2c22";
  ctx.font = `italic 800 46px ${FONT_SERIF}`;
  ctx.fillText("The Villainess Must Die", CX, y + 96);
  ctx.fillStyle = ROSE;
  ctx.font = `700 30px ${FONT_COMIC}`;
  ctx.fillText("CHAPTER 3  ·  THE ROYAL BALL", CX, y + 150);
  let ty = y + 290;
  for (const para of paras) {
    const a = clamp((localT - para.start) * 3.5);
    if (a <= 0) {
      break;
    }
    const note = /^author/i.test(para.text);
    const body = letter(ctx, para.text, note ? 54 : 46, pw - 130, `italic 800 SIZEpx ${FONT_SERIF}`);
    if (note) {
      ctx.globalAlpha = a;
      ctx.fillStyle = "#b9aa90";
      ctx.fillRect(x + 65, ty - 30, pw - 130, 2);
      ty += 50;
    }
    ctx.textAlign = "left";
    for (const l of body.lines) {
      for (const word of l.words) {
        ctx.globalAlpha = a;
        ctx.fillStyle = word.loud ? ROSE : "#2a2018";
        ctx.fillText(word.text, x + 65 + word.x, ty);
      }
      ty += body.lh * 1.12;
    }
    ty += 46;
  }
  ctx.globalAlpha = 1;
  // reading progress along the bottom
  ctx.fillStyle = "#d9cbb0";
  ctx.fillRect(x + 65, y + ph - 70, pw - 130, 6);
  ctx.fillStyle = ROSE;
  ctx.fillRect(x + 65, y + ph - 70, (pw - 130) * 0.04, 6);
  ctx.fillStyle = "#8a7b62";
  ctx.font = `700 26px ${FONT_COMIC}`;
  ctx.textAlign = "right";
  ctx.fillText("3 of 300", x + pw - 65, y + ph - 90);
  ctx.restore();
  ctx.restore();
};

export const drawLines = (
  ctx: Ctx2D,
  episode: Episode,
  shot: Shot,
  localT: number,
  time: number,
  places: Placement[]
) => {
  const phone = shot.location === "phone";
  if (phone) {
    drawPhone(ctx, shot, localT);
  }
  const live = shot.lines.filter((l) => localT >= l.start && localT < l.end && !(phone && l.kind === "narr"));
  // speech first: info cards stack on top of whatever it takes up
  let infoBottom = INFO_BOTTOM;
  for (const line of live) {
    if (line.kind === "say" || line.kind === "think") {
      const lineAge = localT - line.start;
      const top = line.kind === "think" ? drawThought(ctx, episode, line, lineAge) : drawSpeech(ctx, line, lineAge, places);
      infoBottom = Math.min(infoBottom, top);
    }
  }
  for (const line of live) {
    const age = localT - line.start;
    if (line.kind === "say" || line.kind === "think") {
      continue;
    }
    if (line.kind === "narr") {
      drawNarration(ctx, line, age, shot);
    } else if (line.kind === "tag") {
      drawTag(ctx, episode, line, age, places, infoBottom);
    } else if (line.kind === "system") {
      drawSystem(ctx, line, age, time, infoBottom);
    } else if (line.kind === "big") {
      drawBig(ctx, line, age, shot);
    } else {
      drawSfx(ctx, line, age, shot);
    }
  }
};

/** The pinned premise: one ink strip, like the banner over a chapter page. */
export const drawChrome = (ctx: Ctx2D, episode: Episode, time: number) => {
  const inAt = easeOutCubic(time / 0.3);
  ctx.save();
  ctx.globalAlpha = inAt;
  const top = SAFE.top - 6;
  const hook = episode.hookline ? letter(ctx, episode.hookline, 40, TEXT_W - 150, `700 SIZEpx ${FONT_COMIC}`) : null;
  const bh = 56 + (hook ? hook.height + 14 : 0);
  ctx.fillStyle = INK;
  ctx.fillRect(0, top, W, bh);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, top + bh + 5, W, 3);
  // the episode number as a round stamp hanging off the strip
  const sx = SAFE.left + 56;
  const sy = top + bh / 2 + 4;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.12);
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fillStyle = ROSE;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = PAPER;
  ctx.stroke();
  ctx.fillStyle = PAPER;
  ctx.textAlign = "center";
  ctx.font = `700 22px ${FONT_COMIC}`;
  ctx.fillText("EPISODE", 0, -16);
  ctx.font = `400 50px ${FONT_IMPACT}`;
  ctx.fillText(String(episode.episode), 0, 34);
  ctx.restore();
  const left = sx + 78;
  ctx.textAlign = "left";
  ctx.font = `italic 800 27px ${FONT_SERIF}`;
  ctx.fillStyle = "rgba(255,253,248,0.72)";
  let title = episode.title;
  while (title.length > 8 && ctx.measureText(title).width > W - SAFE.right - left) {
    title = `${title.slice(0, -2).trimEnd()}…`;
  }
  ctx.fillText(title, left, top + 38);
  if (hook) {
    for (const [i, l] of hook.lines.entries()) {
      const y = top + 50 + (i + 1) * hook.lh - 8;
      for (const word of l.words) {
        ctx.font = `${word.loud ? "italic " : ""}700 40px ${FONT_COMIC}`;
        ctx.fillStyle = word.loud ? "#ff8fa3" : PAPER;
        ctx.fillText(word.text, left + word.x, y);
      }
    }
  }
  ctx.restore();
};

export const drawEndCard = (ctx: Ctx2D, episode: Episode, localT: number) => {
  const a = clamp(localT / 0.35);
  ctx.save();
  ctx.fillStyle = `rgba(14,9,18,${0.94 * a})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a;
  // the teaser first, lettered like a last panel
  if (episode.next) {
    const body = letter(ctx, episode.next, 66, TEXT_W - 40, `700 SIZEpx ${FONT_COMIC}`, true);
    ctx.textAlign = "left";
    for (const [i, l] of body.lines.entries()) {
      for (const word of l.words) {
        ctx.font = `${word.loud ? "italic " : ""}700 66px ${FONT_COMIC}`;
        ctx.fillStyle = word.loud ? "#ff8fa3" : PAPER;
        ctx.fillText(word.text, CX - l.width / 2 + word.x, 800 + i * body.lh);
      }
    }
  }
  // "to be continued" runs out along an arrow in the corner, as on a last page
  const run = easeOutCubic(localT / 0.8);
  const right = W - SAFE.right;
  const y = 1240;
  ctx.textAlign = "right";
  ctx.fillStyle = PAPER;
  ctx.font = `italic 800 64px ${FONT_SERIF}`;
  ctx.fillText("To be continued", right - 20, y);
  const x0 = right - 20 - 520 * run;
  ctx.fillRect(x0, y + 26, 520 * run, 4);
  ctx.beginPath();
  ctx.moveTo(right, y + 28);
  ctx.lineTo(right - 34, y + 12);
  ctx.lineTo(right - 34, y + 44);
  ctx.closePath();
  ctx.fill();
  ctx.font = `700 40px ${FONT_COMIC}`;
  ctx.fillStyle = "rgba(255,253,248,0.75)";
  const nextEp = Number(episode.episode);
  const label = Number.isFinite(nextEp) ? `Episode ${nextEp + 1}` : "Next episode";
  ctx.fillText(episode.handle ? `${label}  ·  ${episode.handle}` : label, right - 20, y + 96);
  ctx.restore();
};
