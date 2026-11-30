/**
 * Draws the card design mockups.
 *
 *   node design/cards/make.mjs 12        one version
 *   node design/cards/make.mjs 9 12      several
 *
 * Writes design/cards/renders/v12.png and v12.pdf (and so on). Needs
 * Playwright with Chromium, and a connection for the fonts.
 */
import { loadCards, render } from "./lib.mjs";

const WIDTH = 2;

const make = async (cards, version) => {
  const name = `v${String(version).padStart(WIDTH, "0")}`;
  const { build } = await import(`./${name}.mjs`);
  const sizes = await render(name, build(cards));
  process.stdout.write(`${name}: text sizes in mm: ${sizes.join(" ")}\n`);
};

const versions = process.argv.slice(WIDTH);
if (versions.length === 0) {
  throw new Error("Say which version to draw, for example: make.mjs 12");
}
const loaded = await loadCards();
await Promise.all(versions.map((version) => make(loaded, version)));
