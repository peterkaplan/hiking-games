import { clamp, hash, rng, TAU } from "../engine/util";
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
  ctx.lineWidth = (px * page) / sc;
};

/** A line weight that thins with distance: near things are outlined heavier than far ones. */
const penAt = (ctx: Ctx2D, px: number, z: number) => pen(ctx, px * clamp(5 / Math.max(z, 0.5), 0.4, 1.35));

const fill3 = (ctx: Ctx2D, pts: V3[], fill: string | null, line = 0, color = I.ink) => {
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
  line = 2
) => {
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
    fill3(ctx, side, fills.side, line);
  }
  if (L.eye > y1 && fills.top !== undefined) {
    fill3(ctx, cap, fills.top, line);
  } else if (L.eye < y0 && fills.bottom !== undefined) {
    fill3(ctx, cap, fills.bottom, line);
  }
  if (fills.front !== undefined) {
    fill3(ctx, front, fills.front, line);
  }
};

/** Rings of tone round a white heart: how a light glows on a printed page. `rings` go from the outside in. */
const glow2 = (ctx: Ctx2D, x: number, y: number, r: number, rings: string[], squash = 1) => {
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
 * Draw on a flat face of the set as if on paper: `o` is the face's top-left
 * corner, `u` and `v` run along its top and down its side, and the drawing
 * works in a box `w` by `h` units over it.
 */
const onFace = (ctx: Ctx2D, o: V3, u: V3, v: V3, w: number, h: number, draw: () => void) => {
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

