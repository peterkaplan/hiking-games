import { toRgb } from "../cel";
import { add, cross, dot, madd, mul, norm, perpendicular, sub, type V3 } from "./math";

/**
 * Building surfaces: rings stitched into sheets, tubes along a path, round
 * buttons. Every vertex carries its piece's paint (the flat fill, the one
 * shadow tone and the ink) and the piece's number, which is what the line
 * pass reads to put an ink line wherever one piece meets another.
 */

export type Paint = { fill: string; shade: string; ink: string; id: number };

/**
 * Piece numbers that are never outlined: a mark (a fold stroke, a shadow laid
 * on the cloth) and a card (a drawn hand printed at its place in depth). Both
 * are painted in their final colours and the line pass leaves them alone.
 */
export const MARK = 250;
export const CARD = 251;

/** A mark in one flat colour: the same tone lit or in shadow, never outlined. */
export const markPaint = (color: string): Paint => ({ fill: color, shade: color, ink: color, id: MARK });

/** Floats per vertex of paint: fill rgb, shade rgb, ink rgb, piece number. */
export const PAINT = 10;

/**
 * A surface: points, their paint and triangles. `bias`, when there is one, is a number per vertex the cel pass adds
 * to N.L (below zero pulls the shadow over the vertex, above pushes it off): painted where cloth tucks under (a
 * collar, an armpit, the inside of an elbow, a hem) and where a plane faces the light square on.
 */
export type Mesh = { pos: number[]; paint: number[]; idx: number[]; bias?: number[] };

export const newMesh = (): Mesh => ({ pos: [], paint: [], idx: [] });

const packed = new Map<string, number[]>();

/** Video only (final.ts): puts a costume's literal colour (a white shirt) in the scene's light, as the look's own colours are. */
let relight: ((p: Paint) => Paint) | null = null;
export const setRelight = (f: ((p: Paint) => Paint) | null) => {
  relight = f;
};

const pack = (given: Paint): number[] => {
  const p = relight ? relight(given) : given;
  const key = `${p.fill}|${p.shade}|${p.ink}|${p.id}`;
  let out = packed.get(key);
  if (!out) {
    const f = toRgb(p.fill);
    const s = toRgb(p.shade);
    const k = toRgb(p.ink);
    out = [f[0] / 255, f[1] / 255, f[2] / 255, s[0] / 255, s[1] / 255, s[2] / 255, k[0] / 255, k[1] / 255, k[2] / 255, p.id];
    packed.set(key, out);
  }
  return out;
};

const vertex = (m: Mesh, p: V3, paint: number[]) => {
  m.pos.push(p[0], p[1], p[2]);
  for (const v of paint) {
    m.paint.push(v);
  }
  return m.pos.length / 3 - 1;
};

/**
 * A sheet through rows of points. Rows run top to bottom (or along a tube),
 * and the points in a row run round the form the way the front turns toward
 * screen-right; stitched that way the faces point outward.
 */
export const sheet = (m: Mesh, rows: V3[][], paint: Paint, closed: boolean, flip = false) => {
  const pk = pack(paint);
  const first = rows[0];
  if (!first) {
    return;
  }
  const n = first.length;
  const base = m.pos.length / 3;
  for (const row of rows) {
    for (const p of row) {
      vertex(m, p, pk);
    }
  }
  const across = closed ? n : n - 1;
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < across; j += 1) {
      const j1 = (j + 1) % n;
      const a = base + i * n + j;
      const b = base + (i + 1) * n + j;
      const c = base + i * n + j1;
      const d = base + (i + 1) * n + j1;
      if (flip) {
        m.idx.push(a, c, b, c, d, b);
      } else {
        m.idx.push(a, b, c, c, b, d);
      }
    }
  }
};

/** A fan closing a ring onto a point, for the end of a tube. */
export const fan = (m: Mesh, ring: V3[], tip: V3, paint: Paint, flip = false) => {
  const pk = pack(paint);
  const base = m.pos.length / 3;
  for (const p of ring) {
    vertex(m, p, pk);
  }
  const t = vertex(m, tip, pk);
  const n = ring.length;
  for (let j = 0; j < n; j += 1) {
    const a = base + j;
    const c = base + ((j + 1) % n);
    if (flip) {
      m.idx.push(a, c, t);
    } else {
      m.idx.push(a, t, c);
    }
  }
};

/** A flat polygon (convex, its points in order), for soles and badges. */
export const polygon = (m: Mesh, pts: V3[], paint: Paint, flip = false) => {
  const pk = pack(paint);
  const base = m.pos.length / 3;
  for (const p of pts) {
    vertex(m, p, pk);
  }
  for (let j = 1; j < pts.length - 1; j += 1) {
    if (flip) {
      m.idx.push(base, base + j + 1, base + j);
    } else {
      m.idx.push(base, base + j, base + j + 1);
    }
  }
};

export type TubeOpts = {
  sides?: number;
  /** close the start with a dome, the end with a dome */
  capStart?: number;
  capEnd?: number;
  /** squash the section: width along the first frame axis over the second */
  aspect?: number;
  /** an axis the section's first frame vector is kept near, so a flattened tube lies the right way */
  up?: V3;
  /**
   * The radius at each point of each ring as a share of the ring's own: `i` is the ring's place on the path and `d`
   * the unit direction out from the path to the point. A fold, a scallop, a notch inside a bent joint.
   */
  shape?: (i: number, d: V3) => number;
  /** the shadow bias painted on each point of each ring (Mesh.bias), by the same arguments; the domes get none */
  bias?: (i: number, d: V3) => number;
};

/**
 * Paint shadow bias on the points from `from` to the end of the mesh: the mesh's bias is first filled out with 0 to
 * its last point, so a piece built without bias keeps 0 and every later piece keeps its place.
 */
export const biasFrom = (m: Mesh, from: number, f: (p: V3, v: number) => number) => {
  const count = m.pos.length / 3;
  const out = m.bias ?? [];
  while (out.length < count) {
    out.push(0);
  }
  m.bias = out;
  for (let v = from; v < count; v += 1) {
    const b = f([m.pos[v * 3] ?? 0, m.pos[v * 3 + 1] ?? 0, m.pos[v * 3 + 2] ?? 0], v);
    if (b !== 0) {
      out[v] = (out[v] ?? 0) + b;
    }
  }
};

/** Parallel-transported frames along a path: no twist where the path bends. */
export const framesAlong = (path: V3[], up?: V3) => {
  const tangents: V3[] = path.map((p, i) => {
    const a = path[Math.max(0, i - 1)] ?? p;
    const b = path[Math.min(path.length - 1, i + 1)] ?? p;
    return norm(sub(b, a));
  });
  const t0 = tangents[0] ?? [0, -1, 0];
  let n: V3 = up ? norm(sub(up, mul(t0, dot(up, t0)))) : perpendicular(t0);
  if (!Number.isFinite(n[0]) || Math.abs(dot(n, t0)) > 0.99) {
    n = perpendicular(t0);
  }
  const normals: V3[] = [];
  for (const [i, t] of tangents.entries()) {
    if (i > 0) {
      const prev = tangents[i - 1] ?? t;
      // carry the normal over the bend: take out what now lies along the tangent
      n = norm(sub(n, mul(t, dot(n, t))));
      if (dot(prev, t) < 0.999 && !Number.isFinite(n[0])) {
        n = perpendicular(t);
      }
    }
    normals.push(n);
  }
  return { tangents, normals };
};

/** Ring points round a centre in the plane across `t`: `n` is where the ring starts. */
export const ringAround = (c: V3, t: V3, n: V3, r: number, sides: number, aspect = 1): V3[] => {
  const b = cross(n, t);
  const out: V3[] = [];
  for (let k = 0; k < sides; k += 1) {
    const a = (k / sides) * Math.PI * 2;
    out.push(madd(madd(c, n, Math.cos(a) * r * aspect), b, Math.sin(a) * r));
  }
  return out;
};

/** A tube through a path with a radius at each point. Returns the rings, so pieces can sit on it. */
export const tubeAlong = (m: Mesh, path: V3[], radii: number[], paint: Paint, o: TubeOpts = {}) => {
  const sides = o.sides ?? 14;
  const aspect = o.aspect ?? 1;
  const { tangents, normals } = framesAlong(path, o.up);
  const round = path.map((c, i) => ringAround(c, tangents[i] ?? [0, -1, 0], normals[i] ?? [1, 0, 0], radii[i] ?? 0.1, sides, aspect));
  const shape = o.shape;
  const outOf = (c: V3, p: V3): V3 => {
    const d = sub(p, c);
    const l = Math.hypot(d[0], d[1], d[2]) || 1;
    return [d[0] / l, d[1] / l, d[2] / l];
  };
  const rings = shape
    ? round.map((ring, i) => {
        const c = path[i] ?? [0, 0, 0];
        return ring.map((p) => madd(c, sub(p, c), shape(i, outOf(c, p))));
      })
    : round;
  const domed = (end: "start" | "end", depth: number) => {
    const i = end === "start" ? 0 : path.length - 1;
    const c = path[i] ?? [0, 0, 0];
    const t = mul(tangents[i] ?? [0, -1, 0], end === "start" ? -1 : 1);
    const n = normals[i] ?? [1, 0, 0];
    const r = radii[i] ?? 0.1;
    const steps = 3;
    const out: V3[][] = [];
    for (let k = 1; k <= steps; k += 1) {
      const a = (k / (steps + 1)) * (Math.PI / 2);
      const centre = madd(c, t, Math.sin(a) * depth);
      // the dome keeps the ring's handedness: build it with the path's own tangent
      out.push(ringAround(centre, tangents[i] ?? [0, -1, 0], n, r * Math.cos(a), sides, aspect));
    }
    return { rings: out, tip: madd(c, t, depth) };
  };
  const all: V3[][] = [];
  let startTip: V3 | null = null;
  let endTip: V3 | null = null;
  if (o.capStart) {
    const d = domed("start", o.capStart);
    all.push(...d.rings.reverse());
    startTip = d.tip;
  }
  all.push(...rings);
  if (o.capEnd) {
    const d = domed("end", o.capEnd);
    all.push(...d.rings);
    endTip = d.tip;
  }
  const first = m.pos.length / 3;
  sheet(m, all, paint, true);
  const bias = o.bias;
  if (bias) {
    // the rings of the path itself, after the start's dome
    const skip = (o.capStart ? 3 : 0) * sides;
    biasFrom(m, first, (_, v) => {
      const k = v - first - skip;
      const i = Math.floor(k / sides);
      if (k < 0 || i >= path.length) {
        return 0;
      }
      const c = path[i] ?? [0, 0, 0];
      const p = rings[i]?.[k % sides] ?? c;
      return bias(i, outOf(c, p));
    });
  }
  if (startTip) {
    fan(m, all[0] ?? [], startTip, paint, true);
  }
  if (endTip) {
    fan(m, all.at(-1) ?? [], endTip, paint);
  }
  return { rings, tangents, normals };
};

/** A closed round body: a button, a knuckle, the ball of a heel. */
export const ellipsoid = (m: Mesh, c: V3, axes: [V3, V3, V3], radii: V3, paint: Paint, steps = 8) => {
  const [ax, ay, az] = axes;
  const rows: V3[][] = [];
  const around = steps * 2;
  for (let i = 1; i < steps; i += 1) {
    const v = (i / steps) * Math.PI;
    const row: V3[] = [];
    for (let j = 0; j < around; j += 1) {
      const u = (j / around) * Math.PI * 2;
      const x = Math.sin(v) * Math.sin(u) * radii[0];
      const y = Math.cos(v) * radii[1];
      const z = Math.sin(v) * Math.cos(u) * radii[2];
      row.push(add(add(madd(c, ax, x), mul(ay, y)), mul(az, z)));
    }
    rows.push(row);
  }
  sheet(m, rows, paint, true);
  const top = madd(c, ay, radii[1]);
  const bottom = madd(c, ay, -radii[1]);
  fan(m, rows[0] ?? [], top, paint, true);
  fan(m, rows.at(-1) ?? [], bottom, paint);
};

/** Smooth vertex normals: each face adds its own, weighted by its area. */
export const normalsOf = (m: Mesh): Float32Array => {
  const out = new Float32Array(m.pos.length);
  const p = m.pos;
  for (let k = 0; k < m.idx.length; k += 3) {
    const a = (m.idx[k] ?? 0) * 3;
    const b = (m.idx[k + 1] ?? 0) * 3;
    const c = (m.idx[k + 2] ?? 0) * 3;
    const e1x = (p[b] ?? 0) - (p[a] ?? 0);
    const e1y = (p[b + 1] ?? 0) - (p[a + 1] ?? 0);
    const e1z = (p[b + 2] ?? 0) - (p[a + 2] ?? 0);
    const e2x = (p[c] ?? 0) - (p[a] ?? 0);
    const e2y = (p[c + 1] ?? 0) - (p[a + 1] ?? 0);
    const e2z = (p[c + 2] ?? 0) - (p[a + 2] ?? 0);
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    for (const v of [a, b, c]) {
      out[v] = (out[v] ?? 0) + nx;
      out[v + 1] = (out[v + 1] ?? 0) + ny;
      out[v + 2] = (out[v + 2] ?? 0) + nz;
    }
  }
  for (let v = 0; v < out.length; v += 3) {
    const l = Math.hypot(out[v] ?? 0, out[v + 1] ?? 0, out[v + 2] ?? 0) || 1;
    out[v] = (out[v] ?? 0) / l;
    out[v + 1] = (out[v + 1] ?? 0) / l;
    out[v + 2] = (out[v + 2] ?? 0) / l;
  }
  return out;
};

/** A path with its corners rounded, sampled evenly enough for a tube to bend round without folding into itself. */
export const roundedPath = (pts: V3[], radius: number, per: number): V3[] => {
  if (pts.length < 3) {
    return pts;
  }
  const out: V3[] = [pts[0] ?? [0, 0, 0]];
  for (let i = 1; i < pts.length - 1; i += 1) {
    const a = pts[i - 1] ?? [0, 0, 0];
    const b = pts[i] ?? [0, 0, 0];
    const c = pts[i + 1] ?? [0, 0, 0];
    const la = Math.hypot(...sub(b, a));
    const lc = Math.hypot(...sub(c, b));
    const r = Math.min(radius, la * 0.45, lc * 0.45);
    const p0 = madd(b, norm(sub(a, b)), r);
    const p2 = madd(b, norm(sub(c, b)), r);
    const prev = out.at(-1) ?? a;
    const run = Math.hypot(...sub(p0, prev));
    const steps = Math.max(1, Math.round(run / per));
    for (let k = 1; k <= steps; k += 1) {
      out.push(madd(prev, sub(p0, prev), k / steps));
    }
    // the corner as finely as the straight runs (a joint's folds live there), never fewer than six steps
    const turn = Math.max(6, Math.round((Math.hypot(...sub(p0, b)) + Math.hypot(...sub(p2, b))) / per));
    for (let k = 1; k <= turn; k += 1) {
      const t = k / turn;
      const u = 1 - t;
      out.push(add(add(mul(p0, u * u), mul(b, 2 * u * t)), mul(p2, t * t)));
    }
  }
  const prev = out.at(-1) ?? [0, 0, 0];
  const end = pts.at(-1) ?? prev;
  const steps = Math.max(1, Math.round(Math.hypot(...sub(end, prev)) / per));
  for (let k = 1; k <= steps; k += 1) {
    out.push(madd(prev, sub(end, prev), k / steps));
  }
  return out;
};

/** Arc length at each point of a path, 0 to 1. */
export const along = (path: V3[]) => {
  const out = [0];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += Math.hypot(...sub(path[i] ?? [0, 0, 0], path[i - 1] ?? [0, 0, 0]));
    out.push(total);
  }
  return out.map((d) => (total > 0 ? d / total : 0));
};
