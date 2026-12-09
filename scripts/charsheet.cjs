/**
 * Model sheets: every character look drawn on a plain card, full figure and
 * bust, in a row of poses. Costume and anatomy work is judged here, away from
 * sets, captions and camera moves.
 *
 *   npm run charsheet                              the cast of the default episode looks
 *   npm run charsheet -- --looks=saintess,knight   chosen looks (names in looks.ts)
 *   npm run charsheet -- --poses=idle,point,pray   chosen poses (names in vocab.ts)
 *   BODY=2d npm run charsheet                      the old drawn body, for comparison (the modelled one is the default)
 *
 * Writes out/charsheet.png (full figures) and out/charsheet-bust.png.
 */
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split("=")[1] : fallback;
};
const LOOKS = arg("looks", "saintess,knight,priest,nurse").split(",");
const POSES = arg("poses", "idle,point,pray,raise,strike,hips").split(",");
// which body: the modelled one (src/anime/render/body3d) is the default; `BODY=2d npm run charsheet` draws the old 2D body
const BODY = process.env.BODY || "3d";

const PAGE = `
import { EXPRESSIONS, POSES } from "./src/anime/engine/vocab";
import { drawCharacter } from "./src/anime/render/character";
import { LOOK_TABLE } from "./src/anime/render/looks";
import { setBodyMode } from "./src/anime/render/body-mode";
setBodyMode(__BODY__);
window.sheet = (looks, poses, u, cw, ch, headY) => {
  const sheet = document.createElement("canvas");
  sheet.width = cw * poses.length;
  sheet.height = ch * looks.length;
  const ctx = sheet.getContext("2d");
  for (const [r, name] of looks.entries()) {
    for (const [c, pose] of poses.entries()) {
      const look = LOOK_TABLE[name];
      ctx.save();
      ctx.translate(c * cw, r * ch);
      ctx.beginPath();
      ctx.rect(0, 0, cw, ch);
      ctx.clip();
      const g = ctx.createLinearGradient(0, 0, 0, ch);
      g.addColorStop(0, "#cfc4e6");
      g.addColorStop(1, "#ead9c6");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
      if (look) {
        drawCharacter(
          ctx,
          { subject: { id: name, expr: "neutral", pose, flags: [] }, x: cw / 2, y: headY, u, turn: 1, pose: POSES[pose] },
          look,
          { time: 1.3, talking: false, spec: EXPRESSIONS.neutral, silhouette: false, seed: name }
        );
      }
      ctx.fillStyle = "#333";
      ctx.font = "16px sans-serif";
      ctx.fillText(name + " / " + pose, 8, ch - 10);
      ctx.restore();
    }
  }
  return sheet.toDataURL("image/png");
};
`;

const main = async () => {
  const entry = path.join(root, ".charsheet-entry.ts");
  fs.writeFileSync(entry, PAGE.replace("__BODY__", JSON.stringify(BODY)));
  let js = "";
  try {
    const built = await esbuild.build({ entryPoints: [entry], bundle: true, write: false, format: "iife", absWorkingDir: root });
    js = built.outputFiles[0].text;
  } finally {
    fs.rmSync(entry, { force: true });
  }
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent("<html><body></body></html>");
  await page.addScriptTag({ content: js });
  const out = path.join(root, "out");
  fs.mkdirSync(out, { recursive: true });
  for (const [file, u, cw, ch, headY] of [
    ["charsheet.png", 56, 440, 960, 110],
    ["charsheet-bust.png", 150, 560, 760, 250],
  ]) {
    const url = await page.evaluate(([l, p, a, b, c, d]) => window.sheet(l, p, a, b, c, d), [LOOKS, POSES, u, cw, ch, headY]);
    fs.writeFileSync(path.join(out, file), Buffer.from(url.split(",")[1], "base64"));
    console.log(`wrote out/${file}`);
  }
  await browser.close();
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
