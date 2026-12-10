/**
 * Spike B: the throne room as a 3D set printed in the anime finish, with the
 * episode's own figures placed under the same lens.
 *
 *   node scripts/spike-3d.cjs                 every set-up, a PNG each, timings
 *   node scripts/spike-3d.cjs --only=low-king one set-up
 *   node scripts/spike-3d.cjs --frames=6      frames per set-up for the timing
 *   OUT=dir node scripts/spike-3d.cjs         where to write (default out/spike-3d)
 *
 * Each set-up is drawn once to look at, then `frames` times with the set
 * painted again every frame (a lens that moves), then `frames` times with the
 * set kept (a lens that holds), and the mean of each pass is printed.
 */
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const OUT = process.env.OUT || path.join(root, "out", "spike-3d");
const arg = (name, fallback) => {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : fallback;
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
  const names = (await page.evaluate(() => window.spike.names())).filter((n) => !only || only.split(",").includes(n));
  const report = {};
  for (const name of names) {
    // biome-ignore lint/performance/noAwaitInLoops: one page, one canvas: in turn
    const debug = Number(arg("debug", "0"));
    const first = await page.evaluate(([n, s, d]) => window.spike.frame(n, { fresh: true, scale: s, debug: d, captions: d === 0 }), [name, scale, debug]);
    if (debug) {
      fs.writeFileSync(path.join(OUT, `${name}-debug${debug}.png`), Buffer.from(first.png.split(",")[1], "base64"));
      continue;
    }
    const file = path.join(OUT, `${name}${scale === 1 ? "" : `-s${scale}`}.png`);
    fs.writeFileSync(file, Buffer.from(first.png.split(",")[1], "base64"));
    const moving = [];
    const holding = [];
    for (let i = 0; i < frames; i += 1) {
      moving.push((await page.evaluate(([n, s]) => window.spike.frame(n, { fresh: true, png: false, scale: s }), [name, scale])).timing);
    }
    for (let i = 0; i < frames; i += 1) {
      holding.push((await page.evaluate(([n, s]) => window.spike.frame(n, { fresh: false, png: false, scale: s }), [name, scale])).timing);
    }
    const mean = (rows) => {
      const out = {};
      for (const k of Object.keys(rows[0])) {
        if (typeof rows[0][k] === "number") {
          out[k] = Math.round(rows.reduce((s, r) => s + r[k], 0) / rows.length);
        }
      }
      return out;
    };
    report[name] = { first: { ...first.timing, shadow: Math.round(first.shadow) }, moving: mean(moving), holding: mean(holding) };
    process.stdout.write(`${file}\n  first ${JSON.stringify(report[name].first)}\n  moving ${JSON.stringify(report[name].moving)}\n  holding ${JSON.stringify(report[name].holding)}\n`);
  }
  fs.writeFileSync(path.join(OUT, `timing${scale === 1 ? "" : `-s${scale}`}.json`), JSON.stringify(report, null, 2));
  await browser.close();
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
