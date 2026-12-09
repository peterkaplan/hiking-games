import { add, cross, dot, len, madd, mix, mul, norm, rotateAbout, smoothstep, sub, type V3 } from "./math";
import { along, ellipsoid, type Mesh, newMesh, type Paint, roundedPath, tubeAlong } from "./mesh";
import type { Garments } from "./outfit";
import { type Arm3, type HandKind, handFrame, type Leg3 } from "./pose";

/**
 * What moves: arms in their sleeves, hands, legs in their socks or trousers,
 * and shoes. Built each frame from the posed joints, in figure space; the
 * topology is the same every frame, only the points move.
 */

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

/** How far each finger joint closes for each hand, and how far the thumb swings in. */
const CURLS: Record<Exclude<HandKind, "none">, { fingers: [number, number, number]; thumb: number; index?: [number, number, number] }> = {
  open: { fingers: [0.08, 0.06, 0.04], thumb: 0.1 },
  relaxed: { fingers: [0.22, 0.32, 0.2], thumb: 0.3 },
  fist: { fingers: [1.45, 1.55, 1.2], thumb: 1.1 },
  point: { fingers: [1.45, 1.55, 1.2], thumb: 1.0, index: [0.04, 0.03, 0.02] },
};

const hand = (m: Mesh, a: Arm3, size: number, paint: Paint) => {
  if (a.kind === "none") {
    return;
  }
  const { fingers: f, palm: w, thumb: t } = handFrame(a);
  const curl = CURLS[a.kind];
  // closing a finger turns it from the fingers' line toward the palm
  const closeAxis = norm(cross(f, w));
  const k = size;
  const wrist = a.hand;
  // the heel of the hand and the palm: a flattened block, thicker at the heel
  const palmC = madd(wrist, f, 0.21 * k);
  const across = norm(cross(f, w));
  ellipsoid(m, palmC, [across, f, norm(cross(across, f))], [0.18 * k, 0.24 * k, 0.085 * k], paint, 7);
  tubeAlong(m, [madd(wrist, f, -0.16 * k), madd(wrist, f, 0.06 * k)], [0.11 * k, 0.12 * k], paint, { sides: 10 });
  if (a.kind === "relaxed") {
    // a hand at rest: the four fingers lie together as one shape, curled a little, as the drawn hands are
    let dir = f;
    let p = madd(madd(wrist, f, 0.36 * k), w, 0.01 * k);
    const pts: V3[] = [p];
    for (const [j, seg] of [0.17, 0.13, 0.11].entries()) {
      dir = rotateAbout(dir, closeAxis, curl.fingers[j] ?? 0);
      p = madd(p, dir, seg * k);
      pts.push(p);
    }
    tubeAlong(m, pts, [0.19 * k, 0.185 * k, 0.17 * k, 0.14 * k], paint, { sides: 12, aspect: 0.36, up: w, capEnd: 0.08 * k });
  }
  const lengths = [0.95, 1.06, 1.0, 0.8];
  const apart = a.kind === "relaxed" ? 0 : 4;
  for (let i = 0; i < apart; i += 1) {
    const offset = (0.135 - i * 0.09) * k;
    const base = madd(madd(madd(wrist, f, 0.4 * k), t, offset), w, 0.01 * k);
    let dir = rotateAbout(f, w, (i - 1.5) * -0.03 * a.side);
    const pts: V3[] = [base];
    const joints = i === 0 && curl.index ? curl.index : curl.fingers;
    const segs = [0.17, 0.12, 0.1];
    let p = base;
    for (const [j, seg] of segs.entries()) {
      dir = rotateAbout(dir, closeAxis, joints[j] ?? 0);
      p = madd(p, dir, seg * k * (lengths[i] ?? 1));
      pts.push(p);
    }
    // fingers fat enough to lie against each other: the hand reads as one shape, not a claw
    tubeAlong(m, pts, [0.064 * k, 0.062 * k, 0.058 * k, 0.052 * k], paint, { sides: 8, capEnd: 0.05 * k, capStart: 0.03 * k });
  }
  // the thumb comes off the heel of the hand, out and forward of the palm
  const tBase = madd(madd(madd(wrist, f, 0.12 * k), t, 0.15 * k), w, 0.03 * k);
  let tDir = norm(add(add(mul(f, 0.7), mul(t, 0.62)), mul(w, 0.35)));
  const tPts: V3[] = [tBase];
  let tp = tBase;
  for (const seg of [0.17, 0.14]) {
    tDir = rotateAbout(tDir, norm(cross(tDir, w)), curl.thumb * 0.5);
    tDir = norm(madd(tDir, t, -curl.thumb * 0.25));
    tp = madd(tp, tDir, seg * k);
    tPts.push(tp);
  }
  tubeAlong(m, tPts, [0.075 * k, 0.065 * k, 0.055 * k], paint, { sides: 8, capEnd: 0.05 * k });
};

/** One arm in its sleeve, with its cuff and hand. */
export const armMesh = (g: Garments, a: Arm3): Mesh => {
  const m = newMesh();
  const b = g.build;
  const i = a.side < 0 ? 0 : 1;
  const w = b.armW / 2;
  const r = w * g.arm.ease;
  const s = a.shoulder;
  const e = a.elbow;
  const h = a.hand;
  const fore = norm(sub(h, e));
  const lu = len(sub(e, s)) + r * 1.1;
  const lf = len(sub(h, e));
  const bend = bendOf(s, e, h);
  // the sleeve is set into the body: it starts inside the shoulder, so an arm brought forward
  // turns out of the blazer instead of showing the round end of a tube
  const inward = norm([-s[0], 0, -s[2]]);
  const root = madd(add(s, [0, -0.08, 0]), inward, r * 1.1);
  // the elbow is rounded more the further it bends, so the sleeve folds round it instead of through itself
  const path = roundedPath([root, s, e, madd(h, fore, -0.02)], r * (0.9 + bend * 0.7), 0.12);
  const ts = along(path);
  const knee = lu / Math.max(1e-6, lu + lf);
  const radius = profile([
    [0, r * 1.02],
    [knee * 0.45, r * 1.0],
    [knee, r * 0.9],
    [knee + (1 - knee) * 0.3, r * 0.88],
    [1, r * 0.8],
  ]);
  const sleeve = g.arm.sleeve[i] as Paint;
  tubeAlong(
    m,
    path,
    ts.map((t) => radius(t)),
    sleeve,
    // with no hand modelled the sleeve is closed: the joined hands are drawn over its end
    { sides: 16, capStart: r * 0.95, ...(a.kind === "none" ? { capEnd: r * 0.4 } : {}) }
  );
  const cuff = g.arm.cuff?.[i];
  if (cuff) {
    tubeAlong(m, [madd(h, fore, -0.3), madd(h, fore, -0.04)], [r * 0.86, r * 0.84], cuff, { sides: 16 });
  }
  const shirtCuff = g.arm.shirtCuff?.[i];
  if (shirtCuff) {
    tubeAlong(m, [madd(h, fore, -0.12), madd(h, fore, 0.06)], [r * 0.76, r * 0.74], shirtCuff, { sides: 14 });
  }
  hand(m, a, g.male ? 1.36 : 1.16, g.arm.hand[i] as Paint);
  return m;
};

const foot = (m: Mesh, leg: Leg3, paint: Paint, k: number) => {
  const floor = leg.ankle[1] - 0.46;
  const fwd: V3 = [leg.foot[0], 0, leg.foot[2]];
  const at = (d: number, y: number): V3 => {
    const p = madd(leg.ankle, fwd, d * k);
    return [p[0], floor + y * k, p[2]];
  };
  tubeAlong(m, [at(-0.26, 0.17), at(0.05, 0.25), at(0.42, 0.17), at(0.7, 0.12)], [0.2 * k, 0.235 * k, 0.22 * k, 0.13 * k], paint, {
    sides: 14,
    aspect: 0.72,
    up: [0, 1, 0],
    capStart: 0.12 * k,
    capEnd: 0.11 * k,
  });
};

/** Both legs, socks or trouser legs, and shoes. */
export const legMesh = (g: Garments, legs: Leg3[]): Mesh => {
  const m = newMesh();
  const k = g.male ? 1.12 : 1;
  for (const leg of legs) {
    const i = leg.side < 0 ? 0 : 1;
    const top = add(leg.hip, [0, 0.35, 0]);
    const path = roundedPath([top, leg.hip, leg.knee, leg.ankle], 0.5, 0.18);
    const ts = along(path);
    const total = len(sub(leg.hip, top)) + len(sub(leg.knee, leg.hip)) + len(sub(leg.ankle, leg.knee));
    const kneeAt = (len(sub(leg.hip, top)) + len(sub(leg.knee, leg.hip))) / total;
    const trousers = g.leg.trousers?.[i];
    if (trousers) {
      const r = profile([
        [0, 0.76 * k],
        [kneeAt * 0.5, 0.66 * k],
        [kneeAt, 0.52 * k],
        [1, 0.46 * k],
      ]);
      tubeAlong(m, path, ts.map(r), trousers, { sides: 18 });
    } else {
      const r = profile([
        [0, 0.52 * k],
        [kneeAt * 0.55, 0.43 * k],
        [kneeAt, 0.29 * k],
        [kneeAt + (1 - kneeAt) * 0.32, 0.33 * k],
        [1, 0.19 * k],
      ]);
      tubeAlong(m, path, ts.map(r), g.leg.skin[i] as Paint, { sides: 16 });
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
    foot(m, leg, g.leg.shoe[i] as Paint, k * (g.male ? 1 : 0.92));
  }
  return m;
};
