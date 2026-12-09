import { placeSubjects, W } from "../engine/layout";
import { FEMALE, MALE } from "../engine/rig";
import type { Diagnostic, Episode } from "../engine/types";
import { bodyMode } from "../render/body-mode";
import { modelAlso, modelled } from "../render/body3d/index";
import { GARMENTED } from "../render/body3d/outfit";
import { setLineFloor } from "../render/cel";
import { LOOK_TABLE } from "../render/looks";
import { setMangaScreen, setStyle } from "../render/style";
import { FONT_COMIC } from "../render/text";
import { type Plan, PROP_EXTENT, planPanel, toPage } from "./frame";
import { GUTTER, layoutPage, MARGIN, PAGE_H, PAGE_W, type PanelBox, type Pt } from "./geometry";
import { drawLetters, type Face, type PanelLetters, placeLetters, safeBoxOf, type Speaker, textArea } from "./letter";
import { backdropOf, drawPicture, noteOf } from "./picture";
import type { Book, PanelSpec, Side } from "./types";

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
  return { build: look?.male ? MALE : FEMALE, modelled: bodyMode() === "3d" && look !== undefined && modelled(look) };
};

const lettersOf = (box: PanelBox, plan: Plan, lastSeen: Record<string, Side>): PanelLetters => {
  const map = toPage(plan.view, box.box);
  const s = box.box.w / plan.view.w;
  const speakers: Speaker[] = [];
  const bodies: PanelLetters["bodies"] = [];
  // hands and what they hold are kept clear of words, as faces are
  const keep: Face[] = [];
  const inPicture = (c: Pt, r: number) => !(c.x + r < box.box.x || c.x - r > box.box.x + box.box.w || c.y + r < box.box.y || c.y - r > box.box.y + box.box.h);
  for (const f of plan.figures) {
    if (f.fg || f.staged.subject.flags.includes("silhouette")) {
      continue;
    }
    for (const hand of f.hands) {
      const c = map(hand.x, hand.y);
      const r = hand.r * s;
      if (inPicture(c, r)) {
        keep.push({ x: c.x, y: c.y, r });
      }
    }
  }
  for (const prop of plan.props) {
    const e = PROP_EXTENT[prop.kind] ?? { r: 1, dy: 0 };
    const size = prop.u * (prop.u < 80 ? 1.35 : 1);
    const c = map(prop.x, prop.y + e.dy * size);
    const r = e.r * size * s;
    if (inPicture(c, r)) {
      keep.push({ x: c.x, y: c.y, r });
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
    safe: safeBoxOf(box.box),
    speakers,
    bodies,
    letters: box.spec.letters,
    action,
    lastSeen,
    inset: box.host !== undefined,
    keep,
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
const drawNameMarks = (ctx: Ctx2D, book: Book, number: number, boxes: PanelBox[], k: number) => {
  const right = number % 2 === 1;
  ctx.save();
  ctx.scale(k, k);
  ctx.font = `800 20px ${SANS}`;
  ctx.textBaseline = "middle";
  // the header runs along the trim, in the strip no letter may use, so a page that bleeds keeps it clear
  ctx.textAlign = "right";
  ctx.font = `800 14px ${SANS}`;
  const spread = book.pages.some((p) => p.number === number + 1) ? ` · SPREAD WITH P.${number + 1}` : "";
  const side = right ? "RIGHT-HAND PAGE" : `LEFT-HAND PAGE${spread}`;
  backed(ctx, `${book.episode.title.toUpperCase()}  ·  NAME  ·  ${side}`, PAGE_W - 24, 15, PENCIL);
  for (const box of boxes) {
    const corner = box.clip[0] ?? { x: box.box.x, y: box.box.y };
    const x = Math.max(22, Math.min(PAGE_W - 22, corner.x + 20));
    const y = Math.max(22, Math.min(PAGE_H - 22, corner.y + 20));
    ctx.font = `800 15px ${SANS}`;
    ctx.textAlign = "left";
    backed(ctx, noteOf(box.spec.shot), x + 22, y, "#7a84a8");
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
  // the page number, big, at the outer foot
  ctx.fillStyle = PENCIL;
  ctx.font = `900 34px ${SANS}`;
  ctx.textAlign = right ? "right" : "left";
  ctx.fillText(`P.${number}`, right ? PAGE_W - 76 : 40, PAGE_H - MARGIN.bottom / 2);
  if (right) {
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
    ctx.fillText("PAGE TURN  ▶", PAGE_W - 170, PAGE_H - MARGIN.bottom / 2);
    ctx.beginPath();
    ctx.moveTo(PAGE_W, PAGE_H - 90);
    ctx.lineTo(PAGE_W - 60, PAGE_H);
    ctx.lineTo(PAGE_W, PAGE_H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};

const drawFolio = (ctx: Ctx2D, number: number, k: number) => {
  const right = number % 2 === 1;
  ctx.save();
  ctx.scale(k, k);
  ctx.fillStyle = "#000000";
  ctx.font = `700 22px ${FONT_COMIC}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = right ? "right" : "left";
  ctx.fillText(String(number), right ? PAGE_W - MARGIN.outer : MARGIN.outer, PAGE_H - MARGIN.bottom / 2 + 4);
  ctx.restore();
};

let picture: HTMLCanvasElement | null = null;

/**
 * Draw one page of a book, `index` counting from 0, at `k` canvas pixels per
 * page pixel. Final pages print in the manga finish; a name is the same page
 * roughed in pencil, for an editor.
 */
export const drawPage = (canvas: HTMLCanvasElement, book: Book, index: number, mode: PageMode, k: number, style = "manga"): Diagnostic[] => {
  // a printed page draws every outfit that has garments modelled, so no panel mixes drawn and modelled bodies
  modelAlso(GARMENTED);
  const diagnostics: Diagnostic[] = [];
  const page = book.pages[index];
  canvas.width = Math.round(PAGE_W * k);
  canvas.height = Math.round(PAGE_H * k);
  const ctx = canvas.getContext("2d");
  if (!(ctx && page)) {
    return diagnostics;
  }
  setStyle(style);
  setMangaScreen(DOT_PITCH * k, HALO * k);
  setLineFloor(style === "manga" ? LINE_FLOOR * k : 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = mode === "name" ? "#fdfcf8" : "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const boxes = layoutPage(page);
  const sides = sidesBefore(book);
  const panels: PanelLetters[] = [];
  if (!picture) {
    picture = document.createElement("canvas");
  }
  for (const box of boxes) {
    const { x, y, w, h } = box.box;
    const safe = safeBoxOf(box.box);
    const words = textArea(box.spec);
    const room = { w, h, top: Math.max(0, safe.y - y), text: words.area, widest: Math.sqrt(words.largest) };
    const plan = planPanel(box.spec.shot, box.spec, w / h, room, castOf(book.episode));
    picture.width = Math.max(4, Math.ceil(w * k));
    picture.height = Math.max(4, Math.ceil(h * k));
    drawPicture(picture, book.episode, plan, mode, k, box.spec.borderless);
    if (box.host !== undefined) {
      // an inset cuts its own gutter out of the panel under it
      ctx.fillStyle = mode === "name" ? "#fdfcf8" : "#ffffff";
      ctx.fillRect((x - GUTTER.inset) * k, (y - GUTTER.inset) * k, (w + GUTTER.inset * 2) * k, (h + GUTTER.inset * 2) * k);
    }
    ctx.save();
    ctx.clip(pathOf(box.clip, k));
    ctx.drawImage(picture, x * k, y * k, picture.width, picture.height);
    ctx.restore();
    drawFrame(ctx, box, k, mode);
    panels.push(lettersOf(box, plan, sides.get(box.spec) ?? {}));
  }
  ctx.save();
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const placed = placeLetters(ctx, panels, (message) => diagnostics.push({ level: "warn", message: `Page ${page.number}: ${message}` }));
  drawLetters(ctx, placed, mode);
  ctx.restore();
  if (mode === "name") {
    drawNameMarks(ctx, book, page.number, boxes, k);
  } else {
    drawFolio(ctx, page.number, k);
  }
  return diagnostics;
};

export { PAGE_H, PAGE_W };
