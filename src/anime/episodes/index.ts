import { BELL_EP01 } from "./bell-ep01";
import { BELL_EP01_SHORT } from "./bell-ep01-short";
import { BELL_EP02 } from "./bell-ep02";
import { BELL_EP03 } from "./bell-ep03";
import { BELL_EP03_NEXT } from "./bell-ep03-next";
import { EP01 } from "./ep01";
import { EP01_SHORT } from "./ep01-short";
import { FX_TEST } from "./fx-test";
import { REPAIR_EP01 } from "./repair-ep01";
import { REPAIR_EP02 } from "./repair-ep02";
import { REPAIR_EP02_SHORT } from "./repair-ep02-short";
import { REPAIR_EP02_TOWN } from "./repair-ep02-town";
import { REPAIR_EP03_TOWN } from "./repair-ep03-town";
import { REPAIR_EP04_TOWN } from "./repair-ep04-town";
import { VILLAINESS_EP01 } from "./villainess-ep01";

import { T1_MAIDEN } from "./t1-maiden";
import { T2_CLEANER } from "./t2-cleaner";
import { T3_DIVORCE } from "./t3-divorce";
import { T4_REBORN } from "./t4-reborn";
import { T5_DEMON } from "./t5-demon";
import { T6_JANITOR } from "./t6-janitor";
import { T7_FUNERAL } from "./t7-funeral";
import { T8_TIMER } from "./t8-timer";

/**
 * Every script the tools can work on, by the name given in `EPISODE=name`
 * (`EPISODE=ep01-short npm run render`). Without a name the tools use ep01.
 */
export const EPISODES: Record<string, string> = {
  ep01: EP01,
  "ep01-short": EP01_SHORT,
  "villainess-ep01": VILLAINESS_EP01,
  "t1-maiden": T1_MAIDEN,
  "t2-cleaner": T2_CLEANER,
  "t3-divorce": T3_DIVORCE,
  "t4-reborn": T4_REBORN,
  "t5-demon": T5_DEMON,
  "t6-janitor": T6_JANITOR,
  "t7-funeral": T7_FUNERAL,
  "t8-timer": T8_TIMER,
  "bell-ep01": BELL_EP01,
  "bell-ep01-short": BELL_EP01_SHORT,
  "bell-ep02": BELL_EP02,
  "bell-ep03": BELL_EP03,
  "bell-ep03-next": BELL_EP03_NEXT,
  "fx-test": FX_TEST,
  "repair-ep01": REPAIR_EP01,
  "repair-ep02": REPAIR_EP02,
  "repair-ep02-short": REPAIR_EP02_SHORT,
  "repair-ep02-town": REPAIR_EP02_TOWN,
  "repair-ep03-town": REPAIR_EP03_TOWN,
  "repair-ep04-town": REPAIR_EP04_TOWN,
};
