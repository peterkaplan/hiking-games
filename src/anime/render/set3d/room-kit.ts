import { TAU } from "../../engine/util";
import { captureItem, type ToneName, type V3 } from "../town";

/**
 * The pieces the rooms are built of, in metres in town.ts's frame (x to the
 * right, y up, z away from the lens), recorded as captured primitives so the
 * port builds and paints them as it does the street sets'. The material of
 * each is the scope set with setMat() before it.
 */

export type Room = (fx: string[], p: number) => void;

export const poly = (pts: V3[], tone: ToneName = "mid", mat?: string) => {
  captureItem({ k: "poly", pts, tone, fill: "", mat });
};

export const quad = (a: V3, b: V3, c: V3, d: V3, tone: ToneName = "mid") => poly([a, b, c, d], tone);

export const box = (x: [number, number], y: [number, number], z: [number, number], tone: ToneName = "mid", mat?: string) => {
  captureItem({ k: "box", x, y, z, tones: { front: tone, top: tone, side: tone, bottom: tone }, mat });
};

export const rod = (a: V3, b: V3, px = 2, mat?: string) => {
  captureItem({ k: "line", a, b, px, tone: "ink", mat });
};

/** An upright drum: a column's shaft, a can, a trunk. */
export const drum = (x: number, z: number, rad: number, y0: number, y1: number, tone: ToneName = "light", mat?: string) => {
  captureItem({ k: "drum", x, z, rad, y0, y1, tone, top: tone, hoops: [], bulge: 0, mat });
};

/** A column: its shaft, a square base and capital in `<mat>.base`. */
export const column = (x: number, z: number, rad: number, h: number, mat: string, y0 = 0) => {
  drum(x, z, rad, y0 + 0.4, y0 + h - 0.5, "light", mat);
  box([x - rad * 1.35, x + rad * 1.35], [y0, y0 + 0.4], [z - rad * 1.35, z + rad * 1.35], "light", `${mat}.base`);
  box([x - rad * 1.45, x + rad * 1.45], [y0 + h - 0.5, y0 + h], [z - rad * 1.45, z + rad * 1.45], "light", `${mat}.base`);
};

/** A disc lying in the plane y. */
export const flatDisc = (x: number, y: number, z: number, r: number, n = 48): V3[] => Array.from({ length: n }, (_, i): V3 => [x + Math.cos((i / n) * TAU) * r, y, z + Math.sin((i / n) * TAU) * r]);

/** The floor (or a ceiling, at y) of a rectangle. */
export const level = (x0: number, x1: number, z0: number, z1: number, y = 0, tone: ToneName = "mid") =>
  poly(
    [
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
    ],
    tone
  );

/** A wall across the view at depth z. */
export const wallZ = (x0: number, x1: number, y0: number, y1: number, z: number, tone: ToneName = "mid") =>
  poly(
    [
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
    ],
    tone
  );

/** A wall along the view at x. */
export const wallX = (x: number, z0: number, z1: number, y0: number, y1: number, tone: ToneName = "mid") =>
  poly(
    [
      [x, y0, z0],
      [x, y0, z1],
      [x, y1, z1],
      [x, y1, z0],
    ],
    tone
  );

/** An opening in a wall: x across, y from sill to the top of its sides, and a round (`round`) or pointed (`pointed`) head of that half-width on top. */
export type Hole = { x0: number; x1: number; y0: number; y1: number; head?: "round" | "pointed"; rise?: number };

/** The head of an opening, from its left top corner over to its right one. */
export const headOf = (h: Hole, n = 12): [number, number][] => {
  const half = (h.x1 - h.x0) / 2;
  const mid = (h.x0 + h.x1) / 2;
  const pts: [number, number][] = [];
  if (h.head === "pointed") {
    // two arcs, each struck from a centre on the springing line, meeting at a point `rise` above it
    const rise = h.rise ?? half * 1.4;
    const r = (half * half + rise * rise) / (2 * half);
    const top = Math.acos((half - r) / r);
    const m = Math.ceil(n / 2);
    for (let i = 0; i <= m; i += 1) {
      const a = Math.PI - (i / m) * (Math.PI - top);
      pts.push([h.x0 + r + Math.cos(a) * r, h.y1 + Math.sin(a) * r]);
    }
    for (let i = m - 1; i >= 0; i -= 1) {
      const a = Math.PI - (i / m) * (Math.PI - top);
      pts.push([h.x1 - r - Math.cos(a) * r, h.y1 + Math.sin(a) * r]);
    }
    return pts;
  }
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    if (h.head === "round") {
      const a = Math.PI - t * Math.PI;
      pts.push([mid + Math.cos(a) * half, h.y1 + Math.sin(a) * half]);
    } else {
      pts.push([h.x0 + t * (h.x1 - h.x0), h.y1]);
    }
  }
  return pts;
};

/** The top of an opening, head included. */
const topOf = (h: Hole) => {
  if (h.head === "round") {
    return h.y1 + (h.x1 - h.x0) / 2;
  }
  if (h.head === "pointed") {
    return h.y1 + (h.rise ?? ((h.x1 - h.x0) / 2) * 1.4);
  }
  return h.y1;
};

/**
 * A wall across the view at depth z, from x0 to x1 and y0 to y1, with
 * openings cut through it (sorted left to right, apart): solid strips
 * between them, the wall under each sill and over each head.
 */
export const wallWithHoles = (x0: number, x1: number, y0: number, y1: number, z: number, holes: Hole[], tone: ToneName = "mid") => {
  let x = x0;
  for (const h of holes) {
    if (h.x0 > x) {
      wallZ(x, h.x0, y0, y1, z, tone);
    }
    if (h.y0 > y0) {
      wallZ(h.x0, h.x1, y0, h.y0, z, tone);
    }
    const head = headOf(h);
    const over: V3[] = [[h.x0, y1, z], ...head.map(([hx, hy]): V3 => [hx, hy, z]), [h.x1, y1, z]];
    poly(over, tone);
    x = h.x1;
  }
  if (x < x1) {
    wallZ(x, x1, y0, y1, z, tone);
  }
  return holes.map(topOf);
};

/** The outline of an opening at depth z, for its glass or its frame. */
export const holeOutline = (h: Hole, z: number): V3[] => [[h.x0, h.y0, z], [h.x1, h.y0, z], ...headOf(h).reverse().map(([hx, hy]): V3 => [hx, hy, z])];

/** The reveal of an opening: its sides, sill and head, `deep` metres through the wall from z. */
export const reveal = (h: Hole, z: number, deep: number, tone: ToneName = "mid") => {
  const pts = holeOutline(h, z);
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i] as V3;
    const b = pts[(i + 1) % pts.length] as V3;
    quad(a, b, [b[0], b[1], b[2] + deep], [a[0], a[1], a[2] + deep], tone);
  }
};

/**
 * A picture laid on a face, painted once into a canvas of its own: `o` its
 * top-left corner, `u` along its top and `v` down its side; `draw` paints a
 * box `w` by `h` pixels (transparent where the face shows through).
 */
export const decal = (o: V3, u: V3, v: V3, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, perMetre = 240) => {
  const w = Math.round(Math.min(1024, Math.max(16, Math.hypot(...u) * perMetre)));
  const h = Math.round(Math.min(1024, Math.max(16, Math.hypot(...v) * perMetre)));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) {
    return;
  }
  draw(g, w, h);
  captureItem({ k: "decal", o, u, v, canvas });
};

/** A turned piece (a bell, a vase, a lamp's bowl): the profile [radius, height] turned round an upright axis. */
export const lathe = (x: number, z: number, profile: [number, number][], tone: ToneName = "mid", n = 16) => {
  for (let i = 0; i + 1 < profile.length; i += 1) {
    const [r0, y0] = profile[i] as [number, number];
    const [r1, y1] = profile[i + 1] as [number, number];
    for (let k = 0; k < n; k += 1) {
      const a0 = (k / n) * TAU;
      const a1 = ((k + 1) / n) * TAU;
      const at = (r: number, y: number, a: number): V3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
      quad(at(r0, y0, a0), at(r0, y0, a1), at(r1, y1, a1), at(r1, y1, a0), tone);
    }
  }
};

/** A ball (a tree's crown), squashed by `sy`. */
export const ball = (c: V3, r: number, sy = 1, tone: ToneName = "mid", n = 12) => {
  const rows = Math.max(4, Math.round(n / 2));
  const profile: [number, number][] = [];
  for (let i = 0; i <= rows; i += 1) {
    const a = -Math.PI / 2 + (i / rows) * Math.PI;
    profile.push([Math.max(0.001, Math.cos(a) * r), c[1] + Math.sin(a) * r * sy]);
  }
  lathe(c[0], c[2], profile, tone, n);
};
