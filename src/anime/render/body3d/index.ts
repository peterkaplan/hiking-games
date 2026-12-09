import { BufferAttribute, type BufferGeometry, Matrix4 } from "three";
import type { Skeleton } from "../../engine/rig";
import type { Look } from "../looks";
import { styleNow } from "../style";
import { geometryOf, type Part, printParts } from "./gl";
import { armMesh, legMesh } from "./limbs";
import { sub, type V3, yawed } from "./math";
import { type Garments, garmentsFor, MODELLED } from "./outfit";
import { poseOf } from "./pose";

/**
 * The modelled body (`BODY=3d`): a 3D body and clothes posed from the rig and
 * printed into the 2D picture in the cel look, between the back of the head
 * and the face, exactly where the drawn body would have been.
 *
 * Per look, the torso and everything on it is built once and kept; per
 * frame, only the arms, hands, legs and the swing of the skirt are rebuilt.
 */

export type Body3dOpts = {
  pose: string;
  sway: number;
  armsOnly: boolean;
  back: boolean;
  /** the figure's turn: its size is how far the body is turned to three-quarter */
  turn: number;
};

type Kept = {
  garments: Garments;
  torso: BufferGeometry;
  skirt: BufferGeometry | null;
  rest: Float32Array | null;
};

const kept = new Map<string, Kept>();
const KEEP = 48;

const keyOf = (look: Look) =>
  [styleNow(), look.outfit, look.male, look.cloth, look.clothShade, look.trim, look.skin, look.skinShade, look.skinLine].join("|");

export const modelled = (look: Look) => MODELLED.has(look.outfit);

const keptFor = (look: Look, sk: Skeleton): Kept => {
  const key = keyOf(look);
  let k = kept.get(key);
  if (!k) {
    const garments = garmentsFor(look, sk.build);
    const skirt = garments.skirt ? geometryOf(garments.skirt.mesh) : null;
    k = {
      garments,
      torso: geometryOf(garments.torso),
      skirt,
      rest: skirt ? Float32Array.from(garments.skirt?.mesh.pos ?? []) : null,
    };
    if (kept.size >= KEEP) {
      const oldest = kept.keys().next().value;
      if (oldest !== undefined) {
        const gone = kept.get(oldest);
        gone?.torso.dispose();
        gone?.skirt?.dispose();
        kept.delete(oldest);
      }
    }
    kept.set(key, k);
  }
  return k;
};

/** The skirt swings with the figure and is pushed out wherever a leg would come through it. */
const swingSkirt = (k: Kept, sway: number, yaw: number, thighs: [V3, V3, number][]) => {
  const geo = k.skirt;
  const rest = k.rest;
  const swing = k.garments.skirt?.swing;
  if (!(geo && rest && swing)) {
    return;
  }
  const attr = geo.getAttribute("position") as BufferAttribute;
  const out = attr.array as Float32Array;
  // the legs, carried into the skirt's own (unturned) space
  const legs = thighs.map(([a, b, r]) => [yawed(a, -yaw), yawed(b, -yaw), r] as const);
  for (let v = 0; v < swing.length; v += 1) {
    const s = swing[v] ?? 0;
    let x = (rest[v * 3] ?? 0) + sway * s ** 1.6;
    const y = rest[v * 3 + 1] ?? 0;
    let z = rest[v * 3 + 2] ?? 0;
    if (s > 0.15) {
      for (const [a, b, r] of legs) {
        const ab = sub(b, a);
        const t = Math.max(0, Math.min(1, ((x - a[0]) * ab[0] + (y - a[1]) * ab[1] + (z - a[2]) * ab[2]) / Math.max(1e-6, ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)));
        const cx = a[0] + ab[0] * t;
        const cy = a[1] + ab[1] * t;
        const cz = a[2] + ab[2] * t;
        const d = Math.hypot(x - cx, y - cy, z - cz);
        if (d < r && d > 1e-6) {
          x = cx + ((x - cx) / d) * r;
          z = cz + ((z - cz) / d) * r;
        }
      }
    }
    out[v * 3] = x;
    out[v * 3 + 1] = y;
    out[v * 3 + 2] = z;
  }
  attr.needsUpdate = true;
};

/**
 * Draw the body below the neck. Returns what has to be drawn after the head:
 * arms up by the face or thrown above it.
 */
export const drawBody3d = (ctx: CanvasRenderingContext2D, look: Look, sk: Skeleton, o: Body3dOpts): (() => void) => {
  const k = keptFor(look, sk);
  const g = k.garments;
  const b = sk.build;
  const pose = poseOf(sk, { turn: o.turn, back: o.back, pose: o.pose, male: look.male, sway: o.sway });
  const root = o.back ? new Matrix4().makeScale(1, 1, -1) : new Matrix4();
  const body = root.clone().multiply(new Matrix4().makeRotationY(pose.yaw));
  swingSkirt(
    k,
    o.sway,
    pose.yaw,
    pose.legs.map((leg) => [leg.hip, leg.knee, 0.56] as [V3, V3, number])
  );
  const [left, right] = pose.arms;
  const fresh = [geometryOf(legMesh(g, pose.legs)), geometryOf(armMesh(g, left)), geometryOf(armMesh(g, right))];
  const [legs, armL, armR] = fresh as [BufferGeometry, BufferGeometry, BufferGeometry];
  const arms = o.armsOnly;
  const parts: Part[] = [
    { geo: k.torso, matrix: body, late: false },
    ...(k.skirt ? [{ geo: k.skirt, matrix: body, late: false }] : []),
    { geo: legs, matrix: root, late: false },
    { geo: armL, matrix: root, late: arms || left.late },
    { geo: armR, matrix: root, late: arms || right.late },
  ];
  const xs = [left.hand[0], right.hand[0], left.elbow[0], right.elbow[0]];
  const ys = [left.hand[1], right.hand[1], left.elbow[1], right.elbow[1]].map((y) => -y);
  const box = {
    x0: Math.min(-3.2, ...xs) - 1.1,
    x1: Math.max(3.2, ...xs) + 1.1,
    y0: Math.min(b.shoulderY - 1.4, ...ys) - 1.1,
    y1: b.floorY + 0.6,
  };
  const done = () => {
    for (const geo of fresh) {
      geo.dispose();
    }
  };
  if (arms) {
    printParts(ctx, parts, box, "late");
    done();
    return () => undefined;
  }
  printParts(ctx, parts, box, "body");
  if (!(left.late || right.late)) {
    done();
    return () => undefined;
  }
  return () => {
    printParts(ctx, parts, box, "late");
    done();
  };
};
