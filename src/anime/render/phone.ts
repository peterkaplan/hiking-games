import { H, SAFE, W } from "../engine/layout";
import { clamp, easeOutBack, easeOutCubic } from "../engine/util";
import { FONT_CAPTION, wrapWords, type WrappedLine } from "./text";

type Ctx2D = CanvasRenderingContext2D;

/**
 * A text message is shown on the phone it arrives on: the top of a handset
 * held up into the bottom of the frame, the sender's name and picture across
 * the head of the thread, three dots while they type, then each row of the
 * script as its own bubble. A framed card with the words on it read as a
 * caption, not as a text.
 */
const CX = (SAFE.left + W - SAFE.right) / 2;
const PHONE_W = 740;
const BEZEL = 16;
const BODY = "#17131f";
const SCREEN = "#efe9da";
const BUBBLE = "#ffffff";
const KEYS = "#e2dbc9";
const INK = "#1b1220";
const ROSE = "#d8324f";
const GREY = "#8c869c";
const FROM_RE = /^from:\s*/i;
const TIME_RE = /^\d{1,2}:\d{2}( [AP]M)?$/i;
const TEXT_SIZE = 50;
const LINE_H = 60;
const PAD_X = 30;
const PAD_Y = 22;
const HEADER = 124;
const GAP = 18;
/** How long the dots show before a bubble, and how far apart the bubbles land. */
const TYPING = 0.4;
const FIRST = 0.55;
const EVERY = 0.8;

type Bubble = { lines: WrappedLine[]; width: number; height: number };

const bubbleOf = (ctx: Ctx2D, text: string): Bubble => {
  ctx.font = `800 ${TEXT_SIZE}px ${FONT_CAPTION}`;
  const lines = wrapWords(ctx, text, PHONE_W - BEZEL * 2 - 44 - PAD_X * 2 - 14);
  return {
    lines,
    width: Math.max(...lines.map((line) => line.width)) + PAD_X * 2,
    height: lines.length * LINE_H + PAD_Y * 2,
  };
};

/** A window is a thread on a phone when it says who the text is from; a device label or a clock alone is still a card. */
export const isThread = (rows: string[]) => rows.some((row) => FROM_RE.test(row));

/** An incoming bubble: round, with the small tail low on the sender's side. */
const bubbleShape = (ctx: Ctx2D, x: number, y: number, w: number, h: number) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(38, h / 2));
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h - 34);
  ctx.quadraticCurveTo(x - 2, y + h - 6, x - 20, y + h + 2);
  ctx.quadraticCurveTo(x + 10, y + h + 4, x + 30, y + h - 12);
  ctx.closePath();
  ctx.fill();
};

const drawHeader = (ctx: Ctx2D, x: number, top: number, name: string, when: string) => {
  // the speaker slot, then who the thread is with
  ctx.fillStyle = BODY;
  ctx.beginPath();
  ctx.roundRect(CX - 70, top + BEZEL + 8, 140, 18, 9);
  ctx.fill();
  ctx.fillStyle = ROSE;
  ctx.beginPath();
  ctx.arc(x + BEZEL + 70, top + 78, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = `900 40px ${FONT_CAPTION}`;
  ctx.fillText(name.slice(0, 1).toUpperCase(), x + BEZEL + 70, top + 92);
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `900 46px ${FONT_CAPTION}`;
  ctx.fillText(name, x + BEZEL + 122, top + 94);
  ctx.fillStyle = GREY;
  ctx.textAlign = "right";
  ctx.font = `800 34px ${FONT_CAPTION}`;
  ctx.fillText(when, x + PHONE_W - BEZEL - 40, top + 92);
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(27,18,32,0.14)";
  ctx.fillRect(x + BEZEL, top + HEADER - 3, PHONE_W - BEZEL * 2, 3);
};

/** Under the thread: the box a reply is typed in and the top of the keyboard, so the screen is a screen all the way down. */
const drawKeyboard = (ctx: Ctx2D, x: number, y: number) => {
  const inner = PHONE_W - BEZEL * 2;
  ctx.strokeStyle = "rgba(27,18,32,0.3)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x + BEZEL + 34, y, inner - 68, 70, 35);
  ctx.stroke();
  ctx.fillStyle = GREY;
  ctx.font = `800 34px ${FONT_CAPTION}`;
  ctx.textAlign = "left";
  ctx.fillText("Message", x + BEZEL + 66, y + 47);
  ctx.fillStyle = KEYS;
  ctx.fillRect(x + BEZEL, y + 100, inner, H);
  ctx.fillStyle = SCREEN;
  for (let row = 0; row < 4; row += 1) {
    const keys = row === 0 ? 10 : 9;
    const w = (inner - 40) / 10;
    const left = x + BEZEL + 20 + (row === 0 ? 0 : w / 2);
    for (let i = 0; i < keys; i += 1) {
      ctx.beginPath();
      ctx.roundRect(left + i * w + 4, y + 118 + row * 84, w - 8, 70, 10);
      ctx.fill();
    }
  }
};

const drawDots = (ctx: Ctx2D, x: number, y: number, age: number) => {
  ctx.fillStyle = BUBBLE;
  bubbleShape(ctx, x, y, 124, 68);
  for (let i = 0; i < 3; i += 1) {
    const lift = Math.max(0, Math.sin(age * 14 - i * 0.9)) * 7;
    ctx.fillStyle = GREY;
    ctx.beginPath();
    ctx.arc(x + 36 + i * 26, y + 36 - lift, 8, 0, Math.PI * 2);
    ctx.fill();
  }
};

const drawBubble = (ctx: Ctx2D, bubble: Bubble, x: number, y: number, age: number) => {
  // it pops out of the corner the tail hangs from
  const pop = 0.86 + 0.14 * easeOutBack(clamp(age / 0.16));
  ctx.save();
  ctx.translate(x, y + bubble.height);
  ctx.scale(pop, pop);
  ctx.translate(-x, -(y + bubble.height));
  ctx.fillStyle = BUBBLE;
  bubbleShape(ctx, x, y, bubble.width, bubble.height);
  ctx.font = `800 ${TEXT_SIZE}px ${FONT_CAPTION}`;
  ctx.textAlign = "left";
  for (const [i, line] of bubble.lines.entries()) {
    for (const word of line.words) {
      // a word the script shouts is the word the eye should land on
      ctx.fillStyle = word.loud ? ROSE : INK;
      ctx.fillText(word.text, x + PAD_X + word.x, y + PAD_Y + i * LINE_H + TEXT_SIZE - 4);
    }
  }
  ctx.restore();
};

/** The handset never comes higher than this: in a close-up the eyes stay clear above it. */
const TOP_MIN = 1010;

/** The rows of a `SYSTEM:` message window, as a thread on a phone whose last bubble ends at `bottom`. */
export const drawPhone = (ctx: Ctx2D, rows: string[], age: number, bottom: number) => {
  const from = rows.find((row) => FROM_RE.test(row));
  const when = rows.find((row) => TIME_RE.test(row.trim()));
  const name = from ? from.replace(FROM_RE, "").trim() : "Unknown number";
  const bubbles = rows.filter((row) => row !== from && row !== when).map((row) => bubbleOf(ctx, row));
  let content = 0;
  for (const bubble of bubbles) {
    content += bubble.height + GAP;
  }
  // a long thread does not grow up over the face: the screen is so tall, and older texts scroll up off it
  const room = Math.max(LINE_H * 2 + PAD_Y * 2 + GAP, bottom - 16 - TOP_MIN - HEADER - 26);
  const shown = Math.min(content, room);
  const top = bottom - shown - HEADER - 26 - 16;
  const x = CX - PHONE_W / 2;
  // no bounce: an overshoot would throw the handset up over the face behind it
  const rise = easeOutCubic(age / 0.3);
  ctx.save();
  // the handset comes up from under the frame, held a little off square
  ctx.translate(CX, H);
  ctx.rotate(-0.028);
  ctx.translate(-CX, -H + (1 - rise) * (H - top + 80));
  ctx.fillStyle = "rgba(20,10,30,0.3)";
  ctx.beginPath();
  ctx.roundRect(x + 14, top + 18, PHONE_W, H - top + 200, 70);
  ctx.fill();
  ctx.fillStyle = BODY;
  ctx.beginPath();
  ctx.roundRect(x, top, PHONE_W, H - top + 200, 70);
  ctx.fill();
  ctx.fillStyle = SCREEN;
  ctx.beginPath();
  ctx.roundRect(x + BEZEL, top + BEZEL, PHONE_W - BEZEL * 2, H - top + 200, 56);
  ctx.fill();
  drawHeader(ctx, x, top, name, when ? when.trim() : "now");
  const left = x + BEZEL + 44;
  const first = top + HEADER + 26;
  // how far the thread has scrolled: each text that lands pushes the ones that no longer fit up under the header
  let scroll = 0;
  let filled = 0;
  for (const [i, bubble] of bubbles.entries()) {
    filled += bubble.height + GAP;
    const lands = FIRST + i * EVERY;
    if (age >= lands - TYPING && filled > room) {
      scroll = Math.max(scroll, (filled - room) * easeOutCubic((age - lands + TYPING) / 0.25));
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + BEZEL, top + HEADER, PHONE_W - BEZEL * 2, shown + 26 + 10);
  ctx.clip();
  let y = first - scroll;
  for (const [i, bubble] of bubbles.entries()) {
    const lands = FIRST + i * EVERY;
    if (age >= lands) {
      drawBubble(ctx, bubble, left, y, age - lands);
    } else {
      if (age >= lands - TYPING) {
        drawDots(ctx, left, y, age);
      }
      break;
    }
    y += bubble.height + GAP;
  }
  ctx.restore();
  drawKeyboard(ctx, x, bottom + 34);
  ctx.restore();
};
