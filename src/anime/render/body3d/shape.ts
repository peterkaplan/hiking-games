import type { Build } from "../../engine/rig";
import { smoothstep, type V3 } from "./math";

/**
 * The torso as a stack of cross-sections, each a rounded box (a
 * superellipse) with its own depth in front and behind, read off the rig's
 * proportions: the neck, the slope of the shoulders, the chest, the waist,
 * the hips. Clothes are the same sections let out by an ease, so a blazer is
 * cut to the body it is worn on.
 *
 * Heights are the rig's (head radii, down from the head's centre); a section
 * is turned into points in figure space, where y is up.
 */

export type Section = {
  /** rig height, down from the head's centre */
  y: number;
  /** half width */
  rx: number;
  /** depth in front of and behind the centre */
  zf: number;
  zb: number;
  /** squareness: 2 is an ellipse, higher is boxier */
  p: number;
  /** the centre's offset toward the lens */
  cz: number;
  /** how far the bust stands out of the front */
  bust: number;
};

const KEYS = ["rx", "zf", "zb", "p", "cz", "bust"] as const;

const station = (y: number, rx: number, zf: number, zb: number, p: number, cz = 0, bust = 0): Section => ({ y, rx, zf, zb, p, cz, bust });

/**
 * The bare torso, neck to crotch. A man's shoulders carry the deltoid's mass out past the chest, and his chest
 * tapers to the waist, so a jacket over it is a V and not a tube; a belly (looks.ts CastBuild) stands the front out
 * from below the chest to below the waist.
 */
export const bodySections = (b: Build & { belly?: number }, male: boolean): Section[] => {
  const sy = b.shoulderY;
  const sw = b.shoulderW;
  const d = male ? 1.18 : 1;
  const chestY = sy + 1.3;
  const chest = sw * (male ? 0.82 : 0.84);
  const belly = (b.belly ?? 0) / 0.5;
  return [
    station(sy - 0.95, 0.3, 0.28, 0.3, 2, -0.04),
    station(sy - 0.3, male ? 0.42 : 0.36, 0.33, 0.35, 2, -0.05),
    station(sy - 0.06, sw * 0.6, 0.42 * d, 0.42 * d, 2.4, -0.08),
    station(sy + 0.22, sw * (male ? 0.93 : 0.86), 0.52 * d, 0.5 * d, 3.2, -0.06),
    station(sy + 0.7, sw * 0.88, 0.6 * d, 0.54 * d, 3, -0.03),
    station(chestY, chest, 0.66 * d, 0.55 * d, 2.6, 0, male ? 0 : 0.2),
    station((chestY + b.waistY) / 2, (chest + b.waistW) / 2, 0.6 * d + 0.5 * belly, 0.52 * d, 2.4),
    station(b.waistY, b.waistW, 0.52 * d + 0.55 * belly, 0.5 * d, 2.3),
    station((b.waistY + b.hipY) / 2, ((b.waistW + b.hipW) / 2) * 1.03, 0.6 * d + 0.3 * belly, 0.62 * d, 2.3),
    station(b.hipY, b.hipW, 0.68 * d, 0.74 * d, 2.4),
    station(b.hipY + 0.7, b.hipW * 0.94, 0.6 * d, 0.68 * d, 2.4),
  ];
};

/** A section between stations: a smooth curve through every measurement, so the cloth has no kinks in it. */
export const sectionAt = (stations: Section[], y: number): Section => {
  const n = stations.length;
  const first = stations[0] as Section;
  const last = stations[n - 1] as Section;
  if (y <= first.y) {
    return { ...first, y };
  }
  if (y >= last.y) {
    return { ...last, y };
  }
  let i = 0;
  while (i < n - 2 && (stations[i + 1] as Section).y < y) {
    i += 1;
  }
  const a = stations[i] as Section;
  const b = stations[i + 1] as Section;
  const pa = stations[Math.max(0, i - 1)] as Section;
  const pb = stations[Math.min(n - 1, i + 2)] as Section;
  const h = b.y - a.y;
  const t = (y - a.y) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  const out: Section = { ...a, y };
  for (const key of KEYS) {
    // Hermite through the stations, with slopes taken across each neighbour pair
    const ma = ((b[key] - pa[key]) / Math.max(1e-6, b.y - pa.y)) * h;
    const mb = ((pb[key] - a[key]) / Math.max(1e-6, pb.y - a.y)) * h;
    out[key] = (2 * t3 - 3 * t2 + 1) * a[key] + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b[key] + (t3 - t2) * mb;
  }
  return out;
};

/** Let a section out by an ease all round. */
export const eased = (s: Section, off: number): Section => ({ ...s, rx: s.rx + off, zf: s.zf + off, zb: s.zb + off });

const BUST_X = 0.5;
const BUST_W = 0.36;

/**
 * The point at angle `phi` round a section: 0 is the middle of the front, a
 * quarter turn is the right side (+x). In figure space, y up.
 */
export const onSection = (s: Section, phi: number): V3 => {
  const sn = Math.sin(phi);
  const cs = Math.cos(phi);
  const e = 2 / s.p;
  const x = s.rx * Math.sign(sn) * Math.abs(sn) ** e;
  const depth = cs >= 0 ? s.zf : s.zb;
  let z = s.cz + depth * Math.sign(cs) * Math.abs(cs) ** e;
  if (s.bust > 0 && cs > 0) {
    const k = (Math.abs(x) - BUST_X) / BUST_W;
    z += s.bust * Math.exp(-k * k) * smoothstep(0, 0.5, cs);
  }
  return [x, -s.y, z];
};

/** The front angle at which a section reaches across to `x` (signed). */
export const phiAt = (s: Section, x: number): number => {
  const k = Math.min(1, Math.abs(x) / Math.max(1e-6, s.rx));
  return Math.sign(x) * Math.asin(k ** (s.p / 2));
};

/** Rows of points over a stretch of a surface: one row per height, its angles running front to right. */
export const patchRows = (sectionOf: (y: number) => Section, ys: number[], phis: (y: number) => number[]): V3[][] =>
  ys.map((y) => {
    const s = sectionOf(y);
    return phis(y).map((phi) => onSection(s, phi));
  });

/** Evenly spaced values from `a` to `b`, both ends included. */
export const spread = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** Heights from `a` to `b` at about `step` apart. */
export const heights = (a: number, b: number, step: number) => spread(a, b, Math.max(1, Math.round(Math.abs(b - a) / step)));
