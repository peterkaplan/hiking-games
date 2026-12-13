/**
 * Render an episode to MP4.
 *
 *   npm run render                         episode 1, final art, 1080x1920 @ 30fps
 *   npm run render -- --script my.txt      a script exported from the studio
 *   npm run render -- --wire               the animatic instead of final art
 *   npm run render -- --from 20 --to 30    just a slice, for a quick look
 *   npm run render -- --scale 0.5          half size, for drafts
 *
 * Every frame is a pure function of the script and the frame number, so the
 * work is split across several headless Chromium pages and stitched together.
 * Needs `playwright` (with Chromium) and `ffmpeg` on the machine.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const esbuild = require("esbuild");

const root = path.resolve(__dirname, "..");

// which script: `EPISODE=ep01-short npm run render` (names are listed in src/anime/episodes/index.ts)
const NAME = process.env.EPISODE || "ep01";
// which body: the modelled one (src/anime/render/body3d) is the default; `BODY=2d npm run ...` prints the old drawn body
const BODY = process.env.BODY || "3d";

const parseArgs = (argv) => {
  const args = { fps: 30, scale: 1, mode: "final", from: 0, to: null, script: null, out: null, workers: Math.max(1, Math.min(4, os.cpus().length)) };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const value = argv[i + 1];
    if (key === "--wire") {
      args.mode = "wire";
    } else if (["--fps", "--scale", "--from", "--to", "--workers"].includes(key)) {
      args[key.slice(2)] = Number(value);
      i += 1;
    } else if (key === "--script" || key === "--out") {
      args[key.slice(2)] = value;
      i += 1;
    } else {
      throw new Error(`Unknown option ${key}`);
    }
  }
  return args;
};

const loadPlaywright = () => {
  try {
    return require("playwright");
  } catch {
    throw new Error(
      "Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium"
    );
  }
};

const say = (text) => process.stdout.write(`${text}\n`);

/** The shortest run of frames a worker is handed (runs shrink toward the end of the render to this). */
const MIN_RUN = 4;

/**
 * x264's preset: veryfast takes about 2.5x less CPU than medium for the same crf, at the same fidelity within 0.1 dB
 * PSNR and a smaller file (measured on 20 s of repair-ep02-town, December 2026).
 */
const PRESET = "veryfast";

const encodeSegment = (file, fps) => {
  const ff = spawn(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-",
      "-c:v", "libx264", "-preset", PRESET, "-crf", "17", "-pix_fmt", "yuv420p",
      "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-r", String(fps), file],
    { stdio: ["pipe", "inherit", "inherit"] }
  );
  const done = new Promise((resolve, reject) => {
    ff.on("error", () => reject(new Error("ffmpeg is not installed or not on PATH")));
    ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`))));
  });
  return { ff, done };
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const { chromium } = loadPlaywright();
  const width = Math.round((1080 * args.scale) / 2) * 2;
  const height = Math.round((1920 * args.scale) / 2) * 2;
  const script = args.script ? fs.readFileSync(path.resolve(args.script), "utf8") : null;

  const bundle = await esbuild.build({
    entryPoints: [path.join(root, "src/anime/render/entry.ts")],
    bundle: true,
    define: { __STYLE_ENV__: JSON.stringify(process.env.STYLE || ""), __PHOTO_ENV__: JSON.stringify(process.env.PHOTO || ""), __SETS_ENV__: JSON.stringify(process.env.SETS || ""), __STAGING_ENV__: JSON.stringify(process.env.STAGING || "") },
    write: false,
    format: "iife",
    outdir: "out",
    loader: { ".woff2": "dataurl", ".woff": "empty" },
  });
  const js = bundle.outputFiles.find((f) => f.path.endsWith(".js")).text;
  const css = bundle.outputFiles.find((f) => f.path.endsWith(".css")).text;

  // a browser per worker, so each has its own GPU process: all pages of one browser share one, and on this
  // machine's software WebGL (the bodies and the photography both draw with it) it is the bottleneck.
  // `BROWSERS=one` puts every worker in one browser, as before
  const browser = await chromium.launch();
  const browsers = [browser];
  let opened = 0;
  const openPage = async () => {
    const own = process.env.BROWSERS !== "one" && opened > 0 ? await chromium.launch() : browser;
    opened += 1;
    if (own !== browser) {
      browsers.push(own);
    }
    const page = await own.newPage();
    page.on("pageerror", (error) => process.stderr.write(`[page] ${error.message}\n`));
    await page.setContent("<!DOCTYPE html><html><body></body></html>");
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: js });
    const info = await page.evaluate(([s, w, h, n, b]) => window.anime.init(s, w, h, n, b), [script, width, height, NAME, BODY]);
    return { page, info };
  };

  const first = await openPage();
  const { info } = first;
  const start = Math.round(args.from * args.fps);
  const end = Math.min(Math.round((args.to ?? info.duration) * args.fps), Math.round(info.duration * args.fps));
  const total = end - start;
  if (total <= 0) {
    throw new Error("Nothing to render: check --from and --to");
  }
  const outFile = path.resolve(args.out ?? path.join(root, "out", `${NAME}-${args.mode}.mp4`));
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "anime-render-"));
  say(`${info.title}  EP ${info.episode}`);
  say(`${info.shots} shots, ${(total / args.fps).toFixed(1)}s, ${total} frames at ${width}x${height}, ${args.mode} art, ${args.workers} workers`);

  let rendered = 0;
  const began = Date.now();
  const report = setInterval(() => {
    const rate = rendered / ((Date.now() - began) / 1000);
    process.stdout.write(`\r  ${rendered}/${total} frames  ${rate.toFixed(1)} fps   `);
  }, 500);

  const workers = Math.min(args.workers, total);
  // frames are handed out in runs as each worker comes free, long runs first and shorter toward the end, so that no
  // worker sits idle while another still has a heavy stretch left (a run is contiguous, so a held set and a held
  // print are drawn once; each run is its own segment, joined in order)
  let next = start;
  const takeRun = () => {
    const left = end - next;
    if (left <= 0) {
      return null;
    }
    const size = Math.min(left, Math.max(MIN_RUN, Math.ceil(left / (2 * workers))));
    const run = [next, next + size];
    next += size;
    return run;
  };
  const segments = [];
  const encoding = [];
  const jobs = [];
  for (let w = 0; w < workers; w += 1) {
    jobs.push(
      (async () => {
        // (a worker that would find nothing left is not started)
        if (w > 0 && next >= end) {
          return;
        }
        const { page } = w === 0 ? first : await openPage();
        for (let run = takeRun(); run; run = takeRun()) {
          const [a, b] = run;
          const file = path.join(tmp, `seg${String(a).padStart(6, "0")}.mp4`);
          segments.push({ a, file });
          const { ff, done } = encodeSegment(file, args.fps);
          encoding.push(done);
          for (let i = a; i < b; i += 1) {
            const data = await page.evaluate(([n, fps, mode]) => window.anime.frame(n, fps, mode), [i, args.fps, args.mode]);
            if (!ff.stdin.write(Buffer.from(data, "base64"))) {
              await new Promise((resolve) => ff.stdin.once("drain", resolve));
            }
            rendered += 1;
          }
          ff.stdin.end();
        }
      })()
    );
  }
  await Promise.all(jobs);
  await Promise.all(encoding);
  clearInterval(report);
  await Promise.all(browsers.map((b) => b.close()));

  const list = path.join(tmp, "list.txt");
  segments.sort((p, q) => p.a - q.a);
  fs.writeFileSync(list, segments.map((s) => `file '${s.file}'`).join("\n"));
  await new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", outFile], { stdio: "inherit" });
    ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg concat exited with ${code}`))));
  });
  fs.rmSync(tmp, { recursive: true, force: true });
  const mb = fs.statSync(outFile).size / 1_048_576;
  say(`\r  done in ${((Date.now() - began) / 1000).toFixed(0)}s                      `);
  say(`${outFile}  (${mb.toFixed(1)} MB)`);
};

main().catch((error) => {
  process.stderr.write(`\n${error.message}\n`);
  process.exit(1);
});
