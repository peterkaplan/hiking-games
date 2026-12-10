import { TAU } from "../../engine/util";
import { captureItem, lens, light3, type SetCtx, setMat, type ToneName, type V3 } from "../town";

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

type Room = (fx: string[], p: number) => void;

// ---------------------------------------------------------------- pieces

const poly = (pts: V3[], tone: ToneName = "mid", mat?: string) => {
  captureItem({ k: "poly", pts, tone, fill: "", mat });
};

const box = (x: [number, number], y: [number, number], z: [number, number], tone: ToneName = "mid", mat?: string) => {
  captureItem({ k: "box", x, y, z, tones: { front: tone, top: tone, side: tone, bottom: tone }, mat });
};

const rod = (a: V3, b: V3, px = 2, mat?: string) => {
  captureItem({ k: "line", a, b, px, tone: "ink", mat });
};

const column = (x: number, z: number, rad: number, h: number, mat: string) => {
  captureItem({ k: "drum", x, z, rad, y0: 0.4, y1: h - 0.5, tone: "light", top: "light", hoops: [], bulge: 0, mat });
  box([x - rad * 1.35, x + rad * 1.35], [0, 0.4], [z - rad * 1.35, z + rad * 1.35], "light", `${mat}.base`);
  box([x - rad * 1.45, x + rad * 1.45], [h - 0.5, h], [z - rad * 1.45, z + rad * 1.45], "light", `${mat}.base`);
};

/** A flat ring in the plane y, round (x, z), as quads. */
const ring = (x: number, y: number, z: number, r0: number, r1: number, mat: string, n = 64) => {
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * TAU;
    const a1 = ((i + 1) / n) * TAU;
    poly(
      [
        [x + Math.cos(a0) * r0, y, z + Math.sin(a0) * r0],
        [x + Math.cos(a1) * r0, y, z + Math.sin(a1) * r0],
        [x + Math.cos(a1) * r1, y, z + Math.sin(a1) * r1],
        [x + Math.cos(a0) * r1, y, z + Math.sin(a0) * r1],
      ],
      "light",
      mat
    );
  }
};

/** A disc lying in the plane y. */
const flatDisc = (x: number, y: number, z: number, r: number, n = 48): V3[] => Array.from({ length: n }, (_, i): V3 => [x + Math.cos((i / n) * TAU) * r, y, z + Math.sin((i / n) * TAU) * r]);

// ---------------------------------------------------------------- the god's white space

/**
 * Where the dead are met: a pale floor running out to a horizon that melts
 * into a white sky, a ring of tall white columns far behind, a faint circle of
 * gold under where the goddess stands. Luminous, soft, nothing in it casts a
 * hard shadow but what stands on the floor.
 */
const white: Room = () => {
  lens(540);
  // the floor: a pool of light where the figures stand, paling out to the horizon
  setMat("floor");
  poly(flatDisc(0, 0, 10, 420, 64), "light");
  light3([0, 2.6, 6], "pool", 1);
  // the colonnade, a half ring behind, far enough that the air softens it
  for (let i = 0; i < 13; i += 1) {
    const a = -1.45 + (i / 12) * 2.9;
    column(Math.sin(a) * 56, 8 + Math.cos(a) * 56, 1.1, 18, "column");
  }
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
  setMat("hall.carpet");
  poly(
    [
      [-1.1, 0.005, back - 0.6],
      [1.1, 0.005, back - 0.6],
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
  for (const s of [-1, 1]) {
    const bx = s * 3.3;
    setMat("hall.banner");
    poly(
      [
        [bx - 0.55, 7.4, far - 0.05],
        [bx + 0.55, 7.4, far - 0.05],
        [bx + 0.55, 3.2, far - 0.05],
        [bx, 2.7, far - 0.05],
        [bx - 0.55, 3.2, far - 0.05],
      ],
      "mid"
    );
    setMat("hall.banner.gold");
    box([bx - 0.7, bx + 0.7], [7.4, 7.5], [far - 0.12, far - 0.02], "light");
    poly(
      [
        [bx - 0.2, 5.6, far - 0.06],
        [bx, 5.95, far - 0.06],
        [bx + 0.2, 5.6, far - 0.06],
        [bx, 5.25, far - 0.06],
      ],
      "light"
    );
  }
  for (const pz of [back + 3.5, back + 8.5]) {
    for (const s of [-1, 1]) {
      column(s * 3.2, pz, 0.42, 8, "hall.pillar");
    }
  }
  light3([0, 3.2, back + 2.5], "hall", 1);
  light3([0, 4, far - 1.5], "hall", 1);
  if (open > 0.02) {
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
};

export const isRoom = (location: string) => location in ROOMS;

export const buildRoom = (_ctx: SetCtx, location: string, fx: string[], p: number) => {
  ROOMS[location]?.(fx, p);
};
