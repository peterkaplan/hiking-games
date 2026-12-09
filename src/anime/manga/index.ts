import { AUTOCORRECT_CH1, AUTOCORRECT_CH2, AUTOCORRECT_CH3 } from "./autocorrect";
import { TRUCK_CH1, TRUCK_CH2, TRUCK_CH3 } from "./truck";

/** Manga series, each a list of chapter scripts read as one panel per shot (scripts/manga.cjs). */
export const MANGA: Record<string, string[]> = {
  autocorrect: [AUTOCORRECT_CH1, AUTOCORRECT_CH2, AUTOCORRECT_CH3],
  truck: [TRUCK_CH1, TRUCK_CH2, TRUCK_CH3],
};
