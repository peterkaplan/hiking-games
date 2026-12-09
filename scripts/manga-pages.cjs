/**
 * Printed manga pages from a page script (format: src/anime/manga/PAGES.md).
 *
 *   node scripts/manga-pages.cjs truck-test                 every page, finished
 *   node scripts/manga-pages.cjs truck-test --mode=name     the name: the rough an editor reviews
 *   node scripts/manga-pages.cjs truck-test --pages=2-3     some pages (also --pages=1,4)
 *   node scripts/manga-pages.cjs my-oneshot.txt             a script file instead of a named one
 *   node scripts/manga-pages.cjs truck-test --style=print   another finish than the manga one
 *
 * A named script is one in src/anime/manga/books.ts. Pages are drawn at twice
 * their size and scaled down, then written as 1200x1697 JPEGs (quality 0.85):
 * finished pages to out/manga/<id>/pages/pNN.jpg, names to
 * out/manga/<id>/name/pNN.jpg, with out/manga/<id>/book.json for the reader
 * (node scripts/manga-reader.cjs).
 */
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const target = args.find((a) => !a.startsWith("--"));
const MODE = flag("mode") || "final";
const STYLE = flag("style") || "manga";
const BODY = process.env.BODY || "3d";
// twice the page's size inside, so a crop stays sharp and screentone dots stay round
const K = Number(flag("scale") || 2);

if (!target) {
  process.stderr.write("usage: node scripts/manga-pages.cjs <script name or file> [--mode=name|final] [--pages=3-5]\n");
  process.exit(1);
}
if (!["name", "final"].includes(MODE)) {
  process.stderr.write(`--mode must be name or final, not ${MODE}\n`);
  process.exit(1);
}

const isFile = fs.existsSync(target) && fs.statSync(target).isFile();
const ID = isFile ? path.basename(target).replace(/\.[^.]+$/, "") : target;
const TEXT = isFile ? fs.readFileSync(target, "utf8") : null;
const OUT = path.join(root, "out", "manga", ID);

const PAGE = `
import "./src/anime/fonts.css";
import { BOOKS } from "./src/anime/manga/books";
import { parsePages } from "./src/anime/page/parse";
import { drawPage, PAGE_H, PAGE_W } from "./src/anime/page/render";
import { setBodyMode } from "./src/anime/render/body-mode";
import { loadFonts } from "./src/anime/render/index";
setBodyMode(__BODY__);
const source = __TEXT__ ?? BOOKS[__NAME__];
const book = source ? parsePages(source) : null;
window.info = () => book ? { pages: book.pages.length, title: book.episode.title, diagnostics: book.diagnostics } : null;
window.page = async (i, mode, k, style) => {
  await loadFonts();
  const big = document.createElement("canvas");
  const notes = drawPage(big, book, i, mode, k, style);
  const out = document.createElement("canvas");
  out.width = PAGE_W;
  out.height = PAGE_H;
  const ctx = out.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(big, 0, 0, out.width, out.height);
  return { url: out.toDataURL("image/jpeg", 0.85), notes };
};
`;

/** `3-5`, `1,4`, `2`: the 1-based pages asked for, inside the book. */
const pagesWanted = (spec, count) => {
  if (!spec) {
    return Array.from({ length: count }, (_, i) => i + 1);
  }
  const out = new Set();
  for (const part of spec.split(",")) {
    const [a, b] = part.split("-").map(Number);
    for (let n = a; n <= (b || a); n += 1) {
      if (n >= 1 && n <= count) {
        out.add(n);
      }
    }
  }
  return [...out].sort((x, y) => x - y);
};

const main = async () => {
  const built = await esbuild.build({
    stdin: {
      contents: PAGE.replace("__BODY__", JSON.stringify(BODY)).replace("__TEXT__", JSON.stringify(TEXT)).replace("__NAME__", JSON.stringify(ID)),
      resolveDir: root,
      loader: "ts",
    },
    bundle: true,
    write: false,
    outdir: "out",
    format: "iife",
    loader: { ".woff2": "dataurl", ".woff": "dataurl" },
  });
  const js = built.outputFiles.find((f) => !f.path.endsWith(".css")).text;
  const css = built.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on("pageerror", (e) => process.stderr.write(`${e.stack || e}\n`));
  await page.setContent("<html><body></body></html>");
  if (css) {
    await page.addStyleTag({ content: css });
  }
  await page.addScriptTag({ content: js });
  const info = await page.evaluate(() => window.info());
  if (!info) {
    process.stderr.write(`No page script called "${ID}". Name one in src/anime/manga/books.ts or give a file.\n`);
    await browser.close();
    process.exit(1);
  }
  for (const d of info.diagnostics) {
    process.stdout.write(`${d.level}${d.line ? ` line ${d.line}` : ""}: ${d.message}\n`);
  }
  const wanted = pagesWanted(flag("pages"), info.pages);
  const dir = path.join(OUT, MODE === "name" ? "name" : "pages");
  if (!flag("pages")) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  fs.mkdirSync(dir, { recursive: true });
  for (const n of wanted) {
    const started = Date.now();
    // one page at a time: they share the page's canvases
    // biome-ignore lint/performance/noAwaitInLoops: sequential by design
    const { url, notes } = await page.evaluate(([i, mode, k, style]) => window.page(i, mode, k, style), [n - 1, MODE, K, STYLE]);
    const file = path.join(dir, `p${String(n).padStart(2, "0")}.jpg`);
    fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    for (const d of notes) {
      process.stdout.write(`${d.level}: ${d.message}\n`);
    }
    process.stdout.write(`${file}  (${((Date.now() - started) / 1000).toFixed(1)}s)\n`);
  }
  const meta = path.join(OUT, "book.json");
  const old = fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta, "utf8")) : {};
  const modes = new Set([...(old.modes ?? []), MODE === "name" ? "name" : "pages"]);
  fs.writeFileSync(meta, `${JSON.stringify({ ...old, id: ID, title: info.title, pages: info.pages, modes: [...modes] }, null, 2)}\n`);
  await browser.close();
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
