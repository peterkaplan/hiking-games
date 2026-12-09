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
 * (node scripts/manga-reader.cjs). A double-page spread is drawn as one
 * sheet and written whole as sNN-MM.jpg (2400x1697) beside its two halves,
 * pNN.jpg and pMM.jpg; asking for either page draws both.
 *
 * Lines that must be shown (a phone thread, a window) and found no room are
 * printed as `error:` naming the page and panel, and the script exits 1.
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
import { drawPage, PAGE_H, PAGE_W, pageCount } from "./src/anime/page/render";
import { setBodyMode } from "./src/anime/render/body-mode";
import { loadFonts } from "./src/anime/render/index";
setBodyMode(__BODY__);
const source = __TEXT__ ?? BOOKS[__NAME__];
const book = source ? parsePages(source) : null;
window.info = () =>
  book
    ? {
        pages: pageCount(book),
        sheets: book.pages.map((p) => ({ number: p.number, spread: p.spread })),
        title: book.episode.title,
        diagnostics: book.diagnostics,
      }
    : null;
window.page = async (i, mode, k, style) => {
  await loadFonts();
  const big = document.createElement("canvas");
  const notes = drawPage(big, book, i, mode, k, style);
  const spread = book.pages[i].spread;
  const out = document.createElement("canvas");
  out.width = spread ? PAGE_W * 2 : PAGE_W;
  out.height = PAGE_H;
  const ctx = out.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(big, 0, 0, out.width, out.height);
  const url = out.toDataURL("image/jpeg", 0.85);
  if (!spread) {
    return { urls: [url], notes };
  }
  // a spread's two pages, cut at the spine, for anything that shows one page at a time
  const half = document.createElement("canvas");
  half.width = PAGE_W;
  half.height = PAGE_H;
  const hctx = half.getContext("2d");
  const urls = [];
  for (const x of [0, PAGE_W]) {
    hctx.drawImage(out, x, 0, PAGE_W, PAGE_H, 0, 0, PAGE_W, PAGE_H);
    urls.push(half.toDataURL("image/jpeg", 0.85));
  }
  return { urls, whole: url, notes };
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
  let failed = false;
  for (const d of info.diagnostics) {
    process.stdout.write(`${d.level}${d.line ? ` line ${d.line}` : ""}: ${d.message}\n`);
    failed = failed || d.level === "error";
  }
  const wanted = pagesWanted(flag("pages"), info.pages);
  // the sheets those pages are on: a spread is drawn once for either of its pages
  const sheets = [...new Set(wanted.map((n) => info.sheets.findIndex((s) => s.number === n || (s.spread && s.number + 1 === n))))].filter((i) => i >= 0);
  const dir = path.join(OUT, MODE === "name" ? "name" : "pages");
  if (!flag("pages")) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  fs.mkdirSync(dir, { recursive: true });
  const pad = (n) => String(n).padStart(2, "0");
  const write = (name, url) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    return file;
  };
  for (const i of sheets) {
    const started = Date.now();
    const { number, spread } = info.sheets[i];
    // one sheet at a time: they share the page's canvases
    // biome-ignore lint/performance/noAwaitInLoops: sequential by design
    const { urls, whole, notes } = await page.evaluate(([j, mode, k, style]) => window.page(j, mode, k, style), [i, MODE, K, STYLE]);
    const files = urls.map((url, j) => write(`p${pad(number + j)}.jpg`, url));
    if (spread && whole) {
      files.push(write(`s${pad(number)}-${pad(number + 1)}.jpg`, whole));
    }
    for (const d of notes) {
      process.stdout.write(`${d.level}: ${d.message}\n`);
      failed = failed || d.level === "error";
    }
    process.stdout.write(`${files.join("  ")}  (${((Date.now() - started) / 1000).toFixed(1)}s)\n`);
  }
  const meta = path.join(OUT, "book.json");
  const old = fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta, "utf8")) : {};
  const modes = new Set([...(old.modes ?? []), MODE === "name" ? "name" : "pages"]);
  const spreads = info.sheets.filter((s) => s.spread).map((s) => s.number);
  fs.writeFileSync(meta, `${JSON.stringify({ ...old, id: ID, title: info.title, pages: info.pages, spreads, modes: [...modes] }, null, 2)}\n`);
  await browser.close();
  if (failed) {
    process.stderr.write("There are errors above: the book does not print as written.\n");
    process.exitCode = 1;
  }
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
