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
  if (pool) {
    const [px, py] = P(x, 0, z);
    const s = scaleAt(z);
    ctx.fillStyle = I.dark;
    ctx.beginPath();
    ctx.ellipse(px, py, s * 2.8 * size, s * 0.9 * size * clamp(8 / z, 0.15, 0.6), 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = I.mid;
    ctx.beginPath();
    ctx.ellipse(px, py, s * 1.4 * size, s * 0.45 * size * clamp(8 / z, 0.15, 0.6), 0, 0, TAU);
    ctx.fill();
  }
  const [hx, hy] = P(x, y, z);
  const r = scaleAt(z) * 1.1 * size;
  glow2(ctx, hx, hy, r, [I.dark, I.mid, I.light, I.paper]);
  rays(ctx, hx, hy, r * 0.3, r * 1.5, 18, `lamp${x},${z}`, 0.8);
};

/** A wet road's reflection of a light: a column of broken white dashes from the light's foot toward the lens. */
const reflection = (ctx: Ctx2D, x: number, z: number, run: number, width = 0.25) => {
  ctx.fillStyle = I.paper;
  for (let k = 0; k < 9; k += 1) {
    const zz = z - (run * k) / 9;
    if (ahead(x, zz) < 1) {
      break;
    }
    const [rx, ry] = P(x, 0, zz);
    const s = scaleAt(ahead(x, zz));
    const w = s * width * (1 - k * 0.06);
    ctx.fillRect(rx - w / 2, ry, w, Math.max(1, s * 0.05));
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
  seg(ctx, [xa, 0, 9.6], [xb, 0, 9.6], 1.6, I.mid);
  // the crossing, out from the door: white bars one after another to the far kerb
  for (let z = 10.0; z < 15.8; z += 0.9) {
    ground(ctx, DOOR.x0 + 0.05, DOOR.x1 - 0.05, z, z + 0.45, z < 11.5 ? I.light : I.mid);
  }
  // the centre line, broken by the crossing
  seg(ctx, [xa, 0, 12.8], [DOOR.x0 - 0.3, 0, 12.8], 1.4, I.dark);
  seg(ctx, [DOOR.x1 + 0.3, 0, 12.8], [xb, 0, 12.8], 1.4, I.dark);
  // the far kerb
  seg(ctx, [xa, 0.12, 16], [DOOR.x0 - 0.3, 0.12, 16], 1.2, I.dark);
  seg(ctx, [DOOR.x1 + 0.3, 0.12, 16], [xb, 0.12, 16], 1.2, I.dark);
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
    upright(ctx, x0, x1, 0, top, far, I.ink, 1, I.dark);
    for (let fy = 3.4; fy < top - 1.2; fy += 2.9) {
      for (let wx = x0 + 0.5; wx < x1 - 1.1; wx += 1.6) {
        const lit = r() > 0.75;
        upright(ctx, wx, wx + 0.9, fy, fy + 1.3, far, lit ? I.light : null, 0.8, I.dark);
      }
    }
    // shutters down at street level
    for (let sy = 0.25; sy < 2.5; sy += 0.25) {
      seg(ctx, [x0 + 0.3, sy, far], [x1 - 0.3, sy, far], 0.6, I.dark);
    }
  }
  // the side street: its walls running south, and one lamp far down it
  for (const wx of [gap0, gap1]) {
    sideOn(ctx, wx, 0, 9, far, 70, I.ink, 0.8, I.dark);
  }
  const [lx, ly] = P((gap0 + gap1) / 2 - 0.4, 4.5, 48);
  glow2(ctx, lx, ly, scaleAt(48) * 1.2, [I.dark, I.light, I.paper]);
  // a lamp on the far pavement and the light it lays on the road
  seg(ctx, [-1.6, 0, 16.9], [-1.6, 6.1, 16.9], 2.4, I.dark);
  seg(ctx, [-1.6, 6.1, 16.9], [-1.6, 6.0, 15.9], 2.4, I.dark);
  lampLight(ctx, -1.6, 5.85, 15.9, 1);
  reflection(ctx, -1.6, 15.2, 4.6);
  // the pedestrian signal on the far kerb, facing the shop: the red man lit
  const sx = gap0 - 0.4;
  seg(ctx, [sx, 0, 16.3], [sx, 3.0, 16.3], 2, I.dark);
  upright(ctx, sx - 0.22, sx + 0.22, 2.15, 2.95, 16.25, I.ink, 1, I.mid);
  const [gx, gy] = P(sx, 2.75, 16.2);
  glow2(ctx, gx, gy, scaleAt(16.2) * 0.3, [I.dark, I.mid, I.paper]);
  reflection(ctx, sx, 15.6, 3.2, 0.14);
  // wires across the street
  ctx.strokeStyle = I.dark;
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

/** A shop ceiling of panels with strip lights end to end across it; `mirror` lays the strips' reflections on a polished floor. */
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
    seg(ctx, [x, y, 0.3], [x, y, z1], 0.5, I.mid);
  }
  for (let z = 0.6; z < z1; z += 0.6) {
    seg(ctx, [x0, y, z], [x1, y, z], 0.5, I.mid);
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

/** The strip lights seen again in a polished floor: soft white bars on its tone. */
const floorShine = (ctx: Ctx2D, x0: number, x1: number, y: number, rows: number[]) => {
  for (const z of rows) {
    for (let x = Math.floor(x0 / 1.5) * 1.5 + 0.1; x < x1; x += 1.5) {
      fill3(
        ctx,
        [
          [x + 0.1, -y, z - 0.12],
          [x + 1.2, -y, z - 0.12],
          [x + 1.2, -y, z + 0.12],
          [x + 0.1, -y, z + 0.12],
        ],
        I.paper
      );
    }
  }
};

/** A tiled floor: its tone and its joints, from the lens to `z1`. */
const tiledFloor = (ctx: Ctx2D, span: Span, z1: number, fill: string, tile: number) => {
  const [xa, xb] = across(span, z1, 6);
  ground(ctx, xa, xb, NEAR, z1, fill);
  for (let x = Math.ceil(xa / tile) * tile; x < xb; x += tile) {
    seg(ctx, [x, 0, NEAR], [x, 0, z1], 0.6, I.mid);
  }
  for (let z = tile; z < z1; z += tile) {
    seg(ctx, [xa, 0, z], [xb, 0, z], 0.6, I.mid);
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
    leaf(potX + Math.cos(a) * 0.12 * (0.6 + r() * 0.5), top + 0.2 + Math.abs(Math.sin(a)) * 0.12 + r() * 0.05, potZ - 0.02, 0.045, a + Math.PI / 2, r() > 0.5 ? I.light : I.paper);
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
      leaf(vx + Math.sin(k * 1.3) * 0.03 + (k % 4 === 0 ? 0.03 : -0.03), top + 0.1 - (drop * k) / 8, z0 - 0.03, 0.035, k % 4 === 0 ? 0.6 : -0.6, k % 4 === 0 ? I.paper : I.light);
    }
  }
  // a gum stand at the right end
  box3(ctx, [0.92, 1.1], [top, top + 0.14], [4.52, 4.7], { front: I.light, top: I.mid }, 1);
  // the lane sign hung over Register 1
  for (const hx of [0.04, 0.38]) {
    seg(ctx, [hx, 2.26, 4.8], [hx, CEILING, 4.8], 0.8);
  }
  upright(ctx, -0.02, 0.44, 2.06, 2.26, 4.8, I.paper, 1.4);
  onFace(ctx, [-0.02, 2.26, 4.79], [0.46, 0, 0], [0, -0.2, 0], 46, 20, () => {
    ctx.fillStyle = I.ink;
    ctx.beginPath();
    ctx.arc(10, 10, 7.5, 0, TAU);
    ctx.fill();
    letter(ctx, "1", 10, 10.6, 11, FONT_IMPACT, I.paper, "400");
    letter(ctx, "REGISTER", 30, 10.5, 6.2, FONT_CAPTION, I.ink, "900");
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
  floorShine(ctx, xa, xb, CEILING, lights);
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
    upright(ctx, l0 + 0.02, l1 - 0.02, 0.02, GLASS_TOP - 0.1, GLASS_Z - 0.03, null, 2);
    upright(ctx, l0 + 0.06, l1 - 0.06, 1.0, 1.08, GLASS_Z - 0.035, I.paper, 0.8);
    onFace(ctx, [l0 + 0.06, 1.08, GLASS_Z - 0.04], [l1 - l0 - 0.12, 0, 0], [0, -0.08, 0], 100, 8, () =>
      letter(ctx, "AUTOMATIC DOOR", 50, 4.4, 5.6, FONT_CAPTION, I.ink, "900")
    );
  }
  box3(ctx, [DOOR.x0 - 0.08, DOOR.x1 + 0.08], [GLASS_TOP - 0.1, GLASS_TOP + 0.14], [GLASS_Z - 0.18, GLASS_Z - 0.02], { front: I.light, bottom: I.mid }, 1.4);
  ground(ctx, DOOR.x0 + 0.05, DOOR.x1 - 0.05, 5.95, GLASS_Z - 0.05, I.dark, 1.2);
  for (let z = 6.1; z < GLASS_Z - 0.1; z += 0.15) {
    seg(ctx, [DOOR.x0 + 0.12, 0, z], [DOOR.x1 - 0.12, 0, z], 0.6, I.mid);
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

// ---------------------------------------------------------------- the sets, by name

type TownSet = (ctx: Ctx2D, span: Span, fx: string[], p: number) => void;

const SETS: Record<string, TownSet> = {
  konbini: (ctx, span, fx) => konbini(ctx, span, !fx.includes("nosign")),
};

/** The parts of a set that stand in front of anyone behind them (`far`): a counter, and what is on it. */
const FRONTS: Record<string, (ctx: Ctx2D) => void> = {
  konbini: (ctx) => {
    lens(480);
    I = inksOf(KONBINI_HUE, 0.5);
    konbiniCounter(ctx);
  },
};

export const isTownSet = (location: string) => location in SETS;

/** Paint one of the one-shot's sets over `span`. `p` is how far through its shot the still or frame is (0 to 1). */
export const drawTownSet = (ctx: Ctx2D, location: string, span: Span, fx: string[], p: number) => {
  SETS[location]?.(ctx, span, fx, p);
};

/** Does this set have a counter that a figure standing back (`far`) stands behind? */
export const hasSetFront = (location: string) => location in FRONTS;

export const drawTownFront = (ctx: Ctx2D, location: string) => {
  FRONTS[location]?.(ctx);
};
