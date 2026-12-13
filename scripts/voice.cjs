/**
 * Record every spoken line of an episode with ElevenLabs and lay the takes
 * under the rendered video.
 *
 *   node scripts/voice.cjs cost                          what `record` would spend: the lines with no take yet, in credits
 *   NODE_USE_ENV_PROXY=1 node scripts/voice.cjs record   make the takes, write each line's length into the script
 *   NODE_USE_ENV_PROXY=1 node scripts/voice.cjs sounds   make the sound effects and music cues
 *   node scripts/voice.cjs mix                           after `npm run render`: out/ep01-mix.m4a, out/ep01-voiced.mp4
 *   node scripts/voice.cjs report                        check the mix: speech over music line by line, loudness, peaks, gaps
 *
 * Takes are cached in out/voice/ by voice and text, so a re-run only records
 * what changed. The API key comes from the environment's network secret.
 * `EPISODE=name` picks the script (default ep01).
 *
 * A take costs one credit per character sent, direction included, and the key
 * cannot read the account's balance: run `cost` before rewording lines.
 *
 * `VOICE_ENGINE=local` records with an offline engine instead (Kokoro, run by
 * scripts/tts_local.py): no network, no credits, no acting directions.
 *
 *   VOICE_ENGINE=local node scripts/voice.cjs cost      the lines with no local take yet
 *   VOICE_ENGINE=local node scripts/voice.cjs record    make them, write each line's length into the script
 *
 * Its takes sit in out/voice/ beside the others, named for the Kokoro voice.
 * `mix` and `report` play the engine named in VOICE_ENGINE; with none named,
 * each line plays the take the script was timed to. The model is looked for
 * in out/tts-models/ (or TTS_MODEL), Python in out/tts-venv/ (or TTS_PYTHON).
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync, spawnSync } = require("node:child_process");
const esbuild = require("esbuild");

const root = path.resolve(__dirname, "..");
// which script: `EPISODE=ep01-short node scripts/voice.cjs mix` (names are listed in src/anime/episodes/index.ts)
const NAME = process.env.EPISODE || "ep01";
const SCRIPT = path.join(root, `src/anime/episodes/${NAME}.ts`);
const OUT = path.join(root, "out/voice");
const API = "https://api.elevenlabs.io/v1";

// casting: speaker id (or line kind) to an ElevenLabs voice name
// rin, madam and lawyer are the voices the producer picked by ear from the auditions (scripts/audition.cjs);
// tamsin and jasper were cast by the producer without an audition; felix (The Bell Heard It, episode two) is a stock voice already in use, not yet heard by the producer
const CASTING = { hana: "Jessica", priest: "George", knight: "Harry", narr: "Lily", crowd: "Laura", rin: "Jessica", madam: "Alice", lawyer: "Eric", tamsin: "Jessica", jasper: "Liam", felix: "Harry", kai: "Chris", ari: "Laura", kng: "Daniel", tkb: "Liam", tak: "Liam", nob: "Callum", lady: "Alice" };
// kai, ari, kng, tkb/tak (one boy, two looks), nob and lady ("My Skill Is Only [Repair]?!") are stock voices cast by description; the producer has not heard them yet

// How one episode is voiced when it differs from the casting above. The told stories follow the producer's note of
// 13 December 2026 on how the hit videos are voiced: the ElevenLabs voice Adam ("Dominant, Firm") reading the words
// with no direction, then the audio sped up 1.3 to 1.4 times with the pitch left to rise with it.
//   cast   speaker id to voice name, over CASTING
//   tempo  every ElevenLabs take is played this many times faster, its pitch rising with it (VOICE_TEMPO overrides)
//   plain  a voice-over line with no direction written in the script is sent as its words alone
const RECIPES = {
  "repair-ep03-town": { cast: { kai: "Adam", mim: "Jessica", hea: "George" }, tempo: 1.3, plain: true, music: "numbers" },
  "repair-ep04-town": { music: "numbers" },
};
const RECIPE = { cast: {}, tempo: 1, plain: false, ...RECIPES[NAME] };
// One track under the whole video, the way the "In this town" videos are scored: a recipe's `music`, or MUSIC=name
// for one mix. The track is a file the producer brings (out/sound/<name>.mp3); it is never generated. While the file
// is there it replaces the script's own music beds, and the single sounds stay. MUSIC=none mixes voices and single
// sounds with no music at all, for a post that takes its sound in the app.
const THEME = process.env.MUSIC ?? RECIPE.music ?? "";
const TEMPO = Number(process.env.VOICE_TEMPO) || RECIPE.tempo;

const loadEpisode = () => {
  const built = esbuild.buildSync({
    stdin: {
      contents: `import { parseScript } from "./src/anime/engine/parse"; import { EPISODES } from "./src/anime/episodes/index"; module.exports = parseScript(EPISODES[${JSON.stringify(NAME)}]);`,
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

// ---------------------------------------------------------------- the offline engine
//
// Kokoro, run on this machine by scripts/tts_local.py. It reads the words and
// nothing else: it cannot take a direction, so the acting is only what the
// punctuation gives it.

const LOCAL = process.env.VOICE_ENGINE === "local";
const TTS_MODELS = ["kokoro-multi-lang-v1_0", "kokoro-en-v0_19"].map((name) => path.join(root, "out/tts-models", name));
const TTS_MODEL = process.env.TTS_MODEL ? path.resolve(process.env.TTS_MODEL) : (TTS_MODELS.find((dir) => fs.existsSync(path.join(dir, "model.onnx"))) ?? TTS_MODELS[0]);
const TTS_VENV = path.join(root, "out/tts-venv/bin/python3");
const TTS_PYTHON = process.env.TTS_PYTHON || (fs.existsSync(TTS_VENV) ? TTS_VENV : "python3");
/** A touch brisk by default. `VOICE_SPEED=1.3` or so brings a narrator up to the pace of the hit videos (src/anime/FORMAT.md). */
const LOCAL_SPEED = Number(process.env.VOICE_SPEED) || 1.05;

// Local casting works for any episode: a voice is chosen by what the character
// looks like, not by who they are. Each pool is in the order it is handed out,
// so the first woman in the cast list who speaks is af_bella, the second
// af_sarah, and so on. The English-only model has just the voices in
// ENGLISH_ONLY (and the narrator's and the crowd's).
const MEN = ["priest", "knight", "prince", "duke", "manager", "ceo", "butler", "lawyer", "boss", "doctor", "janitor", "surgeon", "schoolboy", "heartthrob", "kaito", "takeru", "king", "guard", "bigman"];
const ELDERS = ["priest", "butler", "boss", "matriarch", "lawyer", "king", "bigman"];
const LOCAL_CASTING = {
  narr: "bf_isabella",
  crowd: "af_sky",
  woman: ["af_bella", "af_sarah", "af_heart", "af_nova", "af_jessica", "af_kore", "af_aoede", "af_alloy", "af_river"],
  man: ["am_adam", "am_michael", "am_fenrir", "am_puck", "am_eric", "am_liam", "am_echo", "am_onyx"],
  elderWoman: ["bf_emma", "bf_alice", "bf_lily", "af_nicole"],
  elderMan: ["bm_george", "bm_lewis", "bm_daniel", "bm_fable"],
};
const ENGLISH_ONLY = ["af_bella", "af_sarah", "am_adam", "am_michael", "bf_emma", "af_nicole", "bm_george", "bm_lewis"];

const isSpoken = (line) => line.kind === "say" || line.kind === "think" || line.kind === "narr";
const speakerOf = (line) => (line.kind === "narr" ? "narr" : (line.speakerId ?? "crowd"));

/** Who speaks with which Kokoro voice in this episode: a different voice each, for as long as the pools last. */
const localCasting = (episode) => {
  const multi = !fs.existsSync(TTS_MODEL) || fs.existsSync(path.join(TTS_MODEL, "lexicon-us-en.txt"));
  const speaking = new Set(episode.shots.flatMap((shot) => shot.lines.filter(isSpoken).map(speakerOf)));
  const cast = { narr: LOCAL_CASTING.narr, crowd: LOCAL_CASTING.crowd };
  const taken = [];
  // in the order of the CAST lines, so rewording or moving a line never recasts anyone
  for (const member of Object.values(episode.cast).filter((m) => speaking.has(m.id))) {
    const man = MEN.includes(member.look);
    const pools = man ? [LOCAL_CASTING.man, LOCAL_CASTING.elderMan] : [LOCAL_CASTING.woman, LOCAL_CASTING.elderWoman];
    // their own age first, then the rest of their sex
    const order = (ELDERS.includes(member.look) ? [...pools].reverse() : pools).flat().filter((voice) => multi || ENGLISH_ONLY.includes(voice));
    cast[member.id] = order.find((voice) => !taken.includes(voice)) ?? order[taken.length % order.length];
    taken.push(cast[member.id]);
  }
  return cast;
};

// A word in capitals is stress in the script, and a speech engine may spell it
// out letter by letter. It is lower-cased unless it is a short abbreviation
// (CPR, ICU): three letters or fewer and not one of these everyday words.
const SHOUTED = /\b[A-Z][A-Z']*[A-Z]\b/g;
const SENTENCE_END = /[.!?]["')\s]*\s$/;
const SHORT_WORDS =
  "am an as at be by do go he if in is it me my no of oh on or so to up us we who why how you him her his she its the and but for not nor yet now all out off one two six ten yes was are any has had can did get got let may our own say saw see ask try too die lie run win won pay end way day far few new old bad mad sad big man men boy son mom dad sir god hey wow i'm i'd".split(" ");

/** What the offline engine is given to read: the words, with no direction in brackets and no shouting capitals. */
const speakable = (text) => {
  const words = text
    .replace(/\[[^\]]*\]/g, " ")
    .replace(SHOUTED, (word, at, all) => {
      if (word.length <= 3 && !SHORT_WORDS.includes(word.toLowerCase())) {
        return word;
      }
      // still a capital at the start of a sentence
      const opens = at === 0 || SENTENCE_END.test(all.slice(0, at));
      return opens ? word.charAt(0) + word.slice(1).toLowerCase() : word.toLowerCase();
    })
    .replace(/\bi\b/g, "I")
    .replace(/\s+/g, " ")
    .trim();
  // a line of nothing but punctuation has nothing to say
  return /[A-Za-z0-9]/.test(words) ? words : "";
};

const localTake = (line, voice) => {
  const text = speakable(line.text);
  const key = `${path.basename(TTS_MODEL)}:${voice}:${LOCAL_SPEED}:${text}`;
  const base = path.join(OUT, `${voice}-${crypto.createHash("sha1").update(key).digest("hex").slice(0, 10)}`);
  return { text, wav: `${base}.wav`, raw: `${base}.mp3`, timing: `${base}.json`, audio: `${base}.cut.mp3`, letters: `${base}.cut.json` };
};

/** Every spoken line with its shot, its voice and its take, for one engine. */
const spoken = (episode, local = LOCAL) => {
  const cast = local ? localCasting(episode) : { ...CASTING, ...RECIPE.cast };
  return episode.shots.flatMap((shot) =>
    shot.lines.filter(isSpoken).map((line) => {
      const voice = cast[speakerOf(line)] ?? cast.crowd;
      return { shot, line, voice, take: local ? localTake(line, voice) : takeOf(shot, line, voice) };
    })
  );
};

// The acting comes from the drawing: the face a character wears in the shot is
// the direction the voice gets, as audio tags the v3 model performs.
const MODEL = "eleven_v4";
/** How far the model may stray from the voice: 0 acts hardest on the tags, 1 barely acts. */
const STABILITY = 0.5;
const MOOD = {
  angry: "furious, shouting",
  glare: "stern, accusing",
  cold: "icy, proud",
  shock: "shocked, gasping",
  panic: "panicked, breathless",
  sad: "hushed, full of dread",
  cry: "tearful, trembling",
  smile: "smiling, poised",
  smirk: "sly, pleased",
  happy: "bright, cheerful",
  tired: "exhausted",
};
const MANNER = { kael: "deep, slow, amused", crowd: "scandalised whisper" };

/**
 * A direction written for the voice model has up to three parts, apart by `|`:
 *   NAME [tags | words as sent | stability]: words
 * Tags apart by `;` are sent as separate tags (`shouting; furious` is
 * `[shouting] [furious]`): short, lower case, at most two, a quality of voice.
 * The words as sent may push the punctuation (`JULIAN!!!`) or run up to the
 * line in the same emotion, since a very short line is read flat; they must
 * end with the line, and the take is cut down to it. A number is the stability
 * for this line alone.
 */
const directed = (line) => {
  const [tags = "", ...rest] = (line.direction ?? "").split("|").map((part) => part.trim());
  const isNumber = (part) => part !== "" && Number.isFinite(Number(part));
  return {
    tags: tags
      .split(";")
      .map((tag) => tag.trim())
      .filter(Boolean)
      .map((tag) => `[${tag}]`)
      .join(" "),
    sent: rest.find((part) => part !== "" && !isNumber(part)),
    stability: Number(rest.find(isNumber) ?? STABILITY),
  };
};

const direction = (shot, line) => {
  // a line directed in the script (`NAME [how]: words`) is played as written
  if (line.direction) {
    return directed(line).tags;
  }
  if (RECIPE.plain && (line.kind === "narr" || line.kind === "think")) {
    return "";
  }
  if (line.kind === "narr") {
    return "[dramatic storyteller, hushed]";
  }
  const id = line.speakerId ?? "crowd";
  const face = shot.subjects.find((sub) => sub.id === id)?.expr;
  const notes = [MANNER[id], MOOD[face], line.kind === "think" ? "inner voice, urgent whisper" : null].filter(Boolean);
  return notes.length ? `[${notes.join(", ")}]` : "";
};

const takeOf = (shot, line, voice) => {
  const { sent, stability } = directed(line);
  const text = `${direction(shot, line)} ${sent ?? line.text}`.trim();
  const base = path.join(OUT, `${voice}-${crypto.createHash("sha1").update(`${MODEL}:${voice}:${stability}:${text}`).digest("hex").slice(0, 10)}`);
  // a take sent with more than the line is kept whole beside the piece that is the line
  const whole = sent ? { full: `${base}.full.mp3`, fullTiming: `${base}.full.json`, words: line.text } : {};
  // (a take played faster is its own file, so a change of tempo is never served a stale one)
  const sped = TEMPO === 1 ? "" : `.x${Math.round(TEMPO * 100)}`;
  return { text, stability, tempo: TEMPO, raw: `${base}.mp3`, timing: `${base}.json`, audio: `${base}${sped}.cut.mp3`, letters: `${base}${sped}.cut.json`, ...whole };
};

const LETTER = /[a-z]/i;
const lettersOf = (text) => [...text].filter((ch) => LETTER.test(ch)).join("").toLowerCase();

/** Cut a take that was sent with a run-up down to the line itself, and its letter timings with it. */
const cutToLine = (take) => {
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = JSON.parse(fs.readFileSync(take.fullTiming, "utf8"));
  const said = [];
  let depth = 0;
  for (const [i, ch] of characters.entries()) {
    if (ch === "[") {
      depth += 1;
    } else if (ch === "]") {
      depth -= 1;
    } else if (depth === 0 && LETTER.test(ch)) {
      said.push(i);
    }
  }
  const at = said.map((i) => characters[i].toLowerCase()).join("").lastIndexOf(lettersOf(take.words));
  if (at < 0) {
    throw new Error(`The words as sent do not end with the line "${take.words}": ${take.text}`);
  }
  const first = said[at];
  // a short lead-in so the first consonant is not clipped
  const from = Math.max(0, starts[first] - 0.04);
  execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", from.toFixed(3), "-i", take.full, "-c:a", "libmp3lame", "-b:a", "128k", take.raw]);
  const later = (times) => times.slice(first).map((t) => Math.max(0, t - from));
  fs.writeFileSync(take.timing, JSON.stringify({ characters: characters.slice(first), character_start_times_seconds: later(starts), character_end_times_seconds: later(ends) }));
};
const seconds = (file) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim());

const TRACK_HZ = 20;
const ROUND = /[ouw]/i;
const SHUT = /[mbp]/i;

/** Loudness of a recording, one value per 1/20s, and the level of its loud passages. */
const loudness = (file) => {
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], { maxBuffer: 64 * 1024 * 1024 });
  const step = 8000 / TRACK_HZ;
  const loud = [];
  for (let f = 0; f < Math.ceil(pcm.length / 2 / step); f += 1) {
    let sum = 0;
    let n = 0;
    for (let i = f * step; i < (f + 1) * step && i * 2 + 1 < pcm.length; i += 1) {
      const v = pcm.readInt16LE(i * 2) / 32768;
      sum += v * v;
      n += 1;
    }
    loud.push(Math.sqrt(sum / Math.max(1, n)));
  }
  const top = [...loud].sort((x, y) => x - y)[Math.floor(loud.length * 0.92)] || 1;
  return { loud, top };
};

/**
 * The model leaves long dramatic pauses, which a 60 second episode cannot
 * afford. Cut the dead air: none at the ends, a short breath between phrases.
 * The letter timings are moved along with the audio.
 */
const tighten = (take) => {
  const { loud, top } = loudness(take.raw);
  const quiet = loud.map((v) => v < top * 0.07);
  const keep = [];
  let f = 0;
  while (f < loud.length) {
    if (!quiet[f]) {
      let end = f;
      while (end < loud.length && !quiet[end]) {
        end += 1;
      }
      keep.push([f / TRACK_HZ, end / TRACK_HZ]);
      f = end;
    } else {
      f += 1;
    }
  }
  // a natural pause stays as spoken; a longer one is cut down to a breath of 0.35s
  const BREATH = 0.175;
  const joined = [];
  for (const [from, to] of keep) {
    const last = joined.at(-1);
    if (last && from - last[1] <= 0.45) {
      last[1] = to;
    } else {
      joined.push([from, to]);
    }
  }
  const total = loud.length / TRACK_HZ;
  const parts = joined.map(([from, to], i) => [Math.max(0, from - (i === 0 ? 0.06 : BREATH)), Math.min(total, to + (i === joined.length - 1 ? 0.12 : BREATH))]);
  const moved = (t) => {
    let out = 0;
    for (const [from, to] of parts) {
      if (t >= to) {
        out += to - from;
      } else if (t > from) {
        out += t - from;
      }
    }
    return out;
  };
  const select = parts.map(([from, to]) => `between(t,${from.toFixed(3)},${to.toFixed(3)})`).join("+");
  // (a recipe's tempo: the samples are played faster, so the pitch rises with the speed, as the hit videos' voices do)
  const tempo = take.tempo ?? 1;
  const faster = tempo === 1 ? "" : `,aresample=44100,asetrate=${Math.round(44_100 * tempo)},aresample=44100`;
  execFileSync("ffmpeg", ["-y", "-v", "error", "-i", take.raw, "-af", `aselect='${select}',asetpts=N/SR/TB${faster}`, take.audio]);
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = JSON.parse(fs.readFileSync(take.timing, "utf8"));
  // the direction in [brackets] is not spoken
  let depth = 0;
  const letters = [];
  for (const [i, ch] of characters.entries()) {
    if (ch === "[") {
      depth += 1;
    } else if (ch === "]") {
      depth -= 1;
    } else if (depth === 0) {
      letters.push({ ch, from: moved(starts[i]) / tempo, to: moved(ends[i]) / tempo });
    }
  }
  fs.writeFileSync(take.letters, JSON.stringify(letters));
};

/**
 * The mouth track of a take: one character per 1/20s. A digit is how far the
 * mouth is open (0 shut, 9 wide), read off the loudness of the recording; a
 * letter a-i is the same opening with rounded lips, for o, u and w. The
 * letter being spoken comes from the timing ElevenLabs returns with the audio.
 */
const mouthTrack = (take) => {
  const { loud, top } = loudness(take.audio);
  const letters = JSON.parse(fs.readFileSync(take.letters, "utf8"));
  return loud
    .map((level, f) => {
      const t = (f + 0.5) / TRACK_HZ;
      const said = letters.find((l) => t >= l.from && t < l.to)?.ch ?? "";
      let open = Math.min(9, Math.round((Math.min(1, level / top) ** 0.7) * 9));
      if (level < top * 0.12 || SHUT.test(said)) {
        open = 0;
      }
      return open > 0 && ROUND.test(said) ? String.fromCharCode(96 + open) : String(open);
    })
    .join("");
};

/** The lines that have no recording yet, and what recording them would cost. */
const missing = () => spoken(loadEpisode()).filter(({ take }) => take.text && !(fs.existsSync(take.raw) && fs.existsSync(take.timing)));

const cost = () => {
  const todo = missing();
  if (LOCAL) {
    for (const { voice, take } of todo) {
      process.stdout.write(`${voice.padEnd(12)} ${take.text}\n`);
    }
    process.stdout.write(`${todo.length} line${todo.length === 1 ? "" : "s"} with no local take, no credits needed (offline engine)\n`);
    return 0;
  }
  for (const { voice, take } of todo) {
    process.stdout.write(`${String(take.text.length).padStart(5)}  ${voice.padEnd(8)} ${take.text}\n`);
  }
  const total = todo.reduce((sum, { take }) => sum + take.text.length, 0);
  process.stdout.write(`${todo.length} line${todo.length === 1 ? "" : "s"} to record, ${total} credits\n`);
  return total;
};

/** Write each take's length and mouth track onto its line of the script. */
const inscribe = (lengths) => {
  const source = fs.readFileSync(SCRIPT, "utf8").split("\n");
  const offset = source.findIndex((l) => l.startsWith("export const "));
  for (const { src, length, mouth } of lengths) {
    const i = offset + src - 1;
    source[i] = `${source[i].replace(/\s@\d+(\.\d+)?(~[0-9a-i]+)?$/, "")} @${length.toFixed(2)}~${mouth}`;
  }
  fs.writeFileSync(SCRIPT, source.join("\n"));
  process.stdout.write(`${lengths.length} lines recorded\n`);
};

/**
 * The offline engine's takes, in the same files as the others. All the missing
 * lines go to one run of the helper, because loading the model is the slow
 * part. Kokoro gives no letter timings, so a take's timing file is an empty
 * alignment and its mouth track is read off the loudness alone: digits only,
 * no rounded lips.
 */
const recordLocal = () => {
  const lines = spoken(loadEpisode());
  for (const { line } of lines.filter(({ take }) => !take.text)) {
    process.stderr.write(`Nothing to say in "${line.text}": the line stays silent.\n`);
  }
  // a line said twice by the same voice is one take
  const todo = [...new Map(missing().map((item) => [item.take.raw, item])).values()];
  if (todo.length > 0) {
    if (!fs.existsSync(path.join(TTS_MODEL, "model.onnx"))) {
      throw new Error(`No voice model in ${TTS_MODEL}. Extract kokoro-multi-lang-v1_0.tar.bz2 from the sherpa-onnx tts-models release into out/tts-models/, or point TTS_MODEL at one.`);
    }
    const jobs = path.join(OUT, `local-${NAME}.jobs.json`);
    fs.writeFileSync(jobs, JSON.stringify(todo.map(({ voice, take }) => ({ text: take.text, voice, speed: LOCAL_SPEED, out: take.wav }))));
    const spoke = spawnSync(TTS_PYTHON, ["-I", path.join(__dirname, "tts_local.py"), TTS_MODEL, jobs], { stdio: ["ignore", "ignore", "inherit"] });
    fs.rmSync(jobs);
    if (spoke.status !== 0) {
      throw new Error(`The offline voice engine failed (${spoke.error?.message ?? `exit ${spoke.status}`}). Nothing was written to the script. It needs: ${TTS_PYTHON} -m pip install "sherpa-onnx==1.13.8" soundfile numpy`);
    }
    for (const { take } of todo) {
      execFileSync("ffmpeg", ["-y", "-v", "error", "-i", take.wav, "-ar", "44100", "-b:a", "128k", take.raw]);
      fs.rmSync(take.wav);
      fs.writeFileSync(take.timing, JSON.stringify({ characters: [], character_start_times_seconds: [], character_end_times_seconds: [] }));
      process.stdout.write(`${take.text}\n`);
    }
  }
  return lines
    .filter(({ take }) => take.text)
    .map(({ line, take }) => {
      tighten(take);
      return { src: line.src, length: seconds(take.audio), mouth: mouthTrack(take) };
    });
};

const record = async () => {
  fs.mkdirSync(OUT, { recursive: true });
  cost();
  if (LOCAL) {
    inscribe(recordLocal());
    return;
  }
  // with every take already made nothing is sent, so no sign-off is needed
  const sending = missing().length > 0;
  if (sending) {
    needSignOff("Recording these lines");
  }
  const headers = { "xi-api-key": "proxy-injected", "content-type": "application/json" };
  const list = sending ? await fetch(`${API}/voices`, { headers }) : null;
  if (list && !list.ok) {
    throw new Error(`Listing voices failed: ${list.status} ${await list.text()}`);
  }
  const { voices } = list ? await list.json() : { voices: [] };
  const lines = spoken(loadEpisode());
  const jobs = lines.map(({ line, voice, take }) => async () => {
    if (!(fs.existsSync(take.raw) && fs.existsSync(take.timing))) {
      const found = voices.find((v) => v.name.startsWith(voice));
      if (!found) {
        throw new Error(`No voice named ${voice} on this account`);
      }
      const res = await fetch(`${API}/text-to-speech/${found.voice_id}/with-timestamps?output_format=mp3_44100_128`, {
        method: "POST",
        headers,
        body: JSON.stringify({ text: take.text, model_id: MODEL, voice_settings: { stability: take.stability } }),
      });
      if (!res.ok) {
        const reply = await res.text();
        if (reply.includes("quota_exceeded")) {
          throw new Error(`The voice account is out of credits. Nothing was written to the script. Still to record:\n${missing().map(({ take }) => `  ${take.text.length}  ${take.text}`).join("\n")}\n${reply}`);
        }
        throw new Error(`${voice}: ${res.status} ${reply}`);
      }
      const body = await res.json();
      fs.writeFileSync(take.full ?? take.raw, Buffer.from(body.audio_base64, "base64"));
      fs.writeFileSync(take.fullTiming ?? take.timing, JSON.stringify(body.alignment));
      if (take.full) {
        cutToLine(take);
      }
      process.stdout.write(`${take.text}\n`);
    }
    tighten(take);
    return { src: line.src, length: seconds(take.audio), mouth: mouthTrack(take) };
  });
  // the account allows two requests at once, so the takes are made in turn
  const lengths = [];
  await jobs.reduce((chain, job) => chain.then(job).then((r) => lengths.push(r)), Promise.resolve());
  inscribe(lengths);
};

// Every sound the script can call with `SND: name`, as a prompt for the sound
// generator. A bed (music or ambience) plays on until the next bed or
// `SND: quiet`, and ducks under speech; anything else is a single hit.
// `level` is a bed's loudness in the gaps between lines, in LUFS before the
// master (speech sits at -18); `peak` is a hit's peak in dBFS.
const SOUNDS = {
  choir: { text: "Solemn cathedral choir humming softly over a low organ drone, reverent and slow, wordless", seconds: 20, level: -26, bed: true },
  heartbeat: { text: "Slow tense heartbeat thumping, close and muffled", seconds: 10, level: -23, bed: true },
  monitor: { text: "Hospital heart monitor beeping steadily in a quiet ward at night", seconds: 8, level: -26, bed: true },
  drums: { text: "Urgent fast taiko drums and driving strings, tense anime action music, instrumental", seconds: 14, level: -21, bed: true },
  miracle: { text: "Soaring angelic choir and warm orchestral strings swelling in triumph, bright emotional anime music", seconds: 16, level: -20, bed: true },
  dread: { text: "Low ominous sustained string drone, dark cinematic tension, instrumental", seconds: 8, level: -24, bed: true },
  bell: { text: "A single deep cathedral bell toll with a long echo", seconds: 4, peak: -7 },
  flatline: { text: "Hospital heart monitor flatline, one long continuous tone", seconds: 3, peak: -10 },
  gasp: { text: "A young woman gasps awake sharply", seconds: 1.5, peak: -6 },
  thump: { text: "Firm rhythmic thuds of hands pushing hard on a chest, fast steady compressions", seconds: 2.5, peak: -8 },
  sword: { text: "A sword drawn fast from a metal scabbard, sharp ring", seconds: 1.5, peak: -4 },
  cough: { text: "A small boy coughs hard and gasps in a big breath of air", seconds: 2, peak: -3 },
  cheer: { text: "A large crowd in a cathedral gasps, then erupts in joyful cheering", seconds: 4, peak: -6 },
  sting: { text: "Sudden dark orchestral sting, a low brass hit and one cold piano note, mystery reveal", seconds: 3, peak: -4 },
  // made on this machine by scripts/sfx_local.cjs, never asked of the sound service
  slap: { local: true, seconds: 0.35, peak: -5 },
  buzz: { local: true, seconds: 1.15, peak: -9 },
  knock: { local: true, seconds: 2.3, peak: -5 },
  slam: { local: true, seconds: 0.8, peak: -5 },
  pen: { local: true, seconds: 0.9, peak: -12 },
  creak: { local: true, seconds: 1.3, peak: -10 },
  shove: { local: true, seconds: 0.5, peak: -7 },
  chime: { local: true, seconds: 1.5, peak: -8 },
  // cued by itself under every `SYSTEM (status):` window as it pops in
  ding: { local: true, seconds: 0.9, peak: -9 },
  caper: { text: "Light playful school comedy music, pizzicato strings, marimba and a skipping clarinet, bouncy and mischievous anime slice of life, instrumental", seconds: 16, level: -24, bed: true },
  crash: { local: true, seconds: 2, peak: -5 },
  rip: { local: true, seconds: 0.45, peak: -8 },
  // "My Skill Is Only [Repair]?!" episode 1, all made on this machine
  horn: { local: true, seconds: 1.2, peak: -6 },
  brakes: { local: true, seconds: 1.4, peak: -8 },
  flip: { local: true, seconds: 0.45, peak: -12 },
  gulp: { local: true, seconds: 0.5, peak: -10 },
  whoosh: { local: true, seconds: 0.8, peak: -10 },
  murmur: { local: true, seconds: 3, peak: -14 },
  shine: { local: true, seconds: 1.2, peak: -10 },
  blip: { local: true, seconds: 0.35, peak: -10 },
  coins: { local: true, seconds: 1, peak: -10 },
  clank: { local: true, seconds: 1, peak: -8 },
  rain: { local: true, seconds: 12, level: -28, bed: true },
  // the track under the "In this town" videos ("Numbers" by TEMPOREX, instrumental): brought by the producer as a file
  numbers: { local: true, seconds: 0, level: -22, bed: true },
  stomach: { local: true, seconds: 1.5, peak: -10 },
  clatter: { local: true, seconds: 1.2, peak: -7 },
  tap: { local: true, seconds: 0.3, peak: -12 },
  vwoom: { local: true, seconds: 1.6, peak: -6 },
  tink: { local: true, seconds: 0.6, peak: -10 },
  // a sound only a person makes, performed by a voice: one credit a character, as a line is
  "gasp-man": { say: "[gasps sharply] Hah—!", voice: "Chris", seconds: 1.2, peak: -8 },
  snicker: { say: "[snickering] Heh heh heh.", voice: "Alice", seconds: 1.5, peak: -10 },
  laughter: { say: "[laughing loudly, mocking] Hahaha! Hahahaha!", voice: "Callum", seconds: 2.5, peak: -8 },
};

/**
 * ElevenLabs costs credits, and the producer signs off each spend. Nothing is
 * sent there unless the run says the sign-off was given: ELEVENLABS_SIGNED_OFF=1.
 * The offline engine (VOICE_ENGINE=local) and sounds already on disk are free.
 */
const needSignOff = (what) => {
  if (process.env.ELEVENLABS_SIGNED_OFF !== "1") {
    throw new Error(
      `${what} would spend ElevenLabs credits. Ask the producer first; with their sign-off, run again with ELEVENLABS_SIGNED_OFF=1. VOICE_ENGINE=local records for free.`
    );
  }
};

const soundPath = (name) => path.join(root, "out/sound", `${name}.mp3`);

const sounds = async () => {
  fs.mkdirSync(path.join(root, "out/sound"), { recursive: true });
  const headers = { "xi-api-key": "proxy-injected", "content-type": "application/json" };
  // only what this episode calls for: a sound in the list that no script cues is never paid for
  const cued = new Set(loadEpisode().shots.flatMap((shot) => shot.lines.filter((l) => l.kind === "snd").map((l) => l.text.trim().toLowerCase())));
  const missing = Object.entries(SOUNDS).filter(([name, spec]) => cued.has(name) && !(spec.local || fs.existsSync(soundPath(name))));
  if (missing.length > 0) {
    needSignOff(`Making ${missing.map(([name]) => name).join(", ")}`);
  }
  const said = missing.filter(([, spec]) => spec.say);
  const list = said.length > 0 ? await fetch(`${API}/voices`, { headers }) : null;
  const { voices } = list?.ok ? await list.json() : { voices: [] };
  const jobs = missing.map(([name, spec]) => async () => {
      const voice = spec.say ? voices.find((v) => v.name.startsWith(spec.voice)) : null;
      if (spec.say && !voice) {
        throw new Error(`${name}: no voice named ${spec.voice} on this account`);
      }
      const res = spec.say
        ? await fetch(`${API}/text-to-speech/${voice.voice_id}?output_format=mp3_44100_128`, {
            method: "POST",
            headers,
            body: JSON.stringify({ text: spec.say, model_id: MODEL, voice_settings: { stability: STABILITY } }),
          })
        : await fetch(`${API}/sound-generation`, {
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

// ---------------------------------------------------------------- the mix
//
// Three stems, each written to out/mix/ so every stage can be measured:
//   voices   every take levelled to the same loudness, thoughts a touch under
//   beds     music and ambience, crossfaded, then ducked wherever a voice sounds
//   hits     single sounds, held under any line they land on
// The sum is mastered to -14 LUFS with a true peak under -1 dB.

const MIX = NAME === "ep01" ? path.join(root, "out/mix") : path.join(root, "out", NAME, "mix");
const RATE = 48000;
/** Loudness of every spoken take before the master, in LUFS. */
const SPEECH = -18;
/** The inner voice sits this far under speech: back a step, never buried. */
const THOUGHT = -2;
/** A hit that lands on a line is held this far under it. */
const HIT_UNDER = 5;
const MASTER = { lufs: -14, peak: -3 };
/** The report's gates: speech over the beds, and over the hits, while a line plays. */
const GATE = { bed: 10, hit: 3, gap: 1.5 };

const ff = (args, options = {}) => execFileSync("ffmpeg", ["-y", "-v", "error", ...args], { stdio: ["ignore", "inherit", "inherit"], ...options });
const lin = (db) => 10 ** (db / 20);

/** Integrated loudness (LUFS) and true peak (dBFS) of a file after an optional filter chain. Cached. */
const measure = (file, pre = "") => {
  const cacheFile = path.join(MIX, "levels.json");
  const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf8")) : {};
  const stat = fs.statSync(file);
  const key = `${path.relative(root, file)}|${stat.size}|${Math.round(stat.mtimeMs)}|${pre}`;
  if (!cache[key]) {
    const log = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", `${pre}ebur128=peak=true`, "-f", "null", "-"], { encoding: "utf8" }).stderr;
    const summary = log.slice(log.lastIndexOf("Summary:"));
    let loud = Number(/I:\s+(-?[0-9.]+) LUFS/.exec(summary)?.[1] ?? -70);
    const peak = Number(/Peak:\s+(-?[0-9.]+) dBFS/.exec(summary)?.[1] ?? 0);
    if (!(loud > -60)) {
      // too short for a gated measurement: fall back on plain average level
      const plain = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", `${pre}volumedetect`, "-f", "null", "-"], { encoding: "utf8" }).stderr;
      loud = Number(/mean_volume: (-?[0-9.]+)/.exec(plain)?.[1] ?? -30);
    }
    cache[key] = { loud, peak };
    fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
  }
  return cache[key];
};

/**
 * The takes the mix plays. With an engine named in VOICE_ENGINE, that engine's
 * and no other. With none named, a line that only the offline engine has
 * recorded plays that take, and a line both engines have recorded plays the
 * one the script was timed to: the one as long as the length written on the line.
 */
const takesToPlay = (episode) => {
  const mine = spoken(episode);
  if (process.env.VOICE_ENGINE) {
    return mine;
  }
  const theirs = spoken(episode, true);
  return mine.map((own, i) => {
    const other = theirs[i];
    if (!(other.take.text && fs.existsSync(other.take.audio))) {
      return own;
    }
    if (!fs.existsSync(own.take.audio)) {
      return other;
    }
    const off = (item) => Math.abs(seconds(item.take.audio) - own.line.voice);
    return own.line.voice && off(other) < off(own) ? other : own;
  });
};

/** Every spoken line with its place in time and its take. */
const spokenTimes = (episode) =>
  takesToPlay(episode).map(({ shot, line, take }) => ({
    kind: line.kind,
    text: line.text,
    at: shot.start + line.start,
    length: line.voice ?? line.end - line.start,
    take,
  }));

/** Where each sound falls, read off the script's `SND:` lines: beds with their fades, and hits. */
const cueSheet = (episode) => {
  const marks = [];
  for (const shot of episode.shots) {
    for (const line of shot.lines.filter((l) => l.kind === "snd")) {
      const name = line.text.trim().toLowerCase();
      if (name !== "quiet" && !SOUNDS[name]) {
        process.stderr.write(`No sound called "${name}"\n`);
      } else {
        marks.push({ name, at: shot.start + line.start });
      }
    }
    // a game's status window pops in with its DING, unless the script cues one there itself,
    // or cues any sound of its own in that shot (`SND: blip` under Kaito's F rank): the shot's own sound is the window's
    const ownSound = shot.lines.some((l) => l.kind === "snd" && l.text.trim().toLowerCase() !== "quiet");
    for (const line of shot.lines.filter((l) => l.kind === "system" && l.form === "status" && !ownSound)) {
      const at = shot.start + line.start + 0.1;
      if (!marks.some((m) => m.name === "ding" && Math.abs(m.at - at) < 0.3)) {
        marks.push({ name: "ding", at });
      }
    }
  }
  const hits = marks.filter((m) => m.name !== "quiet" && !SOUNDS[m.name].bed);
  if (THEME === "none") {
    return { beds: [], hits };
  }
  if (THEME && SOUNDS[THEME]?.bed && fs.existsSync(soundPath(THEME))) {
    return { beds: [{ name: THEME, at: 0, end: episode.duration, fadeIn: 0.3, fadeOut: Math.min(1, episode.duration), tail: 0 }], hits };
  }
  if (THEME) {
    process.stderr.write(`No track at ${path.relative(root, soundPath(THEME))}: the script's own music beds play instead\n`);
  }
  const turns = marks.filter((m) => m.name === "quiet" || SOUNDS[m.name].bed);
  const beds = [];
  for (const [i, turn] of turns.entries()) {
    if (turn.name === "quiet") {
      continue;
    }
    const prev = turns[i - 1];
    const next = turns[i + 1];
    const end = next ? next.at : episode.duration;
    const cross = Math.min(1, Math.max(0.2, (end - turn.at) / 2));
    // into another bed: a crossfade; into quiet: a 0.6s fade; at the end: out with the picture
    let fadeOut = 0.6;
    let tail = 0.6;
    if (!next) {
      fadeOut = Math.min(1, end - turn.at);
      tail = 0;
    } else if (next.name !== "quiet") {
      fadeOut = 1;
      tail = 1;
    }
    const fromBed = prev && prev.name !== "quiet" && Math.abs(prev.at - turn.at) > 0.01;
    beds.push({ name: turn.name, at: turn.at, end, fadeIn: fromBed ? cross : Math.min(0.4, cross), fadeOut, tail });
  }
  return { beds: beds.filter((bed) => bed.end - bed.at > 0.05), hits };
};

/**
 * A bed as a seamless loop. Generated music fades in and dies away at the end
 * of its clip, so looping the whole clip drops the music out every few
 * seconds: only the sounding body is kept, and its tail is crossfaded into
 * its head so that repeating it has no seam.
 */
const loopOf = (name) => {
  const source = soundPath(name);
  const loop = path.join(MIX, `bed-${name}.wav`);
  if (!fs.existsSync(loop) || fs.statSync(loop).mtimeMs < fs.statSync(source).mtimeMs) {
    const HZ = 4;
    const levels = powerOf(source, HZ).map(toDb);
    const usual = [...levels].sort((x, y) => x - y)[Math.floor(levels.length * 0.75)] ?? -30;
    const sounding = levels.map((level) => level >= usual - 10);
    const from = Math.max(0, sounding.indexOf(true)) / HZ;
    const to = Math.min(seconds(source), (sounding.lastIndexOf(true) + 1) / HZ);
    const x = Math.min(1, (to - from) / 6);
    const cut = (start, end) => `atrim=${start.toFixed(3)}:${end.toFixed(3)},asetpts=N/SR/TB`;
    ff([
      "-i", source, "-filter_complex",
      `[0:a]aresample=${RATE},aformat=channel_layouts=stereo,asplit=3[a][b][c];[a]${cut(from + x, to - x)}[body];[b]${cut(to - x, to)}[tail];[c]${cut(from, from + x)}[head];[tail][head]acrossfade=d=${x.toFixed(3)}:c1=qsin:c2=qsin[seam];[body][seam]concat=n=2:v=0:a=1[out]`,
      "-map", "[out]", "-c:a", "pcm_f32le", loop,
    ]);
  }
  return loop;
};

const stem = (name) => path.join(MIX, `${name}.wav`);

/** Lay a list of { input args, filter chain, start time } down as one stem of the episode's length. */
const writeStem = (name, parts, duration) => {
  if (parts.length === 0) {
    ff(["-f", "lavfi", "-i", `anullsrc=r=${RATE}:cl=stereo`, "-t", duration.toFixed(3), "-c:a", "pcm_f32le", stem(name)]);
    return;
  }
  const inputs = parts.flatMap((part) => part.input);
  const chains = parts.map(
    (part, i) => `[${i}:a]aresample=${RATE},aformat=sample_fmts=fltp:channel_layouts=stereo,${part.chain},adelay=${Math.max(0, Math.round(part.at * 1000))}:all=1[p${i}]`
  );
  const sum = `${parts.map((_, i) => `[p${i}]`).join("")}amix=inputs=${parts.length}:normalize=0:dropout_transition=0,apad[out]`;
  const graph = path.join(MIX, `${name}.graph`);
  fs.writeFileSync(graph, `${chains.join(";\n")};\n${sum}`);
  ff([...inputs, "-filter_complex_script", graph, "-map", "[out]", "-t", duration.toFixed(3), "-c:a", "pcm_f32le", stem(name)]);
};

// A take is levelled in two steps: brought to the target, evened out by a
// gentle compressor (the model swings from whisper to shout inside one line),
// then trimmed back to the target and stopped short of clipping.
const EVEN = "highpass=f=70,acompressor=threshold=0.09:ratio=3:attack=6:release=160:knee=4:makeup=1";
const ROOM = "aecho=1:0.85:55:0.22";

const voiceParts = (lines) =>
  lines.map((line) => {
    const inner = line.kind === "think";
    const target = SPEECH + (inner ? THOUGHT : 0);
    const first = target - measure(line.take.audio).loud;
    // the inner voice keeps a touch of room on it
    const shaped = `volume=${first.toFixed(2)}dB,${EVEN}${inner ? `,${ROOM}` : ""}`;
    const trim = target - measure(line.take.audio, `${shaped},`).loud;
    return {
      input: ["-i", line.take.audio],
      chain: `${shaped},volume=${trim.toFixed(2)}dB,alimiter=limit=${lin(-3).toFixed(3)}:attack=3:release=60:level=false`,
      at: line.at,
    };
  });

const bedParts = (beds) =>
  beds
    .filter((bed) => fs.existsSync(soundPath(bed.name)))
    .map((bed) => {
      const loop = loopOf(bed.name);
      const length = bed.end - bed.at + bed.tail;
      const gain = SOUNDS[bed.name].level - measure(loop).loud;
      return {
        input: ["-stream_loop", "-1", "-i", loop],
        chain: `atrim=0:${length.toFixed(3)},afade=t=in:st=0:d=${bed.fadeIn.toFixed(2)}:curve=qsin,afade=t=out:st=${(length - bed.fadeOut).toFixed(3)}:d=${bed.fadeOut.toFixed(2)}:curve=qsin,volume=${gain.toFixed(2)}dB`,
        at: bed.at,
      };
    });

const hitParts = (hits, lines) =>
  hits
    .filter((hit) => fs.existsSync(soundPath(hit.name)))
    .map((hit) => {
      const file = soundPath(hit.name);
      const level = measure(file);
      const length = Math.min(seconds(file), SOUNDS[hit.name].seconds);
      let gain = SOUNDS[hit.name].peak - level.peak;
      // a hit that lands on a line is held under it, so the words stay on top
      const under = lines.filter((line) => hit.at < line.at + line.length && line.at < hit.at + length);
      if (under.length > 0) {
        const ceiling = Math.min(...under.map((line) => SPEECH + (line.kind === "think" ? THOUGHT : 0))) - HIT_UNDER;
        gain = Math.min(gain, ceiling - level.loud);
      }
      const fade = Math.min(0.3, length / 3);
      return {
        input: ["-i", file],
        chain: `atrim=0:${length.toFixed(3)},afade=t=out:st=${(length - fade).toFixed(3)}:d=${fade.toFixed(2)},volume=${gain.toFixed(2)}dB`,
        at: hit.at,
      };
    });

const FRAME_HZ = 20;

/** Power of a stem, one value per frame (1/20s unless told otherwise). */
const powerOf = (file, hz = FRAME_HZ) => {
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], { maxBuffer: 512 * 1024 * 1024 });
  const step = 8000 / hz;
  const out = [];
  for (let f = 0; f < Math.floor(pcm.length / 2 / step); f += 1) {
    let sum = 0;
    for (let i = f * step; i < (f + 1) * step; i += 1) {
      const v = pcm.readInt16LE(i * 2) / 32768;
      sum += v * v;
    }
    out.push(sum / step);
  }
  return out;
};

const toDb = (power) => 10 * Math.log10(Math.max(power, 1e-10));

// Ducking. While a voice is sounding the beds are turned down just far enough
// to sit DUCK.margin dB under it, and no further: a quiet choir is barely
// touched, loud drums come down a long way. The gain curve is worked out from
// the stems themselves, so it follows the real speech, pauses included.
const DUCK = { margin: 14, hz: 50, lead: 0.08, hold: 0.3, attack: 0.05, release: 0.45, most: 26 };

const duck = (lines) => {
  const voice = powerOf(stem("voices"), DUCK.hz);
  const bed = powerOf(stem("beds-full"), DUCK.hz);
  const frames = bed.length;
  // where a voice is sounding, reaching a little ahead of it and held through short pauses
  const wanted = new Float32Array(frames);
  for (let f = 0; f < Math.min(frames, voice.length); f += 1) {
    if (voice[f] > 1e-5) {
      const to = Math.min(frames - 1, f + Math.round(DUCK.hold * DUCK.hz));
      for (let k = Math.max(0, f - Math.round(DUCK.lead * DUCK.hz)); k <= to; k += 1) {
        wanted[k] = 1;
      }
    }
  }
  const gain = new Float32Array(frames);
  const up = 1 - Math.exp(-1 / (DUCK.attack * DUCK.hz));
  const down = 1 - Math.exp(-1 / (DUCK.release * DUCK.hz));
  const span = Math.round(0.3 * DUCK.hz);
  let env = 0;
  for (let f = 0; f < frames; f += 1) {
    env += (wanted[f] - env) * (wanted[f] > env ? up : down);
    // how loud the beds are around this moment
    let sum = 0;
    let count = 0;
    for (let k = Math.max(0, f - span); k <= Math.min(frames - 1, f + span); k += 1) {
      sum += bed[k];
      count += 1;
    }
    const t = f / DUCK.hz;
    const line = lines.find((l) => t >= l.at - 0.4 && t <= l.at + l.length + 0.6);
    // a take's average level reads about 1 dB under its loudness target
    const ceiling = SPEECH + (line?.kind === "think" ? THOUGHT : 0) - 1 - DUCK.margin;
    const over = Math.min(DUCK.most, Math.max(0, toDb(sum / count) - ceiling));
    gain[f] = 1 + (lin(-over) - 1) * env;
  }
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", stem("beds-full"), "-ac", "2", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 1024 * 1024 * 1024 });
  const samples = new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 4));
  const perFrame = RATE / DUCK.hz;
  for (let i = 0; i < samples.length / 2; i += 1) {
    const at = i / perFrame;
    const f = Math.min(frames - 1, Math.floor(at));
    const next = Math.min(frames - 1, f + 1);
    const g = gain[f] + (gain[next] - gain[f]) * (at - Math.floor(at));
    samples[i * 2] *= g;
    samples[i * 2 + 1] *= g;
  }
  const done = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "f32le", "-ar", String(RATE), "-ac", "2", "-i", "-", "-c:a", "pcm_f32le", stem("beds")], {
    input: Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength),
    maxBuffer: 1024 * 1024 * 1024,
  });
  if (done.status !== 0) {
    throw new Error(`Writing the ducked beds failed: ${done.stderr}`);
  }
};

const MIXED = path.join(root, `out/${NAME}-mix.m4a`);

const mix = () => {
  fs.mkdirSync(MIX, { recursive: true });
  const episode = loadEpisode();
  const duration = episode.duration;
  const lines = spokenTimes(episode).filter((line) => fs.existsSync(line.take.audio));
  const { beds, hits } = cueSheet(episode);
  writeStem("voices", voiceParts(lines), duration);
  writeStem("beds-full", bedParts(beds), duration);
  writeStem("hits", hitParts(hits, lines), duration);
  duck(lines);
  ff([
    "-i", stem("voices"), "-i", stem("beds"), "-i", stem("hits"), "-filter_complex",
    "[0:a][1:a][2:a]amix=inputs=3:normalize=0:dropout_transition=0[out]",
    "-map", "[out]", "-c:a", "pcm_f32le", stem("sum"),
  ]);
  // master: one gain for the whole episode, peaks caught first so that gain can be a straight one
  const raw = measure(stem("sum"));
  const lift = MASTER.lufs - raw.loud;
  const ceiling = Math.min(1, Math.max(0.0625, lin(MASTER.peak - lift)));
  const limited = `alimiter=limit=${ceiling.toFixed(4)}:attack=4:release=80:level=false`;
  const caught = measure(stem("sum"), `${limited},`);
  const gain = MASTER.lufs - caught.loud;
  ff([
    "-i", stem("sum"), "-af",
    `${limited},volume=${gain.toFixed(2)}dB,alimiter=limit=${lin(MASTER.peak).toFixed(4)}:attack=4:release=80:level=false`,
    "-ar", String(RATE), "-ac", "2", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", MIXED,
  ]);
  process.stdout.write(`${MIXED}\n`);
  const video = path.join(root, `out/${NAME}-final.mp4`);
  const out = path.join(root, `out/${NAME}-voiced.mp4`);
  if (fs.existsSync(video)) {
    try {
      // the render's file is kept at full quality (about 20 Mbit/s); the one that is watched and sent is a tenth the size
      ff(["-i", video, "-i", MIXED, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", process.env.MIX_CRF || "23", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "copy", "-shortest", "-movflags", "+faststart", out]);
      process.stdout.write(`${out}\n`);
    } catch {
      process.stderr.write("The video could not be read (is it still rendering?). The mix is done: run `mix` again to lay it under the picture.\n");
    }
  } else {
    process.stderr.write("No out/ep01-final.mp4 yet: run `npm run render`, then `mix` again to lay the sound under it.\n");
  }
  report();
};

// ---------------------------------------------------------------- the report

/**
 * The gate on the mix. For each spoken line, while the voice is actually
 * sounding: how loud the speech is, and how far under it the beds and the
 * hits sit. Then the loudness and true peak of the finished file, and any
 * stretch of silence. The stems are measured before the master, which is one
 * straight gain, so the margins hold in the finished file.
 */
const report = () => {
  const episode = loadEpisode();
  for (const name of ["voices", "beds", "hits"]) {
    if (!fs.existsSync(stem(name))) {
      throw new Error("No stems in out/mix yet: run `node scripts/voice.cjs mix` first.");
    }
  }
  const voices = powerOf(stem("voices"));
  const beds = powerOf(stem("beds"));
  const hits = powerOf(stem("hits"));
  const say = (text) => process.stdout.write(`${text}\n`);
  const pad = (value, width) => String(value).padStart(width);
  let flagged = 0;
  say("        at  speech    beds  margin    hits  margin");
  for (const line of spokenTimes(episode)) {
    const from = Math.floor(line.at * FRAME_HZ);
    const to = Math.min(voices.length, Math.ceil((line.at + line.length) * FRAME_HZ));
    const top = Math.max(...voices.slice(from, to), 1e-10);
    let v = 0;
    let b = 0;
    let h = 0;
    let n = 0;
    for (let f = from; f < to; f += 1) {
      // only while the voice is sounding, not in the pauses inside a line
      if (voices[f] > top * 0.005) {
        v += voices[f];
        b += beds[f] ?? 0;
        h += hits[f] ?? 0;
        n += 1;
      }
    }
    const speech = toDb(v / Math.max(1, n));
    const overBeds = speech - toDb(b / Math.max(1, n));
    const overHits = speech - toDb(h / Math.max(1, n));
    const flags = [overBeds < GATE.bed ? "BEDS TOO LOUD" : "", overHits < GATE.hit ? "HIT MASKS LINE" : "", n === 0 ? "NO VOICE" : ""].filter(Boolean);
    flagged += flags.length;
    const cell = (margin) => (margin > 60 ? "    -       -" : `${pad((speech - margin).toFixed(1), 7)} ${pad(margin.toFixed(1), 7)}`);
    say(`${pad(line.at.toFixed(1), 10)} ${pad(speech.toFixed(1), 7)} ${cell(overBeds)} ${cell(overHits)}  ${line.kind.padEnd(5)} ${line.text.slice(0, 44)}${flags.length ? `   << ${flags.join(", ")}` : ""}`);
  }
  if (fs.existsSync(MIXED)) {
    const log = spawnSync("ffmpeg", ["-hide_banner", "-i", MIXED, "-af", `ebur128=peak=true,silencedetect=noise=-50dB:d=${GATE.gap}`, "-f", "null", "-"], { encoding: "utf8" }).stderr;
    const summary = log.slice(log.lastIndexOf("Summary:"));
    const loud = Number(/I:\s+(-?[0-9.]+) LUFS/.exec(summary)?.[1]);
    const range = Number(/LRA:\s+(-?[0-9.]+) LU/.exec(summary)?.[1]);
    const peak = Number(/Peak:\s+(-?[0-9.]+) dBFS/.exec(summary)?.[1]);
    const loudOk = Math.abs(loud - MASTER.lufs) <= 1;
    const peakOk = peak <= -1;
    flagged += Number(!loudOk) + Number(!peakOk);
    say(`\nfinished file  ${loud.toFixed(1)} LUFS integrated${loudOk ? "" : `   << WANTED ${MASTER.lufs}`}, range ${range.toFixed(1)} LU, true peak ${peak.toFixed(1)} dBFS${peakOk ? "" : "   << OVER -1"}`);
    const gaps = [...log.matchAll(/silence_end: ([0-9.]+) \| silence_duration: ([0-9.]+)/g)].map((m) => ({ end: Number(m[1]), length: Number(m[2]) }));
    for (const gap of gaps) {
      say(`silent for ${gap.length.toFixed(1)}s from ${(gap.end - gap.length).toFixed(1)}s   << SILENT GAP`);
    }
    flagged += gaps.length;
    if (gaps.length === 0) {
      say(`no silence longer than ${GATE.gap}s`);
    }
  } else {
    say("\nno out/ep01-mix.m4a to measure");
    flagged += 1;
  }
  say(flagged === 0 ? "\nMIX OK" : `\n${flagged} PROBLEM${flagged === 1 ? "" : "S"} IN THE MIX`);
  process.exitCode = flagged === 0 ? 0 : 1;
};

/**
 * `adopt "<some words of the line>" file.mp3`: use a recording the producer
 * picked by ear (an audition take) as this line's take, instead of recording
 * it again. No letter timing comes with such a file, so the letters are spread
 * evenly over it: the mouth still opens with the loudness, and only the
 * rounding and shutting of the lips is approximate.
 */
const adopt = () => {
  const [match, file] = process.argv.slice(3);
  const found = spoken(loadEpisode(), false).filter(({ line }) => line.text.includes(match ?? "\n"));
  if (found.length !== 1 || !(file && fs.existsSync(file))) {
    throw new Error(`adopt needs words that pick out one line (found ${found.length}) and a recording that exists`);
  }
  const [{ line, take }] = found;
  fs.mkdirSync(OUT, { recursive: true });
  fs.copyFileSync(file, take.raw);
  const characters = [...line.text];
  const step = seconds(take.raw) / characters.length;
  fs.writeFileSync(take.timing, JSON.stringify({ characters, character_start_times_seconds: characters.map((_, i) => i * step), character_end_times_seconds: characters.map((_, i) => (i + 1) * step) }));
  process.stdout.write(`${line.text}  <-  ${file}\n`);
};

const STEPS = { adopt: () => Promise.resolve().then(adopt), mix: () => Promise.resolve().then(mix), report: () => Promise.resolve().then(report), cost: () => Promise.resolve().then(cost), sounds, record };
const run = (STEPS[process.argv[2]] ?? record)();
run.catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
});
