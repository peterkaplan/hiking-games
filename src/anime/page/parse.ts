import { parseScript } from "../engine/parse";
import type { Diagnostic, Line, Shot } from "../engine/types";
import { SPECIAL_SPEAKERS } from "../engine/vocab";
import type { Book, Corner, LetterKind, LetterSpec, PageSpec, PanelSpec, RowSpec, Side } from "./types";

/**
 * Page scripts: the shot script with page breaks, rows and panel layout.
 *
 *   === PAGE                       a new page
 *   --- 40% /  bottom\             a new row, 40% of the page; its gutters lean like /, the gutter under it falls like \
 *   > road | WS goro(tired) | speedlines | 60% bleed zoom=1.2 focus=goro
 *   GORO (shout, @tr): WAIT!
 *
 * Every shot line is a panel; the words after its last `|` that are all
 * panel words lay it out. Everything else is read by the shot parser, so a
 * page script is also a shot script with its page markup taken out.
 */

const PAGE_RE = /^===\s*(?:PAGE\b.*)?$/i;
const ROW_RE = /^---(.*)$/;
const LINE_RE = /^([A-Za-z][\w .'-]*?)\s*(?:\(([^)]*)\))?\s*(?:\[([^\]]*)\])?\s*:\s*(.+)$/;
const PERCENT_RE = /^(\d+(?:\.\d+)?)%$/;
const SIZE_RE = /^([wh])=(\d+(?:\.\d+)?)%$/;
const BLEED_RE = /^bleed(?:-([tblr]+))?$/;
const INSET_RE = /^inset(?:-(tl|tr|bl|br))?$/;
const ZOOM_RE = /^zoom=(\d+(?:\.\d+)?)$/;
const FOCUS_RE = /^focus=(?:(-?\d*\.?\d+),(-?\d*\.?\d+)|(\w+))$/;
const AT_RE = /^at=(\d+(?:\.\d+)?)$/;
const SPOT_RE = /^@(-?\d*\.?\d+),(-?\d*\.?\d+)$/;
const TOKEN_RE = /@-?\d*\.?\d+,-?\d*\.?\d+|[^\s,]+/g;
const WORDS_RE = /\s+/;
const OFF_RE = /^off(?:-([tblr]))?$/;

/** Named spots for a letter, as fractions of the panel's box. */
const SPOTS: Record<string, { x: number; y: number }> = {
  "@tl": { x: 0.2, y: 0.14 },
  "@t": { x: 0.5, y: 0.12 },
  "@tr": { x: 0.8, y: 0.14 },
  "@l": { x: 0.18, y: 0.5 },
  "@c": { x: 0.5, y: 0.5 },
  "@r": { x: 0.82, y: 0.5 },
  "@bl": { x: 0.2, y: 0.86 },
  "@b": { x: 0.5, y: 0.88 },
  "@br": { x: 0.8, y: 0.86 },
};

const THOUGHT_WORDS = new Set(["thought", "th", "think", "thinks", "inner", "vo", "v.o"]);
const SCALES: Record<string, number> = { small: 0.7, big: 1.35, huge: 1.75 };

const isPanelWord = (w: string) =>
  PERCENT_RE.test(w) ||
  SIZE_RE.test(w) ||
  BLEED_RE.test(w) ||
  INSET_RE.test(w) ||
  ZOOM_RE.test(w) ||
  FOCUS_RE.test(w) ||
  AT_RE.test(w) ||
  w === "borderless" ||
  w === "under";

const newPanel = (src: number): Omit<PanelSpec, "shot"> => ({ under: false, bleed: [], bleedAll: false, borderless: false, letters: [], src });

/** Read one panel word into the panel. */
const readPanelWord = (panel: Omit<PanelSpec, "shot">, w: string) => {
  const pct = PERCENT_RE.exec(w);
  if (pct) {
    const v = Number(pct[1]) / 100;
    if (panel.inset) {
      panel.inset.w = v;
    } else if (panel.under) {
      panel.height = v;
    } else {
      panel.width = v;
    }
    return;
  }
  const size = SIZE_RE.exec(w);
  if (size) {
    const v = Number(size[2]) / 100;
    if (size[1] === "w") {
      if (panel.inset) {
        panel.inset.w = v;
      } else {
        panel.width = v;
      }
    } else if (panel.inset) {
      panel.inset.h = v;
    } else {
      panel.height = v;
    }
    return;
  }
  const bleed = BLEED_RE.exec(w);
  if (bleed) {
    if (bleed[1]) {
      panel.bleed.push(...(bleed[1].split("") as Side[]));
    } else {
      panel.bleedAll = true;
    }
    return;
  }
  const inset = INSET_RE.exec(w);
  if (inset) {
    panel.inset = { corner: (inset[1] ?? "br") as Corner, w: panel.inset?.w ?? 0.36 };
    return;
  }
  const zoom = ZOOM_RE.exec(w);
  if (zoom) {
    panel.zoom = Number(zoom[1]);
    return;
  }
  const focus = FOCUS_RE.exec(w);
  if (focus) {
    panel.focus = focus[3] ? focus[3].toLowerCase() : { x: Number(focus[1]), y: Number(focus[2]) };
    return;
  }
  const at = AT_RE.exec(w);
  if (at) {
    panel.at = Number(at[1]);
    return;
  }
  if (w === "borderless") {
    panel.borderless = true;
  } else if (w === "under") {
    panel.under = true;
  }
};

/** Split a shot line into the part the shot parser reads and the panel words. */
const splitHeader = (text: string, panel: Omit<PanelSpec, "shot">, warn: (m: string) => void) => {
  const parts = text.slice(1).split("|");
  const keep: string[] = [];
  for (const [i, part] of parts.entries()) {
    const words = part.trim().split(WORDS_RE).filter(Boolean);
    const layout = i > 0 && words.length > 0 && words.some(isPanelWord);
    if (!layout) {
      keep.push(part);
      continue;
    }
    // `under` and `inset` change what a bare percentage means, so they are read first
    for (const w of words.filter((x) => x === "under" || INSET_RE.test(x))) {
      readPanelWord(panel, w);
    }
    for (const w of words) {
      if (w === "under" || INSET_RE.test(w)) {
        continue;
      }
      if (isPanelWord(w)) {
        readPanelWord(panel, w);
      } else {
        warn(`"${w}" is not a panel word I know (sizes like 40%, bleed, borderless, inset-br, under, zoom=1.3, focus=name, at=1.2). It will be ignored.`);
      }
    }
  }
  return `>${keep.join("|")}`;
};

const KIND_OF_SPECIAL: Record<string, LetterKind | null> = {
  narr: "narr",
  tag: "tag",
  system: "system",
  sfx: "sfx",
  big: "big",
  snd: null,
};

type PendingLetter = Omit<LetterSpec, "line" | "kind"> & { kind: LetterKind | null };

/** Read a line's parenthesis: how it is lettered and where, and what the shot parser still needs to see. */
const readLine = (m: RegExpExecArray, src: number): { text: string; letter: PendingLetter } => {
  const speaker = (m[1] ?? "").trim();
  const special = SPECIAL_SPEAKERS[speaker.toUpperCase()];
  const words = (m[2] ?? "").match(TOKEN_RE) ?? [];
  const letter: PendingLetter = { kind: special ? (KIND_OF_SPECIAL[special] ?? null) : "speech", scale: 1, src };
  let thought = false;
  for (const raw of words) {
    const w = raw.toLowerCase();
    const off = OFF_RE.exec(w);
    const spot = SPOT_RE.exec(w);
    if (THOUGHT_WORDS.has(w)) {
      thought = true;
      letter.kind = "thought";
    } else if (w === "shout" || w === "yell") {
      letter.kind = "shout";
    } else if (w === "whisper") {
      letter.kind = "whisper";
    } else if (off) {
      letter.off = (off[1] as Side | undefined) ?? "auto";
    } else if (spot) {
      letter.at = { x: Number(spot[1]), y: Number(spot[2]) };
    } else if (w in SPOTS) {
      letter.at = SPOTS[w];
    } else if (w in SCALES) {
      letter.scale = SCALES[w] ?? 1;
    }
  }
  const direction = m[3] ? ` [${m[3]}]` : "";
  const text = `${speaker}${thought ? " (thought)" : ""}${direction}: ${m[4] ?? ""}`;
  return { text, letter };
};

/** Make a new row if the panel has none to go in, and a new page if the row has none. */
const ensureRow = (pages: PageSpec[], src: number): RowSpec => {
  let page = pages.at(-1);
  if (!page) {
    page = { number: pages.length + 1, rows: [], src };
    pages.push(page);
  }
  let row = page.rows.at(-1);
  if (!row) {
    row = { lean: 0, slope: 0, panels: [], src };
    page.rows.push(row);
  }
  return row;
};

const readRow = (rest: string, src: number, warn: (m: string) => void): RowSpec => {
  const row: RowSpec = { lean: 0, slope: 0, panels: [], src };
  for (const w of rest.trim().split(WORDS_RE).filter(Boolean)) {
    const pct = PERCENT_RE.exec(w);
    if (pct) {
      row.height = Number(pct[1]) / 100;
    } else if (w === "/") {
      row.lean = -1;
    } else if (w === "\\") {
      row.lean = 1;
    } else if (w === "bottom/") {
      row.slope = -1;
    } else if (w === "bottom\\") {
      row.slope = 1;
    } else {
      warn(`"${w}" is not a row word I know (a height like 40%, / or \\ for leaning gutters, bottom/ or bottom\\ for a slanted gutter under the row).`);
    }
  }
  return row;
};

export const parsePages = (source: string): Book => {
  const rows = source.split("\n");
  const shotText: string[] = [];
  const pages: PageSpec[] = [];
  const diagnostics: Diagnostic[] = [];
  const panels: Omit<PanelSpec, "shot">[] = [];
  const letters = new Map<number, PendingLetter>();
  let inShot = false;
  for (const [i, row] of rows.entries()) {
    const src = i + 1;
    const text = row.trim();
    const warn = (message: string) => diagnostics.push({ level: "warn", line: src, message });
    if (PAGE_RE.test(text)) {
      pages.push({ number: pages.length + 1, rows: [], src });
      shotText.push("");
      continue;
    }
    const rowMatch = ROW_RE.exec(text);
    if (rowMatch && !text.startsWith("----")) {
      if (pages.length === 0) {
        pages.push({ number: 1, rows: [], src });
      }
      pages.at(-1)?.rows.push(readRow(rowMatch[1] ?? "", src, warn));
      shotText.push("");
      continue;
    }
    if (text.startsWith(">")) {
      const panel = newPanel(src);
      const header = splitHeader(text, panel, warn);
      panels.push(panel);
      ensureRow(pages, src).panels.push(panel as PanelSpec);
      shotText.push(header);
      inShot = true;
      continue;
    }
    const line = inShot && !text.startsWith("#") && !text.startsWith("//") ? LINE_RE.exec(text) : null;
    if (line) {
      const read = readLine(line, src);
      letters.set(src, read.letter);
      shotText.push(read.text);
      continue;
    }
    shotText.push(row);
  }
  const episode = parseScript(shotText.join("\n"));
  diagnostics.push(...episode.diagnostics);
  if (episode.shots.length !== panels.length) {
    diagnostics.push({ level: "error", message: `Read ${panels.length} panels but ${episode.shots.length} shots: a shot line was not understood.` });
  }
  for (const [i, panel] of panels.entries()) {
    const shot = episode.shots[i] as Shot | undefined;
    if (!shot) {
      continue;
    }
    (panel as PanelSpec).shot = shot;
    panel.letters = [];
    for (const line of shot.lines) {
      const pending = letters.get(line.src);
      const kind = pending?.kind ?? kindOf(line);
      if (!kind) {
        continue;
      }
      panel.letters.push({ ...(pending ?? { scale: 1, src: line.src }), kind, line } as LetterSpec);
    }
  }
  // a page with nothing on it is a slip of the pen, not a blank page
  const kept = pages.filter((p) => p.rows.some((r) => r.panels.length > 0));
  for (const [i, page] of kept.entries()) {
    page.number = i + 1;
    page.rows = page.rows.filter((r) => r.panels.length > 0);
  }
  return { episode, pages: kept, diagnostics };
};

const kindOf = (line: Line): LetterKind | null => {
  switch (line.kind) {
    case "say":
      return "speech";
    case "think":
      return "thought";
    case "narr":
      return "narr";
    case "tag":
      return "tag";
    case "system":
      return "system";
    case "sfx":
      return "sfx";
    case "big":
      return "big";
    default:
      return null;
  }
};
