import type { PageSpec, PanelSpec, Side } from "./types";

/**
 * A page is B5 / A-series proportioned, 1:1.414, read left to right. Page 1
 * is a right-hand page, so odd pages have the spine on their left and even
 * pages on their right; the margin on the spine side is the widest of the
 * side margins, as a bound book needs.
 *
 * A spread is laid out as one sheet two pages wide: a left-hand page and the
 * right-hand page facing it, the gutter (the spine) down its middle. Its live
 * area runs from one outer margin to the other; a panel either crosses the
 * gutter (one picture across both pages) or stops at the spine margin.
 */
export const PAGE_W = 1200;
export const PAGE_H = 1697;
export const MARGIN = { top: 82, bottom: 104, outer: 70, inner: 96 };
/** Between rows the gutter is wide; between panels in a row it is narrow, so a row reads as one strip. */
export const GUTTER = { row: 30, col: 13, stack: 22, inset: 11 };
/** How far a slanted gutter leans: across a row's height, or across the page's width. */
const LEAN = 0.17;
const SLOPE = 0.075;
/** Past the paper's edge, so a bleed has nothing to show at the trim. */
const OVER = 24;
/** A gutter between panels this near the spine of a spread is moved onto it, so each panel stops at its own page's spine margin. */
const SNAP = 150;

/** How wide a sheet is: a page, or two for a spread. */
export const sheetWidth = (page: { spread: boolean }) => (page.spread ? PAGE_W * 2 : PAGE_W);

export type Pt = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

export type PanelBox = {
  spec: PanelSpec;
  /** the frame, clockwise from the top left */
  poly: Pt[];
  /** the picture's extent: the frame, run off the page where it bleeds */
  clip: Pt[];
  /** the bounding box of `clip` */
  box: Box;
  /** for each edge of `poly` (top, right, bottom, left), whether a frame line is inked on it */
  inked: boolean[];
  bleeds: Side[];
  /** the panel an inset sits over */
  host?: number;
  index: number;
  /** a spread's spine, in sheet pixels, when the panel runs across it */
  spine?: number;
};

/** y = a + m (x - PAGE_W/2): a line across the page. */
type Across = { a: number; m: number };
/** x = b + k (y - c): a line down the page. */
type Down = { b: number; k: number; c: number };

const meet = (h: Across, v: Down): Pt => {
  // x = b + k (a + m (x - X) - c)
  const X = PAGE_W / 2;
  const x = (v.b + v.k * (h.a - h.m * X - v.c)) / (1 - v.k * h.m);
  return { x, y: h.a + h.m * (x - X) };
};

/** The same line moved `d` px down (or along x for a line down the page), measured square to the line. */
const shiftAcross = (h: Across, d: number): Across => ({ a: h.a + d * Math.hypot(1, h.m), m: h.m });
const shiftDown = (v: Down, d: number): Down => ({ ...v, b: v.b + d * Math.hypot(1, v.k) });

export const boxOf = (pts: Pt[]): Box => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

/** The live area: inside the margins, with the wide one on the spine side; a spread's runs from outer margin to outer margin. */
export const liveArea = (number: number, spread = false): Box => {
  if (spread) {
    return { x: MARGIN.outer, y: MARGIN.top, w: PAGE_W * 2 - MARGIN.outer * 2, h: PAGE_H - MARGIN.top - MARGIN.bottom };
  }
  const right = number % 2 === 1;
  const left = right ? MARGIN.inner : MARGIN.outer;
  const rightM = right ? MARGIN.outer : MARGIN.inner;
  return { x: left, y: MARGIN.top, w: PAGE_W - left - rightM, h: PAGE_H - MARGIN.top - MARGIN.bottom };
};

/** Shares that were not given split what is left between them. */
const shares = (given: (number | undefined)[]) => {
  const fixed = given.reduce<number>((s, v) => s + (v ?? 0), 0);
  const free = given.filter((v) => v === undefined).length;
  const each = free > 0 ? Math.max(0.05, (1 - fixed) / free) : 0;
  const raw = given.map((v) => v ?? each);
  const sum = raw.reduce((s, v) => s + v, 0) || 1;
  return raw.map((v) => v / sum);
};

type Cell = { spec: PanelSpec; top: Across; bottom: Across; left: Down; right: Down; edges: Record<Side, boolean> };

/**
 * Where every panel of a page goes. Rows stack down the live area with the
 * wide gutter between them; panels share a row with the narrow one; a panel
 * marked `under` stacks under the one before it in the same column; an inset
 * sits over a corner of the panel before it.
 */
export const layoutPage = (page: PageSpec): PanelBox[] => {
  const live = liveArea(page.number, page.spread);
  const sheetW = sheetWidth(page);
  const rows = page.rows;
  const heights = shares(rows.map((r) => r.height));
  const usable = live.h - GUTTER.row * (rows.length - 1);
  const cells: Cell[] = [];
  const insets: PanelSpec[] = [];
  const hosts = new Map<PanelSpec, PanelSpec>();
  let y = live.y;
  let lastPlain: PanelSpec | null = null;
  const pageTop: Across = { a: live.y, m: 0 };
  const pageBottom: Across = { a: live.y + live.h, m: 0 };
  let top = pageTop;
  for (const [ri, row] of rows.entries()) {
    const h = usable * (heights[ri] ?? 0);
    const isLast = ri === rows.length - 1;
    // the gutter under the row: its centre line, which may slant
    const under: Across = isLast ? pageBottom : { a: y + h + GUTTER.row / 2, m: row.slope * SLOPE };
    const bottom = isLast ? pageBottom : shiftAcross(under, -GUTTER.row / 2);
    const mid = y + h / 2;
    // the columns: one per panel that is neither stacked nor inset
    const columns: PanelSpec[][] = [];
    for (const panel of row.panels) {
      if (panel.inset) {
        insets.push(panel);
        if (lastPlain) {
          hosts.set(panel, lastPlain);
        }
        continue;
      }
      lastPlain = panel;
      const column = columns.at(-1);
      if (panel.under && column) {
        column.push(panel);
      } else {
        columns.push([panel]);
      }
    }
    const widths = shares(columns.map((c) => c[0]?.width));
    const usableW = live.w - GUTTER.col * (columns.length - 1);
    let x = live.x;
    let left: Down = { b: live.x, k: 0, c: mid };
    for (const [ci, column] of columns.entries()) {
      const w = usableW * (widths[ci] ?? 0);
      const lastCol = ci === columns.length - 1;
      let cut: Down = { b: x + w + GUTTER.col / 2, k: row.lean * LEAN, c: mid };
      // on a spread, a gutter near the spine goes onto it, as wide as the two pages' spine margins
      let gap = GUTTER.col;
      if (page.spread && Math.abs(cut.b - PAGE_W) < SNAP) {
        cut = { b: PAGE_W, k: 0, c: mid };
        gap = MARGIN.inner * 2;
      }
      const right = lastCol ? { b: live.x + live.w, k: 0, c: mid } : shiftDown(cut, -gap / 2);
      // a stack splits the column with flat gutters
      const stackH = shares(column.map((p, i) => (i === 0 ? p.height : p.height)));
      const colTop = top;
      let cellTop = colTop;
      let sy = 0;
      for (const [si, panel] of column.entries()) {
        const lastInStack = si === column.length - 1;
        const span = (h - GUTTER.stack * (column.length - 1)) * (stackH[si] ?? 1);
        sy += span;
        const cellBottom: Across = lastInStack ? bottom : { a: y + sy + (si * GUTTER.stack), m: 0 };
        cells.push({
          spec: panel,
          top: cellTop,
          bottom: cellBottom,
          left,
          right,
          edges: { t: ri === 0 && si === 0, b: isLast && lastInStack, l: ci === 0, r: lastCol },
        });
        cellTop = { a: y + sy + si * GUTTER.stack + GUTTER.stack, m: 0 };
      }
      left = shiftDown(cut, gap / 2);
      x = cut.b + gap / 2;
    }
    top = isLast ? pageBottom : shiftAcross(under, GUTTER.row / 2);
    y += h + GUTTER.row;
  }
  const out: PanelBox[] = [];
  const indexOf = new Map<PanelSpec, number>();
  for (const cell of cells) {
    const poly = [meet(cell.top, cell.left), meet(cell.top, cell.right), meet(cell.bottom, cell.right), meet(cell.bottom, cell.left)];
    const wants = (side: Side) => cell.spec.bleed.includes(side) || (cell.spec.bleedAll && cell.edges[side]);
    const bleeds = (["t", "r", "b", "l"] as Side[]).filter(wants);
    // run each bleeding side out past the paper's edge
    const top = bleeds.includes("t") ? { a: -OVER, m: 0 } : cell.top;
    const bottom = bleeds.includes("b") ? { a: PAGE_H + OVER, m: 0 } : cell.bottom;
    const left = bleeds.includes("l") ? { b: -OVER, k: 0, c: 0 } : cell.left;
    const right = bleeds.includes("r") ? { b: sheetW + OVER, k: 0, c: 0 } : cell.right;
    const clip = [meet(top, left), meet(top, right), meet(bottom, right), meet(bottom, left)];
    const frame = !cell.spec.borderless;
    const box = boxOf(clip);
    indexOf.set(cell.spec, out.length);
    out.push({
      spec: cell.spec,
      poly: clip,
      clip,
      box,
      inked: [frame && !bleeds.includes("t"), frame && !bleeds.includes("r"), frame && !bleeds.includes("b"), frame && !bleeds.includes("l")],
      bleeds,
      index: 0,
      ...(page.spread && box.x < PAGE_W - MARGIN.inner && box.x + box.w > PAGE_W + MARGIN.inner ? { spine: PAGE_W } : {}),
    });
  }
  for (const panel of insets) {
    const host = hosts.get(panel);
    const hostAt = host ? indexOf.get(host) : undefined;
    const hostBox = hostAt === undefined ? null : out[hostAt];
    if (!(hostBox && panel.inset)) {
      continue;
    }
    // inside the host's frame on the page: a bleeding host still has its inset on the paper
    const frame = boxOf(hostBox.poly.map((p) => ({ x: Math.min(sheetW - MARGIN.outer * 0.6, Math.max(MARGIN.outer * 0.6, p.x)), y: Math.min(PAGE_H - MARGIN.bottom * 0.6, Math.max(MARGIN.top * 0.6, p.y)) })));
    const w = frame.w * panel.inset.w;
    const h = frame.h * (panel.inset.h ?? panel.inset.w);
    const pad = 22;
    const corner = panel.inset.corner;
    const x = corner.endsWith("l") ? frame.x + pad : frame.x + frame.w - pad - w;
    const yy = corner.startsWith("t") ? frame.y + pad : frame.y + frame.h - pad - h;
    const poly = [
      { x, y: yy },
      { x: x + w, y: yy },
      { x: x + w, y: yy + h },
      { x, y: yy + h },
    ];
    indexOf.set(panel, out.length);
    out.push({ spec: panel, poly, clip: poly, box: boxOf(poly), inked: [true, true, true, true], bleeds: [], host: hostAt, index: 0 });
  }
  // reading order is script order: rows top to bottom, panels left to right, an inset after its host
  const order = page.rows.flatMap((r) => r.panels);
  const sorted = order.map((p) => out[indexOf.get(p) ?? -1]).filter((p): p is PanelBox => Boolean(p));
  for (const [i, p] of sorted.entries()) {
    p.index = i;
  }
  for (const p of sorted) {
    if (p.host !== undefined) {
      const hostPanel = out[p.host];
      p.host = hostPanel ? hostPanel.index : undefined;
    }
  }
  return sorted;
};

/** Is a point inside a convex polygon given clockwise (in screen space)? */
export const inside = (poly: Pt[], p: Pt, margin = 0) => {
  for (const [i, a] of poly.entries()) {
    const b = poly[(i + 1) % poly.length] ?? a;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const len = Math.hypot(ex, ey) || 1;
    // clockwise on screen: the inside is to the right of each edge
    const cross = (ex * (p.y - a.y) - ey * (p.x - a.x)) / len;
    if (cross < margin) {
      return false;
    }
  }
  return true;
};

/** Where a ray from inside the polygon leaves it. */
export const exitPoint = (poly: Pt[], from: Pt, dir: Pt): Pt => {
  let best = Number.POSITIVE_INFINITY;
  for (const [i, a] of poly.entries()) {
    const b = poly[(i + 1) % poly.length] ?? a;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const den = dir.x * ey - dir.y * ex;
    if (Math.abs(den) < 1e-9) {
      continue;
    }
    const t = ((a.x - from.x) * ey - (a.y - from.y) * ex) / den;
    const s = ((a.x - from.x) * dir.y - (a.y - from.y) * dir.x) / den;
    if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6) {
      best = Math.min(best, t);
    }
  }
  if (!Number.isFinite(best)) {
    return from;
  }
  return { x: from.x + dir.x * best, y: from.y + dir.y * best };
};
