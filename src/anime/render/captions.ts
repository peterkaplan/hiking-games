import { stagingOn } from "../engine/camera";
import { BANNER, CONTENT_TOP, H, type Placement, SAFE, W } from "../engine/layout";
import { FEMALE, headOf, MALE } from "../engine/rig";
import type { Episode, Line, Shot } from "../engine/types";
import { clamp, easeOutBack, easeOutCubic, easeOutExpo, hash, noise } from "../engine/util";
import { LOOK_TABLE } from "./looks";
import { drawPhone, isThread } from "./phone";
import {
  FONT_CAPTION,
  FONT_COMIC,
  FONT_IMPACT,
  FONT_SERIF,
  isLoud,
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
  // a small figure standing to one side of a wide shot speaks into the open room beside its head,
  // so what is on the floor of that room stays in view
  const aside = who !== undefined && who.u <= 64 && Math.abs(who.x - CX) > 200 && places.filter((pl) => !pl.subject.flags.includes("fg")).length === 1;
  // with two or more in the shot the balloon goes well over to the speaker's side, or it reads as the other's
  const several = places.filter((pl) => !pl.subject.flags.includes("fg")).length > 1;
  const lean = aside ? -Math.sign(who.x - CX) * 150 : side * (several ? 220 : 90) + (hash(line.text) - 0.5) * 50;
  // (the world staging: someone small seen past shoulders in the foreground speaks beside his own head, over the set,
  // rather than from down among the shoulders with a tail that cannot reach him)
  const others = places.filter((pl) => pl !== who);
  const past =
    stagingOn() &&
    who !== undefined &&
    !who.subject.flags.includes("fg") &&
    who.u <= 80 &&
    others.length > 0 &&
    others.every((pl) => pl.subject.flags.includes("fg") || pl.u > who.u * 1.8);
  const by = past ? (who.x > CX + 40 ? -1 : who.x < CX - 40 ? 1 : -1) : 0;
  const cx = past
    ? clamp(who.x + by * (a + who.u * 2.2), SAFE.left + a + 14, W - SAFE.right - a - 14)
    : clamp(CX + lean, SAFE.left + a + 14, W - SAFE.right - a - 14);
  const cy = past ? Math.max(CONTENT_TOP + b + 12, who.y - b * 0.2) : aside ? Math.max(CONTENT_TOP + b + 12, who.y - b) : CAPTION_BOTTOM - b - 6;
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
    const reach = Math.min(d - who.u * 0.95, edge + 84);
    if (reach > edge + 24) {
      tail = [(mx / d) * reach, (my / d) * reach];
    } else if (several) {
      // in a shot of two a balloon always points, however close it sits to the speaker
      tail = [(mx / d) * (edge + 46), (my / d) * (edge + 46)];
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
  return aside || past ? CAPTION_BOTTOM : cy - b - 30;
};

/** Inner voice has no balloon: staggered lines floating on a strip of shade. */
/**
 * A thought lettered free (`KAI (thought):`), as the page letters one: hand
 * lettering straight on the picture, no box and no plate, set a little
 * crooked, each line drifting in. Only a soft dark edge keeps it off the set.
 */
const drawFreeThought = (ctx: Ctx2D, line: Line, age: number) => {
  const font = `italic 700 SIZEpx ${FONT_COMIC}`;
  const body = letter(ctx, line.text, 60, 660, font);
  const top = CAPTION_BOTTOM - body.height - 40;
  ctx.save();
  ctx.translate(CX, top + body.height / 2);
  ctx.rotate(-0.05);
  ctx.translate(-CX, -(top + body.height / 2));
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  for (const [li, l] of body.lines.entries()) {
    const a = clamp((age - li * 0.2) * 3);
    if (a <= 0) {
      continue;
    }
    const x = CX - l.width / 2 + (li % 2 === 0 ? -18 : 18);
    const y = top + (li + 1) * body.lh - body.size * 0.22 - (1 - easeOutCubic(a)) * 10;
    ctx.globalAlpha = a;
    ctx.strokeStyle = "rgba(20,10,30,0.8)";
    ctx.lineWidth = 10;
    for (const word of l.words) {
      ctx.strokeText(word.text, x + word.x, y);
    }
    ctx.fillStyle = "#fffaf4";
    for (const word of l.words) {
      ctx.fillText(word.text, x + word.x, y);
    }
  }
  ctx.restore();
  return top - 60;
};

const drawThought = (ctx: Ctx2D, episode: Episode, line: Line, age: number) => {
  if (line.free) {
    return drawFreeThought(ctx, line, age);
  }
  const font = `italic 800 SIZEpx ${FONT_SERIF}`;
  const body = letter(ctx, line.text, 58, 700, font);
  const step = 34;
  const blockW = body.width + step * (body.lines.length - 1);
  const top = CAPTION_BOTTOM - body.height - 26;
  const accent = accentFor(episode, line.speakerId);
  ctx.save();
  const fade = clamp(age * 5);
  // a solid slanted plate, like the name cards: no gradient to muddy the drawing under it
  const px = CX - blockW / 2 - 44;
  const pw = blockW + 88;
  const ph = body.height + 44;
  ctx.globalAlpha = fade;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(px + 6, top - 4);
  ctx.lineTo(px + pw + 20, top - 16);
  ctx.lineTo(px + pw + 4, top + ph + 2);
  ctx.lineTo(px - 10, top + ph + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(30,14,44,0.94)";
  ctx.beginPath();
  ctx.moveTo(px, top - 12);
  ctx.lineTo(px + pw + 12, top - 22);
  ctx.lineTo(px + pw - 4, top + ph - 6);
  ctx.lineTo(px - 16, top + ph + 4);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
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
  const y = CONTENT_TOP + 26;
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
  // (the name kept clear of the Reels/Shorts buttons down the right: a long name is set smaller)
  const room = W - SAFE.right - SAFE.left - 26 - 64;
  ctx.font = `400 50px ${FONT_IMPACT}`;
  const headSize = Math.min(50, Math.floor((50 * room) / Math.max(1, ctx.measureText(head).width)));
  ctx.font = `400 ${headSize}px ${FONT_IMPACT}`;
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
  ctx.font = `400 ${headSize}px ${FONT_IMPACT}`;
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

const STATUS_ROWS = /\s*\/\s*/;

/** The game's own window: an otome menu, not a terminal. */
const PHONE = /phone|new text|from:|\b\d{1,2}:\d{2} [AP]M/i;
const CLOCK = /life left|^\d{2}:\d{2}:\d{2}/i;
const VITALS = /pulse|heart rate/i;
const DEED = /sign here|waiver|contract|last will|deed\b/i;
const WHEN = /earlier|later|years ago/i;

/** What the window is, read off its own rows: a phone, a countdown, a monitor, or the game's status box. */
const plaqueFor = (rows: string[]) => {
  const all = rows.join(" / ");
  if (PHONE.test(all)) {
    return "Message";
  }
  if (rows.some((row) => CLOCK.test(row))) {
    return "Countdown";
  }
  if (VITALS.test(all)) {
    return "Monitor";
  }
  if (WHEN.test(all)) {
    return "Rewind";
  }
  if (DEED.test(all)) {
    return "Document";
  }
  return "Status";
};

/**
 * A game's status window, as the manga page prints `SYSTEM (status):` (page/letter.ts):
 * a hard shadow, the paper body in a double rule, a black title bar with a
 * diamond and the first row in white capitals, a dotted hairline under each
 * row, heavy brackets on the corners. It pops in: a quick scale up past full
 * size and back, a flash of white across it (the DING), then its rows.
 */
const drawStatus = (ctx: Ctx2D, line: Line, age: number, bottom: number, faces: { y: number; u: number }[]) => {
  const [title = "STATUS", ...rows] = line.text.split(STATUS_ROWS).filter(Boolean);
  const size = 50;
  const bar = size * 1.7;
  const lh = size * 1.34;
  const pad = 30;
  ctx.save();
  ctx.font = `700 ${size}px ${FONT_COMIC}`;
  const widest = Math.max(ctx.measureText(title.toUpperCase()).width + size * 1.8, ...rows.map((r) => ctx.measureText(r).width + pad * 2));
  const bw = Math.min(W - SAFE.left - SAFE.right - 40, Math.max(560, widest + pad * 2));
  const bh = bar + pad * 1.4 + rows.length * lh;
  const x = CX - bw / 2;
  // low in the frame, but never over a face: below it if there is room, else above it
  let y = bottom - bh - 30;
  for (const face of faces) {
    const top = face.y - face.u * 1.4;
    const foot = face.y + face.u * 1.5;
    if (y < foot && y + bh > top) {
      const below = foot + 20;
      y = below + bh < CAPTION_BOTTOM ? below : Math.max(CONTENT_TOP + 20, top - bh - 30);
    }
  }
  // the pop: up from 0.4 past full size and settling, in a quarter of a second
  const pop = age < 0.16 ? 0.4 + 0.72 * easeOutCubic(age / 0.16) : 1.12 - 0.12 * easeOutCubic((age - 0.16) / 0.12);
  ctx.translate(CX, y + bh / 2);
  ctx.scale(pop, pop);
  ctx.translate(-CX, -(y + bh / 2));
  ctx.globalAlpha = clamp(age / 0.06);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 12, y + 12, bw, bh);
  ctx.fillStyle = PAPER;
  ctx.fillRect(x, y, bw, bh);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(x, y, bw, bh);
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x + 8, y + bar + 8, bw - 16, bh - bar - 16);
  ctx.fillStyle = INK;
  ctx.fillRect(x, y, bw, bar);
  const cy = y + bar / 2;
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(x + size * 0.7, cy - size * 0.4);
  ctx.lineTo(x + size * 1.1, cy);
  ctx.lineTo(x + size * 0.7, cy + size * 0.4);
  ctx.lineTo(x + size * 0.3, cy);
  ctx.closePath();
  ctx.fill();
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `700 ${size}px ${FONT_COMIC}`;
  ctx.fillText(title.toUpperCase(), x + size * 1.4, cy + 2);
  // the rows come up one after another once the window is open
  for (const [i, row] of rows.entries()) {
    const shown = clamp((age - 0.22 - i * 0.12) / 0.1);
    if (shown <= 0) {
      break;
    }
    const ry = y + bar + pad * 0.7 + lh * (i + 0.5);
    ctx.globalAlpha = shown;
    ctx.fillStyle = INK;
    const fit = Math.min(1, (bw - pad * 2) / Math.max(1, ctx.measureText(row).width));
    ctx.font = `700 ${size * fit}px ${FONT_COMIC}`;
    ctx.fillText(row, x + pad + 6, ry + (1 - shown) * 12);
    ctx.font = `700 ${size}px ${FONT_COMIC}`;
    if (i < rows.length - 1) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(x + 18, ry + lh / 2);
      ctx.lineTo(x + bw - 18, ry + lh / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.globalAlpha = 1;
  // brackets on the corners
  const b = 34;
  ctx.lineWidth = 9;
  ctx.lineCap = "square";
  ctx.strokeStyle = INK;
  for (const [cx, cyy, dx, dy] of [
    [x - 10, y - 10, 1, 1],
    [x + bw + 10, y - 10, -1, 1],
    [x - 10, y + bh + 10, 1, -1],
    [x + bw + 10, y + bh + 10, -1, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(cx, cyy + dy * b);
    ctx.lineTo(cx, cyy);
    ctx.lineTo(cx + dx * b, cyy);
    ctx.stroke();
  }
  // the DING: a white glint wiping across the window as it lands
  const ding = (age - 0.14) / 0.22;
  if (ding > 0 && ding < 1) {
    ctx.beginPath();
    ctx.rect(x, y, bw, bh);
    ctx.clip();
    const gx = x - 120 + (bw + 240) * ding;
    const g = ctx.createLinearGradient(gx - 90, 0, gx + 90, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,255,255,0.85)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, bw, bh);
  }
  ctx.restore();
};

/**
 * A plain sign or board on the set (`SYSTEM (sign):`, or `board`), as the page
 * letters a plain `SYSTEM:` there: a painted board in a double ink rule, its
 * first row the heading, the rest under a rule, with no title plaque and no
 * typing. It fades in rather than popping: it was there all along.
 */
const drawSign = (ctx: Ctx2D, line: Line, age: number, bottom: number, figures: { x: number; y: number; u: number }[]) => {
  const [head = "", ...rows] = line.text.split(" / ");
  const big = 64;
  const size = 50;
  const lh = size * 1.4;
  const pad = 40;
  ctx.save();
  ctx.font = `italic 800 ${big}px ${FONT_SERIF}`;
  const headW = ctx.measureText(head).width;
  ctx.font = `italic 800 ${size}px ${FONT_SERIF}`;
  const widest = Math.max(headW, ...rows.map((r) => ctx.measureText(r).width));
  const bh = pad * 1.6 + big * 1.1 + (rows.length > 0 ? 24 + rows.length * lh : 0);
  // a board on the set hangs high in the open side of the frame, beside the head and clear of the face, well above
  // the hands (coins held low or up); the app's buttons are only at the foot of the frame, so it may go to the edge.
  // With nobody in the shot, two or more, or no room beside the head, it sits low in the middle as a window does
  let bw = Math.min(W - SAFE.left - SAFE.right - 40, Math.max(520, widest + pad * 2));
  let x = CX - bw / 2;
  let y = bottom - bh - 30;
  const lead = figures.at(0);
  if (lead && figures.length === 1) {
    const right = lead.x < CX;
    const side = Math.min(440, Math.max(320, widest + pad * 2));
    const sx = right ? W - 36 - side : 36;
    const clear = right ? sx > lead.x + lead.u * 1.3 : sx + side < lead.x - lead.u * 1.3;
    if (clear) {
      bw = side;
      x = sx;
      y = Math.max(CONTENT_TOP + 40, lead.y - lead.u * 1.2);
    }
  }
  ctx.globalAlpha = clamp(age / 0.2);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 10, y + 10, bw, bh);
  ctx.fillStyle = PAPER;
  ctx.fillRect(x, y, bw, bh);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(x, y, bw, bh);
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 10, y + 10, bw - 20, bh - 20);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fitHead = Math.min(1, (bw - pad * 2) / Math.max(1, headW));
  ctx.font = `italic 800 ${big * fitHead}px ${FONT_SERIF}`;
  const headY = y + pad * 0.8 + big * 0.55;
  ctx.fillText(head, x + bw / 2, headY);
  if (rows.length > 0) {
    const ruleY = headY + big * 0.55 + 12;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + pad, ruleY);
    ctx.lineTo(x + bw - pad, ruleY);
    ctx.stroke();
    for (const [i, row] of rows.entries()) {
      ctx.font = `italic 800 ${size}px ${FONT_SERIF}`;
      const fit = Math.min(1, (bw - pad * 2) / Math.max(1, ctx.measureText(row).width));
      ctx.font = `italic 800 ${size * fit}px ${FONT_SERIF}`;
      ctx.fillText(row, x + bw / 2, ruleY + 12 + lh * (i + 0.5));
    }
  }
  ctx.restore();
};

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
  const title = isError ? "Route Error" : plaqueFor(rows);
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
      // a long row is set smaller, never run off the edge of the window
      ctx.font = `italic 800 50px ${FONT_SERIF}`;
      const fit = Math.min(1, (bw - 112) / Math.max(1, ctx.measureText(row).width));
      if (cutAt > 0) {
        const key = visible.slice(0, cutAt + 1);
        ctx.font = `italic 800 ${38 * fit}px ${FONT_SERIF}`;
        ctx.fillStyle = gold;
        ctx.fillText(key, x + 56, ry);
        const kw = ctx.measureText(`${row.slice(0, cutAt + 1)} `).width;
        ctx.font = `italic 800 ${50 * fit}px ${FONT_SERIF}`;
        ctx.fillStyle = i === rows.length - 1 && rows.length > 1 ? ROSE : ink;
        ctx.fillText(visible.slice(cutAt + 2), x + 56 + kw, ry);
      } else {
        ctx.font = `italic 800 ${50 * fit}px ${FONT_SERIF}`;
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
  // someone bending over a body: the letters go beside her, not across her hands
  const tending = shot.subjects.length > 1 && shot.subjects.some((s) => s.flags.includes("lying"));
  ctx.save();
  ctx.translate((tending ? 262 : W / 2) + noise(age * 40, 3) * 14 * (1 - clamp(age / 0.4)), tending ? 1010 : y);
  ctx.rotate(tending ? -0.16 : -0.07);
  ctx.scale(scale * (tending ? 0.6 : 1), scale * (tending ? 0.6 : 1));
  ctx.globalAlpha = clamp(age * 14) * clamp((line.end - line.start - age) * 8);
  drawLetters(ctx, line.text, 170, 880, [
    { dx: 12, dy: 14, stroke: ROSE, width: 40, fill: ROSE },
    { dx: 0, dy: 0, stroke: INK, width: 40 },
    { dx: 0, dy: 0, fill: PAPER },
  ]);
  ctx.restore();
};

type Spot = [number, number, number];

/** Where a sound word may sit when there are people in the shot: above them, or down at chest height. */
const SFX_SPOTS: Spot[] = [
  [W / 2, 570, 800],
  [W / 2, 1090, 800],
  [W / 2, 1240, 800],
];
/** In a close shot every centred spot is on the face: the upper corners beside the head are the air. */
const CLOSE_SPOTS: Spot[] = [
  [W - 220, 560, 360],
  [220, 560, 360],
];

/** A figure small enough that the room around it is open. */
const SMALL = 150;

/** Half the width of a standing figure, in heads. */
const HALF_BODY = 1.15;

/** The narrowest strip of set a sound word is still worth lettering in. */
const SIDE_MIN = 360;
const SIDE_MAX = 440;
const SIDE_Y = 1010;
const EDGE = 44;

/** In a wide shot the word may also sit small on the set to either side of the figures. */
const sideSpots = (places: Placement[]): Spot[] => {
  let left = W;
  let right = 0;
  for (const place of places) {
    if (!place.subject.flags.includes("fg")) {
      left = Math.min(left, place.x - place.u * HALF_BODY);
      right = Math.max(right, place.x + place.u * HALF_BODY);
    }
  }
  const spots: Spot[] = [];
  const gaps = [
    [EDGE, left],
    [right, W - EDGE],
  ];
  for (const [from, to] of gaps) {
    const width = Math.min(SIDE_MAX, to - from - 24);
    if (width >= SIDE_MIN) {
      spots.push([(from + to) / 2, SIDE_Y, width]);
    }
  }
  return spots;
};

/** Whether a word at this spot would lie across a small figure's body. */
const crossesBody = (spot: Spot, place: Placement) => {
  if (place.u >= SMALL) {
    return false;
  }
  const reach = spot[2] / 2 + place.u * HALF_BODY;
  const top = place.y - place.u * 1.4 - 70;
  // a standing figure is about fifteen head-radii from crown to floor
  const bottom = place.y + place.u * 15.5;
  return Math.abs(spot[0] - place.x) < reach && spot[1] > top && spot[1] < bottom;
};

/** How clear a spot is of every face, in heads, less a head if it lies across a body. */
const spotRoom = (spot: Spot, places: Placement[]) => {
  let clear = Number.POSITIVE_INFINITY;
  let crossed = false;
  for (const place of places) {
    if (place.subject.flags.includes("fg")) {
      continue;
    }
    const dx = Math.max(0, Math.abs(spot[0] - place.x) - 330) / place.u;
    const dy = Math.max(0, Math.abs(spot[1] - place.y) - 70 - place.u * 1.2) / place.u;
    clear = Math.min(clear, Math.max(dx, dy));
    crossed = crossed || crossesBody(spot, place);
  }
  // most of a head of air is enough: past that the higher spot wins
  return Math.min(clear, 0.8) - (crossed ? 1 : 0);
};

/** The spot furthest from every face, and off the bodies of small figures where there is room. */
const sfxSpot = (places: Placement[]): Spot => {
  const wide = places.every((place) => place.u < SMALL);
  const spots = wide ? [...SFX_SPOTS, ...sideSpots(places)] : [...SFX_SPOTS, ...CLOSE_SPOTS];
  let best: Spot = [W / 2, 570, 800];
  let room = Number.NEGATIVE_INFINITY;
  for (const spot of spots) {
    const here = spotRoom(spot, places);
    if (here > room) {
      room = here;
      best = spot;
    }
  }
  return best;
};

/** A silence lettered as dots (". . ."): at a sound word's size they are specks. */
const DOTS = /^[.… ]+$/;

const drawSfx = (ctx: Ctx2D, line: Line, age: number, shot: Shot, places: Placement[]) => {
  const grow = easeOutBack(clamp(age / 0.25));
  ctx.save();
  // over an empty set the letters sit mid-frame; over the coffin they clear its lid
  const open = shot.location === "coffin" ? 800 : 1010;
  // the belfry seen alone: the word sits between the bell and the clock, on neither
  const empty: Spot = shot.location === "courtyard" ? [W / 2, 1215, 620] : [W / 2, open, 800];
  const [x, y, width] = places.length > 0 ? sfxSpot(places) : empty;
  const dots = DOTS.test(line.text);
  // ink dots vanish on the dark bell: over the empty belfry they sit on the lit wall under its ledge
  const drop = dots && places.length === 0 ? 290 : 0;
  ctx.translate(x + noise(age * 30, 5) * 10, y + drop + noise(age * 30, 9) * 10);
  ctx.rotate(0.09);
  ctx.scale(0.5 + 0.5 * grow, 0.5 + 0.5 * grow);
  // ink letters with a paper edge, as sound words sit on a manga page; the word cuts out, it does not fade
  const size = width < 800 ? 100 : 130;
  // a fat paper edge turns round dots into eyes: dots get a hairline one
  drawLetters(ctx, line.text, dots ? size * 2.2 : size, width, [
    { dx: 0, dy: 0, stroke: PAPER, width: dots ? 7 : 30 },
    { dx: 0, dy: 0, fill: INK },
  ]);
  ctx.restore();
};

/** A reel's subtitles: the size, the widest a chunk may run, and where its middle sits (about two thirds down). */
const REEL_SIZE = 100;
const REEL_MAX_W = W - SAFE.left - SAFE.right - 10;
const REEL_Y = 1350;
const REEL_MAX_WORDS = 3;
const REEL_BREAK = /[,.!?…—;:]$/;
const MOUTH_FPS = 20;

type Chunk = {
  text: string;
  at: number;
  /** its words, and when in the take each is said */
  words: string[];
  times: number[];
};

const reelFont = (size: number) => `900 ${size}px ${FONT_CAPTION}`;

/** Where in the take each word is said: spread over the voiced frames of the mouth track, by letters, skipping its pauses. */
const wordTimes = (words: string[], line: Line) => {
  const span = Math.max(0.2, (line.voice ?? line.end - line.start) - 0.05);
  const weights = words.map((word) => Math.max(1, word.replace(/[^\p{L}\p{N}]/gu, "").length));
  const total = weights.reduce((a, b) => a + b, 0);
  const voiced: number[] = [];
  for (const [i, ch] of [...(line.mouth ?? "")].entries()) {
    if (ch !== "0") {
      voiced.push(i / MOUTH_FPS);
    }
  }
  let before = 0;
  return weights.map((weight) => {
    const share = before / total;
    before += weight;
    if (voiced.length === 0) {
      return share * span;
    }
    return voiced[Math.min(voiced.length - 1, Math.floor(share * voiced.length))] ?? 0;
  });
};

/** A line cut into chunks of up to three words that fit the frame, broken after punctuation, each with when it is said. */
export const reelChunks = (ctx: Pick<Ctx2D, "font" | "measureText">, line: Line): Chunk[] => {
  const words = line.text.split(/\s+/).filter(Boolean);
  const times = wordTimes(words, line);
  ctx.font = reelFont(REEL_SIZE);
  const width = (a: number, b: number) => ctx.measureText(words.slice(a, b).join(" ")).width;
  const fits = (a: number, b: number) => b - a === 1 || (b - a <= REEL_MAX_WORDS && width(a, b) <= REEL_MAX_W);
  // a phrase ends at punctuation, and is cut into the fewest chunks that fit, as even in width as can be
  const split = (a: number, b: number): number[][] => {
    let best: number[][] = [];
    let score = Number.POSITIVE_INFINITY;
    const walk = (at: number, cuts: number[][]) => {
      if (at === b) {
        const s = cuts.length * 1e6 + Math.max(...cuts.map(([x, y]) => width(x, y))) - Math.min(...cuts.map(([x, y]) => width(x, y)));
        if (s < score) {
          score = s;
          best = cuts;
        }
        return;
      }
      for (let end = at + 1; end <= b && fits(at, end); end += 1) {
        walk(end, [...cuts, [at, end]]);
      }
    };
    walk(a, []);
    return best;
  };
  const pieces: number[][] = [];
  let from = 0;
  for (const [i, word] of words.entries()) {
    if (REEL_BREAK.test(word) || i === words.length - 1) {
      pieces.push(...split(from, i + 1));
      from = i + 1;
    }
  }
  // a lone short word ("nya!", "to") is not left up on its own: it rides with the chunk before it when that still fits
  const merged: number[][] = [];
  for (const piece of pieces) {
    const prev = merged.at(-1);
    const [a = 0, b = 0] = piece;
    if (prev && b - a === 1 && (words[a]?.length ?? 0) <= 5 && b - (prev[0] ?? 0) <= REEL_MAX_WORDS + 1 && width(prev[0] ?? 0, b) <= REEL_MAX_W * 1.2) {
      prev[1] = b;
    } else {
      merged.push([a, b]);
    }
  }
  return merged.map(([a = 0, b = 0]) => ({ text: words.slice(a, b).join(" "), at: times[a] ?? 0, words: words.slice(a, b), times: times.slice(a, b) }));
};

/**
 * A spoken line as a reel letters it: a few words at a time, big heavy white letters with a thick black edge and a
 * soft drop under them, low in the middle of the frame, each chunk popping up as it is said. Dialogue (not the
 * narrator's voice-over) takes the speaker's colour, so the viewer can tell who is talking.
 */
const drawReel = (ctx: Ctx2D, episode: Episode, line: Line, age: number) => {
  const chunks = reelChunks(ctx, line);
  let shown: Chunk | undefined;
  let shownAt = 0;
  for (const chunk of chunks) {
    if (age >= chunk.at) {
      shown = chunk;
      shownAt = chunk.at;
    }
  }
  const top = REEL_Y - REEL_SIZE * 0.75 - 40;
  if (!shown) {
    return top;
  }
  ctx.save();
  ctx.font = reelFont(REEL_SIZE);
  const fit = Math.min(1, REEL_MAX_W / Math.max(1, ctx.measureText(shown.text).width));
  const size = REEL_SIZE * fit;
  ctx.font = reelFont(size);
  const pop = line.hot && shownAt === 0 ? 1 : 0.86 + 0.14 * easeOutBack(clamp((age - shownAt) / 0.12));
  ctx.translate(CX, REEL_Y);
  ctx.scale(pop, pop);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  // the soft drop under the letters, then the thick black edge, then the face
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = size * 0.24;
  ctx.strokeText(shown.text, 0, size * 0.07);
  ctx.fillText(shown.text, 0, size * 0.07);
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = size * 0.2;
  ctx.strokeText(shown.text, 0, 0);
  const voiceOver = line.kind !== "say";
  ctx.fillStyle = voiceOver ? "#ffffff" : accentFor(episode, line.speakerId);
  ctx.fillText(shown.text, 0, 0);
  ctx.restore();
  return top;
};

/** `JUICE: on`: the house yellow the narrator's word is lit in as it is said. */
const REEL_LIT = "#ffd24d";
/** ...how much bigger the word being said sits, and how long it takes to swell. */
const REEL_SWELL = 0.06;
const REEL_SWELL_FOR = 0.1;
/** A chunk's bounce in: from this size, past its own by this much, and settled, over this long (5 frames). */
const REEL_BOUNCE = { from: 0.82, over: 1.08, peak: 0.6, time: 5 / 30 } as const;
/** A chunk's tilt, one way then the other (radians: 1.5 degrees), and how much further it leans as it lands. */
const REEL_TILT = (1.5 * Math.PI) / 180;
const REEL_LEAN = 0.9;

/** A chunk's size as it bounces in: REEL_BOUNCE.from up past its own size and back, `since` seconds after it came up. */
const bounceAt = (since: number) => {
  const p = clamp(since / REEL_BOUNCE.time);
  if (p < REEL_BOUNCE.peak) {
    return REEL_BOUNCE.from + (REEL_BOUNCE.over - REEL_BOUNCE.from) * easeOutCubic(p / REEL_BOUNCE.peak);
  }
  const back = (p - REEL_BOUNCE.peak) / (1 - REEL_BOUNCE.peak);
  return REEL_BOUNCE.over + (1 - REEL_BOUNCE.over) * back * back * (3 - 2 * back);
};

/**
 * `JUICE: on`: a reel's subtitles, moving. The same chunks at the same place and size as drawReel; each bounces in
 * (small, past its size, settled, in five frames) on a small tilt, one way then the other; the word being said is
 * lit and sits a little bigger than its neighbours: the words are white and the one being said is in the voice's
 * colour, the house yellow for the narrator and a character's own for theirs (so a chunk of one word, "REPAIR!!",
 * is still in the speaker's colour). A hot open's first chunk is whole and still
 * on frame 0, whatever silence its take opens on. The black edge is as thick as drawReel's, and the chunk is fitted
 * inside the safe width with its bounce and its swollen word counted in.
 */
const drawReelKinetic = (ctx: Ctx2D, episode: Episode, line: Line, age: number) => {
  const chunks = reelChunks(ctx, line);
  let index = -1;
  for (const [i, chunk] of chunks.entries()) {
    if (age >= chunk.at || (i === 0 && line.hot)) {
      index = i;
    }
  }
  const top = REEL_Y - REEL_SIZE * 0.75 - 40;
  const shown = chunks[index];
  if (!shown) {
    return top;
  }
  const upAlready = Boolean(line.hot) && index === 0;
  const since = age - shown.at;
  // the word being said: the last one of the chunk whose moment has come
  let lit = 0;
  for (const [i, at] of shown.times.entries()) {
    if (age >= at) {
      lit = i;
    }
  }
  const litFor = upAlready && lit === 0 ? REEL_SWELL_FOR : age - (shown.times[lit] ?? 0);
  ctx.save();
  ctx.font = reelFont(REEL_SIZE);
  const fit = Math.min(1, REEL_MAX_W / Math.max(1, ctx.measureText(shown.text).width * (REEL_BOUNCE.over + REEL_SWELL * 0.5)));
  const size = REEL_SIZE * fit;
  ctx.font = reelFont(size);
  const gap = ctx.measureText(" ").width;
  const widths = shown.words.map((word) => ctx.measureText(word).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  const way = index % 2 === 0 ? -1 : 1;
  ctx.translate(CX, REEL_Y);
  if (upAlready) {
    ctx.rotate(way * REEL_TILT);
  } else {
    const landed = easeOutCubic(since / (REEL_BOUNCE.time * 1.4));
    const pop = bounceAt(since);
    ctx.rotate(way * REEL_TILT * (1 + REEL_LEAN * (1 - landed)));
    ctx.scale(pop, pop);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  const voiceOver = line.kind !== "say";
  const plain = "#ffffff";
  const said = voiceOver ? REEL_LIT : accentFor(episode, line.speakerId);
  // each word about its own middle, the one being said swollen
  const each = (draw: (word: string, isLit: boolean) => void) => {
    let x = -total / 2;
    for (const [i, word] of shown.words.entries()) {
      const w = widths[i] ?? 0;
      const swell = i === lit ? 1 + REEL_SWELL * easeOutBack(clamp(litFor / REEL_SWELL_FOR)) : 1;
      ctx.save();
      ctx.translate(x + w / 2, 0);
      ctx.scale(swell, swell);
      draw(word, i === lit);
      ctx.restore();
      x += w + gap;
    }
  };
  // the soft drop under all the letters, then the thick black edge of all of them, then the faces
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = size * 0.24;
  each((word) => {
    ctx.strokeText(word, 0, size * 0.07);
    ctx.fillText(word, 0, size * 0.07);
  });
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = size * 0.2;
  each((word) => {
    ctx.strokeText(word, 0, 0);
  });
  each((word, isLit) => {
    ctx.fillStyle = isLit ? said : plain;
    ctx.fillText(word, 0, 0);
  });
  ctx.restore();
  return top;
};

/** How long a hot open's first line has been up as the reel starts: longer than any balloon takes to pop in. */
const UP_ALREADY = 2;

export const drawLines = (
  ctx: Ctx2D,
  episode: Episode,
  shot: Shot,
  localT: number,
  time: number,
  places: Placement[]
) => {
  const live = shot.lines.filter((l) => localT >= l.start && localT < l.end);
  // (a hot open's first line, `OPEN: hot`, is fully up on frame 0: no pop-in)
  const ageOf = (line: Line) => localT - line.start + (line.hot ? UP_ALREADY : 0);
  // speech first: info cards stack on top of whatever it takes up
  let infoBottom = INFO_BOTTOM;
  const reel = episode.subs === "reel";
  if (reel) {
    // one voice at a time: the line started last is the one being said
    const said = live.filter((l) => l.kind === "say" || l.kind === "think" || (l.kind === "narr" && shot.location !== "white")).at(-1);
    if (said) {
      const letter = episode.juice === "on" ? drawReelKinetic : drawReel;
      infoBottom = Math.min(infoBottom, letter(ctx, episode, said, localT - said.start));
    }
  }
  for (const line of live) {
    if (reel && (line.kind === "say" || line.kind === "think")) {
      continue;
    }
    if (line.kind === "say" || line.kind === "think") {
      const lineAge = ageOf(line);
      const top = line.kind === "think" ? drawThought(ctx, episode, line, lineAge) : drawSpeech(ctx, line, lineAge, places);
      infoBottom = Math.min(infoBottom, top);
    }
  }
  for (const line of live) {
    const age = ageOf(line);
    if (line.kind === "say" || line.kind === "think" || line.kind === "snd") {
      continue;
    }
    if (line.kind === "narr" && reel && shot.location !== "white") {
      // lettered as the reel's subtitles above
    } else if (line.kind === "narr") {
      drawNarration(ctx, line, age, shot);
    } else if (line.kind === "tag") {
      drawTag(ctx, episode, line, age, places, infoBottom);
    } else if (line.kind === "system" && shot.object && line.form !== "status") {
      // on an object insert the words are written on the thing itself
    } else if (line.kind === "system" && isThread(line.text.split(" / "))) {
      // a text arrives on a phone, low in the frame where a hand would hold it
      // with no line spoken under it, the thread runs down to the edge of the caption area and leaves the faces clear
      drawPhone(ctx, line.text.split(" / "), age, infoBottom === INFO_BOTTOM ? CAPTION_BOTTOM : infoBottom + 70);
    } else if (line.kind === "system" && line.form === "status") {
      // where the heads really are: a kneeling or seated figure's is well below its mark
      const faces = places.filter((p) => !p.subject.flags.includes("fg")).map((p) => ({ y: headOf(p, LOOK_TABLE[episode.cast[p.subject.id]?.look ?? ""]?.male ? MALE : FEMALE).y, u: p.u }));
      drawStatus(ctx, line, age, infoBottom, faces);
    } else if (line.kind === "system" && line.form === "sign") {
      drawSign(ctx, line, age, infoBottom, places.filter((p) => !p.subject.flags.includes("fg")));
    } else if (line.kind === "system") {
      drawSystem(ctx, line, age, time, infoBottom);
    } else if (line.kind === "big") {
      drawBig(ctx, line, age, shot);
    } else {
      drawSfx(ctx, line, age, shot, places);
    }
  }
};

const CARD = { x: 36, pad: 20, radius: 30, badge: 118, gold: "#ffd24d", rose: "#f0405c" } as const;
const CARD_WORD = /\d|\[/;

/** A title broken into at most two lines of words, as near the same width as the words allow. */
const balanced = (ctx: Ctx2D, words: string[], width: number): string[][] | null => {
  const wide = (list: string[]) => ctx.measureText(list.join(" ")).width;
  if (wide(words) <= width) {
    return [words];
  }
  let best: string[][] | null = null;
  let bestWide = Number.POSITIVE_INFINITY;
  for (let i = 1; i < words.length; i += 1) {
    const rows = [words.slice(0, i), words.slice(i)];
    const most = Math.max(...rows.map(wide));
    if (most <= width && most < bestWide) {
      best = rows;
      bestWide = most;
    }
  }
  return best;
};

/**
 * `JUICE: on`: the pinned title as a card. A dark rounded plate inset from the frame's sides, a gold bar along its
 * foot that a glint crosses now and then, the episode's number on a red tile, the series' name small in gold capitals
 * and this episode's own title (HOOKLINE) big in the subtitles' face, fitted to two even lines, its numbers and its
 * [bracketed] words in gold.
 */
const drawTitleCard = (ctx: Ctx2D, episode: Episode, time: number) => {
  const top = BANNER.top;
  const w = W - CARD.x * 2;
  const left = CARD.x + CARD.pad + CARD.badge + 22;
  const room = CARD.x + w - CARD.pad - left;
  const words = (episode.hookline || episode.title).split(/\s+/).filter(Boolean);
  let size = 52;
  let rows: string[][] | null = null;
  while (size >= 30) {
    ctx.font = reelFont(size);
    rows = balanced(ctx, words, room);
    if (rows) {
      break;
    }
    size -= 2;
  }
  const lines = rows ?? [words];
  const lh = Math.round(size * 1.14);
  const series = episode.hookline ? episode.title.toUpperCase() : "";
  const head = series ? 34 : 0;
  const bh = Math.max(CARD.badge + CARD.pad * 2, CARD.pad + head + lines.length * lh + CARD.pad + 6);
  ctx.save();
  // the plate, standing off the picture on a soft shadow
  const plate = () => {
    ctx.beginPath();
    ctx.roundRect(CARD.x, top, w, bh, CARD.radius);
  };
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  const fill = ctx.createLinearGradient(0, top, 0, top + bh);
  fill.addColorStop(0, "rgba(34,20,50,0.95)");
  fill.addColorStop(1, "rgba(16,9,26,0.95)");
  ctx.fillStyle = fill;
  plate();
  ctx.fill();
  ctx.restore();
  // the gold bar along its foot, and the glint that crosses it every four seconds
  ctx.save();
  plate();
  ctx.clip();
  const bar = ctx.createLinearGradient(CARD.x, 0, CARD.x + w, 0);
  bar.addColorStop(0, CARD.rose);
  bar.addColorStop(0.5, CARD.gold);
  bar.addColorStop(1, CARD.rose);
  ctx.fillStyle = bar;
  ctx.fillRect(CARD.x, top + bh - 7, w, 7);
  const sweep = ((time % 4) / 0.9) * (w + 240) - 120;
  if (sweep < w + 120) {
    const glint = ctx.createLinearGradient(CARD.x + sweep - 120, 0, CARD.x + sweep + 120, 0);
    glint.addColorStop(0, "rgba(255,255,255,0)");
    glint.addColorStop(0.5, "rgba(255,255,255,0.16)");
    glint.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glint;
    ctx.fillRect(CARD.x, top, w, bh);
  }
  ctx.restore();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  plate();
  ctx.stroke();
  // the episode's number on a red tile, a little askew
  const bx = CARD.x + CARD.pad + CARD.badge / 2;
  const by = top + bh / 2 - 2;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-0.07);
  const tile = ctx.createLinearGradient(0, -CARD.badge / 2, 0, CARD.badge / 2);
  tile.addColorStop(0, "#ff5a72");
  tile.addColorStop(1, "#d42848");
  ctx.fillStyle = tile;
  ctx.beginPath();
  ctx.roundRect(-CARD.badge / 2, -CARD.badge / 2, CARD.badge, CARD.badge, 24);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = PAPER;
  ctx.stroke();
  ctx.fillStyle = PAPER;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = reelFont(24);
  ctx.fillText("EPISODE", 0, -26);
  ctx.font = reelFont(74);
  ctx.fillText(String(episode.episode), 0, 44);
  ctx.restore();
  // the series' name, small, and this episode's title under it
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  let y = top + CARD.pad;
  if (series) {
    ctx.font = reelFont(23);
    ctx.fillStyle = CARD.gold;
    let x = left;
    for (const ch of series) {
      ctx.fillText(ch, x, y + 22);
      x += ctx.measureText(ch).width + 1.6;
    }
    y += head;
  }
  ctx.font = reelFont(size);
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 3;
  const gap = ctx.measureText(" ").width;
  for (const [i, row] of lines.entries()) {
    let x = left;
    for (const word of row) {
      ctx.fillStyle = CARD_WORD.test(word) ? CARD.gold : PAPER;
      ctx.fillText(word, x, y + i * lh + size * 0.92);
      x += ctx.measureText(word).width + gap;
    }
  }
  ctx.restore();
};

/** How long the title card takes to fade away once its time is up (`BANNER: seconds`). */
const BANNER_FADE = 0.4;

/** The pinned premise: one ink strip, like the banner over a chapter page. */
export const drawChrome = (ctx: Ctx2D, episode: Episode, time: number) => {
  // nothing to pin: a manga panel, drawn without the video's banner
  if (!(episode.title || episode.hookline)) {
    return;
  }
  // `BANNER: 10`: up for that long, then gone in a short fade, the picture left clear
  const shown = episode.bannerFor === undefined ? 1 : 1 - clamp((time - episode.bannerFor) / BANNER_FADE);
  if (shown <= 0) {
    return;
  }
  if (episode.juice === "on") {
    ctx.save();
    ctx.globalAlpha *= shown;
    drawTitleCard(ctx, episode, time);
    ctx.restore();
    return;
  }
  // an episode with no end card loops, so its banner is already up on the first frame
  const inAt = episode.next ? easeOutCubic(time / 0.3) : 1;
  ctx.save();
  ctx.globalAlpha = inAt;
  // right under the app's own tabs, above every face
  const top = BANNER.top;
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
