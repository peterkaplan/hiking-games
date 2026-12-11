/**
 * Model sheets: every character look drawn on a plain card, full figure and
 * bust, in a row of poses. Costume and anatomy work is judged here, away from
 * sets, captions and camera moves.
 *
 *   npm run charsheet                              the cast of the default episode looks
 *   npm run charsheet -- --looks=saintess,knight   chosen looks (names in looks.ts)
 *   npm run charsheet -- --poses=idle,point,pray   chosen poses (names in vocab.ts)
 *   npm run charsheet -- --flags=profile           subject flags on every figure (as a script writes them)
 *   npm run charsheet -- --extras=nocape           extras added to every look (nocape: a kit without its cape;
 *                                                  noskirt: the legs under a skirt, for measuring them)
 *   npm run charsheet -- --bg=none                 a transparent card, for measuring the figures' masks
 *   npm run charsheet -- --arms-only               only the arms (a figure's second pass), for taking them out of a mask
 *   BODY=2d npm run charsheet                      the old drawn body, for comparison (the modelled one is the default)
 *
 * Full figures stand on one floor line (each placed by its own build's floorY, looks.ts buildOf), so heights compare
 * across the sheet; the bust pins every head at one height. With one pose the looks stand side by side in a line-up.
 *
 * Writes out/charsheet.png (full figures), out/charsheet-bust.png, and out/charsheet.json (where each figure was put:
 * card, head centre, unit, floor, shoulder and waist rows in px, its chin). Prints checkLooks() (looks.ts).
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
const FLAGS = arg("flags", "").split(",").filter(Boolean);
const EXTRAS = arg("extras", "").split(",").filter(Boolean);
const PLAIN = arg("bg", "card") === "none";
const ARMS = process.argv.includes("--arms-only");
// which body: the modelled one (src/anime/render/body3d) is the default; `BODY=2d npm run charsheet` draws the old 2D body
const BODY = process.env.BODY || "3d";

const PAGE = `
import { EXPRESSIONS, POSES } from "./src/anime/engine/vocab";
import { drawCharacter } from "./src/anime/render/character";
import { buildOf, checkLooks, LOOK_TABLE } from "./src/anime/render/looks";
import { EYE_LINE, FACE_SCALE, neckOf } from "./src/anime/render/head";
import { setBodyMode } from "./src/anime/render/body-mode";
setBodyMode(__BODY__);
window.checks = () => checkLooks();
// cells: [{ look, pose, col, row }]; floor: px from the card's top to the floor line, or null to pin the head at headY
window.sheet = (cells, flags, u, cw, ch, headY, floor, plain, armsOnly, extras) => {
  const cols = Math.max(...cells.map((c) => c.col)) + 1;
  const rows = Math.max(...cells.map((c) => c.row)) + 1;
  const sheet = document.createElement("canvas");
  sheet.width = cw * cols;
  sheet.height = ch * rows;
  const ctx = sheet.getContext("2d");
  const placed = [];
  for (const { look: name, pose, col, row } of cells) {
    const listed = LOOK_TABLE[name];
    const look = listed && extras.length ? { ...listed, extras: [...listed.extras, ...extras] } : listed;
    ctx.save();
    ctx.translate(col * cw, row * ch);
    ctx.beginPath();
    ctx.rect(0, 0, cw, ch);
    ctx.clip();
    if (!plain) {
      const g = ctx.createLinearGradient(0, 0, 0, ch);
      g.addColorStop(0, "#cfc4e6");
      g.addColorStop(1, "#ead9c6");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
    }
    if (look) {
      const b = buildOf(look, flags);
      const y = floor === null ? headY : floor - b.floorY * u;
      drawCharacter(
        ctx,
        { subject: { id: name, expr: "neutral", pose, flags }, x: cw / 2, y, u, turn: 1, pose: POSES[pose] },
        look,
        { time: 1.3, talking: false, spec: EXPRESSIONS.neutral, silhouette: false, seed: name, ...(armsOnly ? { armsOnly: true } : {}) }
      );
      // the chin, as character.ts sets the drawn head on the neck (HEAD 1.27, NECK 0.2)
      const chin = 1.2 + 1.27 * (EYE_LINE - 1 + FACE_SCALE * neckOf(look).chinY);
      placed.push({ look: name, pose, x: col * cw, y: row * ch, w: cw, h: ch, head: y, u, floor: y + b.floorY * u, shoulder: y + b.shoulderY * u, waist: y + b.waistY * u, hip: y + b.hipY * u, chin: y + chin * u, build: b });
    }
    if (!plain) {
      ctx.fillStyle = "#333";
      ctx.font = "16px sans-serif";
      ctx.fillText(name + " / " + pose, 8, ch - 10);
    }
    ctx.restore();
  }
  return { url: sheet.toDataURL("image/png"), placed };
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
  for (const line of await page.evaluate(() => window.checks())) {
    console.log(`checkLooks: ${line}`);
  }
  // one pose: the looks stand side by side, a line-up; else a row of poses for each look
  const lineup = POSES.length === 1;
  const cells = LOOKS.flatMap((look, r) => POSES.map((pose, c) => (lineup ? { look, pose, col: r, row: 0 } : { look, pose, col: c, row: r })));
  const meta = {};
  for (const [file, u, cw, ch, headY, floor] of [
    ["charsheet.png", 50, 440, 1060, 110, 1020],
    ["charsheet-bust.png", 150, 560, 760, 250, null],
  ]) {
    const res = await page.evaluate(([c, f, a, b, d, e, g, p, k, x]) => window.sheet(c, f, a, b, d, e, g, p, k, x), [cells, FLAGS, u, cw, ch, headY, floor, PLAIN, ARMS, EXTRAS]);
    fs.writeFileSync(path.join(out, file), Buffer.from(res.url.split(",")[1], "base64"));
    meta[file] = res.placed;
    console.log(`wrote out/${file}`);
  }
  fs.writeFileSync(path.join(out, "charsheet.json"), JSON.stringify(meta, null, 1));
  await browser.close();
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
