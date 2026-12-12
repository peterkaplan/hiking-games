import { parseScript } from "../engine/parse";
import type { Diagnostic, Line, Shot } from "../engine/types";
import { EXPRESSIONS, SPECIAL_SPEAKERS } from "../engine/vocab";
import { DRESSING_KINDS, frontByDefault } from "./dressing";
import type { Book, Corner, LetterKind, LetterSpec, Light, PageSpec, PanelSpec, RowSpec, Side, Surface, Vehicle } from "./types";

/**
 * Page scripts: the shot script with page breaks, rows and panel layout.
 *
 *   === PAGE                       a new page
 *   === SPREAD                     a double-page spread: one sheet across a left-hand page and the page facing it
 *   --- 40% /  bottom\             a new row, 40% of the page; its gutters lean like /, the gutter under it falls like \
 *   > road | WS goro(tired) + truck(lights, far) | speedlines | 60% bleed zoom=1.2 focus=goro
 *   GORO (shout, @tr): WAIT!
 *
 * Every shot line is a panel; the words after its last `|` that are all
 * panel words lay it out. Everything else is read by the shot parser, so a
 * page script is also a shot script with its page markup taken out.
 */

const PAGE_RE = /^===\s*(?:PAGE\b.*)?$/i;
const SPREAD_RE = /^===\s*SPREAD\b.*$/i;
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
const INSERT_RE = /^insert(?:=([a-z]\w*)(?::(hands|chest))?)?$/i;
/** `can@0.6,0.7`, `clock=02:14@0.8,0.2*1.5`, `cat@kyoko`, `can@0.6,0.7:front` */
const DRESS_RE = /^([a-z][a-z-]*)(?:=([^@\s]+))?@(?:(-?\d*\.?\d+),(-?\d*\.?\d+)|([a-z]\w*))(?:\*(\d*\.?\d+))?(?::(front|back))?$/i;
/** `object=phone:ring:cracked`, `on=zebra`, `view=low`, `time=dawn` */
const OBJECT_RE = /^object=([a-z]+(?:-[a-z]+)*)((?::[a-z]+)*)$/;
const SURFACE_RE = /^on=(road|zebra|counter|table|floor|bed|junk|ground|bar|hands)$/;
const VIEW_RE = /^view=(top|low)$/;
const TIME_RE = /^time=(night|day|dawn)$/;
const isObjectWord = (w: string) => OBJECT_RE.test(w) || SURFACE_RE.test(w) || VIEW_RE.test(w) || TIME_RE.test(w);
const LIGHT_RE = /^light=(?:([tblr]|far)|(-?\d*\.?\d+),(-?\d*\.?\d+))$/;
const GLARE_RE = /^glare(?:=(-?\d*\.?\d+),(-?\d*\.?\d+))?$/;
const CAST_LIST_RE = /^(shadow|shade|through)(?:=([\w,]+))?$/;
const CAST_ID_RE = /^CAST\s+(\w+)/i;
const FRAMING_RE = /^(ECU|CU|MS|WS)\b\s*(.*)$/i;
const VEHICLE_RE = /^(truck)\s*(?:\(([^)]*)\))?$/i;
const SUBJECT_SPLIT_RE = /[+,](?![^(]*\))/;
const LIST_RE = /[,\s]+/;
const AT_X_RE = /^@(\d*\.?\d+)$/;
const DRIVER_RE = /^driver=([a-z]\w*)$/;
/** What a driver behind the glass can be told besides a face: which way the head is turned and tipped, and the cap off. */
const DRIVER_FLAGS = new Set(["left", "right", "front", "three-quarter", "profile", "chin-up", "chin-down", "nocap"]);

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
/** a thought lettered free on the art, with no cloud: `HAMADA (free): ...` */
const FREE_WORDS = new Set(["free", "mind"]);
const SCALES: Record<string, number> = { small: 0.7, big: 1.35, huge: 1.75 };

const isDressing = (w: string) => {
  const m = DRESS_RE.exec(w);
  return Boolean(m && DRESSING_KINDS.has((m[1] ?? "").toLowerCase()));
};

const isLightWord = (w: string) => LIGHT_RE.test(w) || GLARE_RE.test(w) || CAST_LIST_RE.test(w) || w === "beam";

const isPanelWord = (w: string) =>
  PERCENT_RE.test(w) ||
  SIZE_RE.test(w) ||
  BLEED_RE.test(w) ||
  INSET_RE.test(w) ||
  ZOOM_RE.test(w) ||
  FOCUS_RE.test(w) ||
  AT_RE.test(w) ||
  INSERT_RE.test(w) ||
  isObjectWord(w) ||
  isDressing(w) ||
  isLightWord(w) ||
  w === "borderless" ||
  w === "windscreen" ||
  w === "flashback" ||
  w === "under";

const newPanel = (src: number): Omit<PanelSpec, "shot"> => ({
  under: false,
  bleed: [],
  bleedAll: false,
  borderless: false,
  dressing: [],
  vehicles: [],
  windscreen: false,
  flashback: false,
  letters: [],
  src,
});

const lightOf = (panel: Omit<PanelSpec, "shot">): Light => {
  if (!panel.light) {
    panel.light = { beam: false, shadow: [], shade: [], through: [] };
  }
  return panel.light;
};

/** Light words: where it comes from, its beams and glare, who throws a shadow, who stands in one, who it pours through. */
const readLightWord = (panel: Omit<PanelSpec, "shot">, w: string) => {
  const light = lightOf(panel);
  const from = LIGHT_RE.exec(w);
  if (from) {
    light.from = from[1] ? (from[1] as Side | "far") : { x: Number(from[2]), y: Number(from[3]) };
    return;
  }
  const glare = GLARE_RE.exec(w);
  if (glare) {
    light.glare = glare[1] ? { x: Number(glare[1]), y: Number(glare[2]) } : true;
    return;
  }
  if (w === "beam") {
    light.beam = true;
    return;
  }
  const list = CAST_LIST_RE.exec(w);
  if (list) {
    const who = (list[2] ?? "all").toLowerCase().split(",").filter(Boolean);
    const key = list[1] as "shadow" | "shade" | "through";
    light[key].push(...who);
  }
};

const readDressing = (panel: Omit<PanelSpec, "shot">, w: string) => {
  const m = DRESS_RE.exec(w);
  if (!m) {
    return;
  }
  const kind = (m[1] ?? "").toLowerCase();
  const at = m[5] ? { who: m[5].toLowerCase() } : { x: Number(m[3]), y: Number(m[4]) };
  const layer = (m[7] as "front" | "back" | undefined) ?? (frontByDefault(kind) ? "front" : "back");
  panel.dressing.push({ kind, ...(m[2] ? { value: m[2] } : {}), at, scale: m[6] ? Number(m[6]) : 1, layer });
};

/** Read one panel word into the panel. */
const readObjectWord = (panel: Omit<PanelSpec, "shot">, w: string) => {
  const obj = panel.object ?? { kind: "phone", states: [], view: "top" };
  const o = OBJECT_RE.exec(w);
  if (o) {
    obj.kind = o[1] ?? "phone";
    obj.states = (o[2] ?? "").split(":").filter(Boolean);
  }
  const on = SURFACE_RE.exec(w);
  if (on) {
    obj.on = on[1] as Surface;
  }
  const view = VIEW_RE.exec(w);
  if (view) {
    obj.view = view[1] as "top" | "low";
  }
  const time = TIME_RE.exec(w);
  if (time) {
    obj.time = time[1] as "night" | "day" | "dawn";
  }
  panel.object = obj;
};

const readPanelWord = (panel: Omit<PanelSpec, "shot">, w: string) => {
  if (isObjectWord(w)) {
    readObjectWord(panel, w);
    return;
  }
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
  const insert = INSERT_RE.exec(w);
  if (insert) {
    const named = (insert[1] ?? "").toLowerCase();
    const on = named === "hands" || named === "chest" ? named : ((insert[2]?.toLowerCase() as "hands" | "chest" | undefined) ?? "hands");
    panel.insert = { on, ...(named && named !== "hands" && named !== "chest" ? { who: named } : {}) };
    return;
  }
  if (isDressing(w)) {
    readDressing(panel, w);
    return;
  }
  if (isLightWord(w)) {
    readLightWord(panel, w);
    return;
  }
  if (w === "borderless") {
    panel.borderless = true;
  } else if (w === "windscreen") {
    panel.windscreen = true;
  } else if (w === "flashback") {
    panel.flashback = true;
  } else if (w === "under") {
    panel.under = true;
  }
};

const MARK_X: Record<string, number> = { "@l": 250 / 1080, "@c": 0.5, "@r": 830 / 1080 };

/**
 * `truck(lights, near, low, @r)`: a vehicle set down in the scene as a figure
 * is; `@kyoko` stands it behind her. `driver=hamada` seats him at the wheel
 * behind the glass, and a face or a turn of the head among its words is his
 * (`shock`, `chin-down`, `left`); `door` opens the driver's door.
 */
const readVehicle = (kind: string, words: string, cast: Set<string>, warn: (m: string) => void): Vehicle => {
  const v: Vehicle = { kind: kind.toLowerCase() as Vehicle["kind"], lights: false, depth: "mid", low: false, x: 0.5, driverWords: [], door: false };
  for (const raw of words.split(LIST_RE).filter(Boolean)) {
    const w = raw.toLowerCase();
    const x = AT_X_RE.exec(w);
    const driver = DRIVER_RE.exec(w);
    if (driver && cast.has(driver[1] ?? "")) {
      v.driver = driver[1];
    } else if (driver) {
      warn(`"${raw}": there is no CAST ${driver[1]} to drive the ${kind}. It will be ignored.`);
    } else if (w === "door") {
      v.door = true;
    } else if (w in EXPRESSIONS || DRIVER_FLAGS.has(w)) {
      v.driverWords.push(w);
    } else if (w === "lights" || w === "on") {
      v.lights = true;
    } else if (w === "dark" || w === "off") {
      v.lights = false;
    } else if (w === "near" || w === "far" || w === "mid") {
      v.depth = w;
    } else if (w === "low") {
      v.low = true;
    } else if (w in MARK_X) {
      v.x = MARK_X[w] ?? 0.5;
    } else if (x) {
      v.across = Number(x[1]);
    } else if (w.startsWith("@") && cast.has(w.slice(1))) {
      v.behind = w.slice(1);
    } else {
      warn(
        `"${raw}" is not a word I know for a ${kind} (lights or dark, near, mid or far, low, @l @c @r, @0.3 or @name, driver=name with a face or a turn of the head for him, door). It will be ignored.`
      );
    }
  }
  if (v.driverWords.length > 0 && !v.driver) {
    warn(`"${v.driverWords.join(", ")}" is for a driver, and the ${kind} has none (driver=name). It will be ignored.`);
  }
  return v;
};

/** Take the vehicles out of a shot line's subjects, for the page to draw; the rest goes on to the shot parser. */
const takeVehicles = (part: string, panel: Omit<PanelSpec, "shot">, cast: Set<string>, warn: (m: string) => void) => {
  const framed = FRAMING_RE.exec(part.trim());
  const framing = framed ? (framed[1] ?? "") : "";
  const rest = framed ? (framed[2] ?? "") : part;
  const pieces = rest.split(SUBJECT_SPLIT_RE);
  const kept: string[] = [];
  let found = false;
  for (const piece of pieces) {
    const m = VEHICLE_RE.exec(piece.trim());
    if (m && !cast.has((m[1] ?? "").toLowerCase())) {
      panel.vehicles.push(readVehicle(m[1] ?? "truck", m[2] ?? "", cast, warn));
      found = true;
    } else {
      kept.push(piece);
    }
  }
  if (!found) {
    return part;
  }
  const subjects = kept.map((p) => p.trim()).filter(Boolean).join(" + ");
  return ` ${[framing, subjects].filter(Boolean).join(" ")} `;
};

/** Split a shot line into the part the shot parser reads and the panel words. */
const splitHeader = (text: string, panel: Omit<PanelSpec, "shot">, cast: Set<string>, warn: (m: string) => void) => {
  const parts = text.slice(1).split("|");
  const keep: string[] = [];
  for (const [i, part] of parts.entries()) {
    const words = part.trim().split(WORDS_RE).filter(Boolean);
    const layout = i > 0 && words.length > 0 && words.some(isPanelWord);
    if (!layout) {
      keep.push(i > 0 ? takeVehicles(part, panel, cast, warn) : part);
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
        warn(
          `"${w}" is not a panel word I know (sizes like 40%, bleed, borderless, inset-br, under, zoom=1.3, focus=name, at=1.2, insert, windscreen, flashback, can@0.5,0.7, light=r, beam, glare, shadow=name, shade=name, through=name). It will be ignored.`
        );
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
    if (FREE_WORDS.has(w)) {
      thought = true;
      letter.kind = "free";
    } else if (THOUGHT_WORDS.has(w)) {
      thought = true;
      letter.kind = letter.kind === "free" ? "free" : "thought";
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
    } else if (w === "over") {
      letter.over = true;
    } else if (w === "cross" || w === "stay") {
      letter.order = w;
    } else if (w === "sheet") {
      letter.form = "sheet";
    } else if (w === "ground" || w === "dropped") {
      letter.form = "ground";
    } else if (w === "status") {
      letter.form = "status";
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
    page = { number: pages.length + 1, rows: [], spread: false, src };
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
  const cast = new Set(rows.map((r) => CAST_ID_RE.exec(r.trim())?.[1]?.toLowerCase()).filter((x): x is string => Boolean(x)));
  let inShot = false;
  for (const [i, row] of rows.entries()) {
    const src = i + 1;
    const text = row.trim();
    const warn = (message: string) => diagnostics.push({ level: "warn", line: src, message });
    if (PAGE_RE.test(text) || SPREAD_RE.test(text)) {
      pages.push({ number: pages.length + 1, rows: [], spread: SPREAD_RE.test(text), src });
      shotText.push("");
      continue;
    }
    const rowMatch = ROW_RE.exec(text);
    if (rowMatch && !text.startsWith("----")) {
      if (pages.length === 0) {
        pages.push({ number: 1, rows: [], spread: false, src });
      }
      pages.at(-1)?.rows.push(readRow(rowMatch[1] ?? "", src, warn));
      shotText.push("");
      continue;
    }
    if (text.startsWith(">")) {
      const panel = newPanel(src);
      const header = splitHeader(text, panel, cast, warn);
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
  let number = 1;
  for (const page of kept) {
    page.number = number;
    page.rows = page.rows.filter((r) => r.panels.length > 0);
    // a spread is two pages, and its halves must face each other: it opens on a left-hand (even) page
    if (page.spread && number % 2 === 1) {
      diagnostics.push({
        level: "error",
        line: page.src,
        message: `The spread at page ${number} starts on a right-hand page, so its halves would be back to back. Put one more page (or one fewer) before it.`,
      });
    }
    number += page.spread ? 2 : 1;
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
