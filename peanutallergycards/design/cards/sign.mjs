/**
 * The no-peanut sign: the owner's own picture (assets/no-peanut-sign.jpg).
 * They confirmed on 2026-11-30 that it is theirs to use.
 *
 * The file is 588 x 321 with the sign's ring in a 287 px square starting at
 * (150, 15). The numbers below show just that square, a hair inside its
 * edge so no pale fringe is left. A larger copy would print sharper: if one
 * turns up, swap the file and work the numbers out again.
 */
import { dataUri } from "./lib.mjs";

const picture = dataUri("no-peanut-sign.jpg");

/** The sign as HTML with class "sign"; size and place it with CSS. */
export const sign = () =>
  `<span class="sign" role="img" aria-label="No peanuts" style="background:url(${picture}) 49.84% 44.42% / 206.17% 112.55% no-repeat"></span>`;
