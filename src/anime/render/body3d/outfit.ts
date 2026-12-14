import type { Build } from "../../engine/rig";
import { inkOf, lum, mixColor, shadeOf } from "../cel";
import type { Look } from "../looks";
import { lerp, norm, smoothstep, type V3 } from "./math";
import { MATERIALS } from "./material";
import { CARD, ellipsoid, MARK, markPaint, type Mesh, newMesh, type Paint, sheet, tubeAlong } from "./mesh";
import { bodySections, eased, heights, onSection, phiAt, type Section, sectionAt, spread } from "./shape";

/**
 * The clothes, cut over the body they are worn on. Each garment is a shell:
 * the torso's own sections let out by an ease, so the blazer rounds the
 * chest and the shoulder, hangs straight from the chest where cloth would,
 * and its hem clears the skirt; the skirt hangs from the waist over the
 * hips; the lapels lie on the blazer, the collar round the neck.
 *
 * Everything here is in body space (before the figure is turned) and is
 * built once per look; the limbs, which move, are built each frame in
 * limbs.ts from the specs returned with it.
 */

/** Piece numbers. Pieces with different numbers get an ink line where they meet. */
export const ID = {
  shirt: 1,
  shirtCollar: 2,
  blazerL: 3,
  blazerR: 4,
  lapel: 5,
  collar: 6,
  button: 7,
  crest: 8,
  ribbon: 9,
  knot: 10,
  skirt: 11,
  pocket: 12,
  legL: 13,
  legR: 14,
  sockL: 15,
  sockR: 16,
  shoeL: 17,
  shoeR: 18,
  trousers: 19,
  sleeveL: 20,
  sleeveR: 21,
  cuffL: 22,
  cuffR: 23,
  handL: 24,
  handR: 25,
  top: 26,
  rib: 27,
  shirtCuffL: 28,
  shirtCuffR: 29,
  trouserL: 30,
  trouserR: 31,
  waistband: 32,
  skirtFold: 33,
  neck: 34,
  wheel: 35,
  hub: 36,
  seat: 37,
  // costumes (costume.ts): armour, capes, belts, boots
  breastplate: 38,
  backplate: 39,
  fauld: 40,
  fauld2: 41,
  tasset: 42,
  tasset2: 43,
  pauldronL: 44,
  pauldronR: 45,
  pauldron2L: 46,
  pauldron2R: 47,
  gauntletL: 48,
  gauntletR: 49,
  greaveL: 50,
  greaveR: 51,
  kneeL: 52,
  kneeR: 53,
  gorget: 54,
  cape: 55,
  capeLining: 56,
  capeCollar: 57,
  clasp: 58,
  ermine: 59,
  belt: 60,
  buckle: 61,
  pouch: 62,
  hammerHead: 63,
  hammerHaft: 64,
  tunic: 65,
  bootL: 66,
  bootR: 67,
  vest: 68,
  bracerL: 69,
  bracerR: 70,
  jacket: 71,
  sash: 72,
  bodice: 73,
  trim: 74,
  breastplate2: 75,
  // bare skin on the torso (a gown's shoulders, a V neck): lit and shaded as skin
  skin: 76,
  // a mantle of fur over the shoulders (the King's ermine): a shell, not a roll, so the cel pass's collar rule
  // (gl.ts ERMINE, for ID.ermine) leaves it to the fur material
  mantle: 77,
} as const;

/**
 * Pieces of one cloth sewn together, inked only where one stands clear of the
 * other: a sleeve and its side of the blazer (no line where the sleeve is set
 * in), the trouser legs and the seat, the skirt and its folds. Marks and
 * cards (255) are never inked. Every other piece is its own group.
 */
export const GROUPS: Record<number, number> = {
  [ID.sleeveL]: ID.blazerL,
  [ID.sleeveR]: ID.blazerR,
  [ID.trouserL]: ID.trousers,
  [ID.trouserR]: ID.trousers,
  [ID.skirtFold]: ID.skirt,
  [MARK]: 255,
  [CARD]: 255,
};

MATERIALS.set(ID.skin, "skin");

export const clothPaint = (fill: string, id: number): Paint => ({ fill, shade: shadeOf(fill), ink: inkOf(fill), id });
export const skinPaint = (look: Look, id: number): Paint => ({ fill: look.skin, shade: look.skinShade, ink: look.skinLine, id });
/** The neck is flat colour, unlit: its only shadow is the chin's, a shape in its own tone on the same piece. */
export const neckOf = (look: Look) => ({
  skin: { fill: look.skin, shade: look.skin, ink: look.skinLine, id: ID.neck },
  shadow: { fill: look.skinShade, shade: look.skinShade, ink: look.skinLine, id: ID.neck },
});

export type Pair = [Paint, Paint];

/** The drawn body's fold colour for a cloth: deeper on dark cloth, the ink on pale. */
export const creaseOf = (fill: string) => (lum(fill) < 0.36 ? mixColor(fill, "#000010", 0.45) : inkOf(fill));

export type Skirt = {
  mesh: Mesh;
  /** 0 at the waistband to 1 at the hem, per vertex: how far the cloth swings */
  swing: Float32Array;
};

/** Words printed on the clothes (a name patch, a badge): drawn on a card at a point of the torso, facing out along `normal`. */
export type Label = { at: V3; normal: V3; text: string; h: number; w: number; color: string };

export type Garments = {
  /** words on the clothes */
  labels?: Label[];
  male: boolean;
  build: Build;
  stations: Section[];
  /** everything on the torso that does not move by itself */
  torso: Mesh;
  skirt: Skirt | null;
  /** the neck under the drawn head, and the chin's shadow on it */
  neck: { skin: Paint; shadow: Paint };
  arm: {
    sleeve: Pair;
    /** sleeve width over the arm's */
    ease: number;
    /** a band of colour round the end of the sleeve */
    cuff: Pair | null;
    /** a shirt cuff showing past the sleeve */
    shirtCuff: Pair | null;
    /** the colour of the folds drawn at the elbow and the armpit */
    crease: string;
    /** a pauldron over the shoulder: lames stacked like scales, following the upper arm */
    pauldron?: Pauldron;
    /** a gauntlet's cuff or a bracer over the forearm: a hard shell flaring toward the elbow */
    bracer?: Bracer;
    /** a long glove from `from` (0 at the shoulder, 1 at the wrist) to the hand, over a bare arm */
    glove?: { from: number; pair: Pair };
    /** a bell sleeve: its mouth this many times the arm's radius, hanging lower on its under side */
    bell?: number;
    /** bare skin, no sleeve: no folds gather at the elbow, no cuff bunches at the wrist */
    bare?: boolean;
    /** a short sleeve over the bare arm, from the armhole to `to` (0 at the shoulder, 1 at the wrist) */
    short?: { to: number; pair: Pair };
  };
  leg: {
    skin: Pair;
    sock: Pair | null;
    /** where the sock stops, 0 at the ankle to 1 at the knee */
    sockTop: number;
    trousers: Pair | null;
    shoe: Pair;
    /** the hem above the legs (rig y) and the shadow it lays on them */
    hem: { y: number; shadow: string } | null;
    /** a boot or a greave over the shin, with a knee cop if it is plate */
    boot?: Boot;
  };
};

export type Pauldron = { pair: Pair; lame: Pair; size: number; lames: number; flare: number; trim: Pair | null; fin: boolean };
export type Bracer = { pair: Pair; length: number; flare: number };
export type Boot = { pair: Pair; top: number; flare: number; knee: Pair | null };

/** Piecewise straight through [height, value] pairs. */
export const through = (pts: [number, number][]) => (y: number) => {
  const first = pts[0] ?? [0, 0];
  if (y <= first[0]) {
    return first[1];
  }
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1] ?? first;
    const b = pts[i] ?? first;
    if (y <= b[0]) {
      return lerp(a[1], b[1], (y - a[0]) / Math.max(1e-6, b[0] - a[0]));
    }
  }
  return (pts.at(-1) ?? first)[1];
};

/** Shoes: dark, but a tone and not solid black, so a sole turned up in a kneel reads as a shoe. */
export const SHOE = "#5a5664";

/** Push a point straight out from a section's middle line. */
export const outward = (p: V3, cz: number, by: number): V3 => {
  const d = norm([p[0], 0, p[2] - cz]);
  return [p[0] + d[0] * by, p[1], p[2] + d[2] * by];
};

/**
 * A strip lying on a surface between two x edges (the right side's; the left
 * is its mirror), rows from `y0` to `y1`. `roll` lifts the inner edge, the
 * way a lapel stands off the coat along its fold.
 */
export const strip = (
  m: Mesh,
  surface: (y: number) => Section,
  y0: number,
  y1: number,
  inner: (y: number) => number,
  outer: (y: number) => number,
  paint: Paint,
  sides: number[],
  roll = 0,
  step = 0.06
) => {
  for (const side of sides) {
    const rows = heights(y0, y1, step).map((y) => {
      const s = surface(y);
      const xi = inner(y);
      const xo = Math.max(xi + 0.004, outer(y));
      const xs = spread(xi, xo, 4);
      const pts = xs.map((x, j) => {
        const lifted = eased(s, roll * (1 - j / 4));
        return onSection(lifted, phiAt(lifted, side * x));
      });
      // angles must run front to right: on the left that is outer edge to inner
      return side > 0 ? pts : pts.reverse();
    });
    sheet(m, rows, paint, false);
  }
};

export type SkirtCut = {
  top: number;
  hem: number;
  hemRx: number;
  hemZf: number;
  hemZb: number;
  pleats: number;
  depth: number;
  soft: boolean;
  /** how much further out than a skirt it stands round the hips: a coat's skirt clears the jacket under it */
  ease?: number;
  /** a train: how far the back of the skirt runs on along the floor behind (rig units) */
  train?: number;
};

/** The skirt's section at a height: round the hips from the waist, then flaring straight to the hem. */
export const skirtSection = (st: Section[], b: Build, cut: SkirtCut) => {
  const seat = b.hipY + 0.15;
  const more = cut.ease ?? 0;
  const hip = eased(sectionAt(st, seat), 0.14 + more);
  return (y: number): Section => {
    if (y <= seat) {
      return eased(sectionAt(st, y), 0.07 + more + 0.07 * smoothstep(cut.top, seat, y));
    }
    const t = (y - seat) / (cut.hem - seat);
    return {
      y,
      rx: lerp(hip.rx, cut.hemRx, t),
      zf: lerp(hip.zf, cut.hemZf, t),
      zb: lerp(hip.zb, cut.hemZb, t),
      p: lerp(hip.p, 2.05, t),
      cz: lerp(hip.cz, 0, t),
      bust: 0,
    };
  };
};

/** A band of another colour round a skirt (a hem trim), lying on its folds: from `y0` down to `y1`. */
export type SkirtBand = { y0: number; y1: number; paint: Paint };

export const buildSkirt = (st: Section[], b: Build, cut: SkirtCut, paint: Paint, bands: SkirtBand[] = []): Skirt => {
  const m = newMesh();
  const under: Paint = { ...paint, fill: paint.shade, shade: shadeOf(paint.shade), id: ID.skirtFold };
  const sec = skirtSection(st, b, cut);
  const ys = heights(cut.top, cut.hem, 0.16);
  const amp = (y: number) => cut.depth * smoothstep(b.hipY - 0.2, cut.hem, y) ** 0.7;
  // a train: the back of the skirt comes down to the floor over its last few units and runs on back along it
  const trained = (q: V3, y: number, phi: number): V3 => {
    const train = cut.train ?? 0;
    if (train <= 0) {
      return q;
    }
    const t = smoothstep(cut.hem - 3.2, cut.hem, y);
    const back = Math.max(0, -Math.cos(phi)) ** 1.5;
    return [q[0], q[1] - (b.floorY - 0.04 - cut.hem) * back * t, q[2] - train * back * t * t];
  };
  if (cut.soft) {
    // soft folds: the cloth swells and falls back round the hem, no creases
    const n = 72;
    const rows = ys.map((y) => {
      const s = sec(y);
      return spread(-Math.PI, Math.PI, n)
        .slice(0, n)
        .map((phi) => trained(outward(onSection(s, phi), s.cz, amp(y) * (0.5 + 0.5 * Math.cos(phi * cut.pleats + 0.6))), y, phi));
    });
    sheet(m, rows, paint, true);
    for (const band of bands) {
      const bandRows = heights(band.y0, band.y1, 0.06).map((y) => {
        const s = sec(y);
        return spread(-Math.PI, Math.PI, n)
          .slice(0, n)
          .map((phi) => trained(outward(onSection(s, phi), s.cz, amp(y) * (0.5 + 0.5 * Math.cos(phi * cut.pleats + 0.6)) + 0.014), y, phi));
      });
      sheet(m, bandRows, band.paint, true);
    }
  } else {
    // knife pleats: a broad face swinging out, then a narrow fold back under the next
    const step = (Math.PI * 2) / cut.pleats;
    for (let i = 0; i < cut.pleats; i += 1) {
      const a = -Math.PI + i * step + step * 0.3;
      const fold = a + step * 0.8;
      const b2 = a + step;
      const face = ys.map((y) => {
        const s = sec(y);
        return spread(a, fold, 3).map((phi, j) => outward(onSection(s, phi), s.cz, (amp(y) * j) / 3));
      });
      const back = ys.map((y) => {
        const s = sec(y);
        return [outward(onSection(s, fold), s.cz, amp(y)), outward(onSection(s, b2), s.cz, 0)];
      });
      sheet(m, face, paint, false);
      // the fold turned back under the next pleat: always in its own shade, a line either side
      sheet(m, back, under, false);
    }
  }
  const swing = new Float32Array(m.pos.length / 3);
  for (let v = 0; v < swing.length; v += 1) {
    swing[v] = smoothstep(cut.top, cut.hem, -(m.pos[v * 3 + 1] ?? 0));
  }
  return { mesh: m, swing };
};

/** A small badge or flap following the surface under it. */
export const badge = (m: Mesh, surface: (y: number) => Section, off: number, y0: number, y1: number, x: (y: number) => [number, number], paint: Paint) => {
  const rows = heights(y0, y1, 0.04).map((y) => {
    const s = eased(surface(y), off);
    const [a, c] = x(y);
    return spread(a, Math.max(a + 0.002, c), 4).map((xx) => onSection(s, phiAt(s, xx)));
  });
  sheet(m, rows, paint, false);
};

/** A round button sitting on the surface. */
export const stud = (m: Mesh, surface: (y: number) => Section, off: number, x: number, y: number, r: number, paint: Paint) => {
  const s = eased(surface(y), off);
  const p = onSection(s, phiAt(s, x));
  ellipsoid(m, p, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [r, r, r * 0.45], paint, 6);
};

// ---------------------------------------------------------------- the academy uniform

export const school = (look: Look, b: Build, st: Section[], suit = false): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const chestY = sy + 1.3;
  const body = (y: number) => sectionAt(st, y);
  // a suit is the same cut in one cloth: trousers or skirt to match, dark buttons, no crest
  const grey = suit ? look.cloth : "#5c647e";
  const lapelFill = mixColor(look.cloth, suit ? "#000000" : "#ffffff", 0.08);
  const gold = suit ? shadeOf(look.cloth) : "#e2b84a";
  const scale = male ? 1.14 : 1;
  const yTop = sy - 0.44;
  const yButton = wy - 0.7;
  const yNotch = sy + 0.6;
  // the hem at a share of the leg, so a short man's jacket is not a long man's
  const yHem = hy + (b.floorY - hy) * (male ? 0.064 : 0.06);
  // the skirt first: the blazer's hem has to hang clear of it
  const cut: SkirtCut = suit
    ? { top: wy - 0.05, hem: hy + 3.3, hemRx: 1.28, hemZf: 0.98, hemZb: 1.1, pleats: 5, depth: 0.05, soft: true }
    : { top: wy - 0.1, hem: hy + 3.1, hemRx: 1.66, hemZf: 1.2, hemZb: 1.3, pleats: 16, depth: 0.12, soft: false };
  const skirt = male ? null : buildSkirt(st, b, cut, clothPaint(grey, ID.skirt));
  const below = male ? (y: number) => eased(body(y), 0.12) : skirtSection(st, b, cut);
  // a man's suit is tailored: the shoulder padded square past the deltoid, the waist taken in under the chest
  const tailored = suit && male;
  const pad = (y: number) => (tailored ? Math.exp(-(((y - (sy + 0.1)) / 0.4) ** 2)) : 0);
  const blazerAt = (y: number): Section => {
    const nip = tailored ? -0.06 * Math.exp(-(((y - wy) / 0.8) ** 2)) : 0;
    const own0 = eased(body(y), 0.1 + 0.02 * smoothstep(sy, chestY, y) + 0.08 * pad(y) + nip);
    const own = tailored ? { ...own0, p: lerp(own0.p, 3.4, pad(y)) } : own0;
    if (y <= chestY) {
      return own;
    }
    // below the chest the cloth hangs: a boy's blazer straight down, a girl's taken in at the waist
    const chest = eased(body(chestY), 0.12);
    // a boy's blazer hangs nearly straight from the chest; a girl's is taken in to her waist, a man's suit to his
    const fit = tailored ? 0.85 : male ? 0.3 : 0.94;
    const out: Section = {
      ...own,
      rx: Math.max(own.rx, chest.rx * (1 - fit) + own.rx * fit),
      zf: Math.max(own.zf, chest.zf * (1 - fit) + own.zf * fit),
      zb: Math.max(own.zb, chest.zb * (1 - fit) + own.zb * fit),
      bust: chest.bust * (1 - smoothstep(chestY, chestY + 1.0, y)),
    };
    if (y > wy - 0.3) {
      const u = below(y);
      out.rx = Math.max(out.rx, u.rx + 0.07);
      out.zf = Math.max(out.zf, u.zf + 0.07);
      out.zb = Math.max(out.zb, u.zb + 0.07);
    }
    return out;
  };
  // the opening down the front: a straight V from the collar to the top button, closed below, cut away at the hem
  const xOpen = (y: number) => {
    if (y <= yButton) {
      return lerp(0.5 * scale, 0.02, (y - yTop) / (yButton - yTop));
    }
    return 0.0 + 0.32 * smoothstep(yHem - 0.85, yHem, y);
  };
  // from behind the neck at the top of the collar down to the opening at the shoulders: where the front edge may come
  const collarCut = (open: number, y: number) => open + (Math.max(open, 2.2) - open) * (1 - smoothstep(yTop - 0.04, sy - 0.12, y));
  // the shirt, and its collar standing round the neck
  const shirt = clothPaint("#ffffff", ID.shirt);
  // its top stops at the collar points: above them is the neck, and the collar's back behind it
  const shirtRows = heights(sy - 0.32, wy + 0.25, 0.1).map((y) => {
    const s = eased(body(y), 0.04);
    return spread(-Math.PI, Math.PI, 40)
      .slice(0, 40)
      .map((phi) => onSection(s, phi));
  });
  sheet(m, shirtRows, shirt, true);
  // (no stand of its own: a band standing round the neck read as a second neck, and stacked its line on the collar's)
  const collarPaint = clothPaint("#ffffff", ID.shirtCollar);
  // the blazer: two halves, seamed down the back, meeting down the front below the button
  const halves: [number, number][] = [
    [ID.blazerR, 1],
    [ID.blazerL, -1],
  ];
  for (const [id, side] of halves) {
    const rows = heights(yTop, yHem, 0.1).map((y) => {
      const s = blazerAt(y);
      // as the collar does, it stands up only behind the neck and slopes down to the front, so no
      // edge of it stands up in front of the neck
      const a = collarCut(phiAt(s, xOpen(y)), y);
      const phis = side > 0 ? spread(a, Math.PI, 26) : spread(-Math.PI, -a, 26);
      return phis.map((phi) => onSection(s, phi));
    });
    sheet(m, rows, clothPaint(look.cloth, id), false);
  }
  // the collar round the back of the neck, then down each side to the notch; the lapels below it
  const collarFill = clothPaint(lapelFill, ID.collar);
  // it stands up only behind the neck and slopes down to the front, so its ends come down
  // beside the neck to the lapels instead of standing up in front of it
  const band = heights(yTop - 0.04, sy - 0.12, 0.03).map((y) => {
    const s = eased(blazerAt(y), 0.05 + 0.04 * smoothstep(yTop, sy, y));
    const a = collarCut(phiAt(s, xOpen(y) + 0.02), y);
    return spread(a, Math.PI * 2 - a, 30).map((phi) => onSection(s, phi));
  });
  sheet(m, band, collarFill, false);
  const collarEdge = through([
    [yTop, 0.6 * scale],
    [sy + 0.5, 0.96 * scale],
    [yNotch, 0.78 * scale],
  ]);
  const lapelEdge = through([
    [yNotch, 0.8 * scale],
    [sy + 0.86, 0.9 * scale],
    [yButton, 0.05],
  ]);
  const lapelOn = (y: number) => eased(blazerAt(y), 0.035);
  strip(m, lapelOn, sy - 0.1, yNotch, xOpen, collarEdge, collarFill, [-1, 1], 0.03);
  strip(m, lapelOn, yNotch, yButton, xOpen, lapelEdge, clothPaint(lapelFill, ID.lapel), [-1, 1], 0.03);
  // the shirt's collar points, turned down over the lapels
  const pointOn = (y: number) => eased(body(y), 0.12 + 0.05 * smoothstep(sy - 0.3, sy + 0.2, y));
  strip(
    m,
    pointOn,
    sy - 0.3,
    sy + 0.2,
    through([
      [sy - 0.3, 0.05],
      [sy + 0.2, 0.2 * scale],
    ]),
    through([
      [sy - 0.3, 0.36 * scale],
      [sy + 0.2, 0.22 * scale],
    ]),
    collarPaint,
    [-1, 1],
    0,
    0.04
  );
  // two gold buttons, a crest on the near breast, flaps over the hip pockets
  const buttonPaint = clothPaint(gold, ID.button);
  stud(m, blazerAt, 0.03, 0.09, yButton + 0.42, 0.09, buttonPaint);
  stud(m, blazerAt, 0.03, 0.1, yButton + 1.0, 0.09, buttonPaint);
  // the crest on the near breast, out past the lapel
  const cx = -b.shoulderW * 0.64;
  const cy = sy + 1.25;
  badge(
    suit ? newMesh() : m,
    blazerAt,
    0.03,
    cy,
    cy + 0.42,
    (y) => {
      const k = smoothstep(cy + 0.2, cy + 0.42, y);
      return [cx - 0.16 * (1 - k), cx + 0.16 * (1 - k)];
    },
    clothPaint(gold, ID.crest)
  );
  for (const side of [-1, 1]) {
    badge(
      m,
      blazerAt,
      0.025,
      wy + 0.52,
      wy + 0.74,
      () => (side > 0 ? [0.34 * scale, 0.9 * scale] : [-0.9 * scale, -0.34 * scale]),
      clothPaint(look.cloth, ID.pocket)
    );
  }
  // shadows laid where something stands over the cloth: under the collar on the shirt,
  // along the lapels' edges on the blazer, under the blazer's hem
  const shirtShadow = markPaint(shadeOf("#ffffff"));
  // its lower edge dips under the chin, as a drawn neck shadow does, instead of running straight across
  const under = spread(0, 1, 9).map((t) =>
    spread(-1.1, 1.1, 14).map((phi) => {
      const y = sy - 0.2 + t * (0.36 - (0.16 * Math.abs(phi)) / 1.1);
      return onSection(eased(body(y), 0.046), phi);
    })
  );
  sheet(m, under, shirtShadow, false);
  const blazerShadow = markPaint(shadeOf(look.cloth));
  strip(m, (y) => eased(blazerAt(y), 0.012), yNotch + 0.04, yButton - 0.12, lapelEdge, (y) => lapelEdge(y) + 0.07 * scale, blazerShadow, [-1, 1], 0, 0.06);
  if (!male) {
    // (on trousers the legs carry it: see legMesh)
    const hemRows = heights(yHem - 0.02, yHem + 0.18, 0.04).map((y) => {
      const s = eased(below(y), 0.06);
      return spread(-Math.PI, Math.PI, 48)
        .slice(0, 48)
        .map((phi) => onSection(s, phi));
    });
    sheet(m, hemRows, markPaint(shadeOf(grey)), true);
  }
  // a ribbon bow at the throat, or a tie
  const front = (y: number, off: number) => {
    const s = eased(body(y), off);
    return onSection(s, 0);
  };
  if (male) {
    const tie = clothPaint(look.trim, ID.ribbon);
    // a tie loosened at the end of a long day: the knot pulled down and to one side, the blade hanging after it
    const loose = look.extras.includes("loosetie");
    const knotY = loose ? sy + 0.22 : sy - 0.3;
    const knotX = loose ? 0.2 : 0;
    const dx = (y: number) => (loose ? knotX * (1 - 0.65 * smoothstep(knotY, yButton, y)) : 0);
    const blade = through([
      [knotY + 0.22, 0.09],
      [yButton - 0.32, 0.15],
      [yButton - 0.02, 0.01],
    ]);
    strip(
      m,
      (y) => eased(body(y), 0.075),
      knotY + 0.22,
      yButton - 0.02,
      (y) => dx(y) - blade(y),
      (y) => dx(y) + blade(y),
      tie,
      [1],
      0,
      0.08
    );
    if (loose) {
      // the collar left open above it: the shirt's own shadow in the V of the open neck
      const v = spread(0, 1, 5).map((t) => spread(-0.35, 0.35, 6).map((phi) => onSection(eased(body(sy - 0.3 + t * 0.5 * (1 - Math.abs(phi) * 2.4)), 0.07), phi)));
      sheet(m, v, markPaint(look.skinShade), false);
    }
    const kf = (y: number, off: number): V3 => {
      const p = front(y, off);
      return [p[0] + knotX, p[1], p[2] - (loose ? 0.03 : 0)];
    };
    // the knot: a wedge, wide at the top and narrowing into the blade
    tubeAlong(m, [kf(knotY, 0.17), kf(knotY + 0.22, 0.15)], [0.14, 0.085], clothPaint(look.trim, ID.knot), {
      sides: 10,
      aspect: 0.45,
      up: [0, 0, 1],
      capStart: 0.02,
      capEnd: 0.02,
    });
  } else if (!suit) {
    const ribbon = clothPaint(look.trim, ID.ribbon);
    const y = sy - 0.05;
    const c = front(y, 0.2);
    for (const dir of [-1, 1]) {
      const a = dir * 0.32;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ellipsoid(m, [c[0] + dir * 0.33, c[1] + 0.06, c[2] - 0.04], [[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]], [0.34, 0.19, 0.08], ribbon, 7);
      tubeAlong(
        m,
        [c, [c[0] + dir * 0.17, c[1] - 0.36, c[2] + 0.01], [c[0] + dir * 0.3, c[1] - 0.72, c[2] - 0.02]],
        [0.1, 0.12, 0.14],
        ribbon,
        { sides: 8, aspect: 0.4, up: [0, 0, 1], capEnd: 0.02 }
      );
    }
    ellipsoid(m, [c[0], c[1], c[2] + 0.03], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.12, 0.13, 0.09], clothPaint(look.trim, ID.knot), 6);
  }
  if (male) {
    // the seat of the trousers, under the blazer
    const seat = heights(wy - 0.2, hy + 0.55, 0.12).map((y) => {
      const s = eased(body(y), 0.1);
      return spread(-Math.PI, Math.PI, 36)
        .slice(0, 36)
        .map((phi) => onSection(s, phi));
    });
    sheet(m, seat, clothPaint(grey, ID.trousers), true);
  }
  const sleeve = clothPaint(look.cloth, ID.sleeveL);
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: 1.2,
      cuff: male ? null : [clothPaint(look.trim, ID.cuffL), clothPaint(look.trim, ID.cuffR)],
      shirtCuff: male ? [clothPaint("#f4f1ea", ID.shirtCuffL), clothPaint("#f4f1ea", ID.shirtCuffR)] : null,
      crease: creaseOf(look.cloth),
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: male || suit ? null : [clothPaint("#2a2f48", ID.sockL), clothPaint("#2a2f48", ID.sockR)],
      sockTop: 0.82,
      trousers: male ? [clothPaint(grey, ID.trouserL), clothPaint(grey, ID.trouserR)] : null,
      shoe: [clothPaint(SHOE, ID.shoeL), clothPaint(SHOE, ID.shoeR)],
      hem: male ? { y: yHem, shadow: shadeOf(grey) } : { y: cut.hem, shadow: look.skinShade },
    },
  };
};

// ---------------------------------------------------------------- everyday clothes

export const plain = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  // plate (`plate`) and `trousers` put anyone in trousers; `boots` draws the legs into knee boots
  const trousered = male || look.extras.includes("plate") || look.extras.includes("trousers");
  const boots = look.extras.includes("boots");
  // `bare`: stripped to the waist (a monster's own hide: an ogre, a goblin), the top and sleeves in the skin's colours
  // and the trousers in the cloth's own
  const bare = look.extras.includes("bare");
  const topFill = bare ? look.skin : look.cloth;
  const legFill = bare ? look.cloth : look.clothShade;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const chestY = sy + 1.3;
  const body = (y: number) => sectionAt(st, y);
  const cut: SkirtCut = { top: wy - 0.1, hem: hy + 4.6, hemRx: 2.05, hemZf: 1.55, hemZb: 1.6, pleats: 7, depth: 0.16, soft: true };
  const skirt = trousered ? null : buildSkirt(st, b, cut, clothPaint(look.clothShade, ID.skirt));
  const below = trousered ? (y: number) => eased(body(y), 0.12) : skirtSection(st, b, cut);
  const hem = trousered ? hy + 0.5 : hy + 0.1;
  const topAt = (y: number): Section => {
    const own = eased(body(y), 0.07);
    if (y <= chestY) {
      return own;
    }
    const chest = eased(body(chestY), 0.08);
    const fit = 0.55;
    const out: Section = {
      ...own,
      rx: Math.max(own.rx, chest.rx * (1 - fit) + own.rx * fit),
      zf: Math.max(own.zf, chest.zf * (1 - fit) + own.zf * fit),
      zb: Math.max(own.zb, chest.zb * (1 - fit) + own.zb * fit),
      bust: chest.bust * (1 - smoothstep(chestY, chestY + 1.0, y)),
    };
    if (y > wy - 0.3) {
      const u = below(y);
      out.rx = Math.max(out.rx, u.rx + 0.06);
      out.zf = Math.max(out.zf, u.zf + 0.06);
      out.zb = Math.max(out.zb, u.zb + 0.06);
    }
    return out;
  };
  const rows = heights(sy - 0.4, hem, 0.1).map((y) => {
    const s = topAt(y);
    return spread(-Math.PI, Math.PI, 44)
      .slice(0, 44)
      .map((phi) => onSection(s, phi));
  });
  sheet(m, rows, clothPaint(topFill, ID.top), true);
  // a ribbed round neck
  const rib = heights(sy - 0.5, sy - 0.3, 0.05).map((y) => {
    const s = eased(body(y), 0.12);
    return spread(-Math.PI, Math.PI, 30)
      .slice(0, 30)
      .map((phi) => onSection(s, phi));
  });
  sheet(m, rib, clothPaint(bare ? look.skin : shadeOf(look.cloth), ID.rib), true);
  if (trousered) {
    const seat = heights(wy - 0.2, hy + 0.55, 0.12).map((y) => {
      const s = eased(body(y), 0.1);
      return spread(-Math.PI, Math.PI, 36)
        .slice(0, 36)
        .map((phi) => onSection(s, phi));
    });
    sheet(m, seat, clothPaint(legFill, ID.trousers), true);
  }
  const sleeve = clothPaint(topFill, ID.sleeveL);
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: 1.14,
      cuff: null,
      shirtCuff: null,
      crease: creaseOf(topFill),
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: boots ? [clothPaint("#4a3424", ID.sockL), clothPaint("#4a3424", ID.sockR)] : null,
      sockTop: boots ? 0.85 : 0,
      trousers: trousered ? [clothPaint(legFill, ID.trouserL), clothPaint(legFill, ID.trouserR)] : null,
      shoe: [clothPaint(SHOE, ID.shoeL), clothPaint(SHOE, ID.shoeR)],
      hem: trousered ? { y: hem, shadow: shadeOf(legFill) } : { y: cut.hem, shadow: look.skinShade },
    },
  };
};

// ---------------------------------------------------------------- an office blouse

/**
 * A white blouse tucked into a dark pencil skirt (a man's into dark trousers):
 * a turned-down collar, a button placket down the front, a waistband, and a
 * lanyard with a pass on it. In print the blouse is paper white: only its
 * edges and the shadows laid where something stands over it are drawn.
 */
export const blouse = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const chestY = sy + 1.3;
  const body = (y: number) => sectionAt(st, y);
  // a dark skirt, but not so dark its shadow side prints as one black slab
  const dark = "#666c88";
  const cut: SkirtCut = { top: wy - 0.05, hem: hy + 3.3, hemRx: 1.28, hemZf: 0.98, hemZb: 1.1, pleats: 5, depth: 0.05, soft: true };
  const skirt = male ? null : buildSkirt(st, b, cut, clothPaint(dark, ID.skirt));
  const tuck = wy + 0.22;
  const topAt = (y: number): Section => {
    const own = eased(body(y), 0.06);
    if (y <= chestY) {
      return own;
    }
    // the blouse blouses a little over the tuck
    const chest = eased(body(chestY), 0.07);
    const fit = 0.62;
    return {
      ...own,
      rx: Math.max(own.rx, chest.rx * (1 - fit) + own.rx * fit) + 0.04 * smoothstep(wy - 0.8, wy, y),
      zf: Math.max(own.zf, chest.zf * (1 - fit) + own.zf * fit),
      zb: Math.max(own.zb, chest.zb * (1 - fit) + own.zb * fit),
      bust: chest.bust * (1 - smoothstep(chestY, chestY + 1.0, y)),
    };
  };
  const white = "#ffffff";
  const rows = heights(sy - 0.36, tuck, 0.1).map((y) => {
    const s = topAt(y);
    return spread(-Math.PI, Math.PI, 44)
      .slice(0, 44)
      .map((phi) => onSection(s, phi));
  });
  sheet(m, rows, clothPaint(white, ID.top), true);
  // the waistband, and below it a man's trouser seat
  const band = heights(wy - 0.02, tuck + 0.12, 0.05).map((y) => {
    const s = eased(body(y), 0.1);
    return spread(-Math.PI, Math.PI, 40)
      .slice(0, 40)
      .map((phi) => onSection(s, phi));
  });
  sheet(m, band, clothPaint(dark, ID.waistband), true);
  if (male) {
    const seat = heights(tuck, hy + 0.55, 0.12).map((y) => {
      const s = eased(body(y), 0.1);
      return spread(-Math.PI, Math.PI, 36)
        .slice(0, 36)
        .map((phi) => onSection(s, phi));
    });
    sheet(m, seat, clothPaint(dark, ID.trousers), true);
  }
  // a collar band round the neck, and its points turned down over the front
  const scale = male ? 1.14 : 1;
  const collar = clothPaint(white, ID.shirtCollar);
  const stand = heights(sy - 0.5, sy - 0.3, 0.05).map((y) => {
    const s = eased(body(y), 0.11);
    return spread(-Math.PI + 0.5, Math.PI - 0.5, 30).map((phi) => onSection(s, phi));
  });
  sheet(m, stand, collar, false);
  strip(
    m,
    (y) => eased(topAt(y), 0.05 + 0.05 * smoothstep(sy - 0.3, sy + 0.25, y)),
    sy - 0.34,
    sy + 0.28,
    through([
      [sy - 0.34, 0.04],
      [sy + 0.28, 0.16 * scale],
    ]),
    through([
      [sy - 0.34, 0.42 * scale],
      [sy + 0.28, 0.2 * scale],
    ]),
    collar,
    [-1, 1],
    0,
    0.04
  );
  // the placket: a narrow band down the front with its buttons
  const placket = clothPaint(white, ID.pocket);
  strip(m, (y) => eased(topAt(y), 0.025), sy + 0.1, tuck - 0.02, () => -0.07, () => 0.07, placket, [1], 0, 0.1);
  const buttonPaint = clothPaint("#e8ecf6", ID.button);
  for (let i = 0; i < 4; i += 1) {
    stud(m, topAt, 0.04, 0.0, sy + 0.5 + i * 0.72, 0.055, buttonPaint);
  }
  // the shadow the collar lays on the blouse under it
  const under = spread(0, 1, 6).map((t) =>
    spread(-1.0, 1.0, 12).map((phi) => {
      const y = sy - 0.28 + t * (0.3 - (0.14 * Math.abs(phi)) / 1.0);
      return onSection(eased(body(y), 0.062), phi);
    })
  );
  sheet(m, under, markPaint(shadeOf(white)), false);
  if (!male) {
    // the lanyard round the neck, down to a pass hung on the chest
    const strap = clothPaint(look.trim, ID.ribbon);
    for (const side of [-1, 1]) {
      strip(
        m,
        (y) => eased(topAt(y), 0.045),
        sy - 0.2,
        wy - 1.0,
        through([
          [sy - 0.2, side > 0 ? 0.42 : -0.5],
          [wy - 1.0, side > 0 ? 0.03 : -0.09],
        ]),
        through([
          [sy - 0.2, side > 0 ? 0.5 : -0.42],
          [wy - 1.0, side > 0 ? 0.09 : -0.03],
        ]),
        strap,
        [1],
        0,
        0.08
      );
    }
    badge(m, topAt, 0.07, wy - 1.0, wy - 0.25, () => [-0.3, 0.3], clothPaint(white, ID.crest));
    badge(m, topAt, 0.08, wy - 0.88, wy - 0.78, () => [-0.18, 0.2], clothPaint(look.accent, ID.knot));
  }
  const sleeve = clothPaint(white, ID.sleeveL);
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: 1.12,
      cuff: null,
      shirtCuff: [clothPaint(white, ID.shirtCuffL), clothPaint(white, ID.shirtCuffR)],
      crease: creaseOf(white),
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: null,
      sockTop: 0,
      trousers: male ? [clothPaint(dark, ID.trouserL), clothPaint(dark, ID.trouserR)] : null,
      shoe: [clothPaint(SHOE, ID.shoeL), clothPaint(SHOE, ID.shoeR)],
      hem: male ? { y: hy + 0.5, shadow: shadeOf(dark) } : { y: cut.hem, shadow: look.skinShade },
    },
  };
};

// ---------------------------------------------------------------- work clothes for Look Both Ways

/** A garment's shell over the torso: let out by `ease`, hanging from the chest by `fit` (0 straight down, 1 close). */
export const hangingFrom = (st: Section[], b: Build, ease: number, fit: number, below?: (y: number) => Section) => {
  const body = (y: number) => sectionAt(st, y);
  const chestY = b.shoulderY + 1.3;
  return (y: number): Section => {
    const own = eased(body(y), ease);
    if (y <= chestY) {
      return own;
    }
    const chest = eased(body(chestY), ease + 0.01);
    const out: Section = {
      ...own,
      rx: Math.max(own.rx, chest.rx * (1 - fit) + own.rx * fit),
      zf: Math.max(own.zf, chest.zf * (1 - fit) + own.zf * fit),
      zb: Math.max(own.zb, chest.zb * (1 - fit) + own.zb * fit),
      bust: chest.bust * (1 - smoothstep(chestY, chestY + 1.0, y)),
    };
    if (below && y > b.waistY - 0.3) {
      const u = below(y);
      out.rx = Math.max(out.rx, u.rx + 0.06);
      out.zf = Math.max(out.zf, u.zf + 0.06);
      out.zb = Math.max(out.zb, u.zb + 0.06);
    }
    return out;
  };
};

/** Rows all the way round a surface, for a closed shell. */
export const around = (at: (y: number) => Section, y0: number, y1: number, step: number, n = 44) =>
  heights(y0, y1, step).map((y) => {
    const s = at(y);
    return spread(-Math.PI, Math.PI, n)
      .slice(0, n)
      .map((phi) => onSection(s, phi));
  });

/** Two halves of a front-opening garment, from `open` (the x where the front edge is, per height) round to the back seam. */
export const halves = (m: Mesh, at: (y: number) => Section, y0: number, y1: number, open: (y: number) => number, paint: Paint, step = 0.1) => {
  for (const side of [1, -1]) {
    const rows = heights(y0, y1, step).map((y) => {
      const s = at(y);
      const a = phiAt(s, Math.max(0.001, open(y)));
      const phis = side > 0 ? spread(a, Math.PI, 24) : spread(-Math.PI, -a, 24);
      return phis.map((phi) => onSection(s, phi));
    });
    sheet(m, rows, { ...paint, id: side > 0 ? ID.blazerR : ID.blazerL }, false);
  }
};

/** A label on a surface at (x, y): the point a card is printed at, and which way it faces. */
const labelOn = (at: (y: number) => Section, off: number, x: number, y: number, text: string, h: number, w: number, color: string): Label => {
  const s = eased(at(y), off);
  const p = onSection(s, phiAt(s, x));
  return { at: p, normal: norm([p[0] * 0.6, 0, p[2] - s.cz]), text, h, w, color };
};

const nameOf = (look: Look) => look.extras.find((e) => e.startsWith("name:"))?.slice(5);

/** The shirt under a vest or a cardigan: white, its collar points turned down. */
export const shirtUnder = (m: Mesh, st: Section[], b: Build, male: boolean, tuck: number) => {
  const sy = b.shoulderY;
  const body = (y: number) => sectionAt(st, y);
  const at = hangingFrom(st, b, 0.05, 0.62);
  sheet(m, around(at, sy - 0.36, tuck, 0.1), clothPaint("#ffffff", ID.shirt), true);
  const scale = male ? 1.14 : 1;
  const collar = clothPaint("#ffffff", ID.shirtCollar);
  const stand = heights(sy - 0.5, sy - 0.3, 0.05).map((y) => {
    const s = eased(body(y), 0.11);
    return spread(-Math.PI + 0.5, Math.PI - 0.5, 30).map((phi) => onSection(s, phi));
  });
  sheet(m, stand, collar, false);
  strip(
    m,
    (y) => eased(at(y), 0.05 + 0.05 * smoothstep(sy - 0.3, sy + 0.25, y)),
    sy - 0.34,
    sy + 0.28,
    through([
      [sy - 0.34, 0.04],
      [sy + 0.28, 0.16 * scale],
    ]),
    through([
      [sy - 0.34, 0.42 * scale],
      [sy + 0.28, 0.2 * scale],
    ]),
    collar,
    [-1, 1],
    0,
    0.04
  );
  return at;
};

/** A man's (or a working woman's) trouser seat under a top. */
export const trouserSeat = (m: Mesh, st: Section[], b: Build, from: number, color: string) => {
  sheet(m, around((y) => eased(sectionAt(st, y), 0.1), from, b.hipY + 0.55, 0.12, 36), clothPaint(color, ID.trousers), true);
};

/**
 * A night driver's work jacket: a zip-front blouson in the company navy, a stand collar, two flapped chest
 * pockets, a white patch with his name over the near one, an elastic band at the hem and cuffs.
 */
const workJacket = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const body = (y: number) => sectionAt(st, y);
  const hem = hy + 0.35;
  const at = hangingFrom(st, b, 0.1, 0.3);
  halves(m, at, sy - 0.42, hem, () => 0.001, clothPaint(look.cloth, ID.top));
  // the elastic band at the hem, gathering it a little
  sheet(m, around((y) => eased(body(y), 0.12 + 0.03 * (1 - smoothstep(hem - 0.3, hem, y))), hem - 0.3, hem, 0.05), clothPaint(mixColor(look.cloth, "#000000", 0.12), ID.waistband), true);
  // the stand collar round the neck, open a little at the throat
  const stand = heights(sy - 0.7, sy - 0.34, 0.05).map((y) => {
    const s = eased(body(y), 0.16);
    return spread(-Math.PI + 0.3, Math.PI - 0.3, 30).map((phi) => onSection(s, phi));
  });
  sheet(m, stand, clothPaint(look.cloth, ID.collar), false);
  // the zip down the front
  strip(m, (y) => eased(at(y), 0.015), sy - 0.38, hem - 0.3, () => -0.03, () => 0.03, clothPaint(mixColor(look.cloth, "#ffffff", 0.35), ID.button), [1], 0, 0.1);
  // the chest pockets and their flaps
  for (const side of [-1, 1]) {
    const xs = (): [number, number] => (side > 0 ? [0.3, 0.8] : [-0.8, -0.3]);
    badge(m, at, 0.02, sy + 1.05, sy + 1.6, xs, clothPaint(look.cloth, ID.pocket));
    badge(m, at, 0.035, sy + 1.0, sy + 1.16, xs, clothPaint(look.clothShade, ID.lapel));
  }
  // the name patch over the near pocket, its name big enough to read on a phone in a medium shot
  badge(m, at, 0.03, sy + 0.58, sy + 0.94, () => [-0.9, -0.2], clothPaint("#ffffff", ID.crest));
  const name = nameOf(look);
  const labels = name ? [labelOn(at, 0.06, -0.55, sy + 0.76, name, 0.2, 0.6, "#1a1a22")] : [];
  // the shadow the collar lays on the jacket
  sheet(m, around((y) => eased(at(y), 0.012), sy - 0.34, sy - 0.18, 0.04, 30), markPaint(shadeOf(look.cloth)), true);
  // work trousers a shade lighter than the jacket, so the two read apart in print
  const pants = mixColor(look.cloth, "#9aa2b4", 0.4);
  trouserSeat(m, st, b, wy - 0.2, pants);
  const sleeve = clothPaint(look.cloth, ID.sleeveL);
  return {
    labels,
    male,
    build: b,
    stations: st,
    torso: m,
    skirt: null,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: 1.24,
      cuff: [clothPaint(mixColor(look.cloth, "#000000", 0.12), ID.cuffL), clothPaint(mixColor(look.cloth, "#000000", 0.12), ID.cuffR)],
      shirtCuff: null,
      crease: creaseOf(look.cloth),
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: null,
      sockTop: 0,
      trousers: [clothPaint(pants, ID.trouserL), clothPaint(pants, ID.trouserR)],
      shoe: [clothPaint(SHOE, ID.shoeL), clothPaint(SHOE, ID.shoeR)],
      hem: { y: hem, shadow: shadeOf(look.cloth) },
    },
  };
};

/**
 * The Hello Mart uniform: a white shirt, and over it the shop's vest, V-necked and buttoned, a stripe of the
 * shop's colour round it at the chest and a name badge on the near side; dark trousers.
 */
const martVest = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const tuck = wy + 0.22;
  shirtUnder(m, st, b, male, tuck);
  const pants = "#4a4e60";
  // the waistband, and the seat of the trousers below it
  sheet(m, around((y) => eased(sectionAt(st, y), 0.1), wy - 0.02, tuck + 0.12, 0.05, 40), clothPaint(pants, ID.waistband), true);
  trouserSeat(m, st, b, tuck, pants);
  const hem = hy + 0.15;
  const vestAt = hangingFrom(st, b, 0.11, 0.45);
  const yV = sy + 1.25;
  const open = (y: number) => (y < yV ? lerp(0.42, 0.0, smoothstep(sy - 0.25, yV, y)) : 0.001);
  halves(m, vestAt, sy - 0.2, hem, open, clothPaint(look.cloth, ID.top));
  // the stripe round it
  for (const side of [1, -1]) {
    const rows = heights(wy - 0.75, wy - 0.5, 0.05).map((y) => {
      const s = eased(vestAt(y), 0.012);
      const phis = side > 0 ? spread(0.02, Math.PI, 24) : spread(-Math.PI, -0.02, 24);
      return phis.map((phi) => onSection(s, phi));
    });
    sheet(m, rows, clothPaint(look.trim, ID.ribbon), false);
  }
  // buttons down the front below the V
  for (let i = 0; i < 3; i += 1) {
    stud(m, vestAt, 0.02, 0.0, yV + 0.3 + i * 0.6, 0.06, clothPaint("#e8ecf6", ID.button));
  }
  // the name badge on the near side, the shop's name on a printed patch on the far, both big enough to read on a
  // phone: the name in one line, the shop's in two
  badge(m, vestAt, 0.03, sy + 0.9, sy + 1.3, () => [-0.9, -0.28], clothPaint("#ffffff", ID.crest));
  badge(m, vestAt, 0.03, sy + 0.84, sy + 1.4, () => [0.24, 0.92], clothPaint("#ffffff", ID.crest));
  const labels: Label[] = [];
  const name = nameOf(look);
  if (name) {
    labels.push(labelOn(vestAt, 0.06, -0.59, sy + 1.1, name, 0.18, 0.54, "#1a1a22"));
  }
  labels.push(labelOn(vestAt, 0.06, 0.58, sy + 0.99, "HELLO", 0.21, 0.56, "#1f5a40"));
  labels.push(labelOn(vestAt, 0.06, 0.58, sy + 1.25, "MART", 0.21, 0.56, "#1f5a40"));
  // the shadow the collar lays on the shirt
  sheet(
    m,
    spread(0, 1, 6).map((t) =>
      spread(-1.0, 1.0, 12).map((phi) => {
        const y = sy - 0.28 + t * (0.3 - (0.14 * Math.abs(phi)) / 1.0);
        return onSection(eased(sectionAt(st, y), 0.062), phi);
      })
    ),
    markPaint(shadeOf("#ffffff")),
    false
  );
  const sleeve = clothPaint("#ffffff", ID.sleeveL);
  return {
    labels,
    male,
    build: b,
    stations: st,
    torso: m,
    skirt: null,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: 1.12,
      cuff: null,
      shirtCuff: [clothPaint("#ffffff", ID.shirtCuffL), clothPaint("#ffffff", ID.shirtCuffR)],
      crease: creaseOf("#ffffff"),
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: null,
      sockTop: 0,
      trousers: [clothPaint(pants, ID.trouserL), clothPaint(pants, ID.trouserR)],
      shoe: [clothPaint(SHOE, ID.shoeL), clothPaint(SHOE, ID.shoeR)],
      hem: { y: tuck + 0.12, shadow: shadeOf(pants) },
    },
  };
};

/** An old man's cardigan, buttoned, over a shirt: ribbed at the hem and cuffs, two pockets low down. */
const cardigan = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  shirtUnder(m, st, b, male, wy + 0.3);
  const pants = "#58565e";
  trouserSeat(m, st, b, wy - 0.1, pants);
  const hem = hy + 0.65;
  const at = hangingFrom(st, b, 0.13, 0.25);
  const yV = sy + 1.55;
  const open = (y: number) => (y < yV ? lerp(0.5, 0.02, smoothstep(sy - 0.3, yV, y)) : 0.02);
  halves(m, at, sy - 0.3, hem, open, clothPaint(look.cloth, ID.top));
  sheet(m, around((y) => eased(at(y), 0.015), hem - 0.28, hem, 0.05), clothPaint(look.clothShade, ID.waistband), true);
  for (let i = 0; i < 4; i += 1) {
    stud(m, at, 0.02, 0.05, yV + 0.05 + i * 0.5, 0.06, clothPaint(look.clothShade, ID.button));
  }
  for (const side of [-1, 1]) {
    badge(m, at, 0.02, hem - 1.0, hem - 0.4, () => (side > 0 ? [0.3, 0.85] : [-0.85, -0.3]), clothPaint(look.cloth, ID.pocket));
  }
  const sleeve = clothPaint(look.cloth, ID.sleeveL);
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt: null,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: 1.26,
      cuff: [clothPaint(mixColor(look.cloth, "#000000", 0.12), ID.cuffL), clothPaint(mixColor(look.cloth, "#000000", 0.12), ID.cuffR)],
      shirtCuff: null,
      crease: creaseOf(look.cloth),
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: null,
      sockTop: 0,
      trousers: [clothPaint(pants, ID.trouserL), clothPaint(pants, ID.trouserR)],
      shoe: [clothPaint(SHOE, ID.shoeL), clothPaint(SHOE, ID.shoeR)],
      hem: { y: hem, shadow: shadeOf(pants) },
    },
  };
};

/**
 * A robe's skirt: to the floor, as wide at the hem as the hips it hangs from let it be (hipW 1.65, the King's 1.45),
 * a goddess's wider still, with a train behind and deeper folds.
 */
export const robeCut = (look: Look, b: Build): SkirtCut => {
  const base: SkirtCut = { top: b.waistY - 0.1, hem: b.floorY - 0.25, hemRx: b.hipW * 1.65, hemZf: 1.8, hemZb: 2.0, pleats: 9, depth: 0.2, soft: true };
  if (look.extras.includes("glow")) {
    return { ...base, hemRx: 3.1, hemZf: 2.2, hemZb: 3.0, pleats: 12, depth: 0.3, train: 2.6 };
  }
  // the King's robe falls nearly straight from his girth: the trapezoid is his shoulders and belly, not a flared hem
  return look.extras.includes("kit:king") ? { ...base, hemRx: b.hipW * 1.45 } : base;
};

/** A goddess's robe: white to the floor in soft folds, a sash at the waist, wide sleeves. */
export const robe = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const cut = robeCut(look, b);
  const skirt = buildSkirt(st, b, cut, clothPaint(look.cloth, ID.skirt));
  const below = skirtSection(st, b, cut);
  const at = hangingFrom(st, b, 0.08, 0.7, below);
  const yV = sy + 1.0;
  const open = (y: number) => (y < yV ? lerp(0.5, 0.0, smoothstep(sy - 0.35, yV, y)) : 0.001);
  halves(m, at, sy - 0.4, wy + 0.2, open, clothPaint(look.cloth, ID.top));
  // under the V, a fold of the same white
  sheet(m, around((y) => eased(sectionAt(st, y), 0.04), sy - 0.3, yV + 0.1, 0.1, 30), clothPaint(look.cloth, ID.shirt), true);
  // the sash
  sheet(m, around((y) => eased(at(y), 0.03), wy - 0.35, wy + 0.1, 0.05), clothPaint(look.trim, ID.ribbon), true);
  const sleeve = clothPaint(look.cloth, ID.sleeveL);
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: 1.5,
      cuff: [clothPaint(look.trim, ID.cuffL), clothPaint(look.trim, ID.cuffR)],
      shirtCuff: null,
      crease: creaseOf(look.cloth),
      // a goddess's sleeves open into bells that hang from the elbow
      ...(look.extras.includes("glow") ? { bell: 2.3, ease: 1.2, cuff: null } : {}),
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: null,
      sockTop: 0,
      trousers: null,
      shoe: [clothPaint("#e8e0cc", ID.shoeL), clothPaint("#e8e0cc", ID.shoeR)],
      hem: { y: cut.hem, shadow: look.skinShade },
    },
  };
};

/** The outdoor coat (the `coat` flag): over whatever is worn, to the knee, lapels, buttoned, its own sleeves. */
const COAT_CLOTH = "#a39a86";

const coatOver = (g: Garments, look: Look, b: Build, st: Section[]): Garments => {
  const m = g.torso;
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const cut: SkirtCut = { top: wy - 0.2, hem: hy + 3.7, hemRx: 1.85, hemZf: 1.5, hemZb: 1.65, pleats: 6, depth: 0.08, soft: true, ease: 0.22 };
  const skirt = buildSkirt(st, b, cut, clothPaint(COAT_CLOTH, ID.skirt));
  const below = skirtSection(st, b, { ...cut });
  const at = hangingFrom(st, b, 0.22, 0.3, (y) => eased(below(y), 0.04));
  const yButton = wy - 0.5;
  const open = (y: number) => (y < yButton ? lerp(0.55, 0.02, smoothstep(sy - 0.3, yButton, y)) : 0.02);
  halves(m, at, sy - 0.45, wy + 0.1, open, clothPaint(COAT_CLOTH, ID.top));
  // the collar and lapels lying back on it
  const lapel = clothPaint(mixColor(COAT_CLOTH, "#000000", 0.06), ID.lapel);
  strip(m, (y) => eased(at(y), 0.03), sy - 0.42, yButton, open, (y) => open(y) + lerp(0.42, 0.06, smoothstep(sy, yButton, y)), lapel, [-1, 1], 0.03);
  for (let i = 0; i < 3; i += 1) {
    stud(m, at, 0.03, 0.12, yButton + 0.2 + i * 0.7, 0.08, clothPaint(shadeOf(COAT_CLOTH), ID.button));
  }
  const sleeve = clothPaint(COAT_CLOTH, ID.sleeveL);
  return {
    ...g,
    labels: [],
    torso: m,
    skirt,
    arm: { ...g.arm, sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }], ease: Math.max(1.34, g.arm.ease + 0.1), cuff: null, shirtCuff: null, crease: creaseOf(COAT_CLOTH) },
    leg: { ...g.leg, hem: { y: cut.hem, shadow: g.leg.trousers ? shadeOf(COAT_CLOTH) : look.skinShade } },
  };
};

// ---------------------------------------------------------------- court and working dress

/** Bare skin over the shoulders and chest, from `y0` down to `y1`: above a gown's bodice, in a V neck. */
const skinOver = (m: Mesh, look: Look, st: Section[], y0: number, y1: number) => {
  const paint: Paint = { fill: look.skin, shade: look.skinShade, ink: look.skinLine, id: ID.skin };
  sheet(m, around((y) => eased(sectionAt(st, y), 0.004), y0, y1, 0.08, 44), paint, true);
};

/**
 * A stand collar round the neck from `y0` (its top) to `y1`, open at the throat by `gap` radians either side,
 * standing a little off the neck toward its top; its top edge bound in `edge`.
 */
const standCollar = (m: Mesh, st: Section[], y0: number, y1: number, ease: number, gap: number, paint: Paint, edge: Paint | null) => {
  const at = (y: number) => eased(sectionAt(st, y), ease + 0.05 * smoothstep(y1, y0, y));
  const rows = heights(y0, y1, 0.05).map((y) => spread(gap, Math.PI * 2 - gap, 36).map((phi) => onSection(at(y), phi)));
  sheet(m, rows, paint, false);
  if (edge) {
    const top = heights(y0, y0 + 0.08, 0.04).map((y) => spread(gap, Math.PI * 2 - gap, 36).map((phi) => onSection(eased(at(y), 0.012), phi)));
    sheet(m, top, edge, false);
  }
};

/** A band round a surface between two heights, a hair proud of it: a belt, a sash, the trim at a hem. */
const bandRound = (m: Mesh, at: (y: number) => Section, y0: number, y1: number, off: number, paint: Paint) => {
  sheet(m, around((y) => eased(at(y), off), y0, y1, 0.05, 48), paint, true);
};

/** A buckle on a belt at the front: a small square plate standing off it. */
const buckle = (m: Mesh, at: (y: number) => Section, y: number, h: number, paint: Paint) => {
  badge(m, at, 0.05, y - h / 2, y + h / 2, () => [-h * 0.6, h * 0.6], paint);
};

/** Where the rows of a garment with a shaped top start: `top(phi)` at each angle round, down to `y1`. */
const shapedRows = (at: (y: number) => Section, top: (phi: number) => number, y1: number, rows: number, n = 64) =>
  spread(0, 1, rows).map((t) =>
    spread(-Math.PI, Math.PI, n)
      .slice(0, n)
      .map((phi) => onSection(at(lerp(top(phi), y1, t)), phi))
  );

/**
 * A short cape over the shoulders down to `to`: close round the neck, standing out over the tops of the arms and
 * falling straight from there, its hem bound in `edge`.
 */
const shoulderCape = (m: Mesh, st: Section[], b: Build, to: number, paint: Paint, edge: Paint) => {
  const sy = b.shoulderY;
  const sh = sectionAt(st, sy + 0.15);
  const at = (y: number): Section => {
    const s = sectionAt(st, y);
    const k = smoothstep(sy - 0.45, sy + 0.15, y);
    const rx = y < sy + 0.15 ? s.rx + 0.1 + 0.4 * k : sh.rx + 0.5 + 0.12 * (y - sy - 0.15);
    return { ...s, rx, zf: Math.max(s.zf, sh.zf) + 0.1 + 0.06 * k, zb: Math.max(s.zb, sh.zb) + 0.1 + 0.08 * k, p: lerp(s.p, 2.2, k) };
  };
  // its hem comes lower at the front and the back than over the arms, so it drapes and is not a shelf
  const hem = (phi: number) => to + 0.32 * Math.cos(phi) ** 2;
  const rows = (from: (phi: number) => number, off: number) =>
    spread(0, 1, 12).map((t) =>
      spread(-Math.PI, Math.PI, 72)
        .slice(0, 72)
        .map((phi) => onSection(eased(at(lerp(from(phi), hem(phi), t)), off), phi))
    );
  sheet(m, rows(() => sy - 0.42, 0), paint, true);
  sheet(m, rows((phi) => hem(phi) - 0.11, 0.012), edge, true);
};

/**
 * A ball gown: a fitted strapless bodice with a sweetheart top edged in gold, a gold belt, a skirt to the floor wide
 * at the hem and long behind, banded in gold above the hem; bare shoulders and upper arms, opera gloves from above
 * the elbow in the gown's shade. The same in every pose: nothing of it is drawn.
 */
export const gown = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  // a ball gown: the skirt stands out from the hips over its petticoats and falls wide to the floor in soft rolls
  const cut: SkirtCut = { top: wy - 0.05, hem: b.floorY - 0.05, hemRx: b.hipW * 2.7, hemZf: 2.6, hemZb: 3.1, pleats: 12, depth: 0.32, soft: true, ease: 0.22 };
  const trim = clothPaint(look.trim, ID.trim);
  const skirt = buildSkirt(st, b, cut, clothPaint(look.cloth, ID.skirt), [{ y0: cut.hem - 0.5, y1: cut.hem - 0.35, paint: trim }]);
  const below = skirtSection(st, b, cut);
  const at = hangingFrom(st, b, 0.035, 0.9);
  // the sweetheart: two rounded lobes over the bust peaking at x 0.5, a V between them, falling under the arms
  const s0 = at(sy + 0.7);
  const peak = phiAt(s0, 0.5);
  const top = (phi: number) => {
    const a = Math.abs(phi);
    if (a <= peak) {
      return sy + 0.85 - 0.3 * Math.sin((Math.PI / 2) * (a / peak));
    }
    if (a <= Math.PI / 2) {
      return sy + 0.55 + 0.25 * smoothstep(peak, Math.PI / 2, a);
    }
    return sy + 0.8 + 0.1 * smoothstep(Math.PI / 2, Math.PI, a);
  };
  skinOver(m, look, st, sy - 0.5, sy + 1.0);
  sheet(m, shapedRows(at, top, wy + 0.05, 10), clothPaint(look.cloth, ID.bodice), true);
  // gold piping along the top edge and down the centre
  sheet(
    m,
    spread(0, 1, 2).map((t) =>
      spread(-Math.PI, Math.PI, 64)
        .slice(0, 64)
        .map((phi) => onSection(eased(at(top(phi) + t * 0.09), 0.012), phi))
    ),
    trim,
    true
  );
  strip(m, (y) => eased(at(y), 0.01), top(0) + 0.05, wy - 0.1, () => -0.025, () => 0.025, trim, [1], 0, 0.1);
  // the belt over the join of bodice and skirt
  bandRound(m, (y) => (y < cut.top ? eased(at(y), 0.03) : below(y)), wy - 0.12, wy + 0.1, 0.025, trim);
  const skin = (id: number): Paint => ({ fill: look.skin, shade: look.skinShade, ink: look.skinLine, id });
  const glove = clothPaint(look.clothShade, ID.cuffL);
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt,
    neck: neckOf(look),
    arm: {
      sleeve: [skin(ID.sleeveL), skin(ID.sleeveR)],
      ease: 1,
      cuff: null,
      shirtCuff: null,
      crease: look.skinShade,
      bare: true,
      glove: { from: 0.45, pair: [glove, { ...glove, id: ID.cuffR }] },
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: null,
      sockTop: 0,
      trousers: null,
      shoe: [clothPaint(look.clothShade, ID.shoeL), clothPaint(look.clothShade, ID.shoeR)],
      hem: { y: cut.hem, shadow: look.skinShade },
    },
  };
};

/**
 * A frock coat buttoned to a stand collar: four frog closures across the chest in the trim, a belt, skirts to the
 * knee, cuffs in the trim, dark breeches and riding boots; dark gloves (drawn hands). A pale coat (`vestment`, the
 * priest's) is a robe to the floor instead: a capelet over the shoulders, a stole down the front, bell sleeves.
 */
export const coat = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const vestment = lum(look.cloth) > 0.6;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const trim = clothPaint(look.trim, ID.trim);
  const cut: SkirtCut = vestment
    ? { top: wy - 0.05, hem: b.floorY - 0.2, hemRx: b.hipW * 1.6, hemZf: 1.7, hemZb: 1.9, pleats: 9, depth: 0.18, soft: true }
    : { top: wy, hem: hy + 4.6, hemRx: b.hipW * 1.45, hemZf: 1.3, hemZb: 1.5, pleats: 6, depth: 0.12, soft: true, ease: 0.06 };
  const skirt = buildSkirt(st, b, cut, clothPaint(look.cloth, ID.skirt), vestment ? [{ y0: cut.hem - 0.4, y1: cut.hem - 0.22, paint: trim }] : []);
  const below = skirtSection(st, b, cut);
  const at = hangingFrom(st, b, 0.1, 0.45, (y) => eased(below(y), 0.02));
  halves(m, at, sy - 0.45, wy + 0.15, () => 0.001, clothPaint(look.cloth, ID.top));
  standCollar(m, st, sy - 0.82, sy - 0.36, 0.13, 0.22, clothPaint(look.cloth, ID.collar), trim);
  const breeches = mixColor(look.cloth, "#000010", 0.25);
  if (vestment) {
    // the stole: two gold bands from the neck to the belt, a lozenge on each; a short cape over the shoulders
    for (const side of [-1, 1]) {
      strip(m, (y) => eased(at(y), 0.025), sy - 0.3, wy + 0.1, () => side * 0.32 - 0.15, () => side * 0.32 + 0.15, trim, [1], 0, 0.1);
      for (let i = 0; i < 2; i += 1) {
        const y = sy + 1.5 + i * 1.1;
        badge(m, at, 0.045, y - 0.16, y + 0.16, (yy) => {
          const w = 0.09 * (1 - Math.abs(yy - y) / 0.16);
          return [side * 0.32 - w, side * 0.32 + w];
        }, clothPaint("#fff6d8", ID.crest));
      }
    }
    shoulderCape(m, st, b, sy + 1.0, clothPaint(look.cloth, ID.cape), trim);
    stud(m, (y) => sectionAt(st, y), 0.3, 0, sy - 0.25, 0.14, clothPaint(look.accent, ID.clasp));
  } else {
    // the closure down the front in the trim, and the frogs across it: a bar between two knots
    strip(m, (y) => eased(at(y), 0.012), sy - 0.38, wy - 0.1, () => -0.03, () => 0.03, trim, [1], 0, 0.1);
    for (let i = 0; i < 4; i += 1) {
      const y = wy - 2.2 + i * 0.55;
      const s = eased(at(y), 0.035);
      const bar = spread(-0.27, 0.27, 6).map((x) => onSection(s, phiAt(s, x)));
      tubeAlong(m, bar, bar.map(() => 0.035), trim, { sides: 6, capStart: 0.03, capEnd: 0.03 });
      for (const x of [-0.3, 0.3]) {
        stud(m, at, 0.03, x, y, 0.07, trim);
      }
    }
    // the belt and its buckle
    const beltAt = (y: number) => eased(at(y), 0.03);
    bandRound(m, beltAt, wy - 0.15, wy + 0.15, 0, clothPaint(mixColor(look.cloth, "#000000", 0.45), ID.belt));
    buckle(m, beltAt, wy, 0.26, trim);
    // the breeches' seat under the skirts
    trouserSeat(m, st, b, wy - 0.1, breeches);
  }
  const sleeve = clothPaint(look.cloth, ID.sleeveL);
  const boots = mixColor(look.cloth, "#000010", 0.55);
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: vestment ? 1.3 : 1.22,
      cuff: vestment ? null : [clothPaint(look.trim, ID.cuffL), clothPaint(look.trim, ID.cuffR)],
      shirtCuff: null,
      crease: creaseOf(look.cloth),
      ...(vestment ? { bell: 1.9 } : {}),
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: vestment ? null : [clothPaint(boots, ID.sockL), clothPaint(boots, ID.sockR)],
      sockTop: vestment ? 0 : 0.8,
      trousers: vestment ? null : [clothPaint(breeches, ID.trouserL), clothPaint(breeches, ID.trouserR)],
      shoe: [clothPaint(vestment ? "#e8e0cc" : boots, ID.shoeL), clothPaint(vestment ? "#e8e0cc" : boots, ID.shoeR)],
      hem: { y: cut.hem, shadow: vestment ? look.skinShade : shadeOf(breeches) },
    },
  };
};

/**
 * A dress uniform: a tunic to the hip buttoned in two rows of the trim, a stand collar edged in it, epaulettes, a
 * blue sash from the near shoulder to the far hip, a belt with a buckle; trousers of the cloth, knee boots, white
 * gloves (drawn hands).
 */
export const uniform = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const trim = clothPaint(look.trim, ID.trim);
  const at = hangingFrom(st, b, 0.11, 0.5);
  const hem = hy + 0.65;
  halves(m, at, sy - 0.45, hem, () => 0.001, clothPaint(look.cloth, ID.top));
  standCollar(m, st, sy - 0.82, sy - 0.36, 0.14, 0.2, clothPaint(look.cloth, ID.collar), trim);
  // the sash: a band lying across the chest from the near (left) shoulder to the far hip
  const sash = clothPaint("#2f5fd0", ID.sash);
  const sashRows = heights(sy - 0.25, wy + 0.45, 0.08).map((y) => {
    const s = eased(at(y), 0.03);
    const t = (y - (sy - 0.25)) / (wy + 0.45 - (sy - 0.25));
    const c = lerp(-b.shoulderW * 0.7, b.waistW * 0.85, t);
    return spread(c - 0.36, c + 0.36, 6).map((x) => onSection(s, phiAt(s, Math.max(-s.rx * 0.999, Math.min(s.rx * 0.999, x)))));
  });
  sheet(m, sashRows, sash, false);
  // two rows of buttons
  for (let i = 0; i < 4; i += 1) {
    for (const x of [-0.34, 0.34]) {
      stud(m, at, 0.03, x, sy + 0.75 + i * 0.62, 0.075, trim);
    }
  }
  // the belt and buckle, and the tunic's skirt
  const beltAt = (y: number) => eased(at(y), 0.035);
  bandRound(m, beltAt, wy - 0.15, wy + 0.15, 0, trim);
  buckle(m, beltAt, wy, 0.28, clothPaint("#e8c860", ID.buckle));
  // epaulettes: a flat board on each shoulder, its fringe hanging at the end
  for (const side of [-1, 1]) {
    const s = eased(sectionAt(st, sy - 0.05), 0.14);
    const c = onSection(s, side * Math.PI * 0.5);
    const top: V3 = [c[0] * 0.82, c[1] + 0.08, c[2]];
    ellipsoid(m, top, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.42, 0.07, 0.3], trim, 8);
    for (let k = 0; k < 5; k += 1) {
      const z = -0.2 + k * 0.1;
      const p0: V3 = [top[0] + side * 0.34, top[1] - 0.02, top[2] + z];
      tubeAlong(m, [p0, [p0[0] + side * 0.06, p0[1] - 0.22, p0[2]]], [0.03, 0.028], trim, { sides: 5, capEnd: 0.02 });
    }
  }
  trouserSeat(m, st, b, wy - 0.1, look.cloth);
  const sleeve = clothPaint(look.cloth, ID.sleeveL);
  const boots = "#23232f";
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt: null,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: 1.2,
      cuff: [clothPaint(look.trim, ID.cuffL), clothPaint(look.trim, ID.cuffR)],
      shirtCuff: null,
      crease: creaseOf(look.cloth),
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: [clothPaint(boots, ID.sockL), clothPaint(boots, ID.sockR)],
      sockTop: 0.75,
      trousers: [clothPaint(look.cloth, ID.trouserL), clothPaint(look.cloth, ID.trouserR)],
      shoe: [clothPaint(boots, ID.shoeL), clothPaint(boots, ID.shoeR)],
      hem: { y: hem, shadow: shadeOf(look.cloth) },
    },
  };
};

/**
 * A long dress: a fitted bodice with a gold-edged panel down the front and three gold lozenges on it, a high
 * collar with a brooch at the throat, a capelet over the shoulders, a belt, a skirt to the floor banded above the
 * hem, bell sleeves cuffed in the trim.
 */
export const dress = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const trim = clothPaint(look.trim, ID.trim);
  const cut: SkirtCut = { top: wy - 0.05, hem: b.floorY - 0.25, hemRx: b.hipW * 1.8, hemZf: 1.7, hemZb: 2.0, pleats: 9, depth: 0.2, soft: true };
  const skirt = buildSkirt(st, b, cut, clothPaint(look.cloth, ID.skirt), [{ y0: cut.hem - 0.38, y1: cut.hem - 0.22, paint: trim }]);
  const below = skirtSection(st, b, cut);
  const at = hangingFrom(st, b, 0.06, 0.85);
  halves(m, at, sy - 0.45, wy + 0.1, () => 0.001, clothPaint(look.cloth, ID.top));
  standCollar(m, st, sy - 0.85, sy - 0.38, 0.12, 0.16, clothPaint(look.cloth, ID.collar), trim);
  // the panel down the front, edged in gold, and its lozenges
  for (const side of [-1, 1]) {
    strip(m, (y) => eased(at(y), 0.012), sy - 0.2, wy - 0.1, (y) => side * lerp(0.3, 0.22, smoothstep(sy + 1.6, wy, y)) - 0.025, (y) => side * lerp(0.3, 0.22, smoothstep(sy + 1.6, wy, y)) + 0.025, trim, [1], 0, 0.1);
  }
  for (let i = 0; i < 3; i += 1) {
    const y = sy + 2.0 + i * 0.5;
    badge(m, at, 0.03, y - 0.11, y + 0.11, (yy) => {
      const w = 0.1 * (1 - Math.abs(yy - y) / 0.11);
      return [-w, w];
    }, trim);
  }
  bandRound(m, (y) => (y < cut.top ? eased(at(y), 0.03) : below(y)), wy - 0.13, wy + 0.13, 0.025, trim);
  // the capelet over the shoulders, its hem in the trim
  shoulderCape(m, st, b, sy + 1.05, clothPaint(look.cloth, ID.cape), trim);
  // the brooch at the throat
  stud(m, (y) => sectionAt(st, y), 0.24, 0, sy - 0.2, 0.15, clothPaint(look.trim, ID.clasp));
  stud(m, (y) => sectionAt(st, y), 0.3, 0, sy - 0.2, 0.1, clothPaint(look.eye, ID.button));
  const sleeve = clothPaint(look.cloth, ID.sleeveL);
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt,
    neck: neckOf(look),
    arm: {
      sleeve: [sleeve, { ...sleeve, id: ID.sleeveR }],
      ease: 1.15,
      cuff: null,
      shirtCuff: null,
      crease: creaseOf(look.cloth),
      bell: 1.8,
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: null,
      sockTop: 0,
      trousers: null,
      shoe: [clothPaint(look.clothShade, ID.shoeL), clothPaint(look.clothShade, ID.shoeR)],
      hem: { y: cut.hem, shadow: look.skinShade },
    },
  };
};

/** Hospital scrubs: a loose V-necked top over trousers of the same colour, short sleeves, a pocket with a pen, a name badge; white shoes. */
export const scrubs = (look: Look, b: Build, st: Section[]): Garments => {
  const male = look.male;
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const hem = hy + 0.45;
  const at = hangingFrom(st, b, 0.1, 0.3);
  const yV = sy + 0.65;
  const open = (y: number) => (y < yV ? lerp(0.46, 0.0, smoothstep(sy - 0.35, yV, y)) : 0.001);
  skinOver(m, look, st, sy - 0.5, yV + 0.1);
  halves(m, at, sy - 0.38, hem, open, clothPaint(look.cloth, ID.top));
  // the V's binding
  const vband = clothPaint(look.clothShade, ID.collar);
  strip(m, (y) => eased(at(y), 0.012), sy - 0.38, yV, open, (y) => open(y) + 0.1, vband, [-1, 1], 0, 0.04);
  // the chest pocket on the near side with a pen in it, and the name badge on the far
  badge(m, at, 0.02, sy + 1.0, sy + 1.58, () => [-b.shoulderW * 0.64, -b.shoulderW * 0.2], clothPaint(look.cloth, ID.pocket));
  badge(m, at, 0.035, sy + 0.82, sy + 1.12, () => [-b.shoulderW * 0.5 - 0.03, -b.shoulderW * 0.5 + 0.03], clothPaint("#e0465a", ID.knot));
  badge(m, at, 0.025, sy + 1.0, sy + 1.36, () => [0.42, 0.9], clothPaint("#ffffff", ID.crest));
  badge(m, at, 0.035, sy + 1.1, sy + 1.17, () => [0.5, 0.82], clothPaint(look.accent, ID.knot));
  trouserSeat(m, st, b, wy - 0.1, look.cloth);
  const sleeve = clothPaint(look.cloth, ID.sleeveL);
  const skin = (id: number): Paint => ({ fill: look.skin, shade: look.skinShade, ink: look.skinLine, id });
  return {
    male,
    build: b,
    stations: st,
    torso: m,
    skirt: null,
    neck: neckOf(look),
    arm: {
      sleeve: [skin(ID.sleeveL), skin(ID.sleeveR)],
      ease: 1,
      cuff: null,
      shirtCuff: null,
      crease: creaseOf(look.cloth),
      bare: true,
      short: { to: 0.36, pair: [sleeve, { ...sleeve, id: ID.cuffR }] },
    },
    leg: {
      skin: [skinPaint(look, ID.legL), skinPaint(look, ID.legR)],
      sock: null,
      sockTop: 0,
      trousers: [clothPaint(look.cloth, ID.trouserL), clothPaint(look.cloth, ID.trouserR)],
      shoe: [clothPaint("#f4f4fa", ID.shoeL), clothPaint("#f4f4fa", ID.shoeR)],
      hem: { y: hem, shadow: shadeOf(look.cloth) },
    },
  };
};

/** The outfits that have garments of their own; a printed page models all of them, so a book never mixes drawn and modelled bodies. */
export const GARMENTED: Look["outfit"][] = ["school", "blouse", "plain", "suit", "work", "mart", "cardigan", "robe", "gown", "coat", "uniform", "dress", "scrubs"];

/**
 * The outfits the video draws modelled: every one with garments of its own,
 * as the page does, so a kit (`kit:` in looks.ts: plate, cape, the king's
 * robe and ermine, the adventurer's belt) and the loosened tie are on screen
 * as on the page. Any other is still drawn flat, unless it is posed (sat,
 * bowed, running): then it is modelled in everyday clothes.
 */
export const MODELLED = new Set<Look["outfit"]>(GARMENTED);

const dressed = (look: Look, b: Build, st: Section[]): Garments => {
  switch (look.outfit) {
    case "school":
      return school(look, b, st);
    case "suit":
      return school(look, b, st, true);
    case "blouse":
      return blouse(look, b, st);
    case "work":
      return workJacket(look, b, st);
    case "mart":
      return martVest(look, b, st);
    case "cardigan":
      return cardigan(look, b, st);
    case "robe":
      return robe(look, b, st);
    case "gown":
      return gown(look, b, st);
    case "coat":
      return coat(look, b, st);
    case "uniform":
      return uniform(look, b, st);
    case "dress":
      return dress(look, b, st);
    case "scrubs":
      return scrubs(look, b, st);
    default:
      return plain(look, b, st);
  }
};

export const garmentsFor = (look: Look, b: Build): Garments => {
  const st = bodySections(b, look.male);
  const g = dressed(look, b, st);
  // a coat goes over anything but a robe, which reaches the floor already
  return look.extras.includes("coat") && look.outfit !== "robe" ? coatOver(g, look, b, st) : g;
};
