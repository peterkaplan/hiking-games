/**
 * Spike: the cel finish photographed on the GPU (src/anime/render/photo/)
 * against the old Canvas 2D passes, frame for frame.
 *
 *   EPISODE=repair-ep01 node scripts/photo-spike.cjs --shots=28,34,42,60 --out=DIR [--frames=8] [--no-time]
 *     [--look='{"diffusion":0.3}']   any PhotoLook setting changed for every frame
 *
 * For each shot writes DIR/shot-N-old.png and DIR/shot-N-gpu.png (the frame
 * lookdev picks, 70% into the shot), DIR/pair-N.png (old | gpu) and
 * DIR/sheet.png (every pair over the reference frames in out/refs/). Then
 * times `drawFrame` over --frames consecutive frames of each shot in each
 * mode, each mode in its own page (so neither inherits the other's canvases),
 * and prints the medians and where the GPU path spends its time.
 */
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const NAME = process.env.EPISODE || "repair-ep01";
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const SHOTS = arg("shots", "28,34,42,60").split(",").map(Number);
const OUT = path.resolve(arg("out", path.join(root, "out", NAME, "photo-spike")));
const FRAMES = Number(arg("frames", "8"));
const TIME = !process.argv.includes("--no-time");
const REFS = path.join("/home/user/hiking-games/out/refs");

const PAGE = `
import "./src/anime/fonts.css";
import { parseScript } from "./src/anime/engine/parse";
import { EPISODES } from "./src/anime/episodes/index";
import { setBodyMode } from "./src/anime/render/body-mode";
import { drawFrame, loadFonts } from "./src/anime/render/index";
import { photoLast, photoTimes, setPhotoProfiling } from "./src/anime/render/photo/compositor";
import { setPhotoLook } from "./src/anime/render/photo/light";
setPhotoLook(__LOOK__);
const ep = parseScript(EPISODES[__EPISODE__]);
setBodyMode("3d");
const canvas = document.createElement("canvas");
canvas.width = 1080;
canvas.height = 1920;
const ctx = canvas.getContext("2d");
const at = (n) => {
  const s = ep.shots[n - 1];
  return s.start + Math.min(s.duration * 0.7, s.duration - 0.05);
};
window.still = async (n, photo) => {
  await loadFonts();
  drawFrame(ctx, ep, at(n), { mode: "final", guides: false, style: "cel", photo });
  if (photo) {
    console.log("look " + n + ": " + JSON.stringify(photoLast, (k, v) => (typeof v === "number" ? +v.toFixed(3) : v)));
  }
  return canvas.toDataURL("image/png");
};
window.time = async (n, photo, frames, profile) => {
  await loadFonts();
  setPhotoProfiling(profile);
  const s = ep.shots[n - 1];
  const t0 = Math.max(s.start, at(n) - (frames / 2) / 30);
  const draw = [];
  const parts = [];
  // one frame first, untimed: the set is painted and the shaders compiled once a shot
  drawFrame(ctx, ep, t0 - 1 / 30 < s.start ? t0 : t0 - 1 / 30, { mode: "final", guides: false, style: "cel", photo });
  for (let i = 0; i < frames; i += 1) {
    const t = Math.min(s.start + s.duration - 0.01, t0 + i / 30);
    const a = performance.now();
    drawFrame(ctx, ep, t, { mode: "final", guides: false, style: "cel", photo });
    ctx.getImageData(0, 0, 1, 1);
    draw.push(performance.now() - a);
    parts.push({ ...photoTimes });
  }
  setPhotoProfiling(false);
  return { draw, parts };
};
window.pair = async (a, b) => {
  const load = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = fail; img.src = src; });
  const [x, y] = await Promise.all([load(a), load(b)]);
  const c = document.createElement("canvas");
  c.width = x.width * 2 + 16;
  c.height = x.height;
  const g = c.getContext("2d");
  g.fillStyle = "#111";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(x, 0, 0);
  g.drawImage(y, x.width + 16, 0);
  return c.toDataURL("image/png");
};
window.sheet = async (frames, refs, row) => {
  const load = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = fail; img.src = src; });
  const ours = await Promise.all(frames.map(load));
  const theirs = await Promise.all(refs.map(load));
  const GAP = 8;
  const widthAt = (imgs, h) => imgs.reduce((sum, img) => sum + Math.round((img.width / img.height) * h) + GAP, 0);
  const sheet = document.createElement("canvas");
  sheet.width = widthAt(ours, row);
  const refRow = theirs.length > 0 ? Math.round((row * sheet.width) / widthAt(theirs, row)) : 0;
  sheet.height = row + (refRow > 0 ? refRow + GAP : 0);
  const g = sheet.getContext("2d");
  g.fillStyle = "#111";
  g.fillRect(0, 0, sheet.width, sheet.height);
  for (const [imgs, y, h] of [[ours, 0, row], [theirs, row + GAP, refRow]]) {
    let x = 0;
    for (const img of imgs) {
      const w = Math.round((img.width / img.height) * h);
      g.drawImage(img, x, y, w, h);
      x += w + GAP;
    }
  }
  return sheet.toDataURL("image/png");
};
`;

/**
 * CPU time (ms) used so far by this script's own Chromium processes, by process type (gpu-process, renderer, ...),
 * read from /proc: what a frame really costs once every core is busy, which wall time on an idle machine hides
 * (SwiftShader spreads a pass over idle cores).
 */
const cpuByType = () => {
  const procs = new Map();
  for (const pid of fs.readdirSync("/proc").filter((d) => /^\d+$/.test(d))) {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
      const f = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
      const args = fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ");
      procs.set(Number(pid), { ppid: Number(f[1]), ticks: Number(f[11]) + Number(f[12]), args });
    } catch {
      // gone already
    }
  }
  const mine = new Set([process.pid]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const [pid, p] of procs) {
      if (!mine.has(pid) && mine.has(p.ppid)) {
        mine.add(pid);
        grew = true;
      }
    }
  }
  const out = {};
  for (const pid of mine) {
    const p = procs.get(pid);
    if (pid === process.pid || !p?.args.includes("chrome")) {
      continue;
    }
    const type = p.args.match(/--type=([\w-]+)/)?.[1] ?? "browser";
    out[type] = (out[type] ?? 0) + p.ticks * 10;
  }
  return out;
};

const cpuSince = (before, frames) => {
  const after = cpuByType();
  const out = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    out[key] = Math.round(((after[key] ?? 0) - (before[key] ?? 0)) / frames);
  }
  return out;
};

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

const openPage = async (browser, js, css) => {
  const page = await browser.newPage();
  page.on("pageerror", (e) => process.stderr.write(`[page] ${e.message}\n`));
  page.on("console", (m) => {
    const text = m.text();
    if ((m.type() === "error" && !text.includes("GPU stall")) || text.startsWith("look ")) {
      process.stderr.write(`[console] ${text}\n`);
    }
  });
  await page.setContent("<html><body></body></html>");
  if (css) {
    await page.addStyleTag({ content: css });
  }
  await page.addScriptTag({ content: js });
  return page;
};

const save = (file, url) => fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));

const main = async () => {
  const built = await esbuild.build({
    stdin: { contents: PAGE.replace("__EPISODE__", JSON.stringify(NAME)).replace("__LOOK__", arg("look", "{}")), resolveDir: root, loader: "ts" },
    bundle: true,
    define: { __STYLE_ENV__: JSON.stringify("cel"), __PHOTO_ENV__: JSON.stringify("") },
    write: false,
    outdir: "out",
    format: "iife",
    loader: { ".woff2": "dataurl", ".woff": "dataurl" },
  });
  const js = built.outputFiles.find((f) => !f.path.endsWith(".css")).text;
  const css = built.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const pages = { old: await openPage(browser, js, css), gpu: await openPage(browser, js, css) };
  const pairs = [];
  for (const n of SHOTS) {
    const urls = {};
    for (const mode of ["old", "gpu"]) {
      // biome-ignore lint/performance/noAwaitInLoops: one frame at a time, the pages share the GPU
      urls[mode] = await pages[mode].evaluate(([k, p]) => window.still(k, p), [n, mode === "gpu"]);
      save(path.join(OUT, `shot-${n}-${mode}.png`), urls[mode]);
    }
    const pair = await pages.old.evaluate(([a, b]) => window.pair(a, b), [urls.old, urls.gpu]);
    save(path.join(OUT, `pair-${n}.png`), pair);
    pairs.push(urls.old, urls.gpu);
    process.stdout.write(`shot ${n}: ${path.join(OUT, `pair-${n}.png`)}\n`);
  }
  const refs = fs.existsSync(REFS)
    ? fs.readdirSync(REFS).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort().map((f) => `data:image/png;base64,${fs.readFileSync(path.join(REFS, f)).toString("base64")}`)
    : [];
  const sheet = await pages.old.evaluate(([a, b]) => window.sheet(a, b, 960), [pairs, refs]);
  save(path.join(OUT, "sheet.png"), sheet);
  process.stdout.write(`${path.join(OUT, "sheet.png")}\n`);
  if (TIME) {
    const report = [];
    for (const n of SHOTS) {
      let mark = cpuByType();
      const old = await pages.old.evaluate(([k, f]) => window.time(k, false, f, false), [n, FRAMES]);
      const oldCpu = cpuSince(mark, FRAMES + 1);
      mark = cpuByType();
      const gpu = await pages.gpu.evaluate(([k, f]) => window.time(k, true, f, false), [n, FRAMES]);
      const gpuCpu = cpuSince(mark, FRAMES + 1);
      const prof = await pages.gpu.evaluate(([k, f]) => window.time(k, true, f, true), [n, Math.min(FRAMES, 4)]);
      const parts = {};
      for (const key of Object.keys(prof.parts[0] ?? {})) {
        parts[key] = +median(prof.parts.map((p) => p[key] ?? 0)).toFixed(1);
      }
      const row = { shot: n, oldMs: +median(old.draw).toFixed(0), gpuMs: +median(gpu.draw).toFixed(0), oldCpuMs: oldCpu, gpuCpuMs: gpuCpu, gpuParts: parts };
      report.push(row);
      process.stdout.write(`${JSON.stringify(row)}\n`);
    }
    fs.writeFileSync(path.join(OUT, "timing.json"), JSON.stringify(report, null, 1));
  }
  await browser.close();
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
