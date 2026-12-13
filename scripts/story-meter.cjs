/**
 * Measures a story against what the hit "In this town" videos do, as counted in a study of 12 hits (0.2 to
 * 5.6 million likes) against 5 weak ones (2 to 40 thousand): the numbers and where they come from are in
 * src/anime/FORMAT.md. It gives no opinion. Every row is a count, the range the hits sit in, and ok or MISS.
 *
 *   node scripts/story-meter.cjs --text=src/anime/stories/ep03.txt    a story as plain text, one sentence a line
 *   EPISODE=repair-ep03-town node scripts/story-meter.cjs             a script and its timed cut
 *
 * A text is timed at 3.7 words a second. In a text, a line in double quotes is something a character says.
 * Lines that start with # are notes and are not counted.
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const say = (text) => process.stdout.write(`${text}\n`);

/** The hits' ranges. Source: src/anime/FORMAT.md. */
const HITS = {
  seconds: [56, 180],
  wordsPerSecond: [3.5, 4.7],
  planWordsPerSecond: 3.7,
  longestPause: 0.8,
  medianShot: [1.4, 2.6],
  longestStill: 3,
  closeShare: [0.1, 0.33],
  groupShare: [0.25, 0.6],
  samePlaceShare: [0.49, 0.83],
  shockFaces: 3,
  facesOnScreen: 5,
  names: 2,
  numbers: 2,
  spokenLines: 2,
  returns: 2,
};

const WORD = /[A-Za-z0-9'’]+/g;
const SENTENCE_END = /(?<=[.!?…])\s+/;
const RULE_WORD = /\b(everyone|everybody|every|nobody|no one|always|never|all|anyone|whoever)\b/i;
const EXCEPT = /\bexcept\b|\bbut (i|me|mine|my)\b|\bonly (i|me|mine|my)\b|\bnot me\b/i;
const NUMBER = /\b(\d[\d,.]*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|first|second|third|twice|half)\b/gi;
const INVITE = /\?\s*["”]?$|\bpart (two|2)\b|\bnext\b|\btomorrow\b/i;
const SHOCK = new Set(["shock", "terror", "panic", "horror"]);
const CAMERA = new Set(["zoom-in", "zoom-out", "punch-in", "snap-zoom", "handheld", "follow", "rise", "whip", "pan", "drift", "tilt", "shake"]);
const STOP = new Set(
  "about after again also back been before being both came come could does done down each even ever every everyone everybody from gets give goes going good have having here into just keep know like made make many more most much must never nobody none only other over said same says some still such take than that their them then there these they thing things this those through told took very want well went were what when where which while will with without would your yours except until around".split(
    " ",
  ),
);

const wordsOf = (text) => text.match(WORD) ?? [];
const within = (value, [low, high]) => value >= low && value <= high;
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const percent = (share) => `${Math.round(share * 100)}%`;

const rows = [];
const row = (name, value, want, ok) => rows.push({ name, value, want, ok });

/** Names: capitalised words that are not the first word of a sentence, and are not "I". */
const namesIn = (sentences) => {
  const names = new Set();
  for (const sentence of sentences) {
    const words = wordsOf(sentence);
    for (const word of words.slice(1)) {
      if (/^[A-Z][a-z]+$/.test(word) && word !== "I") {
        names.add(word);
      }
    }
  }
  return [...names];
};

/** Words said in the first third that come back in the last fifth and are not said in between more than once. */
const returnsIn = (sentences) => {
  const content = (sentence) => new Set(wordsOf(sentence.toLowerCase()).filter((w) => w.length > 3 && !STOP.has(w)));
  const firstEnd = Math.max(1, Math.round(sentences.length * 0.35));
  const lastStart = Math.min(sentences.length - 1, Math.round(sentences.length * 0.8));
  const early = new Set(sentences.slice(0, firstEnd).flatMap((s) => [...content(s)]));
  const late = new Set(sentences.slice(lastStart).flatMap((s) => [...content(s)]));
  return [...early].filter((w) => late.has(w));
};

/** The rows any story has, whether it is a text or a script: what is said, in order. */
const measureWords = (sentences, spokenLines, cast) => {
  const first = sentences[0] ?? "";
  const last = sentences.at(-1) ?? "";
  row("first sentence states a rule", RULE_WORD.test(first) ? `yes: "${first}"` : `no: "${first}"`, "a rule said as normal (everyone, nobody, always, never)", RULE_WORD.test(first));
  const exceptAt = sentences.findIndex((s) => EXCEPT.test(s));
  row(
    "the hero is the exception",
    exceptAt < 0 ? "no \"except me\"" : `sentence ${exceptAt + 1} of ${sentences.length}`,
    "an \"except me\", in the first half",
    exceptAt >= 0 && exceptAt < sentences.length / 2,
  );
  const said = sentences.join(" ");
  const names = cast ? cast.filter((name) => said.includes(name)) : namesIn(sentences);
  row("people called by name", `${names.length}${names.length ? ` (${names.join(", ")})` : ""}`, `${HITS.names} or more`, names.length >= HITS.names);
  const numbers = sentences.flatMap((s) => s.match(NUMBER) ?? []);
  row("exact numbers", `${numbers.length}${numbers.length ? ` (${numbers.join(", ")})` : ""}`, `${HITS.numbers} or more`, numbers.length >= HITS.numbers);
  row("lines a character says aloud", `${spokenLines}`, `${HITS.spokenLines} or more`, spokenLines >= HITS.spokenLines);
  const back = returnsIn(sentences);
  row("early things that come back at the end", `${back.length}${back.length ? ` (${back.slice(0, 8).join(", ")})` : ""}`, `${HITS.returns} or more`, back.length >= HITS.returns);
  row("the end asks for a comment or a part two", INVITE.test(last) ? `yes: "${last}"` : `no: "${last}"`, "a question, or what comes next", INVITE.test(last));
};

const measureText = (file) => {
  const lines = fs
    .readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const sentences = lines.flatMap((l) => l.split(SENTENCE_END)).filter(Boolean);
  const count = wordsOf(lines.join(" ")).length;
  const seconds = count / HITS.planWordsPerSecond;
  say(`${path.relative(root, file)}: ${lines.length} lines, ${count} words, about ${seconds.toFixed(0)} s at ${HITS.planWordsPerSecond} words a second`);
  row("length", `about ${seconds.toFixed(0)} s`, `${HITS.seconds[0]} to ${HITS.seconds[1]} s (median 100)`, within(seconds, HITS.seconds));
  const longest = Math.max(...lines.map((l) => wordsOf(l).length));
  row("longest line", `${longest} words, ${(longest / HITS.planWordsPerSecond).toFixed(1)} s on one picture`, `${Math.floor(HITS.longestStill * HITS.planWordsPerSecond)} words or fewer (no picture held over ${HITS.longestStill} s)`, longest <= HITS.longestStill * HITS.planWordsPerSecond);
  measureWords(sentences, lines.filter((l) => /^["“]/.test(l)).length);
};

const loadEpisode = () => {
  const esbuild = require("esbuild");
  const built = esbuild.buildSync({
    stdin: {
      contents: `import { parseScript } from "./src/anime/engine/parse"; import { EPISODES } from "./src/anime/episodes/index"; const name = process.env.EPISODE || "ep01"; const text = EPISODES[name]; if (!text) { throw new Error("No episode named " + name); } module.exports = { name, ep: parseScript(text) };`,
      resolveDir: root,
      loader: "ts",
    },
    bundle: true,
    write: false,
    platform: "node",
    format: "cjs",
  });
  const mod = { exports: {} };
  new Function("module", "exports", "process", built.outputFiles[0].text)(mod, mod.exports, process);
  return mod.exports;
};

const measureEpisode = () => {
  const { name, ep } = loadEpisode();
  const voiced = ep.shots.flatMap((shot) =>
    shot.lines.filter((l) => l.kind === "say" || l.kind === "think" || l.kind === "narr").map((l) => ({ ...l, from: shot.start + l.start, to: shot.start + l.end })),
  );
  const count = voiced.reduce((n, l) => n + wordsOf(l.text).length, 0);
  const speaking = voiced.reduce((n, l) => n + (l.to - l.from), 0);
  say(`${name}: ${ep.duration.toFixed(1)} s, ${ep.shots.length} shots, ${voiced.length} spoken lines, ${count} words`);

  row("length", `${ep.duration.toFixed(0)} s`, `${HITS.seconds[0]} to ${HITS.seconds[1]} s (median 100)`, within(ep.duration, HITS.seconds));
  const rate = count / ep.duration;
  row("words a second, over the video", rate.toFixed(1), `${HITS.wordsPerSecond[0]} to ${HITS.wordsPerSecond[1]}`, within(rate, HITS.wordsPerSecond));
  row("words a second, while a voice is speaking", (count / speaking).toFixed(1), "(for comparison)", true);
  let pause = voiced.length ? voiced[0].from : 0;
  for (let i = 1; i < voiced.length; i += 1) {
    pause = Math.max(pause, voiced[i].from - voiced[i - 1].to);
  }
  row("longest pause between voices", `${pause.toFixed(1)} s`, `${HITS.longestPause} s or less`, pause <= HITS.longestPause + 0.05);

  const lengths = ep.shots.map((s) => s.duration);
  row("median shot", `${median(lengths).toFixed(1)} s`, `${HITS.medianShot[0]} to ${HITS.medianShot[1]} s`, within(median(lengths), HITS.medianShot));
  const changes = (shot) =>
    shot.fx.some((f) => CAMERA.has(f)) || shot.subjects.some((who) => (who.moves ?? []).length > 0 || (who.exprs ?? []).length > 1 || (who.poses ?? []).length > 1 || Boolean(who.expr2) || Boolean(who.pose2));
  const stills = ep.shots.filter((s) => s.duration > HITS.longestStill && !changes(s));
  row("pictures held still over 3 s", `${stills.length}${stills.length ? ` (shot ${stills.map((s) => s.index + 1).join(", ")})` : ""}`, "none", stills.length === 0);
  const long = ep.shots.filter((s) => s.duration > HITS.longestStill * 2);
  row("shots over 6 s", `${long.length}${long.length ? ` (shot ${long.map((s) => s.index + 1).join(", ")})` : ""}`, "none (a wide with life in it runs 3 to 6 s)", long.length === 0);

  const figureShots = ep.shots.filter((s) => s.subjects.length > 0);
  const close = ep.shots.filter((s) => s.framing === "CU" || s.framing === "ECU").length / ep.shots.length;
  row("close-ups", percent(close), `${percent(HITS.closeShare[0])} to ${percent(HITS.closeShare[1])}`, within(close, HITS.closeShare));
  const groups = ep.shots.filter((s) => s.subjects.length >= 2).length / ep.shots.length;
  row("shots with two or more people", percent(groups), `${percent(HITS.groupShare[0])} to ${percent(HITS.groupShare[1])}`, within(groups, HITS.groupShare));
  let stays = 0;
  for (let i = 1; i < ep.shots.length; i += 1) {
    stays += ep.shots[i].location === ep.shots[i - 1].location ? 1 : 0;
  }
  const samePlace = ep.shots.length > 1 ? stays / (ep.shots.length - 1) : 1;
  row("cuts that stay in the same place", percent(samePlace), `${percent(HITS.samePlaceShare[0])} or more`, samePlace >= HITS.samePlaceShare[0]);
  const shocked = ep.shots.filter((s) => s.subjects.some((who) => [who.expr, who.expr2, ...(who.exprs ?? []).map((b) => b.name)].some((e) => SHOCK.has(e)))).length;
  row("shots with a big shock face", `${shocked} of ${ep.shots.length}`, `about 2, ${HITS.shockFaces} at most`, shocked <= HITS.shockFaces);
  const faces = new Set(figureShots.flatMap((s) => s.subjects.map((who) => ep.cast[who.id]?.look ?? who.id)));
  row("different faces", `${faces.size}`, `a hero and one or two partners most of the time (${HITS.facesOnScreen} at most)`, faces.size <= HITS.facesOnScreen);
  const first = ep.shots[0];
  const hook = Boolean(first) && first.subjects.length > 0 && first.framing !== "WS";
  row("first frame is one person, big", hook ? `yes (${first.framing}, ${first.subjects.map((who) => who.id).join(" + ")})` : "no", "a person big and readable by 1.5 s", hook);
  row("captions of 1 to 3 words", ep.subs === "reel" ? "yes" : "no", "SUBS: reel", ep.subs === "reel");

  const sentences = voiced.flatMap((l) => l.text.split(SENTENCE_END)).filter(Boolean);
  const cast = [...new Set(Object.values(ep.cast).map((member) => member.name))];
  measureWords(sentences, voiced.filter((l) => l.kind === "say").length, cast);
};

const textArg = process.argv.find((a) => a.startsWith("--text="));
if (textArg) {
  measureText(path.resolve(textArg.slice("--text=".length)));
} else {
  measureEpisode();
}

const wide = Math.max(...rows.map((r) => r.name.length));
for (const r of rows) {
  say(`${r.ok ? "ok  " : "MISS"}  ${r.name.padEnd(wide)}  ${r.value}   [hits: ${r.want}]`);
}
const missed = rows.filter((r) => !r.ok).length;
say(missed ? `${missed} of ${rows.length} rows miss what the hits do` : `all ${rows.length} rows are where the hits are`);
process.exitCode = missed ? 1 : 0;
