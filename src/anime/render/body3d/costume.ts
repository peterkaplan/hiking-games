import type { Build } from "../../engine/rig";
import { mixColor, shadeOf } from "../cel";
import type { Look } from "../looks";
import { printing, styleNow } from "../style";
import { MATERIALS } from "./material";
import { cross, dot, len, lerp, smoothstep, sub, type V3 } from "./math";
import { ellipsoid, framesAlong, MARK, markPaint, type Mesh, newMesh, PAINT, type Paint, sheet, tubeAlong } from "./mesh";
import {
  around,
  badge,
  blouse,
  buildSkirt,
  clothPaint,
  coat,
  type Garments,
  garmentsFor as baseGarments,
  halves,
  hangingFrom,
  ID,
  outward,
  type Pair,
  plain,
  robe,
  robeCut,
  type Skirt,
  type SkirtCut,
  skirtSection,
  stud,
} from "./outfit";
import { bodySections, eased, onSection, phiAt, type Section, sectionAt, spread } from "./shape";

/**
 * The fantasy cast's costumes, modelled as the sword is: hard separate pieces
 * with real edges, each its own piece number so the print inks where one
 * meets the next, and each made of something (material.ts) so the print can
 * ink metal as metal and fur as fur. A look takes one with a `kit:` extra.
 *
 *   kit:hero       Takeru: bright plate, swept pauldrons, short tassets, a long cape
 *   kit:knight     Lenore: heavier, plainer plate, broad round pauldrons, a gorget, long tassets, a short cape
 *   kit:king       a robe, a long cape, an ermine collar and an ermine band down the robe and round its hem
 *   kit:adventurer a tunic to mid-thigh, a belt with a buckle and pouches, a hammer at the hip, trousers, boots, a cloak
 *   kit:ranger     Elowen: a leather vest over a tunic, bracers, a short skirt over leggings, boots, a capelet
 *   kit:thief      Mimi: a cropped jacket over a band top, a short skirt, a sash, boots
 *   kit:guild      Sarah: a blouse, a bodice, a long gored skirt with a hem band
 *   kit:demon      Lilith: an oversized cape with a high collar over her robe
 *   kit:noble      the noble: his frock coat, a cape to the calf, a fox-fur collar
 *
 * With the `nocape` extra a kit is worn without its cape (indoors, or to see the body's own line on a model sheet).
 */

for (const id of [
  ID.breastplate,
  ID.breastplate2,
  ID.backplate,
  ID.fauld,
  ID.fauld2,
  ID.tasset,
  ID.tasset2,
  ID.pauldronL,
  ID.pauldronR,
  ID.pauldron2L,
  ID.pauldron2R,
  ID.gauntletL,
  ID.gauntletR,
  ID.greaveL,
  ID.greaveR,
  ID.kneeL,
  ID.kneeR,
  ID.gorget,
  ID.clasp,
  ID.buckle,
  ID.hammerHead,
]) {
  MATERIALS.set(id, "metal");
}
for (const id of [ID.belt, ID.pouch, ID.bootL, ID.bootR, ID.vest, ID.bracerL, ID.bracerR, ID.hammerHaft]) {
  MATERIALS.set(id, "leather");
}
MATERIALS.set(ID.ermine, "fur");
MATERIALS.set(ID.mantle, "fur");

const pairOf = (fill: string, l: number, r: number): Pair => [clothPaint(fill, l), clothPaint(fill, r)];

/** A shell over the torso between two angles round it, pushed out by `bump` (per angle and height). */
const shell = (
  m: Mesh,
  at: (y: number) => Section,
  ys: number[],
  phis: number[],
  paint: Paint,
  bump: (phi: number, y: number) => number = () => 0
) => {
  const rows = ys.map((y) => {
    const s = at(y);
    return phis.map((phi) => outward(onSection(s, phi), s.cz, bump(phi, y)));
  });
  sheet(m, rows, paint, false);
};

/** Angles from a to b with 0 always among them, so a ridge down the middle is a real edge. */
const anglesThrough0 = (a: number, b: number, n: number) => {
  const left = spread(a, 0, Math.round(n / 2));
  const right = spread(0, b, Math.round(n / 2)).slice(1);
  return [...left, ...right];
};

type CapeCut = {
  /** where it hangs to (rig y) */
  hem: number;
  /** how far it stands out from the body */
  ease: number;
  /** how much wider it is at the hem than at the shoulder */
  flare: number;
  folds: number;
  /** how deep its folds are at the hem */
  depth: number;
  /** how far round to the front it comes at the shoulder, and lower down (angle from the front, radians) */
  wrapTop: number;
  wrapLow: number;
  fill: string;
  lining: string;
  /** the lining's own shade, where the house shade of its colour would go dull (a gold lining goes tan) */
  liningShade?: string;
  /** a collar standing up behind the head */
  collar: number;
};

/**
 * A cape from the shoulders: it lies over the shoulders, then hangs from the
 * shoulder blades, wider at the hem, in folds modelled as ridges and valleys
 * (round on the ridge, sharp in the valley, the way heavy cloth falls), lined
 * in another colour that shows where it turns at the edge.
 */
// set by garmentsFor while a look with the `nocape` extra is cut
let capeOff = false;

const cape = (m: Mesh, st: Section[], b: Build, c: CapeCut) => {
  if (capeOff) {
    return;
  }
  const sy = b.shoulderY;
  const top = sy - 0.42;
  const blade = sy + 0.6;
  const body = (y: number) => sectionAt(st, y);
  const sec = (y: number): Section => {
    if (y <= blade) {
      return eased(body(y), c.ease + 0.04 * smoothstep(top, blade, y));
    }
    const s = eased(body(blade), c.ease + 0.04);
    const t = (y - blade) / Math.max(0.1, c.hem - blade);
    return { ...s, y, rx: s.rx + c.flare * t, zb: s.zb + c.flare * 0.9 * t + 0.1 * t, zf: s.zf * (1 - 0.5 * t), cz: s.cz - 0.2 * t, bust: 0 };
  };
  const n = 56;
  const rows: V3[][] = [];
  const lining: V3[][] = [];
  const ys = spread(top, c.hem, Math.max(8, Math.round((c.hem - top) / 0.16)));
  for (const y of ys) {
    const t = smoothstep(top, c.hem, y);
    const wrap = lerp(c.wrapTop, c.wrapLow, smoothstep(top, blade + 0.6, y));
    const amp = c.depth * smoothstep(blade - 0.3, c.hem, y) ** 0.8;
    const s = sec(y);
    const phis = spread(wrap, Math.PI * 2 - wrap, n);
    const row: V3[] = [];
    const inner: V3[] = [];
    for (const phi of phis) {
      // a fold: 1 on a ridge, falling sharply to -1 in the valley between two
      const w = 0.5 + 0.5 * Math.cos((phi - Math.PI) * c.folds);
      const fold = amp * (2 * w ** 0.6 - 1) * smoothstep(0, 0.5, t + 0.1);
      const q = outward(onSection(s, phi), s.cz, fold);
      // a ridge hangs a little lower than the valleys either side of it, so the hem waves as it does in a drawing
      const p: V3 = [q[0], q[1] - fold * 0.35 * smoothstep(c.hem - 1.2, c.hem, y), q[2]];
      row.push(p);
      inner.push(outward(p, s.cz, -0.035));
    }
    rows.push(row);
    lining.push(inner);
  }
  sheet(m, rows, clothPaint(c.fill, ID.cape), false);
  const liningPaint = c.liningShade ? { ...clothPaint(c.lining, ID.capeLining), shade: c.liningShade } : clothPaint(c.lining, ID.capeLining);
  sheet(m, lining, liningPaint, false, true);
  if (c.collar > 0) {
    // a collar standing up from the cape behind the head, flaring as it rises
    const collar = spread(0, 1, 6).map((h) => {
      const s = eased(body(top), c.ease + 0.05 + h * 0.5);
      return spread(1.35, Math.PI * 2 - 1.35, 30).map((phi) => {
        const p = onSection(s, phi);
        return [p[0], p[1] + h * c.collar, p[2] - 0.1 * h] as V3;
      });
    });
    sheet(m, collar, clothPaint(c.fill, ID.capeCollar), false);
    sheet(
      m,
      collar.map((row) => row.map((p) => [p[0] * 0.97, p[1], p[2] + 0.03] as V3)),
      liningPaint,
      false,
      true
    );
  }
  return sec;
};

/** Two clasps where the cape is fastened at the front of the shoulders, and the cord between them. */
const clasps = (m: Mesh, st: Section[], b: Build, ease: number, color: string, wrap: number) => {
  if (capeOff) {
    return;
  }
  const y = b.shoulderY - 0.25;
  const s = eased(sectionAt(st, y), ease + 0.06);
  for (const side of [-1, 1]) {
    ellipsoid(m, onSection(s, side * wrap), [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.13, 0.13, 0.07], clothPaint(color, ID.clasp), 6);
  }
};

/** A band round a surface at a height: a belt, a sash, a waist plate. */
const band = (m: Mesh, at: (y: number) => Section, y0: number, y1: number, off: number, paint: Paint, n = 44) =>
  sheet(m, around((y) => eased(at(y), off), y0, y1, 0.04, n), paint, true);

/** A belt with a buckle at the front and pouches at the hips. */
const belt = (m: Mesh, at: (y: number) => Section, y: number, h: number, leather: string, metal: string, pouches: number[]) => {
  band(m, at, y, y + h, 0.035, clothPaint(leather, ID.belt));
  const s = eased(at(y + h / 2), 0.06);
  const f = onSection(s, 0);
  // the buckle: a frame, its tongue across it
  const w = h * 0.75;
  const frame: V3[] = [
    [f[0] - w, f[1] + w * 0.9, f[2] + 0.02],
    [f[0] + w, f[1] + w * 0.9, f[2] + 0.02],
    [f[0] + w, f[1] - w * 0.9, f[2] + 0.02],
    [f[0] - w, f[1] - w * 0.9, f[2] + 0.02],
  ];
  tubeAlong(m, [...frame, frame[0] as V3, frame[1] as V3], [0.035, 0.035, 0.035, 0.035, 0.035, 0.035], clothPaint(metal, ID.buckle), { sides: 6 });
  tubeAlong(m, [[f[0] - w * 0.1, f[1], f[2] + 0.04], [f[0] + w * 0.9, f[1], f[2] + 0.04]], [0.025, 0.025], clothPaint(metal, ID.buckle), { sides: 6 });
  for (const phi of pouches) {
    const ps = eased(at(y + h), 0.16);
    const p = onSection(ps, phi);
    const out: V3 = [Math.sin(phi), 0, Math.cos(phi)];
    const across: V3 = [Math.cos(phi), 0, -Math.sin(phi)];
    // the pouch, a squared bag, and its flap a hair proud of it
    ellipsoid(m, [p[0], p[1] - 0.18, p[2]], [across, [0, 1, 0], out], [0.24, 0.26, 0.13], clothPaint(mixColor(leather, "#ffffff", 0.12), ID.pouch), 7);
    ellipsoid(m, [p[0] + out[0] * 0.05, p[1] - 0.04, p[2] + out[2] * 0.05], [across, [0, 1, 0], out], [0.25, 0.12, 0.11], clothPaint(leather, ID.belt), 6);
  }
};

/** A plate skirt: lames round the hips (the fauld), then tassets hanging over the thighs, each lame its own edge. */
const plateSkirt = (st: Section[], b: Build, o: { top: number; lames: number; lameH: number; tassets: number; tassetW: number; metal: string; dark: string }): Skirt => {
  const m = newMesh();
  const body = (y: number) => sectionAt(st, y);
  let y = o.top;
  for (let k = 0; k < o.lames; k += 1) {
    const ease = 0.2 + k * 0.035;
    const ys = spread(y, y + o.lameH, 3);
    const rows = ys.map((yy, j) => {
      const s = eased(body(yy), ease + j * 0.012);
      return spread(-Math.PI, Math.PI, 48)
        .slice(0, 48)
        .map((phi) => onSection(s, phi));
    });
    sheet(m, rows, clothPaint(k % 2 === 0 ? o.metal : mixColor(o.metal, o.dark, 0.18), k % 2 === 0 ? ID.fauld : ID.fauld2), true);
    y += o.lameH * 0.82;
  }
  // tassets: plates hanging over the front of each thigh, in overlapping lames
  const tTop = y - 0.05;
  const lameH = 0.42;
  for (const side of [-1, 1]) {
    let ty = tTop;
    for (let k = 0; k < o.tassets; k += 1) {
      const ease = 0.24 + o.lames * 0.035 + k * 0.03;
      const c = side * 0.62;
      const rows = spread(ty, ty + lameH, 3).map((yy, j) => {
        const s = eased(body(yy), ease + j * 0.015);
        const phis = spread(c - o.tassetW, c + o.tassetW, 10);
        return phis.map((phi) => onSection(s, phi));
      });
      sheet(m, rows, clothPaint(k % 2 === 0 ? o.metal : mixColor(o.metal, o.dark, 0.18), k % 2 === 0 ? ID.tasset : ID.tasset2), false);
      ty += lameH * 0.8;
    }
  }
  const swing = new Float32Array(m.pos.length / 3);
  for (let v = 0; v < swing.length; v += 1) {
    swing[v] = 0.35 * smoothstep(o.top, o.top + 3, -(m.pos[v * 3 + 1] ?? 0));
  }
  return { mesh: m, swing };
};

type Plate = {
  metal: string;
  dark: string;
  trim: string | null;
  /** squareness of the cuirass: higher is boxier */
  box: number;
  ridge: number;
  bulk: number;
  pauldron: number;
  lames: number;
  fin: boolean;
  tassets: number;
  greave: number;
  gorget: boolean;
  /** how far round from the front the plate reaches at the top, between the arms */
  armhole: number;
  cape: CapeCut | null;
  /** how thick the breastplate's rolled edges are, in head radii (0.05 unless given) */
  rim?: number;
};

/** A suit of plate over a padded doublet and hose. */
const plate = (look: Look, b: Build, st: Section[], p: Plate): Garments => {
  const base = plain({ ...look, extras: [...look.extras, "trousers"] }, b, st);
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const body = (y: number) => sectionAt(st, y);
  // the doublet under the plate, its collar showing at the neck
  sheet(m, around((y) => eased(body(y), 0.06), sy - 0.42, b.hipY + 0.4, 0.1), clothPaint(look.clothShade, ID.top), true);
  const chestY = sy + 1.3;
  const cuirass = (y: number): Section => {
    const s = eased(body(Math.min(y, chestY + 0.2)), p.bulk);
    // the plate does not follow the waist in: it tapers a little from the chest and flares at its bottom edge
    const k = smoothstep(chestY, wy + 0.1, y);
    const w = eased(body(y), p.bulk);
    return {
      ...s,
      y,
      rx: lerp(s.rx, Math.max(w.rx, s.rx * 0.86), k),
      zf: lerp(s.zf, Math.max(w.zf, s.zf * 0.86), k) + 0.05 * smoothstep(wy - 0.3, wy + 0.1, y),
      zb: lerp(s.zb, w.zb, k),
      p: p.box,
      bust: 0,
    };
  };
  const ys = spread(sy - 0.25, wy + 0.1, 22);
  const ridge = (phi: number, y: number) => p.ridge * Math.max(0, 1 - Math.abs(phi) / 0.55) * smoothstep(sy - 0.3, sy + 0.4, y);
  // the armholes: the plate is cut in round each arm at the top, so the shoulder and the pauldron stand over it
  const arm = (y: number) => lerp(p.armhole, 1.75, smoothstep(sy - 0.25, sy + 1.0, y) ** 0.7);
  // two halves meeting on the ridge, so the ridge is an inked edge down the middle
  const halfRows = (side: number) =>
    ys.map((y) => {
      const s = cuirass(y);
      const phis = side > 0 ? spread(0, arm(y), 18) : spread(-arm(y), 0, 18);
      return phis.map((phi) => outward(onSection(s, phi), s.cz, ridge(phi, y)));
    });
  sheet(m, halfRows(1), clothPaint(p.metal, ID.breastplate), false);
  sheet(m, halfRows(-1), clothPaint(p.metal, ID.breastplate2), false);
  const backRows = ys.map((y) => {
    const s = eased(cuirass(y), -0.015);
    const a = Math.min(arm(y) + 0.6, 1.72);
    return spread(a, Math.PI * 2 - a, 20).map((phi) => onSection(s, phi));
  });
  sheet(m, backRows, clothPaint(mixColor(p.metal, p.dark, 0.25), ID.backplate), false);
  // the breastplate's rolled edges: at the neck and round each arm, in the trim
  const rim = p.trim ?? mixColor(p.metal, p.dark, 0.3);
  const neckRow = spread(-arm(sy - 0.25), arm(sy - 0.25), 16).map((phi) => outward(onSection(cuirass(sy - 0.25), phi), 0, ridge(phi, sy - 0.25) + 0.02));
  const rimW = p.rim ?? 0.05;
  tubeAlong(m, neckRow, neckRow.map(() => rimW), clothPaint(rim, ID.trim), { sides: 6 });
  for (const side of [-1, 1]) {
    const edge = spread(sy - 0.25, sy + 1.0, 10).map((y) => outward(onSection(cuirass(y), side * arm(y)), 0, 0.02));
    tubeAlong(m, edge, edge.map(() => rimW), clothPaint(rim, ID.trim), { sides: 6 });
  }
  const waistRow = anglesThrough0(-1.75, 1.75, 30).map((phi) => outward(onSection(cuirass(wy + 0.1), phi), 0, ridge(phi, wy + 0.1) + 0.02));
  tubeAlong(m, waistRow, waistRow.map(() => rimW), clothPaint(rim, ID.trim), { sides: 6 });
  if (p.gorget) {
    // a gorget: three bands round the neck, each standing out over the next
    for (let k = 0; k < 3; k += 1) {
      const y0 = sy - 0.78 + k * 0.17;
      sheet(m, around((y) => eased(body(y), 0.12 + k * 0.05 + 0.04 * smoothstep(y0, y0 + 0.2, y)), y0, y0 + 0.2, 0.05, 36), clothPaint(k % 2 ? mixColor(p.metal, p.dark, 0.2) : p.metal, ID.gorget), true);
    }
  }
  const skirt = plateSkirt(st, b, { top: wy - 0.05, lames: 3, lameH: 0.34, tassets: p.tassets, tassetW: 0.55, metal: p.metal, dark: p.dark });
  if (p.cape) {
    cape(m, st, b, p.cape);
    clasps(m, st, b, p.bulk + 0.12, p.trim ?? p.metal, 1.05);
  }
  return {
    ...base,
    torso: m,
    skirt,
    arm: {
      ...base.arm,
      sleeve: pairOf(look.clothShade, ID.sleeveL, ID.sleeveR),
      pauldron: {
        pair: pairOf(p.metal, ID.pauldronL, ID.pauldronR),
        lame: pairOf(mixColor(p.metal, p.dark, 0.2), ID.pauldron2L, ID.pauldron2R),
        size: p.pauldron,
        lames: p.lames,
        flare: p.fin ? 0.1 : 0.05,
        trim: p.trim ? pairOf(p.trim, ID.trim, ID.trim) : null,
        fin: p.fin,
      },
      bracer: { pair: pairOf(p.metal, ID.gauntletL, ID.gauntletR), length: 0.75, flare: 0.35 },
    },
    leg: {
      ...base.leg,
      trousers: pairOf(look.clothShade, ID.trouserL, ID.trouserR),
      shoe: pairOf(mixColor(p.metal, p.dark, 0.15), ID.greaveL, ID.greaveR),
      boot: { pair: pairOf(p.metal, ID.greaveL, ID.greaveR), top: p.greave, flare: 0.06, knee: pairOf(mixColor(p.metal, p.dark, 0.1), ID.kneeL, ID.kneeR) },
      hem: null,
    },
  };
};

// ---------------------------------------------------------------- the kits

// the plate is the look's own cloth (looks.ts `takeru`): a mid steel that prints in the figure's indigo, not the
// cream of skin; its rolled edges are thick and gold, so the plate's edge reads against the doublet
/**
 * The Hero's colours on video: bright steel plate, a royal-blue cape lined in gold. The print keeps the look's own
 * mid steel and its cape (looks.ts `takeru`), which print in the figures' indigo, not the cream of skin.
 */
const HERO_VIDEO = { metal: "#c9d1de", dark: "#5a6478", cape: "#2a4fb8" } as const;

const hero = (look: Look, b: Build, st: Section[]) =>
  plate(look, b, st, {
    metal: printing() ? look.cloth : HERO_VIDEO.metal,
    dark: printing() ? look.clothShade : HERO_VIDEO.dark,
    trim: "#e0b850",
    rim: 0.085,
    box: 2.3,
    ridge: 0.14,
    bulk: 0.16,
    pauldron: 2.3,
    lames: 2,
    fin: true,
    armhole: 1.1,
    tassets: 2,
    greave: 1.0,
    gorget: false,
    cape: { hem: b.floorY - 0.9, ease: 0.36, flare: 0.2 * b.shoulderW, folds: 7, depth: 0.34, wrapTop: 0.75, wrapLow: 1.8, fill: printing() ? look.trim : HERO_VIDEO.cape, lining: "#e0b850", liningShade: "#c48a24", collar: 0.35 },
  });

const knight = (look: Look, b: Build, st: Section[]) =>
  plate(look, b, st, {
    metal: "#c4cad6",
    dark: "#4a5266",
    trim: null,
    box: 3.0,
    ridge: 0.08,
    bulk: 0.24,
    pauldron: 2.0,
    lames: 2,
    fin: false,
    tassets: 4,
    greave: 1.0,
    gorget: true,
    armhole: 1.25,
    cape: { hem: b.hipY + 0.4, ease: 0.62, flare: 0.5, folds: 6, depth: 0.14, wrapTop: 1.5, wrapLow: 1.7, fill: look.trim, lining: "#d8dde8", collar: 0 },
  });

/** The ermine: white fur with the black tips of the tails set in it. */
const ermineSpots = (m: Mesh, pts: V3[], every: number) => {
  for (const [j, p] of pts.entries()) {
    if (j % every === 0) {
      ellipsoid(m, p, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.045, 0.09, 0.045], markPaint("#1a1a22"), 5);
    }
  }
};

/**
 * Fur's edge on a roll of fur along `path`: the radius scalloped into tufts round the roll, the tufts twisting
 * along it (r·(1 + 0.12·|sin(8φ + 5s)|), φ round the roll, s along it).
 */
const furred = (path: V3[]) => {
  const { tangents, normals } = framesAlong(path);
  const along: number[] = [0];
  for (let i = 1; i < path.length; i += 1) {
    along.push((along[i - 1] ?? 0) + len(sub(path[i] as V3, path[i - 1] as V3)));
  }
  return (i: number, d: V3) => {
    const n = normals[i] ?? [1, 0, 0];
    const bi = cross(n, tangents[i] ?? [0, 1, 0]);
    const phi = Math.atan2(dot(d, bi), dot(d, n));
    return 1 + 0.12 * Math.abs(Math.sin(8 * phi + 5 * (along[i] ?? 0)));
  };
};

const ERMINE = "#f6f3ea";
// a hair off the collar's tail colour, so the cel pass keeps these as modelled marks
const ERMINE_TAIL = "#1c1a24";

/**
 * The King's ermine mantle: one shell of white fur over the shoulders and the tops of the arms to below the chest,
 * open down the front, its hem scalloped in tufts, the black tail tips set in it in staggered rows.
 */
const mantle = (m: Mesh, st: Section[], b: Build) => {
  const sy = b.shoulderY;
  const y0 = sy - 0.5;
  const y1 = sy + 1.35;
  const at = (y: number): Section => {
    // over the cape's top (its ease 0.34 there), and out over the tops of the arms, so they come out from under it
    const s = eased(sectionAt(st, y), 0.42 + 0.2 * smoothstep(y0, y1, y));
    return { ...s, rx: s.rx + 0.32 * smoothstep(sy - 0.45, sy + 0.25, y) };
  };
  // cut short over the chest and long over the arms and the back, as a mozzetta is, so a hand raised in front of the
  // chest is seen in front of the robe and not lost under the fur
  const hemAt = (phi: number) => y1 - 0.8 * Math.max(0, Math.cos(phi));
  const n = Math.round((y1 - y0) / 0.1);
  // open down the front by a hand's breadth (an angle on a squared section is not a width: take it from the width)
  const gap = phiAt(at(sy + 0.3), 0.16);
  const phis = spread(gap, Math.PI * 2 - gap, 72);
  const rows = spread(0, 1, n).map((t, k) =>
    phis.map((phi) => {
      const y = lerp(y0, hemAt(phi), t);
      const p = onSection(at(y), phi);
      // the hem falls in tufts
      return k === n ? ([p[0], p[1] - 0.08 * Math.abs(Math.sin(9 * phi)), p[2]] as V3) : p;
    })
  );
  sheet(m, rows, clothPaint(ERMINE, ID.mantle), false);
  // the tail tips, every 0.35 rad round and 0.4 down, each row set half a step over: small, modelled marks (not the
  // collar's drawn tails)
  for (let r = 0; r < 4; r += 1) {
    const y = sy - 0.15 + r * 0.4;
    for (let phi = 0.4 + (r % 2) * 0.175; phi < Math.PI * 2 - 0.3; phi += 0.35) {
      if (y > hemAt(phi) - 0.12) {
        continue;
      }
      const p = onSection(eased(at(y), 0.025), phi);
      ellipsoid(m, p, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.045, 0.09, 0.045], clothPaint(ERMINE_TAIL, ID.button), 6);
    }
  }
};

const king = (look: Look, b: Build, st: Section[]): Garments => {
  const g = robe(look, b, st);
  const m = g.torso;
  cape(m, st, b, { hem: b.floorY - 0.4, ease: 0.3, flare: 0.6 * b.shoulderW + 0.2, folds: 8, depth: 0.36, wrapTop: 0.7, wrapLow: 1.6, fill: mixColor(look.cloth, "#000000", 0.15), lining: look.trim, collar: 0 });
  mantle(m, st, b);
  // an ermine band down the front of the robe and round its hem, on the skirt so it swings with it
  const skirt = g.skirt;
  if (skirt) {
    const cut: SkirtCut = robeCut(look, b);
    const sec = skirtSection(st, b, cut);
    const fur = clothPaint(ERMINE, ID.ermine);
    const sm = skirt.mesh;
    const hemRows = spread(cut.hem - 0.45, cut.hem + 0.02, 3).map((y) => {
      const ss = sec(y);
      return spread(-Math.PI, Math.PI, 72)
        .slice(0, 72)
        .map((phi) => outward(onSection(ss, phi), ss.cz, cut.depth * 0.9 + 0.07));
    });
    sheet(sm, hemRows, fur, true);
    const front = spread(cut.top + 0.4, cut.hem - 0.4, 16).map((y) => {
      const ss = sec(y);
      return spread(-0.22, 0.22, 4).map((phi) => outward(onSection(ss, phi), ss.cz, cut.depth * 0.9 + 0.08));
    });
    sheet(sm, front, fur, false);
    ermineSpots(
      sm,
      (hemRows[1] ?? []).map((p) => [p[0] * 1.02, p[1], p[2] * 1.02] as V3),
      4
    );
    const swing = new Float32Array(sm.pos.length / 3);
    for (let v = 0; v < swing.length; v += 1) {
      swing[v] = smoothstep(cut.top, cut.hem, -(sm.pos[v * 3 + 1] ?? 0));
    }
    return { ...g, torso: m, skirt: { mesh: sm, swing } };
  }
  return { ...g, torso: m };
};

const adventurer = (look: Look, b: Build, st: Section[]): Garments => {
  const base = plain({ ...look, extras: [...look.extras, "trousers"] }, b, st);
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const body = (y: number) => sectionAt(st, y);
  const cut: SkirtCut = { top: wy - 0.1, hem: hy + 1.7, hemRx: 1.95, hemZf: 1.4, hemZb: 1.5, pleats: 6, depth: 0.1, soft: true, ease: 0.1 };
  const skirt = buildSkirt(st, b, cut, clothPaint(look.cloth, ID.tunic));
  const below = skirtSection(st, b, cut);
  const at = hangingFrom(st, b, 0.09, 0.55, below);
  // the tunic: laced at the throat, to the belt here and on down in the skirt
  const open = (y: number) => (y < sy + 0.7 ? lerp(0.3, 0.001, smoothstep(sy - 0.4, sy + 0.7, y)) : 0.001);
  halves(m, at, sy - 0.42, wy + 0.15, open, clothPaint(look.cloth, ID.tunic));
  sheet(m, around((y) => eased(body(y), 0.04), sy - 0.4, sy + 0.8, 0.1, 30), clothPaint(look.trim, ID.shirt), true);
  belt(m, at, wy - 0.3, 0.34, "#4a3020", "#c8b070", [1.25, -1.35]);
  // the hammer through a loop at the right hip: the head at the belt, the haft down the thigh
  const hp0 = onSection(eased(at(wy), 0.18), 0.95);
  // out past the flare of the tunic's skirt, so it hangs over it, at the front of the hip where it is seen
  const hp: V3 = [hp0[0] + 0.35, hp0[1], hp0[2] + 0.3];
  const haft: V3[] = [
    [hp[0] + 0.06, hp[1] + 0.15, hp[2] + 0.15],
    [hp[0] + 0.5, hp[1] - 1.9, hp[2] + 0.5],
  ];
  tubeAlong(m, haft, [0.075, 0.065], clothPaint("#6a4a2a", ID.hammerHaft), { sides: 8, capEnd: 0.04 });
  tubeAlong(
    m,
    [
      [hp[0] + 0.04, hp[1] + 0.26, hp[2] - 0.3],
      [hp[0] + 0.08, hp[1] + 0.26, hp[2] + 0.6],
    ],
    [0.2, 0.2],
    clothPaint("#8a94a8", ID.hammerHead),
    { sides: 4, capStart: 0.02, capEnd: 0.02, up: [1, 0, 0] }
  );
  trouserSkirtSeat(m, st, b, look.clothShade);
  cape(m, st, b, { hem: hy + 3.1, ease: 0.3, flare: 0.8, folds: 6, depth: 0.28, wrapTop: 0.95, wrapLow: 1.7, fill: "#6a5a44", lining: "#8a7a5e", collar: 0 });
  clasps(m, st, b, 0.3, "#8a7a5e", 0.95);
  return {
    ...base,
    torso: m,
    skirt,
    arm: { ...base.arm, bracer: { pair: pairOf("#5a3c26", ID.bracerL, ID.bracerR), length: 0.5, flare: 0.12 } },
    leg: {
      ...base.leg,
      trousers: pairOf(mixColor(look.clothShade, "#3a3640", 0.4), ID.trouserL, ID.trouserR),
      shoe: pairOf("#4a3020", ID.bootL, ID.bootR),
      boot: { pair: pairOf("#4a3020", ID.bootL, ID.bootR), top: 0.82, flare: 0.1, knee: null },
      hem: null,
    },
  };
};

const trouserSkirtSeat = (m: Mesh, st: Section[], b: Build, color: string) => {
  sheet(m, around((y) => eased(sectionAt(st, y), 0.1), b.waistY - 0.1, b.hipY + 0.55, 0.12, 36), clothPaint(color, ID.trousers), true);
};

const ranger = (look: Look, b: Build, st: Section[]): Garments => {
  const base = plain(look, b, st);
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const cut: SkirtCut = { top: wy - 0.05, hem: hy + 1.45, hemRx: 1.85, hemZf: 1.3, hemZb: 1.4, pleats: 8, depth: 0.1, soft: false };
  const skirt = buildSkirt(st, b, cut, clothPaint("#3e5a34", ID.skirt));
  const below = skirtSection(st, b, cut);
  const tunic = hangingFrom(st, b, 0.06, 0.8, below);
  sheet(m, around(tunic, sy - 0.42, wy + 0.25, 0.1), clothPaint(look.cloth, ID.tunic), true);
  // the vest: leather, laced down the front, over the tunic
  const vest = hangingFrom(st, b, 0.13, 0.85, below);
  const open = (y: number) => lerp(0.36, 0.08, smoothstep(sy - 0.1, wy, y));
  halves(m, vest, sy - 0.05, wy + 0.3, open, clothPaint("#7a5434", ID.vest));
  for (let k = 0; k < 5; k += 1) {
    const y = sy + 0.5 + k * 0.4;
    const s = eased(vest(y), 0.02);
    const w = open(y);
    tubeAlong(m, [onSection(s, -Math.asin(Math.min(1, w / s.rx))), onSection(s, Math.asin(Math.min(1, w / s.rx)))], [0.025, 0.025], clothPaint("#3a2618", ID.belt), { sides: 5 });
  }
  belt(m, vest, wy + 0.2, 0.22, "#4a3020", "#c8b070", [-1.3]);
  cape(m, st, b, { hem: sy + 1.25, ease: 0.2, flare: 0.5, folds: 9, depth: 0.08, wrapTop: 0.32, wrapLow: 0.38, fill: look.trim, lining: "#6a8a5a", collar: 0.25 });
  clasps(m, st, b, 0.24, "#c8b070", 0.34);
  return {
    ...base,
    torso: m,
    skirt,
    arm: { ...base.arm, bracer: { pair: pairOf("#7a5434", ID.bracerL, ID.bracerR), length: 0.62, flare: 0.14 } },
    leg: {
      ...base.leg,
      // leggings: the leg itself in dark cloth
      skin: pairOf("#33302e", ID.legL, ID.legR),
      sock: null,
      shoe: pairOf("#5a3c26", ID.bootL, ID.bootR),
      boot: { pair: pairOf("#6a4a2e", ID.bootL, ID.bootR), top: 0.95, flare: 0.08, knee: null },
      hem: { y: cut.hem, shadow: "#1e1c1a" },
    },
  };
};

const thief = (look: Look, b: Build, st: Section[]): Garments => {
  const base = plain(look, b, st);
  const m = newMesh();
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  const body = (y: number) => sectionAt(st, y);
  const cut: SkirtCut = { top: wy + 0.05, hem: hy + 1.0, hemRx: 1.75, hemZf: 1.25, hemZb: 1.35, pleats: 10, depth: 0.08, soft: false };
  const skirt = buildSkirt(st, b, cut, clothPaint(look.clothShade, ID.skirt));
  // a band top under the jacket, bare midriff between it and the sash
  sheet(m, around((y) => eased(body(y), 0.035), sy + 0.55, sy + 1.75, 0.08, 40), clothPaint(look.trim, ID.top), true);
  sheet(m, around((y) => eased(body(y), 0.0), sy + 1.7, wy + 0.1, 0.1, 36), { fill: look.skin, shade: look.skinShade, ink: look.skinLine, id: ID.neck }, true);
  // the cropped jacket, standing open, its high collar turned up
  const jacket = hangingFrom(st, b, 0.12, 0.2);
  halves(m, jacket, sy - 0.42, sy + 1.55, (y) => lerp(0.32, 0.62, smoothstep(sy - 0.3, sy + 1.5, y)), clothPaint(look.cloth, ID.jacket));
  band(m, jacket, sy + 1.45, sy + 1.6, 0.012, clothPaint(mixColor(look.cloth, "#000000", 0.25), ID.waistband));
  // the sash at the waist, knotted at the hip, its ends hanging
  // dark, so it reads against the jacket and the skirt in print
  const sash = "#2c2030";
  band(m, (y) => eased(body(y), 0.16), wy - 0.25, wy + 0.2, 0.0, clothPaint(sash, ID.sash), 48);
  const k = onSection(eased(body(wy), 0.26), -0.9);
  ellipsoid(m, k, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.15, 0.15, 0.1], clothPaint(sash, ID.knot), 6);
  for (const [dx, len] of [
    [-0.12, 1.3],
    [0.06, 1.0],
  ] as const) {
    tubeAlong(
      m,
      [k, [k[0] + dx, k[1] - len * 0.5, k[2] + 0.05], [k[0] + dx * 1.6, k[1] - len, k[2] + 0.02]],
      [0.1, 0.12, 0.13],
      clothPaint(sash, ID.ribbon),
      { sides: 8, aspect: 0.3, up: [0, 0, 1], capEnd: 0.02 }
    );
  }
  return {
    ...base,
    torso: m,
    skirt,
    arm: { ...base.arm, sleeve: pairOf(look.cloth, ID.sleeveL, ID.sleeveR), cuff: pairOf(mixColor(look.cloth, "#000000", 0.25), ID.cuffL, ID.cuffR) },
    leg: {
      ...base.leg,
      sock: null,
      shoe: pairOf("#3a2a22", ID.bootL, ID.bootR),
      boot: { pair: pairOf("#4a3428", ID.bootL, ID.bootR), top: 0.78, flare: 0.12, knee: null },
      hem: { y: cut.hem, shadow: look.skinShade },
    },
  };
};

const guild = (look: Look, b: Build, st: Section[]): Garments => {
  const base = blouse(look, b, st);
  const m = base.torso;
  const sy = b.shoulderY;
  const wy = b.waistY;
  const hy = b.hipY;
  // the long gored skirt: six panels, each swelling to a rounded ridge with a deep valley at the seam, to mid-calf
  const green = mixColor(look.trim, "#000000", 0.1);
  const cut: SkirtCut = { top: wy - 0.35, hem: hy + 5.6, hemRx: 2.3, hemZf: 1.8, hemZb: 2.0, pleats: 6, depth: 0.26, soft: true };
  const skirt = buildSkirt(st, b, cut, clothPaint(green, ID.skirt));
  const sec = skirtSection(st, b, cut);
  const hemRows = spread(cut.hem - 0.32, cut.hem, 2).map((y) => {
    const ss = sec(y);
    return spread(-Math.PI, Math.PI, 72)
      .slice(0, 72)
      .map((phi) => outward(onSection(ss, phi), ss.cz, 0.26 * (0.5 + 0.5 * Math.cos(phi * 6 + 0.6)) + 0.03));
  });
  sheet(skirt.mesh, hemRows, clothPaint("#e0c27a", ID.trim), true);
  const swing = new Float32Array(skirt.mesh.pos.length / 3);
  for (let v = 0; v < swing.length; v += 1) {
    swing[v] = smoothstep(cut.top, cut.hem, -(skirt.mesh.pos[v * 3 + 1] ?? 0));
  }
  // the bodice: laced, high-waisted, over the blouse, pointed at the front below the waist
  const bodice = hangingFrom(st, b, 0.1, 0.95);
  const rows = spread(sy + 1.0, wy + 0.25, 12).map((y) => {
    const s = bodice(y);
    return spread(-Math.PI, Math.PI, 48)
      .slice(0, 48)
      .map((phi) => onSection(s, phi));
  });
  sheet(m, rows, clothPaint(mixColor(look.trim, "#000000", 0.3), ID.bodice), true);
  shell(m, (y) => eased(bodice(y), 0.0), spread(wy + 0.25, wy + 0.6, 3), spread(-0.5, 0.5, 8), clothPaint(mixColor(look.trim, "#000000", 0.3), ID.bodice), (phi, y) => -0.5 * Math.abs(phi) * smoothstep(wy + 0.25, wy + 0.6, y));
  for (let k = 0; k < 4; k += 1) {
    stud(m, bodice, 0.02, 0, sy + 1.25 + k * 0.42, 0.05, clothPaint("#e0c27a", ID.button));
  }
  // the guild's brooch at the throat, and its badge on the bodice
  const throat = onSection(eased(sectionAt(st, sy - 0.15), 0.16), 0);
  ellipsoid(m, throat, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.13, 0.13, 0.06], clothPaint("#e0c27a", ID.clasp), 6);
  badge(m, bodice, 0.02, sy + 1.3, sy + 1.62, () => [-0.78, -0.42], clothPaint("#e0c27a", ID.crest));
  return {
    ...base,
    torso: m,
    skirt: { mesh: skirt.mesh, swing },
    leg: { ...base.leg, hem: { y: cut.hem, shadow: look.skinShade }, boot: { pair: pairOf("#3a2a22", ID.bootL, ID.bootR), top: 0.55, flare: 0.04, knee: null } },
  };
};

/**
 * The noble: his frock coat, a cape from the shoulders to the calf in a darker shade of the coat, lined darker
 * still, and a collar of grey fox fur round the shoulders whose ends fall onto the chest.
 */
const noble = (look: Look, b: Build, st: Section[]): Garments => {
  const g = coat(look, b, st);
  const m = g.torso;
  const sy = b.shoulderY;
  cape(m, st, b, { hem: b.floorY - 2.0, ease: 0.34, flare: 0.3 * b.shoulderW, folds: 7, depth: 0.3, wrapTop: 0.95, wrapLow: 1.8, fill: mixColor(look.cloth, "#000000", 0.3), lining: mixColor(look.clothShade, "#000000", 0.2), collar: 0 });
  // the fox lies round the back of the neck and over the shoulders, its two ends falling onto the chest and thinning
  const front = (phi: number) => ((1 + Math.cos(phi)) / 2) ** 2;
  const phis = spread(0.42, Math.PI * 2 - 0.42, 48);
  const roll = phis.map((phi) => {
    const y = sy - 0.2 + 0.85 * front(phi);
    return onSection(eased(sectionAt(st, y), 0.4 - 0.12 * front(phi)), phi);
  });
  const radii = phis.map((phi) => 0.36 - 0.16 * front(phi) ** 1.5);
  tubeAlong(m, roll, radii, clothPaint("#c8c4bc", ID.mantle), { sides: 16, capStart: 0.16, capEnd: 0.16, shape: furred(roll) });
  return { ...g, torso: m };
};

const demon = (look: Look, b: Build, st: Section[]): Garments => {
  const g = robe(look, b, st);
  const m = g.torso;
  cape(m, st, b, { hem: b.floorY - 0.1, ease: 0.45, flare: 2.0, folds: 7, depth: 0.42, wrapTop: 0.55, wrapLow: 1.45, fill: "#2a1830", lining: "#8a1020", collar: 1.9 });
  clasps(m, st, b, 0.5, "#c8a050", 0.6);
  return { ...g, torso: m };
};

const KITS: Record<string, (look: Look, b: Build, st: Section[]) => Garments> = {
  "kit:hero": hero,
  "kit:knight": knight,
  "kit:king": king,
  "kit:adventurer": adventurer,
  "kit:ranger": ranger,
  "kit:thief": thief,
  "kit:guild": guild,
  "kit:demon": demon,
  "kit:noble": noble,
};

/** The look's kit, if it wears one. */
export const kitOf = (look: Look) => look.extras.find((e) => e in KITS);

/** Pieces that stand off the body (collars, trims, fur, plate, buttons): the bias paint leaves them as they are. */
const UNBIASED = new Set<number>([ID.collar, ID.shirtCollar, ID.lapel, ID.capeCollar, ID.ermine, ID.mantle, ID.trim, ID.button, ID.buckle, ID.clasp, ID.crest, ID.knot]);

/**
 * The shadow bias painted on the torso (mesh.ts Mesh.bias), as gl.ts reads it: what pushes cloth into shade or out of it.
 * The cel pass's line is at N.L 0.32 and the key lights the front of a torso at about 0.8, so a turn under (the hem,
 * the armpit) has to push by more than the brief's 0.3 to cross it: those take `deep`.
 */
const TORSO_BIAS = { under: -0.3, deep: -0.6, front: 0.2 } as const;

/**
 * Paint the torso's shadow bias, for the cel finish only: a ring of shade under the collar, the turn of each hem
 * (the cloth just above where it ends) in shade, and the front planes of the chest a little lit. The print and the
 * page shade as they did.
 */
const biased = (g: Garments): Garments => {
  if (printing() || styleNow() !== "cel") {
    return g;
  }
  const m = g.torso;
  const sy = g.build.shoulderY;
  const count = m.pos.length / 3;
  // the lowest point of each piece: where its hem is
  const hemOf = new Map<number, number>();
  for (let v = 0; v < count; v += 1) {
    const id = m.paint[v * PAINT + 9] ?? 0;
    hemOf.set(id, Math.max(hemOf.get(id) ?? Number.NEGATIVE_INFINITY, -(m.pos[v * 3 + 1] ?? 0)));
  }
  const bias = new Array<number>(count).fill(0);
  for (let v = 0; v < count; v += 1) {
    const id = m.paint[v * PAINT + 9] ?? 0;
    if (UNBIASED.has(id) || id >= MARK) {
      continue;
    }
    const x = m.pos[v * 3] ?? 0;
    const y = -(m.pos[v * 3 + 1] ?? 0);
    const z = m.pos[v * 3 + 2] ?? 0;
    const st = sectionAt(g.stations, y);
    const facing = z - st.cz > 0 ? (z - st.cz) / Math.max(1e-3, Math.hypot(x, z - st.cz)) : 0;
    const collar = 1 - smoothstep(sy - 0.38, sy + 0.05, y);
    const hem = smoothstep(0.2, 0, (hemOf.get(id) ?? y) - y) * (y > g.build.waistY - 0.5 ? 1 : 0);
    const chest = smoothstep(sy + 0.2, sy + 0.7, y) * (1 - smoothstep(sy + 1.6, sy + 2.2, y)) * smoothstep(0.55, 0.9, facing);
    // the armpit: the side of the torso under the arm, from the arm's root down the ribs, where the cloth turns away
    const sideways = Math.abs(x) / Math.max(1e-3, Math.hypot(x, z - st.cz));
    const pit = smoothstep(0.75, 0.95, sideways) * smoothstep(sy - 0.1, sy + 0.25, y) * (1 - smoothstep(sy + 0.9, sy + 1.5, y));
    bias[v] = TORSO_BIAS.under * collar + TORSO_BIAS.deep * Math.min(1, hem + pit) + TORSO_BIAS.front * chest;
  }
  return { ...g, torso: { ...m, bias } };
};

/** With the `noskirt` extra a look is modelled without its skirt, to see and measure the legs under it on a model sheet. */
const skirtOff = (look: Look, g: Garments): Garments => (look.extras.includes("noskirt") ? { ...g, skirt: null } : g);

/** The garments a look is modelled in: its kit's, or its outfit's. */
export const garmentsFor = (look: Look, b: Build): Garments => {
  const kit = kitOf(look);
  const make = kit ? KITS[kit] : undefined;
  if (!make) {
    return biased(skirtOff(look, baseGarments(look, b)));
  }
  capeOff = look.extras.includes("nocape");
  try {
    return biased(skirtOff(look, make(look, b, bodySections(b, look.male))));
  } finally {
    capeOff = false;
  }
};
