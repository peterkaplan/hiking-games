/**
 * Look development: finished frames at full size beside the reference frames,
 * so the art can be judged against a target instead of against itself.
 *
 *   npm run lookdev                 one shot per set and framing
 *   npm run lookdev -- --shots=1,3  chosen shots (numbered from 1)
 *
 * Writes out/lookdev.png (our frames in the top row, every image found in
 * out/refs/ in the bottom row) and out/lookdev/shot-N.png at 1080x1920 for
 * checking line and edge quality. Put reference frames in out/refs/.
 */
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
// which script: `EPISODE=ep01-short npm run ...`; anything but ep01 writes into out/<name>/
const NAME = process.env.EPISODE || "ep01";
// which body: the modelled one (src/anime/render/body3d) is the default; `BODY=2d npm run ...` prints the old drawn body
const BODY = process.env.BODY || "3d";
const DIR = NAME === "ep01" ? path.join(root, "out") : path.join(root, "out", NAME);
const REFS = path.join(root, "out", "refs");
const OUT = path.join(DIR, "lookdev");
const MAX = 6;
const ROW = 960;

const PAGE = `
import "./src/anime/fonts.css";
import { parseScript } from "./src/anime/engine/parse";
import { EPISODES } from "./src/anime/episodes/index";
import { setBodyMode } from "./src/anime/render/body-mode";
import { drawFrame, loadFonts } from "./src/anime/render/index";
const ep = parseScript(EPISODES[__EPISODE__]);
setBodyMode(__BODY__);
window.pick = (max) => {
  const seen = new Set();
  const out = [];
  for (const [i, s] of ep.shots.entries()) {
    const key = s.location + s.framing + s.subjects.map((x) => x.id).join("+");
    if (!seen.has(key) && s.subjects.length > 0) {
      seen.add(key);
      out.push(i + 1);
    }
  }
  const step = Math.max(1, Math.ceil(out.length / max));
  return out.filter((_, i) => i % step === 0).slice(0, max);
};
window.frame = async (n) => {
  await loadFonts();
  const s = ep.shots[n - 1];
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1920;
  drawFrame(c.getContext("2d"), ep, s.start + Math.min(s.duration * 0.7, s.duration - 0.05), { mode: "final" });
  return c.toDataURL("image/png");
};
window.sheet = async (frames, refs, row) => {
  const load = (src) => new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = fail;
    img.src = src;
  });
  const ours = await Promise.all(frames.map(load));
  const theirs = await Promise.all(refs.map(load));
  const GAP = 8;
  const widthAt = (imgs, h) => imgs.reduce((sum, img) => sum + Math.round((img.width / img.height) * h) + GAP, 0);
  const sheet = document.createElement("canvas");
  sheet.width = widthAt(ours, row);
  // the references are scaled so their row is as wide as ours
  const refRow = theirs.length > 0 ? Math.round((row * sheet.width) / widthAt(theirs, row)) : 0;
  sheet.height = row + (refRow > 0 ? refRow + GAP : 0);
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  for (const [imgs, y, h] of [[ours, 0, row], [theirs, row + GAP, refRow]]) {
    let x = 0;
    for (const img of imgs) {
      const w = Math.round((img.width / img.height) * h);
      ctx.drawImage(img, x, y, w, h);
      x += w + GAP;
    }
  }
  return sheet.toDataURL("image/png");
};
`;

const dataUrl = (file) => {
  const ext = path.extname(file).slice(1).replace("jpg", "jpeg");
  return `data:image/${ext};base64,${fs.readFileSync(file).toString("base64")}`;
};

const main = async () => {
  const built = await esbuild.build({
    stdin: { contents: PAGE.replace("__EPISODE__", JSON.stringify(NAME)).replace("__BODY__", JSON.stringify(BODY)), resolveDir: root, loader: "ts" },
    bundle: true,
    define: { __STYLE_ENV__: JSON.stringify(process.env.STYLE || ""), __PHOTO_ENV__: JSON.stringify(process.env.PHOTO || "") },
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
  const asked = process.argv.find((a) => a.startsWith("--shots="));
  const shots = asked ? asked.slice(8).split(",").map(Number) : await page.evaluate((max) => window.pick(max), MAX);
  fs.mkdirSync(OUT, { recursive: true });
  const frames = [];
  for (const n of shots) {
    // one frame at a time: they share the page's canvases
    // biome-ignore lint/performance/noAwaitInLoops: sequential by design
    const url = await page.evaluate((k) => window.frame(k), n);
    frames.push(url);
    const file = path.join(OUT, `shot-${n}.png`);
    fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    process.stdout.write(`${file}\n`);
  }
  const refs = fs.existsSync(REFS)
    ? fs.readdirSync(REFS).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort().map((f) => dataUrl(path.join(REFS, f)))
    : [];
  const sheet = await page.evaluate(([a, b, row]) => window.sheet(a, b, row), [frames, refs, ROW]);
  const file = path.join(DIR, "lookdev.png");
  fs.writeFileSync(file, Buffer.from(sheet.split(",")[1], "base64"));
  process.stdout.write(`${file}  (${shots.length} frames, ${refs.length} references)\n`);
  await browser.close();
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
