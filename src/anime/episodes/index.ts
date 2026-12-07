import { EP01 } from "./ep01";
import { EP01_SHORT } from "./ep01-short";
import { VILLAINESS_EP01 } from "./villainess-ep01";

/**
 * Every script the tools can work on, by the name given in `EPISODE=name`
 * (`EPISODE=ep01-short npm run render`). Without a name the tools use ep01.
 */
export const EPISODES: Record<string, string> = {
  ep01: EP01,
  "ep01-short": EP01_SHORT,
  "villainess-ep01": VILLAINESS_EP01,
};
