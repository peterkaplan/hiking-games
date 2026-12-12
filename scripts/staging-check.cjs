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
 * a grab, a push, a point), how far the hand is from the point it should reach (px, m): in the world staging the
 * drawn hand's knuckles, palm or fingertip against the mark on the other's posed body (engine/reach.ts), with the
 * worst and middle miss over the frames it is held there. For each one who plays to someone (the world staging):
 * how far round from the lens the line to them is, how far the body is drawn turned and so how much it is cheated to
 * the lens (fails past 20 degrees), and how far the drawn eyes' look misses the other's head (fails past 10 degrees,
 * worst over the shot). On the drawn picture (the pixel test, `--no-pixels` skips it): for each hand held on
 * someone, the frame drawn as the film draws it at the first, middle and last instant it is held, and how far the
 * reaching figure's own drawn hand, round the point it lands on, is from the other's drawn body, hair and clothes
 * (px; fails past 4; `--pixel-crops=dir` saves what it measured, one picture an instant). In a shot in which someone lunges or is driven back, how far across the frame each drawn
 * head goes (fails outside 15-85% of the width). Ends with a summary. `--json=file` also writes the raw lines.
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
import { shotWorldOf } from "./src/anime/engine/camera";
import { landingsOf } from "./src/anime/engine/reach";
import { stageAt } from "./src/anime/engine/stage";
import { drawFrame } from "./src/anime/render/index";
import { setFigureTap } from "./src/anime/render/final";
const ep = parseScript(EPISODES[__EPISODE__]);
window.report = (only) => {
  setStyle(__STYLE__ || "cel");
  return JSON.parse(JSON.stringify(stagingReport(ep, only)));
};
// The pixel test: the frame drawn as the film draws it, each figure's own layer kept; then, round the point a hand
// should land on, how far the reaching figure's drawn hand is from the drawn body (hair and clothes) of the other.
const TIP = 0.4;
const AROUND = 90;
window.pixels = (asks) => {
  setStyle(__STYLE__ || "cel");
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1920;
  const ctx = c.getContext("2d");
  const out = [];
  for (const a of asks) {
    const shot = ep.shots[a.n - 1];
    const s = a.s;
    const layers = new Map();
    setFigureTap((id, layer, pixel) => {
      const keep = document.createElement("canvas");
      keep.width = layer.width;
      keep.height = layer.height;
      keep.getContext("2d").drawImage(layer, 0, 0);
      layers.set(id, { keep, pixel });
    });
    drawFrame(ctx, ep, shot.start + s, { mode: "final", guides: false });
    setFigureTap(null);
    const world = shotWorldOf(ep, shot, s, stageAt(shot, Math.floor(s * 12) / 12));
    const l = landingsOf(shot, s).find((x) => x.index === a.index && x.side === a.side && x.gesture === a.gesture);
    const me = world.figures.find((f) => f.index === a.index);
    const them = world.figures.find((f) => f.index === a.otherIndex);
    const mine = me && layers.get(me.place.subject.id);
    const theirs = them && layers.get(them.place.subject.id);
    if (!(l && me && them && mine && theirs)) {
      out.push({ ...a, s, gap: null, why: !l ? "no landing" : "no layer" });
      continue;
    }
    const px = mine.pixel;
    const tip = Math.max(6, me.place.u * TIP);
    const R = tip + AROUND;
    const x0 = Math.max(0, Math.floor((l.hand.x - R) * px));
    const y0 = Math.max(0, Math.floor((l.hand.y - R) * px));
    const x1 = Math.min(mine.keep.width, Math.ceil((l.hand.x + R) * px));
    const y1 = Math.min(mine.keep.height, Math.ceil((l.hand.y + R) * px));
    const w = x1 - x0;
    const h = y1 - y0;
    if (w <= 0 || h <= 0) {
      out.push({ ...a, s, gap: null, why: "off the frame" });
      continue;
    }
    const A = mine.keep.getContext("2d").getImageData(x0, y0, w, h).data;
    const B = theirs.keep.getContext("2d").getImageData(x0, y0, w, h).data;
    // distance (canvas px, 8-way chamfer) from every pixel to the other's drawn body
    const INF = 1e9;
    const d = new Float32Array(w * h).fill(INF);
    for (let i = 0; i < w * h; i += 1) if (B[i * 4 + 3] >= 128) d[i] = 0;
    const D = Math.SQRT2;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 1);
      if (y > 0) v = Math.min(v, d[i - w] + 1);
      if (x > 0 && y > 0) v = Math.min(v, d[i - w - 1] + D);
      if (x < w - 1 && y > 0) v = Math.min(v, d[i - w + 1] + D);
      d[i] = v;
    }
    for (let y = h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1) {
      const i = y * w + x;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < h - 1) v = Math.min(v, d[i + w] + 1);
      if (x < w - 1 && y < h - 1) v = Math.min(v, d[i + w + 1] + D);
      if (x > 0 && y < h - 1) v = Math.min(v, d[i + w - 1] + D);
      d[i] = v;
    }
    // the reaching hand: its own drawn pixels within a hand's reach of the point it lands on
    let best = INF;
    let drawn = 0;
    const cx = l.hand.x * px - x0;
    const cy = l.hand.y * px - y0;
    const r2 = (tip * px) ** 2;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r2) continue;
      const i = y * w + x;
      if (A[i * 4 + 3] < 128) continue;
      drawn += 1;
      best = Math.min(best, d[i]);
    }
    // (a picture of what was measured: the reaching figure red, the other blue, the point and the hand's reach marked)
    const crop = document.createElement("canvas");
    crop.width = w;
    crop.height = h;
    const cc = crop.getContext("2d");
    const img = cc.createImageData(w, h);
    for (let i = 0; i < w * h; i += 1) {
      const a1 = A[i * 4 + 3] >= 128;
      const b1 = B[i * 4 + 3] >= 128;
      img.data[i * 4] = a1 ? 230 : 30;
      img.data[i * 4 + 1] = a1 && b1 ? 200 : 30;
      img.data[i * 4 + 2] = b1 ? 230 : 30;
      img.data[i * 4 + 3] = 255;
    }
    cc.putImageData(img, 0, 0);
    cc.strokeStyle = "#fff";
    cc.beginPath();
    cc.arc(cx, cy, tip * px, 0, Math.PI * 2);
    cc.stroke();
    out.push({ ...a, s, gap: drawn === 0 ? null : best >= INF ? null : best / px, why: drawn === 0 ? "no hand drawn at the mark" : best >= INF ? "nothing of the other near it" : "", crop: crop.toDataURL("image/png") });
  }
  return out;
};
`;

/** A body cheated to the lens more than this, or eyes missing the head they look at by more than this, fails (degrees). */
const CHEAT_FAIL = 20.5;
const EYE_FAIL = 10;
// a figure further than this on the floor across a cut, with no move to take it there, is a continuity error (m)
const JUMP_FAIL = 0.5;
// an arm whose hand has landed on someone straighter than this at the elbow is a stick held out (degrees)
const ELBOW_FAIL = 150;
// a hand drawn this far (frame px) or more off the other's drawn body while it is held on them is not touching
const PIXEL_FAIL = 4;
// with a lunge or a recoil in the shot, every drawn head stays within this share of the frame's width
const ACROSS = [0.15, 0.85];

const f1 = (v) => (v === null || v === undefined ? "  -" : v.toFixed(1));
const f2 = (v) => v.toFixed(2);
const pad = (s, n) => String(s).padEnd(n);
const padL = (s, n) => String(s).padStart(n);

const main = async () => {
  const built = await esbuild.build({
    stdin: { contents: PAGE.replace("__EPISODE__", JSON.stringify(NAME)).replaceAll("__STYLE__", JSON.stringify(process.env.STYLE || "")), resolveDir: root, loader: "ts" },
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
  // the pixel test, on the drawn picture: up to three instants each touching hand is held (first, middle, last)
  const asks = [];
  if (!process.argv.includes("--no-pixels")) {
    for (const l of lines) {
      for (const h of l.hands) {
        // (a finger that stops short on purpose: at the lookdev instant, how far clear of the other's drawn body it is)
        if (!h.touches && h.index !== undefined && h.hand) {
          asks.push({ n: l.n, s: l.t, index: h.index, otherIndex: h.otherIndex, side: h.side, gesture: h.gesture, id: h.id });
          continue;
        }
        if (!(h.touches && h.heldAt && h.heldAt.length > 0)) {
          continue;
        }
        const at = h.heldAt;
        const picks = [...new Set([at[0], at[Math.floor(at.length / 2)], at[at.length - 1]])];
        for (const s of picks) {
          asks.push({ n: l.n, s, index: h.index, otherIndex: h.otherIndex, side: h.side, gesture: h.gesture, id: h.id });
        }
      }
    }
  }
  const measured = asks.length > 0 ? await page.evaluate((a) => window.pixels(a), asks) : [];
  // --pixel-crops=dir: what the pixel test saw, one picture per instant (the reaching figure red, the other blue)
  const crops = process.argv.find((a) => a.startsWith("--pixel-crops="));
  if (crops) {
    const dir = crops.slice(14);
    require("node:fs").mkdirSync(dir, { recursive: true });
    for (const m of measured) {
      if (m.crop) {
        require("node:fs").writeFileSync(path.join(dir, `shot${m.n}-${m.id}-${m.gesture}-${m.s.toFixed(2)}.png`), Buffer.from(m.crop.split(",")[1], "base64"));
      }
    }
  }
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
  const hands = [];
  const looks = [];
  const pixelHands = [];
  const pixelShort = [];
  const acrossAll = [];
  for (const l of lines) {
    say("");
    say(`shot ${l.n}  ${l.location} ${l.framing}  at ${l.t.toFixed(2)} s${l.from ? `  (cut from shot ${l.from})` : ""}`);
    for (const p of l.people) {
      say(`  ${pad(p.id, 5)} feet x ${padL(f2(p.feet[0]), 6)} z ${padL(f2(p.feet[2]), 6)}   head ${padL(p.head.x.toFixed(0), 5)},${padL(p.head.y.toFixed(0), 5)}  u ${padL(p.head.u.toFixed(0), 4)}   depth ${f2(p.depth)} m${p.hidden ? "  (out of frame)" : ""}${p.cheat > 0.005 ? (p.why === "shoulder" ? `  (shoulder: cheated ${f2(p.cheat)} m toward the lens for this shot)` : p.why === "depth" ? `  (near/far: cheated ${f2(p.cheat)} m along the lens for this shot)` : `  (cheated ${f2(p.cheat)} m to stand across the swung wide lens for this shot)`) : ""}`);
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
      jumpsAll.push({ ...j, id: `${j.id}@${l.n}` });
      const broken = j.world > JUMP_FAIL && !j.moved;
      say(`  cut ${pad(j.id, 5)} jumps ${padL(j.screen.toFixed(0), 5)} px in the frame, ${f2(j.world)} m on the floor (blocked place)${broken ? "  ERROR: no move takes them there" : j.moved && j.world > JUMP_FAIL ? "  (a move in the shot)" : ""}`);
    }
    for (const h of l.hands) {
      if (h.side === undefined) {
        // the old staging: the nearest hand against the core's target point
        say(`  hand ${pad(h.id, 5)} ${pad(h.gesture, 7)} -> ${pad(h.other, 5)} ${pad(h.target, 9)} ${padL(h.px.toFixed(0), 5)} px  ${f2(h.m)} m  ${h.touches ? "(not put on the body in the old staging)" : "(points at it, stops short on purpose)"}`);
        continue;
      }
      hands.push(h);
      const which = h.side > 0 ? "lead" : "other";
      const now = h.px === null || Number.isNaN(h.px) ? "  not in the gesture at this instant" : `${padL(h.px.toFixed(0), 5)} px ${f2(h.m)} m  into it ${h.weight.toFixed(2)}`;
      const what = h.touches ? (h.held ? `  held ${h.held.samples} frames: worst ${h.held.worstPx.toFixed(0)} px (${f2(h.held.worstM)} m), median ${h.held.medianPx.toFixed(0)} px` : "") : `  (stops short on purpose; finger ${(h.aimOff ?? 0).toFixed(0)} deg off the face)`;
      const elbow = h.elbow === undefined || h.elbow === null ? "" : `  elbow ${h.elbow.toFixed(0)} deg as it lands${h.elbow > ELBOW_FAIL ? "  FAIL" : ""}`;
      say(`  hand ${pad(h.id, 5)} ${pad(h.gesture, 7)} ${pad(which, 5)} -> ${pad(h.other, 5)} ${pad(h.target, 8)} ${now}${what}${elbow}`);
      const seen = measured.filter((m) => m.n === l.n && m.index === h.index && m.side === h.side && m.gesture === h.gesture);
      if (seen.length > 0 && !h.touches) {
        const want = l.people.find((p) => p.id === h.other)?.head.u ?? 0;
        const m = seen[0];
        const near = m.gap !== null && m.gap < want;
        pixelShort.push({ id: `${h.id}@${l.n}`, near });
        say(`       drawn: finger clear of the other's drawn body by ${m.gap === null ? m.why : `${m.gap.toFixed(0)} px`} (wants half a head's width, ${want.toFixed(0)} px, or more)${near ? "  FAIL" : ""}`);
      } else if (seen.length > 0) {
        const worst = Math.max(...seen.map((m) => (m.gap === null ? Number.POSITIVE_INFINITY : m.gap)));
        pixelHands.push({ id: `${h.id}@${l.n}`, worst });
        const each = seen.map((m) => `${m.s.toFixed(2)} s ${m.gap === null ? m.why : `${m.gap.toFixed(1)} px`}`).join(", ");
        say(`       drawn: hand to the other's drawn body ${each}${worst > PIXEL_FAIL ? "  FAIL" : ""}`);
      }
    }
    if (l.hands.length === 0 && l.pairs.length > 0) {
      say("  hand  (no gesture onto another body in this shot)");
    }
    for (const a of l.across ?? []) {
      const out = a.least < ACROSS[0] || a.most > ACROSS[1];
      acrossAll.push({ id: `${a.id}@${l.n}`, out });
      say(`  frame ${pad(a.id, 5)} head across the frame over the shot ${(a.least * 100).toFixed(0)}-${(a.most * 100).toFixed(0)}% of the width${out ? `  FAIL (keep within ${ACROSS[0] * 100}-${ACROSS[1] * 100}% when someone lunges or is driven back)` : ""}`);
    }
    for (const k of l.looks ?? []) {
      looks.push(k);
      const body = `body ${padL(k.turned.toFixed(0), 4)} deg round (${k.away ? "back to the lens" : "seen from the front"}), wants ${padL(k.want.toFixed(0), 4)}: cheated ${padL(k.cheat.toFixed(0), 4)} deg to the lens${Math.abs(k.cheat) > CHEAT_FAIL ? "  FAIL" : ""}`;
      const eyes = k.eyes ? `   eyes miss ${padL(k.eyes.miss.toFixed(1), 5)} deg (want ${k.eyes.want.toFixed(0)} deg off the lens toward ${k.eyes.wantDir.toFixed(0)}, drawn ${k.eyes.got.toFixed(0)} toward ${k.eyes.gotDir.toFixed(0)}), worst over shot ${k.eyes.worst.toFixed(1)}${k.eyes.worst > EYE_FAIL ? "  FAIL" : ""}` : k.away ? "   eyes not seen" : "   eyes not aimed";
      say(`  look ${pad(k.id, 5)} -> ${pad(k.other, 5)} ${body}${eyes}`);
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
    const errors = jumpsAll.filter((j) => j.world > JUMP_FAIL && !j.moved);
    say(`  continuity: floor jumps over ${JUMP_FAIL} m at a cut with no move to explain them: ${errors.length}${errors.length > 0 ? `  ERROR (${errors.map((j) => j.id).join(", ")})` : ""}`);
  }
  if (hands.length > 0) {
    const touching = hands.filter((h) => h.touches && h.held);
    const worst = touching.map((h) => h.held.worstPx).sort((a, b) => a - b);
    const within = (px) => touching.filter((h) => h.held.worstPx <= px).length;
    say(`  hands onto bodies (engine/reach.ts): ${hands.length}; touching and held: ${touching.length}, worst miss while held: median ${worst.length ? worst[Math.floor(worst.length / 2)].toFixed(0) : "-"} px, max ${worst.length ? worst[worst.length - 1].toFixed(0) : "-"} px; within 12 px: ${within(12)}, within 30 px: ${within(30)}`);
    const bent = hands.filter((h) => typeof h.elbow === "number").map((h) => h.elbow).sort((a, b) => a - b);
    if (bent.length > 0) {
      say(`  elbows as a hand lands: ${bent.length}; median ${bent[Math.floor(bent.length / 2)].toFixed(0)} deg, straightest ${bent[bent.length - 1].toFixed(0)} deg; over ${ELBOW_FAIL} deg: ${bent.filter((v) => v > ELBOW_FAIL).length}${bent.some((v) => v > ELBOW_FAIL) ? "  FAIL" : ""}`);
    }
    const pts = hands.filter((h) => !h.touches && !Number.isNaN(h.px));
    if (pts.length > 0) {
      say(`  fingers pointed (stopping short): ${pts.length}; aimed off the face by at most ${Math.max(...pts.map((h) => h.aimOff)).toFixed(0)} deg`);
    }
  }
  if (pixelHands.length > 0) {
    const bad = pixelHands.filter((p) => p.worst > PIXEL_FAIL);
    say(`  hands on the drawn picture (pixel test): ${pixelHands.length}; a drawn hand more than ${PIXEL_FAIL} px off the other's drawn body: ${bad.length}${bad.length > 0 ? `  FAIL (${bad.map((p) => p.id).join(", ")})` : ""}`);
  }
  if (pixelShort.length > 0) {
    const bad = pixelShort.filter((p) => p.near);
    say(`  fingers stopping short, on the drawn picture: ${pixelShort.length}; nearer the other's body than half a head's width: ${bad.length}${bad.length > 0 ? `  FAIL (${bad.map((p) => p.id).join(", ")})` : ""}`);
  }
  if (acrossAll.length > 0) {
    const bad = acrossAll.filter((a) => a.out);
    say(`  heads kept across the frame in shots with a lunge or a recoil: ${acrossAll.length}; outside ${ACROSS[0] * 100}-${ACROSS[1] * 100}%: ${bad.length}${bad.length > 0 ? `  FAIL (${bad.map((a) => a.id).join(", ")})` : ""}`);
  }
  if (looks.length > 0) {
    const cheats = looks.map((k) => Math.abs(k.cheat)).sort((a, b) => a - b);
    const seen = looks.filter((k) => k.eyes);
    const miss = seen.map((k) => k.eyes.worst).sort((a, b) => a - b);
    say(`  figures turned to whoever they play to: ${looks.length} (${looks.filter((k) => k.away).length} with their backs to the lens); cheat to the lens median ${cheats[Math.floor(cheats.length / 2)].toFixed(0)} deg, max ${cheats[cheats.length - 1].toFixed(0)} deg; over ${CHEAT_FAIL.toFixed(0)} deg: ${cheats.filter((c) => c > CHEAT_FAIL).length}`);
    if (miss.length > 0) {
      say(`  eye lines (eyes aimed at the other's head): ${seen.length}; worst miss over the shot median ${miss[Math.floor(miss.length / 2)].toFixed(1)} deg, max ${miss[miss.length - 1].toFixed(1)} deg; over ${EYE_FAIL} deg: ${miss.filter((m) => m > EYE_FAIL).length}`);
    }
  }
  process.stdout.write(`${out.join("\n")}\n`);
  const json = process.argv.find((a) => a.startsWith("--json="));
  if (json) {
    require("node:fs").writeFileSync(json.slice(7), JSON.stringify(lines));
  }
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
