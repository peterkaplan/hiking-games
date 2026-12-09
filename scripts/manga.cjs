/**
 * Manga panels: a script read as a vertical-scroll comic, one panel per shot.
 *
 *   SERIES=autocorrect node scripts/manga.cjs        every chapter of a series
 *   SERIES=truck node scripts/manga.cjs --chapters=2
 *   STYLE=cel SERIES=truck node scripts/manga.cjs   another finish
 *
 * Series and their chapters are listed in src/anime/manga/index.ts. Each shot
 * is drawn once, without the video's banner or the platform guides, at the
 * moment its last line is up (an SFX word on its own: just after it pops), as
 * out/manga/<series>/ch<N>/p<NN>.jpg at 720x1280.
 */
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const SERIES = process.env.SERIES || "autocorrect";
const BODY = process.env.BODY || "3d";
// a finish other than the script's own: `STYLE=cel`
const STYLE = process.env.STYLE || "";
const OUT = path.join(root, "out", "manga", SERIES);
const PANEL_W = 720;
const PANEL_H = 1280;

const PAGE = `
import "./src/anime/fonts.css";
import { parseScript } from "./src/anime/engine/parse";
import { MANGA } from "./src/anime/manga/index";
import { setBodyMode } from "./src/anime/render/body-mode";
import { drawFrame, loadFonts } from "./src/anime/render/index";
setBodyMode(__BODY__);
const chapters = MANGA[__SERIES__].map((text) => {
  const ep = parseScript(text);
  // a panel carries no pinned banner
  ep.title = "";
  ep.hookline = "";
  ep.next = "";
  // a sound word pops and goes in the video; on a page it stays in its panel
  for (const shot of ep.shots) {
    for (const line of shot.lines) {
      if (line.kind === "sfx" || line.kind === "big") {
        line.end = Number.POSITIVE_INFINITY;
      }
    }
  }
  return ep;
});
const SPOKEN = new Set(["say", "think", "narr", "system"]);
const momentOf = (s) => {
  const spoken = s.lines.filter((l) => SPOKEN.has(l.kind));
  const pops = s.lines.filter((l) => l.kind === "sfx" || l.kind === "big");
  let t = s.duration * 0.7;
  const last = spoken.at(-1);
  if (last) {
    const end = Number.isFinite(last.end) ? last.end : s.duration;
    t = last.start + 0.8 * Math.max(0, end - last.start);
  } else if (pops.length > 0) {
    t = pops[0].start + 0.35;
  }
  return s.start + Math.min(Math.max(0, t), s.duration - 0.05);
};
window.count = () => chapters.map((ep) => ep.shots.length);
window.panel = async (c, n, w, h) => {
  await loadFonts();
  const ep = chapters[c];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  drawFrame(canvas.getContext("2d"), ep, momentOf(ep.shots[n]), { mode: "final", style: __STYLE__ || undefined });
  return canvas.toDataURL("image/jpeg", 0.86);
};
`;

const main = async () => {
  const built = await esbuild.build({
    stdin: {
      contents: PAGE.replace("__SERIES__", JSON.stringify(SERIES)).replace("__BODY__", JSON.stringify(BODY)).replace("__STYLE__", JSON.stringify(STYLE)),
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
  await page.setContent("<html><body></body></html>");
  if (css) {
    await page.addStyleTag({ content: css });
  }
  await page.addScriptTag({ content: js });
  const counts = await page.evaluate(() => window.count());
  const asked = process.argv.find((a) => a.startsWith("--chapters="));
  const wanted = asked ? asked.slice(11).split(",").map(Number) : counts.map((_, i) => i + 1);
  for (const ch of wanted) {
    const dir = path.join(OUT, `ch${ch}`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    for (let n = 0; n < counts[ch - 1]; n++) {
      // one panel at a time: they share the page's canvases
      // biome-ignore lint/performance/noAwaitInLoops: sequential by design
      const url = await page.evaluate(([c, k, w, h]) => window.panel(c, k, w, h), [ch - 1, n, PANEL_W, PANEL_H]);
      fs.writeFileSync(path.join(dir, `p${String(n + 1).padStart(2, "0")}.jpg`), Buffer.from(url.split(",")[1], "base64"));
    }
    process.stdout.write(`${dir}  (${counts[ch - 1]} panels)\n`);
  }
  await browser.close();
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
