import { HALL } from "./throne";
import type { Setup } from "./shot";

/**
 * The four set-ups of the spike, all in the throne room, each taking its
 * acting, lines and timing from one of the episode's shots:
 *
 *   eye-ms-kaito   shot 28 as the episode has it (an eye-level MS of Kaito,
 *                  turned 0.6 to screen right), but now a true reverse angle:
 *                  he faces the throne, so behind him is the hall and its doors.
 *   low-king       shot 36, "Throw him out.": the lens down at the foot of the
 *                  dais looking up at the king, the throne and the vault over him.
 *   high-kaito     shot 35, the dread: the lens high, looking down on Kaito small
 *                  on the floor, the carpet and the sun on the flags round him.
 *   ots-two-shot   shot 27, "Your turn, old man.": over Takeru's shoulder (his back
 *                  in the foreground, out of focus) onto Kaito.
 */

const KAITO: [number, number, number] = [1.8, 0, 13.0];
const KING: [number, number, number] = [0, HALL.dais, 21.9];
const TAK: [number, number, number] = [0.4, 0, 15.2];

/** Kaito turned toward the king on his dais. */
const kaitoToKing = Math.atan2(KING[0] - KAITO[0], KING[2] - KAITO[2]);
/** The lens 0.61 rad round from where Kaito faces, toward his right: he is turned 0.6 to screen right, as the episode has him. */
const eyeLens = (): [number, number, number] => {
  const a = kaitoToKing - 0.61;
  return [KAITO[0] + 2.5 * Math.sin(a), 1.45, KAITO[2] + 2.5 * Math.cos(a)];
};

/** Kaito turned toward Takeru. */
const kaitoToTak = Math.atan2(TAK[0] - KAITO[0], TAK[2] - KAITO[2]);
const takToKaito = Math.atan2(KAITO[0] - TAK[0], KAITO[2] - TAK[2]);

/** Behind Takeru's left shoulder: back along his line of sight, a little to his left, at his eye. */
const behindTak = (): [number, number, number] => {
  const fx = Math.sin(takToKaito);
  const fz = Math.cos(takToKaito);
  // his right is (-fz, 0, fx); his left the other way
  return [TAK[0] - fx * 1.7 + fz * 0.32, 1.58, TAK[2] - fz * 1.7 - fx * 0.32];
};

export const SETUPS: Setup[] = [
  {
    name: "eye-ms-kaito",
    shot: 28,
    at: 0.7,
    lens: {
      from: eyeLens(),
      to: [KAITO[0], 1.54, KAITO[2]],
      fov: 34,
      level: true,
      frameAt: [416, 710],
    },
    cast: [{ id: "kai", at: KAITO, face: kaitoToKing }],
    setBlur: 1.6,
  },
  {
    name: "low-king",
    shot: 36,
    at: 0.9,
    lens: {
      from: [-2.1, 0.35, 19.3],
      to: [KING[0], KING[1] + 1.7, KING[2]],
      fov: 40,
      frameAt: [560, 980],
    },
    cast: [{ id: "kng", at: KING, face: Math.PI }],
    setBlur: 0.8,
  },
  {
    name: "high-kaito",
    shot: 35,
    at: 0.4,
    lens: {
      from: [KAITO[0] - 1.2, 3.8, KAITO[2] + 3.3],
      to: [KAITO[0], 0.9, KAITO[2]],
      fov: 38,
      frameAt: [540, 1080],
    },
    cast: [{ id: "kai", at: KAITO, face: kaitoToKing }],
    setBlur: 0.6,
  },
  {
    name: "ots-two-shot",
    shot: 27,
    at: 1.0,
    lens: {
      from: behindTak(),
      to: [KAITO[0], 1.5, KAITO[2]],
      fov: 30,
      level: true,
      frameAt: [380, 800],
    },
    cast: [
      { id: "kai", at: KAITO, face: kaitoToTak },
      { id: "tak", at: TAK, face: takToKaito, fg: true, blur: 9 },
    ],
    setBlur: 2.2,
  },
];
