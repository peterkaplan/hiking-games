import { H, W } from "../engine/layout";
import { clamp, easeOutCubic, hash, noise, rng, TAU } from "../engine/util";
import { lineFloor } from "./cel";
import { FONT_CAPTION, FONT_COMIC, FONT_IMPACT } from "./text";

/**
 * The sets of the one-shot "Look Both Ways" (src/anime/manga/oneshot/plot.md):
 * Hello Mart inside and out, the Sakuragi crossing by night and at dawn, the
 * footbridge, Hamada's flat, the lift on the 31st floor, the dentist's and the
 * goddess's waiting room.
 *
 * They are drawn as a manga background is: ink lines in perspective over flat
 * fills, each fill exactly one of the page's tone sheets (paper, light, mid,
 * dark, solid black), so the manga finish prints every area as one clean
 * screen and never a muddy ramp. A light glows the way a printed one does:
 * stepped rings of tone round a white heart. In the video finishes the same
 * fills are tinted toward each set's colour without changing their luma.
 *
 * Everything is placed in metres and seen through the wide shot's lens (a
 * figure of head radius 60 stands 4 m off, the lens 1.08 m up, the horizon at
 * 930), so the figures of any framing stand on these floors. Each set runs on
 * past any panel: walls, streets and skies are laid out over the whole span
 * the caller asks for.
 */

type Ctx2D = CanvasRenderingContext2D;
type V3 = readonly [number, number, number];
type Rgb = readonly [number, number, number];

/** The stretch of the world to cover, in set pixels. */
export type Span = { x0: number; x1: number; y0: number; y1: number };

// ---------------------------------------------------------------- the lens

const FOCAL = 2380;
const EYE = 1.08;
const HZ = 930;
const NEAR = 0.25;

/** Where the lens is: its screen centre, the turn of its head (to the left, radians) and its place on the ground. */
const L = { cx: 540, yaw: 0, ox: 0, oz: 0, eye: EYE };

const lens = (cx: number, yaw = 0, ox = 0, oz = 0, eye = EYE) => {
  L.cx = cx;
  L.yaw = yaw;
  L.ox = ox;
  L.oz = oz;
  L.eye = eye;
  if (SINK) {
    SINK.lens = { ...L };
  }
};

// ---------------------------------------------------------------- capture, for the 3D port

/**
 * Every set here is built in metres, so it can be captured as 3D geometry
 * instead of drawn: src/anime/render/set3d/port.ts installs a sink, runs the
 * set, and turns what was recorded into a three.js scene. While a sink is
 * installed each world primitive records what it is, where, in which material
 * scope (`setMat`) and with which tone sheet, and draws nothing; the
 * screen-space bits that stand for world things (a lamp's rings of tone, a
 * sky) are recorded as a light or a backdrop, or skipped. With no sink
 * installed nothing here changes what is drawn.
 */
export type ToneName = "paper" | "light" | "mid" | "dark" | "ink" | "other" | "none";

type CapturedBase = { mat: string; order: number };
export type CapturedItem =
  /** a flat polygon of the set: a wall, a floor, a sign's board */
  | (CapturedBase & { k: "poly"; pts: V3[]; tone: ToneName; fill: string })
  /** a line between two points: a pole, a beam, a joint, a wire */
  | (CapturedBase & { k: "line"; a: V3; b: V3; px: number; tone: ToneName })
  /** a box standing in the set, every face, with the tone each face was given */
  | (CapturedBase & { k: "box"; x: [number, number]; y: [number, number]; z: [number, number]; tones: Record<"front" | "top" | "side" | "bottom", ToneName> })
  /** a drawing laid on a face (a sign, a poster, a clock): painted once into its own canvas */
  | (CapturedBase & {
      k: "decal";
      o: V3;
      u: V3;
      v: V3;
      canvas: HTMLCanvasElement;
      /**
       * a cut-out from a sheet of them (grass tufts, flowers, leaf clusters, far trees, clouds): every decal of one
       * sheet shares the sheet's canvas and is built into one mesh, standing free in the set (never lifted off a face)
       */
      sheet?: string;
      /** the part of the canvas it shows: left, top, right, bottom, each 0 to 1 (default all of it) */
      uv?: [number, number, number, number];
    })
  /** an upright drum (a barrel, a well), or one lying along `axis` */
  | (CapturedBase & { k: "drum"; x: number; z: number; rad: number; y0: number; y1: number; tone: ToneName; top: ToneName; hoops: number[]; bulge: number; lying?: boolean })
  /** a light: a lamp, a lantern, a lit window, a sign */
  | (CapturedBase & { k: "light"; at: V3; kind: string; size: number })
  /** what fills the frame behind everything: the sky or the dark */
  | (CapturedBase & { k: "backdrop"; tone: ToneName; fill: string })
  /** a hanging wire through these points */
  | (CapturedBase & { k: "wire"; pts: V3[]; px: number });

/** Where the set's own lens stood when it was captured: the 3D port's default camera. */
export type CapturedLens = { cx: number; yaw: number; ox: number; oz: number; eye: number };

export type CaptureSink = { items: CapturedItem[]; lens: CapturedLens | null };

let SINK: CaptureSink | null = null;
let MAT = "";

/**
 * Name what the primitives that follow are made of (a material scope the 3D
 * port maps to a painted material); returns the scope it replaces, so a
 * helper can put it back. Changes nothing that is drawn.
 */
export const setMat = (name: string) => {
  const was = MAT;
  MAT = name;
  return was;
};

/** Is a capture running? Screen-space drawing of world things branches on it. */
export const capturing = () => SINK !== null;

type Unplaced<T> = T extends CapturedItem ? Omit<T, "mat" | "order"> & { mat?: string } : never;

/** Record an item of the set (only while capturing). */
export const captureItem = (item: Unplaced<CapturedItem>) => {
  if (SINK) {
    SINK.items.push({ ...item, mat: item.mat ?? MAT, order: SINK.items.length } as CapturedItem);
  }
};

/** Record a light at a point of the set (only while capturing): what the 2D set draws as rings of tone round a white heart. */
export const light3 = (at: V3, kind: string, size = 1) => {
  captureItem({ k: "light", at, kind, size });
};

/** A wire hung through these points, sagging between each pair by `k` of a metre per ten metres of span. */
export const sagging = (pts: V3[], k: number): V3[] => {
  const out: V3[] = [];
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const a = pts[i] as V3;
    const b = pts[i + 1] as V3;
    const sag = (Math.hypot(b[0] - a[0], b[2] - a[2]) / 10) * k;
    for (let j = 0; j < 10; j += 1) {
      const t = j / 10;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * sag, a[2] + (b[2] - a[2]) * t]);
    }
  }
  const last = pts.at(-1);
  if (last) {
    out.push(last);
  }
  return out;
};

/** Run `draw` with a sink installed: what it builds is recorded, not drawn. */
export const captureSet = (draw: () => void): CaptureSink => {
  const sink: CaptureSink = { items: [], lens: null };
  const was = SINK;
  const wasMat = MAT;
  SINK = sink;
  MAT = "";
  try {
    draw();
  } finally {
    SINK = was;
    MAT = wasMat;
  }
  return sink;
};

/** Which of the set's tone sheets a fill is (for the 3D port's material tables). */
export const toneOf = (fill: string | null | undefined): ToneName => {
  if (fill === null || fill === undefined) {
    return "none";
  }
  for (const k of ["paper", "light", "mid", "dark", "ink"] as const) {
    if (fill === I[k]) {
      return k;
    }
  }
  return "other";
};

/** A point of the set in the lens's own frame: x right, y up, z ahead. */
const toCam = (v: V3): V3 => {
  const x = v[0] - L.ox;
  const z = v[2] - L.oz;
  const c = Math.cos(L.yaw);
  const s = Math.sin(L.yaw);
  return [x * c + z * s, v[1], -x * s + z * c];
};

const onScreen = (c: V3): [number, number] => [L.cx + (FOCAL * c[0]) / c[2], HZ + (FOCAL * (L.eye - c[1])) / c[2]];

/** Where a point of the set lands on the screen. Only for points ahead of the lens. */
const P = (x: number, y: number, z: number) => onScreen(toCam([x, y, z]));

/** How far ahead of the lens a point is. */
const ahead = (x: number, z: number) => toCam([x, 0, z])[2];

/** Pixels a metre at that depth. */
const scaleAt = (z: number) => FOCAL / Math.max(NEAR, z);

/** The set's x at a screen x, on a line at depth z straight ahead (no yaw). */
const xAt = (sx: number, z: number) => ((sx - L.cx) * z) / FOCAL + L.ox;

const clipNear = (pts: V3[]): V3[] => {
  const out: V3[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i] as V3;
    const b = pts[(i + 1) % pts.length] as V3;
    const inA = a[2] >= NEAR;
    const inB = b[2] >= NEAR;
    if (inA) {
      out.push(a);
    }
    if (inA !== inB) {
      const t = (NEAR - a[2]) / (b[2] - a[2]);
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), NEAR]);
    }
  }
  return out;
};

/** Trace a flat shape of the set as a path; false when it is all behind the lens. */
const trace3 = (ctx: Ctx2D, pts: V3[]) => {
  const c = clipNear(pts.map(toCam));
  if (c.length < 3) {
    return false;
  }
  ctx.beginPath();
  for (const [i, p] of c.entries()) {
    const [x, y] = onScreen(p);
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  return true;
};

// ---------------------------------------------------------------- ink and tone

/**
 * The grey of each sheet, as the manga finish reads it: paper, the light,
 * mid and dark sheets the figures are printed with (17, 33 and 55 per cent),
 * and solid black.
 */
const LUMA = { paper: 252, light: 189, mid: 154, dark: 111, ink: 14 } as const;

type Inks = { paper: string; light: string; mid: string; dark: string; ink: string };

/** A colour of exactly this luma leaning toward `hue`: one clean sheet in the manga finish, a colour on video. */
const tint = (l: number, hue: Rgb, amount: number) => {
  const [r, g, b] = hue;
  const l0 = 0.299 * r + 0.587 * g + 0.114 * b;
  const d = [r - l0, g - l0, b - l0];
  let k = amount;
  for (const c of d) {
    if (c > 0) {
      k = Math.min(k, (255 - l) / c);
    } else if (c < 0) {
      k = Math.min(k, l / -c);
    }
  }
  const [dr, dg, db] = d.map((c) => c * k) as [number, number, number];
  return `rgb(${Math.round(l + dr)},${Math.round(l + dg)},${Math.round(l + db)})`;
};

const inksOf = (hue: Rgb, amount = 0.6): Inks => ({
  paper: tint(LUMA.paper, hue, amount * 0.2),
  light: tint(LUMA.light, hue, amount),
  mid: tint(LUMA.mid, hue, amount),
  dark: tint(LUMA.dark, hue, amount),
  ink: tint(LUMA.ink, hue, amount),
});

let I: Inks = inksOf([128, 128, 128], 0);

/**
 * A line weight in page pixels, whatever the zoom: a background is inked
 * with the same pens in a close-up as in a long shot. On video, in frame
 * pixels.
 */
const pen = (ctx: Ctx2D, px: number) => {
  const m = ctx.getTransform();
  const sc = Math.hypot(m.a, m.b) || 1;
  const page = lineFloor() > 0 ? lineFloor() / 1.5 : 1;
  // under about a pixel of the page a line prints as a broken row of dots, not a line
  ctx.lineWidth = (Math.max(px, 0.55) * page) / sc;
};

/** A line weight that thins with distance: near things are outlined heavier than far ones. */
const penAt = (ctx: Ctx2D, px: number, z: number) => pen(ctx, px * clamp(5 / Math.max(z, 0.5), 0.4, 1.35));

const fill3 = (ctx: Ctx2D, pts: V3[], fill: string | null, line = 0, color = I.ink) => {
  if (SINK) {
    // an outline with no fill is a panel's groove: the 3D finish lines its own edges
    if (fill) {
      captureItem({ k: "poly", pts: [...pts], tone: toneOf(fill), fill });
    }
    return;
  }
  if (!trace3(ctx, pts)) {
    return;
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (line > 0) {
    const z = Math.min(...pts.map((p) => ahead(p[0], p[2])));
    penAt(ctx, line, z);
    ctx.strokeStyle = color;
    ctx.stroke();
  }
};

/** A line between two points of the set, clipped at the lens. */
const seg = (ctx: Ctx2D, a: V3, b: V3, px: number, color = I.ink) => {
  if (SINK) {
    captureItem({ k: "line", a, b, px, tone: toneOf(color) });
    return;
  }
  let ca = toCam(a);
  let cb = toCam(b);
  if (ca[2] < NEAR && cb[2] < NEAR) {
    return;
  }
  if (ca[2] < NEAR || cb[2] < NEAR) {
    const t = (NEAR - ca[2]) / (cb[2] - ca[2]);
    const cut: V3 = [ca[0] + t * (cb[0] - ca[0]), ca[1] + t * (cb[1] - ca[1]), NEAR];
    if (ca[2] < NEAR) {
      ca = cut;
    } else {
      cb = cut;
    }
  }
  const [x0, y0] = onScreen(ca);
  const [x1, y1] = onScreen(cb);
  penAt(ctx, px, Math.min(ca[2], cb[2]));
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
};

/** A box standing on the ground, x0..x1 across, z0..z1 deep, y0..y1 high: the faces the lens can see, filled and inked. */
const box3 = (
  ctx: Ctx2D,
  [x0, x1]: [number, number],
  [y0, y1]: [number, number],
  [z0, z1]: [number, number],
  fills: { front?: string | null; top?: string | null; side?: string | null; bottom?: string | null },
  line = 2,
  color = I.ink
) => {
  if (SINK) {
    // every face, not only the ones this lens sees; a face the 2D set never shows takes a neighbour's tone
    const front = toneOf(fills.front);
    const side = toneOf(fills.side);
    const top = toneOf(fills.top);
    const bottom = toneOf(fills.bottom);
    const or = (...t: ToneName[]) => t.find((x) => x !== "none") ?? "mid";
    captureItem({
      k: "box",
      x: [x0, x1],
      y: [y0, y1],
      z: [z0, z1],
      tones: { front: or(front, side, top), side: or(side, front, top), top: or(top, front, side), bottom: or(bottom, side, front) },
    });
    return;
  }
  const front: V3[] = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y1, z0],
    [x0, y1, z0],
  ];
  const sideX = L.ox < x0 ? x0 : x1;
  const side: V3[] = [
    [sideX, y0, z0],
    [sideX, y0, z1],
    [sideX, y1, z1],
    [sideX, y1, z0],
  ];
  const capY = L.eye > y1 ? y1 : y0;
  const cap: V3[] = [
    [x0, capY, z0],
    [x1, capY, z0],
    [x1, capY, z1],
    [x0, capY, z1],
  ];
  const seesSide = L.ox < x0 || L.ox > x1;
  if (seesSide && fills.side !== undefined) {
    fill3(ctx, side, fills.side, line, color);
  }
  if (L.eye > y1 && fills.top !== undefined) {
    fill3(ctx, cap, fills.top, line, color);
  } else if (L.eye < y0 && fills.bottom !== undefined) {
    fill3(ctx, cap, fills.bottom, line, color);
  }
  if (fills.front !== undefined) {
    fill3(ctx, front, fills.front, line, color);
  }
};

/** Rings of tone round a white heart: how a light glows on a printed page. `rings` go from the outside in. */
const glow2 = (ctx: Ctx2D, x: number, y: number, r: number, rings: string[], squash = 1) => {
  if (SINK) {
    // a printed light: in 3D the light itself is recorded where it hangs (light3)
    return;
  }
  const n = rings.length;
  for (const [i, color] of rings.entries()) {
    const k = 1 - i / n;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, r * k, r * k * squash, 0, 0, TAU);
    ctx.fill();
  }
};

/** Fine white rays out of a light, scratched through the dark round it. */
const rays = (ctx: Ctx2D, x: number, y: number, r0: number, r1: number, n: number, seed: string, px = 1) => {
  if (SINK) {
    return;
  }
  const r = rng(seed);
  ctx.strokeStyle = I.paper;
  pen(ctx, px);
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU + r() * 0.2;
    const len = r1 * (0.55 + r() * 0.45);
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
  }
  ctx.stroke();
};

/**
 * A blaze of light as a manga artist inks one: a white disc whose rim is cut
 * into by black spikes pointing at the heart, so the white breaks up into the
 * dark round it instead of ending in a ring.
 */
const flash = (ctx: Ctx2D, x: number, y: number, r: number, n: number, seed: string) => {
  if (SINK) {
    return;
  }
  const r0 = rng(seed);
  const step = TAU / n;
  const rim = r * 0.8;
  const at = (a: number, d: number): [number, number] => [x + Math.cos(a) * d, y + Math.sin(a) * d];
  // the white, its edge running out between the spikes in points of every length, so it has no ring round it
  ctx.fillStyle = I.paper;
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    ctx.lineTo(...at(i * step, rim));
    ctx.lineTo(...at((i + 0.5) * step, r * (0.95 + r0() * 0.45)));
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = I.ink;
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const a = i * step;
    const half = step * (0.3 + r0() * 0.15);
    const tip = r * (0.3 + r0() * 0.4);
    ctx.moveTo(...at(a - half, rim));
    ctx.lineTo(...at(a, tip));
    ctx.lineTo(...at(a + half, rim));
    ctx.closePath();
  }
  ctx.fill();
};

/**
 * Draw on a flat face of the set as if on paper: `o` is the face's top-left
 * corner, `u` and `v` run along its top and down its side, and the drawing
 * works in a box `w` by `h` units over it.
 */
const onFace = (ctx: Ctx2D, o: V3, u: V3, v: V3, w: number, h: number, draw: () => void) => {
  if (SINK) {
    // painted once, flat, into a canvas of its own at about 360 texels a metre: the 3D set lays it on the face as a decal
    const tw = Math.round(clamp(Math.hypot(...u) * 360, 24, 1024));
    const th = Math.round(clamp(Math.hypot(...v) * 360, 24, 1024));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, tw + 2, th + 2);
    ctx.setTransform(tw / w, 0, 0, th / h, 0, 0);
    draw();
    ctx.restore();
    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    canvas.getContext("2d")?.drawImage(ctx.canvas, 0, 0, tw, th, 0, 0, tw, th);
    captureItem({ k: "decal", o, u, v, canvas });
    return;
  }
  if (ahead(o[0], o[2]) < NEAR * 2) {
    return;
  }
  const [ox, oy] = P(o[0], o[1], o[2]);
  const [ux, uy] = P(o[0] + u[0], o[1] + u[1], o[2] + u[2]);
  const [vx, vy] = P(o[0] + v[0], o[1] + v[1], o[2] + v[2]);
  ctx.save();
  ctx.transform((ux - ox) / w, (uy - oy) / w, (vx - ox) / h, (vy - oy) / h, ox, oy);
  draw();
  ctx.restore();
};

const fillAll = (ctx: Ctx2D, span: Span, color: string) => {
  if (SINK) {
    captureItem({ k: "backdrop", tone: toneOf(color), fill: color });
    return;
  }
  ctx.fillStyle = color;
  ctx.fillRect(span.x0, span.y0, span.x1 - span.x0, span.y1 - span.y0);
};

/** Text set flat on a face (inside onFace), centred on x. */
const letter = (ctx: Ctx2D, text: string, x: number, y: number, size: number, font: string, color: string, weight = "800") => {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};

// ---------------------------------------------------------------- shared pieces

/** A clock face on a wall: paper, a heavy rim, the hours ticked, hands at h:m. */
const clockFace = (ctx: Ctx2D, h: number, m: number) => {
  // drawn in a 100 x 100 box
  ctx.fillStyle = I.paper;
  ctx.beginPath();
  ctx.arc(50, 50, 46, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = I.ink;
  pen(ctx, 2.4);
  ctx.stroke();
  ctx.fillStyle = I.mid;
  ctx.beginPath();
  ctx.arc(50, 50, 46, 0, TAU);
  ctx.arc(50, 50, 40, 0, TAU, true);
  ctx.fill();
  pen(ctx, 1.4);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    const r0 = i % 3 === 0 ? 30 : 34;
    ctx.beginPath();
    ctx.moveTo(50 + Math.sin(a) * r0, 50 - Math.cos(a) * r0);
    ctx.lineTo(50 + Math.sin(a) * 38, 50 - Math.cos(a) * 38);
    ctx.stroke();
  }
  const hand = (turn: number, len: number, px: number) => {
    pen(ctx, px);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(50, 50);
    ctx.lineTo(50 + Math.sin(turn * TAU) * len, 50 - Math.cos(turn * TAU) * len);
    ctx.stroke();
  };
  hand(((h % 12) + m / 60) / 12, 21, 3);
  hand(m / 60, 32, 2);
  ctx.fillStyle = I.ink;
  ctx.beginPath();
  ctx.arc(50, 50, 2.6, 0, TAU);
  ctx.fill();
};

/** The hand-written STAFF WANTED sign, in a 100 x 130 box: paper, taped at the corners. */
const staffWanted = (ctx: Ctx2D) => {
  ctx.fillStyle = I.paper;
  ctx.fillRect(0, 0, 100, 130);
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.2);
  ctx.strokeRect(0, 0, 100, 130);
  ctx.save();
  ctx.translate(50, 0);
  ctx.rotate(-0.03);
  letter(ctx, "STAFF", 0, 26, 25, FONT_COMIC, I.ink, "700");
  letter(ctx, "WANTED", 0, 52, 21, FONT_COMIC, I.ink, "700");
  ctx.fillStyle = I.ink;
  ctx.fillRect(-30, 68, 60, 2.2);
  letter(ctx, "NIGHTS", 0, 86, 19, FONT_COMIC, I.ink, "700");
  letter(ctx, "22:00-5:30", 0, 106, 11, FONT_COMIC, I.ink, "700");
  letter(ctx, "ask at the till", 0, 120, 9, FONT_COMIC, I.ink, "700");
  ctx.restore();
  // tape at the corners, a light sheet
  ctx.fillStyle = I.light;
  for (const [x, y, a] of [
    [0, 0, -0.7],
    [100, 0, 0.7],
    [0, 130, 0.7],
    [100, 130, -0.7],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillRect(-12, -4, 24, 8);
    ctx.restore();
  }
};

// ---------------------------------------------------------------- Hello Mart, inside

/**
 * Hello Mart from the shop floor at night, looking south at Register 1 and
 * through the glass front at the street. The counter runs across the middle
 * with the till and its pothos; the clerk's side is behind it, against the
 * glass. To the left the magazine rack stands along the window under the
 * STAFF WANTED sign; to the right is the automatic door with the chime over
 * it. Outside it is night: the crossing from the door, the side street
 * opposite, a lamp and a signal. Fluorescent strips run over everything.
 */
const KONBINI_HUE: Rgb = [170, 205, 200];
const GLASS_Z = 7;
const GLASS_TOP = 2.35;
const CEILING = 2.72;
const DOOR = { x0: 1.25, x1: 3.35 };
const COUNTER = { x0: -1.35, x1: 1.15, z0: 4.45, z1: 5.0, top: 0.95 };
/** The clerk's side: a fixture against the glass, behind the counter. */
const BACK = { x0: -1.45, x1: 1.1, z0: 6.45 };


/** The stretch of the set's x a span sees at depth z, with a margin. */
const across = (span: Span, z: number, margin = 2): [number, number] => [xAt(span.x0, z) - margin, xAt(span.x1, z) + margin];

/** A flat rectangle on the ground. */
const ground = (ctx: Ctx2D, x0: number, x1: number, z0: number, z1: number, fill: string | null, line = 0, y = 0) =>
  fill3(
    ctx,
    [
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
    ],
    fill,
    line
  );

/** A flat rectangle facing the lens, at depth z. */
const upright = (ctx: Ctx2D, x0: number, x1: number, y0: number, y1: number, z: number, fill: string | null, line = 0, color = I.ink) =>
  fill3(
    ctx,
    [
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
    ],
    fill,
    line,
    color
  );

/** A flat rectangle side on to the lens, at x, running from z0 to z1. */
const sideOn = (ctx: Ctx2D, x: number, y0: number, y1: number, z0: number, z1: number, fill: string | null, line = 0, color = I.ink) =>
  fill3(
    ctx,
    [
      [x, y0, z0],
      [x, y0, z1],
      [x, y1, z1],
      [x, y1, z0],
    ],
    fill,
    line,
    color
  );

/** A street lamp's light: the glow round its head, and the pool and broken reflection it lays on a wet road. */
const lampLight = (ctx: Ctx2D, x: number, y: number, z: number, size = 1, pool = true) => {
  if (SINK) {
    // the lamp's light itself: the pool and the glow come from the light in 3D
    light3([x, y, z], pool ? "lamp" : "lamp-small", size);
    return;
  }
  if (ahead(x, z) < 1.5) {
    return;
  }
  if (pool) {
    // a ring of dark tone on the road under it, a smaller one of mid tone: a circle on the ground, in perspective
    for (const [rad, tone] of [
      [2.4 * size, I.dark],
      [1.2 * size, I.mid],
    ] as const) {
      const ring: V3[] = [];
      for (let i = 0; i < 28; i += 1) {
        const a = (i / 28) * TAU;
        ring.push([x + Math.cos(a) * rad, 0.003, z + Math.sin(a) * rad]);
      }
      fill3(ctx, ring, tone);
    }
  }
  const [hx, hy] = P(x, y, z);
  const r = scaleAt(ahead(x, z)) * 1.1 * size;
  glow2(ctx, hx, hy, r, [I.dark, I.mid, I.light, I.paper]);
  rays(ctx, hx, hy, r * 0.3, r * 1.5, 18, `lamp${x},${z}`, 0.8);
};

/** A wet road's reflection of a light at height y: white streaks straight down from its foot toward its mirror image, ragged at the ends. */
const reflection = (ctx: Ctx2D, x: number, y: number, z: number, width = 0.25, tone = I.paper) => {
  if (SINK || ahead(x, z) < 1) {
    // in 3D the wet road reflects the lights itself
    return;
  }
  const [fx, fy] = P(x, 0, z);
  const [, my] = P(x, -y * 0.8, z);
  const w = scaleAt(ahead(x, z)) * width;
  const r = rng(`reflection${x},${y},${z}`);
  pen(ctx, 1);
  const unit = ctx.lineWidth;
  // a few strokes of a brush lifted as it goes, each a sliver that runs out to a point: the
  // middle one longest, none the same length, so they never line up into a bar code
  const n = clamp(Math.round(w / (unit * 7)), 2, 5);
  ctx.fillStyle = tone;
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1) - 0.5;
    const sx = fx + t * w + (r() - 0.5) * unit * 3;
    const near = 1 - Math.abs(t) * 1.1;
    const y1 = fy + (my - fy) * (0.3 + 0.7 * near * (0.55 + r() * 0.45));
    const width = unit * (1 + r() * 1.4) * (0.5 + near);
    // broken by the ripples into slivers, each pointed at both ends, thinning as they go
    let a = fy + r() * (my - fy) * 0.12;
    while (a < y1) {
      const b = Math.min(y1, a + (y1 - fy) * (0.18 + r() * 0.3));
      const mid = (a + b) / 2;
      const half = width * (1 - (0.7 * (mid - fy)) / Math.max(y1 - fy, 1));
      ctx.beginPath();
      ctx.moveTo(sx, a);
      ctx.lineTo(sx + half, mid);
      ctx.lineTo(sx, b);
      ctx.lineTo(sx - half, mid);
      ctx.closePath();
      ctx.fill();
      a = b + (y1 - fy) * (0.04 + r() * 0.08);
    }
  }
};

/** What Hello Mart's glass looks out on at night: the street, the crossing from the door, the side street opposite. */
const nightStreetSouth = (ctx: Ctx2D, span: Span) => {
  fillAll(ctx, span, I.ink);
  const far = 18.4;
  const [xa, xb] = across(span, far, 4);
  // the pavement outside, and the shop's own light laid on it, window by window
  ground(ctx, xa, xb, GLASS_Z, 9.6, I.dark);
  for (let x = -12.6; x < 12; x += 1.8) {
    if (x + 1.8 > DOOR.x0 && x < DOOR.x1) {
      continue;
    }
    fill3(
      ctx,
      [
        [x + 0.1, 0, GLASS_Z],
        [x + 1.7, 0, GLASS_Z],
        [x + 2.0, 0, 9.5],
        [x + 0.1, 0, 9.5],
      ],
      I.mid
    );
  }
  // the light through the door reaches further
  fill3(
    ctx,
    [
      [DOOR.x0, 0, GLASS_Z],
      [DOOR.x1, 0, GLASS_Z],
      [DOOR.x1 + 0.6, 0, 11.5],
      [DOOR.x0 + 0.2, 0, 11.5],
    ],
    I.dark
  );
  seg(ctx, [xa, 0, 9.6], [xb, 0, 9.6], 0.8, I.paper);
  // the crossing, out from the door: white bars one after another to the far kerb
  for (let z = 10.0; z < 15.8; z += 0.9) {
    ground(ctx, DOOR.x0 + 0.05, DOOR.x1 - 0.05, z, z + 0.45, z < 11.5 ? I.light : I.mid);
  }
  // the centre line, broken by the crossing
  seg(ctx, [xa, 0, 12.8], [DOOR.x0 - 0.3, 0, 12.8], 1, I.paper);
  seg(ctx, [DOOR.x1 + 0.3, 0, 12.8], [xb, 0, 12.8], 1, I.paper);
  // the far kerb
  seg(ctx, [xa, 0.12, 16], [DOOR.x0 - 0.3, 0.12, 16], 0.7, I.paper);
  seg(ctx, [DOOR.x1 + 0.3, 0.12, 16], [xb, 0.12, 16], 0.7, I.paper);
  // the buildings opposite: dark fronts, a lit window here and there, the side street's mouth between them
  const r = rng("konbini-opposite");
  const gap0 = DOOR.x0 - 0.3;
  const gap1 = DOOR.x1 + 0.3;
  const blocks: [number, number][] = [];
  for (let x = gap1; x < xb; x += 5 + r() * 3) {
    blocks.push([x, x + 5]);
  }
  for (let x = gap0; x > xa; x -= 5 + r() * 3) {
    blocks.push([x - 5, x]);
  }
  for (const [b0, b1] of blocks) {
    const x0 = Math.max(b0, b0 < gap0 ? b0 : gap1);
    const x1 = b1 > gap0 && b0 < gap0 ? gap0 : b1;
    const top = 6 + r() * 8;
    upright(ctx, x0, x1, 0, top, far, I.ink);
    for (let fy = 3.3; fy < top - 1; fy += 2.8) {
      for (let wx = x0 + 0.4; wx < x1 - 0.9; wx += 1.2) {
        // none behind the sign's corner of the glass, so the window reads the same with it gone
        const lit = r() > 0.6 && (wx > -1.6 || wx < -5.2);
        if (lit) {
          upright(ctx, wx, wx + 0.75, fy, fy + 1.05, far, r() > 0.4 ? I.paper : I.light);
          seg(ctx, [wx + 0.375, fy, far], [wx + 0.375, fy + 1.05, far], 1);
        }
      }
    }
    // shutters down at street level, a ribbed sheet of dark tone
    upright(ctx, x0 + 0.25, x1 - 0.25, 0, 2.6, far, I.dark);
    for (let sy = 0.2; sy < 2.6; sy += 0.2) {
      seg(ctx, [x0 + 0.25, sy, far], [x1 - 0.25, sy, far], 0.7);
    }
    upright(ctx, x0, x1, 2.6, 2.95, far, I.mid);
    seg(ctx, [x0, 0, far], [x0, top, far], 0.6, I.paper);
  }
  // the side street: its walls running south, and one lamp far down it
  for (const wx of [gap0, gap1]) {
    sideOn(ctx, wx, 0, 9, far, 70, I.ink, 0.6, I.paper);
  }
  const [lx, ly] = P((gap0 + gap1) / 2 - 0.4, 4.5, 48);
  glow2(ctx, lx, ly, scaleAt(48) * 1.2, [I.dark, I.light, I.paper]);
  // a lamp on the far pavement and the light it lays on the road
  seg(ctx, [-1.6, 0, 16.9], [-1.6, 6.1, 16.9], 1, I.paper);
  seg(ctx, [-1.6, 6.1, 16.9], [-1.6, 6.0, 15.9], 1, I.paper);
  lampLight(ctx, -1.6, 5.85, 15.9, 0.55, false);
  reflection(ctx, -1.6, 5.85, 15.9, 0.14);
  // the pedestrian signal on the far kerb, facing the shop: the red man lit
  const sx = gap0 - 0.4;
  seg(ctx, [sx, 0, 16.3], [sx, 3.0, 16.3], 1, I.paper);
  upright(ctx, sx - 0.22, sx + 0.22, 2.15, 2.95, 16.25, I.ink, 0.8, I.paper);
  const [gx, gy] = P(sx, 2.75, 16.2);
  glow2(ctx, gx, gy, scaleAt(16.2) * 0.3, [I.dark, I.mid, I.paper]);
  reflection(ctx, sx, 2.75, 16.2, 0.16);
  // wires across the street
  ctx.strokeStyle = I.paper;
  pen(ctx, 1);
  for (const [y0, y1] of [
    [7.6, 7.0],
    [7.9, 7.5],
  ] as const) {
    const [ax, ay] = P(xa, y0, 17.8);
    const [bx, by] = P(xb, y1, 17.8);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, Math.max(ay, by) + 60, bx, by);
    ctx.stroke();
  }
};

/** A shop ceiling of panels with strip lights end to end across it. */
const stripCeiling = (ctx: Ctx2D, x0: number, x1: number, z1: number, y: number, rows: number[]) => {
  fill3(
    ctx,
    [
      [x0, y, NEAR],
      [x1, y, NEAR],
      [x1, y, z1],
      [x0, y, z1],
    ],
    I.paper
  );
  for (let x = Math.ceil(x0 / 0.6) * 0.6; x < x1; x += 0.6) {
    seg(ctx, [x, y, 0.3], [x, y, z1], 0.35);
  }
  for (let z = 0.6; z < z1; z += 0.6) {
    seg(ctx, [x0, y, z], [x1, y, z], 0.35);
  }
  for (const z of rows) {
    for (let x = Math.floor(x0 / 1.5) * 1.5 + 0.1; x < x1; x += 1.5) {
      fill3(
        ctx,
        [
          [x, y, z - 0.17],
          [x + 1.3, y, z - 0.17],
          [x + 1.3, y, z + 0.17],
          [x, y, z + 0.17],
        ],
        I.light,
        1.1
      );
      fill3(
        ctx,
        [
          [x + 0.07, y, z - 0.07],
          [x + 1.23, y, z - 0.07],
          [x + 1.23, y, z + 0.07],
          [x + 0.07, y, z + 0.07],
        ],
        I.paper,
        0.5
      );
    }
  }
};

/** A tiled floor: its tone and its joints, from the lens to `z1`. */
const tiledFloor = (ctx: Ctx2D, span: Span, z1: number, fill: string, tile: number) => {
  const [xa, xb] = across(span, z1, 6);
  ground(ctx, xa, xb, NEAR, z1, fill);
  for (let x = Math.ceil(xa / tile) * tile; x < xb; x += tile) {
    seg(ctx, [x, 0, NEAR], [x, 0, z1], 0.55);
  }
  for (let z = tile; z < z1; z += tile) {
    seg(ctx, [xa, 0, z], [xb, 0, z], 0.55);
  }
};

/** Goods on a shelf face side on to the lens, from z0 to z1 at x: boxes and bottles in a row on each shelf. */
const shelfGoods = (ctx: Ctx2D, x: number, z0: number, z1: number, shelves: number[], seed: string) => {
  const r = rng(seed);
  const fills = [I.paper, I.light, I.mid, I.paper, I.dark];
  for (const [i, y] of shelves.entries()) {
    const room = (shelves[i + 1] ?? y + 0.4) - y - 0.06;
    let z = z0 + 0.04;
    while (z < z1 - 0.12) {
      const w = 0.08 + r() * 0.12;
      const h = room * (0.55 + r() * 0.4);
      sideOn(ctx, x, y, y + h, z, z + w, fills[Math.floor(r() * fills.length)] ?? I.paper, 0.6);
      z += w + 0.01;
    }
    sideOn(ctx, x + 0.01, y - 0.04, y, z0, z1, I.dark, 0.8);
  }
};

/** A shop gondola run end on to the lens: its end cap and the side we see, stocked. */
const gondola = (ctx: Ctx2D, x0: number, x1: number, z0: number, z1: number, h: number, seed: string) => {
  const face = L.ox < x0 ? x0 : x1;
  const shelves = [0.12, 0.45, 0.8, 1.15];
  sideOn(ctx, face, 0, h, z0, z1, I.light, 1.6);
  shelfGoods(ctx, face, z0, z1, shelves, seed);
  sideOn(ctx, face, h - 0.12, h, z0, z1, I.mid, 1.2);
  // the end cap toward us
  upright(ctx, x0, x1, 0, h, z0, I.paper, 1.8);
  const r = rng(`${seed}-cap`);
  for (const y of shelves) {
    upright(ctx, x0 + 0.03, x1 - 0.03, y - 0.03, y, z0 - 0.01, I.dark, 0.6);
    let x = x0 + 0.06;
    while (x < x1 - 0.1) {
      const w = 0.07 + r() * 0.1;
      const top = y + 0.12 + r() * 0.16;
      upright(ctx, x, Math.min(x + w, x1 - 0.05), y, top, z0 - 0.02, r() > 0.5 ? I.light : I.mid, 0.6);
      x += w + 0.015;
    }
  }
  upright(ctx, x0, x1, h - 0.18, h, z0 - 0.02, I.ink, 1.2);
  upright(ctx, x0 + 0.05, x1 - 0.05, h - 0.15, h - 0.03, z0 - 0.03, I.paper, 0);
};

/** Hello Mart's counter and everything on it. Drawn again over a clerk who stands behind it (`far`). */
const konbiniCounter = (ctx: Ctx2D) => {
  const { x0, x1, z0, z1, top } = COUNTER;
  box3(ctx, [x0, x1], [0, top], [z0, z1], { front: I.mid, top: I.paper }, 2.2);
  // the kick plate, the brand stripe, the joints, the edge of the top
  upright(ctx, x0, x1, 0, 0.1, z0 - 0.005, I.ink);
  upright(ctx, x0, x1, 0.6, 0.7, z0 - 0.005, I.paper, 0.8);
  for (let x = x0 + 0.62; x < x1 - 0.2; x += 0.62) {
    seg(ctx, [x, 0.1, z0 - 0.006], [x, 0.6, z0 - 0.006], 0.8);
    seg(ctx, [x, 0.7, z0 - 0.006], [x, top - 0.04, z0 - 0.006], 0.8);
    onFace(ctx, [x - 0.28, 0.7, z0 - 0.01], [0.56, 0, 0], [0, -0.1, 0], 56, 10, () => letter(ctx, "HELLO MART", 28, 5.4, 6.4, FONT_IMPACT, I.ink, "400"));
  }
  upright(ctx, x0 - 0.02, x1 + 0.02, top - 0.04, top, z0 - 0.02, I.dark, 1.2);
  // the hot-snack case at the left end: glass, trays of fried chicken, a HOT card
  const sc = { x0: -1.28, x1: -0.78, z0: 4.55, z1: 4.95, y1: top + 0.4 };
  box3(ctx, [sc.x0, sc.x1], [top, sc.y1], [sc.z0, sc.z1], { front: I.paper, top: I.light }, 1.4);
  for (const ty of [top + 0.05, top + 0.21]) {
    upright(ctx, sc.x0 + 0.02, sc.x1 - 0.02, ty, ty + 0.015, sc.z0 + 0.02, I.mid, 0.6);
    for (let i = 0; i < 4; i += 1) {
      const [bx, by] = P(sc.x0 + 0.08 + i * 0.11, ty + 0.06, sc.z0 + 0.12);
      const s = scaleAt(4.6);
      ctx.fillStyle = I.light;
      ctx.beginPath();
      ctx.ellipse(bx, by, s * 0.05, s * 0.035, 0.3 * i, 0, TAU);
      ctx.fill();
      pen(ctx, 0.7);
      ctx.strokeStyle = I.ink;
      ctx.stroke();
    }
  }
  onFace(ctx, [sc.x0 + 0.12, sc.y1 - 0.02, sc.z0 - 0.01], [0.26, 0, 0], [0, -0.08, 0], 26, 8, () => {
    ctx.fillStyle = I.ink;
    ctx.fillRect(0, 0, 26, 8);
    letter(ctx, "HOT", 13, 4.4, 6.4, FONT_IMPACT, I.paper, "400");
  });
  // Register 1: the till's base, the back of its screen, the customer display on its stalk, the card pad, the change tray
  const tx = 0.0;
  box3(ctx, [tx, tx + 0.42], [top, top + 0.12], [4.62, 4.95], { front: I.dark, top: I.light }, 1.6);
  fill3(
    ctx,
    [
      [tx + 0.04, top + 0.12, 4.86],
      [tx + 0.34, top + 0.12, 4.86],
      [tx + 0.34, top + 0.4, 4.8],
      [tx + 0.04, top + 0.4, 4.8],
    ],
    I.ink,
    1.4
  );
  seg(ctx, [tx + 0.36, top + 0.12, 4.7], [tx + 0.36, top + 0.34, 4.7], 2.2);
  upright(ctx, tx + 0.28, tx + 0.46, top + 0.31, top + 0.44, 4.69, I.paper, 1.4);
  onFace(ctx, [tx + 0.29, top + 0.43, 4.685], [0.16, 0, 0], [0, -0.11, 0], 16, 11, () => {
    letter(ctx, "¥238", 8, 6, 5.4, FONT_CAPTION, I.ink, "900");
  });
  box3(ctx, [tx + 0.47, tx + 0.58], [top, top + 0.05], [4.55, 4.7], { front: I.dark, top: I.mid }, 1);
  box3(ctx, [tx + 0.06, tx + 0.24], [top, top + 0.02], [4.5, 4.6], { front: I.mid, top: I.light }, 0.9);
  // the pothos by the till: a pot, a crown of heart leaves, vines down the counter front
  const potX = 0.78;
  const potZ = 4.62;
  fill3(
    ctx,
    [
      [potX - 0.08, top, potZ],
      [potX + 0.08, top, potZ],
      [potX + 0.1, top + 0.16, potZ],
      [potX - 0.1, top + 0.16, potZ],
    ],
    I.dark,
    1.4
  );
  upright(ctx, potX - 0.105, potX + 0.105, top + 0.14, top + 0.17, potZ - 0.01, I.mid, 1.2);
  const leaf = (x: number, y: number, z: number, size: number, angle: number, tone: string) => {
    const [lx, ly] = P(x, y, z);
    const s = scaleAt(z) * size;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, s);
    ctx.bezierCurveTo(-s * 1.1, s * 0.2, -s * 0.7, -s * 0.9, 0, -s * 0.45);
    ctx.bezierCurveTo(s * 0.7, -s * 0.9, s * 1.1, s * 0.2, 0, s);
    ctx.fillStyle = tone;
    ctx.fill();
    ctx.strokeStyle = I.ink;
    pen(ctx, 1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, s * 0.8);
    ctx.lineTo(0, -s * 0.3);
    pen(ctx, 0.6);
    ctx.stroke();
    ctx.restore();
  };
  const r = rng("pothos");
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI - Math.PI;
    leaf(potX + Math.cos(a) * 0.12 * (0.6 + r() * 0.5), top + 0.2 + Math.abs(Math.sin(a)) * 0.12 + r() * 0.05, potZ - 0.02, 0.045, a + Math.PI / 2, r() > 0.5 ? I.dark : I.mid);
  }
  // vines trailing over the edge and down the front
  ctx.strokeStyle = I.ink;
  for (const [vx, drop] of [
    [potX - 0.12, 0.42],
    [potX + 0.1, 0.62],
    [potX + 0.2, 0.3],
  ] as const) {
    const pts: [number, number][] = [];
    for (let k = 0; k <= 8; k += 1) {
      const y = top + 0.1 - (drop * k) / 8;
      const z = k === 0 ? potZ : z0 - 0.02;
      pts.push(P(vx + Math.sin(k * 1.3) * 0.03, y, z));
    }
    pen(ctx, 0.9);
    ctx.beginPath();
    for (const [i, [px, py]] of pts.entries()) {
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
    for (let k = 2; k <= 8; k += 2) {
      leaf(vx + Math.sin(k * 1.3) * 0.03 + (k % 4 === 0 ? 0.03 : -0.03), top + 0.1 - (drop * k) / 8, z0 - 0.03, 0.035, k % 4 === 0 ? 0.6 : -0.6, k % 4 === 0 ? I.mid : I.dark);
    }
  }
  // a gum stand at the right end
  box3(ctx, [0.92, 1.1], [top, top + 0.14], [4.52, 4.7], { front: I.light, top: I.mid }, 1);
  // the lane sign hung over Register 1
  for (const hx of [0.04, 0.38]) {
    seg(ctx, [hx, 2.26, 4.8], [hx, CEILING, 4.8], 0.8);
  }
  upright(ctx, -0.06, 0.48, 2.06, 2.26, 4.8, I.paper, 1.4);
  onFace(ctx, [-0.06, 2.26, 4.79], [0.54, 0, 0], [0, -0.2, 0], 54, 20, () => {
    ctx.fillStyle = I.ink;
    ctx.beginPath();
    ctx.arc(10, 10, 7.5, 0, TAU);
    ctx.fill();
    letter(ctx, "1", 10, 10.6, 11, FONT_IMPACT, I.paper, "400");
    letter(ctx, "REGISTER", 35, 10.5, 6.6, FONT_CAPTION, I.ink, "900");
  });
};

/** Hello Mart, inside, at night. `sign` is false once the STAFF WANTED sign has come down. */
const konbini = (ctx: Ctx2D, span: Span, sign: boolean) => {
  lens(480);
  I = inksOf(KONBINI_HUE, 0.5);
  nightStreetSouth(ctx, span);
  const [xa, xb] = across(span, GLASS_Z, 6);
  const lights = [1.3, 2.9, 4.5, 6.1];
  // the floor, polished: tiles and the strips mirrored in it
  tiledFloor(ctx, span, GLASS_Z, I.light, 0.6);
  stripCeiling(ctx, xa, xb, GLASS_Z, CEILING, lights);
  // the wall over the glass, and the glass's frame: a sill, a head, a mullion every 1.8 m
  upright(ctx, xa, xb, GLASS_TOP, CEILING, GLASS_Z, I.paper, 1.4);
  upright(ctx, xa, xb, GLASS_TOP - 0.07, GLASS_TOP, GLASS_Z - 0.01, I.mid, 1.4);
  upright(ctx, xa, DOOR.x0, 0, 0.07, GLASS_Z - 0.01, I.mid, 1.2);
  upright(ctx, DOOR.x1, xb, 0, 0.07, GLASS_Z - 0.01, I.mid, 1.2);
  for (let x = -12.6; x < 14; x += 1.8) {
    if (x > DOOR.x0 - 0.1 && x < DOOR.x1 + 0.1) {
      continue;
    }
    upright(ctx, x - 0.04, x + 0.04, 0, GLASS_TOP, GLASS_Z - 0.01, I.mid, 1.2);
    // two strokes of reflection across the pane to its right
    if (hash(`pane${x}`) > 0.35) {
      const [ax, ay] = P(x + 0.35, 1.3, GLASS_Z);
      const [bx, by] = P(x + 0.95, 2.2, GLASS_Z);
      ctx.strokeStyle = I.paper;
      pen(ctx, 1.4);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.moveTo(ax + (bx - ax) * 0.25, ay + 14);
      ctx.lineTo(bx + 0.2 * (bx - ax), by + 18);
      ctx.stroke();
    }
  }
  // the automatic door: two glass leaves in a frame, its works over it, a sticker band, a mat, and the chime
  upright(ctx, DOOR.x0 - 0.06, DOOR.x0, 0, GLASS_TOP, GLASS_Z - 0.02, I.mid, 1.4);
  upright(ctx, DOOR.x1, DOOR.x1 + 0.06, 0, GLASS_TOP, GLASS_Z - 0.02, I.mid, 1.4);
  const mid = (DOOR.x0 + DOOR.x1) / 2;
  for (const [l0, l1] of [
    [DOOR.x0, mid],
    [mid, DOOR.x1],
  ] as const) {
    for (const [f0, f1, g0, g1] of [
      [l0 + 0.02, l1 - 0.02, 0.02, 0.1],
      [l0 + 0.02, l1 - 0.02, GLASS_TOP - 0.18, GLASS_TOP - 0.1],
      [l0 + 0.02, l0 + 0.08, 0.02, GLASS_TOP - 0.1],
      [l1 - 0.08, l1 - 0.02, 0.02, GLASS_TOP - 0.1],
    ] as const) {
      upright(ctx, f0, f1, g0, g1, GLASS_Z - 0.03, I.light, 1);
    }
    upright(ctx, l0 + 0.06, l1 - 0.06, 1.0, 1.08, GLASS_Z - 0.035, I.paper, 0.8);
    onFace(ctx, [l0 + 0.06, 1.08, GLASS_Z - 0.04], [l1 - l0 - 0.12, 0, 0], [0, -0.08, 0], 100, 8, () =>
      letter(ctx, "AUTOMATIC DOOR", 50, 4.4, 5.6, FONT_CAPTION, I.ink, "900")
    );
  }
  box3(ctx, [DOOR.x0 - 0.08, DOOR.x1 + 0.08], [GLASS_TOP - 0.1, GLASS_TOP + 0.14], [GLASS_Z - 0.18, GLASS_Z - 0.02], { front: I.light, bottom: I.mid }, 1.4);
  ground(ctx, DOOR.x0 + 0.05, DOOR.x1 - 0.05, 5.95, GLASS_Z - 0.05, I.dark, 1.2);
  for (let z = 6.1; z < GLASS_Z - 0.1; z += 0.15) {
    seg(ctx, [DOOR.x0 + 0.12, 0, z], [DOOR.x1 - 0.12, 0, z], 0.4);
  }
  // the chime: a little speaker box over the door, its grille, and the sensor beside it
  const cx = DOOR.x0 + 0.35;
  box3(ctx, [cx - 0.1, cx + 0.1], [GLASS_TOP + 0.16, GLASS_TOP + 0.3], [GLASS_Z - 0.12, GLASS_Z - 0.02], { front: I.paper, bottom: I.light }, 1.3);
  const [gx, gy] = P(cx, GLASS_TOP + 0.23, GLASS_Z - 0.125);
  const gs = scaleAt(GLASS_Z);
  ctx.strokeStyle = I.ink;
  pen(ctx, 0.8);
  for (const k of [0.025, 0.045]) {
    ctx.beginPath();
    ctx.arc(gx, gy, gs * k, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = I.ink;
  ctx.beginPath();
  ctx.arc(gx, gy, gs * 0.012, 0, TAU);
  ctx.fill();
  // the magazine rack under the window, east of the counter: three tiers of covers leaning back
  const rk = { x0: -9, x1: -1.6, z: 6.4 };
  box3(ctx, [rk.x0, rk.x1], [0, 0.28], [rk.z, GLASS_Z - 0.05], { front: I.mid, top: I.dark, side: I.mid }, 1.6);
  const mr = rng("magazines");
  for (const [i, ty] of [0.3, 0.56, 0.82].entries()) {
    const z = rk.z + 0.12 + i * 0.12;
    upright(ctx, rk.x0, rk.x1, ty - 0.03, ty, z - 0.02, I.ink, 0.8);
    for (let x = rk.x0 + 0.03; x < rk.x1 - 0.2; x += 0.235) {
      const h = 0.27 + mr() * 0.03;
      const tone = [I.paper, I.light, I.paper, I.mid][Math.floor(mr() * 4)] ?? I.paper;
      upright(ctx, x, x + 0.215, ty, ty + h, z, tone, 0.8);
      upright(ctx, x + 0.015, x + 0.2, ty + h - 0.06, ty + h - 0.015, z - 0.002, mr() > 0.5 ? I.ink : I.dark);
      if (mr() > 0.4) {
        const [fx, fy] = P(x + 0.107, ty + h * 0.45, z - 0.003);
        ctx.fillStyle = mr() > 0.5 ? I.dark : I.mid;
        ctx.beginPath();
        ctx.ellipse(fx, fy, scaleAt(z) * 0.05, scaleAt(z) * 0.07, 0, 0, TAU);
        ctx.fill();
      }
    }
  }
  // the clerk's side: a cabinet along the glass, the coffee machine on it, cups stacked
  box3(ctx, [BACK.x0, BACK.x1], [0, 0.95], [BACK.z0, GLASS_Z - 0.03], { front: I.mid, top: I.paper }, 1.8);
  for (let x = BACK.x0 + 0.42; x < BACK.x1; x += 0.42) {
    seg(ctx, [x, 0.05, BACK.z0 - 0.005], [x, 0.9, BACK.z0 - 0.005], 0.8);
  }
  box3(ctx, [0.45, 0.85], [0.95, 1.6], [6.55, 6.95], { front: I.light, top: I.mid }, 1.6);
  upright(ctx, 0.5, 0.8, 1.25, 1.5, 6.545, I.ink, 1);
  upright(ctx, 0.55, 0.62, 1.4, 1.46, 6.54, I.paper);
  upright(ctx, 0.56, 0.74, 0.97, 1.1, 6.545, I.dark, 1);
  for (let k = 0; k < 4; k += 1) {
    upright(ctx, -0.95, -0.83, 0.95 + k * 0.05, 0.99 + k * 0.05, 6.6, I.paper, 0.7);
  }
  // the STAFF WANTED sign, taped to the glass by the counter
  if (sign) {
    onFace(ctx, [-1.5, 2.08, GLASS_Z - 0.015], [0.6, 0, 0], [0, -0.78, 0], 100, 130, () => staffWanted(ctx));
  }
  // the clock over the till
  onFace(ctx, [-0.42, 2.7, GLASS_Z - 0.03], [0.32, 0, 0], [0, -0.32, 0], 100, 100, () => clockFace(ctx, 2, 14));
  // the shop floor: a gondola run on each side, end on to the lens
  for (const [g0, g1, seed] of [
    [-3.7, -2.6, "gondola-l"],
    [-6.6, -5.5, "gondola-ll"],
    [3.9, 5.0, "gondola-r"],
    [6.9, 8.0, "gondola-rr"],
  ] as const) {
    gondola(ctx, g0, g1, 1.4, 5.4, 1.55, seed);
  }
  konbiniCounter(ctx);
};


/** A dawn cloud as a manga background draws one: a long low streak, gently humped on top, flat beneath, inked round, its underside in the light sheet. */
const cloud = (ctx: Ctx2D, cx: number, cy: number, w: number, seed: string) => {
  if (SINK) {
    // the 3D sky paints its own clouds (set3d/sky.ts)
    return;
  }
  const r = rng(seed);
  const h = w * (0.07 + r() * 0.05);
  const x0 = cx - w / 2;
  const humps = 2 + Math.floor(r() * 2);
  ctx.beginPath();
  ctx.moveTo(x0, cy);
  for (let i = 0; i < humps; i += 1) {
    const a = x0 + (w * i) / humps;
    const b = x0 + (w * (i + 1)) / humps;
    const top = cy - h * (0.6 + r() * 0.6);
    ctx.bezierCurveTo(a + (b - a) * 0.1, top, b - (b - a) * 0.25, top, b, cy - h * 0.25 * (i === humps - 1 ? 0 : 1));
  }
  ctx.quadraticCurveTo(x0 + w * 0.5, cy + h * 0.35, x0, cy);
  ctx.closePath();
  ctx.fillStyle = I.paper;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = I.light;
  ctx.fillRect(x0 - 10, cy - h * 0.2, w + 20, h * 2);
  ctx.restore();
  ctx.strokeStyle = I.ink;
  pen(ctx, 0.8);
  ctx.stroke();
};

/** A pale dawn sky: paper, a band of light tone overhead, a few clouds. */
const paleSky = (ctx: Ctx2D, span: Span, seed: string, top = 200) => {
  if (SINK) {
    return;
  }
  ctx.fillStyle = I.light;
  ctx.fillRect(span.x0, span.y0, span.x1 - span.x0, Math.max(0, top - span.y0));
  const cr = rng(seed);
  const n = Math.round((span.x1 - span.x0) / 420);
  for (let i = 0; i < n; i += 1) {
    const cx = span.x0 + cr() * (span.x1 - span.x0);
    const cy = top + 150 + cr() * 360;
    cloud(ctx, cx, cy, 160 + cr() * 300, `${seed}${i}`);
  }
};

/** The sun just up: a white disc in an inked ring, a ring of light tone round its glare, fine rays. */
const lowSun = (ctx: Ctx2D, x: number, y: number, size: number) => {
  if (SINK) {
    return;
  }
  glow2(ctx, x, y, 190 * size, [I.light, I.paper]);
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.2);
  ctx.beginPath();
  ctx.arc(x, y, 40 * size, 0, TAU);
  ctx.stroke();
  const rr = rng("sun-rays");
  pen(ctx, 0.7);
  ctx.beginPath();
  for (let i = 0; i < 44; i += 1) {
    const a = (i / 44) * TAU;
    const r0 = (200 + rr() * 30) * size;
    const r1 = r0 + (40 + rr() * 260) * size;
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
  ctx.stroke();
};

// ---------------------------------------------------------------- the Sakuragi crossing

/**
 * The junction of the plot's overhead plan, seen from the west down
 * Sakuragi-dori (set x runs south, z runs east, both in metres from the middle
 * of the crossing). North is on the left: Hello Mart's glass front on the
 * near side of the road, its door at the west end where the crossing starts;
 * the side street opens to the south across the road, right opposite.
 */
const ST = {
  kerbN: -3.2,
  kerbS: 3.2,
  frontN: -5.6,
  frontS: 5.4,
  cross: [-2, 2] as const,
  side: [-2.2, 2.2] as const,
  shop: [-1.0, 13] as const,
  door: [-0.8, 0.6] as const,
};
const STREET_LENS = { cx: 560, yaw: 0.05, ox: -0.8, oz: -5.2 };

type Mode = { night: boolean };

/** One building on the street: its front to the road, its west end if a gap or a lower neighbour shows it, windows floor by floor. */
const roadBuilding = (ctx: Ctx2D, m: Mode, side: -1 | 1, z0: number, z1: number, h: number, seed: string, ground: "shutter" | "shop" | "wall") => {
  const xf = side < 0 ? ST.frontN : ST.frontS;
  const xb = xf + side * 14;
  const r = rng(seed);
  const face = m.night ? I.ink : side < 0 ? I.light : I.mid;
  const end = m.night ? I.ink : I.dark;
  const edge = m.night ? I.paper : I.ink;
  // in the round each building is its own render or tile (bldg.v0..v3; a table without them falls back to bldg)
  const was = setMat(SINK ? `bldg.v${Math.floor(hash(`${seed}-face`) * 4)}` : "bldg");
  // the west end, toward the lens
  fill3(
    ctx,
    [
      [xf, 0, z0],
      [xb, 0, z0],
      [xb, h, z0],
      [xf, h, z0],
    ],
    end,
    1.2,
    edge
  );
  sideOn(ctx, xf, 0, h, z0, z1, face, 1.4, edge);
  // a parapet along the roof
  setMat("bldg.parapet");
  sideOn(ctx, xf - side * 0.02, h - 0.35, h, z0, z1, m.night ? I.dark : I.paper, 1, edge);
  if (SINK) {
    // the 3D building has a roof, which no lens in the street saw
    fill3(
      ctx,
      [
        [xf, h - 0.3, z0],
        [xb, h - 0.3, z0],
        [xb, h - 0.3, z1],
        [xf, h - 0.3, z1],
      ],
      I.dark
    );
  }
  // floors of windows; at night some are lit
  for (let fy = 3.6; fy < h - 1.2; fy += 3) {
    for (let z = z0 + 0.7; z < z1 - 1.3; z += 2.1) {
      const lit = m.night && r() > 0.62;
      const glass = m.night ? (lit ? I.paper : I.dark) : side < 0 ? I.mid : I.dark;
      setMat("bldg.window");
      sideOn(ctx, xf - side * 0.03, fy, fy + 1.4, z, z + 1.3, glass, 0.8, edge);
      if (lit && r() > 0.5) {
        // a curtain half drawn
        setMat("bldg.curtain");
        sideOn(ctx, xf - side * 0.04, fy, fy + 1.4, z, z + 0.45, I.light, 0.6, edge);
      }
    }
    // a balcony rail along each floor
    setMat("bldg.rail");
    seg(ctx, [xf - side * 0.3, fy - 0.35, z0 + 0.3], [xf - side * 0.3, fy - 0.35, z1 - 0.3], 0.9, edge);
  }
  if (ground === "shutter") {
    setMat("bldg.shutter");
    sideOn(ctx, xf - side * 0.03, 0, 2.6, z0 + 0.3, z1 - 0.3, m.night ? I.dark : I.mid, 1, edge);
    setMat("bldg.shutter.rib");
    for (let y = 0.25; y < 2.6; y += 0.25) {
      seg(ctx, [xf - side * 0.04, y, z0 + 0.3], [xf - side * 0.04, y, z1 - 0.3], 0.6, I.ink);
    }
    setMat("bldg.sign");
    sideOn(ctx, xf - side * 0.05, 2.75, 3.3, z0 + 0.3, z1 - 0.3, m.night ? I.mid : I.paper, 1, edge);
  } else if (ground === "shop") {
    const lit = m.night && r() > 0.4;
    setMat("bldg.shop");
    sideOn(ctx, xf - side * 0.03, 0.1, 2.5, z0 + 0.4, z1 - 0.4, lit ? I.light : m.night ? I.dark : I.mid, 1, edge);
    setMat("bldg.sign");
    sideOn(ctx, xf - side * 0.05, 2.7, 3.3, z0 + 0.3, z1 - 0.3, lit ? I.paper : m.night ? I.mid : I.paper, 1, edge);
    if (lit) {
      light3([xf - side * 0.9, 1.4, (z0 + z1) / 2], "shop", Math.min(1.6, (z1 - z0) / 6));
    }
  }
  setMat(was);
};

/**
 * In the round only: a lit sign hung out from a front over the pavement, a
 * column of four characters on each face, on brackets off the wall, near the
 * building's end toward the lens. Its colours by the tone it is given (the
 * port's sign.kanji table).
 */
const kanjiSign3 = (ctx: Ctx2D, side: -1 | 1, xf: number, z: number, top: number, seed: string) => {
  const r = rng(seed);
  const w = 0.55 + r() * 0.2;
  const tall = 4 * w * 1.12;
  const y1 = Math.min(top - 0.5, 3.4 + tall + r() * 2.5);
  const y0 = y1 - tall;
  const xa = xf - side * 0.3;
  const xb = xa - side * w;
  const tone = [I.paper, I.light, I.mid, I.dark][Math.floor(r() * 4)] ?? I.paper;
  const was = setMat("sign.frame");
  for (const y of [y0 + 0.35, y1 - 0.35]) {
    captureItem({ k: "line", a: [xf, y, z], b: [xa, y, z], px: 1.2, tone: "ink" });
  }
  box3(ctx, [Math.min(xa, xb) - 0.03, Math.max(xa, xb) + 0.03], [y0 - 0.05, y1 + 0.05], [z - 0.07, z + 0.07], { front: I.ink });
  setMat("sign.kanji");
  for (const zz of [z - 0.075, z + 0.075]) {
    captureItem({
      k: "poly",
      pts: [
        [xa, y0, zz],
        [xb, y0, zz],
        [xb, y1, zz],
        [xa, y1, zz],
      ],
      tone: toneOf(tone),
      fill: tone,
    });
  }
  setMat(was);
};

/**
 * In the round only: a drinks machine against a front, its lit face to the
 * road (`toward` the way it faces across the street), the slot at its foot,
 * the light it throws on the wet pavement.
 */
const vending3 = (ctx: Ctx2D, xf: number, z: number, toward: -1 | 1) => {
  const xFace = xf + toward * 0.78;
  const was = setMat("vend");
  box3(ctx, [Math.min(xf + toward * 0.02, xFace), Math.max(xf + toward * 0.02, xFace)], [0, 1.83], [z - 0.5, z + 0.5], { front: I.mid, side: I.paper, top: I.mid });
  setMat("vend.slot");
  const x = xFace + toward * 0.004;
  captureItem({
    k: "poly",
    pts: [
      [x, 0.18, z - 0.32],
      [x, 0.18, z + 0.32],
      [x, 0.46, z + 0.32],
      [x, 0.46, z - 0.32],
    ],
    tone: "ink",
    fill: I.ink,
  });
  light3([xFace + toward * 0.6, 1.3, z], "vend");
  setMat(was);
};

/** A street lamp on a pavement: the pole, the arm out over the road, the head, and at night its light. */
const streetLamp = (ctx: Ctx2D, m: Mode, x: number, z: number, toward: number) => {
  const tip = x + toward * 1.6;
  const was = setMat("lamp.pole");
  seg(ctx, [x, 0, z], [x, 6.2, z], 3, m.night ? I.dark : I.ink);
  seg(ctx, [x, 6.2, z], [tip, 6.5, z], 2.2, m.night ? I.dark : I.ink);
  setMat("lamp.head");
  fill3(
    ctx,
    [
      [tip - 0.3, 6.45, z - 0.15],
      [tip + 0.3, 6.45, z - 0.15],
      [tip + 0.3, 6.35, z + 0.15],
      [tip - 0.3, 6.35, z + 0.15],
    ],
    m.night ? I.paper : I.mid,
    1
  );
  if (SINK) {
    // the head's housing over the lamp
    setMat("lamp.pole");
    fill3(
      ctx,
      [
        [tip - 0.32, 6.5, z - 0.17],
        [tip + 0.32, 6.5, z - 0.17],
        [tip + 0.32, 6.5, z + 0.17],
        [tip - 0.32, 6.5, z + 0.17],
      ],
      I.ink
    );
  }
  if (m.night) {
    lampLight(ctx, tip, 6.3, z, 0.9, true);
    reflection(ctx, tip, 6.3, z, 0.12);
  }
  setMat(was);
};

/** A pedestrian signal on its pole, two boxes facing along the crossing, the lit one glowing at night. */
const walkSignal = (ctx: Ctx2D, m: Mode, x: number, z: number, faces: number) => {
  const was = setMat("signal.pole");
  seg(ctx, [x, 0, z], [x, 3.2, z], 2.6, m.night ? I.mid : I.ink);
  setMat("signal");
  for (const [i, y] of [2.55, 2.0].entries()) {
    box3(ctx, [x - 0.12, x + 0.12], [y, y + 0.5], [z - 0.2, z + 0.2], { front: m.night ? I.dark : I.mid, side: m.night ? I.ink : I.dark }, 1, );
    if (m.night && i === 0 && ahead(x, z) > 1.5) {
      const [gx, gy] = P(x + faces * 0.14, y + 0.25, z);
      glow2(ctx, gx, gy, scaleAt(ahead(x, z)) * 0.35, [I.dark, I.mid, I.paper], 1.2);
    }
    if (SINK && m.night && i === 0) {
      // the lit figure on the signal's face, toward the crossing
      const fx = x + faces * 0.125;
      captureItem({
        k: "poly",
        pts: [
          [fx, y + 0.08, z - 0.15],
          [fx, y + 0.08, z + 0.15],
          [fx, y + 0.42, z + 0.15],
          [fx, y + 0.42, z - 0.15],
        ],
        tone: "paper",
        fill: I.paper,
        mat: "signal.lit",
      });
      light3([x + faces * 0.4, y + 0.25, z], "signal");
    }
  }
  // the push-button box
  box3(ctx, [x - 0.08, x + 0.08], [1.1, 1.4], [z - 0.12, z + 0.12], { front: m.night ? I.mid : I.paper, side: I.light }, 0.8);
  setMat(was);
};

/** The traffic light for cars coming east, hung over the near lane past the crossing, facing the lens. */
const carSignal = (ctx: Ctx2D, m: Mode) => {
  const z = 3.4;
  const x0 = ST.kerbN - 0.4;
  const was = setMat("signal.pole");
  seg(ctx, [x0, 0, z], [x0, 5.4, z], 3.2, m.night ? I.mid : I.ink);
  seg(ctx, [x0, 5.2, z], [x0 + 2.6, 5.2, z], 2.2, m.night ? I.mid : I.ink);
  const hx = x0 + 1.6;
  setMat("signal");
  box3(ctx, [hx - 0.62, hx + 0.62], [4.85, 5.2], [z - 0.12, z + 0.08], { front: m.night ? I.dark : I.mid, bottom: I.ink }, 1.2);
  for (const [i, k] of [-0.4, 0, 0.4].entries()) {
    const [lx, ly] = P(hx + k, 5.02, z - 0.13);
    const rr = scaleAt(ahead(hx, z)) * 0.13;
    const lit = i === 2;
    ctx.fillStyle = lit && m.night ? I.paper : I.ink;
    ctx.beginPath();
    ctx.arc(lx, ly, rr, 0, TAU);
    ctx.fill();
    if (lit && m.night) {
      glow2(ctx, lx, ly, rr * 2.8, [I.dark, I.mid, I.light, I.paper]);
    }
    if (SINK) {
      const on = lit && m.night;
      const lamp = disc(hx + k, 0, 0, 0.13, 16).map(([px, , pz]): V3 => [px, 5.02 + pz, z - 0.13]);
      captureItem({ k: "poly", pts: lamp, tone: on ? "paper" : "ink", fill: on ? I.paper : I.ink, mat: on ? "signal.red" : "signal.lamp" });
      if (on) {
        light3([hx + k, 5.02, z - 0.4], "signal-red");
      }
    }
  }
  setMat(was);
};

/** A wooden-looking utility pole with its cross-arm and a transformer drum. */
const utilityPole = (ctx: Ctx2D, m: Mode, x: number, z: number) => {
  const c = m.night ? I.ink : I.ink;
  const was = setMat("pole");
  seg(ctx, [x, 0, z], [x, 10.5, z], 4, c);
  setMat("pole.arm");
  seg(ctx, [x - 0.9, 9.6, z], [x + 0.9, 9.6, z], 2.4, c);
  seg(ctx, [x - 0.7, 8.6, z], [x + 0.7, 8.6, z], 2, c);
  setMat("pole.box");
  box3(ctx, [x + 0.15, x + 0.6], [7.0, 7.9], [z - 0.22, z + 0.22], { front: m.night ? I.dark : I.mid, side: I.dark }, 1);
  setMat(was);
};

/** Hello Mart's front as the street sees it: the lit glass, its door at the west end, the fascia, the sign by the door. */
const shopFrontSideOn = (ctx: Ctx2D, m: Mode, sign: boolean) => {
  const xf = ST.frontN;
  const [z0, z1] = ST.shop;
  // the building over it: three floors of flats
  roadBuilding(ctx, m, -1, z0 - 0.2, z1 + 0.2, 11.5, "mart-flats", "wall");
  // the glass, lit from inside, and the shelves and strip lights seen through it
  const was = setMat("mart.glass");
  sideOn(ctx, xf + 0.02, 0.05, 2.5, z0, z1, m.night ? I.paper : I.light, 1.6);
  if (SINK && m.night) {
    for (let z = z0 + 1; z < z1; z += 3) {
      light3([xf + 1.0, 1.3, z], "shop", 1.2);
    }
  }
  setMat("mart.frame");
  for (let z = z0 + 1.6; z < z1; z += 1.8) {
    sideOn(ctx, xf + 0.03, 0.05, 2.5, z - 0.05, z + 0.05, m.night ? I.mid : I.ink, 0.6);
  }
  // shelves and the magazine rack through the glass
  setMat("mart.shelf");
  sideOn(ctx, xf - 0.5, 0.05, 0.95, ST.door[1] + 1.8, z1 - 0.3, m.night ? I.light : I.mid, 0.8);
  for (let z = ST.door[1] + 2.2; z < z1 - 0.5; z += 1.6) {
    sideOn(ctx, xf - 2.5, 0.05, 1.55, z, z + 1.0, m.night ? I.light : I.mid, 0.6);
  }
  // the door at the west end, its frame
  setMat("mart.door");
  sideOn(ctx, xf + 0.04, 0.05, 2.4, ST.door[0], ST.door[1], m.night ? I.light : I.mid, 2);
  seg(ctx, [xf + 0.05, 0.05, (ST.door[0] + ST.door[1]) / 2], [xf + 0.05, 2.4, (ST.door[0] + ST.door[1]) / 2], 1.4);
  // the fascia: a lit band with the name on it
  setMat("mart.fascia");
  sideOn(ctx, xf + 0.06, 2.6, 3.4, z0, z1, I.paper, 1.8);
  setMat("mart.stripe");
  sideOn(ctx, xf + 0.07, 2.6, 2.75, z0, z1, I.ink, 0.8);
  if (SINK) {
    // in the round the chain's second band of colour along the fascia's top
    setMat("mart.stripe2");
    sideOn(ctx, xf + 0.07, 3.3, 3.4, z0, z1, I.ink);
  }
  setMat("mart.sign");
  onFace(ctx, [xf + 0.08, 3.35, z0 + 1.2], [0, 0, z1 - z0 - 2.4], [0, -0.55, 0], 200, 10, () =>
    letter(ctx, "HELLO MART", 100, 5.5, 9.6, FONT_IMPACT, I.ink, "400")
  );
  if (sign) {
    onFace(ctx, [xf + 0.05, 2.0, ST.door[1] + 0.3], [0, 0, 0.6], [0, -0.78, 0], 100, 130, () => staffWanted(ctx));
  }
  // the light the glass throws on the pavement at night
  setMat("printed");
  if (m.night) {
    for (let z = z0; z < z1; z += 1.8) {
      fill3(
        ctx,
        [
          [xf, 0, z + 0.06],
          [xf, 0, z + 1.74],
          [ST.kerbN, 0, z + 2.0],
          [ST.kerbN, 0, z + 0.1],
        ],
        I.light
      );
    }
  }
  setMat(was);
};

/**
 * In the round only: what a Japanese street has overhead and along its
 * pavements that the 2D set leaves out: poles on the north side too, the
 * wires along both sides in tiers sagging between the poles, the service
 * drops slung across the road to the fronts, and drinks machines glowing by
 * the shop.
 */
const streetDressing3 = (ctx: Ctx2D, m: Mode) => {
  const north = [93, 63, 33];
  const south = [82, 52, 22, -8];
  const xn = ST.kerbN - 0.45;
  const xs = ST.frontS - 0.5;
  for (const z of north) {
    utilityPole(ctx, m, xn, z);
  }
  const was = setMat("wire");
  // the tiers along each side: two on the top arm, two on the lower, a fat cable lower still
  for (const [x, zs] of [
    [xs, south],
    [xn, [...north, 3]],
  ] as const) {
    for (const [dx, y] of [
      [-0.8, 9.6],
      [0.8, 9.6],
      [-0.6, 8.6],
      [0.6, 8.6],
    ] as const) {
      if (x === xs && y > 9) {
        // the 2D set's own two
        continue;
      }
      captureItem({ k: "wire", pts: sagging(zs.map((z): V3 => [x + dx, y, z]), 0.55), px: 0.9 });
    }
    setMat("wire.cable");
    captureItem({ k: "wire", pts: sagging(zs.map((z): V3 => [x + 0.25, 7.5, z]), 0.7), px: 2 });
    setMat("wire");
  }
  // service drops slung across the road from the poles to the fronts opposite, and one pole to pole
  for (const z of south.slice(0, 3)) {
    captureItem({ k: "wire", pts: sagging([[xs - 0.6, 8.6, z], [ST.frontN, 6.8, z + 4]], 0.9), px: 0.8 });
    captureItem({ k: "wire", pts: sagging([[xs - 0.7, 8.55, z], [ST.frontN, 7.6, z - 3]], 0.8), px: 0.8 });
  }
  for (const z of north) {
    captureItem({ k: "wire", pts: sagging([[xn + 0.6, 8.6, z], [ST.frontS, 7.0, z + 3]], 0.9), px: 0.8 });
  }
  captureItem({ k: "wire", pts: sagging([[xn + 0.8, 9.6, 33], [xs - 0.8, 9.6, 22]], 0.6), px: 0.9 });
  setMat(was);
  // drinks machines: a pair past the shop on the north side, one on the south
  vending3(ctx, ST.frontN, 14.2, 1);
  vending3(ctx, ST.frontN, 15.25, 1);
  vending3(ctx, ST.frontS, 27.8, -1);
};

/** The street of the plan, by night or at dawn. */
const street = (ctx: Ctx2D, span: Span, m: Mode, sign: boolean) => {
  lens(STREET_LENS.cx, STREET_LENS.yaw, STREET_LENS.ox, STREET_LENS.oz);
  const sky = m.night ? I.dark : I.paper;
  fillAll(ctx, span, sky);
  const sun = P(2, 3.4, 400);
  const dawnSun = () => lowSun(ctx, sun[0], sun[1], 1);
  if (!m.night) {
    paleSky(ctx, span, "dawn-clouds");
  }
  // the ground right out to the horizon
  ctx.fillStyle = m.night ? I.ink : I.light;
  ctx.fillRect(span.x0, HZ, span.x1 - span.x0, span.y1 - HZ);
  const zFar = 400;
  // pavements and the road
  const was = setMat("pavement");
  ground(ctx, ST.frontN - 20, ST.kerbN, -60, zFar, m.night ? I.dark : I.paper);
  ground(ctx, ST.kerbS, ST.frontS + 20, -60, zFar, m.night ? I.dark : I.paper);
  setMat("road");
  ground(ctx, ST.kerbN, ST.kerbS, -60, zFar, m.night ? I.ink : I.light);
  // the side street's road surface, running off south
  ground(ctx, ST.kerbS, 90, ST.side[0] + 0.4, ST.side[1] - 0.4, m.night ? I.ink : I.light);
  // paving joints on the pavements, near ones only
  setMat("joint");
  for (let z = -20; z < 40; z += 1.2) {
    seg(ctx, [ST.frontN, 0, z], [ST.kerbN, 0, z], 0.35);
    if (z < ST.side[0] || z > ST.side[1]) {
      seg(ctx, [ST.kerbS, 0, z], [ST.frontS, 0, z], 0.35);
    }
  }
  // the kerbs: a pale face and a line along each top
  setMat("kerb");
  for (const [kx, s] of [
    [ST.kerbN, -1],
    [ST.kerbS, 1],
  ] as const) {
    for (const [a, b] of s > 0
      ? [
          [-60, ST.side[0] + 0.4],
          [ST.side[1] - 0.4, zFar],
        ]
      : [[-60, zFar]]) {
      fill3(
        ctx,
        [
          [kx, 0, a],
          [kx, 0, b],
          [kx, 0.15, b],
          [kx, 0.15, a],
        ],
        m.night ? I.mid : I.paper,
        1.2
      );
    }
  }
  // the long shadows of a dawn: everything standing throws one back toward the lens
  setMat("printed");
  if (!m.night) {
    const shadow = (x: number, z: number, h: number, w: number) => {
      const len = h * 8;
      const dx = -0.06;
      fill3(
        ctx,
        [
          [x - w, 0.01, z],
          [x + w, 0.01, z],
          [x + w + dx * len, 0.01, z - len],
          [x - w + dx * len, 0.01, z - len],
        ],
        I.dark
      );
    };
    for (const z of [118, 96, 78, 60, 41, 23, 4.5, -14]) {
      shadow(ST.kerbS + 0.5, z, 6.3, 0.12);
      shadow(ST.kerbS - 1.1, z, 6.4, 0.35);
    }
    for (const z of [82, 52, 22, -8]) {
      shadow(ST.frontS - 0.5, z, 10.5, 0.2);
    }
    shadow(ST.kerbN - 0.4, 3.4, 5.4, 0.12);
    shadow(ST.kerbN + 1.2, 3.4, 5.2, 0.62);
    shadow(ST.kerbN - 0.4, ST.cross[0] - 0.4, 3.2, 0.1);
    shadow(ST.kerbS + 0.4, ST.cross[1] + 0.4, 3.2, 0.1);
    // the sun's glare running down the middle of the road
    fill3(
      ctx,
      [
        [-0.5, 0.005, 30],
        [0.9, 0.005, 30],
        [1.2, 0.005, zFar],
        [-0.3, 0.005, zFar],
      ],
      I.paper
    );
  }
  // road markings: the centre line, the stop lines, the zebra
  setMat("marking");
  for (let z = -60; z < zFar; z += 8) {
    if (z + 5 > ST.cross[0] - 3 && z < ST.cross[1] + 3) {
      continue;
    }
    ground(ctx, -0.07, 0.07, z, z + 5, I.paper, 0, 0.005);
  }
  ground(ctx, ST.kerbN + 0.2, -0.1, ST.cross[1] + 1.6, ST.cross[1] + 2.0, I.paper, 0, 0.005);
  ground(ctx, 0.1, ST.kerbS - 0.2, ST.cross[0] - 2.0, ST.cross[0] - 1.6, I.paper, 0, 0.005);
  for (let x = ST.kerbN + 0.3; x < ST.kerbS - 0.3; x += 0.9) {
    ground(ctx, x, x + 0.45, ST.cross[0], ST.cross[1], I.paper, m.night ? 0 : 0.8, 0.006);
  }
  // the buildings, far ones first so the near ones cover them
  const r = rng("sakuragi-blocks");
  const north: [number, number, number, string][] = [];
  const south: [number, number, number, string][] = [];
  for (let z = ST.shop[1] + 0.4; z < 260; ) {
    const w = 6 + r() * 9;
    north.push([z, z + w, 7 + r() * 12, `n${z}`]);
    z += w + 0.3;
  }
  for (let z = ST.shop[0] - 0.4; z > -90; ) {
    const w = 6 + r() * 9;
    north.push([z - w, z, 6 + r() * 6, `nw${z}`]);
    z -= w + 0.3;
  }
  for (let z = ST.side[1]; z < 260; ) {
    const w = 6 + r() * 9;
    south.push([z, z + w, 8 + r() * 12, `s${z}`]);
    z += w + 0.3;
  }
  for (let z = ST.side[0]; z > -90; ) {
    const w = 6 + r() * 9;
    south.push([z - w, z, 7 + r() * 8, `sw${z}`]);
    z -= w + 0.3;
  }
  const blocks = [
    ...north.map(([a, b, h, seed]) => ({ side: -1 as const, a, b, h, seed })),
    ...south.map(([a, b, h, seed]) => ({ side: 1 as const, a, b, h, seed })),
  ].sort((p, q) => q.a - p.a);
  let shopDrawn = false;
  let sunDrawn = m.night;
  let nth = 0;
  for (const bl of blocks) {
    if (!sunDrawn && bl.a < 70) {
      dawnSun();
      sunDrawn = true;
    }
    if (!shopDrawn && bl.a < ST.shop[0]) {
      shopFrontSideOn(ctx, m, sign);
      shopDrawn = true;
    }
    roadBuilding(ctx, m, bl.side, bl.a, bl.b, bl.h, bl.seed, hash(bl.seed) > 0.5 ? "shop" : "shutter");
    // in the round every third building hangs a lit sign out over the pavement
    nth += 1;
    if (SINK && nth % 3 === 0 && bl.h > 8.5 && bl.a > 6) {
      kanjiSign3(ctx, bl.side, bl.side < 0 ? ST.frontN : ST.frontS, bl.a + 0.9, bl.h, `${bl.seed}-sign`);
    }
  }
  if (!shopDrawn) {
    shopFrontSideOn(ctx, m, sign);
  }
  // the side street: its far walls, and at night one lamp far down it
  // the poles and lights along the road, far to near
  const lamps = [118, 96, 78, 60, 41, 23, 4.5, -14];
  for (const z of lamps) {
    streetLamp(ctx, m, ST.kerbS + 0.5, z, -1);
  }
  for (const z of [82, 52, 22, -8]) {
    utilityPole(ctx, m, ST.frontS - 0.5, z);
  }
  // wires: from pole to pole along the south side, and over the road to the flats
  setMat("wire");
  ctx.strokeStyle = I.ink;
  for (const k of [-0.8, 0.8]) {
    if (SINK) {
      captureItem({ k: "wire", pts: sagging([82, 52, 22, -8, -38].map((z): V3 => [ST.frontS - 0.5 + k, 9.6, z]), 0.5), px: 0.9 });
      continue;
    }
    const pts = [82, 52, 22, -8, -38].filter((z) => ahead(ST.frontS - 0.5 + k, z) > 1).map((z) => P(ST.frontS - 0.5 + k, 9.6, z));
    pen(ctx, 0.9);
    ctx.beginPath();
    for (const [i, [px, py]] of pts.entries()) {
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        const [qx, qy] = pts[i - 1] ?? [px, py];
        ctx.quadraticCurveTo((px + qx) / 2, Math.max(py, qy) + Math.abs(px - qx) * 0.12, px, py);
      }
    }
    ctx.stroke();
  }
  if (SINK) {
    streetDressing3(ctx, m);
  }
  carSignal(ctx, m);
  walkSignal(ctx, m, ST.kerbN - 0.4, ST.cross[0] - 0.4, 1);
  walkSignal(ctx, m, ST.kerbS + 0.4, ST.cross[1] + 0.4, -1);
  // the shop's light in the wet road
  if (m.night) {
    for (let z = ST.shop[0] + 0.8; z < ST.shop[1]; z += 1.8) {
      reflection(ctx, ST.kerbN + 0.3, 1.6, z, 0.16);
    }
  }
  setMat(was);
};

// ---------------------------------------------------------------- Hello Mart, outside

/**
 * Hello Mart from the road at night, looking north at its front: the lit
 * glass with the STAFF WANTED sign by the door, the door at the west end,
 * the HELLO MART fascia, three floors of flats over it. The kerb runs along
 * the wide shot's floor, so a figure can sit on it.
 */
const OUT = { front: 7.4, kerb: 4.0, door: [-2.8, -1.2] as const, shop: [-3.1, 9.2] as const };

/** The STAFF WANTED sign on Hello Mart's glass, by the door. */
const martSign = (ctx: Ctx2D) => {
  onFace(ctx, [OUT.door[1] + 0.35, 2.12, OUT.front - 0.03], [0.6, 0, 0], [0, -0.78, 0], 100, 130, () => staffWanted(ctx));
};

/**
 * What stands just inside Hello Mart's window and on its glass, in front of
 * anyone further in: the clerk's cabinet by the door and the magazine rack
 * along the glass (both to the hip), the mullions, and a glint across every
 * pane.
 */
const martGlass = (ctx: Ctx2D) => {
  const zf = OUT.front;
  const s1 = OUT.shop[1];
  upright(ctx, OUT.door[1] + 0.2, OUT.door[1] + 2.7, 0, 0.95, zf + 0.5, I.light, 1.2);
  // the magazine rack along the glass: the backs of the covers in a row
  upright(ctx, OUT.door[1] + 3.0, s1 - 0.1, 0, 0.95, zf + 0.5, I.mid, 1.2);
  for (let x = OUT.door[1] + 3.1; x < s1 - 0.3; x += 0.24) {
    upright(ctx, x, x + 0.2, 0.95, 1.18, zf + 0.55, I.light, 0.6);
  }
  // mullions and a glint across every pane
  for (let x = OUT.shop[0] + 3.6; x < s1; x += 1.8) {
    upright(ctx, x - 0.05, x + 0.05, 0, 2.55, zf - 0.01, I.ink);
  }
  ctx.strokeStyle = I.ink;
  for (let x = OUT.door[1] + 0.4; x < s1 - 0.6; x += 1.8) {
    const [ax, ay] = P(x, 0.9, zf - 0.02);
    const [bx, by] = P(x + 0.8, 2.3, zf - 0.02);
    const gap = scaleAt(zf) * 0.12;
    pen(ctx, 0.8);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.moveTo(ax + gap, ay + gap * 0.4);
    ctx.lineTo(ax + gap + (bx - ax) * 0.6, ay + gap * 0.4 + (by - ay) * 0.6);
    ctx.stroke();
  }
};

/** The depth a figure who stands `far` in the street outside Hello Mart is put at: inside, a metre behind the glass. */
export const MART_INSIDE = OUT.front + 1.0;
/** Across Hello Mart's window, the middle of each pane clear of the sign: where someone inside is seen through it. */
export const MART_PANES = [1.4, 3.2, 5.0, 6.8];

const konbiniOut = (ctx: Ctx2D, span: Span, sign: boolean) => {
  lens(540);
  fillAll(ctx, span, I.ink);
  const zf = OUT.front;
  const [xa, xb] = across(span, zf, 8);
  // the flats over the shop, and the dark neighbours either side
  const r = rng("mart-front");
  upright(ctx, xa, xb, 0, 11.5, zf + 0.6, I.dark, 1, I.ink);
  for (let fy = 3.9; fy < 11; fy += 2.9) {
    for (let x = Math.floor(xa / 2.2) * 2.2 + 0.4; x < xb; x += 2.2) {
      const lit = r() > 0.68;
      upright(ctx, x, x + 1.3, fy, fy + 1.5, zf + 0.59, lit ? I.paper : I.ink, 1);
      if (lit) {
        upright(ctx, x, x + 0.5, fy, fy + 1.5, zf + 0.58, I.light, 0.7);
      }
    }
    // balconies: a pale rail along each floor
    upright(ctx, xa, xb, fy - 0.45, fy - 0.3, zf + 0.3, I.mid, 0.8);
    upright(ctx, xa, xb, fy - 1.3, fy - 0.45, zf + 0.3, I.ink, 0);
  }
  // the roofline against the night
  upright(ctx, xa, xb, 11.5, 11.8, zf + 0.6, I.mid, 1);
  // the neighbour to the west: a shuttered shop
  upright(ctx, xa, OUT.shop[0] - 0.2, 0, 3.2, zf, I.ink, 0.8, I.paper);
  upright(ctx, OUT.shop[0] - 4.5, OUT.shop[0] - 0.6, 0, 2.5, zf - 0.01, I.dark, 1);
  for (let y = 0.2; y < 2.5; y += 0.2) {
    seg(ctx, [OUT.shop[0] - 4.5, y, zf - 0.02], [OUT.shop[0] - 0.6, y, zf - 0.02], 0.6);
  }
  // to the east: vending machines, glowing
  upright(ctx, OUT.shop[1] + 0.2, xb, 0, 3.2, zf, I.ink, 0.8, I.paper);
  for (const [i, vx] of [OUT.shop[1] + 0.6, OUT.shop[1] + 1.65].entries()) {
    const [gx, gy] = P(vx + 0.5, 1.1, zf - 0.6);
    glow2(ctx, gx, gy, scaleAt(zf) * 1.3, [I.dark, I.mid]);
    box3(ctx, [vx, vx + 1.0], [0, 1.85], [zf - 0.75, zf - 0.05], { front: I.paper, side: I.mid, top: I.light }, 1.6);
    for (const row of [1.55, 1.3, 1.05]) {
      for (let k = 0; k < 6; k += 1) {
        upright(ctx, vx + 0.08 + k * 0.145, vx + 0.18 + k * 0.145, row, row + 0.17, zf - 0.76, k % 2 ? I.light : I.mid, 0.6);
      }
    }
    upright(ctx, vx + 0.08, vx + 0.92, 0.12, 0.42, zf - 0.76, I.ink, 0.8);
    upright(ctx, vx + 0.62, vx + 0.82, 0.7, 0.95, zf - 0.76, i === 0 ? I.dark : I.mid, 0.6);
  }
  // the shop: the glass lit from inside and what is seen through it
  const [s0, s1] = OUT.shop;
  upright(ctx, s0, s1, 0, 2.55, zf, I.paper, 1.8);
  // inside: strip lights overhead, shelf tops, the back wall of drinks fridges
  for (const row of [1.6, 2.2]) {
    upright(ctx, s0 + 0.2, s1 - 0.2, row, row + 0.03, zf + 6, I.light, 0);
  }
  for (let x = s0 + 3; x < s1; x += 1.2) {
    upright(ctx, x, x + 0.9, 0.4, 1.75, zf + 6, I.light, 0.6);
    for (let y = 0.6; y < 1.7; y += 0.28) {
      seg(ctx, [x, y, zf + 6], [x + 0.9, y, zf + 6], 0.5);
    }
  }
  for (let x = s0 + 2.6; x < s1 - 1; x += 2.4) {
    upright(ctx, x, x + 1.4, 0, 1.4, zf + 3, I.light, 0.8);
  }
  for (const z of [1.5, 3.0, 4.5]) {
    upright(ctx, s0 + 0.2, s1 - 0.2, 2.42, 2.48, zf + z, I.light, 0.5);
  }
  upright(ctx, OUT.door[1] + 0.3, OUT.door[1] + 2.8, 0.95, 1.08, zf + 2.6, I.mid, 0.9);
  martGlass(ctx);
  // the door: two glass leaves in light frames, the chime box over it
  upright(ctx, OUT.door[0], OUT.door[1], 0, 2.4, zf - 0.02, I.paper, 2);
  for (const [a, b] of [
    [OUT.door[0], (OUT.door[0] + OUT.door[1]) / 2],
    [(OUT.door[0] + OUT.door[1]) / 2, OUT.door[1]],
  ] as const) {
    upright(ctx, a + 0.03, b - 0.03, 0.03, 2.3, zf - 0.03, null, 1.6);
    upright(ctx, a + 0.08, b - 0.08, 1.0, 1.08, zf - 0.035, I.mid, 0.6);
  }
  upright(ctx, OUT.door[0] - 0.1, OUT.door[1] + 0.1, 2.4, 2.6, zf - 0.03, I.light, 1.2);
  upright(ctx, s0, OUT.door[0] - 0.02, 0, 2.55, zf - 0.02, I.mid, 1.4);
  // the sign on the glass by the door
  if (sign) {
    martSign(ctx);
  }
  // the fascia: lit, the name across it between two stripes
  upright(ctx, s0 - 0.1, s1 + 0.1, 2.6, 3.45, zf - 0.08, I.paper, 2.2);
  upright(ctx, s0 - 0.1, s1 + 0.1, 2.6, 2.72, zf - 0.09, I.ink);
  upright(ctx, s0 - 0.1, s1 + 0.1, 3.33, 3.45, zf - 0.09, I.mid, 0.8);
  onFace(ctx, [s0 + 2.5, 3.3, zf - 0.1], [5, 0, 0], [0, -0.55, 0], 500, 55, () => {
    letter(ctx, "HELLO MART", 250, 30, 44, FONT_IMPACT, I.ink, "400");
  });
  // the shop's mark at each end: a ring with a wave in it
  for (const mx of [s0 + 0.9, s1 - 0.9]) {
    const [mx0, my0] = P(mx, 3.02, zf - 0.1);
    const mr = scaleAt(zf) * 0.28;
    ctx.fillStyle = I.ink;
    ctx.beginPath();
    ctx.arc(mx0, my0, mr, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = I.paper;
    pen(ctx, 2.2);
    ctx.beginPath();
    ctx.moveTo(mx0 - mr * 0.6, my0 + mr * 0.1);
    ctx.quadraticCurveTo(mx0 - mr * 0.3, my0 - mr * 0.5, mx0, my0);
    ctx.quadraticCurveTo(mx0 + mr * 0.3, my0 + mr * 0.5, mx0 + mr * 0.6, my0 - mr * 0.1);
    ctx.stroke();
  }
  // the light out of the shop, laid across the pavement to the kerb, pane by pane
  ground(ctx, xa, xb, OUT.kerb, zf, I.dark);
  for (let x = s0 + 0.1; x < s1 - 0.2; x += 1.8) {
    fill3(
      ctx,
      [
        [x + 0.05, 0, zf],
        [x + 1.75, 0, zf],
        [x + 1.6, 0, OUT.kerb + 0.3],
        [x - 0.1, 0, OUT.kerb + 0.3],
      ],
      I.light
    );
  }
  fill3(
    ctx,
    [
      [OUT.door[0], 0, zf],
      [OUT.door[1], 0, zf],
      [OUT.door[1] - 0.1, 0, OUT.kerb + 0.3],
      [OUT.door[0] - 0.3, 0, OUT.kerb + 0.3],
    ],
    I.paper
  );
  for (let z = OUT.kerb + 0.6; z < zf; z += 0.6) {
    seg(ctx, [xa, 0, z], [xb, 0, z], 0.5);
  }
  for (let x = Math.floor(xa / 0.6) * 0.6; x < xb; x += 1.2) {
    seg(ctx, [x, 0, OUT.kerb], [x, 0, zf], 0.4);
  }
  // the kerb: its top and its face, the gutter
  ground(ctx, xa, xb, OUT.kerb - 0.15, OUT.kerb, I.light, 1.2, 0.15);
  upright(ctx, xa, xb, 0, 0.15, OUT.kerb - 0.15, I.mid, 1.4);
  for (let x = Math.floor(xa); x < xb; x += 1) {
    seg(ctx, [x, 0, OUT.kerb - 0.15], [x, 0.15, OUT.kerb - 0.15], 0.6);
  }
  // the road: black and wet, the crossing out from the door, the shop's light in it
  ground(ctx, xa - 20, xb + 20, NEAR, OUT.kerb - 0.15, I.ink);
  for (let x = s0 + 0.9; x < s1; x += 1.8) {
    reflection(ctx, x, 2.2, OUT.kerb - 0.3, 0.22);
  }
  // the walk signal on the kerb by the crossing, facing the road
  const wx = OUT.door[0] - 2.2;
  seg(ctx, [wx, 0.15, OUT.kerb + 0.3], [wx, 3.1, OUT.kerb + 0.3], 3);
  upright(ctx, wx - 0.22, wx + 0.22, 2.4, 2.95, OUT.kerb + 0.25, I.dark, 1, I.paper);
  upright(ctx, wx - 0.22, wx + 0.22, 1.8, 2.35, OUT.kerb + 0.25, I.dark, 1, I.paper);
  const [gx, gy] = P(wx, 2.67, OUT.kerb + 0.2);
  glow2(ctx, gx, gy, scaleAt(OUT.kerb) * 0.3, [I.mid, I.light, I.paper]);
  // a street lamp further along
  const lx = s1 - 1.5;
  seg(ctx, [lx, 0.15, OUT.kerb + 0.35], [lx, 6.4, OUT.kerb + 0.35], 3.4);
  seg(ctx, [lx, 6.4, OUT.kerb + 0.35], [lx, 6.6, OUT.kerb - 1.2], 2.4);
  lampLight(ctx, lx, 6.45, OUT.kerb - 1.2, 0.7, false);
};

// ---------------------------------------------------------------- the footbridge

/**
 * On the footbridge at dawn, looking east over its far railing along the
 * expressway below: the deck under the figures, the railing's bars black
 * against the light, and through and over them the lanes running off toward
 * the sun, trucks going to work, lamp masts and an exit sign, and the town in
 * rows of paler tone the further off they are. The low sun throws the bars'
 * shadows down the deck toward the lens.
 */
const BRIDGE = { rail: 5.2, top: 1.2, drop: 6.5 };
const SUN_FROM = { x: 47, y: 50, z: 400 };

/** A long shadow on the deck from something standing at (x, z), h tall and w wide, thrown toward the lens by the low sun ahead. */
const deckShadow = (ctx: Ctx2D, x: number, z: number, h: number, w: number, tone: string) => {
  const len = h * 8;
  const dx = -SUN_FROM.x / SUN_FROM.z;
  fill3(
    ctx,
    [
      [x - w / 2, 0.002, z],
      [x + w / 2, 0.002, z],
      [x + w / 2 + dx * len, 0.002, z - len],
      [x - w / 2 + dx * len, 0.002, z - len],
    ],
    tone
  );
};

/** A box lorry on the expressway below, coming (its cab toward the lens, lights on) or going (its back doors). */
const lorry = (ctx: Ctx2D, x: number, g: number, z: number, coming: boolean) => {
  if (coming) {
    box3(ctx, [x - 1.2, x + 1.2], [g + 0.9, g + 3.6], [z + 1.9, z + 10], { front: I.light, top: I.paper, side: I.mid }, 1);
    box3(ctx, [x - 1.2, x + 1.2], [g + 0.3, g + 2.7], [z, z + 1.9], { front: I.light, top: I.mid, side: I.mid }, 1);
    upright(ctx, x - 1.05, x + 1.05, g + 1.55, g + 2.5, z - 0.01, I.dark, 0.8);
    upright(ctx, x - 0.9, x + 0.9, g + 0.75, g + 1.2, z - 0.01, I.ink);
    for (const s of [-1, 1]) {
      const [hx, hy] = P(x + s * 0.85, g + 0.6, z - 0.02);
      const rr = scaleAt(ahead(x, z)) * 0.22;
      glow2(ctx, hx, hy, rr * 2.4, [I.light, I.paper]);
    }
    box3(ctx, [x - 1.3, x + 1.3], [g + 0.25, g + 0.5], [z - 0.12, z], { front: I.mid }, 0.8);
  } else {
    box3(ctx, [x - 1.25, x + 1.25], [g + 0.9, g + 3.6], [z, z + 10], { front: I.light, top: I.paper, side: I.mid }, 1);
    seg(ctx, [x, g + 1.0, z - 0.01], [x, g + 3.5, z - 0.01], 0.8);
    upright(ctx, x - 1.25, x + 1.25, g + 0.55, g + 0.9, z - 0.02, I.ink);
    for (const s of [-1, 1]) {
      upright(ctx, x + s * 1.0 - 0.15, x + s * 1.0 + 0.15, g + 0.62, g + 0.8, z - 0.03, I.mid);
    }
  }
};

const footbridge = (ctx: Ctx2D, span: Span) => {
  lens(540);
  I = inksOf(DAWN_HUE, 0.5);
  fillAll(ctx, span, I.paper);
  paleSky(ctx, span, "bridge-clouds", 40);
  const g = -BRIDGE.drop;
  const zr = BRIDGE.rail;
  const [sunX, sunY] = P(SUN_FROM.x, SUN_FROM.y, SUN_FROM.z);
  lowSun(ctx, sunX, sunY, 1.15);
  // a few birds over the sun
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.1);
  const br = rng("bridge-birds");
  for (let i = 0; i < 5; i += 1) {
    const bx = sunX - 260 + br() * 340;
    const by = sunY - 120 - br() * 220;
    const s = 7 + br() * 7;
    ctx.beginPath();
    ctx.moveTo(bx - s, by - s * 0.35);
    ctx.quadraticCurveTo(bx - s * 0.4, by - s * 0.5, bx, by);
    ctx.quadraticCurveTo(bx + s * 0.4, by - s * 0.5, bx + s, by - s * 0.35);
    ctx.stroke();
  }
  // the town, far rows first: the further a row, the paler its tone
  const r = rng("bridge-town");
  for (const [z, tone, hMin, hMax, roadGap] of [
    [700, I.light, 25, 70, false],
    [480, I.light, 18, 55, false],
    [320, I.mid, 14, 46, true],
    [200, I.mid, 12, 34, true],
    [120, I.mid, 9, 24, true],
    [70, I.dark, 8, 18, true],
  ] as const) {
    const [xa, xb] = across(span, z, 20);
    let x = xa;
    while (x < xb) {
      const w = 7 + r() * 16;
      const h = hMin + r() * (hMax - hMin);
      const inRoad = roadGap && x + w > -15 && x < 15;
      if (!inRoad) {
        upright(ctx, x, x + w, g, g + h, z, tone, z < 400 ? 0.9 : 0, I.ink);
        if (z < 400) {
          // windows: ribbons along each floor or a grid of panes, catching the sun
          const ribbon = r() > 0.5;
          const glass = z < 150 ? I.mid : I.paper;
          for (let fy = g + 3; fy < g + h - 2; fy += 3.2) {
            if (ribbon) {
              upright(ctx, x + 0.8, x + w - 0.8, fy, fy + 1.1, z - 0.05, glass);
            } else {
              for (let wx = x + 1; wx < x + w - 1.5; wx += 2.2) {
                upright(ctx, wx, wx + 1.3, fy, fy + 1.6, z - 0.05, glass);
              }
            }
          }
        }
        if (r() > 0.6) {
          // a water tank or a mast on the roof
          upright(ctx, x + w * 0.3, x + w * 0.3 + 2.4, g + h, g + h + 2.2, z - 0.1, tone, z < 250 ? 0.8 : 0, I.ink);
        }
      }
      x += w + r() * 3;
    }
  }
  // the expressway: its surface, the sun's glare down the far lanes, the lanes and the median
  const zNear = 30;
  ground(ctx, -12.5, 12.5, zNear, 900, I.light, 0, g);
  fill3(
    ctx,
    [
      [3.5, g + 0.01, 90],
      [10, g + 0.01, 90],
      [14, g + 0.01, 900],
      [8, g + 0.01, 900],
    ],
    I.paper
  );
  for (const lx of [-8.75, -5.25, 5.25, 8.75]) {
    for (let z = zNear; z < 600; z += 12) {
      ground(ctx, lx - 0.08, lx + 0.08, z, z + 6, I.paper, 0, g + 0.01);
    }
  }
  for (const lx of [-12, 12]) {
    ground(ctx, lx - 0.1, lx + 0.1, zNear, 900, I.ink, 0, g + 0.01);
  }
  box3(ctx, [-0.4, 0.4], [g, g + 0.9], [zNear, 900], { front: I.mid, top: I.paper, side: I.mid }, 0.8);
  // the sound walls along each side
  for (const s of [-1, 1]) {
    sideOn(ctx, s * 12.8, g, g + 3.2, zNear, 900, I.mid, 1);
    for (let z = zNear + 4; z < 300; z += 4) {
      seg(ctx, [s * 12.8, g, z], [s * 12.8, g + 3.2, z], 0.5);
    }
    seg(ctx, [s * 12.8, g + 3.2, zNear], [s * 12.8, g + 3.2, 900], 1.2, I.paper);
  }
  // lorries, far ones first; going away on the left, coming on the right
  const lorries: [number, number, boolean][] = [
    [-7, 260, false],
    [3.5, 210, true],
    [-3.5, 150, false],
    [7, 120, true],
    [-7, 82, false],
    [3.5, 56, true],
    [-3.5, 40, false],
  ];
  for (const [x, z, coming] of lorries) {
    lorry(ctx, x, g, z, coming);
  }
  // the exit sign on its gantry
  const gz = 66;
  for (const s of [-1, 1]) {
    seg(ctx, [s * 12.4, g, gz], [s * 12.4, g + 7.4, gz], 2.4);
  }
  box3(ctx, [-12.6, 12.6], [g + 7.2, g + 7.6], [gz - 0.2, gz + 0.2], { front: I.mid, bottom: I.dark }, 1);
  for (const [name, dist, a, b] of [
    ["Sakuragi", "EXIT 1 km", -11.5, -1.5],
    ["Shinjuku", "4 km", 1.5, 11.5],
  ] as const) {
    // solid black with white letters, the way a printed page shows a green road sign
    upright(ctx, a, b, g + 4.6, g + 7.2, gz - 0.25, I.ink, 1.2);
    onFace(ctx, [a, g + 7.2, gz - 0.3], [b - a, 0, 0], [0, -2.6, 0], 200, 52, () => {
      ctx.strokeStyle = I.paper;
      pen(ctx, 1);
      ctx.strokeRect(5, 4, 190, 44);
      letter(ctx, name, 100, 19, 18, FONT_CAPTION, I.paper, "900");
      letter(ctx, dist, 100, 37, 12, FONT_CAPTION, I.paper, "900");
    });
  }
  // the lamp masts down the median
  for (const z of [580, 420, 300, 210, 150, 105, 75, 50, 34]) {
    seg(ctx, [0, g + 0.9, z], [0, g + 12, z], 1.6);
    seg(ctx, [-2.2, g + 12.4, z], [2.2, g + 12.4, z], 1.4);
    seg(ctx, [0, g + 12, z], [-2.2, g + 12.4, z], 1.2);
    seg(ctx, [0, g + 12, z], [2.2, g + 12.4, z], 1.2);
  }
  // the deck: plates across, the gutter along the railing, the bars' long shadows thrown down it
  const [da, db] = across(span, zr, 4);
  ground(ctx, da, db, NEAR, zr, I.paper);
  ground(ctx, da, db, zr - 0.3, zr, I.light, 0, 0.001);
  for (let x = Math.floor(da / 1.5) * 1.5; x < db; x += 1.5) {
    seg(ctx, [x, 0, NEAR], [x, 0, zr - 0.3], 0.35);
  }
  const posts: number[] = [];
  for (let x = Math.floor(da / 2) * 2; x < db; x += 2) {
    posts.push(x);
  }
  // the railing's rails, bottom to top: a kick plate, three pipes, the handrail
  const rails: [number, number][] = [
    [0, 0.1],
    [0.34, 0.375],
    [0.6, 0.635],
    [0.86, 0.895],
    [BRIDGE.top - 0.08, BRIDGE.top],
  ];
  const dx = -SUN_FROM.x / SUN_FROM.z;
  for (const [y0, y1] of rails) {
    fill3(
      ctx,
      [
        [da + dx * y1 * 8, 0.002, zr - y1 * 8],
        [db + dx * y1 * 8, 0.002, zr - y1 * 8],
        [db + dx * y0 * 8, 0.002, zr - y0 * 8],
        [da + dx * y0 * 8, 0.002, zr - y0 * 8],
      ],
      I.mid
    );
  }
  for (const x of posts) {
    deckShadow(ctx, x, zr, BRIDGE.top, 0.08, I.dark);
  }
  const lamps = [-4.5, 5.5].filter((x) => x > da && x < db);
  for (const x of lamps) {
    deckShadow(ctx, x, zr - 0.15, 4.3, 0.12, I.dark);
  }
  // the railing itself, black against the light, the handrail lit along its top
  for (const [y0, y1] of rails) {
    upright(ctx, da, db, y0, y1, zr, I.ink);
  }
  for (const x of posts) {
    upright(ctx, x - 0.04, x + 0.04, 0, BRIDGE.top, zr - 0.01, I.ink);
  }
  seg(ctx, [da, BRIDGE.top, zr - 0.02], [db, BRIDGE.top, zr - 0.02], 1.2, I.paper);
  // the bridge's name plate on the railing
  if (da < 1.0 && db > 2.1) {
    upright(ctx, 1.0, 2.1, 0.88, 1.08, zr - 0.03, I.paper, 1.2);
    onFace(ctx, [1.0, 1.08, zr - 0.04], [1.1, 0, 0], [0, -0.2, 0], 110, 20, () => {
      letter(ctx, "SAKURAGI FOOTBRIDGE", 55, 10.5, 8.4, FONT_CAPTION, I.ink, "900");
    });
  }
  // lamp posts on the railing, their heads leaning over the deck
  for (const x of lamps) {
    seg(ctx, [x, 0, zr - 0.15], [x, 4.3, zr - 0.15], 3);
    seg(ctx, [x, 4.3, zr - 0.15], [x, 4.5, zr - 0.8], 2.4);
    box3(ctx, [x - 0.22, x + 0.22], [4.38, 4.52], [zr - 1.1, zr - 0.7], { front: I.mid, bottom: I.light }, 1.2);
  }
};

// ---------------------------------------------------------------- Hamada's flat

/**
 * Hamada's one room at dawn, seen from the door: six mats of tatami, the
 * balcony window in the middle of the far wall with grey light coming
 * through it onto the floor, a folded futon in the corner, a low table with
 * the shoebox on it, a little fridge, the closet, and on the wall a calendar
 * still on 2019. The room is unlit: walls and ceiling in the darker sheets.
 * `orders` strews the floor with unfolded orders.
 */
const ROOM = { x0: -1.35, x1: 1.35, back: 4.9, ceil: 2.4, win: [-0.85, 0.85] as const };
const FLAT_HUE: Rgb = [150, 162, 190];

/** A circle lying flat at height y, as a polygon of the set. */
const disc = (x: number, y: number, z: number, rad: number, n = 28): V3[] => {
  const pts: V3[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([x + Math.cos(a) * rad, y, z + Math.sin(a) * rad]);
  }
  return pts;
};

/** The far wall's window: what is outside it, its frame, its two curtains. */
const flatWindow = (ctx: Ctx2D) => {
  const { back, win } = ROOM;
  const [w0, w1] = win;
  const top = 1.95;
  ctx.save();
  if (trace3(ctx, [
    [w0, 0.05, back],
    [w1, 0.05, back],
    [w1, top, back],
    [w0, top, back],
  ])) {
    ctx.clip();
    // grey sky, the block opposite, the balcony rail and a laundry pole
    fillAll(ctx, { x0: -4000, x1: 5000, y0: -4000, y1: 6000 }, I.paper);
    upright(ctx, -6, 6, -8, 2.3, back + 9, I.light, 1);
    for (let fy = -5.2; fy < 2; fy += 2.8) {
      for (let x = -5.6; x < 6; x += 1.9) {
        upright(ctx, x, x + 1.1, fy, fy + 1.3, back + 8.99, I.mid, 0.8);
      }
      upright(ctx, -6, 6, fy - 0.6, fy - 0.45, back + 8.9, I.mid, 0.8);
    }
    ground(ctx, -3, 3, back, back + 1.1, I.mid, 0, -0.05);
    for (let x = -1.6; x < 1.7; x += 0.12) {
      seg(ctx, [x, -0.05, back + 1.05], [x, 1.0, back + 1.05], 0.5);
    }
    upright(ctx, -3, 3, 0.96, 1.04, back + 1.05, I.dark, 0.8);
    seg(ctx, [-3, 1.85, back + 0.7], [3, 1.85, back + 0.7], 0.9);
    // a hanger left on the pole
    const [hx, hy] = P(0.5, 1.85, back + 0.7);
    const s = scaleAt(back + 0.7);
    ctx.strokeStyle = I.ink;
    pen(ctx, 0.7);
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx, hy + s * 0.05);
    ctx.lineTo(hx - s * 0.2, hy + s * 0.15);
    ctx.lineTo(hx + s * 0.2, hy + s * 0.15);
    ctx.lineTo(hx, hy + s * 0.05);
    ctx.stroke();
  }
  ctx.restore();
  // the frame and the two sliding panes, the stiles meeting in the middle
  for (const [a, b, c, d] of [
    [w0 - 0.05, w1 + 0.05, top, top + 0.05],
    [w0 - 0.05, w1 + 0.05, 0, 0.06],
    [w0 - 0.05, w0, 0, top + 0.05],
    [w1, w1 + 0.05, 0, top + 0.05],
    [-0.04, 0.04, 0.06, top],
  ] as const) {
    upright(ctx, a, b, c, d, back - 0.01, I.light, 1);
  }
  upright(ctx, w0, w1, 1.0, 1.03, back - 0.012, I.light, 0.6);
  // the curtain rail, the curtain bunched at the left and the thin one half drawn on the right
  upright(ctx, w0 - 0.35, w1 + 0.35, 2.1, 2.14, back - 0.04, I.ink);
  const curtain = (x0: number, x1: number, tone: string, folds: number) => {
    upright(ctx, x0, x1, 0.02, 2.1, back - 0.05, tone, 1.2);
    for (let k = 1; k < folds; k += 1) {
      const x = x0 + ((x1 - x0) * k) / folds;
      seg(ctx, [x, 0.08, back - 0.06], [x, 2.06, back - 0.06], 0.6, I.ink);
    }
  };
  curtain(w0 - 0.3, w0 + 0.12, I.mid, 5);
  curtain(0.3, w1 + 0.25, I.light, 7);
};

const flat = (ctx: Ctx2D, span: Span, orders: boolean) => {
  lens(540);
  I = inksOf(FLAT_HUE, 0.5);
  fillAll(ctx, span, I.dark);
  const { x0, x1, back, ceil } = ROOM;
  // ceiling, side walls, far wall
  fill3(
    ctx,
    [
      [x0, ceil, NEAR],
      [x1, ceil, NEAR],
      [x1, ceil, back],
      [x0, ceil, back],
    ],
    I.dark,
    1.4
  );
  sideOn(ctx, x0, 0, ceil, NEAR, back, I.mid, 1.6);
  sideOn(ctx, x1, 0, ceil, NEAR, back, I.mid, 1.6);
  upright(ctx, x0, x1, 0, ceil, back, I.dark, 1.6);
  // the moulding along the top of the walls
  for (const x of [x0, x1]) {
    sideOn(ctx, x, ceil - 0.06, ceil, NEAR, back, I.dark, 0.8);
  }
  upright(ctx, x0, x1, ceil - 0.06, ceil, back - 0.005, I.ink);
  // the closet in the right-hand wall: two sliding paper doors and the small cupboard over them
  for (const [a, b] of [
    [1.25, 2.15],
    [2.1, 3.0],
  ] as const) {
    sideOn(ctx, x1 - 0.01, 0.04, 1.85, a, b, I.light, 1.2);
    sideOn(ctx, x1 - 0.015, 0.1, 1.79, a + 0.06, b - 0.06, null, 0.6);
    const [kx, ky] = P(x1 - 0.02, 0.9, b - 0.14);
    ctx.fillStyle = I.ink;
    ctx.beginPath();
    ctx.ellipse(kx, ky, scaleAt(b) * 0.012, scaleAt(b) * 0.03, 0, 0, TAU);
    ctx.fill();
  }
  sideOn(ctx, x1 - 0.01, 1.92, 2.3, 1.25, 3.0, I.light, 1);
  // the light switch by the door
  sideOn(ctx, x0 + 0.01, 1.1, 1.22, 0.5, 0.58, I.light, 0.8);
  flatWindow(ctx);
  // the calendar on the far wall, still on December 2019
  onFace(ctx, [0.86, 1.85, back - 0.01], [0.44, 0, 0], [0, -0.66, 0], 100, 150, () => {
    ctx.fillStyle = I.paper;
    ctx.fillRect(0, 0, 100, 150);
    ctx.strokeStyle = I.ink;
    pen(ctx, 1);
    ctx.strokeRect(0, 0, 100, 150);
    letter(ctx, "2019", 50, 30, 34, FONT_IMPACT, I.ink, "400");
    ctx.fillStyle = I.ink;
    ctx.fillRect(8, 52, 84, 18);
    letter(ctx, "DECEMBER", 50, 61.5, 11, FONT_CAPTION, I.paper, "900");
    pen(ctx, 0.6);
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 7; col += 1) {
        ctx.strokeRect(8 + col * 12.2, 78 + row * 13.5, 10.5, 11.5);
      }
    }
    // the nail it hangs on
    ctx.beginPath();
    ctx.arc(50, 3, 2.4, 0, TAU);
    ctx.fill();
  });
  // the tatami: six mats, their black borders, the weave
  const [fa, fb] = [x0, x1];
  ground(ctx, fa, fb, NEAR, back, I.dark);
  // the grey light from the window laid on the mats, the weave showing where it falls
  const patch: V3[] = [
    [ROOM.win[0], 0.003, back],
    [0.3, 0.003, back],
    [0.42, 0.003, back - 2.3],
    [ROOM.win[0] - 0.25, 0.003, back - 2.3],
  ];
  fill3(ctx, patch, I.light);
  fill3(
    ctx,
    [
      [0.3, 0.003, back],
      [ROOM.win[1], 0.003, back],
      [ROOM.win[1] + 0.12, 0.003, back - 1.6],
      [0.4, 0.003, back - 1.6],
    ],
    I.mid
  );
  ctx.save();
  if (trace3(ctx, patch)) {
    ctx.clip();
    for (let x = fa + 0.05; x < fb; x += 0.06) {
      seg(ctx, [x, 0.004, back - 2.4], [x, 0.004, back], 0.3);
    }
  }
  ctx.restore();
  for (const x of [-0.45, 0.45]) {
    ground(ctx, x - 0.016, x + 0.016, NEAR, back, I.ink, 0, 0.005);
  }
  for (const z of [3.1, 1.3]) {
    ground(ctx, fa, -0.45, z - 0.016, z + 0.016, I.ink, 0, 0.005);
    ground(ctx, 0.45, fb, z - 0.016, z + 0.016, I.ink, 0, 0.005);
  }
  for (const z of [4.0, 2.2, 0.4]) {
    ground(ctx, -0.45, 0.45, z - 0.016, z + 0.016, I.ink, 0, 0.005);
  }
  // the orders, unfolded all over the floor
  if (orders) {
    const r = rng("orders-on-the-floor");
    for (let i = 0; i < 150; i += 1) {
      const cx = fa + 0.12 + r() * (fb - fa - 0.24);
      const cz = 1.1 + r() ** 0.7 * (back - 1.3);
      const a = r() * TAU;
      const [w, d] = [0.1, 0.14];
      const c = Math.cos(a);
      const s = Math.sin(a);
      const corner = (u: number, v: number): V3 => [cx + u * c - v * s, 0.006 + i * 0.00001, cz + u * s + v * c];
      fill3(ctx, [corner(-w, -d), corner(w, -d), corner(w, d), corner(-w, d)], I.paper, 0.6);
      seg(ctx, corner(-w, 0), corner(w, 0), 0.3);
    }
  }
  // the little fridge in the left corner, a kettle and a mug on it
  box3(ctx, [x0 + 0.02, x0 + 0.5], [0, 0.85], [4.3, back - 0.02], { front: I.light, top: I.mid, side: I.light }, 1.4);
  seg(ctx, [x0 + 0.02, 0.6, 4.29], [x0 + 0.5, 0.6, 4.29], 0.8);
  seg(ctx, [x0 + 0.44, 0.65, 4.28], [x0 + 0.44, 0.8, 4.28], 1.4);
  box3(ctx, [x0 + 0.08, x0 + 0.26], [0.85, 1.07], [4.5, 4.68], { front: I.mid, top: I.dark, side: I.mid }, 1);
  box3(ctx, [x0 + 0.32, x0 + 0.41], [0.85, 0.95], [4.4, 4.49], { front: I.paper, side: I.light }, 0.8);
  // the futon, folded in three in the right corner, a pillow on top
  const fz = [3.45, 4.85] as const;
  box3(ctx, [0.62, x1 - 0.02], [0, 0.15], [fz[0], fz[1]], { front: I.mid, top: I.mid, side: I.mid }, 1.2);
  box3(ctx, [0.6, x1 - 0.02], [0.15, 0.3], [fz[0] - 0.02, fz[1]], { front: I.light, top: I.light, side: I.light }, 1.2);
  box3(ctx, [0.58, x1 - 0.02], [0.3, 0.52], [fz[0] - 0.04, fz[1]], { front: I.paper, top: I.paper, side: I.paper }, 1.2);
  for (const y of [0.2, 0.37, 0.44]) {
    seg(ctx, [0.6, y, fz[0] - 0.045], [0.9, y + 0.02, fz[0] - 0.045], 0.35);
  }
  box3(ctx, [0.75, 1.15], [0.52, 0.64], [3.7, 4.0], { front: I.light, top: I.paper, side: I.light }, 1);
  // the low table, the shoebox open on it, a cup, orders unfolded beside it
  const tx = 0.3;
  const tz = 4.05;
  const tr = 0.4;
  for (const a of [0.6, 2.5]) {
    seg(ctx, [tx + Math.cos(a) * tr * 0.7, 0, tz - Math.sin(a) * tr * 0.7], [tx + Math.cos(a) * tr * 0.7, 0.3, tz - Math.sin(a) * tr * 0.7], 2.6);
  }
  fill3(ctx, disc(tx, 0.29, tz, tr), I.mid, 1.2);
  fill3(ctx, disc(tx, 0.32, tz, tr), I.light, 1.4);
  for (const [px, pz, a] of [
    [0.05, 3.85, 0.3],
    [0.48, 3.82, -0.4],
    [0.2, 4.25, 1.2],
  ] as const) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const corner = (u: number, v: number): V3 => [px + u * c - v * s, 0.325, pz + u * s + v * c];
    fill3(ctx, [corner(-0.09, -0.12), corner(0.09, -0.12), corner(0.09, 0.12), corner(-0.09, 0.12)], I.paper, 0.6);
  }
  box3(ctx, [0.28, 0.6], [0.32, 0.44], [4.0, 4.2], { front: I.mid, top: I.ink, side: I.mid }, 1.2);
  for (let k = 0; k < 6; k += 1) {
    const x = 0.31 + k * 0.05;
    seg(ctx, [x, 0.44, 4.03], [x + 0.02, 0.47, 4.17], 1.2, I.paper);
  }
  fill3(
    ctx,
    [
      [0.62, 0.33, 4.02],
      [0.95, 0.33, 4.05],
      [0.95, 0.46, 4.25],
      [0.62, 0.46, 4.22],
    ],
    I.light,
    1
  );
  box3(ctx, [-0.02, 0.07], [0.32, 0.42], [3.95, 4.04], { front: I.paper, top: I.mid }, 0.9);
  // the round ceiling light, off, its pull cord hanging into the room
  fill3(ctx, disc(0, ceil - 0.08, 2.6, 0.26), I.light, 1.2);
  seg(ctx, [0.1, ceil - 0.08, 2.6], [0.1, 1.85, 2.6], 0.7);
  const [kx, ky] = P(0.1, 1.85, 2.6);
  ctx.fillStyle = I.ink;
  ctx.beginPath();
  ctx.ellipse(kx, ky + scaleAt(2.6) * 0.02, scaleAt(2.6) * 0.012, scaleAt(2.6) * 0.025, 0, 0, TAU);
  ctx.fill();
};

// ---------------------------------------------------------------- the lift on the 31st floor

/**
 * The lift hall of the 31st floor of a tower, of an evening, looking into the
 * lift standing open: the car lit and brushed steel inside, a handrail round
 * it, the floor display over the door reading 31, the 31F sign on the stone
 * wall, the other lifts shut either side, the polished floor holding the
 * car's light. A figure sitting on the car's floor sits in the open door.
 */
const LIFT = { wall: 3.9, back: 5.4, half: 0.55, inner: 0.8, head: 2.0, car: 2.25, ceil: 2.75 };
const LIFT_HUE: Rgb = [205, 188, 150];

/** Brushed steel: a sheet of the lighter tone with fine hairlines down it. */
const brushed = (ctx: Ctx2D, x0: number, x1: number, y0: number, y1: number, z: number, tone: string) => {
  upright(ctx, x0, x1, y0, y1, z, tone, 1.2);
  const r = rng(`brushed${x0},${z}`);
  for (let x = x0 + 0.03; x < x1 - 0.02; x += 0.025 + r() * 0.05) {
    const a = y0 + r() * (y1 - y0) * 0.3;
    seg(ctx, [x, a, z - 0.002], [x, y1 - r() * (y1 - y0) * 0.3, z - 0.002], r() > 0.3 ? 0.6 : 0.25, r() > 0.3 ? I.paper : I.ink);
  }
};

/** A pair of lift doors shut in their frame, with the floor display over them. */
const shutLift = (ctx: Ctx2D, x0: number, x1: number, floor: string) => {
  const z = LIFT.wall - 0.01;
  upright(ctx, x0 - 0.08, x1 + 0.08, 0, LIFT.head + 0.08, z, I.light, 1.4);
  brushed(ctx, x0, (x0 + x1) / 2, 0, LIFT.head, z - 0.005, I.light);
  brushed(ctx, (x0 + x1) / 2, x1, 0, LIFT.head, z - 0.005, I.light);
  seg(ctx, [(x0 + x1) / 2, 0, z - 0.01], [(x0 + x1) / 2, LIFT.head, z - 0.01], 1.4);
  const mx = (x0 + x1) / 2;
  upright(ctx, mx - 0.25, mx + 0.25, 2.24, 2.46, z, I.ink, 1);
  onFace(ctx, [mx - 0.25, 2.46, z - 0.01], [0.5, 0, 0], [0, -0.22, 0], 50, 22, () => {
    letter(ctx, floor, 30, 11.5, 13, FONT_IMPACT, I.paper, "400");
    ctx.fillStyle = I.paper;
    ctx.beginPath();
    ctx.moveTo(8, 15);
    ctx.lineTo(14, 7);
    ctx.lineTo(20, 15);
    ctx.closePath();
    ctx.fill();
  });
};

/** The call buttons on their plate, the down one lit. */
const callButtons = (ctx: Ctx2D, x: number) => {
  const z = LIFT.wall - 0.012;
  upright(ctx, x - 0.07, x + 0.07, 1.0, 1.32, z, I.light, 1);
  for (const [y, lit] of [
    [1.24, false],
    [1.08, true],
  ] as const) {
    const [bx, by] = P(x, y, z - 0.005);
    const rr = scaleAt(LIFT.wall) * 0.035;
    if (lit) {
      glow2(ctx, bx, by, rr * 2.2, [I.light, I.paper]);
    }
    ctx.fillStyle = lit ? I.paper : I.mid;
    ctx.strokeStyle = I.ink;
    pen(ctx, 0.9);
    ctx.beginPath();
    ctx.arc(bx, by, rr, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
};

const lift = (ctx: Ctx2D, span: Span) => {
  lens(540);
  I = inksOf(LIFT_HUE, 0.45);
  fillAll(ctx, span, I.dark);
  const { wall, back, half, inner, head, car, ceil } = LIFT;
  const [xa, xb] = across(span, wall, 4);
  // inside the car: its floor, its brushed walls and handrails, its lit ceiling, the buttons by the door
  ground(ctx, -inner, inner, wall, back, I.dark, 1);
  for (let x = -inner + 0.3; x < inner; x += 0.3) {
    seg(ctx, [x, 0, wall], [x, 0, back], 0.5, I.ink);
  }
  fill3(
    ctx,
    [
      [-inner, car, wall],
      [inner, car, wall],
      [inner, car, back],
      [-inner, car, back],
    ],
    I.paper,
    1
  );
  for (const z of [4.1, 4.6]) {
    seg(ctx, [-inner, car, z], [inner, car, z], 0.4);
  }
  for (const s of [-1, 1]) {
    sideOn(ctx, s * inner, 0, car, wall, back, I.light, 1.2);
    for (let z = wall + 0.06; z < back; z += 0.05) {
      seg(ctx, [s * inner, 0.05, z], [s * inner, car - 0.05, z], 0.4, hash(`lw${z}${s}`) > 0.3 ? I.paper : I.ink);
    }
    sideOn(ctx, s * (inner - 0.06), 0.86, 0.92, wall + 0.25, back - 0.12, I.paper, 1);
  }
  brushed(ctx, -inner, inner, 0, car, back, I.light);
  // the car's own floor display at the top of the back wall: 31
  upright(ctx, -0.26, 0.26, 1.93, 2.13, back - 0.004, I.ink, 1);
  onFace(ctx, [-0.26, 2.13, back - 0.006], [0.52, 0, 0], [0, -0.2, 0], 52, 20, () => {
    letter(ctx, "31", 32, 10.8, 15, FONT_IMPACT, I.paper, "400");
    ctx.fillStyle = I.paper;
    ctx.beginPath();
    ctx.moveTo(9, 14);
    ctx.lineTo(14.5, 6);
    ctx.lineTo(20, 14);
    ctx.closePath();
    ctx.fill();
  });
  // the mirror on the back wall, for a wheelchair to see behind it
  upright(ctx, -0.5, 0.5, 0.98, 1.82, back - 0.004, I.paper, 1.2);
  for (const [gx, len] of [
    [-0.35, 0.5],
    [-0.22, 0.3],
    [0.2, 0.45],
  ] as const) {
    seg(ctx, [gx, 1.2, back - 0.005], [gx + len * 0.5, 1.2 + len, back - 0.005], 0.5);
  }
  // the button panel beside the mirror, cheated round from the side wall so a closer shot still says lift:
  // two columns of floors, 31 lit
  upright(ctx, 0.56, 0.75, 0.98, 1.66, back - 0.005, I.mid, 1);
  upright(ctx, 0.585, 0.725, 1.52, 1.62, back - 0.007, I.ink, 0.6);
  onFace(ctx, [0.585, 1.62, back - 0.008], [0.14, 0, 0], [0, -0.1, 0], 28, 20, () => {
    letter(ctx, "31", 14, 10.5, 13, FONT_IMPACT, I.paper, "400");
  });
  for (let row = 0; row < 6; row += 1) {
    for (const col of [0, 1]) {
      const [bx, by] = P(0.61 + col * 0.08, 1.43 - row * 0.075, back - 0.008);
      const rr = scaleAt(back) * 0.019;
      const lit = row === 0 && col === 1;
      if (lit) {
        glow2(ctx, bx, by, rr * 2.4, [I.light, I.paper]);
      }
      ctx.fillStyle = lit ? I.paper : I.light;
      ctx.strokeStyle = I.ink;
      pen(ctx, 0.8);
      ctx.beginPath();
      ctx.arc(bx, by, rr, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
  }
  upright(ctx, -inner + 0.1, inner - 0.1, 0.86, 0.92, back - 0.06, I.paper, 1.2);
  for (const x of [-inner + 0.15, inner - 0.15]) {
    seg(ctx, [x, 0.89, back - 0.06], [x, 0.89, back], 1.6);
  }
  upright(ctx, -inner, inner, 0, 0.1, back - 0.003, I.mid, 0.8);
  sideOn(ctx, inner - 0.005, 0.85, 1.5, wall + 0.1, wall + 0.3, I.mid, 1);
  for (let k = 0; k < 4; k += 1) {
    const [bx, by] = P(inner - 0.01, 1.4 - k * 0.13, wall + 0.2);
    ctx.fillStyle = k === 3 ? I.paper : I.light;
    ctx.beginPath();
    ctx.ellipse(bx, by, scaleAt(wall + 0.2) * 0.012, scaleAt(wall + 0.2) * 0.025, 0, 0, TAU);
    ctx.fill();
  }
  // the hall's ceiling with its downlights
  fill3(
    ctx,
    [
      [xa - 20, ceil, NEAR],
      [xb + 20, ceil, NEAR],
      [xb + 20, ceil, wall],
      [xa - 20, ceil, wall],
    ],
    I.ink,
    1
  );
  for (const z of [1.2, 2.6]) {
    for (let x = Math.floor(xa / 1.6) * 1.6; x < xb; x += 1.6) {
      fill3(ctx, disc(x, ceil - 0.005, z, 0.09, 16), I.paper, 0.8);
    }
  }
  // the hall's stone wall, with the open door cut out of it
  const stone = (a: number, b: number, c: number, d: number) => {
    upright(ctx, a, b, c, d, wall, I.dark, 1.4);
    for (let y = 0.6; y < d; y += 0.6) {
      if (y > c) {
        seg(ctx, [a, y, wall - 0.002], [b, y, wall - 0.002], 0.35, I.paper);
      }
    }
    for (let x = Math.ceil(a / 1.2) * 1.2; x < b; x += 1.2) {
      seg(ctx, [x, c, wall - 0.002], [x, d, wall - 0.002], 0.35, I.paper);
    }
  };
  stone(xa, -half, 0, ceil);
  stone(half, xb, 0, ceil);
  stone(-half, half, head, ceil);
  upright(ctx, xa, xb, 0, 0.1, wall - 0.004, I.ink, 0.8);
  // the opening: its steel returns, the soffit, the sill, the trim round it
  for (const s of [-1, 1]) {
    sideOn(ctx, s * half, 0, head, wall, wall + 0.16, I.light, 1.2);
    sideOn(ctx, s * half, 0, head, wall + 0.12, wall + 0.16, I.paper, 0.6);
  }
  fill3(
    ctx,
    [
      [-half, head, wall],
      [half, head, wall],
      [half, head, wall + 0.16],
      [-half, head, wall + 0.16],
    ],
    I.light,
    1
  );
  ground(ctx, -half, half, wall - 0.04, wall + 0.16, I.paper, 1, 0.003);
  seg(ctx, [-half, 0.004, wall + 0.05], [half, 0.004, wall + 0.05], 0.4);
  seg(ctx, [-half, 0.004, wall + 0.1], [half, 0.004, wall + 0.1], 0.4);
  for (const [a, b, c, d] of [
    [-half - 0.08, -half, 0, head + 0.08],
    [half, half + 0.08, 0, head + 0.08],
    [-half - 0.08, half + 0.08, head, head + 0.08],
  ] as const) {
    upright(ctx, a, b, c, d, wall - 0.006, I.light, 1.2);
  }
  // the floor display over the open door: 31, the up arrow lit
  upright(ctx, -0.34, 0.34, 2.12, 2.4, wall - 0.008, I.ink, 1.2);
  upright(ctx, -0.36, 0.36, 2.1, 2.42, wall - 0.006, null, 0.8, I.paper);
  onFace(ctx, [-0.32, 2.4, wall - 0.012], [0.64, 0, 0], [0, -0.28, 0], 64, 28, () => {
    letter(ctx, "31", 38, 14.8, 21, FONT_IMPACT, I.paper, "400");
    ctx.fillStyle = I.paper;
    ctx.beginPath();
    ctx.moveTo(9, 19);
    ctx.lineTo(16, 9);
    ctx.lineTo(23, 19);
    ctx.closePath();
    ctx.fill();
  });
  // the 31F sign on the wall to the left
  upright(ctx, -1.75, -1.1, 1.4, 1.88, wall - 0.008, I.paper, 1.4);
  onFace(ctx, [-1.75, 1.88, wall - 0.012], [0.65, 0, 0], [0, -0.48, 0], 65, 48, () => {
    letter(ctx, "31F", 32.5, 21, 26, FONT_IMPACT, I.ink, "400");
    ctx.fillStyle = I.ink;
    ctx.fillRect(9, 36, 47, 1.2);
    letter(ctx, "LIFT HALL", 32.5, 41.5, 5.4, FONT_CAPTION, I.ink, "900");
  });
  callButtons(ctx, 0.85);
  callButtons(ctx, -3.95);
  callButtons(ctx, 3.95);
  // the other lifts, shut
  for (const [x0, x1, f] of [
    [-3.4, -2.3, "12"],
    [2.3, 3.4, "B1"],
    [-6.4, -5.3, "1"],
    [5.3, 6.4, "25"],
  ] as const) {
    if (x1 > xa && x0 < xb) {
      shutLift(ctx, x0, x1, f);
    }
  }
  // the polished floor: big stones, the open car's light and the doors' steel held in it
  ground(ctx, xa - 10, xb + 10, NEAR, wall, I.mid);
  for (let x = Math.floor(xa / 0.9) * 0.9; x < xb; x += 0.9) {
    seg(ctx, [x, 0, NEAR], [x, 0, wall], 0.35);
  }
  for (let z = wall - 0.9; z > NEAR; z -= 0.9) {
    seg(ctx, [xa - 10, 0, z], [xb + 10, 0, z], 0.35);
  }
  // the polished floor holds the lit car and the steel doors: streaks of white and light tone below them
  for (let x = -half + 0.06; x < half; x += 0.16) {
    reflection(ctx, x, head * 0.8, wall - 0.02, 0.1);
  }
  for (const [x0, x1] of [
    [-3.4, -2.3],
    [2.3, 3.4],
  ] as const) {
    for (let x = x0 + 0.1; x < x1; x += 0.25) {
      reflection(ctx, x, head * 0.5, wall - 0.02, 0.08, I.light);
    }
  }
};

// ---------------------------------------------------------------- the dentist's

/**
 * Sakuragi Dental's waiting room on a Saturday morning: the reception counter
 * on the left with its acrylic screen and the charts on the shelves behind,
 * the clinic's name over it, a row of linked chairs under the clock (10:00)
 * and the tooth poster, a rubber plant, and on the right the surgery through
 * its open door: the chair, its lamp, the window. Bright, so mostly paper
 * and the light sheet. Someone standing back (`far`) is behind the counter.
 */
const DENT = { back: 6.0, ceil: 2.6, left: -4.6, surgery: [2.7, 5.0] as const, deep: 9.2 };
const DENT_COUNTER = { x0: -3.1, x1: -0.15, z0: 4.45, z1: 4.95, top: 1.0 };
const DENTIST_HUE: Rgb = [165, 210, 215];

const dentistCounter = (ctx: Ctx2D) => {
  const { x0, x1, z0, z1, top } = DENT_COUNTER;
  box3(ctx, [x0, x1], [0, top], [z0, z1], { front: I.light, top: I.paper, side: I.light }, 2);
  upright(ctx, x0, x1, 0, 0.08, z0 - 0.005, I.mid);
  upright(ctx, x0, x1, 0.55, 0.6, z0 - 0.005, I.mid);
  for (let x = x0 + 0.74; x < x1 - 0.2; x += 0.74) {
    seg(ctx, [x, 0.08, z0 - 0.006], [x, top - 0.12, z0 - 0.006], 0.7);
  }
  // the ledge along the front, a step higher
  box3(ctx, [x0 - 0.03, x1 + 0.03], [top, top + 0.1], [z0 - 0.1, z0 + 0.12], { front: I.mid, top: I.paper, side: I.mid }, 1.6);
  // the acrylic screen on it, with a slot at the bottom and two glints
  const sy = top + 0.1;
  upright(ctx, x0 + 0.3, x1 - 0.3, sy + 0.08, sy + 0.62, z0 + 0.05, null, 1);
  seg(ctx, [x0 + 0.3, sy, z0 + 0.05], [x0 + 0.3, sy + 0.08, z0 + 0.05], 1);
  seg(ctx, [x1 - 0.3, sy, z0 + 0.05], [x1 - 0.3, sy + 0.08, z0 + 0.05], 1);
  for (const gx of [x0 + 0.6, x0 + 1.9]) {
    seg(ctx, [gx, sy + 0.2, z0 + 0.045], [gx + 0.22, sy + 0.55, z0 + 0.045], 0.6);
    seg(ctx, [gx + 0.1, sy + 0.18, z0 + 0.045], [gx + 0.26, sy + 0.42, z0 + 0.045], 0.4);
  }
  // on the ledge: the RECEPTION plate, a card tray, a pen in its holder, a little bell
  upright(ctx, -1.45, -0.85, sy, sy + 0.12, z0 - 0.02, I.paper, 1);
  onFace(ctx, [-1.45, sy + 0.12, z0 - 0.025], [0.6, 0, 0], [0, -0.12, 0], 60, 12, () => {
    letter(ctx, "RECEPTION", 30, 6.5, 7.6, FONT_CAPTION, I.ink, "900");
  });
  box3(ctx, [-2.3, -1.95], [sy, sy + 0.03], [z0 - 0.08, z0 + 0.05], { front: I.mid, top: I.light }, 0.8);
  box3(ctx, [-0.55, -0.47], [sy, sy + 0.08], [z0 - 0.05, z0 + 0.03], { front: I.dark, top: I.mid }, 0.8);
  seg(ctx, [-0.51, sy + 0.08, z0 - 0.01], [-0.48, sy + 0.2, z0 - 0.01], 1.4);
  const [bx, by] = P(-2.65, sy + 0.04, z0 - 0.02);
  const bs = scaleAt(z0);
  ctx.fillStyle = I.light;
  ctx.strokeStyle = I.ink;
  pen(ctx, 1);
  ctx.beginPath();
  ctx.ellipse(bx, by, bs * 0.06, bs * 0.045, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};

/** The tooth poster: a smiling molar with a toothbrush, in a 100 x 130 box. */
const toothPoster = (ctx: Ctx2D) => {
  ctx.fillStyle = I.paper;
  ctx.fillRect(0, 0, 100, 130);
  ctx.fillStyle = I.light;
  ctx.fillRect(0, 0, 100, 22);
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.1);
  ctx.strokeRect(0, 0, 100, 130);
  letter(ctx, "SMILE!", 50, 12, 14, FONT_IMPACT, I.ink, "400");
  ctx.fillStyle = I.paper;
  ctx.beginPath();
  ctx.moveTo(26, 44);
  ctx.bezierCurveTo(26, 28, 44, 28, 50, 36);
  ctx.bezierCurveTo(56, 28, 74, 28, 74, 44);
  ctx.bezierCurveTo(74, 62, 68, 70, 66, 86);
  ctx.bezierCurveTo(64, 98, 56, 98, 55, 86);
  ctx.bezierCurveTo(54, 76, 46, 76, 45, 86);
  ctx.bezierCurveTo(44, 98, 36, 98, 34, 86);
  ctx.bezierCurveTo(32, 70, 26, 62, 26, 44);
  ctx.closePath();
  ctx.fill();
  pen(ctx, 1.6);
  ctx.stroke();
  ctx.fillStyle = I.ink;
  for (const ex of [42, 58]) {
    ctx.beginPath();
    ctx.ellipse(ex, 50, 2.6, 3.6, 0, 0, TAU);
    ctx.fill();
  }
  pen(ctx, 1.4);
  ctx.beginPath();
  ctx.arc(50, 57, 7, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.fillStyle = I.light;
  for (const cx of [37, 63]) {
    ctx.beginPath();
    ctx.ellipse(cx, 58, 4, 2.4, 0, 0, TAU);
    ctx.fill();
  }
  // the toothbrush, leaning in from the right
  ctx.save();
  ctx.translate(80, 70);
  ctx.rotate(-0.7);
  ctx.fillStyle = I.mid;
  ctx.fillRect(-3, 0, 6, 34);
  ctx.strokeRect(-3, 0, 6, 34);
  ctx.fillStyle = I.paper;
  ctx.fillRect(-5, -14, 10, 14);
  ctx.strokeRect(-5, -14, 10, 14);
  pen(ctx, 0.6);
  for (let k = -3; k <= 3; k += 2) {
    ctx.beginPath();
    ctx.moveTo(k, -14);
    ctx.lineTo(k, -4);
    ctx.stroke();
  }
  ctx.restore();
  letter(ctx, "BRUSH 3 TIMES A DAY", 50, 108, 7.6, FONT_CAPTION, I.ink, "900");
  letter(ctx, "Sakuragi Dental", 50, 120, 6.4, FONT_CAPTION, I.ink, "700");
};

/** A dentist's chair side on, tipped back, with its lamp, tray and spittoon: drawn in a 220 x 210 box, a unit a centimetre, the floor along the bottom. */
const dentalChair = (ctx: Ctx2D) => {
  const line = (pts: [number, number][]) => {
    ctx.beginPath();
    for (const [i, [x, y]] of pts.entries()) {
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
  };
  const shape = (pts: [number, number][], fill: string) => {
    line(pts);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = I.ink;
    pen(ctx, 1);
    ctx.stroke();
  };
  // the spittoon column behind the chair
  shape(
    [
      [150, 210],
      [168, 210],
      [168, 118],
      [150, 118],
    ],
    I.mid
  );
  shape(
    [
      [140, 118],
      [178, 118],
      [172, 108],
      [146, 108],
    ],
    I.paper
  );
  // the base
  shape(
    [
      [62, 210],
      [138, 210],
      [124, 156],
      [76, 156],
    ],
    I.mid
  );
  shape(
    [
      [52, 210],
      [148, 210],
      [148, 203],
      [52, 203],
    ],
    I.dark
  );
  // the cushion: leg rest, seat, back, a thick padded line inked round
  const cushion: [number, number][] = [
    [12, 142],
    [80, 128],
    [138, 128],
    [196, 70],
  ];
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  line(cushion);
  ctx.strokeStyle = I.ink;
  ctx.lineWidth = 21;
  ctx.stroke();
  line(cushion);
  ctx.strokeStyle = I.light;
  ctx.lineWidth = 17;
  ctx.stroke();
  shape(
    [
      [186, 52],
      [210, 40],
      [216, 50],
      [194, 64],
    ],
    I.light
  );
  shape(
    [
      [104, 112],
      [146, 112],
      [146, 118],
      [104, 118],
    ],
    I.dark
  );
  // the tray on its arm, out over the knees
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.6);
  line([
    [70, 156],
    [52, 96],
    [40, 90],
  ]);
  ctx.stroke();
  shape(
    [
      [14, 84],
      [64, 84],
      [64, 90],
      [14, 90],
    ],
    I.paper
  );
  // the lamp, hung from the ceiling on its arm, its face turned down at the chair
  pen(ctx, 1.8);
  line([
    [150, 0],
    [150, 16],
    [104, 30],
  ]);
  ctx.stroke();
  glow2(ctx, 98, 40, 26, [I.light, I.paper]);
  ctx.fillStyle = I.mid;
  ctx.strokeStyle = I.ink;
  pen(ctx, 1);
  ctx.beginPath();
  ctx.ellipse(98, 36, 20, 8, 0.25, 0, TAU);
  ctx.fill();
  ctx.stroke();
};

/** What is seen through the surgery door: its far wall and window, the chair, the lamp over it, a cabinet. */
const surgery = (ctx: Ctx2D) => {
  const [s0, s1] = DENT.surgery;
  const { back, deep, ceil } = DENT;
  ctx.save();
  if (
    trace3(ctx, [
      [s0, 0, back],
      [s1, 0, back],
      [s1, 2.15, back],
      [s0, 2.15, back],
    ])
  ) {
    ctx.clip();
    ground(ctx, s0 - 3, s1 + 3, back, deep, I.light);
    for (let z = back + 0.45; z < deep; z += 0.45) {
      seg(ctx, [s0 - 3, 0, z], [s1 + 3, 0, z], 0.35);
    }
    upright(ctx, s0 - 3, s1 + 3, 0, ceil, deep, I.paper, 1.2);
    sideOn(ctx, s0 - 0.2, 0, ceil, back, deep, I.light, 1.2);
    // the window with its blind
    upright(ctx, s0 + 0.6, s1 + 0.4, 0.9, 2.2, deep - 0.01, I.paper, 1.2);
    for (let y = 0.95; y < 2.2; y += 0.07) {
      seg(ctx, [s0 + 0.62, y, deep - 0.02], [s1 + 0.38, y, deep - 0.02], 0.3);
    }
    // a cabinet and sink along the far wall
    box3(ctx, [s1 - 0.6, s1 + 1.2], [0, 0.85], [deep - 0.6, deep - 0.02], { front: I.light, top: I.paper, side: I.light }, 1.2);
    // the chair side on, tipped back, the lamp over it, the tray and the spittoon
    onFace(ctx, [s0 + 0.05, 2.1, 7.4], [2.2, 0, 0], [0, -2.1, 0], 220, 210, () => dentalChair(ctx));
  }
  ctx.restore();
};

const dentist = (ctx: Ctx2D, span: Span) => {
  lens(540);
  I = inksOf(DENTIST_HUE, 0.5);
  fillAll(ctx, span, I.paper);
  const { back, ceil, left } = DENT;
  const [s0, s1] = DENT.surgery;
  const [xa, xb] = across(span, back, 6);
  // the ceiling: panels and square lights
  fill3(
    ctx,
    [
      [xa - 20, ceil, NEAR],
      [xb + 20, ceil, NEAR],
      [xb + 20, ceil, back],
      [xa - 20, ceil, back],
    ],
    I.paper
  );
  for (let x = Math.floor(xa / 0.6) * 0.6; x < xb; x += 0.6) {
    seg(ctx, [x, ceil, NEAR], [x, ceil, back], 0.3);
  }
  for (let z = 0.6; z < back; z += 0.6) {
    seg(ctx, [xa - 20, ceil, z], [xb + 20, ceil, z], 0.3);
  }
  for (const z of [1.5, 3.3, 5.1]) {
    for (let x = Math.floor(xa / 2.4) * 2.4 + 0.6; x < xb; x += 2.4) {
      fill3(
        ctx,
        [
          [x, ceil, z - 0.3],
          [x + 0.6, ceil, z - 0.3],
          [x + 0.6, ceil, z + 0.3],
          [x, ceil, z + 0.3],
        ],
        I.light,
        0.8
      );
      fill3(
        ctx,
        [
          [x + 0.06, ceil, z - 0.24],
          [x + 0.54, ceil, z - 0.24],
          [x + 0.54, ceil, z + 0.24],
          [x + 0.06, ceil, z + 0.24],
        ],
        I.paper,
        0.5
      );
    }
  }
  // the far wall: paper over a band of light tone, a rail between, the surgery door cut out of it
  const wallPart = (a: number, b: number) => {
    upright(ctx, a, b, 0, ceil, back, I.paper, 1.4);
    upright(ctx, a, b, 0, 0.95, back - 0.003, I.light, 0.8);
    upright(ctx, a, b, 0.95, 1.0, back - 0.005, I.mid, 0.8);
    upright(ctx, a, b, 0, 0.08, back - 0.006, I.mid, 0.6);
  };
  wallPart(xa, s0);
  wallPart(s1, xb);
  upright(ctx, s0, s1, 2.15, ceil, back, I.paper, 1.2);
  surgery(ctx);
  // the surgery door: its frame, the frosted sliding door pushed open to the right
  for (const [a, b, c, d] of [
    [s0 - 0.07, s0, 0, 2.22],
    [s1, s1 + 0.07, 0, 2.22],
    [s0 - 0.07, s1 + 0.07, 2.15, 2.22],
  ] as const) {
    upright(ctx, a, b, c, d, back - 0.01, I.light, 1.1);
  }
  upright(ctx, s1 - 0.55, s1 + 0.4, 0.02, 2.1, back - 0.05, I.light, 1.2);
  upright(ctx, s1 - 0.5, s1 + 0.35, 0.9, 1.9, back - 0.055, I.paper, 0.8);
  onFace(ctx, [s1 - 0.5, 1.6, back - 0.06], [0.85, 0, 0], [0, -0.14, 0], 85, 14, () => {
    letter(ctx, "SURGERY", 42.5, 7.5, 9, FONT_CAPTION, I.ink, "900");
  });
  // the left wall: a window with its blind drawn half down, daylight through the slats
  sideOn(ctx, left, 0, ceil, NEAR, back, I.paper, 1.4);
  sideOn(ctx, left + 0.003, 0, 0.95, NEAR, back, I.light, 0.8);
  sideOn(ctx, left + 0.01, 1.0, 2.2, 1.6, 4.2, I.paper, 1.4);
  for (let y = 1.6; y < 2.2; y += 0.06) {
    seg(ctx, [left + 0.02, y, 1.6], [left + 0.02, y, 4.2], 0.4);
  }
  sideOn(ctx, left + 0.02, 1.55, 1.6, 1.6, 4.2, I.mid, 0.8);
  // behind the counter: shelves of patients' charts, the clinic's name over them
  const [c0, c1] = [DENT_COUNTER.x0 + 0.1, DENT_COUNTER.x1 - 0.2];
  box3(ctx, [c0, c1], [0, 1.9], [back - 0.35, back - 0.01], { front: I.light, top: I.paper, side: I.light }, 1.4);
  const fr = rng("charts");
  for (const y of [1.0, 1.45]) {
    upright(ctx, c0, c1, y - 0.03, y, back - 0.36, I.mid, 0.6);
    let x = c0 + 0.05;
    while (x < c1 - 0.06) {
      const w = 0.025 + fr() * 0.03;
      upright(ctx, x, x + w, y, y + 0.3 + fr() * 0.08, back - 0.36, [I.paper, I.light, I.mid, I.dark][Math.floor(fr() * 4)] ?? I.light, 0.5);
      x += w + 0.004;
    }
  }
  box3(ctx, [c0, c1], [0, 0.9], [back - 0.6, back - 0.36], { front: I.paper, top: I.light, side: I.light }, 1.2);
  for (let x = c0 + 0.6; x < c1; x += 0.6) {
    seg(ctx, [x, 0.05, back - 0.605], [x, 0.85, back - 0.605], 0.6);
  }
  upright(ctx, c0 - 0.05, c1 + 0.05, 2.0, 2.42, back - 0.02, I.paper, 1.4);
  onFace(ctx, [c0 - 0.05, 2.42, back - 0.025], [c1 - c0 + 0.1, 0, 0], [0, -0.42, 0], 250, 42, () => {
    ctx.fillStyle = I.mid;
    ctx.beginPath();
    ctx.arc(24, 21, 14, 0, TAU);
    ctx.fill();
    letter(ctx, "S", 24, 22, 16, FONT_IMPACT, I.paper, "400");
    letter(ctx, "SAKURAGI DENTAL", 140, 18, 21, FONT_IMPACT, I.ink, "400");
    letter(ctx, "CLINIC  ·  TEL 03-0000-1188", 140, 35, 7.4, FONT_CAPTION, I.ink, "900");
  });
  // the clock: ten o'clock, Saturday morning
  onFace(ctx, [0.42, 2.38, back - 0.02], [0.34, 0, 0], [0, -0.34, 0], 100, 100, () => clockFace(ctx, 10, 0));
  // the tooth poster, and a notice of opening hours beside it
  onFace(ctx, [1.25, 2.02, back - 0.02], [0.6, 0, 0], [0, -0.78, 0], 100, 130, () => toothPoster(ctx));
  upright(ctx, -0.05, 0.3, 1.3, 1.75, back - 0.02, I.paper, 1);
  for (let k = 0; k < 6; k += 1) {
    seg(ctx, [0.0, 1.66 - k * 0.055, back - 0.025], [k % 2 ? 0.2 : 0.25, 1.66 - k * 0.055, back - 0.025], 0.4);
  }
  // the row of linked chairs along the wall
  const seat0 = -0.1;
  const seat1 = 2.4;
  const sz = [back - 0.55, back - 0.08] as const;
  box3(ctx, [seat0, seat1], [0.12, 0.17], [sz[0] + 0.1, sz[1] - 0.1], { front: I.dark, top: I.mid }, 1);
  for (let x = seat0; x < seat1 - 0.1; x += 0.5) {
    for (const lx of [x + 0.06, x + 0.44]) {
      seg(ctx, [lx, 0, sz[0] + 0.12], [lx, 0.42, sz[0] + 0.12], 1.4);
    }
    upright(ctx, x + 0.03, x + 0.47, 0.5, 0.95, sz[1] - 0.04, I.mid, 1.2);
    box3(ctx, [x + 0.03, x + 0.47], [0.4, 0.48], [sz[0], sz[1]], { front: I.mid, top: I.light, side: I.mid }, 1.2);
  }
  // the magazine rack at the end of the row, and the rubber plant by the surgery door
  box3(ctx, [2.45, 2.62], [0, 1.0], [back - 0.3, back - 0.02], { front: I.light, side: I.light, top: I.mid }, 1);
  for (const y of [0.35, 0.68]) {
    upright(ctx, 2.46, 2.61, y, y + 0.28, back - 0.31, I.paper, 0.6);
  }
  const px = s0 - 0.28;
  const pz = back - 0.3;
  fill3(
    ctx,
    [
      [px - 0.16, 0, pz],
      [px + 0.16, 0, pz],
      [px + 0.19, 0.38, pz],
      [px - 0.19, 0.38, pz],
    ],
    I.mid,
    1.4
  );
  seg(ctx, [px, 0.38, pz], [px, 1.5, pz], 1.6);
  const leafR = rng("rubber-plant");
  for (let i = 0; i < 9; i += 1) {
    const y = 0.6 + i * 0.12;
    const side = i % 2 ? 1 : -1;
    const [lx, ly] = P(px + side * 0.14, y, pz - 0.05);
    const s = scaleAt(pz);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(side * (0.5 + leafR() * 0.4));
    ctx.fillStyle = leafR() > 0.5 ? I.dark : I.mid;
    ctx.strokeStyle = I.ink;
    pen(ctx, 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.06, s * 0.15, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.13);
    ctx.lineTo(0, s * 0.13);
    pen(ctx, 0.5);
    ctx.stroke();
    ctx.restore();
  }
  // the floor: pale tiles, and the slippers waiting by the door
  ground(ctx, xa - 20, xb + 20, NEAR, back, I.light);
  for (let x = Math.floor(xa / 0.45) * 0.45; x < xb; x += 0.45) {
    seg(ctx, [x, 0, NEAR], [x, 0, back], 0.35);
  }
  for (let z = back - 0.45; z > NEAR; z -= 0.45) {
    seg(ctx, [xa - 20, 0, z], [xb + 20, 0, z], 0.35);
  }
  dentistCounter(ctx);
};

// ---------------------------------------------------------------- the goddess's waiting room

/**
 * The goddess's waiting room: white without end. A floor ruled to the
 * horizon in fine lines, rows of linked waiting chairs going back and back,
 * a NOW SERVING board hung from nowhere, a ticket machine, and a radiance
 * behind it all: wedges of the light sheet fanning from a point up and to the
 * right, rings round it, sparkles. Paper and the light sheet only, so it
 * stays white, but nowhere is it blank.
 */
const HEAVEN_HUE: Rgb = [240, 228, 250];
const RADIANCE = { x: 790, y: 430 };

/** A four-pointed sparkle. */
const sparkle = (ctx: Ctx2D, x: number, y: number, s: number) => {
  ctx.fillStyle = I.paper;
  ctx.strokeStyle = I.ink;
  pen(ctx, 0.8);
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const r = i % 2 === 0 ? s : s * 0.22;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};

/** A row of linked waiting chairs facing the lens, from x0 to x1 at depth z. */
const chairRow = (ctx: Ctx2D, x0: number, x1: number, z: number) => {
  // the shadow on the floor, the beam, the legs, then each seat and back
  ground(ctx, x0 - 0.05, x1 + 0.05, z - 0.05, z + 0.55, I.light, 0, 0.002);
  box3(ctx, [x0, x1], [0.14, 0.18], [z + 0.15, z + 0.35], { front: I.light, top: I.paper }, 0.9);
  for (let x = x0; x < x1 - 0.1; x += 0.56) {
    seg(ctx, [x + 0.08, 0, z + 0.25], [x + 0.08, 0.14, z + 0.25], 1.2);
    seg(ctx, [x + 0.48, 0, z + 0.25], [x + 0.48, 0.14, z + 0.25], 1.2);
    for (const px of [x + 0.12, x + 0.44]) {
      seg(ctx, [px, 0.46, z + 0.46], [px, 0.58, z + 0.46], 1);
    }
    upright(ctx, x + 0.08, x + 0.48, 0.58, 0.86, z + 0.46, I.light, 1.1);
    box3(ctx, [x + 0.04, x + 0.52], [0.4, 0.46], [z, z + 0.46], { front: I.mid, top: I.paper, side: I.mid }, 1.1);
  }
};

const waitingRoom = (ctx: Ctx2D, span: Span) => {
  lens(540);
  I = inksOf(HEAVEN_HUE, 0.4);
  fillAll(ctx, span, I.paper);
  const { x: rx, y: ry } = RADIANCE;
  // the radiance, above the floor: wedges of the light sheet fanning out from a white heart
  ctx.save();
  ctx.beginPath();
  ctx.rect(span.x0, span.y0, span.x1 - span.x0, HZ - span.y0);
  ctx.clip();
  const n = 40;
  const far = 9000;
  ctx.fillStyle = I.light;
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * TAU;
    const a1 = a0 + (TAU / n) * (i % 3 === 0 ? 0.55 : 0.3);
    ctx.beginPath();
    ctx.moveTo(rx + Math.cos(a0) * 170, ry + Math.sin(a0) * 170);
    ctx.lineTo(rx + Math.cos(a0) * far, ry + Math.sin(a0) * far);
    ctx.lineTo(rx + Math.cos(a1) * far, ry + Math.sin(a1) * far);
    ctx.lineTo(rx + Math.cos(a1) * 170, ry + Math.sin(a1) * 170);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = I.paper;
  ctx.beginPath();
  ctx.arc(rx, ry, 300, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = I.ink;
  for (const [rr, w] of [
    [300, 0.6],
    [318, 0.4],
    [520, 0.4],
  ] as const) {
    pen(ctx, w);
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  // the floor, white, ruled to the horizon
  ctx.fillStyle = I.paper;
  ctx.fillRect(span.x0, HZ, span.x1 - span.x0, span.y1 - HZ);
  const [fa, fb] = across(span, 60, 4);
  for (let x = Math.floor(fa / 1.2) * 1.2; x < fb; x += 1.2) {
    seg(ctx, [x, 0, NEAR], [x, 0, 160], 0.3);
  }
  for (let z = 1.2; z < 60; z += 1.2) {
    seg(ctx, [fa, 0, z], [fb, 0, z], 0.3);
  }
  seg(ctx, [fa * 30, 0, 2000], [fb * 30, 0, 2000], 0.5);
  // the rows of chairs going back and back, an aisle down the middle
  for (const z of [52, 38, 28, 21, 16, 12, 9, 6.5]) {
    for (const [a, b] of [
      [-1.6 - 0.56 * 9, -1.6],
      [1.7, 1.7 + 0.56 * 9],
    ] as const) {
      chairRow(ctx, a, b, z);
    }
  }
  // the NOW SERVING board, hung on two wires from nowhere
  const bz = 8.5;
  for (const x of [-1.0, 1.0]) {
    seg(ctx, [x, 3.1, bz], [x, 9, bz], 0.4);
  }
  upright(ctx, -1.3, 1.3, 2.45, 3.15, bz, I.ink, 1.4);
  onFace(ctx, [-1.3, 3.15, bz - 0.01], [2.6, 0, 0], [0, -0.7, 0], 260, 70, () => {
    ctx.strokeStyle = I.paper;
    pen(ctx, 0.6);
    ctx.strokeRect(6, 6, 248, 58);
    letter(ctx, "NOW SERVING", 130, 21, 15, FONT_CAPTION, I.paper, "900");
    letter(ctx, "No. 1040", 130, 46, 26, FONT_IMPACT, I.paper, "400");
  });
  // the ticket machine on its stand
  const tx = -2.3;
  const tz = 5.2;
  seg(ctx, [tx, 0, tz], [tx, 1.05, tz], 2.2);
  fill3(ctx, disc(tx, 0.005, tz, 0.2, 18), I.light, 1);
  box3(ctx, [tx - 0.15, tx + 0.15], [1.05, 1.42], [tz - 0.12, tz + 0.12], { front: I.light, top: I.paper, side: I.light }, 1.2);
  upright(ctx, tx - 0.04, tx + 0.04, 1.14, 1.2, tz - 0.125, I.ink);
  upright(ctx, tx - 0.03, tx + 0.03, 1.08, 1.14, tz - 0.13, I.paper, 0.6);
  upright(ctx, tx - 0.24, tx + 0.24, 1.48, 1.64, tz - 0.05, I.paper, 1);
  onFace(ctx, [tx - 0.24, 1.64, tz - 0.06], [0.48, 0, 0], [0, -0.16, 0], 48, 16, () => {
    letter(ctx, "TAKE A NUMBER", 24, 8.5, 5.6, FONT_CAPTION, I.ink, "900");
  });
  // sparkles in the air
  const r = rng("heaven-sparkles");
  for (let i = 0; i < 26; i += 1) {
    const x = span.x0 + r() * (span.x1 - span.x0);
    const y = span.y0 + r() * (HZ - 60 - span.y0);
    sparkle(ctx, x, y, 8 + r() * 22);
  }
};

// ---------------------------------------------------------------- the truck, the cab and the road, for the printed page

/**
 * The truck as the page prints it: a cab-over lorry head on in the lane,
 * coming down a wet city street at night. The box body pale behind the cab,
 * the windscreen black with two streaks of street light in it, the grille
 * barred in white under the badge, the bumper and plate, the mirrors out on
 * their arms, the marker lights along the visor, and the two headlights
 * blazing in stepped rings with their beams laid on the road. `z` is how far
 * off its front is.
 */
const truckFront = (ctx: Ctx2D, x: number, z: number) => {
  const w = 1.15;
  const sc = scaleAt(ahead(x, z));
  // the headlights' glow first, so the truck stands in it
  for (const s of [-1, 1]) {
    const [lx, ly] = P(x + s * 0.86, 0.83, z - 0.04);
    flash(ctx, lx, ly, sc * 0.9, 34, `truck-flash${s}`);
  }
  // the box body behind the cab, its marker lights along the top
  const was = setMat("truck.box");
  box3(ctx, [x - 1.25, x + 1.25], [0.95, 3.7], [z + 1.7, z + 9], { front: I.mid, top: I.light, side: I.dark }, 1.6);
  setMat("truck.marker");
  for (let k = -2; k <= 2; k += 1) {
    const [mx, my] = P(x + k * 0.5, 3.58, z + 1.69);
    glow2(ctx, mx, my, sc * 0.1, [I.light, I.paper]);
    if (SINK) {
      box3(ctx, [x + k * 0.5 - 0.06, x + k * 0.5 + 0.06], [3.54, 3.62], [z + 1.66, z + 1.7], { front: I.paper });
    }
  }
  // the front wheels under the cab, and the dark between them
  setMat("truck.under");
  upright(ctx, x - w + 0.1, x + w - 0.1, 0.05, 0.55, z + 0.6, I.ink);
  for (const s of [-1, 1]) {
    if (SINK) {
      // a wheel, round, on its axle
      setMat("truck.tyre");
      captureItem({ k: "drum", x: x + s * 0.95, z: z + 0.35, rad: 0.42, y0: -0.14, y1: 0.14, tone: "ink", top: "dark", hoops: [], bulge: 0, lying: true });
      setMat("truck.under");
    } else {
      upright(ctx, x + s * 0.95 - 0.18, x + s * 0.95 + 0.18, 0, 0.62, z + 0.35, I.ink, 1, I.paper);
    }
  }
  // the cab, white as such trucks are, and the black visor over the windscreen with its marker lights
  setMat("truck.cab");
  box3(ctx, [x - w, x + w], [0.55, 2.65], [z, z + 1.7], { front: I.light, top: I.paper, side: I.mid }, 2.2);
  seg(ctx, [x - w + 0.08, 1.38, z - 0.005], [x + w - 0.08, 1.38, z - 0.005], 1);
  setMat("truck.visor");
  box3(ctx, [x - w + 0.04, x + w - 0.04], [2.65, 2.82], [z + 0.05, z + 0.45], { front: I.ink, top: I.dark }, 1.4);
  setMat("truck.marker");
  for (let k = -2; k <= 2; k += 1) {
    const [mx, my] = P(x + k * 0.36, 2.735, z + 0.04);
    glow2(ctx, mx, my, sc * 0.08, [I.light, I.paper]);
    if (SINK) {
      box3(ctx, [x + k * 0.36 - 0.05, x + k * 0.36 + 0.05], [2.7, 2.77], [z + 0.02, z + 0.05], { front: I.paper });
    }
  }
  // the windscreen: black glass, two streaks of street light across it, the wipers parked at its foot
  setMat("truck.glass");
  upright(ctx, x - 1.04, x + 1.04, 1.48, 2.52, z - 0.01, I.ink, 1.6);
  setMat("truck.streak");
  for (const [gx, gw] of [
    [-0.75, 0.16],
    [-0.5, 0.06],
    [0.35, 0.12],
  ] as const) {
    fill3(
      ctx,
      [
        [x + gx, 1.52, z - 0.015],
        [x + gx + gw, 1.52, z - 0.015],
        [x + gx + gw + 0.3, 2.48, z - 0.015],
        [x + gx + 0.3, 2.48, z - 0.015],
      ],
      I.paper
    );
  }
  setMat("truck.wiper");
  for (const s of [-1, 1]) {
    seg(ctx, [x + s * 0.1, 1.53, z - 0.02], [x + s * 0.85, 1.6, z - 0.02], 1.6, I.mid);
  }
  // the badge, the grille barred in white
  setMat("truck.badge");
  if (SINK) {
    // in the round a maker's badge, not a word: a chrome oval, dark inside, a chrome chevron on it
    const oval = (rx: number, ry: number, dz: number): V3[] => disc(x, 0, 0, 1, 32).map(([px, , pz]): V3 => [x + (px - x) * rx, 1.29 + pz * ry, z - dz]);
    captureItem({ k: "poly", pts: oval(0.17, 0.075, 0.03), tone: "paper", fill: I.paper });
    captureItem({ k: "poly", pts: oval(0.145, 0.058, 0.034), tone: "ink", fill: I.ink, mat: "truck.badge.ink" });
    captureItem({
      k: "poly",
      pts: [
        [x - 0.09, 1.31, z - 0.038],
        [x, 1.255, z - 0.038],
        [x + 0.09, 1.31, z - 0.038],
        [x + 0.09, 1.33, z - 0.038],
        [x, 1.275, z - 0.038],
        [x - 0.09, 1.33, z - 0.038],
      ],
      tone: "paper",
      fill: I.paper,
    });
  } else {
    upright(ctx, x - 0.3, x + 0.3, 1.24, 1.34, z - 0.02, I.paper, 1.2);
    onFace(ctx, [x - 0.3, 1.34, z - 0.025], [0.6, 0, 0], [0, -0.1, 0], 60, 10, () => {
      letter(ctx, "TRUCK", 30, 5.4, 8, FONT_IMPACT, I.ink, "400");
    });
  }
  setMat("truck.grille");
  upright(ctx, x - 0.7, x + 0.7, 0.72, 1.18, z - 0.02, I.ink, 1.4);
  for (let y = 0.78; y < 1.16; y += 0.08) {
    upright(ctx, x - 0.66, x + 0.66, y, y + 0.028, z - 0.025, I.paper);
  }
  // the bumper, the number plate
  setMat("truck.bumper");
  box3(ctx, [x - 1.22, x + 1.22], [0.3, 0.6], [z - 0.14, z + 0.05], { front: I.mid, top: I.light, bottom: I.ink }, 1.6);
  setMat("truck.plate");
  upright(ctx, x - 0.18, x + 0.18, 0.35, 0.55, z - 0.145, I.paper, 1.2);
  onFace(ctx, [x - 0.18, 0.55, z - 0.15], [0.36, 0, 0], [0, -0.2, 0], 36, 20, () => {
    letter(ctx, "SAKURAGI 100", 18, 6, 4.4, FONT_CAPTION, I.ink, "900");
    letter(ctx, "12-34", 18, 14, 8.4, FONT_IMPACT, I.ink, "400");
  });
  // the mirrors out on their arms
  setMat("truck.mirror");
  for (const s of [-1, 1]) {
    seg(ctx, [x + s * w, 2.45, z + 0.3], [x + s * 1.55, 2.4, z - 0.1], 2.2);
    upright(ctx, x + s * 1.55 - 0.09, x + s * 1.55 + 0.09, 1.75, 2.42, z - 0.12, I.ink, 1, I.paper);
  }
  // the headlights: white lamps with a ring of light round them, rays, and a flare across
  setMat("truck.lamp");
  for (const s of [-1, 1]) {
    const hx = x + s * 0.86;
    const [lx, ly] = P(hx, 0.83, z - 0.04);
    glow2(ctx, lx, ly, sc * 0.42, [I.light, I.paper]);
    if (SINK) {
      // in the round: a dark housing, a round lens in a chrome ring and a smaller one beside it, an amber lamp at the corner
      setMat("truck.lamp.housing");
      upright(ctx, hx - 0.25, hx + 0.25, 0.7, 0.96, z - 0.026, I.ink);
      for (const [cx, rad] of [
        [hx - s * 0.075, 0.1],
        [hx + s * 0.15, 0.062],
      ] as const) {
        const ring = (rr: number, dz: number): V3[] => disc(cx, 0, 0, rr, 28).map(([px, , pz]): V3 => [px, 0.83 + pz, z - dz]);
        setMat("truck.lamp.ring");
        captureItem({ k: "poly", pts: ring(rad + 0.018, 0.03), tone: "light", fill: I.light });
        setMat("truck.lamp");
        captureItem({ k: "poly", pts: ring(rad, 0.034), tone: "paper", fill: I.paper });
      }
      setMat("truck.amber");
      upright(ctx, x + s * 1.0 - 0.09, x + s * 1.0 + 0.09, 0.615, 0.685, z - 0.03, I.paper);
      setMat("truck.lamp");
    } else {
      upright(ctx, hx - 0.22, hx + 0.22, 0.72, 0.94, z - 0.03, I.paper, 1.2);
    }
    light3([hx, 0.83, z - 0.5], "headlight");
    rays(ctx, lx, ly, sc * 0.45, sc * 1.4, 22, `beam${s}`, 0.9);
    ctx.fillStyle = I.paper;
    ctx.beginPath();
    ctx.moveTo(lx - sc * 1.3, ly);
    ctx.lineTo(lx, ly - sc * 0.035);
    ctx.lineTo(lx + sc * 1.3, ly);
    ctx.lineTo(lx, ly + sc * 0.035);
    ctx.closePath();
    ctx.fill();
  }
  setMat(was);
};

/**
 * The truck's street: a city road at night seen from the middle of it, the
 * truck coming down the lane at the lens. Buildings dark either side with a
 * lit window here and there, lamps down both pavements, the wet road black
 * with the beams and the lights laid on it, and rain.
 */
/**
 * The `truck` set's own truck, `p` of the way through its shot: how far off
 * its front is and where its windscreen is on it, in metres, seen through the
 * set's lens (the lens at 540, square on). The page seats a driver behind
 * that glass.
 */
export const truckSetCab = (p: number) => ({ z: 11 - 4 * easeOutCubic(p), screen: { w: 2.08, y0: 1.48, y1: 2.52 } });

const truckStreet = (ctx: Ctx2D, span: Span, p: number) => {
  lens(540);
  I = inksOf(NIGHT_HUE, 0.5);
  fillAll(ctx, span, I.ink);
  const { z } = truckSetCab(p);
  const zFar = 300;
  // a glow of the town low in the sky, the ground
  ctx.fillStyle = I.dark;
  ctx.fillRect(span.x0, HZ - 140, span.x1 - span.x0, 140);
  ctx.fillStyle = I.ink;
  ctx.fillRect(span.x0, HZ, span.x1 - span.x0, span.y1 - HZ);
  // pavements, kerbs and the road
  const solid = SINK !== null;
  const was = setMat("pavement");
  if (solid) {
    setMat("road");
    ground(ctx, -4.2, 4.2, -30, zFar, I.ink);
    setMat("pavement");
  }
  for (const s of [-1, 1]) {
    ground(ctx, s * 4.2, s * 9, solid ? -30 : NEAR, zFar, I.dark, 0, solid ? 0.12 : 0);
    if (solid) {
      setMat("kerb");
      sideOn(ctx, s * 4.2, 0, 0.12, -30, zFar, I.mid);
      setMat("pavement");
    } else {
      seg(ctx, [s * 4.2, 0.12, NEAR], [s * 4.2, 0.12, zFar], 1, I.paper);
    }
  }
  setMat("marking.centre");
  for (let zz = 2; zz < zFar; zz += 9) {
    ground(ctx, -0.08, 0.08, zz, zz + 5, I.paper, 0, 0.004);
  }
  setMat("marking");
  for (const s of [-1, 1]) {
    if (solid) {
      ground(ctx, s * 3.9 - 0.06, s * 3.9 + 0.06, -30, zFar, I.paper, 0, 0.004);
    } else {
      seg(ctx, [s * 3.9, 0.004, NEAR], [s * 3.9, 0.004, zFar], 0.9, I.paper);
    }
  }
  // the buildings: black fronts edged in white, lit windows, shutters at street level
  const r = rng("truck-street");
  for (const s of [-1, 1]) {
    let z0 = 2;
    const fronts: [number, number, number][] = [];
    while (z0 < zFar) {
      const len = 6 + r() * 10;
      fronts.push([z0, z0 + len, 7 + r() * 14]);
      z0 += len + 0.4;
    }
    for (const [a, b, h] of fronts.reverse()) {
      const xf = s * 7.5;
      setMat("bldg");
      sideOn(ctx, xf, 0, h, a, b, I.ink, 1, I.paper);
      if (solid) {
        setMat("bldg.parapet");
        ground(ctx, xf, xf + s * 12, a, b, I.dark, 0, h);
        setMat("bldg");
      }
      fill3(
        ctx,
        [
          [xf, 0, a],
          [xf + s * 12, 0, a],
          [xf + s * 12, h, a],
          [xf, h, a],
        ],
        I.ink,
        0.8,
        I.paper
      );
      setMat("bldg.window");
      for (let fy = 3.4; fy < h - 1; fy += 3) {
        for (let wz = a + 0.6; wz < b - 1.2; wz += 1.9) {
          if (r() > 0.68) {
            sideOn(ctx, xf - s * 0.02, fy, fy + 1.3, wz, wz + 1.1, r() > 0.4 ? I.paper : I.light);
          } else if (solid) {
            sideOn(ctx, xf - s * 0.02, fy, fy + 1.3, wz, wz + 1.1, I.dark);
          }
        }
      }
      setMat("bldg.shutter");
      sideOn(ctx, xf - s * 0.02, 0, 2.6, a + 0.3, b - 0.3, I.dark, 0.8, I.ink);
    }
  }
  // lamps down both pavements, far to near, their light in the wet road
  for (const lz of [160, 110, 76, 52, 34, 20]) {
    for (const s of [-1, 1]) {
      const lx = s * 4.6;
      setMat("lamp.pole");
      seg(ctx, [lx, 0, lz], [lx, 6.2, lz], 1.4, I.paper);
      seg(ctx, [lx, 6.2, lz], [lx - s * 1.4, 6.45, lz], 1, I.paper);
      if (solid) {
        const tx = lx - s * 1.4;
        ground(ctx, tx - 0.3, tx + 0.3, lz - 0.15, lz + 0.15, I.ink, 0, 6.48);
        setMat("lamp.head");
        ground(ctx, tx - 0.26, tx + 0.26, lz - 0.12, lz + 0.12, I.paper, 0, 6.4);
      }
      lampLight(ctx, lx - s * 1.4, 6.3, lz, 0.8, true);
      reflection(ctx, lx - s * 1.4, 6.3, lz, 0.1);
    }
  }
  // the beams on the road, and the headlights broken in the wet
  setMat("printed");
  for (const s of [-1, 1]) {
    fill3(
      ctx,
      [
        [s * 0.86 - 0.25, 0.006, z],
        [s * 0.86 + 0.25, 0.006, z],
        [s * 3.4, 0.006, NEAR],
        [s * 0.2, 0.006, NEAR],
      ],
      I.light
    );
  }
  truckFront(ctx, 0, z);
  for (const s of [-1, 1]) {
    reflection(ctx, s * 0.86, 0.83, z - 0.1, 0.14);
  }
  setMat(was);
  // rain
  ctx.strokeStyle = I.paper;
  pen(ctx, 0.8);
  ctx.beginPath();
  const rr = rng("truck-rain");
  for (let i = 0; i < 160; i += 1) {
    const x = span.x0 + rr() * (span.x1 - span.x0);
    const y = span.y0 + rr() * (span.y1 - span.y0);
    const len = 30 + rr() * 50;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.25, y + len);
  }
  ctx.stroke();
};

/**
 * Inside the cab at night, the driver's view: the road ahead through the
 * windscreen in the beams, lamps going by, the black pillars and roof, the
 * dash with its two dials, the clock, the receipt printer and the phone in
 * its cradle, the mirror and the little tree hanging from it, the wheel's rim.
 */
const inkedCab = (ctx: Ctx2D, span: Span, wheel = true) => {
  I = inksOf(NIGHT_HUE, 0.5);
  fillAll(ctx, span, I.ink);
  const top = 150;
  const bottom = 1080;
  const vx = W / 2;
  const vy = 640;
  const glass: [number, number][] = [
    [70, top],
    [W - 70, top],
    [W + 30, bottom],
    [-30, bottom],
  ];
  const path = (pts: [number, number][]) => {
    ctx.beginPath();
    for (const [i, [x, y]] of pts.entries()) {
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.closePath();
  };
  ctx.save();
  path(glass);
  ctx.clip();
  // the night through the glass: black, a band of town glow on the horizon, the road in the beams
  fillAll(ctx, span, I.ink);
  ctx.fillStyle = I.dark;
  ctx.fillRect(span.x0, vy - 60, span.x1 - span.x0, 60);
  // the road bends away to the right in the distance, so it lies on the ground and is no flat wedge
  const far = (y: number) => (bottom - y) / (bottom - vy);
  const at = (y: number) => 18 + (1 - far(y)) * 682;
  const mid = (y: number) => vx + 170 * far(y) ** 2.2;
  const edge = (y: number, side: number) => mid(y) + side * at(y);
  const strip = (y0: number, y1: number, side0: (y: number) => number, side1: (y: number) => number) => {
    ctx.beginPath();
    for (let i = 0; i <= 16; i += 1) {
      const y = y0 + ((y1 - y0) * i) / 16;
      ctx.lineTo(side0(y), y);
    }
    for (let i = 16; i >= 0; i -= 1) {
      const y = y0 + ((y1 - y0) * i) / 16;
      ctx.lineTo(side1(y), y);
    }
    ctx.closePath();
  };
  // the beams light the near road and fade along it in steps of tone; beyond them the road is as
  // black as the night, only its white lines going on
  for (const [k, tone] of [
    [0.84, I.dark],
    [0.5, I.mid],
  ] as const) {
    strip(bottom - (bottom - vy) * k, bottom, (y) => edge(y, -1), (y) => edge(y, 1));
    ctx.fillStyle = tone;
    ctx.fill();
  }
  // the centre line's dashes coming at the lens, the edge lines, posts with reflectors along the verges
  ctx.fillStyle = I.paper;
  for (let i = 0; i < 8; i += 1) {
    const k = (i + 0.3) / 8;
    const y0 = vy + k * k * (bottom - vy);
    const y1 = vy + (k + 0.055) ** 2 * (bottom - vy);
    const w = (y: number) => 1 + (1 - far(y)) * 14;
    strip(y0, y1, (y) => mid(y) - w(y), (y) => mid(y) + w(y));
    ctx.fill();
  }
  ctx.strokeStyle = I.paper;
  for (const side of [-1, 1]) {
    pen(ctx, 1.4);
    ctx.beginPath();
    for (let i = 0; i <= 24; i += 1) {
      const y = vy + ((bottom - vy) * i) / 24;
      ctx.lineTo(edge(y, side * 0.94), y);
    }
    ctx.stroke();
    for (let i = 0; i < 9; i += 1) {
      const k = (i + 0.6) / 9;
      const y = vy + k * k * (bottom - vy);
      const x = edge(y, side * 1.06);
      const h = 4 + (1 - far(y)) * 90;
      pen(ctx, 0.6 + (1 - far(y)) * 2.4);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - h);
      ctx.stroke();
      ctx.fillStyle = I.paper;
      ctx.fillRect(x - 1 - h * 0.05, y - h, 2 + h * 0.1, h * 0.14);
    }
  }
  // the lamps going by down both sides
  for (let i = 0; i < 5; i += 1) {
    const k = (i + 0.5) / 5;
    for (const side of [-1, 1]) {
      const foot = vy + 10 + k * k * 300;
      const shift = mid(foot) - vx;
      const lx = vx + shift + side * (40 + k * k * 700);
      const ly = vy - 40 - k * k * 420;
      const px = lx + side * (14 + k * 60);
      ctx.strokeStyle = I.paper;
      pen(ctx, 0.6 + k);
      ctx.beginPath();
      ctx.moveTo(px, foot);
      ctx.lineTo(px, ly - 6 - k * 10);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      glow2(ctx, lx, ly, 8 + k * 36, [I.dark, I.mid, I.light, I.paper]);
      // and its light lying in the wet road: slivers straight down from under it toward the lens
      const rs = rng(`cab-wet${i}${side}`);
      ctx.fillStyle = I.paper;
      for (let j = 0; j < 3; j += 1) {
        const sx = lx + (j - 1) * (2 + k * 9) + (rs() - 0.5) * 4;
        const y0 = foot + (rs() * 0.15 + 0.05) * (foot - ly);
        const y1 = foot + (0.45 + rs() * 0.5) * (foot - ly) * (j === 1 ? 1.2 : 0.8);
        const half = 1 + k * 3.5 * (j === 1 ? 1.3 : 0.8);
        ctx.beginPath();
        ctx.moveTo(sx, y0);
        ctx.lineTo(sx + half, (y0 + y1) / 2);
        ctx.lineTo(sx, y1);
        ctx.lineTo(sx - half, (y0 + y1) / 2);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // rain on the glass: short white streaks
  const rr = rng("cab-rain-ink");
  ctx.strokeStyle = I.paper;
  pen(ctx, 0.9);
  ctx.beginPath();
  for (let i = 0; i < 70; i += 1) {
    const x = rr() * W;
    const y = top + rr() * (bottom - top);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 16 + rr() * 18);
  }
  ctx.stroke();
  ctx.restore();
  // the frame of the glass: roof and pillars in black, a white edge along the glass
  ctx.strokeStyle = I.paper;
  pen(ctx, 1.4);
  path(glass);
  ctx.stroke();
  // the mirror, and the little tree air freshener hanging from it
  ctx.fillStyle = I.ink;
  ctx.strokeStyle = I.paper;
  pen(ctx, 1.2);
  ctx.beginPath();
  ctx.roundRect(W / 2 - 150, top - 10, 300, 70, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = I.dark;
  ctx.fillRect(W / 2 - 130, top + 4, 260, 16);
  const ax = W / 2 + 110;
  ctx.strokeStyle = I.paper;
  pen(ctx, 0.8);
  ctx.beginPath();
  ctx.moveTo(ax, top + 60);
  ctx.lineTo(ax, top + 150);
  ctx.stroke();
  ctx.fillStyle = I.light;
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.2);
  path([
    [ax, top + 140],
    [ax + 32, top + 200],
    [ax + 16, top + 200],
    [ax + 38, top + 250],
    [ax - 38, top + 250],
    [ax - 16, top + 200],
    [ax - 32, top + 200],
  ]);
  ctx.fill();
  ctx.stroke();
  // the dash: its top lit faintly, the dials, the clock, the receipt printer, the phone in its cradle
  ctx.fillStyle = I.ink;
  ctx.fillRect(span.x0, bottom, span.x1 - span.x0, span.y1 - bottom);
  ctx.fillStyle = I.dark;
  path([
    [span.x0, bottom],
    [span.x1, bottom],
    [span.x1, bottom + 60],
    [span.x0, bottom + 60],
  ]);
  ctx.fill();
  ctx.strokeStyle = I.paper;
  pen(ctx, 1.2);
  ctx.beginPath();
  ctx.moveTo(span.x0, bottom);
  ctx.lineTo(span.x1, bottom);
  ctx.moveTo(span.x0, bottom + 60);
  ctx.lineTo(span.x1, bottom + 60);
  ctx.stroke();
  for (const gx of [W * 0.2, W * 0.36]) {
    const gy = bottom + 200;
    glow2(ctx, gx, gy, 96, [I.dark, I.mid]);
    ctx.fillStyle = I.paper;
    ctx.strokeStyle = I.ink;
    pen(ctx, 1.6);
    ctx.beginPath();
    ctx.arc(gx, gy, 62, 0, TAU);
    ctx.fill();
    ctx.stroke();
    pen(ctx, 1);
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * 0.8 + (i / 10) * Math.PI * 1.4;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * 50, gy + Math.sin(a) * 50);
      ctx.lineTo(gx + Math.cos(a) * 58, gy + Math.sin(a) * 58);
      ctx.stroke();
    }
    pen(ctx, 2.2);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(Math.PI * 1.3) * 46, gy + Math.sin(Math.PI * 1.3) * 46);
    ctx.stroke();
  }
  const cx = W * 0.56;
  ctx.fillStyle = I.ink;
  ctx.strokeStyle = I.paper;
  pen(ctx, 1);
  ctx.fillRect(cx - 80, bottom + 110, 160, 64);
  ctx.strokeRect(cx - 80, bottom + 110, 160, 64);
  ctx.font = `400 46px ${FONT_IMPACT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = I.paper;
  ctx.fillText("02:14", cx, bottom + 144);
  // the receipt printer, a curl of paper out of it
  const px = W * 0.8;
  ctx.fillStyle = I.light;
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.4);
  ctx.fillRect(px - 90, bottom + 20, 180, 110);
  ctx.strokeRect(px - 90, bottom + 20, 180, 110);
  ctx.fillStyle = I.ink;
  ctx.fillRect(px - 60, bottom + 36, 120, 8);
  ctx.fillStyle = I.paper;
  ctx.beginPath();
  ctx.moveTo(px - 50, bottom + 40);
  ctx.lineTo(px + 50, bottom + 40);
  ctx.lineTo(px + 46, bottom - 40);
  ctx.quadraticCurveTo(px, bottom - 70, px - 40, bottom - 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the phone in its cradle on the glass's foot
  const fx = W * 0.92;
  ctx.fillStyle = I.ink;
  ctx.strokeStyle = I.paper;
  pen(ctx, 1.2);
  ctx.beginPath();
  ctx.roundRect(fx - 46, bottom - 190, 92, 170, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = I.mid;
  ctx.fillRect(fx - 36, bottom - 176, 72, 140);
  // the wheel's rim rising out of the bottom of the frame (unless the driver is in the shot, with his own in his hands)
  if (!wheel) {
    return;
  }
  ctx.strokeStyle = I.ink;
  ctx.lineWidth = 54;
  ctx.beginPath();
  ctx.arc(W * 0.26, H + 260, 560, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.strokeStyle = I.paper;
  pen(ctx, 1.4);
  for (const rad of [533, 587]) {
    ctx.beginPath();
    ctx.arc(W * 0.26, H + 260, rad, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }
};

/**
 * The country road at night, as the page prints it: black sky pricked with
 * stars, the moon in rings of tone, a band of dark tone on the horizon with
 * two ranges of hills against it, the road running to them with its white
 * edges and dashes, a guard rail down the near side, poles and wires down the
 * far side, and one street lamp throwing a hard-edged cone of light.
 */
const ROAD_VP = { x: W / 2 + 140, y: 930 };

const inkedRoad = (ctx: Ctx2D, span: Span) => {
  I = inksOf(NIGHT_HUE, 0.5);
  const { x: vx, y: vy } = ROAD_VP;
  fillAll(ctx, span, I.ink);
  ctx.fillStyle = I.dark;
  ctx.fillRect(span.x0, vy - 230, span.x1 - span.x0, 230);
  // stars
  const r = rng("road-stars-ink");
  ctx.fillStyle = I.paper;
  for (let i = 0; i < Math.round((span.x1 - span.x0) / 14); i += 1) {
    const x = span.x0 + r() * (span.x1 - span.x0);
    const y = span.y0 + r() ** 1.4 * (vy - 260 - span.y0);
    const s = 2 + r() * 3;
    ctx.fillRect(x, y, s, s);
  }
  // the moon
  glow2(ctx, W * 0.8, 330, 190, [I.dark, I.mid]);
  ctx.fillStyle = I.paper;
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.2);
  ctx.beginPath();
  ctx.arc(W * 0.8, 330, 64, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = I.light;
  for (const [mx, my, mr] of [
    [-18, -10, 14],
    [16, 14, 10],
    [8, -24, 7],
  ] as const) {
    ctx.beginPath();
    ctx.arc(W * 0.8 + mx, 330 + my, mr, 0, TAU);
    ctx.fill();
  }
  // two ranges of hills, the far one in mid tone, the near one black edged in white
  for (const [lift, tone, seed] of [
    [130, I.mid, "far"],
    [70, I.ink, "near"],
  ] as const) {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(span.x0, vy + 4);
    for (let x = span.x0; x <= span.x1 + 40; x += 40) {
      const h = lift * (0.45 + 0.55 * (noise(x / 420, hash(seed) * 50) * 0.5 + 0.5));
      ctx.lineTo(x, vy - h);
    }
    ctx.lineTo(span.x1 + 40, vy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = I.paper;
    pen(ctx, 0.8);
    ctx.stroke();
  }
  ctx.fillStyle = I.ink;
  ctx.fillRect(span.x0, vy, span.x1 - span.x0, span.y1 - vy);
  // the road
  const bottom = span.y1;
  const spread = (y: number) => (y - vy) / (H - vy);
  const edge = (side: number, y: number) => vx + side * (8 + spread(y) * 1500);
  const quad = (pts: [number, number][], fill: string) => {
    ctx.beginPath();
    for (const [i, [x, y]] of pts.entries()) {
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  quad(
    [
      [edge(-1, vy), vy],
      [edge(1, vy), vy],
      [edge(1, bottom), bottom],
      [edge(-1, bottom), bottom],
    ],
    I.dark
  );
  // the lamp's light: a hard cone from its head and the pool it lays on the road
  const lx = vx - 900;
  quad(
    [
      [lx + 150, 524],
      [lx + 210, 524],
      [lx + 760, 1560],
      [lx - 380, 1560],
    ],
    I.mid
  );
  ctx.fillStyle = I.light;
  ctx.beginPath();
  ctx.ellipse(lx + 190, 1560, 560, 90, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = I.paper;
  for (const side of [-1, 1]) {
    pen(ctx, 1.6);
    ctx.beginPath();
    ctx.moveTo(edge(side, vy) - side * 2, vy);
    ctx.lineTo(edge(side, bottom) - side * 60, bottom);
    ctx.stroke();
  }
  ctx.fillStyle = I.paper;
  for (let i = 0; i < 14; i += 1) {
    const k0 = (i + 0.15) / 14;
    const k1 = (i + 0.55) / 14;
    const y0 = vy + k0 ** 2.2 * (bottom - vy);
    const y1 = vy + k1 ** 2.2 * (bottom - vy);
    const w0 = 1 + spread(y0) * 26;
    const w1 = 1 + spread(y1) * 26;
    quad(
      [
        [vx - w0, y0],
        [vx + w0, y0],
        [vx + w1, y1],
        [vx - w1, y1],
      ],
      I.paper
    );
  }
  // the guard rail down the near side: black posts, a pale beam inked along its edges
  const railAt = (k: number) => {
    const y = vy + k * (H - vy);
    return { x: edge(-1, y) - spread(y) * 240, y, s: spread(y) };
  };
  for (let i = 1; i < 26; i += 1) {
    const pt = railAt((i / 26) ** 2);
    const h = 8 + pt.s * 230;
    ctx.fillStyle = I.ink;
    ctx.strokeStyle = I.paper;
    pen(ctx, 0.7);
    ctx.fillRect(pt.x - (1 + pt.s * 12), pt.y - h, 2 + pt.s * 24, h);
    ctx.strokeRect(pt.x - (1 + pt.s * 12), pt.y - h, 2 + pt.s * 24, h);
  }
  const t0 = railAt(0);
  const t1 = railAt(1);
  quad(
    [
      [t0.x, t0.y - 8],
      [t1.x, t1.y - 230],
      [t1.x, t1.y - 140],
      [t0.x, t0.y - 4],
    ],
    I.light
  );
  ctx.strokeStyle = I.ink;
  pen(ctx, 1.2);
  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y - 8);
  ctx.lineTo(t1.x, t1.y - 230);
  ctx.moveTo(t0.x, t0.y - 4);
  ctx.lineTo(t1.x, t1.y - 140);
  ctx.moveTo(t0.x, t0.y - 6);
  ctx.lineTo(t1.x, t1.y - 185);
  ctx.stroke();
  // poles and their wires down the far side, black against the town's glow, edged in white
  const poles: { x: number; top: number; y: number; s: number }[] = [];
  for (let i = 0; i < 9; i += 1) {
    const k = ((i + 0.6) / 9) ** 2.1;
    const y = vy + k * (H - vy) * 0.62;
    const s = spread(y);
    poles.push({ x: edge(1, y) + 40 + s * 700, top: y - (60 + s * 1500), y, s });
  }
  for (const pole of poles) {
    const pw = 3 + pole.s * 30;
    ctx.fillStyle = I.ink;
    ctx.strokeStyle = I.paper;
    pen(ctx, 0.7);
    ctx.fillRect(pole.x - pw / 2, pole.top, pw, pole.y - pole.top);
    ctx.strokeRect(pole.x - pw / 2, pole.top, pw, pole.y - pole.top);
    ctx.fillRect(pole.x - (8 + pole.s * 110), pole.top + 6 + pole.s * 30, 2 * (8 + pole.s * 110), 2 + pole.s * 12);
  }
  ctx.strokeStyle = I.paper;
  pen(ctx, 0.6);
  for (const wire of [-1, 1]) {
    ctx.beginPath();
    for (const [i, pole] of poles.entries()) {
      const wx = pole.x + wire * (8 + pole.s * 100);
      const wy = pole.top + 6 + pole.s * 40;
      if (i === 0) {
        ctx.moveTo(wx, wy);
      } else {
        const prev = poles[i - 1] ?? pole;
        const px = prev.x + wire * (8 + prev.s * 100);
        const py = prev.top + 6 + prev.s * 40;
        ctx.quadraticCurveTo((px + wx) / 2, Math.max(py, wy) + 10 + pole.s * 60, wx, wy);
      }
    }
    ctx.stroke();
  }
  // the lamp: its pole, its arm, its head in rings of light
  ctx.strokeStyle = I.ink;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(lx, 1500);
  ctx.lineTo(lx, 560);
  ctx.quadraticCurveTo(lx, 500, lx + 90, 505);
  ctx.lineTo(lx + 170, 510);
  ctx.stroke();
  ctx.strokeStyle = I.paper;
  pen(ctx, 1);
  ctx.beginPath();
  ctx.moveTo(lx + 11, 1500);
  ctx.lineTo(lx + 11, 560);
  ctx.stroke();
  glow2(ctx, lx + 180, 524, 150, [I.dark, I.mid, I.light, I.paper]);
  rays(ctx, lx + 180, 524, 40, 220, 20, "road-lamp", 1);
};

// ---------------------------------------------------------------- the sets, by name

type TownSet = (ctx: Ctx2D, span: Span, fx: string[], p: number) => void;

const NIGHT_HUE: Rgb = [70, 90, 150];
const DAWN_HUE: Rgb = [235, 190, 160];

const SETS: Record<string, TownSet> = {
  konbini: (ctx, span, fx) => konbini(ctx, span, !fx.includes("nosign")),
  "konbini-out": (ctx, span, fx) => {
    I = inksOf(NIGHT_HUE, 0.5);
    konbiniOut(ctx, span, !fx.includes("nosign"));
  },
  crossing: (ctx, span, fx) => {
    I = inksOf(NIGHT_HUE, 0.5);
    street(ctx, span, { night: true }, !fx.includes("nosign"));
  },
  "crossing-dawn": (ctx, span, fx) => {
    I = inksOf(DAWN_HUE, 0.5);
    street(ctx, span, { night: false }, !fx.includes("nosign"));
  },
  footbridge: (ctx, span) => footbridge(ctx, span),
  flat: (ctx, span, fx) => flat(ctx, span, fx.includes("orders")),
  lift: (ctx, span) => lift(ctx, span),
  dentist: (ctx, span) => dentist(ctx, span),
  "waiting-room": (ctx, span) => waitingRoom(ctx, span),
};

/** The parts of a set that stand in front of anyone behind them (`far`): a counter, and what is on it. */
const FRONTS: Record<string, (ctx: Ctx2D) => void> = {
  konbini: (ctx) => {
    lens(480);
    I = inksOf(KONBINI_HUE, 0.5);
    konbiniCounter(ctx);
  },
  dentist: (ctx) => {
    lens(540);
    I = inksOf(DENTIST_HUE, 0.5);
    dentistCounter(ctx);
  },
  // someone `far` outside Hello Mart is inside it, seen through the window over the rack
  "konbini-out": (ctx) => {
    lens(540);
    I = inksOf(NIGHT_HUE, 0.5);
    martGlass(ctx);
    martSign(ctx);
  },
};

/** Sets of the older episodes that the printed page draws in ink and flat tone of its own: the video keeps its painted ones. */
const INKED: Record<string, (ctx: Ctx2D, span: Span, p: number, fx: string[]) => void> = {
  truck: (ctx, span, p) => truckStreet(ctx, span, p),
  cab: (ctx, span, _p, fx) => inkedCab(ctx, span, !fx.includes("nowheel")),
  road: (ctx, span) => inkedRoad(ctx, span),
};

export const isTownSet = (location: string) => location in SETS;

/** Does the printed page draw this set in ink of its own? */
export const isInkedSet = (location: string) => location in INKED;

export const drawInkedSet = (ctx: Ctx2D, location: string, span: Span, p: number, fx: string[] = []) => {
  INKED[location]?.(ctx, span, p, fx);
};

/** Paint one of the one-shot's sets over `span`. `p` is how far through its shot the still or frame is (0 to 1). */
export const drawTownSet = (ctx: Ctx2D, location: string, span: Span, fx: string[], p: number) => {
  SETS[location]?.(ctx, span, fx, p);
};

/** Does this set have a counter that a figure standing back (`far`) stands behind? */
export const hasSetFront = (location: string) => location in FRONTS;

export const drawTownFront = (ctx: Ctx2D, location: string) => {
  FRONTS[location]?.(ctx);
};

// ---------------------------------------------------------------- for the fantasy sets (fantasy.ts)

/** Ink the sets that follow with the sheets of this hue; returns them. */
export const useInks = (hue: Rgb, amount = 0.5): Inks => {
  I = inksOf(hue, amount);
  return I;
};

export type { Ctx2D as SetCtx, Inks, Rgb, V3 };
export {
  across,
  ahead,
  box3,
  cloud,
  disc,
  fill3,
  fillAll,
  flash,
  glow2,
  ground,
  HZ,
  lampLight,
  lens,
  letter,
  NEAR,
  onFace,
  P,
  pen,
  penAt,
  rays,
  scaleAt,
  seg,
  sideOn,
  trace3,
  upright,
};
