/**
 * The manga reader: one page that reads every series in out/manga/ chapter by
 * chapter, panels stacked in a column, as a phone scrolls a webtoon.
 *
 *   node scripts/manga-reader.cjs     writes out/manga/site/ (index.html and the panels)
 *
 * Run scripts/manga.cjs for each series first. Titles, blurbs, chapter names
 * and the cover panel of each series are below.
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
    chapters: ["Sheep", "Begonia", "Low Battery"],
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

const build = () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  const data = [];
  for (const s of SERIES) {
    const chapters = [];
    for (const [i, name] of s.chapters.entries()) {
      const from = path.join(SRC, s.id, `ch${i + 1}`);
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
  const page = fs.readFileSync(path.join(__dirname, "manga-reader.html"), "utf8")
    .replace("__DATA__", JSON.stringify(data).replace(/</g, "\\u003c"))
    .replace("__TITLES__", esc(SERIES.map((s) => s.title).join(" and ")));
  fs.writeFileSync(path.join(OUT, "index.html"), page);
  const count = data.reduce((n, s) => n + s.chapters.reduce((m, c) => m + c.panels.length, 0), 0);
  process.stdout.write(`${path.join(OUT, "index.html")}  (${data.length} series, ${count} panels)\n`);
};

build();
