"use strict";
/**
 * Voice auditions: the same few lines recorded several ways on ElevenLabs, so
 * the producer can pick by ear. Nobody in the pipeline can hear; this script
 * only makes the takes and a page to play them from.
 *
 *   NODE_USE_ENV_PROXY=1 ELEVENLABS_SIGNED_OFF=1 AUDITION_CAP=5000 node scripts/audition.cjs
 *
 * Every call is counted in characters against AUDITION_CAP, and a call that
 * would pass the cap is not sent. Takes already on disk are not made again.
 * Output: out/audition/*.mp3 and out/audition/ledger.json.
 *
 *   node scripts/audition.cjs page     costs nothing: writes out/audition/index.html
 *                                      (every take with a player and exactly what was sent)
 *                                      and out/audition/reel.mp4 (the same takes on title cards)
 */
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const API = "https://api.elevenlabs.io/v1";
const OUT = path.join(__dirname, "..", "out", "audition");
const LEDGER = path.join(OUT, "ledger.json");
const CAP = Number(process.env.AUDITION_CAP ?? 0);
const HEADERS = { "xi-api-key": "proxy-injected", "content-type": "application/json" };

const PAGE_ONLY = process.argv[2] === "page";
if (!PAGE_ONLY && (process.env.ELEVENLABS_SIGNED_OFF !== "1" || !(CAP > 0))) {
  throw new Error("Auditions spend ElevenLabs credits. With the producer's sign-off, run with ELEVENLABS_SIGNED_OFF=1 and AUDITION_CAP=<credits>.");
}

fs.mkdirSync(OUT, { recursive: true });
const ledger = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, "utf8")) : { spent: 0, calls: [], voices: {}, notes: [] };
const save = () => fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2));
const note = (text) => {
  ledger.notes.push(text);
  process.stdout.write(`${text}\n`);
  save();
};

/** Send one paid request, if the cap allows it. Returns the parsed reply, or null when refused or failed. */
const paid = async (what, chars, url, body) => {
  if (ledger.spent + chars > CAP) {
    note(`SKIPPED ${what}: ${chars} more characters would pass the cap of ${CAP} (spent ${ledger.spent}).`);
    return null;
  }
  const res = await fetch(url, { method: "POST", headers: HEADERS, body: JSON.stringify(body) });
  if (!res.ok) {
    note(`FAILED ${what}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    return null;
  }
  ledger.spent += chars;
  ledger.calls.push({ what, chars });
  save();
  return res;
};

const STOCK = { madam: "Alice", rin: "Jessica", lawyer: "Eric" };

/** The lines, each as we send it today and as the published guidance says to. */
const LINES = [
  {
    id: "madam-killed",
    who: "madam",
    words: "You KILLED my son!",
    today: "[screaming it across the nave, grief curdled into hate] You KILLED my son!",
    tagged: "[shouting] [furious] You KILLED my son!!",
    runUp: "[shouting] [furious] How DARE you stand at his coffin and WEEP! You have no right to be here! You KILLED my son!!",
    keep: "You KILLED",
  },
  {
    id: "rin-loved",
    who: "rin",
    words: "I... I LOVED him.",
    today: "[barely a whisper, stunned, close to tears] I... I LOVED him.",
    tagged: "[whispers] [tearful] I... I LOVED him.",
    runUp: "[whispers] [tearful] Please... I never wanted his money. I never wanted any of it. I... I LOVED him.",
    keep: "I... I LOVED",
  },
  {
    id: "crane-texting",
    who: "lawyer",
    words: "Who is TEXTING you? Give me that.",
    today: "[amused, already taking it] Who is TEXTING you? Give me that.",
    tagged: "[low, silky, threatening] Who is TEXTING you?... Give me that.",
  },
  {
    id: "rin-julian",
    who: "rin",
    words: "JULIAN!",
    today: "[a raw scream, running, nothing held back] JULIAN!",
    tagged: "[screaming] [desperate] JULIAN!!!",
    runUp: "[screaming] [desperate] Somebody OPEN these doors! Please, he's out there! Let me OUT! JULIAN!!!",
    keep: "JULIAN",
  },
];

/** Three character voices to design. The preview text is the character's own lines, so each preview is itself an audition. */
const DESIGNS = {
  madam: {
    description:
      "A wealthy matriarch in her sixties, the villainess of an English anime drama dub. Imperious, cutting and theatrical: a sharp, bright, forward voice with a hard edge that rises into a furious full-throated scream without breaking. Crisp consonants, fast emphatic delivery, heightened like an anime dub. Not warm, not gentle, not a narrator. Perfect audio quality.",
    text: "How DARE you stand at his coffin and weep! You KILLED my son! That ring belongs to a Vale... and you will leave this church with NOTHING!",
  },
  rin: {
    description:
      "A young woman in her early twenties, the heroine of an English anime drama dub. Light, clear, slightly breathy voice with a high bright pitch; fragile and tearful when hurt, with shaky breaths, but able to rise to a raw desperate scream. Heightened, sincere anime dub delivery. Not husky, not mature, not a narrator. Perfect audio quality.",
    text: "I... I loved him. I never wanted any of it... No. I WON'T sign. I am his WIFE! Open that coffin... let me SEE him! JULIAN!!",
  },
  lawyer: {
    description:
      "A man in his forties, a family lawyer and the smooth villain of an English anime drama dub. Low, silky, unhurried voice with a cold smile in it; precise, soft-spoken menace, amused and condescending, dropping to a murmur on a threat. The heightened delivery of a calm, calculating anime antagonist. Not gruff, not shouting, not a narrator. Perfect audio quality.",
    text: "Sign before the noon cremation... or the police hear you killed him. You wanted to SEE him? You'll go IN with him. ...Who is texting you? Give me that.",
  },
};

/** Other stock voices reading for each part, on the best model, with tags. The first name is the one used above. */
const CANDIDATES = {
  madam: ["Alice", "Lily", "Matilda", "Sarah", "Bella"],
  rin: ["Jessica", "Laura", "Sarah"],
  lawyer: ["Eric", "Callum", "Daniel", "Adam", "Brian"],
};

const takes = [];
const mp3 = (name) => path.join(OUT, `${name}.mp3`);

/** One line of speech. `trim` cuts a run-up away, keeping from the given phrase on. */
const speak = async ({ name, label, voiceId, model, text, stability, trim, group }) => {
  const file = mp3(name);
  const entry = { name, label, group, text, model, stability, file: path.basename(file) };
  if (fs.existsSync(file)) {
    takes.push(entry);
    return true;
  }
  if (!voiceId) {
    note(`SKIPPED ${name}: no voice.`);
    return false;
  }
  const body = { text, model_id: model, ...(stability === undefined ? {} : { voice_settings: { stability } }) };
  const res = await paid(name, text.length, `${API}/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, body);
  if (!res) {
    return false;
  }
  const reply = await res.json();
  const raw = trim ? path.join(OUT, `${name}.full.mp3`) : file;
  fs.writeFileSync(raw, Buffer.from(reply.audio_base64, "base64"));
  if (trim) {
    const spoken = (reply.alignment?.characters ?? []).join("");
    const at = spoken.lastIndexOf(trim);
    const start = at >= 0 ? (reply.alignment.character_start_times_seconds[at] ?? 0) : 0;
    if (at < 0) {
      note(`${name}: could not find "${trim}" in the timing, kept the whole take.`);
    }
    // a short lead-in so the first consonant is not clipped
    execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(Math.max(0, start - 0.04)), "-i", raw, "-c:a", "libmp3lame", "-b:a", "128k", file]);
  }
  takes.push(entry);
  process.stdout.write(`made ${name} (${text.length} characters, spent ${ledger.spent})\n`);
  return true;
};

const design = async (who) => {
  if (ledger.voices[who]) {
    return;
  }
  const spec = DESIGNS[who];
  const res = await paid(`design-${who}`, spec.text.length, `${API}/text-to-voice/design`, {
    voice_description: spec.description,
    text: spec.text,
    model_id: "eleven_ttv_v3",
  });
  const previews = res ? ((await res.json()).previews ?? []) : [];
  if (previews.length === 0) {
    return;
  }
  ledger.voices[who] = { previews: [], saved: null };
  for (const [i, preview] of previews.entries()) {
    const name = `design-${who}-${i + 1}`;
    fs.writeFileSync(mp3(name), Buffer.from(preview.audio_base_64, "base64"));
    ledger.voices[who].previews.push({ name, generated_voice_id: preview.generated_voice_id });
  }
  save();
  // keep the first preview as a voice, so lines can be spoken in it (saving a preview is not charged)
  const first = previews[0];
  const made = await fetch(`${API}/text-to-voice`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ voice_name: `Audition ${who}`, voice_description: spec.description, generated_voice_id: first.generated_voice_id }),
  });
  if (made.ok) {
    ledger.voices[who].saved = (await made.json()).voice_id;
    save();
  } else {
    note(`Could not save the designed voice for ${who}: ${made.status} ${(await made.text()).slice(0, 200)}`);
  }
};

const main = async () => {
  const list = await fetch(`${API}/voices`, { headers: HEADERS });
  const { voices } = await list.json();
  const stock = (who) => voices.find((v) => v.name.startsWith(STOCK[who]))?.voice_id;

  // is there a newer model than v3? One call answers it; a refusal costs nothing
  const first = LINES[0];
  const hasV4 = await speak({
    name: `${first.id}-C-v4`,
    label: "C. Tags and punctuation on eleven_v4, stability 0.5, stock voice",
    group: first.id,
    voiceId: stock(first.who),
    model: "eleven_v4",
    text: first.tagged,
    stability: 0.5,
  });
  note(hasV4 ? "eleven_v4 answered: the model exists on this account." : "eleven_v4 was refused: staying on eleven_v3.");
  const best = hasV4 ? "eleven_v4" : "eleven_v3";

  for (const who of Object.keys(DESIGNS)) {
    await design(who);
  }

  for (const line of LINES) {
    const voiceId = stock(line.who);
    const designed = ledger.voices[line.who]?.saved;
    const common = { group: line.id };
    await speak({ ...common, name: `${line.id}-A-today`, label: "A. What we send today: prose direction, no settings, eleven_v3, stock voice", voiceId, model: "eleven_v3", text: line.today });
    await speak({ ...common, name: `${line.id}-B-v3-creative`, label: "B1. Tags and punctuation, eleven_v3, stability 0 (Creative), stock voice", voiceId, model: "eleven_v3", text: line.tagged, stability: 0 });
    await speak({ ...common, name: `${line.id}-B-v3-natural`, label: "B2. Tags and punctuation, eleven_v3, stability 0.5 (Natural), stock voice", voiceId, model: "eleven_v3", text: line.tagged, stability: 0.5 });
    if (hasV4) {
      await speak({ ...common, name: `${line.id}-C-v4`, label: "C. Tags and punctuation on eleven_v4, stability 0.5, stock voice", voiceId, model: "eleven_v4", text: line.tagged, stability: 0.5 });
    }
    await speak({ ...common, name: `${line.id}-D-designed-v3`, label: "D1. Designed character voice, tags, eleven_v3, stability 0", voiceId: designed, model: "eleven_v3", text: line.tagged, stability: 0 });
    if (hasV4) {
      await speak({ ...common, name: `${line.id}-D-designed-v4`, label: "D2. Designed character voice, tags, eleven_v4, stability 0.5", voiceId: designed, model: "eleven_v4", text: line.tagged, stability: 0.5 });
    }
    if (line.runUp) {
      await speak({
        ...common,
        name: `${line.id}-E-runup`,
        label: `E. A longer run-up in the same emotion, trimmed to the line; ${designed ? "designed" : "stock"} voice, ${best}`,
        voiceId: designed ?? voiceId,
        model: best,
        text: line.runUp,
        stability: hasV4 ? 0.5 : 0,
        trim: line.keep,
      });
    }
  }

  // two characters in one generation, so one can react to the other
  const pair = mp3("dialogue-F");
  const madam = ledger.voices.madam?.saved ?? stock("madam");
  const crane = ledger.voices.lawyer?.saved ?? stock("lawyer");
  const inputs = [
    { text: "[panicked] [hissing] Crane... you SWORE he was DEAD!", voice_id: madam },
    { text: "[low, through clenched teeth] Not in front of HER.", voice_id: crane },
  ];
  if (!fs.existsSync(pair)) {
    const chars = inputs.reduce((sum, input) => sum + input.text.length, 0);
    const res = await paid("dialogue-F", chars, `${API}/text-to-dialogue?output_format=mp3_44100_128`, { inputs, model_id: best });
    if (res) {
      fs.writeFileSync(pair, Buffer.from(await res.arrayBuffer()));
    }
  }
  if (fs.existsSync(pair)) {
    takes.push({ name: "dialogue-F", group: "dialogue", label: `F. Madam's slip and Crane's hush in one two-voice generation, ${best}`, text: inputs.map((input) => input.text).join("  /  "), file: "dialogue-F.mp3" });
  }

  // the same send twice gives two different readings: a second take of each line, and one with the model let loose
  if (hasV4) {
    for (const line of LINES) {
      const base = { group: line.id, voiceId: stock(line.who), model: "eleven_v4", text: line.tagged };
      await speak({ ...base, name: `${line.id}-C-v4-take2`, label: "C, second take. Same send as C: tags, eleven_v4, stability 0.5, stock voice", stability: 0.5 });
      await speak({ ...base, name: `${line.id}-C-v4-creative`, label: "C0. Tags, eleven_v4, stability 0 (Creative), stock voice", stability: 0 });
    }
  }

  // casting: who else among the stock voices could play each part
  for (const line of LINES) {
    for (const voice of CANDIDATES[line.who].slice(1)) {
      await speak({
        group: `casting-${line.who}`,
        name: `casting-${line.who}-${voice}-${line.id}`,
        label: `${voice} reads for ${line.who}: tags, ${best}, stability 0.5`,
        voiceId: voices.find((v) => v.name.startsWith(voice))?.voice_id,
        model: best,
        text: line.tagged,
        stability: 0.5,
      });
    }
  }

  ledger.takes = takes;
  save();
  note(`Done. ${ledger.spent} characters spent of a cap of ${CAP}; ${takes.length} takes.`);
};

const GROUPS = {
  "madam-killed": "Madam Vale: \u201cYou KILLED my son!\u201d (a scream)",
  "rin-loved": "Rin: \u201cI... I LOVED him.\u201d (a tearful whisper)",
  "crane-texting": "Mr Crane: \u201cWho is TEXTING you? Give me that.\u201d (quiet menace)",
  "rin-julian": "Rin: \u201cJULIAN!\u201d (a scream on one word)",
  dialogue: "Two voices in one generation",
  "casting-madam": "Casting Madam Vale: other stock voices on the same sends",
  "casting-rin": "Casting Rin: other stock voices on the same sends",
  "casting-lawyer": "Casting Mr Crane: other stock voices on the same sends",
};
const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const lengthOf = (file) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim());

/** The takes in the order they are shown, numbered so a take can be named in a reply. */
const ordered = () => {
  // a take asked for twice (the first call is also the model probe) is listed once, where it was last asked for
  const listed = (ledger.takes ?? []).filter((take, i, list) => list.map((other) => other.name).lastIndexOf(take.name) === i);
  const all = Object.keys(GROUPS).flatMap((group) => listed.filter((take) => take.group === group));
  return all.map((take, i) => ({ ...take, number: i + 1 }));
};

const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
const BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
const wrap = (text, width) => {
  const lines = [""];
  for (const word of text.split(" ")) {
    if (`${lines.at(-1)} ${word}`.trim().length > width) {
      lines.push(word);
    } else {
      lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
    }
  }
  return lines.join("\n");
};

/** The same takes as one video: a card for each, with its number, label and what was sent. */
const reel = () => {
  const all = ordered();
  const dir = path.join(OUT, "reel");
  fs.mkdirSync(dir, { recursive: true });
  const parts = all.map((take) => {
    const head = path.join(dir, `${take.number}-head.txt`);
    const body = path.join(dir, `${take.number}-body.txt`);
    const sent = path.join(dir, `${take.number}-sent.txt`);
    const part = path.join(dir, `${take.number}.mp4`);
    fs.writeFileSync(head, `Take ${take.number} of ${all.length}`);
    fs.writeFileSync(body, `${wrap(GROUPS[take.group], 44)}\n\n${wrap(take.label, 44)}`);
    fs.writeFileSync(sent, wrap(take.text, 52));
    const draw = [
      `drawtext=fontfile=${BOLD}:textfile=${head}:fontcolor=0xff6b6b:fontsize=54:x=70:y=90`,
      `drawtext=fontfile=${BOLD}:textfile=${body}:fontcolor=0xece8f4:fontsize=36:line_spacing=12:x=70:y=210`,
      `drawtext=fontfile=${FONT}:textfile=${sent}:fontcolor=0xb9b2cf:fontsize=30:line_spacing=10:x=70:y=660`,
    ].join(",");
    const length = (lengthOf(path.join(OUT, take.file)) + 1.3).toFixed(2);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-t", length, "-i", "color=c=0x16141f:s=1080x1080:r=10", "-i", path.join(OUT, take.file), "-filter_complex", `[0:v]${draw}[v];[1:a]adelay=400:all=1,apad=pad_dur=0.9,aresample=44100[a]`, "-map", "[v]", "-map", "[a]", "-t", length, "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", part]);
    return part;
  });
  const list = path.join(dir, "list.txt");
  fs.writeFileSync(list, parts.map((part) => `file '${part}'`).join("\n"));
  const out = path.join(OUT, "reel.mp4");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", out]);
  process.stdout.write(`wrote reel.mp4 (${lengthOf(out).toFixed(0)} s)\n`);
};

/** The page: every take with a player, its label and exactly what was sent. */
const page = () => {
  const all = ordered();
  const sections = Object.entries(GROUPS).map(([group, title]) => {
    const rows = all
      .filter((take) => take.group === group)
      .map((take) => {
        const file = path.join(OUT, take.file);
        const data = fs.readFileSync(file).toString("base64");
        const facts = [take.model, take.stability === undefined ? "default settings" : `stability ${take.stability}`, `${lengthOf(file).toFixed(1)} s`].filter(Boolean).join(" \u00b7 ");
        return `<article><h3><b>${take.number}.</b> ${escape(take.label)}</h3><audio controls preload="none" src="data:audio/mpeg;base64,${data}"></audio><p class="sent">${escape(take.text)}</p><p class="facts">${escape(facts)}</p></article>`;
      });
    return rows.length ? `<section><h2>${escape(title)}</h2>${rows.join("")}</section>` : "";
  });
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Voice auditions</title><style>
body{font:16px/1.5 system-ui,sans-serif;margin:0;padding:24px;background:#16141f;color:#ece8f4}
main{max-width:720px;margin:0 auto}h1{font-size:26px;margin:0 0 8px}h2{font-size:19px;margin:36px 0 10px;padding-top:18px;border-top:1px solid #3a3550}
h3 b{color:#ff6b6b}h3{font-size:15px;margin:0 0 8px;font-weight:600}article{background:#221f30;border-radius:10px;padding:14px 16px;margin:10px 0}
audio{width:100%;height:38px}.sent{font:13px/1.45 ui-monospace,monospace;color:#c9c2e0;margin:8px 0 2px;white-space:pre-wrap}.facts{font-size:13px;color:#8f88a8;margin:0}
.lede{color:#b9b2cf;margin:0 0 6px}</style></head><body><main><h1>Voice auditions: The Widow Gets Nothing</h1>
<p class="lede">${all.length} takes from ElevenLabs, ${ledger.spent} credits. Under each player is the exact text that was sent. Nobody who made this page can hear: the takes are sorted by how they were made, not by how they sound.</p>
${sections.join("")}</main></body></html>`;
  fs.writeFileSync(path.join(OUT, "index.html"), html);
  process.stdout.write(`wrote index.html (${(html.length / 1e6).toFixed(1)} MB, ${all.length} takes)\n`);
};

if (PAGE_ONLY) {
  page();
  reel();
  return;
}

main().catch((error) => {
  note(`STOPPED: ${error.message}`);
  process.exitCode = 1;
});
