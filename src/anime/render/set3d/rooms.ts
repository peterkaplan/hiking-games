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

/** Where the gold ring lies in the white space, under the goddess: its centre, radius and width, on the top of its dais. */
export const WHITE_RING = { x: 0.3, z: 5.5, r: 1.6, w: 0.05 };

/** The dais the gold ring lies on: three treads, each `rise` high and `tread` deep, round a top `top` metres across. */
export const WHITE_DAIS = { top: 2.0, rise: 0.1, tread: 0.4, steps: 3 };

/** A torus's half-section in a profile [radius, height]: from its foot, round its outside, to its top. */
const torusOf = (r: number, y: number, t: number, n = 8): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = -Math.PI / 2 + (i / n) * Math.PI;
    return [r + Math.cos(a) * t, y + t + Math.sin(a) * t];
  });

/** A hollow quarter (a scotia, a cavetto) in a profile [radius, height] from (r0, y0) to (r1, y1), its hollow facing out. */
const hollowOf = (r0: number, y0: number, r1: number, y1: number, n = 6): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = (i / n) * (Math.PI / 2);
    return [r1 + (r0 - r1) * (1 - Math.sin(a)), y0 + (y1 - y0) * (1 - Math.cos(a))];
  });

/** An ovolo, the echinus's swelling quarter, in a profile [radius, height] from (r0, y0) out and up to (r1, y1). */
const ovoloOf = (r0: number, y0: number, r1: number, y1: number, n = 8): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = (i / n) * (Math.PI / 2);
    return [r0 + (r1 - r0) * Math.sin(a), y0 + (y1 - y0) * (1 - Math.cos(a))];
  });

/** How many sides a turned moulding has: enough that its outline is a curve from any lens near it. */
const TURNED = 48;

/**
 * A fluted column standing at (x, z), `h` metres to its abacus's top: a square plinth; an Attic base (a large
 * torus, a fillet, the hollow scotia, a smaller torus, a fillet); a shaft of `flutes` grooves narrowing a little
 * as it rises; a capital of an astragal, the necking, the echinus swelling out under a square abacus. The turned
 * mouldings in `<mat>.base`, the shaft in `<mat>`.
 */
const flutedColumn = (x: number, z: number, rad: number, h: number, mat: string, flutes = 20) => {
  setMat(`${mat}.base`);
  const plinth = rad * 1.45;
  const y0 = rad * 0.5;
  box([x - plinth, x + plinth], [0, y0], [z - plinth, z + plinth], "light");
  const big = rad * 0.17;
  const small = rad * 0.12;
  const yScotia = y0 + big * 2 + rad * 0.03;
  const yTop = yScotia + rad * 0.16;
  const base: [number, number][] = [
    [rad * 1.22, y0],
    ...torusOf(rad * 1.22, y0, big),
    [rad * 1.16, y0 + big * 2],
    [rad * 1.16, y0 + big * 2 + rad * 0.03],
    ...hollowOf(rad * 1.16, yScotia, rad * 1.1, yTop),
    ...torusOf(rad * 1.1, yTop, small),
    [rad * 1.02, yTop + small * 2],
    [rad * 1.02, yTop + small * 2 + rad * 0.04],
    [rad, yTop + small * 2 + rad * 0.1],
  ];
  lathe(x, z, base, "light", TURNED);
  const s0 = yTop + small * 2 + rad * 0.1;
  const ab = rad * 1.42;
  const abacus = rad * 0.28;
  const s1 = h - abacus - rad * 0.62;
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
  // the capital: an astragal round the shaft's top, the plain necking, the echinus swelling out to the abacus
  setMat(`${mat}.base`);
  const astr = rad * 0.06;
  const yNeck = s1 + astr * 2;
  const yEch = yNeck + rad * 0.22;
  const cap: [number, number][] = [
    [top, s1],
    ...torusOf(top, s1, astr, 6).map(([r, y]): [number, number] => [r + astr * 0.2, y]),
    [top, yNeck],
    [top, yEch],
    [top * 1.04, yEch],
    ...ovoloOf(top * 1.04, yEch, ab * 0.97, h - abacus),
  ];
  lathe(x, z, cap, "light", TURNED);
  box([x - ab, x + ab], [h - abacus, h], [z - ab, z + ab], "light");
};

/**
 * A section [out from the arc, height] swept along an arc of radius `r` round (0, 0) from angle a0 to a1 in `n`
 * lengths, as one ring: each edge of the section a band of n quads sharing their seams, its two ends closed.
 */
const sweepArc = (section: [number, number][], r: number, a0: number, a1: number, n: number) => {
  const at = (a: number, d: number, y: number): V3 => [Math.sin(a) * (r + d), y, Math.cos(a) * (r + d)];
  for (let i = 0; i < section.length; i += 1) {
    const [d0, y0] = section[i] as [number, number];
    const [d1, y1] = section[(i + 1) % section.length] as [number, number];
    for (let k = 0; k < n; k += 1) {
      const b0 = a0 + ((a1 - a0) * k) / n;
      const b1 = a0 + ((a1 - a0) * (k + 1)) / n;
      quad(at(b0, d0, y0), at(b1, d0, y0), at(b1, d1, y1), at(b0, d1, y1), "light");
    }
  }
  poly(section.map(([d, y]) => at(a0, d, y)), "light");
  poly(section.map(([d, y]) => at(a1, d, y)).reverse(), "light");
};

/**
 * The entablature's section, `w` its architrave's half-width (out from the columns' axis either way) and y0 its
 * foot: the architrave in three fascias, each standing a little proud of the one under it, under a taenia; the
 * plain frieze set back; the cornice's bed moulding and corona overhanging both faces. Anticlockwise from the
 * soffit's inner edge, the inner face (toward the lens, negative) first.
 */
const entablatureSection = (w: number, y0: number): [number, number][] => {
  const half: [number, number][] = [
    [w, y0],
    [w, y0 + 1.0],
    [w + 0.1, y0 + 1.0],
    [w + 0.1, y0 + 2.1],
    [w + 0.2, y0 + 2.1],
    [w + 0.2, y0 + 3.05],
    [w + 0.38, y0 + 3.05],
    [w + 0.38, y0 + 3.4],
    [w - 0.05, y0 + 3.4],
    [w - 0.05, y0 + 6.3],
    [w + 0.25, y0 + 6.3],
    [w + 0.55, y0 + 6.6],
    [w + 1.05, y0 + 6.75],
    [w + 1.05, y0 + 7.45],
    [w + 1.2, y0 + 7.45],
    [w + 1.2, y0 + 7.7],
    [w + 0.6, y0 + 8.1],
  ];
  // the inner face (negative) from the soffit up, then the outer face (positive) from the top down
  return [...half.map(([d, y]): [number, number] => [-d, y]), ...[...half].reverse()];
};

/**
 * Where the dead are met: a pale floor of great slabs running out to a horizon that melts into the sky, polished
 * so that toward the horizon it is all mirror; giant fluted columns far off under their entablature, too tall for
 * the frame; a dais of three treads, and on its top a thin ring of gold glowing where the goddess stands.
 * The floor itself is the rig's mirror (SetRig.mirror): what stands on it is seen again in it, the sky below the
 * horizon.
 */
const white: Room = () => {
  lens(540);
  setMat("floor");
  poly(flatDisc(0, 0, 10, 420, 64), "light");
  // the dais: three round treads, the top one carrying the ring
  const { x: rx, z: rz, r: rr, w: rw } = WHITE_RING;
  const { top, rise, tread, steps } = WHITE_DAIS;
  const nose = 0.025;
  for (let s = 0; s < steps; s += 1) {
    const r = top + (steps - 1 - s) * tread;
    const y1 = (s + 1) * rise;
    setMat("dais.riser");
    lathe(
      rx,
      rz,
      [
        [r, y1 - rise],
        [r, y1 - nose],
      ],
      "light",
      96
    );
    setMat("dais");
    lathe(
      rx,
      rz,
      [
        [r, y1],
        [0.001, y1],
      ],
      "light",
      96
    );
    // the nosing: a band of gold along the tread's edge, standing a breath proud of the riser
    setMat("dais.nosing");
    lathe(
      rx,
      rz,
      [
        [r, y1 - nose],
        [r + 0.006, y1 - nose],
        [r + 0.006, y1],
        [r, y1],
      ],
      "light",
      96
    );
  }
  const deck = steps * rise;
  // the ring of gold, lying on the dais's top
  setMat("ring");
  const segs = 128;
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * TAU;
    const a1 = ((i + 1) / segs) * TAU;
    const p = (a: number, r: number): V3 => [rx + Math.cos(a) * r, deck + 0.006, rz + Math.sin(a) * r];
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
  // the entablature on their heads: one ring, swept along the arc in 128 lengths
  setMat("column.lintel");
  sweepArc(entablatureSection(rad * 1.36, H), R, first - step * 0.75, first + 12 * step + step * 0.75, 128);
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
const archLine = (grow: number, z: number, n = 48): V3[] => {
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
    for (let i = 0; i <= 48; i += 1) {
      const a = Math.PI / 2 + (i / 48) * (Math.PI / 2);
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
 * The doors as a church's (the `church` variant), from inside the nave: its
 * floor and vault on this side of the wall, and through the doorway the
 * churchyard in daylight, a flagged path between grass to a low wall and a
 * hedge under the sky. The day is the key, coming in through the doorway.
 */
const churchyard = (z: number, back: number, half: number, open: number) => {
  // the nave's vault over the lens, so a low lens sees stone, not sky, above the wall
  setMat("vault");
  poly(
    [
      [-18, 16, z - 30],
      [18, 16, z - 30],
      [18, 16, z],
      [-18, 16, z],
    ],
    "light"
  );
  // the threshold under the doorway, stone, the leaves swinging out over it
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
  // the churchyard: grass, and a path of flags from the door
  setMat("yard");
  poly(
    [
      [-40, 0, back],
      [40, 0, back],
      [40, 0, back + 60],
      [-40, 0, back + 60],
    ],
    "mid"
  );
  setMat("path");
  poly(
    [
      [-1.3, 0.01, back],
      [1.3, 0.01, back],
      [1.3, 0.01, back + 14],
      [-1.3, 0.01, back + 14],
    ],
    "light"
  );
  // a low wall across the yard with its gate gap where the path meets it, the open grass and the sky beyond
  const wz = back + 14;
  setMat("yard.wall");
  for (const s of [-1, 1]) {
    box(s < 0 ? [-30, -1.4] : [1.4, 30], [0, 1.1], [wz, wz + 0.5], "mid");
    box([s * 1.4 - 0.25, s * 1.4 + 0.25], [0, 1.45], [wz - 0.05, wz + 0.55], "light");
  }
  // yews either side of the path, dark against the day
  setMat("yew");
  for (const [x, zz, h] of [
    [-3.4, back + 6, 4.2],
    [3.8, back + 8, 3.6],
    [-6.5, back + 11, 5],
  ] as const) {
    for (let k = 0; k < 4; k += 1) {
      const y0 = (h * k) / 4;
      const r = 0.9 * (1 - k / 4) + 0.2;
      box([x - r, x + r], [y0, y0 + h / 4 + 0.05], [zz - r, zz + r], "mid");
    }
  }
  // the day coming in through the doorway (shut leaves hide it)
  if (open > 0.02) {
    light3([0, 2, z + 0.3], "doorway", open);
  }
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
  // `church`: the same doorway in a church's west wall seen from the nave, the daylight of a churchyard beyond
  const church = fx.includes("church");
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
  // the wall's thickness: the jambs and the arch's underside (the reveal), turned in 48 lengths and shaded smooth,
  // a voussoir every four
  const back = z + deep;
  const RING = 48;
  setMat("arch.reveal");
  for (const s of [-1, 1]) {
    poly(
      [
        [s * half, 0, z],
        [s * half, 0, back],
        [s * half, spring, back],
        [s * half, spring, z],
      ],
      "mid"
    );
  }
  for (let i = 0; i < RING; i += 1) {
    const a0 = (i / RING) * Math.PI;
    const a1 = ((i + 1) / RING) * Math.PI;
    const p = (a: number, zz: number): V3 => [Math.cos(a) * half, spring + Math.sin(a) * half, zz];
    poly([p(a0, z), p(a1, z), p(a1, back), p(a0, back)], Math.floor(i / 4) % 2 === 0 ? "light" : "mid");
  }
  setMat("wall");
  // the wall's inner face, round the doorway, seen from the hall
  poly([[-18, 0, back], ...archLine(0, back), [18, 0, back], [18, 16, back], [-18, 16, back]], "dark");
  // the moulding round the arch and down the jambs, proud of the wall: its own piece, swept round the arch in 52
  // lengths (thirteen voussoirs) and down each jamb, a flat fascia and a bead roll at its outer edge
  const section: [number, number][] = [
    [half, z],
    [half, z - 0.1],
    [half + 0.36, z - 0.1],
    [half + 0.36, z - 0.13],
  ];
  for (let k = 1; k <= 6; k += 1) {
    const f = Math.PI - (k / 6) * Math.PI;
    section.push([half + 0.43 + Math.cos(f) * 0.07, z - 0.13 - Math.sin(f) * 0.07]);
  }
  section.push([half + 0.55, z - 0.13], [half + 0.55, z]);
  setMat("arch");
  const SWEEP = 52;
  const at = (a: number, r: number, zz: number): V3 => [Math.cos(a) * r, spring + Math.sin(a) * r, zz];
  for (let i = 0; i < SWEEP; i += 1) {
    const a0 = (i / SWEEP) * Math.PI;
    const a1 = ((i + 1) / SWEEP) * Math.PI;
    const tone = Math.floor(i / 4) % 2 === 0 ? "light" : "mid";
    for (let k = 0; k + 1 < section.length; k += 1) {
      const [r0, z0] = section[k] as [number, number];
      const [r1, z1] = section[k + 1] as [number, number];
      poly([at(a0, r0, z0), at(a1, r0, z0), at(a1, r1, z1), at(a0, r1, z1)], tone);
    }
  }
  // the jambs: the same section run straight down to the step
  for (const sd of [-1, 1]) {
    for (let k = 0; k + 1 < section.length; k += 1) {
      const [r0, z0] = section[k] as [number, number];
      const [r1, z1] = section[k + 1] as [number, number];
      poly(
        [
          [sd * r0, 0, z0],
          [sd * r1, 0, z1],
          [sd * r1, spring, z1],
          [sd * r0, spring, z0],
        ],
        "light"
      );
    }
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
  if (church) {
    churchyard(z, back, half, open);
    return;
  }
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
  // its ceiling, which a lens low in the courtyard sees through the doorway's head
  poly(
    [
      [-7, 9, back],
      [7, 9, back],
      [7, 9, back + 16],
      [-7, 9, back + 16],
    ],
    "dark"
  );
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
  for (let i = 0; i <= 48; i += 1) {
    const a = Math.PI - (i / 48) * Math.PI;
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
  for (let i = 0; i < 48; i += 1) {
    const a0 = Math.PI - (i / 48) * Math.PI;
    const a1 = Math.PI - ((i + 1) / 48) * Math.PI;
    rod([Math.cos(a0) * 1.17, 5.6 + Math.sin(a0) * 1.17, wz], [Math.cos(a1) * 1.17, 5.6 + Math.sin(a1) * 1.17, wz], 2);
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
  // a lantern either side of the door, as the alley's: on an iron bracket out from the wall, an iron cap and foot,
  // a post at each corner, amber glass with a wooden glazing bar across each of its four sides
  for (const s of [-1, 1]) {
    const lx = s * 2.2;
    const lz = z - 0.45;
    const k = 0.13;
    setMat("lantern.iron");
    rod([lx, 2.95, z], [lx, 2.95, lz], 2.4);
    rod([lx, 2.95, lz], [lx, 2.82, lz], 1.6);
    rod([lx, 2.45, z], [lx, 2.92, lz + 0.12], 1.6);
    box([lx - k - 0.035, lx + k + 0.035], [2.72, 2.79], [lz - k - 0.035, lz + k + 0.035], "ink");
    box([lx - k * 0.6, lx + k * 0.6], [2.79, 2.83], [lz - k * 0.6, lz + k * 0.6], "ink");
    box([lx - k, lx + k], [2.25, 2.3], [lz - k, lz + k], "ink");
    for (const [dx, dz] of [
      [-k, -k],
      [k, -k],
      [k, k],
      [-k, k],
    ] as const) {
      rod([lx + dx, 2.3, lz + dz], [lx + dx, 2.72, lz + dz], 2);
    }
    setMat("lantern");
    box([lx - k + 0.008, lx + k - 0.008], [2.3, 2.72], [lz - k + 0.008, lz + k - 0.008], "paper");
    setMat("lantern.wood");
    const kb = k - 0.004;
    for (const [dx, dz] of [
      [0, -kb],
      [0, kb],
      [-kb, 0],
      [kb, 0],
    ] as const) {
      rod([lx + dx, 2.3, lz + dz], [lx + dx, 2.72, lz + dz], 2);
      const a: V3 = dx === 0 ? [lx - kb, 2.51, lz + dz] : [lx + dx, 2.51, lz - kb];
      const b: V3 = dx === 0 ? [lx + kb, 2.51, lz + dz] : [lx + dx, 2.51, lz + kb];
      rod(a, b, 2);
    }
    light3([lx, 2.5, lz - 0.18], "lantern");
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
