import { type DragonPose, dragonAt } from "../engine/dragon";
import { H, W } from "../engine/layout";
import type { Shot } from "../engine/types";
import { clamp, easeOutCubic, lerp, TAU } from "../engine/util";

/**
 * THE DRAGON, drawn. A jointed figure in flat tones with a hard shade and an ink line, as the cast is: a body, a neck
 * and a tail that bend, a head with a jaw, two wings, four legs. It is built in metres with its feet on the ground
 * under its middle, facing its front (+x), and laid into the frame facing left, as big as its framing needs
 * (engine/dragon.ts says what it is doing). Its fire, its roar, the dust it raises, the sweep of its tail and the
 * fires it leaves on the road are drawn here too.
 */

type Ctx2D = CanvasRenderingContext2D;
type V = [number, number];

/** Where the lens sees a point of the set (frame px), or null behind it. */
export type Seen = (p: [number, number, number]) => { x: number; y: number } | null;

/** What the dragon needs of the shot's lens: where it sees a point, where it stands and which way it looks. */
export type DragonView = { seen: Seen; pos: [number, number, number]; target: [number, number, number] };

type Pal = {
  body: string;
  shade: string;
  belly: string;
  bellyShade: string;
  wing: string;
  wingLit: string;
  bone: string;
  ink: string;
  rim: string | null;
  eye: string;
  mouth: string;
  dust: string;
};

const DAY: Pal = {
  body: "#4a4460",
  shade: "#2e2a44",
  belly: "#d8b888",
  bellyShade: "#a88660",
  wing: "#8a3248",
  wingLit: "#b8485a",
  bone: "#efe4cc",
  ink: "#181424",
  rim: null,
  eye: "#ffc02e",
  mouth: "#5a1420",
  dust: "#e6d8c0",
};

/** Under the red sky: nearly black against it, its edges lit by the low red sun, the wings' skin the sky's own red. */
const RED: Pal = {
  body: "#2c2030",
  shade: "#1a1220",
  belly: "#9a6448",
  bellyShade: "#6a3e32",
  wing: "#6a1c22",
  wingLit: "#a83228",
  bone: "#e8c8a8",
  ink: "#0c080e",
  rim: "#ff8a5c",
  eye: "#ffd84a",
  mouth: "#4a0c12",
  dust: "#b86a50",
};

const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]];
const mixV = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const rot = (p: V, about: V, a: number): V => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = p[0] - about[0];
  const y = p[1] - about[1];
  return [about[0] + x * c - y * s, about[1] + x * s + y * c];
};
const bez = (a: V, b: V, c: V, d: V, t: number): V => {
  const u = 1 - t;
  return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]];
};

/** A line through points, rounded: each a corner the line passes near. */
const spline = (pts: V[], per = 8): V[] => {
  const out: V[] = [];
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))] as V;
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < per; k += 1) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(at(pts.length - 1));
  return out;
};

/** A limb along a line of points, `r(t)` thick: its back (the side to the left going along it) and its underside. */
const tube = (line: V[], r: (t: number) => number) => {
  const top: V[] = [];
  const bot: V[] = [];
  for (let i = 0; i < line.length; i += 1) {
    const a = line[Math.max(0, i - 1)] as V;
    const b = line[Math.min(line.length - 1, i + 1)] as V;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n: V = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const p = line[i] as V;
    const rr = r(i / (line.length - 1));
    top.push([p[0] + n[0] * rr, p[1] + n[1] * rr]);
    bot.push([p[0] - n[0] * rr, p[1] - n[1] * rr]);
  }
  return { top, bot };
};

/** The painter: metres to the frame, and pieces in flat tones with a line. */
const painter = (ctx: Ctx2D, ox: number, oy: number, s: number, pal: Pal) => {
  const T = (p: V): V => [ox - p[0] * s, oy - p[1] * s];
  const lw = clamp(s * 0.032, 2.2, 7);
  const trace = (pts: V[], close = true) => {
    ctx.beginPath();
    for (const [i, p] of pts.entries()) {
      const [x, y] = T(p);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    if (close) {
      ctx.closePath();
    }
  };
  const line = (pts: V[], color = pal.ink, width = lw) => {
    trace(pts, false);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
  };
  /** A piece: its fill, its shade where `shade` lies over it, the light along `lit`, its line. */
  const piece = (pts: V[], fill: string, shade?: { pts: V[]; color: string }, lit?: V[], outline = true) => {
    trace(pts);
    ctx.fillStyle = fill;
    ctx.fill();
    if (shade || (lit && pal.rim)) {
      ctx.save();
      trace(pts);
      ctx.clip();
      if (shade) {
        trace(shade.pts);
        ctx.fillStyle = shade.color;
        ctx.fill();
      }
      if (lit && pal.rim) {
        line(lit, pal.rim, Math.max(4, s * 0.26));
      }
      ctx.restore();
    }
    if (outline) {
      trace(pts);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = lw;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  };
  const disc = (c: V, r: number, fill: string, outline = false) => {
    const [x, y] = T(c);
    ctx.beginPath();
    ctx.arc(x, y, r * s, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  };
  return { T, lw, trace, line, piece, disc };
};

type Paint = ReturnType<typeof painter>;

/** A leg: two tapering lengths and a clawed foot, `dark` for the pair on its far side. */
const leg = (p: Paint, pal: Pal, a: V, b: V, c: V, d: V, thick: number, dark: boolean) => {
  const fill = dark ? pal.shade : pal.body;
  const seg = (from: V, to: V, r0: number, r1: number) => {
    const t = tube(spline([from, mixV(from, to, 0.5), to], 4), (k) => lerp(r0, r1, k));
    const pts = [...t.top, ...t.bot.reverse()];
    p.disc(from, r0, fill, true);
    p.piece(pts, fill, dark ? undefined : { pts: [...t.bot, ...t.bot.map((q): V => [q[0], q[1] - 3]).reverse()], color: pal.shade });
  };
  seg(a, b, thick, thick * 0.66);
  seg(b, c, thick * 0.62, thick * 0.4);
  // the foot, and three claws
  const foot: V[] = [add(c, [-0.3, 0.1]), add(c, [0.25, 0.25]), add(d, [0.5, 0.42]), add(d, [0.95, 0.12]), add(d, [0.9, 0]), add(c, [-0.4, 0])];
  p.piece(foot, fill);
  for (const k of [0, 1, 2]) {
    const base = add(d, [0.5 + k * 0.2, 0.3 - k * 0.1]);
    p.piece([base, add(base, [0.22, -0.1]), add(base, [0.62, -0.3 + k * 0.04]), add(base, [0.05, -0.3 + k * 0.04])], pal.bone);
  }
};

/** A wing: its arm, its three fingers and the skin between them, spread by `k`, beaten by `flap`. */
const wing = (p: Paint, pal: Pal, root: V, k: number, flap: number, dark: boolean, torn: boolean) => {
  const at = (folded: V, spread: V): V => rot(add(root, mixV(folded, spread, k)), root, flap * 0.4 * k);
  const w1 = at([-1.5, 1.2], [-0.5, 2.6]);
  const w2 = at([-3.4, 1.0], [0.5, 4.7]);
  const t1 = at([-5.0, 0.1], [-1.5, 6.9]);
  const t2 = at([-4.6, -0.9], [-4.4, 5.9]);
  const t3 = at([-3.6, -1.5], [-5.9, 3.3]);
  const join = at([-1.8, -0.9], [-2.9, -0.5]);
  const mid = (a: V, b: V, pull: number): V => mixV(mixV(a, b, 0.5), w1, pull);
  const skin: V[] = [root, w1, w2, t1, ...spline([t1, mid(t1, t2, 0.3), t2], 5), ...spline([t2, mid(t2, t3, 0.34), t3], 5), ...spline([t3, mid(t3, join, 0.3), join], 5)];
  const inner: V[] = [w1, w2, mixV(w2, t2, 0.72), mixV(w1, t3, 0.6), mixV(root, join, 0.5)];
  p.piece(skin, dark ? pal.shade : pal.wing, dark ? undefined : { pts: inner, color: pal.wingLit });
  // the arm and the fingers over the skin
  const bone = dark ? pal.ink : pal.body;
  const width = Math.max(3, p.lw * 2.4);
  for (const [a, b] of [
    [root, w1],
    [w1, w2],
    [w2, t1],
    [w2, t2],
    [w2, t3],
  ] as [V, V][]) {
    p.line([a, b], pal.ink, width + p.lw * 1.6);
    p.line([a, b], bone, width);
  }
  // the claw at the wrist
  p.piece([add(w2, [0.1, 0.1]), add(w2, [0.75, 0.75]), add(w2, [0.35, -0.05])], pal.bone);
  if (torn && !dark) {
    // a tear in the skin, stitched, and a plaster over the worst of it
    const c = mixV(mixV(w2, t2, 0.55), mixV(w1, t3, 0.5), 0.5);
    p.line([add(c, [-0.9, 0.9]), add(c, [-0.3, 0.35]), add(c, [-0.5, -0.1]), add(c, [0.3, -0.7])], pal.ink, p.lw * 2.2);
    for (const [dx, dy] of [
      [-0.75, 0.72],
      [-0.42, 0.14],
      [-0.1, -0.38],
    ] as const) {
      p.line([add(c, [dx - 0.22, dy - 0.16]), add(c, [dx + 0.22, dy + 0.16])], pal.bone, p.lw * 1.3);
    }
    const q = add(c, [0.55, 0.5]);
    for (const a of [0.6, -0.6]) {
      const dx = Math.cos(a) * 0.62;
      const dy = Math.sin(a) * 0.62;
      const nx = -Math.sin(a) * 0.17;
      const ny = Math.cos(a) * 0.17;
      p.piece([add(q, [-dx + nx, -dy + ny]), add(q, [dx + nx, dy + ny]), add(q, [dx - nx, dy - ny]), add(q, [-dx - nx, -dy - ny])], "#f6ead6");
    }
  }
};

/** Spines along a back: a triangle at each step along `top`, `high` at the first, falling to the last. */
const spines = (p: Paint, pal: Pal, top: V[], every: number, high: (t: number) => number) => {
  for (let i = every; i + every < top.length; i += every) {
    const a = top[i - 1] as V;
    const b = top[i + 1] as V;
    const m = top[i] as V;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n: V = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const h = high(i / (top.length - 1));
    // (raked back: the tip leans toward the tail)
    const tip: V = [m[0] + n[0] * h - ((b[0] - a[0]) / len) * h * 0.55, m[1] + n[1] * h - ((b[1] - a[1]) / len) * h * 0.55];
    p.piece([a, tip, b], pal.bone);
  }
};

/** The head: where it joins the neck at `hb`, its snout along `ang`. Returns where the fire leaves the mouth. */
const head = (p: Paint, pal: Pal, hb: V, ang: number, pose: DragonPose) => {
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  const L = (u: number, v: number): V => [hb[0] + u * c - v * sn, hb[1] + u * sn + v * c];
  const hinge = L(0.35, -0.12);
  const open = pose.jaw * 0.62;
  const J = (u: number, v: number): V => rot(L(u, v), hinge, -open);
  // the far horn, behind the skull
  p.piece(spline([L(0.3, 0.55), L(-0.7, 1.1), L(-1.7, 1.25), L(-2.3, 1.75), L(-1.5, 0.95), L(-0.5, 0.6), L(0.0, 0.3)], 4), pal.bellyShade);
  // the lower jaw, its inside, its teeth
  const jaw: V[] = [J(0.3, -0.05), J(1.2, -0.1), J(2.2, -0.08), J(2.34, -0.2), J(2.1, -0.4), J(1.1, -0.58), J(0.2, -0.7), J(-0.25, -0.45)];
  if (pose.jaw > 0.05) {
    // the mouth behind the teeth, lit by the fire rising in it
    const inside: V[] = [L(0.35, -0.1), L(2.25, -0.04), J(2.25, -0.1), J(0.35, -0.1)];
    p.piece(inside, pose.glow > 0.05 ? `rgb(${Math.round(lerp(90, 255, pose.glow))},${Math.round(lerp(20, 170, pose.glow))},${Math.round(lerp(32, 40, pose.glow))})` : pal.mouth, undefined, undefined, false);
    // the tongue
    p.piece(spline([J(0.5, -0.12), J(1.2, 0.02), J(1.9, -0.02), J(1.25, -0.1)], 4), "#c0384a", undefined, undefined, false);
  }
  p.piece(jaw, pal.body, { pts: [J(-0.3, -0.34), J(2.4, -0.3), J(2.4, -0.9), J(-0.3, -0.9)], color: pal.shade });
  for (let i = 0; i < 6; i += 1) {
    const u = 0.95 + i * 0.24;
    const tall = i === 5 ? 0.3 : 0.17;
    p.piece([J(u - 0.09, -0.09), J(u, -0.09 + tall), J(u + 0.09, -0.09)], pal.bone);
  }
  // the skull: brow, snout, the corner of the mouth
  const skull: V[] = [L(-0.3, 0.15), L(-0.05, 0.62), L(0.5, 0.8), L(0.95, 0.74), L(1.2, 0.52), L(1.7, 0.44), L(2.08, 0.46), L(2.36, 0.26), L(2.4, 0.0), L(2.25, -0.06), L(1.2, -0.1), L(0.35, -0.12), L(-0.2, -0.3)];
  p.piece(skull, pal.body, { pts: [L(-0.4, 0.12), L(0.9, 0.2), L(2.5, 0.1), L(2.5, -0.4), L(-0.4, -0.4)], color: pal.shade }, [L(-0.05, 0.62), L(0.5, 0.8), L(0.95, 0.74), L(1.2, 0.52), L(1.7, 0.44), L(2.08, 0.46), L(2.36, 0.26)]);
  for (let i = 0; i < 7; i += 1) {
    const u = 0.8 + i * 0.22;
    const tall = i === 6 ? 0.34 : i % 2 === 0 ? 0.2 : 0.15;
    p.piece([L(u - 0.09, -0.08), L(u + 0.02, -0.08 - tall), L(u + 0.1, -0.08)], pal.bone);
  }
  // the nostril, and smoke out of it
  p.piece([L(2.06, 0.3), L(2.2, 0.26), L(2.14, 0.18)], pal.ink, undefined, undefined, false);
  // the cheek's spikes
  for (const [u, v, len] of [
    [-0.15, -0.1, 0.7],
    [-0.2, 0.2, 0.85],
    [-0.1, -0.35, 0.5],
  ] as const) {
    p.piece([L(u, v + 0.13), L(u - len, v + 0.05 - (v < 0 ? 0.25 : -0.1)), L(u, v - 0.13)], pal.bone);
  }
  // the eye under its brow
  const e = L(0.98, 0.38);
  if (pose.eye === "shut") {
    p.line([L(0.78, 0.36), L(0.98, 0.3), L(1.2, 0.36)], pal.ink, p.lw * 1.3);
  } else if (pose.eye === "dead") {
    p.line([L(0.82, 0.5), L(1.14, 0.26)], pal.ink, p.lw * 1.5);
    p.line([L(0.82, 0.26), L(1.14, 0.5)], pal.ink, p.lw * 1.5);
  } else if (pose.eye === "meek") {
    p.disc(e, 0.21, "#fff8ea", true);
    p.disc(add(e, [0.05 * c, -0.04]), 0.13, "#2a1a14");
    p.disc(add(e, [0.1, 0.07]), 0.045, "#ffffff");
    // a worried brow, up at the middle
    p.line([L(0.7, 0.56), L(1.25, 0.74)], pal.ink, p.lw * 1.6);
  } else {
    const wide = pose.eye === "wide" ? 1.25 : 1;
    const almond: V[] = [L(0.74, 0.34), L(0.95, 0.38 + 0.12 * wide), L(1.24, 0.42), L(1.0, 0.3 - 0.03 * wide)];
    p.piece(almond, pal.eye);
    p.piece([L(0.99, 0.31), L(1.03, 0.4 + 0.06 * wide), L(1.06, 0.31)], pal.ink, undefined, undefined, false);
    // the brow's ridge, down toward the snout: a scowl
    p.piece([L(0.5, 0.82), L(1.32, 0.52), L(1.24, 0.42), L(0.62, 0.62)], pal.shade);
  }
  // the near horn, swept back and up, ridged
  const horn = spline([L(0.42, 0.74), L(-0.5, 1.2), L(-1.5, 1.45), L(-2.5, 2.15)], 5);
  const hornT = tube(horn, (t) => 0.22 * (1 - t) ** 0.8 + 0.01);
  p.piece([...hornT.top, ...hornT.bot.slice().reverse()], pal.bone, { pts: [...hornT.bot, ...horn.slice().reverse()], color: pal.bellyShade });
  for (let i = 2; i < horn.length - 2; i += 2) {
    p.line([hornT.top[i] as V, horn[i] as V], pal.bellyShade, p.lw * 0.7);
  }
  return { mouth: mixV(L(2.1, -0.1), J(2.1, -0.1), 0.5), throat: mixV(L(0.9, -0.1), J(0.9, -0.1), 0.5), aim: ang - open * 0.5, centre: L(1.0, 0.1) };
};

/** Everything of the dragon's body, back to front. Returns where its mouth and its feet are (metres). */
const body = (p: Paint, pal: Pal, pose: DragonPose, time: number) => {
  const low = pose.crouch * 1.5;
  const y0 = pose.lift;
  const up = (q: V): V => [q[0], q[1] + y0];
  const sway = Math.sin(time * 1.3) * (pose.eye === "dead" ? 0 : 1);
  const shoulder: V = up([1.9, 4.0 - low]);
  const rump: V = up([-3.0, 3.1 - low]);
  const dangle = y0 > 0.3 ? 0.55 : pose.crouch;
  const J = (stand: V, down: V): V => up(mixV(stand, down, dangle));
  const foot = (x: number): V => [x, y0 > 0.3 ? y0 - 0.2 : 0];
  // the far wing, the far legs
  wing(p, pal, up([1.3, 4.7 - low]), pose.wing, pose.flap, true, false);
  leg(p, pal, J([2.3, 2.7], [2.3, 1.3]), J([1.7, 1.3], [1.1, 1.0]), J([2.5, 0.55], [2.4, 0.3]), foot(3.2), 0.6, true);
  leg(p, pal, J([-1.2, 2.8], [-1.2, 1.5]), J([-0.1, 1.4], [0.2, 1.3]), J([-1.8, 0.9], [-1.8, 0.45]), foot(-0.9), 0.75, true);
  // the tail: back from the rump, down to the ground, round toward its front
  const tailLine = spline(
    [rump, add(rump, [-1.9, -0.3]), [-6.1 + sway * 0.15, Math.max(0.5, 1.3 - low * 0.4) + y0], [-5.5 + sway * 0.3, 0.36 + y0], [-3.9 + sway * 0.45, 0.3 + y0], [-2.5 + sway * 0.6, 0.75 + y0 + sway * 0.1]],
    7
  );
  const tail = tube(tailLine, (t) => 1.05 * (1 - t) ** 0.8 + 0.05);
  // (going back along it, the left side is its underside)
  p.piece([...tail.top, ...tail.bot.slice().reverse()], pal.body, { pts: [...tail.top, ...tailLine.slice().reverse()], color: pal.shade }, tail.bot);
  spines(p, pal, tail.bot.slice().reverse(), 4, (t) => 0.1 + 0.42 * t);
  // the blade at its tip
  const tip = tailLine.at(-1) as V;
  p.piece([add(tip, [-0.1, -0.2]), add(tip, [0.9, 0.5]), add(tip, [0.2, 0.75]), add(tip, [-0.15, 0.25])], pal.bone);
  // the body
  const trunk = spline(
    [
      up([2.7, 3.2 - low]),
      up([2.0, 4.6 - low]),
      up([0.0, 4.85 - low]),
      up([-2.3, 4.1 - low]),
      up([-3.5, 3.1 - low]),
      up([-2.7, 1.95 - low * 0.75]),
      up([-0.4, 1.5 - low * 0.72]),
      up([1.9, 1.75 - low * 0.75]),
      up([2.7, 3.2 - low]),
    ],
    6
  );
  const under: V[] = [up([3.2, 2.9 - low]), up([0.5, 2.6 - low]), up([-3.8, 3.3 - low]), up([-3.8, 0]), up([3.2, 0])];
  p.piece(trunk, pal.body, { pts: under, color: pal.shade }, [up([2.0, 4.6 - low]), up([0.0, 4.85 - low]), up([-2.3, 4.1 - low]), up([-3.5, 3.1 - low])]);
  // the plates of its belly, chest to hip
  const belly = spline([up([2.5, 2.5 - low]), up([1.8, 1.8 - low * 0.75]), up([-0.4, 1.52 - low * 0.72]), up([-2.4, 1.9 - low * 0.75])], 6);
  const plates = tube(belly, () => 0.34);
  p.piece([...plates.top, ...plates.bot.slice().reverse()], pal.belly, { pts: [...plates.bot, ...belly.slice().reverse()], color: pal.bellyShade });
  for (let i = 2; i < belly.length - 1; i += 2) {
    p.line([plates.top[i] as V, plates.bot[i] as V], pal.ink, p.lw * 0.7);
  }
  // scales on the flank: rows of small hooks
  if (p.lw > 3) {
    for (let r = 0; r < 3; r += 1) {
      for (let i = 0; i < 9; i += 1) {
        const x = -2.6 + i * 0.52 + (r % 2) * 0.26;
        const y = 3.9 - r * 0.5 - low + y0 - Math.abs(x) * 0.08;
        p.line([[x - 0.14, y + 0.08], [x, y - 0.06], [x + 0.14, y + 0.08]], pal.shade, p.lw * 0.8);
      }
    }
  }
  spines(p, pal, [up([1.6, 4.72 - low]), up([0.9, 4.82 - low]), up([0.2, 4.86 - low]), up([-0.5, 4.78 - low]), up([-1.2, 4.6 - low]), up([-1.9, 4.34 - low]), up([-2.6, 3.95 - low]), up([-3.1, 3.5 - low])].reverse(), 1, () => 0.5);
  // the near legs
  leg(p, pal, J([-2.0, 2.8], [-2.0, 1.5]), J([-0.9, 1.4], [-0.6, 1.3]), J([-2.6, 0.9], [-2.6, 0.45]), foot(-1.7), 0.85, false);
  leg(p, pal, J([1.5, 2.7], [1.5, 1.4]), J([0.9, 1.3], [0.3, 1.0]), J([1.7, 0.55], [1.6, 0.3]), foot(2.4), 0.68, false);
  // the near wing
  wing(p, pal, up([0.6, 4.6 - low]), pose.wing, pose.flap, false, pose.meek);
  // the neck, from the shoulder to the head
  const ang = pose.head;
  const hb: V = [shoulder[0] + pose.neckX, shoulder[1] + pose.neckY];
  const c1: V = add(shoulder, [0.9 + pose.crouch * 0.7, 1.5 - pose.crouch * 1.5]);
  const c2: V = [hb[0] - Math.cos(ang) * 1.5, hb[1] - Math.sin(ang) * 1.5];
  const neckLine: V[] = [];
  for (let i = 0; i <= 18; i += 1) {
    neckLine.push(bez(shoulder, c1, c2, hb, i / 18));
  }
  const neck = tube(neckLine, (t) => lerp(1.08, 0.62, t));
  p.piece([...neck.top, ...neck.bot.slice().reverse()], pal.body, { pts: [...neck.bot, ...neckLine.slice().reverse()], color: pal.shade }, neck.top);
  // the plates down its throat, lit from inside as the fire rises
  const throat = tube(neckLine, (t) => lerp(1.08, 0.62, t));
  const inner = tube(neckLine, (t) => lerp(1.08, 0.62, t) * 0.45);
  const glow = pose.glow;
  const plateFill = glow > 0.02 ? `rgb(${Math.round(lerp(216, 255, glow))},${Math.round(lerp(184, 150, glow))},${Math.round(lerp(136, 40, glow))})` : pal.belly;
  p.piece([...throat.bot, ...inner.bot.slice().reverse()], plateFill);
  for (let i = 1; i < neckLine.length - 1; i += 2) {
    p.line([throat.bot[i] as V, inner.bot[i] as V], pal.ink, p.lw * 0.7);
  }
  spines(p, pal, neck.top.slice().reverse(), 2, (t) => 0.24 + 0.3 * t);
  const h = head(p, pal, hb, ang, pose);
  return { ...h, feet: [0, y0] as V };
};

/** A tongue of flame from `from` along `ang` (frame px, radians, 0 to the right), `len` long, opening by `spread`. */
const flame = (ctx: Ctx2D, from: V, ang: number, len: number, spread: number, time: number, seed: number, colors: string[]) => {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  for (const [k, color] of colors.entries()) {
    const kk = 1 - k * 0.24;
    const L = len * (1 - k * 0.1);
    const half = spread * kk;
    const side = (sign: number): V[] => {
      const pts: V[] = [];
      for (let i = 0; i <= 18; i += 1) {
        const t = i / 18;
        const lick = 1 + 0.22 * Math.sin(t * 15 - time * 17 + seed + sign * 1.7 + k) + 0.12 * Math.sin(t * 31 - time * 29 + seed * 2);
        const w = (8 + t ** 0.85 * L * Math.tan(half) * lick) * (t > 0.86 ? 1 - ((t - 0.86) / 0.14) ** 2 * 0.75 : 1);
        pts.push([from[0] + c * t * L - s * sign * w, from[1] + s * t * L + c * sign * w]);
      }
      return pts;
    };
    const a = side(1);
    const b = side(-1).reverse();
    ctx.beginPath();
    for (const [i, q] of [...a, ...b].entries()) {
      if (i === 0) {
        ctx.moveTo(q[0], q[1]);
      } else {
        ctx.lineTo(q[0], q[1]);
      }
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
};

const FIRE = ["#e8320c", "#ff7a14", "#ffc23a", "#fff6c8"];

/** One tongue of fire standing on (x, y): `w` wide at the foot, `h` high, leaning, licking. */
const tongue = (ctx: Ctx2D, x: number, y: number, w: number, h: number, lean: number, lick: number, color: string) => {
  const tip: V = [x + lean * h, y - h];
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w * 1.05, y - h * 0.35, x - w * 0.25 + lick * w, y - h * 0.55, tip[0], tip[1]);
  ctx.bezierCurveTo(x + w * 0.5 + lick * w, y - h * 0.6, x + w * 1.1, y - h * 0.3, x + w, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
};

/** A row of fires burning on the ground along the line y, about `tall` high, across the frame: no two alike. */
const fireRow = (ctx: Ctx2D, y: number, tall: number, time: number, seed: number, every: number) => {
  const base = ctx.createLinearGradient(0, y - tall * 0.35, 0, y + 30);
  base.addColorStop(0, "rgba(232,50,12,0)");
  base.addColorStop(0.7, "rgba(255,122,20,0.8)");
  base.addColorStop(1, "rgba(255,122,20,0)");
  ctx.fillStyle = base;
  ctx.fillRect(-100, y - tall * 0.35, W + 200, tall * 0.35 + 40);
  for (const [k, color] of FIRE.slice(0, 3).entries()) {
    for (let x = -every, i = 0; x < W + every; x += every * 0.55, i += 1) {
      const ph = seed + i * 2.399;
      const big = 0.45 + 0.85 * (0.5 + 0.5 * Math.sin(ph * 5.1)) ** 1.5;
      const h = tall * big * (0.88 + 0.12 * Math.sin(time * 10 + ph * 3)) * (1 - k * 0.24);
      const w = every * (0.34 + 0.2 * Math.sin(ph * 1.7) ** 2) * (1 - k * 0.22);
      const lean = 0.16 * Math.sin(time * 2.6 + ph) + 0.08 * Math.sin(ph * 9);
      const lick = 0.5 * Math.sin(time * 7 + ph * 2 + k);
      tongue(ctx, x + Math.sin(ph * 4) * every * 0.2, y + 12, w, h, lean, lick, color);
      if (k === 0 && i % 3 === 0) {
        // a fleck torn off above it
        const t = (time * 0.9 + ph) % 1;
        tongue(ctx, x + lean * h + 14 * Math.sin(ph), y - h * (0.95 + t * 0.5), w * 0.2 * (1 - t), h * 0.16 * (1 - t), lean, lick, FIRE[1] as string);
      }
    }
  }
};

/** The `burning` road: fires along the ground behind the cast (`under`), a nearer row across the foot of the frame (`over`), their light (`glow`). */
export const drawBurning = (under: Ctx2D, over: Ctx2D, glow: Ctx2D, shot: Shot, time: number, groundY: number) => {
  if (!shot.fx.includes("burning")) {
    return false;
  }
  const y = clamp(groundY, H * 0.42, H * 0.86);
  fireRow(under, y - 40, 330, time, shot.index * 1.3, 170);
  fireRow(under, y - 4, 200, time, shot.index * 2.9 + 4, 120);
  fireRow(over, H * 0.99, 260, time, shot.index * 0.7 + 9, 180);
  const g = glow.createLinearGradient(0, H, 0, H * 0.35);
  g.addColorStop(0, "rgba(255,120,30,0.42)");
  g.addColorStop(0.5, "rgba(255,90,20,0.16)");
  g.addColorStop(1, "rgba(255,90,20,0)");
  glow.fillStyle = g;
  glow.fillRect(-100, 0, W + 200, H + 100);
  return true;
};

/** The line the sky is cut along (`sky-cut`): from low at the left to high at the right, and how far apart its sides stand `age` seconds on. */
const SKY_CUT = { a: [-160, H * 0.62] as V, b: [W + 160, H * 0.16] as V };
const cutGap = (age: number) => 64 * easeOutCubic(age / 0.3);

const halfPlane = (ctx: Ctx2D, upper: boolean) => {
  const { a, b } = SKY_CUT;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  if (upper) {
    ctx.lineTo(b[0], -400);
    ctx.lineTo(a[0], -400);
  } else {
    ctx.lineTo(b[0], H + 400);
    ctx.lineTo(a[0], H + 400);
  }
  ctx.closePath();
  ctx.clip();
};

/** What the dragon's layers hold after drawDragon. */
export type DragonDrawn = { under: boolean; fx: boolean; glow: boolean };

/**
 * The dragon of a shot, into the frame's layers: itself, its fire, its roar and its dust behind the cast (`under`),
 * the sweep of its tail and the cut of the sky over them (`over`), the light of its fire (`glow`). `view` is the
 * shot's lens in its 3D set (null: laid in by the frame alone); `lead` is who its fire is breathed at.
 */
export const drawDragon = (under: Ctx2D, over: Ctx2D, glow: Ctx2D, shot: Shot, localT: number, time: number, view: DragonView | null, lead: { x: number; y: number; u: number } | null): DragonDrawn => {
  const drawn: DragonDrawn = { under: false, fx: false, glow: false };
  const pose = dragonAt(shot, localT, time);
  const cutAge = shot.fx.includes("sky-cut") ? localT - (shot.fxAt?.["sky-cut"] ?? 0.3) : -1;
  if (pose) {
    const pal = shot.fx.includes("red-sky") ? RED : DAY;
    const s = pose.mode === "whole" ? (lead ? 70 : 80) : pose.mode === "loom" || pose.mode === "below" ? 150 : 310;
    // where the ground is at the depth it stands at for that size, down the lens's own line
    let groundY = H * 0.66;
    if (view) {
      const fx = view.target[0] - view.pos[0];
      const fz = view.target[2] - view.pos[2];
      const fl = Math.hypot(fx, fz) || 1;
      const at = (d: number): [number, number, number] => [view.pos[0] + (fx / fl) * d, 0, view.pos[2] + (fz / fl) * d];
      const a = view.seen(at(20));
      const b = view.seen([at(20)[0], 1, at(20)[2]]);
      if (a && b && a.y - b.y > 0.5) {
        const depth = ((a.y - b.y) * 20) / s;
        const g = view.seen(at(depth));
        if (g) {
          groundY = g.y;
        }
      }
    }
    // where its head is (metres from its feet), to lay it in by
    const low = pose.crouch * 1.5;
    const hc: V = [1.9 + pose.neckX + Math.cos(pose.head), 4.0 - low + pose.neckY + Math.sin(pose.head)];
    // (all of it: in the middle of the frame alone; with the cast, to the right of them, its head over them)
    let ox = lead ? clamp(lead.x + 6.4 * s, W * 0.7, W * 0.92) : W * 0.5 + 1.1 * s;
    let oy = clamp(groundY, H * 0.5, H * 0.84);
    if (pose.meek && lead) {
      // (sorry for itself, it stands beside whoever it has come to: its lowered head clear of them, not behind them)
      ox = Math.max(ox, lead.x + (hc[0] + 3.0) * s);
    }
    if (pose.mode === "loom") {
      // its head comes in from the right over the cast, under the banner; its body is out of the frame
      ox = W * 0.69 + 6.9 * s;
      oy = H * 0.3 + 4.55 * s;
    } else if (pose.mode === "face") {
      ox = W * 0.5 + hc[0] * s;
      oy = H * 0.47 + hc[1] * s;
    } else if (pose.mode === "below") {
      // its head low at the right, thrown up at whoever is over it; the rest of it under the frame
      ox = W * 0.74 + hc[0] * s;
      oy = H * 0.8 + hc[1] * s;
    }
    const jx = pose.shake * s * Math.sin(time * 83);
    const jy = pose.shake * s * Math.sin(time * 97 + 1);
    const draw = (ctx: Ctx2D) => body(painter(ctx, ox + jx, oy + jy, s, pal), pal, pose, time);
    let made: ReturnType<typeof draw>;
    if (pose.cut !== null) {
      // cut in two along the sky's cut: each half slides along it, apart
      const { a, b } = SKY_CUT;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d: V = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const slide = 80 * easeOutCubic(pose.cut / 0.35);
      const gap = cutGap(pose.cut) * 0.5;
      under.save();
      halfPlane(under, true);
      under.translate(d[0] * slide + d[1] * gap, d[1] * slide - d[0] * gap);
      made = draw(under);
      under.restore();
      under.save();
      halfPlane(under, false);
      under.translate(-d[0] * slide - d[1] * gap, -d[1] * slide + d[0] * gap);
      draw(under);
      under.restore();
    } else {
      made = draw(under);
    }
    drawn.under = true;
    const P = (q: V): V => [ox + jx - q[0] * s, oy + jy - q[1] * s];
    const mouth = P(made.mouth);
    // the fire in its throat lights the air round its head
    if (pose.glow > 0.05) {
      const [gx, gy] = P(made.throat);
      const r = s * 3.2;
      const g = glow.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, `rgba(255,150,40,${(0.5 * pose.glow).toFixed(3)})`);
      g.addColorStop(1, "rgba(255,120,30,0)");
      glow.fillStyle = g;
      glow.fillRect(gx - r, gy - r, r * 2, r * 2);
      drawn.glow = true;
    }
    // its roar: rings of sound out of its mouth
    if (pose.roar !== null) {
      under.save();
      under.lineCap = "round";
      for (let i = 0; i < 5; i += 1) {
        const t = (pose.roar * 1.7 + i / 5) % 1;
        const r = W * (0.12 + t * 0.85);
        under.strokeStyle = `rgba(255,255,255,${(0.85 * (1 - t) ** 1.5).toFixed(3)})`;
        under.lineWidth = lerp(16, 3, t);
        under.beginPath();
        // (the way its mouth points: up and to the left)
        const mid = Math.PI + made.aim;
        under.arc(mouth[0], mouth[1], r, mid - 2.2, mid + 2.2);
        under.stroke();
      }
      under.restore();
    }
    // its fire: at the lead, or at the ground to the left
    if (pose.fire !== null) {
      const grow = easeOutCubic(pose.fire / 0.22);
      const target: V = lead ? [lead.x, lead.y + lead.u * 1.6] : [W * 0.08, Math.min(H * 0.9, mouth[1] + H * 0.34)];
      const ang = Math.atan2(target[1] - mouth[1], target[0] - mouth[0]);
      const far = Math.hypot(target[0] - mouth[0], target[1] - mouth[1]);
      if (pose.fireCut !== null && lead) {
        // cut in two at the blade: it reaches her and goes by above and below
        const open = 0.5 + 0.28 * easeOutCubic(pose.fireCut / 0.25);
        const stop = Math.max(60, far - lead.u * 3);
        flame(under, mouth, ang, stop * 1.04, 0.2, time, 1, FIRE);
        const at: V = [mouth[0] + Math.cos(ang) * stop, mouth[1] + Math.sin(ang) * stop];
        flame(under, at, ang - open, W * 1.25, 0.2, time, 2, FIRE);
        flame(under, at, ang + open, W * 1.25, 0.2, time, 3, FIRE);
        // the cut itself: a white flash off the blade
        const flash = Math.max(0, 1 - pose.fireCut / 0.18);
        if (flash > 0) {
          over.fillStyle = `rgba(255,255,255,${(0.6 * flash).toFixed(3)})`;
          over.fillRect(-200, -200, W + 400, H + 400);
        }
        drawn.fx = true;
      } else {
        flame(under, mouth, ang, Math.max(far * 1.25, W * 0.9) * grow, 0.24, time, 1, FIRE);
      }
      const r = Math.max(far, W * 0.7);
      const g = glow.createRadialGradient(mouth[0], mouth[1], 0, mouth[0], mouth[1], r);
      g.addColorStop(0, "rgba(255,170,60,0.5)");
      g.addColorStop(1, "rgba(255,120,30,0)");
      glow.fillStyle = g;
      glow.fillRect(mouth[0] - r, mouth[1] - r, r * 2, r * 2);
      drawn.glow = true;
    }
    // the dust it raises coming down
    if (pose.dust !== null && pose.dust < 1.6) {
      const t = pose.dust / 1.6;
      const [fx, fy] = P([0, 0]);
      under.save();
      for (let i = 0; i < 11; i += 1) {
        const side = i % 2 === 0 ? -1 : 1;
        const k = (i + 1) / 11;
        const x = fx + side * s * (1.5 + k * 7.5 * easeOutCubic(t * 1.4));
        const r = s * (0.9 + k * 1.3) * (0.5 + easeOutCubic(t));
        under.globalAlpha = 0.85 * (1 - t) ** 1.2;
        under.fillStyle = pal.dust;
        under.beginPath();
        under.arc(x, fy - r * 0.45, r, 0, TAU);
        under.arc(x + side * r * 0.8, fy - r * 0.3, r * 0.7, 0, TAU);
        under.fill();
      }
      under.restore();
    }
    // its tail, across the whole frame from the right, in front of everyone
    if (pose.whip !== null) {
      const k = pose.whip / 0.3;
      if (k > -0.1 && k < 1.2) {
        const long = W * 1.7;
        const tipX = lerp(W * 1.15, -W * 1.8, clamp(k, 0, 1.2));
        const yAt = (x: number) => H * 0.6 - Math.sin(clamp((x - tipX) / long) * Math.PI) * 120;
        const top: V[] = [];
        const bot: V[] = [];
        for (let i = 0; i <= 20; i += 1) {
          const t = i / 20;
          const x = tipX + t * long;
          const thick = 24 + 200 * t ** 0.75;
          top.push([x, yAt(x) - thick]);
          bot.push([x, yAt(x) + thick]);
        }
        over.save();
        over.lineJoin = "round";
        // the streaks of its speed behind it
        over.strokeStyle = "rgba(255,255,255,0.85)";
        over.lineWidth = 6;
        for (let i = 0; i < 9; i += 1) {
          const y = H * 0.6 - 300 + i * 78;
          over.beginPath();
          over.moveTo(tipX + long * (0.2 + (i % 3) * 0.12), y);
          over.lineTo(tipX + long * 1.2, y);
          over.stroke();
        }
        const shape = (pts: V[]) => {
          over.beginPath();
          for (const [i, q] of pts.entries()) {
            if (i === 0) {
              over.moveTo(q[0], q[1]);
            } else {
              over.lineTo(q[0], q[1]);
            }
          }
        };
        // its blade at the tip, and the spines along its back
        const tip: V = [tipX, yAt(tipX)];
        shape([
          [tip[0] + 40, tip[1] - 30],
          [tip[0] - 190, tip[1] - 120],
          [tip[0] - 60, tip[1]],
          [tip[0] - 150, tip[1] + 130],
          [tip[0] + 40, tip[1] + 30],
        ]);
        over.fillStyle = pal.bone;
        over.fill();
        over.strokeStyle = pal.ink;
        over.lineWidth = 7;
        over.stroke();
        for (let i = 2; i < 20; i += 2) {
          const a = top[i] as V;
          const b = top[i + 1] as V;
          shape([a, [a[0] + 70, a[1] - 60 - i * 3], b]);
          over.closePath();
          over.fillStyle = pal.bone;
          over.fill();
          over.stroke();
        }
        shape([...top, ...bot.slice().reverse()]);
        over.closePath();
        over.fillStyle = pal.body;
        over.fill();
        // its underside in shade, the light along its back
        over.save();
        over.clip();
        shape([...bot, ...bot.map((q): V => [q[0], q[1] - 110]).reverse()]);
        over.closePath();
        over.fillStyle = pal.shade;
        over.fill();
        shape(top);
        over.strokeStyle = pal.rim ?? "#8a84a8";
        over.lineWidth = 30;
        over.stroke();
        over.restore();
        shape([...top, ...bot.slice().reverse()]);
        over.closePath();
        over.strokeStyle = pal.ink;
        over.lineWidth = 7;
        over.stroke();
        over.restore();
        drawn.fx = true;
      }
    }
  }
  // the cut across the sky: white, then the sky behind it through the gap
  if (cutAge >= 0) {
    const { a, b } = SKY_CUT;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n: V = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    const gap = cutGap(cutAge) * 0.5 + 3;
    under.save();
    // (a seam torn open: a hair at the left, wide at the right, the day's sky behind it)
    const seam = (k: number) => {
      under.beginPath();
      under.moveTo(a[0], a[1]);
      under.lineTo(b[0] + n[0] * gap * 2.4 * k, b[1] + n[1] * gap * 2.4 * k);
      under.lineTo(b[0] - n[0] * gap * 2.4 * k, b[1] - n[1] * gap * 2.4 * k);
      under.closePath();
    };
    seam(1.5);
    under.fillStyle = "rgba(255,255,255,0.55)";
    under.fill();
    seam(1);
    const g = under.createLinearGradient(a[0], a[1], b[0], b[1]);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, "#bfe6ff");
    g.addColorStop(1, "#58aef6");
    under.fillStyle = g;
    under.fill();
    under.strokeStyle = "#ffffff";
    under.lineWidth = 7;
    under.stroke();
    under.restore();
    drawn.under = true;
    const flash = Math.max(0, 1 - cutAge / 0.14);
    if (flash > 0) {
      over.fillStyle = `rgba(255,255,255,${(0.9 * flash).toFixed(3)})`;
      over.fillRect(-200, -200, W + 400, H + 400);
      drawn.fx = true;
    }
  }
  return drawn;
};
