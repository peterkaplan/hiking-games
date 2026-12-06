/**
 * Bundle the studio into one self-contained HTML file (fonts included), so it
 * can be opened from disk or hosted anywhere without the Next.js app.
 *
 *   npm run studio:build   ->  out/studio.html
 */
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");

const root = path.resolve(__dirname, "..");
const outFile = path.join(root, "out", "studio.html");

const main = async () => {
  const result = await esbuild.build({
    entryPoints: [path.join(root, "src/anime/studio/standalone.tsx")],
    bundle: true,
    write: false,
    minify: true,
    format: "iife",
    outdir: "out",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".woff2": "dataurl", ".woff": "empty" },
  });
  const js = result.outputFiles.find((f) => f.path.endsWith(".js"));
  const css = result.outputFiles.find((f) => f.path.endsWith(".css"));
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shoujo Reel Studio</title>
<style>html,body{margin:0}body{background:#15121d}
${css ? css.text : ""}</style>
</head>
<body>
<div id="root"></div>
<script>${js ? js.text.replace(/<\/script/g, "<\\/script") : ""}</script>
</body>
</html>
`;
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html);
  process.stdout.write(`${outFile}  ${(html.length / 1024).toFixed(0)} KB\n`);
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
