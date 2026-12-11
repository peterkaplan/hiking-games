/**
 * Every set as a 3D scene: each location any episode shoots in, its 2D set
 * beside its 3D port (src/anime/render/set3d/port.ts) through the set's own
 * lens (eye 1.08 m, the set's lens) and from high (3.2 m, 22 degrees down)
 * and low (0.45 m, 12 degrees up).
 *
 *   node scripts/sets3d.cjs                      every episode location
 *   node scripts/sets3d.cjs --sets=alley-rain    some
 *   node scripts/sets3d.cjs --frames=4           frames per set for the timing (0: none)
 *   node scripts/sets3d.cjs --views=eye,high     which views
 *   node scripts/sets3d.cjs --fx=ajar            a shot's effects, joined by + (files named <set>@<fx>)
 *   node scripts/sets3d.cjs --debug=4            a buffer instead (1 shafts, 2 depth, 3 occlusion, 4 mirror, 5 line)
 *   node scripts/sets3d.cjs --time=1.5           seconds into the shot (rain, flicker)
 *   OUT=dir node scripts/sets3d.cjs              where to write (default out/sets3d)
 *   node scripts/sets3d.cjs --demo=all           set3d/index.ts (the API the episode render uses) driven
 *                                                with a moving camera through each set id (or --demo=a,b):
 *                                                demo-<id>.png (a strip of its frames, the last the held one)
 *                                                and demo-timing.json, --frames=N frames each (default 6), each
 *                                                "moving" (the API paints it at 0.75), then the last one held
 *                                                (settle: painted again at full size; held: from the cache);
 *                                                with --scale=0.5 the moving frames at that fraction instead
 *                                                (demo-timing-0.5.json); with --keep also the last moving frame
 *                                                and the held one at full size (demo-<id>-moving.png, -held.png)
 *   node scripts/sets3d.cjs --marks=white        where people stand on each set id (or all) and floorAt under them
 *
 * Writes <set>-2d.png, <set>-<view>.png, a sheet per set (<set>-sheet.png),
 * a contact sheet of all of them (contact.png) and timing.json: the first
 * print, a lens that moves (the sun's depth printed again each frame) and a
 * lens that holds.
 */
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const OUT = process.env.OUT || path.join(root, "out", "sets3d");
const arg = (name, fallback) => {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : fallback;
};

/** The throne room is the set3d renderer's own model (set3d/throne.ts), not a port. */
const NOT_PORTED = ["throne-room"];

const png = (url) => Buffer.from(url.split(",")[1], "base64");

const main = async () => {
  const built = await esbuild.build({
    entryPoints: [path.join(root, "src/anime/render/set3d/sets3d-page.ts")],
    bundle: true,
    define: { __STYLE_ENV__: JSON.stringify("cel"), __PHOTO_ENV__: JSON.stringify("") },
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
  const marks = arg("marks", "");
  if (marks) {
    // where people stand on each set, and the floor's height under them
    const ids = marks === "all" ? await page.evaluate(() => window.sets3d.ids()) : marks.split(",");
    for (const id of ids) {
      // biome-ignore lint/performance/noAwaitInLoops: one page, one GL context: in turn
      const r = await page.evaluate((i) => window.sets3d.marks(i), id);
      const f = (xz) => `(${xz[0].toFixed(2)}, ${xz[1].toFixed(2)})`;
      process.stdout.write(`${id}: floorY ${r.marks.floorY.toFixed(3)}; ${["l", "c", "r"].map((k) => `${k} ${f(r.marks.lanes[k])} y ${r.floor[k].toFixed(3)}`).join("; ")}; near ${f(r.marks.near)} y ${r.floor.near.toFixed(3)}; far ${f(r.marks.far)} y ${r.floor.far.toFixed(3)}\n`);
    }
    await browser.close();
    return;
  }
  const demo = arg("demo", "");
  if (demo) {
    const ids = demo === "all" ? await page.evaluate(() => window.sets3d.ids()) : demo.split(",");
    const n = Number(arg("frames", "6"));
    const scaleArg = arg("scale", "");
    const scale = scaleArg ? Number(scaleArg) : undefined;
    const rows = {};
    for (const id of ids) {
      // biome-ignore lint/performance/noAwaitInLoops: one page, one GL context: in turn
      const r = await page.evaluate(([i, k, s]) => window.sets3d.demo(i, k, s), [id, n, scale]);
      const strip = await page.evaluate(([p, l, t]) => window.sets3d.sheet(p, l, 0.3, t), [r.pngs, r.pngs.map((_, i) => (i === r.pngs.length - 1 ? "held" : `frame ${i * Math.max(1, Math.round(n / 3))}`)), `${id}: the API, a moving camera`]);
      fs.writeFileSync(path.join(OUT, `demo-${id.replace(":", "@")}.png`), png(strip));
      if (process.argv.includes("--keep")) {
        // the last moving frame and the held one at full size, the same lens: what painting at less than full size costs
        fs.writeFileSync(path.join(OUT, `demo-${id.replace(":", "@")}-moving.png`), png(r.pngs.at(-2)));
        fs.writeFileSync(path.join(OUT, `demo-${id.replace(":", "@")}-held.png`), png(r.pngs.at(-1)));
      }
      const moving = r.moving.slice(1).map((t) => t.total).sort((a, b) => a - b);
      rows[id] = {
        build: Math.round(r.build),
        first: Math.round(r.moving[0].total),
        movingMedian: Math.round(moving[Math.floor(moving.length / 2)] ?? 0),
        movingMax: Math.round(moving.at(-1) ?? 0),
        paintMedian: Math.round(r.moving.slice(1).map((t) => t.paint).sort((a, b) => a - b)[Math.floor(moving.length / 2)] ?? 0),
        phases: Object.fromEntries(["shadow", "paint", "reflect", "air", "finish", "read", "extra"].map((k) => [k, Math.round(r.moving.slice(1).map((t) => t[k]).sort((a, b) => a - b)[Math.floor(moving.length / 2)] ?? 0)])),
        settle: Math.round(r.settle.total),
        held: Math.round(r.held.total * 10) / 10,
        heldCached: r.held.cached,
      };
      process.stdout.write(
        `${id}: build ${rows[id].build} ms, first ${rows[id].first} ms, moving median ${rows[id].movingMedian} ms (max ${rows[id].movingMax}), settle ${rows[id].settle} ms, held ${rows[id].held} ms${r.held.cached ? " (cached)" : ""}\n`
      );
    }
    fs.writeFileSync(path.join(OUT, scale === undefined ? "demo-timing.json" : `demo-timing-${scale}.json`), JSON.stringify(rows, null, 2));
    await browser.close();
    return;
  }
  const used = await page.evaluate(() => window.sets3d.locations());
  const want = arg("sets", "");
  const names = want ? want.split(",") : Object.keys(used).filter((l) => !NOT_PORTED.includes(l)).sort();
  const views = arg("views", "eye,high,low").split(",");
  const frames = Number(arg("frames", "3"));
  const scale = Number(arg("scale", "1"));
  const fxArg = arg("fx", "");
  const fx = fxArg ? fxArg.split("+") : [];
  const debug = Number(arg("debug", "0"));
  const time = Number(arg("time", "0"));
  const tag = (name) => (fxArg ? `${name}@${fxArg}` : name);
  const report = {};
  const sheets = [];
  for (const name of names) {
    // biome-ignore lint/performance/noAwaitInLoops: one page, one GL context: in turn
    const can = await page.evaluate((n) => window.sets3d.can(n), name);
    if (!can) {
      process.stdout.write(`${name}: no port\n`);
      report[name] = { ported: false, episodes: used[name] ?? [] };
      continue;
    }
    const flat = await page.evaluate(([n, f]) => window.sets3d.flat(n, f), [name, fx]);
    fs.writeFileSync(path.join(OUT, `${tag(name)}-2d.png`), png(flat));
    const pics = [flat];
    const row = { ported: true, rigged: await page.evaluate((n) => window.sets3d.rigged(n), name), episodes: used[name] ?? [], views: {} };
    let stats = null;
    for (const view of views) {
      const t0 = Date.now();
      const first = await page.evaluate(([n, v, s, f, d, tm]) => window.sets3d.frame(n, v, { scale: s, fx: f, rebuild: v === "eye", debug: d, time: tm }), [name, view, scale, fx, debug, time]);
      const wall = Date.now() - t0;
      stats = first.stats;
      fs.writeFileSync(path.join(OUT, `${tag(name)}-${view}.png`), png(first.png));
      pics.push(first.png);
      const moving = [];
      const holding = [];
      for (let i = 0; i < frames; i += 1) {
        moving.push((await page.evaluate(([n, v, s, k, f]) => window.sets3d.frame(n, v, { scale: s, fx: f, png: false, nudge: 0.15 * (k + 1) }), [name, view, scale, i, fx])).timing);
      }
      for (let i = 0; i < frames; i += 1) {
        holding.push((await page.evaluate(([n, v, s, f]) => window.sets3d.frame(n, v, { scale: s, fx: f, png: false }), [name, view, scale, fx])).timing);
      }
      const mean = (rows) => {
        if (rows.length === 0) {
          return null;
        }
        const out = {};
        for (const k of Object.keys(rows[0])) {
          out[k] = Math.round(rows.reduce((s, r) => s + r[k], 0) / rows.length);
        }
        return out;
      };
      row.views[view] = { first: Object.fromEntries(Object.entries(first.timing).map(([k, v]) => [k, Math.round(v)])), wall, moving: mean(moving), holding: mean(holding) };
      process.stdout.write(`${name} ${view}: first ${Math.round(first.timing.total)} ms, moving ${row.views[view].moving?.total ?? "-"} ms, holding ${row.views[view].holding?.total ?? "-"} ms\n`);
    }
    row.stats = stats;
    report[name] = row;
    const sheetUrl = await page.evaluate(([p, l, t]) => window.sets3d.sheet(p, l, 0.3, t), [pics, ["2D set", ...views.map((v) => `3D ${v}`)], `${tag(name)}  (${(used[name] ?? []).join(", ")})  ${stats.triangles} tris, ${stats.lights} lights, ${stats.meshes} meshes`]);
    fs.writeFileSync(path.join(OUT, `${tag(name)}-sheet.png`), png(sheetUrl));
    sheets.push(sheetUrl);
  }
  if (sheets.length > 0) {
    // the contact sheet: every set's row, smaller, one under another
    const contact = await page.evaluate(async (rows) => {
      const imgs = await Promise.all(
        rows.map(
          (src) =>
            new Promise((resolve) => {
              const im = new Image();
              im.onload = () => resolve(im);
              im.src = src;
            })
        )
      );
      const k = 0.5;
      const w = Math.max(...imgs.map((im) => im.width)) * k;
      const h = imgs.reduce((s, im) => s + im.height * k, 0);
      const c = document.createElement("canvas");
      c.width = Math.round(w);
      c.height = Math.round(h);
      const ctx = c.getContext("2d");
      let y = 0;
      for (const im of imgs) {
        ctx.drawImage(im, 0, y, im.width * k, im.height * k);
        y += im.height * k;
      }
      return c.toDataURL("image/png");
    }, sheets);
    fs.writeFileSync(path.join(OUT, want ? `contact-${names.length}.png` : "contact.png"), png(contact));
  }
  fs.writeFileSync(path.join(OUT, want ? `timing-${names.join("_")}.json` : "timing.json"), JSON.stringify(report, null, 2));
  await browser.close();
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
