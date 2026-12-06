/**
 * Voice auditions with ElevenLabs.
 *
 *   node scripts/voice-tests.cjs            three candidate voices per character
 *   node scripts/voice-tests.cjs --list     only print the voices on the account
 *
 * The API key is never read here: the environment's network secret adds the
 * xi-api-key header to requests for api.elevenlabs.io. Writes MP3s to
 * out/voices/<character>-<voice name>.mp3.
 */
const fs = require("node:fs");
const path = require("node:path");

const API = "https://api.elevenlabs.io/v1";
const OUT = path.resolve(__dirname, "..", "out", "voices");

// who we are casting, the kind of voice wanted, and a line from episode one
const CAST = [
  { id: "seraphina", gender: "female", want: ["young", "calm", "elegant", "confident"], line: "Then it is over. Goodbye, Your Highness." },
  { id: "seraphina-thought", gender: "female", want: ["young", "soft", "narration"], line: "I was Mika. And I have read this night." },
  { id: "cedric", gender: "male", want: ["young", "confident", "intense"], line: "Seraphina. Our engagement is over." },
  { id: "kael", gender: "male", want: ["deep", "calm", "middle aged", "smooth"], line: "Leaving so soon... Mika?" },
  { id: "narrator", gender: "female", want: ["narration", "warm", "calm"], line: "Every night, Mika read the same novel. Set at this ball." },
];

const headers = { "xi-api-key": process.env.ELEVENLABS_API_KEY || "placeholder", "content-type": "application/json" };

const score = (voice, role) => {
  const labels = Object.values(voice.labels || {}).join(" ").toLowerCase();
  const text = `${labels} ${(voice.description || "").toLowerCase()}`;
  if (!labels.includes(role.gender)) {
    return -1;
  }
  return role.want.filter((w) => text.includes(w)).length;
};

const main = async () => {
  const res = await fetch(`${API}/voices`, { headers });
  if (!res.ok) {
    throw new Error(`Listing voices failed: ${res.status} ${await res.text()}`);
  }
  const { voices } = await res.json();
  if (process.argv.includes("--list")) {
    for (const v of voices) {
      process.stdout.write(`${v.voice_id}  ${v.name}  ${JSON.stringify(v.labels || {})}\n`);
    }
    return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  for (const role of CAST) {
    const picks = voices
      .map((v) => ({ v, s: score(v, role) }))
      .filter((x) => x.s >= 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 3);
    const jobs = picks.map(async ({ v }) => {
      const tts = await fetch(`${API}/text-to-speech/${v.voice_id}?output_format=mp3_44100_128`, {
        method: "POST",
        headers,
        body: JSON.stringify({ text: role.line, model_id: "eleven_multilingual_v2" }),
      });
      if (!tts.ok) {
        throw new Error(`${role.id} / ${v.name}: ${tts.status} ${await tts.text()}`);
      }
      const file = path.join(OUT, `${role.id}-${v.name.replace(/[^a-z0-9]+/gi, "_")}.mp3`);
      fs.writeFileSync(file, Buffer.from(await tts.arrayBuffer()));
      process.stdout.write(`${file}\n`);
    });
    await Promise.all(jobs);
  }
};

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
});
