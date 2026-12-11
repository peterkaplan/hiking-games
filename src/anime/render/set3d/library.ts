import { BoxGeometry, Mesh, PerspectiveCamera, PlaneGeometry, Scene, SphereGeometry, Vector3 } from "three";
import { KINDS, LIBRARY } from "./materials";
import { LAYER, type Lighting, paint } from "./toon";

/**
 * The material library on one sheet: each kind as a block on a plinth and a
 * ball beside it, in its default local colour, under a plain day light from the
 * upper left (the key, a cool shade, a warm bounce), so its painted texture,
 * its line and how it takes light can be judged side by side. Drawn by
 * `node scripts/spike-3d.cjs --library`.
 */

export const LIBRARY_LIGHT: Lighting = {
  sun: [0.55, 0.72, -0.42],
  sunColor: [1.0, 0.95, 0.85],
  shade: [0.72, 0.78, 0.88],
  sky: [0.99, 1.0, 1.03],
  bounce: [1.03, 1.0, 0.95],
  haze: [0.92, 0.9, 0.86],
  hazeDensity: 1 / 120,
  hazeDistance: 120,
  shafts: 0,
  centre: [0, 1, 0],
  half: 9,
  sunStrength: 0.7,
  ambient: 0.6,
  shadeChroma: 0.6,
  knee: 0.9,
};

const COLS = 6;
const GAP = 2.4;

/** Where kind number i stands. */
const spot = (i: number) => {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  // a lens looking down +z sees +x on its left: the first kind stands on the left
  return new Vector3(((COLS - 1) / 2 - col) * GAP, 0, row * GAP * 1.15);
};

export const librarySheet = () => {
  const scene = new Scene();
  const floor = new Mesh(new PlaneGeometry(40, 30).rotateX(-Math.PI / 2).translate(0, 0, 4), paint({ kind: "stone", albedo: "#d9d3c8", albedo2: "#c4bcae", reflect: 0.1 }));
  floor.layers.set(LAYER.mirror);
  scene.add(floor);
  const labels: { kind: string; at: Vector3 }[] = [];
  for (const [i, kind] of LIBRARY.entries()) {
    const at = spot(i);
    const def = KINDS[kind];
    const m = paint({ kind, albedo: def.albedo, albedo2: def.albedo2 });
    const plinth = new Mesh(new BoxGeometry(1.5, 0.2, 1.1).translate(at.x, 0.1, at.z), paint({ kind: "marble", albedo: "#ece6dc" }));
    const block = new Mesh(new BoxGeometry(1.0, 1.2, 0.7).translate(at.x + 0.2, 0.8, at.z), m);
    const ball = new Mesh(new SphereGeometry(0.28, 24, 16).translate(at.x - 0.5, 0.48, at.z - 0.15), m);
    for (const o of [plinth, block, ball]) {
      o.layers.set(kind === "glass" || kind === "stained" ? LAYER.glass : LAYER.solid);
      o.matrixAutoUpdate = false;
      scene.add(o);
    }
    plinth.layers.set(LAYER.solid);
    labels.push({ kind, at: new Vector3(at.x, 0, at.z - 0.75) });
  }
  const rows = Math.ceil(LIBRARY.length / COLS);
  const camera = new PerspectiveCamera(36, 16 / 9, 0.1, 120);
  camera.position.set(0, 8.6, -10.5);
  camera.lookAt(0, 0.3, ((rows - 1) * GAP * 1.15) / 2 + 0.4);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return { scene, camera, labels };
};
