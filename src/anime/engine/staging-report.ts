import { type Blocking, blockingOf, halfSeen } from "./blocking";
import { cheatsOf, type FigureIn3d, focalOf, project, shotWorldOf, stagingOn, targetsOf, type TargetName } from "./camera";
import { LOOK_TABLE } from "../render/looks";
import { H, W } from "./layout";
import { FEMALE, headOf, MALE } from "./rig";
import { shotIn3d } from "./marks";
import { landingsOf } from "./reach";
import { stageAt } from "./stage";
import type { Episode, Shot } from "./types";

/**
 * What `npm run staging-check` measures (scripts/staging-check.cjs): for each shot in a 3D set with people in it,
 * where each one stands in the world and in the frame, the clear gap between every two bodies in the frame, whether
 * they were meant to touch, how far each one jumps across a cut within the scene, and, for every gesture that puts a
 * hand on someone, how far that hand is from where it should land.
 */

type V3 = [number, number, number];

/** A body's outline in the frame as bands across it: the head, the trunk with its arms, and what hangs below the hips. */
type Band = { top: number; bottom: number; left: number; right: number };

const HAIR = 1.15;

const bandsOf = (bl: Blocking, f: FigureIn3d, cam: Parameters<typeof project>[0]): Band[] => {
  const fp = bl.fp[f.index];
  const p = bl.places[f.index];
  if (!(fp && p)) {
    return [];
  }
  const yaw = bl.yaw[f.index] ?? 0.6;
  const right = p.turn >= 0;
  const feet = f.stood.feet;
  const focal = focalOf(cam);
  const at = (h: number) => project(cam, [feet[0], feet[1] + h, feet[2]]);
  const band = (from: number, to: number, half: (k: number) => [number, number]): Band | null => {
    const a = at(to);
    const b = at(from);
    if (!(a && b)) {
      return null;
    }
    const k = focal / ((a.depth + b.depth) / 2);
    const [front, back] = half(k);
    const x = (a.x + b.x) / 2;
    return { top: a.y, bottom: b.y, left: x - (right ? back : front), right: x + (right ? front : back) };
  };
  const tall = fp.tall;
  const head = at(tall);
  const out: Band[] = [];
  if (head) {
    const u = (0.1 * focal) / head.depth;
    out.push({ top: head.y - HAIR * u, bottom: head.y + HAIR * u, left: head.x - HAIR * u, right: head.x + HAIR * u });
  }
  // the trunk from the shoulders to the hips, with the arms hanging at its sides
  const shoulders = tall - 0.17;
  const hips = Math.max(0.3, tall - 0.68);
  const trunk = band(hips, shoulders, (k) => [halfSeen(fp, yaw, "front") * k, halfSeen(fp, yaw, "back") * k]);
  const legs = band(0, hips, (k) => [halfSeen(fp, yaw, "front", "lower") * k, halfSeen(fp, yaw, "back", "lower") * k]);
  for (const b of [trunk, legs]) {
    if (b) {
      out.push(b);
    }
  }
  return out;
};

/** The clear gap between two outlines in the frame (px), over the rows both are in and the frame shows; negative where they overlap. */
const gapOf = (a: Band[], b: Band[]): number | null => {
  let gap: number | null = null;
  for (const p of a) {
    for (const q of b) {
      const top = Math.max(p.top, q.top, 0);
      const bottom = Math.min(p.bottom, q.bottom, H);
      if (bottom <= top) {
        continue;
      }
      // in the frame across as well: a band wholly off the side is not seen
      if (Math.max(p.left, q.left) > W || Math.min(p.right, q.right) < 0) {
        continue;
      }
      const g = Math.max(q.left - p.right, p.left - q.right);
      gap = gap === null ? g : Math.min(gap, g);
    }
  }
  return gap;
};

/** Gestures that put a hand on the other body, and the point on it the hand should reach. */
const HAND_ON: Record<string, TargetName> = { collar: "collar", grab: "shoulderL", push: "chest", cradle: "head", hug: "chest", cling: "chest", bar: "chest", point: "head" };
/** Of those, the ones whose hand stops short of the body on purpose. */
const SHORT_OF = new Set(["point"]);

/**
 * `cheat`: how far (m) the lens moved this figure from its blocked place for this shot only (`feet` is where it is
 * drawn), and why: the shoulder of an over-the-shoulder, or two level in a wide shot turned to stand across it.
 */
export type PersonLine = { id: string; feet: V3; head: { x: number; y: number; u: number }; depth: number; hidden: boolean; cheat: number; why: string };
export type PairLine = { a: string; b: string; gap: number | null; worst: number | null; contact: boolean; staged: string };
export type JumpLine = { id: string; screen: number; world: number; moved: boolean };
/** The moves that carry a figure across the floor: a cut into a shot that has one may find it somewhere new. */
const TRAVELS = new Set(["enter-l", "enter-r", "exit-l", "exit-r", "run", "flee", "approach", "away", "advance", "back"]);
/**
 * A hand onto someone. Old staging: the hand nearest the core's target point, and how far from it. World staging
 * (engine/reach.ts): the drawn hand's touching part (knuckles, palm, fingertip) against the mark on the other's posed
 * body, in the frame (px) and in metres at the reacher; for a point that stops short, how far off the face its finger
 * aims (degrees); `weight` how far into the gesture; over the shot, the worst and middle miss while fully in it.
 */
export type HandLine = {
  id: string;
  gesture: string;
  other: string;
  target: string;
  px: number;
  m: number;
  touches: boolean;
  side?: number;
  weight?: number;
  aimOff?: number;
  /** the reaching arm's angle at the elbow as the hand lands (degrees, 180 straight) */
  elbow?: number;
  hand?: { x: number; y: number };
  goal?: { x: number; y: number };
  held?: { samples: number; worstPx: number; medianPx: number; worstM: number };
  /** the instants (s into the shot) it is held there: staging-check draws some and measures the picture */
  heldAt?: number[];
  /** index of the one reaching and of the one reached, for the pixel test */
  index?: number;
  otherIndex?: number;
};
/**
 * One who plays to someone (the world staging): how far round from the lens the line to them is and how far the body
 * is drawn turned (its back to the lens: from behind), so how much it is cheated to the lens; and for the eyes, the
 * look the line to their head wants and the look the drawn irises give (engine/camera.ts eyeLineOf), the miss between
 * the two, at the lookdev instant and the worst over the shot (degrees).
 */
export type LookLine = {
  id: string;
  other: string;
  want: number;
  turned: number;
  away: boolean;
  cheat: number;
  eyes: { want: number; got: number; miss: number; wantDir: number; gotDir: number; worst: number } | null;
};
export type ShotLine = {
  n: number;
  location: string;
  framing: string;
  t: number;
  people: PersonLine[];
  pairs: PairLine[];
  jumps: JumpLine[];
  hands: HandLine[];
  looks: LookLine[];
  /** a shot in which someone lunges or is driven back: where each drawn head goes across the frame over it (0-1 of the width) */
  across?: { id: string; least: number; most: number }[];
  from: number | null;
};

const DEG = 180 / Math.PI;

/** Who plays to whom and how they are turned and look, at `t`, the eyes' worst miss over `times`. */
const lookLines = (episode: Episode, shot: Shot, t: number, times: number[]): LookLine[] => {
  const worst = new Map<number, number>();
  for (const s of times) {
    for (const f of worldAt(episode, shot, s).figures) {
      if (f.eyes) {
        worst.set(f.index, Math.max(worst.get(f.index) ?? 0, f.eyes.miss * DEG));
      }
    }
  }
  const figures = worldAt(episode, shot, t).figures;
  const bl = blockingOf(episode, shot);
  const idOf = (i: number) => figures.find((f) => f.index === i)?.place.subject.id ?? bl?.places[i]?.subject.id ?? `${i}`;
  const out: LookLine[] = [];
  for (const f of figures) {
    const faced = f.faced;
    if (!faced || f.place.hidden) {
      continue;
    }
    const turned = faced.away ? Math.PI - faced.yaw : faced.yaw;
    const e = f.eyes;
    out.push({
      id: f.place.subject.id,
      other: idOf(bl?.partner[f.index] ?? -1),
      want: faced.want * DEG,
      turned: turned * DEG,
      away: faced.away,
      cheat: (faced.want - turned) * DEG,
      eyes: e ? { want: e.want * DEG, got: e.got * DEG, miss: e.miss * DEG, wantDir: e.wantDir, gotDir: e.gotDir, worst: worst.get(f.index) ?? e.miss * DEG } : null,
    });
  }
  return out;
};

/** Moves that carry someone at another (or away from them) fast: the frame must keep both heads in it. */
const DRIVEN = new Set(["recoil", "back", "lunge", "stagger", "advance", "loom", "cower"]);

/** Where each drawn head goes across the frame over a shot in which someone lunges or is driven back (12 a second). */
const acrossOf = (episode: Episode, shot: Shot): { id: string; least: number; most: number }[] | undefined => {
  const driven = shot.subjects.some((x) => (x.moves ?? []).some((m) => DRIVEN.has(m.verb)));
  if (!driven || shot.framing === "WS") {
    return undefined;
  }
  const out = new Map<string, { id: string; least: number; most: number }>();
  for (let s = 0; s < shot.duration; s += 1 / 12) {
    for (const f of worldAt(episode, shot, s).figures) {
      const p = f.place;
      if (p.hidden || p.subject.flags.some((x) => x === "fg" || x === "silhouette")) {
        continue;
      }
      const look = LOOK_TABLE[episode.cast[p.subject.id]?.look ?? ""];
      const head = headOf(p, look?.male ? MALE : FEMALE, { back: Boolean(p.away), modelled: true });
      // (through the lens the figure's verticals lean about its hips)
      const dx = head.x - f.pivot.x;
      const dy = head.y - f.pivot.y;
      const x = (f.pivot.x + dx * Math.cos(f.angle) - dy * Math.sin(f.angle)) / W;
      const was = out.get(p.subject.id) ?? { id: p.subject.id, least: x, most: x };
      out.set(p.subject.id, { id: p.subject.id, least: Math.min(was.least, x), most: Math.max(was.most, x) });
    }
  }
  return [...out.values()];
};

const sampleTimes = (shot: Shot) => [0.02, 0.15, 0.3, 0.45, 0.6, 0.7, 0.8, 0.9, 0.98].map((k) => Math.min(shot.duration - 0.01, k * shot.duration));

const worldAt = (episode: Episode, shot: Shot, t: number) => shotWorldOf(episode, shot, t, stageAt(shot, Math.floor(t * 12) / 12));

const gestureAt = (shot: Shot, index: number, t: number) => stageAt(shot, Math.floor(t * 12) / 12)[index]?.gesture ?? "";

/** The miss of one landing: px in the frame, metres at the reacher, and for a finger stopped short how far off it aims. */
const missOf = (l: ReturnType<typeof landingsOf>[number]) => {
  const px = Math.hypot(l.hand.x - l.goal.x, l.hand.y - l.goal.y);
  const aim = Math.atan2(l.hand.y - l.wrist.y, l.hand.x - l.wrist.x);
  const want = Math.atan2(l.goal.y - l.wrist.y, l.goal.x - l.wrist.x);
  const off = Math.abs(Math.atan2(Math.sin(aim - want), Math.cos(aim - want))) * (180 / Math.PI);
  return { px, m: px / Math.max(1, l.scale), off };
};

/** The world staging's hands onto bodies (engine/reach.ts) at `t`, with the worst and middle miss over the shot. */
const reachLines = (episode: Episode, shot: Shot, figures: FigureIn3d[], t: number): HandLine[] => {
  const idOf = (i: number) => figures.find((f) => f.index === i)?.place.subject.id ?? `${i}`;
  const keyOf = (l: { index: number; side: number; gesture: string }) => `${l.index}:${l.side}:${l.gesture}`;
  // over the shot, every 1/12 s: the misses while fully into the gesture
  const held = new Map<string, { px: number; m: number; s: number; other: number }[]>();
  // ...and the arm's angle at the elbow the instant the hand lands (the first frame fully into the gesture)
  const elbows = new Map<string, number>();
  // (each instant just past its twelfth of a second, as the film draws it: a sum of twelfths falls short of the next)
  for (let k = 0; k / 12 < shot.duration; k += 1) {
    const s = k / 12 + 1e-4;
    worldAt(episode, shot, s);
    for (const l of landingsOf(shot, s)) {
      if (l.touches && l.weight >= 0.98) {
        const k = keyOf(l);
        const m = missOf(l);
        held.set(k, [...(held.get(k) ?? []), { px: m.px, m: m.m, s, other: l.other }]);
        if (!elbows.has(k) && l.elbow !== undefined) {
          elbows.set(k, l.elbow);
        }
      }
    }
  }
  worldAt(episode, shot, t);
  const now = landingsOf(shot, t);
  const keys = new Set([...now.map(keyOf), ...held.keys()]);
  const out: HandLine[] = [];
  for (const k of keys) {
    const l = now.find((x) => keyOf(x) === k);
    const h = held.get(k) ?? [];
    const pxs = h.map((x) => x.px).sort((a, b) => a - b);
    const ms = h.map((x) => x.m).sort((a, b) => a - b);
    const [index, side, gesture] = k.split(":");
    const m = l ? missOf(l) : null;
    out.push({
      id: idOf(Number(index)),
      gesture: gesture ?? "",
      other: l ? idOf(l.other) : "",
      target: l?.mark ?? "",
      px: m?.px ?? Number.NaN,
      m: m?.m ?? Number.NaN,
      touches: l?.touches ?? true,
      side: Number(side),
      weight: l?.weight ?? 0,
      aimOff: m?.off ?? 0,
      ...(l ? { hand: { x: l.hand.x, y: l.hand.y }, goal: { x: l.goal.x, y: l.goal.y } } : {}),
      ...(h.length > 0 ? { held: { samples: h.length, worstPx: pxs.at(-1) ?? 0, medianPx: pxs[Math.floor(pxs.length / 2)] ?? 0, worstM: ms.at(-1) ?? 0 } } : {}),
      ...(elbows.has(k) ? { elbow: elbows.get(k) } : {}),
      ...(h.length > 0 ? { heldAt: h.map((x) => x.s) } : {}),
      index: Number(index),
      otherIndex: l?.other ?? h[0]?.other ?? -1,
    });
  }
  return out;
};

/** Measure an episode's staging, shot by shot (the shots with people in a 3D set; `only` picks some, numbered from 1). */
export const stagingReport = (episode: Episode, only: number[] | null = null): ShotLine[] => {
  const out: ShotLine[] = [];
  let last: { shot: Shot; end: Map<string, { feet: V3; x: number; y: number }> } | null = null;
  for (const shot of episode.shots) {
    if (shot.object || !shotIn3d(shot) || shot.subjects.filter((s) => s.id !== "crowd").length === 0) {
      // (an insert of a thing in the scene does not break it: the next shot of the people cuts from the last one)
      continue;
    }
    if (last && last.shot.location !== shot.location) {
      last = null;
    }
    // (the blocking's footprints and beats measure the old staging too: STAGING=old draws it stood for the 2D layout)
    const bl: Blocking | null = blockingOf(episode, shot);
    const t = Math.min(shot.duration - 0.05, shot.duration * 0.7);
    const world = worldAt(episode, shot, t);
    const cheats = stagingOn() ? cheatsOf(episode, shot) : [];
    /** where the blocking has a figure, the lens's cheat taken off */
    const blockedFeet = (f: FigureIn3d): V3 => {
      const c = cheats.find((x) => x.index === f.index);
      return c ? [f.stood.feet[0] - c.by[0], f.stood.feet[1], f.stood.feet[2] - c.by[2]] : f.stood.feet;
    };
    const cheatOf = (i: number) => cheats.find((x) => x.index === i);
    const keyOf = (i: number) => bl?.keys[i] ?? world.figures.find((f) => f.index === i)?.place.subject.id ?? `${i}`;
    const people: PersonLine[] = world.figures.map((f) => ({
      id: f.place.subject.id,
      feet: f.stood.feet,
      head: { x: f.place.x, y: f.place.y, u: f.place.u },
      depth: f.depth,
      hidden: f.place.hidden,
      cheat: Math.hypot(cheatOf(f.index)?.by[0] ?? 0, cheatOf(f.index)?.by[2] ?? 0),
      why: cheatOf(f.index)?.why ?? "",
    }));
    const pairs: PairLine[] = [];
    if (bl) {
      const times = sampleTimes(shot);
      const worst = new Map<string, number>();
      for (const s of times) {
        const w = worldAt(episode, shot, s);
        const bands = new Map(w.figures.filter((f) => !f.place.hidden).map((f) => [f.index, bandsOf(bl, f, w.cam)]));
        for (const [i, a] of bands) {
          for (const [j, b] of bands) {
            if (j <= i) {
              continue;
            }
            const g = gapOf(a, b);
            if (g !== null) {
              const k = `${i}:${j}`;
              worst.set(k, Math.min(worst.get(k) ?? Number.POSITIVE_INFINITY, g));
            }
          }
        }
      }
      const bands = new Map(world.figures.filter((f) => !f.place.hidden).map((f) => [f.index, bandsOf(bl, f, world.cam)]));
      for (let i = 0; i < bl.places.length; i += 1) {
        for (let j = i + 1; j < bl.places.length; j += 1) {
          const a = bands.get(i);
          const b = bands.get(j);
          const pi = bl.places[i];
          const pj = bl.places[j];
          if (!(pi && pj)) {
            continue;
          }
          const flags = [...pi.subject.flags, ...pj.subject.flags];
          const staged = ["fg", "near", "far", "silhouette"].filter((f) => flags.includes(f)).join("+");
          pairs.push({
            a: pi.subject.id,
            b: pj.subject.id,
            gap: a && b ? gapOf(a, b) : null,
            worst: worst.get(`${i}:${j}`) ?? null,
            contact: Boolean(bl.touch[i]?.[j]),
            staged,
          });
        }
      }
    }
    // the cut from the scene's last shot: how far each one who is in both jumps, across the frame and on the floor
    const jumps: JumpLine[] = [];
    const startWorld = worldAt(episode, shot, 0.01);
    if (last) {
      for (const f of startWorld.figures) {
        if (f.place.hidden) {
          continue;
        }
        const was = last.end.get(keyOf(f.index));
        if (!was) {
          continue;
        }
        const now = blockedFeet(f);
        const d = Math.hypot(was.feet[0] - now[0], was.feet[2] - now[2]);
        // (a figure the script moves across the floor in this shot may start it somewhere else: a jump it explains)
        const moved = (f.place.subject.moves ?? []).some((m) => TRAVELS.has(m.verb));
        jumps.push({ id: f.place.subject.id, screen: Math.hypot(was.x - f.place.x, was.y - f.place.y), world: d, moved });
      }
    }
    // hands that go onto someone: where the hand is against where it should be, at the shot's lookdev instant
    const hands: HandLine[] = stagingOn() ? reachLines(episode, shot, world.figures, t) : [];
    if (bl && !stagingOn()) {
      const targets = targetsOf(episode, shot, t);
      for (const [i, p] of bl.places.entries()) {
        const gesture = gestureAt(shot, i, t);
        const target = HAND_ON[gesture];
        const j = bl.partner[i] ?? -1;
        const me = targets.find((x) => x.index === i);
        const them = targets.find((x) => x.index === j);
        if (!(target && me && them)) {
          continue;
        }
        const goal = them.points[target];
        const hand = [me.points.handL, me.points.handR].sort((a, b) => Math.hypot(a.screen.x - goal.screen.x, a.screen.y - goal.screen.y) - Math.hypot(b.screen.x - goal.screen.x, b.screen.y - goal.screen.y))[0];
        if (!hand) {
          continue;
        }
        hands.push({
          id: p.subject.id,
          gesture,
          other: them.id,
          target,
          px: Math.hypot(hand.screen.x - goal.screen.x, hand.screen.y - goal.screen.y),
          m: Math.hypot(hand.world[0] - goal.world[0], hand.world[1] - goal.world[1], hand.world[2] - goal.world[2]),
          touches: !SHORT_OF.has(gesture),
        });
      }
    }
    const looks = stagingOn() ? lookLines(episode, shot, t, sampleTimes(shot)) : [];
    const across = stagingOn() ? acrossOf(episode, shot) : undefined;
    out.push({ n: shot.index + 1, location: shot.location, framing: shot.framing, t, people, pairs, jumps, hands, looks, ...(across ? { across } : {}), from: last ? last.shot.index + 1 : null });
    const endWorld = worldAt(episode, shot, Math.max(0, shot.duration - 0.02));
    const end = new Map<string, { feet: V3; x: number; y: number }>();
    for (const f of endWorld.figures) {
      if (!f.place.hidden) {
        end.set(keyOf(f.index), { feet: blockedFeet(f), x: f.place.x, y: f.place.y });
      }
    }
    last = { shot, end };
  }
  return only ? out.filter((l) => only.includes(l.n)) : out;
};
