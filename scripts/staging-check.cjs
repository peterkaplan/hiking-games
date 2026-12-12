/**
 * Staging check: where everyone stands, shot by shot, measured.
 *
 *   EPISODE=repair-ep01 npm run staging-check              every shot with people in a 3D set
 *   EPISODE=repair-ep01 npm run staging-check -- --shots=7,11,12
 *   STAGING=old EPISODE=repair-ep01 npm run staging-check  the lens stood for the 2D layout, as before
 *
 * For each shot (in the cel finish, at the lookdev instant, 0.7 of the way through) it prints each person's feet on
 * the floor (world metres, x and z), their head in the 1080 x 1920 frame and its radius, and how far they are from
 * the lens; then for every two people the clear gap between their bodies in the frame in px (negative: they
 * overlap), the worst it gets over the shot, and whether the beat means them to touch (a grab, a push) or stages
 * them in depth (fg, near, far, a silhouette); how far each one jumps across the cut from the scene's last shot of
 * people, in the frame (px) and on the floor (m); and, for each gesture that puts a hand on someone (a collar grab,
 * a grab, a push, a point), how far the hand is from the point it should reach (px, m). Ends with a summary.
 */
const path = require("node:path");
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const NAME = process.env.EPISODE || "ep01";

const PAGE = `
import { parseScript } from "./src/anime/engine/parse";
import { EPISODES } from "./src/anime/episodes/index";
import { setStyle } from "./src/anime/render/style";
import { stagingReport } from "./src/anime/engine/staging-report";
const ep = parseScript(EPISODES[__EPISODE__]);
window.report = (only) => {
  setStyle(__STYLE__ || "cel");
  return JSON.parse(JSON.stringify(stagingReport(ep, only)));
};
`;

const f1 = (v) => (v === null || v === undefined ? "  -" : v.toFixed(1));
const f2 = (v) => v.toFixed(2);
const pad = (s, n) => String(s).padEnd(n);
const padL = (s, n) => String(s).padStart(n);

const main = async () => {
  const built = await esbuild.build({
    stdin: { contents: PAGE.replace("__EPISODE__", JSON.stringify(NAME)).replace("__STYLE__", JSON.stringify(process.env.STYLE || "")), resolveDir: root, loader: "ts" },
    bundle: true,
    define: { __STYLE_ENV__: JSON.stringify(process.env.STYLE || ""), __PHOTO_ENV__: JSON.stringify(""), __SETS_ENV__: JSON.stringify(""), __STAGING_ENV__: JSON.stringify(process.env.STAGING || "") },
    write: false,
    outdir: "out",
    format: "iife",
    loader: { ".woff2": "dataurl", ".woff": "dataurl", ".css": "empty" },
  });
  const js = built.outputFiles.find((f) => f.path.endsWith(".js")).text;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on("pageerror", (error) => process.stderr.write(`page error: ${error.message}\n`));
  await page.setContent("<html><body></body></html>");
  await page.addScriptTag({ content: js });
  const asked = process.argv.find((a) => a.startsWith("--shots="));
  const only = asked ? asked.slice(8).split(",").flatMap((r) => {
    const [a, b] = r.split("-").map(Number);
    return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a];
  }) : null;
  const lines = await page.evaluate((o) => window.report(o), only);
  await browser.close();
  const out = [];
  const say = (s) => out.push(s);
  say(`staging-check ${NAME}  (${process.env.STAGING === "old" ? "STAGING=old: the lens stood for the 2D layout" : "world staging"}; frame 1080x1920; gaps in px, negative = overlap)`);
  let overlaps = 0;
  let meant = 0;
  let depthStaged = 0;
  let pairsN = 0;
  const gapsTwo = [];
  const jumpsAll = [];
  for (const l of lines) {
    say("");
    say(`shot ${l.n}  ${l.location} ${l.framing}  at ${l.t.toFixed(2)} s${l.from ? `  (cut from shot ${l.from})` : ""}`);
    for (const p of l.people) {
      say(`  ${pad(p.id, 5)} feet x ${padL(f2(p.feet[0]), 6)} z ${padL(f2(p.feet[2]), 6)}   head ${padL(p.head.x.toFixed(0), 5)},${padL(p.head.y.toFixed(0), 5)}  u ${padL(p.head.u.toFixed(0), 4)}   depth ${f2(p.depth)} m${p.hidden ? "  (out of frame)" : ""}${p.cheat > 0.005 ? (p.why === "shoulder" ? `  (shoulder: cheated ${f2(p.cheat)} m toward the lens for this shot)` : `  (cheated ${f2(p.cheat)} m to stand across the swung wide lens for this shot)`) : ""}`);
    }
    for (const q of l.pairs) {
      pairsN += 1;
      const tag = q.contact ? "contact meant" : q.staged ? `in depth (${q.staged})` : "";
      say(`  gap ${pad(`${q.a}-${q.b}`, 11)} ${padL(f1(q.gap), 7)} px   worst over shot ${padL(f1(q.worst), 7)} px  ${tag}`);
      if (q.worst !== null && q.worst < 0) {
        if (q.contact) {
          meant += 1;
        } else if (q.staged) {
          depthStaged += 1;
        } else {
          overlaps += 1;
        }
      }
      if (!q.contact && !q.staged && q.gap !== null) {
        gapsTwo.push(q.gap);
      }
    }
    for (const j of l.jumps) {
      jumpsAll.push(j);
      say(`  cut ${pad(j.id, 5)} jumps ${padL(j.screen.toFixed(0), 5)} px in the frame, ${f2(j.world)} m on the floor (blocked place)`);
    }
    for (const h of l.hands) {
      say(`  hand ${pad(h.id, 5)} ${pad(h.gesture, 7)} -> ${pad(h.other, 5)} ${pad(h.target, 9)} ${padL(h.px.toFixed(0), 5)} px  ${f2(h.m)} m  ${h.touches ? "(the hand landing on the body is not built yet: the reach stream)" : "(points at it, stops short on purpose)"}`);
    }
    if (l.hands.length === 0 && l.pairs.length > 0) {
      say("  hand  (no gesture onto another body in this shot)");
    }
  }
  say("");
  say("summary");
  say(`  shots measured: ${lines.length}; pairs: ${pairsN}`);
  say(`  pairs that overlap at some instant with no contact meant and no depth staging: ${overlaps}`);
  say(`  ...that overlap where contact is meant: ${meant}; that overlap staged in depth (fg/near/far/silhouette): ${depthStaged}`);
  if (gapsTwo.length > 0) {
    const sorted = [...gapsTwo].sort((a, b) => a - b);
    say(`  clear gap side by side at the lookdev instant: min ${sorted[0].toFixed(0)} px, median ${sorted[Math.floor(sorted.length / 2)].toFixed(0)} px`);
  }
  if (jumpsAll.length > 0) {
    const w = jumpsAll.map((j) => j.world).sort((a, b) => a - b);
    say(`  cuts within a scene: ${jumpsAll.length} person-cuts; floor jump median ${w[Math.floor(w.length / 2)].toFixed(2)} m, max ${w[w.length - 1].toFixed(2)} m; over 0.10 m: ${w.filter((v) => v > 0.1).length}`);
  }
  process.stdout.write(`${out.join("\n")}\n`);
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
