import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Matrix4,
  Mesh,
  Path,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { LAYER, type Lighting, type Paint, paint, picture } from "./toon";

/**
 * The throne room of "My Skill Is Only [Repair]?!" built in metres, the same
 * hall the 2D set draws (fantasy.ts, HALL): 13 m across, 24 m from the doors
 * to the back wall, pillars every 4 m down both sides 4.4 m out, a crimson
 * carpet up the middle to a dais of three steps and the throne. Built for a
 * lens that can stand anywhere: the far end has the great doors, the side
 * walls arched windows the sun comes in by, the roof a painted vault.
 *
 * x runs across the hall (+x is the sunny side), y up, z from the doors (0)
 * to the back wall (24).
 */

export const HALL = { half: 6.5, back: 24, wall: 9.5, pillarX: 4.4, pillars: [4, 8, 12, 16, 20], windows: [2, 6, 10, 14, 18, 22], dais: 0.84 };

export const THRONE_LIGHT: Lighting = {
  sun: [1.0, 0.52, -0.3],
  sunColor: [1.12, 1.0, 0.84],
  shade: [0.76, 0.8, 0.92],
  sky: [0.95, 0.97, 1.04],
  bounce: [1.06, 0.96, 0.86],
  haze: [0.97, 0.93, 0.86],
  hazeDensity: 0.012,
  shafts: 0.04,
  centre: [0, 6, 12],
  half: 17,
};

const IVORY = "#efe3cb";
const DADO = "#41597d";
const MARBLE = "#f3ece2";
const CRIMSON = "#b3243a";
const GOLD = "#d6a64a";
const VAULT = "#33476b";

const put = (scene: Scene, geo: BufferGeometry, p: Paint | ReturnType<typeof paint>, layer: number = LAYER.solid) => {
  const m = new Mesh(geo, "uniforms" in p ? p : paint(p));
  m.layers.set(layer);
  m.matrixAutoUpdate = false;
  scene.add(m);
  return m;
};

const at = (geo: BufferGeometry, x: number, y: number, z: number) => geo.translate(x, y, z);

/** An arched opening: straight sides from `y0` up to the springing, then a round head. */
const archPath = <T extends Path>(path: T, cx: number, half: number, y0: number, spring: number): T => {
  path.moveTo(cx - half, y0);
  path.lineTo(cx + half, y0);
  path.lineTo(cx + half, spring);
  path.absarc(cx, spring, half, 0, Math.PI, false);
  path.lineTo(cx - half, y0);
  return path;
};

const WINDOW = { half: 0.9, sill: 3.0, spring: 6.7 };
const THICK = 0.8;

/** A side wall with its windows cut through, extruded outward from the inside face at x = side * half. */
const sideWall = (scene: Scene, side: number, ivory: ReturnType<typeof paint>, glass: ReturnType<typeof paint>) => {
  const s = new Shape();
  s.moveTo(-0.4, 0);
  s.lineTo(HALL.back + 0.4, 0);
  s.lineTo(HALL.back + 0.4, HALL.wall);
  s.lineTo(-0.4, HALL.wall);
  s.lineTo(-0.4, 0);
  for (const z of HALL.windows) {
    s.holes.push(archPath(new Path(), z, WINDOW.half, WINDOW.sill, WINDOW.spring));
  }
  const geo = new ExtrudeGeometry(s, { depth: THICK, bevelEnabled: false, curveSegments: 16 });
  // shape (z, y), extrusion outward across x
  geo.applyMatrix4(new Matrix4().set(0, 0, side, side * HALL.half, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  put(scene, geo, ivory);
  // the glass, set back in the wall
  for (const z of HALL.windows) {
    const pane = new ShapeGeometry(archPath(new Shape(), 0, WINDOW.half, WINDOW.sill, WINDOW.spring), 16);
    pane.applyMatrix4(new Matrix4().set(0, 0, side, side * (HALL.half + THICK * 0.75), 0, 1, 0, 0, 1, 0, 0, z, 0, 0, 0, 1));
    put(scene, pane, glass, LAYER.glass);
  }
  // a moulded sill under each window, and the cornice the vault springs from
  for (const z of HALL.windows) {
    put(scene, at(new BoxGeometry(0.3, 0.14, WINDOW.half * 2 + 0.3), side * (HALL.half - 0.1), WINDOW.sill - 0.07, z), { kind: "marble", albedo: MARBLE });
  }
  put(scene, at(new BoxGeometry(0.4, 0.34, HALL.back + 0.8), side * (HALL.half - 0.15), HALL.wall - 0.17, HALL.back / 2), { kind: "gold", albedo: GOLD });
};

/** An end wall: the rectangle and the half round of the vault over it, with an opening cut through. */
const endWall = (scene: Scene, z: number, out: number, hole: Path | null, door: boolean, ivory: ReturnType<typeof paint>) => {
  const s = new Shape();
  const h = HALL.half + 0.4;
  if (door) {
    s.moveTo(-h, 0);
    s.lineTo(-1.7, 0);
    s.lineTo(-1.7, 4.4);
    s.absarc(0, 4.4, 1.7, Math.PI, 0, true);
    s.lineTo(1.7, 0);
    s.lineTo(h, 0);
  } else {
    s.moveTo(-h, 0);
    s.lineTo(h, 0);
  }
  s.lineTo(h, HALL.wall);
  s.absarc(0, HALL.wall, h, 0, Math.PI, false);
  s.lineTo(-h, 0);
  if (hole) {
    s.holes.push(hole);
  }
  const geo = new ExtrudeGeometry(s, { depth: THICK, bevelEnabled: false, curveSegments: 40 });
  geo.applyMatrix4(new Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, out, z, 0, 0, 0, 1));
  put(scene, geo, ivory);
};

/** A banner: a long cloth with a swallowtail foot, the crest painted on it. */
const bannerPicture = (crest: "crown" | "lion") =>
  picture(200, 1100, (c) => {
    const g = c.createLinearGradient(0, 0, 200, 0);
    g.addColorStop(0, "#8e1a2e");
    g.addColorStop(0.5, "#b8273f");
    g.addColorStop(1, "#8e1a2e");
    c.fillStyle = g;
    c.fillRect(0, 0, 200, 1100);
    c.strokeStyle = GOLD;
    c.lineWidth = 10;
    c.strokeRect(14, 14, 172, 1072);
    c.lineWidth = 3;
    c.strokeRect(28, 28, 144, 1044);
    c.fillStyle = "#e2b65a";
    c.save();
    c.translate(100, 360);
    if (crest === "crown") {
      c.beginPath();
      c.moveTo(-60, 40);
      c.lineTo(-60, -30);
      c.lineTo(-30, 5);
      c.lineTo(0, -55);
      c.lineTo(30, 5);
      c.lineTo(60, -30);
      c.lineTo(60, 40);
      c.closePath();
      c.fill();
      c.fillRect(-64, 50, 128, 18);
    } else {
      c.beginPath();
      c.moveTo(0, -80);
      c.lineTo(62, -50);
      c.lineTo(52, 40);
      c.lineTo(0, 90);
      c.lineTo(-52, 40);
      c.lineTo(-62, -50);
      c.closePath();
      c.fill();
      c.fillStyle = "#8e1a2e";
      c.fillRect(-8, -50, 16, 110);
      c.fillRect(-40, -10, 80, 16);
    }
    c.restore();
    // a band of gold lozenges toward the foot
    c.fillStyle = "#e2b65a";
    for (let i = 0; i < 4; i += 1) {
      c.beginPath();
      c.moveTo(40 + i * 40, 760);
      c.lineTo(60 + i * 40, 740);
      c.lineTo(80 + i * 40, 760);
      c.lineTo(60 + i * 40, 780);
      c.closePath();
      c.fill();
    }
  });

/** The great hanging behind the throne: royal blue, a gold border and the crown. */
const hangingPicture = () =>
  picture(512, 640, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 640);
    g.addColorStop(0, "#22345e");
    g.addColorStop(1, "#2d4378");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 640);
    c.strokeStyle = "#e2b65a";
    c.lineWidth = 18;
    c.strokeRect(20, 20, 472, 600);
    c.lineWidth = 4;
    c.strokeRect(44, 44, 424, 552);
    c.fillStyle = "#e7bc5e";
    c.beginPath();
    c.moveTo(140, 330);
    c.lineTo(140, 200);
    c.lineTo(198, 262);
    c.lineTo(256, 150);
    c.lineTo(314, 262);
    c.lineTo(372, 200);
    c.lineTo(372, 330);
    c.closePath();
    c.fill();
    c.fillRect(132, 342, 248, 30);
    for (const x of [140, 256, 372]) {
      c.beginPath();
      c.arc(x, x === 256 ? 140 : 192, 14, 0, Math.PI * 2);
      c.fill();
    }
    // fleurs scattered over the field
    for (let i = 0; i < 18; i += 1) {
      const x = 80 + (i % 6) * 70;
      const y = 440 + Math.floor(i / 6) * 50;
      c.beginPath();
      c.arc(x, y, 6, 0, Math.PI * 2);
      c.fill();
    }
  });

/** A shape's own coordinates as its texture's, across its bounds. */
const fitUv = (geo: BufferGeometry) => {
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  const pos = geo.getAttribute("position");
  if (!b) {
    return geo;
  }
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    uv[i * 2] = (pos.getX(i) - b.min.x) / (b.max.x - b.min.x);
    uv[i * 2 + 1] = (pos.getY(i) - b.min.y) / (b.max.y - b.min.y);
  }
  geo.setAttribute("uv", new BufferAttribute(uv, 2));
  return geo;
};

const throne = (scene: Scene) => {
  const y = HALL.dais;
  const z = 23.25;
  const gold = paint({ kind: "gold", albedo: GOLD });
  const velvet = paint({ kind: "plain", albedo: CRIMSON });
  const back = new Shape();
  back.moveTo(-0.78, 0);
  back.lineTo(0.78, 0);
  back.lineTo(0.78, 1.9);
  back.lineTo(0.42, 2.3);
  back.lineTo(0, 2.75);
  back.lineTo(-0.42, 2.3);
  back.lineTo(-0.78, 1.9);
  back.lineTo(-0.78, 0);
  put(scene, at(new ExtrudeGeometry(back, { depth: 0.22, bevelEnabled: false }), 0, y, z + 0.2), gold);
  const panel = new Shape();
  panel.moveTo(-0.55, 0.75);
  panel.lineTo(0.55, 0.75);
  panel.lineTo(0.55, 1.85);
  panel.lineTo(0, 2.4);
  panel.lineTo(-0.55, 1.85);
  panel.lineTo(-0.55, 0.75);
  put(scene, at(new ExtrudeGeometry(panel, { depth: 0.05, bevelEnabled: false }), 0, y, z + 0.16), velvet);
  put(scene, at(new BoxGeometry(1.4, 0.55, 0.95), 0, y + 0.275, z - 0.28), gold);
  put(scene, at(new BoxGeometry(1.2, 0.14, 0.85), 0, y + 0.62, z - 0.3), velvet);
  for (const s of [-1, 1]) {
    put(scene, at(new BoxGeometry(0.17, 0.5, 0.95), s * 0.74, y + 0.8, z - 0.28), gold);
    put(scene, at(new SphereGeometry(0.11, 16, 10), s * 0.74, y + 1.12, z - 0.72), gold);
  }
  put(scene, at(new SphereGeometry(0.12, 16, 10), 0, y + 2.86, z + 0.31), gold);
};

/** Two tall candle stands either side of the dais, their flames the warmest light in the room. */
const candles = (scene: Scene) => {
  const gold = paint({ kind: "gold", albedo: GOLD });
  const flame = paint({ kind: "plain", albedo: "#ffd98a", glow: 1.4 });
  for (const s of [-1, 1]) {
    const x = s * 2.9;
    const z = 20.6;
    put(scene, at(new CylinderGeometry(0.32, 0.4, 0.14, 20), x, 0.07, z), gold);
    put(scene, at(new CylinderGeometry(0.05, 0.07, 2.0, 12), x, 1.1, z), gold);
    put(scene, at(new CylinderGeometry(0.34, 0.12, 0.22, 20), x, 2.2, z), gold);
    put(scene, at(new SphereGeometry(0.13, 12, 10).scale(1, 1.8, 1), x, 2.5, z), flame, LAYER.glass);
  }
};

/** Build the hall. */
export const throneRoom = (): Scene => {
  const scene = new Scene();
  const ivory = paint({ kind: "wall", albedo: IVORY, albedo2: DADO });
  const marble = paint({ kind: "marble", albedo: MARBLE });
  const fluted = paint({ kind: "marble", albedo: MARBLE, albedo2: "#010000" });
  const gold = paint({ kind: "gold", albedo: GOLD });
  const carpet = paint({ kind: "carpet", albedo: CRIMSON, albedo2: "#e0b04e" });
  const glass = paint({ kind: "glass", albedo: "#dbe8f4", glow: 1.15 });

  // the floor, flags of two marbles on the diagonal
  const floor = new PlaneGeometry(HALL.half * 2 + 1, HALL.back + 1).rotateX(-Math.PI / 2);
  put(scene, at(floor, 0, 0, HALL.back / 2), { kind: "floor", albedo: "#efe4d2", albedo2: "#d9c6a8" });
  // the carpet up the middle
  put(scene, at(new BoxGeometry(2.3, 0.02, 19.4), 0, 0.01, 10.3), carpet);

  // walls, end walls, the vault and its ribs
  for (const side of [-1, 1]) {
    sideWall(scene, side, ivory, glass);
  }
  const rose = new Path();
  rose.absarc(0, 10.2, 1.7, 0, Math.PI * 2, false);
  endWall(scene, HALL.back, 1, rose, false, ivory);
  put(scene, at(new CircleGeometry(1.7, 48), 0, 10.2, HALL.back + THICK * 0.7), { kind: "rose", albedo: "#ffffff", glow: 1.1 }, LAYER.glass);
  endWall(scene, 0, -1, null, true, ivory);
  const doorShape = archPath(new Shape(), 0, 1.7, 0, 4.4);
  put(scene, at(new ExtrudeGeometry(doorShape, { depth: 0.16, bevelEnabled: false, curveSegments: 20 }), 0, 0, -0.45), { kind: "wood", albedo: "#6e4329" });
  // the doorway's gold frame
  const frame = archPath(new Shape(), 0, 2.0, 0, 4.4);
  frame.holes.push(archPath(new Path(), 0, 1.7, -0.01, 4.4));
  put(scene, at(new ExtrudeGeometry(frame, { depth: 0.12, bevelEnabled: false, curveSegments: 20 }), 0, 0, 0.0), gold);

  const vault = new CylinderGeometry(HALL.half, HALL.half, HALL.back + 0.8, 64, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2);
  put(scene, at(vault, 0, HALL.wall, HALL.back / 2), { kind: "vault", albedo: VAULT });
  for (const z of HALL.pillars) {
    put(scene, at(new TorusGeometry(HALL.half - 0.08, 0.17, 8, 48, Math.PI), 0, HALL.wall, z), gold);
  }

  // the pillars, an architrave along each row, a banner on each pillar's face toward the carpet
  for (const z of HALL.pillars) {
    for (const side of [-1, 1]) {
      const x = side * HALL.pillarX;
      put(scene, at(new BoxGeometry(1.15, 0.42, 1.15), x, 0.21, z), marble);
      put(scene, at(new CylinderGeometry(0.5, 0.5, 0.16, 32), x, 0.5, z), marble);
      put(scene, at(new CylinderGeometry(0.42, 0.44, 8.1, 32), x, 0.58 + 4.05, z), fluted);
      put(scene, at(new CylinderGeometry(0.62, 0.43, 0.42, 32), x, 8.9, z), gold);
      put(scene, at(new BoxGeometry(1.3, 0.28, 1.3), x, 9.25, z), marble);
      const cloth = new Shape();
      cloth.moveTo(-0.42, 0);
      cloth.lineTo(0, 0.5);
      cloth.lineTo(0.42, 0);
      cloth.lineTo(0.42, 4.6);
      cloth.lineTo(-0.42, 4.6);
      cloth.lineTo(-0.42, 0);
      const banner = fitUv(new ShapeGeometry(cloth)).rotateY(side < 0 ? Math.PI / 2 : -Math.PI / 2);
      put(scene, at(banner, x - side * 0.46, 3.1, z), { kind: "picture", albedo: CRIMSON, picture: bannerPicture(z % 8 === 0 ? "crown" : "lion") });
      // the rod it hangs from
      put(scene, at(new CylinderGeometry(0.035, 0.035, 1.0, 8).rotateX(Math.PI / 2), x - side * 0.48, 7.72, z), gold);
    }
  }
  for (const side of [-1, 1]) {
    put(scene, at(new BoxGeometry(0.95, 0.5, HALL.back + 0.8), side * HALL.pillarX, 9.64, HALL.back / 2), marble);
  }

  // the dais: three steps, the carpet running up them
  const steps: [number, number, number][] = [
    [7.2, 0, 20],
    [5.6, 0.28, 20.7],
    [4.0, 0.56, 21.4],
  ];
  for (const [w, y, z] of steps) {
    const d = HALL.back - z;
    put(scene, at(new BoxGeometry(w, 0.28, d), 0, y + 0.14, z + d / 2), marble);
    put(scene, at(new BoxGeometry(2.3, 0.02, d), 0, y + 0.29, z + d / 2), carpet);
    put(scene, at(new BoxGeometry(2.3, 0.28, 0.02), 0, y + 0.14, z - 0.01), carpet);
    put(scene, at(new BoxGeometry(w + 0.02, 0.04, 0.04), 0, y + 0.27, z - 0.02), gold);
  }
  // the great hanging behind the throne
  put(scene, at(new PlaneGeometry(3.6, 4.6), 0, 4.3, HALL.back - 0.03), { kind: "picture", albedo: "#22345e", picture: hangingPicture() });
  put(scene, at(new CylinderGeometry(0.05, 0.05, 4.1, 10).rotateZ(Math.PI / 2), 0, 6.62, HALL.back - 0.08), gold);
  throne(scene);
  candles(scene);
  scene.traverse((o) => {
    o.updateMatrix();
    o.updateMatrixWorld();
  });
  return scene;
};

/** A stand-in for a drawn figure: it casts the figure's shadow into the set, and is never painted. */
export const standIn = (scene: Scene, x: number, y: number, z: number, height: number) => {
  const geo = new CylinderGeometry(0.2, 0.17, height, 12).translate(x, y + height / 2, z);
  return put(scene, geo, { kind: "plain", albedo: "#000000" }, LAYER.caster);
};
