import { CH02_PROPS } from "./ch02-props";
import { FANTASY_SETS } from "./fantasy-sets";
import { FANTASY_SHEET } from "./fantasy-sheet";
import { FIGURE_SHEET } from "./figure-sheet";
import { HANDS_SHEET } from "./hands-sheet";
import { REPAIR_CH01 } from "./harem/ch01";
import { REPAIR_CH02 } from "./harem/ch02";
import { LOOK_BOTH_WAYS } from "./oneshot/look-both-ways";
import { LOOK_BOTH_WAYS_SHORT } from "./oneshot/look-both-ways-short";
import { OBJECT_SHEET } from "./object-sheet";
import { SET_SHEET } from "./set-sheet";
import { SWORD_SHEET } from "./sword-sheet";
import { TRUCK_PAGES } from "./truck-pages";

/** Page scripts by name, for `node scripts/manga-pages.cjs <name>`. The format is in PAGES.md. */
export const BOOKS: Record<string, string> = {
  "truck-test": TRUCK_PAGES,
  "figure-sheet": FIGURE_SHEET,
  "fantasy-sheet": FANTASY_SHEET,
  "hands-sheet": HANDS_SHEET,
  "look-both-ways": LOOK_BOTH_WAYS,
  "look-both-ways-short": LOOK_BOTH_WAYS_SHORT,
  "set-sheet": SET_SHEET,
  "object-sheet": OBJECT_SHEET,
  "fantasy-sets": FANTASY_SETS,
  "repair-ch01": REPAIR_CH01,
  "repair-ch02": REPAIR_CH02,
  "sword-sheet": SWORD_SHEET,
  "ch02-props": CH02_PROPS,
};
