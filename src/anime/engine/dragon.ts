import type { Shot } from "./types";
import { clamp, lerp, smooth } from "./util";

/**
 * THE DRAGON'S ACTING. The dragon is not one of the cast: it is written in a shot's effects and stands behind
 * whoever is in the shot, as far behind them as its framing needs. What it does at each instant is worked out here
 * from those words alone; render/dragon.ts draws it.
 *
 *   dragon                the dragon, standing; how big is its framing's (below), or the shot's own by default
 *   dragon-whole          all of it, standing on the ground well behind the cast
 *   dragon-loom           its head and neck come down over the cast from the right, its body behind them
 *   dragon-face           its head alone, filling the frame
 *   dragon-below          its head and neck come up from the bottom of the frame, jaws wide, at someone in the air over it
 *   dragon-lands@t        it comes down out of the sky on spread wings and lands at t
 *   dragon-roar@t         it throws its head up and roars from t on
 *   dragon-flinch@t       its head jerks back at t (something struck it)
 *   dragon-tail@t         its tail comes round across the whole frame at t
 *   dragon-fire@t         it rears back, and breathes fire from t on (at the lead, or the ground at the left)
 *   fire-cut@t            the fire is cut in two at the lead from t on, and goes by either side
 *   dragon-jaws@t         its head comes down and its jaws open, the fire rising in its throat, from t on
 *   dragon-falls@t        it goes down from t on, and lies
 *   dragon-down           it lies dead
 *   dragon-meek           it stands with its head low and one torn wing held out, sorry for itself
 *   sky-cut@t             one cut across the whole sky at t: the dragon comes apart along it
 *   nodragon              the `dragon-road` set with no dragon (it is drawn there only when one of these is written)
 */

export type DragonMode = "whole" | "loom" | "face" | "below";

export type DragonPose = {
  mode: DragonMode;
  /** how high its feet are off the ground, metres */
  lift: number;
  /** 0 standing to 1 down on its belly */
  crouch: number;
  /** where its head joins its neck, from its shoulder: metres toward its front, and up */
  neckX: number;
  neckY: number;
  /** its snout raised (radians; below zero, lowered) */
  head: number;
  /** its jaws, 0 shut to 1 wide */
  jaw: number;
  /** its wings, 0 folded to 1 spread over it */
  wing: number;
  /** a beat of its wings, -1 down to 1 up */
  flap: number;
  /** the fire in its throat, 0 to 1 */
  glow: number;
  eye: "slit" | "wide" | "shut" | "dead" | "meek";
  /** how hard it shakes, metres */
  shake: number;
  /** seconds since each began, or null */
  roar: number | null;
  fire: number | null;
  fireCut: number | null;
  whip: number | null;
  dust: number | null;
  cut: number | null;
  meek: boolean;
};

type Stance = Pick<DragonPose, "crouch" | "neckX" | "neckY" | "head" | "jaw" | "wing">;

const STAND: Stance = { crouch: 0, neckX: 2.3, neckY: 3.3, head: 0.02, jaw: 0, wing: 0.16 };
const LOOM: Stance = { crouch: 0.1, neckX: 4.0, neckY: 0.9, head: -0.22, jaw: 0.1, wing: 0.3 };
const DOWN: Stance = { crouch: 1, neckX: 3.5, neckY: -2.05, head: -0.04, jaw: 0.3, wing: 0.04 };
/** Standing over the cast: its neck up, its head over its chest, looking down at them. */
const TALL: Stance = { crouch: 0, neckX: 1.2, neckY: 4.2, head: -0.34, jaw: 0, wing: 0.24 };
/** Seen from over it: its neck straight up, its snout thrown up at whoever is in the air, its jaws wide. */
const BELOW: Stance = { crouch: 0, neckX: 1.5, neckY: 4.4, head: 0.95, jaw: 0.95, wing: 0.9 };
const MEEK: Stance = { crouch: 0.25, neckX: 3.6, neckY: 0.3, head: -0.38, jaw: 0, wing: 0.5 };

const toward = (a: Stance, b: Partial<Stance>, k: number): Stance => ({
  crouch: lerp(a.crouch, b.crouch ?? a.crouch, k),
  neckX: lerp(a.neckX, b.neckX ?? a.neckX, k),
  neckY: lerp(a.neckY, b.neckY ?? a.neckY, k),
  head: lerp(a.head, b.head ?? a.head, k),
  jaw: lerp(a.jaw, b.jaw ?? a.jaw, k),
  wing: lerp(a.wing, b.wing ?? a.wing, k),
});

const NAMES = ["dragon", "dragon-whole", "dragon-loom", "dragon-face", "dragon-below", "dragon-lands", "dragon-roar", "dragon-flinch", "dragon-tail", "dragon-fire", "dragon-jaws", "dragon-falls", "dragon-down", "dragon-meek"];

/** Is the dragon in this shot? */
export const hasDragon = (shot: Shot) => !shot.fx.includes("nodragon") && NAMES.some((n) => shot.fx.includes(n));

const modeOf = (shot: Shot): DragonMode => {
  if (shot.fx.includes("dragon-whole")) {
    return "whole";
  }
  if (shot.fx.includes("dragon-loom")) {
    return "loom";
  }
  if (shot.fx.includes("dragon-face")) {
    return "face";
  }
  if (shot.fx.includes("dragon-below")) {
    return "below";
  }
  const alone = shot.subjects.length === 0;
  if (shot.framing === "CU" || shot.framing === "ECU") {
    return alone ? "face" : "loom";
  }
  if (shot.framing === "MS") {
    return "loom";
  }
  return "whole";
};

/** What the dragon is doing `localT` seconds into a shot (`time` is the episode's clock, for what never stops moving), or null. */
export const dragonAt = (shot: Shot, localT: number, time: number): DragonPose | null => {
  if (!hasDragon(shot)) {
    return null;
  }
  const has = (n: string) => shot.fx.includes(n);
  const age = (n: string, untimed = 0.3) => (has(n) ? localT - (shot.fxAt?.[n] ?? untimed) : null);
  const mode = modeOf(shot);
  const meek = has("dragon-meek");
  const cast = shot.subjects.some((x) => x.id !== "crowd");
  let st: Stance = meek ? MEEK : has("dragon-down") ? DOWN : mode === "whole" ? (cast ? TALL : STAND) : mode === "below" ? BELOW : LOOM;
  // it breathes: the neck rides up and down a little, never still
  const breath = Math.sin(time * 1.7);
  let lift = 0;
  let flap = 0;
  let glow = 0;
  let shake = 0;
  let eye: DragonPose["eye"] = meek ? "meek" : has("dragon-down") ? "dead" : mode === "below" ? "wide" : "slit";
  let dust: number | null = null;
  let roar: number | null = null;
  let fire: number | null = null;

  const lands = age("dragon-lands", 0.6);
  if (lands !== null) {
    if (lands < 0) {
      lift = 17 * clamp(-lands / 0.6) ** 1.5;
      st = toward(st, { wing: 1, neckX: 2.8, neckY: 2.4, head: -0.3 }, 1);
      flap = Math.sin(time * 15);
    } else {
      st = toward(st, { wing: 1, neckX: 2.8, neckY: 2.4, head: -0.3 }, 1 - smooth(lands / 0.8));
      st.crouch = Math.max(st.crouch, 0.8 * Math.exp(-lands * 4.5));
      dust = lands;
      shake = Math.max(shake, 0.12 * Math.exp(-lands * 6));
    }
  }
  const roars = age("dragon-roar");
  if (roars !== null) {
    if (roars < 0) {
      st = toward(st, { neckX: 2.9, neckY: 2.2, head: -0.35 }, smooth((roars + 0.3) / 0.3));
    } else {
      const k = smooth(roars / 0.16);
      st = toward(toward(st, { neckX: 2.9, neckY: 2.2, head: -0.35 }, 1 - k), { neckX: 1.9, neckY: 4.0, head: 0.42, jaw: 1, wing: 0.9 }, k);
      shake = Math.max(shake, 0.06 * k);
      roar = roars;
      eye = "wide";
    }
  }
  const flinch = age("dragon-flinch");
  if (flinch !== null && flinch >= 0) {
    const k = Math.exp(-flinch * 3.2) * smooth(flinch / 0.06);
    st = toward(st, { neckX: 0.9, neckY: 3.7, head: 0.55, jaw: 0.35 }, k);
    if (k > 0.4) {
      eye = "shut";
    }
    shake = Math.max(shake, 0.08 * k);
  }
  const fires = age("dragon-fire");
  if (fires !== null) {
    if (fires < 0) {
      const k = smooth((fires + 0.4) / 0.4);
      st = toward(st, { neckX: 0.8, neckY: 3.9, head: 0.4, jaw: 0, wing: 0.7 }, k);
      glow = k;
    } else {
      const k = smooth(fires / 0.12);
      st = toward(toward(st, { neckX: 0.8, neckY: 3.9, head: 0.4, jaw: 0, wing: 0.7 }, 1 - k), mode === "whole" ? { neckX: 3.3, neckY: 2.5, head: -0.34, jaw: 0.9, wing: 0.75 } : { neckX: 3.9, neckY: 1.3, head: -0.3, jaw: 0.95, wing: 0.6 }, k);
      glow = 1;
      fire = fires;
      shake = Math.max(shake, 0.035);
      eye = "wide";
    }
  }
  const jaws = age("dragon-jaws");
  if (jaws !== null && jaws >= 0) {
    const k = smooth(jaws / 0.7);
    st = toward(st, { neckX: 4.2, neckY: 0.7, head: -0.16, jaw: 0.95 }, k);
    glow = Math.max(glow, k);
    shake = Math.max(shake, 0.02 * k);
  }
  const falls = age("dragon-falls");
  if (falls !== null && falls >= 0) {
    const k = clamp(falls / 0.6) ** 2.2;
    st = toward(st, DOWN, k);
    eye = "dead";
    if (falls >= 0.6) {
      dust = falls - 0.6;
      shake = Math.max(shake, 0.14 * Math.exp(-(falls - 0.6) * 5));
    }
  }
  const whip = age("dragon-tail");
  const cut = age("sky-cut");
  const fireCut = age("fire-cut");
  return {
    mode,
    lift,
    crouch: st.crouch,
    neckX: st.neckX,
    neckY: st.neckY + (eye === "dead" ? 0 : breath * 0.06),
    head: st.head + (eye === "dead" ? 0 : Math.sin(time * 1.1 + 1) * 0.015),
    jaw: st.jaw,
    wing: st.wing,
    flap,
    glow,
    eye,
    shake,
    roar,
    fire,
    fireCut: fire !== null && fireCut !== null && fireCut >= 0 ? fireCut : null,
    whip: whip !== null && whip >= -0.05 && whip < 0.6 ? whip : null,
    dust,
    cut: cut !== null && cut >= 0 ? cut : null,
    meek,
  };
};
