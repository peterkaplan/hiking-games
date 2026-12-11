import { placeSubjects, W } from "../engine/layout";
import { FEMALE } from "../engine/rig";
import type { Diagnostic, Episode } from "../engine/types";
import { bodyMode } from "../render/body-mode";
import { modelAlso, modelled } from "../render/body3d/index";
import { GARMENTED } from "../render/body3d/outfit";
import { setLineFloor } from "../render/cel";
import { buildOf, LOOK_TABLE } from "../render/looks";
import { setMangaScreen, setStyle } from "../render/style";
import { turnHeads } from "../render/turnhead";
import { FONT_COMIC } from "../render/text";
import { type Plan, PROP_EXTENT, planPanel, toPage } from "./frame";
import { type Box, GUTTER, layoutPage, MARGIN, PAGE_H, PAGE_W, type PanelBox, type Pt, sheetWidth } from "./geometry";
import { drawLetters, type Face, type Held, type PanelLetters, type Placed, placeLetters, safeBoxOf, type Speaker, textArea } from "./letter";
import { drawObjectPanel, MIN_TEXT, objectKeep, PHONE_SCALE } from "./object";
import { backdropOf, dressingBox, dressingPlaces, drawPicture, drivenFaces, noteOf } from "./picture";
import type { Book, PageSpec, PanelSpec, Side } from "./types";

type Ctx2D = CanvasRenderingContext2D;

export type PageMode = "final" | "name";

/** Screentone at the page's scale: dots this far apart, and this much white round a figure, in page pixels. */
const DOT_PITCH = 4.4;
const HALO = 2.6;
const FRAME = 3.2;
/** The thinnest a figure's house-weight line is inked, in page pixels. */
const LINE_FLOOR = 1.5;
const SANS = '"Nunito", system-ui, sans-serif';
const RED = "#d8433b";
const PENCIL = "#55638f";
/** Half the width of a spread's gutter, in page pixels: no word crosses it, and the frame keeps faces out of a wider band. */
const SPINE_WORDS = 70;
const SPINE_FACES = 50;
/** Held things a phone thread or a window can be shown on. */
const HELD_KINDS = new Set(["phone", "paper", "page", "letter", "folded", "order"]);

const ROW_SPLIT = /\s+\/\s+/;
const FONT_PX_RE = /(\d+(?:\.\d+)?)px/;
/** Words of fewer letters than this painted small are texture (a price, a keypad), not something the reader must read. */
const PROBE_MIN_LETTERS = 3;

/**
 * Run `draw` while noting every word painted with fillText that comes out
 * smaller than MIN_TEXT page px (`k` canvas px per page px): signs, tags and
 * labels in the art that would not read on a page 540 px wide. Returns them
 * as `"WORD" 6 px` at that width.
 */
const probeText = (k: number, draw: () => void): string[] => {
  const proto = CanvasRenderingContext2D.prototype;
  const original = proto.fillText;
  const found = new Map<string, number>();
  proto.fillText = function probe(this: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) {
    const words = String(text).trim();
    const px = Number(FONT_PX_RE.exec(this.font)?.[1] ?? 0);
    const m = this.getTransform();
    const at = m.transformPoint(new DOMPoint(x, y));
    const onCanvas = at.x > 0 && at.y > 0 && at.x < this.canvas.width && at.y < this.canvas.height;
    const page = (px * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c))) / k;
    if (onCanvas && words.replace(/[^\p{L}]/gu, "").length >= PROBE_MIN_LETTERS && page > 0 && page < MIN_TEXT && this.globalAlpha > 0.3) {
      found.set(words, Math.min(found.get(words) ?? Number.POSITIVE_INFINITY, page));
    }
    if (maxWidth === undefined) {
      original.call(this, text, x, y);
    } else {
      original.call(this, text, x, y, maxWidth);
    }
  };
  try {
    draw();
  } finally {
    proto.fillText = original;
  }
  return [...found.entries()].map(([w, p]) => `"${w.slice(0, 24)}" ${(p * PHONE_SCALE).toFixed(1)} px`);
};

const pathOf = (pts: Pt[], k: number) => {
  const p = new Path2D();
  for (const [i, pt] of pts.entries()) {
    if (i === 0) {
      p.moveTo(pt.x * k, pt.y * k);
    } else {
      p.lineTo(pt.x * k, pt.y * k);
    }
  }
  p.closePath();
  return p;
};

/** Which side of its panel each cast member was last seen on, before each panel of the book. */
const sidesBefore = (book: Book) => {
  const seen: Record<string, Side> = {};
  const out = new Map<PanelSpec, Record<string, Side>>();
  for (const page of book.pages) {
    for (const row of page.rows) {
      for (const panel of row.panels) {
        out.set(panel, { ...seen });
        for (const place of placeSubjects(panel.shot)) {
          seen[place.subject.id] = place.x < W / 2 ? "l" : "r";
        }
      }
    }
  }
  return out;
};

/** What the letterer needs to know of a panel: where its faces, mouths and bodies landed on the page. */
/** The page's view of the cast: each one's build, and whether its body is the modelled one. */
const castOf = (episode: Episode) => (id: string) => {
  const look = LOOK_TABLE[episode.cast[id]?.look ?? ""];
  return { build: look ? buildOf(look) : FEMALE, modelled: bodyMode() === "3d" && look !== undefined && modelled(look) };
};

const lettersOf = (box: PanelBox, plan: Plan, lastSeen: Record<string, Side>, sheetW: number, k: number): PanelLetters => {
  const map = toPage(plan.view, box.box);
  const s = box.box.w / plan.view.w;
  const speakers: Speaker[] = [];
  const bodies: PanelLetters["bodies"] = [];
  // hands and what they hold are kept clear of words, as faces are; so is a driver's face behind his windscreen
  const keep: Face[] = drivenFaces.map((d) => ({ x: box.box.x + d.x / k, y: box.box.y + d.y / k, r: d.r / k, tag: `driver:${d.id}` }));
  const inPicture = (c: Pt, r: number) => !(c.x + r < box.box.x || c.x - r > box.box.x + box.box.w || c.y + r < box.box.y || c.y - r > box.box.y + box.box.h);
  for (const f of plan.figures) {
    if (f.fg || f.staged.subject.flags.includes("silhouette")) {
      continue;
    }
    for (const hand of f.hands) {
      const c = map(hand.x, hand.y);
      const r = hand.r * s;
      if (inPicture(c, r)) {
        keep.push({ x: c.x, y: c.y, r, tag: `hand:${f.id}` });
      }
    }
  }
  const held: Held[] = [];
  for (const prop of plan.props) {
    const e = PROP_EXTENT[prop.kind] ?? { r: 1, dy: 0 };
    const size = prop.u * (prop.u < 80 ? 1.35 : 1);
    const c = map(prop.x, prop.y + e.dy * size);
    const r = e.r * size * s;
    if (inPicture(c, r)) {
      const who = prop.holder.subject.id;
      keep.push({ x: c.x, y: c.y, r, tag: `prop:${prop.kind}:${who}` });
      if (HELD_KINDS.has(prop.kind) && prop.shown > 0.5) {
        held.push({ kind: prop.kind, x: c.x, y: c.y, r, who });
      }
    }
  }
  // story objects set about the room are kept clear as hands are, except what covers a floor
  for (const d of dressingPlaces(plan, box.spec)) {
    const b = dressingBox(d);
    const c = map(b.x, b.y);
    const r = b.r * s;
    if (b.keep && inPicture(c, r)) {
      keep.push({ x: c.x, y: c.y, r, tag: `dressing:${d.kind}` });
    }
  }
  for (const f of plan.figures) {
    const c = map(f.face.x, f.face.y);
    const r = f.face.r * s;
    // a face that is not in the picture at all does not need keeping clear
    if (c.x + r < box.box.x || c.x - r > box.box.x + box.box.w || c.y + r < box.box.y || c.y - r > box.box.y + box.box.h) {
      continue;
    }
    if (f.staged.subject.flags.includes("silhouette")) {
      continue;
    }
    speakers.push({ id: f.id, face: { x: c.x, y: c.y, r }, mouth: map(f.mouth.x, f.mouth.y), facing: f.facing });
    const a = map(f.body.x0, f.body.y0);
    const b = map(f.body.x1, f.body.y1);
    bodies.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y });
  }
  if (box.spec.object) {
    // the object of an insert is kept clear of words as a face is
    const o = objectKeep(box.spec.object, box.box.w, box.box.h);
    keep.push({ x: box.box.x + o.x, y: box.box.y + o.y, r: o.r, tag: `object:${box.spec.object.kind}` });
  }
  const lead = speakers[0];
  const backdrop = backdropOf(plan.shot);
  let action: Pt = { x: box.box.x + box.box.w * 0.5, y: box.box.y + box.box.h * 0.4 };
  if (lead && backdrop !== "beta") {
    const side = lead.facing || (lead.face.x < box.box.x + box.box.w / 2 ? 1 : -1);
    action = { x: lead.face.x + side * lead.face.r * 2.2, y: lead.face.y + lead.face.r * 1.2 };
  }
  return {
    index: box.index,
    poly: box.clip,
    box: box.box,
    safe: safeBoxOf(box.box, sheetW),
    speakers,
    bodies,
    // an object insert carries its SYSTEM words on the object itself
    letters: box.spec.object ? box.spec.letters.filter((l) => l.kind !== "system") : box.spec.letters,
    action,
    lastSeen,
    inset: box.host !== undefined,
    floating: box.spec.borderless,
    keep,
    held,
    sheetW,
    ...(box.spine === undefined ? {} : { gutter: { x0: box.spine - SPINE_WORDS, x1: box.spine + SPINE_WORDS } }),
  };
};

/** Frame lines on the edges that have them: the bleeding sides of a panel run off the page unframed. */
const drawFrame = (ctx: Ctx2D, box: PanelBox, k: number, mode: PageMode) => {
  ctx.save();
  ctx.strokeStyle = mode === "name" ? PENCIL : "#000000";
  ctx.lineWidth = (mode === "name" ? 2 : FRAME) * k;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  const pts = box.clip;
  for (const [i, inked] of box.inked.entries()) {
    if (!inked) {
      continue;
    }
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (!(a && b)) {
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(a.x * k, a.y * k);
    ctx.lineTo(b.x * k, b.y * k);
    ctx.stroke();
  }
  ctx.restore();
};

/** A note in the name, on a patch of paper so it reads over a panel that bleeds. */
const backed = (ctx: Ctx2D, text: string, x: number, y: number, color: string) => {
  const w = ctx.measureText(text).width;
  const h = Number.parseFloat(ctx.font.split("px")[0]?.split(" ").at(-1) ?? "16");
  const left = ctx.textAlign === "right" ? x - w : x;
  ctx.fillStyle = "rgba(253,252,248,0.88)";
  ctx.fillRect(left - 6, y - h * 0.7, w + 12, h * 1.4);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};

/** The name's notes: the page's side of the spread, panel numbers, and a mark where the reader turns the page. */
const drawNameMarks = (ctx: Ctx2D, book: Book, page: PageSpec, boxes: PanelBox[], k: number) => {
  const { number } = page;
  const sheetW = sheetWidth(page);
  // a spread is a left-hand page and the right-hand page after it, drawn as one sheet
  const right = page.spread || number % 2 === 1;
  ctx.save();
  ctx.scale(k, k);
  ctx.font = `800 20px ${SANS}`;
  ctx.textBaseline = "middle";
  // the header runs along the trim, in the strip no letter may use, so a page that bleeds keeps it clear
  ctx.textAlign = "right";
  ctx.font = `800 14px ${SANS}`;
  const facing = book.pages.some((p) => p.number === number + 1) ? ` · FACES P.${number + 1}` : "";
  let side = right ? "RIGHT-HAND PAGE" : `LEFT-HAND PAGE${facing}`;
  if (page.spread) {
    side = `DOUBLE-PAGE SPREAD · PP.${number}-${number + 1} · ONE PICTURE ACROSS THE GUTTER`;
  }
  backed(ctx, `${book.episode.title.toUpperCase()}  ·  NAME  ·  ${side}`, sheetW - 24, 15, PENCIL);
  if (page.spread) {
    // the spine: words keep off it, and so do faces
    ctx.strokeStyle = PENCIL;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    for (const x of [PAGE_W - SPINE_WORDS, PAGE_W + SPINE_WORDS]) {
      ctx.beginPath();
      ctx.moveTo(x, 34);
      ctx.lineTo(x, PAGE_H - 30);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.textAlign = "center";
    backed(ctx, "GUTTER", PAGE_W, PAGE_H - 30, PENCIL);
  }
  for (const box of boxes) {
    const corner = box.clip[0] ?? { x: box.box.x, y: box.box.y };
    const x = Math.max(22, Math.min(sheetW - 22, corner.x + 20));
    const y = Math.max(22, Math.min(PAGE_H - 22, corner.y + 20));
    ctx.font = `800 15px ${SANS}`;
    ctx.textAlign = "left";
    backed(ctx, noteOf(box.spec), x + 22, y, "#7a84a8");
    ctx.font = `800 20px ${SANS}`;
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = `900 18px ${SANS}`;
    ctx.fillText(String(box.index + 1), x, y + 1);
  }
  // the page numbers, big, at the outer feet
  ctx.fillStyle = PENCIL;
  ctx.font = `900 34px ${SANS}`;
  if (page.spread || !right) {
    ctx.textAlign = "left";
    ctx.fillText(`P.${number}`, 40, PAGE_H - MARGIN.bottom / 2);
  }
  if (right) {
    ctx.textAlign = "right";
    ctx.fillText(`P.${page.spread ? number + 1 : number}`, sheetW - 76, PAGE_H - MARGIN.bottom / 2);
    // a right-hand page ends on a turn: its last panel is the hook that makes the reader turn
    const last = boxes.filter((b) => b.spec.inset === undefined).at(-1);
    if (last) {
      ctx.strokeStyle = RED;
      ctx.lineWidth = 5;
      ctx.setLineDash([14, 8]);
      ctx.strokeRect(last.box.x + 6, last.box.y + 6, last.box.w - 12, last.box.h - 12);
      ctx.setLineDash([]);
    }
    ctx.fillStyle = RED;
    ctx.font = `900 24px ${SANS}`;
    ctx.textAlign = "right";
    ctx.fillText("PAGE TURN  ▶", sheetW - 170, PAGE_H - MARGIN.bottom / 2);
    ctx.beginPath();
    ctx.moveTo(sheetW, PAGE_H - 90);
    ctx.lineTo(sheetW - 60, PAGE_H);
    ctx.lineTo(sheetW, PAGE_H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};

/** The printed page number at the outer foot; a spread has one on each half. */
const FOLIO_PX = 24;

/** The bounding box of a placed letter, in page px. */
const letterBox = (p: Placed): Box => {
  const s = p.outline;
  const b = s.kind === "rect" ? { x: s.x, y: s.y, w: s.w, h: s.h } : { x: s.cx - s.a, y: s.cy - s.b, w: s.a * 2, h: s.b * 2 };
  return p.sub ? { x: Math.min(b.x, p.sub.x), y: Math.min(b.y, p.sub.y), w: Math.max(b.x + b.w, p.sub.x + p.sub.w) - Math.min(b.x, p.sub.x), h: Math.max(b.y + b.h, p.sub.y + p.sub.h) - Math.min(b.y, p.sub.y) } : b;
};

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * The printed page number, in the margin only: at the outer foot, else the
 * outer head, else the foot or head beside the spine, else in the outer side
 * margin level with the foot of the live area; never over a picture
 * (a bled one included) or a letter. A page with no clear margin prints no
 * number, as a full-bleed page in print does not.
 */
const drawFolio = (ctx: Ctx2D, page: PageSpec, k: number, boxes: PanelBox[], placed: Placed[]) => {
  const sheetW = sheetWidth(page);
  const numbers = page.spread ? [page.number, page.number + 1] : [page.number];
  const panels = page.rows.flatMap((r) => r.panels).filter((p) => p.inset === undefined);
  const taken = [...boxes.map((b) => b.box), ...placed.map(letterBox)];
  ctx.save();
  ctx.scale(k, k);
  // on a page gone black for a memory the number is printed white
  ctx.fillStyle = panels.length > 0 && panels.every((p) => p.flashback) ? "#ffffff" : "#000000";
  ctx.font = `700 ${FOLIO_PX}px ${FONT_COMIC}`;
  ctx.textBaseline = "middle";
  for (const number of numbers) {
    const right = number % 2 === 1;
    const half = page.spread && number !== page.number ? PAGE_W : 0;
    const tw = ctx.measureText(String(number)).width;
    const outerX = right ? half + PAGE_W - MARGIN.outer - tw : half + MARGIN.outer;
    const innerX = right ? half + MARGIN.inner : half + PAGE_W - MARGIN.inner - tw;
    const foot = PAGE_H - MARGIN.bottom / 2 + 4;
    const head = MARGIN.top / 2;
    const spots = [
      { x: page.spread ? (right ? sheetW - MARGIN.outer - tw : MARGIN.outer) : outerX, y: foot },
      { x: page.spread ? (right ? sheetW - MARGIN.outer - tw : MARGIN.outer) : outerX, y: head },
      { x: innerX, y: foot },
      { x: innerX, y: head },
      // in the outer side margin, level with the foot of the live area, when a bleed has taken the foot and head
      { x: right ? half + PAGE_W - (MARGIN.outer + tw) / 2 : half + (MARGIN.outer - tw) / 2, y: PAGE_H - MARGIN.bottom - FOLIO_PX },
    ];
    const pad = 8;
    const spot = spots.find((s) => !taken.some((t) => overlaps(t, { x: s.x - pad, y: s.y - FOLIO_PX / 2 - pad, w: tw + pad * 2, h: FOLIO_PX + pad * 2 })));
    if (!spot) {
      continue;
    }
    ctx.textAlign = "left";
    ctx.fillText(String(number), spot.x, spot.y);
  }
  ctx.restore();
};

/** The sheet a page number is printed on, counting a spread as its two pages. */
export const sheetOf = (book: Book, number: number) => book.pages.findIndex((p) => p.number === number || (p.spread && p.number + 1 === number));

/** Every page number in the book, a spread giving two. */
export const pageCount = (book: Book) => book.pages.reduce((n, p) => n + (p.spread ? 2 : 1), 0);

let picture: HTMLCanvasElement | null = null;

/**
 * A memory's tone, over its picture: dots on the screen's own pitch that are
 * fine in the middle and fatten toward the frame, so the panel sinks a tone
 * and darkens at its edges as a remembered thing does. In canvas pixels.
 */
const memoryTone = (ctx: Ctx2D, w: number, h: number, k: number) => {
  const pitch = DOT_PITCH * k;
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  ctx.fillStyle = "#000000";
  // a screen at 45 degrees, as the plates are
  const c = Math.SQRT1_2;
  const reach = Math.hypot(w, h) / 2;
  for (let a = -reach; a <= reach; a += pitch) {
    for (let b = -reach; b <= reach; b += pitch) {
      const x = cx + (a - b) * c;
      const y = cy + (a + b) * c;
      if (x < -pitch || y < -pitch || x > w + pitch || y > h + pitch) {
        continue;
      }
      const e = Math.min(1, Math.hypot((x - cx) / (w / 2), (y - cy) / (h / 2)) / Math.SQRT2);
      const cover = 0.1 + 0.34 * e ** 2;
      ctx.beginPath();
      ctx.arc(x, y, pitch * Math.sqrt(cover / Math.PI), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
};

/** The black round a memory: its gutters filled, out to the next panel's frame. */
const memoryGutters = (ctx: Ctx2D, boxes: PanelBox[], k: number, sheetW: number) => {
  const memories = boxes.filter((b) => b.spec.flashback && b.host === undefined);
  if (memories.length === 0) {
    return;
  }
  ctx.save();
  ctx.fillStyle = "#000000";
  if (memories.length === boxes.filter((b) => b.host === undefined).length) {
    // every panel a memory: the page goes black to the trim
    ctx.fillRect(0, 0, sheetW * k, PAGE_H * k);
  } else {
    for (const b of memories) {
      const g = GUTTER.row;
      ctx.fillRect((b.box.x - g) * k, (b.box.y - g) * k, (b.box.w + g * 2) * k, (b.box.h + g * 2) * k);
    }
  }
  ctx.restore();
};

/**
 * Draw one sheet of a book, `index` counting from 0: a page, or a double-page
 * spread twice a page's width. At `k` canvas pixels per page pixel. Final
 * pages print in the manga finish; a name is the same page roughed in pencil,
 * for an editor. Words that must be shown and found no room come back as
 * errors, naming the page and the panel.
 */
export const drawPage = (canvas: HTMLCanvasElement, book: Book, index: number, mode: PageMode, k: number, style = "manga"): Diagnostic[] => {
  // a printed page draws every outfit that has garments modelled, so no panel mixes drawn and modelled bodies
  modelAlso(GARMENTED);
  // ...and draws every head in the round, turned as the body and the flags turn it
  turnHeads(true);
  const diagnostics: Diagnostic[] = [];
  const page = book.pages[index];
  if (!page) {
    return diagnostics;
  }
  const sheetW = sheetWidth(page);
  canvas.width = Math.round(sheetW * k);
  canvas.height = Math.round(PAGE_H * k);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return diagnostics;
  }
  setStyle(style);
  setMangaScreen(DOT_PITCH * k, HALO * k);
  setLineFloor(style === "manga" ? LINE_FLOOR * k : 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = mode === "name" ? "#fdfcf8" : "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const boxes = layoutPage(page);
  if (mode === "final") {
    memoryGutters(ctx, boxes, k, sheetW);
  }
  const sides = sidesBefore(book);
  const panels: PanelLetters[] = [];
  if (!picture) {
    picture = document.createElement("canvas");
  }
  const pages = page.spread ? `Pages ${page.number}-${page.number + 1}` : `Page ${page.number}`;
  for (const box of boxes) {
    const { x, y, w, h } = box.box;
    const safe = safeBoxOf(box.box, sheetW);
    const words = textArea(box.spec);
    const room = {
      w,
      h,
      top: Math.max(0, safe.y - y),
      text: words.area,
      widest: Math.sqrt(words.largest),
      // a picture across the spine keeps its faces out of the gutter
      ...(box.spine === undefined ? {} : { gutter: { x0: (box.spine - SPINE_FACES - x) / w, x1: (box.spine + SPINE_FACES - x) / w } }),
    };
    const plan = planPanel(box.spec.shot, box.spec, w / h, room, castOf(book.episode));
    picture.width = Math.max(4, Math.ceil(w * k));
    picture.height = Math.max(4, Math.ceil(h * k));
    const where = `${pages}, panel ${box.index + 1}`;
    if (box.spec.object) {
      const shot = box.spec.shot;
      const rows = box.spec.letters.filter((l) => l.kind === "system").flatMap((l) => l.line.text.split(ROW_SPLIT));
      const night = shot.fx.includes("dark") || !(shot.location.endsWith("-dawn") || shot.location.includes("dentist"));
      for (const note of drawObjectPanel(picture, box.spec.object, shot.location, night, rows, k, shot.fx)) {
        diagnostics.push({ level: "warn", message: `${where}: ${note}` });
      }
    } else {
      const small = probeText(k, () => drawPicture(picture as HTMLCanvasElement, book.episode, plan, mode, k, box.spec));
      if (small.length > 0) {
        diagnostics.push({
          level: "warn",
          message: `${where}: words painted into the art come out under ${(MIN_TEXT * PHONE_SCALE).toFixed(0)} px on a 540 px page: ${small.join(", ")}`,
        });
      }
    }
    const memory = box.spec.flashback && mode === "final";
    if (memory) {
      const pc = picture.getContext("2d");
      if (pc) {
        memoryTone(pc, picture.width, picture.height, k);
      }
    }
    if (box.host !== undefined) {
      // an inset cuts its own gutter out of the panel under it
      ctx.fillStyle = mode === "name" ? "#fdfcf8" : memory ? "#000000" : "#ffffff";
      ctx.fillRect((x - GUTTER.inset) * k, (y - GUTTER.inset) * k, (w + GUTTER.inset * 2) * k, (h + GUTTER.inset * 2) * k);
    }
    ctx.save();
    ctx.clip(pathOf(box.clip, k));
    if (memory) {
      // a memory is a little soft
      ctx.filter = `blur(${(0.55 * k).toFixed(2)}px)`;
    }
    ctx.drawImage(picture, x * k, y * k, picture.width, picture.height);
    ctx.restore();
    if (memory && !box.spec.borderless) {
      // a fine white rule round it, so its edge holds against the black
      ctx.save();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = (FRAME + 5) * k;
      ctx.stroke(pathOf(box.clip, k));
      ctx.restore();
    }
    drawFrame(ctx, box, k, mode);
    panels.push(lettersOf(box, plan, sides.get(box.spec) ?? {}, sheetW, k));
  }
  ctx.save();
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const placed = placeLetters(
    ctx,
    panels,
    (message) => diagnostics.push({ level: "warn", message: `${pages}: ${message}` }),
    (message) => diagnostics.push({ level: "error", message: `${pages}: ${message}` })
  );
  drawLetters(ctx, placed, mode);
  ctx.restore();
  if (mode === "name") {
    drawNameMarks(ctx, book, page, boxes, k);
  } else {
    drawFolio(ctx, page, k, boxes, placed);
  }
  return diagnostics;
};

export { PAGE_H, PAGE_W };
