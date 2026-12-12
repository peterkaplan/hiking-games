import { doorOpenAt } from "../render/backgrounds";
import { GUILD_ROOM, GUILD_SEAT } from "../render/set3d/guild";
import { floorAt, loadSet, marksOf, type SetHandle, setIds, type Vec3, variantFor, viewOf } from "../render/set3d/index";
import { EPISODES } from "../episodes/index";
import type { Episode, Shot } from "./types";

/**
 * WHERE PEOPLE STAND IN A 3D SET. The sets (render/set3d/index.ts) say where
 * their floor is and where their own view looks; this says how a scene is
 * staged in one: the line of action and the side of it the cameras keep to,
 * so that a figure facing screen-right in the script faces the same way in
 * the world in every shot of the scene, and a set's special places (the
 * throne, the doorway a figure is seen through).
 *
 * Coordinates are the sets': three.js world, metres, +y up; a camera looking
 * down +z has +x on its left.
 */

export type Stage = {
  handle: SetHandle;
  /** the set as loadSet was asked for it: "location" or "location:variant" */
  id: string;
  /** the floor point the scene's action is centred on */
  centre: Vec3;
  /** horizontal unit: the way a figure facing screen-right faces in the scene's master shot */
  right: Vec3;
  /** horizontal unit: from the line of action toward the side the cameras stand on */
  side: Vec3;
  /**
   * named places: `throne` (whoever wears the crown stands before it), `doorway` (a figure seen through the doors
   * stands just inside them, close behind the leaves), `looked` (what a figure alone in the foreground looks at, where
   * the set has no doorway: the alley's junk heap), `seat` (the set's own seat, under the middle of whoever is written
   * `seat` in the scene: the guild hall's stool at the big man's table)
   */
  spots: Partial<Record<"throne" | "doorway" | "looked" | "seat", Vec3>>;
  /** how high the top of the set's own seat at `spots.seat` is over the floor (m): whoever sits there sits on it */
  seatTop: number | null;
  /** a camera stands inside this, x and z (a room's walls), when the set has walls near the action */
  room: { min: [number, number]; max: [number, number] } | null;
  /** a doorway someone is seen through: the middle of its face on the floor, and how tall its opening is (m) */
  arch: { face: Vec3; height: number } | null;
  /**
   * the doors' two leaves: hung at x = +-half on the line z, each `half` wide, swung into the far side (a leaf open
   * `open` of the way stands acos(1 - 0.8 open) round from shut: set3d/rooms.ts)
   */
  leaves: { half: number; z: number } | null;
  /** what a foot meets at (x, z): the set's floorAt, and what it misses (the throne room's upper treads) */
  floor: (x: number, z: number) => number;
  /**
   * how a wide shot of the scene is turned from square to the line (radians toward `right`), by who is in it: the
   * throne room's line-up is seen along the hall (null: square on)
   */
  wide: ((who: WideCast) => number | null) | null;
};

/** Who a wide shot holds: whether the crowned figure is in it, how many stand in a row, and whether it is the summoning. */
export type WideCast = { crowned: boolean; count: number; summoning: boolean };

const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** The sets with a 3D set to shoot in. */
let known: Set<string> | null = null;
const has3d = (location: string) => {
  known = known ?? new Set(setIds().map((id) => id.split(":")[0] ?? id));
  return known.has(location);
};

/** Does this shot stand in a 3D set (the cel finish shoots every one it can in 3D)? An object insert keeps its 2D surface. */
export const shotIn3d = (shot: Shot) => !shot.object && has3d(shot.location);

const keys = new WeakMap<Episode, string>();

/** The episode's name in EPISODES (repair-ep01, t7-funeral, ...): what a set's variants are keyed by. */
export const episodeKeyOf = (episode: Episode): string => {
  const done = keys.get(episode);
  if (done !== undefined) {
    return done;
  }
  let found = "";
  for (const [key, text] of Object.entries(EPISODES)) {
    const title = /^TITLE:\s*(.*)$/m.exec(text)?.[1]?.trim();
    const number = /^EPISODE:\s*(.*)$/m.exec(text)?.[1]?.trim() ?? "";
    if (title === episode.title.trim() && number === String(episode.episode ?? "").trim()) {
      found = key;
      break;
    }
  }
  keys.set(episode, found);
  return found;
};

/** How finely the doors' swing is built: a leaf at a twentieth of its swing at a time (each step is a set of its own). */
const DOOR_STEPS = 20;

/** The set a scene is staged in: its location, the episode's own variant of it (t7-funeral's church doors), a red sky. */
export const stageIdOf = (episode: Episode, shot: Shot): string => {
  const parts: string[] = [];
  const own = variantFor(episodeKeyOf(episode), shot.location);
  if (own) {
    parts.push(own);
  }
  if (shot.fx.includes("red-sky")) {
    parts.push("red-sky");
  }
  return parts.length > 0 ? `${shot.location}:${parts.join("+")}` : shot.location;
};

/** The set a shot is drawn in at an instant: as staged, with the doors as far open as they stand then. */
export const setIdOf = (episode: Episode, shot: Shot, localT: number): string => {
  const id = stageIdOf(episode, shot);
  if (shot.location !== "doors") {
    return id;
  }
  const open = Math.round(doorOpenAt(shot, localT) * DOOR_STEPS) / DOOR_STEPS;
  if (open >= 1) {
    return id;
  }
  const state = open <= 0 ? "shut" : `door=${open}`;
  return id.includes(":") ? `${id}+${state}` : `${id}:${state}`;
};

/**
 * Sets staged otherwise than along their own view. The throne room's line of action runs down the hall to the
 * throne (+z), the cameras on the hall's -x side looking across it, so the throne is on the right of every shot
 * and whoever faces it faces right; the action is centred between the hall's middle pillars, short of the dais.
 * The doors' action is on the flags before the doorway (its face at z 11); a figure seen through the gap stands
 * just inside, behind the leaves.
 */
/**
 * The throne room's dais (set3d/throne.ts: three treads of 0.28 m, 7.2, 5.6 and 4 m wide, from z 20, 20.7 and 21.4,
 * the carpet 0.02 m over the middle 2.3 m). floorAt feels down from half a metre over the hall's floor, so it misses
 * the upper two: their tops are given here.
 */
const DAIS: [number, number, number][] = [
  [7.2, 0, 20],
  [5.6, 0.28, 20.7],
  [4.0, 0.56, 21.4],
];
const daisAt = (x: number, z: number) => {
  let top = Number.NEGATIVE_INFINITY;
  for (const [w, y, z0] of DAIS) {
    if (Math.abs(x) <= w / 2 && z >= z0 && z <= 24) {
      top = Math.max(top, y + 0.28 + (Math.abs(x) <= 1.15 ? 0.02 : 0));
    }
  }
  return top;
};

/** How far round a wide shot of the throne room's line-up looks along the hall (radians from square). */
const ALONG_HALL = 1.32;

const OWN: Record<string, (handle: SetHandle) => Partial<Stage>> = {
  "throne-room": (h) => ({
    centre: [0.4, floorAt(h, 0.4, 15), 15],
    right: [0, 0, 1],
    side: [-1, 0, 0],
    // (whoever wears the crown stands on the top tread, before the throne's seat)
    spots: { throne: [0, daisAt(0, 22.2), 22.2] },
    room: { min: [-5.6, 1.5], max: [5.6, 23] },
    floor: (x, z) => Math.max(floorAt(h, x, z), daisAt(x, z)),
    // the court in a row is seen along the hall: up it to the dais and the throne when the king stands among them,
    // else down it from the dais, the long carpet and the columns running away to the doors behind them; the
    // summoning, its circle on the floor, square on
    wide: (who) => {
      if (who.crowned) {
        return -ALONG_HALL;
      }
      return who.count >= 3 && !who.summoning ? ALONG_HALL : null;
    },
  }),
  // (set3d/guild.ts, mirrored into the world: the stool on the wall side of the big man's table, so that whoever sits
  // on it faces across the table to the counter; the lens inside the four walls, clear of them and of the fireplace)
  "guild-hall": (h) => ({
    spots: { seat: [-GUILD_SEAT.x, floorAt(h, -GUILD_SEAT.x, GUILD_SEAT.z), GUILD_SEAT.z] },
    seatTop: GUILD_SEAT.top,
    room: { min: [-GUILD_ROOM.x1, GUILD_ROOM.z0], max: [-GUILD_ROOM.x0, GUILD_ROOM.z1] },
  }),
  // (set3d/fantasy.ts alleyRain: the junk heap against the wall under the lantern's far side, mirrored into the world)
  "alley-rain": () => ({
    spots: { looked: [-1.15, 0.55, 5.2] },
  }),
  doors: () => ({
    centre: [0, 0, 7.6],
    // (the leaves hang at z 11.5 and swing into the hall: whoever shuts them from inside stands just behind where
    // their edges pass, close enough to reach them as they swing to)
    spots: { doorway: [0, 0, 12.4] },
    leaves: { half: 1.6, z: 11.5 },
    // (set3d/rooms.ts DOORWAY: its face at z 11, 3.2 m wide, the arch springing at 3 m)
    arch: { face: [0, 0, 11], height: 4.6 },
  }),
};

const stages = new Map<string, Stage>();

/** How a scene is staged in a set (the set id as setIdOf gives it). */
export const stageOf = (id: string): Stage => {
  const done = stages.get(id);
  if (done) {
    return done;
  }
  const handle = loadSet(id);
  const view = viewOf(handle);
  const marks = marksOf(handle);
  const fwd = norm([view.target[0] - view.pos[0], 0, view.target[2] - view.pos[2]]);
  // (a lens looking down f has f x up on its right)
  const right: Vec3 = [-fwd[2], 0, fwd[0]];
  const own = OWN[handle.location]?.(handle) ?? {};
  const stage: Stage = {
    handle,
    id,
    centre: [marks.focus[0], marks.floorY, marks.focus[1]],
    right,
    side: [-fwd[0], 0, -fwd[2]],
    spots: {},
    seatTop: null,
    room: null,
    arch: null,
    leaves: null,
    floor: (x, z) => floorAt(handle, x, z),
    wide: null,
    ...own,
  };
  stages.set(id, stage);
  return stage;
};
