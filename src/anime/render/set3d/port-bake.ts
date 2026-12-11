import { type Box3, ClampToEdgeWrapping, Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector3 } from "three";

/**
 * THE LAMPS' STEADY LIGHT, BAKED: a set's lamps do not move, so the pool each lays on what is near it is worked out
 * once, when the set is built, into a grid of cells over the part of the set they reach, and the paint reads it back
 * instead of asking every lamp at every pixel. What changes with the lens stays in the paint: a lamp's streak in wet
 * ground, its glint in a polish, and the light of a lamp that shines one way (a headlight's cone, which a grid of
 * cells would blur), and of a lamp too small for the cells (a marker lamp, a machine's face), which reaches few pixels.
 *
 * A cell holds the light that would fall on a surface facing each of the six ways along the axes (+x, -x, +y, -y,
 * +z, -z): the paint weighs the three its normal leans toward by the square of the normal's part along each, which
 * is the light exactly for a wall, a floor or a ceiling, and close for anything between. The six grids are stacked
 * up the texture's height, one above another (a set is lowest that way: a texture is at most 2048 cells any way).
 */

/** A lamp as the bake needs it: where, its colour times its strength, its reach, and its cone (under -1.5: none). */
export type BakeLamp = { at: Vector3; color: Vector3; radius: number; cos: number };

export type LampBake = {
  tex: Data3DTexture;
  /** the grid's corner and size, metres, three.js world */
  min: Vector3;
  size: Vector3;
  /** cells across, up, deep (the texture is six times as high) */
  dims: [number, number, number];
  /** the lamps baked (the rest stay in the paint) */
  baked: Set<BakeLamp>;
  /** how long the bake took, ms */
  ms: number;
};

/** about this many cells in each of the six grids */
const BUDGET = 360_000;
/** the finest cell, metres */
const FINEST = 0.3;
/** a lamp is baked only if it reaches at least this many cells: a smaller one's pool would be lost in them */
const MIN_CELLS = 3.5;

/** The box round some lamps' reach, within the set's own box (and a cell's margin). */
const reachOf = (lamps: BakeLamp[], bounds: Box3, margin: number) => {
  const lo = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  const hi = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);
  for (const l of lamps) {
    lo.min(l.at.clone().subScalar(l.radius));
    hi.max(l.at.clone().addScalar(l.radius));
  }
  lo.max(bounds.min.clone().subScalar(margin));
  hi.min(bounds.max.clone().addScalar(margin));
  return { lo, hi };
};

/** The cell that keeps the grid within its budget over a box. */
const cellFor = (lo: Vector3, hi: Vector3) => {
  const v = Math.max(1e-3, (hi.x - lo.x) * (hi.y - lo.y) * (hi.z - lo.z));
  return Math.max(FINEST, Math.cbrt(v / BUDGET));
};

/**
 * Bake the steady lamps among `lamps` over the set's box: those that shine every way and reach far enough for the
 * cells. Returns null where there is none to bake.
 */
export const bakeLamps = (lamps: BakeLamp[], bounds: Box3): LampBake | null => {
  const t0 = performance.now();
  if (bounds.isEmpty()) {
    return null;
  }
  // which lamps: every one that shines every way and is not tiny; then, with the cell their box gives, those that
  // reach enough cells (twice, the box shrinking as small lamps leave it)
  let pick = lamps.filter((l) => l.cos < -1.5 && l.radius >= 1);
  let cell = 1;
  for (let pass = 0; pass < 2 && pick.length > 0; pass += 1) {
    const { lo, hi } = reachOf(pick, bounds, 0.5);
    if (hi.x <= lo.x || hi.y <= lo.y || hi.z <= lo.z) {
      return null;
    }
    cell = cellFor(lo, hi);
    pick = pick.filter((l) => l.radius >= MIN_CELLS * cell);
  }
  if (pick.length === 0) {
    return null;
  }
  const { lo, hi } = reachOf(pick, bounds, cell);
  const nx = Math.max(2, Math.ceil((hi.x - lo.x) / cell));
  const ny = Math.max(2, Math.ceil((hi.y - lo.y) / cell));
  const nz = Math.max(2, Math.ceil((hi.z - lo.z) / cell));
  const size = new Vector3(nx * cell, ny * cell, nz * cell);
  const per = nx * ny * nz;
  // six grids of red, green and blue
  const acc = new Float32Array(per * 6 * 3);
  const w = [0, 0, 0, 0, 0, 0];
  for (const l of pick) {
    const r = l.radius;
    const r2 = r * r;
    const span = (c: number, o: number, n: number): [number, number] => [Math.max(0, Math.floor((c - r - o) / cell)), Math.min(n - 1, Math.ceil((c + r - o) / cell))];
    const [i0, i1] = span(l.at.x, lo.x, nx);
    const [j0, j1] = span(l.at.y, lo.y, ny);
    const [k0, k1] = span(l.at.z, lo.z, nz);
    for (let k = k0; k <= k1; k += 1) {
      const dz = l.at.z - (lo.z + (k + 0.5) * cell);
      for (let j = j0; j <= j1; j += 1) {
        const dy = l.at.y - (lo.y + (j + 0.5) * cell);
        for (let i = i0; i <= i1; i += 1) {
          const dx = l.at.x - (lo.x + (i + 0.5) * cell);
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= r2) {
            continue;
          }
          // the paint's own pool: strong close under the lamp, a long soft tail out to its reach, wrapped a little
          // round the side turned from it
          const d = Math.sqrt(d2);
          const x2 = d2 / r2;
          const a = ((1 - x2) * (1 - x2)) / (1 + 9 * x2);
          const inv = 1 / Math.max(d, 1e-3);
          const lx = dx * inv;
          const ly = dy * inv;
          const lz = dz * inv;
          w[0] = Math.max(0, (lx + 0.3) / 1.3);
          w[1] = Math.max(0, (-lx + 0.3) / 1.3);
          w[2] = Math.max(0, (ly + 0.3) / 1.3);
          w[3] = Math.max(0, (-ly + 0.3) / 1.3);
          w[4] = Math.max(0, (lz + 0.3) / 1.3);
          w[5] = Math.max(0, (-lz + 0.3) / 1.3);
          for (let s = 0; s < 6; s += 1) {
            const q = (i + nx * (s * ny + j + 6 * ny * k)) * 3;
            const e = a * (w[s] ?? 0);
            acc[q] = (acc[q] ?? 0) + l.color.x * e;
            acc[q + 1] = (acc[q + 1] ?? 0) + l.color.y * e;
            acc[q + 2] = (acc[q + 2] ?? 0) + l.color.z * e;
          }
        }
      }
    }
  }
  // half floats, four to a texel (the fourth unused): a gradient in 8 bits would band
  const data = new Uint16Array(per * 6 * 4);
  for (let t = 0; t < per * 6; t += 1) {
    data[t * 4] = DataUtils.toHalfFloat(acc[t * 3] ?? 0);
    data[t * 4 + 1] = DataUtils.toHalfFloat(acc[t * 3 + 1] ?? 0);
    data[t * 4 + 2] = DataUtils.toHalfFloat(acc[t * 3 + 2] ?? 0);
  }
  const tex = new Data3DTexture(data, nx, ny * 6, nz);
  tex.format = RGBAFormat;
  tex.type = HalfFloatType;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.wrapR = ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return { tex, min: lo, size, dims: [nx, ny, nz], baked: new Set(pick), ms: performance.now() - t0 };
};

/** A grid of nothing, for a set with no lamp baked (the paint reads it as no light). */
export const emptyBake = (): Data3DTexture => {
  const tex = new Data3DTexture(new Uint16Array(4 * 6), 1, 6, 1);
  tex.format = RGBAFormat;
  tex.type = HalfFloatType;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
};
