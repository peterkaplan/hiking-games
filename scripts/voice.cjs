/**
 * Record every spoken line of an episode with ElevenLabs and lay the takes
 * under the rendered video.
 *
 *   NODE_USE_ENV_PROXY=1 node scripts/voice.cjs record   make the takes, write each line's length into the script
 *   NODE_USE_ENV_PROXY=1 node scripts/voice.cjs sounds   make the sound effects and music cues
 *   node scripts/voice.cjs mix                           after `npm run render`: out/ep01-voiced.mp4
 *
 * Takes are cached in out/voice/ by voice and text, so a re-run only records
 * what changed. The API key comes from the environment's network secret.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync, spawnSync } = require("node:child_process");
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

// every sound the episode can call for, as a prompt for the sound generator;
// beds are placed by average level and hits by peak, in dB (the voices average about -21)
const SOUNDS = {
  waltz: { text: "Elegant orchestral ballroom waltz, strings and harpsichord, royal court, instrumental music", seconds: 20, level: -33 },
  murmur: { text: "Quiet murmur of a large aristocratic crowd in an echoing marble ballroom, no music", seconds: 12, level: -38 },
  slap: { text: "A single sharp slap across a face in a large echoing hall", seconds: 1.5, peak: -1 },
  ring: { text: "High pitched ear ringing tone after a blow, with a slow muffled heartbeat", seconds: 3, level: -30 },
  memory: { text: "Dreamy reverse cymbal swell into a soft shimmering chime, a memory returning", seconds: 3, level: -26 },
  office: { text: "Quiet empty office at night, fluorescent light hum, faint keyboard typing", seconds: 8, level: -36 },
  whoosh: { text: "Short bright whoosh transition", seconds: 1, peak: -10 },
  dread: { text: "Low ominous sustained string drone, dark cinematic tension, instrumental", seconds: 8, level: -30 },
  thunder: { text: "A sudden crack of thunder", seconds: 2.5, peak: -4 },
  resolve: { text: "Graceful confident string and harp phrase, a noble lady makes up her mind, instrumental music", seconds: 9, level: -29 },
  gasp: { text: "A crowd of nobles gasping in shock in a large hall", seconds: 2, peak: -7 },
  doors: { text: "Huge heavy wooden palace doors burst open with a deep boom that echoes", seconds: 3, peak: -1.5 },
  menace: { text: "Deep cold cinematic bass drone with slow heavy footsteps on marble", seconds: 6, level: -28 },
  romance: { text: "Soft romantic solo piano with shimmering strings ending on a suspended unresolved chord, instrumental music", seconds: 12, level: -23 },
};

/** Gain in dB that brings a sound to its place in the mix: beds by average level, hits by peak. */
const gainFor = (name) => {
  const spec = SOUNDS[name];
  const log = spawnSync("ffmpeg", ["-i", soundPath(name), "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const read = (key) => Number(new RegExp(`${key}: (-?[0-9.]+)`).exec(log)?.[1] ?? 0);
  return spec.peak === undefined ? spec.level - read("mean_volume") : spec.peak - read("max_volume");
};

const soundPath = (name) => path.join(root, "out/sound", `${name}.mp3`);

/** Where each sound falls, read off the script: its slams, effects, sets and beats. */
const cueSheet = (episode) => {
  const cues = [];
  const add = (name, at, length) => cues.push({ name, at, length });
  const beat = (re) => episode.shots.filter((sh) => re.test(sh.beat));
  let slapAt = null;
  for (const [i, shot] of episode.shots.entries()) {
    const prev = episode.shots[i - 1];
    for (const line of shot.lines) {
      if (line.kind === "big" && /SLAP/i.test(line.text)) {
        slapAt = shot.start + line.start;
        add("slap", slapAt);
        add("ring", slapAt + 0.5, 3);
      }
      if (line.kind === "sfx" && /BOOM/i.test(line.text)) {
        add("doors", shot.start + line.start);
        add("menace", shot.start + line.start + 0.8, shot.duration + 2);
      }
    }
    if (shot.fx.includes("thunder")) {
      add("thunder", shot.start);
    }
    if (shot.location === "office") {
      if (prev && prev.location !== "office") {
        add("memory", shot.start - 0.4);
      }
      add("office", shot.start, shot.duration);
    } else if (shot.fx.includes("flash") && prev && prev.location === "office") {
      add("whoosh", shot.start - 0.1);
    }
    if (shot.subjects.some((sub) => sub.id === "crowd")) {
      add("gasp", shot.start);
    }
  }
  // the court plays on until the slap stops it dead
  if (slapAt !== null) {
    add("waltz", 0, slapAt);
    add("murmur", 0, slapAt);
  }
  const span = (shots) => (shots.length ? [shots[0].start, shots.at(-1).start + shots.at(-1).duration] : null);
  const doom = span(beat(/DOOM/));
  if (doom) {
    add("dread", doom[0], doom[1] - doom[0] + 0.5);
  }
  const turn = span(beat(/REVERS/));
  if (turn) {
    add("resolve", turn[0] + 1.2, turn[1] - turn[0]);
  }
  const cliff = span(beat(/CLIFF/));
  if (cliff) {
    add("romance", cliff[0] + 1.0, cliff[1] - cliff[0]);
  }
  return cues;
};

const sounds = async () => {
  fs.mkdirSync(path.join(root, "out/sound"), { recursive: true });
  const headers = { "xi-api-key": "proxy-injected", "content-type": "application/json" };
  const jobs = Object.entries(SOUNDS)
    .filter(([name]) => !fs.existsSync(soundPath(name)))
    .map(([name, spec]) => async () => {
      const res = await fetch(`${API}/sound-generation`, {
        method: "POST",
        headers,
        body: JSON.stringify({ text: spec.text, duration_seconds: spec.seconds, prompt_influence: 0.5 }),
      });
      if (!res.ok) {
        throw new Error(`${name}: ${res.status} ${await res.text()}`);
      }
      fs.writeFileSync(soundPath(name), Buffer.from(await res.arrayBuffer()));
      process.stdout.write(`${name}\n`);
    });
  await jobs.reduce((chain, job) => chain.then(job), Promise.resolve());
};

const mix = () => {
  const episode = loadEpisode();
  const inputs = [];
  const filters = [];
  const labels = [];
  const lay = (file, at, chain) => {
    const i = labels.length;
    inputs.push("-i", file);
    filters.push(`[${i}:a]aresample=44100,aformat=channel_layouts=stereo${chain},adelay=${Math.max(0, Math.round(at * 1000))}:all=1[a${i}]`);
    labels.push(`[a${i}]`);
  };
  for (const { shot, line, voice } of spoken(episode)) {
    // inner voice sits a little back, with a touch of room on it
    lay(takePath(voice, sayable(line.text)), shot.start + line.start, line.kind === "think" ? ",volume=0.85,aecho=0.8:0.5:60:0.25" : "");
  }
  for (const cue of cueSheet(episode)) {
    const spec = SOUNDS[cue.name];
    if (!fs.existsSync(soundPath(cue.name))) {
      continue;
    }
    const length = Math.min(cue.length ?? spec.seconds, spec.seconds);
    const fade = Math.min(0.6, length / 3);
    lay(soundPath(cue.name), cue.at, `,atrim=0:${length.toFixed(2)},afade=t=out:st=${(length - fade).toFixed(2)}:d=${fade.toFixed(2)},volume=${gainFor(cue.name).toFixed(1)}dB`);
  }
  const video = path.join(root, "out/ep01-final.mp4");
  const out = path.join(root, "out/ep01-voiced.mp4");
  const mixed = `${labels.join("")}amix=inputs=${labels.length}:normalize=0,alimiter=limit=0.95,apad[aout]`;
  execFileSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", ...inputs, "-i", video, "-filter_complex", `${filters.join(";")};${mixed}`, "-map", `${labels.length}:v`, "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out],
    { stdio: "inherit" }
  );
  process.stdout.write(`${out}\n`);
};

const STEPS = { mix: () => Promise.resolve().then(mix), sounds, record };
const run = (STEPS[process.argv[2]] ?? record)();
run.catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
});
