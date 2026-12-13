import { axesOf, type FigureIn3d, focalOf, project, type V3 } from "../engine/camera";
import { H, W } from "../engine/layout";
import type { WorldCam } from "./set3d/index";

/**
 * Frames between drawings in a camera move.
 *
 * The cast is drawn twelve times a second and the lens moves thirty. A frame between two drawings is drawn through
 * the lens of its drawing's own moment (so its figures and its set are the ones that drawing already made, kept), and
 * the finished picture is then moved to where this frame's lens sees it: one perspective map (a homography), fitted
 * to where the lens puts the figures and the set. A turn of the lens or a zoom moves every depth alike, and the map
 * is exact; a lens travelling (a push in, a hand-held wander) moves near and far apart, so the map is used only while
 * it lands every figure within FIGURE_PX of where it belongs and the set within SET_PX, and the frame is drawn at its
 * own moment otherwise. A map that would drag the edge of the frame more than EDGE_PX is not used either.
 */

/**
 * [h11, h12, h13, h21, h22, h23, h31, h32, h33], in px of the 1080 x 1920 frame: this frame's pixel (x, y) is the
 * drawing's ((h11 x + h12 y + h13) / w, (h21 x + h22 y + h23) / w), w = h31 x + h32 y + h33.
 */
export type Homography = readonly [number, number, number, number, number, number, number, number, number];

const FIGURE_PX = 0.5;
const SET_PX = 1;
const EDGE_PX = 12;
/** The set read on this grid, and how far a pixel the set drew nothing into (the sky) is taken to be. */
const GRID = [9, 16] as const;
/** A figure is read at this many steps from head to feet, where they are inside the frame or this share past it. */
const FIGURE_STEPS = 6;
const MARGIN = 0.05;
const SKY = 500;
/** Pixels per unit the fit works in, about the frame's middle (it is better conditioned so). */
const UNIT = 1000;

const unproject = (cam: WorldCam, x: number, y: number, z: number): V3 => {
  const { right, up, back } = axesOf(cam);
  const f = focalOf(cam);
  const kx = ((x - W / 2) * z) / f;
  const ky = ((H / 2 - y) * z) / f;
  return [cam.pos[0] + right[0] * kx + up[0] * ky - back[0] * z, cam.pos[1] + right[1] * kx + up[1] * ky - back[1] * z, cam.pos[2] + right[2] * kx + up[2] * ky - back[2] * z];
};

type Sample = { x: number; y: number; z: number; tol: number; weight: number };

/** The last map's worst miss on a figure and on the set, in px (for measuring). */
export const warpLast = { figure: 0, set: 0 };

/** Solve n x n `m` u = `v` by elimination with partial pivoting (null when it is singular). */
const solve = (m: number[][], v: number[]): number[] | null => {
  const n = v.length;
  const a = m.map((row, i) => [...row, v[i] ?? 0]);
  for (let c = 0; c < n; c += 1) {
    let best = c;
    for (let r = c + 1; r < n; r += 1) {
      if (Math.abs(a[r]?.[c] ?? 0) > Math.abs(a[best]?.[c] ?? 0)) {
        best = r;
      }
    }
    const pivotRow = a[best];
    const here = a[c];
    if (!(pivotRow && here) || Math.abs(pivotRow[c] ?? 0) < 1e-12) {
      return null;
    }
    a[best] = here;
    a[c] = pivotRow;
    for (let r = 0; r < n; r += 1) {
      const row = a[r];
      if (r === c || !row) {
        continue;
      }
      const k = (row[c] ?? 0) / (pivotRow[c] ?? 1);
      for (let j = c; j <= n; j += 1) {
        row[j] = (row[j] ?? 0) - k * (pivotRow[j] ?? 0);
      }
    }
  }
  return a.map((row, i) => (row[n] ?? 0) / (row[i] ?? 1));
};

/** Where `h` takes (x, y). */
export const mapThrough = (h: Homography, x: number, y: number): [number, number] => {
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
};

/**
 * The map from the frame seen through `now` to the same frame seen through `ref` (the drawing's lens), or null when
 * no one map will do. `depth` is the set's distance from `ref` (metres along its axis, 0 where nothing was drawn);
 * `figures` are the cast as `ref` sees them.
 */
export const lensWarp = (now: WorldCam, ref: WorldCam, figures: readonly FigureIn3d[], depth: { data: Float32Array; width: number; height: number } | null): Homography | null => {
  const samples: Sample[] = [];
  // each figure as the card it stands on, from the top of its head to its feet, where the frame shows it (a close-up's
  // feet, far below the frame, are not what the picture is)
  for (const f of figures) {
    if (f.place.hidden) {
      continue;
    }
    for (let k = 0; k <= FIGURE_STEPS; k += 1) {
      const t = k / FIGURE_STEPS;
      const x = f.top.x + (f.floor.x - f.top.x) * t;
      const y = f.top.y + (f.floor.y - f.top.y) * t;
      if (x < -MARGIN * W || x > (1 + MARGIN) * W || y < -MARGIN * H || y > (1 + MARGIN) * H) {
        continue;
      }
      samples.push({ x, y, z: f.depthTop + (f.depthFeet - f.depthTop) * t, tol: FIGURE_PX, weight: 6 });
    }
  }
  const [gx, gy] = GRID;
  for (let j = 0; j < gy; j += 1) {
    for (let i = 0; i < gx; i += 1) {
      const x = ((i + 0.5) / gx) * W;
      const y = ((j + 0.5) / gy) * H;
      let z = SKY;
      if (depth) {
        const d = depth.data[Math.min(depth.height - 1, Math.floor((y / H) * depth.height)) * depth.width + Math.min(depth.width - 1, Math.floor((x / W) * depth.width))] ?? 0;
        z = d > 0.01 ? d : SKY;
      }
      samples.push({ x, y, z, tol: SET_PX, weight: 1 });
    }
  }
  // where each sample, seen through `ref` at (x, y), is seen through `now`
  const pairs: { ox: number; oy: number; s: Sample }[] = [];
  for (const s of samples) {
    const p = project(now, unproject(ref, s.x, s.y, s.z));
    if (!p) {
      return null;
    }
    pairs.push({ ox: p.x, oy: p.y, s });
  }
  // weighted least squares for the eight unknowns of the map (h33 = 1), in units about the frame's middle:
  // (ox, oy, 1, 0, 0, 0, -ox x, -oy x) . u = x and (0, 0, 0, ox, oy, 1, -ox y, -oy y) . u = y
  const n = 8;
  const m = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const v = new Array<number>(n).fill(0);
  const add = (row: number[], rhs: number, weight: number) => {
    for (let r = 0; r < n; r += 1) {
      const mr = m[r];
      if (!mr) {
        continue;
      }
      for (let c = 0; c < n; c += 1) {
        mr[c] = (mr[c] ?? 0) + weight * (row[r] ?? 0) * (row[c] ?? 0);
      }
      v[r] = (v[r] ?? 0) + weight * (row[r] ?? 0) * rhs;
    }
  };
  for (const { ox, oy, s } of pairs) {
    const x = (ox - W / 2) / UNIT;
    const y = (oy - H / 2) / UNIT;
    const tx = (s.x - W / 2) / UNIT;
    const ty = (s.y - H / 2) / UNIT;
    add([x, y, 1, 0, 0, 0, -x * tx, -y * tx], tx, s.weight);
    add([0, 0, 0, x, y, 1, -x * ty, -y * ty], ty, s.weight);
  }
  const u = solve(m, v);
  if (!u) {
    return null;
  }
  // back from units about the middle to frame pixels: H = N^-1 U N, N = [[1/k, 0, -cx/k], [0, 1/k, -cy/k], [0, 0, 1]]
  const [u0 = 0, u1 = 0, u2 = 0, u3 = 0, u4 = 0, u5 = 0, u6 = 0, u7 = 0] = u;
  const k = UNIT;
  const cx = W / 2;
  const cy = H / 2;
  // U N
  const un = [u0 / k, u1 / k, u2 - (u0 * cx + u1 * cy) / k, u3 / k, u4 / k, u5 - (u3 * cx + u4 * cy) / k, u6 / k, u7 / k, 1 - (u6 * cx + u7 * cy) / k];
  // N^-1 (U N), N^-1 = [[k, 0, cx], [0, k, cy], [0, 0, 1]]
  const [a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0, a6 = 0, a7 = 0, a8 = 1] = un;
  const raw = [k * a0 + cx * a6, k * a1 + cx * a7, k * a2 + cx * a8, k * a3 + cy * a6, k * a4 + cy * a7, k * a5 + cy * a8, a6, a7, a8];
  const s8 = raw[8] ?? 1;
  const map = raw.map((x) => x / s8) as unknown as Homography;
  let figureErr = 0;
  let setErr = 0;
  for (const { ox, oy, s } of pairs) {
    const [mx, my] = mapThrough(map, ox, oy);
    const err = Math.hypot(mx - s.x, my - s.y);
    if (s.tol === FIGURE_PX) {
      figureErr = Math.max(figureErr, err);
    } else {
      setErr = Math.max(setErr, err);
    }
  }
  warpLast.figure = figureErr;
  warpLast.set = setErr;
  if (figureErr > FIGURE_PX || setErr > SET_PX) {
    return null;
  }
  for (const [x, y] of [
    [0, 0],
    [W, 0],
    [0, H],
    [W, H],
  ] as const) {
    const [mx, my] = mapThrough(map, x, y);
    if (Math.hypot(mx - x, my - y) > EDGE_PX) {
      return null;
    }
  }
  return map;
};

/** Whether a map moves nothing. */
export const stillMap = (h: Homography) => [0, W, 0, W].every((x, i) => {
  const y = i < 2 ? 0 : H;
  const [mx, my] = mapThrough(h, x, y);
  return Math.abs(mx - x) < 1e-4 && Math.abs(my - y) < 1e-4;
});

/** The map in canvas pixels, for a canvas `pixel` times the frame's 1080 wide. */
export const inCanvas = (h: Homography, pixel: number): Homography => [h[0], h[1], h[2] * pixel, h[3], h[4], h[5] * pixel, h[6] / pixel, h[7] / pixel, h[8]];
