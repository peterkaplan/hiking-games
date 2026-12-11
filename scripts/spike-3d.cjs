/**
 * The throne room as a 3D set printed as a painted anime background, with the
 * episode's own figures placed under the same lens.
 *
 *   node scripts/spike-3d.cjs                  every set-up, a PNG each, timings
 *   node scripts/spike-3d.cjs --only=low-king  one set-up
 *   node scripts/spike-3d.cjs --frames=6       frames per set-up for the timing
 *   node scripts/spike-3d.cjs --plate          also the set alone (<name>-plate.png)
 *   node scripts/spike-3d.cjs --repeat         check that painting a frame twice gives the same bytes
 *   node scripts/spike-3d.cjs --sheet          a sheet: frames, plates, the baseline, the references
 *   node scripts/spike-3d.cjs --debug=N        a buffer instead (1 shafts, 2 depth, 3 occlusion, 4 mirror, 5 line)
 *   node scripts/spike-3d.cjs --project="x,y,z;x,y,z"   where world points fall in each frame
 *   node scripts/spike-3d.cjs --library        the material library on one sheet (library.png)
 *   OUT=dir node scripts/spike-3d.cjs          where to write (default out/spike-3d)
 *
 * Each set-up is drawn once to look at, then `frames` times with the set
 * painted again every frame (a lens that moves), then `frames` times with the
 * set kept (a lens that holds), and the mean of each pass is printed. The first
 * frame of the run also reports building the hall, painting its textures,
 * uploading them and compiling the shaders, apart.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const OUT = process.env.OUT || path.join(root, "out", "spike-3d");
const arg = (name, fallback) => {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  if (a) {
    return a.slice(name.length + 3);
  }
  return process.argv.includes(`--${name}`) ? "1" : fallback;
};

const BASELINE = [
  ["shot-20.png", "baseline 20 MS king"],
  ["shot-28.png", "baseline 28 MS Kaito"],
  ["shot-34.png", "baseline 34"],
  ["shot-27.png", "baseline 27 two-shot"],
];

/** A sheet of rows of images, each row's tiles at one height, captioned. */
const sheet = async (rows, file) => {
  const sharp = require("sharp");
  const pad = 16;
  const cap = 34;
  const tiles = [];
  let y = pad;
  let width = 0;
  for (const row of rows) {
    let x = pad;
    tiles.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="40"><text x="0" y="28" font-family="sans-serif" font-size="26" font-weight="bold" fill="#eee">${row.title}</text></svg>`), left: pad, top: y });
    y += 40;
    for (const t of row.items) {
      if (!fs.existsSync(t.file)) {
        continue;
      }
      let img = sharp(t.file);
      if (t.crop) {
        img = img.extract(t.crop);
      }
      const buf = await img.resize({ height: row.height }).png().toBuffer();
      const meta = await sharp(buf).metadata();
      tiles.push({ input: buf, left: x, top: y });
      tiles.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${meta.width}" height="${cap}"><rect width="100%" height="100%" fill="#000"/><text x="8" y="24" font-family="sans-serif" font-size="20" fill="#fff">${t.label}</text></svg>`), left: x, top: y + row.height });
      x += meta.width + pad;
    }
    width = Math.max(width, x);
    y += row.height + cap + pad;
  }
  await sharp({ create: { width, height: y, channels: 3, background: "#17161d" } })
    .composite(tiles)
    .png()
    .toFile(file);
};

const main = async () => {
  const built = await esbuild.build({
    entryPoints: [path.join(root, "src/anime/render/set3d/page.ts")],
    bundle: true,
    define: { __STYLE_ENV__: JSON.stringify("cel") },
    write: false,
    outdir: "out",
    format: "iife",
    loader: { ".woff2": "dataurl", ".woff": "dataurl" },
  });
  const js = built.outputFiles.find((f) => f.path.endsWith(".js")).text;
  const css = built.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on("console", (m) => process.stderr.write(`[page] ${m.text()}\n`));
  page.on("pageerror", (e) => process.stderr.write(`[page error] ${e.message}\n`));
  await page.setContent("<html><body></body></html>");
  if (css) {
    await page.addStyleTag({ content: css });
  }
  await page.addScriptTag({ content: js });
  fs.mkdirSync(OUT, { recursive: true });
  const only = arg("only", "");
  const frames = Number(arg("frames", "4"));
  const scale = Number(arg("scale", "1"));
  const debug = Number(arg("debug", "0"));
  const plate = arg("plate", "") !== "";
  if (arg("library", "") !== "") {
    const lib = await page.evaluate(() => window.spike.library());
    fs.writeFileSync(path.join(OUT, "library.png"), Buffer.from(lib.png.split(",")[1], "base64"));
    process.stdout.write(`${path.join(OUT, "library.png")}\n  ${JSON.stringify(lib.timing)}\n`);
    await browser.close();
    return;
  }
  const names = (await page.evaluate(() => window.spike.names())).filter((n) => !only || only.split(",").includes(n));
  const report = {};
  const png = (file, data) => fs.writeFileSync(file, Buffer.from(data.split(",")[1], "base64"));
  for (const name of names) {
    // biome-ignore lint/performance/noAwaitInLoops: one page, one canvas: in turn
    const first = await page.evaluate(([n, s, d]) => window.spike.frame(n, { fresh: true, scale: s, debug: d, captions: d === 0 }), [name, scale, debug]);
    if (first.prep) {
      process.stdout.write(`first frame of the run: ${JSON.stringify(first.prep)} (ms; painted = texture painting, compile = shaders)\n`);
      report.prep = first.prep;
    }
    const project = arg("project", "");
    if (project) {
      const pts = project.split(";").map((p) => p.split(",").map(Number));
      const px = await page.evaluate(([n, q]) => window.spike.project(n, q), [name, pts]);
      process.stdout.write(`  ${name}: ${pts.map((p, i) => `(${p.join(", ")}) at ${px[i].join(", ")}`).join("; ")}\n`);
    }
    if (debug) {
      png(path.join(OUT, `${name}-debug${debug}.png`), first.png);
      continue;
    }
    const file = path.join(OUT, `${name}${scale === 1 ? "" : `-s${scale}`}.png`);
    png(file, first.png);
    if (plate) {
      const p = await page.evaluate(([n, s]) => window.spike.frame(n, { plate: true, scale: s }), [name, scale]);
      png(path.join(OUT, `${name}-plate.png`), p.png);
    }
    if (arg("repeat", "") !== "") {
      const r = await page.evaluate((n) => window.spike.repeat(n), name);
      process.stdout.write(`  repeat: ${r.same ? "same bytes" : `DIFFERENT (${r.a} vs ${r.b})`}\n`);
    }
    const moving = [];
    const holding = [];
    const plates = [];
    for (let i = 0; i < frames; i += 1) {
      moving.push((await page.evaluate(([n, s]) => window.spike.frame(n, { fresh: true, png: false, scale: s }), [name, scale])).timing);
    }
    for (let i = 0; i < frames; i += 1) {
      holding.push((await page.evaluate(([n, s]) => window.spike.frame(n, { fresh: false, png: false, scale: s }), [name, scale])).timing);
    }
    for (let i = 0; i < frames; i += 1) {
      plates.push((await page.evaluate(([n, s]) => window.spike.frame(n, { plate: true, png: false, scale: s }), [name, scale])).timing);
    }
    const mean = (rows) => {
      const out = {};
      for (const k of Object.keys(rows[0] ?? {})) {
        if (typeof rows[0][k] === "number") {
          out[k] = Math.round(rows.reduce((s, r) => s + (r[k] ?? 0), 0) / rows.length);
        }
      }
      return out;
    };
    const totals = plates.map((t) => t.paint + t.air + t.finish + t.read + (t.reflect ?? 0) + (t.dof ?? 0));
    const setOnly = mean(plates.map((t, i) => ({ ...t, set: totals[i] })));
    // the machine is shared: the median and the best frame say more than the mean when another job runs
    const sorted = [...totals].sort((x, y) => x - y);
    const spread = { median: Math.round(sorted[Math.floor(sorted.length / 2)] ?? 0), best: Math.round(sorted[0] ?? 0), worst: Math.round(sorted.at(-1) ?? 0), load: os.loadavg().map((v) => Number(v.toFixed(2))) };
    report[name] = { first: { ...first.timing, shadow: Math.round(first.shadow) }, moving: mean(moving), holding: mean(holding), set: setOnly, setSpread: spread };
    process.stdout.write(
      `${file}\n  first ${JSON.stringify(report[name].first)}\n  moving ${JSON.stringify(report[name].moving)}\n  holding ${JSON.stringify(report[name].holding)}\n  set alone ${JSON.stringify(setOnly)}\n  set alone per frame ${JSON.stringify(spread)}\n`,
    );
  }
  fs.writeFileSync(path.join(OUT, `timing${scale === 1 ? "" : `-s${scale}`}.json`), JSON.stringify(report, null, 2));
  await browser.close();
  if (arg("sheet", "") !== "") {
    const base = path.join(root, "out", "baseline", "frames");
    const refs = path.join(root, "out", "refs");
    const refFiles = fs.existsSync(refs) ? fs.readdirSync(refs).filter((f) => f.endsWith(".png")) : [];
    await sheet(
      [
        { title: "3D set, painted, with the figures (1080x1920)", height: 640, items: names.map((n) => ({ file: path.join(OUT, `${n}.png`), label: n })) },
        { title: "the set alone", height: 640, items: names.map((n) => ({ file: path.join(OUT, `${n}-plate.png`), label: `${n} plate` })) },
        { title: "baseline (2D sets, house engine)", height: 640, items: BASELINE.map(([f, l]) => ({ file: path.join(base, f), label: l })) },
        { title: "references (craft target only)", height: 420, items: refFiles.map((f) => ({ file: path.join(refs, f), label: f.slice(0, 8), crop: { left: 262, top: 0, width: 2340, height: 1320 } })) },
      ],
      path.join(OUT, "sheet.png"),
    );
    process.stdout.write(`${path.join(OUT, "sheet.png")}\n`);
  }
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
