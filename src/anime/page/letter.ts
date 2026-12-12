import { hash, rng, TAU } from "../engine/util";
import { screenPitch, toneSheet } from "../render/style";
import { FONT_CAPTION, FONT_COMIC, FONT_IMPACT } from "../render/text";
import { type Box, exitPoint, inside, PAGE_H, PAGE_W, type Pt } from "./geometry";
import type { LetterKind, LetterSpec, PanelSpec, Side } from "./types";

/**
 * Lettering: balloons, boxes and sound words, placed on the page over the
 * finished panels. Everything here is in page pixels.
 *
 * Placement is a search: for each letter in reading order, every spot in its
 * panel is scored for how near it is to whoever is speaking, how high it
 * sits, how much of a figure it covers and how long its tail would be, and
 * spots that cover a face, another letter, or break reading order are not
 * taken at all. A writer can name the spot instead (`@tr`, `@0.3,0.1`).
 *
 * Reading order wins over nearness: in a two-shot where the figure on the
 * right speaks first, its balloon goes top left with its tail crossing over,
 * as a letterer does (`(stay)` on a line keeps it by its speaker). A sound
 * word marked `(over)` is lettered over the panel's balloon, half burying it.
 * A phone or a window is never left out: it is held up where the phone or the
 * paper is, then shrunk, then moved, then put on a sub-panel of its own; if it
 * still has no room the page fails with the panel's number. On a spread no
 * letter crosses the gutter.
 */

type Ctx2D = CanvasRenderingContext2D;

/** A face, or a hand or a held thing kept clear as a face is; `tag` says whose, so a phone window may cover its own phone. */
export type Face = { x: number; y: number; r: number; tag?: string };

/** Something held that a window can be drawn on: a phone, a paper, a letter. */
export type Held = { kind: string; x: number; y: number; r: number; who: string };
export type Speaker = { id: string; face: Face; mouth: Pt; facing: number };

/** One panel as the letterer sees it. */
export type PanelLetters = {
  index: number;
  poly: Pt[];
  box: Box;
  /** where lettering may go at all: the panel, kept clear of the trim where it bleeds */
  safe: Box;
  speakers: Speaker[];
  bodies: { x0: number; y0: number; x1: number; y1: number }[];
  letters: LetterSpec[];
  /** where the action is: a sound word goes near it */
  action: Pt;
  /** for speech from outside the panel: which side each absent speaker was last seen on */
  lastSeen: Record<string, Side>;
  /** a small panel set into a bigger one: no letter of another panel may cover it */
  inset: boolean;
  /** a borderless panel, a figure floating on the paper: its narration sits beside the figure's face, not in a corner */
  floating?: boolean;
  /** hands and the things they hold: kept clear of words as faces are */
  keep?: Face[];
  /** what the figures hold that a phone thread or a window can be shown on */
  held?: Held[];
  /** the width of the sheet: a page, or two for a spread */
  sheetW: number;
  /** a spread's gutter, in page pixels: no letter may cross it */
  gutter?: { x0: number; x1: number };
};

type Ellipse = { kind: "ellipse"; cx: number; cy: number; a: number; b: number };
type Rect = { kind: "rect"; x: number; y: number; w: number; h: number };
type Shape = Ellipse | Rect;

/** A row of set text; a status window's `(light)` row is a row of light with no letters (`light`). */
type TextLine = { text: string; w: number; x: number; y: number; light?: boolean };

export type Placed = {
  kind: LetterKind;
  panel: number;
  shape: Shape;
  /** the outline actually drawn, bigger than `shape` for clouds and bursts */
  outline: Shape;
  lines: TextLine[];
  font: string;
  size: number;
  /** a tail's tip, or for a thought the head its bubbles lead to */
  tip?: Pt;
  /** the tail runs to the panel edge: drawn clipped to the panel */
  offPanel?: Pt[];
  /** a sound word: one entry per letter */
  glyphs?: { ch: string; x: number; y: number; rot: number; scale: number }[];
  /** a phone thread rather than a window */
  phone?: boolean;
  /** a window put on a sub-panel of its own, framed over the art */
  sub?: Box;
  /** a sound word lettered over a balloon */
  over?: boolean;
  /** a phone thread lying on the ground: turned a little, a shadow under it, buzzing */
  ground?: boolean;
  /** a printed sheet filling the panel (`SYSTEM (sheet):`) */
  sheet?: Sheet;
  /** a game's status window (`SYSTEM (status):`): the height of its title bar and the title in it */
  status?: { bar: number; title: string };
  seed: string;
};

type SheetRow = { text: string; x: number; y: number; font: string; color: string };

/** A printed page over a panel: the dark round it, the paper, its band and title, a photo cut through to the picture, its rows, the thumbs that hold it. */
type Sheet = { frame: Pt[]; paper: Rect; band: Rect; title: SheetRow; photo?: Rect; rows: SheetRow[]; thumbs: Pt[]; thumbR: number };

/** Type sizes in page pixels: a speech line's capitals are about 1/45 of the page's width, readable on a phone held upright. */
const SIZE: Record<LetterKind, number> = {
  speech: 38,
  thought: 36,
  free: 40,
  shout: 42,
  whisper: 34,
  narr: 32,
  tag: 28,
  system: 29,
  sfx: 0,
  big: 0,
};

/**
 * Roughly how much of a panel, in square page pixels, its lettering will
 * cover: an oval wants about 1.2 times the square of its type size per
 * letter, a box about 0.75. Sound words go over the art and are not counted.
 */
export const textArea = (spec: PanelSpec) => {
  let area = 0;
  let largest = 0;
  for (const letter of spec.letters) {
    const size = SIZE[letter.kind] * letter.scale;
    const chars = letter.line.text.length;
    const box = letter.kind === "narr" || letter.kind === "tag" || letter.kind === "system" || letter.kind === "free";
    // a burst's points and a cloud's bumps stand out past the oval
    const grow = letter.kind === "shout" ? 1.6 : letter.kind === "thought" ? 1.25 : 1;
    const one = chars * size * size * (box ? 0.75 : 1.2 * grow);
    area += one;
    largest = Math.max(largest, one);
  }
  return { area, largest };
};

const fontFor = (kind: LetterKind, size: number) => {
  if (kind === "narr" || kind === "whisper") {
    return `italic 700 ${size}px ${FONT_COMIC}`;
  }
  if (kind === "sfx" || kind === "big") {
    return `400 ${size}px ${FONT_IMPACT}`;
  }
  if (kind === "free") {
    // a heavy rounded face, unlike the balloons' hand and the boxes' italic
    return `900 ${size}px ${FONT_CAPTION}`;
  }
  return `700 ${size}px ${FONT_COMIC}`;
};

const WORDS_RE = /\s+/;
const ROWS_RE = /\s*\/\s*/;
/** A status window's row written exactly `(light)`: a row of white light, no letters. */
const LIGHT_ROW = "(light)";
/** How much taller than a row of words a row of light stands, so its glow has room. */
const LIGHT_LEAD = 1.5;
const FROM_RE = /^from:\s*/i;

const upper = (text: string) => text.toUpperCase().replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------- shapes

const samples = (shape: Shape, n = 20): Pt[] => {
  const out: Pt[] = [];
  if (shape.kind === "ellipse") {
    for (let i = 0; i < n; i += 1) {
      const t = (i / n) * TAU;
      out.push({ x: shape.cx + Math.cos(t) * shape.a, y: shape.cy + Math.sin(t) * shape.b });
    }
    out.push({ x: shape.cx, y: shape.cy });
    return out;
  }
  const { x, y, w, h } = shape;
  const per = Math.max(2, Math.round(n / 4));
  for (let i = 0; i <= per; i += 1) {
    const k = i / per;
    out.push({ x: x + w * k, y }, { x: x + w * k, y: y + h }, { x, y: y + h * k }, { x: x + w, y: y + h * k });
  }
  out.push({ x: x + w / 2, y: y + h / 2 });
  return out;
};

const contains = (shape: Shape, p: Pt, grow = 0) => {
  if (shape.kind === "ellipse") {
    const dx = (p.x - shape.cx) / (shape.a + grow);
    const dy = (p.y - shape.cy) / (shape.b + grow);
    return dx * dx + dy * dy < 1;
  }
  return p.x > shape.x - grow && p.x < shape.x + shape.w + grow && p.y > shape.y - grow && p.y < shape.y + shape.h + grow;
};

const overlaps = (a: Shape, b: Shape, gap: number) => samples(a).some((p) => contains(b, p, gap)) || samples(b).some((p) => contains(a, p, gap));

const boundsOf = (shape: Shape): Box =>
  shape.kind === "ellipse" ? { x: shape.cx - shape.a, y: shape.cy - shape.b, w: shape.a * 2, h: shape.b * 2 } : { x: shape.x, y: shape.y, w: shape.w, h: shape.h };

const centreOf = (shape: Shape): Pt => (shape.kind === "ellipse" ? { x: shape.cx, y: shape.cy } : { x: shape.x + shape.w / 2, y: shape.y + shape.h / 2 });

/** Does the segment pass within `r` of the point? */
const passesNear = (a: Pt, b: Pt, c: Pt, r: number) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2));
  return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y) < r;
};

// ---------------------------------------------------------------- text

type Shaped = { a: number; b: number; lines: { text: string; w: number }[]; lh: number };

/** Fill lines of the given widths with words, greedily. Null if the words do not fit. */
const fill = (words: string[], widths: number[], wordW: number[], space: number) => {
  const lines: { text: string; w: number }[] = [];
  let i = 0;
  for (const avail of widths) {
    let text = "";
    let w = 0;
    while (i < words.length) {
      const ww = wordW[i] ?? 0;
      const next = text ? w + space + ww : ww;
      if (next > avail && text) {
        break;
      }
      if (next > avail && !text) {
        return null;
      }
      text = text ? `${text} ${words[i]}` : (words[i] ?? "");
      w = next;
      i += 1;
    }
    lines.push({ text, w });
  }
  return i >= words.length && lines.every((l) => l.text) ? lines : null;
};

/**
 * Set the words in an oval as a letterer does: short lines at the top and
 * bottom, long ones through the middle, in the smallest oval of a pleasing
 * shape that holds them.
 */
const shapeOval = (ctx: Ctx2D, text: string, size: number, font: string, maxA: number, maxB: number): Shaped | null => {
  ctx.font = font;
  const words = upper(text).split(WORDS_RE).filter(Boolean);
  const wordW = words.map((w) => ctx.measureText(w).width);
  const space = ctx.measureText(" ").width;
  const lh = size * 1.06;
  const padX = size * 0.62;
  const padY = size * 0.5;
  const glyph = size * 0.38;
  let best: (Shaped & { score: number }) | null = null;
  for (const q of [1.05, 1.25, 1.45, 1.7, 2, 2.4, 2.9]) {
    let found: Shaped | null = null;
    for (let b = size * 0.9; b <= maxB && !found; b += 3) {
      const a = q * b;
      if (a > maxA) {
        break;
      }
      const ia = a - padX;
      const ib = b - padY;
      const most = Math.max(1, Math.floor((2 * ib) / lh));
      for (let n = 1; n <= most && !found; n += 1) {
        const widths: number[] = [];
        for (let i = 0; i < n; i += 1) {
          const mid = -((n - 1) * lh) / 2 + i * lh;
          const reach = Math.abs(mid) + glyph;
          widths.push(reach >= ib ? 0 : 2 * ia * Math.sqrt(1 - (reach / ib) ** 2));
        }
        const lines = fill(words, widths, wordW, space);
        if (lines) {
          found = { a, b, lines, lh };
        }
      }
    }
    if (found) {
      // the smallest oval wins, but a nearly round or very long one has to be clearly smaller to
      const score = found.a * found.b * (1 + 0.12 * Math.abs(Math.log(q / 1.5)));
      if (!best || score < best.score) {
        best = { ...found, score };
      }
    }
  }
  return best;
};

/** Words set flush left in a box no wider than `maxW`. */
const shapeBox = (ctx: Ctx2D, text: string, size: number, font: string, maxW: number) => {
  ctx.font = font;
  const words = upper(text).split(WORDS_RE).filter(Boolean);
  const space = ctx.measureText(" ").width;
  const lines: { text: string; w: number }[] = [];
  let cur = "";
  let w = 0;
  for (const word of words) {
    const ww = ctx.measureText(word).width;
    const next = cur ? w + space + ww : ww;
    if (next > maxW && cur) {
      lines.push({ text: cur, w });
      cur = word;
      w = ww;
    } else {
      cur = cur ? `${cur} ${word}` : word;
      w = next;
    }
  }
  if (cur) {
    lines.push({ text: cur, w });
  }
  return { lines, lh: size * 1.12, width: Math.max(0, ...lines.map((l) => l.w)) };
};

// ---------------------------------------------------------------- placement

type Obstacles = { faces: Face[]; placed: Placed[]; panels: PanelLetters[] };

/** How much of a shape lies over other panels, and whether one of them is an inset (which nothing may cover). */
const intrusion = (shape: Shape, panel: PanelLetters, panels: PanelLetters[]) => {
  const pts = samples(shape, 24);
  let n = 0;
  let inset = false;
  for (const q of pts) {
    for (const o of panels) {
      if (o.index !== panel.index && inside(o.poly, q, 0)) {
        n += 1;
        inset ||= o.inset;
        break;
      }
    }
  }
  return { share: n / pts.length, inset };
};

const SAFE_TRIM = 30;

/** The panel's lettering area: inside the frame, and clear of the paper's edge where the panel bleeds. */
export const safeBoxOf = (box: Box, sheetW = PAGE_W): Box => {
  const x0 = Math.max(box.x, SAFE_TRIM);
  const y0 = Math.max(box.y, SAFE_TRIM);
  const x1 = Math.min(box.x + box.w, sheetW - SAFE_TRIM);
  const y1 = Math.min(box.y + box.h, PAGE_H - SAFE_TRIM);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

const inBox = (b: Box, p: Pt, margin: number) => p.x > b.x + margin && p.x < b.x + b.w - margin && p.y > b.y + margin && p.y < b.y + b.h - margin;

/** Does a box reach into a spread's gutter? */
const inGutter = (panel: PanelLetters, b: Box) => panel.gutter !== undefined && b.x + b.w > panel.gutter.x0 && b.x < panel.gutter.x1;

/** How much of a shape is outside the panel: 0 when inside, up to 1. */
const outside = (panel: PanelLetters, shape: Shape, margin: number) => {
  const pts = samples(shape, 24);
  let out = 0;
  const g = panel.gutter;
  for (const p of pts) {
    if (!(inside(panel.poly, p, margin) && inBox(panel.safe, p, margin * 0.5)) || (g && p.x > g.x0 && p.x < g.x1)) {
      out += 1;
    }
  }
  return out / pts.length;
};

/** On the paper, clear of the trim, and on a spread clear of the gutter. */
const onPage = (shape: Shape, panel: PanelLetters) => {
  const b = boundsOf(shape);
  return b.x > SAFE_TRIM && b.y > SAFE_TRIM && b.x + b.w < panel.sheetW - SAFE_TRIM && b.y + b.h < PAGE_H - SAFE_TRIM && !inGutter(panel, b);
};

/** Does `shape` come after `prev` in reading order: to its right at about the same height, or below it? */
const readsAfter = (shape: Shape, prev: Shape) => {
  const a = boundsOf(shape);
  const p = boundsOf(prev);
  const right = a.x + a.w / 2 > p.x + p.w / 2 + Math.min(p.w, a.w) * 0.25 && a.y > p.y - Math.max(24, p.h * 0.3);
  const below = a.y > p.y + p.h * 0.5;
  return right || below;
};

/** The tail of a balloon: from its edge toward the mouth, stopping clear of the face. A crossing tail may run long. */
const tailTip = (shape: Ellipse, speaker: Speaker, longest = 0) => {
  const c = { x: shape.cx, y: shape.cy };
  const dx = speaker.mouth.x - c.x;
  const dy = speaker.mouth.y - c.y;
  const len = Math.hypot(dx, dy) || 1;
  const dir = { x: dx / len, y: dy / len };
  const t = Math.atan2(dir.y / shape.b, dir.x / shape.a);
  const edge = { x: c.x + Math.cos(t) * shape.a, y: c.y + Math.sin(t) * shape.b };
  // where the line toward the mouth meets the face, a little short of it
  const f = speaker.face;
  const fr = f.r + 8;
  const ox = edge.x - f.x;
  const oy = edge.y - f.y;
  const bq = ox * dir.x + oy * dir.y;
  const cq = ox * ox + oy * oy - fr * fr;
  const disc = bq * bq - cq;
  let reach = Math.hypot(speaker.mouth.x - edge.x, speaker.mouth.y - edge.y);
  if (disc > 0) {
    const hit = -bq - Math.sqrt(disc);
    if (hit > 0) {
      reach = hit;
    } else if (cq < 0) {
      reach = 0;
    }
  }
  const max = Math.max(80, shape.b * 1.3, longest);
  const length = Math.max(22, Math.min(reach, max));
  return { edge, tip: { x: edge.x + dir.x * length, y: edge.y + dir.y * length }, length, wanted: reach };
};

type Plan = { shape: Shape; outline: Shape; lines: TextLine[]; font: string; size: number };

const ovalPlan = (ctx: Ctx2D, kind: LetterKind, text: string, size: number, room: Box): Plan | null => {
  const font = fontFor(kind, size);
  const shaped = shapeOval(ctx, text, size, font, room.w * 0.46, room.h * 0.46);
  if (!shaped) {
    return null;
  }
  const lines = shaped.lines.map((l, i) => ({ ...l, x: -l.w / 2, y: -((shaped.lines.length - 1) * shaped.lh) / 2 + i * shaped.lh }));
  const shape: Ellipse = { kind: "ellipse", cx: 0, cy: 0, a: shaped.a, b: shaped.b };
  // a cloud's bumps and a burst's points stand out past the oval that holds the words
  const grow = kind === "shout" ? 1.3 : kind === "thought" ? 1.12 : 1;
  const outline: Ellipse = { ...shape, a: shaped.a * grow, b: shaped.b * grow };
  return { shape, outline, lines, font, size };
};

const at = (shape: Shape, x: number, y: number): Shape =>
  shape.kind === "ellipse" ? { ...shape, cx: x, cy: y } : { ...shape, x: x - shape.w / 2, y: y - shape.h / 2 };

const speakerOf = (panel: PanelLetters, spec: LetterSpec) => panel.speakers.find((s) => s.id === spec.line.speakerId);

/** Which side of the panel an absent speaker is talking from. */
const offSide = (panel: PanelLetters, spec: LetterSpec): Side => {
  if (spec.off && spec.off !== "auto") {
    return spec.off;
  }
  return panel.lastSeen[spec.line.speakerId ?? ""] ?? "r";
};

/** Candidate centres over the panel, with some across its top and side edges so a balloon can sit over a gutter. */
const candidates = (panel: PanelLetters, w: number, h: number): { p: Pt; straddle: boolean }[] => {
  const out: { p: Pt; straddle: boolean }[] = [];
  const { safe } = panel;
  const step = Math.max(10, Math.min(safe.w, safe.h) / 22);
  for (let y = safe.y + h / 2; y <= safe.y + safe.h - h / 2; y += step) {
    for (let x = safe.x + w / 2; x <= safe.x + safe.w - w / 2; x += step) {
      out.push({ p: { x, y }, straddle: false });
    }
  }
  // across the top edge and the outer sides: up to a third of the balloon past the frame
  for (let x = safe.x + w / 2; x <= safe.x + safe.w - w / 2; x += step) {
    out.push({ p: { x, y: safe.y + h * 0.2 }, straddle: true });
  }
  for (let y = safe.y + h / 2; y <= safe.y + safe.h * 0.6; y += step) {
    out.push({ p: { x: safe.x + w * 0.22, y }, straddle: true }, { p: { x: safe.x + safe.w - w * 0.22, y }, straddle: true });
  }
  return out;
};

type Scored = { shape: Shape; outline: Shape; cost: number; tip?: Pt; offPanel?: Pt[] };

/**
 * Find the best spot for a balloon (speech, thought, shout, whisper, off-panel
 * speech, or a window without a tail). A balloon given a `slot` (a place in
 * the panel's reading order, when a speaker on the right talks first) is drawn
 * toward that slot rather than toward its speaker, and its tail may run long.
 */
const placeOval = (
  panel: PanelLetters,
  spec: LetterSpec,
  plan: Plan,
  obstacles: Obstacles,
  prev: Shape | null,
  first: boolean,
  relax: number,
  slot: Pt | null = null
): Scored | null => {
  const speaker = speakerOf(panel, spec);
  const off = spec.off !== undefined || (!speaker && spec.line.speakerId !== null && (spec.kind === "speech" || spec.kind === "shout" || spec.kind === "whisper"));
  const side = off ? offSide(panel, spec) : null;
  const ob = boundsOf(plan.outline);
  const diag = Math.hypot(panel.box.w, panel.box.h);
  const tailed = spec.kind !== "system";
  let best: Scored | null = null;
  const tries = spec.at
    ? [{ p: { x: panel.box.x + panel.box.w * spec.at.x, y: panel.box.y + panel.box.h * spec.at.y }, straddle: true }]
    : candidates(panel, ob.w, ob.h);
  for (const { p, straddle } of tries) {
    const shape = at(plan.shape, p.x, p.y);
    const outline = at(plan.outline, p.x, p.y);
    if (!onPage(outline, panel)) {
      continue;
    }
    const out = outside(panel, outline, 8);
    if (!spec.at && out > (straddle ? 0.36 + relax * 0.1 : relax * 0.05)) {
      continue;
    }
    // never over a face, of this panel or the next
    if (!spec.at && obstacles.faces.some((f) => contains(outline, f, f.r + 4 - relax * 6))) {
      continue;
    }
    if (obstacles.placed.some((o) => overlaps(outline, o.outline, 7))) {
      continue;
    }
    if (prev && !spec.at && !readsAfter(outline, prev)) {
      continue;
    }
    const over = spec.at ? { share: 0, inset: false } : intrusion(outline, panel, obstacles.panels);
    if (over.inset || over.share > (straddle ? 0.22 : 0)) {
      continue;
    }
    let cost = over.share * 4;
    const b = boundsOf(outline);
    let tip: Pt | undefined;
    let offPanel: Pt[] | undefined;
    if (speaker && tailed && shape.kind === "ellipse") {
      const tail = tailTip(shape, speaker, slot ? diag * 0.55 : 0);
      tip = tail.tip;
      // the tail reaches most of the way to the face
      cost += (Math.max(0, tail.wanted - tail.length) / diag) * 9;
      cost += (tail.length / diag) * 1.5;
      // a tail aimed across someone else's face says the wrong person is talking
      const crosses = panel.speakers.some((o) => o.id !== speaker.id && passesNear(tail.edge, speaker.mouth, o.face, o.face.r * 1.15));
      if (crosses && relax < 2) {
        continue;
      }
      if (crosses) {
        cost += 8;
      }
      if (slot) {
        // reading order first: the balloon goes to its place across the top, the tail crossing over to its speaker
        cost += (Math.hypot(p.x - slot.x, p.y - slot.y) / diag) * 3.4;
      } else {
        // up and to the side the speaker faces, where the open frame is
        const lean = speaker.facing || (speaker.face.x < panel.box.x + panel.box.w / 2 ? 1 : -1);
        const ideal = { x: speaker.face.x + lean * speaker.face.r * 0.9, y: speaker.face.y - speaker.face.r * 1.4 - b.h * 0.45 };
        cost += (Math.hypot(p.x - ideal.x, p.y - ideal.y) / diag) * 2.4;
      }
    } else if (side) {
      // against the edge the voice comes from
      const edgeGap = { l: b.x - panel.safe.x, r: panel.safe.x + panel.safe.w - (b.x + b.w), t: b.y - panel.safe.y, b: panel.safe.y + panel.safe.h - (b.y + b.h) }[side];
      cost += (Math.max(0, edgeGap) / diag) * 6;
      const dir = { l: { x: -1, y: 0 }, r: { x: 1, y: 0 }, t: { x: 0, y: -1 }, b: { x: 0, y: 1 } }[side];
      const from = { x: p.x + dir.x * (shape.kind === "ellipse" ? shape.a : 0), y: p.y + dir.y * (shape.kind === "ellipse" ? shape.b : 0) };
      const end = exitPoint(panel.poly, { x: p.x, y: p.y }, dir);
      if (Math.hypot(end.x - from.x, end.y - from.y) < 10 || !inside(panel.poly, from, -2)) {
        continue;
      }
      tip = end;
      offPanel = panel.poly;
    }
    // high in the panel, and the first one toward its left
    cost += ((b.y - panel.box.y) / panel.box.h) * 1.1;
    if (first) {
      cost += ((b.x - panel.box.x) / panel.box.w) * 0.5;
    }
    // over a body is allowed, but a clear patch of set is better
    let covered = 0;
    const pts = samples(outline, 16);
    for (const q of pts) {
      if (panel.bodies.some((bd) => q.x > bd.x0 && q.x < bd.x1 && q.y > bd.y0 && q.y < bd.y1)) {
        covered += 1;
      }
    }
    cost += (covered / pts.length) * 1.3;
    if (straddle) {
      cost += 0.5 + out * 2;
    }
    if (tip) {
      for (const o of obstacles.placed) {
        if (o.outline.kind === "ellipse" && passesNear(centreOf(shape), tip, { x: o.outline.cx, y: o.outline.cy }, Math.min(o.outline.a, o.outline.b))) {
          cost += 3;
        }
      }
    }
    if (!best || cost < best.cost) {
      best = { shape, outline, cost, ...(tip ? { tip } : {}), ...(offPanel ? { offPanel } : {}) };
    }
  }
  return best;
};

/** A box flush in a corner of the panel: narration goes top left first, later boxes bottom right. */
const placeCorner = (panel: PanelLetters, rect: Rect, order: string[], obstacles: Obstacles, spec: LetterSpec): Rect | null => {
  const { safe } = panel;
  if (spec.at) {
    return { ...rect, x: panel.box.x + panel.box.w * spec.at.x - rect.w / 2, y: panel.box.y + panel.box.h * spec.at.y - rect.h / 2 };
  }
  let best: Rect | null = null;
  let bestCost = Number.POSITIVE_INFINITY;
  for (const [rank, corner] of order.entries()) {
    for (let step = 0; step < 40; step += 1) {
      // slide in from the corner until the box is inside a slanted frame
      const inset = step * 3;
      const x = corner.endsWith("l") ? safe.x + inset : safe.x + safe.w - rect.w - inset;
      const y = corner.startsWith("t") ? safe.y + inset * 0.5 : safe.y + safe.h - rect.h - inset * 0.5;
      const r: Rect = { ...rect, x, y };
      const corners = [
        { x, y },
        { x: x + r.w, y },
        { x: x + r.w, y: y + r.h },
        { x, y: y + r.h },
      ];
      if (!corners.every((c) => inside(panel.poly, c, -1.5)) || inGutter(panel, r)) {
        continue;
      }
      if (obstacles.faces.some((f) => contains(r, f, f.r * 0.9))) {
        break;
      }
      if (obstacles.placed.some((o) => overlaps(r, o.outline, 6)) || intrusion(r, panel, obstacles.panels).share > 0) {
        break;
      }
      // the corners are tried in the writer's order, but a box that would cover a figure gives way to one that covers less
      const cost = rank * 0.12 + coverOf(r, panel.bodies) + step * 0.004;
      if (cost < bestCost) {
        bestCost = cost;
        best = r;
      }
      break;
    }
  }
  return best;
};

/** How much of a box lies over the figures, as a share of the box. */
const coverOf = (r: Rect, bodies: PanelLetters["bodies"]) => {
  let area = 0;
  for (const b of bodies) {
    const w = Math.min(r.x + r.w, b.x1) - Math.max(r.x, b.x0);
    const h = Math.min(r.y + r.h, b.y1) - Math.max(r.y, b.y0);
    if (w > 0 && h > 0) {
      area += w * h;
    }
  }
  return Math.min(1, area / (r.w * r.h));
};

/** A box anywhere open, nearest a point: a name card goes by whoever it names. `overBody` is how far a box over a figure is worth going round, as a share of the panel's diagonal. */
const placeNear = (panel: PanelLetters, rect: Rect, want: Pt, obstacles: Obstacles, overBody = 0.45): Rect | null => {
  let best: Rect | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  const { safe } = panel;
  const step = 8;
  for (let y = safe.y + 6; y <= safe.y + safe.h - rect.h - 6; y += step) {
    for (let x = safe.x + 6; x <= safe.x + safe.w - rect.w - 6; x += step) {
      const r: Rect = { ...rect, x, y };
      if (outside(panel, r, 4) > 0) {
        continue;
      }
      if (obstacles.faces.some((f) => contains(r, f, f.r + 4))) {
        continue;
      }
      if (obstacles.placed.some((o) => overlaps(r, o.outline, 6)) || intrusion(r, panel, obstacles.panels).share > 0) {
        continue;
      }
      // nearest the wanted spot, but a box over a figure is worth a long way round
      const d = Math.hypot(x + rect.w / 2 - want.x, y + rect.h / 2 - want.y) + coverOf(r, panel.bodies) * Math.hypot(safe.w, safe.h) * overBody;
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
  }
  return best;
};

/** How much of a box another covers, as a share of the first. */
const coverShare = (b: Box, by: Box) => {
  const w = Math.min(b.x + b.w, by.x + by.w) - Math.max(b.x, by.x);
  const h = Math.min(b.y + b.h, by.y + by.h) - Math.max(b.y, by.y);
  return w > 0 && h > 0 ? (w * h) / Math.max(1, b.w * b.h) : 0;
};

/** The box round a balloon's lines of words. */
const wordsOf = (item: Placed): Box => {
  const x0 = Math.min(...item.lines.map((l) => l.x));
  const x1 = Math.max(...item.lines.map((l) => l.x + l.w));
  const y0 = Math.min(...item.lines.map((l) => l.y)) - item.size * 0.55;
  const y1 = Math.max(...item.lines.map((l) => l.y)) + item.size * 0.55;
  return item.lines.length > 0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : boundsOf(item.outline);
};

/** The balloon a sound word marked `over` buries: the one lettered just before it in the panel, or the panel's last. */
const buriedBy = (panel: PanelLetters, spec: LetterSpec, placed: Placed[]) => {
  const mine = placed.filter((p) => p.panel === panel.index && p.shape.kind === "ellipse");
  const before = mine.filter((p) => Number(p.seed) < spec.src);
  return before.at(-1) ?? mine.at(-1) ?? null;
};

/**
 * A sound word: big hand-set letters, each turned and sized a little
 * differently, near the action and free to break the frame. One marked
 * `over` is lettered across the panel's balloon so it buries about half of it.
 */
const placeSfx = (ctx: Ctx2D, panel: PanelLetters, spec: LetterSpec, obstacles: Obstacles, warn: (m: string) => void): Placed | null => {
  const buried = spec.over ? buriedBy(panel, spec, obstacles.placed) : null;
  if (spec.over && !buried) {
    warn(`Panel ${panel.index + 1}: "${spec.line.text}" is marked (over) but the panel has no balloon for it to cover; it was lettered beside.`);
  }
  // what is buried is the balloon's words, not its white
  const buriedBox = buried ? wordsOf(buried) : null;
  const text = upper(spec.line.text);
  const room = Math.sqrt(panel.box.w * panel.box.h);
  // `small` is a quiet sound, well under the panel's size; `big` and `huge` fill it
  const scale = spec.scale < 1 ? spec.scale * 0.6 : spec.scale;
  let size = Math.max(56, Math.min(165, room * (spec.kind === "big" ? 0.24 : 0.17))) * scale;
  const r = rng(`sfx:${spec.src}`);
  ctx.font = fontFor("sfx", 100);
  const unit = ctx.measureText(text).width / 100;
  // a long word is set smaller so it still spans about the panel
  size = Math.min(size, (panel.box.w * 1.05) / Math.max(1, unit * 1.08));
  const tilt = spec.kind === "big" ? 0 : (r() - 0.5) * 0.5;
  const glyphs: NonNullable<Placed["glyphs"]> = [];
  ctx.font = fontFor("sfx", size);
  let x = 0;
  const chars = [...text];
  for (const [i, ch] of chars.entries()) {
    const grow = spec.kind === "big" ? 1 : 0.92 + (i / Math.max(1, chars.length - 1)) * 0.22 + (r() - 0.5) * 0.1;
    const w = ctx.measureText(ch).width * grow * 0.94;
    glyphs.push({ ch, x: x + w / 2, y: spec.kind === "big" ? 0 : (r() - 0.5) * size * 0.16, rot: spec.kind === "big" ? 0 : (r() - 0.5) * 0.26, scale: grow });
    x += w;
  }
  const width = x;
  const height = size * 1.05;
  for (const g of glyphs) {
    g.x -= width / 2;
  }
  // the footprint, turned with the word
  const fw = Math.abs(Math.cos(tilt)) * width + Math.abs(Math.sin(tilt)) * height;
  const fh = Math.abs(Math.sin(tilt)) * width + Math.abs(Math.cos(tilt)) * height;
  const foot: Rect = { kind: "rect", x: 0, y: 0, w: fw, h: fh };
  let best: { p: Pt; cost: number } | null = null;
  const tries: Pt[] = [];
  if (spec.at) {
    tries.push({ x: panel.box.x + panel.box.w * spec.at.x, y: panel.box.y + panel.box.h * spec.at.y });
  } else {
    const { safe } = panel;
    const step = Math.max(10, Math.min(safe.w, safe.h) / 18);
    // the word may run a fifth of itself past the frame
    for (let y = safe.y + fh * 0.3; y <= safe.y + safe.h - fh * 0.3; y += step) {
      for (let xx = safe.x + fw * 0.3; xx <= safe.x + safe.w - fw * 0.3; xx += step) {
        tries.push({ x: xx, y });
      }
    }
  }
  for (const p of tries) {
    const rect: Rect = { ...foot, x: p.x - fw / 2, y: p.y - fh / 2 };
    // how much of the buried balloon's words this covers, by the letters' own band: about half is the aim, never all of it
    const band: Box = { x: rect.x + rect.w * 0.08, y: rect.y + rect.h * 0.2, w: rect.w * 0.84, h: rect.h * 0.6 };
    const share = buriedBox ? coverShare(buriedBox, band) : 0;
    if (!spec.at) {
      if (!onPage(rect, panel)) {
        continue;
      }
      if (outside(panel, rect, 0) > 0.3) {
        continue;
      }
      if (obstacles.faces.some((f) => contains(rect, f, f.r * 0.92))) {
        continue;
      }
      if (obstacles.placed.some((o) => o !== buried && overlaps(rect, o.outline, 4)) || intrusion(rect, panel, obstacles.panels).inset) {
        continue;
      }
      if (buriedBox && (share < 0.4 || share > 0.85)) {
        continue;
      }
    }
    let cost = Math.hypot(p.x - panel.action.x, p.y - panel.action.y) / Math.hypot(panel.box.w, panel.box.h);
    if (buriedBox) {
      // across the middle of the balloon's words, about half of them under the sound
      cost += Math.abs(share - 0.55) * 4;
      cost += Math.abs(p.y - (buriedBox.y + buriedBox.h / 2)) / Math.max(1, buriedBox.h);
    }
    cost += outside(panel, rect, 0) * 0.6;
    // a sound word may cross a figure, but open set is better, and it does not crowd a face
    cost += coverOf(rect, panel.bodies) * 2.5;
    for (const sp of panel.speakers) {
      const f = sp.face;
      const dx = Math.max(rect.x - f.x, 0, f.x - (rect.x + rect.w));
      const dy = Math.max(rect.y - f.y, 0, f.y - (rect.y + rect.h));
      const room = f.r * 2.4;
      cost += Math.max(0, room - Math.hypot(dx, dy)) / room;
    }
    if (!best || cost < best.cost) {
      best = { p, cost };
    }
  }
  if (!best) {
    warn(`Panel ${panel.index + 1}: no room for "${text}" clear of faces and balloons; it was set smaller.`);
    if (spec.scale > 0.4) {
      return placeSfx(ctx, panel, { ...spec, scale: spec.scale * 0.8 }, obstacles, warn);
    }
    return null;
  }
  const shape: Rect = { ...foot, x: best.p.x - fw / 2, y: best.p.y - fh / 2 };
  const placed: Placed = {
    kind: spec.kind,
    panel: panel.index,
    shape,
    outline: shape,
    lines: [],
    font: fontFor("sfx", size),
    size,
    ...(buried ? { over: true } : {}),
    glyphs: glyphs.map((g) => {
      const c = Math.cos(tilt);
      const s = Math.sin(tilt);
      return { ...g, x: best.p.x + g.x * c - g.y * s, y: best.p.y + g.x * s + g.y * c, rot: g.rot + tilt };
    }),
    seed: String(spec.src),
  };
  return placed;
};

/** Narration, a name card or a system window: a box of set text; a window can be set smaller (`shrink`), narration set narrower (`narrow`, a share of the panel's width). */
const boxPlan = (ctx: Ctx2D, spec: LetterSpec, panel: PanelLetters, shrink = 1, narrow = 0.6) => {
  const size = Math.round(SIZE[spec.kind] * shrink);
  if (spec.kind === "tag") {
    const [name = "", ...rest] = spec.line.text.split(/\.\s+/);
    const nameFont = fontFor("tag", size);
    const noteFont = `italic 700 ${Math.round(size * 0.82)}px ${FONT_COMIC}`;
    ctx.font = nameFont;
    const nw = ctx.measureText(upper(name)).width;
    ctx.font = noteFont;
    const note = upper(rest.join(". "));
    const tw = ctx.measureText(note).width;
    const pad = 11;
    const lines: TextLine[] = [{ text: upper(name), w: nw, x: pad, y: pad + size * 0.5 }];
    if (note) {
      lines.push({ text: note, w: tw, x: pad, y: pad + size * 1.42 });
    }
    return { w: Math.max(nw, tw) + pad * 2, h: (note ? size * 1.95 : size * 1.05) + pad * 2 - 4, lines, font: nameFont, size, noteFont };
  }
  if (spec.kind === "system" && spec.form === "status") {
    // a game's status window: the first row is the title in the bar, the rest are set left under it
    const grow = Math.max(1, spec.scale);
    const sized = Math.round(size * grow);
    const [title = "STATUS", ...rows] = spec.line.text.split(ROWS_RE).filter(Boolean);
    const font = fontFor("system", sized);
    ctx.font = font;
    const maxW = Math.min(panel.box.w * 0.8, 460 * grow) * shrink;
    const pad = 14 * shrink * grow;
    const lh = sized * 1.22;
    const bar = sized * 1.7;
    const lines: TextLine[] = [];
    let width = ctx.measureText(upper(title)).width + sized * 1.6;
    let y = bar + pad;
    for (const row of rows) {
      if (row.trim().toLowerCase() === LIGHT_ROW) {
        lines.push({ text: "", w: 0, x: pad + 6, y: y + (lh * LIGHT_LEAD) / 2, light: true });
        y += lh * LIGHT_LEAD;
        continue;
      }
      for (const l of shapeBox(ctx, row, sized, font, maxW).lines) {
        lines.push({ text: l.text, w: l.w, x: pad + 6, y: y + lh / 2 });
        width = Math.max(width, l.w);
        y += lh;
      }
    }
    return { w: width + pad * 2 + 12, h: y + pad, lines, font, size: sized, status: { bar, title: upper(title) } };
  }
  if (spec.kind === "system") {
    // `SYSTEM (big):` / `(huge):` sets a window's type larger, for a text that must be read at a glance
    const grow = Math.max(1, spec.scale);
    const sized = Math.round(size * grow);
    const rows = spec.line.text.split(ROWS_RE).filter(Boolean);
    const phone = rows.some((r) => FROM_RE.test(r));
    const font = fontFor("system", sized);
    ctx.font = font;
    // a phone on the ground is a phone's shape, upright, its words wrapped narrow
    const maxW = (spec.form === "ground" ? 250 * grow : Math.min(panel.box.w * (grow > 1 ? 0.8 : 0.7), 440 * grow)) * shrink;
    const lines: TextLine[] = [];
    let y = 0;
    const pad = 16 * shrink * grow;
    const lh = sized * 1.16;
    let width = 0;
    for (const [i, row] of rows.entries()) {
      const shaped = shapeBox(ctx, row.replace(FROM_RE, ""), sized, font, maxW);
      for (const l of shaped.lines) {
        lines.push({ text: l.text, w: l.w, x: 0, y: y + lh / 2 });
        width = Math.max(width, l.w);
        y += lh;
      }
      y += phone && i === 0 ? 14 : 6;
    }
    const w = width + pad * 2 + (phone ? 20 : 0);
    const h = y + pad * 2 - 6 + (phone ? 22 : 0);
    for (const l of lines) {
      l.x = (w - l.w) / 2;
      l.y += pad + (phone ? 14 : 0);
    }
    return { w, h, lines, font, size: sized, phone };
  }
  const font = fontFor("narr", size);
  const maxW = Math.min(panel.box.w * narrow, 430);
  const shaped = shapeBox(ctx, spec.line.text, size, font, maxW);
  const pad = 13;
  const lines = shaped.lines.map((l, i) => ({ ...l, x: pad, y: pad + shaped.lh * (i + 0.5) }));
  return { w: shaped.width + pad * 2 + 4, h: shaped.lines.length * shaped.lh + pad * 2 - 4, lines, font, size };
};

/**
 * A thought in free lettering: a few short lines of heavy type, centred on
 * each other, set straight on the art beside the thinker's face, on the side
 * with more of the panel open. It is never over a face; it may cross the
 * thinker's shoulder or the set.
 */
const placeFree = (ctx: Ctx2D, panel: PanelLetters, spec: LetterSpec, obstacles: Obstacles): Placed | null => {
  const who = speakerOf(panel, spec);
  for (const shrink of [1, 0.9, 0.8, 0.7]) {
    const size = Math.round(SIZE.free * spec.scale * shrink);
    const font = fontFor("free", size);
    const shaped = shapeBox(ctx, spec.line.text, size, font, Math.min(panel.box.w * 0.44, 340));
    const pad = size * 0.3;
    const w = shaped.width + pad * 2;
    const h = shaped.lines.length * shaped.lh + pad * 2;
    const rect: Rect = { kind: "rect", x: 0, y: 0, w, h };
    let spot: Rect | null = null;
    if (spec.at) {
      spot = { ...rect, x: panel.box.x + panel.box.w * spec.at.x - w / 2, y: panel.box.y + panel.box.h * spec.at.y - h / 2 };
    } else {
      const f = who?.face;
      const mid = panel.box.x + panel.box.w / 2;
      const side = f ? (f.x > mid ? -1 : 1) : 0;
      const want = f ? { x: f.x + side * (f.r * 1.3 + w / 2), y: f.y - f.r * 0.2 } : { x: mid, y: panel.box.y + panel.box.h * 0.3 };
      spot = placeNear(panel, rect, want, obstacles, 0.08);
    }
    if (spot) {
      const s = spot;
      return {
        kind: "free",
        panel: panel.index,
        shape: s,
        outline: s,
        lines: shaped.lines.map((l, i) => ({ ...l, x: s.x + (w - l.w) / 2, y: s.y + pad + shaped.lh * (i + 0.5) })),
        font,
        size,
        seed: String(spec.src),
      };
    }
  }
  return null;
};

const PAPERS = new Set(["paper", "page", "letter", "folded", "order"]);

/** Anywhere open in the panel nearest a point, over hands and bodies and a little over the frame: only faces and letters are out of bounds. */
const placeLoose = (panel: PanelLetters, rect: Rect, want: Pt, faces: Face[], obstacles: Obstacles): Rect | null => {
  let best: Rect | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  const { safe } = panel;
  const step = 8;
  for (let y = safe.y - rect.h * 0.1; y <= safe.y + safe.h - rect.h * 0.9; y += step) {
    for (let x = safe.x - rect.w * 0.1; x <= safe.x + safe.w - rect.w * 0.9; x += step) {
      const r: Rect = { ...rect, x, y };
      if (!onPage(r, panel) || outside(panel, r, 0) > 0.15) {
        continue;
      }
      if (faces.some((f) => contains(r, f, f.r * 0.85))) {
        continue;
      }
      if (obstacles.placed.some((o) => overlaps(r, o.outline, 6))) {
        continue;
      }
      const over = intrusion(r, panel, obstacles.panels);
      if (over.inset || over.share > 0.1) {
        continue;
      }
      const d = Math.hypot(x + rect.w / 2 - want.x, y + rect.h / 2 - want.y);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
  }
  return best;
};

const LABEL_RE = /^([^:]{1,14}):\s*(.+)$/;

/**
 * A printed sheet over the whole panel (`SYSTEM (sheet): TITLE / Name /
 * Label: value / ...`): a portrait page held up in the dark, a black band
 * across its head with the first row in white, and a framed photo cut
 * through to the picture where the panel's face is, so the face under the
 * sheet is the photo on it. The other rows run down the page round the
 * photo, a row written `Label: value` as a small grey label over its value.
 * The type is set as large as the page holds, down to a floor that still
 * reads on a phone.
 */
const placeSheet = (ctx: Ctx2D, panel: PanelLetters, spec: LetterSpec, warn: (m: string) => void): Placed | null => {
  const P = panel.box;
  const [titleText = "", ...rest] = spec.line.text.split(ROWS_RE).filter(Boolean);
  const m = Math.min(P.w, P.h) * 0.045;
  const mb = P.h * 0.07;
  const face = panel.speakers[0]?.face;
  const photo: Rect | undefined = face ? { kind: "rect", x: face.x - face.r * 1.35, y: face.y - face.r * 1.4, w: face.r * 2.7, h: face.r * 3.3 } : undefined;
  // a page's proportions, or as near as the panel lets it
  const h = P.h - m - mb;
  const w = Math.min(P.w - m * 2, h * 0.8);
  let x = P.x + (P.w - w) / 2;
  if (photo && photo.x + photo.w + m * 0.8 > x + w) {
    x = Math.min(P.x + P.w - m - w, photo.x + photo.w + m * 0.8 - w);
  }
  const paper: Rect = { kind: "rect", x, y: P.y + m, w, h };
  const pad = w * 0.06;
  for (const size of [54, 50, 46, 42, 38, 35, 32, 29]) {
    const titleSize = Math.round(size * 1.2);
    const band: Rect = { kind: "rect", x: paper.x + pad * 0.6, y: paper.y + pad * 0.6, w: paper.w - pad * 1.2, h: titleSize * 1.55 };
    const title: SheetRow = { text: upper(titleText), x: band.x + band.w / 2, y: band.y + band.h / 2, font: `900 ${titleSize}px ${FONT_CAPTION}`, color: PAPER };
    const rows: SheetRow[] = [];
    const x0 = paper.x + pad;
    const x1 = paper.x + paper.w - pad;
    let y = band.y + band.h + size * 0.55;
    // the room across the page at a line from y to y + lh: beside the photo while it is alongside
    const span = (lh: number): [number, number] => {
      if (!photo || y + lh < photo.y - 6 || y > photo.y + photo.h + 6) {
        return [x0, x1];
      }
      const left: [number, number] = [x0, photo.x - size * 0.4];
      const right: [number, number] = [photo.x + photo.w + size * 0.4, x1];
      return left[1] - left[0] >= right[1] - right[0] ? left : right;
    };
    const set = (text: string, font: string, fsize: number, color: string) => {
      ctx.font = font;
      const lh = fsize * 1.14;
      let line = "";
      for (const word of upper(text).split(WORDS_RE).filter(Boolean)) {
        const [a, b] = span(lh);
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > b - a && line) {
          rows.push({ text: line, x: a, y: y + lh / 2, font, color });
          y += lh;
          line = word;
        } else {
          line = next;
        }
      }
      if (line) {
        const [a] = span(lh);
        rows.push({ text: line, x: a, y: y + lh / 2, font, color });
        y += lh;
      }
    };
    for (const [i, row] of rest.entries()) {
      const labelled = LABEL_RE.exec(row);
      const value = labelled ? (labelled[2] ?? "") : row;
      if (labelled) {
        const ls = Math.round(size * 0.62);
        set(labelled[1] ?? "", `800 ${ls}px ${FONT_CAPTION}`, ls, "#6a6a6a");
      }
      const vs = i === 0 && !labelled ? Math.round(size * 1.15) : size;
      set(value, `700 ${vs}px ${FONT_COMIC}`, vs, INK);
      y += size * 0.32;
    }
    if (y <= paper.y + paper.h - pad * 0.5) {
      const thumbR = w * 0.045;
      const thumbs = [
        { x: paper.x + paper.w * 0.14, y: paper.y + paper.h },
        { x: paper.x + paper.w * 0.86, y: paper.y + paper.h },
      ];
      const sheet: Sheet = { frame: panel.poly, paper, band, title, rows, thumbs, thumbR, ...(photo ? { photo } : {}) };
      return { kind: "system", panel: panel.index, shape: paper, outline: { kind: "rect", ...P }, lines: [], font: "", size, sheet, seed: String(spec.src) };
    }
  }
  warn(`Panel ${panel.index + 1}: the sheet "${titleText}" does not fit the panel even at the smallest type; give the panel more room or the sheet fewer words.`);
  return null;
};

/**
 * A phone thread or a window (a SYSTEM line), which is never left out. It is
 * held up where the phone or the paper is (over the hand that holds it, never
 * over a face); failing that it is set smaller; then moved anywhere open in
 * the panel; then put on a sub-panel of its own, framed in a corner. Only if
 * none of that finds room does the page fail, naming the panel.
 */
const placeWindow = (ctx: Ctx2D, panel: PanelLetters, spec: LetterSpec, obstacles: Obstacles, warn: (m: string) => void, fail: (m: string) => void): Placed | null => {
  const rows = spec.line.text.split(ROWS_RE).filter(Boolean);
  const phone = rows.some((r) => FROM_RE.test(r));
  const what = phone ? "phone" : "window";
  const held = (panel.held ?? []).find((h) => (phone ? h.kind === "phone" : PAPERS.has(h.kind)));
  // what is held is what the window shows: it may cover its own hand and the thing in it
  const faces = held ? obstacles.faces.filter((f) => !f.tag?.endsWith(`:${held.who}`)) : obstacles.faces;
  const mine: Obstacles = { ...obstacles, faces };
  const want = held ? { x: held.x, y: held.y } : { x: panel.box.x + panel.box.w / 2, y: panel.box.y + panel.box.h * 0.3 };
  const make = (plan: ReturnType<typeof boxPlan>, spot: Rect, sub?: Box): Placed => ({
    kind: spec.kind,
    panel: panel.index,
    shape: spot,
    outline: sub ? { kind: "rect", ...sub } : spot,
    lines: plan.lines.map((l) => ({ ...l, x: spot.x + l.x, y: spot.y + l.y })),
    font: plan.font,
    size: plan.size,
    seed: String(spec.src),
    ...("phone" in plan && plan.phone ? { phone: true } : {}),
    ...("status" in plan && plan.status ? { status: plan.status } : {}),
    ...(sub ? { sub } : {}),
  });
  const short = spec.line.text.length > 40 ? `${spec.line.text.slice(0, 40)}...` : spec.line.text;
  for (const shrink of [1, 0.9, 0.8, 0.7]) {
    const plan = boxPlan(ctx, spec, panel, shrink);
    const rect: Rect = { kind: "rect", x: 0, y: 0, w: plan.w, h: plan.h };
    const spot = spec.at ? placeCorner(panel, rect, [], mine, spec) : placeNear(panel, rect, want, mine);
    if (spot) {
      if (shrink < 0.85) {
        warn(`Panel ${panel.index + 1}: the ${what} "${short}" was set smaller to fit.`);
      }
      return make(plan, spot);
    }
  }
  const speakerFaces = obstacles.panels.flatMap((p) => p.speakers.map((sp) => sp.face));
  for (const shrink of [0.85, 0.7]) {
    const plan = boxPlan(ctx, spec, panel, shrink);
    const spot = placeLoose(panel, { kind: "rect", x: 0, y: 0, w: plan.w, h: plan.h }, want, speakerFaces, obstacles);
    if (spot) {
      warn(`Panel ${panel.index + 1}: the ${what} "${short}" was moved off the hand to fit, over the picture.`);
      return make(plan, spot);
    }
  }
  const pad = 14;
  for (const shrink of [0.8, 0.66, 0.56]) {
    const plan = boxPlan(ctx, spec, panel, shrink);
    const w = plan.w + pad * 2;
    const h = plan.h + pad * 2;
    const { safe } = panel;
    if (w > safe.w - 16 || h > safe.h - 16) {
      continue;
    }
    for (const corner of ["tr", "tl", "br", "bl"]) {
      const sub: Box = { x: corner.endsWith("l") ? safe.x + 10 : safe.x + safe.w - 10 - w, y: corner.startsWith("t") ? safe.y + 10 : safe.y + safe.h - 10 - h, w, h };
      const r: Rect = { kind: "rect", ...sub };
      if (inGutter(panel, sub) || speakerFaces.some((f) => contains(r, f, f.r * 0.6)) || obstacles.placed.some((o) => overlaps(r, o.outline, 6))) {
        continue;
      }
      warn(`Panel ${panel.index + 1}: the ${what} "${short}" was put on a sub-panel of its own.`);
      return make(plan, { kind: "rect", x: sub.x + pad, y: sub.y + pad, w: plan.w, h: plan.h }, sub);
    }
  }
  fail(`Panel ${panel.index + 1}: no room for the ${what} "${short}", even set smaller, moved, or on a sub-panel of its own. Give the panel more room, or the ${what} a panel of its own.`);
  return null;
};

/**
 * Where each balloon of a panel goes in reading order, when that order and
 * the speakers' places disagree: in a two-shot where the figure on the right
 * speaks first, the balloons take places across the top from left to right in
 * the order they are said, and their tails cross over. A line marked `stay`
 * keeps by its speaker; `cross` takes its place in the order whatever.
 */
const readingSlots = (panel: PanelLetters) => {
  const talk = panel.letters.filter((l) => (l.kind === "speech" || l.kind === "thought" || l.kind === "shout" || l.kind === "whisper") && l.off === undefined && speakerOf(panel, l));
  const xs = talk.map((l) => speakerOf(panel, l)?.face ?? { x: 0, r: 0 });
  let crossed = false;
  for (const [j, a] of xs.entries()) {
    for (const b of xs.slice(j + 1)) {
      if (b.x < a.x - Math.max(a.r, b.r) * 0.6) {
        crossed = true;
      }
    }
  }
  const out = new Map<LetterSpec, Pt>();
  if (talk.length < 2) {
    return out;
  }
  const { safe } = panel;
  for (const [j, l] of talk.entries()) {
    if (l.order === "stay" || !(crossed || l.order === "cross")) {
      continue;
    }
    out.set(l, { x: safe.x + (safe.w * (j + 0.5)) / talk.length, y: safe.y + Math.min(safe.h * 0.16, 110) });
  }
  return out;
};

/**
 * Letter one page: every panel's lines in reading order, each in the first
 * place that keeps it off the faces and the letters already down. `fail` is
 * told of anything that must not be left out but found no room.
 */
export const placeLetters = (ctx: Ctx2D, panels: PanelLetters[], warn: (m: string) => void, fail: (m: string) => void = warn): Placed[] => {
  const placed: Placed[] = [];
  const faces = panels.flatMap((p) => [...p.speakers.map((s) => s.face), ...(p.keep ?? [])]);
  const obstacles: Obstacles = { faces, placed, panels };
  // words first, in reading order; sound words after, in what room is left
  for (const panel of panels) {
    let prev: Shape | null = null;
    let corners = 0;
    const slots = readingSlots(panel);
    for (const [i, spec] of panel.letters.entries()) {
      if (spec.kind === "sfx" || spec.kind === "big") {
        continue;
      }
      if (spec.kind === "system" && spec.form === "sheet") {
        const item = placeSheet(ctx, panel, spec, fail);
        if (item) {
          placed.push(item);
        }
        continue;
      }
      if (spec.kind === "system") {
        const item = placeWindow(ctx, panel, spec, obstacles, warn, fail);
        if (item) {
          placed.push(spec.form === "ground" ? { ...item, ground: true } : item);
          prev = item.outline;
        }
        continue;
      }
      if (spec.kind === "free") {
        const item = placeFree(ctx, panel, spec, obstacles);
        if (item) {
          placed.push(item);
          prev = item.outline;
        } else {
          warn(`Panel ${panel.index + 1}: no room for the thought "${spec.line.text}" beside its thinker's face; it was left out.`);
        }
        continue;
      }
      if (spec.kind === "narr" || spec.kind === "tag") {
        let plan = boxPlan(ctx, spec, panel);
        const rect: Rect = { kind: "rect", x: 0, y: 0, w: plan.w, h: plan.h };
        let spot: Rect | null = null;
        if (spec.kind === "tag") {
          const who = panel.speakers.find((s) => spec.line.text.toLowerCase().startsWith((s.id ?? "").toLowerCase())) ?? panel.speakers[0];
          const want = who ? { x: who.face.x + (who.face.x > panel.box.x + panel.box.w / 2 ? -1 : 1) * who.face.r * 1.6, y: who.face.y + who.face.r * 1.9 } : { x: panel.box.x, y: panel.box.y + panel.box.h };
          spot = placeNear(panel, rect, want, obstacles);
        } else if (panel.floating && panel.speakers[0] && !spec.at) {
          // a portrait with its caption: the box beside the face, on the open side, set narrower until it fits there
          const f = panel.speakers[0].face;
          const side = f.x > panel.box.x + panel.box.w / 2 ? -1 : 1;
          for (const narrow of [0.6, 0.46, 0.36]) {
            const p = boxPlan(ctx, spec, panel, 1, narrow);
            const r: Rect = { kind: "rect", x: 0, y: 0, w: p.w, h: p.h };
            const want = { x: f.x + side * (f.r * 1.5 + r.w / 2), y: f.y + f.r * (corners === 0 ? 0.2 : 2.4) };
            spot = placeNear(panel, r, want, obstacles, 0.2);
            if (spot) {
              plan = p;
              break;
            }
          }
          corners += 1;
        } else {
          const order = corners === 0 && i === 0 ? ["tl", "tr", "bl", "br"] : ["br", "bl", "tr", "tl"];
          spot = placeCorner(panel, rect, order, obstacles, spec) ?? placeNear(panel, rect, { x: panel.box.x, y: panel.box.y }, obstacles);
          corners += 1;
        }
        if (!spot) {
          warn(`Panel ${panel.index + 1}: no room for the box "${spec.line.text}".`);
          continue;
        }
        const item: Placed = { kind: spec.kind, panel: panel.index, shape: spot, outline: spot, lines: plan.lines.map((l) => ({ ...l, x: spot.x + l.x, y: spot.y + l.y })), font: plan.font, size: plan.size, seed: String(spec.src) };
        if ("noteFont" in plan && plan.noteFont) {
          item.font = `${plan.font}|${plan.noteFont}`;
        }
        placed.push(item);
        prev = spot;
        continue;
      }
      let done: Placed | null = null;
      for (let relax = 0; relax < 4 && !done; relax += 1) {
        const size = SIZE[spec.kind] * spec.scale * (1 - relax * 0.06);
        const plan = ovalPlan(ctx, spec.kind, spec.line.text, size, panel.box);
        if (!plan) {
          continue;
        }
        const spot = placeOval(panel, spec, plan, obstacles, relax >= 3 ? null : prev, prev === null, relax, slots.get(spec) ?? null);
        if (spot) {
          const c = centreOf(spot.shape);
          done = {
            kind: spec.kind,
            panel: panel.index,
            shape: spot.shape,
            outline: spot.outline,
            lines: plan.lines.map((l) => ({ ...l, x: c.x + l.x, y: c.y + l.y })),
            font: plan.font,
            size: plan.size,
            ...(spot.tip ? { tip: spot.tip } : {}),
            ...(spot.offPanel ? { offPanel: spot.offPanel } : {}),
            seed: String(spec.src),
          };
          if (spot.cost > 50) {
            warn(`Panel ${panel.index + 1}: "${spec.line.text}" could only go somewhere poor.`);
          }
        }
      }
      if (!done) {
        warn(`Panel ${panel.index + 1}: no room for "${spec.line.text}" clear of every face; it was left out.`);
        continue;
      }
      placed.push(done);
      prev = done.outline;
    }
  }
  for (const panel of panels) {
    for (const spec of panel.letters) {
      if (spec.kind !== "sfx" && spec.kind !== "big") {
        continue;
      }
      const sfx = placeSfx(ctx, panel, spec, obstacles, warn);
      if (sfx) {
        placed.push(sfx);
      }
    }
  }
  return placed;
};

// ---------------------------------------------------------------- drawing

const INK = "#000000";
const PAPER = "#ffffff";

type Style = { line: number; ink: string; mode: "final" | "name" };

const ellipsePath = (e: Ellipse) => {
  const p = new Path2D();
  p.ellipse(e.cx, e.cy, e.a, e.b, 0, 0, TAU);
  return p;
};

/** A tail: a curved wedge from the balloon's edge to its tip. */
const tailPath = (e: Ellipse, tip: Pt, sharp: boolean, seed: string) => {
  const t = Math.atan2((tip.y - e.cy) / e.b, (tip.x - e.cx) / e.a);
  const len = Math.hypot(tip.x - e.cx, tip.y - e.cy);
  const half = Math.min(0.32, (sharp ? 16 : 20) / Math.max(40, Math.min(e.a, e.b)));
  const p1 = { x: e.cx + Math.cos(t - half) * e.a * 0.9, y: e.cy + Math.sin(t - half) * e.b * 0.9 };
  const p2 = { x: e.cx + Math.cos(t + half) * e.a * 0.9, y: e.cy + Math.sin(t + half) * e.b * 0.9 };
  const path = new Path2D();
  if (sharp) {
    path.moveTo(p1.x, p1.y);
    path.lineTo(tip.x, tip.y);
    path.lineTo(p2.x, p2.y);
    path.closePath();
    return path;
  }
  // a little bend, as a pen draws it
  const bend = (hash(seed) > 0.5 ? 1 : -1) * Math.min(18, len * 0.08);
  const nx = -(tip.y - e.cy) / (len || 1);
  const ny = (tip.x - e.cx) / (len || 1);
  const mid1 = { x: (p1.x + tip.x) / 2 + nx * bend, y: (p1.y + tip.y) / 2 + ny * bend };
  const mid2 = { x: (p2.x + tip.x) / 2 + nx * bend, y: (p2.y + tip.y) / 2 + ny * bend };
  path.moveTo(p1.x, p1.y);
  path.quadraticCurveTo(mid1.x, mid1.y, tip.x, tip.y);
  path.quadraticCurveTo(mid2.x, mid2.y, p2.x, p2.y);
  path.closePath();
  return path;
};

/** The spiky outline of a shout: points that stand out past the oval by uneven amounts. */
const burstPath = (e: Ellipse, seed: string) => {
  const r = rng(`burst:${seed}`);
  const per = Math.PI * (3 * (e.a + e.b) - Math.sqrt((3 * e.a + e.b) * (e.a + 3 * e.b)));
  const n = Math.max(14, Math.round(per / 38));
  const p = new Path2D();
  for (let i = 0; i < n; i += 1) {
    const t0 = ((i + 0.5) / n) * TAU;
    const t1 = ((i + 1) / n) * TAU;
    const out = 1.2 + r() * 0.22;
    const inn = 1.02;
    const ox = e.cx + Math.cos(t0) * e.a * out;
    const oy = e.cy + Math.sin(t0) * e.b * out;
    const ix = e.cx + Math.cos(t1) * e.a * inn;
    const iy = e.cy + Math.sin(t1) * e.b * inn;
    if (i === 0) {
      p.moveTo(e.cx + e.a * inn, e.cy);
    }
    p.lineTo(ox, oy);
    p.lineTo(ix, iy);
  }
  p.closePath();
  return p;
};

/** The bumps of a thought cloud: circles strung round the oval. */
const cloudBumps = (e: Ellipse, seed: string) => {
  const r = rng(`cloud:${seed}`);
  const per = Math.PI * (3 * (e.a + e.b) - Math.sqrt((3 * e.a + e.b) * (e.a + 3 * e.b)));
  const n = Math.max(8, Math.round(per / 62));
  const out: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    const t = ((i + r() * 0.3) / n) * TAU;
    out.push({ x: e.cx + Math.cos(t) * e.a * 1.0, y: e.cy + Math.sin(t) * e.b * 1.0, r: (per / n) * (0.6 + r() * 0.12) });
  }
  return out;
};

const drawText = (ctx: Ctx2D, item: Placed) => {
  const [main, note] = item.font.split("|");
  ctx.fillStyle = INK;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  for (const [i, line] of item.lines.entries()) {
    ctx.font = (i > 0 && note ? note : main) ?? item.font;
    ctx.fillText(line.text, line.x, line.y + item.size * 0.04);
  }
};

const polyPath = (pts: Pt[]) => {
  const p = new Path2D();
  for (const [i, pt] of pts.entries()) {
    if (i === 0) {
      p.moveTo(pt.x, pt.y);
    } else {
      p.lineTo(pt.x, pt.y);
    }
  }
  p.closePath();
  return p;
};

const drawBalloon = (ctx: Ctx2D, item: Placed, style: Style) => {
  const e = item.shape as Ellipse;
  const lw = style.line;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.strokeStyle = style.ink;
  ctx.fillStyle = PAPER;
  const dashed = item.kind === "whisper";
  if (dashed) {
    ctx.setLineDash([11, 7]);
  }
  const body = item.kind === "shout" ? burstPath(e, item.seed) : ellipsePath(e);
  let tail: Path2D | null = null;
  if (item.tip && item.kind !== "thought") {
    tail = tailPath(e, item.tip, item.kind === "shout", item.seed);
  }
  if (dashed) {
    // dashes over a dark picture need a white bed under them to read
    ctx.save();
    ctx.setLineDash([]);
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = lw * 2 + 7;
    ctx.stroke(body);
    if (tail) {
      if (item.offPanel) {
        ctx.clip(polyPath(item.offPanel));
      }
      ctx.stroke(tail);
    }
    ctx.restore();
  }
  // the outline of balloon and tail together: each stroked fat, then both filled, so the line runs round the union
  ctx.lineWidth = lw * 2;
  if (item.offPanel) {
    // a voice from outside the panel: the tail is cut off by the panel's edge
    ctx.save();
    const clip = new Path2D();
    for (const [i, p] of item.offPanel.entries()) {
      if (i === 0) {
        clip.moveTo(p.x, p.y);
      } else {
        clip.lineTo(p.x, p.y);
      }
    }
    clip.closePath();
    ctx.clip(clip);
    if (tail) {
      ctx.stroke(tail);
    }
    ctx.restore();
  } else if (tail) {
    ctx.stroke(tail);
  }
  if (item.kind === "thought") {
    const bumps = cloudBumps(e, item.seed);
    for (const b of bumps) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.stroke();
    }
    ctx.stroke(body);
    for (const b of bumps) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.fill();
    }
    ctx.fill(body);
    if (item.tip) {
      // a trail of bubbles to the thinker's head
      const dx = item.tip.x - e.cx;
      const dy = item.tip.y - e.cy;
      const t = Math.atan2(dy / e.b, dx / e.a);
      const edge = { x: e.cx + Math.cos(t) * e.a * 1.18, y: e.cy + Math.sin(t) * e.b * 1.18 };
      const len = Math.hypot(item.tip.x - edge.x, item.tip.y - edge.y);
      const ux = (item.tip.x - edge.x) / (len || 1);
      const uy = (item.tip.y - edge.y) / (len || 1);
      const steps = [0.16, 0.5, 0.82];
      for (const [i, k] of steps.entries()) {
        const rr = [13, 9, 5.5][i] ?? 5;
        const d = Math.max(rr + 6, len * k);
        ctx.beginPath();
        ctx.ellipse(edge.x + ux * d, edge.y + uy * d, rr * 1.25, rr, 0, 0, TAU);
        ctx.lineWidth = lw;
        ctx.fill();
        ctx.stroke();
      }
    }
  } else {
    ctx.stroke(body);
    if (tail) {
      ctx.save();
      if (item.offPanel) {
        const clip = new Path2D();
        for (const [i, p] of item.offPanel.entries()) {
          if (i === 0) {
            clip.moveTo(p.x, p.y);
          } else {
            clip.lineTo(p.x, p.y);
          }
        }
        clip.closePath();
        ctx.clip(clip);
      }
      ctx.fill(tail);
      ctx.restore();
    }
    ctx.fill(body);
  }
  ctx.restore();
  drawText(ctx, item);
};

/**
 * A printed sheet over its panel: the dark of the cab round it, the paper with
 * a hole where the photo is (the panel's own face shows through it, framed),
 * the band and its title, the rows, and two gloved thumbs over the foot.
 */
const drawSheet = (ctx: Ctx2D, sheet: Sheet, style: Style) => {
  const { paper, photo } = sheet;
  const rect = (p: Path2D, r: Rect) => p.rect(r.x, r.y, r.w, r.h);
  ctx.save();
  ctx.clip(polyPath(sheet.frame));
  const round = polyPath(sheet.frame);
  rect(round, paper);
  ctx.fillStyle = "#141414";
  ctx.fill(round, "evenodd");
  // the sleeves and the gloved fists, under the foot of the page
  for (const [i, t] of sheet.thumbs.entries()) {
    const r = sheet.thumbR;
    const inward = i === 0 ? 1 : -1;
    ctx.lineWidth = style.line;
    ctx.strokeStyle = style.ink;
    ctx.fillStyle = "#2a3040";
    ctx.beginPath();
    ctx.roundRect(t.x - r * 1.4 - inward * r * 0.8, t.y + r * 1.2, r * 2.8, r * 5, r * 0.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.roundRect(t.x - r * 1.5, t.y - r * 1.2, r * 3, r * 2.8, r * 1.1);
    ctx.fill();
    ctx.stroke();
  }
  const page = new Path2D();
  rect(page, paper);
  if (photo) {
    rect(page, photo);
  }
  ctx.fillStyle = PAPER;
  ctx.fill(page, "evenodd");
  ctx.strokeStyle = style.ink;
  ctx.lineWidth = style.line;
  ctx.strokeRect(paper.x, paper.y, paper.w, paper.h);
  if (photo) {
    // a print on the page: a white border inside a black line
    ctx.lineWidth = 7;
    ctx.strokeStyle = PAPER;
    ctx.strokeRect(photo.x + 3.5, photo.y + 3.5, photo.w - 7, photo.h - 7);
    ctx.lineWidth = style.line * 1.2;
    ctx.strokeStyle = style.ink;
    ctx.strokeRect(photo.x, photo.y, photo.w, photo.h);
  }
  ctx.fillStyle = INK;
  ctx.fillRect(sheet.band.x, sheet.band.y, sheet.band.w, sheet.band.h);
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = sheet.title.font;
  ctx.fillStyle = sheet.title.color;
  ctx.fillText(sheet.title.text, sheet.title.x, sheet.title.y, sheet.band.w * 0.94);
  ctx.textAlign = "left";
  for (const row of sheet.rows) {
    ctx.font = row.font;
    ctx.fillStyle = row.color;
    ctx.fillText(row.text, row.x, row.y);
  }
  // his thumbs over the foot of the page, in white cotton gloves (the fists are behind it, drawn first)
  for (const [i, t] of sheet.thumbs.entries()) {
    const r = sheet.thumbR;
    const inward = i === 0 ? 1 : -1;
    ctx.lineWidth = style.line;
    ctx.strokeStyle = style.ink;
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.ellipse(t.x + inward * r * 0.4, t.y - r * 0.35, r * 0.42, r * 0.85, inward * 0.6, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
};

const drawBox = (ctx: Ctx2D, item: Placed, style: Style) => {
  if (!item.ground) {
    drawFlatBox(ctx, item, style);
    return;
  }
  // a phone lying where it fell: turned a little on the ground, its shadow under it, the buzz either side
  const r = item.shape as Rect;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.1);
  ctx.translate(-cx, -cy);
  // the body, longer than the screen at both ends, its edge catching the light so it holds against a dark road
  const body = { x: r.x - 16, y: r.y - 34, w: r.w + 32, h: r.h + 76 };
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.roundRect(body.x + 10, body.y + 18, body.w, body.h, 34);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(body.x, body.y, body.w, body.h, 34);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = "#555555";
  ctx.beginPath();
  ctx.roundRect(cx - 28, body.y + 12, 56, 9, 4);
  ctx.fill();
  drawFlatBox(ctx, item, style);
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    for (const k of [0, 1]) {
      const rad = r.w / 2 + 40 + k * 24;
      const a = side > 0 ? 0 : Math.PI;
      for (const [color, width] of [
        [PAPER, 13],
        [INK, 6],
      ] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad, rad * (r.h / r.w) * 0.55, 0, a - 0.32, a + 0.32);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
};

/**
 * A status window's row of light (`(light)`): a bar of white light across the
 * row, a soft glow round it worked in screentone (dots that thin out toward
 * the bar), and a few fine rays off it, all kept inside the row.
 */
const lightRow = (ctx: Ctx2D, r: Rect, line: TextLine, size: number, ink: string) => {
  const band = size * 1.22 * LIGHT_LEAD;
  const x0 = r.x + 8;
  const x1 = r.x + r.w - 8;
  const top = line.y - band / 2;
  const cy = line.y;
  const thick = size * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, top, x1 - x0, band);
  ctx.clip();
  // the row in a light tone, on the page's own dot screen
  const m = ctx.getTransform();
  const pitch = screenPitch(ctx.canvas.width);
  const tone = toneSheet(ctx, 0.55, pitch);
  if (tone) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = tone;
    ctx.fillRect(m.a * x0 + m.e, m.d * top + m.f, m.a * (x1 - x0), m.d * band);
    ctx.restore();
  }
  // the glow: white over the tone, the dots paling toward the bar but never quite gone, so the bar's edge holds
  const glow = ctx.createLinearGradient(0, top, 0, top + band);
  glow.addColorStop(0, "rgba(255,255,255,0)");
  glow.addColorStop(0.5 - thick / band, "rgba(255,255,255,0.55)");
  glow.addColorStop(0.5, "rgba(255,255,255,0.7)");
  glow.addColorStop(0.5 + thick / band, "rgba(255,255,255,0.55)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x0, top, x1 - x0, band);
  // fine rays of light off the bar, up and down: white lines cut through the tone, a few edged in ink
  const r0 = rng(`light:${line.y.toFixed(1)}`);
  ctx.lineCap = "round";
  const rays = Math.max(8, Math.round((x1 - x0) / (size * 0.75)));
  const span = x1 - x0 - size * 2;
  for (let i = 0; i < rays; i += 1) {
    const x = x0 + size + (i + 0.15 + r0() * 0.7) * (span / rays);
    const side = i % 2 === 0 ? -1 : 1;
    const len = (band / 2 - thick / 2) * (0.6 + r0() * 0.5);
    const lean = (x - (x0 + x1) / 2) / ((x1 - x0) / 2);
    const tx = x + lean * len * 0.6;
    const ty = cy + side * (thick / 2 + len);
    // a wedge of white, wide at the bar, to a point
    const half = size * (0.08 + r0() * 0.05);
    ctx.beginPath();
    ctx.moveTo(x - half, cy + side * thick * 0.4);
    ctx.lineTo(tx, ty);
    ctx.lineTo(x + half, cy + side * thick * 0.4);
    ctx.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill();
    if (i % 3 === 1) {
      ctx.beginPath();
      ctx.moveTo(x + side * size * 0.06, cy + side * (thick * 0.6 + size * 0.1));
      ctx.lineTo(tx + side * size * 0.06, ty);
      ctx.lineWidth = Math.max(0.7, size * 0.035);
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
  }
  // the bar itself: clean white, its edge sharp against the dots
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.roundRect(x0 + size * 0.7, cy - thick / 2, x1 - x0 - size * 1.4, thick, thick / 2);
  ctx.fill();
  ctx.restore();
};

/**
 * A game's status window: a hard shadow, the paper body in a double rule, a
 * black title bar with a diamond and the title in white, a hairline under
 * each row, and heavy brackets on the corners. A `(light)` row is a row of
 * white light (lightRow).
 */
const statusWindow = (ctx: Ctx2D, r: Rect, status: { bar: number; title: string }, item: Placed, style: Style) => {
  const ink = style.ink;
  ctx.fillStyle = ink;
  ctx.fillRect(r.x + 6, r.y + 6, r.w, r.h);
  ctx.fillStyle = PAPER;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = ink;
  ctx.lineWidth = style.line * 1.4;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  ctx.lineWidth = style.line * 0.6;
  ctx.strokeRect(r.x + 4, r.y + status.bar + 4, r.w - 8, r.h - status.bar - 8);
  ctx.fillStyle = ink;
  ctx.fillRect(r.x, r.y, r.w, status.bar);
  const s = item.size;
  const cy = r.y + status.bar / 2;
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(r.x + s * 0.7, cy - s * 0.4);
  ctx.lineTo(r.x + s * 1.1, cy);
  ctx.lineTo(r.x + s * 0.7, cy + s * 0.4);
  ctx.lineTo(r.x + s * 0.3, cy);
  ctx.closePath();
  ctx.fill();
  ctx.font = item.font;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(status.title, r.x + s * 1.4, cy + s * 0.04);
  for (const line of item.lines) {
    if (line.light) {
      lightRow(ctx, r, line, s, ink);
    }
  }
  // a hairline under each row but the last
  ctx.strokeStyle = ink;
  ctx.lineWidth = style.line * 0.35;
  ctx.setLineDash([3, 3]);
  for (const line of item.lines.slice(0, -1).filter((l) => !l.light)) {
    const y = line.y + s * 0.61;
    ctx.beginPath();
    ctx.moveTo(r.x + 10, y);
    ctx.lineTo(r.x + r.w - 10, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // brackets on the corners
  const b = Math.min(18, r.w * 0.12);
  ctx.lineWidth = style.line * 2.2;
  ctx.lineCap = "square";
  for (const [x, y, dx, dy] of [
    [r.x - 5, r.y - 5, 1, 1],
    [r.x + r.w + 5, r.y - 5, -1, 1],
    [r.x - 5, r.y + r.h + 5, 1, -1],
    [r.x + r.w + 5, r.y + r.h + 5, -1, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * b);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * b, y);
    ctx.stroke();
  }
};

const drawFlatBox = (ctx: Ctx2D, item: Placed, style: Style) => {
  const r = item.shape as Rect;
  ctx.save();
  ctx.lineJoin = "miter";
  if (item.sub) {
    // a sub-panel of its own: paper in a frame, over the art
    ctx.fillStyle = style.mode === "name" ? "#fdfcf8" : PAPER;
    ctx.strokeStyle = style.ink;
    ctx.lineWidth = style.line * 1.25;
    ctx.fillRect(item.sub.x, item.sub.y, item.sub.w, item.sub.h);
    ctx.strokeRect(item.sub.x, item.sub.y, item.sub.w, item.sub.h);
  }
  if (item.kind === "system" && item.phone) {
    // a phone held up to the reader: black body, white screen, the sender at the top
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 22);
    ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.roundRect(r.x + 8, r.y + 10, r.w - 16, r.h - 20, 12);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(r.x + 8, r.y + 10 + (item.lines[0] ? item.lines[0].y - r.y - 10 + item.size * 0.7 : 0), r.w - 16, 2);
  } else if (item.kind === "system" && item.status) {
    statusWindow(ctx, r, item.status, item, style);
  } else if (item.kind === "system") {
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = style.ink;
    ctx.lineWidth = style.line;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.lineWidth = style.line * 0.6;
    ctx.strokeRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10);
  } else {
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = style.ink;
    ctx.lineWidth = style.line;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  }
  ctx.restore();
  drawText(ctx, item);
};

/** A sound word: each letter in black, inside a band of white, inside a thin black line, so it reads on any picture. */
const drawSfx = (ctx: Ctx2D, item: Placed, style: Style) => {
  const glyphs = item.glyphs ?? [];
  ctx.save();
  ctx.font = item.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const pass of [0, 1, 2]) {
    for (const g of glyphs) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.rot);
      ctx.scale(g.scale, g.scale);
      // a slight lean, as a brush letters it
      ctx.transform(1, 0, -0.12, 1, 0, 0);
      if (pass === 0) {
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = item.size * 0.3;
        ctx.strokeText(g.ch, 0, 0);
      } else if (pass === 1) {
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = item.size * 0.2;
        ctx.strokeText(g.ch, 0, 0);
      } else {
        ctx.fillStyle = style.ink;
        ctx.fillText(g.ch, 0, 0);
      }
      ctx.restore();
    }
  }
  ctx.restore();
};

/** A free thought: heavy black letters in a broad white edge, on the art itself, with no balloon round them. */
const drawFree = (ctx: Ctx2D, item: Placed, style: Style) => {
  ctx.save();
  ctx.font = item.font;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  for (const pass of [0, 1]) {
    for (const line of item.lines) {
      const y = line.y + item.size * 0.04;
      if (pass === 0) {
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = item.size * 0.34;
        ctx.strokeText(line.text, line.x, y);
      } else {
        ctx.fillStyle = style.ink;
        ctx.fillText(line.text, line.x, y);
      }
    }
  }
  ctx.restore();
};

/** Draw the page's lettering: sound words under the boxes, the boxes under the balloons, and a sound word marked `over` over them all. */
export const drawLetters = (ctx: Ctx2D, placed: Placed[], mode: "final" | "name") => {
  const style: Style = { line: mode === "name" ? 2 : 2.6, ink: INK, mode };
  // a printed sheet is the panel's picture now: everything else is lettered over it
  for (const item of placed) {
    if (item.sheet) {
      drawSheet(ctx, item.sheet, style);
    }
  }
  for (const item of placed.filter((p) => (p.kind === "sfx" || p.kind === "big") && !p.over)) {
    drawSfx(ctx, item, style);
  }
  for (const item of placed.filter((p) => p.kind === "narr" || p.kind === "tag" || (p.kind === "system" && p.shape.kind === "rect" && !p.sheet))) {
    drawBox(ctx, item, style);
  }
  for (const item of placed.filter((p) => p.kind === "free")) {
    drawFree(ctx, item, style);
  }
  for (const item of placed.filter((p) => p.shape.kind === "ellipse")) {
    drawBalloon(ctx, item, style);
  }
  for (const item of placed.filter((p) => p.over)) {
    drawSfx(ctx, item, style);
  }
};
