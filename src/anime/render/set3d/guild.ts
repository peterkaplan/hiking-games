import { rng, TAU } from "../../engine/util";
import { FONT_IMPACT } from "../text";
import { captureItem, lens, light3, setMat, type ToneName, type V3 } from "../town";
import type { SetRig } from "./port";
import { box, decal, drum, flatDisc, type Hole, headOf, holeOutline, lathe, poly, quad, type Room, rod } from "./room-kit";

/**
 * THE ADVENTURERS' GUILD OF FERNWICK, in 3D (episode 2 of "My Skill Is Only
 * [Repair]?!" is shot in it from every side). One timber hall in warm
 * daylight: plank floor, posts and beams, plaster between the timbers, tall
 * round-headed windows down the left wall with the sun coming through them,
 * iron lanterns hung from the beams. The reception counter stands across the
 * right of the set's own view under the big sign, the shelves of ledgers and
 * the guildmaster's door behind it; the quest board is on the back wall at the
 * left; round tables with stools and tankards stand down the left of the hall,
 * a fireplace in the right wall, the street doors in the near wall behind the
 * set's own lens (for the reverses).
 *
 * Its pieces stand where fantasy.ts's guildHall draws them (that 2D set is the
 * manga's and stays as it is: its measures are repeated here by hand). Metres
 * in town.ts's frame: x to the right of the set's own lens, y up, z away from
 * it. Material scopes name what each piece is made of; GUILD_RIG paints them.
 */

type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void;

// ---------------------------------------------------------------- the hall's measures

/** fantasy.ts's GUILD: the left wall, the back, the ceiling */
const L = -5.5;
/**
 * The right wall stands further out than the 2D set's (5.0, out of its frame): the lens of a two-shot across the
 * counter swung round to the hall's right side to look back past the pair at the quest board, up to 7.2 m out, before
 * camera.ts kept its lens inside the room a set gives (GUILD_ROOM below, marks.ts).
 */
const R = 7.8;
const B = 7.2;
const CEIL = 4.4;
/** the street wall, behind the set's own lens (the 2D set never saw it) */
const F = -6.0;
/** the underside of the beams across the hall */
const BEAM = 4.12;
/** the beams across the hall, every 1.5 m (as the 2D set's) */
const BEAMS = [-4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6];
/** fantasy.ts's GUILD_COUNTER: the reception counter, its front at z0 and its staff side at z1 */
const COUNTER = { x0: -0.4, x1: 3.6, z0: 4.5, z1: 5.0, top: 1.05 };
/** the hanging sign over the counter: across, up, and how far out from the back wall it hangs */
const SIGN = { x0: -0.6, x1: 3.6, y0: 1.95, y1: 2.5, z: B - 0.5 };
/** the quest board on the back wall, and its header */
const QUEST = { x0: -4.6, x1: -1.2, y0: 0.7, y1: 2.0, top: 2.4 };
/** the guildmaster's door in the back wall, behind the counter */
const MASTER_DOOR = { x0: 3.8, x1: 4.7, h: 2.0 };

/**
 * Where people stand in the hall, in the set's own view (town metres): the action is centred a step in front of the
 * counter's left end, so blocking's marks put `far` 1.4 m deeper (behind the counter, z 5.4: between its staff side
 * and the shelves), `near` 0.9 m toward the lens, and @l / @r 0.9 m either side (Kaito left of the counter's end,
 * Elowen at it on the right).
 */
export const GUILD_MARKS = { focus: [0, 4.0] as [number, number], lane: 1.2, near: [0, 3.0] as [number, number], far: [0, 5.4] as [number, number] };

/** A stool's seat: its underside, its top, its radius. */
const STOOL = { seat: 0.42, top: 0.46, r: 0.19 };
/** The nearest table at the left, the big man's (the 2D set's), and the stool on its wall side, from its middle. */
const BIG_TABLE = { x: -4.2, z: 2.8 };
const BIG_STOOL: [number, number] = [-0.85, 0.1];
/**
 * Where the big man sits (town metres) and the top of what he sits on: the stool on the wall side of his table, so
 * that sat on it he faces across the table toward the counter and the middle of the hall. Blocking sits whoever is
 * written `seat` there (marks.ts `spots.seat`), at the stool's own height, with nothing drawn under him.
 */
export const GUILD_SEAT = { x: BIG_TABLE.x + BIG_STOOL[0], z: BIG_TABLE.z + BIG_STOOL[1], top: STOOL.top };

/** How far the chimney breast stands out from the right wall, its mantel's front (fireplace() below). */
const HEARTH_OUT = 0.84;
/** How far clear of a wall, or of the chimney breast, a lens stands (m). */
const LENS_CLEAR = 0.5;
/**
 * Where a lens may stand on the hall's floor (town metres, x then z): inside the four walls, clear of them and of the
 * chimney breast on the right wall (the whole right side is kept that far in, so no lens stands in the fireplace).
 */
export const GUILD_ROOM = { x0: L + LENS_CLEAR, x1: R - HEARTH_OUT - LENS_CLEAR, z0: F + LENS_CLEAR, z1: B - LENS_CLEAR };

// ---------------------------------------------------------------- walls

/** A wall of the hall as someone inside facing it sees it: `o` its foot at its left end, `a` along it to the right, `n` out of it into the hall. */
type Wall = { o: V3; a: V3; n: V3; len: number };

const BACK: Wall = { o: [L, 0, B], a: [1, 0, 0], n: [0, 0, -1], len: R - L };
const RIGHT: Wall = { o: [R, 0, B], a: [0, 0, -1], n: [-1, 0, 0], len: B - F };
const NEAR: Wall = { o: [R, 0, F], a: [-1, 0, 0], n: [0, 0, 1], len: R - L };
const LEFT: Wall = { o: [L, 0, F], a: [0, 0, 1], n: [1, 0, 0], len: B - F };

/** A point `s` along a wall, `y` up it and `d` out from it into the hall. */
const wp = (w: Wall, s: number, y: number, d = 0): V3 => [w.o[0] + w.a[0] * s + w.n[0] * d, y, w.o[2] + w.a[2] * s + w.n[2] * d];

/** A face flat on a wall, `d` out from it. */
const wquad = (w: Wall, s0: number, s1: number, y0: number, y1: number, d: number, tone: ToneName = "mid") => quad(wp(w, s0, y0, d), wp(w, s1, y0, d), wp(w, s1, y1, d), wp(w, s0, y1, d), tone);

/** A block standing on a wall: s0 to s1 along it, y0 to y1 up it, d0 to d1 out from it. */
const wbox = (w: Wall, s0: number, s1: number, y0: number, y1: number, d0: number, d1: number, tone: ToneName = "mid") => {
  const p = wp(w, s0, y0, d0);
  const q = wp(w, s1, y1, d1);
  box([Math.min(p[0], q[0]), Math.max(p[0], q[0])], [y0, y1], [Math.min(p[2], q[2]), Math.max(p[2], q[2])], tone);
};

/** A picture on a wall, `d` out from it: its top-left corner at (s0, top), across to s1, down to `bottom`. */
const wdecal = (w: Wall, s0: number, s1: number, top: number, bottom: number, d: number, draw: Paint, perMetre = 240) => {
  decal(wp(w, s0, top, d), [w.a[0] * (s1 - s0), 0, w.a[2] * (s1 - s0)], [0, bottom - top, 0], draw, perMetre);
};

/** A flat shape on a wall: its outline in (s, y), `d` out. */
const wpoly = (w: Wall, pts: [number, number][], d: number, tone: ToneName = "mid") => poly(pts.map(([s, y]) => wp(w, s, y, d)), tone);

/** A wall from one corner to the other (a little past each, so no sun creeps in where two meet), cut by its openings. */
const holed = (w: Wall, holes: Hole[], tone: ToneName) => {
  let s = -0.3;
  for (const h of holes) {
    wquad(w, s, h.x0, 0, CEIL + 0.3, 0, tone);
    wquad(w, h.x0, h.x1, 0, h.y0, 0, tone);
    poly([wp(w, h.x0, CEIL + 0.3), ...headOf(h).map(([hs, hy]) => wp(w, hs, hy)), wp(w, h.x1, CEIL + 0.3)], tone);
    s = h.x1;
  }
  wquad(w, s, w.len + 0.3, 0, CEIL + 0.3, 0, tone);
};

/** A tall window, round-headed, its middle `s` along its wall. */
const windowAt = (s: number, wide = 1.2): Hole => ({ x0: s - wide / 2, x1: s + wide / 2, y0: 0.95, y1: 2.95, head: "round" });

/** How thick the walls are: the reveals' depth. */
const DEEP = 0.34;

/** An ellipsoid (a skull's dome, a snout, a shield's boss, a hat), its radii along x, y and z. */
const blob = (c: V3, rx: number, ry: number, rz: number, tone: ToneName, n = 12) => {
  const rows = Math.max(4, Math.round(n / 2));
  for (let i = 0; i < rows; i += 1) {
    const a0 = -Math.PI / 2 + (i / rows) * Math.PI;
    const a1 = -Math.PI / 2 + ((i + 1) / rows) * Math.PI;
    for (let k = 0; k < n; k += 1) {
      const b0 = (k / n) * TAU;
      const b1 = ((k + 1) / n) * TAU;
      const at = (a: number, b: number): V3 => {
        const ca = Math.max(0.002, Math.cos(a));
        return [c[0] + ca * Math.cos(b) * rx, c[1] + Math.sin(a) * ry, c[2] + ca * Math.sin(b) * rz];
      };
      quad(at(a0, b0), at(a0, b1), at(a1, b1), at(a1, b0), tone);
    }
  }
};

/** A round slab (a table's top, a stool's seat): its top and underside, and its edge, `n` sides round. */
const disc = (x: number, z: number, r: number, y0: number, y1: number, n: number) => {
  poly(flatDisc(x, y1, z, r, n), "mid");
  poly(flatDisc(x, y0, z, r * 0.97, n), "dark");
  lathe(
    x,
    z,
    [
      [r * 0.97, y0],
      [r, y0 + (y1 - y0) * 0.4],
      [r, y1],
    ],
    "mid",
    n
  );
};

/** A path round an opening on a canvas `k` pixels a metre, its top-left at the opening's left side and its top. */
const holePath = (g: CanvasRenderingContext2D, h: Hole, k: number, top: number) => {
  g.beginPath();
  for (const p of holeOutline(h, 0)) {
    g.lineTo((p[0] - h.x0) * k, (top - p[1]) * k);
  }
  g.closePath();
};

/** Fernwick through the glass: a spring sky, a cloud, the timber-framed houses across the street, a tree, the panes' leads. */
const townView =
  (seed: number): Paint =>
  (g, w, h) => {
    const r = rng(`guild-view${seed}`);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#84bde8");
    sky.addColorStop(0.5, "#c6e2f4");
    sky.addColorStop(0.8, "#f2efe2");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffffff";
    const cy = h * (0.18 + r() * 0.12);
    const cx = w * (0.2 + r() * 0.6);
    for (const [dx, dy, rr] of [
      [-0.3, 0.02, 0.22],
      [0, -0.03, 0.3],
      [0.32, 0.02, 0.24],
    ] as const) {
      g.beginPath();
      g.ellipse(cx + dx * w, cy + dy * h, rr * w, rr * w * 0.45, 0, 0, TAU);
      g.fill();
    }
    // the houses across the street: a gable or two in tile red and slate, cream walls and their timbers
    const eaves = h * (0.5 + r() * 0.1);
    for (let i = 0; i < 2; i += 1) {
      const x0 = w * (-0.2 + i * 0.6 + r() * 0.1);
      const x1 = x0 + w * (0.7 + r() * 0.2);
      const ridge = eaves - h * (0.1 + r() * 0.06);
      g.fillStyle = "#efe0c4";
      g.fillRect(x0, eaves, x1 - x0, h - eaves);
      g.fillStyle = "#7a5238";
      for (let k = 0; k < 4; k += 1) {
        g.fillRect(x0 + ((x1 - x0) * k) / 3 - 3, eaves, 6, h - eaves);
      }
      g.fillRect(x0, eaves + (h - eaves) * 0.45, x1 - x0, 5);
      g.fillStyle = i === 0 ? "#b5523a" : "#5e6a80";
      g.beginPath();
      g.moveTo(x0 - w * 0.06, eaves);
      g.lineTo((x0 + x1) / 2, ridge);
      g.lineTo(x1 + w * 0.06, eaves);
      g.closePath();
      g.fill();
      g.fillStyle = "#6f86a4";
      g.fillRect((x0 + x1) / 2 - w * 0.07, eaves + (h - eaves) * 0.15, w * 0.14, (h - eaves) * 0.22);
    }
    // a tree's crown over one side
    g.fillStyle = "#7fae6a";
    const tx = r() > 0.5 ? w * 0.95 : w * 0.05;
    for (const [dx, dy, rr] of [
      [0, 0.34, 0.32],
      [-0.12, 0.44, 0.26],
      [0.12, 0.46, 0.26],
    ] as const) {
      g.beginPath();
      g.arc(tx + dx * w, h * dy, rr * w, 0, TAU);
      g.fill();
    }
    // leaded panes
    g.strokeStyle = "rgba(58,44,34,0.7)";
    g.lineWidth = Math.max(2, w * 0.012);
    g.beginPath();
    for (let k = 1; k < 4; k += 1) {
      g.moveTo((w * k) / 4, 0);
      g.lineTo((w * k) / 4, h);
    }
    for (let k = 1; k < 10; k += 1) {
      g.moveTo(0, (h * k) / 10);
      g.lineTo(w, (h * k) / 10);
    }
    g.stroke();
  };

/** A window in a wall: its reveal through the wall, the town in its glass, its mullion, transoms and arch, the casing and sill board in the hall. */
const glazed = (w: Wall, h: Hole, seed: number) => {
  const pts = holeOutline(h, 0);
  const top = Math.max(...pts.map((p) => p[1]));
  setMat("wall.reveal");
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i] as V3;
    const b = pts[(i + 1) % pts.length] as V3;
    quad(wp(w, a[0], a[1], 0), wp(w, b[0], b[1], 0), wp(w, b[0], b[1], -DEEP), wp(w, a[0], a[1], -DEEP), "light");
  }
  setMat("glass");
  wdecal(w, h.x0, h.x1, top, h.y0, -DEEP + 0.06, (g, pw, ph) => {
    const k = pw / (h.x1 - h.x0);
    g.save();
    holePath(g, h, k, top);
    g.clip();
    townView(seed)(g, pw, ph);
    g.restore();
  });
  // the frame in the glass's plane: its bars cast their cross on the floor
  setMat("window.frame");
  const mid = (h.x0 + h.x1) / 2;
  const d0 = -DEEP + 0.07;
  const d1 = -DEEP + 0.15;
  wbox(w, mid - 0.035, mid + 0.035, h.y0, top, d0, d1);
  for (const y of [1.9, h.y1]) {
    wbox(w, h.x0, h.x1, y - 0.035, y + 0.035, d0, d1);
  }
  wbox(w, h.x0, h.x0 + 0.06, h.y0, h.y1, d0, d1);
  wbox(w, h.x1 - 0.06, h.x1, h.y0, h.y1, d0, d1);
  const head = headOf(h, 16);
  for (let i = 0; i + 1 < head.length; i += 1) {
    const [s0, y0] = head[i] as [number, number];
    const [s1, y1] = head[i + 1] as [number, number];
    rod(wp(w, s0, y0 - 0.03, (d0 + d1) / 2), wp(w, s1, y1 - 0.03, (d0 + d1) / 2), 3);
  }
  // the casing round it on the hall's side, its arch, and the sill board
  setMat("window.case");
  wbox(w, h.x0 - 0.12, h.x0, h.y0 - 0.06, h.y1, 0, 0.05);
  wbox(w, h.x1, h.x1 + 0.12, h.y0 - 0.06, h.y1, 0, 0.05);
  const arch = headOf({ ...h, x0: h.x0 - 0.06, x1: h.x1 + 0.06 }, 18);
  for (let i = 0; i + 1 < arch.length; i += 1) {
    const [s0, y0] = arch[i] as [number, number];
    const [s1, y1] = arch[i + 1] as [number, number];
    rod(wp(w, s0, y0, 0.03), wp(w, s1, y1, 0.03), 6);
  }
  wbox(w, h.x0 - 0.2, h.x1 + 0.2, h.y0 - 0.07, h.y0, -0.06, 0.12);
  wbox(w, h.x0 - 0.14, h.x1 + 0.14, h.y0 - 0.2, h.y0 - 0.07, 0, 0.04);
};

/** A post standing against a wall at `s`, floor to plate, and its two knee braces up to the beam it carries (on the side walls). */
const post = (w: Wall, s: number, braced: boolean) => {
  setMat("post");
  wbox(w, s - 0.13, s + 0.13, 0, BEAM, 0, 0.17);
  if (braced) {
    setMat("brace");
    rod(wp(w, s, 3.2, 0.12), wp(w, s, BEAM - 0.02, 0.95), 6);
  }
};

/** The low wainscot of boards, its rail and skirting, along a wall between two places on it. */
const wainscot = (w: Wall, s0: number, s1: number) => {
  setMat("wainscot");
  wbox(w, s0, s1, 0, 0.92, 0, 0.022);
  setMat("rail");
  wbox(w, s0, s1, 0.9, 0.97, 0, 0.055);
  wbox(w, s0, s1, 0, 0.13, 0, 0.04);
};

// ---------------------------------------------------------------- the shell

const shell = () => {
  setMat("floor");
  poly(
    [
      [L - 0.3, 0, F - 0.3],
      [R + 0.3, 0, F - 0.3],
      [R + 0.3, 0, B + 0.3],
      [L - 0.3, 0, B + 0.3],
    ],
    "mid"
  );
  setMat("ceiling");
  poly(
    [
      [L - 0.3, CEIL, F - 0.3],
      [R + 0.3, CEIL, F - 0.3],
      [R + 0.3, CEIL, B + 0.3],
      [L - 0.3, CEIL, B + 0.3],
    ],
    "mid"
  );
  // the beams across the hall, and a purlin either side of its middle that the beams carry
  setMat("beam");
  for (const z of BEAMS) {
    box([L, R], [BEAM, CEIL], [z - 0.13, z + 0.13], "mid");
  }
  for (const x of [-2.6, 1.4, 5.0]) {
    box([x - 0.1, x + 0.1], [BEAM + 0.1, CEIL], [F, B], "dark");
  }
  // the plates along the tops of the walls
  for (const w of [BACK, RIGHT, NEAR, LEFT]) {
    setMat("beam");
    wbox(w, -0.2, w.len + 0.2, BEAM - 0.2, CEIL, 0, 0.2, "mid");
  }

  // the left wall: four tall windows, the sun through them
  const leftWins = [-3, 0, 3, 6].map((z) => windowAt(z - F));
  setMat("wall");
  holed(LEFT, leftWins, "light");
  wainscot(LEFT, 0, LEFT.len);
  for (const [i, h] of leftWins.entries()) {
    glazed(LEFT, h, i);
  }
  for (const z of [-4.5, -1.5, 1.5, 4.5]) {
    post(LEFT, z - F, true);
  }

  // the right wall: a window at either end; the fireplace and the rank chart stand on it
  const rightWins = [windowAt(B - 5.6), windowAt(B + 3.2)];
  setMat("wall");
  holed(RIGHT, rightWins, "light");
  wainscot(RIGHT, 0, B - 1.05);
  wainscot(RIGHT, B + 1.05, RIGHT.len);
  for (const [i, h] of rightWins.entries()) {
    glazed(RIGHT, h, 7 + i);
  }
  for (const z of [4.5, 1.5, -1.5, -4.5]) {
    post(RIGHT, B - z, true);
  }

  // the street wall behind the set's own lens: the doors in its middle, a window either side
  const nearWins = [windowAt(R - 5.6), windowAt(R - 3.6), windowAt(R + 3.8)];
  setMat("wall");
  holed(NEAR, nearWins, "light");
  wainscot(NEAR, 0, R - 1.15);
  wainscot(NEAR, R + 1.15, NEAR.len);
  for (const [i, h] of nearWins.entries()) {
    glazed(NEAR, h, 4 + i);
  }
  for (const x of [-1.55, 1.55, 4.6]) {
    post(NEAR, R - x, false);
  }

  // the back wall: upright boards, as the 2D set's; a post between the quest board and the counter's sign
  setMat("boards");
  wquad(BACK, -0.3, BACK.len + 0.3, 0, CEIL + 0.3, 0, "mid");
  setMat("rail");
  wbox(BACK, 0, BACK.len, 0, 0.13, 0, 0.04);
  post(BACK, -0.85 - L, false);
  post(BACK, 5.1 - L, false);
  // a post in each corner
  for (const [w, s] of [
    [LEFT, 0.13],
    [LEFT, LEFT.len - 0.13],
    [RIGHT, 0.13],
    [RIGHT, RIGHT.len - 0.13],
  ] as const) {
    post(w, s, false);
  }
};

// ---------------------------------------------------------------- lettering

/** Lettering cut in a board and painted: ink edge, cream face, squeezed to fit `maxW`. */
const letter = (g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, maxW: number, fill: string, edge: string) => {
  g.save();
  g.font = `${Math.round(px)}px ${FONT_IMPACT}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const wide = g.measureText(text).width;
  g.translate(x, y);
  if (wide > maxW) {
    g.scale(maxW / wide, 1);
  }
  g.lineJoin = "round";
  g.lineWidth = px * 0.16;
  g.strokeStyle = edge;
  g.strokeText(text, 0, 0);
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
};

/** Grain on a painted board: long faint streaks. */
const grain = (g: CanvasRenderingContext2D, w: number, h: number, seed: string, color: string) => {
  const r = rng(seed);
  g.strokeStyle = color;
  g.lineWidth = Math.max(1, h * 0.012);
  for (let i = 0; i < 16; i += 1) {
    const y = r() * h;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * h * 0.08, w * 0.7, y + (r() - 0.5) * h * 0.08, w, y + (r() - 0.5) * h * 0.06);
    g.stroke();
  }
};

/** A four-pointed star, the guild's mark at the ends of its sign. */
const star = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  g.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const k = i % 2 === 0 ? r : r * 0.36;
    g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  g.closePath();
  g.fill();
};

/** The big sign over the counter: a dark board, a cream rule inside its edge, ADVENTURERS' GUILD (the 2D set's words). */
const guildSign: Paint = (g, w, h) => {
  g.fillStyle = "#2c1b10";
  g.fillRect(0, 0, w, h);
  grain(g, w, h, "guild-sign", "rgba(96,62,36,0.55)");
  const m = h * 0.11;
  g.strokeStyle = "#ead6a4";
  g.lineWidth = Math.max(2, h * 0.04);
  g.strokeRect(m, m, w - 2 * m, h - 2 * m);
  g.fillStyle = "#d8b25a";
  star(g, h * 0.42, h / 2, h * 0.2);
  star(g, w - h * 0.42, h / 2, h * 0.2);
  letter(g, "ADVENTURERS' GUILD", w / 2, h * 0.53, h * 0.56, w - h * 1.6, "#f4e4bc", "#120a05");
};

/** The quest board's header: a red-brown board, QUEST BOARD in cream. */
const questHeader: Paint = (g, w, h) => {
  g.fillStyle = "#5a2a1c";
  g.fillRect(0, 0, w, h);
  grain(g, w, h, "quest-head", "rgba(40,16,8,0.45)");
  g.strokeStyle = "#e2c88e";
  g.lineWidth = Math.max(2, h * 0.05);
  g.strokeRect(h * 0.12, h * 0.12, w - h * 0.24, h - h * 0.24);
  letter(g, "QUEST BOARD", w / 2, h * 0.54, h * 0.58, w * 0.8, "#f6e6c0", "#1c0c06");
};

/** The plaque over the guildmaster's door. */
const masterPlaque: Paint = (g, w, h) => {
  g.fillStyle = "#3a2414";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#c9a45a";
  g.lineWidth = Math.max(2, h * 0.07);
  g.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h - h * 0.2);
  letter(g, "GUILDMASTER", w / 2, h * 0.55, h * 0.5, w * 0.84, "#ecd8a8", "#140a04");
};

/** Hand-written lines: a scribble of words along each row. */
const scribble = (g: CanvasRenderingContext2D, x: number, y: number, w: number, rows: number, gap: number, r: () => number, color: string) => {
  g.strokeStyle = color;
  g.lineWidth = Math.max(1, gap * 0.22);
  g.lineCap = "round";
  for (let i = 0; i < rows; i += 1) {
    let cx = x;
    const end = x + w * (i === rows - 1 ? 0.35 + r() * 0.4 : 0.8 + r() * 0.2);
    const cy = y + i * gap;
    while (cx < end) {
      const word = gap * (0.8 + r() * 2.2);
      g.beginPath();
      g.moveTo(cx, cy);
      const steps = Math.max(2, Math.round(word / (gap * 0.25)));
      for (let k = 1; k <= steps; k += 1) {
        g.lineTo(cx + (word * k) / steps, cy + (k % 2 === 0 ? -1 : 1) * gap * 0.12 * r());
      }
      g.stroke();
      cx += word + gap * 0.5;
    }
  }
};

// ---------------------------------------------------------------- the quest board

/** One notice pinned to the board: its middle along the back wall and up it, its size, its tilt, what it is. */
type Notice = { s: number; y: number; w: number; h: number; turn: number; kind: "wanted" | "quest" | "note"; tone: ToneName; pin: string };

const PINS = ["#c8322c", "#2c5aa8", "#d8a83a", "#c8322c"];

/** The notices, laid out once (the 2D board's eighteen, from its own seed): a loose grid, a few more pinned over it. */
const NOTICES: Notice[] = (() => {
  const r = rng("guild-papers");
  const out: Notice[] = [];
  const s0 = QUEST.x0 - L + 0.12;
  const s1 = QUEST.x1 - L - 0.12;
  const cols = 6;
  const rows = 3;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (r() < 0.12) {
        continue;
      }
      const pick = r();
      let kind: Notice["kind"] = "note";
      if (pick < 0.3) {
        kind = "wanted";
      } else if (pick < 0.65) {
        kind = "quest";
      }
      const w = kind === "wanted" ? 0.34 + r() * 0.06 : 0.26 + r() * 0.12;
      const h = kind === "wanted" ? 0.42 : 0.24 + r() * 0.14;
      const s = s0 + ((s1 - s0) * (col + 0.5)) / cols + (r() - 0.5) * 0.12;
      const y = QUEST.y1 - 0.24 - row * 0.42 + (r() - 0.5) * 0.08;
      const tones: ToneName[] = ["paper", "light", "other"];
      out.push({ s, y, w, h, turn: (r() - 0.5) * 0.16, kind, tone: tones[Math.floor(r() * 3)] ?? "paper", pin: PINS[Math.floor(r() * PINS.length)] ?? "#c8322c" });
    }
  }
  for (let i = 0; i < 3; i += 1) {
    out.push({ s: s0 + 0.3 + r() * (s1 - s0 - 0.6), y: QUEST.y0 + 0.35 + r() * 0.8, w: 0.18 + r() * 0.06, h: 0.14 + r() * 0.06, turn: (r() - 0.5) * 0.3, kind: "note", tone: "paper", pin: PINS[i] ?? "#c8322c" });
  }
  return out;
})();

/** The corners of a notice in (s, y). */
const noticeCorners = (n: Notice): [number, number][] => {
  const c = Math.cos(n.turn);
  const s = Math.sin(n.turn);
  const at = (u: number, v: number): [number, number] => [n.s + u * c - v * s, n.y + u * s + v * c];
  return [at(-n.w / 2, -n.h / 2), at(n.w / 2, -n.h / 2), at(n.w / 2, n.h / 2), at(-n.w / 2, n.h / 2)];
};

/** A monster sketched on a wanted poster: a hunched body, horns, a tail, two eyes. */
const beast = (g: CanvasRenderingContext2D, x: number, y: number, s: number, r: () => number) => {
  g.fillStyle = "#3a2a20";
  g.beginPath();
  g.ellipse(x, y, s * 0.5, s * 0.32, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(x - s * 0.42, y - s * 0.12, s * 0.24, s * 0.2, 0, 0, TAU);
  g.fill();
  const horn = r() > 0.4;
  g.beginPath();
  if (horn) {
    g.moveTo(x - s * 0.5, y - s * 0.26);
    g.lineTo(x - s * 0.62, y - s * 0.6);
    g.lineTo(x - s * 0.38, y - s * 0.3);
    g.moveTo(x - s * 0.36, y - s * 0.28);
    g.lineTo(x - s * 0.3, y - s * 0.58);
    g.lineTo(x - s * 0.24, y - s * 0.26);
  } else {
    for (let k = 0; k < 4; k += 1) {
      g.moveTo(x - s * 0.3 + k * s * 0.18, y - s * 0.26);
      g.lineTo(x - s * 0.22 + k * s * 0.18, y - s * 0.5);
      g.lineTo(x - s * 0.14 + k * s * 0.18, y - s * 0.24);
    }
  }
  g.moveTo(x + s * 0.45, y);
  g.quadraticCurveTo(x + s * 0.75, y - s * 0.1, x + s * 0.7, y - s * 0.4);
  g.lineTo(x + s * 0.62, y - s * 0.1);
  g.fill();
  for (const dx of [0.02, 0.3]) {
    g.beginPath();
    g.moveTo(x - s * 0.3 + dx * s, y + s * 0.2);
    g.lineTo(x - s * 0.28 + dx * s, y + s * 0.48);
    g.lineTo(x - s * 0.18 + dx * s, y + s * 0.48);
    g.lineTo(x - s * 0.18 + dx * s, y + s * 0.2);
    g.fill();
  }
  g.fillStyle = "#e8c050";
  g.beginPath();
  g.arc(x - s * 0.5, y - s * 0.14, s * 0.05, 0, TAU);
  g.fill();
};

/** The writing, the pins and the seals on the notices (transparent between them): one picture over the whole board. */
const noticeInk: Paint = (g, w, h) => {
  const s0 = QUEST.x0 - L;
  const k = w / (QUEST.x1 - QUEST.x0);
  const r = rng("guild-ink");
  for (const n of NOTICES) {
    g.save();
    g.translate((n.s - s0) * k, (QUEST.y1 - n.y) * k);
    g.rotate(-n.turn);
    const pw = n.w * k;
    const ph = n.h * k;
    const x0 = -pw / 2 + pw * 0.12;
    const tw = pw * 0.76;
    if (n.kind === "wanted") {
      letter(g, "WANTED", 0, -ph * 0.36, ph * 0.14, tw, "#8a2a1e", "#8a2a1e");
      beast(g, 0, -ph * 0.04, pw * 0.42, r);
      scribble(g, x0, ph * 0.2, tw, 2, ph * 0.07, r, "rgba(60,40,28,0.9)");
      letter(g, `${(2 + Math.floor(r() * 8)) * 50} G`, 0, ph * 0.4, ph * 0.09, tw, "#3a281c", "#3a281c");
    } else if (n.kind === "quest") {
      g.fillStyle = "#6a3a20";
      g.fillRect(x0, -ph * 0.38, tw * 0.6, ph * 0.07);
      scribble(g, x0, -ph * 0.17, tw, 4, ph * 0.11, r, "rgba(60,40,28,0.88)");
      g.strokeStyle = "rgba(170,40,32,0.85)";
      g.lineWidth = Math.max(1.5, pw * 0.02);
      g.beginPath();
      g.arc(pw * 0.24, ph * 0.3, pw * 0.1, 0, TAU);
      g.stroke();
    } else {
      scribble(g, x0, -ph * 0.3, tw, Math.max(2, Math.round(n.h / 0.06)), ph * 0.14, r, "rgba(70,48,34,0.85)");
    }
    // a pin at its head; a wax seal on some
    g.fillStyle = n.pin;
    g.beginPath();
    g.arc(0, -ph / 2 + pw * 0.06, Math.max(2.5, k * 0.014), 0, TAU);
    g.fill();
    if (n.kind !== "note" && r() < 0.5) {
      g.fillStyle = "#a8241c";
      g.beginPath();
      g.arc(-pw * 0.28, ph * 0.36, pw * 0.07, 0, TAU);
      g.fill();
    }
    g.restore();
  }
};

const questBoard = () => {
  const s0 = QUEST.x0 - L;
  const s1 = QUEST.x1 - L;
  // the board, its frame, the header over it
  setMat("questboard");
  wbox(BACK, s0, s1, QUEST.y0, QUEST.y1, 0, 0.035, "mid");
  setMat("questboard.frame");
  wbox(BACK, s0 - 0.08, s1 + 0.08, QUEST.y0 - 0.08, QUEST.y0, 0, 0.07);
  wbox(BACK, s0 - 0.08, s0, QUEST.y0, QUEST.y1, 0, 0.07);
  wbox(BACK, s1, s1 + 0.08, QUEST.y0, QUEST.y1, 0, 0.07);
  wbox(BACK, s0 - 0.12, s1 + 0.12, QUEST.y1, QUEST.top, 0, 0.06);
  // a little roof of a shelf over the header
  wbox(BACK, s0 - 0.2, s1 + 0.2, QUEST.top, QUEST.top + 0.05, 0, 0.14);
  setMat("questboard.head");
  wdecal(BACK, s0 - 0.08, s1 + 0.08, QUEST.top - 0.03, QUEST.y1 + 0.03, 0.062, questHeader, 280);
  // the notices, pinned over each other, their writing over them
  setMat("notice");
  for (const n of NOTICES) {
    wpoly(BACK, noticeCorners(n), 0.04, n.tone);
  }
  setMat("notice.ink");
  wdecal(BACK, s0, s1, QUEST.y1, QUEST.y0, 0.041, noticeInk, 300);
};

// ---------------------------------------------------------------- the guild's colours and trophies

/** The guild's crest on its banners: a gold ring, a compass star in it, a sword down through both. */
const crest: Paint = (g, w, h) => {
  const cx = w / 2;
  const cy = h * 0.38;
  const r = w * 0.3;
  g.strokeStyle = "#e6c25a";
  g.fillStyle = "#e6c25a";
  g.lineWidth = w * 0.045;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.stroke();
  g.beginPath();
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU - Math.PI / 2;
    const k = i % 2 === 0 ? r * (i % 4 === 0 ? 0.92 : 0.62) : r * 0.22;
    g.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
  }
  g.closePath();
  g.fill();
  g.fillStyle = "#f2ead6";
  g.fillRect(cx - w * 0.025, cy - r * 1.35, w * 0.05, r * 2.6);
  g.fillRect(cx - w * 0.14, cy + r * 1.0, w * 0.28, w * 0.04);
  g.beginPath();
  g.moveTo(cx - w * 0.025, cy + r * 1.25);
  g.lineTo(cx, cy + r * 1.45);
  g.lineTo(cx + w * 0.025, cy + r * 1.25);
  g.fill();
  // a gold fringe of a rule near the top
  g.fillStyle = "#e6c25a";
  g.fillRect(w * 0.08, h * 0.04, w * 0.84, w * 0.03);
};

/** A banner hung from a pole on the back wall: crimson cloth with a cream hem, cut in a swallowtail. */
const banner = (s: number, top: number, bottom: number, wide: number) => {
  const half = wide / 2;
  setMat("banner.pole");
  rod(wp(BACK, s - half - 0.08, top + 0.04, 0.1), wp(BACK, s + half + 0.08, top + 0.04, 0.1), 3);
  for (const ds of [-half - 0.08, half + 0.08]) {
    rod(wp(BACK, s + ds, top + 0.04, 0.1), wp(BACK, s + ds, top + 0.04, 0), 2);
  }
  setMat("banner");
  const outline: [number, number][] = [
    [s - half, top],
    [s + half, top],
    [s + half, bottom],
    [s, bottom + wide * 0.4],
    [s - half, bottom],
  ];
  wpoly(BACK, outline, 0.07, "mid");
  setMat("banner.hem");
  wpoly(
    BACK,
    [
      [s - half, bottom + 0.05],
      [s, bottom + wide * 0.4 + 0.05],
      [s + half, bottom + 0.05],
      [s + half, bottom],
      [s, bottom + wide * 0.4],
      [s - half, bottom],
    ],
    0.071,
    "light"
  );
  setMat("banner.crest");
  wdecal(BACK, s - half, s + half, top - 0.05, top - 0.05 - wide * 1.3, 0.072, crest, 300);
};

/** A round shield painted in the guild's quarters, iron rim and boss. */
const shieldFace: Paint = (g, w, h) => {
  const cx = w / 2;
  const cy = h / 2;
  const r = w / 2;
  g.save();
  g.beginPath();
  g.arc(cx, cy, r * 0.98, 0, TAU);
  g.clip();
  g.fillStyle = "#2f4f86";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#efe2c2";
  g.fillRect(cx, 0, w / 2, h / 2);
  g.fillRect(0, cy, w / 2, h / 2);
  g.restore();
  g.strokeStyle = "#3a3a42";
  g.lineWidth = r * 0.12;
  g.beginPath();
  g.arc(cx, cy, r * 0.92, 0, TAU);
  g.stroke();
  g.fillStyle = "#4a4a52";
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    g.beginPath();
    g.arc(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92, r * 0.035, 0, TAU);
    g.fill();
  }
};

/** A spear's head on a wall: a leaf of iron from `tip` back along (us, uy), the way the shaft runs to it. */
const spearHead = (w: Wall, tipS: number, tipY: number, us: number, uy: number, d: number) => {
  setMat("spear.head");
  wpoly(
    w,
    [
      [tipS, tipY],
      [tipS - us * 0.12 - uy * 0.055, tipY - uy * 0.12 + us * 0.055],
      [tipS - us * 0.3, tipY - uy * 0.3],
      [tipS - us * 0.12 + uy * 0.055, tipY - uy * 0.12 - us * 0.055],
    ],
    d,
    "light"
  );
};

/** Two spears crossed behind a round shield, on the back wall over the quest board. */
const shieldAndSpears = (s: number, y: number) => {
  const r = 0.36;
  for (const side of [-1, 1]) {
    const s0 = s - side * 0.82;
    const y0 = y - 0.55;
    const s1 = s + side * 0.62;
    const y1 = y + 0.42;
    setMat("spear");
    rod(wp(BACK, s0, y0, 0.06), wp(BACK, s1, y1, 0.06), 3);
    const l = Math.hypot(s1 - s0, y1 - y0);
    const us = (s1 - s0) / l;
    const uy = (y1 - y0) / l;
    spearHead(BACK, s1 + us * 0.28, y1 + uy * 0.28, us, uy, 0.06);
  }
  setMat("shield");
  const ring = flatDisc(0, 0, 0, r, 24);
  for (let i = 0; i < ring.length; i += 1) {
    const p = ring[i] as V3;
    const q = ring[(i + 1) % ring.length] as V3;
    quad(wp(BACK, s + p[0], y + p[2], 0.07), wp(BACK, s + q[0], y + q[2], 0.07), wp(BACK, s + q[0], y + q[2], 0.12), wp(BACK, s + p[0], y + p[2], 0.12), "dark");
  }
  setMat("shield.face");
  wdecal(BACK, s - r, s + r, y + r, y - r, 0.12, shieldFace, 300);
  setMat("shield.boss");
  blob(wp(BACK, s, y, 0.12), 0.07, 0.07, 0.07, "mid", 10);
};

/** A horn sweeping out from `root`, `side` to the right (1) or left (-1): out and down a little, then up, its tip turned forward and darker. */
const horn = (root: V3, side: number) => {
  const n = 12;
  let prev = root;
  for (let i = 1; i <= n; i += 1) {
    const t = i / n;
    const p: V3 = [root[0] + side * (0.6 * Math.sin(t * 1.8)), root[1] - 0.14 * Math.sin(t * 3.0) + 0.62 * t * t, root[2] - 0.05 * t - 0.3 * t * t * t];
    setMat(t > 0.7 ? "horn.tip" : "horn");
    rod(prev, p, 11 - i * 0.78);
    prev = p;
  }
};

/** A fang or a tooth: a three-sided spike from a ring at `base` down to its point. */
const fang = (base: V3, r: number, tip: V3) => {
  const ring = [0, 1, 2].map((i): V3 => {
    const a = (i / 3) * TAU + 0.5;
    return [base[0] + Math.cos(a) * r, base[1], base[2] + Math.sin(a) * r];
  });
  for (let i = 0; i < 3; i += 1) {
    poly([ring[i] as V3, ring[(i + 1) % 3] as V3, tip], "light");
  }
};

/** The guild's trophy over the sign: a horned beast's skull on a wooden plaque. */
const skull = (x: number, y: number) => {
  const z = B;
  setMat("plaque");
  // the plaque: an octagon of oak, two boards deep
  const oct = (r: number): [number, number][] =>
    Array.from({ length: 8 }, (_, i): [number, number] => {
      const a = ((i + 0.5) / 8) * TAU;
      return [x - L + Math.cos(a) * r, y + Math.sin(a) * r * 1.12];
    });
  for (const [r, d0, d1] of [
    [0.5, 0, 0.05],
    [0.42, 0.05, 0.09],
  ] as const) {
    const ring = oct(r);
    for (let i = 0; i < ring.length; i += 1) {
      const p = ring[i] as [number, number];
      const q = ring[(i + 1) % ring.length] as [number, number];
      quad(wp(BACK, p[0], p[1], d0), wp(BACK, q[0], q[1], d0), wp(BACK, q[0], q[1], d1), wp(BACK, p[0], p[1], d1), "dark");
    }
    wpoly(BACK, ring, d1, "mid");
  }
  // the long skull of a horned beast: its dome, the cheeks, a snout narrowing to the fangs, heavy brows over deep
  // sockets, the jaw hung a little open
  // (set a little below the plaque's middle: seen from the floor its snout stands up the plaque)
  const sy = y - 0.12;
  setMat("bone");
  blob([x, sy + 0.08, z - 0.3], 0.2, 0.17, 0.19, "light", 18);
  blob([x, sy - 0.01, z - 0.47], 0.17, 0.12, 0.17, "light", 18);
  blob([x, sy - 0.05, z - 0.66], 0.1, 0.085, 0.17, "light", 16);
  for (const dx of [-0.105, 0.105]) {
    blob([x + dx, sy + 0.1, z - 0.49], 0.075, 0.035, 0.065, "light", 12);
  }
  blob([x, sy - 0.17, z - 0.53], 0.095, 0.035, 0.21, "mid", 14);
  blob([x, sy + 0.2, z - 0.33], 0.035, 0.07, 0.17, "light", 10);
  for (const side of [-1, 1]) {
    blob([x + side * 0.16, sy - 0.04, z - 0.44], 0.035, 0.035, 0.13, "light", 10);
  }
  setMat("bone.dark");
  for (const dx of [-0.1, 0.1]) {
    blob([x + dx, sy + 0.045, z - 0.6], 0.055, 0.045, 0.03, "ink", 12);
  }
  blob([x, sy - 0.025, z - 0.815], 0.045, 0.028, 0.02, "ink", 10);
  blob([x, sy - 0.125, z - 0.6], 0.08, 0.018, 0.14, "ink", 10);
  setMat("bone");
  for (const side of [-1, 1]) {
    fang([x + side * 0.065, sy - 0.1, z - 0.7], 0.02, [x + side * 0.062, sy - 0.27, z - 0.73]);
    for (let k = 0; k < 3; k += 1) {
      fang([x + side * (0.085 - k * 0.006), sy - 0.11, z - 0.6 + k * 0.07], 0.011, [x + side * (0.085 - k * 0.006), sy - 0.16, z - 0.61 + k * 0.07]);
    }
    horn([x + side * 0.15, sy + 0.17, z - 0.28], side);
  }
};

// ---------------------------------------------------------------- the counter and what stands behind it

/** An open ledger's pages: ruled, written in, the gutter's shadow. */
const ledgerPages: Paint = (g, w, h) => {
  g.fillStyle = "#f4ead2";
  g.fillRect(0, 0, w, h);
  const r = rng("guild-ledger");
  for (const x0 of [0.08, 0.56]) {
    g.strokeStyle = "rgba(150,120,90,0.5)";
    g.lineWidth = 1;
    for (let i = 0; i < 9; i += 1) {
      g.beginPath();
      g.moveTo(w * x0, h * (0.14 + i * 0.09));
      g.lineTo(w * (x0 + 0.36), h * (0.14 + i * 0.09));
      g.stroke();
    }
    scribble(g, w * x0, h * 0.12, w * 0.36, 8, h * 0.09, r, "rgba(50,36,28,0.85)");
  }
  const gut = g.createLinearGradient(w * 0.44, 0, w * 0.56, 0);
  gut.addColorStop(0, "rgba(120,90,60,0)");
  gut.addColorStop(0.5, "rgba(120,90,60,0.55)");
  gut.addColorStop(1, "rgba(120,90,60,0)");
  g.fillStyle = gut;
  g.fillRect(w * 0.44, 0, w * 0.12, h);
};

const counter = () => {
  const c = COUNTER;
  // the plinth, set back; the front, its panels and the stiles between them; the ends
  setMat("counter.plinth");
  box([c.x0 + 0.04, c.x1 - 0.04], [0, 0.12], [c.z0 + 0.06, c.z1 - 0.02], "dark");
  setMat("counter");
  box([c.x0, c.x1], [0.12, c.top - 0.07], [c.z0 + 0.03, c.z0 + 0.11], "mid");
  box([c.x0, c.x0 + 0.08], [0.12, c.top - 0.07], [c.z0 + 0.03, c.z1], "mid");
  box([c.x1 - 0.08, c.x1], [0.12, c.top - 0.07], [c.z0 + 0.03, c.z1], "mid");
  box([c.x0, c.x1], [0.12, 0.2], [c.z0, c.z0 + 0.03], "dark");
  box([c.x0, c.x1], [c.top - 0.16, c.top - 0.07], [c.z0, c.z0 + 0.03], "dark");
  const panels = 5;
  const pw = (c.x1 - c.x0) / panels;
  for (let i = 0; i < panels; i += 1) {
    const a = c.x0 + i * pw + 0.09;
    const b = c.x0 + (i + 1) * pw - 0.09;
    setMat("counter.panel");
    box([a, b], [0.28, c.top - 0.24], [c.z0 + 0.01, c.z0 + 0.03], "mid");
    setMat("counter");
    box([b, b + 0.18], [0.2, c.top - 0.16], [c.z0 - 0.005, c.z0 + 0.03], "dark");
  }
  box([c.x0 - 0.005, c.x0 + 0.09], [0.2, c.top - 0.16], [c.z0 - 0.005, c.z0 + 0.03], "dark");
  // the end panels' faces
  setMat("counter.panel");
  box([c.x0 - 0.02, c.x0], [0.28, c.top - 0.24], [c.z0 + 0.12, c.z1 - 0.08], "mid");
  // the top: a thick board standing proud of the front and the ends
  setMat("counter.top");
  box([c.x0 - 0.08, c.x1 + 0.08], [c.top - 0.07, c.top], [c.z0 - 0.08, c.z1 + 0.06], "mid");
  // the staff's side: an open shelf, ledgers and a strongbox on it
  setMat("counter");
  box([c.x0 + 0.08, c.x1 - 0.08], [0.45, 0.48], [c.z0 + 0.11, c.z1 - 0.02], "mid");
  box([c.x0 + 0.08, c.x1 - 0.08], [0.06, 0.1], [c.z0 + 0.11, c.z1 - 0.02], "mid");
  for (const x of [1.2, 2.4]) {
    box([x - 0.03, x + 0.03], [0.1, c.top - 0.07], [c.z0 + 0.11, c.z1], "mid");
  }
  const r = rng("guild-counter");
  setMat("book");
  for (let x = c.x0 + 0.14; x < 1.1; x += 0.07 + r() * 0.04) {
    const tones: ToneName[] = ["mid", "dark", "light", "other"];
    box([x, x + 0.055], [0.48, 0.7 + r() * 0.08], [c.z0 + 0.14, c.z0 + 0.42], tones[Math.floor(r() * 4)] ?? "mid");
  }
  setMat("strongbox");
  box([1.5, 1.95], [0.48, 0.74], [c.z0 + 0.16, c.z1 - 0.06], "mid");
  setMat("iron");
  box([1.49, 1.96], [0.6, 0.63], [c.z0 + 0.15, c.z1 - 0.05], "dark");
  setMat("paper");
  for (let i = 0; i < 4; i += 1) {
    box([2.55 + i * 0.01, 3.1 - i * 0.01], [0.1 + i * 0.012, 0.11 + i * 0.012], [c.z0 + 0.15, c.z1 - 0.05], "paper");
  }

  // on the top: the open ledger (the 2D set's, at its right), an inkwell and quill, a stack of forms; nothing round
  // (a dome would read as the crystal ball the story sets down on it)
  setMat("ledger");
  box([2.26, 3.04], [c.top, c.top + 0.018], [c.z0 + 0.04, c.z0 + 0.42], "mid");
  setMat("ledger.pages");
  decal([2.3, c.top + 0.03, c.z0 + 0.4], [0.7, 0, 0], [0, 0, -0.34], ledgerPages, 400);
  setMat("paper");
  box([2.3, 3.0], [c.top + 0.018, c.top + 0.03], [c.z0 + 0.06, c.z0 + 0.4], "paper");
  setMat("inkwell");
  drum(3.22, c.z0 + 0.3, 0.035, c.top, c.top + 0.06, "dark");
  setMat("quill");
  poly(
    [
      [3.23, c.top + 0.05, c.z0 + 0.3],
      [3.31, c.top + 0.2, c.z0 + 0.38],
      [3.36, c.top + 0.3, c.z0 + 0.44],
      [3.3, c.top + 0.2, c.z0 + 0.4],
    ],
    "paper"
  );
  setMat("paper");
  for (let i = 0; i < 5; i += 1) {
    const dx = (r() - 0.5) * 0.02;
    box([1.62 + dx, 1.9 + dx], [c.top + i * 0.006, c.top + (i + 1) * 0.006], [c.z0 + 0.08, c.z0 + 0.44], i % 2 === 0 ? "paper" : "light");
  }
};

/** The big sign over the counter, hung on iron rods from the ceiling, 0.5 m out from the back wall (the 2D set's). */
const sign = () => {
  setMat("sign");
  box([SIGN.x0, SIGN.x1], [SIGN.y0, SIGN.y1], [SIGN.z - 0.03, SIGN.z + 0.03], "dark");
  box([SIGN.x0 - 0.04, SIGN.x1 + 0.04], [SIGN.y1, SIGN.y1 + 0.04], [SIGN.z - 0.05, SIGN.z + 0.05], "dark");
  setMat("sign.face");
  decal([SIGN.x0 + 0.02, SIGN.y1 - 0.02, SIGN.z - 0.031], [SIGN.x1 - SIGN.x0 - 0.04, 0, 0], [0, -(SIGN.y1 - SIGN.y0 - 0.04), 0], guildSign, 240);
  setMat("iron");
  for (const x of [-0.1, 3.1]) {
    rod([x, SIGN.y1 + 0.04, SIGN.z], [x, CEIL, SIGN.z], 2);
    box([x - 0.06, x + 0.06], [CEIL - 0.02, CEIL], [SIGN.z - 0.06, SIGN.z + 0.06], "dark");
  }
};

/** Behind the counter on the back wall: a sideboard of drawers, shelves of ledgers, jars, boxes and scrolls over it. */
const shelves = () => {
  const x0 = 0.0;
  const x1 = 3.4;
  const zf = B - 0.36;
  setMat("shelf");
  // the sideboard
  box([x0, x1], [0, 1.0], [zf + 0.02, B], "mid");
  box([x0 - 0.03, x1 + 0.03], [1.0, 1.05], [zf - 0.02, B], "mid");
  setMat("shelf.front");
  const doors = 4;
  for (let i = 0; i < doors; i += 1) {
    const a = x0 + ((x1 - x0) * i) / doors + 0.05;
    const b = x0 + ((x1 - x0) * (i + 1)) / doors - 0.05;
    box([a, b], [0.66, 0.92], [zf, zf + 0.02], "mid");
    box([a, b], [0.12, 0.6], [zf, zf + 0.02], "mid");
    setMat("brass");
    box([(a + b) / 2 - 0.03, (a + b) / 2 + 0.03], [0.77, 0.81], [zf - 0.02, zf], "light");
    setMat("shelf.front");
  }
  // the open shelves (the 2D set's: 1.15 to 1.95, boards at 1.4 and 1.7)
  setMat("shelf");
  box([x0, x0 + 0.05], [1.05, 2.0], [zf + 0.04, B], "mid");
  box([x1 - 0.05, x1], [1.05, 2.0], [zf + 0.04, B], "mid");
  box([1.68, 1.72], [1.05, 1.95], [zf + 0.06, B], "mid");
  for (const y of [1.4, 1.7]) {
    box([x0, x1], [y - 0.03, y], [zf + 0.06, B], "mid");
  }
  box([x0 - 0.04, x1 + 0.04], [1.95, 2.0], [zf + 0.02, B], "mid");
  setMat("shelf.back");
  box([x0, x1], [1.05, 1.95], [B - 0.02, B], "dark");
  // what is on them
  const r = rng("guild-shelves");
  const tones: ToneName[] = ["mid", "dark", "light", "other", "paper"];
  for (const base of [1.05, 1.4, 1.7]) {
    let x = x0 + 0.08;
    while (x < x1 - 0.12) {
      const pick = r();
      if (pick < 0.55) {
        // a run of ledgers standing, one leaning at its end
        const n = 3 + Math.floor(r() * 6);
        setMat("book");
        for (let i = 0; i < n && x < x1 - 0.1; i += 1) {
          const t = 0.04 + r() * 0.03;
          box([x, x + t], [base, base + 0.18 + r() * 0.07], [zf + 0.1, zf + 0.3], tones[Math.floor(r() * 4)] ?? "mid");
          x += t + 0.004;
        }
        x += 0.04 + r() * 0.06;
      } else if (pick < 0.75) {
        // jars
        setMat("jar");
        const n = 1 + Math.floor(r() * 3);
        for (let i = 0; i < n; i += 1) {
          const rad = 0.04 + r() * 0.025;
          drum(x + rad, zf + 0.2, rad, base, base + 0.1 + r() * 0.1, tones[Math.floor(r() * 3)] ?? "mid");
          x += rad * 2 + 0.02;
        }
        x += 0.05;
      } else if (pick < 0.88) {
        // a stack of ledgers lying flat
        setMat("book");
        const n = 2 + Math.floor(r() * 3);
        const w = 0.2 + r() * 0.06;
        for (let i = 0; i < n; i += 1) {
          box([x + (r() - 0.5) * 0.02, x + w + (r() - 0.5) * 0.02], [base + i * 0.045, base + (i + 1) * 0.045], [zf + 0.08, zf + 0.3], tones[Math.floor(r() * 4)] ?? "mid");
        }
        x += w + 0.06;
      } else {
        // a box of scrolls
        setMat("crate");
        box([x, x + 0.22], [base, base + 0.12], [zf + 0.08, zf + 0.3], "mid");
        setMat("paper");
        for (let i = 0; i < 4; i += 1) {
          drum(x + 0.04 + i * 0.047, zf + 0.19, 0.022, base + 0.05, base + 0.2 + r() * 0.05, "paper");
        }
        x += 0.28;
      }
    }
  }
};

/** The guildmaster's door in the back wall behind the counter: boards, iron straps, a ring, a plaque over it. */
const masterDoor = () => {
  const s0 = MASTER_DOOR.x0 - L;
  const s1 = MASTER_DOOR.x1 - L;
  const h = MASTER_DOOR.h;
  setMat("door.frame");
  wbox(BACK, s0 - 0.12, s0, 0, h + 0.12, 0, 0.08);
  wbox(BACK, s1, s1 + 0.12, 0, h + 0.12, 0, 0.08);
  wbox(BACK, s0 - 0.18, s1 + 0.18, h, h + 0.16, 0, 0.1);
  setMat("door");
  wbox(BACK, s0, s1, 0, h, 0, 0.04, "mid");
  setMat("iron");
  for (const y of [0.32, 1.0, 1.68]) {
    wbox(BACK, s0 + 0.02, s1 - 0.12, y - 0.035, y + 0.035, 0.04, 0.055, "dark");
  }
  const ring = flatDisc(0, 0, 0, 0.06, 10);
  for (let i = 0; i < ring.length; i += 1) {
    const p = ring[i] as V3;
    const q = ring[(i + 1) % ring.length] as V3;
    rod(wp(BACK, s1 - 0.14 + p[0], 1.0 - 0.06 + p[2], 0.07), wp(BACK, s1 - 0.14 + q[0], 1.0 - 0.06 + q[2], 0.07), 2);
  }
  setMat("sign");
  wbox(BACK, s0 + 0.05, s1 - 0.05, h + 0.2, h + 0.42, 0, 0.04, "dark");
  setMat("sign.face");
  wdecal(BACK, s0 + 0.06, s1 - 0.06, h + 0.41, h + 0.21, 0.041, masterPlaque, 400);
};

/** Pigeonholes on the back wall past the guildmaster's door: a cupboard, and over it cubbies of rolled requests and letters. */
const pigeonholes = () => {
  const s0 = 5.4 - L;
  const s1 = 7.0 - L;
  setMat("shelf");
  wbox(BACK, s0, s1, 0, 0.95, 0, 0.42, "mid");
  wbox(BACK, s0 - 0.03, s1 + 0.03, 0.95, 1.0, 0, 0.45, "mid");
  setMat("shelf.front");
  wbox(BACK, s0 + 0.05, (s0 + s1) / 2 - 0.02, 0.12, 0.88, 0.42, 0.44, "mid");
  wbox(BACK, (s0 + s1) / 2 + 0.02, s1 - 0.05, 0.12, 0.88, 0.42, 0.44, "mid");
  const cols = 5;
  const rows = 4;
  const y0 = 1.0;
  const y1 = 2.2;
  setMat("shelf.back");
  wbox(BACK, s0, s1, y0, y1, 0, 0.02, "dark");
  setMat("shelf");
  for (let i = 0; i <= cols; i += 1) {
    const s = s0 + ((s1 - s0) * i) / cols;
    wbox(BACK, s - 0.015, s + 0.015, y0, y1, 0, 0.32, "mid");
  }
  for (let j = 0; j <= rows; j += 1) {
    const y = y0 + ((y1 - y0) * j) / rows;
    wbox(BACK, s0, s1, y - 0.015, y + 0.015, 0, 0.32, "mid");
  }
  wbox(BACK, s0 - 0.04, s1 + 0.04, y1, y1 + 0.06, 0, 0.36, "mid");
  const r = rng("guild-holes");
  setMat("paper");
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      if (r() < 0.2) {
        continue;
      }
      const sa = s0 + ((s1 - s0) * i) / cols + 0.03;
      const sb = s0 + ((s1 - s0) * (i + 1)) / cols - 0.03;
      const yb = y0 + ((y1 - y0) * j) / rows + 0.015;
      if (r() < 0.6) {
        // rolled requests lying in it, their ends to the hall
        const n = 2 + Math.floor(r() * 3);
        for (let k = 0; k < n; k += 1) {
          const sm = sa + ((sb - sa) * (k + 0.5)) / n;
          wbox(BACK, sm - 0.025, sm + 0.025, yb, yb + 0.05 + (k % 2) * 0.02, 0.02, 0.3, k % 2 === 0 ? "paper" : "light");
        }
      } else {
        wbox(BACK, sa, sb, yb, yb + 0.04 + r() * 0.06, 0.03, 0.28, r() < 0.5 ? "paper" : "light");
      }
    }
  }
};

// ---------------------------------------------------------------- the right wall: the hearth, the ranks

/** The ranks, posted by the counter: S to F, each its badge's colour, a line on what it takes. */
const rankChart: Paint = (g, w, h) => {
  g.fillStyle = "#ead8ae";
  g.fillRect(0, 0, w, h);
  const r = rng("guild-ranks");
  letter(g, "ADVENTURER RANKS", w / 2, h * 0.08, h * 0.07, w * 0.86, "#5a2a1c", "#5a2a1c");
  g.fillStyle = "#8a5a3a";
  g.fillRect(w * 0.08, h * 0.14, w * 0.84, Math.max(2, h * 0.006));
  const ranks: [string, string][] = [
    ["S", "#d8a832"],
    ["A", "#b03038"],
    ["B", "#3b5aa8"],
    ["C", "#3f8a4e"],
    ["D", "#a8693a"],
    ["E", "#8a8a8e"],
    ["F", "#7a5a3a"],
  ];
  for (const [i, [name, color]] of ranks.entries()) {
    const y = h * (0.22 + i * 0.112);
    const cx = w * 0.15;
    const rr = h * 0.042;
    g.fillStyle = color;
    g.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * TAU + Math.PI / 6;
      g.lineTo(cx + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    letter(g, name, cx, y + rr * 0.08, rr * 1.15, rr * 1.4, "#fff6e0", "#2a1a10");
    scribble(g, w * 0.27, y - h * 0.018, w * 0.62, 2, h * 0.036, r, "rgba(60,40,28,0.85)");
  }
};

/** A map of the frontier over the mantel: the coast, the forest, the mountains, the road, Fernwick marked. */
const frontierMap: Paint = (g, w, h) => {
  g.fillStyle = "#e8d4a4";
  g.fillRect(0, 0, w, h);
  const r = rng("guild-map");
  // the sea at the left, a lake
  g.fillStyle = "#8fb4c0";
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w * 0.22, 0);
  for (let i = 0; i <= 10; i += 1) {
    g.lineTo(w * (0.18 + Math.sin(i * 1.7) * 0.05 + r() * 0.03), (h * i) / 10);
  }
  g.lineTo(0, h);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(w * 0.72, h * 0.68, w * 0.08, h * 0.06, 0.4, 0, TAU);
  g.fill();
  // the forest in dots of green
  g.fillStyle = "#5f8a4e";
  for (let i = 0; i < 70; i += 1) {
    const a = r() * TAU;
    const d = Math.sqrt(r());
    g.beginPath();
    g.arc(w * 0.48 + Math.cos(a) * d * w * 0.16, h * 0.62 + Math.sin(a) * d * h * 0.18, w * 0.012, 0, TAU);
    g.fill();
  }
  // the mountains at the top right
  g.fillStyle = "#8a6a4a";
  for (let i = 0; i < 9; i += 1) {
    const mx = w * (0.55 + r() * 0.38);
    const my = h * (0.12 + r() * 0.2);
    const ms = w * (0.035 + r() * 0.025);
    g.beginPath();
    g.moveTo(mx - ms, my + ms);
    g.lineTo(mx, my - ms * 0.6);
    g.lineTo(mx + ms, my + ms);
    g.closePath();
    g.fill();
  }
  // the road, dashed, to the town
  g.strokeStyle = "#7a4a2a";
  g.lineWidth = Math.max(2, w * 0.006);
  g.setLineDash([w * 0.015, w * 0.012]);
  g.beginPath();
  g.moveTo(w * 0.24, h * 0.86);
  g.bezierCurveTo(w * 0.36, h * 0.6, w * 0.3, h * 0.4, w * 0.42, h * 0.36);
  g.bezierCurveTo(w * 0.55, h * 0.32, w * 0.7, h * 0.4, w * 0.9, h * 0.3);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = "#b02c24";
  g.beginPath();
  g.arc(w * 0.42, h * 0.36, w * 0.018, 0, TAU);
  g.fill();
  letter(g, "FERNWICK", w * 0.42, h * 0.28, h * 0.07, w * 0.3, "#3a2618", "#3a2618");
  // the compass
  g.strokeStyle = "#5a3a22";
  g.lineWidth = Math.max(1.5, w * 0.004);
  g.beginPath();
  g.arc(w * 0.12, h * 0.16, w * 0.05, 0, TAU);
  g.stroke();
  g.fillStyle = "#5a3a22";
  star(g, w * 0.12, h * 0.16, w * 0.06);
  // its edge, burnt a little
  g.strokeStyle = "rgba(120,80,40,0.6)";
  g.lineWidth = w * 0.02;
  g.strokeRect(0, 0, w, h);
};

const fireplace = () => {
  // the stone chimney breast against the right wall (z -1 to 1), its opening, the hearth before it (its mantel's front,
  // out + 0.14, is HEARTH_OUT: the lens keeps clear of it)
  const s0 = B - 1.0;
  const s1 = B + 1.0;
  const out = 0.7;
  setMat("stone");
  wbox(RIGHT, s0, s0 + 0.42, 0, 1.0, 0, out, "mid");
  wbox(RIGHT, s1 - 0.42, s1, 0, 1.0, 0, out, "mid");
  wbox(RIGHT, s0, s1, 1.0, 1.3, 0, out, "mid");
  wbox(RIGHT, s0 + 0.1, s1 - 0.1, 1.3, CEIL, 0, out - 0.1, "mid");
  setMat("soot");
  wbox(RIGHT, s0 + 0.42, s1 - 0.42, 0.06, 1.0, 0, 0.18, "dark");
  wbox(RIGHT, s0 + 0.42, s1 - 0.42, 0.9, 1.0, 0.18, out, "dark");
  for (const s of [s0 + 0.42, s1 - 0.42]) {
    wbox(RIGHT, s - 0.005, s + 0.005, 0.06, 0.9, 0.18, out, "dark");
  }
  setMat("hearth");
  wbox(RIGHT, s0 - 0.15, s1 + 0.15, 0, 0.07, 0, out + 0.55, "mid");
  // the mantel on corbels
  setMat("mantel");
  wbox(RIGHT, s0 - 0.1, s1 + 0.1, 1.3, 1.42, 0, out + 0.14, "mid");
  for (const s of [s0 + 0.15, s1 - 0.15]) {
    wbox(RIGHT, s - 0.07, s + 0.07, 1.1, 1.3, out - 0.02, out + 0.1, "mid");
  }
  // the fire: logs across the dogs, flames standing up from them
  setMat("log");
  for (const [y, d] of [
    [0.14, 0.32],
    [0.14, 0.46],
    [0.26, 0.39],
  ] as const) {
    rod(wp(RIGHT, s0 + 0.5, y, d), wp(RIGHT, s1 - 0.5, y + 0.02, d), 8);
  }
  // the back of the fire lit by it, then the flames: an orange tongue and a yellow heart in front of each
  setMat("fire.glow");
  wdecal(RIGHT, s0 + 0.43, s1 - 0.43, 0.9, 0.07, 0.185, fireGlow, 200);
  const r = rng("guild-fire");
  for (let i = 0; i < 6; i += 1) {
    const sm = s0 + 0.6 + (i / 5) * (s1 - s0 - 1.2) + (r() - 0.5) * 0.04;
    const tall = 0.32 + r() * 0.3;
    const wide = 0.08 + r() * 0.05;
    setMat("fire");
    wpoly(RIGHT, flame(sm, 0.16, wide, tall, r() - 0.5), 0.4 + (i % 2) * 0.05, "mid");
    wpoly(RIGHT, flame(sm, 0.16, wide * 0.55, tall * 0.6, r() - 0.5), 0.47 + (i % 2) * 0.05, "paper");
  }
  light3(wp(RIGHT, B, 0.45, 0.55), "fire");
  // over the mantel: the frontier's map in a frame, two swords crossed over it
  setMat("frame");
  wbox(RIGHT, B - 0.75, B + 0.75, 1.72, 2.72, out - 0.1, out - 0.06, "dark");
  setMat("map");
  wdecal(RIGHT, B - 0.7, B + 0.7, 2.67, 1.77, out - 0.059, frontierMap, 360);
  sword(RIGHT, B - 0.42, 2.92, B + 0.5, 3.82, out - 0.08);
  sword(RIGHT, B + 0.42, 2.92, B - 0.5, 3.82, out - 0.07);
};

/** A flame's outline in (s, y): a tongue from a round foot `wide` across, `tall` high, swelling and then drawn to a point that leans by `lean`. */
const flame = (s: number, y: number, wide: number, tall: number, lean: number): [number, number][] => {
  const n = 8;
  const side = (t: number) => wide * (1 - t) ** 0.8 * (0.7 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.8)));
  const mid = (t: number) => s + lean * 0.12 * t * t;
  const left = Array.from({ length: n }, (_, i): [number, number] => {
    const t = i / n;
    return [mid(t) - side(t), y + tall * t];
  });
  const right = Array.from({ length: n }, (_, i): [number, number] => {
    const t = (n - 1 - i) / n;
    return [mid(t) + side(t), y + tall * t];
  });
  return [...left, [mid(1), y + tall], ...right];
};

/** The firebox's back lit by the fire: hot at the foot of the flames, sooted toward the edges. */
const fireGlow: Paint = (g, w, h) => {
  const hot = g.createRadialGradient(w / 2, h * 0.95, h * 0.05, w / 2, h * 0.9, h * 0.95);
  hot.addColorStop(0, "#ffd27a");
  hot.addColorStop(0.35, "#e0762a");
  hot.addColorStop(0.75, "#5a2412");
  hot.addColorStop(1, "#1c1410");
  g.fillStyle = hot;
  g.fillRect(0, 0, w, h);
};

/** A sword hung flat on a wall: its hilt at (s0, y0), its point at (s1, y1); a broad blade, a crossguard, a grip, a pommel. */
const sword = (w: Wall, s0: number, y0: number, s1: number, y1: number, d: number) => {
  const l = Math.hypot(s1 - s0, y1 - y0);
  const us = (s1 - s0) / l;
  const uy = (y1 - y0) / l;
  const ps = -uy;
  const py = us;
  const at = (k: number, side: number): [number, number] => [s0 + us * k + ps * side, y0 + uy * k + py * side];
  setMat("blade");
  wpoly(w, [at(0, -0.03), at(0, 0.03), at(l - 0.14, 0.024), at(l, 0), at(l - 0.14, -0.024)], d, "light");
  setMat("blade.fuller");
  wpoly(w, [at(0.04, -0.006), at(0.04, 0.006), at(l - 0.25, 0.004), at(l - 0.25, -0.004)], d + 0.002, "mid");
  setMat("hilt");
  rod(wp(w, ...at(0, -0.13), d + 0.01), wp(w, ...at(0, 0.13), d + 0.01), 4);
  setMat("grip");
  rod(wp(w, ...at(-0.01, 0), d + 0.01), wp(w, ...at(-0.17, 0), d + 0.01), 5);
  setMat("hilt");
  blob(wp(w, ...at(-0.2, 0), d + 0.01), 0.03, 0.03, 0.03, "mid", 8);
};

// ---------------------------------------------------------------- the street wall: the doors, the pegs, the rack

/** The fanlight over the street doors: the day through a sunburst of bars. */
const fanlight: Paint = (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#9ccaee");
  sky.addColorStop(1, "#eef4ee");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#3a2618";
  g.lineWidth = Math.max(3, w * 0.02);
  g.beginPath();
  for (let i = 1; i < 6; i += 1) {
    const a = Math.PI + (i / 6) * Math.PI;
    g.moveTo(w / 2, h);
    g.lineTo(w / 2 + Math.cos(a) * w, h + Math.sin(a) * w);
  }
  g.stroke();
};

const streetDoors = () => {
  const s0 = R - 0.9;
  const s1 = R + 0.9;
  const spring = 2.4;
  const h: Hole = { x0: s0, x1: s1, y0: 0, y1: spring, head: "round" };
  setMat("door");
  wbox(NEAR, s0, R - 0.01, 0, spring, 0, 0.06, "mid");
  wbox(NEAR, R + 0.01, s1, 0, spring, 0, 0.06, "mid");
  setMat("iron");
  for (const y of [0.4, 1.2, 2.0]) {
    wbox(NEAR, s0 + 0.08, R - 0.1, y - 0.04, y + 0.04, 0.06, 0.075, "dark");
    wbox(NEAR, R + 0.1, s1 - 0.08, y - 0.04, y + 0.04, 0.06, 0.075, "dark");
  }
  for (const s of [R - 0.16, R + 0.16]) {
    const ring = flatDisc(0, 0, 0, 0.07, 10);
    for (let i = 0; i < ring.length; i += 1) {
      const p = ring[i] as V3;
      const q = ring[(i + 1) % ring.length] as V3;
      rod(wp(NEAR, s + p[0], 1.05 + p[2], 0.09), wp(NEAR, s + q[0], 1.05 + q[2], 0.09), 2);
    }
  }
  setMat("door.frame");
  wbox(NEAR, s0, s1, spring - 0.05, spring + 0.05, 0, 0.08);
  wbox(NEAR, R - 0.03, R + 0.03, spring, spring + 0.9, 0, 0.06);
  wbox(NEAR, s0 - 0.16, s0, 0, spring, 0, 0.1);
  wbox(NEAR, s1, s1 + 0.16, 0, spring, 0, 0.1);
  const arch = headOf({ ...h, x0: s0 - 0.08, x1: s1 + 0.08 }, 14);
  setMat("window.case");
  for (let i = 0; i + 1 < arch.length; i += 1) {
    const [a0, b0] = arch[i] as [number, number];
    const [a1, b1] = arch[i + 1] as [number, number];
    rod(wp(NEAR, a0, b0, 0.04), wp(NEAR, a1, b1, 0.04), 9);
  }
  setMat("glass");
  const top = spring + 0.9;
  wdecal(NEAR, s0, s1, top, spring, 0.01, (g, pw, ph) => {
    const k = pw / (s1 - s0);
    g.save();
    g.beginPath();
    for (const [hs, hy] of headOf(h, 24)) {
      g.lineTo((hs - s0) * k, (top - hy) * k);
    }
    g.closePath();
    g.clip();
    fanlight(g, pw, ph);
    g.restore();
  });
};

/** A cloak hung from a peg by its hood: gathered at the peg, falling over the shoulders, then in folds to its hem. */
const cloak = (s: number, top: number, long: number, tone: ToneName) => {
  setMat("cloak");
  const cols = 8;
  const row = (y: number, half: number, out: number, fold: number) =>
    Array.from({ length: cols + 1 }, (_, i): V3 => {
      const u = (i / cols) * 2 - 1;
      return wp(NEAR, s + u * half, y, out + (i % 2 === 1 ? fold : 0) + (1 - u * u) * out * 0.8);
    });
  const rows = [row(top, 0.06, 0.1, 0.0), row(top - 0.2, 0.22, 0.1, 0.025), row(top - long * 0.6, 0.27, 0.07, 0.05), row(top - long, 0.31, 0.06, 0.06)];
  for (let j = 0; j + 1 < rows.length; j += 1) {
    const a = rows[j] as V3[];
    const b = rows[j + 1] as V3[];
    for (let i = 0; i < cols; i += 1) {
      quad(a[i] as V3, a[i + 1] as V3, b[i + 1] as V3, b[i] as V3, tone);
    }
  }
  // the hood, hung over the peg
  blob(wp(NEAR, s, top - 0.06, 0.15), 0.11, 0.12, 0.07, tone, 12);
};

const pegsAndRack = () => {
  // pegs by the doors, cloaks and a hat on them
  const p0 = R + 1.8;
  setMat("rail");
  wbox(NEAR, p0, p0 + 1.3, 1.72, 1.84, 0, 0.04);
  setMat("peg");
  for (let i = 0; i < 4; i += 1) {
    const s = p0 + 0.18 + i * 0.32;
    rod(wp(NEAR, s, 1.77, 0.04), wp(NEAR, s, 1.82, 0.16), 3);
  }
  cloak(p0 + 0.18, 1.8, 1.05, "mid");
  cloak(p0 + 0.5, 1.8, 0.9, "dark");
  cloak(p0 + 1.14, 1.8, 1.15, "light");
  setMat("hat");
  blob(wp(NEAR, p0 + 0.82, 1.82, 0.14), 0.13, 0.03, 0.13, "mid", 12);
  blob(wp(NEAR, p0 + 0.82, 1.88, 0.14), 0.07, 0.07, 0.07, "mid", 10);
  // the weapon rack on the other side: spears and staves standing in it, swords hung on it
  const r0 = R - 2.7;
  const rw = 0.95;
  setMat("rack");
  wbox(NEAR, r0, r0 + rw, 0.25, 0.32, 0, 0.3);
  wbox(NEAR, r0, r0 + rw, 1.35, 1.42, 0, 0.12);
  wbox(NEAR, r0, r0 + rw, 0, 0.06, 0, 0.3);
  for (const s of [r0, r0 + rw - 0.04]) {
    wbox(NEAR, s, s + 0.04, 0, 1.45, 0, 0.3);
  }
  for (let i = 0; i < 4; i += 1) {
    const s = r0 + 0.15 + i * 0.21;
    const top = 2.0 + (i % 2) * 0.18;
    setMat("spear");
    rod(wp(NEAR, s, 0.06, 0.18), wp(NEAR, s + 0.03, top, 0.1), 3);
    spearHead(NEAR, s + 0.03, top + 0.3, 0, 1, 0.1);
  }
  sword(NEAR, r0 + 0.47, 1.55, r0 + 0.47, 0.4, 0.24);
};

// ---------------------------------------------------------------- the tables

/** A tankard: staves and two hoops, foam over its rim, a handle. */
const tankard = (x: number, z: number, y: number, turn: number) => {
  setMat("tankard");
  captureItem({ k: "drum", x, z, rad: 0.05, y0: y, y1: y + 0.14, tone: "mid", top: "paper", hoops: [0.2, 0.8], bulge: 0 });
  setMat("tankard.handle");
  const hx = Math.cos(turn);
  const hz = Math.sin(turn);
  const a: V3 = [x + hx * 0.05, y + 0.11, z + hz * 0.05];
  const b: V3 = [x + hx * 0.1, y + 0.1, z + hz * 0.1];
  const c: V3 = [x + hx * 0.1, y + 0.04, z + hz * 0.1];
  const d: V3 = [x + hx * 0.05, y + 0.03, z + hz * 0.05];
  rod(a, b, 3);
  rod(b, c, 3);
  rod(c, d, 3);
};

/** A three-legged stool. */
const stool = (x: number, z: number) => {
  setMat("stool");
  disc(x, z, STOOL.r, STOOL.seat, STOOL.top, 28);
  setMat("stool.leg");
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + 0.4;
    rod([x + Math.cos(a) * 0.1, STOOL.seat, z + Math.sin(a) * 0.1], [x + Math.cos(a) * 0.17, 0, z + Math.sin(a) * 0.17], 3);
  }
};

/** A round table on a pedestal (the 2D set's), stools round it, tankards and plates on it. */
const table = (x: number, z: number, stools: [number, number][], cups: number, seed: string) => {
  const r = rng(seed);
  setMat("table");
  disc(x, z, 0.62, 0.71, 0.77, 48);
  setMat("table.base");
  lathe(
    x,
    z,
    [
      [0.1, 0.07],
      [0.065, 0.16],
      [0.06, 0.6],
      [0.09, 0.71],
    ],
    "dark",
    16
  );
  box([x - 0.38, x + 0.38], [0, 0.07], [z - 0.06, z + 0.06], "dark");
  box([x - 0.06, x + 0.06], [0, 0.07], [z - 0.38, z + 0.38], "dark");
  for (const [dx, dz] of stools) {
    stool(x + dx, z + dz);
  }
  for (let i = 0; i < cups; i += 1) {
    const a = r() * TAU;
    const d = 0.2 + r() * 0.3;
    tankard(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.77, r() * TAU);
  }
  setMat("plate");
  for (let i = 0; i < 2; i += 1) {
    const a = r() * TAU;
    const d = 0.25 + r() * 0.2;
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    poly(flatDisc(px, 0.776, pz, 0.08, 24), "mid");
    lathe(
      px,
      pz,
      [
        [0.08, 0.776],
        [0.115, 0.79],
      ],
      "mid",
      24
    );
    if (i === 0) {
      setMat("bread");
      blob([px, 0.81, pz], 0.075, 0.04, 0.05, "mid", 12);
      setMat("plate");
    }
  }
};

/** A long trestle table with a bench either side. */
const longTable = (x: number, z: number, seed: string) => {
  const r = rng(seed);
  setMat("table");
  box([x - 1.1, x + 1.1], [0.71, 0.77], [z - 0.4, z + 0.4], "mid");
  setMat("table.base");
  for (const dx of [-0.85, 0.85]) {
    box([x + dx - 0.05, x + dx + 0.05], [0.06, 0.71], [z - 0.06, z + 0.06], "dark");
    box([x + dx - 0.06, x + dx + 0.06], [0, 0.07], [z - 0.34, z + 0.34], "dark");
  }
  box([x - 0.85, x + 0.85], [0.25, 0.31], [z - 0.04, z + 0.04], "dark");
  for (const dz of [-0.7, 0.7]) {
    setMat("stool");
    box([x - 1.0, x + 1.0], [0.42, 0.47], [z + dz - 0.15, z + dz + 0.15], "mid");
    setMat("table.base");
    for (const dx of [-0.8, 0.8]) {
      box([x + dx - 0.04, x + dx + 0.04], [0, 0.42], [z + dz - 0.12, z + dz + 0.12], "dark");
    }
  }
  for (let i = 0; i < 4; i += 1) {
    tankard(x - 0.8 + i * 0.5 + (r() - 0.5) * 0.15, z + (r() - 0.5) * 0.5, 0.77, r() * TAU);
  }
};

/** Barrels and crates stacked in a corner. */
const barrel = (x: number, z: number, y0 = 0) => {
  setMat("barrel");
  captureItem({ k: "drum", x, z, rad: 0.28, y0, y1: y0 + 0.85, tone: "mid", top: "dark", hoops: [0.1, 0.3, 0.7, 0.9], bulge: 0.06 });
};

const crate = (x: number, z: number, s: number, y0 = 0) => {
  setMat("crate");
  box([x - s / 2, x + s / 2], [y0, y0 + s], [z - s / 2, z + s / 2], "mid");
  setMat("crate.batten");
  for (const [a, b] of [
    [y0, y0 + 0.07],
    [y0 + s - 0.07, y0 + s],
  ] as const) {
    box([x - s / 2 - 0.01, x + s / 2 + 0.01], [a, b], [z - s / 2 - 0.01, z + s / 2 + 0.01], "dark");
  }
};

const furniture = () => {
  // the 2D set's two tables at the left: by the quest board, and the nearest, the big man's
  table(-3.4, 5.6, [
    [-0.85, 0.1],
    [0.8, -0.2],
    [0.05, -0.85],
  ], 3, "t1");
  table(BIG_TABLE.x, BIG_TABLE.z, [BIG_STOOL, [0.8, -0.2]], 2, "t2");
  // more down the hall toward the street, clear of the middle where the lens stands
  table(-3.1, -0.6, [
    [0.85, 0.1],
    [-0.2, 0.85],
    [-0.3, -0.8],
  ], 3, "t3");
  longTable(-3.0, -3.9, "t4");
  table(2.7, -3.4, [
    [-0.85, 0.1],
    [0.2, -0.85],
    [0.6, 0.65],
  ], 2, "t5");
  // more in the hall's right half, either side of the fire
  table(5.3, -3.1, [
    [-0.8, 0.25],
    [0.75, -0.3],
    [0.1, 0.85],
  ], 2, "t6");
  table(5.5, 3.5, [
    [-0.85, -0.1],
    [0.55, 0.65],
    [0.6, -0.65],
  ], 3, "t7");
  // stools drawn up either side of the fire, firewood stacked by it
  stool(R - 1.45, -1.45);
  stool(R - 1.4, 1.4);
  setMat("log");
  for (let i = 0; i < 9; i += 1) {
    const row = Math.floor(i / 4);
    const k = i % 4;
    const y = 0.07 + row * 0.12;
    const x = R - 0.52 + (k - 1.5) * 0.125 + row * 0.06;
    if (row === 2 && k > 0) {
      continue;
    }
    rod([x, y, 1.35], [x + (k - 1.5) * 0.01, y, 1.95], 8);
  }
  // barrels and crates in the corner by the street doors, a sack against them
  barrel(R - 0.6, -5.4);
  barrel(R - 1.2, -5.55);
  barrel(R - 0.55, -4.75);
  crate(R - 1.4, -4.8, 0.5);
  crate(R - 1.35, -4.85, 0.38, 0.5);
  // a barrel by the quest board's end with a pair of crossed staves leaning on the wall
  barrel(-5.0, 6.65);
  // the runner from the doors to the counter
  setMat("rug");
  poly(
    [
      [-0.7, 0.006, F + 0.4],
      [0.7, 0.006, F + 0.4],
      [0.7, 0.006, 3.2],
      [-0.7, 0.006, 3.2],
    ],
    "mid"
  );
  // its border: a band of gold in from each edge
  setMat("rug.border");
  const band = (x0: number, x1: number, z0: number, z1: number) =>
    poly(
      [
        [x0, 0.007, z0],
        [x1, 0.007, z0],
        [x1, 0.007, z1],
        [x0, 0.007, z1],
      ],
      "dark"
    );
  band(-0.62, -0.54, F + 0.48, 3.12);
  band(0.54, 0.62, F + 0.48, 3.12);
  band(-0.54, 0.54, F + 0.48, F + 0.56);
  band(-0.54, 0.54, 3.04, 3.12);
  // an oval rug before the hearth, banded crimson and gold
  const oval = (inset: number, y: number): V3[] =>
    flatDisc(0, 0, 0, 1, 40).map((p): V3 => [R - 2.05 + p[0] * (0.78 - inset), y, p[2] * (1.12 - inset)]);
  for (const [inset, y, mat, tone] of [
    [0, 0.006, "rug.border", "dark"],
    [0.07, 0.007, "rug", "mid"],
    [0.2, 0.008, "rug.border", "dark"],
    [0.25, 0.009, "rug", "mid"],
  ] as const) {
    setMat(mat);
    poly(oval(inset, y), tone);
  }
};

// ---------------------------------------------------------------- the lanterns

/** An iron lantern hung on a chain from the beam over it, amber glass, a little roof; its light. */
const lantern = (x: number, z: number, y: number) => {
  const k = 0.14;
  setMat("lantern.iron");
  rod([x, y + 0.62, z], [x, BEAM, z], 1.5);
  box([x - 0.05, x + 0.05], [BEAM - 0.04, BEAM], [z - 0.05, z + 0.05], "ink");
  box([x - k - 0.03, x + k + 0.03], [y + 0.44, y + 0.49], [z - k - 0.03, z + k + 0.03], "ink");
  const apex: V3 = [x, y + 0.64, z];
  const roof: V3[] = [
    [x - k - 0.03, y + 0.49, z - k - 0.03],
    [x + k + 0.03, y + 0.49, z - k - 0.03],
    [x + k + 0.03, y + 0.49, z + k + 0.03],
    [x - k - 0.03, y + 0.49, z + k + 0.03],
  ];
  for (let i = 0; i < 4; i += 1) {
    poly([roof[i] as V3, roof[(i + 1) % 4] as V3, apex], "ink");
  }
  box([x - k - 0.01, x + k + 0.01], [y - 0.05, y], [z - k - 0.01, z + k + 0.01], "ink");
  for (const [dx, dz] of [
    [-k, -k],
    [k, -k],
    [k, k],
    [-k, k],
  ] as const) {
    rod([x + dx, y, z + dz], [x + dx, y + 0.44, z + dz], 2);
  }
  setMat("lantern");
  box([x - k + 0.008, x + k - 0.008], [y, y + 0.44], [z - k + 0.008, z + k - 0.008], "paper");
  setMat("lantern.wood");
  const kb = k - 0.004;
  for (const [dx, dz] of [
    [0, -kb],
    [0, kb],
    [-kb, 0],
    [kb, 0],
  ] as const) {
    const a: V3 = dx === 0 ? [x - kb, y + 0.22, z + dz] : [x + dx, y + 0.22, z - kb];
    const b: V3 = dx === 0 ? [x + kb, y + 0.22, z + dz] : [x + dx, y + 0.22, z + kb];
    rod(a, b, 2);
  }
  light3([x, y + 0.22, z], "lantern");
};

const lanterns = () => {
  for (const [x, z] of [
    // over the counter, either side of the sign's middle
    [0.3, 4.5],
    [2.7, 4.5],
    // over the two tables at the left
    [-3.4, 4.5],
    [-4.0, 3.0],
    // down the hall
    [-1.9, 1.5],
    [2.4, 0],
    [-3.0, -1.5],
    [2.6, -3.0],
    [-2.0, -4.5],
    [0.6, -4.5],
    // over the two tables in the right half
    [5.3, -3.0],
    [5.5, 3.0],
  ] as const) {
    lantern(x, z, 2.55);
  }
};

// ---------------------------------------------------------------- the hall

export const guildHall: Room = () => {
  lens(540);
  shell();
  questBoard();
  banner(QUEST.x0 - L + 0.35, 3.85, 2.75, 0.55);
  banner(QUEST.x1 - L - 0.35, 3.85, 2.75, 0.55);
  shieldAndSpears((QUEST.x0 + QUEST.x1) / 2 - L, 3.15);
  counter();
  sign();
  skull(1.5, 3.25);
  shelves();
  masterDoor();
  pigeonholes();
  setMat("ranks.board");
  wbox(RIGHT, B - 3.7, B - 2.3, 1.15, 2.5, 0, 0.04, "dark");
  setMat("ranks");
  wdecal(RIGHT, B - 3.65, B - 2.35, 2.45, 1.2, 0.041, rankChart, 400);
  fireplace();
  streetDoors();
  pegsAndRack();
  furniture();
  lanterns();
};

// ---------------------------------------------------------------- its paint and light

/**
 * The hall's materials and light, painted as a TV anime's background: honey boards and dark oak, cream plaster,
 * crimson and gold; a warm afternoon sun through the left windows laid across the floor, warm lanterns and the fire,
 * the shade leaning cool against them.
 */
export const GUILD_RIG: SetRig = {
  materials: {
    floor: { pattern: "planks", albedo: "#b98552", albedo2: "#6a4128", turn: true, scale: 1.4 },
    ceiling: { pattern: "planks", albedo: "#7a5236", albedo2: "#4a2e1c", turn: true, scale: 1.2 },
    beam: { pattern: "timber", albedo: "#5e3b24" },
    post: { pattern: "timber", albedo: "#5a3822", turn: true },
    brace: { pattern: "timber", albedo: "#5a3822", line: { as: "rod", r: 0.075 } },
    wall: { pattern: "plaster", albedo: "#f0dcb8", albedo2: "#e6cca2", weather: 0.04 },
    "wall.reveal": { pattern: "plaster", albedo: "#ead2a8", albedo2: "#dcc098", weather: 0 },
    boards: { pattern: "planks", albedo: "#c48e58", albedo2: "#7a4e2e", turn: true, scale: 1.5 },
    wainscot: { pattern: "planks", albedo: "#8e5c36", albedo2: "#5a3820", scale: 0.9 },
    rail: { pattern: "timber", albedo: "#5a3822" },
    glass: { pattern: "plain", albedo: "#ffffff", glow: 1.05, noShadow: true },
    "window.frame": { pattern: "timber", albedo: "#4e3220", line: { as: "rod", r: 0.03 } },
    "window.case": { pattern: "timber", albedo: "#5a3822", line: { as: "rod", r: 0.05 } },
    questboard: { pattern: "plain", albedo: "#a8784a" },
    "questboard.frame": { pattern: "timber", albedo: "#4e3020" },
    "questboard.head": { pattern: "plain", albedo: "#ffffff" },
    notice: {
      paper: { pattern: "plain", albedo: "#f6ecd4", edge: 0.6 },
      light: { pattern: "plain", albedo: "#efdcb4", edge: 0.6 },
      default: { pattern: "plain", albedo: "#e8d8c0", edge: 0.6 },
    },
    "notice.ink": { pattern: "plain", albedo: "#ffffff", edge: 0 },
    banner: { pattern: "cloth", albedo: "#a4262c" },
    "banner.hem": { pattern: "plain", albedo: "#e8c869" },
    "banner.crest": { pattern: "plain", albedo: "#ffffff", edge: 0 },
    "banner.pole": { pattern: "metal", albedo: "#2a2622", line: { as: "rod", r: 0.02 } },
    spear: { pattern: "timber", albedo: "#6a4428", line: { as: "rod", r: 0.02 } },
    "spear.head": { pattern: "metal", albedo: "#b8bcc4", gloss: 0.6 },
    shield: { pattern: "timber", albedo: "#3a3a42" },
    "shield.face": { pattern: "plain", albedo: "#ffffff" },
    "shield.boss": { pattern: "metal", albedo: "#8a8c94", gloss: 0.6, smooth: true, outlineOnly: true, even: true },
    plaque: { pattern: "timber", albedo: "#4a2c1a" },
    bone: {
      mid: { pattern: "plain", albedo: "#bfa882", smooth: true, outlineOnly: true, even: true },
      default: { pattern: "plain", albedo: "#e8dab8", smooth: true, outlineOnly: true, even: true },
    },
    "bone.dark": { pattern: "plain", albedo: "#3a2418", smooth: true, outlineOnly: true, even: true },
    horn: { pattern: "plain", albedo: "#d6c094", even: true, outlineOnly: true, line: { as: "rod", k: 0.009 } },
    "horn.tip": { pattern: "plain", albedo: "#6a5440", even: true, outlineOnly: true, line: { as: "rod", k: 0.009 } },
    counter: { pattern: "timber", albedo: "#7a4a2a" },
    "counter.panel": { pattern: "timber", albedo: "#8e5a34" },
    "counter.top": { pattern: "timber", albedo: "#5c3820", gloss: 0.3 },
    "counter.plinth": { pattern: "plain", albedo: "#3a2414" },
    ledger: { pattern: "plain", albedo: "#6a2a22" },
    "ledger.pages": { pattern: "plain", albedo: "#ffffff", edge: 0 },
    paper: {
      light: { pattern: "plain", albedo: "#eadab8" },
      default: { pattern: "plain", albedo: "#f6eedc" },
    },
    inkwell: { pattern: "plain", albedo: "#1e2028", gloss: 0.6 },
    quill: { pattern: "plain", albedo: "#f4f0e8" },
    sign: { pattern: "timber", albedo: "#3a2416" },
    "sign.face": { pattern: "plain", albedo: "#ffffff", edge: 0.4 },
    iron: { pattern: "plain", albedo: "#2a2a30", gloss: 0.2, line: { as: "rod", r: 0.014 } },
    brass: { pattern: "gold", albedo: "#c8a050" },
    shelf: { pattern: "timber", albedo: "#6a4228" },
    "shelf.front": { pattern: "timber", albedo: "#7a4c2c" },
    "shelf.back": { pattern: "plain", albedo: "#3a2416" },
    book: {
      dark: { pattern: "plain", albedo: "#2f4a6a" },
      light: { pattern: "plain", albedo: "#c8a060" },
      other: { pattern: "plain", albedo: "#3f6a44" },
      paper: { pattern: "plain", albedo: "#e6d6b4" },
      default: { pattern: "plain", albedo: "#8a2e28" },
    },
    jar: {
      dark: { pattern: "plain", albedo: "#5a7a6a", gloss: 0.5 },
      light: { pattern: "plain", albedo: "#c8b07a", gloss: 0.5 },
      default: { pattern: "plain", albedo: "#9a5a3a", gloss: 0.4 },
    },
    strongbox: { pattern: "timber", albedo: "#4a2e1a" },
    crate: { pattern: "planks", albedo: "#a8784a", albedo2: "#6a4628", scale: 0.6 },
    "crate.batten": { pattern: "timber", albedo: "#6a4628" },
    door: { pattern: "planks", albedo: "#6a4026", albedo2: "#3a2414", turn: true, scale: 0.7 },
    "door.frame": { pattern: "timber", albedo: "#4a2c1a" },
    stone: { pattern: "ashlar", albedo: "#c8b494", albedo2: "#8a7660" },
    soot: { pattern: "plain", albedo: "#1c1410" },
    hearth: { pattern: "ashlar", albedo: "#a8987e", albedo2: "#6a5a48", scale: 1.4 },
    mantel: { pattern: "timber", albedo: "#4e3020" },
    log: { pattern: "bark", albedo: "#4a3020", line: { as: "rod", r: 0.065 } },
    "fire.glow": { pattern: "plain", albedo: "#ffffff", glow: 1.3, noShadow: true, edge: 0 },
    fire: {
      paper: { pattern: "glow", albedo: "#ffe8a0", glow: 2.2, noShadow: true, edge: 0 },
      default: { pattern: "glow", albedo: "#ff9a3a", glow: 2.0, noShadow: true, edge: 0 },
    },
    frame: { pattern: "timber", albedo: "#3a2416" },
    map: { pattern: "plain", albedo: "#ffffff", edge: 0.3 },
    blade: { pattern: "metal", albedo: "#c8ccd4", gloss: 0.7 },
    "blade.fuller": { pattern: "metal", albedo: "#8a909c", gloss: 0.5, edge: 0 },
    hilt: { pattern: "gold", albedo: "#b8903e", smooth: true, even: true, line: { as: "rod", r: 0.02 } },
    grip: { pattern: "plain", albedo: "#4a2c1c", line: { as: "rod", r: 0.018 } },
    "ranks.board": { pattern: "timber", albedo: "#4a2c1a" },
    ranks: { pattern: "plain", albedo: "#ffffff", edge: 0.3 },
    cloak: {
      dark: { pattern: "cloth", albedo: "#3a4a6a", even: true },
      light: { pattern: "cloth", albedo: "#8a7a5a", even: true },
      default: { pattern: "cloth", albedo: "#7a3a2a", even: true },
    },
    hat: { pattern: "plain", albedo: "#5a4030", smooth: true, even: true },
    peg: { pattern: "timber", albedo: "#5a3822", line: { as: "rod", r: 0.02 } },
    rack: { pattern: "timber", albedo: "#5a3822" },
    tankard: {
      paper: { pattern: "plain", albedo: "#fbf4e2" },
      default: { pattern: "planks", albedo: "#9a6a3e", albedo2: "#5a3a22", turn: true, scale: 0.25 },
    },
    "tankard.hoop": { pattern: "metal", albedo: "#3a3a40" },
    "tankard.handle": { pattern: "timber", albedo: "#7a4e2e", line: { as: "rod", r: 0.012 } },
    stool: { pattern: "timber", albedo: "#8a5a34", smooth: 40 },
    "stool.leg": { pattern: "timber", albedo: "#6a4428", line: { as: "rod", r: 0.024 } },
    table: { pattern: "timber", albedo: "#a26e44", smooth: 40, even: true },
    "table.base": { pattern: "timber", albedo: "#5a3822" },
    plate: { pattern: "plain", albedo: "#a8a092", gloss: 0.3, even: true },
    bread: { pattern: "plain", albedo: "#b8743a", smooth: true, outlineOnly: true, even: true },
    barrel: {
      dark: { pattern: "planks", albedo: "#6a4428", albedo2: "#3a2414", scale: 0.4 },
      default: { pattern: "planks", albedo: "#9a6840", albedo2: "#4e3220", turn: true, scale: 0.6 },
    },
    "barrel.hoop": { pattern: "metal", albedo: "#3a3a40" },
    rug: { pattern: "carpet", albedo: "#9a3a2c" },
    "rug.border": { pattern: "plain", albedo: "#d8b060" },
    "lantern.iron": { pattern: "metal", albedo: "#22222a", line: { as: "rod", r: 0.012 } },
    lantern: { pattern: "lamp", albedo: "#ffb04c", albedo2: "#c0601e", glow: 1.9, noShadow: true, unit: true },
    "lantern.wood": { pattern: "timber", albedo: "#3a2418", noShadow: true, line: { as: "rod", r: 0.01 } },
  },
  light: {
    // an afternoon sun low through the left windows, from a little toward the street
    sun: [-0.8, 0.5, -0.32],
    sunColor: [1.38, 1.1, 0.78],
    // the shade leans cool against the warm key and the lamps; the room's own light off the boards is warm
    shade: [0.72, 0.77, 0.98],
    sky: [0.97, 0.93, 0.92],
    bounce: [1.0, 0.86, 0.7],
    haze: [0.94, 0.84, 0.68],
    shafts: 0.04,
    shaftTop: 5,
    sunStrength: 0.72,
    ambient: 0.85,
    shadeChroma: 1,
    shadeSat: 0.3,
    wallBounce: { color: [0.22, 0.15, 0.08], height: 2.2 },
    rise: { from: 2.6, to: 4.4, amount: 0.22 },
  },
  haze: { color: "#e8cca2", distance: 70 },
  sky: {
    zenith: "#84bde8",
    horizon: "#f2ecdc",
    ground: "#cdb894",
    sunDir: [-0.8, 0.5, -0.32],
    sunGlow: "#fff0d0",
    sunSize: 0,
    clouds: 0.3,
    cloudLit: "#ffffff",
    cloudShade: "#e0d8e8",
  },
  lights: {
    lantern: { color: "#ffb060", intensity: 2.4, radius: 4.5, halo: 1.0 },
    fire: { color: "#ff8a3a", intensity: 3.0, radius: 4.0, halo: 1.3 },
  },
  shadowHalf: 14,
  floorAo: 0.3,
};
