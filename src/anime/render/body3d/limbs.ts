import { add, cross, dot, len, madd, mix, mul, norm, smoothstep, sub, type V3 } from "./math";
import { along, framesAlong, markPaint, type Mesh, newMesh, type Paint, roundedPath, sheet, tubeAlong } from "./mesh";
import type { Garments } from "./outfit";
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
export type NeckRig = { cx: number; half: number; chinX: number; chinY: number };

/** How deep the neck is, front to back, for its width. */
const NECK_DEPTH = 0.72;
/** How far the neck's middle sits behind the torso's: far enough that the shirt's front passes cleanly in front of it. */
const NECK_Z = -0.12;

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
  const bottom = g.build.shoulderY + 0.3;
  const halfAt = (y: number) => n.half * (0.95 + 0.1 * smoothstep(n.chinY, bottom, y));
  const at = (y: number, phi: number): V3 => {
    const h = halfAt(y);
    return [n.cx + h * Math.sin(phi), -y, NECK_Z + h * NECK_DEPTH * Math.cos(phi)];
  };
  // where the chin's shadow ends, round the neck: deepest under the chin and rising toward the ear,
  // gone round the back. The shadow and the skin are one piece in two colours, so no line parts them.
  const lowAt = (phi: number) => {
    const u = (n.cx + n.half * Math.sin(phi) - n.chinX) / (2 * n.half);
    const front = n.chinY + 0.22 - 0.6 * u * u;
    return top + (front - top) * (1 - smoothstep(1.7, 2.3, Math.abs(phi)));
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
  const path = roundedPath([root, s, e, madd(mouth, fore, cuff ? -0.12 : 0)], r * (0.9 + bend * 0.7), 0.1);
  const ts = along(path);
  const inside = len(sub(s, root));
  const total = inside + len(sub(e, s)) + len(sub(path.at(-1) ?? mouth, e));
  const setIn = inside / total;
  const elbowAt = (inside + len(sub(e, s))) / total;
  // full at the armhole, narrowing to the elbow and the wrist, opening a little at the cuff
  const radius = profile([
    [0, r * 0.94],
    [setIn, r * 1.04],
    [setIn + (elbowAt - setIn) * 0.5, r * 0.98],
    [elbowAt, r * 0.9],
    [elbowAt + (1 - elbowAt) * 0.55, r * 0.8],
    [0.95, r * 0.76],
    // under a cuff band the sleeve runs straight in, so it never shows through the band
    [1, cuff ? r * 0.74 : r * 0.84],
  ]);
  const radii = ts.map(radius);
  const shirtCuff = g.arm.shirtCuff?.[i];
  // the outermost tube at the mouth takes the lid when the sleeve is closed
  const lid = (last: boolean) => (closed && last ? { capEnd: r * 0.08 } : {});
  tubeAlong(m, path, radii, g.arm.sleeve[i] as Paint, { sides: 18, capStart: r * 0.9, ...lid(!(cuff || shirtCuff)) });
  if (cuff) {
    // a band round the mouth, a hair proud of the sleeve
    const band: V3[] = [madd(mouth, fore, -0.27), madd(mouth, fore, -0.12), mouth];
    tubeAlong(m, band, [r * 0.86, r * 0.86, r * 0.9], cuff, { sides: 18, ...lid(!shirtCuff) });
  }
  if (shirtCuff) {
    tubeAlong(m, [madd(mouth, fore, -0.1), madd(mouth, fore, 0.05)], [r * 0.72, r * 0.72], shirtCuff, { sides: 16, ...lid(true) });
  }
  // the folds a key animator would draw: one across the inside of a bent elbow, one from the armpit
  const { tangents } = framesAlong(path);
  const onSleeve = (j: number, want: V3, lift: number): V3 => {
    const c = path[j] ?? h;
    const t = tangents[j] ?? fore;
    const d = norm(sub(want, mul(t, dot(want, t))));
    return madd(c, d, (radii[j] ?? r) + lift);
  };
  const width = 0.019;
  if (bend > 0.3) {
    const into = norm(add(norm(sub(s, e)), norm(sub(h, e))));
    const across = norm(cross(norm(sub(e, s)), fore));
    const j = indexAt(ts, elbowAt);
    const arc: V3[] = [];
    for (let k = -2; k <= 2; k += 1) {
      const th = k * 0.42;
      arc.push(onSleeve(j, add(mul(into, Math.cos(th)), mul(across, Math.sin(th))), width * 0.5));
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

const foot = (m: Mesh, leg: Leg3, paint: Paint, k: number) => {
  // the sole lies along the foot's own direction: flat on the floor, up on the toes in a run, laid back along the floor in a kneel
  const level = Math.abs(leg.foot[1]) < 0.03;
  const fwd: V3 = level ? norm([leg.foot[0], 0, leg.foot[2]]) : norm(leg.foot);
  const across = norm(cross(fwd, [0, 1, 0]));
  const up: V3 = level ? [0, 1, 0] : norm(cross(across, fwd));
  const at = (d: number, y: number): V3 => madd(madd(leg.ankle, fwd, d * k), up, y * k - 0.46);
  tubeAlong(m, [at(-0.26, 0.17), at(0.05, 0.25), at(0.42, 0.17), at(0.7, 0.12)], [0.2 * k, 0.235 * k, 0.22 * k, 0.13 * k], paint, {
    sides: 14,
    aspect: 0.72,
    up,
    capStart: 0.12 * k,
    capEnd: 0.11 * k,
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
  for (const leg of legs) {
    const i = leg.side < 0 ? 0 : 1;
    const top = add(leg.hip, [0, 0.35, 0]);
    const path = roundedPath([top, leg.hip, leg.knee, leg.ankle], 0.5, 0.18);
    const ts = along(path);
    const total = len(sub(leg.hip, top)) + len(sub(leg.knee, leg.hip)) + len(sub(leg.ankle, leg.knee));
    const kneeAt = (len(sub(leg.hip, top)) + len(sub(leg.knee, leg.hip))) / total;
    const trousers = g.leg.trousers?.[i];
    if (trousers) {
      // full at the seat, taken in to the knee, a little ease over the calf, narrowing to the ankle
      const r = profile([
        [0, 0.74 * k],
        [kneeAt * 0.5, 0.6 * k],
        [kneeAt * 0.94, 0.45 * k],
        [kneeAt + (1 - kneeAt) * 0.3, 0.46 * k],
        [1, 0.38 * k],
      ]);
      const radii = ts.map(r);
      tubeAlong(m, path, radii, trousers, { sides: 18 });
      hemShadow(m, g, path, radii, 18);
    } else {
      const r = profile([
        [0, 0.52 * k],
        [kneeAt * 0.55, 0.43 * k],
        [kneeAt, 0.29 * k],
        [kneeAt + (1 - kneeAt) * 0.32, 0.33 * k],
        [1, 0.19 * k],
      ]);
      const radii = ts.map(r);
      tubeAlong(m, path, radii, g.leg.skin[i] as Paint, { sides: 16 });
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
    foot(m, leg, g.leg.shoe[i] as Paint, k * (g.male ? 1 : 0.92));
  }
  return m;
};
