import { clamp, hash, lerp, TAU } from "../engine/util";
import type { ExprSpec } from "../engine/vocab";
import { lum, mixColor } from "./cel";
import { drawMouth, EYE_LINE, FACE_SCALE, type NeckSpot } from "./head";
import type { CharState, Look } from "./looks";
import { brush, flat, type P, smooth, spline, trace } from "./pen";

type Ctx2D = CanvasRenderingContext2D;
type V3 = [number, number, number];

/**
 * The head that turns: a head built in the round and drawn in the house
 * manga line from whatever side the lens is on. Front, three-quarter,
 * profile, the back of the head, and the head tipped up or down are all the
 * same head: a skull and jaw of stacked sections with the brow, nose, lips
 * and chin raised on its face, hair as a shell over the skull with locks laid
 * on it, ears on its sides. What faces the lens is filled; the edge of what
 * is filled is inked; the features are drawn on the turned surface, in the
 * flat shapes a manga artist uses for them, changing their drawing (not only
 * their width) as they go round to the side.
 *
 * Units are head.ts's face units: the origin on the eye line in the middle
 * of the face (seen from the front), x to screen right, y down, z toward the
 * lens. `yaw` turns the face toward screen right (pi/2 is a profile facing
 * right, pi the back of the head); `pitch` tips the chin down (+) or up (-).
 */
export type HeadView = { yaw: number; pitch: number };

/** What the head wears and does beyond its look: the hat on or off, the mouth's recorded shape. */
export type TurnOpts = { hat: boolean };

// ---------------------------------------------------------------- the switch

let turning = false;

/** The page renderer turns heads on; the video keeps the drawn three-quarter head it was cut with. */
export const turnHeads = (on: boolean) => {
  turning = on;
};
export const turningHeads = () => turning;

// ---------------------------------------------------------------- small maths

const ss = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const G = (t: number) => Math.exp(-t * t);
const sgn = (v: number) => (v < 0 ? -1 : 1);
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale3 = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const norm3 = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mixP = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// ---------------------------------------------------------------- builds

/** A section of the head at height y: [y, half width, front z, back z]. */
type Station = readonly [number, number, number, number];

type Build = {
  st: Station[];
  top: number;
  chin: number;
  /** squareness of the front of the face: 2 is round */
  sq: number;
  nose: { top: number; tip: number; base: number; h: number; w: number };
  mouth: number;
  lips: number;
  chinBump: number;
  eye: { x: number; y: number; a: number; h: number };
  brow: number;
  browW: number;
  ear: { top: number; h: number; z: number };
  neck: { half: number; y: number; z: number };
  hollow: number;
  male: boolean;
  old: boolean;
  /** one person's face over the build (Look.face): iris size, resting brow angle, mouth width, the lid's slant, lines */
  irisK: number;
  browTilt: number;
  mouthW: number;
  slant: number;
  lines: number;
};

const OWN = { irisK: 1, browTilt: 0, mouthW: 1, slant: 0, lines: 0 };

/** The dome of the skull is an ellipse in every direction; below its widest point the face is traced as stations. */
const withDome = (d: { top: number; eq: number; rx: number; zf: number; zb: number; zc: number }, lower: Station[]): Station[] => {
  const out: Station[] = [];
  for (let i = 0; i <= 12; i += 1) {
    const a = 0.03 + (i / 12) * (Math.PI / 2 - 0.03);
    const y = d.eq + (d.top - d.eq) * Math.cos(a);
    const k = Math.sin(a);
    out.push([y, d.rx * k, d.zc + (d.zf - d.zc) * k, d.zc + (d.zb - d.zc) * k]);
  }
  return [...out, ...lower];
};

const WOMAN: Build = {
  st: withDome({ top: -1.5, eq: -0.45, rx: 0.95, zf: 0.8, zb: -1.15, zc: -0.2 }, [
    [-0.2, 0.935, 0.84, -1.1],
    [0.05, 0.9, 0.855, -1.02],
    [0.25, 0.865, 0.85, -0.88],
    [0.4, 0.83, 0.845, -0.66],
    [0.52, 0.78, 0.835, -0.3],
    [0.66, 0.69, 0.82, -0.15],
    [0.8, 0.56, 0.795, -0.02],
    [0.92, 0.41, 0.755, 0.14],
    [1.01, 0.25, 0.7, 0.31],
    [1.07, 0.1, 0.62, 0.44],
    [1.09, 0.02, 0.55, 0.5],
  ]),
  top: -1.5,
  chin: 1.09,
  sq: 2.25,
  nose: { top: -0.1, tip: 0.4, base: 0.49, h: 0.19, w: 0.075 },
  mouth: 0.69,
  lips: 1,
  chinBump: 0.03,
  eye: { x: 0.41, y: 0.03, a: 0.245, h: 0.25 },
  brow: -0.36,
  browW: 1,
  ear: { top: -0.06, h: 0.42, z: -0.12 },
  neck: { half: 0.37, y: 0.75, z: -0.28 },
  hollow: 0,
  male: false,
  old: false,
  ...OWN,
};

const MAN: Build = {
  st: withDome({ top: -1.55, eq: -0.45, rx: 1.0, zf: 0.84, zb: -1.2, zc: -0.2 }, [
    [-0.2, 0.985, 0.88, -1.15],
    [0.05, 0.96, 0.895, -1.06],
    [0.28, 0.93, 0.89, -0.92],
    [0.45, 0.9, 0.88, -0.7],
    [0.58, 0.86, 0.87, -0.32],
    [0.74, 0.8, 0.85, -0.18],
    [0.9, 0.71, 0.82, -0.05],
    [1.04, 0.57, 0.78, 0.1],
    [1.15, 0.4, 0.72, 0.28],
    [1.23, 0.22, 0.66, 0.46],
    [1.27, 0.07, 0.6, 0.54],
    [1.285, 0.02, 0.56, 0.56],
  ]),
  top: -1.55,
  chin: 1.285,
  sq: 2.5,
  nose: { top: -0.08, tip: 0.5, base: 0.61, h: 0.21, w: 0.09 },
  mouth: 0.84,
  lips: 0.8,
  chinBump: 0.045,
  eye: { x: 0.42, y: 0.04, a: 0.225, h: 0.155 },
  brow: -0.22,
  browW: 1.5,
  ear: { top: -0.04, h: 0.5, z: -0.14 },
  neck: { half: 0.46, y: 0.85, z: -0.28 },
  hollow: 0,
  male: true,
  old: false,
  ...OWN,
};

const OLD: Build = {
  ...MAN,
  nose: { top: -0.08, tip: 0.53, base: 0.65, h: 0.24, w: 0.1 },
  eye: { x: 0.42, y: 0.05, a: 0.2, h: 0.12 },
  hollow: 0.05,
  old: true,
  neck: { half: 0.42, y: 0.85, z: -0.3 },
};

/** A grown woman's face: a little longer below the eyes, the eyes a little narrower, the nose a little more. */
const WOMAN_GROWN: Build = {
  ...WOMAN,
  st: WOMAN.st.map(([y, rx, zf, zb]): Station => [y > 0.3 ? 0.3 + (y - 0.3) * 1.06 : y, y > 0.3 ? rx * 0.97 : rx, zf, zb]),
  chin: 0.3 + (WOMAN.chin - 0.3) * 1.06,
  nose: { top: -0.1, tip: 0.42, base: 0.51, h: 0.18, w: 0.078 },
  mouth: 0.73,
  eye: { x: 0.41, y: 0.04, a: 0.228, h: 0.19 },
};

/** A grown man's: narrower eyes under a heavier brow, a bigger nose. */
const MAN_GROWN: Build = {
  ...MAN,
  nose: { top: -0.08, tip: 0.52, base: 0.63, h: 0.23, w: 0.095 },
  eye: { x: 0.42, y: 0.04, a: 0.215, h: 0.13 },
};

const houseBuildOf = (look: Look): Build => {
  if (!look.male) {
    return look.age >= 0.45 ? WOMAN_GROWN : WOMAN;
  }
  if (look.extras.includes("aged") && look.age >= 1) {
    return OLD;
  }
  return look.age >= 0.6 ? MAN_GROWN : MAN;
};

/** Where the cheekbones are: the face below them is what a jaw and a chin reshape. */
const CHEEK_Y = 0.3;

/** The house build reshaped by one person's face (Look.face): the jaw widened, the chin lengthened, the eyes, nose and mouth resized. */
const faced = (h: Build, f: NonNullable<Look["face"]>): Build => {
  const jaw = f.jaw ?? 1;
  const chin = f.chin ?? 1;
  const below = (y: number) => (y > CHEEK_Y ? CHEEK_Y + (y - CHEEK_Y) * chin : y);
  const nose = f.nose ?? 1;
  const n = h.nose;
  return {
    ...h,
    // the jaw widens or narrows more toward the chin, so a square jaw is square at its corners, not at the cheeks
    st: h.st.map(([y, rx, zf, zb]): Station => [below(y), y > CHEEK_Y ? rx * (1 + (jaw - 1) * ss(CHEEK_Y, 1, y) * 1.25) : rx, zf, zb]),
    chin: below(h.chin),
    mouth: below(h.mouth),
    nose: { ...n, tip: n.top + (n.tip - n.top) * nose, base: n.top + (n.base - n.top) * nose, h: n.h * (0.6 + 0.4 * nose), w: n.w * (0.8 + 0.2 * nose) },
    eye: { ...h.eye, a: h.eye.a * (f.eyeW ?? 1), h: h.eye.h * (f.eyeH ?? 1) },
    brow: h.brow - (f.browUp ?? 0) - (1 - (f.eyeH ?? 1)) * 0.05,
    browW: h.browW * (f.brow ?? 1),
    irisK: f.iris ?? 1,
    browTilt: f.browTilt ?? 0,
    mouthW: f.mouth ?? 1,
    slant: f.slant ?? 0,
    lines: f.lines ?? 0,
  };
};

const facedBuilds = new WeakMap<Look, Build>();

const buildOf = (look: Look): Build => {
  const house = houseBuildOf(look);
  if (!look.face) {
    return house;
  }
  const hit = facedBuilds.get(look);
  if (hit) {
    return hit;
  }
  const b = faced(house, look.face);
  facedBuilds.set(look, b);
  return b;
};

/** Smooth through the stations (a cubic through each pair, with the slope the neighbours give it). */
const sectionAt = (st: Station[], y: number): [number, number, number] => {
  const first = st[0] as Station;
  const last = st.at(-1) as Station;
  if (y <= first[0]) {
    return [first[1], first[2], first[3]];
  }
  if (y >= last[0]) {
    return [last[1], last[2], last[3]];
  }
  let i = 0;
  while (i < st.length - 2 && (st[i + 1] as Station)[0] < y) {
    i += 1;
  }
  const a = st[i] as Station;
  const b = st[i + 1] as Station;
  const pa = st[Math.max(0, i - 1)] as Station;
  const nb = st[Math.min(st.length - 1, i + 2)] as Station;
  const h = b[0] - a[0];
  const t = (y - a[0]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  const out: [number, number, number] = [0, 0, 0];
  for (let k = 1; k <= 3; k += 1) {
    const m0 = ((b[k] - pa[k]) / Math.max(1e-6, b[0] - pa[0])) * h;
    const m1 = ((nb[k] - a[k]) / Math.max(1e-6, nb[0] - a[0])) * h;
    out[k - 1] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1;
  }
  return out;
};

/** A point round a section, at angle u from the front: a rounder back, a squarer front. */
const ring = (rx: number, zf: number, zb: number, u: number, sq: number): [number, number, number] => {
  const zc = zb + (zf - zb) * 0.45;
  const s = Math.sin(u);
  const c = Math.cos(u);
  const e = 2 / (c > 0 ? sq : 2);
  const x = rx * sgn(s) * Math.abs(s) ** e;
  const z = zc + (c > 0 ? zf - zc : zc - zb) * sgn(c) * Math.abs(c) ** e;
  return [x, z, zc];
};

// ---------------------------------------------------------------- the face's relief

type Mods = { jaw: number; swollen: number };

const noseH = (b: Build, y: number) => {
  const n = b.nose;
  if (y < n.top - 0.08 || y > n.base) {
    return 0;
  }
  if (y < n.top) {
    return 0.012 * ss(n.top - 0.08, n.top, y);
  }
  if (y <= n.tip) {
    const t = (y - n.top) / (n.tip - n.top);
    return 0.012 + (n.h - 0.012) * t ** 1.3;
  }
  const t = (y - n.tip) / (n.base - n.tip);
  return n.h * Math.max(0, 1 - t * t) ** 0.9;
};

const relief = (b: Build, x: number, y: number) => {
  const n = b.nose;
  const ax = Math.abs(x);
  const tn = clamp((y - n.top) / (n.tip - n.top));
  let r = noseH(b, y) * G(x / (n.w * (0.75 + 0.55 * tn)));
  // the wings of the nose either side of the tip
  r += 0.035 * G((ax - n.w * 1.1) / 0.06) * G((y - n.base + 0.04) / 0.05) * (b.male ? 1.2 : 0.8);
  // brow ridge and the sockets under it
  r += (b.male ? 0.06 : 0.04) * G((y - b.brow - 0.08) / 0.09) * (1 - ss(0.5, 0.8, ax));
  r -= 0.06 * G((ax - b.eye.x) / 0.2) * G((y - b.eye.y - 0.02) / 0.15);
  // cheekbones, and the hollows under them in an old face
  r += 0.03 * G((ax - 0.55) / 0.2) * G((y - 0.3) / 0.15);
  r -= b.hollow * G((ax - 0.52) / 0.16) * G((y - b.mouth + 0.15) / 0.18);
  // the dip at the bridge of the nose, between the brows and the eyes
  r -= (b.male ? 0.035 : 0.025) * G(x / 0.16) * G((y - n.top + 0.04) / 0.07);
  // lips: the philtrum sloping down and out from under the nose to the upper lip, then the lower lip,
  // the dip under it and the point of the chin, each a smooth swell so the profile reads as one line
  const m = b.mouth;
  r += b.lips * 0.03 * G(x / 0.13) * ss(n.base - 0.02, m - 0.07, y) * (1 - ss(m - 0.07, m + 0.0, y));
  r += b.lips * 0.036 * G(x / 0.17) * G((y - m + 0.045) / 0.055);
  r += b.lips * 0.03 * G(x / 0.14) * G((y - m - 0.06) / 0.055);
  r -= 0.018 * G(x / 0.16) * G((y - m - 0.17) / 0.06);
  r += b.chinBump * G(x / 0.24) * G((y - b.chin + 0.14) / 0.1);
  return r;
};

/** The skin at angle u round the head and height y, before the head is turned. */
const skinAt = (b: Build, m: Mods, u: number, y: number): V3 => {
  const [rx, zf, zb] = sectionAt(b.st, y);
  const [x0, z0] = ring(rx, zf, zb, u, b.sq);
  let x = x0;
  let yy = y;
  let z = z0 + ss(0.1, 0.55, Math.cos(u)) * relief(b, x0, y);
  if (m.swollen > 0 && x0 < 0) {
    const sw = m.swollen * G((x0 + 0.6) / 0.32) * G((y - 0.45) / 0.24);
    x -= 0.2 * sw;
    z += 0.08 * sw;
  }
  if (m.jaw > 0 && y > b.mouth - 0.04) {
    // the jaw drops about its hinge under the ear
    const a = m.jaw * ss(b.mouth - 0.03, b.mouth + 0.07, y) * ss(-0.5, 0.2, z);
    const hy = b.ear.top + 0.2;
    const hz = b.ear.z;
    const dy = yy - hy;
    const dz = z - hz;
    yy = hy + dy * Math.cos(a) + dz * Math.sin(a);
    z = hz - dy * Math.sin(a) + dz * Math.cos(a);
  }
  return [x, yy, z];
};

/** The angle round the head of a point x across the face (at the front). */
const uAt = (b: Build, x: number, y: number) => {
  const [rx] = sectionAt(b.st, y);
  const k = clamp(Math.abs(x) / rx, 0, 0.999);
  return sgn(x) * Math.asin(k ** (b.sq / 2));
};

// ---------------------------------------------------------------- the lens

type Lens = { cy: number; sy: number; cp: number; sp: number; pv: V3; yaw: number };

const lensOf = (v: HeadView, b: Build): Lens => ({
  cy: Math.cos(v.yaw),
  sy: Math.sin(v.yaw),
  cp: Math.cos(v.pitch),
  sp: Math.sin(v.pitch),
  pv: [0, b.neck.y, b.neck.z],
  yaw: v.yaw,
});

/** Turn a direction: tipped about the head's own left-right axis, then turned about the upright. */
const rot = (L: Lens, d: V3): V3 => {
  const y1 = d[1] * L.cp + d[2] * L.sp;
  const z1 = -d[1] * L.sp + d[2] * L.cp;
  return [d[0] * L.cy + z1 * L.sy, y1, -d[0] * L.sy + z1 * L.cy];
};

/** Where a point of the head is drawn, and how near the lens it is. */
const see = (L: Lens, p: V3): V3 => add(rot(L, sub3(p, L.pv)), L.pv);
const at2 = (L: Lens, p: V3): P => {
  const q = see(L, p);
  return [q[0], q[1]];
};

// ---------------------------------------------------------------- filling a turned surface

/** A surface as a grid of points, (cols + 1) by (rows + 1), row after row. */
type Grid = { pts: V3[]; cols: number; rows: number };

type QuadSink = (quad: [P, P, P, P], front: boolean, mid: V3, local: V3, c: number, r: number, facing: number) => void;

const gridOf = (cols: number, rows: number, at: (c: number, r: number) => V3): Grid => {
  const pts: V3[] = [];
  for (let r = 0; r <= rows; r += 1) {
    for (let c = 0; c <= cols; c += 1) {
      pts.push(at(c, r));
    }
  }
  return { pts, cols, rows };
};

/** Every cell of a grid, turned and drawn: `front` when its outer side faces the lens. */
const eachQuad = (L: Lens, g: Grid, sink: QuadSink) => {
  const seen = g.pts.map((p) => see(L, p));
  const w = g.cols + 1;
  for (let r = 0; r < g.rows; r += 1) {
    for (let c = 0; c < g.cols; c += 1) {
      const i = [r * w + c, r * w + c + 1, (r + 1) * w + c + 1, (r + 1) * w + c];
      const q = i.map((k) => seen[k] as V3);
      const [a, b, cc, d] = q as [V3, V3, V3, V3];
      const area = a[0] * b[1] - b[0] * a[1] + (b[0] * cc[1] - cc[0] * b[1]) + (cc[0] * d[1] - d[0] * cc[1]) + (d[0] * a[1] - a[0] * d[1]);
      const mid: V3 = scale3(add(add(a, b), add(cc, d)), 0.25);
      const l = i.map((k) => g.pts[k] as V3);
      const local: V3 = scale3(add(add(l[0] as V3, l[1] as V3), add(l[2] as V3, l[3] as V3)), 0.25);
      // how squarely the cell faces the lens: its drawn area over its true area
      const d1 = sub3(l[2] as V3, l[0] as V3);
      const d2 = sub3(l[3] as V3, l[1] as V3);
      const true2 = Math.hypot(d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]);
      const facing = true2 > 1e-9 ? area / true2 : 0;
      sink([[a[0], a[1]], [b[0], b[1]], [cc[0], cc[1]], [d[0], d[1]]], area > 0, mid, local, c, r, facing);
    }
  }
};

const quadTo = (path: Path2D, q: [P, P, P, P]) => {
  path.moveTo(q[0][0], q[0][1]);
  path.lineTo(q[1][0], q[1][1]);
  path.lineTo(q[2][0], q[2][1]);
  path.lineTo(q[3][0], q[3][1]);
  path.closePath();
};

/** A filled shape whose edge is inked: the ink is the shape grown by a line, the fill laid over it. */
const inked = (ctx: Ctx2D, fill: Path2D, edge: Path2D, color: string, line: string, w: number) => {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = line;
  ctx.lineWidth = w * 2;
  ctx.stroke(edge);
  ctx.fillStyle = line;
  ctx.fill(edge);
  ctx.fillStyle = color;
  ctx.fill(fill);
  ctx.restore();
};

const LINE_W = 0.024;

// ---------------------------------------------------------------- hair

/** A lock laid on the hair: from (u0, y0) near the crown to a point at (u1, y1), `w` wide; `lift` stands it off the head. */
type Lock = { u0: number; y0: number; u1: number; y1: number; w: number; lift?: number };

/** A tail tied at height `y` on the back of the head; `drift` is how far it lies over to one side as it hangs (so square on it shows by the neck). */
type Tail = { y: number; len: number; w: number; drift?: number; braid?: boolean };

type Cut = {
  thick: number;
  /** the hair's lower edge, round from the front: [|u|, y, teeth] */
  edge: [number, number, number][];
  teeth: number;
  /** below this height the hair hangs straight instead of following the skull */
  hang?: number;
  fringe: Lock[];
  sides: Lock[];
  tail?: Tail;
  bun?: boolean;
  /** strands drawn toward the tie, for hair pulled back */
  pulled?: boolean;
};

/** Locks fanned across the forehead from a parting. */
const fan = (o: { n: number; from: number; to: number; tip: (k: number) => number; w: number; sweep?: number; part?: number; root?: number; lift?: number }): Lock[] => {
  const out: Lock[] = [];
  for (let i = 0; i < o.n; i += 1) {
    const k = o.n === 1 ? 0.5 : i / (o.n - 1);
    const u1 = o.from + (o.to - o.from) * k;
    out.push({
      u0: (o.part ?? 0) + u1 * 0.35 - (o.sweep ?? 0) * 0.6,
      y0: o.root ?? -1.36,
      u1: u1 + (o.sweep ?? 0) * (0.4 + 0.6 * k),
      y1: o.tip(k),
      w: o.w,
      lift: o.lift ?? 0.02,
    });
  }
  return out;
};

const sideLocks = (y1: number, w: number, u = 1.28): Lock[] => [
  { u0: -u + 0.1, y0: -0.95, u1: -u - 0.06, y1, w, lift: 0.02 },
  { u0: u - 0.1, y0: -0.95, u1: u + 0.06, y1: y1 - 0.04, w, lift: 0.02 },
];

const SHORT_EDGE: [number, number, number][] = [
  [0, -0.8, 0],
  [0.9, -0.76, 0],
  [1.12, -0.55, 0.1],
  [1.28, -0.3, 0.12],
  [1.4, 0.0, 0.08],
  [1.48, 0.08, 0],
  [1.56, -0.05, 0],
  [1.66, -0.14, 0],
  [1.95, -0.05, 0.04],
  [2.25, 0.3, 0.07],
  [Math.PI, 0.48, 0.08],
];

const PULLED_EDGE: [number, number, number][] = [
  [0, -0.82, 0],
  [0.9, -0.78, 0],
  [1.15, -0.5, 0],
  [1.32, -0.1, 0],
  [1.44, 0.08, 0],
  [1.55, -0.06, 0],
  [1.75, -0.04, 0],
  [2.1, 0.18, 0],
  [2.6, 0.38, 0],
  [Math.PI, 0.44, 0],
];

const hangEdge = (side: number, back: number): [number, number, number][] => [
  [0, -0.8, 0],
  [0.86, -0.76, 0],
  [0.98, side * 0.4 - 0.2, 0.06],
  [1.12, side, 0.12],
  [1.6, side + (back - side) * 0.3, 0.12],
  [2.3, side + (back - side) * 0.8, 0.12],
  [Math.PI, back, 0.12],
];

const FRINGES: Record<Look["bangs"], Lock[]> = {
  hime: fan({ n: 7, from: -0.92, to: 0.92, tip: () => -0.3, w: 0.36 }),
  swept: fan({ n: 6, from: -0.95, to: 0.8, tip: (k) => -0.46 + k * 0.24, w: 0.4, sweep: 0.22 }),
  parted: [
    ...fan({ n: 3, from: -1.05, to: -0.3, tip: (k) => -0.2 - k * 0.2, w: 0.4, sweep: -0.12, part: -0.1 }),
    ...fan({ n: 3, from: 0.3, to: 1.05, tip: (k) => -0.4 + k * 0.2, w: 0.4, sweep: 0.12, part: 0.1 }),
  ],
  messy: fan({ n: 7, from: -0.95, to: 0.95, tip: (k) => -0.42 + hash(`mf${Math.round(k * 9)}`) * 0.2, w: 0.38, sweep: 0.1 }),
  fluffy: fan({ n: 7, from: -0.92, to: 0.92, tip: (k) => -0.36 + Math.sin(k * 9) * 0.05, w: 0.42, lift: 0.06 }),
  wispy: fan({ n: 8, from: -0.95, to: 0.95, tip: (k) => -0.44 + (k % 0.3) * 0.2, w: 0.28 }),
};

/** Named cuts for the cast who have one; everyone else is cut from their look's fringe and back. */
const CUTS: Record<string, Cut> = {
  // short, black, under a work cap: the fringe pushed up off the brow
  crop: {
    thick: 0.07,
    edge: [[0, -0.9, 0.05], [0.75, -0.84, 0.05], [1.05, -0.64, 0.04], [1.3, -0.2, 0], [1.42, 0.24, 0], [1.52, 0.22, 0], [1.6, -0.1, 0], [1.95, -0.04, 0.02], [2.3, 0.26, 0.04], [Math.PI, 0.38, 0.05]],
    teeth: 26,
    fringe: fan({ n: 5, from: -0.75, to: 0.75, tip: (k) => -0.72 - Math.abs(k - 0.5) * 0.1, w: 0.36, sweep: 0.08, root: -1.3 }),
    sides: [],
  },
  // a neat side parting, the forehead clear
  neat: {
    thick: 0.09,
    edge: SHORT_EDGE.map(([u, y, t]): [number, number, number] => [u, u < 1 ? -0.86 : y, t * 0.4]),
    teeth: 20,
    fringe: fan({ n: 6, from: -0.7, to: 1.0, tip: (k) => -0.62 + k * 0.14, w: 0.42, sweep: 0.3, part: -0.5, root: -1.34 }),
    sides: [],
  },
  // tied back for work in a tail from the back of the crown, the fringe swept off the forehead to one temple
  // (loose strands by the face were tried: side on and from behind they broke into dashes across the temple)
  pony: {
    thick: 0.07,
    // combed back: the hairline stands higher on the forehead and the temples than the hair left loose, in an arch
    edge: [[0, -0.93, 0], [0.5, -0.91, 0], [0.85, -0.83, 0], [1.12, -0.62, 0], [1.3, -0.22, 0], [1.42, 0.04, 0], ...PULLED_EDGE.slice(5)],
    teeth: 0,
    // a grown woman's working fringe: it rises off the forehead and lies back to the temple, so side on the
    // brow, the eye and the line of the forehead are clear
    fringe: fan({ n: 4, from: -0.7, to: 0.5, tip: (k) => -0.95 + k * 0.07, w: 0.4, sweep: 0.42, part: -0.45, root: -1.36 }),
    sides: [],
    tail: { y: -0.6, len: 2.0, w: 0.21, drift: 0.62 },
    pulled: true,
  },
  // no hair at all (a goblin, an ogre): the hairline is the crown itself
  bald: {
    thick: 0.004,
    edge: [[0, -1.3, 0], [1.5, -1.3, 0], [Math.PI, -1.3, 0]],
    teeth: 0,
    fringe: [],
    sides: [],
  },
  // thin grey hair round the sides of a bald crown, under a flat cap
  thin: {
    thick: 0.05,
    edge: [[0, -1.05, 0], [1.0, -0.75, 0.03], [1.3, -0.1, 0.04], [1.42, 0.12, 0.02], [1.53, 0.05, 0], [1.6, -0.14, 0], [1.95, -0.02, 0.03], [2.3, 0.22, 0.04], [Math.PI, 0.32, 0.04]],
    teeth: 34,
    fringe: [],
    sides: [],
  },
  // drawn back off the face from a middle parting into one long braid from the nape, lying over a shoulder: a grown
  // woman's hair, so never the loose hair of the girl she was (Elowen's mother)
  braid: {
    thick: 0.08,
    edge: [[0, -0.9, 0], [0.5, -0.88, 0], [0.85, -0.8, 0], [1.12, -0.58, 0], [1.3, -0.2, 0], [1.42, 0.04, 0], ...PULLED_EDGE.slice(5)],
    teeth: 0,
    fringe: [
      ...fan({ n: 2, from: -0.85, to: -0.3, tip: (k) => -0.58 - k * 0.14, w: 0.42, sweep: -0.22, part: -0.04, root: -1.38 }),
      ...fan({ n: 2, from: 0.3, to: 0.85, tip: (k) => -0.72 + k * 0.14, w: 0.42, sweep: 0.22, part: 0.04, root: -1.38 }),
    ],
    sides: [],
    tail: { y: 0.12, len: 3.6, w: 0.2, drift: 0.85, braid: true },
    pulled: true,
  },
  // long, parted in the middle, falling past the shoulders
  flowing: {
    thick: 0.12,
    edge: hangEdge(1.5, 3.8),
    teeth: 16,
    hang: -0.4,
    fringe: [
      ...fan({ n: 3, from: -1.0, to: -0.25, tip: (k) => -0.05 - k * 0.3, w: 0.42, sweep: -0.15, part: -0.05, lift: 0.04 }),
      ...fan({ n: 3, from: 0.25, to: 1.0, tip: (k) => -0.35 + k * 0.3, w: 0.42, sweep: 0.15, part: 0.05, lift: 0.04 }),
    ],
    sides: sideLocks(2.4, 0.34, 1.08),
  },
};

const cutOf = (look: Look): Cut => {
  const named = look.cut ? CUTS[look.cut] : undefined;
  if (named) {
    return named;
  }
  const fringe = FRINGES[look.bangs];
  const sides = look.sides === "none" ? [] : sideLocks(look.back === "long" ? 1.7 : 0.9, 0.24);
  switch (look.back) {
    case "long":
      return { thick: 0.11, edge: hangEdge(1.4, 3.4), teeth: 16, hang: -0.4, fringe, sides };
    case "bob":
      return { thick: 0.12, edge: hangEdge(0.86, 0.8), teeth: 22, hang: -0.4, fringe, sides };
    case "bun":
      return { thick: 0.09, edge: PULLED_EDGE, teeth: 0, fringe, sides, bun: true, pulled: true };
    case "nape":
      return { thick: 0.11, edge: SHORT_EDGE.map(([u, y, t]): [number, number, number] => [u, u > 2 ? y + 0.3 : y, t]), teeth: 22, fringe, sides };
    default:
      return { thick: 0.1, edge: SHORT_EDGE, teeth: 22, fringe, sides };
  }
};

/** The hair's lower edge at angle u, toothed into points where it ends freely. */
const edgeAt = (cut: Cut, u: number) => {
  const au = Math.min(Math.PI, Math.abs(u));
  const e = cut.edge;
  let y = (e[0] as [number, number, number])[1];
  let teeth = 0;
  for (let i = 1; i < e.length; i += 1) {
    const a = e[i - 1] as [number, number, number];
    const b = e[i] as [number, number, number];
    if (au <= b[0]) {
      const t = ss(0, 1, (au - a[0]) / Math.max(1e-6, b[0] - a[0]));
      y = a[1] + (b[1] - a[1]) * t;
      teeth = a[2] + (b[2] - a[2]) * t;
      break;
    }
  }
  if (cut.teeth > 0 && teeth > 0) {
    const f = (((u / TAU) * cut.teeth) % 1 + 1) % 1;
    y += teeth * (1 - Math.abs(2 * f - 1)) ** 1.6;
  }
  return y;
};

/** A point of the hair: the skull grown by `off`, hanging straight below `hang`, and swept back below the chin. */
const hairAt = (b: Build, u: number, y: number, off: number, hang?: number): V3 => {
  const hy = hang !== undefined && y > hang ? hang : y;
  const [rx, zf, zb] = sectionAt(b.st, hy);
  const [x, z, zc] = ring(rx + off, zf + off, zb - off, u, 2.15);
  if (hang === undefined || y <= hang) {
    return [x, y, z];
  }
  const fall = y - hang;
  const flare = 1 + 0.05 * fall;
  const below = Math.max(0, y - 0.9);
  // long hair falls behind the shoulders
  return [x * flare + sgn(x) * below * 0.12, y, zc + (z - zc) * flare - below * 0.32];
};

// ---------------------------------------------------------------- hats

type Hat = { color: string; shade: string; band: [number, number]; peak: number; droop: number; flat: boolean };

const HATS: Record<string, Hat> = {
  workcap: { color: "#6f7d92", shade: "#2e3644", band: [-0.62, -0.34], peak: 0.66, droop: 0.2, flat: false },
  flatcap: { color: "#a39886", shade: "#4a4236", band: [-0.62, -0.42], peak: 0.3, droop: 0.3, flat: true },
  // a guard's iron kettle helmet: down to the brow all round, a short stiff brim
  helmet: { color: "#7c8698", shade: "#323a4c", band: [-0.5, -0.4], peak: 0.28, droop: 0.02, flat: false },
  // a servant's soft cloth cap, pulled down flat over the hair
  servcap: { color: "#d9cdb4", shade: "#7a6c52", band: [-0.66, -0.5], peak: 0, droop: 0.3, flat: true },
};

const hatOf = (look: Look): Hat | undefined => {
  for (const name of ["workcap", "flatcap", "helmet", "servcap"]) {
    if (look.extras.includes(name)) {
      return HATS[name];
    }
  }
  return undefined;
};

const bandAt = (h: Hat, u: number) => h.band[0] + (h.band[1] - h.band[0]) * (1 - Math.cos(u)) * 0.5;

const capAt = (b: Build, h: Hat, cut: Cut, u: number, y: number): V3 => {
  const front = ss(-0.2, 0.9, Math.cos(u));
  const off = cut.thick + 0.04 + (h.flat ? 0.02 : 0.05 * front * ss(-0.5, -1.2, y));
  const p = hairAt(b, u, y, off);
  // a cap sits down on the head: its crown is lower than the hair would be
  p[1] += 0.05 * ss(-0.8, -1.5, y);
  if (h.flat) {
    // the crown pressed flat and pulled forward over the peak
    const k = ss(-0.9, -1.5, y);
    p[1] += k * 0.22;
    p[2] += 0.28 * ss(0.1, 1, Math.cos(u)) * ss(-0.45, -1.1, y);
  }
  return p;
};

// ---------------------------------------------------------------- views from the vocabulary

/** How the head is turned, from the body's view of it and the flags. */
export const headViewFor = (o: { flags: readonly string[]; bodyYaw?: number; turn: number; back: boolean; lookBack: boolean; pitch: number; tilt: number }): HeadView => {
  const f = o.flags;
  let yaw = o.bodyYaw ?? 0.24 + Math.min(1, Math.abs(o.turn)) * 0.62;
  if (f.includes("front")) {
    yaw = 0;
  } else if (f.includes("profile")) {
    yaw = Math.PI / 2;
  } else if (f.includes("three-quarter")) {
    yaw = Math.max(0.8, Math.min(yaw, 1.0));
  }
  if (o.lookBack) {
    // the body has its back to the lens and the face is turned back over the shoulder to it
    yaw = -1.05;
  } else if (o.back) {
    yaw = Math.PI - Math.min(0.5, yaw * 0.45);
  }
  let pitch = o.pitch + o.tilt * 1.5;
  if (f.includes("chin-up")) {
    pitch -= 0.42;
  }
  if (f.includes("chin-down")) {
    pitch += 0.45;
  }
  return { yaw, pitch: clamp(pitch, -0.7, 0.8) };
};

/** Where the neck goes under a turned head (face units), for the modelled body's neck. */
export const turnNeckOf = (look: Look, view: HeadView): NeckSpot => {
  const b = buildOf(look);
  const L = lensOf(view, b);
  const top = see(L, [0, b.neck.y, b.neck.z]);
  const [, zf] = sectionAt(b.st, b.chin - 0.04);
  const chin = see(L, [0, b.chin - 0.04, zf]);
  // a neck is deeper from throat to nape than it is wide: side on it is drawn a third wider
  const half = b.neck.half * (1 + 0.32 * Math.abs(Math.sin(view.yaw)));
  return { cx: top[0], half, chinX: clamp(chin[0], top[0] - half * 0.9, top[0] + half * 0.9), chinY: Math.max(chin[1], top[1] + 0.15) };
};

// ---------------------------------------------------------------- the head, turned

type Turned = {
  b: Build;
  L: Lens;
  cut: Cut;
  hat?: Hat;
  look: Look;
  skin: Path2D;
  skinEdge: Path2D;
  facing: number;
};

/** How far the head is side on, for what is only drawn in profile: 0 at three-quarter, 1 square to the side. */
const sideOnOf = (yaw: number) => ss(0.8, 0.985, Math.abs(Math.sin(yaw)) * (Math.cos(yaw) > -0.05 ? 1 : 0));

/**
 * The mouth as a profile has to show it. Side on a mouth is only its outline, so each expression needs its
 * own: a dropped jaw for shock, the teeth clenched and bared for anger, a down-turned, half-open mouth for crying.
 */
type ProfileMouth = "line" | "smile" | "frown" | "open" | "gape" | "bared" | "sob" | "laugh";

const profileMouthOf = (spec: ExprSpec, flap: number): ProfileMouth => {
  if (spec.mouth === "grit" || (spec.mouth === "open" && spec.brow >= 0.6)) {
    return "bared";
  }
  if (spec.tears && spec.mouth !== "laugh" && spec.mouth !== "smile") {
    return "sob";
  }
  if (spec.mouth === "o" || (spec.mouth === "open" && spec.browUp >= 0.35)) {
    return "gape";
  }
  if (spec.mouth === "laugh") {
    return "laugh";
  }
  if (spec.mouth === "open" || spec.mouth === "wavy" || flap > 0.45) {
    return "open";
  }
  if (spec.mouth === "frown") {
    return "frown";
  }
  return spec.mouth === "smile" || spec.mouth === "smirk" ? "smile" : "line";
};

const flapOf = (state: CharState) => (state.mouth ? state.mouth.open : state.talking ? Math.abs(Math.sin(state.time * 13)) : 0);

const modsOf = (spec: ExprSpec, state: CharState, yaw: number): Mods => {
  const talk = state.mouth ? state.mouth.open : 0;
  const open: Record<string, number> = { open: 0.1, o: 0.12, laugh: 0.14, wavy: 0.03, grit: 0.02 };
  let jaw = (open[spec.mouth] ?? 0) * (spec.open >= 1.1 ? 1.3 : 1);
  // side on the jaw is the expression: it hangs for shock, closes on the teeth in anger, parts a little in tears
  const s = sideOnOf(yaw);
  const side: Partial<Record<ProfileMouth, number>> = { gape: 0.22, bared: 0.035, sob: 0.055 };
  const want = side[profileMouthOf(spec, 0)];
  if (want !== undefined) {
    jaw = lerp(jaw, want, s);
  }
  return { jaw: Math.max(jaw, talk * 0.1), swollen: spec.swollen ?? 0 };
};

/** Skin: the cells of the head that face the lens, and the subset whose edge is inked (not where the neck goes in). */
const skinPaths = (b: Build, m: Mods, L: Lens, fine: number) => {
  const cols = Math.round(84 * fine);
  const rows = Math.round(70 * fine);
  const g = gridOf(cols, rows, (c, r) => {
    const s = -1 + (2 * c) / cols;
    const u = Math.PI * s * (0.4 + 0.6 * s * s);
    const y = b.top + (b.chin - b.top) * (r / rows);
    return skinAt(b, m, u, y);
  });
  const skin = new Path2D();
  const edge = new Path2D();
  eachQuad(L, g, (q, front, _mid, local) => {
    // behind the jaw and under the skull is neck, which the neck draws
    // seen from behind, the jaw under the ears is left to the neck, which stands behind it
    if (!front || (L.cy < -0.2 && local[1] > 0.32)) {
      return;
    }
    quadTo(skin, q);
    // under the skull, where the neck goes in, the edge is not a line
    if (!(local[1] > 0.2 && local[1] < 0.62 && local[2] < -0.38)) {
      quadTo(edge, q);
    }
  });
  return { skin, edge };
};

const turnedOf = (look: Look, view: HeadView, state: CharState, opts: TurnOpts, fine: number): Turned => {
  const b = buildOf(look);
  const L = lensOf(view, b);
  const m = modsOf(state.spec, state, view.yaw);
  const { skin, edge } = skinPaths(b, m, L, fine);
  const hat = opts.hat ? hatOf(look) : undefined;
  return { b, L, cut: cutOf(look), ...(hat ? { hat } : {}), look, skin, skinEdge: edge, facing: Math.cos(view.yaw) };
};

/** How finely to cut the surfaces: more cells for a head drawn big. */
const fineness = (ctx: Ctx2D) => {
  const t = ctx.getTransform();
  const px = Math.hypot(t.a, t.b);
  return clamp(px / 160, 0.55, 1.5);
};

// ---------------------------------------------------------------- hair, built and drawn

type HairLayers = { back: Path2D; under: Path2D; over: Path2D; overEdge: Path2D; underEdge: Path2D; backEdge: Path2D };

const lockGrid = (b: Build, cut: Cut, k: Lock, sway: number, hang?: number): Grid => {
  const rows = 12;
  return gridOf(2, rows, (c, r) => {
    const t = r / rows;
    const e = t * t * (3 - 2 * t);
    const u = k.u0 + (k.u1 - k.u0) * (0.3 * t + 0.7 * e) + sway * t * t * 0.12;
    const y = k.y0 + (k.y1 - k.y0) * t;
    const off = cut.thick * (1 - t * 0.55) + (k.lift ?? 0) * Math.sin(Math.PI * t) + 0.018;
    const half = k.w * 0.5 * Math.min(1, 0.45 + t * 2.4) * (1 - t) ** 0.75;
    const [rx] = sectionAt(b.st, hang !== undefined ? Math.min(y, hang) : y);
    const du = half / Math.max(0.3, rx + off);
    return hairAt(b, u + (c - 1) * du, y, off + (c === 1 ? 0.03 * (1 - t) : 0), hang);
  });
};

const shellGrid = (b: Build, cut: Cut, fine: number): Grid => {
  const cols = Math.round(96 * fine);
  const rows = Math.round((cut.hang !== undefined ? 46 : 30) * fine);
  return gridOf(cols, rows, (c, r) => {
    const u = -Math.PI + (TAU * c) / cols;
    const bottom = edgeAt(cut, u);
    const t = r / rows;
    const y = b.top - 0.02 + (bottom - b.top + 0.02) * t;
    // the hair lands on the skin at its edge
    const off = cut.thick * (1 - 0.45 * ss(-0.9, 0.2, y) * (cut.hang === undefined ? 1 : 0)) * (1 - ss(0.82, 1, t) * (Math.abs(u) < 1.5 && bottom < 0.4 ? 0.85 : 0.4)) + 0.012;
    return hairAt(b, u, y, off, cut.hang);
  });
};

const hairLayers = (T: Turned, sway: number, fine: number): HairLayers => {
  const { b, L, cut } = T;
  const out: HairLayers = { back: new Path2D(), under: new Path2D(), over: new Path2D(), overEdge: new Path2D(), underEdge: new Path2D(), backEdge: new Path2D() };
  const neckZ = see(L, [0, b.neck.y, b.neck.z])[2];
  const sy = Math.sin(L.yaw);
  const sink: QuadSink = (q, front, mid, local, _c, _r, facing) => {
    const low = local[1] > 0.95;
    // hair seen nearly edge on, below the crown, is the far side of the head seen past the face: it goes behind the face
    // (only on the side the face is turned toward: on the near side a fold of hair over the ear would open a hole)
    const far = Math.abs(sy) < 0.2 || (mid[0] - L.pv[0]) * sy > 0;
    if (front && !(far && facing < 0.12 && local[1] > -1.0)) {
      if (low && mid[2] < neckZ) {
        quadTo(out.back, q);
        quadTo(out.backEdge, q);
      } else {
        quadTo(out.over, q);
        quadTo(out.overEdge, q);
      }
    } else if (mid[2] < neckZ + 0.15 || low) {
      quadTo(out.back, q);
      quadTo(out.backEdge, q);
    } else {
      quadTo(out.under, q);
      quadTo(out.underEdge, q);
    }
  };
  // under a hat only what shows below its band is hair
  eachQuad(L, shellGrid(b, cut, fine), (q, front, mid, local, c, r, facing) => {
    if (T.hat) {
      const u = Math.atan2(local[0], local[2] + 0.2);
      if (local[1] < bandAt(T.hat, u) - 0.06) {
        return;
      }
    }
    sink(q, front, mid, local, c, r, facing);
  });
  if (!T.hat) {
    for (const k of cut.fringe) {
      eachQuad(L, lockGrid(b, cut, k, sway, k.y1 > 0 ? -0.4 : undefined), sink);
    }
  }
  for (const k of cut.sides) {
    eachQuad(L, lockGrid(b, cut, k, sway, -0.4), sink);
  }
  return out;
};

/** Light on dark hair: a band of white ticks round the crown, and fine strands down the locks. */
const hairLight = (ctx: Ctx2D, T: Turned, sway: number) => {
  const { b, L, cut, look } = T;
  const dark = lum(look.hair) < 0.2;
  const strand = dark ? look.hairLight : mixColor(look.hairLine, look.hairShade, 0.35);
  if (dark && !T.hat) {
    // the shine sits on the crown; on hair combed back it is higher, so it does not read as the edge of a fringe
    const yb = cut.pulled ? -1.2 : -1.0;
    for (let i = 0; i < 64; i += 1) {
      const u = -Math.PI + (i + 0.5) * (TAU / 64);
      const len = 0.1 + hash(`hl${i}`) * 0.16;
      const p0 = hairAt(b, u, yb - len * 0.4, cut.thick + 0.012);
      const p1 = hairAt(b, u, yb + len * 0.6, cut.thick + 0.012);
      const n = rot(L, norm3([Math.sin(u), 0, Math.cos(u)]));
      if (n[2] < 0.15) {
        continue;
      }
      const w = 0.022 + hash(`hw${i}`) * 0.018;
      brush(ctx, [at2(L, p0), at2(L, mixP3(p0, p1, 0.5)), at2(L, p1)], { w: [0, w, 0], color: look.hairLight });
    }
  }
  // a strand down the middle of each lock
  if (!T.hat) {
    for (const [i, k] of cut.fringe.entries()) {
      const pts: P[] = [];
      let shown = 0;
      for (let s = 0; s <= 8; s += 1) {
        const t = 0.22 + (s / 8) * 0.6;
        const e = t * t * (3 - 2 * t);
        const u = k.u0 + (k.u1 - k.u0) * (0.3 * t + 0.7 * e) + sway * t * t * 0.12 + (hash(`fs${i}`) - 0.5) * 0.06;
        const y = k.y0 + (k.y1 - k.y0) * t;
        const p = hairAt(b, u, y, cut.thick * (1 - t * 0.55) + 0.05, k.y1 > 0 ? -0.4 : undefined);
        pts.push(at2(L, p));
        shown += rot(L, norm3([Math.sin(u), -0.3, Math.cos(u)]))[2] > 0.1 ? 1 : 0;
      }
      if (shown > 6) {
        brush(ctx, pts, { w: [0, 0.012, 0.01, 0], color: strand, alpha: dark ? 0.9 : 0.7 });
      }
    }
  }
  // hair pulled back shows its comb lines running to the tie
  if (cut.pulled) {
    const tie = cut.tail ? cut.tail.y : -0.7;
    for (let i = 0; i < 14; i += 1) {
      const u0 = -1.3 + (i / 13) * 2.6 + (hash(`pl${i}`) - 0.5) * 0.1;
      const pts: P[] = [];
      let shown = 0;
      for (let s = 0; s <= 10; s += 1) {
        const t = s / 10;
        const u = u0 + (sgn(u0) * Math.PI - u0) * t * t * 0.9;
        const y = lerp(edgeAt(cut, u0) - 0.12, tie, t * t) - Math.sin(t * Math.PI) * 0.5;
        const p = hairAt(b, u, y, cut.thick + 0.015);
        pts.push(at2(L, p));
        shown += rot(L, norm3([Math.sin(u), 0, Math.cos(u)]))[2] > 0.12 ? 1 : 0;
      }
      if (shown > 5 && !T.hat) {
        brush(ctx, pts.slice(1, 9), { w: [0, 0.01, 0.01, 0], color: strand, alpha: 0.75 });
      }
    }
  }
};

const mixP3 = (a: V3, b: V3, k: number): V3 => add(a, scale3(sub3(b, a), k));

/** A tail of hair from its tie, hanging down the back. */
const tailPath = (T: Turned, sway: number): { left: P[]; right: P[]; mid: P[]; tie: P; z: number } | null => {
  const tail = T.cut.tail;
  if (!tail) {
    return null;
  }
  const { b, L, cut } = T;
  const tie = hairAt(b, Math.PI, tail.y, cut.thick + 0.06);
  const drift = tail.drift ?? 0;
  // tied high, it springs out from the head before it falls; it hangs clear of the nape and comes in to the back
  const spring = tail.y < 0 ? 0.32 : 0.2;
  const pts: V3[] = [];
  for (let i = 0; i <= 12; i += 1) {
    const t = i / 12;
    const x = tie[0] + sway * t * t * 0.35 + drift * ss(0.05, 0.75, t);
    const z = tie[2] - spring * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) + (tail.y < 0 ? 0.4 : 0.12) * t * t;
    pts.push([x, tie[1] + t * tail.len, z]);
  }
  const seen = pts.map((p) => at2(L, p));
  const left: P[] = [];
  const right: P[] = [];
  for (const [i, p] of seen.entries()) {
    const a = seen[Math.max(0, i - 1)] as P;
    const c = seen[Math.min(seen.length - 1, i + 1)] as P;
    const dx = c[0] - a[0];
    const dy = c[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const t = i / 12;
    const w = tail.w * (0.55 + 0.7 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.6)) * (1 - t) ** 0.55;
    left.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]);
    right.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]);
  }
  return { left, right, mid: seen, tie: at2(L, tie), z: see(L, tie)[2] };
};

const drawTail = (ctx: Ctx2D, T: Turned, sway: number) => {
  const t = tailPath(T, sway);
  if (!t) {
    return;
  }
  const { look } = T;
  const shape = [...smooth(t.left, 6), ...smooth(t.right, 6).reverse()];
  ctx.beginPath();
  trace(ctx, shape);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = LINE_W * 2;
  ctx.strokeStyle = look.hairLine;
  ctx.stroke();
  ctx.fillStyle = look.hair;
  ctx.fill();
  const dark = lum(look.hair) < 0.2;
  const strand = dark ? look.hairLight : look.hairLine;
  if (T.cut.tail?.braid) {
    // a plait: each crossing a V down the braid, edge to middle and back
    ctx.lineWidth = LINE_W * 0.9;
    ctx.strokeStyle = look.hairLine;
    for (let i = 1; i < 11; i += 1) {
      const l = t.left[i] as P;
      const r = t.right[i] as P;
      const c = mixP(t.mid[i] as P, t.mid[i + 1] as P, 0.85);
      const lc = mixP(l, c, 0.5);
      const rc = mixP(r, c, 0.5);
      ctx.beginPath();
      ctx.moveTo(l[0], l[1]);
      ctx.quadraticCurveTo(lc[0], lc[1] + 0.02, c[0], c[1]);
      ctx.quadraticCurveTo(rc[0], rc[1] + 0.02, r[0], r[1]);
      ctx.stroke();
    }
  } else {
    for (const k of [-0.4, 0.15, 0.5]) {
      const line = t.mid.slice(2, 10).map((p, i): P => mixP(p, (k < 0 ? t.left : t.right)[i + 2] as P, Math.abs(k)));
      brush(ctx, smooth(line, 4), { w: [0, 0.011, 0.009, 0], color: strand, alpha: 0.8 });
    }
  }
  // the tie
  ctx.beginPath();
  ctx.ellipse(t.tie[0], t.tie[1], 0.09, 0.075, 0, 0, TAU);
  ctx.fillStyle = look.trim;
  ctx.fill();
  ctx.lineWidth = LINE_W;
  ctx.strokeStyle = look.hairLine;
  ctx.stroke();
};

const bunAt = (T: Turned): { c: P; r: number; z: number } | null => {
  if (!T.cut.bun) {
    return null;
  }
  const { b, L, cut } = T;
  const c = hairAt(b, Math.PI, -0.78, cut.thick + 0.28);
  const q = see(L, c);
  return { c: [q[0], q[1]], r: 0.36, z: q[2] };
};

const drawBun = (ctx: Ctx2D, T: Turned) => {
  const bun = bunAt(T);
  if (!bun) {
    return;
  }
  const { look } = T;
  ctx.beginPath();
  ctx.arc(bun.c[0], bun.c[1], bun.r, 0, TAU);
  ctx.lineWidth = LINE_W * 2;
  ctx.strokeStyle = look.hairLine;
  ctx.stroke();
  ctx.fillStyle = look.hair;
  ctx.fill();
  const strand = lum(look.hair) < 0.2 ? look.hairLight : look.hairLine;
  for (let i = 0; i < 3; i += 1) {
    const a0 = i * 2.1 + 0.4;
    const pts: P[] = [];
    for (let s = 0; s <= 8; s += 1) {
      const a = a0 + (s / 8) * 2.2;
      const r = bun.r * (0.82 - s * 0.06);
      pts.push([bun.c[0] + Math.cos(a) * r, bun.c[1] + Math.sin(a) * r]);
    }
    brush(ctx, pts, { w: [0, 0.012, 0.01, 0], color: strand, alpha: 0.8 });
  }
};

// ---------------------------------------------------------------- ears

const EAR: P[] = [[0, 0], [0.09, -0.035], [0.18, 0], [0.22, 0.1], [0.2, 0.24], [0.13, 0.34], [0.05, 0.42], [-0.01, 0.37]];
const EAR_IN: P[] = [[0.06, 0.07], [0.14, 0.09], [0.16, 0.2], [0.1, 0.3]];

const earPoint = (b: Build, side: number, [a, d]: P): V3 => {
  const k = b.ear.h / 0.42;
  const y = b.ear.top + d * k;
  const [rx] = sectionAt(b.st, y);
  return [side * (rx - 0.03 + a * k * 0.5), y, b.ear.z + 0.05 - a * k];
};

/** How squarely an ear faces the lens: below about a quarter it is mostly behind the head. */
const earFacing = (L: Lens, side: number) => rot(L, norm3([side, 0, 0.45]))[2];

/** An elf's ear (the `elf-ears` extra): the same root, drawn out to a long point up and back past the hair. */
const ELF_EAR: P[] = [[0, 0], [0.16, -0.12], [0.62, -0.62], [0.3, 0.02], [0.22, 0.22], [0.13, 0.34], [0.05, 0.42], [-0.01, 0.37]];

/** A goblin's ear (`goblin-ears`): the same root drawn far out sideways to a point, a ragged leaf of an ear. */
const GOBLIN_EAR: P[] = [[0, 0], [0.34, -0.2], [1.3, -0.5], [0.72, 0.0], [0.46, 0.3], [0.24, 0.46], [0.07, 0.5], [-0.01, 0.4]];

const earShapeOf = (look: Look): P[] | null => (look.extras.includes("goblin-ears") ? GOBLIN_EAR : look.extras.includes("elf-ears") ? ELF_EAR : null);

const drawEar = (ctx: Ctx2D, T: Turned, side: number) => {
  const { b, L, look } = T;
  const shape = earShapeOf(look) ?? EAR;
  const outline = smooth(shape.map((p) => at2(L, earPoint(b, side, p))), 6);
  flat(ctx, outline, look.skin);
  brush(ctx, outline.slice(2), { w: [0.008, LINE_W, LINE_W, LINE_W, 0.01], color: look.skinLine });
  if (earFacing(L, side) > 0.3) {
    brush(ctx, smooth(EAR_IN.map((p) => at2(L, earPoint(b, side, p))), 5), { w: [0, 0.014, 0.012, 0], color: look.skinLine, alpha: 0.85 });
  }
};

// ---------------------------------------------------------------- eyes

/** A frame drawn on the surface: where a feature sits, which way is across it (toward the nose) and which way is down. */
type Frame = { o: P; x: P; y: P; fore: number; facing: number };

const frameAt = (T: Turned, m: Mods, x: number, y: number, inward: number): Frame => {
  const { b, L } = T;
  const u = uAt(b, x, y);
  const p = skinAt(b, m, u, y);
  const pu = sub3(skinAt(b, m, u + 0.02, y), skinAt(b, m, u - 0.02, y));
  const pv = sub3(skinAt(b, m, u, y + 0.02), skinAt(b, m, u, y - 0.02));
  const tu = rot(L, norm3(pu));
  const tv = rot(L, norm3(pv));
  const n = norm3([pv[1] * pu[2] - pv[2] * pu[1], pv[2] * pu[0] - pv[0] * pu[2], pv[0] * pu[1] - pv[1] * pu[0]]);
  const facing = rot(L, n)[2];
  const fore = Math.hypot(tu[0], tu[1]);
  const xd: P = [(tu[0] / (fore || 1)) * inward, (tu[1] / (fore || 1)) * inward];
  let yd: P = [-xd[1], xd[0]];
  if (yd[1] < 0) {
    yd = [-yd[0], -yd[1]];
  }
  // looking up or down squashes the feature
  const vk = Math.hypot(tv[0], tv[1]);
  return { o: at2(L, p), x: xd, y: [yd[0] * vk, yd[1] * vk], fore, facing: -facing };
};

const toFrame = (ctx: Ctx2D, f: Frame, sx: number, sy: number) => {
  ctx.transform(f.x[0] * sx, f.x[1] * sx, f.y[0] * sy, f.y[1] * sy, f.o[0], f.o[1]);
};

type EyeDesign = { upper: P[]; lower: P[]; iris: number; irisW: number };

// eye designs in the eye's own units: x from -1 (outer corner) to 1 (inner, toward the nose), y down
const EYE_FRONT: EyeDesign = {
  upper: [[0.95, 0.05], [0.7, -0.55], [0.2, -0.92], [-0.4, -0.88], [-0.85, -0.5], [-1.0, -0.1]],
  lower: [[-0.98, 0.2], [-0.6, 0.72], [0.0, 0.88], [0.6, 0.66], [0.95, 0.12]],
  iris: 0,
  irisW: 0.52,
};
const EYE_SIDE: EyeDesign = {
  upper: [[1.0, -0.3], [0.75, -0.75], [0.25, -0.9], [-0.3, -0.78], [-0.75, -0.45], [-0.95, -0.05]],
  lower: [[-0.92, 0.15], [-0.5, 0.6], [0.1, 0.78], [0.75, 0.62], [1.0, 0.1]],
  iris: 0.5,
  irisW: 0.36,
};
const EYE_MAN: EyeDesign = {
  upper: [[0.95, 0.15], [0.6, -0.62], [0.0, -0.92], [-0.6, -0.85], [-0.95, -0.4], [-1.05, 0.0]],
  lower: [[-1.0, 0.25], [-0.6, 0.75], [0.0, 0.85], [0.6, 0.7], [0.95, 0.2]],
  iris: 0,
  irisW: 0.44,
};
const EYE_MAN_SIDE: EyeDesign = {
  upper: [[1.0, -0.2], [0.7, -0.75], [0.15, -0.9], [-0.4, -0.75], [-0.8, -0.4], [-0.98, 0.0]],
  lower: [[-0.95, 0.2], [-0.5, 0.65], [0.1, 0.8], [0.75, 0.65], [1.0, 0.15]],
  iris: 0.5,
  irisW: 0.32,
};

const mixDesign = (a: EyeDesign, b: EyeDesign, s: number): EyeDesign => ({
  upper: a.upper.map((p, i) => mixP(p, b.upper[i] as P, s)),
  lower: a.lower.map((p, i) => mixP(p, b.lower[i] as P, s)),
  iris: lerp(a.iris, b.iris, s),
  irisW: lerp(a.irisW, b.irisW, s),
});

const drawClosedEye = (ctx: Ctx2D, look: Look, kind: "calm" | "happy" | "squint", male: boolean) => {
  const line = look.skinLine;
  if (kind === "happy") {
    // heavy enough to read as a shut, laughing eye at page width, with a crease of cheek pushed up under it
    brush(ctx, spline([[0.95, 0.4], [0.4, -0.28], [-0.35, -0.32], [-0.95, 0.25]], false, 8), { w: [0.03, 0.26, 0.28, 0.03], color: line });
    brush(ctx, spline([[0.55, 0.95], [0.0, 0.78], [-0.55, 0.9]], false, 6), { w: [0, 0.07, 0], color: line, alpha: 0.7 });
    return;
  }
  if (kind === "squint") {
    brush(ctx, [[-0.95, -0.7], [0.7, 0.02]], { w: [0.06, 0.18], color: line });
    brush(ctx, [[0.7, 0.02], [-0.95, 0.62]], { w: [0.18, 0.06], color: line });
    return;
  }
  const lid = spline([[0.95, 0.2], [0.4, 0.5], [-0.3, 0.52], [-0.88, 0.28], [-1.08, 0.02]], false, 8);
  brush(ctx, lid, { w: [0.02, 0.12, 0.16, 0.16, 0.08], color: line });
  if (!male) {
    brush(ctx, [[-0.6, 0.48], [-0.72, 0.78]], { w: [0.07, 0], color: line });
    brush(ctx, [[-0.9, 0.3], [-1.1, 0.55]], { w: [0.07, 0], color: line });
  }
};

/** One eye, in the house manga line: lash line, iris, glints, lids; drawn on its frame on the turned face. */
const drawEye = (ctx: Ctx2D, T: Turned, f: Frame, spec: ExprSpec, s: number, shift: number, blink: boolean, tired: boolean) => {
  const { b, look } = T;
  const male = b.male;
  const kind = spec.happyEyes ? "happy" : spec.squint ? "squint" : "calm";
  ctx.save();
  // the near eye keeps most of its width as it turns; the far one narrows
  const across = b.eye.a * Math.max(0.5, Math.min(1, 0.35 + 0.75 * f.fore ** 0.85));
  toFrame(ctx, f, across, b.eye.h);
  if (blink || spec.open < 0.12 || spec.happyEyes || spec.squint) {
    drawClosedEye(ctx, look, kind, male);
    ctx.restore();
    return;
  }
  const d = male ? mixDesign(EYE_MAN, EYE_MAN_SIDE, s) : mixDesign(EYE_FRONT, EYE_SIDE, s);
  const o = spec.open;
  const shut = male ? 0.3 : 0.34;
  // side on, a glare brings the lid down at the inner corner, and a start opens the eye further
  const glare = Math.max(0, spec.brow - 0.5) * s;
  // the person's own lid: one that droops at the outer corner (x toward -1) or lifts there
  const slant = b.slant * (o > 1.1 ? 0.3 : 1);
  const upper = d.upper.map(([x, y]): P => [
    x,
    (o <= 1 ? lerp(shut, y, o) : y * (1 + (o - 1) * (0.55 + 0.6 * s))) + glare * 0.5 * ss(-0.5, 1, x) + slant * ss(0.3, -1, x),
  ]);
  const lower = d.lower.map(([x, y]): P => [x, o <= 1 ? y : y * (1 + (o - 1) * 0.25)]);
  const up = spline(upper, false, 8);
  const lo = spline(lower, false, 8);
  const opening = [...up, ...lo];
  // the white of the eye
  flat(ctx, opening, "#ffffff");
  // the iris, cut by the lids
  ctx.save();
  ctx.beginPath();
  trace(ctx, opening);
  ctx.closePath();
  ctx.clip();
  const ix = d.iris + shift * (1 - s);
  const iy = 0.1;
  const grown = male ? b.eye.h < 0.14 : b.eye.h < 0.24;
  const rw = d.irisW * spec.iris * b.irisK * (grown ? 0.9 : 1);
  const rh = (male ? 0.95 : 0.9) * spec.iris * b.irisK * (grown ? 0.94 : 1);
  // a pinprick iris (terror) keeps no glint: the glint would swallow it
  const pin = spec.iris < 0.45;
  if (!spec.blank) {
    ctx.beginPath();
    ctx.ellipse(ix, iy, rw, rh, 0, 0, TAU);
    ctx.fillStyle = look.eye;
    ctx.fill();
    // the lid's shadow over the top of the iris, and the pupil
    ctx.save();
    ctx.clip();
    ctx.fillStyle = look.eyeDark;
    ctx.beginPath();
    ctx.ellipse(ix, iy - rh * 0.55, rw * 1.3, rh * 0.62, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ix, iy + 0.08, rw * 0.42, rh * 0.42, 0, 0, TAU);
    ctx.fill();
    // light coming up from below in the iris
    ctx.fillStyle = look.eyeLight;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(ix, iy + rh * 0.72, rw * 0.7, rh * 0.22, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = look.eyeDark;
    ctx.beginPath();
    ctx.ellipse(ix, iy, rw, rh, 0, 0, TAU);
    ctx.stroke();
    // glints: one big, one small, always on the same side of the face
    const side = -sgn(f.x[0]);
    ctx.fillStyle = "#ffffff";
    if (!pin) {
      ctx.beginPath();
      ctx.ellipse(ix + side * rw * 0.38, iy - rh * 0.32, rw * 0.36, rh * 0.24, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ix - side * rw * 0.42, iy + rh * 0.45, rw * 0.14, rh * 0.09, 0, 0, TAU);
      ctx.fill();
    }
    if (spec.sparkle) {
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const r = i % 2 === 0 ? 0.3 : 0.07;
        const a = (i / 8) * TAU;
        ctx.lineTo(ix - side * rw * 0.1 + Math.cos(a) * r * rw, iy + 0.1 + Math.sin(a) * r * rh);
      }
      ctx.fill();
    }
  }
  if (spec.shade) {
    ctx.fillStyle = mixColor(look.skinShade, look.skinLine, 0.35);
    ctx.globalAlpha = 0.6 * spec.shade;
    ctx.fillRect(-2, -2, 4, 1.4 + spec.shade * 0.6);
  }
  ctx.restore();
  // the lash line: heavy, with a wing at the outer corner
  const ink = look.skinLine;
  brush(ctx, up, { w: male ? [0.03, 0.09, 0.12, 0.14, 0.12] : [0.03, 0.12, 0.17, 0.2, 0.22, 0.14], color: ink });
  if (!male) {
    const outer = upper.at(-1) as P;
    brush(ctx, [outer, [outer[0] - 0.12, outer[1] - 0.12], [outer[0] - 0.22, outer[1] - 0.28]], { w: [0.12, 0.08, 0], color: ink });
    brush(ctx, [[-0.62, upper[4]?.[1] ?? -0.5], [-0.9, (upper[4]?.[1] ?? -0.5) - 0.32]], { w: [0.07, 0], color: ink });
  }
  // the lower lid, only its outer part
  brush(ctx, lo.slice(0, Math.round(lo.length * (male ? 0.85 : 0.7))), { w: [0.06, 0.04, 0.03, 0], color: ink, alpha: 0.9 });
  // the crease of the lid above
  const crease = spline(upper.slice(1, 5).map(([x, y]): P => [x * 0.95 - 0.05, Math.min(y, 0.2) - (male ? 0.3 : 0.26) - (o > 1 ? (o - 1) * 0.2 : 0)]), false, 6);
  brush(ctx, crease, { w: [0, 0.04, 0.05, 0], color: ink, alpha: 0.85 });
  if (tired || look.extras.includes("eyebags")) {
    brush(ctx, spline([[-0.7, 1.15], [-0.1, 1.32], [0.5, 1.2]], false, 6), { w: [0, 0.04, 0], color: ink, alpha: 0.7 });
  }
  ctx.restore();
};

/** Tears: a bead on the lower lid and a trail down the turned cheek. */
const drawTears = (ctx: Ctx2D, T: Turned, m: Mods, side: number) => {
  const { b, L } = T;
  const x0 = b.eye.x + 0.05;
  const y0 = b.eye.y + b.eye.h * 0.9;
  // down the cheek to the level of the mouth, and kept on the cheek: past the jaw's edge it would turn under the chin
  const y1 = Math.min(y0 + 0.72, b.mouth + 0.08);
  const trail: P[] = [];
  for (let i = 0; i <= 6; i += 1) {
    const y = y0 + ((y1 - y0) * i) / 6;
    const x = side * Math.min(x0 + 0.03 * i, sectionAt(b.st, y)[0] * 0.78);
    trail.push(at2(L, add(skinAt(b, m, uAt(b, x, y), y), [0, 0, 0.02])));
  }
  // inked at its edges and left white inside, so a print keeps it: a pale blue stroke alone screens to nothing
  // wide enough to read as running water at page size, swelling where it gathers
  brush(ctx, trail, { w: [0.11, 0.075, 0.07, 0.085, 0.11, 0.05], color: T.look.skinLine });
  brush(ctx, trail, { w: [0.075, 0.045, 0.04, 0.055, 0.075, 0.02], color: "#eefaff" });
};

// ---------------------------------------------------------------- brows, nose, mouth, marks

const drawBrows = (ctx: Ctx2D, T: Turned, m: Mods, spec: ExprSpec, alpha: number) => {
  const { b, L, look } = T;
  const ink = mixColor(look.hairShade, look.hairLine, 0.55);
  // side on a brow is a short stroke and its lift and tilt are most of what the face has left to say: push them
  const s = sideOnOf(L.yaw);
  const lift = spec.browUp * 0.12 * (1 + 1.1 * s);
  // the person's resting brow (Look.face) under whatever the expression does with it
  const tilt = (spec.brow + b.browTilt * (1 - Math.min(1, Math.abs(spec.brow)) * 0.5)) * (1 + 0.5 * s);
  for (const side of [-1, 1]) {
    const pts: P[] = [];
    let shown = 0;
    for (let i = 0; i <= 6; i += 1) {
      const t = i / 6;
      const x = side * (0.14 + t * (b.male ? 0.56 : 0.52));
      // arched; an angry brow drops its inner end, a worried one lifts it
      const y = b.brow - Math.sin(t * Math.PI * 0.8) * (b.male ? 0.05 : 0.08) - lift + tilt * (1 - t) * 0.16 - tilt * t * 0.04;
      const u = uAt(b, x, y);
      const p = add(skinAt(b, m, u, y), [0, 0, 0.025]);
      pts.push(at2(L, p));
      shown += rot(L, norm3([Math.sin(u), 0, Math.cos(u)]))[2] > -0.05 ? 1 : 0;
    }
    if (shown < 3) {
      continue;
    }
    const w = b.male ? [0.05, 0.06, 0.055, 0.04, 0.02] : [0.035, 0.03, 0.022, 0.012, 0];
    // a scowl knots the brow thicker at its inner end
    const knot = 1 + Math.max(0, spec.brow - 0.4) * 0.6 * (1 + s);
    brush(ctx, smooth(pts, 4), { w: w.map((v, i) => v * b.browW * 0.75 * (i < 2 ? knot : 1)), color: ink, alpha });
  }
};

/** The nose as a manga artist draws it: a dab from the front, the far edge of the bridge from three-quarter, the line of the face in profile. */
const drawNose = (ctx: Ctx2D, T: Turned, m: Mods) => {
  const { b, L, look } = T;
  const n = b.nose;
  const ay = Math.abs(Math.sin(L.yaw));
  const along = (y0: number, y1: number, k = 10) => {
    const pts: P[] = [];
    for (let i = 0; i <= k; i += 1) {
      const y = y0 + (y1 - y0) * (i / k);
      pts.push(at2(L, skinAt(b, m, 0, y)));
    }
    return pts;
  };
  const line = look.skinLine;
  const turn = sgn(Math.sin(L.yaw));
  const tip = at2(L, skinAt(b, m, 0, n.tip));
  if (Math.cos(L.yaw) < -0.05) {
    return;
  }
  if (ay < 0.28) {
    // from the front: a small shadow on the side away from the light and a tick under the tip
    const under = at2(L, skinAt(b, m, 0, n.base - 0.01));
    flat(ctx, spline([[tip[0] + 0.005, tip[1] - 0.09], [tip[0] + 0.05, tip[1] - 0.01], [tip[0] + 0.035, tip[1] + 0.05], [tip[0] - 0.005, tip[1] + 0.03]], true, 6), look.skinShade);
    brush(ctx, [[under[0] - 0.035, under[1] - 0.005], [under[0] + 0.01, under[1] + 0.005]], { w: [0, 0.014, 0], color: line, alpha: 0.85 });
    if (b.male) {
      brush(ctx, [[under[0] + 0.06, under[1] - 0.03], [under[0] + 0.075, under[1] - 0.005]], { w: [0, 0.012, 0], color: line, alpha: 0.7 });
    }
    return;
  }
  if (ay < 0.93) {
    // three-quarter: the bridge's far edge down to the tip, then back under it
    const from = b.male ? 0.25 : 0.55;
    const ridge = along(n.top + (n.tip - n.top) * from, n.tip, 6);
    const under = along(n.tip, n.base, 4);
    const shade: P[] = [...ridge, ...under, ...ridge.slice().reverse().map(([x, y]): P => [x + turn * 0.05 * (b.male ? 1.2 : 0.8), y])];
    flat(ctx, shade, look.skinShade);
    brush(ctx, ridge, { w: [0, 0.012, 0.016, 0.018], color: line, alpha: 0.9 });
    brush(ctx, under, { w: [0.018, 0.014, 0], color: line, alpha: 0.9 });
    // the nostril on the near side
    const wing = at2(L, skinAt(b, m, uAt(b, -turn * n.w * 1.1, n.base - 0.03), n.base - 0.03));
    brush(ctx, [[wing[0] + turn * 0.02, wing[1]], [wing[0] + turn * 0.05, wing[1] + 0.01]], { w: [0, 0.012, 0], color: line, alpha: 0.75 });
    return;
  }
  // in profile the face's own edge is the nose: only the nostril is drawn
  const wing = at2(L, skinAt(b, m, uAt(b, -turn * n.w * 1.2, n.base - 0.035), n.base - 0.035));
  brush(ctx, spline([[wing[0] - turn * 0.02, wing[1] - 0.035], [wing[0] + turn * 0.02, wing[1] - 0.01], [wing[0] + turn * 0.045, wing[1] + 0.015]], false, 5), { w: [0, 0.014, 0.01], color: line, alpha: 0.85 });
};

/** A point of the closed face carried round by the jaw, all the way (the skin itself eases into the drop). */
const jawTurned = (b: Build, m: Mods, p: V3): V3 => {
  const hy = b.ear.top + 0.2;
  const hz = b.ear.z;
  const dy = p[1] - hy;
  const dz = p[2] - hz;
  return [p[0], hy + dy * Math.cos(m.jaw) + dz * Math.sin(m.jaw), hz - dy * Math.sin(m.jaw) + dz * Math.cos(m.jaw)];
};

const MOUTH_DARK = "#3a161c";

const drawProfileMouth = (ctx: Ctx2D, T: Turned, m: Mods, spec: ExprSpec, state: CharState) => {
  const { b, L, look } = T;
  const turn = sgn(Math.sin(L.yaw));
  const ink = look.skinLine;
  const shape = profileMouthOf(spec, flapOf(state));
  const shut: Mods = { jaw: 0, swollen: m.swollen };
  // the edge of the upper lip, where the jaw has not moved it, and of the lower lip, carried down with the jaw
  const up = at2(L, skinAt(b, shut, 0, b.mouth - 0.005));
  const low = at2(L, jawTurned(b, m, skinAt(b, shut, 0, b.mouth + 0.015)));
  const back = 0.15 * (b.male ? 1.2 : 1);
  // the opening's front edge sits just outside the face's line, so the profile reads as cut into
  const uo: P = [up[0] + turn * 0.012, up[1]];
  const lo: P = [low[0] + turn * 0.012, low[1]];
  const gap = Math.max(0.02, low[1] - up[1]);
  const at = (from: P, k: number, dy: number): P => [from[0] - turn * back * k, from[1] + dy];
  if (shape === "line" || shape === "smile" || shape === "frown") {
    const front = at2(L, skinAt(b, m, 0, b.mouth));
    const drop = { line: 0.005, smile: -0.035, frown: 0.06 }[shape];
    const corner = at(front, 1, drop);
    brush(ctx, spline([[front[0] - turn * 0.012, front[1]], at(front, 0.5, shape === "frown" ? 0.012 : 0.006), corner], false, 5), { w: [0.018, 0.016, 0.006], color: ink, alpha: 0.9 });
    if (shape !== "line") {
      // the crease that turns the corner up into the cheek, or down toward the chin
      const dir = shape === "smile" ? -1 : 1;
      brush(ctx, [[corner[0] - turn * 0.01, corner[1] - dir * 0.01], [corner[0] - turn * 0.035, corner[1] + dir * 0.06]], { w: [0.012, 0], color: ink, alpha: 0.7 });
    }
    return;
  }
  if (shape === "gape") {
    // shock: the jaw hangs, the opening is tall and rounded at the back, the tongue low in it
    const c = at(up, 1.2, gap * 0.48);
    const hole = spline([uo, at(up, 0.62, 0.004), c, at(low, 0.6, -0.012), lo], true, 6);
    flat(ctx, hole, MOUTH_DARK);
    ctx.save();
    ctx.beginPath();
    trace(ctx, hole);
    ctx.closePath();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(low[0] - turn * back * 0.45, low[1] + 0.005, back * 0.55, gap * 0.22, 0, 0, TAU);
    ctx.fillStyle = "#b46470";
    ctx.fill();
    ctx.restore();
    brush(ctx, spline([uo, at(up, 0.62, 0.004), c], false, 5), { w: [0.022, 0.018, 0.01], color: ink });
    brush(ctx, spline([c, at(low, 0.6, -0.012), lo], false, 5), { w: [0.01, 0.014, 0.018], color: ink, alpha: 0.9 });
    return;
  }
  if (shape === "bared") {
    // anger: the jaw shut, the lips curled back off the clenched teeth, the corner pulled down and back,
    // and the fold from the nose cut deep beside it
    const ut: P = [uo[0] - turn * 0.008, uo[1] - 0.045];
    const lt: P = [lo[0] - turn * 0.008, lo[1] + 0.04];
    const c = at(up, 1.45, (lt[1] - ut[1]) * 0.5 + 0.03);
    flat(ctx, [ut, c, lt], MOUTH_DARK);
    // the teeth: a white block from the lips back to near the corner, split along the bite
    const tt = mixP(ut, c, 0.62);
    const tb = mixP(lt, c, 0.62);
    const bite = mixP(ut, lt, 0.5);
    flat(ctx, [[ut[0] - turn * 0.004, ut[1] + 0.012], tt, tb, [lt[0] - turn * 0.004, lt[1] - 0.01]], "#ffffff");
    brush(ctx, [[bite[0] + turn * 0.004, bite[1]], mixP(tt, tb, 0.5)], { w: [0.012, 0.009], color: ink });
    for (const k of [0.35, 0.7]) {
      brush(ctx, [mixP(ut, tt, k), mixP(lt, tb, k)], { w: [0.008, 0.008], color: ink, alpha: 0.8 });
    }
    brush(ctx, spline([[ut[0] + turn * 0.008, ut[1] + 0.03], [ut[0], ut[1]], mixP(ut, c, 0.5), c], false, 5), { w: [0.024, 0.03, 0.026, 0.018], color: ink });
    brush(ctx, [c, lt, [lt[0] + turn * 0.006, lt[1] - 0.025]], { w: [0.018, 0.028, 0.014], color: ink });
    brush(ctx, spline([[c[0] + turn * 0.04, c[1] - 0.2], [c[0] - turn * 0.008, c[1] - 0.1], [c[0] - turn * 0.02, c[1] + 0.01]], false, 5), { w: [0, 0.016, 0], color: ink, alpha: 0.85 });
    return;
  }
  if (shape === "sob") {
    // crying: half open, the corner dragged down below the lower lip, and the crease running on toward the chin
    const c = at(up, 1, gap + 0.045);
    const hole = spline([uo, at(up, 0.5, 0.018), c, lo], true, 5);
    flat(ctx, hole, MOUTH_DARK);
    brush(ctx, spline([uo, at(up, 0.5, 0.018), c], false, 5), { w: [0.02, 0.018, 0.012], color: ink });
    brush(ctx, [c, lo], { w: [0.012, 0.016], color: ink, alpha: 0.9 });
    brush(ctx, [[c[0] - turn * 0.005, c[1]], [c[0] - turn * 0.03, c[1] + 0.07]], { w: [0.012, 0], color: ink, alpha: 0.75 });
    return;
  }
  // open, talking, laughing: a wedge cut back to the corner
  const c = at(up, 1, shape === "laugh" ? gap * 0.25 : gap * 0.45);
  const wedge: P[] = [uo, c, lo];
  flat(ctx, wedge, MOUTH_DARK);
  if (shape === "laugh") {
    flat(ctx, [uo, mixP(uo, c, 0.8), [uo[0] - turn * 0.01, uo[1] + 0.03]], "#ffffff");
  }
  brush(ctx, [uo, c], { w: [0.02, 0.012], color: ink });
  brush(ctx, [c, lo], { w: [0.012, 0.016], color: ink, alpha: 0.85 });
};

const drawMouthTurned = (ctx: Ctx2D, T: Turned, m: Mods, spec: ExprSpec, state: CharState) => {
  const { b, L, look } = T;
  if (Math.cos(L.yaw) < -0.05) {
    return;
  }
  if (Math.abs(Math.sin(L.yaw)) > 0.9) {
    drawProfileMouth(ctx, T, m, spec, state);
    return;
  }
  const f = frameAt(T, m, 0, b.mouth, 1);
  ctx.save();
  ctx.translate(f.o[0], f.o[1]);
  ctx.rotate(Math.atan2(f.x[1], f.x[0]));
  // a mouth turned from the lens narrows, but less than it would in a photograph
  const fore = Math.max(0.55, f.fore ** 0.7);
  // a laugh and a scream take the whole lower face
  const big = spec.mouth === "laugh" || (spec.mouth === "open" && spec.open > 1.2) ? 1.3 : 1;
  const wide = (look.male ? (spec.mouth === "flat" ? 1.9 : 1.4) : 1) * b.mouthW * big;
  ctx.scale((fore * wide) / FACE_SCALE, (Math.hypot(f.y[0], f.y[1]) ** 0.5 * big) / FACE_SCALE);
  if (Math.sin(L.yaw) < 0) {
    ctx.scale(-1, 1);
  }
  drawMouth(ctx, look, spec, 0, 0, state);
  ctx.restore();
};

/** Lines a face has earned: under the eyes, beside the mouth, at the corners of the eyes. */
const drawAge = (ctx: Ctx2D, T: Turned, m: Mods, heavy: boolean, weight = 1) => {
  const { b, L, look } = T;
  const onFace = (pts: [number, number][]) => {
    const out: P[] = [];
    let shown = 0;
    for (const [x, y] of pts) {
      const u = uAt(b, x, y);
      out.push(at2(L, add(skinAt(b, m, u, y), [0, 0, 0.01])));
      shown += rot(L, norm3([Math.sin(u), 0, Math.cos(u)]))[2] > 0.1 ? 1 : 0;
    }
    return shown === pts.length ? out : null;
  };
  for (const side of [-1, 1]) {
    const lines: [number, number][][] = [
      // from the wing of the nose down past the corner of the mouth
      [[side * (b.nose.w + 0.12), b.nose.base - 0.03], [side * (b.nose.w + 0.2), b.mouth - 0.08], [side * (b.nose.w + 0.22), b.mouth + 0.06]],
    ];
    if (heavy) {
      lines.push(
        [[side * (b.eye.x + b.eye.a + 0.04), b.eye.y - 0.04], [side * (b.eye.x + b.eye.a + 0.14), b.eye.y - 0.1]],
        [[side * (b.eye.x + b.eye.a + 0.04), b.eye.y + 0.04], [side * (b.eye.x + b.eye.a + 0.15), b.eye.y + 0.08]],
        [[side * (b.eye.x - 0.12), b.eye.y + b.eye.h + 0.1], [side * b.eye.x, b.eye.y + b.eye.h + 0.14], [side * (b.eye.x + 0.14), b.eye.y + b.eye.h + 0.1]]
      );
    }
    for (const l of lines) {
      const pts = onFace(l);
      if (pts) {
        brush(ctx, spline(pts, false, 5), { w: [0, 0.014 * (0.6 + 0.6 * weight), 0.012 * (0.6 + 0.6 * weight), 0], color: look.skinLine, alpha: 0.5 + 0.3 * weight });
      }
    }
  }
};

/** A night's growth of beard: a tone over the jaw and lip, and a few dots at its edge. */
const drawStubble = (ctx: Ctx2D, T: Turned, m: Mods, fine: number) => {
  const { b, L, look } = T;
  const cols = Math.round(64 * fine);
  const rows = Math.round(30 * fine);
  const y0 = 0.22;
  const reach = 1.5;
  // where the beard starts, round from the middle of the lip: along the lip, down past the corners of the
  // mouth, then up the line of the cheek to the sideburn in front of the ear
  const base = b.nose.base + 0.04;
  const topAt = (au: number) => {
    if (au < 0.32) {
      return base;
    }
    if (au < 0.62) {
      return lerp(base, b.mouth + 0.02, ss(0.32, 0.62, au));
    }
    // the sideburn, in front of the ear, runs up to the ear's middle
    return au > 1.36 ? y0 + 0.02 : lerp(b.mouth + 0.02, 0.44, ss(0.62, 1.36, au));
  };
  const g = gridOf(cols, rows, (c, r) => {
    const u = -reach + (2 * reach * c) / cols;
    const y = lerp(topAt(Math.abs(u)), b.chin, r / rows);
    return add(skinAt(b, m, u, y), [0, 0, 0.004]);
  });
  const path = new Path2D();
  eachQuad(L, g, (q, front, _mid, local) => {
    const x = local[0];
    const y = local[1];
    const lips = Math.abs(x) < 0.2 && Math.abs(y - b.mouth) < 0.075;
    if (front && !lips) {
      quadTo(path, q);
    }
  });
  ctx.save();
  ctx.fillStyle = mixColor(look.skin, "#5a5e70", 0.5);
  ctx.fill(path);
  ctx.restore();
};

const drawThrob = (ctx: Ctx2D, T: Turned, m: Mods, amount: number) => {
  const { b, L, look } = T;
  // above the swelling, where a hand cupping the jaw leaves it to be seen
  const c = at2(L, skinAt(b, m, uAt(b, -0.78, 0.3), 0.3));
  const centre = at2(L, [0, 0.3, -0.2]);
  const away = Math.atan2(c[1] - centre[1], c[0] - centre[0]);
  for (const k of [-0.5, 0, 0.5]) {
    const a = away + k;
    const r0 = 0.12;
    const r1 = 0.26 + amount * 0.06;
    brush(ctx, [[c[0] + Math.cos(a) * r0, c[1] + Math.sin(a) * r0], [c[0] + Math.cos(a) * r1, c[1] + Math.sin(a) * r1]], { w: [0.03, 0.01], color: look.skinLine });
  }
};

const drawBlush = (ctx: Ctx2D, T: Turned, m: Mods, amount: number) => {
  const { b, look } = T;
  for (const side of [-1, 1]) {
    const f = frameAt(T, m, side * 0.5, 0.36, side);
    if (f.facing < 0.1) {
      continue;
    }
    ctx.save();
    toFrame(ctx, f, 0.16, 0.08);
    for (let i = 0; i < 4; i += 1) {
      const x = -0.75 + i * 0.5;
      brush(ctx, [[x + 0.15, -0.6], [x - 0.15, 0.6]], { w: [0, 0.14, 0], color: look.skinLine, alpha: 0.55 * amount });
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  return b;
};

/** Round glasses: rims before the eyes, arms back to the ears. */
const glassesRims = (T: Turned, m: Mods) => {
  const { b, L } = T;
  const out: { rim: P[]; z: number; side: number; outer: P; inner: P }[] = [];
  for (const side of [-1, 1]) {
    const cx = side * b.eye.x;
    const u = uAt(b, cx, b.eye.y);
    const c = add(skinAt(b, m, u, b.eye.y), [0, 0, 0.14]);
    const r = b.eye.a * 1.25;
    const rim: P[] = [];
    for (let i = 0; i < 28; i += 1) {
      const a = (i / 28) * TAU;
      const p: V3 = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.85, c[2] - Math.abs(Math.cos(a)) * 0.03 - side * Math.cos(a) * 0.06];
      rim.push(at2(L, p));
    }
    out.push({ rim, z: see(L, c)[2], side, outer: at2(L, [c[0] + side * r, c[1] - 0.03, c[2] - 0.1]), inner: at2(L, [c[0] - side * r, c[1] - 0.03, c[2] - 0.02]) });
  }
  return out;
};

const drawGlasses = (ctx: Ctx2D, T: Turned, m: Mods, part: "arms" | "rims") => {
  const { b, L, look } = T;
  const rims = glassesRims(T, m);
  const frame = look.male ? "#2a2a2a" : mixColor(look.hairLine, "#555566", 0.3);
  if (part === "arms") {
    for (const r of rims) {
      if (earFacing(L, r.side) < 0) {
        continue;
      }
      const ear = at2(L, earPoint(b, r.side, [0.08, 0.02]));
      brush(ctx, [r.outer, ear], { w: [0.024, 0.018], color: frame });
    }
    return;
  }
  for (const r of rims) {
    ctx.beginPath();
    trace(ctx, r.rim);
    ctx.closePath();
    ctx.lineWidth = 0.022;
    ctx.strokeStyle = frame;
    ctx.stroke();
  }
  const [a, c] = rims;
  if (a && c) {
    brush(ctx, spline([a.inner, mixP(a.inner, c.inner, 0.5), c.inner], false, 4).map(([x, y], i, all): P => [x, y - Math.sin((i / (all.length - 1)) * Math.PI) * 0.03]), { w: [0.02, 0.02, 0.02], color: frame });
  }
};

// ---------------------------------------------------------------- fantasy parts: ears, horns, a crown, a beard

/** A tapered horn along a centre line in head space, from a root `w` wide to a point. */
const taper = (L: Lens, line: V3[], w: number): P[] => {
  const pts = line.map((p) => at2(L, p));
  const left: P[] = [];
  const right: P[] = [];
  for (const [i, p] of pts.entries()) {
    const a = pts[Math.max(0, i - 1)] as P;
    const c = pts[Math.min(pts.length - 1, i + 1)] as P;
    const dx = c[0] - a[0];
    const dy = c[1] - a[1];
    const n = Math.hypot(dx, dy) || 1;
    const k = w * (1 - i / (pts.length - 1)) ** 0.8;
    left.push([p[0] - (dy / n) * k, p[1] + (dx / n) * k]);
    right.push([p[0] + (dy / n) * k, p[1] - (dx / n) * k]);
  }
  return [...left, ...right.reverse()];
};

const shapeInk = (ctx: Ctx2D, pts: P[], fill: string, line: string, w = LINE_W) => {
  ctx.beginPath();
  trace(ctx, pts);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = w;
  ctx.strokeStyle = line;
  ctx.lineJoin = "round";
  ctx.stroke();
};

const facesLens = (L: Lens, u: number) => rot(L, norm3([Math.sin(u), 0, Math.cos(u)]))[2];

const drawBeard = (ctx: Ctx2D, T: Turned, m: Mods) => {
  const { b, L, look } = T;
  const edge: P[] = [];
  const lower: P[] = [];
  for (let i = 0; i <= 16; i += 1) {
    const u = -1.45 + (2.9 * i) / 16;
    if (facesLens(L, u) < -0.15) {
      continue;
    }
    const t = Math.cos((u / 1.45) * (Math.PI / 2));
    const yTop = lerp(b.ear.top - 0.05, b.chin - 0.3, t ** 0.6);
    edge.push(at2(L, skinAt(b, m, u, yTop)));
    const low = skinAt(b, m, u, lerp(b.ear.top + 0.55, b.chin - 0.08, t));
    lower.push(at2(L, [low[0] * 1.06, low[1] + 0.55 * t ** 2, low[2] + 0.1 * t]));
  }
  if (edge.length > 2) {
    shapeInk(ctx, [...edge, ...lower.reverse()], mixColor(look.hairShade, look.hairLine, 0.35), look.hairLine);
  }
};

/**
 * A full beard (`fullbeard`): up the cheeks to the cheekbones, a heavy spade of it well below the chin, ragged at its
 * foot, and a moustache over the lip. Drawn before the mouth, so a mouth that opens to shout opens in the beard.
 */
const drawFullBeard = (ctx: Ctx2D, T: Turned, m: Mods) => {
  const { b, L, look } = T;
  const edge: P[] = [];
  const lower: P[] = [];
  for (let i = 0; i <= 22; i += 1) {
    const u = -1.5 + (3.0 * i) / 22;
    if (facesLens(L, u) < -0.15) {
      continue;
    }
    const t = Math.cos((u / 1.5) * (Math.PI / 2));
    const yTop = lerp(b.ear.top - 0.22, b.mouth + 0.14, t ** 0.45);
    edge.push(at2(L, skinAt(b, m, u, yTop)));
    // its foot: at the sides from the skull's own section, dropped straight down, so in profile it hangs from under
    // the ear to the throat (the jaw's sections draw in toward the chin, and a beard taken from them leaves the angle
    // of the jaw bare); low and broad across the front, ragged
    const low = skinAt(b, m, u, lerp(b.ear.top + 0.35, b.chin - 0.05, t));
    const rag = (i % 2 === 0 ? 0.14 : -0.02) * t;
    lower.push(at2(L, [low[0] * 1.08, lerp(b.ear.top + 1.05, b.chin + 0.95, t ** 0.4) + rag, low[2] + 0.3 * t]));
  }
  if (edge.length < 3) {
    return;
  }
  const fill = mixColor(look.hairShade, look.hairLine, 0.3);
  shapeInk(ctx, [...edge, ...[...lower].reverse()], fill, look.hairLine);
  // a few strands down it, in the hair's own light
  for (const k of [0.3, 0.5, 0.7]) {
    const i = Math.round(k * (edge.length - 1));
    const a = edge[i] as P;
    const z = lower[i] as P;
    brush(ctx, [mixP(a, z, 0.3), mixP(a, z, 0.6), mixP(a, z, 0.88)], { w: [0, 0.02, 0], color: look.hairLight, alpha: 0.7 });
  }
  // the moustache: from under the nose out and down over the corners of the mouth
  const lift = (u: number, y: number): P => {
    const p = skinAt(b, m, u, y);
    return at2(L, [p[0], p[1], p[2] + 0.04]);
  };
  const tash: P[] = [
    lift(-0.5, b.mouth + 0.12),
    lift(-0.3, b.nose.base + 0.06),
    lift(0, b.nose.base + 0.03),
    lift(0.3, b.nose.base + 0.06),
    lift(0.5, b.mouth + 0.12),
    lift(0.32, b.mouth - 0.01),
    lift(0, b.mouth - 0.06),
    lift(-0.32, b.mouth - 0.01),
  ];
  if (facesLens(L, 0) > -0.1) {
    shapeInk(ctx, tash, fill, look.hairLine);
  }
};

const drawCrown = (ctx: Ctx2D, T: Turned, cracked: boolean) => {
  const { b, L } = T;
  const y0 = -1.38;
  const n = 40;
  const [rx, zf, zb] = sectionAt(b.st, y0);
  const ring = (y: number, u: number): V3 => [Math.sin(u) * (rx + 0.1), y, (zf + zb) / 2 + Math.cos(u) * ((zf - zb) / 2 + 0.1)];
  const top: P[] = [];
  const bottom: P[] = [];
  for (let i = 0; i <= n; i += 1) {
    const u = -Math.PI + (TAU * i) / n;
    if (facesLens(L, u) < -0.05) {
      continue;
    }
    const spikes = [0.55, 0.3, 0.2, 0.3];
    const spike = spikes[i % 4] ?? 0.3;
    top.push(at2(L, ring(y0 - spike, u)));
    bottom.push(at2(L, ring(y0 + 0.08, u)));
  }
  if (top.length < 3) {
    return;
  }
  shapeInk(ctx, [...top, ...[...bottom].reverse()], "#e8c050", "#6a4a10");
  const mid = Math.floor(top.length / 2);
  const a = top[mid] as P;
  const g = mixP(a, bottom[mid] as P, 0.62);
  ctx.beginPath();
  ctx.arc(g[0], g[1], 0.07, 0, TAU);
  ctx.fillStyle = "#c0263c";
  ctx.fill();
  if (cracked) {
    brush(ctx, [a, [a[0] + 0.06, a[1] + 0.12], [a[0] - 0.04, a[1] + 0.22], [a[0] + 0.05, a[1] + 0.4]], { w: [0.035, 0.035, 0.025, 0.01], color: "#2a1a08" });
  }
};

/**
 * What any look can wear on its head, by extras (looks.ts): `cat-ears`, `horns`, `elf-ears` (their points drawn
 * again over the hair so they clear it), `crown` (`crown-cracked` for the broken one) and `beard`. Each is placed
 * in head space and seen through the head's own lens, so it turns with the head; the far one goes first.
 */
const drawHeadParts = (ctx: Ctx2D, T: Turned, m: Mods) => {
  const { b, L, look } = T;
  const ex = look.extras;
  const sides = [-1, 1].sort((a, c) => see(L, [a, 0, 0])[2] - see(L, [c, 0, 0])[2]);
  if (ex.includes("beard") && !ex.includes("fullbeard") && rot(L, [0, 0, 1])[2] > -0.2) {
    drawBeard(ctx, T, m);
  }
  for (const side of sides) {
    const long = earShapeOf(look);
    if (long && earFacing(L, side) > -0.2) {
      const tip = smooth(long.slice(0, 5).map((p) => at2(L, earPoint(b, side, p))), 4);
      shapeInk(ctx, tip, look.skin, look.skinLine);
    }
    if (ex.includes("cat-ears")) {
      const outer = ([[side * 0.3, -1.48, 0.02], [side * 0.62, -2.08, -0.12], [side * 0.94, -1.05, -0.18]] as V3[]).map((p) => at2(L, p));
      shapeInk(ctx, outer, look.hair, look.hairLine);
      if (rot(L, [0, 0, 1])[2] > 0) {
        const inner = ([[side * 0.44, -1.42, 0.06], [side * 0.63, -1.86, -0.04], [side * 0.8, -1.16, -0.06]] as V3[]).map((p) => at2(L, p));
        flat(ctx, inner, "#e8a0a8");
      }
    }
    if (ex.includes("ogre-horns")) {
      // an ogre's horns: two thick bone cones off the brow, curving up and out
      const line: V3[] = [[side * 0.5, -1.02, 0.42], [side * 0.66, -1.5, 0.4], [side * 0.92, -1.95, 0.3], [side * 1.2, -2.3, 0.16]];
      shapeInk(ctx, taper(L, line, 0.3), "#f2e8cc", look.skinLine);
      brush(ctx, line.slice(0, 3).map((p) => at2(L, [p[0] * 1.08, p[1] + 0.06, p[2] - 0.04])), { w: [0, 0.03, 0], color: "#b8a888", alpha: 0.8 });
    }
    if (ex.includes("tusks") && rot(L, [0, 0, 1])[2] > 0.1) {
      // tusks up from the lower jaw, either side of the mouth
      const line: V3[] = [[side * 0.3, 0.62, 0.84], [side * 0.33, 0.42, 0.9], [side * 0.36, 0.2, 0.9]];
      shapeInk(ctx, taper(L, line, 0.11), "#fbf6e6", look.skinLine);
    }
    if (ex.includes("horns")) {
      const line: V3[] = [[side * 0.42, -1.3, 0.2], [side * 0.6, -1.72, 0.08], [side * 0.92, -2.0, -0.08], [side * 1.25, -1.95, -0.22], [side * 1.42, -1.72, -0.3]];
      shapeInk(ctx, taper(L, line, 0.16), "#3a3040", "#08060c");
      brush(ctx, line.slice(1, 4).map((p) => at2(L, [p[0] * 0.96, p[1] + 0.03, p[2] + 0.04])), { w: [0, 0.02, 0], color: "#a898b8", alpha: 0.8 });
    }
  }
  if (ex.includes("crown") || ex.includes("crown-cracked")) {
    drawCrown(ctx, T, ex.includes("crown-cracked"));
  }
};

// ---------------------------------------------------------------- hats, drawn

const drawHat = (ctx: Ctx2D, T: Turned, part: "crown" | "brim", fine: number) => {
  const { b, L, cut, hat, look } = T;
  if (!hat) {
    return;
  }
  if (part === "crown") {
    const cols = Math.round(80 * fine);
    const rows = Math.round(20 * fine);
    const g = gridOf(cols, rows, (c, r) => {
      const u = -Math.PI + (TAU * c) / cols;
      const y = b.top - 0.05 + (bandAt(hat, u) - b.top + 0.05) * (r / rows);
      return capAt(b, hat, cut, u, y);
    });
    const fill = new Path2D();
    eachQuad(L, g, (q, front) => {
      if (front) {
        quadTo(fill, q);
      }
    });
    inked(ctx, fill, fill, hat.color, look.skinLine === "#000000" ? "#000000" : "#1a1a22", LINE_W);
    ctx.save();
    ctx.clip(fill);
    // the seams of the panels, and the band at the bottom
    for (const us of hat.flat ? [-1.6, 1.6] : [0, -1.15, 1.15, -2.3, 2.3]) {
      const pts: P[] = [];
      let shown = 0;
      for (let i = 0; i <= 10; i += 1) {
        const y = b.top + 0.02 + (bandAt(hat, us) - b.top - 0.02) * (i / 10);
        pts.push(at2(L, capAt(b, hat, cut, us, y)));
        shown += rot(L, norm3([Math.sin(us), -0.3, Math.cos(us)]))[2] > 0.05 ? 1 : 0;
      }
      if (shown > 4) {
        brush(ctx, pts, { w: [0.008, 0.014, 0.014, 0.012], color: hat.shade, alpha: 0.8 });
      }
    }
    const band: P[] = [];
    for (let i = 0; i <= 40; i += 1) {
      const u = -Math.PI + (TAU * i) / 40;
      band.push(at2(L, capAt(b, hat, cut, u, bandAt(hat, u) - 0.1)));
    }
    if (!hat.flat) {
      // a patch on the front panel
      const patch: P[] = [[-0.28, -1.12], [0.28, -1.12], [0.28, -0.86], [-0.28, -0.86]].map(([u, y]) => at2(L, capAt(b, hat, cut, u as number, y as number)));
      if (rot(L, [0, 0, 1])[2] > 0.15) {
        flat(ctx, patch, mixColor(hat.color, "#ffffff", 0.6));
        ctx.beginPath();
        trace(ctx, patch);
        ctx.closePath();
        ctx.lineWidth = 0.014;
        ctx.strokeStyle = hat.shade;
        ctx.stroke();
      }
      const top = see(L, capAt(b, hat, cut, 0, b.top - 0.05));
      ctx.beginPath();
      ctx.ellipse(top[0], top[1], 0.06, 0.04, 0, 0, TAU);
      ctx.fillStyle = hat.shade;
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  // the peak: a curved visor from the band, its top in the hat's colour and its underside dark
  const cols = 18;
  const rows = 3;
  const g = gridOf(cols, rows, (c, r) => {
    const v = -1 + (2 * c) / cols;
    const u = v * (hat.flat ? 1.0 : 1.2);
    const inner = capAt(b, hat, cut, u, bandAt(hat, u));
    const len = hat.peak * Math.max(0, 1 - v * v) ** 0.55;
    const dir = norm3([inner[0] * 0.3, hat.droop, 1]);
    return add(inner, scale3(dir, len * (r / rows)));
  });
  const top = new Path2D();
  const under = new Path2D();
  eachQuad(L, g, (q, front) => {
    quadTo(front ? under : top, q);
  });
  inked(ctx, under, under, hat.shade, "#000000", LINE_W);
  inked(ctx, top, top, hat.color, "#000000", LINE_W);
};

// ---------------------------------------------------------------- the 2D neck, where no body brings one

/**
 * The neck, drawn behind the body and the head, so the collar takes its foot and the jaw, the ear and the hair
 * its top. It is short and tapered: narrower under the jaw than at its root, its edges inked only until they
 * reach the collar, and its top in the shadow the jaw casts. Side on it leans forward as it goes down, the nape
 * tucked under the back of the skull and the throat coming out from behind the jaw; square on and from behind it
 * flares into the shoulders.
 */
const drawTurnNeck = (ctx: Ctx2D, T: Turned, view: HeadView) => {
  const { b, L, look } = T;
  const spot = turnNeckOf(look, view);
  const s = Math.abs(Math.sin(view.yaw));
  const fwd = Math.sin(view.yaw) >= 0 ? 1 : -1;
  const top = see(L, [0, 0.15, b.neck.z])[1];
  const collar = b.neck.y + 0.55;
  const bottom = b.neck.y + 1.7;
  const h0 = spot.half * (0.84 + 0.14 * (1 - s));
  // side on the whole neck leans forward as it goes down, so the nape is tucked under the back of the skull
  // and the throat comes out from behind the jaw; below the collar it is hidden and only has to stay inside the body
  const lean = (y: number) => fwd * s * 0.26 * clamp((y - top) / (bottom - top));
  // from the front or behind it flares toward the shoulders all the way down, so it never reads as a column
  const flare = (y: number) => (1 - s) * (0.16 * clamp((y - top) / (collar - top)) ** 2 + 0.25 * ss(collar + 0.2, bottom, y));
  const front = (y: number) => {
    const t = clamp((y - top) / (collar - top));
    return spot.cx + lean(y) + fwd * (h0 + 0.04 * t + flare(y));
  };
  const back = (y: number) => {
    const t = clamp((y - top) / (collar - top));
    return spot.cx + lean(y) - fwd * (h0 * (1 - 0.12 * s * t) + 0.04 * (1 - s) * t + flare(y));
  };
  const ys = Array.from({ length: 17 }, (_, i) => top + ((bottom - top) * i) / 16);
  const outline: P[] = [...ys.map((y): P => [front(y), y]), ...[...ys].reverse().map((y): P => [back(y), y])];
  const path = new Path2D();
  for (const [i, [x, y]] of outline.entries()) {
    if (i === 0) {
      path.moveTo(x, y);
    } else {
      path.lineTo(x, y);
    }
  }
  path.closePath();
  ctx.save();
  ctx.fillStyle = look.skin;
  ctx.fill(path);
  ctx.clip(path);
  // the shadow the head throws down onto it: the head's own outline, dropped and set a little back
  // (a shade darker than the face's own shadow, so a print keeps it as a light tone)
  ctx.translate(-fwd * 0.05 * s, 0.3);
  ctx.fillStyle = mixColor(look.skinShade, look.skinLine, 0.2);
  ctx.fill(T.skin);
  ctx.restore();
  // its edges, inked from under the head and fading out before the collar
  const edgeTo = collar + 0.05;
  const along = (x: (y: number) => number): P[] => ys.filter((y) => y <= edgeTo).map((y): P => [x(y), y]);
  brush(ctx, along(front), { w: [LINE_W * 0.85, LINE_W * 0.8, LINE_W * 0.55, 0], color: look.skinLine });
  brush(ctx, along(back), { w: [LINE_W * 0.85, LINE_W * 0.8, LINE_W * 0.55, 0], color: look.skinLine });
};

// ---------------------------------------------------------------- entry

const toFace = (ctx: Ctx2D) => {
  ctx.translate(0, EYE_LINE);
  ctx.scale(FACE_SCALE, FACE_SCALE);
};

/** What goes behind the body: long hair hanging behind the shoulders, a tail at the back, the neck if no body brings one. */
export const drawTurnBack = (ctx: Ctx2D, look: Look, state: CharState, view: HeadView, sway: number, neck: boolean, opts: TurnOpts) => {
  ctx.save();
  toFace(ctx);
  const fine = fineness(ctx);
  const T = turnedOf(look, view, state, opts, fine);
  const hair = hairLayers(T, sway, fine);
  inked(ctx, hair.back, hair.backEdge, look.hairShade, look.hairLine, LINE_W);
  const tail = tailPath(T, sway);
  if (tail && tail.z < see(T.L, [0, T.b.neck.y, T.b.neck.z])[2]) {
    drawTail(ctx, T, sway);
  }
  if (neck) {
    drawTurnNeck(ctx, T, view);
  }
  ctx.restore();
};

/** The head itself, over the body: ears, skin, the face, the hair over it, a hat. */
export const drawTurnFront = (ctx: Ctx2D, look: Look, state: CharState, view: HeadView, sway: number, opts: TurnOpts) => {
  const { spec } = state;
  ctx.save();
  toFace(ctx);
  const fine = fineness(ctx);
  const T = turnedOf(look, view, state, opts, fine);
  const { b, L } = T;
  const m = modsOf(spec, state, view.yaw);
  const hair = hairLayers(T, sway, fine);
  const headZ = see(L, [0, -0.3, -0.2])[2];
  const bun = bunAt(T);
  const tail = tailPath(T, sway);
  const neckZ = see(L, [0, b.neck.y, b.neck.z])[2];
  // behind the head: the far ear, the inside of the hair, a bun or a peak on the far side
  for (const side of [-1, 1]) {
    if (earFacing(L, side) < 0.3) {
      drawEar(ctx, T, side);
    }
  }
  inked(ctx, hair.under, hair.underEdge, look.hairShade, look.hairLine, LINE_W);
  if (bun && bun.z < headZ) {
    drawBun(ctx, T);
  }
  const brimBehind = Math.cos(view.yaw) < -0.2;
  const fromBehind = Math.cos(view.yaw) < -0.1;
  if (brimBehind) {
    drawHat(ctx, T, "brim", fine);
  }
  // the skin
  inked(ctx, T.skin, T.skinEdge, look.skin, look.skinLine, LINE_W);
  if (look.extras.includes("stubble")) {
    ctx.save();
    ctx.clip(T.skin);
    drawStubble(ctx, T, m, fine);
    ctx.restore();
  }
  for (const side of [-1, 1]) {
    // from behind, the backs of the ears stand out from the head
    if (earFacing(L, side) >= 0.3 || (fromBehind && Math.abs(Math.sin(view.yaw)) < 0.75 && earFacing(L, -side) < 0.3)) {
      drawEar(ctx, T, side);
    }
  }
  // the face, where it is turned to the lens
  if (Math.cos(view.yaw) > -0.05) {
    const blink = (state.time + hash(state.seed) * 3) % 3.4 > 3.26 && !(spec.brow > 0.6 || spec.open > 1.1);
    const yaw = view.yaw;
    const sideOn = ss(0.95, 1.45, Math.abs(yaw));
    const gaze = sgn(yaw) * Math.min(1, Math.abs(yaw) / 0.7) * 0.2;
    const tired = look.extras.includes("tired");
    const ridge = [at2(L, skinAt(b, m, 0, b.nose.top - 0.3)), at2(L, skinAt(b, m, 0, b.nose.top)), at2(L, skinAt(b, m, 0, b.nose.tip))];
    for (const side of [-1, 1]) {
      const near = side * sgn(yaw) < 0 || Math.abs(yaw) < 0.05;
      const f = frameAt(T, m, side * b.eye.x, b.eye.y, -side);
      if (f.facing < -0.05) {
        continue;
      }
      ctx.save();
      ctx.clip(T.skin);
      if (!near && Math.abs(yaw) > 0.25) {
        // the far eye goes behind the bridge of the nose
        const dir = sgn(yaw);
        const [r0, r1, r2] = ridge as [P, P, P];
        ctx.beginPath();
        ctx.moveTo(r0[0], r0[1] - 3);
        trace(ctx, [r0, r1, r2], false);
        ctx.lineTo(r2[0], r2[1] + 3);
        ctx.lineTo(r2[0] + dir * 6, r2[1] + 3);
        ctx.lineTo(r0[0] + dir * 6, r0[1] - 3);
        ctx.closePath();
        ctx.clip();
      }
      const shift = sgn(f.x[0]) * gaze * 5 * 0.2;
      // a wince screws the near eye shut (the one the lens sees best) and narrows the other
      const eyeSpec = spec.wince ? (near ? { ...spec, squint: true } : { ...spec, open: Math.min(spec.open, 0.6) }) : spec;
      drawEye(ctx, T, f, eyeSpec, near ? sideOn : 0, shift, blink, tired);
      if (spec.tears) {
        drawTears(ctx, T, m, side);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.clip(T.skin);
    drawNose(ctx, T, m);
    if (b.old || b.lines > 0.2 || look.extras.includes("aged") || look.extras.includes("tired")) {
      drawAge(ctx, T, m, b.old || b.lines > 0.55, 0.5 + 0.5 * Math.max(b.lines, b.old ? 1 : 0));
    }
    if (spec.blush) {
      drawBlush(ctx, T, m, spec.blush);
    }
    ctx.restore();
    if (look.extras.includes("fullbeard") && rot(L, [0, 0, 1])[2] > -0.2) {
      drawFullBeard(ctx, T, m);
    }
    drawMouthTurned(ctx, T, m, spec, state);
    if (look.extras.includes("glasses")) {
      drawGlasses(ctx, T, m, "arms");
    }
  }
  // the hair over it all
  inked(ctx, hair.over, hair.overEdge, look.hair, look.hairLine, LINE_W);
  ctx.save();
  ctx.clip(hair.over);
  hairLight(ctx, T, sway);
  ctx.restore();
  drawHeadParts(ctx, T, m);
  if (tail && tail.z >= neckZ) {
    drawTail(ctx, T, sway);
  }
  if (bun && bun.z >= headZ) {
    drawBun(ctx, T);
  }
  if (Math.cos(view.yaw) > -0.05) {
    // brows read through the fringe, as they do in a manga face
    ctx.save();
    ctx.clip(T.skin);
    drawBrows(ctx, T, m, spec, 1);
    ctx.restore();
    if (look.extras.includes("glasses")) {
      drawGlasses(ctx, T, m, "rims");
    }
  }
  if (T.hat) {
    drawHat(ctx, T, "crown", fine);
    if (!brimBehind) {
      drawHat(ctx, T, "brim", fine);
    }
  }
  if (spec.swollen) {
    drawThrob(ctx, T, m, spec.swollen);
  }
  ctx.restore();
};
