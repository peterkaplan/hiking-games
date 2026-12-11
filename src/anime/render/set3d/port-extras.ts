import { light3, setMat } from "../town";
import { box, decal, rod } from "./room-kit";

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
