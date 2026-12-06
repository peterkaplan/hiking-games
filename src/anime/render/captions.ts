import { H, type Placement, SAFE, W } from "../engine/layout";
import type { Episode, Line, Shot } from "../engine/types";
import { clamp, easeOutBack, easeOutCubic, easeOutExpo, noise } from "../engine/util";
import { LOOK_TABLE } from "./character";
import {
  FONT_CAPTION,
  FONT_IMPACT,
  FONT_MONO,
  FONT_SERIF,
  roundRect,
  wrapWords,
} from "./text";

type Ctx2D = CanvasRenderingContext2D;

const CX = (SAFE.left + W - SAFE.right) / 2;
const TEXT_W = W - SAFE.left - SAFE.right - 40;
const CAPTION_BOTTOM = H - SAFE.bottom - 30;
const INFO_BOTTOM = 1300;
const YELLOW = "#ffe14a";
const STROKE = "#1c0f26";

const accentFor = (episode: Episode, id: string | null) => {
  const look = id ? episode.cast[id]?.look : null;
  return (look ? LOOK_TABLE[look]?.accent : null) ?? "#ffffff";
};

type WordStyle = {
  size: number;
  weight: string;
  fill: string;
  loudFill: string;
  stroke: string;
  strokeW: number;
};

/** Words pop on one at a time, the way short-drama subtitles do. */
const drawWords = (
  ctx: Ctx2D,
  text: string,
  bottom: number,
  progress: number,
  style: WordStyle
) => {
  ctx.font = `${style.weight} ${style.size}px ${FONT_CAPTION}`;
  const lines = wrapWords(ctx, text, TEXT_W);
  const lh = style.size * 1.16;
  const total = lines.reduce((n, l) => n + l.words.length, 0);
  const shown = progress * total * 1.7;
  let index = 0;
  const top = bottom - lines.length * lh;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  for (const [li, line] of lines.entries()) {
    const baseY = top + (li + 1) * lh - style.size * 0.22;
    for (const word of line.words) {
      const age = shown - index;
      index += 1;
      if (age <= 0) {
        continue;
      }
      const pop = easeOutBack(clamp(age / 1.2));
      const wx = CX - line.width / 2 + word.x + word.w / 2;
      ctx.save();
      ctx.translate(wx, baseY);
      ctx.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
      ctx.globalAlpha = clamp(age * 2);
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = style.strokeW;
      ctx.strokeText(word.text, 0, 0);
      ctx.fillStyle = word.loud ? style.loudFill : style.fill;
      ctx.fillText(word.text, 0, 0);
      ctx.restore();
    }
  }
  return top;
};

const drawNameChip = (ctx: Ctx2D, label: string, y: number, color: string, hollow: boolean) => {
  ctx.font = `900 34px ${FONT_CAPTION}`;
  const w = ctx.measureText(label).width + 44;
  roundRect(ctx, CX - w / 2, y - 52, w, 52, 26);
  if (hollow) {
    ctx.fillStyle = "rgba(28,15,38,0.82)";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = color;
  } else {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = STROKE;
  }
  ctx.textAlign = "center";
  ctx.fillText(label, CX, y - 15);
};

const drawSpeech = (ctx: Ctx2D, episode: Episode, line: Line, age: number) => {
  const span = Math.max(0.2, line.end - line.start);
  const progress = clamp(age / (span * 0.62));
  const thinking = line.kind === "think";
  const accent = accentFor(episode, line.speakerId);
  const top = drawWords(ctx, line.text, CAPTION_BOTTOM, progress, {
    size: 62,
    weight: thinking ? "italic 800" : "900",
    fill: thinking ? "#f3e6ff" : "#ffffff",
    loudFill: YELLOW,
    stroke: thinking ? "#4a1f66" : STROKE,
    strokeW: 16,
  });
  const name = line.speakerId
    ? (episode.cast[line.speakerId]?.name ?? line.speaker)
    : line.speaker;
  const label = thinking ? `${name} (thinking)` : name;
  ctx.globalAlpha = clamp(age * 8);
  drawNameChip(ctx, label.toUpperCase(), top - 14, accent, thinking);
  ctx.globalAlpha = 1;
  return top - 66;
};

const drawNarration = (ctx: Ctx2D, line: Line, age: number) => {
  ctx.font = `800 44px ${FONT_CAPTION}`;
  const lines = wrapWords(ctx, line.text, TEXT_W - 60);
  const lh = 56;
  const bw = Math.max(...lines.map((l) => l.width)) + 60;
  const bh = lines.length * lh + 34;
  const y = SAFE.top + 190;
  ctx.globalAlpha = clamp(age * 6);
  ctx.fillStyle = "rgba(12,8,20,0.88)";
  roundRect(ctx, CX - bw / 2, y, bw, bh, 8);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  for (const [i, l] of lines.entries()) {
    ctx.fillText(l.words.map((w) => w.text).join(" "), CX, y + 50 + i * lh);
  }
  ctx.globalAlpha = 1;
};

/** The character card every short drama flashes up: name, then the gossip. */
const drawTag = (ctx: Ctx2D, episode: Episode, line: Line, age: number, places: Placement[], bottom: number) => {
  const first = places[0];
  const accent = accentFor(episode, first?.subject.id ?? null);
  const cut = line.text.indexOf(". ");
  const head = cut > 0 ? line.text.slice(0, cut) : line.text;
  const tail = cut > 0 ? line.text.slice(cut + 2) : "";
  const slide = easeOutExpo(age / 0.35);
  const x = SAFE.left + 30 - (1 - slide) * 500;
  ctx.save();
  ctx.globalAlpha = clamp(age * 5);
  ctx.font = `900 58px ${FONT_CAPTION}`;
  const headW = ctx.measureText(head).width;
  ctx.font = `800 38px ${FONT_CAPTION}`;
  const tailLines = tail ? wrapWords(ctx, tail, 640) : [];
  const tailW = Math.max(0, ...tailLines.map((l) => l.width));
  const bw = Math.max(headW, tailW) + 70;
  const bh = 86 + tailLines.length * 48 + (tail ? 14 : 0);
  const INFO_Y = bottom - bh;
  const g = ctx.createLinearGradient(x, 0, x + bw, 0);
  g.addColorStop(0, "rgba(16,8,26,0.92)");
  g.addColorStop(1, "rgba(16,8,26,0.55)");
  ctx.fillStyle = g;
  ctx.fillRect(x, INFO_Y, bw, bh);
  ctx.fillStyle = accent;
  ctx.fillRect(x, INFO_Y, 12, bh);
  ctx.textAlign = "left";
  ctx.font = `900 58px ${FONT_CAPTION}`;
  ctx.fillText(head, x + 36, INFO_Y + 64);
  ctx.fillStyle = "#fff";
  ctx.font = `800 38px ${FONT_CAPTION}`;
  for (const [i, l] of tailLines.entries()) {
    ctx.fillText(l.words.map((w) => w.text).join(" "), x + 36, INFO_Y + 116 + i * 48);
  }
  ctx.restore();
};

const drawSystem = (ctx: Ctx2D, line: Line, age: number, time: number, bottom: number) => {
  const rows = line.text.split(" / ");
  const isError = /^error/i.test(line.text);
  const color = isError ? "#ff5a6e" : "#7fe9ff";
  const open = easeOutCubic(age / 0.22);
  const bw = 800;
  const full = 84 + rows.length * 58;
  const bh = full * open;
  const x = CX - bw / 2;
  const y = bottom - full;
  ctx.save();
  ctx.fillStyle = isError ? "rgba(48,6,18,0.86)" : "rgba(6,22,52,0.86)";
  ctx.fillRect(x, y, bw, bh);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, bw, bh);
  ctx.fillStyle = color;
  for (const [cx, cy] of [
    [x, y],
    [x + bw, y],
    [x, y + bh],
    [x + bw, y + bh],
  ] as const) {
    ctx.fillRect(cx - 9, cy - 9, 18, 18);
  }
  if (open >= 1) {
    ctx.textAlign = "left";
    ctx.font = `700 30px ${FONT_MONO}`;
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 8);
    ctx.fillText(isError ? "! SYSTEM" : "> SYSTEM", x + 30, y + 46);
    ctx.globalAlpha = 1;
    ctx.font = `700 44px ${FONT_MONO}`;
    const typed = Math.floor((age - 0.22) * 46);
    let used = 0;
    for (const [i, row] of rows.entries()) {
      const visible = row.slice(0, Math.max(0, typed - used));
      used += row.length;
      if (isError && Math.floor(time * 14) % 5 === 0) {
        ctx.fillStyle = "#fff";
      } else {
        ctx.fillStyle = i === 0 ? "#ffffff" : color;
      }
      ctx.fillText(visible, x + 30, y + 106 + i * 58);
    }
  }
  ctx.restore();
};

const fitFont = (ctx: Ctx2D, text: string, size: number, maxW: number) => {
  ctx.font = `400 ${size}px ${FONT_IMPACT}`;
  const w = ctx.measureText(text).width;
  const fitted = w > maxW ? Math.floor((size * maxW) / w) : size;
  ctx.font = `400 ${fitted}px ${FONT_IMPACT}`;
  return fitted;
};

const drawBig = (ctx: Ctx2D, line: Line, age: number, shot: Shot) => {
  const slam = easeOutExpo(age / 0.16);
  const scale = 2.8 - 1.8 * slam;
  const y = shot.subjects.length > 0 ? 1210 : 700;
  ctx.save();
  ctx.translate(W / 2 + noise(age * 40, 3) * 14 * (1 - clamp(age / 0.4)), y);
  ctx.rotate(-0.07);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(age * 14) * clamp((line.end - line.start - age) * 8);
  fitFont(ctx, line.text, 170, 900);
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#12060c";
  ctx.lineWidth = 44;
  ctx.strokeText(line.text, 0, 0);
  ctx.strokeStyle = "#e6213f";
  ctx.lineWidth = 22;
  ctx.strokeText(line.text, 0, 0);
  ctx.fillStyle = YELLOW;
  ctx.fillText(line.text, 0, 0);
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
  fitFont(ctx, line.text, 130, 820);
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#1a0f26";
  ctx.lineWidth = 34;
  ctx.strokeText(line.text, 0, 0);
  ctx.strokeStyle = "#ff4d7d";
  ctx.lineWidth = 14;
  ctx.strokeText(line.text, 0, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(line.text, 0, 0);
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
  const live = shot.lines.filter((l) => localT >= l.start && localT < l.end);
  // speech first: info cards stack on top of whatever it takes up
  let infoBottom = INFO_BOTTOM;
  for (const line of live) {
    if (line.kind === "say" || line.kind === "think") {
      const top = drawSpeech(ctx, episode, line, localT - line.start);
      infoBottom = Math.min(infoBottom, top - 24);
    }
  }
  for (const line of live) {
    const age = localT - line.start;
    if (line.kind === "say" || line.kind === "think") {
      continue;
    }
    if (line.kind === "narr") {
      drawNarration(ctx, line, age);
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

/** The pinned premise and episode badge that never leave the screen. */
export const drawChrome = (ctx: Ctx2D, episode: Episode, time: number) => {
  const inAt = clamp(time / 0.3);
  ctx.save();
  ctx.globalAlpha = inAt;
  const top = SAFE.top;
  ctx.font = `900 32px ${FONT_CAPTION}`;
  const badge = `EP ${episode.episode}`;
  const bw = ctx.measureText(badge).width + 40;
  ctx.fillStyle = "#e6213f";
  roundRect(ctx, SAFE.left, top, bw, 50, 10);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.fillText(badge, SAFE.left + 20, top + 37);
  ctx.font = `800 30px ${FONT_CAPTION}`;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(20,10,30,0.85)";
  ctx.lineWidth = 8;
  let title = episode.title;
  while (title.length > 8 && ctx.measureText(title).width > TEXT_W - bw - 10) {
    title = `${title.slice(0, -2).trimEnd()}…`;
  }
  ctx.strokeText(title, SAFE.left + bw + 16, top + 36);
  ctx.fillText(title, SAFE.left + bw + 16, top + 36);
  if (episode.hookline) {
    ctx.font = `900 46px ${FONT_CAPTION}`;
    const lines = wrapWords(ctx, episode.hookline, TEXT_W);
    ctx.textAlign = "left";
    for (const [i, line] of lines.entries()) {
      const y = top + 112 + i * 56;
      for (const word of line.words) {
        const x = CX - line.width / 2 + word.x;
        ctx.strokeStyle = STROKE;
        ctx.lineWidth = 12;
        ctx.strokeText(word.text, x, y);
        ctx.fillStyle = word.loud ? YELLOW : "#ffffff";
        ctx.fillText(word.text, x, y);
      }
    }
  }
  ctx.restore();
};

export const drawEndCard = (ctx: Ctx2D, episode: Episode, localT: number) => {
  const a = clamp(localT / 0.35);
  ctx.save();
  ctx.fillStyle = `rgba(8,6,14,${0.9 * a})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a;
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = `italic 800 92px ${FONT_SERIF}`;
  ctx.fillText("To be continued", W / 2, 760);
  ctx.fillStyle = "#ff4d7d";
  ctx.fillRect(W / 2 - 150, 800, 300 * easeOutCubic(localT / 0.7), 6);
  if (episode.next) {
    ctx.font = `900 64px ${FONT_CAPTION}`;
    const lines = wrapWords(ctx, episode.next, TEXT_W);
    for (const [i, line] of lines.entries()) {
      ctx.textAlign = "left";
      for (const word of line.words) {
        ctx.fillStyle = word.loud ? YELLOW : "#ffffff";
        ctx.fillText(word.text, W / 2 - line.width / 2 + word.x, 930 + i * 78);
      }
    }
  }
  const pulse = 1 + 0.04 * Math.sin(localT * 7);
  const nextEp = Number(episode.episode);
  const label = Number.isFinite(nextEp) ? `EP ${nextEp + 1}  ▶` : "NEXT  ▶";
  ctx.translate(W / 2, 1180);
  ctx.scale(pulse, pulse);
  ctx.font = `900 54px ${FONT_CAPTION}`;
  const w = ctx.measureText(label).width + 90;
  ctx.fillStyle = "#e6213f";
  roundRect(ctx, -w / 2, -62, w, 96, 48);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.fillText(label, 0, 4);
  ctx.scale(1 / pulse, 1 / pulse);
  if (episode.handle) {
    ctx.font = `800 40px ${FONT_CAPTION}`;
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText(`Follow ${episode.handle} for the next part`, 0, 120);
  }
  ctx.restore();
};
