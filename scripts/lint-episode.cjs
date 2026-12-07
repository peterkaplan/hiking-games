/**
 * Timing and retention checks for the current episode.
 *
 *   node scripts/lint-episode.cjs    beats, shot list, then every warning
 */
const path = require("node:path");
const esbuild = require("esbuild");

const root = path.resolve(__dirname, "..");
const built = esbuild.buildSync({
  stdin: {
    contents: `import { parseScript } from "./src/anime/engine/parse"; import { beatSpans, lintEpisode } from "./src/anime/engine/lint"; import { EPISODES } from "./src/anime/episodes/index"; const ep = parseScript(EPISODES[${JSON.stringify(process.env.EPISODE || "ep01")}]); module.exports = { ep, beats: beatSpans(ep), notes: [...ep.diagnostics, ...lintEpisode(ep)] };`,
    resolveDir: root,
    loader: "ts",
  },
  bundle: true,
  write: false,
  platform: "node",
  format: "cjs",
});
const mod = { exports: {} };
new Function("module", "exports", built.outputFiles[0].text)(mod, mod.exports);
const { ep, beats, notes } = mod.exports;
const say = (text) => process.stdout.write(`${text}\n`);
for (const b of beats) {
  say(`${b.start.toFixed(1).padStart(5)} ${b.duration.toFixed(1).padStart(5)}  ${b.beat}`);
}
say(`total ${ep.duration}s, ${ep.shots.length} shots`);
for (const d of notes) {
  say(`${d.level}  ${d.message}`);
}
process.exitCode = notes.some((d) => d.level === "error") ? 1 : 0;
