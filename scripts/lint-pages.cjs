"use strict";
/**
 * The balloon budget for a manga book (src/anime/manga/CRAFT.md, dialogue economy).
 *
 *   node scripts/lint-pages.cjs src/anime/manga/harem/ch01.ts
 *
 * Per panel: at most 3 balloons, and at most 4 lettered items with the captions.
 * Per balloon or caption: at most 15 words.
 * Per page: the words are counted, and over 70 is a warning.
 * Per book: at least a fifth of the panels have no words at all (sound effects
 * allowed). Silence is how the pacing is set.
 * It can't tell whether a line only says what the panel already shows: the editor
 * judges that.
 */
const { readFileSync } = require("node:fs");

const LINE_RE = /^([A-Z][A-Z0-9 ]*?)(?: \(([^)]*)\))?:\s*(.*)$/;
const SOUND = new Set(["SFX", "SND"]);
const META = new Set(["TITLE", "EPISODE", "TAG", "STYLE", "BOOK"]);
const MAX_BALLOONS = 3;
const MAX_ITEMS = 4;
const MAX_WORDS = 15;
const MAX_PAGE_WORDS = 70;
const MIN_SILENT_SHARE = 0.2;

const words = (text) =>
  text
    .split(/\s+/)
    .filter((w) => w !== "/" && /[\p{L}\p{N}]/u.test(w)).length;

const source = (file) => {
  const raw = readFileSync(file, "utf8");
  const start = raw.indexOf("= `");
  if (start < 0) {
    return raw;
  }
  const end = raw.indexOf("`;", start + 3);
  const before = raw.slice(0, start + 3).split("\n").length - 1;
  return "\n".repeat(before) + raw.slice(start + 3, end < 0 ? undefined : end);
};

const newPanel = (page, line) => ({ page, line, balloons: 0, captions: 0, windows: 0 });

const lint = (file) => {
  const warnings = [];
  const pages = [];
  let page = null;
  let panel = null;
  const panels = [];
  const lines = source(file).split("\n");
  for (const [i, rawLine] of lines.entries()) {
    const line = rawLine.trim();
    if (line.startsWith("=== ")) {
      page = { name: line.slice(4), words: 0 };
      pages.push(page);
      panel = null;
    } else if (page && line.startsWith(">")) {
      panel = newPanel(page.name, i + 1);
      panels.push(panel);
    } else if (page && panel) {
      const m = LINE_RE.exec(line);
      if (m && !SOUND.has(m[1]) && !META.has(m[1])) {
        const n = words(m[3]);
        page.words += n;
        const where = `${page.name}, line ${i + 1}`;
        if (m[1] === "SYSTEM") {
          panel.windows += 1;
        } else if (m[1] === "NARR") {
          panel.captions += 1;
        } else {
          panel.balloons += 1;
        }
        if (m[1] !== "SYSTEM" && n > MAX_WORDS) {
          warnings.push(`${where}: ${n} words in one ${m[1] === "NARR" ? "caption" : "balloon"} (max ${MAX_WORDS}). Split it across panels or cut it.`);
        }
      }
    }
  }
  for (const p of panels) {
    if (p.balloons > MAX_BALLOONS) {
      warnings.push(`${p.page}, panel at line ${p.line}: ${p.balloons} balloons (max ${MAX_BALLOONS}).`);
    }
    if (p.balloons + p.captions > MAX_ITEMS) {
      warnings.push(`${p.page}, panel at line ${p.line}: ${p.balloons + p.captions} balloons and captions (max ${MAX_ITEMS}).`);
    }
  }
  for (const p of pages) {
    if (p.words > MAX_PAGE_WORDS) {
      warnings.push(`${p.name}: ${p.words} words on the page (over ${MAX_PAGE_WORDS}).`);
    }
  }
  const silent = panels.filter((p) => p.balloons + p.captions + p.windows === 0).length;
  const share = panels.length ? silent / panels.length : 0;
  if (share < MIN_SILENT_SHARE) {
    warnings.push(`Only ${silent} of ${panels.length} panels are wordless (${Math.round(share * 100)}%; want at least ${MIN_SILENT_SHARE * 100}%). Let reactions and places carry beats.`);
  }
  const out = [
    `${file}: ${pages.length} pages, ${panels.length} panels, ${silent} wordless.`,
    `Words per page: ${pages.map((p) => `${p.name.replace(/^PAGE /, "p")}=${p.words}`).join(" ")}`,
    ...warnings.map((w) => `WARN ${w}`),
    warnings.length ? `${warnings.length} warning(s).` : "BALLOON BUDGET OK",
  ];
  process.stdout.write(`${out.join("\n")}\n`);
  return warnings.length;
};

const files = process.argv.slice(2);
if (!files.length) {
  process.stderr.write("usage: node scripts/lint-pages.cjs <book.ts> [...]\n");
  process.exit(2);
}
let total = 0;
for (const f of files) {
  total += lint(f);
}
process.exitCode = total ? 1 : 0;
