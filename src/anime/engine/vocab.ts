import type { Framing } from "./types";

/**
 * The shared vocabulary of the script language. Both renderers read these
 * tables, so a wireframe is always an honest preview of the final render.
 */

export const FRAMINGS: Framing[] = ["ECU", "CU", "MS", "WS"];

export const FRAMING_LABEL: Record<Framing, string> = {
  ECU: "extreme close-up (eyes)",
  CU: "close-up (head and shoulders)",
  MS: "medium shot (waist up)",
  WS: "wide shot (full body)",
};

export type ExprSpec = {
  /** brow tilt: + is angry (inner end down), - is worried */
  brow: number;
  /** brow raise: + is up */
  browUp: number;
  /** eye openness, 1 is neutral, 0 is closed */
  open: number;
  /** iris scale, small is shock */
  iris: number;
  mouth:
    | "flat"
    | "smile"
    | "smirk"
    | "open"
    | "o"
    | "frown"
    | "grit"
    | "wavy"
    | "laugh"
    | "tiny";
  blush?: number;
  tears?: boolean;
  /** dark shadow across the eyes */
  shade?: number;
  /** gloom lines on the forehead */
  gloom?: boolean;
  sweat?: boolean;
  /** 0 to 1: a hand has just landed on this cheek */
  slapped?: number;
  vein?: boolean;
  /** happy closed eyes ^ ^ */
  happyEyes?: boolean;
  /** extra-sparkly irises */
  sparkle?: boolean;
  /** dead white eyes */
  blank?: boolean;
  /** head tilt in radians; negative lifts the chin */
  tilt?: number;
  /** eyes screwed shut, > <, against a glare or a pain */
  squint?: boolean;
  /** 0 to 1: the near cheek swollen (a toothache), with the throb drawn beside it */
  swollen?: number;
  /** one eye screwed shut (the near one), the other narrowed: a wince */
  wince?: boolean;
};

export const EXPRESSIONS: Record<string, ExprSpec> = {
  neutral: { brow: 0, browUp: 0, open: 1, iris: 1, mouth: "flat" },
  smile: { brow: -0.1, browUp: 0.1, open: 1, iris: 1, mouth: "smile" },
  happy: {
    brow: -0.1,
    browUp: 0.2,
    open: 1,
    iris: 1,
    mouth: "laugh",
    happyEyes: true,
    blush: 0.5,
  },
  smirk: { tilt: -0.07, brow: 0.35, browUp: 0, open: 0.72, iris: 1, mouth: "smirk" },
  angry: {
    brow: 0.9,
    browUp: -0.15,
    open: 0.9,
    iris: 0.9,
    mouth: "open",
    vein: true,
  },
  glare: { tilt: 0.07,
    brow: 0.8,
    browUp: -0.2,
    open: 0.62,
    iris: 0.85,
    mouth: "flat",
    shade: 0.55,
  },
  cold: { tilt: -0.05, brow: 0.3, browUp: -0.1, open: 0.66, iris: 0.95, mouth: "flat" },
  // the eyes gone white: the manga stop-dead
  shock: { tilt: -0.04,
    brow: -0.3,
    browUp: 0.55,
    open: 1.25,
    iris: 0.72,
    mouth: "o",
    blank: true,
  },
  panic: {
    brow: -0.7,
    browUp: 0.4,
    open: 1.2,
    iris: 0.5,
    mouth: "wavy",
    sweat: true,
    gloom: true,
  },
  cry: { tilt: 0.1,
    brow: -1,
    browUp: 0.3,
    open: 0.85,
    iris: 1,
    mouth: "wavy",
    tears: true,
    blush: 0.4,
  },
  sad: { tilt: 0.08, brow: -0.7, browUp: 0.1, open: 0.8, iris: 1, mouth: "frown" },
  evil: { tilt: 0.09,
    brow: 0.7,
    browUp: 0,
    open: 0.6,
    iris: 0.7,
    mouth: "smirk",
    shade: 0.8,
  },
  blush: { tilt: 0.05,
    brow: -0.4,
    browUp: 0.3,
    open: 1.1,
    iris: 1.05,
    mouth: "tiny",
    blush: 1,
    sparkle: true,
  },
  love: {
    brow: -0.2,
    browUp: 0.3,
    open: 1.1,
    iris: 1.1,
    mouth: "smile",
    blush: 0.8,
    sparkle: true,
  },
  tired: { tilt: 0.1,
    brow: -0.3,
    browUp: -0.1,
    open: 0.45,
    iris: 0.95,
    mouth: "frown",
  },
  // unconscious: eyes shut, slack
  out: { tilt: 0.02, brow: -0.25, browUp: 0, open: 0, iris: 1, mouth: "flat" },
  // jaw set, working
  focus: { tilt: 0.05, brow: 0.45, browUp: -0.05, open: 0.82, iris: 0.92, mouth: "flat", sweat: true },
  dead: {
    brow: -0.2,
    browUp: 0.3,
    open: 1.1,
    iris: 1,
    mouth: "o",
    blank: true,
    gloom: true,
  },
  talk: { brow: 0, browUp: 0.05, open: 1, iris: 1, mouth: "open" },
  grit: {
    brow: 0.8,
    browUp: -0.1,
    open: 0.9,
    iris: 0.8,
    mouth: "grit",
    sweat: true,
    vein: true,
  },
  // eyes screwed shut against a glare: > <, the brows pulled down
  squint: { tilt: -0.04, brow: 0.5, browUp: -0.2, open: 0, iris: 1, mouth: "grit", squint: true },
  // head bowed, eyes closed: grief held in, or a prayer
  bowed: { tilt: 0.26, brow: -0.35, browUp: 0, open: 0, iris: 1, mouth: "flat" },
  // a swollen cheek and a wince: toothache
  ache: { tilt: 0.06, brow: -0.6, browUp: 0.1, open: 0.5, iris: 0.95, mouth: "wavy", swollen: 1, sweat: true },
  // ---- the acting range (LIMITS.md, acting): each reads at page width in three-quarter and in profile
  // a laugh that takes the whole face: eyes shut in arcs, mouth wide, the chin thrown up
  laugh: { tilt: -0.12, brow: -0.25, browUp: 0.3, open: 1, iris: 1, mouth: "laugh", happyEyes: true, blush: 0.35 },
  // fury: the brow knotted hard down, the eyes shadowed, small irises, teeth bared, the head driven forward
  fury: { tilt: 0.1, brow: 1.15, browUp: -0.3, open: 0.78, iris: 0.62, mouth: "grit", vein: true, shade: 0.45 },
  // terror: eyes stretched wide round pinprick irises, brows flung up in the middle, sweat, the face gone grey
  terror: { tilt: 0.04, brow: -0.85, browUp: 0.55, open: 1.32, iris: 0.3, mouth: "open", sweat: true, gloom: true },
  // quiet grief: the lids lowered, the brows knitted up in the middle, the mouth pressed down, the head dropped
  grief: { tilt: 0.24, brow: -0.95, browUp: 0.12, open: 0.42, iris: 0.95, mouth: "frown" },
  // a tender smile: soft lowered lids, the brows eased up, a small closed smile, a little colour
  tender: { tilt: 0.08, brow: -0.45, browUp: 0.16, open: 0.58, iris: 1.05, mouth: "smile", blush: 0.45 },
  // a wince: the near eye screwed shut, the other narrowed, the teeth set
  wince: { tilt: 0.05, brow: 0.35, browUp: -0.05, open: 0.6, iris: 0.9, mouth: "grit", wince: true, sweat: true },
  // determined: the brows set level and low, the eyes steady, the mouth shut hard, the chin up a little
  determined: { tilt: -0.08, brow: 0.7, browUp: -0.12, open: 0.86, iris: 0.85, mouth: "flat" },
  // caught mid-word: the mouth half open on a sound, the brows lifted into what is being said
  word: { brow: -0.15, browUp: 0.3, open: 1.04, iris: 1, mouth: "open" },
  // pride: the chin lifted, the lids a little lowered, a closed smile
  proud: { tilt: -0.16, brow: 0.15, browUp: 0.05, open: 0.74, iris: 0.95, mouth: "smile" },
};

export type ArmPose = {
  upper: number;
  lower: number;
  /** foreshortening of the upper arm, for arms raised toward the camera */
  short: number;
};
export type PoseSpec = {
  /** the arm on the side the character faces */
  lead: ArmPose;
  /** the other arm */
  rear: ArmPose;
  /** lean of the whole body in radians, toward facing */
  lean?: number;
  /** drop the whole figure by this many head-radii (kneeling) */
  drop?: number;
};

const deg = (d: number) => (d * Math.PI) / 180;
const arm = (upper: number, lower: number, short = 1): ArmPose => ({
  upper: deg(upper),
  lower: deg(lower),
  short,
});

/**
 * Angles are measured from "hanging straight down". Positive swings outward,
 * negative swings back in across the body.
 */
export const POSES: Record<string, PoseSpec> = {
  idle: { lead: arm(7, 3), rear: arm(7, 3) },
  // the elbow stays bent: a locked-straight arm is a plank, not a gesture
  point: { lead: arm(56, 100), rear: arm(10, 20), lean: 0.05 },
  // a lazy flick of the back of the hand, out and down, over and over: shoo, be gone (body.ts REACH.shoo flicks it)
  shoo: { lead: arm(34, 72), rear: arm(8, 6), lean: -0.03 },
  // a fist brought down hard on something at the hip, again and again (body.ts REACH.pound): an armrest, a table
  pound: { lead: arm(22, 34), rear: arm(10, 14), lean: 0.06 },
  // one hand put up politely, as in a meeting, palm forward, the elbow bent: may I ask
  ask: { lead: arm(140, 176, 0.9), rear: arm(8, 10) },
  // a palm thrust out straight at the air in front, fingers up: a command, a spell cast
  thrust: { lead: arm(84, 96), rear: arm(14, 22), lean: 0.06 },
  // the same palm held out half-heartedly, low and bent, not expecting much
  tentative: { lead: arm(36, 62, 0.85), rear: arm(8, 10), lean: -0.02 },
  // a cup raised high and forward: a toast
  toast: { lead: arm(128, 160, 0.85), rear: arm(12, 18), lean: -0.04 },
  // a hand laid on the belly: hungry, sick
  belly: { lead: arm(18, -70, 0.7), rear: arm(8, 10), lean: 0.04 },
  // a blade raised over the lead shoulder, ready to cut
  brandish: { lead: arm(138, 168, 0.9), rear: arm(14, 24), lean: -0.06 },
  // squared off to fight: knees bent, the weight forward, the weapon hand up in front between the two of them, the
  // other drawn back on guard; whoever stands `ready` stands a fighting distance from whoever they face (blocking.ts)
  ready: { lead: arm(58, 126, 0.85), rear: arm(-24, -96, 0.75), lean: 0.2, drop: 0.85 },
  // the cut followed through: the blade swept down and across, the arm low in front of the body
  cut: { lead: arm(26, -28, 0.85), rear: arm(16, 30), lean: 0.12 },
  // one fist punched up, the elbow bent: yes!
  "fist-pump": { lead: arm(118, 172, 0.9), rear: arm(16, -40), lean: -0.04 },
  ohoho: { lead: arm(30, -143, 0.5), rear: arm(8, 14) },
  reach: { lead: arm(48, 72), rear: arm(6, 6), lean: 0.06 },
  strike: { lead: arm(150, 120), rear: arm(10, 20), lean: -0.04 },
  // the wind-up of a punch: the fist drawn back beside the ribs, the other up on guard in front of the chest
  wind: { lead: arm(-38, 95, 0.8), rear: arm(30, -120, 0.7), lean: -0.1 },
  // the fist driven straight out in front, the other pulled back to the hip (written in a chain, `idle>punch@0.9`, it
  // winds up first by itself and lands at its second; at a slime the fist lands on it: camera.ts blowsOf)
  punch: { lead: arm(78, 84), rear: arm(-20, -60, 0.8), lean: 0.16 },
  // a weapon brought down hard in front of the body from over the shoulder (in a chain it is raised first by itself)
  smash: { lead: arm(40, 20, 0.9), rear: arm(16, 30), lean: 0.2 },
  weep: { lead: arm(10, -152, 0.55), rear: arm(10, -152, 0.55) },
  cling: { lead: arm(55, 95), rear: arm(30, 100), lean: 0.12 },
  kneel: { lead: arm(50, 80), rear: arm(10, 40), lean: 0.08, drop: 4.6 },
  // on both knees, hands clasped at the chest: begging
  beg: { lead: arm(28, -112, 0.8), rear: arm(28, -112, 0.8), lean: 0.1, drop: 4.6 },
  hips: { lead: arm(38, -42), rear: arm(38, -42) },
  // hands clasped at the chest
  pray: { lead: arm(28, -112, 0.8), rear: arm(28, -112, 0.8) },
  // both arms thrown up to heaven
  raise: { lead: arm(150, 168), rear: arm(150, 168), lean: -0.03 },
  // kneeling over someone, arms locked straight down onto their chest; acting.ts makes it pump
  pump: { lead: arm(-17, -17), rear: arm(-17, -17), lean: 0.15, drop: 0.5 },
  // head bowed, hand to the heart
  bow: { lead: arm(22, -118, 0.7), rear: arm(8, 6), lean: 0.14, drop: 1.1 },
  // one hand on the sword at the hip
  guard: { lead: arm(26, -60), rear: arm(8, 6), lean: 0.02 },
  // reading a phone held up in front of the chest
  text: { lead: arm(24, -98, 0.75), rear: arm(8, 8), lean: 0.03 },
  // a phone at the ear
  call: { lead: arm(34, -158, 0.5), rear: arm(8, 10) },
  // one hand up high and open, beside the head, the other at the side: a wave hello
  wave: { lead: arm(112, 158, 0.85), rear: arm(7, 3), lean: -0.02 },
  // holding something up beside the face for the lens to see
  show: { lead: arm(52, -150, 0.8), rear: arm(8, 10) },
  // a hand held out to the other, palm open and forward (coins lie on it, a sword is gripped); modelled, it is placed
  // in front of the chest (body.ts REACH.offer), so it and what it holds stay in a medium shot
  offer: { lead: arm(62, 92), rear: arm(8, 10), lean: 0.04 },
  // a thing held out on a bent arm, close enough to stay in a medium shot
  proffer: { lead: arm(80, -70, 0.9), rear: arm(8, 10), lean: 0.04 },
  // a hand shot out at chest height for what the other is holding there
  grab: { lead: arm(68, 100, 0.92), rear: arm(8, 12), lean: 0.12 },
  // a fist closed on the nearest shoulder of someone beside her: a bent arm, not one across his chest
  collar: { lead: arm(40, 130, 0.45), rear: arm(8, 12), lean: 0.1 },
  // both hands flat against something heavy in front: a lid, a person
  push: { lead: arm(46, 96, 0.6), rear: arm(-62, -98), lean: 0.14 },
  // arms spread wide across a doorway: nobody passes. From behind (`away`) it is a man holding two doors shut
  // the forearms are foreshortened: the hands are planted on the doors, not flung out in a T
  bar: { lead: arm(54, 80, 0.7), rear: arm(48, 76, 0.7) },
  // one hand closed over something at the chest
  clutch: { lead: arm(26, -112, 0.8), rear: arm(10, 16), lean: -0.02 },
  // both arms thrown up in front of the face
  shield: { lead: arm(40, -150, 0.6), rear: arm(34, -140, 0.6), lean: -0.08 },
  // both hands clapped over the mouth, to stop what is coming out of it
  muffle: { lead: arm(20, -140, 0.5), rear: arm(20, -140, 0.5), lean: -0.03 },
  // one hand over the mouth, the other still holding what it held at the chest
  hush: { lead: arm(26, -112, 0.8), rear: arm(20, -140, 0.5), lean: -0.03 },
  // The gestures below are placed in depth (engine/body.ts REACH): the angles here are only
  // how a flat drawing (the wireframe) roughs them in.
  // the near hand pressed to the cheek: toothache
  cheek: { lead: arm(7, 3), rear: arm(24, -150, 0.55) },
  // the lead hand at the mouth, something in it
  eat: { lead: arm(26, -150, 0.55), rear: arm(8, 6) },
  // a cup held in both hands at the chest
  cup: { lead: arm(18, -100, 0.75), rear: arm(18, -100, 0.75) },
  // the lead hand up, fingers raised; the other's finger counts them off
  count: { lead: arm(30, -122, 0.75), rear: arm(24, -100, 0.75) },
  // a sheet held up in both hands at the chest by its lower corners (`order`, `paper`, `letter`, `folded`)
  read: { lead: arm(20, -96, 0.75), rear: arm(20, -96, 0.75) },
  // a paper held up at the side of the chest for someone to read
  hold: { lead: arm(28, -128, 0.75), rear: arm(7, 3) },
  // both hands in the coat's pockets
  pockets: { lead: arm(12, -26), rear: arm(12, -26) },
  // a flat hand over the brow against a glare
  shade: { lead: arm(56, -150, 0.55), rear: arm(7, 3) },
  // both hands holding someone's face
  cradle: { lead: arm(60, 78, 0.8), rear: arm(54, 84, 0.8), lean: 0.04 },
  // driving: both hands on the wheel
  wheel: { lead: arm(36, 62, 0.7), rear: arm(36, 62, 0.7) },
  // sat on the floor, arms round the knees
  hug: { lead: arm(22, 40), rear: arm(22, 40) },
  // sat on a kerb, forearms over the knees
  rest: { lead: arm(22, 64), rear: arm(22, 64) },
  // a deep bow from the waist, hands down the thighs
  "deep-bow": { lead: arm(4, 4), rear: arm(4, 4), lean: 0.6 },
};

/**
 * Things a hand can hold. `rin(phone)` has it all shot; `takes-phone` and
 * `loses-phone` hand it over (at the shot's turn, or `@seconds`), and when one
 * figure loses what another takes it is seen to cross between their hands;
 * `drops-phone` lets it fall to the floor.
 */
export const PROPS: Record<string, string> = {
  phone: "a phone, its screen lit; it shakes when the shot has `SND: buzz`",
  ring: "a ring, drawn large enough to read, with a glint",
  paper: "a sheet of paper with a signature line",
  page: "an old page of instructions with a bell drawn at its head",
  letter: "a love letter: a sealed envelope with a heart on it",
  folded: "a sheet folded in three, held up with its writing to the reader",
  order:
    "the rebirth order: a whole sheet the size of a page, a black band across its head, a framed photo at the top right, rows of print; held up by its lower edge with its face to the reader",
  torn: "the rebirth order torn in two down the middle, a half in each fist, the halves falling away from the rip (with `cup`, so both hands are up)",
  cap: "a work cap, held by its peak when it is not on the head",
  bag: "a shopping bag hanging from the hand by its handles",
  onigiri: "a rice ball in its strip of seaweed",
  tea: "a cup of tea, steam rising off it",
  goblet: "a gold goblet of red wine, held by its stem (with `toast`, raised)",
  umbrella: "a furled umbrella hanging from the hand by its crook (the other hand when this one holds something)",
  "sword-broken": "a sword snapped a third of the way up the blade, held point up",
  sword: "a plain sword, held point up",
  "sword-legendary": "the same sword repaired past new: a white blade in a glow, rays round it, a red pommel stone",
  longbow: "a longbow held upright by its grip",
  daggers: "twin daggers, one crossed behind the other",
  crystal: "the guild's crystal ball on its stand, lit from inside",
  "crystal-cracked": "the crystal ball gone dull and split across",
  pouch: "a leather coin pouch on a drawstring",
  coins: "three copper coins on the palm",
  fish: "a whole fish held up in the hand: Mimi's pay",
  pot: "a clay pot stood on the hand, a painted band round its belly",
  "pot-cracked": "the same pot with a crack forking down it and a chip out of the rim",
  crown: "a gold crown with a red stone, held in the hand",
  "crown-cracked": "the crown split down the front",
  bucket: "a wooden bucket hanging from its handle",
  club: "a goblin's crude club, thick at the far end",
  "club-big": "a much bigger club, spiked, as long as the goblin is tall",
  // chapter 2 of the Repair story (render/crystal.ts, render/bow.ts)
  "crystal-old":
    "the guild's old crystal ball on its stand: cloudy, chipped, a brass band clamped round it over an old crack, the crest on its stand worn to a blur; on the palm, or in both hands with `cup`",
  "crystal-old-cracked": "the same old ball with a new crack forking out from under the band, light spitting out of it",
  "crystal-clear": "the same ball mended: clear as water, no band, the crest on its stand sharp",
  "longbow-broken": "Elowen's bow snapped at the grip, the halves bound with wound cord, held by the binding; with `slung`, carried on the back",
  tankard: "a big wooden tankard with iron hoops and a head of foam, held by its handle (with `toast`, raised)",
};

/**
 * What a body does during a shot. Written as a subject flag, optionally with
 * the second it starts: `crane(lunge@1.2)`. Without a time the moves marked
 * (turn) start on the shot's turn, its last spoken line, and the rest start
 * with the shot. `run` makes any of the travelling moves fast.
 */
export const MOVES: Record<string, string> = {
  "enter-l": "walks in from off the left edge to its mark",
  "enter-r": "walks in from off the right edge to its mark",
  "exit-l": "(turn) turns and walks off the left edge",
  "exit-r": "(turn) turns and walks off the right edge",
  run: "the walk in, the walk off, the advance or the retreat is a run; on its own, a run on the spot (leaning, striding, arms pumping)",
  lunge: "(turn) winds back, then drives forward the way it faces, and holds",
  recoil: "(turn) snaps back from what it faces, chin up, and half recovers",
  stagger: "(turn) is knocked back a step and sways before it stands",
  advance: "walks slowly forward the way it faces for the rest of the shot",
  back: "backs away from what it faces for the rest of the shot",
  loom: "(turn) leans in over the other and grows a little in the frame",
  cower: "(turn) draws back and down, smaller",
  hop: "(turn) a startled jump",
  nod: "(turn) two short nods",
  turn: "(turn) turns round to face the other way",
  tremble: "shakes where it stands",
  struggle: "fights a grip: thrown side to side",
  pant: "shoulders heaving",
  flee: "runs away from the lens, into the room, back to us and getting smaller",
  approach: "comes from the back of the room toward the lens, growing",
  away: "stands with its back to the lens",
  walk: "walks on the spot the way it faces, legs and arms going: a tracking shot, or a panel of someone walking",
  leap: "gathers itself, then springs up and on the way it faces, still rising when the shot ends (`leap@seconds`; the shot's start without one)",
  aloft: "in the air from the cut to the end of the shot: hanging at the top of a leap, legs split",
  flung: "thrown off its feet and away backwards across the frame, turning over (`flung@seconds`)",
  floored: "knocked flat on its back where it stood, with a bounce, the legs kicking in the air (`floored@seconds`)",
  tackle: "(turn) a slime only: gathers, leaps into the chest of whoever it plays to, flattens there and drops back",
  perch: "a slime only: leaps onto the head of whoever it plays to at `perch@seconds` and sits there; with no time it sits there from the cut",
};

/** Moves that wait for the shot's turn unless given a time. */
export const MOVES_ON_TURN = new Set(["exit-l", "exit-r", "lunge", "recoil", "stagger", "loom", "cower", "hop", "nod", "turn"]);

/** `takes-phone`, `loses-ring`, `drops-paper`: the verb and the thing. */
export const PROP_VERBS = ["takes", "loses", "drops"];

/**
 * What a move does with which thing: `sword-broken` holds it, `drops-sword-broken@0.3`
 * drops it. The verb is cut off at its first hyphen only, so a thing whose
 * name has a hyphen in it keeps its whole name. Null when the move names no thing.
 */
/** Things that can be carried on the back instead of in a hand: `slung` on the subject puts them there (render/character.ts). */
export const SLUNG = new Set(["longbow-broken", "longbow"]);

/** Is this thing on the figure's back (`slung`) rather than in a hand? */
export const slungOn = (flags: readonly string[], kind: string) => SLUNG.has(kind) && flags.includes("slung");

export const propOfMove = (move: string): { verb: string; thing: string } | null => {
  if (move in PROPS) {
    return { verb: "holds", thing: move };
  }
  const cut = move.indexOf("-");
  const verb = move.slice(0, cut);
  const thing = move.slice(cut + 1);
  return cut > 0 && PROP_VERBS.includes(verb) && thing in PROPS ? { verb, thing } : null;
};

/**
 * `left`, `right`, `front`: which way the figure faces. `near`, `far`: its
 * distance from the lens in a shot of two or more. `fg`: a dark shoulder in
 * the bottom corner that the shot is seen past. `@l`, `@c`, `@r`: the mark it
 * stands on across the room.
 */
export const SUBJECT_FLAGS = [
  "left",
  "right",
  "front",
  "silhouette",
  "lying",
  "child",
  "near",
  "far",
  "fg",
  "@l",
  "@c",
  "@r",
  // postures (engine/body.ts): sat on a kerb, sat on the floor against a wall, sat on a seat, up on the knees, sat back on the heels
  "kerb",
  "floor",
  "seat",
  "kneeling",
  "seiza",
  // views: turned well round; side on; a lens down low looking up, or up high looking down
  "three-quarter",
  "profile",
  "low",
  "high",
  // the body seen from behind, the face turned back over the shoulder to the lens
  "look-back",
  // the head alone tipped back or bowed, whatever the face is doing
  "chin-up",
  "chin-down",
  // dress (render/looks.ts): an outdoor coat over any costume; the driver bareheaded; the driver in a Hello Mart vest
  "coat",
  "nocap",
  "vest",
  // a bow carried on the back, not in a hand (SLUNG: `longbow-broken`, `longbow`); not `back`, which is a move
  "slung",
];

export const LOCATIONS: Record<string, string> = {
  office: "open-plan office at 3am",
  cathedral: "cathedral nave, stained glass over the altar",
  funeral: "the same nave in mourning, a coffin before the altar",
  coffin: "the coffin up close; its lid jumps three times as the shot opens",
  ward: "hospital ward at night",
  road: "a country road at night from its verge: moon and hills, a guard rail, poles and wires, one street lamp",
  truck: "night street, headlights coming",
  cab: "the truck's cab at night: windscreen onto a wet road in the headlights, dash glow, the wheel's rim, a tree air freshener",
  // printed pages only (src/anime/page/cabin.ts): on video they are a plain backdrop
  "cab-in":
    "inside the truck's cab at night, the lens on the dash looking back at the driver: the seat and headrest behind him, his side window with the street going by, the roof; the wheel's rim, his gloves on it and the dash with the order printer in front of him",
  "cab-in-dawn": "the same cab from the dash at dawn: a pale street going by in the side window",
  ballroom: "royal ballroom, chandeliers",
  doors: "the great doors of the ballroom",
  classroom: "an academy classroom in the afternoon: the blackboard at the left, tall windows at the right, desks along the wall",
  courtyard: "the academy courtyard under the old clock tower, the bell in its belfry",
  void: "the space between worlds",
  roses: "shoujo rose backdrop",
  gloom: "dread backdrop, falling lines",
  spotlight: "black stage, single spotlight",
  sky: "dreamy pastel sky",
  white: "white",
  black: "black",
  // the one-shot "Look Both Ways" (src/anime/manga/oneshot/plot.md); a clerk behind a counter is `far`
  konbini:
    "Hello Mart inside at night, looking south through the glass front: Register 1 on the counter with its pothos, the wall clock at 02:14, the automatic door and its chime, the magazine rack under the STAFF WANTED sign, shelves, strip lights; the crossing outside. A figure that is `far` stands behind the counter",
  "konbini-out": "Hello Mart from the street at night: the HELLO MART fascia, the lit window with the STAFF WANTED sign, the door at the west end, the kerb and the wet road",
  crossing:
    "the Sakuragi crossing at night seen from the west, north to the left: Hello Mart's lit window on the near (north) side, the zebra crossing and its signals, the side street opening to the south, lamps on a wet road",
  "crossing-dawn": "the Sakuragi crossing at dawn from the west: the sun low ahead down the road, long shadows coming back toward the lens, a pale sky",
  footbridge: "on the pedestrian footbridge at dawn: the deck and its railings running ahead, the road and the town below, a low sun",
  flat: "Hamada's one-room flat at dawn: a low table, tatami, a folded futon, the calendar still on 2019, grey light through the window",
  lift: "the lift on the 31st floor, seen from the lobby through its open doors: brushed steel, a handrail, the floor display at 31",
  dentist: "a dentist's reception by day: the counter (a `far` figure stands behind it), a row of chairs, a tooth poster, the clock at 10:00",
  "waiting-room": "the goddess's waiting room: endless white, rows of waiting chairs, a NOW SERVING board, a soft radiance",
  // the fantasy series "My Skill Is Only [Repair]?!" (src/anime/manga/harem/plan.md), drawn in src/anime/render/fantasy.ts
  "throne-room": "a long royal hall: pillars down both sides with banners, a red carpet up to a throne on three steps, open floor at the sides for the court",
  "alley-rain": "a narrow medieval alley at night in the rain: timber walls, wet cobbles, a lantern, a junk heap of barrels and broken swords against the right wall",
  "town-street": "a frontier town street by day: timber-framed houses both sides, a tavern sign, a cobbled road, a well, the palisade gate at the far end",
  "guild-hall": "the adventurers' guild: the reception counter at the right under the big sign (a `far` figure stands behind it), the quest board papered over at the left, tables with tankards",
  "mansion-ruin": "the cursed mansion from its gate under a grey sky: broken and boarded windows, a hole in the roof, the door off its hinge, cracks and ivy, a dead tree, the iron fence fallen in places",
  mansion: "the same mansion restored: glazed windows with shutters, the roof whole, the door shut, hedges and flowers, the fence upright, a clear sky",
  meadow: "the slime meadow outside the town by day: long grass and flowers, a worn track to the gate in the town wall, a big tree at the left, a fence, a sign, the mountains far off",
  "goblin-wood": "a clearing in old forest by day, trees and pines closing round it, the goblins' camp at the right: a hide tent, a totem with a horned skull, stakes, a dead fire",
  "dragon-road": "the mountain road above the town: a broad ledge under a cliff, a rope rail along the drop over a sea of cloud, pines, a wayside shrine, the range all round (`cracked` breaks the road, `burning` scorches it; the dragon stands on it unless `nodragon`)",
  "forest-road": "a dirt road through a tall forest, the canopy dark overhead, a covered wagon on the road (`nowagon` leaves it out)",
};

/**
 * An effect that lands at a moment (`impact`, `shake`, `flash`, `snap-zoom`,
 * `punch-in`, `shut`, `toll`, `chime`, `magic-circle`, `repair`, `slash`) can
 * be given its second: `impact@1.2`.
 *
 * A shot can also be an object insert, written in a `|` part of its own as the
 * manga page writes one: `object=sword-broken on=junk time=night` (`view=low`
 * too); see PAGES.md for the kinds and surfaces.
 */
export const FX: Record<string, string> = {
  "zoom-in": "slow push in",
  "zoom-out": "slow pull back",
  "snap-zoom": "crash zoom on the face",
  "pan-left": "drift left",
  "pan-right": "drift right",
  shake: "impact shake at the start",
  handheld: "a held camera: it drifts and breathes all shot",
  "punch-in": "jumps closer on the shot's turn",
  rise: "starts low and tilts up to the face",
  follow: "the camera travels with the figure the shot is about",
  whip: "whips in sideways from the last shot, smeared",
  ajar: "the doors of the `doors` set stand open a hand's width",
  closed: "the doors of the `doors` set are shut and stay shut",
  chime: "the bell of the `courtyard` set gives one small note as the shot opens, or at `chime@seconds`: a twitch of the bell and a single ring",
  stir: "the bell of the `courtyard` set rocks and creaks as the shot opens, or at `stir@seconds`: no ring and no glow, so it has not rung",
  toll: "the bell of the `courtyard` set rings as the shot opens, or at `toll@seconds`: it swings, and rings of sound spread from the tower",
  shut: "the doors of the `doors` set slam shut as the shot opens, or at `shut@seconds`",
  rumble: "constant tremble",
  tilt: "dutch angle",
  sparkle: "sparkles",
  bokeh: "soft floating lights",
  petals: "falling petals",
  roses: "rose corners",
  speedlines: "focus lines",
  focus: "manga page: focus (concentration) lines on white, aimed at the lead's face",
  speed: "manga page: parallel speed lines on white along the way the figure moves",
  beta: "beta flash, a white burst with sharp rays on solid black behind the figures (page and video)",
  gloomlines: "gloom lines hanging from the top of the frame over the set (page and video)",
  "magic-circle": "a glowing ring of runes on the floor under the figures (the middle of the floor if nobody is there), light rising from its rim; on video it turns, a pillar of light stands on it, and `magic-circle@seconds` lights it then with the figures fading in inside the pillar",
  "magic-circle-air": "a glowing ring of runes standing in the air behind the lead figure's face, turning on video",
  repair: "the [Repair] flash: rays blazing out of the thing in the lead's hand (or the hand, or the middle), a ring of light and sparkles over it; on video it strikes 0.35s in or at `repair@seconds`, and 1.15s later a sword-broken in the hand, or an object insert's sword, is sword-legendary",
  slash: "a sword's white crescent across the frame with trails and sparks; on video it sweeps across at `slash@seconds` (0.1s in without one) and is gone half a second later",
  "red-sky": "the sky above the horizon of an outdoor set turned blood red (a dark tone in print), torn bands of cloud across it",
  nowagon: "the `forest-road` set without its wagon",
  dragon: "the dragon, standing behind the cast (engine/dragon.ts): all of it in a wide shot, its head and neck come down over the cast in a closer one, its head alone in a close-up of nobody",
  "dragon-whole": "the dragon, all of it, whatever the framing",
  "dragon-loom": "the dragon's head and neck come down over the cast from the right, whatever the framing",
  "dragon-below": "the dragon's head and neck coming up from the bottom of the frame, jaws wide, at someone in the air over it (give them `aloft`)",
  "dragon-face": "the dragon's head alone, filling the frame",
  "dragon-lands": "the dragon comes down out of the sky on spread wings and lands at `dragon-lands@seconds`, dust flying",
  "dragon-roar": "the dragon throws its head up and roars from `dragon-roar@seconds`: jaws wide, wings up, rings of sound",
  "dragon-flinch": "the dragon's head jerks back at `dragon-flinch@seconds`",
  "dragon-tail": "the dragon's tail comes round across the whole frame, in front of everyone, at `dragon-tail@seconds`",
  "dragon-fire": "the dragon rears back and breathes fire from `dragon-fire@seconds`, at the lead figure (or the ground at the left)",
  "fire-cut": "the dragon's fire is cut in two at the lead figure from `fire-cut@seconds` and goes by above and below",
  "dragon-jaws": "the dragon's head comes down and its jaws open from `dragon-jaws@seconds`, the fire rising in its throat",
  "dragon-falls": "the dragon goes down from `dragon-falls@seconds` and lies, dust flying as it lands",
  "dragon-down": "the dragon lies dead",
  "dragon-meek": "the dragon stands with its head low and one torn, plastered wing held out",
  "sky-cut": "one white cut across the whole sky at `sky-cut@seconds`, the blue sky through it, and the dragon comes apart along it",
  nodragon: "no dragon in this shot",
  cracked: "the `dragon-road` set with its road broken open from where the dragon stands toward the lens",
  burning: "the `dragon-road` set scorched and lit by fires, a wall of flame along the ground behind the figures and another across the bottom of the frame",
  impact: "impact frame on the cut",
  flash: "white flash on the cut",
  fade: "fade in from black",
  whiteout: "burn out to white at the end",
  dark: "darken and vignette",
  flashback: "a memory: the picture a tone darker toward its edges and a little soft, as the manga page prints one",
  thunder: "lightning flashes",
  hearts: "floating hearts",
  freeze: "freeze frame, desaturated",
  mirror: "seen in a gilt mirror: how she learns whose face she has",
  godrays: "sunlight breaks through: shafts of light slant down from the top of the frame on any set (on `cathedral`, through its glass), easing in",
  nosign: "Hello Mart's STAFF WANTED sign is gone from the window, in every set that shows it",
  orders: "Hamada's flat: the floor strewn with unfolded orders",
  end: "to-be-continued end card",
};

export const SPECIAL_SPEAKERS: Record<string, string> = {
  NARR: "narr",
  NARRATOR: "narr",
  TAG: "tag",
  SYSTEM: "system",
  SYS: "system",
  BIG: "big",
  SFX: "sfx",
  SND: "snd",
  SOUND: "snd",
};

export const LOOKS = [
  "saintess",
  "nurse",
  "priest",
  "knight",
  "villainess",
  "officelady",
  "prince",
  "heroine",
  "duke",
  "extra",
  "cleaner",
  "wife",
  "widow",
  "mistress",
  "matriarch",
  "manager",
  "ceo",
  "butler",
  "lawyer",
  "boss",
  "doctor",
  "janitor",
  "surgeon",
  "bride",
  // Look Both Ways: a night truck driver, a night-shift convenience store clerk, the regular, a salaryman, a goddess
  "driver",
  "clerk",
  "oldman",
  "salaryman",
  "goddess",
];
