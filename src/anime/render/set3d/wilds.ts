import { TAU } from "../../engine/util";
import { captureItem, lens, light3, setMat, type V3 } from "../town";
import type { SetRig } from "./port";
import { ball, box, decal, drum, lathe, level, poly, rod } from "./room-kit";
import type { Room } from "./room-kit";

/**
 * THE WILDS outside Fernwick, built for "My Skill Is Only [Repair]?!": the slime meadow under the town wall, and the
 * mountain road where the dragon lands. Both are built of the rooms' kit in town.ts's metres (x to the right, y up,
 * z away from the lens), with the people's marks about 6 m down the lens's own line and nothing standing on that
 * line for 40 m, so a fight (or a dragon) has the room.
 */

/** A run of numbers from 0 to 1 that is the same every time for one seed. */
const run = (seed: number) => {
  let n = 0;
  return () => {
    n += 1;
    const v = Math.sin(n * 127.1 + seed * 311.7) * 43_758.5453;
    return v - Math.floor(v);
  };
};

/** A number from -1 to 1 that is the same every time for the same three whole numbers. */
const hash = (a: number, b: number, c: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43_758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

const tri = (a: V3, b: V3, c: V3) => poly([a, b, c], "mid");

/**
 * A boulder: a ball of `rows` by `n` facets, every corner pushed in or out by up to `rough` of its radius, squashed
 * by `sy`, sunk a little into the ground it stands on.
 */
const rock = (c: V3, r: number, seed: number, sy = 0.7, rough = 0.28, n = 7, rows = 4) => {
  const at = (i: number, k: number): V3 => {
    const kk = ((k % n) + n) % n;
    const a = -Math.PI / 2 + (i / rows) * Math.PI;
    const top = i === 0 || i === rows;
    const rr = r * (1 + (top ? 0 : hash(i, kk, seed) * rough));
    const th = (kk / n) * TAU + (top ? 0 : hash(kk, i, seed + 9) * 0.25);
    return [c[0] + Math.cos(th) * Math.cos(a) * rr, c[1] + Math.sin(a) * rr * sy, c[2] + Math.sin(th) * Math.cos(a) * rr];
  };
  for (let i = 0; i < rows; i += 1) {
    for (let k = 0; k < n; k += 1) {
      const a = at(i, k);
      const b = at(i, k + 1);
      const d = at(i + 1, k);
      const e = at(i + 1, k + 1);
      if (i > 0) {
        tri(a, b, e);
      }
      if (i < rows - 1) {
        tri(a, e, d);
      }
    }
  }
};

/**
 * A mountain: a cone of facets `h` tall on a base `r` wide at (x, z), its ridges pushed in and out, its top third in
 * `<mat>.snow` when `snow` is given (0 to 1: how far down the snow comes).
 */
const peak = (x: number, z: number, r: number, h: number, seed: number, mat: string, snow = 0, y0 = 0) => {
  const n = 13;
  const levels = [0, 0.18, 0.36, 0.52, 0.66, 0.78, 0.88, 0.95, 1];
  const at = (i: number, k: number): V3 => {
    const t = levels[i] ?? 1;
    const kk = ((k % n) + n) % n;
    if (i === levels.length - 1) {
      return [x + hash(1, 2, seed) * r * 0.06, y0 + h, z];
    }
    const rr = r * (1 - t) ** 0.8 * (1 + hash(i, kk, seed) * 0.26 + hash(kk, 0, seed + 3) * 0.2);
    const th = (kk / n) * TAU + hash(kk, i, seed + 5) * 0.22;
    return [x + Math.cos(th) * rr, y0 + h * t * (1 + hash(kk, i, seed + 11) * 0.08), z + Math.sin(th) * rr];
  };
  for (let i = 0; i + 1 < levels.length; i += 1) {
    const white = snow > 0 && (levels[i] ?? 0) >= 1 - snow - 1e-6;
    setMat(white ? `${mat}.snow` : mat);
    for (let k = 0; k < n; k += 1) {
      const a = at(i, k);
      const b = at(i, k + 1);
      const d = at(i + 1, k);
      const e = at(i + 1, k + 1);
      tri(a, b, d);
      if (i + 2 < levels.length) {
        tri(b, e, d);
      }
    }
  }
};

/** A broadleaf tree: a trunk, two boughs and a crown of leaf masses, `s` times life size. */
const tree = (x: number, z: number, s: number, seed: number, mat = "leaf") => {
  const r = run(seed);
  setMat("trunk");
  drum(x, z, 0.26 * s, 0, 3.2 * s, "dark");
  rod([x, 2.6 * s, z], [x - 1.3 * s, 4.1 * s, z + 0.2 * s], 9 * s);
  rod([x, 2.9 * s, z], [x + 1.2 * s, 4.3 * s, z - 0.2 * s], 8 * s);
  setMat(mat);
  const crowns: [number, number, number, number][] = [
    [-1.5, 4.5, 0, 1.7],
    [0, 5.7, 0.2, 2.1],
    [1.5, 4.7, -0.2, 1.7],
    [0.1, 4.2, -1.0, 1.8],
    [0.2, 4.6, 1.1, 1.6],
    [-0.7, 6.3, -0.3, 1.3],
    [0.9, 6.2, 0.4, 1.2],
  ];
  for (const [dx, dy, dz, rad] of crowns) {
    ball([x + (dx + (r() - 0.5) * 0.4) * s, (dy + (r() - 0.5) * 0.3) * s, z + dz * s], rad * s * (0.9 + r() * 0.2), 0.84, "mid", 12);
  }
};

/** A bush: three low leaf masses. */
const bush = (x: number, z: number, s: number, mat = "leaf") => {
  setMat(mat);
  ball([x, 0.45 * s, z], 0.75 * s, 0.8, "mid", 10);
  ball([x + 0.6 * s, 0.35 * s, z + 0.15 * s], 0.55 * s, 0.8, "mid", 10);
  ball([x - 0.55 * s, 0.3 * s, z - 0.1 * s], 0.5 * s, 0.8, "mid", 10);
};

/** A pine: a bare trunk and four tiers of boughs, each a cone. */
const pine = (x: number, z: number, s: number, y0 = 0) => {
  setMat("trunk");
  drum(x, z, 0.16 * s, y0, y0 + 2.2 * s, "dark");
  setMat("pine");
  for (const [base, top, rad] of [
    [1.2, 3.4, 1.5],
    [2.6, 4.6, 1.2],
    [3.9, 5.7, 0.9],
    [5.0, 6.8, 0.6],
  ] as const) {
    lathe(
      x,
      z,
      [
        [0.02, y0 + top * s],
        [rad * s, y0 + base * s],
        [0.02, y0 + (base + 0.25) * s],
      ],
      "mid",
      9
    );
  }
};

/** A dead tree: a leaning grey trunk and bare boughs. */
const snag = (x: number, z: number, s: number, lean: number) => {
  setMat("snag");
  const top: V3 = [x + lean * s, 3.6 * s, z];
  for (let i = 0; i < 6; i += 1) {
    const t0 = i / 6;
    const t1 = (i + 1) / 6;
    const w = 0.2 * s * (1 - t0 * 0.7);
    const x0 = x + lean * s * t0 * t0;
    const x1 = x + lean * s * t1 * t1;
    box([Math.min(x0, x1) - w, Math.max(x0, x1) + w], [3.6 * s * t0, 3.6 * s * t1 + 0.02], [z - w, z + w], "dark");
  }
  rod(top, [top[0] + 0.9 * s, top[1] + 0.9 * s, z + 0.1], 5 * s);
  rod([x + lean * s * 0.45, 2.4 * s, z], [x - 1.1 * s, 3.3 * s, z - 0.2], 5 * s);
  rod([x + lean * s * 0.2, 1.6 * s, z], [x + 1.2 * s, 2.3 * s, z + 0.2], 4 * s);
  rod(top, [top[0] - 0.5 * s, top[1] + 1.1 * s, z], 4 * s);
};

// ---------------------------------------------------------------- cut-outs

type Cell = [number, number, number, number];

const GREENS = ["#5f9e4a", "#76b458", "#8cc86a", "#4f8c44", "#9ad070"];

/** A sheet of grass tufts and flowers: eight cells in a row, each drawn once, cut out by its own shape. */
const tuftSheet = (greens = GREENS, flowers = true): { canvas: HTMLCanvasElement; cells: Cell[] } | null => {
  const cellW = 128;
  const cellH = 128;
  const count = 8;
  const canvas = document.createElement("canvas");
  canvas.width = cellW * count;
  canvas.height = cellH;
  const g = canvas.getContext("2d");
  if (!g) {
    return null;
  }
  const r = run(41);
  const cells: Cell[] = [];
  for (let c = 0; c < count; c += 1) {
    const x0 = c * cellW;
    cells.push([(x0 + 2) / canvas.width, 0, (x0 + cellW - 2) / canvas.width, 1]);
    const blades = 9 + Math.floor(r() * 6);
    for (let i = 0; i < blades; i += 1) {
      const bx = x0 + 22 + r() * (cellW - 44);
      const h = 50 + r() * 68;
      const lean = (r() - 0.5) * 46;
      const w = 6 + r() * 6;
      g.fillStyle = greens[Math.floor(r() * greens.length)] ?? "#76b458";
      g.beginPath();
      g.moveTo(bx - w, cellH);
      g.quadraticCurveTo(bx - w * 0.4 + lean * 0.3, cellH - h * 0.6, bx + lean, cellH - h);
      g.quadraticCurveTo(bx + w * 0.6 + lean * 0.3, cellH - h * 0.5, bx + w, cellH);
      g.closePath();
      g.fill();
    }
    if (flowers && c >= 5) {
      // flowers on stalks: white with a yellow eye, yellow, pink
      const petals = c === 5 ? "#ffffff" : c === 6 ? "#ffd84a" : "#ff9cc0";
      for (let i = 0; i < 5; i += 1) {
        const fx = x0 + 24 + r() * (cellW - 48);
        const fy = 22 + r() * 48;
        g.strokeStyle = "#4f8c44";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(fx, cellH);
        g.lineTo(fx, fy);
        g.stroke();
        g.fillStyle = petals;
        for (let p = 0; p < 5; p += 1) {
          const a = (p / 5) * TAU;
          g.beginPath();
          g.arc(fx + Math.cos(a) * 7, fy + Math.sin(a) * 7, 6.5, 0, TAU);
          g.fill();
        }
        g.fillStyle = c === 6 ? "#f08a2a" : "#ffd84a";
        g.beginPath();
        g.arc(fx, fy, 4.5, 0, TAU);
        g.fill();
      }
    }
  }
  return { canvas, cells };
};

/** Dry grass along the mountain road, either side of it. */
const dryTufts = (count: number, seed: number) => {
  const sheet = tuftSheet(["#c9b46a", "#b8a25a", "#d8c684", "#a89a58", "#8fa05a"], false);
  if (!sheet) {
    return;
  }
  const r = run(seed);
  setMat("tufts");
  for (let i = 0; i < count; i += 1) {
    const z = 2 + r() ** 1.3 * 70;
    const side = r() < 0.5 ? -1 : 1;
    const x = side * (3.8 + r() * 5.6);
    const size = 0.22 + r() * 0.26;
    const yaw = (r() - 0.5) * 1.2;
    const cell = sheet.cells[Math.floor(r() * sheet.cells.length)];
    if (!cell) {
      continue;
    }
    const ux = Math.cos(yaw) * size;
    const uz = Math.sin(yaw) * size;
    captureItem({ k: "decal", o: [x - ux / 2, size * 0.92, z - uz / 2], u: [ux, 0, uz], v: [0, -size * 0.92, 0], canvas: sheet.canvas, sheet: "dry", uv: cell });
  }
};

/** Tufts of grass and flowers standing in the meadow, each a cut-out from the sheet, turned any way. */
const tufts = (count: number, seed: number, keep: (x: number, z: number) => boolean) => {
  const sheet = tuftSheet();
  if (!sheet) {
    return;
  }
  const r = run(seed);
  setMat("tufts");
  for (let i = 0; i < count; i += 1) {
    const z = 2.6 + r() ** 1.4 * 34;
    const x = (r() - 0.5) * (10 + z * 1.6);
    const cellAt = r();
    const size = 0.24 + r() * 0.22;
    const yaw = (r() - 0.5) * 1.2;
    if (!keep(x, z)) {
      continue;
    }
    const cell = sheet.cells[cellAt < 0.72 ? Math.floor(cellAt / 0.144) : 5 + Math.floor((cellAt - 0.72) / 0.0934)] ?? sheet.cells[0];
    if (!cell) {
      continue;
    }
    const ux = Math.cos(yaw) * size;
    const uz = Math.sin(yaw) * size;
    captureItem({
      k: "decal",
      o: [x - ux / 2, size * 0.92, z - uz / 2],
      u: [ux, 0, uz],
      v: [0, -size * 0.92, 0],
      canvas: sheet.canvas,
      sheet: "tufts",
      uv: cell,
    });
  }
};

// ---------------------------------------------------------------- the meadow

/** The worn track through the meadow: from behind the lens at the left, round behind where people stand, to the gate. */
const TRACK: [number, number, number][] = [
  [-7.5, -14, 1.1],
  [-6.2, 0, 1.1],
  [-4.6, 8, 1.0],
  [-1.5, 15, 0.95],
  [3, 21, 0.9],
  [8, 30, 0.9],
  [11.5, 50, 0.85],
  [12, 80, 0.8],
  [12, 109, 0.8],
];

/** How far (x, z) is from the track's middle line. */
const offTrack = (x: number, z: number) => {
  let best = 1000;
  for (let i = 0; i + 1 < TRACK.length; i += 1) {
    const [ax, az] = TRACK[i] as [number, number, number];
    const [bx, bz] = TRACK[i + 1] as [number, number, number];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};

const signBoard = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "#c79a5e";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#7a5632";
  g.lineWidth = h * 0.06;
  g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  g.fillStyle = "#3a2616";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `900 ${Math.round(h * 0.3)}px sans-serif`;
  g.fillText("SLIME MEADOW", w / 2, h * 0.34);
  g.font = `700 ${Math.round(h * 0.2)}px sans-serif`;
  g.fillText("beginners only", w / 2, h * 0.7);
};

/** The town's wall across the far end of the meadow: its gate where the track goes in, towers, roofs and the keep behind. */
const townWall = (z: number) => {
  const gateX = 12;
  const top = 8;
  setMat("wall");
  box([-90, gateX - 3.2], [0, top], [z, z + 2.2], "light");
  box([gateX + 3.2, 110], [0, top], [z, z + 2.2], "light");
  box([gateX - 3.2, gateX + 3.2], [5.2, top], [z, z + 2.2], "light");
  // the gatehouse stands out from the wall and over it
  box([gateX - 5.2, gateX - 3.2], [0, 12], [z - 1.2, z + 3], "light");
  box([gateX + 3.2, gateX + 5.2], [0, 12], [z - 1.2, z + 3], "light");
  box([gateX - 5.2, gateX + 5.2], [8.6, 12], [z - 1.2, z + 3], "light");
  setMat("wall.dark");
  box([gateX - 3.2, gateX + 3.2], [0, 5.2], [z + 1.6, z + 2.0], "dark");
  setMat("wall.cap");
  for (let x = -90; x < 110; x += 2.4) {
    if (Math.abs(x + 0.7 - gateX) < 6) {
      continue;
    }
    box([x, x + 1.4], [top, top + 1.0], [z, z + 0.7], "light");
  }
  for (let x = gateX - 5.2; x < gateX + 5; x += 1.8) {
    box([x, x + 1.1], [12, 12.9], [z - 1.2, z - 0.6], "light");
  }
  // round towers along the wall, each under a pointed roof
  for (const tx of [-62, -24, 46, 84]) {
    setMat("wall");
    drum(tx, z + 1, 4, 0, 13.5, "light");
    setMat("roof");
    lathe(
      tx,
      z + 1,
      [
        [4.7, 13.5],
        [0.05, 21],
      ],
      "mid",
      14
    );
  }
  setMat("roof");
  lathe(
    gateX,
    z + 1,
    [
      [6.4, 12.9],
      [0.05, 18.5],
    ],
    "mid",
    4
  );
  // the roofs of the town over the wall: gabled houses in rows, a church's spire, the keep on its rise
  const r = run(7);
  for (let i = 0; i < 30; i += 1) {
    const x = -84 + i * 6.4 + r() * 2;
    const zz = z + 9 + r() * 22;
    const w = 3.2 + r() * 2;
    const eave = 6.5 + r() * 4.5;
    const ridge = eave + 2.6 + r() * 1.6;
    setMat("house");
    box([x - w, x + w], [0, eave], [zz, zz + 6], "light");
    poly(
      [
        [x - w, eave, zz],
        [x + w, eave, zz],
        [x, ridge, zz],
      ],
      "light"
    );
    setMat(i % 3 === 0 ? "roof.slate" : "roof");
    poly(
      [
        [x - w - 0.4, eave - 0.2, zz - 0.3],
        [x, ridge, zz - 0.3],
        [x, ridge, zz + 6.3],
        [x - w - 0.4, eave - 0.2, zz + 6.3],
      ],
      "mid"
    );
    poly(
      [
        [x + w + 0.4, eave - 0.2, zz - 0.3],
        [x, ridge, zz - 0.3],
        [x, ridge, zz + 6.3],
        [x + w + 0.4, eave - 0.2, zz + 6.3],
      ],
      "mid"
    );
  }
  setMat("house");
  box([-34, -29], [0, 22], [z + 30, z + 35], "light");
  setMat("roof.slate");
  lathe(
    -31.5,
    z + 32.5,
    [
      [3.6, 22],
      [0.05, 36],
    ],
    "mid",
    4
  );
  // the keep, far back on its rise at the right
  setMat("keep");
  box([52, 78], [0, 24], [z + 60, z + 80], "light");
  for (const [kx, kz] of [
    [52, z + 60],
    [78, z + 60],
  ] as const) {
    drum(kx, kz, 4.2, 0, 31, "light");
    setMat("roof.slate");
    lathe(
      kx,
      kz,
      [
        [4.9, 31],
        [0.05, 41],
      ],
      "mid",
      12
    );
    setMat("keep");
  }
  box([61, 69], [24, 34], [z + 66, z + 74], "light");
  setMat("roof.slate");
  lathe(
    65,
    z + 70,
    [
      [6, 34],
      [0.05, 44],
    ],
    "mid",
    4
  );
};

/** The slime meadow outside the town: long grass and flowers, a worn track to the gate, trees, a fence, the wall and the hills. */
const meadow: Room = () => {
  lens(540);
  setMat("ground");
  level(-260, 260, -40, 420, 0, "mid");
  // the fence along the track's far side, a rail down in one bay
  setMat("fence");
  const posts: [number, number][] = [];
  for (let i = 0; i <= 12; i += 1) {
    const t = i / 12;
    const z = 17 + t * 34;
    const x = (z < 21 ? -1.5 + ((z - 15) / 6) * 4.5 : z < 30 ? 3 + ((z - 21) / 9) * 5 : 8 + ((z - 30) / 20) * 3.5) + 1.7;
    posts.push([x, z]);
    box([x - 0.07, x + 0.07], [0, 1.15], [z - 0.07, z + 0.07], "mid");
  }
  for (let i = 0; i + 1 < posts.length; i += 1) {
    const [ax, az] = posts[i] as [number, number];
    const [bx, bz] = posts[i + 1] as [number, number];
    rod([ax, 0.95, az], [bx, i === 3 ? 0.35 : 0.95, bz], 5);
    rod([ax, 0.55, az], [bx, 0.55, bz], 5);
  }
  // the sign where the track comes in
  setMat("fence");
  box([1.25, 1.4], [0, 1.9], [11.4, 11.55], "mid");
  box([0.6, 2.05], [1.25, 1.95], [11.3, 11.4], "mid");
  decal([0.64, 1.92, 11.29], [1.38, 0, 0], [0, -0.64, 0], signBoard, 300);
  // the big tree at the left that the meadow is seen under, and the others, each on its own ground
  tree(-7.4, 12.5, 1.5, 3);
  tree(-4.6, 23, 1.35, 4);
  tree(6.2, 36, 1.25, 6);
  tree(-2, 58, 1.3, 9);
  tree(9.5, 24, 1.15, 5);
  tree(-15, 30, 1.3, 8);
  tree(20, 40, 1.2, 12);
  tree(-28, 52, 1.4, 14);
  tree(31, 66, 1.3, 17, "leaf.far");
  tree(-9, 70, 1.2, 19, "leaf.far");
  tree(44, 88, 1.5, 21, "leaf.far");
  tree(-46, 92, 1.5, 23, "leaf.far");
  for (const [x, z, s] of [
    [-5.6, 14.5, 1.1],
    [7.2, 18.5, 0.9],
    [-12.5, 21, 1.2],
    [14.5, 31, 1.2],
    [-19, 38, 1.4],
    [24, 48, 1.3],
    [5.4, 9.6, 0.7],
  ] as const) {
    bush(x, z, s);
  }
  // stones in the grass
  setMat("stone");
  rock([4.3, 0.05, 8.4], 0.5, 2, 0.6);
  rock([4.9, 0, 8.9], 0.28, 3, 0.6);
  rock([-9.5, 0.1, 17], 0.9, 4, 0.6);
  rock([12, 0.1, 20], 0.7, 6, 0.55);
  rock([-3.4, 0.02, 4.4], 0.22, 7, 0.6);
  tufts(620, 5, (x, z) => offTrack(x, z) > 1.5);
  townWall(110);
  // the mountains behind the town, the dragon's among them: far, blue in the air
  peak(-190, 620, 150, 96, 3, "range", 0.3);
  peak(-70, 700, 190, 150, 5, "range", 0.4);
  peak(90, 640, 160, 88, 8, "range", 0.26);
  peak(260, 600, 150, 104, 11, "range", 0.3);
  peak(-360, 560, 150, 80, 13, "range", 0.2);
  peak(420, 640, 170, 90, 16, "range", 0.24);
};

const MEADOW_SKY: SetRig["sky"] = {
  zenith: "#3f93e8",
  horizon: "#d8eefc",
  ground: "#86b868",
  sunDir: [0.5, 0.8, -0.3],
  sunGlow: "#fff2d8",
  sunSize: 0.002,
  clouds: 0.5,
  cloudLit: "#ffffff",
  cloudShade: "#d2d6f0",
  cumulus: true,
  hills: { lit: "#9cc878", shade: "#5a8a62", far: "#a4c6da", height: 0.035 },
};

const MEADOW: SetRig = {
  materials: {
    ground: { pattern: "meadow", albedo: "#86c25e", albedo2: "#6aa84e", edge: 0, track: { pts: TRACK, color: "#c9a878" } },
    tufts: { pattern: "plain", albedo: "#ffffff", normal: "up", noShadow: true, edge: 0 },
    fence: { pattern: "timber", albedo: "#a07a4e", albedo2: "#6a4c2e" },
    trunk: { pattern: "bark", albedo: "#6e5238" },
    leaf: { pattern: "foliage", albedo: "#5fae4c", albedo2: "#3c8444", smooth: true },
    "leaf.far": { pattern: "foliage", albedo: "#6eb45c", albedo2: "#4a8c54", smooth: true },
    stone: { pattern: "plaster", albedo: "#b6b2a6", albedo2: "#9a9488" },
    wall: { pattern: "ashlar", albedo: "#e2d6bc", albedo2: "#bfae90", scale: 2.2 },
    "wall.dark": { pattern: "plain", albedo: "#4a3a2e" },
    "wall.cap": { pattern: "ashlar", albedo: "#e8dcc4", albedo2: "#bfae90", scale: 2.2 },
    house: { pattern: "plaster", albedo: "#f1e6cf", albedo2: "#dfd0b4" },
    roof: { pattern: "roof", albedo: "#c8623c", albedo2: "#8e3e26", scale: 2 },
    "roof.slate": { pattern: "roof", albedo: "#6c7c98", albedo2: "#48566e", scale: 2 },
    keep: { pattern: "ashlar", albedo: "#d6ccc0", albedo2: "#b0a498", scale: 3 },
    range: { pattern: "plain", albedo: "#6f86b4", edge: 0, noShadow: true },
    "range.snow": { pattern: "plain", albedo: "#f4f6fb", edge: 0, noShadow: true },
  },
  light: {
    sun: [0.5, 0.8, -0.3],
    sunColor: [1.04, 1.0, 0.9],
    shade: [0.66, 0.74, 0.94],
    sky: [0.78, 0.88, 1.0],
    bounce: [0.62, 0.78, 0.5],
    haze: [0.82, 0.92, 0.98],
    shafts: 0,
  },
  haze: { color: "#cfe6f6", distance: 900 },
  sky: MEADOW_SKY,
  lights: {},
  shadowHalf: 40,
  floorAo: 0.2,
};

// ---------------------------------------------------------------- the goblin wood

/**
 * The goblin wood: a clearing in old forest, trees and pines closing round it on three sides and across the back,
 * the goblins' camp at the right (a hide tent, a totem with a horned skull, stakes hung with rags, a ring of stones
 * round a dead fire). The lens's own line is clear for 22 m, so a fight has the room.
 */
const goblinWood: Room = () => {
  lens(540);
  setMat("ground");
  level(-260, 260, -40, 420, 0, "mid");
  const r = run(41);
  // the wood either side of the clearing, nearer the line the further off
  for (let i = 0; i < 44; i += 1) {
    const z = 11 + r() * 62;
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (6.5 + r() * 30 - Math.min(2.5, (z - 11) * 0.06));
    if (i % 3 === 0) {
      pine(x, z, 1.7 + r() * 1.1);
    } else {
      tree(x, z, 1.3 + r() * 0.7, 50 + i, z > 40 ? "leaf.far" : "leaf");
    }
  }
  // and across the back of it
  for (let i = 0; i < 11; i += 1) {
    const x = -20 + i * 4 + (r() - 0.5) * 2.4;
    const z = 27 + r() * 9;
    if (i % 4 === 1) {
      pine(x, z, 2.2 + r() * 0.8);
    } else {
      tree(x, z, 1.6 + r() * 0.6, 120 + i, i % 2 === 0 ? "leaf" : "leaf.far");
    }
  }
  for (const [x, z, sz] of [
    [-6, 13, 1.2],
    [-4.6, 19, 1.0],
    [7.4, 21, 1.3],
    [-9, 9, 0.9],
    [3.2, 24, 1.1],
    [-2.5, 26, 1.2],
    [9.5, 9.5, 0.8],
  ] as const) {
    bush(x, z, sz);
  }
  setMat("stone");
  rock([-5.2, 0.1, 9.4], 0.8, 4, 0.6);
  rock([-4.3, 0, 8.6], 0.3, 5, 0.6);
  rock([2.4, 0.05, 17], 0.6, 8, 0.55);
  // the camp: a hide tent on its poles
  setMat("hide");
  peak(6.2, 14.5, 1.9, 2.9, 7, "hide");
  setMat("pole");
  rod([6.2, 2.7, 14.5], [5.6, 3.6, 14.3], 7);
  rod([6.2, 2.7, 14.5], [6.9, 3.5, 14.7], 7);
  rod([6.2, 2.7, 14.5], [6.3, 3.7, 15.0], 7);
  // the totem: a post, a horned skull on it, a crossbar hung with rags
  drum(3.9, 12.2, 0.13, 0, 2.6, "dark");
  rod([3.1, 2.0, 12.2], [4.7, 2.0, 12.2], 8);
  setMat("rag");
  poly([[3.2, 1.95, 12.19], [3.55, 1.95, 12.19], [3.5, 1.2, 12.19], [3.25, 1.35, 12.19]], "mid");
  poly([[4.2, 1.95, 12.19], [4.6, 1.95, 12.19], [4.5, 1.1, 12.19], [4.3, 1.3, 12.19]], "mid");
  setMat("bone");
  ball([3.9, 2.85, 12.2], 0.3, 0.85, "mid", 10);
  rod([3.72, 3.0, 12.2], [3.3, 3.45, 12.15], 7);
  rod([4.08, 3.0, 12.2], [4.5, 3.45, 12.15], 7);
  // stakes along the camp's edge
  setMat("pole");
  for (const [x, z, h, lean] of [
    [7.8, 11.2, 1.7, 0.2],
    [8.5, 12.4, 1.5, -0.15],
    [5.0, 16.8, 1.6, 0.1],
    [-7.6, 15.5, 1.8, -0.2],
  ] as const) {
    rod([x, 0, z], [x + lean, h, z], 7);
  }
  // the fire's ring of stones, its logs burnt out
  setMat("stone");
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU;
    rock([1.9 + Math.cos(a) * 0.55, 0.02, 13.4 + Math.sin(a) * 0.55], 0.17, 30 + i, 0.6);
  }
  setMat("pole");
  rod([1.6, 0.1, 13.2], [2.2, 0.16, 13.6], 9);
  rod([2.2, 0.1, 13.1], [1.65, 0.18, 13.65], 9);
  tufts(520, 9, () => true);
  // the range behind the wood, blue in the air
  peak(-150, 640, 170, 120, 3, "range", 0.3);
  peak(120, 700, 200, 150, 5, "range", 0.4);
};

const WOOD_SKY: SetRig["sky"] = { ...MEADOW_SKY, zenith: "#3a86c8", horizon: "#cfe8e0", ground: "#5a8a54" };

const GOBLIN_WOOD: SetRig = {
  materials: {
    ground: { pattern: "meadow", albedo: "#6aa650", albedo2: "#4e8642", edge: 0 },
    tufts: { pattern: "plain", albedo: "#ffffff", normal: "up", noShadow: true, edge: 0 },
    trunk: { pattern: "bark", albedo: "#5c4632" },
    leaf: { pattern: "foliage", albedo: "#4a9a48", albedo2: "#2e6e3c", smooth: true },
    "leaf.far": { pattern: "foliage", albedo: "#5aa258", albedo2: "#3a7a4c", smooth: true },
    pine: { pattern: "foliage", albedo: "#3a7a50", albedo2: "#245642" },
    stone: { pattern: "plaster", albedo: "#a8a69c", albedo2: "#8a887e" },
    hide: { pattern: "plaster", albedo: "#b08a5a", albedo2: "#8a6840", edge: 0.6 },
    pole: { pattern: "bark", albedo: "#6a5038" },
    rag: { pattern: "plain", albedo: "#a83a30" },
    bone: { pattern: "plain", albedo: "#f0ead8" },
    range: { pattern: "plain", albedo: "#6f86b4", edge: 0, noShadow: true },
    "range.snow": { pattern: "plain", albedo: "#f4f6fb", edge: 0, noShadow: true },
  },
  light: {
    sun: [0.45, 0.75, -0.4],
    sunColor: [1.02, 1.0, 0.86],
    shade: [0.58, 0.72, 0.8],
    sky: [0.72, 0.86, 0.92],
    bounce: [0.5, 0.72, 0.44],
    haze: [0.78, 0.9, 0.88],
    shafts: 0,
  },
  haze: { color: "#c4e0d2", distance: 600 },
  sky: WOOD_SKY,
  lights: {},
  shadowHalf: 40,
  floorAo: 0.25,
};

// ---------------------------------------------------------------- the mountain road

/** How far the ledge the road runs on goes to the left (the cliff's foot) and to the right (its edge over the drop). */
export const LEDGE = { left: -10, right: 11 };

/** The cliff over the road's left: a wall of rock in facets, leaning back, 34 m high, with ledges across it. */
const cliff = () => {
  const z0 = -30;
  const z1 = 120;
  const nz = 30;
  const ny = 8;
  const at = (i: number, j: number): V3 => {
    const z = z0 + ((z1 - z0) * i) / nz + (j > 0 ? hash(i, j, 3) * 1.6 : 0);
    const t = j / ny;
    const y = t * 34 + (j > 0 && j < ny ? hash(j, i, 7) * 1.4 : 0);
    // back in steps: two ledges across the face
    const step = (t > 0.3 ? 2.6 : 0) + (t > 0.62 ? 3.2 : 0);
    const x = LEDGE.left - t * 7 - step + hash(i, j, 11) * 1.3 - Math.max(0, z - 60) * 0.25;
    return [x, y, z];
  };
  for (let i = 0; i < nz; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      setMat(hash(i, j, 21) > 0.35 ? "rock.dark" : "rock");
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i + 1, j + 1);
      const d = at(i, j + 1);
      if ((i + j) % 2 === 0) {
        tri(a, b, c);
        tri(a, c, d);
      } else {
        tri(a, b, d);
        tri(b, c, d);
      }
    }
  }
};

/** The face under the ledge's edge, dropping away into the cloud. */
const drop = () => {
  const z0 = -30;
  const z1 = 120;
  const nz = 24;
  const edge = (i: number) => LEDGE.right + hash(i, 0, 31) * 0.5;
  setMat("rock.dark");
  for (let i = 0; i < nz; i += 1) {
    const za = z0 + ((z1 - z0) * i) / nz;
    const zb = z0 + ((z1 - z0) * (i + 1)) / nz;
    const a: V3 = [edge(i), 0, za];
    const b: V3 = [edge(i + 1), 0, zb];
    const c: V3 = [edge(i + 1) + 3 + hash(i + 1, 1, 33) * 2, -30, zb];
    const d: V3 = [edge(i) + 3 + hash(i, 1, 33) * 2, -30, za];
    tri(a, b, c);
    tri(a, c, d);
    const e: V3 = [edge(i + 1) - 6, -90, zb];
    const f: V3 = [edge(i) - 6, -90, za];
    tri(d, c, e);
    tri(d, e, f);
  }
};

/** Cracks in the road from under the dragon's feet toward the lens, drawn looking straight down on a 12 m by 16 m piece. */
const cracks = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const r = run(17);
  const from: [number, number] = [w * 0.5, h * 0.12];
  g.lineCap = "round";
  g.lineJoin = "round";
  const branch = (x: number, y: number, a: number, len: number, wide: number, depth: number) => {
    let px = x;
    let py = y;
    let ang = a;
    const steps = Math.max(3, Math.round(len / 46));
    for (let i = 0; i < steps; i += 1) {
      ang += (r() - 0.5) * 0.9;
      const nx = px + Math.cos(ang) * (len / steps);
      const ny = py + Math.sin(ang) * (len / steps);
      const k = 1 - i / steps;
      g.strokeStyle = "#1c1216";
      g.lineWidth = Math.max(1.5, wide * (0.35 + 0.65 * k));
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(nx, ny);
      g.stroke();
      // the lit lip of the break
      g.strokeStyle = "rgba(255,236,206,0.55)";
      g.lineWidth = Math.max(1, wide * 0.22 * k);
      g.beginPath();
      g.moveTo(px - wide * 0.5, py - wide * 0.3);
      g.lineTo(nx - wide * 0.5, ny - wide * 0.3);
      g.stroke();
      if (depth > 0 && r() < 0.42) {
        branch(nx, ny, ang + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), len * (0.35 + r() * 0.25), wide * 0.6, depth - 1);
      }
      px = nx;
      py = ny;
    }
  };
  for (let i = 0; i < 9; i += 1) {
    const a = Math.PI * (0.12 + (i / 8) * 0.76) + (r() - 0.5) * 0.15;
    branch(from[0], from[1], a, h * (0.5 + r() * 0.42), 15 - Math.abs(i - 4) * 1.5, 3);
  }
  // the ground broken up round where it stands: slabs tipped, dark between them
  g.fillStyle = "#1c1216";
  for (let i = 0; i < 12; i += 1) {
    const a = r() * TAU;
    const d = r() * w * 0.14;
    g.beginPath();
    g.ellipse(from[0] + Math.cos(a) * d * 1.6, from[1] + Math.sin(a) * d * 0.7, 10 + r() * 22, 5 + r() * 10, r() * 3, 0, TAU);
    g.fill();
  }
};

/** What the fire leaves on the road: black scorches with a rim still glowing. */
const scorches = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const r = run(23);
  for (let i = 0; i < 16; i += 1) {
    const x = w * (0.08 + r() * 0.84);
    const y = h * (0.06 + r() * 0.88);
    const rx = w * (0.02 + r() * 0.04);
    const ry = rx * (0.5 + r() * 0.3);
    const a = r() * 3;
    g.fillStyle = "rgba(255,140,40,0.3)";
    g.beginPath();
    g.ellipse(x, y, rx * 1.12, ry * 1.12, a, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(24,14,14,0.86)";
    g.beginPath();
    g.ellipse(x, y, rx, ry, a, 0, TAU);
    g.fill();
  }
};

/**
 * The mountain road above the town: a broad ledge under a cliff, a packed road along it, the drop at the right over
 * a sea of cloud, pines and dead trees, a wayside shrine, and the range all round. `cracked` breaks the road from
 * where the dragon stands; `burning` scorches it and lights it from the fires.
 */
const dragonRoad: Room = (fx) => {
  lens(540);
  setMat("ledge");
  level(-140, LEDGE.right + 0.6, -40, 130, 0, "mid");
  // the road: packed earth with two ruts, turning up toward the pass
  setMat("road");
  poly(
    [
      [-3.6, 0.004, -40],
      [3.6, 0.004, -40],
      [3.2, 0.004, 40],
      [0.6, 0.004, 90],
      [-4.4, 0.004, 130],
      [-9.4, 0.004, 130],
      [-5, 0.004, 90],
      [-3.2, 0.004, 40],
    ],
    "light"
  );
  setMat("rut");
  for (const side of [-1, 1]) {
    poly(
      [
        [side * 1.25 - 0.16, 0.008, -40],
        [side * 1.25 + 0.16, 0.008, -40],
        [side * 1.15 + 0.14, 0.008, 40],
        [side * 1.15 - 0.14, 0.008, 40],
      ],
      "mid"
    );
  }
  if (fx.includes("cracked")) {
    decal([-6, 0.012, 20], [12, 0, 0], [0, 0, -16], cracks, 80);
  }
  if (fx.includes("burning")) {
    decal([-9, 0.016, 26], [18, 0, 0], [0, 0, -26], scorches, 50);
    light3([-5, 0.8, 9], "fire");
    light3([5.5, 0.8, 12], "fire");
    light3([0, 0.8, 20], "fire");
  }
  cliff();
  drop();
  // boulders fallen from the cliff along its foot, and scree
  setMat("rock");
  const r = run(9);
  for (let i = 0; i < 16; i += 1) {
    const z = -6 + i * 5.5 + r() * 3;
    const s = 0.5 + r() * 1.5;
    rock([LEDGE.left + 0.6 + r() * 2.2, s * 0.3, z], s, 40 + i, 0.7);
    if (i % 2 === 0) {
      rock([LEDGE.left + 3.2 + r() * 1.5, 0.08, z + 1.4], 0.25 + r() * 0.25, 60 + i, 0.6);
    }
  }
  // stones along the edge of the drop, and the posts and rope of a rail, one bay broken
  for (let i = 0; i < 14; i += 1) {
    const z = -4 + i * 6.2 + r() * 2.5;
    setMat("rock");
    rock([LEDGE.right - 0.5 - r() * 0.8, 0.12, z], 0.35 + r() * 0.5, 80 + i, 0.6);
  }
  setMat("rail");
  const rail: [number, number, number][] = [];
  for (let i = 0; i < 12; i += 1) {
    const z = 1 + i * 5;
    const x = LEDGE.right - 1.7;
    const fallen = i === 4;
    rail.push([x, fallen ? 0.2 : 1.05, z]);
    if (fallen) {
      box([x - 0.6, x + 0.5], [0, 0.16], [z - 0.09, z + 0.09], "mid");
    } else {
      box([x - 0.09, x + 0.09], [0, 1.2], [z - 0.09, z + 0.09], "mid");
    }
  }
  setMat("rope");
  for (let i = 0; i + 1 < rail.length; i += 1) {
    const a = rail[i] as V3;
    const b = rail[i + 1] as V3;
    const mid: V3 = [a[0], Math.min(a[1], b[1]) - 0.28, (a[2] + b[2]) / 2];
    rod(a, mid, 3);
    rod(mid, b, 3);
  }
  // a wayside shrine against the cliff: a stone lantern on its plinth
  setMat("shrine");
  const sx = LEDGE.left + 3.6;
  const sz = 10.5;
  box([sx - 0.5, sx + 0.5], [0, 0.3], [sz - 0.5, sz + 0.5], "light");
  box([sx - 0.2, sx + 0.2], [0.3, 1.2], [sz - 0.2, sz + 0.2], "light");
  box([sx - 0.42, sx + 0.42], [1.2, 1.36], [sz - 0.42, sz + 0.42], "light");
  box([sx - 0.3, sx + 0.3], [1.36, 1.86], [sz - 0.3, sz + 0.3], "light");
  lathe(
    sx,
    sz,
    [
      [0.62, 1.86],
      [0.05, 2.4],
    ],
    "light",
    4
  );
  // pines on the cliff's ledges and along its foot; dead trees by the drop
  for (const [x, z, s, y] of [
    [LEDGE.left - 4.6, 6, 1.1, 10.6],
    [LEDGE.left - 5.2, 19, 1.3, 10.4],
    [LEDGE.left - 4.4, 33, 1.0, 10.8],
    [LEDGE.left - 6, 52, 1.4, 10.5],
    [LEDGE.left - 11.5, 12, 1.2, 21.5],
    [LEDGE.left - 12, 40, 1.3, 21.3],
    [LEDGE.left + 1.8, 27, 1.2, 0],
    [LEDGE.left + 2.4, 46, 1.4, 0],
    [LEDGE.left + 1.2, 64, 1.5, 0],
    [-1, 96, 1.6, 0],
    [4, 104, 1.5, 0],
  ] as const) {
    pine(x, z, s, y);
  }
  snag(LEDGE.right - 1.1, 14.5, 1.3, 0.7);
  snag(LEDGE.right - 2.4, 36, 1.1, -0.5);
  snag(LEDGE.left + 4.6, 22.5, 0.9, 0.4);
  // the sea of cloud under the drop
  setMat("cloud");
  const cr = run(13);
  for (let i = 0; i < 46; i += 1) {
    const x = LEDGE.right + 16 + cr() * 330;
    const z = -40 + cr() * 520;
    const rad = 18 + cr() * 30;
    ball([x, -34 - cr() * 8, z], rad, 0.32, "light", 10);
  }
  for (let i = 0; i < 12; i += 1) {
    ball([-170 - cr() * 200, -36, 150 + cr() * 330], 30 + cr() * 30, 0.3, "light", 10);
  }
  // the range out of the cloud, far off under an open sky: the road runs to the brow of the ledge and the air
  peak(-150, 560, 150, 150, 3, "peak.far", 0.34, -40);
  peak(-20, 640, 170, 118, 5, "peak.far", 0.3, -40);
  peak(120, 580, 150, 176, 7, "peak.far", 0.38, -40);
  peak(270, 520, 140, 120, 9, "peak.far", 0.3, -40);
  peak(-300, 480, 140, 130, 12, "peak.far", 0.3, -40);
  peak(400, 330, 110, 110, 15, "peak.far", 0.26, -40);
  peak(330, 120, 80, 86, 18, "peak", 0.24, -40);
  peak(60, 900, 260, 230, 21, "peak.far", 0.4, -40);
  // dry grass and stones on the ledge either side of the road
  setMat("rock");
  const sr = run(29);
  for (let i = 0; i < 46; i += 1) {
    const z = 2 + sr() * 80;
    const side = sr() < 0.5 ? -1 : 1;
    const x = side * (3.9 + sr() * 5.2);
    rock([x, 0.03, z], 0.1 + sr() * 0.22, 100 + i, 0.6);
  }
  dryTufts(260, 31);
};

const ROAD_SKY: SetRig["sky"] = {
  zenith: "#3a86e0",
  horizon: "#cfe4f6",
  ground: "#dfe8f2",
  sunDir: [0.55, 0.7, -0.35],
  sunGlow: "#fff2d8",
  sunSize: 0.002,
  clouds: 0.35,
  cloudLit: "#ffffff",
  cloudShade: "#d2d6f0",
  cumulus: true,
};

const DRAGON_ROAD: SetRig = {
  materials: {
    ledge: { pattern: "earth", albedo: "#a89a8a", albedo2: "#8a7c6e", edge: 0.2 },
    road: { pattern: "earth", albedo: "#c9b698", albedo2: "#a8947a", edge: 0.1 },
    rock: { pattern: "plaster", albedo: "#9a94a0", albedo2: "#857e8c" },
    "rock.dark": { pattern: "plaster", albedo: "#7e7888", albedo2: "#6c6676" },
    rail: { pattern: "timber", albedo: "#8a6a48", albedo2: "#5c4430" },
    rope: { pattern: "plain", albedo: "#c9b088" },
    rut: { pattern: "earth", albedo: "#a08a6c", albedo2: "#8a7458", edge: 0 },
    tufts: { pattern: "plain", albedo: "#ffffff", normal: "up", noShadow: true, edge: 0 },
    shrine: { pattern: "plaster", albedo: "#b8b4ae", albedo2: "#9c988e" },
    trunk: { pattern: "bark", albedo: "#5c4636" },
    pine: { pattern: "foliage", albedo: "#3e7a52", albedo2: "#285a44" },
    snag: { pattern: "bark", albedo: "#8a8280" },
    cloud: { pattern: "plain", albedo: "#ffffff", smooth: true, noShadow: true, edge: 0 },
    peak: { pattern: "plain", albedo: "#77738c", edge: 0.3 },
    "peak.snow": { pattern: "plain", albedo: "#f6f8fc", edge: 0.3 },
    "peak.far": { pattern: "plain", albedo: "#6c7fae", edge: 0, noShadow: true },
    "peak.far.snow": { pattern: "plain", albedo: "#f4f6fb", edge: 0, noShadow: true },
  },
  light: {
    sun: [0.55, 0.7, -0.35],
    sunColor: [1.05, 0.99, 0.9],
    shade: [0.6, 0.66, 0.94],
    sky: [0.76, 0.86, 1.0],
    bounce: [0.66, 0.62, 0.58],
    haze: [0.82, 0.9, 0.98],
    shafts: 0,
  },
  haze: { color: "#cfe2f4", distance: 1100 },
  sky: ROAD_SKY,
  lights: { fire: { color: "#ff8a30", intensity: 3.2, radius: 9, halo: 0 } },
  shadowHalf: 46,
  floorAo: 0.2,
};

export const WILD_ROOMS: Record<string, Room> = {
  meadow,
  "goblin-wood": goblinWood,
  "dragon-road": dragonRoad,
};

export const WILD_RIGS: Record<string, SetRig> = {
  meadow: MEADOW,
  "goblin-wood": GOBLIN_WOOD,
  "dragon-road": DRAGON_ROAD,
};
