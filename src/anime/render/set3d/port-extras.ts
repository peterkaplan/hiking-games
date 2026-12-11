import { light3, setMat, truckSetCab, type V3 } from "../town";
import { box, decal, poly, quad, rod } from "./room-kit";

/**
 * What a ported set has that its 2D picture never drew, because no 2D lens
 * looked that way or the picture said it with a glow: more lanterns down the
 * alley, the lit street seen through its far arch. Each is captured with the
 * set (SetRig.extra) and painted by the set's own material table.
 */

/**
 * A lantern hung from an iron bracket on a wall at x (its face toward the
 * lane), at depth z: the bracket, the cage, the glass, and the light itself.
 */
export const wallLantern = (x: number, z: number, y = 2.5) => {
  const s = -Math.sign(x);
  const lx = x + s * 0.45;
  const was = setMat("lantern.iron");
  rod([x, y + 0.4, z], [lx, y + 0.4, z], 2);
  rod([lx, y + 0.4, z], [lx, y + 0.2, z], 1.2);
  // a brace under the arm, back to the wall
  rod([x, y - 0.05, z], [lx - s * 0.12, y + 0.38, z], 1.2);
  const k = 0.135;
  box([lx - k - 0.03, lx + k + 0.03], [y + 0.2, y + 0.27], [z - k - 0.03, z + k + 0.03], "ink");
  box([lx - k, lx + k], [y - 0.25, y - 0.2], [z - k, z + k], "ink");
  for (const [dx, dz] of [
    [-k, -k],
    [k, -k],
    [k, k],
    [-k, k],
  ] as const) {
    rod([lx + dx, y - 0.2, z + dz], [lx + dx, y + 0.2, z + dz], 2);
  }
  setMat("lantern");
  box([lx - 0.12, lx + 0.12], [y - 0.2, y + 0.2], [z - 0.12, z + 0.12], "paper");
  // its glazing bars: one up and one across each side
  setMat("lantern.wood");
  for (const [dx, dz] of [
    [0, -0.126],
    [0, 0.126],
    [-0.126, 0],
    [0.126, 0],
  ] as const) {
    rod([lx + dx, y - 0.2, z + dz], [lx + dx, y + 0.2, z + dz], 2);
    rod(dx === 0 ? [lx - 0.126, y, z + dz] : [lx + dx, y, z - 0.126], dx === 0 ? [lx + 0.126, y, z + dz] : [lx + dx, y, z + 0.126], 2);
  }
  light3([lx, y, z], "lantern");
  setMat(was);
};

/**
 * The lit street beyond the alley's far arch, as a painting on the opening
 * (x from -1 to 1, up to the arch's crown at 3.2 m), at depth z: warm
 * lamplight on the far side's wet stones, a house front across the way with
 * its windows lit, a hanging sign, the glow of a lamp out of sight.
 */
export const archView = (z: number) => {
  const was = setMat("end.view");
  decal(
    [-1, 3.2, z],
    [2, 0, 0],
    [0, -3.2, 0],
    (g, w, h) => {
      const sx = w / 2;
      const sy = h / 3.2;
      // the arch's shape: what is outside it stays stone
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, h - 2.4 * sy);
      g.arc(w / 2, h - 2.4 * sy, sx, Math.PI, 0);
      g.lineTo(w, h);
      g.closePath();
      g.clip();
      // the air of the far street: amber at the lamps, dusk-violet up where the light gives out
      const air = g.createLinearGradient(0, 0, 0, h);
      air.addColorStop(0, "#5c4a6a");
      air.addColorStop(0.45, "#b8805a");
      air.addColorStop(0.8, "#f2b878");
      air.addColorStop(1, "#ffd9a0");
      g.fillStyle = air;
      g.fillRect(0, 0, w, h);
      // the house across the street: a warm dark front, its timbers, two lit windows and a door
      const front = h - 0.35 * sy;
      g.fillStyle = "#a27258";
      g.fillRect(0, h * 0.12, w, front - h * 0.12);
      g.fillStyle = "#6a4638";
      for (const fx of [0.1, 0.5, 0.9]) {
        g.fillRect(w * fx - w * 0.02, h * 0.12, w * 0.04, front - h * 0.12);
      }
      g.fillRect(0, h * 0.5, w, h * 0.025);
      g.fillStyle = "#ffe2a8";
      for (const [fx, fy] of [
        [0.22, 0.25],
        [0.66, 0.25],
        [0.22, 0.58],
      ]) {
        g.fillRect(w * fx, h * fy, w * 0.14, h * 0.12);
      }
      g.fillStyle = "#5a3a30";
      g.fillRect(w * 0.6, h * 0.58, w * 0.2, front - h * 0.58);
      // a hanging sign on its bracket, against the light
      g.fillStyle = "#2c1e1e";
      g.fillRect(w * 0.82, h * 0.45, w * 0.18, h * 0.012);
      g.fillRect(w * 0.84, h * 0.46, w * 0.14, h * 0.08);
      // the far street's stones, bright with the lamp, a long reflection down them
      const road = g.createLinearGradient(0, front, 0, h);
      road.addColorStop(0, "#e8a66a");
      road.addColorStop(1, "#ffd8a0");
      g.fillStyle = road;
      g.fillRect(0, front, w, h - front);
      const glow = g.createRadialGradient(w * 0.15, h * 0.42, 0, w * 0.15, h * 0.42, w * 0.6);
      glow.addColorStop(0, "rgba(255,236,190,0.95)");
      glow.addColorStop(0.35, "rgba(255,200,130,0.45)");
      glow.addColorStop(1, "rgba(255,200,130,0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);
    },
    160
  );
  setMat(was);
};

/** The alley's extras: two more lanterns down the lane, one each side, and the lit street through the arch. */
export const alleyExtras = () => {
  wallLantern(1.9, 18.5);
  wallLantern(-1.9, 30);
  archView(39.97);
};

/**
 * The truck's cab as a cab-over lorry is built, for the 3D set (the 2D page draws its front flat): its face
 * rounded at the corners in plan; a lower panel carrying the lamps, the grille and the badge; a cowl; the
 * windscreen raked back between two pillars that wrap the corners, glass that gives back the street; the roof;
 * the sides with their door glass; the wipers parked at the screen's foot; the mirrors out on arms, a tall one and
 * a small one below it each side; a chrome bumper and a chrome grille, each with a band of light along it. `z` is
 * where its face is (truckSetCab's), x the lane's centre.
 */
export const cabOver = (x: number, z: number) => {
  const was = setMat("cab.body");
  const w = 1.15;
  // the face's plan: (x, how far back) round the corners
  const plan: [number, number][] = [
    [-w, 0.2],
    [-w + 0.02, 0.1],
    [-w + 0.07, 0.035],
    [-w + 0.15, 0.005],
    [-w + 0.22, 0],
    [w - 0.22, 0],
    [w - 0.15, 0.005],
    [w - 0.07, 0.035],
    [w - 0.02, 0.1],
    [w, 0.2],
  ];
  // the face's section, foot to roof: (height, how far back): the lower panel, the cowl, the raked screen, the roof's lip
  const rows: [number, number][] = [
    [0.55, 0],
    [1.42, 0],
    [1.47, 0.04],
    [2.52, 0.26],
    [2.6, 0.3],
  ];
  const at = (c: [number, number], r: [number, number]): V3 => [x + c[0], r[0], z + r[1] + c[1]];
  for (let j = 0; j + 1 < rows.length; j += 1) {
    const r0 = rows[j] as [number, number];
    const r1 = rows[j + 1] as [number, number];
    for (let i = 0; i + 1 < plan.length; i += 1) {
      const c0 = plan[i] as [number, number];
      const c1 = plan[i + 1] as [number, number];
      // the screen between the pillars is glass, set a little in
      const glass = j === 2 && i >= 4 && i < 5;
      if (glass) {
        continue;
      }
      setMat(j === 2 ? "cab.pillar" : "cab.body");
      quad(at(c0, r0), at(c1, r0), at(c1, r1), at(c0, r1), "light");
    }
  }
  // the windscreen, one sheet between the pillars, a breath behind their faces, its rubber round it
  const g0 = rows[2] as [number, number];
  const g1 = rows[3] as [number, number];
  const gx = w - 0.22;
  const inset = 0.025;
  setMat("cab.glass");
  quad([x - gx, g0[0], z + g0[1] + inset], [x + gx, g0[0], z + g0[1] + inset], [x + gx, g1[0], z + g1[1] + inset], [x - gx, g1[0], z + g1[1] + inset], "ink");
  // two bands of the street's light lying across the glass, as a painter puts them
  setMat("cab.glass.streak");
  for (const [sx, sw] of [
    [-0.72, 0.18],
    [-0.46, 0.06],
    [0.38, 0.13],
  ] as const) {
    const lo = 1.52;
    const hi = 2.47;
    const zAt = (py: number) => z + g0[1] + ((py - g0[0]) / (g1[0] - g0[0])) * (g1[1] - g0[1]) + inset - 0.004;
    quad([x + sx, lo, zAt(lo)], [x + sx + sw, lo, zAt(lo)], [x + sx + sw + 0.3, hi, zAt(hi)], [x + sx + 0.3, hi, zAt(hi)], "paper");
  }
  setMat("cab.rubber");
  for (const s of [-1, 1]) {
    quad([x + s * gx, g0[0], z + g0[1]], [x + s * gx, g1[0], z + g1[1]], [x + s * gx, g1[0], z + g1[1] + inset], [x + s * gx, g0[0], z + g0[1] + inset], "ink");
  }
  quad([x - gx, g0[0], z + g0[1]], [x + gx, g0[0], z + g0[1]], [x + gx, g0[0], z + g0[1] + inset], [x - gx, g0[0], z + g0[1] + inset], "ink");
  quad([x - gx, g1[0], z + g1[1]], [x + gx, g1[0], z + g1[1]], [x + gx, g1[0], z + g1[1] + inset], [x - gx, g1[0], z + g1[1] + inset], "ink");
  // the roof, from its lip back to the box body
  setMat("cab.body");
  const top = rows[rows.length - 1] as [number, number];
  const back: V3[] = [
    [x + w, top[0], z + 1.75],
    [x - w, top[0], z + 1.75],
  ];
  poly([...plan.map((c) => at(c, top)), ...back].reverse(), "light");
  // the sides: their front edge following the face's section round the corner, the door glass high in each
  for (const s of [-1, 1]) {
    const side: V3[] = rows.map((r): V3 => [x + s * w, r[0], z + r[1] + 0.2]);
    side.push([x + s * w, top[0], z + 1.75], [x + s * w, 0.55, z + 1.75]);
    setMat("cab.body");
    poly(side, "mid");
    setMat("cab.glass");
    quad([x + s * (w + 0.004), 1.62, z + 0.62], [x + s * (w + 0.004), 1.62, z + 1.45], [x + s * (w + 0.004), 2.42, z + 1.45], [x + s * (w + 0.004), 2.42, z + 0.82], "ink");
  }
  // the wipers parked along the screen's foot, each on its arm from a pivot in the cowl
  setMat("cab.wiper");
  const onScreen = (px: number, py: number): V3 => {
    const t = (py - g0[0]) / (g1[0] - g0[0]);
    return [x + px, py, z + g0[1] + t * (g1[1] - g0[1]) - 0.025];
  };
  for (const s of [-1, 1]) {
    rod(onScreen(s * 0.08, 1.52), onScreen(s * 0.92, 1.6), 2.4);
    rod(onScreen(s * 0.55, 1.5), onScreen(s * 0.5, 1.56), 3);
  }
  // the mirrors: an arm out from each door's top, a tall glass on it, a small one under on a second arm
  setMat("cab.mirror.arm");
  for (const s of [-1, 1]) {
    const root: V3 = [x + s * w, 2.42, z + 0.42];
    const out: V3 = [x + s * 1.52, 2.46, z + 0.05];
    rod(root, out, 2.4);
    rod([x + s * w, 1.85, z + 0.4], [x + s * 1.52, 1.8, z + 0.05], 2);
    rod(out, [x + s * 1.52, 1.65, z + 0.05], 2);
    setMat("cab.mirror");
    box([x + s * 1.52 - 0.1, x + s * 1.52 + 0.1], [1.95, 2.44], [z - 0.02, z + 0.06], "ink");
    box([x + s * 1.52 - 0.09, x + s * 1.52 + 0.09], [1.6, 1.82], [z - 0.02, z + 0.05], "ink");
    setMat("cab.mirror.arm");
  }
  // the bumper: chrome, a band of light along its upper face, a dark lip under it
  setMat("cab.chrome");
  box([x - 1.22, x + 1.22], [0.34, 0.6], [z - 0.14, z + 0.05], "mid");
  // painted chrome: a white band of the sky along the top, the dark road seen in its middle, a thin light at its foot
  // (either side of the number plate, which stands on the bumper's face)
  const band = (y0: number, y1: number) => {
    for (const [a, b] of [
      [-1.2, -0.2],
      [0.2, 1.2],
    ] as const) {
      quad([x + a, y0, z - 0.152], [x + b, y0, z - 0.152], [x + b, y1, z - 0.152], [x + a, y1, z - 0.152], "paper");
    }
  };
  setMat("cab.chrome.hi");
  band(0.515, 0.565);
  band(0.36, 0.372);
  setMat("cab.chrome.lo");
  band(0.41, 0.465);
  setMat("cab.dark");
  box([x - 1.2, x + 1.2], [0.28, 0.34], [z - 0.12, z + 0.05], "ink");
  // the grille: a chrome frame, its bars each with a lit top, the dark behind them
  setMat("cab.dark");
  quad([x - 0.7, 0.72, z - 0.012], [x + 0.7, 0.72, z - 0.012], [x + 0.7, 1.18, z - 0.012], [x - 0.7, 1.18, z - 0.012], "ink");
  setMat("cab.chrome");
  for (const [x0, x1, y0, y1] of [
    [-0.74, 0.74, 1.16, 1.21],
    [-0.74, 0.74, 0.69, 0.74],
    [-0.74, -0.69, 0.69, 1.21],
    [0.69, 0.74, 0.69, 1.21],
  ] as const) {
    box([x + x0, x + x1], [y0, y1], [z - 0.045, z], "mid");
  }
  for (let y = 0.79; y < 1.15; y += 0.08) {
    setMat("cab.chrome");
    box([x - 0.69, x + 0.69], [y, y + 0.03], [z - 0.04, z - 0.012], "mid");
    setMat("cab.chrome.hi");
    quad([x - 0.68, y + 0.03, z - 0.041], [x + 0.68, y + 0.03, z - 0.041], [x + 0.68, y + 0.03, z - 0.02], [x - 0.68, y + 0.03, z - 0.02], "paper");
    quad([x - 0.68, y + 0.022, z - 0.0415], [x + 0.68, y + 0.022, z - 0.0415], [x + 0.68, y + 0.03, z - 0.0415], [x - 0.68, y + 0.03, z - 0.0415], "paper");
  }
  setMat(was);
};

/** The truck's extras: its cab built round, at the place the page's truck stands. */
export const truckExtras = () => {
  cabOver(0, truckSetCab(0.5).z);
};
