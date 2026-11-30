/**
 * Draws the card pictures the shop shows: `npm run cards`.
 *
 * For every destination in src/content/cards it writes, into src/images:
 *
 *   card-<slug>-chef-front.webp        (when the chef card is translated)
 *   card-<slug>-chef-back.webp
 *   card-<slug>-emergency-front.webp   (when the emergency card is translated)
 *   card-<slug>-emergency-back.webp
 *   card-<slug>-phone.webp             (the card as it fills a phone screen)
 *
 * and records each destination's wording fingerprint in
 * src/content/cards/pictures.json. The build refuses to run while a
 * fingerprint is out of date, so run this and commit the pictures whenever
 * card wording or the design changes.
 *
 * The no-peanut sign is the one drawn in sign.mjs. `--owner-sign` uses the
 * owner's picture instead (assets/sign-from-owner.jpg): only for pictures
 * that will be published once its licence is settled. See README.md.
 *
 * Needs Playwright with Chromium, and a connection for the fonts.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { loadContent, page, shoot } from "./lib.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const IMAGES = join(root, "src/images");
const FINGERPRINTS = join(root, "src/content/cards/pictures.json");
const PICTURE_MAP = join(root, "src/components/shop/card-pictures.ts");

// sign.mjs chooses the sign when it is first loaded, from the command line.
if (!process.argv.includes("--owner-sign")) {
  process.argv.push("--drawn-sign");
}
const { chefFace, css, emergencyFace, phoneChef, phoneEmergency } =
  await import("./v12.mjs");

/** One card alone on a see-through page: no shadow, no phone frame. */
const alone = `
body { background: transparent; padding: 0; width: auto; }
.card, .phone { box-shadow: none; margin: 0; }
`;

const CARD = ".card";

const phoneFor = (destination, backs) => {
  const chef = destination.chefCard.front;
  const emergency = destination.emergencyCard.front;
  if (chef) {
    return phoneChef(chef.text, chef.language.code);
  }
  if (emergency) {
    return phoneEmergency(
      emergency.text,
      destination.emergencyNumber,
      emergency.language.code
    );
  }
  return phoneChef(backs.chef, "en");
};

const facesFor = (destination, backs) => {
  const chef = destination.chefCard.front;
  const emergency = destination.emergencyCard.front;
  const number = destination.emergencyNumber;
  const faces = [
    { name: "chef-back", html: chefFace(backs.chef, "en"), selector: CARD },
    {
      name: "emergency-back",
      html: emergencyFace(backs.emergency, number, "en"),
      selector: CARD,
    },
    { name: "phone", html: phoneFor(destination, backs), selector: ".phone" },
  ];
  if (chef) {
    faces.push({
      name: "chef-front",
      html: chefFace(chef.text, chef.language.code),
      selector: CARD,
    });
  }
  if (emergency) {
    faces.push({
      name: "emergency-front",
      html: emergencyFace(emergency.text, number, emergency.language.code),
      selector: CARD,
    });
  }
  return faces.map((face) => ({
    file: `card-${destination.slug}-${face.name}.webp`,
    html: page(css + alone, face.html),
    selector: face.selector,
  }));
};

const { cardBacks, destinations, pictureFingerprint } = await loadContent();
const wanted = destinations.flatMap((destination) =>
  facesFor(destination, cardBacks(destination))
);
const shots = await shoot(wanted);
await Promise.all(
  shots.map((png, index) =>
    sharp(png)
      .webp({ alphaQuality: 100, effort: 6, quality: 90 })
      .toFile(join(IMAGES, wanted.at(index).file))
  )
);

const fingerprints = Object.fromEntries(
  destinations
    .map((destination) => [destination.slug, pictureFingerprint(destination)])
    .sort(([a], [b]) => a.localeCompare(b))
);
await writeFile(FINGERPRINTS, `${JSON.stringify(fingerprints, null, 2)}\n`);

// The shop finds the pictures through a hand-written list. Say so if a
// picture drawn here is missing from it, or it would never be shown.
const map = await readFile(PICTURE_MAP, "utf8");
const unlisted = wanted.filter(({ file }) => !map.includes(file));
if (unlisted.length > 0) {
  throw new Error(
    `Drawn but not listed in src/components/shop/card-pictures.ts: ${unlisted
      .map(({ file }) => file)
      .join(", ")}`
  );
}
process.stdout.write(
  `Cards: ${wanted.length} pictures in src/images for ${destinations.length} destinations\n`
);
