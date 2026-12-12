import type { Diagnostic, Episode, Line, Shot } from "../engine/types";

/** A side of a panel or of the page. */
export type Side = "t" | "b" | "l" | "r";

export type Corner = "tl" | "tr" | "bl" | "br";

/**
 * What a line becomes on the page. Speech, thought, shout and whisper are
 * balloons with a tail or a trail to whoever says them; `off` is speech from
 * someone outside the panel; narration is a box in a corner; a tag is a name
 * card; a system line is a window or a phone; SFX and BIG are lettered into
 * the art. `free` is a thought in bold free lettering: no balloon, set on the
 * art beside the thinker's face.
 */
export type LetterKind = "speech" | "thought" | "free" | "shout" | "whisper" | "narr" | "tag" | "system" | "sfx" | "big";

export type LetterSpec = {
  kind: LetterKind;
  line: Line;
  /** speech from outside the panel: the side its tail leaves by, or "auto" to work it out */
  off?: Side | "auto";
  /** where the writer wants it, as fractions of the panel's box: may run past 0..1 to sit across a gutter */
  at?: { x: number; y: number };
  /** an SFX or BIG word drawn bigger or smaller than its panel would make it */
  scale: number;
  /** a sound word lettered over the panel's balloon, half burying it: `SFX (over): PIN-PON` */
  over?: boolean;
  /**
   * In a panel where a speaker on the right talks first, the balloons go in
   * reading order and the tails cross over (`cross`, the default there), or a
   * line keeps its balloon by its own speaker whatever the order (`stay`).
   */
  order?: "cross" | "stay";
  /**
   * How a SYSTEM line is drawn besides a window or a phone held up: `sheet`, a
   * printed page filling the panel (a band with its first row as the title,
   * the rest as labelled rows, and a framed photo where the panel's face is);
   * `ground`, a phone thread lying on the ground, turned a little, buzzing;
   * `status`, a game's status window: a black title bar with the first row
   * in white, the other rows set left under it, corner brackets round it.
   */
  form?: "sheet" | "ground" | "status";
  src: number;
};

export type Inset = { corner: Corner; w: number; h?: number };

/** An insert: a close-up of hands or of something on a body, with no face in it. */
export type Insert = {
  /** the hands and what they hold, or the chest (a name badge, a patch on a jacket) */
  on: "hands" | "chest";
  /** whose: a cast id, or the panel's first figure */
  who?: string;
};

/**
 * A thing set down in the picture (dressing.ts): a can on a counter, a cat on
 * the floor, a clock on a wall. Where it stands is a point of the panel (its
 * foot, as fractions of the panel's box) or a figure it goes with.
 */
export type Dressing = {
  kind: string;
  /** what it shows: the time on a clock, the year on a calendar */
  value?: string;
  at: { x: number; y: number } | { who: string };
  /** bigger or smaller than its natural size beside the panel's figures */
  scale: number;
  /** behind the figures (on the set) or in front of them */
  layer: "back" | "front";
};

/** A vehicle placed in the scene as a figure is (vehicle.ts). */
export type Vehicle = {
  kind: "truck";
  /** headlights on */
  lights: boolean;
  /** how far back it stands: just behind the figures, the middle distance, or far down the street */
  depth: "near" | "mid" | "far";
  /** sat low in the frame, its grille and lights below the figures' shoulders */
  low: boolean;
  /** across the wide shot, 0 to 1 */
  x: number;
  /** stood square behind one of the cast, wherever the framing puts them: `@kyoko` */
  behind?: string;
  /** stood at a fraction across the panel, whatever the framing: `@0.8` */
  across?: number;
  /** who sits at the wheel, seen through the windscreen: a cast id (`driver=hamada`) */
  driver?: string;
  /** the driver's face and how the head is turned: the words in the truck's brackets that a figure knows and a truck does not (`shock`, `chin-down`, `left`) */
  driverWords: string[];
  /** the driver's door stands open: on our left as we face the truck, since the wheel is on the right in Japan */
  door: boolean;
};

/** Where an aimed light comes from: off a side of the panel, from far behind the scene toward the lens, or a point of the panel. */
export type LightFrom = Side | "far" | { x: number; y: number };

/** Light aimed across a panel (light.ts). */
export type Light = {
  from?: LightFrom;
  /** the light's beams, cones of white across a darkened panel */
  beam: boolean;
  /** a glare flare: at the light, or at a point of the panel */
  glare?: true | { x: number; y: number };
  /** figures that throw a long shadow away from the light */
  shadow: string[];
  /** figures a shadow falls across (someone between them and the light) */
  shade: string[];
  /** figures the light pours through: lit and see-through ("all" for everyone) */
  through: string[];
};

/** What an object insert can lie on (object.ts). */
/** `bar` is the guild's wooden counter; `hands` is no surface, the thing held (a grip lies across a palm). */
export type Surface = "road" | "zebra" | "counter" | "table" | "floor" | "bed" | "junk" | "ground" | "bar" | "hands";

/**
 * An object insert (`object=phone:ring on=zebra view=low time=night`): one
 * thing filling the panel, lying on a surface that says where we are, big
 * enough that what is written on it reads at phone size. Its words are the
 * panel's SYSTEM line, rows split by ` / `.
 */
export type ObjectShot = {
  kind: string;
  /** what state it is in: `ring`, `thread`, `off`, `cracked`, `photo`... */
  states: string[];
  on?: Surface;
  /** straight down on it, or low and three-quarter, the surface running off to a horizon */
  view: "top" | "low";
  time?: "night" | "day" | "dawn";
};

export type PanelSpec = {
  shot: Shot;
  /** one object filling the panel, lying on a surface */
  object?: ObjectShot;
  /** share of its row's width, 0..1, when the writer gave one */
  width?: number;
  /** share of its column's height, for a panel stacked under the one before it */
  height?: number;
  /** stacked under the panel before it, in the same column of the row */
  under: boolean;
  /** sides to run off the page edge; `bleed` alone runs off every side that meets the live area's edge */
  bleed: Side[];
  bleedAll: boolean;
  /** no frame line: the picture sits on the paper and fades into it */
  borderless: boolean;
  /** a small panel laid over a corner of the panel before it */
  inset?: Inset;
  /** closer (above 1) or wider (below 1) than the automatic framing */
  zoom?: number;
  /** what the framing centres on: a cast id, or a point as fractions of the automatic view */
  focus?: string | { x: number; y: number };
  /** the second of the shot the still is taken at */
  at?: number;
  /** a close-up of hands or an object, framed so no face is in it */
  insert?: Insert;
  /** things set down in the picture */
  dressing: Dressing[];
  /** vehicles placed in the scene */
  vehicles: Vehicle[];
  /** light aimed across the panel */
  light?: Light;
  /**
   * Seen from the driver's seat (`windscreen`): the cab's roof, pillar and
   * dash are laid round the panel, everyone else is out beyond the glass, and
   * a `fg` figure posed `wheel` is the driver from behind.
   */
  windscreen: boolean;
  /**
   * A memory (`flashback`): black gutters round it, the picture a tone darker
   * toward its edges and a little soft. A page whose panels are all flashbacks
   * goes black to the trim.
   */
  flashback: boolean;
  letters: LetterSpec[];
  src: number;
};

export type RowSpec = {
  /** share of the page's live height, 0..1, when the writer gave one */
  height?: number;
  /** the gutters between this row's panels lean: -1 like `/`, 1 like `\`, 0 upright */
  lean: number;
  /** the gutter under this row runs at a slant: -1 rising to the right like `/`, 1 falling like `\` */
  slope: number;
  panels: PanelSpec[];
  src: number;
};

export type PageSpec = {
  /** 1-based; odd pages are right-hand pages in a left-to-right book. A spread is numbered by its left-hand page. */
  number: number;
  /** a double-page spread: one sheet across a left-hand page and the right-hand page facing it, the gutter down its middle */
  spread: boolean;
  rows: RowSpec[];
  src: number;
};

export type Book = {
  episode: Episode;
  pages: PageSpec[];
  diagnostics: Diagnostic[];
};
