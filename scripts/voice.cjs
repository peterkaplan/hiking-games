/**
 * Record every spoken line of an episode with ElevenLabs and lay the takes
 * under the rendered video.
 *
 *   NODE_USE_ENV_PROXY=1 node scripts/voice.cjs record   make the takes, write each line's length into the script
 *   node scripts/voice.cjs mix                           after `npm run render`: out/ep01-voiced.mp4
 *
 * Takes are cached in out/voice/ by voice and text, so a re-run only records
 * what changed. The API key comes from the environment's network secret.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const esbuild = require("esbuild");

const root = path.resolve(__dirname, "..");
const SCRIPT = path.join(root, "src/anime/episodes/ep01.ts");
const OUT = path.join(root, "out/voice");
const API = "https://api.elevenlabs.io/v1";

// casting: speaker id (or line kind) to an ElevenLabs voice name
const CASTING = { sera: "Lily", cedric: "Liam", kael: "Brian", lilia: "Jessica", mika: "Jessica", narr: "Alice", crowd: "Laura" };

const loadEpisode = () => {
  const built = esbuild.buildSync({
    stdin: {
      contents: `import { parseScript } from "./src/anime/engine/parse"; import { EP01 } from "./src/anime/episodes/ep01"; module.exports = parseScript(EP01);`,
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
  return mod.exports;
};

const spoken = (episode) =>
  episode.shots.flatMap((shot) =>
    shot.lines
      .filter((l) => l.kind === "say" || l.kind === "think" || l.kind === "narr")
      .map((line) => ({ shot, line, voice: CASTING[line.kind === "narr" ? "narr" : (line.speakerId ?? "crowd")] ?? CASTING.crowd }))
  );

// capitals mark emphasis on screen; read aloud they would be spelled out
const sayable = (text) => text.replace(/\b[A-Z]{2,}\b/g, (w) => w.charAt(0) + w.slice(1).toLowerCase());
const takePath = (voice, text) => path.join(OUT, `${voice}-${crypto.createHash("sha1").update(`${voice}:${text}`).digest("hex").slice(0, 10)}.mp3`);
const seconds = (file) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim());

const record = async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const headers = { "xi-api-key": "proxy-injected", "content-type": "application/json" };
  const list = await fetch(`${API}/voices`, { headers });
  if (!list.ok) {
    throw new Error(`Listing voices failed: ${list.status} ${await list.text()}`);
  }
  const { voices } = await list.json();
  const lines = spoken(loadEpisode());
  const jobs = lines.map(({ line, voice }) => async () => {
    const text = sayable(line.text);
    const file = takePath(voice, text);
    if (!fs.existsSync(file)) {
      const found = voices.find((v) => v.name.startsWith(voice));
      if (!found) {
        throw new Error(`No voice named ${voice} on this account`);
      }
      const res = await fetch(`${API}/text-to-speech/${found.voice_id}?output_format=mp3_44100_128`, {
        method: "POST",
        headers,
        body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
      });
      if (!res.ok) {
        throw new Error(`${voice}: ${res.status} ${await res.text()}`);
      }
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    }
    return { src: line.src, length: seconds(file) };
  });
  // the account allows two requests at once, so the takes are made in turn
  const lengths = [];
  await jobs.reduce((chain, job) => chain.then(job).then((r) => lengths.push(r)), Promise.resolve());
  // write each take's length onto its line of the script
  const source = fs.readFileSync(SCRIPT, "utf8").split("\n");
  const offset = source.findIndex((l) => l.includes("export const EP01"));
  for (const { src, length } of lengths) {
    const i = offset + src - 1;
    source[i] = `${source[i].replace(/\s@\d+(\.\d+)?$/, "")} @${length.toFixed(2)}`;
  }
  fs.writeFileSync(SCRIPT, source.join("\n"));
  process.stdout.write(`${lengths.length} lines recorded\n`);
};

const mix = () => {
  const episode = loadEpisode();
  const lines = spoken(episode);
  const inputs = [];
  const filters = [];
  for (const [i, { shot, line, voice }] of lines.entries()) {
    inputs.push("-i", takePath(voice, sayable(line.text)));
    const ms = Math.round((shot.start + line.start) * 1000);
    // inner voice sits a little back, with a touch of room on it
    const colour = line.kind === "think" ? ",volume=0.85,aecho=0.8:0.5:60:0.25" : "";
    filters.push(`[${i}:a]aresample=44100${colour},adelay=${ms}:all=1[a${i}]`);
  }
  const video = path.join(root, "out/ep01-final.mp4");
  const out = path.join(root, "out/ep01-voiced.mp4");
  const mixed = `${lines.map((_, i) => `[a${i}]`).join("")}amix=inputs=${lines.length}:normalize=0,apad[aout]`;
  execFileSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", ...inputs, "-i", video, "-filter_complex", `${filters.join(";")};${mixed}`, "-map", `${lines.length}:v`, "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out],
    { stdio: "inherit" }
  );
  process.stdout.write(`${out}\n`);
};

const run = process.argv[2] === "mix" ? Promise.resolve().then(mix) : record();
run.catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
});
