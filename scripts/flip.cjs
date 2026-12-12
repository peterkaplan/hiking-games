/**
 * Flip strips: each shot as a row of frames from its first to its last, so
 * movement can be judged without rendering video. A storyboard shows one
 * frame a shot and cannot show a walk, a lunge or a hand-over.
 *
 *   npm run flip                        every shot in which a figure moves or a fantasy effect plays
 *   npm run flip -- --shots=20-25       those shots (numbered from 1)
 *   npm run flip -- --shots=all --frames=8 --mode=wire
 *   npm run flip -- --shots=lens        every shot in which the lens travels (moving+lens: both)
 *   npm run flip -- --text=scratch.txt  a script from a file instead of an episode
 *   npm run flip -- --scale=0.4         bigger frames (0.22 of full size by default)
 *
 * Writes out/<episode>/flip-1.png, flip-2.png, ... ten shots to a sheet.
 */
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const NAME = process.env.EPISODE || "ep01";
// which body: the modelled one (src/anime/render/body3d) is the default; `BODY=2d npm run ...` prints the old drawn body
const BODY = process.env.BODY || "3d";
const DIR = NAME === "ep01" ? path.join(root, "out") : path.join(root, "out", NAME);
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const SHOTS = arg("shots", "moving");
const FRAMES = Number(arg("frames", "6"));
const MODE = arg("mode", "final");
const TEXT = arg("text", "");
const PER_SHEET = 10;

const PAGE = `
import "./src/anime/fonts.css";
import { parseScript } from "./src/anime/engine/parse";
import { isAnimated } from "./src/anime/engine/stage";
import { EPISODES } from "./src/anime/episodes/index";
import { setBodyMode } from "./src/anime/render/body-mode";
import { drawFrame, loadFonts } from "./src/anime/render/index";
const ep = parseScript(__TEXT__ || EPISODES[__EPISODE__]);
setBodyMode(__BODY__);
const K = __SCALE__;
const cw = Math.round(1080 * K);
const ch = Math.round(1920 * K);
const LABEL = 150;
window.pick = (want) => {
  if (want === "all") return ep.shots.map((s) => s.index);
  // ...or in which a fantasy effect plays (render/spell.ts)
  const playing = (s) => ["magic-circle", "magic-circle-air", "repair", "slash"].some((f) => s.fx.includes(f));
  if (want === "moving") return ep.shots.filter((s) => s.subjects.some((x) => isAnimated(x)) || playing(s)).map((s) => s.index);
  // ...or in which the lens travels (a push, a pull, a crane, a truck, a whip: in a 3D set these show parallax)
  const travels = (s) => ["zoom-in", "zoom-out", "punch-in", "snap-zoom", "rise", "follow", "handheld", "whip"].some((f) => s.fx.includes(f));
  if (want === "lens") return ep.shots.filter(travels).map((s) => s.index);
  if (want === "moving+lens") return ep.shots.filter((s) => s.subjects.some((x) => isAnimated(x)) || playing(s) || travels(s)).map((s) => s.index);
  const out = [];
  for (const part of want.split(",")) {
    const [a, b = a] = part.split("-").map(Number);
    for (let i = a; i <= b; i += 1) if (ep.shots[i - 1]) out.push(i - 1);
  }
  return out;
};
window.sheet = async (indexes, frames, mode) => {
  await loadFonts();
  const sheet = document.createElement("canvas");
  sheet.width = LABEL + cw * frames;
  sheet.height = ch * indexes.length;
  const sctx = sheet.getContext("2d");
  sctx.fillStyle = "#14101c";
  sctx.fillRect(0, 0, sheet.width, sheet.height);
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d");
  for (const [row, index] of indexes.entries()) {
    const s = ep.shots[index];
    sctx.fillStyle = "#fff";
    sctx.font = "700 26px sans-serif";
    sctx.fillText("SHOT " + (index + 1), 12, row * ch + 40);
    sctx.font = "400 18px sans-serif";
    sctx.fillText(s.framing + "  " + s.duration.toFixed(1) + "s", 12, row * ch + 68);
    let y = row * ch + 100;
    for (const x of s.subjects) {
      const words = [x.id, ...(x.exprs ?? []).map((b) => b.name).join(">").split(" "), ...(x.poses ?? []).map((b) => b.name).join(">").split(" "), ...(x.moves ?? []).map((m) => m.verb)].filter(Boolean);
      for (const w of words) {
        sctx.fillText(w.slice(0, 15), 12, y);
        y += 22;
      }
      y += 8;
    }
    for (let f = 0; f < frames; f += 1) {
      const t = s.start + 0.04 + ((s.duration - 0.08) * f) / Math.max(1, frames - 1);
      drawFrame(ctx, ep, t, { mode, guides: false });
      sctx.drawImage(c, LABEL + f * cw, row * ch);
      sctx.fillStyle = "rgba(0,0,0,0.6)";
      sctx.fillRect(LABEL + f * cw, row * ch + ch - 26, 64, 26);
      sctx.fillStyle = "#fff";
      sctx.font = "400 16px sans-serif";
      sctx.fillText((t - s.start).toFixed(2) + "s", LABEL + f * cw + 6, row * ch + ch - 8);
    }
  }
  return sheet.toDataURL("image/png");
};
`;

const main = async () => {
  const text = TEXT ? fs.readFileSync(path.resolve(TEXT), "utf8") : "";
  const built = await esbuild.build({
    stdin: {
      contents: PAGE.replace("__EPISODE__", JSON.stringify(NAME)).replace("__BODY__", JSON.stringify(BODY)).replace("__TEXT__", JSON.stringify(text)).replace("__SCALE__", arg("scale", "0.22")),
      resolveDir: root,
      loader: "ts",
    },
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
  await page.setContent("<html><body></body></html>");
  if (css) {
    await page.addStyleTag({ content: css });
  }
  await page.addScriptTag({ content: js });
  const out = arg("out", DIR);
  fs.mkdirSync(out, { recursive: true });
  const indexes = await page.evaluate((want) => window.pick(want), SHOTS);
  for (let i = 0; i < indexes.length; i += PER_SHEET) {
    // one sheet at a time: they share the page's canvases
    // biome-ignore lint/performance/noAwaitInLoops: sequential by design
    const url = await page.evaluate(([list, frames, mode]) => window.sheet(list, frames, mode), [
      indexes.slice(i, i + PER_SHEET),
      FRAMES,
      MODE,
    ]);
    const file = path.join(out, `flip-${i / PER_SHEET + 1}.png`);
    fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    process.stdout.write(`${file}\n`);
  }
  await browser.close();
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
