import { fractionOf, H, placeSubjects, setViewOf, W } from "../engine/layout";
import { type Build, FEMALE, headOf, stillStride } from "../engine/rig";
import { type PropAt, propsAt, type Staged, stageAt } from "../engine/stage";
import type { Framing, Shot, Subject } from "../engine/types";
import { clamp } from "../engine/util";
import { MART_INSIDE, MART_PANES } from "../render/town";
import { isCabIn } from "./cabin";
import type { PanelSpec } from "./types";

/** The part of the 1080-wide world a panel shows, in world pixels. */
export type View = { x: number; y: number; w: number; h: number };

/** A figure as the page sees it: where its face, mouth and body are, in world pixels. */
export type Figure = {
  id: string;
  staged: Staged;
  face: { x: number; y: number; r: number };
  mouth: { x: number; y: number };
  body: { x0: number; y0: number; x1: number; y1: number };
  /** where the hands are, in world pixels: words are kept off them as off faces */
  hands: { x: number; y: number; r: number }[];
  /** where the feet are on the floor */
  feet: number;
  /** the middle of the hips, in world pixels: what a chair goes under */
  hips: { x: number; y: number };
  /** -1 faces screen-left, 1 screen-right, 0 the lens */
  facing: number;
  /** a dark shoulder in the corner, not someone the panel is about */
  fg: boolean;
};

export type Plan = {
  shot: Shot;
  /** the second of the shot the still is taken at */
  t: number;
  staged: Staged[];
  figures: Figure[];
  view: View;
  /** what the hands hold, where it is */
  props: PropAt[];
};

/** What the page knows of each of the cast: its build, and whether its body is the modelled one. */
export type CastOf = (id: string) => { build: Build; modelled: boolean };

const ANYONE: CastOf = () => ({ build: FEMALE, modelled: false });

/** How much of the picture a held thing takes, in its holder's head radii: its reach about its centre, and where that centre is below the hand point. */
export const PROP_EXTENT: Record<string, { r: number; dy: number }> = {
  phone: { r: 0.8, dy: 0 },
  ring: { r: 0.55, dy: 0 },
  paper: { r: 1.35, dy: 0 },
  page: { r: 1.35, dy: 0 },
  letter: { r: 1.15, dy: 0 },
  folded: { r: 1.1, dy: 0 },
  order: { r: 1.65, dy: 0 },
  torn: { r: 1.9, dy: 1.0 },
  cap: { r: 1.4, dy: 1.1 },
  bag: { r: 1.35, dy: 1.25 },
  onigiri: { r: 0.6, dy: 0 },
  tea: { r: 0.7, dy: -0.1 },
};

/**
 * A panel is a still: every chain of faces and gestures is at its last stage,
 * so `goro(tired>shock, idle>reach)` is drawn shocked and reaching. A copy of
 * the shot, so the engine's caches of the moving shot are left alone.
 */
export const stillOf = (shot: Shot): Shot => ({
  ...shot,
  subjects: shot.subjects.map((s): Subject => {
    const expr = s.exprs?.at(-1)?.name ?? s.expr2 ?? s.expr;
    const pose = s.poses?.at(-1)?.name ?? s.pose2 ?? s.pose;
    return { id: s.id, expr, pose, flags: [...s.flags], ...(s.moves ? { moves: s.moves.map((m) => ({ ...m })) } : {}) };
  }),
});

/** A walk or a run in a still is drawn on its key pose: the contact of a walk, the drive of a run. */
const keyed = (staged: Staged[]): Staged[] => staged.map((s) => ({ ...s, ...stillStride(s) }));

const SPOKEN = new Set(["say", "think", "narr", "system"]);

/** The moment a still is taken: most of the way through the shot's last line, as the video holds it. */
const momentOf = (shot: Shot) => {
  const spoken = shot.lines.filter((l) => SPOKEN.has(l.kind));
  const pops = shot.lines.filter((l) => l.kind === "sfx" || l.kind === "big");
  let t = shot.duration * 0.7;
  const last = spoken.at(-1);
  if (last) {
    const end = Number.isFinite(last.end) ? last.end : shot.duration;
    t = last.start + 0.8 * Math.max(0, end - last.start);
  } else if (pops.length > 0) {
    t = (pops[0]?.start ?? 0) + 0.35;
  }
  return clamp(t, 0, Math.max(0, shot.duration - 0.05));
};

/** How much of a figure each framing shows, in head radii from the head's centre. */
const REACH: Record<Framing, { top: number; bottom: number; side: number }> = {
  ECU: { top: 0.75, bottom: 1.05, side: 1.35 },
  CU: { top: 1.75, bottom: 3.4, side: 2.5 },
  MS: { top: 1.85, bottom: 7.4, side: 3.1 },
  WS: { top: 2.6, bottom: 16.8, side: 3.2 },
};

/** The least of each figure a framing may lose off the bottom to make room for words: chin, chest, waist, feet. */
const KEEP: Record<Framing, number> = { ECU: 0.9, CU: 2.0, MS: 4.2, WS: 15.6 };

/**
 * What the panel is on the page, so the picture can leave room for its words:
 * its size in page pixels, how much of its top is lost to the trim, and the
 * area its balloons and boxes will want.
 */
export type Room = {
  w: number;
  h: number;
  top: number;
  text: number;
  widest: number;
  /** a band down the panel, as fractions of its width, that no face may sit in: the gutter of a spread */
  gutter?: { x0: number; x1: number };
};

/** The drawn head sits a little above the rig's head point and is 1.27 times its radius. */
const FACE_DY = -0.05;
const FACE_R = 1.32;

/** The middle of a drawn hand: past the wrist along the forearm. */
const PALM = 0.5;

const figureOf = (staged: Staged, cast: CastOf = ANYONE): Figure => {
  const { u } = staged;
  const who = cast(staged.subject.id);
  const head = headOf(staged, who.build, { back: staged.away, modelled: who.modelled });
  const sk = head.sk;
  const x = head.x;
  const y = head.y;
  const facing = staged.turn === 0 ? 0 : Math.sign(staged.turn);
  const lean = Math.abs(staged.turn) < 0.25 ? 0 : facing;
  const flip = staged.turn < 0 ? -1 : 1;
  const c = Math.cos(sk.lean);
  const sn = Math.sin(sk.lean);
  const world = (hx: number, hy: number) => ({ x: staged.x + flip * u * (hx * c - hy * sn), y: staged.y + sk.drop * u + u * (hx * sn + hy * c) });
  const hands = [sk.left, sk.right].map((arm) => {
    const f = Math.atan2(arm.hand.y - arm.elbow.y, arm.hand.x - arm.elbow.x);
    const p = world(arm.hand.x + Math.cos(f) * PALM, arm.hand.y + Math.sin(f) * PALM);
    return { ...p, r: 0.75 * u };
  });
  const feet = staged.y + (who.build.floorY + sk.drop) * u;
  const hips = sk.flat ? world(sk.flat.hips.x, sk.flat.hips.y) : world(0, who.build.hipY);
  const xs = [x - 2.6 * u, x + 2.6 * u, ...hands.map((h) => h.x)];
  if (sk.flat) {
    for (const leg of sk.flat.legs) {
      xs.push(world(leg.knee.x, leg.knee.y).x, world(leg.toe.x, leg.toe.y).x);
    }
  }
  return {
    id: staged.subject.id,
    staged,
    face: { x: x + lean * u * 0.08 * head.k, y: y + FACE_DY * u * head.k, r: FACE_R * u * head.k },
    mouth: { x: x + lean * u * 0.32 * head.k, y: y + 0.66 * u * head.k },
    body: { x0: Math.min(...xs), y0: y + 1.2 * u, x1: Math.max(...xs), y1: Math.max(y + 2 * u, feet + 0.8 * u) },
    hands,
    feet,
    hips,
    facing: staged.away && !staged.subject.flags.includes("look-back") ? -facing : facing,
    fg: staged.subject.flags.includes("fg"),
  };
};

/** The still's moment, stepped back if someone has already walked out of the frame by then. */
const settleTime = (shot: Shot, wanted: number) => {
  let t = wanted;
  for (let i = 0; i < 12; i += 1) {
    if (!stageAt(shot, t).some((s) => s.hidden)) {
      return t;
    }
    t = Math.max(0, t - shot.duration / 12);
  }
  return wanted;
};

/**
 * In a wide panel two people a phone's width apart would sit in a crowd of
 * empty set: they are moved apart along the same floor so the pair fills the
 * panel; in a tall narrow one they close up a little.
 */
const spreadFor = (figures: Figure[], aspect: number, framing: Framing) => {
  const cast = figures.filter((f) => !f.fg);
  if (cast.length < 2) {
    return 1;
  }
  const xs = cast.map((f) => f.staged.x);
  const span = Math.max(...xs) - Math.min(...xs);
  if (span < 1) {
    return 1;
  }
  const reach = REACH[framing];
  const u = Math.max(...cast.map((f) => f.staged.u));
  const tall = (reach.top + reach.bottom) * u;
  const wanted = 0.66 * aspect * tall - 2 * reach.side * u;
  return clamp(wanted / span, aspect < 0.8 ? 0.8 : 1, 2.1);
};

const spread = (staged: Staged[], k: number): Staged[] => {
  if (k === 1) {
    return staged;
  }
  const cast = staged.filter((s) => !s.subject.flags.includes("fg"));
  const mid = cast.reduce((sum, s) => sum + s.x, 0) / Math.max(1, cast.length);
  return staged.map((s) => (s.subject.flags.includes("fg") ? s : { ...s, x: mid + (s.x - mid) * k }));
};

/** The smallest view of the panel's shape that holds the box, with the room left over put where it reads best. */
const fitBox = (box: { x0: number; y0: number; x1: number; y1: number }, aspect: number, lead: number, headroom: number): View => {
  const bw = box.x1 - box.x0;
  const bh = box.y1 - box.y0;
  let w = bw;
  let h = bw / aspect;
  if (h < bh) {
    h = bh;
    w = bh * aspect;
  }
  w *= 1.04;
  h *= 1.04;
  const extraX = w - bw;
  const extraY = h - bh;
  // a lone figure looks into the open side of the frame
  const x = box.x0 - extraX * (0.5 - 0.16 * lead);
  // a little air over the head; the rest of the room goes to the body below
  const y = box.y0 - Math.min(extraY * 0.4, headroom);
  return { x, y, w, h };
};

/** Bands a frame edge must not cut a face along: brows to chin from above, crown to mouth from below. */
const guardHeads = (view: View, figures: Figure[], framing: Framing): View => {
  const v = { ...view };
  for (const f of figures) {
    if (f.fg) {
      continue;
    }
    const { x, y, r } = f.face;
    const u = r / FACE_R;
    const across = x > v.x + r * 0.3 && x < v.x + v.w - r * 0.3;
    if (!across) {
      continue;
    }
    const top = v.y;
    // an edge across the eyes or mouth: lift it clear of the crown, or (in an extreme close-up) to the forehead
    if (top > y - 0.35 * u && top < y + 1.15 * u) {
      v.y = framing === "ECU" ? y - 0.55 * u : y - FACE_R * u - 0.25 * u;
    }
    const bottom = v.y + v.h;
    if (bottom > y - 0.9 * u && bottom < y + 1.2 * u) {
      v.y = y + 1.45 * u - v.h;
    }
  }
  for (const f of figures) {
    if (f.fg) {
      continue;
    }
    const { x, r } = f.face;
    // a side edge through a face: take in the whole face, or leave it out if that is nearer
    const leftCut = x - r < v.x && x + r > v.x;
    const rightCut = x - r < v.x + v.w && x + r > v.x + v.w;
    if (leftCut && !rightCut) {
      const takeIn = v.x - (x - r * 1.05);
      v.x -= Math.min(takeIn, v.w * 0.25);
    } else if (rightCut && !leftCut) {
      const takeIn = x + r * 1.05 - (v.x + v.w);
      v.x += Math.min(takeIn, v.w * 0.25);
    }
  }
  return v;
};

/** Where the world has a set painted: a view is kept inside it top to bottom. */
const WORLD_TOP = -260;
const WORLD_BOTTOM = H + 260;

const keepInWorld = (v: View): View => {
  const out = { ...v };
  if (out.h >= WORLD_BOTTOM - WORLD_TOP) {
    out.y = (WORLD_TOP + WORLD_BOTTOM - out.h) / 2;
  } else {
    out.y = clamp(out.y, WORLD_TOP, WORLD_BOTTOM - out.h);
  }
  return out;
};

/**
 * Plan a panel's picture: the still, where everyone stands in it, and the
 * view of the world the panel shows. By default the view is the smallest one
 * of the panel's shape that shows what the shot's framing promises of every
 * figure (an eye line for an ECU, head and shoulders for a CU, waist up for a
 * MS, head to foot for a WS), with a little headroom and the lone figure's
 * open side in front of it, and no frame edge across a face. The writer can
 * push it closer (`zoom=1.4`), pull it wider (`zoom=0.8`), or centre it on
 * someone (`focus=mina`) or a point (`focus=0.3,0.4`).
 */
/** A figure's head radius times its distance from the lens, in world pixels and metres: the sets' lens (focal 2380) on a head of about 0.106 m. */
const HEAD_DEPTH = 252;

/**
 * Outside Hello Mart (`konbini-out`) a figure standing back (`far`) is in
 * the shop: moved straight back from where it stood to a metre behind the
 * glass, smaller and higher toward the horizon as the lens has it, and across
 * to the middle of the nearest pane, so no mullion or the sign falls over the
 * face. The set's glass and the rack along it are then drawn over it.
 */
const insideShop = (staged: Staged[], shot: Shot): Staged[] => {
  if (shot.location !== "konbini-out" || !staged.some((s) => s.subject.flags.includes("far"))) {
    return staged;
  }
  const room = setViewOf(shot, placeSubjects(shot));
  const scale = room?.scale ?? 1;
  // set pixels to world pixels and back
  const toWorld = (x: number, y: number) => (room ? { x: room.toX + (x - room.fromX) * scale, y: room.toY + (y - room.fromY) * scale } : { x, y });
  const toSet = (x: number, y: number) => (room ? { x: room.fromX + (x - room.toX) / scale, y: room.fromY + (y - room.toY) / scale } : { x, y });
  return staged.map((s) => {
    if (!s.subject.flags.includes("far")) {
      return s;
    }
    const at = toSet(s.x, s.y);
    const u = s.u / scale;
    const z = HEAD_DEPTH / u;
    const f = z / MART_INSIDE;
    const across = ((at.x - 540) * z) / 2380;
    const pane = MART_PANES.reduce((best, c) => (Math.abs(c - across) < Math.abs(best - across) ? c : best), MART_PANES[0] ?? 0);
    const moved = toWorld(540 + (pane * 2380) / MART_INSIDE, 930 + (at.y - 930) * f);
    return { ...s, x: moved.x, y: moved.y, u: s.u * f };
  });
};

export const planPanel = (source: Shot, spec: PanelSpec, aspect: number, room?: Room, castOf: CastOf = ANYONE): Plan => {
  const shot = stillOf(source);
  const t = settleTime(shot, spec.at ?? momentOf(shot));
  const base = keyed(stageAt(shot, t).filter((s) => !s.hidden));
  // two people whose hands meet (one holds the other's face, or grabs the other's collar) stay at arm's length
  const touching = base.length > 1 && base.some((s) => s.gesture === "cradle" || s.gesture === "collar" || s.gesture === "grab" || s.subject.pose === "collar");
  const k = touching ? 1 : spreadFor(base.map((s) => figureOf(s, castOf)), aspect, shot.framing);
  const staged = grounded(insideShop(spread(base, k), shot), castOf);
  const figures = staged.map((s) => figureOf(s, castOf));
  const props = propsAt(shot, t, staged, (id) => castOf(id).build, (id) => castOf(id).modelled);
  const reach = REACH[shot.framing];
  const cast = figures.filter((f) => !f.fg);
  let view: View;
  if (cast.length === 0) {
    // nobody in it: a view of the set around its horizon, as much of it as a phone frame shows
    const area = W * W * 1.25;
    const w = Math.min(Math.sqrt(area * aspect), W * 2.4);
    const h = Math.min(w / aspect, H + 400);
    view = { x: W / 2 - (h * aspect) / 2, y: 930 - h * 0.55, w: h * aspect, h };
  } else {
    const box = { x0: Number.POSITIVE_INFINITY, y0: Number.POSITIVE_INFINITY, x1: Number.NEGATIVE_INFINITY, y1: Number.NEGATIVE_INFINITY };
    for (const f of cast) {
      const u = f.staged.u;
      const { x } = f.staged;
      const y = f.face.y;
      box.x0 = Math.min(box.x0, x - reach.side * u);
      box.x1 = Math.max(box.x1, x + reach.side * u);
      box.y0 = Math.min(box.y0, y - reach.top * u);
      // a wide shot shows the feet, wherever they are: a figure sat on the floor has its feet nearer its head
      box.y1 = Math.max(box.y1, shot.framing === "WS" ? Math.min(y + reach.bottom * u, f.feet + 0.9 * u) : y + reach.bottom * u);
      if (shot.framing === "WS") {
        box.x0 = Math.min(box.x0, f.body.x0 - 0.4 * u);
        box.x1 = Math.max(box.x1, f.body.x1 + 0.4 * u);
      }
    }
    // a hand out to the side at the height the framing shows (pointing, held out) is kept in the picture
    for (const f of cast) {
      for (const h of f.hands) {
        if (shot.framing !== "WS" && shot.framing !== "ECU" && h.y > box.y0 && h.y < box.y1) {
          box.x0 = Math.min(box.x0, h.x - h.r * 1.6);
          box.x1 = Math.max(box.x1, h.x + h.r * 1.6);
        }
      }
    }
    const lone = cast.length === 1 ? (cast[0]?.facing ?? 0) : 0;
    const u = Math.max(...cast.map((f) => f.staged.u));
    view = fitBox(box, aspect, lone, 1.1 * u);
  }
  const insert = insertView(spec, figures, props, aspect);
  if (insert) {
    // an insert stays on the hands even below the painted set: a lap is close enough that the floor runs on
    return { shot, t, staged, figures, view: insert, props };
  }
  if (room && cast.length > 0 && spec.zoom === undefined && spec.focus === undefined) {
    if (room.top > 0) {
      view = clearTrim(view, cast, shot.framing, room);
    }
    if (room.text > 0) {
      view = roomForWords(view, cast, shot.framing, room);
    }
  }
  view = override(view, spec, figures);
  view = guardHeads(view, figures, shot.framing);
  if (room?.gutter) {
    view = clearGutter(view, cast, room.gutter);
  }
  // (the cab's inside is built round the driver, so it runs on wherever he sits; a driver sat low in a close-up would
  // otherwise be pushed into the panel's foot)
  if (!isCabIn(shot.location)) {
    view = keepInWorld(view);
  }
  const cornered = pastInCorner(staged, view, spec, castOf);
  const { staged: placed, props: carried } = atFraction(cornered, props, view, castOf);
  if (placed !== staged) {
    return { shot, t, staged: placed, figures: placed.map((s) => figureOf(s, castOf)), view, props: carried };
  }
  return { shot, t, staged, figures, view, props };
};

/** A build this short (in head radii, to the floor) is a child's: shorter than any grown look by some way. */
const CHILD_FLOOR = 12;
/** Postures that take the feet off the standing floor: a child among them is not stood on it. */
const OFF_FLOOR = ["kerb", "floor", "seat", "kneeling", "seiza", "lying", "fg"];

/**
 * The staging lines heads up, not feet, which a grown cast of a height can bear; a child's build (`elowen-child`)
 * is so much shorter that it would stand in the air. A standing child is let down onto the floor the others stand
 * on, or, alone, onto the floor a grown woman stood in that place would stand on.
 */
const grounded = (staged: Staged[], castOf: CastOf): Staged[] => {
  const standing = (s: Staged) => !s.subject.flags.some((f) => OFF_FLOOR.includes(f));
  const short = (s: Staged) => castOf(s.subject.id).build.floorY < CHILD_FLOOR;
  if (!staged.some((s) => short(s) && standing(s))) {
    return staged;
  }
  const grown = staged.filter((s) => standing(s) && !short(s)).map((s) => figureOf(s, castOf).feet);
  return staged.map((s) => {
    if (!(short(s) && standing(s))) {
      return s;
    }
    const feet = figureOf(s, castOf).feet;
    const floor = grown.length > 0 ? grown.reduce((a, b) => a + b, 0) / grown.length : feet + (FEMALE.floorY - castOf(s.subject.id).build.floorY) * s.u;
    return { ...s, y: s.y + floor - feet };
  });
};

/**
 * A figure marked at a fraction across (`@0.62`) stands there across the panel, its face on that line, once the
 * panel is framed on everyone; what it holds goes with it.
 */
const atFraction = (staged: Staged[], props: PropAt[], view: View, castOf: CastOf) => {
  const moves = new Map<Staged, number>();
  for (const s of staged) {
    const across = fractionOf(s.subject);
    if (across !== undefined && !s.subject.flags.includes("fg")) {
      moves.set(s, view.x + view.w * across - figureOf(s, castOf).face.x);
    }
  }
  if (moves.size === 0) {
    return { staged, props };
  }
  // by subject: a prop's holder is the figure as it was staged
  const moved = new Map<Subject, { to: Staged; dx: number }>();
  const out = staged.map((s) => {
    const dx = moves.get(s);
    if (dx === undefined) {
      return s;
    }
    const next = { ...s, x: s.x + dx };
    moved.set(s.subject, { to: next, dx });
    return next;
  });
  const carried = props.map((p) => {
    const move = moved.get(p.holder.subject);
    if (!move) {
      return p;
    }
    const { dx } = move;
    return {
      ...p,
      x: p.x + dx,
      holder: move.to,
      ...(p.grip ? { grip: { x: p.grip.x + dx, y: p.grip.y } } : {}),
      ...(p.grips ? { grips: p.grips.map((g) => ({ x: g.x + dx, y: g.y })) } : {}),
    };
  });
  return { staged: out, props: carried };
};

/**
 * A figure seen past (`fg`) is a shoulder in the near corner of whatever the
 * frame holds. The slot it is given is the wide one's, so a frame fitted to
 * someone else (a tall panel, a wide shot) can leave it outside: then it is
 * brought into the corner on its side, at a size the panel can hold. The
 * driver seen from his own seat (`fg` at the `wheel`, through the
 * `windscreen` or in the `cab`) always sits there, in the right-hand corner,
 * since the wheel is on the right, unless he is marked `@l`. So is one whose
 * head would fill a fifth of the frame, or that a wide frame leaves near its
 * middle. A mark on the shoulder (`@l`, `@r`) picks the corner.
 */
const pastInCorner = (staged: Staged[], view: View, spec: PanelSpec, castOf: CastOf): Staged[] => {
  let moved = false;
  const out = staged.map((s) => {
    if (!s.subject.flags.includes("fg")) {
      return s;
    }
    const seat = s.subject.pose === "wheel" && (spec.windscreen || spec.shot.location === "cab");
    const f = figureOf(s, castOf);
    const inside = f.face.x > view.x && f.face.x < view.x + view.w && f.face.y > view.y && f.face.y < view.y + view.h;
    // a shoulder that fills the frame (a wide slot's shoulder in a view closed on someone small and far) is no corner
    const huge = s.u > 0.2 * Math.min(view.w, view.h * 1.1);
    // ...and one left in the middle of a frame much wider than the slot's is no corner either
    const cornered = Math.abs(f.face.x - (view.x + view.w / 2)) > view.w * 0.22;
    if (inside && !seat && !huge && cornered) {
      return s;
    }
    moved = true;
    let side = Math.sign(f.face.x - (view.x + view.w / 2)) || 1;
    if (seat) {
      side = s.subject.flags.includes("@l") ? -1 : 1;
    } else if (s.subject.flags.includes("@l") || s.subject.flags.includes("@r")) {
      // a mark on the shoulder says which corner it is in
      side = s.subject.flags.includes("@l") ? -1 : 1;
    }
    const u = (seat ? 0.12 : 0.13) * Math.min(view.w, view.h * 1.1);
    const want = { x: view.x + view.w * (0.5 + side * (seat ? 0.33 : 0.36)), y: view.y + view.h * (seat ? 0.64 : 0.82) };
    const sized = { ...s, u };
    const g = figureOf(sized, castOf);
    return { ...sized, x: sized.x + want.x - g.face.x, y: sized.y + want.y - g.face.y };
  });
  return moved ? out : staged;
};

/**
 * An insert: a close-up of hands and what they hold (or of the chest, where a
 * name badge or a patch is), with no face in it. The view is fitted to the
 * hands; a face that would come into it is not taken in, as a close-up's is,
 * but put out: the top edge goes under the chin, or the frame slides off the
 * face sideways, whichever moves it less.
 */
const insertView = (spec: PanelSpec, figures: Figure[], props: PropAt[], aspect: number): View | null => {
  const ins = spec.insert;
  if (!ins) {
    return null;
  }
  const cast = figures.filter((f) => !f.fg);
  const named = ins.who ?? (typeof spec.focus === "string" ? spec.focus : undefined);
  const who = cast.find((f) => f.id === named) ?? cast[0];
  if (!who) {
    return null;
  }
  const u = who.staged.u;
  const box = { x0: Number.POSITIVE_INFINITY, y0: Number.POSITIVE_INFINITY, x1: Number.NEGATIVE_INFINITY, y1: Number.NEGATIVE_INFINITY };
  const take = (x: number, y: number, r: number) => {
    box.x0 = Math.min(box.x0, x - r);
    box.x1 = Math.max(box.x1, x + r);
    box.y0 = Math.min(box.y0, y - r);
    box.y1 = Math.max(box.y1, y + r);
  };
  if (ins.on === "chest") {
    // the breast of the jacket on the side the figure faces (its left breast, turned a little to us), where a badge or a patch is sewn
    const side = who.facing === 0 ? 1 : who.facing;
    take(who.face.x + side * u * 0.55, who.face.y + u * 3.3, u * 1.05);
  } else {
    const held = props.filter((p) => p.holder.subject.id === who.id);
    for (const p of held) {
      const e = PROP_EXTENT[p.kind] ?? { r: 1, dy: 0 };
      take(p.x, p.y + e.dy * p.u, e.r * p.u);
    }
    const near = (h: { x: number; y: number }) => held.length === 0 || held.some((p) => Math.hypot(p.x - h.x, p.y - h.y) < u * 4.5);
    const hands = who.hands.filter(near);
    const [a, b] = who.hands;
    // two hands far apart (one on the wheel, one hanging) frame the one that is doing something
    const both = a && b && Math.hypot(a.x - b.x, a.y - b.y) < u * 7;
    const lead = [...who.hands].sort((p, q) => p.y - q.y)[0];
    for (const h of held.length > 0 || both ? hands : lead ? [lead] : []) {
      take(h.x, h.y, h.r * 1.2);
    }
  }
  if (!Number.isFinite(box.x0)) {
    return null;
  }
  const pad = u * 0.9;
  let v = fitBox({ x0: box.x0 - pad, y0: box.y0 - pad, x1: box.x1 + pad, y1: box.y1 + pad }, aspect, 0, 0);
  // centre the hands: an insert has no lead room and no headroom
  v = { ...v, y: (box.y0 + box.y1) / 2 - v.h / 2 };
  const zoom = spec.zoom ?? 1;
  // closer on the middle, or on a point of the insert (`focus=0.4,0.3`: a badge on one side of the chest)
  const at = typeof spec.focus === "object" ? spec.focus : { x: 0.5, y: 0.5 };
  if (zoom !== 1 || at.x !== 0.5 || at.y !== 0.5) {
    const cx = v.x + v.w * at.x;
    const cy = v.y + v.h * at.y;
    v = { x: cx - v.w / zoom / 2, y: cy - v.h / zoom / 2, w: v.w / zoom, h: v.h / zoom };
  }
  for (const f of cast) {
    const r = f.face.r * 1.12;
    const { x, y } = f.face;
    const inView = x + r > v.x && x - r < v.x + v.w && y + r > v.y && y - r < v.y + v.h;
    if (!inView) {
      continue;
    }
    const down = y + r - v.y;
    const left = x + r - v.x;
    const right = v.x + v.w - (x - r);
    const move = Math.min(down, left, right);
    if (move === down) {
      v = { ...v, y: v.y + down };
    } else if (move === left) {
      v = { ...v, x: v.x + left };
    } else {
      v = { ...v, x: v.x - right };
    }
  }
  return v;
};

/** How far a spread's frame may come in to open a gap between two faces wide enough for the gutter. */
const GUTTER_ZOOM = 1.35;

/**
 * A spread's gutter runs down the middle of the picture; nobody's face may
 * sit in it. Two faces put the gutter between them, one on each page, the
 * frame coming in a little if they stand too close; otherwise the view
 * slides so the gutter falls in the gap nearest it.
 */

const clearGutter = (view: View, cast: Figure[], gutter: { x0: number; x1: number }): View => {
  const faces = cast.map((f) => ({ x0: (f.face.x - f.face.r * 1.15 - view.x) / view.w, x1: (f.face.x + f.face.r * 1.15 - view.x) / view.w })).sort((a, b) => a.x0 - b.x0);
  const hit = faces.some((f) => f.x1 > gutter.x0 && f.x0 < gutter.x1);
  if (!hit) {
    return view;
  }
  const need = gutter.x1 - gutter.x0;
  const middle = (gutter.x0 + gutter.x1) / 2;
  // faces either side of the spine is a spread's own picture: the widest gap between two faces goes to the gutter,
  // the frame coming in a little if that gap is too narrow for it
  let inner: { a: number; b: number } | null = null;
  let reached: number | null = null;
  // the faces themselves, without the hair's margin: two people this close are nose to nose across the spine
  const bare = cast.map((f) => ({ x0: (f.face.x - f.face.r - view.x) / view.w, x1: (f.face.x + f.face.r - view.x) / view.w })).sort((a, b) => a.x0 - b.x0);
  for (const f of bare) {
    if (reached !== null && (inner === null || f.x0 - reached > inner.b - inner.a)) {
      inner = { a: reached, b: f.x0 };
    }
    reached = reached === null ? f.x1 : Math.max(reached, f.x1);
  }
  if (inner && inner.b > inner.a) {
    const zoom = Math.max(1, (need * 1.1) / (inner.b - inner.a));
    if (zoom <= GUTTER_ZOOM) {
      const centre = view.x + ((inner.a + inner.b) / 2) * view.w;
      const w = view.w / zoom;
      const h = view.h / zoom;
      return { x: centre - middle * w, y: view.y + (view.h - h) * 0.25, w, h };
    }
  }
  let best: number | null = null;
  let edge = -0.5;
  for (const [i, f] of [...faces, { x0: 1.5, x1: 1.5 }].entries()) {
    const gap = f.x0 - edge;
    if (gap >= need * 1.1) {
      // put the gutter as near the middle of this gap as it can go
      const centre = Math.max(edge + need / 2, Math.min(f.x0 - need / 2, middle));
      const shift = (edge + f.x0) / 2;
      const want = i === 0 || i === faces.length ? centre : shift;
      if (best === null || Math.abs(want - middle) < Math.abs(best - middle)) {
        best = want;
      }
    }
    edge = Math.max(edge, f.x1);
  }
  if (best === null) {
    return view;
  }
  return { ...view, x: view.x + (best - middle) * view.w };
};

/**
 * A panel that bleeds off the top of the page loses its top to the trim: the
 * heads are brought down below it, sliding the picture or pulling back.
 */
const clearTrim = (view: View, cast: Figure[], framing: Framing, room: Room): View => {
  let v = { ...view };
  const crown = Math.min(...cast.map((f) => f.face.y - f.face.r * 1.4));
  const keep = Math.max(...cast.map((f) => f.face.y + KEEP[framing] * (f.face.r / FACE_R)));
  for (let i = 0; i < 6; i += 1) {
    const s = room.w / v.w;
    const short = (room.top + 16) / s - (crown - v.y);
    if (short <= 1) {
      break;
    }
    const slide = Math.min(short, Math.max(0, v.y + v.h - keep));
    if (slide > 1) {
      v = { ...v, y: v.y - slide };
      continue;
    }
    const grow = Math.min(1.2, 1 + short / v.h);
    const cx = v.x + v.w / 2;
    const bottom = v.y + v.h;
    v = { x: cx - (v.w * grow) / 2, y: bottom - v.h * grow, w: v.w * grow, h: v.h * grow };
  }
  return v;
};

/**
 * An artist who knows a panel will carry words leaves them a patch of sky:
 * if the open space over the heads (or beside them, in a wide panel) is too
 * small for the panel's balloons, the picture first slides down, losing body
 * off the bottom but never more than the framing has to keep, then pulls back.
 */
const roomForWords = (view: View, cast: Figure[], framing: Framing, room: Room): View => {
  let v = { ...view };
  const headTop = Math.min(...cast.map((f) => f.face.y - f.face.r * 1.35));
  const keep = Math.max(...cast.map((f) => f.face.y + KEEP[framing] * (f.face.r / FACE_R)));
  const left = Math.min(...cast.map((f) => f.face.x - f.face.r * 1.2));
  const right = Math.max(...cast.map((f) => f.face.x + f.face.r * 1.2));
  const need = room.text * 1.5;
  const tall = room.widest * 0.8;
  const free = (w: View) => {
    const s = room.w / w.w;
    const band = Math.max(0, (headTop - w.y) * s - room.top);
    // a band over the heads only counts if the biggest balloon is not taller than it
    const top = band >= tall ? band * room.w * 0.9 : 0;
    // a strip beside the heads only counts if the widest balloon fits in it
    const gap = Math.max(left - w.x, w.x + w.w - right) * s;
    const side = gap >= room.widest * 1.15 ? gap * room.h * 0.75 : 0;
    return Math.max(top, side);
  };
  for (let i = 0; i < 8 && free(v) < need; i += 1) {
    const s = room.w / v.w;
    const band = Math.max(need / (room.w * 0.9), tall) + room.top;
    const short = band / s - (headTop - v.y);
    const slide = Math.min(Math.max(0, short), Math.max(0, v.y + v.h - keep));
    if (slide > 1) {
      v = { ...v, y: v.y - slide };
      continue;
    }
    // nothing left to lose at the bottom: pull back, holding the bottom edge
    const grow = Math.min(1.25, 1 + short / v.h);
    if (grow <= 1.001) {
      break;
    }
    const cx = v.x + v.w / 2;
    const bottom = v.y + v.h;
    v = { x: cx - (v.w * grow) / 2, y: bottom - v.h * grow, w: v.w * grow, h: v.h * grow };
    if (v.w > view.w * 1.7) {
      break;
    }
  }
  return v;
};

const override = (view: View, spec: PanelSpec, figures: Figure[]): View => {
  const zoom = spec.zoom ?? 1;
  let cx = view.x + view.w / 2;
  let cy = view.y + view.h / 2;
  const focus = spec.focus;
  if (typeof focus === "string") {
    const who = figures.find((f) => f.id === focus);
    if (who) {
      cx = who.face.x;
      cy = who.face.y + who.face.r * 0.6;
    }
  } else if (focus) {
    cx = view.x + view.w * focus.x;
    cy = view.y + view.h * focus.y;
  }
  if (zoom === 1 && !focus) {
    return view;
  }
  const w = view.w / zoom;
  const h = view.h / zoom;
  if (!focus) {
    // closer with no point named: hold the top of the frame where it was, so heads stay in
    return { x: cx - w / 2, y: view.y + (view.h - h) * 0.2, w, h };
  }
  return { x: cx - w / 2, y: cy - h / 2, w, h };
};

/** Where a world point lands on the page, for a panel whose picture fills `box`. */
export const toPage = (view: View, box: { x: number; y: number; w: number; h: number }) => {
  const s = box.w / view.w;
  return (x: number, y: number) => ({ x: box.x + (x - view.x) * s, y: box.y + (y - view.y) * s });
};
