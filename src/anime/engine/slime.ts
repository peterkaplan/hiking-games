import { blowTimes, turnTime } from "./acting";
import type { Shot, Subject } from "./types";
import { clamp, smooth } from "./util";
import { MOVES_ON_TURN, propOfMove } from "./vocab";

/**
 * THE SLIME'S ACTING. A slime (the look `slime`) has no rig: it is a blob of gel that sits on the floor, and what it
 * does in a shot is worked out here from its moves alone, as a pure function of the time into the shot: how far it
 * has gone toward whoever it plays to (a `tackle` into their chest, a `perch` on their head), how high over the
 * straight line there, how it is squashed and stretched, and what it has swallowed (any thing it `takes-` or holds
 * is inside it). render/slime.ts draws it; render/final.ts says where its spot and its target are in the frame.
 */

/** A thing inside the slime: how far in it has come (0 in the hand it was taken from, 1 inside), and how far dissolved. */
export type Swallowed = { kind: string; come: number; gone: number; taken: boolean; at: number };

export type SlimeAct = {
  /** 0 on its own spot, 1 on the one it plays to */
  to: number;
  /** where on them: the chest (a tackle) or the head (a perch) */
  target: "chest" | "head";
  /** how high over the straight line from its spot to the target, in its own heights at rest */
  arc: number;
  /** squash and stretch about its base: how wide and how tall (1 and 1 at rest; the two keep its volume) */
  sx: number;
  sy: number;
  /** tipped the way it goes (radians, toward the one it plays to) */
  lean: number;
  /** the nub on its crown lagging behind the body: -1 to 1, toward the one it plays to */
  wobble: number;
  /** 0 on the floor to 1 well off it: its shadow shrinks under it */
  air: number;
  /** seconds since a tackle landed, while its burst of stars shows; null otherwise */
  hit: number | null;
  /** shoved off its spot by a blow: how far, in its own half widths, away from the one it plays to */
  push: number;
  /** sat on the head of the one it plays to */
  perched: boolean;
  /** 0 to 1: the mouth open to swallow */
  gulp: number;
  inside: Swallowed[];
};

/** A slime's size at rest, in the head radii of a figure standing beside it (a head radius is 0.1 m). */
export const SLIME = { half: 3.5, tall: 5.0 };

const REST: SlimeAct = { to: 0, target: "chest", arc: 0, sx: 1, sy: 1, lean: 0, wobble: 0, air: 0, hit: null, push: 0, perched: false, gulp: 0, inside: [] };

/** A stretch by `k` taller that keeps the volume: so much narrower. */
const stretch = (k: number): [number, number] => [1 / Math.sqrt(Math.max(0.2, k)), k];

/** The wobble a landing leaves: a stretch that rings down, `s` seconds after it. */
const ring = (s: number, deep = 0.2, rate = 24, damp = 7) => (s < 0 ? 0 : deep * Math.exp(-damp * s) * Math.sin(rate * s));

/** How long it gathers itself before a leap, how long a landing flattens it. */
const GATHER = 0.14;
const LAND = 0.09;

/** The gather before a leap, 0 to 1 over GATHER and held to the launch: flattened, wide. */
const gatherAt = (s: number) => (s < 0 || s >= GATHER ? 0 : Math.sin((Math.PI * 0.5 * s) / GATHER) ** 0.7);

/** A landing `s` seconds ago: flattened hard for LAND, then ringing. Returns the height factor. */
const landedAt = (s: number, deep = 0.36) => {
  if (s < 0) {
    return 1;
  }
  if (s < LAND) {
    return 1 - deep * Math.sin((Math.PI * 0.5 * (s + LAND * 0.35)) / (LAND * 1.35));
  }
  return 1 - ring(s - LAND, deep * 0.6);
};

const HOP_AIR = 0.32;
const HOP_HIGH = 0.85;

/** A bounce on the spot from `s` seconds ago. */
const hop = (a: SlimeAct, s: number) => {
  if (s < 0) {
    return;
  }
  if (s < GATHER) {
    const k = gatherAt(s);
    [a.sx, a.sy] = stretch(1 - 0.3 * k);
    return;
  }
  const p = (s - GATHER) / HOP_AIR;
  if (p < 1) {
    a.arc += HOP_HIGH * 4 * p * (1 - p);
    a.air = Math.max(a.air, Math.sin(Math.PI * p));
    // long as it leaves and as it comes down, round at the top
    [a.sx, a.sy] = stretch(1 + 0.26 * Math.abs(Math.cos(Math.PI * p)) ** 1.5);
    a.wobble -= 0.5 * Math.cos(Math.PI * p);
    return;
  }
  const after = s - GATHER - HOP_AIR;
  [a.sx, a.sy] = stretch(landedAt(after));
  a.wobble += ring(after, 0.8, 20, 5);
};

/** A fist sinks into its flank for this long before the gel springs back. */
const DENT = 0.1;

/**
 * Punched in the flank `s` seconds ago by the one it plays to: the gel gives under the fist (narrow, tall, shoved and
 * tipped away), holds for a moment, then springs back past its shape and rings down.
 */
const punched = (a: SlimeAct, s: number) => {
  if (s < 0) {
    return;
  }
  if (s < HIT_SHOWS) {
    a.hit = s;
  }
  if (s < DENT) {
    const k = Math.sin((Math.PI * 0.5 * Math.min(1, s / 0.045)));
    a.sx = 1 - 0.15 * k;
    a.sy = 1 + 0.22 * k;
    a.push = 0.23 * k;
    a.lean -= 0.3 * k;
    a.wobble -= k;
    return;
  }
  const after = s - DENT;
  const swing = Math.exp(-5.5 * after) * Math.cos(21 * after);
  a.sx = 1 - 0.15 * swing;
  a.sy = 1 + 0.22 * swing;
  a.push = 0.23 * swing;
  a.lean -= 0.3 * swing;
  a.wobble -= swing;
};

/** Smashed on the crown `s` seconds ago: flattened to the floor, wide, then up again, ringing. */
const smashed = (a: SlimeAct, s: number) => {
  if (s < 0) {
    return;
  }
  if (s < HIT_SHOWS) {
    a.hit = s;
  }
  const flat = s < DENT ? Math.sin(Math.PI * 0.5 * Math.min(1, s / 0.04)) : Math.exp(-4.5 * (s - DENT)) * Math.cos(17 * (s - DENT));
  [a.sx, a.sy] = stretch(1 - 0.58 * flat);
  a.wobble += 0.6 * flat;
};

/** A tackle: the leap out takes this long, it stays flattened on them this long, and the way back takes this long. */
const TACKLE_OUT = 0.22;
const TACKLE_ON = 0.1;
const TACKLE_BACK = 0.42;
/** How long the burst of stars at the hit shows. */
export const HIT_SHOWS = 0.34;

/** A tackle that lands `s` seconds ago (negative before it). */
const tackle = (a: SlimeAct, s: number) => {
  const from = -(GATHER + TACKLE_OUT);
  if (s < from) {
    return;
  }
  a.target = "chest";
  if (s < -TACKLE_OUT) {
    const k = gatherAt(s - from);
    [a.sx, a.sy] = stretch(1 - 0.34 * k);
    a.lean -= 0.16 * k;
    a.wobble -= 0.6 * k;
    return;
  }
  if (s < 0) {
    // out: fast from the first frame, a low arc, long along the way it goes
    const p = (s + TACKLE_OUT) / TACKLE_OUT;
    a.to = p ** 0.85;
    a.arc += 0.5 * 4 * p * (1 - p);
    a.air = 1;
    [a.sx, a.sy] = stretch(1.3);
    a.lean += 0.75;
    a.wobble -= 1;
    return;
  }
  if (s < HIT_SHOWS) {
    a.hit = s;
  }
  if (s < TACKLE_ON) {
    // flat against them
    a.to = 1;
    a.air = 1;
    [a.sy, a.sx] = stretch(1.5 - 0.25 * (s / TACKLE_ON));
    a.lean += 0.2;
    a.wobble += 1;
    return;
  }
  const p = (s - TACKLE_ON) / TACKLE_BACK;
  if (p < 1) {
    // back off them in a high slow arc, turning over once as it goes
    a.to = 1 - smooth(p) ** 0.8;
    a.arc += 1.1 * 4 * p * (1 - p);
    a.air = 1;
    [a.sx, a.sy] = stretch(1 + 0.16 * Math.abs(Math.cos(Math.PI * p)));
    a.lean -= 0.5 * Math.sin(Math.PI * p);
    a.wobble += Math.cos(Math.PI * p);
    return;
  }
  const after = s - TACKLE_ON - TACKLE_BACK;
  [a.sx, a.sy] = stretch(landedAt(after));
  a.wobble += ring(after, 0.9, 20, 5);
};

const PERCH_AIR = 0.34;

/** A leap onto their head that lands `s` seconds ago; with no time it sat there before the cut. */
const perch = (a: SlimeAct, s: number | null, clock: number) => {
  a.target = "head";
  if (s === null) {
    a.to = 1;
    a.perched = true;
    // sat there: it settles and swells slowly, like something breathing on a face
    [a.sx, a.sy] = stretch(0.9 + 0.035 * Math.sin(clock * 3.1));
    a.wobble += 0.35 * Math.sin(clock * 2.3);
    return;
  }
  const from = -(GATHER + PERCH_AIR);
  if (s < from) {
    return;
  }
  if (s < -PERCH_AIR) {
    const k = gatherAt(s - from);
    [a.sx, a.sy] = stretch(1 - 0.36 * k);
    a.wobble -= 0.6 * k;
    return;
  }
  if (s < 0) {
    const p = (s + PERCH_AIR) / PERCH_AIR;
    a.to = smooth(p) * 0.35 + p * 0.65;
    a.arc += 1.25 * 4 * p * (1 - p);
    a.air = 1;
    [a.sx, a.sy] = stretch(1 + 0.3 * Math.abs(Math.cos(Math.PI * p)) ** 1.4);
    a.lean += 0.5 * Math.cos(Math.PI * p);
    a.wobble -= Math.cos(Math.PI * p);
    return;
  }
  a.to = 1;
  a.perched = true;
  a.air = 1;
  [a.sx, a.sy] = stretch(landedAt(s, 0.42) * (0.9 + 0.035 * Math.sin(clock * 3.1) * smooth((s - 0.5) / 0.4)));
  a.wobble += ring(s, 1, 18, 4) + 0.35 * Math.sin(clock * 2.3) * smooth((s - 0.5) / 0.4);
};

/** A thing comes out of the hand into the slime over this long, is swallowed over this long, and dissolves over this long. */
export const SWALLOW = { come: 0.2, gulp: 0.3, gone: 1.1 };

/** A thing taken `s` seconds ago: the slime reaches up for it, it comes in, a gulp, a pleased wobble. */
const swallow = (a: SlimeAct, kind: string, s: number, at: number) => {
  if (s < -0.12) {
    return;
  }
  const come = clamp(s / SWALLOW.come) ** 1.6;
  const gone = clamp((s - SWALLOW.come - 0.15) / SWALLOW.gone);
  if (s >= 0 && gone < 1) {
    a.inside.push({ kind, come, gone, taken: true, at });
  }
  if (s < SWALLOW.come) {
    // up and open toward it
    const k = smooth((s + 0.12) / 0.14);
    [a.sx, a.sy] = stretch(1 + 0.2 * k);
    a.gulp = Math.max(a.gulp, k);
    a.lean += 0.14 * k;
    return;
  }
  const g = (s - SWALLOW.come) / SWALLOW.gulp;
  if (g < 1) {
    // the gulp: a long stretch up as it goes down, then flat
    const up = Math.sin(Math.PI * Math.min(1, g * 1.6));
    const down = g > 0.62 ? Math.sin((Math.PI * (g - 0.62)) / 0.38) : 0;
    [a.sx, a.sy] = stretch(1 + 0.34 * up - 0.24 * down);
    a.gulp = Math.max(a.gulp, 1 - smooth(g * 2.5));
    return;
  }
  // pleased with itself
  const after = s - SWALLOW.come - SWALLOW.gulp;
  [a.sx, a.sy] = stretch(1 + ring(after, 0.16, 15, 2.6));
  a.wobble += ring(after, 1, 15, 2.6);
};

/** When a slime's move happens: the second written, else on the shot's turn (a `perch` with no time has no moment). */
const whenOf = (shot: Shot, verb: string, at: number | undefined) => at ?? (verb === "perch" ? null : MOVES_ON_TURN.has(verb) || verb === "tackle" || verb.startsWith("takes-") ? turnTime(shot) : 0);

/** What a slime is doing `t` seconds into the shot. */
export const slimeActAt = (shot: Shot, subject: Subject, t: number): SlimeAct => {
  const a: SlimeAct = { ...REST, inside: [] };
  // at rest it breathes: a slow swell
  [a.sx, a.sy] = stretch(1 + 0.03 * Math.sin(t * 2.6 + subject.id.length));
  let acted = false;
  const fresh = () => {
    // the latest move under way takes the body over from the breathing
    if (!acted) {
      a.sx = 1;
      a.sy = 1;
      acted = true;
    }
  };
  for (const move of subject.moves ?? []) {
    const at = whenOf(shot, move.verb, move.at);
    const prop = propOfMove(move.verb);
    if (move.verb === "hop" && at !== null && t >= at) {
      fresh();
      hop(a, t - at);
    } else if (move.verb === "tackle" && at !== null && t >= at - GATHER - TACKLE_OUT) {
      fresh();
      tackle(a, t - at);
    } else if (move.verb === "perch") {
      if (at === null || t >= at - GATHER - PERCH_AIR) {
        fresh();
      }
      perch(a, at === null ? null : t - at, t);
    } else if (prop?.verb === "holds") {
      a.inside.push({ kind: prop.thing, come: 1, gone: 0, taken: false, at: 0 });
    } else if (prop?.verb === "takes" && at !== null) {
      if (t >= at - 0.12) {
        fresh();
      }
      swallow(a, prop.thing, t - at, at);
    }
  }
  // what whoever it plays to does to it: a fist in the flank, a weapon on the crown (unless it eats the weapon)
  const eats = (subject.moves ?? []).filter((m) => propOfMove(m.verb)?.verb === "takes").map((m) => whenOf(shot, m.verb, m.at));
  for (const other of shot.subjects) {
    if (other === subject) {
      continue;
    }
    for (const blow of blowTimes(shot, other)) {
      const s = t - blow.at;
      if (s < 0 || s > 1.4 || eats.some((at) => at !== null && Math.abs(at - blow.at) < 0.4)) {
        continue;
      }
      // (a move of its own under way since takes the body back)
      const since = (subject.moves ?? []).some((m) => {
        const at = whenOf(shot, m.verb, m.at);
        return at !== null && at > blow.at && t >= at - GATHER - TACKLE_OUT;
      });
      if (since) {
        continue;
      }
      a.sx = 1;
      a.sy = 1;
      if (blow.gesture === "smash") {
        smashed(a, s);
      } else {
        punched(a, s);
      }
    }
  }
  a.to = clamp(a.to);
  return a;
};

/** Whether a subject's moves take it off its own spot onto someone (and so in front of them). */
export const slimeLeaves = (subject: Subject) => (subject.moves ?? []).some((m) => m.verb === "tackle" || m.verb === "perch");

/** Whether the slime is on someone's head from the cut to the end (a `perch` with no time). */
export const perchedAll = (subject: Subject) => (subject.moves ?? []).some((m) => m.verb === "perch" && m.at === undefined);
