/**
 * Storyboard sheets for review, one frame per shot, with the Reels and Shorts
 * overlay guides drawn on.
 *
 *   npm run storyboard     out/storyboard-wire.png, out/storyboard-final.png
 *                          and out/onscreen.txt (what a viewer reads, in order)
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
const PAGE = `
import "./src/anime/fonts.css";
import { parseScript } from "./src/anime/engine/parse";
import { EPISODES } from "./src/anime/episodes/index";
import { setBodyMode } from "./src/anime/render/body-mode";
import { drawFrame, loadFonts } from "./src/anime/render/index";
const ep = parseScript(EPISODES[__EPISODE__]);
setBodyMode(__BODY__);
const K = 0.3;
const COLS = 6;
const cw = Math.round(1080 * K);
const ch = Math.round(1920 * K);
window.sheet = async (mode) => {
  await loadFonts();
  const sheet = document.createElement("canvas");
  sheet.width = cw * COLS;
  sheet.height = ch * Math.ceil(ep.shots.length / COLS);
  const sctx = sheet.getContext("2d");
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d");
  for (const [i, s] of ep.shots.entries()) {
    // three quarters of the way in, but never on an impact frame or a flash: step past one that lands there
    let at = Math.min(s.duration * 0.75, s.duration - 0.05);
    for (const jolt of ["impact", "flash"]) {
      const hit = s.fxAt?.[jolt];
      if (hit !== undefined && at >= hit && at < hit + 0.45) {
        at = Math.min(s.duration - 0.05, hit + 0.5);
      }
    }
    // (in the cel finish, doors slammed in the shot are drawn while the gap is still open: shut, nothing shows)
    const shut = s.fxAt?.shut;
    if (ep.style === "cel" && shut !== undefined && at >= shut) {
      at = Math.max(0.05, shut - 0.12);
    }
    drawFrame(ctx, ep, s.start + at, { mode, guides: true });
    sctx.drawImage(c, (i % COLS) * cw, Math.floor(i / COLS) * ch);
  }
  return sheet.toDataURL("image/png");
};
window.onscreen = () => ep.shots.map((s, i) => {
  // a first-time viewer is told only what the picture shows: a shape against the light has no name
  const who = s.subjects.map((x) => (x.flags.includes("silhouette") ? "a figure in silhouette" : ep.cast[x.id]?.name ?? "a crowd")).join(" and ") || "nobody";
  const rows = s.lines.filter((l) => l.kind !== "snd").map((l) => {
    if (l.kind === "say") return "  " + l.speaker + " says: " + l.text;
    if (l.kind === "think") return "  " + l.speaker + " thinks: " + l.text;
    if (l.kind === "tag") return "  Name card: " + l.text;
    if (l.kind === "narr") return "  Caption: " + l.text;
    if (l.kind === "system") return (/from:/i.test(l.text) ? "  Text thread on a phone: " : "  Window: ") + l.text;
    return "  Big letters: " + l.text;
  });
  return ["Shot " + (i + 1) + " (" + s.duration.toFixed(1) + "s): " + s.location + ", showing " + who, ...rows].join("\\n");
}).join("\\n") + (ep.next ? "\\nEnd card: " + ep.next : "") + "\\nPinned banner throughout: " + ep.title + " / " + ep.hookline;
`;

const main = async () => {
  const built = await esbuild.build({
    stdin: { contents: PAGE.replace("__EPISODE__", JSON.stringify(NAME)).replace("__BODY__", JSON.stringify(BODY)), resolveDir: root, loader: "ts" },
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
  fs.mkdirSync(DIR, { recursive: true });
  for (const mode of ["wire", "final"]) {
    // one sheet at a time: both share the page's canvases
    // biome-ignore lint/performance/noAwaitInLoops: sequential by design
    const url = await page.evaluate((m) => window.sheet(m), mode);
    const file = path.join(DIR, `storyboard-${mode}.png`);
    fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    process.stdout.write(`${file}\n`);
  }
  const text = await page.evaluate(() => window.onscreen());
  fs.writeFileSync(path.join(DIR, "onscreen.txt"), `${text}\n`);
  process.stdout.write(`${path.join(DIR, "onscreen.txt")}\n`);
  await browser.close();
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
