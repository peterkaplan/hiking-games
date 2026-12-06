/**
 * Voice auditions with ElevenLabs.
 *
 *   NODE_USE_ENV_PROXY=1 node scripts/voice-tests.cjs    three candidate voices per character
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
  { id: "seraphina", voices: ["Lily", "Alice", "Sarah"], line: "Then it is over. Goodbye, Your Highness." },
  { id: "seraphina-thought", voices: ["Jessica", "Laura", "Sarah"], line: "I was Mika. And I have read this night." },
  { id: "cedric", voices: ["Liam", "Harry", "Charlie"], line: "Seraphina. Our engagement is over." },
  { id: "kael", voices: ["Brian", "George", "Adam"], line: "Leaving so soon... Mika?" },
  { id: "narrator", voices: ["Alice", "Bella", "George"], line: "Every night, Mika read the same novel. Set at this ball." },
];

const headers = { "xi-api-key": process.env.ELEVENLABS_API_KEY || "placeholder", "content-type": "application/json" };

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
  // the account allows two requests at once, so the clips are made one after another
  const jobs = CAST.flatMap((role) =>
    role.voices
      .map((name) => voices.find((v) => v.name.startsWith(name)))
      .filter(Boolean)
      .map((v) => async () => {
        const tts = await fetch(`${API}/text-to-speech/${v.voice_id}?output_format=mp3_44100_128`, {
          method: "POST",
          headers,
          body: JSON.stringify({ text: role.line, model_id: "eleven_multilingual_v2" }),
        });
        if (!tts.ok) {
          throw new Error(`${role.id} / ${v.name}: ${tts.status} ${await tts.text()}`);
        }
        const file = path.join(OUT, `${role.id}-${v.name.split(" ")[0]}.mp3`);
        fs.writeFileSync(file, Buffer.from(await tts.arrayBuffer()));
        process.stdout.write(`${file}\n`);
      })
  );
  await jobs.reduce((chain, job) => chain.then(job), Promise.resolve());
};

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
});
