import { add, cross, dot, len, madd, mix, mul, norm, smoothstep, sub, type V3 } from "./math";
import { styleNow } from "../style";
import { along, ellipsoid, framesAlong, markPaint, type Mesh, newMesh, type Paint, roundedPath, sheet, tubeAlong } from "./mesh";
import type { Garments, Pauldron } from "./outfit";
import type { Arm3, Leg3 } from "./pose";
import { heights, spread } from "./shape";

/**
 * What moves: arms in their sleeves, legs in their socks or trousers, and
 * shoes, and the neck under the drawn head. Built each frame from the posed
 * joints, in figure space; the topology is the same every frame, only the
 * points move. Hands are not modelled: the drawn hands are printed on cards
 * at the sleeves' mouths.
 */

/** The neck under a drawn head, in the rig's units in the body's frame: its middle and half width, and the chin's point. */
export type NeckRig = {
  cx: number;
  half: number;
  chinX: number;
  chinY: number;
  /** (a body bowed on its knees, the cel finish) where the neck ends, below the chin, when it is not the collar's height */
  bottom?: number;
};

/** How deep the neck is, front to back, for its width. */
const NECK_DEPTH = 0.72;
/** How far the neck's middle sits behind the torso's: far enough that the shirt's front passes cleanly in front of it. */
const NECK_Z = -0.12;
/** How far below the chin the chin's shadow reaches on the neck: under the chin, and at the neck's sides. */
const NECK_SHADE = { front: 0.6, side: 0.25 } as const;

/** Shadow bias (mesh.ts Mesh.bias) is painted for the cel finish only: the print and the page shade as they did. */
const biasing = () => styleNow() === "cel";

/**
 * Cloth gathered inside a bent joint: within `reach` either side of an elbow or a knee (head radii along the limb)
 * the radius on the inside of the bend dips by up to `depth` of itself in valleys `period` apart, so two or three
 * ridges stand on the outline there and the line pass draws folds that start at it. A straight limb keeps `rest` of
 * them (a sleeve is never quite smooth at the elbow), a fully bent one all. The valleys are deepest inside the bend
 * and run round its sides (`wrap`), fading to nothing on the point of the elbow, so they notch the outline from
 * whichever side the bend is seen.
 */
const FOLD = { reach: 0.42, depth: 0.85, period: 0.27, rest: 0.2, knee: 0.85, wrap: 0.6 } as const;
/** The bias painted (mesh.ts Mesh.bias): under a fold or the armpit, below zero; on a plane facing the key square on, above. */
const BIAS = { under: -0.3, front: 0.2 } as const;

/** Distance along a path from its start, at each of its points. */
const distances = (path: V3[]) => {
  const out = [0];
  for (let i = 1; i < path.length; i += 1) {
    out.push((out[i - 1] ?? 0) + len(sub(path[i] ?? [0, 0, 0], path[i - 1] ?? [0, 0, 0])));
  }
  return out;
};

/** The index of the path point nearest `p`. */
const nearestOn = (path: V3[], p: V3) => {
  let best = 0;
  let d = Number.POSITIVE_INFINITY;
  for (const [i, q] of path.entries()) {
    const e = len(sub(q, p));
    if (e < d) {
      d = e;
      best = i;
    }
  }
  return best;
};

/** `inner` with its part along `t` taken out: the way the inside of a bend faces, across the tube at that point. */
const across = (inner: V3, t: V3): V3 => norm(sub(inner, mul(t, dot(inner, t))));

/**
 * The folds inside a joint, as a TubeOpts shape: `dist` is each ring's distance along the path, `at` the joint's,
 * `inner` the way the inside of the bend faces, `amount` 0 (none) to 1 (deep).
 */
const jointFolds = (tangents: V3[], dist: number[], at: number, inner: V3, amount: number) => (i: number, d: V3) => {
  const s = (dist[i] ?? 0) - at;
  if (amount <= 0 || Math.abs(s) >= FOLD.reach) {
    return 1;
  }
  const facing = Math.max(0, (dot(d, across(inner, tangents[i] ?? [0, -1, 0])) + FOLD.wrap) / (1 + FOLD.wrap));
  // a broad window, so the valley either side of the middle is nearly as deep: two notches read, not one
  const win = 1 - (s / FOLD.reach) ** 4;
  const valley = 0.5 + 0.5 * Math.sin((2 * Math.PI * s) / FOLD.period + 0.9);
  return 1 - amount * FOLD.depth * facing * valley * win;
};

/** A bump `w` wide at `t`: a ring of cloth bunched round the limb. */
const bunch = (t: number, at: number, w: number) => Math.exp(-(((t - at) / w) ** 2));

/**
 * The neck: one flat tone, so its sides are the only lines on it, running from
 * under the jaw down into the collar and widening a little as they go; across
 * its top, the chin's shadow, deepest under the chin and rising to the jaw.
 * It stands in screen space under the head, not turned with the torso, so it
 * meets the drawn jaw whatever the turn; the collar's back stands behind it and
 * the shirt's front in front of it.
 */
export const neckMesh = (g: Garments, n: NeckRig): Mesh => {
  const m = newMesh();
  const top = n.chinY - 0.55;
  const bottom = n.bottom ?? g.build.shoulderY + 0.3;
  const halfAt = (y: number) => n.half * (0.95 + 0.1 * smoothstep(n.chinY, bottom, y));
  const at = (y: number, phi: number): V3 => {
    const h = halfAt(y);
    return [n.cx + h * Math.sin(phi), -y, NECK_Z + h * NECK_DEPTH * Math.cos(phi)];
  };
  // where the chin's shadow ends, round the neck: deepest under the chin and rising toward the ear,
  // gone round the back. The shadow and the skin are one piece in two colours, so no line parts them.
  // (deep: under the chin it reaches 0.6 down the neck and 0.25 at its sides, so most of what shows of a neck under
  // a drawn head is in shadow, as a key animator draws it)
  const lowAt = (phi: number) => {
    const u = (n.cx + n.half * Math.sin(phi) - n.chinX) / (2 * n.half);
    const front = Math.max(n.chinY + NECK_SHADE.side, n.chinY + NECK_SHADE.front - 1.4 * u * u);
    return top + (Math.min(front, bottom - 0.08) - top) * (1 - smoothstep(1.7, 2.3, Math.abs(phi)));
  };
  const phis = spread(-Math.PI, Math.PI, 36).slice(0, 36);
  const band = (from: (phi: number) => number, to: (phi: number) => number, steps: number) =>
    spread(0, 1, steps).map((t) => phis.map((phi) => at(from(phi) + t * (to(phi) - from(phi)), phi)));
  sheet(m, band(() => top, lowAt, 6), g.neck.shadow, true);
  sheet(m, band(lowAt, () => bottom, 10), g.neck.skin, true);
  return m;
};

/** Radii along a limb: `at` is 0 at the top, 1 at the end; `knee` is where the joint falls between. */
const profile = (stops: [number, number][]) => (t: number) => {
  const first = stops[0] ?? [0, 0.1];
  if (t <= first[0]) {
    return first[1];
  }
  for (let i = 1; i < stops.length; i += 1) {
    const a = stops[i - 1] ?? first;
    const b = stops[i] ?? first;
    if (t <= b[0]) {
      const k = smoothstep(0, 1, (t - a[0]) / Math.max(1e-6, b[0] - a[0]));
      return a[1] + (b[1] - a[1]) * k;
    }
  }
  return (stops.at(-1) ?? first)[1];
};

const bendOf = (a: V3, b: V3, c: V3) => {
  const u = norm(sub(b, a));
  const v = norm(sub(c, b));
  return Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
};

/** A fold drawn on the cloth: a thin stroke on the surface, full in the middle and tapering to nothing at both ends. */
const stroke = (m: Mesh, pts: V3[], width: number, color: string) => {
  const n = pts.length;
  if (n < 2) {
    return;
  }
  const radii = pts.map((_, j) => width * Math.sin((Math.PI * (j + 0.35)) / (n - 0.3)) ** 0.7);
  tubeAlong(m, pts, radii, markPaint(color), { sides: 6 });
};

/** The index of the first path point at or past `t` (0..1 along it). */
const indexAt = (ts: number[], t: number) => {
  const j = ts.findIndex((v) => v >= t);
  return j < 0 ? ts.length - 1 : j;
};

/**
 * A pauldron: a cap over the shoulder and lames below it, each a band of a
 * sphere a little wider than the one above so its lower edge stands proud,
 * turned halfway between straight up and the line of the upper arm, so a
 * raised arm lifts it. It covers the outside of the shoulder and stops short
 * of the neck.
 */
const pauldronOn = (m: Mesh, p: Pauldron, a: Arm3, i: number, r: number) => {
  const side = a.side < 0 ? -1 : 1;
  const u = norm(sub(a.elbow, a.shoulder));
  const rest: V3 = norm([side * 0.42, 1, 0]);
  const top = norm(add(mul(u, -0.55), mul(rest, 1)));
  // the frame round the cap's axis: e1 points out over the arm, e2 toward the front
  const out0: V3 = [side, 0, 0];
  const e1 = norm(sub(out0, mul(top, dot(out0, top))));
  const e2 = norm(cross(top, e1));
  const R = r * p.size;
  // the cap sits on the point of the shoulder and out past it, so its top is at the shoulder's line and its edge
  // stands clear of the arm, not over the chest
  const c = madd(madd(a.shoulder, top, R * 0.05), [side, 0, 0], R * 0.45);
  const at = (rad: number, th: number, psi: number): V3 =>
    add(add(madd(c, e1, rad * Math.sin(th) * Math.cos(psi)), mul(e2, rad * Math.sin(th) * Math.sin(psi) * side)), mul(top, rad * Math.cos(th)));
  // round the outside of the shoulder, front and back, not over to the neck
  const psis = spread(-2.25, 2.25, 22);
  const bands: [number, number, number][] = [[0, 1.2, 1]];
  for (let k = 1; k <= p.lames; k += 1) {
    const t0 = 1.05 + (k - 1) * 0.3;
    bands.push([t0, t0 + 0.42, 1 + k * p.flare]);
  }
  for (const [k, [t0, t1, grow]] of bands.entries()) {
    const rows = spread(t0, t1, 6).map((th, j) => {
      // a lame's lower edge kicks out: a lip, so each reads as a hard edge over the next
      const lip = k > 0 && j === 6 ? 1.05 : 1;
      return psis.map((psi) => at(R * grow * lip, th, psi));
    });
    const pair = k % 2 === 0 ? p.pair : p.lame;
    sheet(m, side > 0 ? rows : rows.map((row) => [...row].reverse()), pair[i] as Paint, false);
  }
  if (p.trim) {
    // a rolled edge round the cap's rim
    const rim = psis.map((psi) => at(R * 1.03, 0.95, psi));
    tubeAlong(m, rim, rim.map(() => R * 0.07), p.trim[i] as Paint, { sides: 6 });
  }
  if (p.fin) {
    // the haute-piece: a flange of the plate standing up on the neck side of the cap, to turn a blade from the neck;
    // its top edge arched, highest over the shoulder, and rolled in the trim
    const rise = (psi: number) => R * 0.3 * (1 - 0.65 * (psi / 1.1) ** 2);
    const point = (h: number, psi: number) => {
      const base = at(R * 1.02, 0.5, Math.PI - psi * 0.6);
      return madd(madd(base, top, h * rise(psi)), e1, -h * R * 0.14);
    };
    const psis2 = spread(-1.1, 1.1, 14);
    sheet(m, spread(0, 1, 4).map((h) => psis2.map((psi) => point(h, psi))), p.pair[i] as Paint, false);
    if (p.trim) {
      const edge = psis2.map((psi) => point(1, psi));
      tubeAlong(m, edge, edge.map(() => R * 0.05), p.trim[i] as Paint, { sides: 6 });
    }
  }
};

/** One arm in its sleeve, with its cuff, open at the wrist for the hand, or closed when no hand is drawn there. */
export const armMesh = (g: Garments, a: Arm3, closed: boolean): Mesh => {
  const m = newMesh();
  const b = g.build;
  const i = a.side < 0 ? 0 : 1;
  const r = (b.armW / 2) * g.arm.ease;
  const e = a.elbow;
  const h = a.hand;
  const fore = norm(sub(h, e));
  const bend = bendOf(a.shoulder, e, h);
  // the sleeve is set in below the shoulder's line and starts inside the body, so an arm
  // brought forward turns out of the blazer instead of showing the round end of a tube
  const inward = a.inward ?? norm([-a.shoulder[0], 0, -a.shoulder[2]]);
  const s = madd(add(a.shoulder, [0, -0.1, 0]), inward, 0.06);
  const root = madd(add(s, [0, -0.06, 0]), inward, r * 1.15);
  // the mouth of the sleeve stands a little past the wrist: the hand comes out of it
  const mouth = madd(h, fore, 0.05);
  // under a cuff band the sleeve stops short, so the band alone makes the mouth
  const cuff = g.arm.cuff?.[i];
  // fine enough along its length for the folds at the elbow to be modelled, not aliased
  const path = roundedPath([root, s, e, madd(mouth, fore, cuff ? -0.12 : 0)], r * (0.9 + bend * 0.7), 0.05);
  const ts = along(path);
  const inside = len(sub(s, root));
  const total = inside + len(sub(e, s)) + len(sub(path.at(-1) ?? mouth, e));
  const setIn = inside / total;
  const elbowAt = (inside + len(sub(e, s))) / total;
  const bell = g.arm.bell;
  const bare = Boolean(g.arm.bare);
  // full at the armhole, narrowing to the elbow and the wrist, opening a little at the cuff; a bell sleeve opens
  // from the elbow to a wide mouth
  const radius = bell
    ? profile([
        [0, r * 0.94],
        [setIn, r * 1.04],
        [setIn + (elbowAt - setIn) * 0.5, r * 0.98],
        [elbowAt, r * 0.9],
        [elbowAt + (1 - elbowAt) * 0.5, r * (0.9 + (bell - 0.9) * 0.3)],
        [1, r * bell],
      ])
    : bare
      ? profile([
          [0, r * 0.94],
          [setIn, r * 1.0],
          [setIn + (elbowAt - setIn) * 0.45, r * 0.94],
          [elbowAt, r * 0.78],
          [elbowAt + (1 - elbowAt) * 0.3, r * 0.84],
          [0.95, r * 0.66],
          [1, r * 0.66],
        ])
      : profile([
          [0, r * 0.94],
          [setIn, r * 1.04],
          [setIn + (elbowAt - setIn) * 0.5, r * 0.98],
          [elbowAt, r * 0.9],
          [elbowAt + (1 - elbowAt) * 0.55, r * 0.8],
          [0.95, r * 0.76],
          // under a cuff band the sleeve runs straight in, so it never shows through the band
          [1, cuff ? r * 0.74 : r * 0.84],
        ]);
  // a sleeve's cloth bunches above the cuff in two soft rings (not on a bare arm, nor under a band)
  const bunched = !(bare || bell || cuff);
  const radii = ts.map((t) => radius(t) * (bunched ? 1 + 0.08 * (bunch(t, 0.875, 0.028) + bunch(t, 0.94, 0.024)) : 1));
  const { tangents } = framesAlong(path);
  const dist = distances(path);
  const elbowI = nearestOn(path, e);
  // the inside of the elbow: into the bend when it is bent; straight, the front of the arm turned toward the body
  const into = norm(add(norm(sub(s, e)), norm(sub(h, e))));
  const rest = norm(add(mul(inward, 0.8), [0, 0, 0.6]));
  const inner = norm(mix(rest, Number.isFinite(into[0]) ? into : rest, smoothstep(0.25, 0.9, bend)));
  const amount = bare ? 0 : FOLD.rest + (1 - FOLD.rest) * smoothstep(0.2, 1.4, bend);
  const folds = jointFolds(tangents, dist, dist[elbowI] ?? 0, inner, amount);
  // the shadow bias: under the arm where it is set in, and inside the elbow
  const pitAt = dist[nearestOn(path, s)] ?? 0;
  const under = norm(add(mul(inward, 0.7), [0, -0.7, 0]));
  const bias = biasing()
    ? (k: number, d: V3) => {
        const sk = dist[k] ?? 0;
        const pit = Math.max(0, dot(d, across(under, tangents[k] ?? fore))) * (1 - smoothstep(0.2, 0.75, Math.abs(sk - pitAt)));
        const elbow = Math.max(0, dot(d, across(inner, tangents[k] ?? fore))) * (1 - smoothstep(0.1, FOLD.reach, Math.abs(sk - (dist[elbowI] ?? 0))));
        return BIAS.under * Math.min(1, pit + elbow * (bare ? 0.5 : 1));
      }
    : undefined;
  const shirtCuff = g.arm.shirtCuff?.[i];
  const glove = g.arm.glove;
  // the outermost tube at the mouth takes the lid when the sleeve is closed
  const lid = (last: boolean) => (closed && last ? { capEnd: r * 0.08 } : {});
  const first = m.pos.length / 3;
  const ends = !(cuff || shirtCuff || glove || bell);
  tubeAlong(m, path, radii, g.arm.sleeve[i] as Paint, { sides: 18, capStart: r * 0.9, ...lid(ends), shape: folds, ...(bias ? { bias } : {}) });
  if (bell) {
    // the bell hangs: its under side falls lower toward the mouth, and its lining shows inside the mouth
    const sides = 18;
    const base = first + 3 * sides;
    const down: V3 = [0, -1, 0];
    const lining: V3[][] = [];
    for (let k = 0; k < path.length; k += 1) {
      const t = ts[k] ?? 0;
      const drop = 0.35 * smoothstep(elbowAt, 1, t) ** 2;
      const c = path[k] ?? h;
      const ring: V3[] = [];
      for (let j = 0; j < sides; j += 1) {
        const v = base + k * sides + j;
        const p: V3 = [m.pos[v * 3] ?? 0, m.pos[v * 3 + 1] ?? 0, m.pos[v * 3 + 2] ?? 0];
        const d = norm(sub(p, c));
        const sag = drop * Math.max(0, dot(d, across(down, tangents[k] ?? fore)));
        const q = madd(p, tangents[k] ?? fore, sag);
        m.pos[v * 3] = q[0];
        m.pos[v * 3 + 1] = q[1];
        m.pos[v * 3 + 2] = q[2];
        if (t > elbowAt) {
          ring.push(madd(c, sub(q, c), 0.96));
        }
      }
      if (ring.length) {
        lining.push(ring);
      }
    }
    const shade = g.arm.sleeve[i] as Paint;
    sheet(m, lining, { ...shade, fill: shade.shade, id: shade.id }, true, true);
  }
  if (glove) {
    // a long glove over the bare arm from above the elbow to the hand, a hair proud of it, rolled at its top, and
    // gathered at the wrist
    const from = ts.findIndex((t) => t >= glove.from);
    const sub2 = path.slice(Math.max(0, from));
    const gts = ts.slice(Math.max(0, from));
    const gr = gts.map((t, k) => (radii[from + k] ?? r) * (1.05 + 0.07 * (bunch(t, 0.9, 0.03) + bunch(t, 0.96, 0.025))) + 0.006);
    const gTangents = tangents.slice(Math.max(0, from));
    const gDist = dist.slice(Math.max(0, from));
    const gFolds = jointFolds(gTangents, gDist, dist[elbowI] ?? 0, inner, FOLD.rest + (1 - FOLD.rest) * smoothstep(0.2, 1.4, bend));
    tubeAlong(m, sub2, gr, glove.pair[i] as Paint, { sides: 18, ...lid(true), shape: gFolds, ...(bias ? { bias: (k: number, d: V3) => (bias(k + from, d) ?? 0) } : {}) });
    const top = sub2.slice(0, 3);
    tubeAlong(m, top, top.map((_, k) => (gr[k] ?? r) + 0.02), glove.pair[i] as Paint, { sides: 18 });
  }
  const short = g.arm.short;
  if (short) {
    // a short sleeve over the bare arm: full from the armhole, open at its mouth above the elbow
    const to = Math.max(2, ts.findIndex((t) => t >= short.to));
    const part = path.slice(0, to + 1);
    tubeAlong(
      m,
      part,
      part.map((_, k) => (radii[k] ?? r) * (1.22 + 0.06 * smoothstep(0, to, k)) + 0.012),
      short.pair[i] as Paint,
      { sides: 18, capStart: r * 0.95 }
    );
  }
  if (cuff) {
    // a band round the mouth, a hair proud of the sleeve
    const band: V3[] = [madd(mouth, fore, -0.27), madd(mouth, fore, -0.12), mouth];
    tubeAlong(m, band, [r * 0.86, r * 0.86, r * 0.9], cuff, { sides: 18, ...lid(!shirtCuff) });
  }
  if (shirtCuff) {
    tubeAlong(m, [madd(mouth, fore, -0.1), madd(mouth, fore, 0.05)], [r * 0.72, r * 0.72], shirtCuff, { sides: 16, ...lid(true) });
  }
  const bracer = g.arm.bracer;
  if (bracer) {
    // a hard shell over the forearm, straight at the wrist and flaring toward the elbow
    const wrist = madd(mouth, fore, -0.02);
    const back = madd(wrist, fore, -bracer.length);
    const pts: V3[] = [back, mix(back, wrist, 0.5), wrist];
    tubeAlong(m, pts, [r * (0.95 + bracer.flare), r * 0.95, r * 0.92], bracer.pair[i] as Paint, { sides: 16, ...lid(true) });
  }
  if (g.arm.pauldron) {
    pauldronOn(m, g.arm.pauldron, a, i, r);
  }
  if (bare) {
    return m;
  }
  // the folds a key animator would draw: one across the inside of a bent elbow, one from the armpit
  const onSleeve = (j: number, want: V3, lift: number): V3 => {
    const c = path[j] ?? h;
    const t = tangents[j] ?? fore;
    const d = norm(sub(want, mul(t, dot(want, t))));
    return madd(c, d, (radii[j] ?? r) * folds(j, d) + lift);
  };
  const width = 0.019;
  if (bend > 0.3) {
    const across2 = norm(cross(norm(sub(e, s)), fore));
    const j = indexAt(ts, elbowAt);
    const arc: V3[] = [];
    for (let k = -2; k <= 2; k += 1) {
      const th = k * 0.42;
      arc.push(onSleeve(j, add(mul(into, Math.cos(th)), mul(across2, Math.sin(th))), width * 0.5));
    }
    stroke(m, arc, width * Math.min(1, bend), g.arm.crease);
  }
  const front: V3 = norm(add(mul(inward, 0.55), [0, 0, 0.85]));
  const pit: V3[] = [];
  for (let k = 0; k <= 4; k += 1) {
    const t = setIn + (elbowAt - setIn) * (0.12 + k * 0.08);
    pit.push(onSleeve(indexAt(ts, t), norm(mix(front, [0, 0, 1], k / 4)), width * 0.4));
  }
  stroke(m, pit, width * 0.8, g.arm.crease);
  return m;
};

/** Where a leg's path crosses a height (rig y), with its radius there, or null past its ends. */
const crossing = (path: V3[], radii: number[], yRig: number): [V3, number] | null => {
  for (let j = 1; j < path.length; j += 1) {
    const a = path[j - 1] ?? [0, 0, 0];
    const c = path[j] ?? a;
    const ya = -a[1];
    const yc = -c[1];
    if ((ya - yRig) * (yc - yRig) <= 0 && ya !== yc) {
      const k = (yRig - ya) / (yc - ya);
      return [mix(a, c, k), (radii[j - 1] ?? 0) + ((radii[j] ?? 0) - (radii[j - 1] ?? 0)) * k];
    }
  }
  return null;
};

/** The shadow a hem lays across the top of a leg: a band just below it, a little proud of the leg. */
const hemShadow = (m: Mesh, g: Garments, path: V3[], radii: number[], sides: number) => {
  const hem = g.leg.hem;
  if (!hem) {
    return;
  }
  const pts: V3[] = [];
  const rs: number[] = [];
  for (let k = 0; k <= 6; k += 1) {
    const hit = crossing(path, radii, hem.y - 0.04 + k * 0.07);
    if (hit) {
      pts.push(hit[0]);
      rs.push(hit[1] + 0.022);
    }
  }
  if (pts.length > 1) {
    // as many sides as the leg, so its facets never poke through
    tubeAlong(m, pts, rs, markPaint(hem.shadow), { sides });
  }
};

/** A standing shoe's section, height against width (the cel finish). */
const FLAT_ASPECT = 0.6;
/** In the cel finish a foot no higher than this over its rest, its toe up by less than this (sine), stands flat. */
const FLAT_LIFT = 0.04;
const FLAT_PITCH = 0.3;

/**
 * A shoe: heel, instep, ball and toe along the foot's own direction, its sole flat on the floor. As a TV model sheet
 * draws a shoe, longer than the old stub and shorter than life: about 0.7 of a head (crown of the hair to the chin,
 * 2.4 to 2.8 units) at `k` 0.95, 1.8 units, or 1.9 with the trouser hem breaking over it.
 */
const foot = (m: Mesh, leg: Leg3, paint: Paint, k: number) => {
  // the sole lies along the foot's own direction: flat on the floor, up on the toes in a run, laid back along the floor in a kneel
  const cel = styleNow() === "cel";
  // (in the cel finish a foot down on the floor with its toe level or up, sat or at a heel-strike, stands flat on its
  // sole too: only a foot on its toes, lifted or kneeling, keeps its pitch)
  const level = Math.abs(leg.foot[1]) < 0.03 || (cel && leg.lift < FLAT_LIFT && leg.foot[1] >= 0 && leg.foot[1] < FLAT_PITCH);
  const fwd: V3 = level ? norm([leg.foot[0], 0, leg.foot[2]]) : norm(leg.foot);
  const side = norm(cross(fwd, [0, 1, 0]));
  const up: V3 = level ? [0, 1, 0] : norm(cross(side, fwd));
  // the ankle stands 0.46 over the floor (engine/body.ts): the heel's and the ball's undersides meet the floor whatever the shoe's size
  const at = (d: number, y: number): V3 => madd(madd(leg.ankle, fwd, d * k), up, y * k - 0.05 * k - 0.45);
  if (cel) {
    // (in the cel finish a foot that carries weight is a shoe standing flat: every section's underside on the floor,
    // the toe blunt and broad, never a wedge tapering to a point, which reads from the front as a figure on tiptoe)
    const sections: [number, number][] = [
      [-0.3, 0.25],
      [0.12, 0.29],
      [0.7, 0.28],
      [1.08, 0.23],
    ];
    // (a section of half-width r is r x FLAT_ASPECT tall: its centre that high over the floor)
    // (pitched, on its toes or kneeling, the same blunt shoe lies along the foot)
    const flat = (d: number, r: number) => at(d, level ? 0.05 + r * FLAT_ASPECT + 0.01 / k : 0.05 + r * 0.62);
    tubeAlong(
      m,
      sections.map(([d, r]) => flat(d, r)),
      sections.map(([, r]) => r * k),
      paint,
      { sides: 16, aspect: FLAT_ASPECT, up, capStart: 0.12 * k, capEnd: 0.2 * k }
    );
    return;
  }
  tubeAlong(m, [at(-0.32, 0.2), at(0.1, 0.3), at(0.72, 0.22), at(1.18, 0.13)], [0.24 * k, 0.28 * k, 0.26 * k, 0.15 * k], paint, {
    sides: 16,
    aspect: 0.62,
    up,
    capStart: 0.11 * k,
    capEnd: 0.1 * k,
  });
};

/** Both legs, socks or trouser legs, and shoes. */
export const legMesh = (g: Garments, legs: Leg3[]): Mesh => {
  const m = newMesh();
  const k = g.male ? 1.12 : 1;
  // the hem's shadow is laid at the height the hem hangs standing: a stride or a knee drawn up moves the hem, not the shadow
  const hanging = legs.every((leg) => {
    const t = sub(leg.knee, leg.hip);
    return -t[1] / Math.max(1e-6, len(t)) > Math.cos(0.3);
  });
  const bias = biasing();
  for (const leg of legs) {
    const i = leg.side < 0 ? 0 : 1;
    const top = add(leg.hip, [0, 0.35, 0]);
    const trousers = g.leg.trousers?.[i];
    const shin = norm(sub(leg.ankle, leg.knee));
    // a trouser leg breaks over the shoe: it runs on past the ankle
    const end = trousers ? madd(leg.ankle, shin, 0.15) : leg.ankle;
    const path = roundedPath([top, leg.hip, leg.knee, end], 0.5, 0.06);
    const ts = along(path);
    const total = len(sub(leg.hip, top)) + len(sub(leg.knee, leg.hip)) + len(sub(end, leg.knee));
    const kneeAt = (len(sub(leg.hip, top)) + len(sub(leg.knee, leg.hip))) / total;
    const { tangents } = framesAlong(path);
    const dist = distances(path);
    const kneeI = nearestOn(path, leg.knee);
    const bend = bendOf(leg.hip, leg.knee, leg.ankle);
    // the inside of the knee: into the bend when it is bent, the back of the knee when it is straight
    const into = norm(add(norm(sub(leg.hip, leg.knee)), norm(sub(leg.ankle, leg.knee))));
    const inner = norm(mix([0, 0, -1], Number.isFinite(into[0]) ? into : [0, 0, -1], smoothstep(0.2, 0.8, bend)));
    // the inside of the thigh, toward the other leg, and the front of it
    const midline: V3 = norm([-leg.side, 0, 0]);
    const thighBias = (j: number, d: V3) => {
      const sk = dist[j] ?? 0;
      const t = tangents[j] ?? shin;
      const crotch = Math.max(0, dot(d, across(norm(add(midline, [0, 0.6, 0])), t))) * (1 - smoothstep(0.3, 1.1, sk));
      const knee = Math.max(0, dot(d, across(inner, t))) * (1 - smoothstep(0.1, FOLD.reach, Math.abs(sk - (dist[kneeI] ?? 0))));
      const front = Math.max(0, dot(d, across([0, 0, 1], t))) ** 2 * smoothstep(0.3, 0.9, sk) * (1 - smoothstep((dist[kneeI] ?? 0) * 0.6, dist[kneeI] ?? 0, sk));
      return BIAS.under * Math.min(1, crotch + knee) + BIAS.front * front;
    };
    if (trousers) {
      // full at the seat, taken in to the knee, a little ease over the calf, and wide again at the hem where it
      // breaks over the shoe, gathered in two soft rings above it
      const r = profile([
        [0, 0.74 * k],
        [kneeAt * 0.5, 0.6 * k],
        [kneeAt * 0.94, 0.45 * k],
        [kneeAt + (1 - kneeAt) * 0.3, 0.46 * k],
        [kneeAt + (1 - kneeAt) * 0.8, 0.4 * k],
        [1, 0.44 * k],
      ]);
      const radii = ts.map((t) => r(t) * (1 + 0.06 * (bunch(t, 0.9, 0.025) + bunch(t, 0.955, 0.02))));
      const folds = jointFolds(tangents, dist, dist[kneeI] ?? 0, inner, FOLD.knee * (FOLD.rest + (1 - FOLD.rest) * smoothstep(0.2, 1.4, bend)));
      tubeAlong(m, path, radii, trousers, { sides: 18, shape: folds, ...(bias ? { bias: thighBias } : {}) });
      hemShadow(m, g, path, radii, 18);
    } else {
      // a bare leg: a full thigh, a slim knee, the calf's swell high on the shin, a narrow ankle
      const r = profile([
        [0, 0.55 * k],
        [kneeAt * 0.55, 0.45 * k],
        [kneeAt, 0.27 * k],
        [kneeAt + (1 - kneeAt) * 0.28, 0.37 * k],
        [kneeAt + (1 - kneeAt) * 0.78, 0.2 * k],
        [1, 0.16 * k],
      ]);
      const radii = ts.map(r);
      tubeAlong(m, path, radii, g.leg.skin[i] as Paint, { sides: 16, ...(bias ? { bias: thighBias } : {}) });
      if (hanging) {
        hemShadow(m, g, path, radii, 16);
      }
      const sock = g.leg.sock?.[i];
      if (sock) {
        // the sock runs from the shoe to below the knee, over the calf
        const from = kneeAt + (1 - kneeAt) * (1 - g.leg.sockTop);
        const sub2 = path.filter((_, j) => (ts[j] ?? 0) >= from);
        const subT = ts.filter((t) => t >= from);
        tubeAlong(
          m,
          [mix(leg.knee, leg.ankle, 1 - g.leg.sockTop), ...sub2],
          [r(from) + 0.03, ...subT.map((t) => r(t) + 0.025)],
          sock,
          { sides: 16 }
        );
      }
    }
    const boot = g.leg.boot;
    if (boot) {
      // a boot or a greave: a shell from the ankle up the shin, standing clear of whatever is under it, flaring at the top
      const shinLen = len(sub(leg.ankle, leg.knee));
      const up = norm(sub(leg.knee, leg.ankle));
      const reach = boot.top * shinLen;
      const base = trousers ? 0.46 * k : 0.25 * k;
      const steps = 6;
      const pts: V3[] = [];
      const rs: number[] = [];
      for (let j = 0; j <= steps; j += 1) {
        const t = j / steps;
        pts.push(madd(leg.ankle, up, -0.12 + t * (reach + 0.12)));
        rs.push(base * (1 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.3)) * 0.5) + boot.flare * smoothstep(0.75, 1, t));
      }
      tubeAlong(m, pts, rs, boot.pair[i] as Paint, { sides: 18 });
      if (boot.knee) {
        // a knee cop: a shell over the front of the knee, facing where the knee points
        const thigh = norm(sub(leg.knee, leg.hip));
        const bent = dot(thigh, mul(up, -1)) < 0.96;
        const front: V3 = bent ? norm(add(thigh, mul(up, 1))) : [0, 0, 1];
        const kc = madd(leg.knee, front, base * 0.55);
        const side3 = norm(cross(up, front));
        ellipsoid(m, kc, [side3, norm(cross(front, side3)), front], [base * 1.05, base * 1.1, base * 0.6], boot.knee[i] as Paint, 8);
      }
    }
    foot(m, leg, g.leg.shoe[i] as Paint, 0.95 * (boot ? 1.04 : 1));
  }
  return m;
};
