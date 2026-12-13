import { TAU } from "../../engine/util";
import { lens, light3, type SetCtx, setMat, type V3 } from "../town";
import { guildHall } from "./guild";
import { ball, box, column, drum, flatDisc, lathe, level, poly, quad, type Room, rod, wallX, wallZ } from "./room-kit";
import { MORE_ROOMS } from "./rooms-more";
import { WILD_ROOMS } from "./wilds";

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

/**
 * The dais the gold ring lies on: one low tread `rise` high, its top `top` metres in radius round the ring's centre,
 * polished as the floor is (everyone standing on it stands at one height).
 */
export const WHITE_DAIS = { top: 2.2, rise: 0.08 };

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
 * torus, a fillet, the hollow scotia, a smaller torus, a fillet); a shaft turned in `flutes` sides, narrowing a
 * little as it rises (its flutes painted by its material); a capital of an astragal, the necking, the echinus swelling
 * out under a square abacus. The turned mouldings in `<mat>.base`, the shaft in `<mat>`.
 */
const flutedColumn = (x: number, z: number, rad: number, h: number, mat: string, flutes = TURNED) => {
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
  // the shaft: turned smooth, narrowing a little as it rises; its flutes are painted (the material's "fluted"
  // pattern reads them off the way the surface faces), so that seen from far off they stay a few clean stripes
  // of value instead of a grille of hairlines
  setMat(mat);
  lathe(
    x,
    z,
    [
      [rad, s0],
      [top, s1],
    ],
    "light",
    flutes
  );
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
 * foot: the architrave (one face, leaning out a little) under a taenia; the
 * plain frieze set back; the cornice's bed moulding and corona overhanging both faces. Anticlockwise from the
 * soffit's inner edge, the inner face (toward the lens, negative) first.
 */
const entablatureSection = (w: number, y0: number): [number, number][] => {
  // (from the floor 160 m off a pixel is over a tenth of a metre, and a ledge seen edge-on from below is thinner
  // still: the fascias' steps and the drips under the taenia and the corona printed as dashes. So every face here
  // is broad: the architrave one face with a breath of batter, the taenia and the bed moulding bevels.)
  const half: [number, number][] = [
    [w, y0],
    [w + 0.12, y0 + 3.0],
    [w + 0.5, y0 + 3.45],
    [w - 0.05, y0 + 3.45],
    [w - 0.05, y0 + 6.2],
    [w + 0.6, y0 + 6.8],
    [w + 1.15, y0 + 7.05],
    [w + 1.15, y0 + 7.75],
    [w + 0.6, y0 + 8.15],
  ];
  // the inner face (negative) from the soffit up, then the outer face (positive) from the top down
  return [...half.map(([d, y]): [number, number] => [-d, y]), ...[...half].reverse()];
};

/**
 * Where the dead are met: a pale floor of great slabs running out to a horizon that melts into the sky, polished
 * so that toward the horizon it is all mirror; giant fluted columns far off under their entablature, too tall for
 * the frame; a low dais of one tread, polished as the floor is, and on it a thin ring of gold glowing where the
 * goddess stands.
 * The floor itself is the rig's mirror (SetRig.mirror): what stands on it is seen again in it, the sky below the
 * horizon.
 */
const white: Room = () => {
  lens(540);
  setMat("floor");
  poly(flatDisc(0, 0, 10, 420, 64), "light");
  // the dais: one low round tread of the floor's own white, polished as the floor is, carrying the ring
  const { x: rx, z: rz, r: rr, w: rw } = WHITE_RING;
  const { top, rise } = WHITE_DAIS;
  setMat("dais.riser");
  lathe(
    rx,
    rz,
    [
      [top, 0],
      [top, rise],
    ],
    "light",
    128
  );
  setMat("dais");
  lathe(
    rx,
    rz,
    [
      [top, rise],
      [0.001, rise],
    ],
    "light",
    128
  );
  const deck = rise;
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
 * A headstone standing in the grass at (x, z), `w` wide and `h` tall, leaning back by `lean` (radians) and turned
 * by `yaw`: a slab with a round head, a shouldered one, or a cross; its faces in `headstone`, its edges paler.
 */
const headstone = (x: number, z: number, w: number, h: number, lean: number, yaw: number, kind: "round" | "shoulder" | "cross") => {
  const t = kind === "cross" ? 0.11 : 0.09;
  const cl = Math.cos(lean);
  const sl = Math.sin(lean);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  // (u across the face, v up it, d through it) to the yard, set 0.15 m into the ground so a lean leaves no gap
  const at = (u: number, v: number, d: number): V3 => {
    const vv = v - 0.15;
    const dd = d + vv * sl;
    return [x + u * cy - dd * sy, vv * cl, z + u * sy + dd * cy];
  };
  const slab = (outline: [number, number][]) => {
    setMat("headstone");
    poly(outline.map(([u, v]) => at(u, v, -t / 2)), "mid");
    poly(outline.map(([u, v]) => at(u, v, t / 2)).reverse(), "mid");
    setMat("headstone.edge");
    for (let i = 0; i < outline.length; i += 1) {
      const [u0, v0] = outline[i] as [number, number];
      const [u1, v1] = outline[(i + 1) % outline.length] as [number, number];
      quad(at(u0, v0, -t / 2), at(u1, v1, -t / 2), at(u1, v1, t / 2), at(u0, v0, t / 2), "light");
    }
  };
  const r = w / 2;
  if (kind === "cross") {
    slab([
      [-0.07, 0],
      [0.07, 0],
      [0.07, h],
      [-0.07, h],
    ]);
    slab([
      [-r * 0.8, h * 0.62],
      [r * 0.8, h * 0.62],
      [r * 0.8, h * 0.76],
      [-r * 0.8, h * 0.76],
    ]);
    return;
  }
  const outline: [number, number][] = [
    [-r, 0],
    [r, 0],
  ];
  if (kind === "round") {
    for (let i = 0; i <= 12; i += 1) {
      const a = (i / 12) * Math.PI;
      outline.push([Math.cos(a) * r, h - r + Math.sin(a) * r]);
    }
  } else {
    // square shoulders and a low round head between them
    const s = r * 0.62;
    outline.push([r, h - r * 0.42]);
    outline.push([s, h - r * 0.42]);
    for (let i = 0; i <= 8; i += 1) {
      const a = (i / 8) * Math.PI;
      outline.push([Math.cos(a) * s, h - r * 0.42 + Math.sin(a) * r * 0.42]);
    }
    outline.push([-r, h - r * 0.42]);
  }
  slab(outline);
};

/** A churchyard yew at (x, z): a short thick trunk under a broad, dense, dark crown of a few lobes, `h` tall, `r` across. */
const yew = (x: number, z: number, h: number, r: number) => {
  setMat("yew.trunk");
  drum(x, z, 0.32, 0, 1.4, "mid");
  setMat("yew");
  // the body, a dome a little taller than wide, and lobes round it so its outline is not a turned one
  ball([x, h * 0.52, z], r, (h * 0.5) / r, "mid", 24);
  for (const [dx, dy, dz, k] of [
    [-0.55, 0.3, -0.2, 0.62],
    [0.6, 0.38, -0.35, 0.55],
    [0.15, 0.72, 0.1, 0.5],
    [-0.35, 0.62, 0.45, 0.48],
    [0.5, 0.2, 0.5, 0.5],
  ] as const) {
    ball([x + dx * r, h * dy + 0.6, z + dz * r], r * k, 0.95, "mid", 18);
  }
};

/**
 * The lych gate where the churchyard's path meets its wall, centred at depth z: four oak posts carrying a wall plate
 * each side and a tie beam front and back, a steep roof of slates with its gable to the church, the gable's boarding
 * and bargeboards, and its two low gates standing open against the posts.
 */
const lychGate = (z: number) => {
  const px = 1.25;
  const z0 = z - 0.75;
  const z1 = z + 0.75;
  const s = 0.09;
  const plate = 2.35;
  setMat("lych");
  for (const x of [-px, px]) {
    for (const zz of [z0, z1]) {
      box([x - s, x + s], [0, plate], [zz - s, zz + s], "mid");
    }
    // the wall plate along each side, out past the posts under the eaves
    box([x - 0.11, x + 0.11], [plate, plate + 0.16], [z0 - 0.5, z1 + 0.5], "mid");
    // a curved brace from each post up to the plate, as a pair of straight lengths
    for (const [zz, dir] of [
      [z0, 1],
      [z1, -1],
    ] as const) {
      quad([x - 0.05, plate - 0.62, zz + dir * s], [x + 0.05, plate - 0.62, zz + dir * s], [x + 0.05, plate, zz + dir * 0.55], [x - 0.05, plate, zz + dir * 0.55], "dark");
    }
  }
  for (const zz of [z0, z1]) {
    box([-px - 0.11, px + 0.11], [plate - 0.12, plate + 0.04], [zz - 0.08, zz + 0.08], "dark");
  }
  // the roof: two steep slopes over the plates, the ridge running along the path, eaves well out past the posts
  const eave = 1.85;
  const foot = plate + 0.02;
  const ridge = 4.05;
  const zf = z0 - 0.62;
  const zb = z1 + 0.62;
  setMat("lych.roof");
  for (const sg of [-1, 1]) {
    poly(
      [
        [sg * eave, foot - 0.22, zf],
        [0, ridge, zf],
        [0, ridge, zb],
        [sg * eave, foot - 0.22, zb],
      ],
      sg < 0 ? "mid" : "light"
    );
  }
  // the gables' boarding, set back under the roof's edge, and the bargeboards proud along it
  setMat("lych.board");
  for (const zz of [zf + 0.12, zb - 0.12]) {
    poly(
      [
        [-px - 0.11, plate + 0.16, zz],
        [px + 0.11, plate + 0.16, zz],
        [0, ridge - 0.14, zz],
      ],
      "dark"
    );
  }
  setMat("lych.barge");
  for (const sg of [-1, 1]) {
    quad([sg * eave, foot - 0.22, zf - 0.03], [0, ridge, zf - 0.03], [0, ridge - 0.2, zf - 0.03], [sg * (eave - 0.02), foot - 0.42, zf - 0.03], "light");
  }
  // the ridge piece
  box([-0.06, 0.06], [ridge - 0.02, ridge + 0.1], [zf - 0.04, zb + 0.04], "dark");
  // the two gates, low, of boards, standing open against the posts
  setMat("lych.gate");
  for (const sg of [-1, 1]) {
    const hx = sg * (px - s);
    quad([hx, 0.12, z0 + 0.02], [hx, 0.12, z0 + 1.1], [hx, 1.15, z0 + 1.1], [hx, 1.15, z0 + 0.02], "mid");
  }
};

/**
 * The doors as a church's (the `church` variant), from inside the nave: its
 * floor and vault on this side of the wall, and through the doorway the
 * churchyard in daylight: a flagged path between grass, headstones either
 * side, an old yew, and where the path meets the low wall the roofed lych
 * gate, under the sky. The day is the key, coming in through the doorway.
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
      [-0.95, 0.01, back],
      [0.95, 0.01, back],
      [0.95, 0.01, back + 14],
      [-0.95, 0.01, back + 14],
    ],
    "light"
  );
  // a low wall across the yard, and where the path meets it the lych gate, roofed, framed in the doorway
  const wz = back + 14;
  setMat("yard.wall");
  for (const s of [-1, 1]) {
    box(s < 0 ? [-30, -1.5] : [1.5, 30], [0, 1.1], [wz, wz + 0.5], "mid");
    // the wall's coping, a shade paler
    box(s < 0 ? [-30, -1.5] : [1.5, 30], [1.1, 1.18], [wz - 0.04, wz + 0.54], "light");
  }
  lychGate(wz + 0.25);
  // one old yew, broad and dark against the day, to the left of the path
  yew(-3.3, back + 7, 6.4, 2.2);
  // the dead: headstones in the grass either side of the path, each its own height, some leaning
  for (const [x, dz, w, h, lean, yaw, kind] of [
    [1.5, 3.0, 0.5, 0.8, 0.04, 0.05, "round"],
    [2.5, 3.6, 0.5, 0.7, -0.06, -0.1, "shoulder"],
    [1.55, 5.8, 0.55, 0.95, 0.1, 0.08, "round"],
    [2.6, 6.6, 0.45, 0.7, 0.02, -0.04, "cross"],
    [1.5, 8.6, 0.5, 0.75, -0.05, 0.12, "shoulder"],
    [2.4, 9.8, 0.55, 0.9, 0.08, 0.0, "round"],
    [1.6, 11.6, 0.45, 0.65, 0.03, -0.08, "round"],
    [-1.5, 3.4, 0.5, 0.8, -0.07, 0.06, "round"],
    [-1.6, 10.2, 0.5, 0.95, 0.06, 0.1, "cross"],
    [-1.55, 12.0, 0.55, 0.8, -0.04, 0.0, "round"],
  ] as const) {
    headstone(x, back + dz, w, h, lean, yaw, kind);
  }
  // the day coming in through the doorway (shut leaves hide it)
  if (open > 0.02) {
    light3([0, 2, z + 0.3], "doorway", open);
  }
};

/** A small deterministic hash of two integers, 0..1 (which windows across the street are lit). */
const lit = (i: number, j: number) => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43_758.5453;
  return v - Math.floor(v);
};

/** Two thin diagonal glints laid on a pane of glass from (x0, y0) to (x1, y1) at depth z, as a painter marks glass. */
const sheen = (x0: number, x1: number, y0: number, y1: number, z: number, k: number) => {
  const w = x1 - x0;
  const h = y1 - y0;
  setMat("lobby.sheen");
  for (const [a, t] of [
    [0.22, 0.05],
    [0.4, 0.018],
  ] as const) {
    // a short stroke leaning about 60 degrees, across the middle of the pane
    const ya = y0 + h * (0.34 + 0.08 * k);
    const yb = ya + Math.min(h * 0.32, 0.9);
    const ax = x0 + w * (a + 0.12 * k);
    const bx = Math.min(ax + (yb - ya) * 0.55, x1 - t);
    poly(
      [
        [ax, ya, z],
        [ax + t, ya, z],
        [bx + t, yb, z],
        [bx, yb, z],
      ],
      "paper"
    );
  }
};

/** The lobby's sizes: its ceiling, its half-width, the glazed screen's half-width and each sliding leaf's width. */
const LOBBY = { ceiling: 3.8, half: 6.4, screen: 1.9, leaf: 1.05, head: 2.7 };

/**
 * The doors as an office tower's (the `lobby` variant), from inside its lobby at night: a polished stone floor
 * under a ceiling of downlights, walls of pale stone, and in the front wall a glazed screen in slim bronze frames, in
 * its middle a pair of glass sliding doors under their housing (open, they stand slid away behind the fixed panes
 * either side; shut, they meet in the middle). The reception desk stands to the right of the doors before a backlit
 * panel of onyx, a planter to the left. Through the glass: a lit canopy over the pavement, the road, a street lamp,
 * and the towers across the street with their windows lit here and there.
 */
const lobby = (open: number) => {
  const z = DOORWAY.z;
  const { ceiling: H, half: W, screen: S, leaf: L, head } = LOBBY;
  const back = -8;
  // the lobby: its floor, walls and ceiling, the ceiling's downlights in a grid
  setMat("lobby.floor");
  level(-W, W, back, z, 0, "light");
  setMat("lobby.wall");
  wallX(-W, back, z, 0, H, "mid");
  wallX(W, back, z, 0, H, "mid");
  wallZ(-W, W, 0, H, back, "mid");
  // the front wall either side of the glazed screen, and over it
  wallZ(-W, -S, 0, H, z, "mid");
  wallZ(S, W, 0, H, z, "mid");
  setMat("lobby.ceiling");
  level(-W, W, back, z, H, "light");
  // (each lamp's point a little above the ceiling, so it lights the room under it and not the plaster round it)
  for (const x of [-3.6, -1.2, 1.2, 3.6]) {
    for (const zz of [-3.5, 0, 3.5, 7, 9.6]) {
      setMat("lobby.downlight");
      poly(flatDisc(x, H - 0.01, zz, 0.15, 16), "paper");
      light3([x, H + 0.05, zz], zz > 9 ? "downlight.near" : "downlight");
    }
  }
  // a skirting along the walls' foot
  setMat("lobby.skirting");
  for (const s of [-1, 1]) {
    box(s < 0 ? [-W, -S - 0.1] : [S + 0.1, W], [0, 0.1], [z - 0.02, z], "dark");
  }
  // the glazed screen: its frame, the sidelights' mullions, the transom at the doors' head, a sill under the fixed
  // panes; the fanlight over the transom in two panes
  setMat("lobby.mullion");
  for (const x of [-S, -L, L, S]) {
    box([x - 0.05, x + 0.05], [0, H], [z - 0.08, z + 0.08], "mid");
  }
  box([-0.03, 0.03], [head + 0.1, H], [z - 0.06, z + 0.06], "mid");
  box([-S, S], [head, head + 0.1], [z - 0.08, z + 0.08], "mid");
  box([-S - 0.05, S + 0.05], [H - 0.12, H], [z - 0.1, z + 0.1], "mid");
  for (const s of [-1, 1]) {
    box(s < 0 ? [-S, -L] : [L, S], [0, 0.08], [z - 0.08, z + 0.08], "mid");
  }
  sheen(-S + 0.06, -L - 0.06, 0.08, head, z - 0.01, 0);
  sheen(L + 0.06, S - 0.06, 0.08, head, z - 0.01, 1);
  sheen(-S + 0.06, -0.04, head + 0.1, H - 0.12, z - 0.01, 1);
  sheen(0.04, S - 0.06, head + 0.1, H - 0.12, z - 0.01, 0);
  // the sliding doors: two leaves of glass in thin frames meeting in the middle, slid apart by how open they stand,
  // behind the fixed panes; their housing over them, its sensor's small green eye
  const slide = Math.min(1, Math.max(0, open)) * (L - 0.1);
  const lz = z - 0.2;
  for (const s of [-1, 1]) {
    const inner = s * (0.01 + slide);
    const outer = s * (L + slide);
    const [a, b] = s < 0 ? [outer, inner] : [inner, outer];
    setMat("lobby.door");
    box([a, b], [0, 0.1], [lz - 0.03, lz + 0.03], "mid");
    box([a, b], [head - 0.1, head], [lz - 0.03, lz + 0.03], "mid");
    box(s < 0 ? [inner - 0.05, inner] : [inner, inner + 0.05], [0, head], [lz - 0.03, lz + 0.03], "mid");
    box(s < 0 ? [outer, outer + 0.05] : [outer - 0.05, outer], [0, head], [lz - 0.03, lz + 0.03], "mid");
    // the pull: a long upright bar stood off the glass near the meeting edge
    setMat("lobby.handle");
    const hx = inner + s * 0.14;
    box([hx - 0.018, hx + 0.018], [0.7, 2.0], [lz - 0.11, lz - 0.075], "light");
    for (const y of [0.8, 1.9]) {
      box([hx - 0.012, hx + 0.012], [y - 0.012, y + 0.012], [lz - 0.08, lz - 0.03], "light");
    }
    sheen(Math.min(a, b) + 0.08, Math.max(a, b) - 0.08, 0.1, head - 0.1, lz - 0.035, s < 0 ? 1 : 0);
  }
  setMat("lobby.housing");
  box([-S, S], [head, head + 0.16], [lz - 0.12, z - 0.08], "mid");
  setMat("lobby.sensor");
  box([-0.07, 0.07], [head - 0.04, head], [lz - 0.13, lz - 0.08], "paper");
  // a brushed steel strip on the floor under the doors
  setMat("lobby.threshold");
  box([-S, S], [0, 0.012], [lz - 0.12, z + 0.1], "light");
  // the reception desk to the right of the doors: a walnut body on a shadow-gap plinth, a pale stone top over a
  // warm line of light, a screen's back and a lamp on it; behind it on the wall a panel of onyx lit from behind
  setMat("lobby.onyx");
  poly(
    [
      [S + 0.35, 1.35, z - 0.02],
      [W - 1.2, 1.35, z - 0.02],
      [W - 1.2, 3.05, z - 0.02],
      [S + 0.35, 3.05, z - 0.02],
    ],
    "paper"
  );
  setMat("lobby.mullion");
  box([S + 0.27, W - 1.12], [1.27, 1.35], [z - 0.06, z], "mid");
  box([S + 0.27, W - 1.12], [3.05, 3.13], [z - 0.06, z], "mid");
  const dz0 = 9.25;
  const dz1 = 10.15;
  setMat("lobby.desk");
  box([S + 0.12, 4.8], [0.1, 1.02], [dz0, dz1], "mid");
  setMat("lobby.desk.plinth");
  box([S + 0.17, 4.75], [0, 0.1], [dz0 + 0.1, dz1], "dark");
  setMat("lobby.desk.top");
  box([S + 0.05, 4.87], [1.02, 1.1], [dz0 - 0.08, dz1 + 0.08], "light");
  setMat("lobby.desk.glow");
  box([S + 0.12, 4.8], [0.97, 1.0], [dz0 - 0.05, dz0], "paper");
  setMat("lobby.desk.screen");
  box([2.55, 3.15], [1.16, 1.5], [dz1 - 0.22, dz1 - 0.17], "dark");
  box([2.8, 2.9], [1.1, 1.16], [dz1 - 0.24, dz1 - 0.14], "dark");
  setMat("lobby.lamp.stem");
  rod([3.95, 1.1, dz0 + 0.55], [3.95, 1.42, dz0 + 0.55], 2);
  box([3.85, 4.05], [1.1, 1.13], [dz0 + 0.45, dz0 + 0.65], "mid");
  setMat("lobby.lamp");
  lathe(
    3.95,
    dz0 + 0.55,
    [
      [0.15, 1.38],
      [0.1, 1.58],
    ],
    "paper",
    20
  );
  light3([3.95, 1.45, dz0 + 0.45], "desk");
  // a planter to the left of the doors, a shrub in it
  for (const [px, pz] of [
    [-2.45, 10.2],
    [-5.4, 10.2],
  ] as const) {
    setMat("lobby.pot");
    drum(px, pz, 0.32, 0, 0.75, "mid");
    setMat("lobby.plant");
    ball([px, 1.3, pz], 0.5, 1.25, "mid", 16);
    ball([px + 0.22, 1.05, pz - 0.15], 0.34, 1, "mid", 12);
    ball([px - 0.2, 1.6, pz + 0.1], 0.3, 1, "mid", 12);
  }
  // outside: the canopy over the entrance, lit from under; the pavement, the kerb, the road
  setMat("lobby.canopy");
  box([-3.2, 3.2], [3.15, 3.35], [z + 0.15, z + 4.2], "mid");
  setMat("lobby.canopy.light");
  for (const x of [-1.6, 0, 1.6]) {
    poly(flatDisc(x, 3.14, z + 2.2, 0.13, 12), "paper");
    light3([x, 2.95, z + 2.2], "canopy");
  }
  setMat("street.pave");
  level(-40, 40, z + 0.09, z + 7, -0.01, "mid");
  setMat("street.kerb");
  box([-40, 40], [-0.13, -0.01], [z + 7, z + 7.25], "light");
  setMat("street.road");
  level(-40, 40, z + 7.25, z + 18, -0.13, "mid");
  setMat("street.pave");
  level(-40, 40, z + 18, z + 22, -0.01, "mid");
  // a street lamp at the kerb, to the left
  setMat("street.pole");
  rod([-2.6, 0, z + 6.7], [-2.6, 6.2, z + 6.7], 3);
  rod([-2.6, 6.2, z + 6.7], [-1.6, 6.35, z + 6.7], 3);
  setMat("street.lamp");
  box([-1.95, -1.3], [6.2, 6.32], [z + 6.55, z + 6.85], "paper");
  light3([-1.6, 6.0, z + 6.7], "street");
  // the towers across the street: two blocks of different heights, their windows in a grid, some lit
  const fz = z + 22;
  for (const [x0, x1, top, seed] of [
    [-40, -1.4, 24, 1],
    [-1.4, 40, 34, 2],
  ] as const) {
    setMat("street.tower");
    poly(
      [
        [x0, -0.01, fz],
        [x1, -0.01, fz],
        [x1, top, fz],
        [x0, top, fz],
      ],
      "mid"
    );
    for (let i = Math.ceil((Math.max(x0, -16) + 1) / 2.6); (i + 1) * 2.6 - 1 < Math.min(x1, 16); i += 1) {
      for (let j = 0; 3.6 * j + 3.4 < top; j += 1) {
        const wx = i * 2.6;
        const wy = 1.0 + 3.6 * j;
        setMat(lit(i + seed * 17, j) < (j === 0 ? 0.75 : 0.38) ? "street.window.lit" : "street.window.dark");
        poly(
          [
            [wx - 0.8, wy, fz - 0.02],
            [wx + 0.8, wy, fz - 0.02],
            [wx + 0.8, wy + 2.2, fz - 0.02],
            [wx - 0.8, wy + 2.2, fz - 0.02],
          ],
          "mid"
        );
      }
    }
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
  // `lobby`: an office tower's glass sliding doors from inside its lobby at night, not the castle's at all
  if (fx.includes("lobby")) {
    lobby(open);
    return;
  }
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
  "guild-hall": guildHall,
  ...MORE_ROOMS,
  ...WILD_ROOMS,
};

export const isRoom = (location: string) => location in ROOMS;

export const buildRoom = (_ctx: SetCtx, location: string, fx: string[], p: number) => {
  ROOMS[location]?.(fx, p);
};
