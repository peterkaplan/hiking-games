import { TAU } from "../../engine/util";
import { lens, light3, type SetCtx, setMat, type V3 } from "../town";
import { box, column, flatDisc, lathe, poly, quad, type Room, rod } from "./room-kit";
import { MORE_ROOMS } from "./rooms-more";

/**
 * The 3D versions of the sets backgrounds.ts paints in screen space (the
 * doors, the god's white space, the rooms of the other series), built in
 * metres from the same captured primitives the street sets record, so the
 * port builds and paints them as it does those. Each stands where the 2D
 * picture puts its pieces, seen through town.ts's lens (eye 1.08 m), and is
 * whole enough to be seen from anywhere near.
 *
 * Material scopes name what each piece is made of; port-sets.ts paints them.
 */

// ---------------------------------------------------------------- the god's white space

/** Where the gold ring lies on the floor of the white space: under the goddess, its radius and width. */
export const WHITE_RING = { x: 0.3, z: 5.5, r: 1.6, w: 0.05 };

/**
 * A fluted column standing at (x, z): a square plinth, a moulded base, a
 * shaft of `flutes` grooves narrowing a little as it rises, a capital and its
 * abacus, `h` metres to the abacus's top. Its pieces in `<mat>` and
 * `<mat>.base`.
 */
const flutedColumn = (x: number, z: number, rad: number, h: number, mat: string, flutes = 20) => {
  setMat(`${mat}.base`);
  const plinth = rad * 1.45;
  box([x - plinth, x + plinth], [0, rad * 0.55], [z - plinth, z + plinth], "light");
  const y0 = rad * 0.55;
  lathe(
    x,
    z,
    [
      [rad * 1.3, y0],
      [rad * 1.36, y0 + rad * 0.14],
      [rad * 1.3, y0 + rad * 0.28],
      [rad * 1.12, y0 + rad * 0.36],
      [rad * 1.18, y0 + rad * 0.46],
      [rad, y0 + rad * 0.56],
    ],
    "light",
    24
  );
  const s0 = y0 + rad * 0.56;
  const s1 = h - rad * 1.15;
  const top = rad * 0.86;
  // the shaft: each flute a shallow groove between two arrises
  setMat(mat);
  const n = flutes;
  const deep = rad * 0.06;
  const at = (a: number, r: number, y: number): V3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  for (let k = 0; k < n; k += 1) {
    const a0 = (k / n) * TAU;
    const am = ((k + 0.5) / n) * TAU;
    const a1 = ((k + 1) / n) * TAU;
    quad(at(a0, rad, s0), at(am, rad - deep, s0), at(am, top - deep * 0.86, s1), at(a0, top, s1), "light");
    quad(at(am, rad - deep, s0), at(a1, rad, s0), at(a1, top, s1), at(am, top - deep * 0.86, s1), "light");
  }
  // the capital: a necking, the echinus swelling out to the square abacus
  setMat(`${mat}.base`);
  lathe(
    x,
    z,
    [
      [top, s1],
      [top * 1.06, s1 + rad * 0.1],
      [top, s1 + rad * 0.2],
      [top * 1.12, s1 + rad * 0.42],
      [rad * 1.3, s1 + rad * 0.72],
      [rad * 1.38, s1 + rad * 0.8],
    ],
    "light",
    24
  );
  const ab = rad * 1.42;
  box([x - ab, x + ab], [s1 + rad * 0.8, h], [z - ab, z + ab], "light");
};

/**
 * Where the dead are met: a pale floor running out to a horizon that melts
 * into the sky, polished so that toward the horizon it is all mirror; giant
 * fluted columns far off under their entablature, too tall for the frame; a
 * thin ring of gold glowing on the floor under where the goddess stands.
 * The floor itself is the rig's mirror (SetRig.mirror): what stands on it
 * is seen again in it, the sky below the horizon.
 */
const white: Room = () => {
  lens(540);
  setMat("floor");
  poly(flatDisc(0, 0, 10, 420, 64), "light");
  // the ring of gold, lying on the floor
  setMat("ring");
  const { x: rx, z: rz, r: rr, w: rw } = WHITE_RING;
  const segs = 128;
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * TAU;
    const a1 = ((i + 1) / segs) * TAU;
    const p = (a: number, r: number): V3 => [rx + Math.cos(a) * r, 0.004, rz + Math.sin(a) * r];
    quad(p(a0, rr - rw / 2), p(a1, rr - rw / 2), p(a1, rr + rw / 2), p(a0, rr + rw / 2), "light");
  }
  // the colonnade: thirteen columns on an arc 160 m out round the lens, 8 degrees apart, so three or four stand in the frame
  const R = 160;
  const H = 60;
  const rad = 2.2;
  const step = (8 * Math.PI) / 180;
  const first = -6 * step;
  for (let i = 0; i < 13; i += 1) {
    const a = first + i * step;
    flutedColumn(Math.sin(a) * R, Math.cos(a) * R, rad, H, "column");
  }
  // the entablature on their heads, an architrave and a cornice standing out over it, in 96 straight lengths
  const ring = (a: number, y: number): V3 => [Math.sin(a) * R, y, Math.cos(a) * R];
  const a0 = first - step * 0.75;
  const a1 = first + 12 * step + step * 0.75;
  setMat("column.lintel");
  for (let i = 0; i < 96; i += 1) {
    const b0 = a0 + ((a1 - a0) * i) / 96;
    const b1 = a0 + ((a1 - a0) * (i + 1)) / 96;
    beam(ring(b0, H), ring(b1, H), rad * 2.7, 3.4);
    beam(ring(b0, H + 3.4), ring(b1, H + 3.4), rad * 2.6, 3.0);
    beam(ring(b0, H + 6.4), ring(b1, H + 6.4), rad * 3.2, 1.3);
  }
};

/** A squared beam lying from a to b (their tops), `w` wide and `h` deep. */
const beam = (a: V3, b: V3, w: number, h: number) => {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const l = Math.hypot(dx, dz) || 1;
  const sx = (-dz / l) * (w / 2);
  const sz = (dx / l) * (w / 2);
  const c = (p: V3, s: number, y: number): V3 => [p[0] + sx * s, y, p[2] + sz * s];
  const top = a[1] + h;
  const bot = a[1];
  poly([c(a, -1, top), c(b, -1, top), c(b, 1, top), c(a, 1, top)], "light");
  poly([c(a, -1, bot), c(b, -1, bot), c(b, 1, bot), c(a, 1, bot)], "light");
  poly([c(a, -1, bot), c(b, -1, bot), c(b, -1, top), c(a, -1, top)], "light");
  poly([c(a, 1, bot), c(b, 1, bot), c(b, 1, top), c(a, 1, top)], "light");
};

// ---------------------------------------------------------------- the castle doors

/**
 * How open the great doors stand, 0 shut to 1 wide: `door=<n>` when the
 * caller has it from backgrounds.ts's doorOpenAt for the moment, else as a
 * still of the shot's effects shows them (ajar as backgrounds.ts holds it).
 */
const doorOpenOf = (fx: string[]) => {
  const given = fx.find((f) => f.startsWith("door="));
  if (given) {
    return Number(given.slice(5)) || 0;
  }
  if (fx.includes("closed") || fx.includes("shut")) {
    return 0;
  }
  if (fx.includes("ajar")) {
    return 0.277;
  }
  return 1;
};

const DOORWAY = { half: 1.6, spring: 3.0, z: 11, deep: 1.2 };

/** The arch's outline from the left foot over the top to the right foot, at depth z, its opening `grow` metres wider all round. */
const archLine = (grow: number, z: number, n = 24): V3[] => {
  const { half, spring } = DOORWAY;
  const r = half + grow;
  const pts: V3[] = [[-r, 0, z]];
  for (let i = 0; i <= n; i += 1) {
    const a = Math.PI - (i / n) * Math.PI;
    pts.push([Math.cos(a) * r, spring + Math.sin(a) * r, z]);
  }
  pts.push([r, 0, z]);
  return pts;
};

/** One leaf, hinged at its jamb, turned `angle` into the hall: its faces, its gold mouldings, its ring. */
const leaf = (side: -1 | 1, angle: number) => {
  const { half, spring } = DOORWAY;
  const hz = DOORWAY.z + 0.5;
  const hx = side * half;
  // a point of the leaf: u across from the hinge, y up, t through its thickness (negative toward the lens)
  const ux = -side * Math.cos(angle);
  const uz = Math.sin(angle);
  // the face toward the lens when shut, (0, 0, -1), turned with the leaf
  const nx = -side * Math.sin(angle);
  const nz = -Math.cos(angle);
  const at = (u: number, y: number, t: number): V3 => [hx + ux * u - nx * t, y, hz + uz * u - nz * t];
  const outline = (t: number): V3[] => {
    const pts: V3[] = [at(0, 0, t), at(half - 0.01, 0, t)];
    for (let i = 0; i <= 12; i += 1) {
      const a = Math.PI / 2 + (i / 12) * (Math.PI / 2);
      // from the top of the arch down to the hinge side
      const x = Math.cos(a) * half;
      const y = spring + Math.sin(a) * half;
      pts.push(at(half - 0.01 + x, y, t));
    }
    return pts;
  };
  setMat("door");
  poly(outline(-0.06), "mid");
  poly(outline(0.06), "mid");
  poly([at(half - 0.01, 0, -0.06), at(half - 0.01, 0, 0.06), at(half - 0.01, spring + half, 0.06), at(half - 0.01, spring + half, -0.06)], "dark");
  // gold mouldings: two panels on the face toward the lens
  setMat("door.gold");
  const frame = (u0: number, u1: number, y0: number, y1: number) => {
    const w = 0.045;
    for (const [a, b, c, d] of [
      [u0, u1, y0, y0 + w],
      [u0, u1, y1 - w, y1],
      [u0, u0 + w, y0, y1],
      [u1 - w, u1, y0, y1],
    ] as const) {
      poly([at(a, c, -0.075), at(b, c, -0.075), at(b, d, -0.075), at(a, d, -0.075)], "light");
    }
  };
  frame(0.22, half - 0.22, 0.45, 1.85);
  frame(0.22, half - 0.22, 2.1, 3.3);
  // the ring pull
  const ru = half - 0.32;
  poly(
    Array.from({ length: 16 }, (_, i): V3 => {
      const a = (i / 16) * TAU;
      return at(ru + Math.cos(a) * 0.09, 1.55 + Math.sin(a) * 0.09, -0.09);
    }),
    "light"
  );
};

/**
 * The castle's great doors at night, from the courtyard: a tall wall of dark
 * ashlar, the round-headed doorway in its paler moulding and gold, the oak
 * leaves standing open into the lit hall (or shut, or ajar on a line of warm
 * light). The hall's light comes out through the doorway and falls on the
 * flags in front; two lanterns burn either side.
 */
const doors: Room = (fx) => {
  lens(540);
  const { half, spring, z, deep } = DOORWAY;
  const open = doorOpenOf(fx);
  // the courtyard's flags, and a broad step up to the door
  setMat("ground");
  poly(
    [
      [-30, 0, -30],
      [30, 0, -30],
      [30, 0, z],
      [-30, 0, z],
    ],
    "dark"
  );
  setMat("step");
  box([-3.2, 3.2], [0, 0.16], [z - 1.4, z], "mid");
  // the wall, with the doorway cut out of it
  setMat("wall");
  const opening = archLine(0, z);
  poly([[-18, 0, z], ...opening, [18, 0, z], [18, 16, z], [-18, 16, z]], "dark");
  // the wall's thickness: the jambs and the arch's underside
  const back = z + deep;
  for (const s of [-1, 1]) {
    poly(
      [
        [s * half, 0, z],
        [s * half, 0, back],
        [s * half, spring, back],
        [s * half, spring, z],
      ],
      "dark"
    );
  }
  for (let i = 0; i < 16; i += 1) {
    const a0 = (i / 16) * Math.PI;
    const a1 = ((i + 1) / 16) * Math.PI;
    const p = (a: number, zz: number): V3 => [Math.cos(a) * half, spring + Math.sin(a) * half, zz];
    poly([p(a0, z), p(a1, z), p(a1, back), p(a0, back)], "dark");
  }
  // the wall's inner face, round the doorway, seen from the hall
  poly([[-18, 0, back], ...archLine(0, back), [18, 0, back], [18, 16, back], [-18, 16, back]], "dark");
  // the moulding round the arch and down the jambs, proud of the wall, and its line of gold
  setMat("arch");
  const voussoirs = 13;
  for (let i = 0; i < voussoirs; i += 1) {
    const a0 = (i / voussoirs) * Math.PI;
    const a1 = ((i + 1) / voussoirs) * Math.PI;
    const p = (a: number, r: number, zz: number): V3 => [Math.cos(a) * r, spring + Math.sin(a) * r, zz];
    const fz = z - 0.12;
    poly([p(a0, half, fz), p(a1, half, fz), p(a1, half + 0.55, fz), p(a0, half + 0.55, fz)], i % 2 === 0 ? "light" : "mid");
    poly([p(a0, half + 0.55, fz), p(a1, half + 0.55, fz), p(a1, half + 0.55, z), p(a0, half + 0.55, z)], "mid");
  }
  for (const s of [-1, 1]) {
    box([Math.min(s * half, s * (half + 0.55)), Math.max(s * half, s * (half + 0.55))], [0, spring], [z - 0.12, z], "light");
  }
  setMat("arch.gold");
  const gold = archLine(0.02, z - 0.125);
  for (let i = 1; i + 2 < gold.length; i += 1) {
    const a = gold[i] as V3;
    const b = gold[i + 1] as V3;
    rod(a, b, 2);
  }
  for (const s of [-1, 1]) {
    rod([s * (half + 0.02), 0, z - 0.125], [s * (half + 0.02), spring, z - 0.125], 2);
  }
  // the leaves: turned so the gap between them, seen from the front, is the 2D set's (80% of the doorway wide open)
  const angle = Math.acos(1 - 0.8 * open);
  leaf(-1, angle);
  leaf(1, angle);
  // the hall within: its floor and red runner, pillars, the far wall full of light
  setMat("hall.floor");
  poly(
    [
      [-7, 0, back],
      [7, 0, back],
      [7, 0, back + 16],
      [-7, 0, back + 16],
    ],
    "light"
  );
  // the threshold under the doorway, stone, the leaves swinging in over it
  setMat("step");
  poly(
    [
      [-half, 0.16, z],
      [half, 0.16, z],
      [half, 0.16, back],
      [-half, 0.16, back],
    ],
    "mid"
  );
  poly(
    [
      [-half, 0, back],
      [half, 0, back],
      [half, 0.16, back],
      [-half, 0.16, back],
    ],
    "dark"
  );
  setMat("hall.carpet");
  poly(
    [
      [-1.1, 0.005, back],
      [1.1, 0.005, back],
      [1.1, 0.005, back + 16],
      [-1.1, 0.005, back + 16],
    ],
    "mid"
  );
  setMat("hall.wall");
  for (const s of [-1, 1]) {
    poly(
      [
        [s * 7, 0, back],
        [s * 7, 0, back + 16],
        [s * 7, 9, back + 16],
        [s * 7, 9, back],
      ],
      "light"
    );
  }
  const far = back + 14;
  setMat("hall.far");
  poly(
    [
      [-7, 0, far],
      [7, 0, far],
      [7, 9, far],
      [-7, 9, far],
    ],
    "paper"
  );
  // a tall window of light at the end of the runner, a red banner either side
  setMat("hall.window");
  const win: V3[] = [[-1.2, 1.6, far - 0.02]];
  for (let i = 0; i <= 12; i += 1) {
    const a = Math.PI - (i / 12) * Math.PI;
    win.push([Math.cos(a) * 1.2, 5.6 + Math.sin(a) * 1.2, far - 0.02]);
  }
  win.push([1.2, 1.6, far - 0.02]);
  poly(win, "paper");
  // its leading: two mullions, transoms, the arch's own line
  setMat("hall.window.lead");
  const wz = far - 0.04;
  for (const x of [-0.4, 0.4]) {
    rod([x, 1.6, wz], [x, 5.6 + Math.sqrt(1.44 - x * x), wz], 2);
  }
  for (const y of [2.6, 3.6, 4.6, 5.6]) {
    rod([-1.2, y, wz], [1.2, y, wz], 2);
  }
  // the panelled dado along the foot of the far wall
  setMat("hall.dado");
  box([-7, 7], [0, 1.2], [far - 0.08, far], "mid");
  // a red banner either side of the window, where the open leaves let the lens see them
  for (const s of [-1, 1]) {
    const bx = s * 2.0;
    setMat("hall.banner");
    poly(
      [
        [bx - 0.38, 7.0, far - 0.05],
        [bx + 0.38, 7.0, far - 0.05],
        [bx + 0.38, 3.2, far - 0.05],
        [bx, 2.8, far - 0.05],
        [bx - 0.38, 3.2, far - 0.05],
      ],
      "mid"
    );
    setMat("hall.banner.gold");
    box([bx - 0.5, bx + 0.5], [7.0, 7.1], [far - 0.12, far - 0.02], "light");
    poly(
      [
        [bx - 0.16, 5.4, far - 0.06],
        [bx, 5.7, far - 0.06],
        [bx + 0.16, 5.4, far - 0.06],
        [bx, 5.1, far - 0.06],
      ],
      "light"
    );
  }
  for (const pz of [back + 3.5, back + 8.5]) {
    for (const s of [-1, 1]) {
      column(s * 3.2, pz, 0.42, 8, "hall.pillar");
    }
  }
  // the hall's lamps (shut leaves hide them: a lamp casts no shadow here, so it is not lit at all)
  if (open > 0.02) {
    light3([0, 3.2, back + 2.5], "hall", 1);
    light3([0, 4, far - 1.5], "hall", 1);
    light3([0, 2, z + 0.3], "doorway", open);
  }
  // a lantern either side of the door
  for (const s of [-1, 1]) {
    const lx = s * 2.2;
    setMat("lantern.iron");
    rod([lx, 2.75, z], [lx, 2.75, z - 0.4], 2.4);
    box([lx - 0.15, lx + 0.15], [2.72, 2.78], [z - 0.58, z - 0.28], "ink");
    setMat("lantern");
    box([lx - 0.12, lx + 0.12], [2.3, 2.72], [z - 0.55, z - 0.31], "paper");
    light3([lx, 2.5, z - 0.6], "lantern");
  }
};

// ---------------------------------------------------------------- the register

const ROOMS: Record<string, Room> = {
  white,
  doors,
  ...MORE_ROOMS,
};

export const isRoom = (location: string) => location in ROOMS;

export const buildRoom = (_ctx: SetCtx, location: string, fx: string[], p: number) => {
  ROOMS[location]?.(fx, p);
};
