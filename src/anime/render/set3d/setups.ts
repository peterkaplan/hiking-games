import type { Setup } from "./shot";
import { HALL } from "./throne";

/**
 * The set-ups of the throne room, each taking its acting, lines and timing
 * from one of the episode's shots:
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
 *   wide-hall      shot 30, the court's gasp: the establishing shot, from just
 *                  inside the doors down the whole hall to the throne.
 *
 * The set is no longer smeared whole (`setBlur` 0): it is defocused by each
 * pixel's distance from the figure in focus (DEFOCUS: blur in frame pixels of
 * what is very far behind; a medium shot's hall ends up 2–3 px soft, softer
 * only in the over-the-shoulder, whose lens is longer).
 */

const KAITO: [number, number, number] = [1.8, 0, 13.0];
const KING: [number, number, number] = [0, HALL.dais, 21.9];
/**
 * Takeru 2.6 m from Kaito as before, swung a little toward the hall's middle, so that looking over his shoulder at
 * Kaito the lens sees, behind Kaito, the curtained bay of the third window rather than the pillar beside it.
 */
const TAK: [number, number, number] = [-0.2, 0, 14.66];

/** Kaito turned toward the king on his dais. */
const kaitoToKing = Math.atan2(KING[0] - KAITO[0], KING[2] - KAITO[2]);
/**
 * The lens 0.72 rad round from where Kaito faces, toward his right: he is turned a little more than the episode's
 * 0.6 to screen right, so that what stands behind him is the curtained bay of the third window (its left curtain
 * and the window over his shoulder), not the bare pilaster between two bays.
 */
const eyeLens = (): [number, number, number] => {
  const a = kaitoToKing - 0.72;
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
    setBlur: 0,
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
    setBlur: 0,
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
    setBlur: 0,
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
    setBlur: 0,
  },
  {
    name: "wide-hall",
    shot: 30,
    at: 0.1,
    lens: {
      from: [0.6, 1.75, 1.3],
      to: [0, 2.6, 20],
      fov: 58,
      frameAt: [540, 1020],
    },
    cast: [
      { id: "kng", at: KING, face: Math.PI },
      { id: "nob", at: [-1.9, 0, 15.6], face: 2.2 },
      { id: "lady", at: [2.0, 0, 16.3], face: -2.3 },
    ],
    setBlur: 0,
  },
];

/** How soft the far hall is in each set-up: frame pixels of blur at a great distance behind the focus. */
export const DEFOCUS: Record<string, number> = {
  "eye-ms-kaito": 2.6,
  "low-king": 2,
  "high-kaito": 1.6,
  "ots-two-shot": 3.2,
  "wide-hall": 0,
};

/** The distance from the lens to the figure in focus (the first not seen past in the foreground), metres. */
export const focusOf = (s: Setup) => {
  const m = s.cast.find((c) => !c.fg) ?? s.cast[0];
  if (!m) {
    return 5;
  }
  const [x, y, z] = s.lens.from;
  return Math.hypot(m.at[0] - x, m.at[1] + 1.0 - y, m.at[2] - z);
};
