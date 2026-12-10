/**
 * The manga reader: one page that reads every series in out/manga/ chapter by
 * chapter, panels stacked in a column, as a phone scrolls a webtoon; and every
 * printed book (scripts/manga-pages.cjs) a page at a time on a phone, and in
 * two-page spreads, left to right, on a wide screen.
 *
 *   node scripts/manga-reader.cjs     writes out/manga/site/ (index.html, the panels and the pages)
 *
 * Run scripts/manga.cjs for each series and scripts/manga-pages.cjs for each
 * book first. Titles, blurbs, chapter names and the cover panel of each series
 * are below; a book brings its own title in out/manga/<id>/book.json.
 *
 * A double-page spread (sNN-MM.jpg beside its two halves) is shown whole on a
 * wide screen or a phone turned sideways, and on a phone held upright it is
 * panned across, half by half, before the page turns.
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const SRC = path.join(root, "out", "manga");
const OUT = path.join(SRC, "site");

const SERIES = [
  {
    id: "autocorrect",
    title: "Autocorrect Magic",
    blurb: "Summoned to a kingdom where spells are typed, an office temp has her phone, 1% of her nerve, and autocorrect she can't turn off.",
    chapters: ["Sheep", "Smile", "Low Battery"],
    cover: "ch1/p03.jpg",
  },
  {
    id: "truck",
    title: "Truck-kun's Shift",
    blurb: "Every isekai starts with a truck. Goro drives it, on a quota, for a goddess. Tonight's target has a dentist appointment.",
    chapters: ["Dentist", "Terms", "Promoted"],
    cover: "ch1/p02.jpg",
  },
];

const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const jpgs = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".jpg")).sort() : []);
const PAGE_RE = /^p\d+\.jpg$/;
// BOOKS=a,b keeps only those printed books; PANELS=0 leaves out the panel series; NAME=0 leaves out the roughs
const ONLY = (process.env.BOOKS || "").split(",").filter(Boolean);
const MODES = process.env.NAME === "0" ? ["pages"] : ["pages", "name"];
const SPREAD_RE = /^s(\d+)-\d+\.jpg$/;

/** Every printed book: its pages, and its name if one was drawn, copied into the site. */
const books = () => {
  const out = [];
  for (const id of fs.readdirSync(SRC).sort()) {
    const file = path.join(SRC, id, "book.json");
    if (!fs.existsSync(file) || (ONLY.length > 0 && !ONLY.includes(id))) {
      continue;
    }
    const book = JSON.parse(fs.readFileSync(file, "utf8"));
    const entry = { id, title: book.title || id, pages: [], name: [], spreads: { pages: {}, name: {} } };
    for (const mode of MODES) {
      const from = path.join(SRC, id, mode);
      const files = jpgs(from);
      if (files.length === 0) {
        continue;
      }
      const to = path.join(OUT, id, mode);
      fs.mkdirSync(to, { recursive: true });
      for (const f of files) {
        fs.copyFileSync(path.join(from, f), path.join(to, f));
      }
      entry[mode] = files.filter((f) => PAGE_RE.test(f)).map((f) => `${id}/${mode}/${f}`);
      // a spread drawn whole, by the number of its left-hand page
      for (const f of files) {
        const m = SPREAD_RE.exec(f);
        if (m) {
          entry.spreads[mode][Number(m[1])] = `${id}/${mode}/${f}`;
        }
      }
    }
    if (entry.pages.length > 0 || entry.name.length > 0) {
      out.push(entry);
    }
  }
  return out;
};

const build = () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  const data = [];
  for (const s of SERIES) {
    if (process.env.PANELS === "0" || !fs.existsSync(path.join(SRC, s.id, "ch1"))) {
      continue;
    }
    const chapters = [];
    for (const [i, name] of s.chapters.entries()) {
      const from = path.join(SRC, s.id, `ch${i + 1}`);
      if (!fs.existsSync(from)) {
        continue;
      }
      const panels = fs.readdirSync(from).filter((f) => f.endsWith(".jpg")).sort();
      const to = path.join(OUT, s.id, `ch${i + 1}`);
      fs.mkdirSync(to, { recursive: true });
      for (const p of panels) {
        fs.copyFileSync(path.join(from, p), path.join(to, p));
      }
      chapters.push({ name, panels: panels.map((p) => `${s.id}/ch${i + 1}/${p}`) });
    }
    data.push({ id: s.id, title: s.title, blurb: s.blurb, cover: `${s.id}/${s.cover}`, chapters });
  }
  const printed = books();
  const page = fs.readFileSync(path.join(__dirname, "manga-reader.html"), "utf8")
    .replace("__DATA__", JSON.stringify(data).replace(/</g, "\\u003c"))
    .replace("__BOOKS__", JSON.stringify(printed).replace(/</g, "\\u003c"))
    .replace("__TITLES__", esc(SERIES.map((s) => s.title).join(" and ")));
  fs.writeFileSync(path.join(OUT, "index.html"), page);
  const count = data.reduce((n, s) => n + s.chapters.reduce((m, c) => m + c.panels.length, 0), 0);
  const pages = printed.reduce((n, b) => n + b.pages.length, 0);
  process.stdout.write(`${path.join(OUT, "index.html")}  (${data.length} series, ${count} panels; ${printed.length} books, ${pages} pages)\n`);
};

build();
