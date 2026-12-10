/**
 * Measure a frame's tone and colour against the reference frames' numbers.
 *
 *   node scripts/lookmeter.cjs a.png [b.png ...] [--crop=x,y,w,h] [--row=y,x0,x1] [--json]
 *
 * For each image, over the frame below the title band (y < 420 is cropped
 * away unless --crop is given):
 *   luma      Rec.709 luma (0-1): p1, p5, median, mean
 *   sat p90   HSV saturation, 90th percentile
 *   hue sd    circular standard deviation of hue (rad) over pixels with saturation > 0.15
 *   flat      flat-area noise: mean |4-neighbour Laplacian| of luma (0-255) where |gx| + |gy| < 12
 *   split     mean (R - B) (0-1) of pixels with luma < 0.3, and of pixels with luma > 0.7: a cool
 *             shadow and a warm light read as the first below the second
 * With --row it prints the RGB of every pixel along row y from x0 to x1.
 */
const sharp = require("sharp");

const TITLE = 420;

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const files = args.filter((a) => !a.startsWith("--"));
const json = args.includes("--json");

if (files.length === 0) {
  process.stderr.write("usage: node scripts/lookmeter.cjs a.png [b.png ...] [--crop=x,y,w,h] [--row=y,x0,x1] [--json]\n");
  process.exit(1);
}

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))))];

const measure = async (file) => {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const crop = flag("crop");
  let [cx, cy, cw, ch] = [0, Math.min(TITLE, height - 1), width, height - Math.min(TITLE, height - 1)];
  if (crop) {
    [cx, cy, cw, ch] = crop.split(",").map(Number);
    cw = Math.min(cw, width - cx);
    ch = Math.min(ch, height - cy);
  }
  const at = (x, y) => (y * width + x) * channels;
  const n = cw * ch;
  const luma = new Float32Array(n);
  const sats = new Float32Array(n);
  let sumL = 0;
  let hx = 0;
  let hy = 0;
  let hn = 0;
  let darkRB = 0;
  let darkN = 0;
  let lightRB = 0;
  let lightN = 0;
  let k = 0;
  for (let y = cy; y < cy + ch; y += 1) {
    for (let x = cx; x < cx + cw; x += 1) {
      const i = at(x, y);
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      luma[k] = l;
      sumL += l;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const s = max > 0 ? (max - min) / max : 0;
      sats[k] = s;
      if (s > 0.15) {
        const d = max - min;
        let h;
        if (max === r) {
          h = ((g - b) / d) % 6;
        } else if (max === g) {
          h = (b - r) / d + 2;
        } else {
          h = (r - g) / d + 4;
        }
        const a = (h / 6) * Math.PI * 2;
        hx += Math.cos(a);
        hy += Math.sin(a);
        hn += 1;
      }
      if (l < 0.3) {
        darkRB += r - b;
        darkN += 1;
      } else if (l > 0.7) {
        lightRB += r - b;
        lightN += 1;
      }
      k += 1;
    }
  }
  // flat-area noise, on the 0-255 luma
  let noise = 0;
  let flatN = 0;
  const L = (x, y) => luma[(y - cy) * cw + (x - cx)] * 255;
  for (let y = cy + 1; y < cy + ch - 1; y += 1) {
    for (let x = cx + 1; x < cx + cw - 1; x += 1) {
      const c = L(x, y);
      const l = L(x - 1, y);
      const r = L(x + 1, y);
      const u = L(x, y - 1);
      const d = L(x, y + 1);
      // central differences, not halved (checked against the reference numbers: baseline shot-20 3.83, 360fceec 0.74)
      const gx = r - l;
      const gy = d - u;
      if (Math.abs(gx) + Math.abs(gy) < 12) {
        noise += Math.abs(4 * c - l - r - u - d);
        flatN += 1;
      }
    }
  }
  const sortedL = Float32Array.from(luma).sort();
  const sortedS = Float32Array.from(sats).sort();
  const R = hn > 0 ? Math.hypot(hx, hy) / hn : 0;
  const out = {
    file,
    crop: [cx, cy, cw, ch],
    p1: pct(sortedL, 1),
    p5: pct(sortedL, 5),
    median: pct(sortedL, 50),
    mean: sumL / n,
    satP90: pct(sortedS, 90),
    hueSd: R > 0 ? Math.sqrt(-2 * Math.log(R)) : 0,
    flat: flatN > 0 ? noise / flatN : 0,
    darkRB: darkN > 0 ? darkRB / darkN : null,
    lightRB: lightN > 0 ? lightRB / lightN : null,
    darkShare: darkN / n,
    lightShare: lightN / n,
  };
  const row = flag("row");
  if (row) {
    const [ry, x0, x1] = row.split(",").map(Number);
    out.row = [];
    for (let x = x0; x <= x1; x += 1) {
      const i = at(x, ry);
      out.row.push([x, data[i], data[i + 1], data[i + 2]]);
    }
  }
  return out;
};

const f2 = (v) => (v === null ? "  -  " : v.toFixed(3));

const main = async () => {
  const results = [];
  for (const file of files) {
    // biome-ignore lint/performance/noAwaitInLoops: one image at a time keeps memory flat
    results.push(await measure(file));
  }
  if (json) {
    process.stdout.write(`${JSON.stringify(results, null, 1)}\n`);
    return;
  }
  if (args.includes("--table")) {
    // one line a file, for comparing many frames at once
    process.stdout.write("file                         p1     p5     median mean   sat90  hue-sd flat   R-B<.3  R-B>.7\n");
    for (const r of results) {
      const name = r.file.split("/").slice(-2).join("/").padEnd(28).slice(0, 28);
      process.stdout.write(`${name} ${[r.p1, r.p5, r.median, r.mean, r.satP90, r.hueSd].map(f2).join("  ")}  ${r.flat.toFixed(2).padStart(5)}  ${f2(r.darkRB)}  ${f2(r.lightRB)}\n`);
    }
    return;
  }
  for (const r of results) {
    process.stdout.write(
      `${r.file}\n  luma p1 ${f2(r.p1)}  p5 ${f2(r.p5)}  median ${f2(r.median)}  mean ${f2(r.mean)}   sat p90 ${f2(r.satP90)}   hue sd ${f2(r.hueSd)} rad   flat ${r.flat.toFixed(2)}   R-B dark ${f2(r.darkRB)} (${(r.darkShare * 100).toFixed(0)}%) light ${f2(r.lightRB)} (${(r.lightShare * 100).toFixed(0)}%)\n`
    );
    if (r.row) {
      let line = "  row:";
      for (const [x, red, g, b] of r.row) {
        line += ` ${x}:(${red},${g},${b})`;
      }
      process.stdout.write(`${line}\n`);
    }
  }
};

main().catch((error) => {
  process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
