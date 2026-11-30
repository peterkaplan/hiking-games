import { englishChefCard, englishEmergencyCard } from "./english";
import made from "./pictures.json" with { type: "json" };
import type { Destination } from "./types";

/**
 * The shop shows each card as a picture (src/images/card-*.webp), drawn from
 * the wording here by `npm run cards`. A picture can't update itself, so
 * each destination's wording is fingerprinted when its pictures are drawn
 * and checked again at build time: a card picture that no longer matches
 * its wording stops the build.
 *
 * Bump this when the card design itself changes (design/cards), so every
 * picture is redrawn.
 */
export const PICTURE_DESIGN = 12;

const MODULUS = 4_294_967_291;
const SEED = 7;

/** A small checksum: enough to notice any change to the wording. */
const checksum = (text: string, multiplier: number): string => {
  let value = SEED;
  for (const character of text) {
    value = (value * multiplier + (character.codePointAt(0) ?? 0)) % MODULUS;
  }
  return value.toString(16);
};

const FIRST = 31;
const SECOND = 131;

/** Changes whenever anything printed on a destination's cards changes. */
export const pictureFingerprint = (destination: Destination): string => {
  const printed = JSON.stringify([
    PICTURE_DESIGN,
    destination.chefCard.front?.text ?? null,
    destination.emergencyCard.front?.text ?? null,
    englishChefCard,
    englishEmergencyCard(destination.emergencyNumber),
  ]);
  return `${checksum(printed, FIRST)}-${checksum(printed, SECOND)}`;
};

const drawn: Record<string, string | undefined> = made;

/** True when the pictures in src/images show this destination's wording. */
export const picturesMatch = (destination: Destination): boolean =>
  drawn[destination.slug] === pictureFingerprint(destination);
