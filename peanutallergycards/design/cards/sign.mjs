/**
 * The no-peanut sign.
 *
 * Two versions:
 *
 * - The owner's chosen picture, if the file is at
 *   assets/sign-from-owner.jpg. It is kept out of git (this repo is public)
 *   until we know we may use it; see README.md.
 * - Otherwise a sign drawn here to match the one on the owner's laminated
 *   card: a soft golden peanut at a slight tilt in a red ring. Ours, so it
 *   can be printed and sold.
 *
 * `--drawn-sign` on the command line forces the drawn one.
 */
import { dataUri, hasAsset } from "./lib.mjs";

const OWNER_FILE = "sign-from-owner.jpg";

export const usesOwnerSign =
  hasAsset(OWNER_FILE) && !process.argv.includes("--drawn-sign");

const ridge = (path) => `<path d="${path}"/>`;

let drawn = 0;

/** Each sign gets its own ids, so many can sit on one page. */
const peanut = (id) => `
  <g transform="rotate(-27 50 50)">
    <defs>
      <path id="shell${id}" d="M12.5 50 C12.5 41 21 35.2 32 35.2 C40.5 35.2 44.8 40.4 50 40.4 C55.2 40.4 59.5 34.2 68.5 34.2 C80 34.2 88.5 41.2 88.5 50 C88.5 58.8 80 65.8 68.5 65.8 C59.5 65.8 55.2 59.6 50 59.6 C44.8 59.6 40.5 64.8 32 64.8 C21 64.8 12.5 59 12.5 50 Z"/>
      <clipPath id="inshell${id}"><use href="#shell${id}"/></clipPath>
      <linearGradient id="gold${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffec96"/>
        <stop offset=".5" stop-color="#ffd972"/>
        <stop offset="1" stop-color="#fbb956"/>
      </linearGradient>
      <filter id="soft${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>
      <filter id="softer${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
      <filter id="hair${id}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".28"/></filter>
    </defs>
    <use href="#shell${id}" fill="url(#gold${id})"/>
    <g clip-path="url(#inshell${id})">
      <path d="M6 57 C22 70 40 58.5 50 60 C60 61.5 78 72 94 55 L94 80 L6 80 Z" fill="#f59f40" opacity=".85" filter="url(#soft${id})"/>
      <path d="M6 62 C24 71 40 62 50 63.5 C60 65 78 73 94 60 L94 80 L6 80 Z" fill="#ec8a33" opacity=".55" filter="url(#soft${id})"/>
      <ellipse cx="50" cy="50" rx="3.2" ry="11" fill="#f2a044" opacity=".45" filter="url(#soft${id})"/>
      <ellipse cx="30" cy="41.5" rx="12" ry="4.4" fill="#fffbdc" opacity=".85" filter="url(#softer${id})"/>
      <ellipse cx="68" cy="41" rx="13" ry="4.8" fill="#fffbdc" opacity=".85" filter="url(#softer${id})"/>
      <g fill="none" stroke="#e79a3a" stroke-width=".95" stroke-linecap="round" stroke-dasharray="2.6 1.7" opacity=".62" filter="url(#hair${id})">
        ${ridge("M17.5 46 C23 39.5 39 38.8 45.5 44.5")}
        ${ridge("M15.8 50.6 C23 45 40 44.6 47 49.6")}
        ${ridge("M17 55.4 C24 51 40 50.8 46.6 54.6")}
        ${ridge("M21 59.6 C27 56.8 38 56.8 44 59.2")}
        ${ridge("M54.5 44 C61 37.8 78 37.6 84 44.6")}
        ${ridge("M53 49.6 C60 43.8 79 43.6 85.6 50")}
        ${ridge("M53.4 54.8 C60 50.2 78 50.2 84.6 55")}
        ${ridge("M56.5 59.6 C63 56.4 75 56.4 81 59.8")}
      </g>
    </g>
  </g>`;

const drawnSign = (red) => {
  drawn += 1;
  return `<svg viewBox="0 0 100 100" class="sign" role="img" xmlns="http://www.w3.org/2000/svg"><title>No peanuts</title>
  <circle cx="50" cy="50" r="50" fill="#fff"/>
  ${peanut(drawn)}
  <line x1="19.5" y1="19.5" x2="80.5" y2="80.5" stroke="${red}" stroke-width="7.2"/>
  <circle cx="50" cy="50" r="45.6" fill="none" stroke="${red}" stroke-width="8.8"/>
</svg>`;
};

/**
 * The owner's picture is 588 x 321 with the sign's ring in a 287 px square
 * starting at (150, 15). These numbers show just that square, a hair inside
 * its edge so no pale fringe is left.
 */
const ownerSign = () =>
  `<span class="sign" role="img" aria-label="No peanuts" style="background:url(${dataUri(OWNER_FILE)}) 49.84% 44.42% / 206.17% 112.55% no-repeat"></span>`;

/** The sign as HTML with class "sign"; size and place it with CSS. */
export const sign = (red) => (usesOwnerSign ? ownerSign() : drawnSign(red));
