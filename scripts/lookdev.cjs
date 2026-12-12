/**
 * Look development: finished frames at full size beside the reference frames,
 * so the art can be judged against a target instead of against itself.
 *
 *   npm run lookdev                 one shot per set and framing
 *   npm run lookdev -- --shots=1,3  chosen shots (numbered from 1)
 *   npm run lookdev -- --bare       the pictures alone, no captions (to measure the picture), into lookdev-bare/
 *   npm run lookdev -- --time=12    time the drawing of 12 frames a shot instead
 *   npm run lookdev -- --look='{"bloomTight":0}'  one photography setting changed (a PhotoLook), into lookdev-look/
 *   npm run lookdev -- --at=0.3     the frame that far through each shot (default 0.7), into lookdev-at/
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
// --bare: the picture without its captions and title, for measuring what the photography made
const BARE = process.argv.includes("--bare");
// --look=<json>: some of the photography's settings changed, to test one setting against the house look
const LOOK = process.argv.find((a) => a.startsWith("--look="))?.slice(7) ?? "";
// --at=<0..1>: how far through each shot its frame is taken (default 0.7)
const AT = process.argv.find((a) => a.startsWith("--at="))?.slice(5) ?? "";
const KIND = (LOOK && "lookdev-look") || (BARE && "lookdev-bare") || (AT && "lookdev-at") || "lookdev";
const OUT = path.join(DIR, KIND);
const MAX = 6;
const ROW = 960;

const PAGE = `
import "./src/anime/fonts.css";
import { parseScript } from "./src/anime/engine/parse";
import { EPISODES } from "./src/anime/episodes/index";
import { setBodyMode } from "./src/anime/render/body-mode";
import { drawFrame, loadFonts } from "./src/anime/render/index";
import { lampMeter, setBare } from "./src/anime/render/final";
import { photoLast, photoTimes, setPhotoProfiling } from "./src/anime/render/photo/compositor";
import { setPhotoLook } from "./src/anime/render/photo/light";
const ep = parseScript(EPISODES[__EPISODE__]);
setBodyMode(__BODY__);
window.look = (values) => setPhotoLook(values);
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
window.frame = async (n, bare) => {
  await loadFonts();
  setBare(Boolean(bare));
  const s = ep.shots[n - 1];
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1920;
  // (in the cel finish, doors slammed in the shot are drawn while the gap is still open: shut, nothing shows)
  let at = Math.min(s.duration * __AT__, s.duration - 0.05);
  const shut = s.fxAt?.shut;
  if (ep.style === "cel" && shut !== undefined && at >= shut) {
    at = Math.max(0.05, shut - 0.12);
  }
  drawFrame(c.getContext("2d"), ep, s.start + at, { mode: "final" });
  const m = photoLast;
  const lampSays = lampMeter() ? "lamp " + lampMeter().x.toFixed(0) + "," + lampMeter().y.toFixed(0) + " size " + lampMeter().size.toFixed(2) : "";
  window.metered = m ? ["median", m.median.toFixed(3), "gamma", m.gamma.toFixed(3), "fig", m.figGamma.toFixed(3), "glow x" + m.glowGain.toFixed(2), m.highKeyed ? "high-key" : "", lampSays].join(" ").trim() : lampSays;
  return c.toDataURL("image/png");
};
// --time=N: draw N consecutive frames (at 30 fps) ending at the lookdev frame, after one untimed frame, and time each
window.time = async (n, frames) => {
  await loadFonts();
  const s = ep.shots[n - 1];
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1920;
  const ctx = c.getContext("2d");
  const end = s.start + Math.min(s.duration * 0.7, s.duration - 0.05);
  const from = Math.max(s.start, end - frames / 30);
  drawFrame(ctx, ep, from, { mode: "final" });
  const ms = [];
  for (let i = 1; i <= frames; i += 1) {
    const a = performance.now();
    drawFrame(ctx, ep, Math.min(s.start + s.duration - 0.01, from + i / 30), { mode: "final" });
    ctx.getImageData(0, 0, 1, 1);
    ms.push(performance.now() - a);
  }
  // one more, with the GPU waited on after each step of the photography, to say where its time goes
  setPhotoProfiling(true);
  const b = performance.now();
  drawFrame(ctx, ep, Math.min(s.start + s.duration - 0.01, from + frames / 30), { mode: "final" });
  const total = performance.now() - b;
  setPhotoProfiling(false);
  return { ms, total, steps: { ...photoTimes } };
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
    stdin: { contents: PAGE.replace("__EPISODE__", JSON.stringify(NAME)).replace("__BODY__", JSON.stringify(BODY)).replace("__AT__", String(Number(AT) || 0.7)), resolveDir: root, loader: "ts" },
    bundle: true,
    define: { __STYLE_ENV__: JSON.stringify(process.env.STYLE || ""), __PHOTO_ENV__: JSON.stringify(process.env.PHOTO || ""), __SETS_ENV__: JSON.stringify(process.env.SETS || ""), __STAGING_ENV__: JSON.stringify(process.env.STAGING || "") },
    write: false,
    outdir: "out",
    format: "iife",
    loader: { ".woff2": "dataurl", ".woff": "dataurl" },
  });
  const js = built.outputFiles.find((f) => !f.path.endsWith(".css")).text;
  const css = built.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
  const browser = await chromium.launch();
  const page = await browser.newPage();
  // what goes wrong in the page is said here, not swallowed
  page.on("pageerror", (error) => process.stderr.write(`page error: ${error.message}\n`));
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") {
      process.stderr.write(`page ${msg.type()}: ${msg.text()}\n`);
    }
  });
  await page.setContent("<html><body></body></html>");
  if (css) {
    await page.addStyleTag({ content: css });
  }
  await page.addScriptTag({ content: js });
  if (LOOK) {
    await page.evaluate((values) => window.look(values), JSON.parse(LOOK));
  }
  const asked = process.argv.find((a) => a.startsWith("--shots="));
  const shots = asked ? asked.slice(8).split(",").map(Number) : await page.evaluate((max) => window.pick(max), MAX);
  const timing = process.argv.find((a) => a.startsWith("--time="));
  if (timing) {
    // time the drawing only: no stills, no sheet
    const frames = Number(timing.slice(7)) || 8;
    for (const n of shots) {
      // biome-ignore lint/performance/noAwaitInLoops: sequential by design
      const { ms, total, steps } = await page.evaluate(([k, f]) => window.time(k, f), [n, frames]);
      const sorted = [...ms].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const mean = ms.reduce((a, b) => a + b, 0) / ms.length;
      process.stdout.write(`shot ${n}: median ${median.toFixed(0)} ms, mean ${mean.toFixed(0)} ms over ${ms.length} frames  [${ms.map((v) => v.toFixed(0)).join(" ")}]\n`);
      const photo = Object.entries(steps).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", ");
      process.stdout.write(`  one more frame, profiled: ${total.toFixed(0)} ms; photography ${photo || "(not used)"}\n`);
    }
    await browser.close();
    return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  const frames = [];
  for (const n of shots) {
    // one frame at a time: they share the page's canvases
    // biome-ignore lint/performance/noAwaitInLoops: sequential by design
    const url = await page.evaluate(([k, b]) => window.frame(k, b), [n, BARE]);
    frames.push(url);
    const file = path.join(OUT, `shot-${n}.png`);
    fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    // what the photography metered and chose for the frame (the cel finish)
    const metered = await page.evaluate(() => window.metered);
    process.stdout.write(`${file}${metered ? `  [${metered}]` : ""}\n`);
  }
  const refs = fs.existsSync(REFS)
    ? fs.readdirSync(REFS).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort().map((f) => dataUrl(path.join(REFS, f)))
    : [];
  const sheet = await page.evaluate(([a, b, row]) => window.sheet(a, b, row), [frames, refs, ROW]);
  const file = path.join(DIR, `${KIND}.png`);
  fs.writeFileSync(file, Buffer.from(sheet.split(",")[1], "base64"));
  process.stdout.write(`${file}  (${shots.length} frames, ${refs.length} references)\n`);
  await browser.close();
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
