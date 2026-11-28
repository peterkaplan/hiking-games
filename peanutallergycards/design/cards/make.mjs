/**
 * Draws the card design mockups.
 *
 *   node design/cards/make.mjs 9              one version
 *   node design/cards/make.mjs 9 10           several
 *   node design/cards/make.mjs 9 --drawn-sign with our own drawn sign
 *
 * Writes design/cards/renders/v09.png and v09.pdf (and so on). When the
 * owner's sign picture is being used, the files go to
 * renders/with-owner-sign/ instead, which git ignores; see README.md.
 *
 * Needs Playwright with Chromium, and a connection for the fonts.
 */
import { loadCards, render } from "./lib.mjs";
import { usesOwnerSign } from "./sign.mjs";

const WIDTH = 2;
const folder = usesOwnerSign ? "with-owner-sign" : "";

const make = async (cards, version) => {
  const name = `v${String(version).padStart(WIDTH, "0")}`;
  const { build } = await import(`./${name}.mjs`);
  const sizes = await render(name, build(cards), folder);
  process.stdout.write(`${name}: text sizes in mm: ${sizes.join(" ")}\n`);
};

const versions = process.argv
  .slice(WIDTH)
  .filter((arg) => !arg.startsWith("-"));
if (versions.length === 0) {
  throw new Error("Say which version to draw, for example: make.mjs 9");
}
const loaded = await loadCards();
await Promise.all(versions.map((version) => make(loaded, version)));
