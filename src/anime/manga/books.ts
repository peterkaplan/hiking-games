import { FIGURE_SHEET } from "./figure-sheet";
import { LOOK_BOTH_WAYS } from "./oneshot/look-both-ways";
import { SET_SHEET } from "./set-sheet";
import { TRUCK_PAGES } from "./truck-pages";

/** Page scripts by name, for `node scripts/manga-pages.cjs <name>`. The format is in PAGES.md. */
export const BOOKS: Record<string, string> = {
  "truck-test": TRUCK_PAGES,
  "figure-sheet": FIGURE_SHEET,
  "look-both-ways": LOOK_BOTH_WAYS,
  "set-sheet": SET_SHEET,
};
