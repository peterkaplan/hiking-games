/**
 * Shared pieces for the card design mockups in this folder.
 *
 * Each version (v09.mjs, v10.mjs, ...) builds one page of HTML showing every
 * card; this file loads the real card wording, embeds the pictures and turns
 * the page into a PNG and a real-size PDF.
 */
import { existsSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const cardsDir = join(here, "../../src/content/cards");

const ASIDE = /^(?<main>.*?)\s*(?<aside>\([^)]{1,24}\))$/u;
const AMP = /&/gu;
const LT = /</gu;
const GT = />/gu;

/** Largest and smallest sizes the fitting step may use, in millimetres. */
const HEADLINE_MAX = 4.6;
const HEADLINE_MIN = 2.6;
const BODY_MIN = 1.5;
const STEP = 0.05;
const SLACK = 0.5;

export const SITE = "peanutallergycards.com";

/** Fonts with Thai and Japanese letters, plus the site's own two. */
export const FONTS =
  "@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Thai+Looped:wght@400;600;700&family=Noto+Sans+JP:wght@400;500;700&family=Instrument+Sans:wght@400;500;600;700&family=DM+Mono&display=swap');";

/** The page around the cards: title, notes, rows and captions. */
export const sheetCss = `
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: #faeddf; font-family: "Instrument Sans", sans-serif; color: #1d1d1b; padding: 10mm; width: 201mm; }
h1 { font: 700 7mm/1.2 "Instrument Sans", sans-serif; color: #0e5540; margin-bottom: 2mm; }
h2 { font: 700 4.6mm/1.2 "Instrument Sans", sans-serif; color: #0e5540; margin: 9mm 0 3mm; }
.note { font: 400 3mm/1.45 "Instrument Sans", sans-serif; color: #444; max-width: 180mm; }
.row { display: flex; gap: 8mm; flex-wrap: wrap; margin-top: 5mm; }
.row.phones { gap: 5mm; }
figure { display: flex; flex-direction: column; gap: 2mm; break-inside: avoid; }
figcaption { font: 400 2.5mm/1.3 "DM Mono", monospace; color: #555; text-transform: uppercase; letter-spacing: .06em; }
i { font-style: normal; }
ul { list-style: none; }
[lang=th] { font-family: "Noto Sans Thai Looped", "Instrument Sans", sans-serif; }
[lang=ja] { font-family: "Noto Sans JP", "Instrument Sans", sans-serif; word-break: auto-phrase; }
[lang=en] { font-family: "Instrument Sans", sans-serif; }
`;

export const esc = (text) =>
  text.replace(AMP, "&amp;").replace(LT, "&lt;").replace(GT, "&gt;");

/** Splits "Headline (aside)" so the aside can sit on its own smaller line. */
export const headParts = (headline) => {
  const match = headline.match(ASIDE);
  return match
    ? { main: match.groups.main, aside: match.groups.aside }
    : { main: headline, aside: "" };
};

export const hasAsset = (file) => existsSync(join(here, "assets", file));

/** A picture from ./assets as a data address, so the page needs no files. */
export const dataUri = (file) => {
  const type = file.endsWith(".png") ? "image/png" : "image/jpeg";
  const bytes = readFileSync(join(here, "assets", file)).toString("base64");
  return `data:${type};base64,${bytes}`;
};

export const figure = (html, caption) =>
  `<figure>${html}<figcaption>${caption}</figcaption></figure>`;

/** The real card wording, read straight from src/content/cards. */
export const loadCards = async () => {
  const { createJiti } = require("jiti");
  const jiti = createJiti(import.meta.url);
  const load = (file) => jiti.import(join(cardsDir, file));
  const [{ thailand }, { japan }, english] = await Promise.all([
    load("thailand.ts"),
    load("japan.ts"),
    load("english.ts"),
  ]);
  return {
    thailand,
    japan,
    englishChefCard: english.englishChefCard,
    englishEmergencyCard: english.englishEmergencyCard,
  };
};

/**
 * Runs in the page. Shrinks text until it fits its box: `.fitline` is one
 * line that must not be wider than its parent, `.fit` is a block that must
 * not be taller than itself. Sizes are millimetres; `data-max` is the size
 * to start from.
 */
const fitText = (limits) => {
  const shrink = (element, name, start, lowest, overflows) => {
    let size = start;
    element.style.setProperty(name, `${size}mm`);
    while (overflows() && size > lowest) {
      size -= limits.step;
      element.style.setProperty(name, `${size.toFixed(2)}mm`);
    }
    return `${element.className.split(" ").at(0)}:${size.toFixed(2)}`;
  };
  const sizes = [];
  for (const line of document.querySelectorAll(".fitline")) {
    const start = Number(line.dataset.max ?? limits.headlineMax);
    sizes.push(
      shrink(
        line,
        "--hs",
        start,
        limits.headlineMin,
        () => line.scrollWidth > line.parentElement.clientWidth + limits.slack
      )
    );
  }
  for (const block of document.querySelectorAll(".fit")) {
    sizes.push(
      shrink(
        block,
        "--fs",
        Number(block.dataset.max),
        limits.bodyMin,
        () => block.scrollHeight > block.clientHeight + limits.slack
      )
    );
  }
  return sizes;
};

/** A4-ish page width in CSS pixels: the sheet is 201 mm wide. */
const SHEET_WIDTH = 760;
const SHEET_HEIGHT = 1200;
const FONT_WAIT = 600;

/**
 * Writes renders/<name>.png (the whole sheet) and renders/<name>.pdf (the
 * same sheet on Letter paper, cards at real size when printed at 100%).
 * Returns the text sizes the fitting step settled on.
 */
const launch = () => {
  // biome-ignore lint/correctness/noUndeclaredDependencies: a design tool, not part of the site; it uses the Playwright already on the machine rather than adding a browser download to every install.
  const { chromium } = require("playwright");
  return chromium.launch();
};

/** Waits for the fonts, then shrinks the text to fit. Returns the sizes. */
const settle = async (sheet) => {
  await sheet.evaluate(() => document.fonts.ready);
  await sheet.waitForTimeout(FONT_WAIT);
  return sheet.evaluate(fitText, {
    headlineMax: HEADLINE_MAX,
    headlineMin: HEADLINE_MIN,
    bodyMin: BODY_MIN,
    step: STEP,
    slack: SLACK,
  });
};

export const render = async (name, html, folder = "") => {
  const out = join(here, "renders", folder);
  await mkdir(out, { recursive: true });
  const browser = await launch();
  const page = await browser.newPage({
    viewport: { width: SHEET_WIDTH, height: SHEET_HEIGHT },
    deviceScaleFactor: 2,
  });
  await page.setContent(html, { waitUntil: "networkidle" });
  const sizes = await settle(page);
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: true });
  await page.pdf({
    path: join(out, `${name}.pdf`),
    format: "Letter",
    printBackground: true,
    margin: { top: "6mm", bottom: "6mm", left: "7mm", right: "7mm" },
  });
  await browser.close();
  return sizes;
};

/** Wraps a version's styles and body into a whole page. */
export const page = (css, body) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${FONTS}${sheetCss}${css}</style></head><body>${body}</body></html>`;

/** Dots per CSS pixel for the shop's pictures: a card comes out about 1,300 wide. */
const PICTURE_SCALE = 4;

/**
 * Draws single cards for the shop. Each item is `{ html, selector }`: a
 * whole page and the one element on it to keep. Returns one PNG per item,
 * in order, see-through outside the card's rounded corners.
 */
export const shoot = async (items) => {
  const browser = await launch();
  const context = await browser.newContext({
    viewport: { width: SHEET_WIDTH, height: SHEET_HEIGHT },
    deviceScaleFactor: PICTURE_SCALE,
  });
  const shots = await Promise.all(
    items.map(async ({ html, selector }) => {
      const sheet = await context.newPage();
      await sheet.setContent(html, { waitUntil: "networkidle" });
      await settle(sheet);
      return sheet.locator(selector).screenshot({ omitBackground: true });
    })
  );
  await browser.close();
  return shots;
};

/** The card content module itself: destinations, backs and fingerprints. */
export const loadContent = async () => {
  const { createJiti } = require("jiti");
  const jiti = createJiti(import.meta.url);
  const [content, pictures] = await Promise.all([
    jiti.import(join(cardsDir, "index.ts")),
    jiti.import(join(cardsDir, "pictures.ts")),
  ]);
  return {
    destinations: content.destinations,
    cardBacks: content.cardBacks,
    pictureFingerprint: pictures.pictureFingerprint,
  };
};
