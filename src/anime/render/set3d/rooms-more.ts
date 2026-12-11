import { rng, TAU } from "../../engine/util";
import { lens, light3, setMat, type V3 } from "../town";
import {
  ball,
  box,
  column,
  decal,
  drum,
  type Hole,
  headOf,
  holeOutline,
  lathe,
  level,
  poly,
  quad,
  type Room,
  reveal,
  rod,
  wallWithHoles,
  wallX,
  wallZ,
} from "./room-kit";

/**
 * The rooms of the other series, which backgrounds.ts paints flat in screen
 * space: each built in metres where the 2D picture puts its pieces, near
 * enough, and whole enough to be seen from anywhere near the lens.
 */

// ---------------------------------------------------------------- shared pieces

/** The outline of an opening as a path on a canvas `k` pixels a metre, its top-left at the opening's left side and its top. */
const holePath = (g: CanvasRenderingContext2D, h: Hole, k: number) => {
  const pts = holeOutline(h, 0);
  const top = Math.max(...pts.map((p) => p[1]));
  g.beginPath();
  for (const p of pts) {
    g.lineTo((p[0] - h.x0) * k, (top - p[1]) * k);
  }
  g.closePath();
  return top;
};

/** Glass in an opening of a wall across the view, `deep` behind its face: a picture painted inside the opening's outline. */
const glassIn = (h: Hole, z: number, paint: (g: CanvasRenderingContext2D, w: number, hh: number) => void) => {
  const pts = holeOutline(h, z);
  const top = Math.max(...pts.map((p) => p[1]));
  const w = h.x1 - h.x0;
  const tall = top - h.y0;
  decal([h.x0, top, z], [w, 0, 0], [0, -tall, 0], (g, pw, ph) => {
    const k = pw / w;
    g.save();
    holePath(g, h, k);
    g.clip();
    paint(g, pw, ph);
    g.restore();
  });
};

/** A frame of four bars round a rectangle on a wall across the view, `t` thick and standing `out` proud of z. */
const frameZ = (x0: number, x1: number, y0: number, y1: number, z: number, t: number, out: number) => {
  box([x0 - t, x1 + t], [y0 - t, y0], [z - out, z], "mid");
  box([x0 - t, x1 + t], [y1, y1 + t], [z - out, z], "mid");
  box([x0 - t, x0], [y0, y1], [z - out, z], "mid");
  box([x1, x1 + t], [y0, y1], [z - out, z], "mid");
};

/** A rod along each edge of an outline. */
const rodsAlong = (pts: V3[], px = 2, closed = true) => {
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i += 1) {
    rod(pts[i] as V3, pts[(i + 1) % pts.length] as V3, px);
  }
};

/** A candle on a stand: the stand, the wax, the flame and its light. */
const candle = (x: number, z: number, h: number, wax = 0.22, rad = 0.03) => {
  setMat("candle.stand");
  rod([x, 0, z], [x, h, z], 2);
  box([x - 0.07, x + 0.07], [0, 0.03], [z - 0.07, z + 0.07], "mid");
  box([x - 0.06, x + 0.06], [h - 0.02, h], [z - 0.06, z + 0.06], "mid");
  setMat("candle");
  drum(x, z, rad, h, h + wax, "paper");
  setMat("candle.flame");
  box([x - 0.012, x + 0.012], [h + wax + 0.005, h + wax + 0.05], [z - 0.012, z + 0.012], "paper");
  light3([x, h + wax + 0.04, z], "candle");
};

/** Cloth hung in pleats between x0 and x1 at depth z, its top at `top` and its hem at hem(x). */
const pleats = (x0: number, x1: number, z: number, top: number, hem: (x: number) => number, n: number, depth = 0.1) => {
  for (let i = 0; i < n; i += 1) {
    const a = x0 + ((x1 - x0) * i) / n;
    const b = x0 + ((x1 - x0) * (i + 1)) / n;
    const za = z + (i % 2) * depth;
    const zb = z + ((i + 1) % 2) * depth;
    quad([a, hem(a), za], [b, hem(b), zb], [b, top, zb], [a, top, za], i % 2 === 0 ? "mid" : "dark");
  }
};

// ---------------------------------------------------------------- the ballroom

/** Night sky behind glazing bars: the ballroom's windows. */
const nightWindow = (seed: string) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#1c2a6b");
  sky.addColorStop(1, "#7a6fc0");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const r = rng(seed);
  g.fillStyle = "#ffffff";
  for (let s = 0; s < 14; s += 1) {
    g.globalAlpha = 0.4 + 0.6 * r();
    g.fillRect(w * 0.08 + r() * w * 0.84, h * 0.1 + r() * h * 0.6, 3, 3);
  }
  g.globalAlpha = 1;
  g.strokeStyle = "#e9c877";
  g.lineWidth = Math.max(3, w * 0.03);
  g.beginPath();
  g.moveTo(w / 2, 0);
  g.lineTo(w / 2, h);
  for (const k of [0.36, 0.58, 0.8]) {
    g.moveTo(0, h * k);
    g.lineTo(w, h * k);
  }
  g.stroke();
};

/** A chandelier of three gold tiers, candles round each, hung from the ceiling at `top`. */
const chandelier = (x: number, y: number, z: number, s: number, top: number) => {
  setMat("chandelier");
  rod([x, y + 0.1 * s, z], [x, top, z], 2);
  for (let tier = 0; tier < 3; tier += 1) {
    const r = (0.5 - tier * 0.12) * s;
    const ty = y - tier * 0.18 * s;
    setMat("chandelier");
    drum(x, z, r, ty - 0.04 * s, ty, "light");
    setMat("chandelier.candle");
    const n = 7 - tier * 2;
    for (let i = 0; i < n * 2; i += 1) {
      const a = (i / (n * 2)) * TAU;
      const cx = x + Math.cos(a) * r * 0.92;
      const cz = z + Math.sin(a) * r * 0.92;
      box([cx - 0.018 * s, cx + 0.018 * s], [ty, ty + 0.08 * s], [cz - 0.018 * s, cz + 0.018 * s], "paper");
    }
  }
  light3([x, y - 0.1 * s, z], "chandelier", s);
};

/** The ballroom by night: cream and gold, tall arched windows full of stars, crimson drapes, two chandeliers ablaze over a polished floor. */
const ballroom: Room = () => {
  lens(540);
  const back = 12;
  const roof = 10;
  setMat("floor");
  level(-10, 10, -8, back, 0, "light");
  const holes: Hole[] = [-2.6, 0, 2.6].map((x) => ({ x0: x - 0.6, x1: x + 0.6, y0: 0.9, y1: 4.3, head: "round" as const }));
  setMat("wall");
  wallWithHoles(-10, 10, 0, roof, back, holes, "light");
  for (const s of [-1, 1]) {
    wallX(s * 10, -8, back, 0, roof, "light");
  }
  wallZ(-10, 10, 0, roof, -8, "light");
  setMat("ceiling");
  level(-10, 10, -8, back, roof, "mid");
  for (const [i, h] of holes.entries()) {
    setMat("wall.reveal");
    reveal(h, back, 0.45, "mid");
    setMat("window");
    glassIn(h, back + 0.3, nightWindow(`ball${i}`));
    setMat("window.gold");
    rodsAlong(holeOutline(h, back - 0.02), 3);
  }
  // pillars between the windows, gold at the foot and the head
  for (const x of [-3.9, -1.3, 1.3, 3.9]) {
    column(x, back - 0.45, 0.28, 8.6, "pillar");
  }
  setMat("cornice");
  box([-10, 10], [8.6, 9.0], [back - 0.35, back], "light");
  box([-10, 10], [0.0, 0.25], [back - 0.08, back], "mid");
  // crimson drapes swagged back at either side
  setMat("drape");
  for (const s of [-1, 1]) {
    const inner = 0.95;
    const outer = 3.4;
    pleats(s < 0 ? -outer : inner, s < 0 ? -inner : outer, 6, roof, (x) => {
      const k = (Math.abs(x) - inner) / (outer - inner);
      return 2.7 - Math.sqrt(k) * 2.5;
    }, 14, 0.12);
  }
  chandelier(-1.1, 3.1, 7, 0.85, roof);
  chandelier(1.45, 4.2, 10.5, 1.05, roof);
};

// ---------------------------------------------------------------- the office

/** The city at three in the morning through the glass: towers, a few lit floors. */
const cityNight = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0a1230");
  sky.addColorStop(1, "#1a2858");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const r = rng("office-city");
  for (let i = 0; i < 26; i += 1) {
    const bw = w * (0.03 + r() * 0.06);
    const bx = r() * w;
    const bh = h * (0.25 + r() * 0.6);
    g.fillStyle = r() > 0.5 ? "#0e1a44" : "#121f4c";
    g.fillRect(bx, h - bh, bw, bh);
    for (let n = 0; n < 18; n += 1) {
      if (r() > 0.5) {
        g.fillStyle = r() > 0.5 ? "#ffd98a" : "#9fd0ff";
        g.globalAlpha = 0.4 + r() * 0.5;
        g.fillRect(bx + r() * (bw - 6), h - bh + r() * (bh - 6), 5, 4);
        g.globalAlpha = 1;
      }
    }
  }
};

/** The office at 3:07 a.m.: a wall of glass onto the city, one strip light on, a monitor's glare, cans of energy drink. */
const office: Room = () => {
  lens(540);
  const back = 6;
  const roof = 3.3;
  setMat("floor");
  level(-6, 6, -4, back, 0, "dark");
  setMat("wall");
  wallZ(-6, 6, 0, 0.75, back, "dark");
  wallZ(-6, 6, 2.75, roof, back, "dark");
  wallZ(-6, -4.2, 0.75, 2.75, back, "dark");
  wallZ(4.2, 6, 0.75, 2.75, back, "dark");
  for (const s of [-1, 1]) {
    wallX(s * 6, -4, back, 0, roof, "dark");
  }
  wallZ(-6, 6, 0, roof, -4, "dark");
  setMat("city");
  decal([-4.2, 2.75, back + 0.08], [8.4, 0, 0], [0, -2, 0], cityNight, 120);
  setMat("frame");
  for (let i = -4; i <= 4; i += 1) {
    const x = i * 1.05;
    box([x - 0.05, x + 0.05], [0.75, 2.75], [back - 0.06, back], "dark");
  }
  box([-4.2, 4.2], [0.7, 0.78], [back - 0.08, back], "dark");
  box([-4.2, 4.2], [2.72, 2.8], [back - 0.08, back], "dark");
  setMat("ceiling");
  level(-6, 6, -4, back, roof, "dark");
  for (let i = -1; i <= 1; i += 1) {
    setMat(i === 0 ? "strip" : "strip.off");
    box([i * 1.0 - 0.45, i * 1.0 + 0.45], [roof - 0.04, roof], [3.9, 4.06], i === 0 ? "paper" : "dark");
  }
  light3([0, roof - 0.15, 4], "strip");
  // the desk, the monitor, the cans
  setMat("desk");
  box([-1.6, 1.6], [0.72, 0.76], [1.9, 2.75], "dark");
  box([-1.6, 1.6], [0.05, 0.72], [2.7, 2.75], "dark");
  setMat("monitor");
  rod([-0.47, 0.76, 2.6], [-0.47, 0.84, 2.6], 2);
  box([-0.62, -0.32], [0.76, 0.78], [2.52, 2.68], "dark");
  box([-0.78, -0.16], [0.82, 1.18], [2.55, 2.6], "dark");
  setMat("screen");
  decal([-0.75, 1.15, 2.545], [0.56, 0, 0], [0, -0.3, 0], (g, w, h) => {
    g.fillStyle = "#bfeaff";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2b3b78";
    const r = rng("rows");
    for (let row = 0; row < 8; row += 1) {
      g.fillRect(w * 0.05, h * (0.08 + row * 0.11), w * (0.3 + r() * 0.55), h * 0.045);
    }
  });
  light3([-0.47, 1.0, 2.35], "monitor");
  for (let i = 0; i < 4; i += 1) {
    setMat(i % 2 === 0 ? "can.red" : "can.green");
    drum(0.25 + i * 0.075, 2.42 + (i % 2) * 0.04, 0.03, 0.76, 0.88 + (i % 2) * 0.02, "mid");
  }
  // the clock hung in front of the glass
  setMat("clock");
  rod([0.8, 2.66, 5.9], [0.8, roof, 5.9], 1);
  box([0.43, 1.17], [2.36, 2.66], [5.86, 5.94], "dark");
  setMat("clock.face");
  decal([0.45, 2.64, 5.855], [0.7, 0, 0], [0, -0.26, 0], (g, w, h) => {
    g.fillStyle = "#12172e";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ff4d4d";
    g.font = `700 ${Math.round(h * 0.78)}px ui-monospace, Menlo, monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("3:07", w / 2, h * 0.55);
  }, 400);
};

// ---------------------------------------------------------------- the classroom

/** An afternoon sky through a classroom window: clouds, the top of a tree. */
const schoolSky = (seed: number) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.1, "#a9d4f2");
  sky.addColorStop(0.6, "#eef8ff");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const r = rng(`cls${seed}`);
  g.fillStyle = "#ffffff";
  for (let c = 0; c < 2; c += 1) {
    const cx = r() * w;
    const cy = h * (0.18 + c * 0.22);
    for (const [dx, rr] of [[-0.22, 0.14], [0, 0.2], [0.24, 0.15]] as const) {
      g.beginPath();
      g.ellipse(cx + dx * w, cy, rr * w * 1.3, rr * w * 0.7, 0, 0, TAU);
      g.fill();
    }
  }
  g.fillStyle = "#86b48a";
  for (let leaf = 0; leaf < 5; leaf += 1) {
    g.beginPath();
    g.arc((leaf / 4) * w, h - h * 0.1 - r() * h * 0.15, w * 0.3, 0, TAU);
    g.fill();
  }
};

/** Chalk on the board. */
const chalkBoard = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "#2f4a40";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(240,240,232,0.85)";
  g.lineWidth = Math.max(2, h * 0.012);
  const r = rng("chalk");
  for (let row = 0; row < 5; row += 1) {
    const y = h * (0.15 + row * 0.15);
    let x = w * 0.06;
    g.beginPath();
    g.moveTo(x, y);
    const end = w * (0.3 + r() * 0.55);
    while (x < end) {
      x += w * 0.012;
      g.lineTo(x, y + Math.sin(x * 0.2 + row) * h * 0.02);
    }
    g.stroke();
  }
};

/** A pupil's desk and the chair in front of it. */
const desk = (x: number, z: number) => {
  setMat("desk.top");
  box([x - 0.3, x + 0.3], [0.68, 0.71], [z - 0.22, z + 0.22], "light");
  setMat("desk.metal");
  box([x - 0.28, x + 0.28], [0.56, 0.6], [z - 0.2, z + 0.2], "dark");
  for (const [dx, dz] of [[-0.27, -0.19], [0.27, -0.19], [-0.27, 0.19], [0.27, 0.19]] as const) {
    rod([x + dx, 0, z + dz], [x + dx, 0.68, z + dz], 2);
  }
  const cz = z - 0.55;
  setMat("chair");
  box([x - 0.2, x + 0.2], [0.42, 0.45], [cz - 0.19, cz + 0.19], "mid");
  box([x - 0.2, x + 0.2], [0.6, 0.85], [cz - 0.21, cz - 0.19], "mid");
  setMat("desk.metal");
  for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]] as const) {
    rod([x + dx, 0, cz + dz], [x + dx, 0.42, cz + dz], 2);
  }
  rod([x - 0.18, 0.45, cz - 0.2], [x - 0.18, 0.6, cz - 0.2], 2);
  rod([x + 0.18, 0.45, cz - 0.2], [x + 0.18, 0.6, cz - 0.2], 2);
};

/** The classroom in the afternoon: the window wall ahead, the blackboard on the front wall at the left, boards underfoot, sun laid across them. */
const classroom: Room = () => {
  lens(540);
  const back = 7;
  const roof = 3.3;
  const left = -1.4;
  const right = 6;
  setMat("floor");
  level(left, right, -3, back, 0, "light");
  const holes: Hole[] = [0.25, 1.45, 2.65, 3.85].map((x) => ({ x0: x - 0.5, x1: x + 0.5, y0: 0.85, y1: 2.55 }));
  setMat("wall");
  wallWithHoles(left, right, 0, roof, back, holes, "light");
  wallX(left, -3, back, 0, roof, "mid");
  wallX(right, -3, back, 0, roof, "light");
  wallZ(left, right, 0, roof, -3, "light");
  setMat("ceiling");
  level(left, right, -3, back, roof, "light");
  box([left, right], [roof - 0.08, roof], [back - 0.08, back], "mid");
  for (const [i, h] of holes.entries()) {
    setMat("wall");
    reveal(h, back, 0.22, "mid");
    setMat("glass");
    glassIn(h, back + 0.18, schoolSky(i));
    setMat("frame");
    frameZ(h.x0, h.x1, h.y0, h.y1, back + 0.05, 0.05, 0.06);
    box([(h.x0 + h.x1) / 2 - 0.025, (h.x0 + h.x1) / 2 + 0.025], [h.y0, h.y1], [back + 0.03, back + 0.08], "mid");
    const ty = h.y1 - (h.y1 - h.y0) * 0.36;
    box([h.x0, h.x1], [ty - 0.025, ty + 0.025], [back + 0.03, back + 0.08], "mid");
    box([h.x0 - 0.12, h.x1 + 0.12], [h.y0 - 0.06, h.y0], [back - 0.1, back + 0.02], "mid");
  }
  // panelling round the room under the windows
  setMat("panel");
  box([left, right], [0, 0.8], [back - 0.02, back], "mid");
  box([left, left + 0.02], [0, 0.8], [-3, back], "mid");
  setMat("frame");
  box([left, right], [0.8, 0.84], [back - 0.05, back], "mid");
  box([left, left + 0.05], [0.8, 0.84], [-3, back], "mid");
  // the blackboard on the front wall, its frame and chalk tray
  setMat("board.frame");
  box([left, left + 0.04], [0.92, 2.22], [3.5, 6.7], "mid");
  box([left, left + 0.1], [0.9, 0.94], [3.5, 6.7], "mid");
  setMat("board");
  decal([left + 0.045, 2.16, 3.58], [0, 0, 3.04], [0, -1.18, 0], chalkBoard, 200);
  // a row of desks along the windows
  for (let i = 0; i < 5; i += 1) {
    desk(-0.3 + i * 0.95, 6.3);
  }
};

// ---------------------------------------------------------------- the courtyard

/** The tower clock's face: twelve marks, two hands. */
const clockFace = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2;
  g.fillStyle = "#6a4c54";
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
  g.fillStyle = "#fffaf0";
  g.beginPath();
  g.arc(cx, cy, r * 0.9, 0, TAU);
  g.fill();
  g.strokeStyle = "#3a2c44";
  g.lineWidth = r * 0.05;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68);
    g.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
    g.stroke();
  }
  g.lineCap = "round";
  g.lineWidth = r * 0.08;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx, cy - r * 0.62);
  g.moveTo(cx, cy);
  g.lineTo(cx + r * 0.38, cy + r * 0.23);
  g.stroke();
};

/** A cherry tree in blossom. */
const blossomTree = (x: number, z: number, s: number) => {
  setMat("trunk");
  drum(x, z, 0.22 * s, 0, 3.4 * s, "dark");
  setMat("blossom");
  for (const [dx, dy, dz, r] of [
    [-1.1, 4.4, 0, 1.6],
    [0, 5.4, 0.3, 1.9],
    [1.1, 4.5, -0.2, 1.6],
    [0, 4.1, -0.8, 1.7],
    [0.2, 4.6, 1, 1.5],
  ] as const) {
    ball([x + dx * s, dy * s, z + dz * s], r * s, 0.82, "mid", 12);
  }
};

/** The academy courtyard under the old clock tower: cream walls, maroon trim, a bell in the belfry, cherry trees, a spring sky. */
const courtyard: Room = () => {
  lens(540);
  const face = 37;
  setMat("ground");
  level(-50, 50, -12, 46, 0, "mid");
  setMat("path");
  poly(
    [
      [-0.9, 0.004, face],
      [0.9, 0.004, face],
      [2.6, 0.004, -12],
      [-2.6, 0.004, -12],
    ],
    "light"
  );
  // the school's long wings behind the tower
  const wing = 46;
  setMat("school");
  wallZ(-50, 50, 0, 9, wing, "light");
  setMat("school.trim");
  box([-50, 50], [8.6, 9.2], [wing - 0.4, wing], "mid");
  setMat("school.roof");
  poly(
    [
      [-50, 9.2, wing - 0.4],
      [50, 9.2, wing - 0.4],
      [50, 12, wing + 4],
      [-50, 12, wing + 4],
    ],
    "mid"
  );
  setMat("school.window");
  for (let i = -20; i <= 20; i += 1) {
    const x = i * 2.4;
    if (Math.abs(x) < 4) {
      continue;
    }
    for (const y of [2.2, 5.4]) {
      poly(
        [
          [x - 0.6, y, wing - 0.02],
          [x + 0.6, y, wing - 0.02],
          [x + 0.6, y + 1.6, wing - 0.02],
          [x - 0.6, y + 1.6, wing - 0.02],
        ],
        "dark"
      );
    }
  }
  // the tower: its walls, the belfry cut through the front, the clock, the door, the roof
  const half = 2.4;
  const top = 17;
  const belfry: Hole = { x0: -1.3, x1: 1.3, y0: 12.6, y1: 14.2, head: "round" };
  setMat("tower");
  wallWithHoles(-half, half, 0, top, face, [belfry], "light");
  for (const s of [-1, 1]) {
    wallX(s * half, face, face + 4, 0, top, "mid");
  }
  wallZ(-half, half, 0, top, face + 4, "mid");
  setMat("belfry");
  reveal(belfry, face, 1.6, "dark");
  wallZ(-1.3, 1.3, 12.6, 15.5, face + 1.6, "dark");
  setMat("tower.trim");
  box([-half - 0.25, half + 0.25], [11.8, 12.2], [face - 0.2, face + 4.2], "mid");
  box([-half - 0.25, half + 0.25], [top - 0.2, top + 0.2], [face - 0.2, face + 4.2], "mid");
  setMat("tower.roof");
  const apex: V3 = [0, top + 6, face + 2];
  const c: V3[] = [
    [-half - 0.3, top + 0.2, face - 0.3],
    [half + 0.3, top + 0.2, face - 0.3],
    [half + 0.3, top + 0.2, face + 4.3],
    [-half - 0.3, top + 0.2, face + 4.3],
  ];
  for (let i = 0; i < 4; i += 1) {
    poly([c[i] as V3, c[(i + 1) % 4] as V3, apex], "mid");
  }
  setMat("finial");
  ball([0, top + 6.3, face + 2], 0.3, 1, "light", 10);
  // the bell, still, on its yoke
  setMat("bell.yoke");
  box([-1.0, 1.0], [15.05, 15.2], [face + 0.7, face + 0.9], "dark");
  setMat("bell");
  lathe(
    0,
    face + 0.8,
    [
      [0.05, 15.05],
      [0.28, 14.98],
      [0.38, 14.7],
      [0.44, 14.2],
      [0.62, 13.72],
      [0.7, 13.6],
      [0.001, 13.6],
    ],
    "light",
    18
  );
  setMat("clock");
  decal([-1.5, 11.3, face - 0.03], [3, 0, 0], [0, -3, 0], clockFace, 160);
  setMat("tower.door");
  const door: Hole = { x0: -0.8, x1: 0.8, y0: 0, y1: 1.9, head: "round" };
  poly(holeOutline(door, face - 0.02), "dark");
  // cherry trees either side
  blossomTree(-6.8, 30, 1);
  blossomTree(6.6, 31, 1.05);
};

// ---------------------------------------------------------------- the cathedral, the funeral, the coffin

const GLASS = ["#c8433a", "#2f5fb8", "#e0a92e", "#3a9c78", "#7a4ab0", "#d9742e"];

/** The great window's coloured glass: panes coloured round the border, pale inside, a figure with open arms and a gold halo. */
const stainedGlass = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#bfe4ff");
  sky.addColorStop(0.6, "#f4fbff");
  sky.addColorStop(1, "#fff4d6");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const r = rng("glass");
  const cols = 6;
  const rows = 13;
  const pw = w / cols;
  const ph = h / rows;
  for (let cx = 0; cx < cols; cx += 1) {
    for (let cy = 0; cy < rows; cy += 1) {
      g.fillStyle = GLASS[Math.floor(r() * GLASS.length)] ?? "#c8433a";
      const edge = cx === 0 || cx === cols - 1 || cy < 2 || cy > rows - 3;
      g.globalAlpha = edge ? 0.78 : 0.3 + 0.3 * r();
      g.fillRect(cx * pw, cy * ph, pw + 1, ph + 1);
    }
  }
  g.globalAlpha = 1;
  g.fillStyle = "rgba(255,250,232,0.92)";
  g.beginPath();
  g.ellipse(w / 2, h * 0.3, w * 0.09, w * 0.11, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.moveTo(w * 0.12, h * 0.42);
  g.quadraticCurveTo(w / 2, h * 0.35, w * 0.88, h * 0.42);
  g.lineTo(w * 0.74, h);
  g.lineTo(w * 0.26, h);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(240,190,80,0.9)";
  g.lineWidth = w * 0.028;
  g.beginPath();
  g.arc(w / 2, h * 0.3, w * 0.17, 0, TAU);
  g.stroke();
  g.strokeStyle = "#6f5f8f";
  g.lineWidth = Math.max(2, w * 0.01);
  for (let cx = 1; cx < cols; cx += 1) {
    g.beginPath();
    g.moveTo(cx * pw, 0);
    g.lineTo(cx * pw, h);
    g.stroke();
  }
  for (let cy = 1; cy < rows; cy += 1) {
    g.beginPath();
    g.moveTo(0, cy * ph);
    g.lineTo(w, cy * ph);
    g.stroke();
  }
};

/** A white lily seen from above, for a mourning banner. */
const lilyMark = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  g.fillStyle = "#f4f0ff";
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    g.beginPath();
    g.moveTo(x + Math.cos(a - 0.35) * r * 0.25, y + Math.sin(a - 0.35) * r * 0.25);
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    g.lineTo(x + Math.cos(a + 0.35) * r * 0.25, y + Math.sin(a + 0.35) * r * 0.25);
    g.closePath();
    g.fill();
  }
  g.fillStyle = "#e0b84a";
  g.beginPath();
  g.arc(x, y, r * 0.16, 0, TAU);
  g.fill();
};

/** A lily lying on the lid: six petals, flat, and its leaves. */
const lily = (x: number, y: number, z: number, r: number, turn: number) => {
  setMat("lily.leaf");
  for (const a of [turn + 0.6, turn + 3.4]) {
    poly(
      [
        [x, y, z],
        [x + Math.cos(a - 0.25) * r * 1.2, y, z + Math.sin(a - 0.25) * r * 1.2],
        [x + Math.cos(a) * r * 1.9, y, z + Math.sin(a) * r * 1.9],
        [x + Math.cos(a + 0.25) * r * 1.2, y, z + Math.sin(a + 0.25) * r * 1.2],
      ],
      "mid"
    );
  }
  setMat("lily");
  for (let i = 0; i < 6; i += 1) {
    const a = turn + (i / 6) * TAU;
    poly(
      [
        [x, y + 0.012, z],
        [x + Math.cos(a - 0.4) * r * 0.45, y + 0.02, z + Math.sin(a - 0.4) * r * 0.45],
        [x + Math.cos(a) * r, y + 0.04, z + Math.sin(a) * r],
        [x + Math.cos(a + 0.4) * r * 0.45, y + 0.02, z + Math.sin(a + 0.4) * r * 0.45],
      ],
      "paper"
    );
  }
  setMat("lily.heart");
  box([x - r * 0.12, x + r * 0.12], [y + 0.015, y + 0.045], [z - r * 0.12, z + r * 0.12], "light");
};

/** The casket on its draped bier, lilies on the lid, its long side to the lens. */
const casket = (cx: number, z: number) => {
  const half = 1.05;
  const z0 = z - 0.33;
  const z1 = z + 0.33;
  setMat("bier");
  box([cx - 1.25, cx + 1.25], [0.52, 0.56], [z0 - 0.2, z1 + 0.2], "mid");
  pleats(cx - 1.25, cx + 1.25, z0 - 0.22, 0.56, () => 0.02, 22, 0.04);
  setMat("bier.trim");
  rod([cx - 1.25, 0.54, z0 - 0.24], [cx + 1.25, 0.54, z0 - 0.24], 2);
  setMat("casket");
  box([cx - half, cx + half], [0.56, 1.02], [z0, z1], "mid");
  setMat("casket.lid");
  box([cx - half - 0.03, cx + half + 0.03], [1.02, 1.12], [z0 - 0.03, z1 + 0.03], "mid");
  box([cx - half + 0.08, cx + half - 0.08], [1.12, 1.2], [z0 + 0.06, z1 - 0.06], "mid");
  setMat("casket.gold");
  rod([cx - half + 0.12, 0.78, z0 - 0.05], [cx + half - 0.12, 0.78, z0 - 0.05], 3);
  for (const k of [-0.75, -0.25, 0.25, 0.75]) {
    box([cx + k * half - 0.03, cx + k * half + 0.03], [0.74, 0.82], [z0 - 0.06, z0], "light");
  }
  box([cx - half - 0.03, cx + half + 0.03], [1.0, 1.02], [z0 - 0.035, z0 - 0.02], "light");
  const r = rng("lilies");
  for (let i = 0; i < 7; i += 1) {
    lily(cx - 0.7 + i * 0.23 + (r() - 0.5) * 0.06, 1.2, z + (r() - 0.5) * 0.18, 0.09 + r() * 0.03, r() * TAU);
  }
};

type Nave = { mourning: boolean; bier: boolean; candles: "altar" | "bier" | "close" };

/** The nave: checkered floor and runner, an arcade either side, the vault, the great window over where the altar would be. */
const nave = (o: Nave) => {
  const apse = 18;
  const arc = 2.8;
  const aisle = 6;
  const spring = 5.2;
  const wallTop = 10;
  setMat("floor");
  level(-aisle, aisle, -8, apse, 0, "light");
  setMat("runner");
  level(-0.8, 0.8, -8, apse - 0.4, 0.004, "mid");
  setMat("runner.edge");
  for (const s of [-1, 1]) {
    level(s * 0.8, s * 0.86, -8, apse - 0.4, 0.005, "light");
  }
  // the arcade walls over the columns, the vault over the nave
  const piers = [-3, 3, 8.5, 14];
  for (const s of [-1, 1]) {
    for (const z of piers.slice(1)) {
      column(s * arc, z, 0.38, spring, "column");
    }
    setMat("arcade");
    const bays: [number, number][] = [
      [-8, -3],
      [-3, 3],
      [3, 8.5],
      [8.5, 14],
      [14, apse],
    ];
    for (const [za, zb] of bays) {
      const h: Hole = { x0: za + 0.38, x1: zb - 0.38, y0: 0, y1: spring, head: "pointed", rise: 2.2 };
      const head = headOf(h);
      poly([[s * arc, wallTop, za], [s * arc, spring, za], ...head.map(([hz, hy]): V3 => [s * arc, hy, hz]), [s * arc, spring, zb], [s * arc, wallTop, zb]], "light");
      setMat("arcade.soffit");
      for (let i = 0; i + 1 < head.length; i += 1) {
        const [az, ay] = head[i] as [number, number];
        const [bz, by] = head[i + 1] as [number, number];
        quad([s * arc - 0.3, ay, az], [s * arc - 0.3, by, bz], [s * arc + 0.3, by, bz], [s * arc + 0.3, ay, az], "mid");
      }
      setMat("arcade");
    }
    // the aisle beyond: its wall with tall blind arches, its low ceiling
    setMat("aisle");
    wallX(s * aisle, -8, apse, 0, 6, "mid");
    setMat("aisle.ceiling");
    poly(
      [
        [s * arc, 6, -8],
        [s * aisle, 6, -8],
        [s * aisle, 6, apse],
        [s * arc, 6, apse],
      ],
      "dark"
    );
    setMat("aisle.recess");
    for (const [za, zb] of bays.slice(1)) {
      const h: Hole = { x0: za + 1.2, x1: zb - 1.2, y0: 0.8, y1: 3.8, head: "pointed", rise: 1.3 };
      poly(holeOutline(h, 0).map(([hz, hy]): V3 => [s * (aisle - 0.02), hy, hz]), "dark");
    }
  }
  // the vault: a pointed barrel over the nave, ribs at each pier
  const vault: Hole = { x0: -arc, x1: arc, y0: 0, y1: wallTop, head: "pointed", rise: 3 };
  const curve = headOf(vault, 16);
  setMat("vault");
  for (let i = 0; i + 1 < curve.length; i += 1) {
    const [ax, ay] = curve[i] as [number, number];
    const [bx, by] = curve[i + 1] as [number, number];
    quad([ax, ay, -8], [bx, by, -8], [bx, by, apse], [ax, ay, apse], "light");
  }
  setMat("rib");
  for (const z of piers.slice(1)) {
    rodsAlong(
      curve.map(([cx, cy]): V3 => [cx * 0.98, cy - 0.06, z]),
      3,
      false
    );
  }
  // the end wall and its great window of coloured glass
  const win: Hole = { x0: -1.4, x1: 1.4, y0: 1.9, y1: 5.6, head: "pointed", rise: 1.9 };
  setMat("apse");
  wallWithHoles(-arc, arc, 0, wallTop, apse, [win], "light");
  poly([[-arc, wallTop, apse], ...curve.map(([cx, cy]): V3 => [cx, cy, apse]), [arc, wallTop, apse]], "light");
  for (const s of [-1, 1]) {
    wallZ(Math.min(s * arc, s * aisle), Math.max(s * arc, s * aisle), 0, 6, apse, "mid");
  }
  setMat("apse.reveal");
  reveal(win, apse, 0.6, "mid");
  setMat("glass");
  glassIn(win, apse + 0.45, stainedGlass);
  setMat("apse.trim");
  rodsAlong(holeOutline(win, apse - 0.04), 4);
  rodsAlong(holeOutline({ ...win, x0: -1.75, x1: 1.75, y0: 1.75, rise: 2.2 }, apse - 0.04), 4);
  box([-1.7, 1.7], [1.72, 1.9], [apse - 0.25, apse], "light");
  // banners on the inner columns
  for (const s of [-1, 1]) {
    const bx = s * (arc - 0.05);
    const bz = 13.5;
    setMat(o.mourning ? "banner.mourning" : "banner");
    poly(
      [
        [bx - 0.27, 4.85, bz],
        [bx + 0.27, 4.85, bz],
        [bx + 0.27, 2.55, bz],
        [bx, 2.2, bz],
        [bx - 0.27, 2.55, bz],
      ],
      "mid"
    );
    setMat(o.mourning ? "banner.mourning.edge" : "banner.gold");
    rodsAlong(
      [
        [bx - 0.27, 4.85, bz - 0.01],
        [bx + 0.27, 4.85, bz - 0.01],
        [bx + 0.27, 2.55, bz - 0.01],
        [bx, 2.2, bz - 0.01],
        [bx - 0.27, 2.55, bz - 0.01],
      ],
      2
    );
    if (o.mourning) {
      setMat("banner.lily");
      decal([bx - 0.2, 3.95, bz - 0.015], [0.4, 0, 0], [0, -0.4, 0], (g, w, h) => lilyMark(g, w / 2, h / 2, w * 0.45));
    } else {
      setMat("banner.gold");
      decal([bx - 0.1, 3.78, bz - 0.015], [0.2, 0, 0], [0, -0.2, 0], (g, w, h) => {
        g.fillStyle = "#f0c860";
        g.beginPath();
        g.arc(w / 2, h / 2, w * 0.45, 0, TAU);
        g.fill();
      });
    }
  }
  // candles before the window
  if (o.candles === "altar") {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        candle(s * (1.85 + i * 0.24), apse - 0.7 - i * 0.18, 0.9 + i * 0.14);
      }
    }
  } else {
    // tall candles round the bier: wide of it for the nave, close behind it for the coffin's close shot
    const stands: [number, number, number][] =
      o.candles === "close"
        ? [
            [0.97, 15.95, 1.25],
            [0.71, 16.65, 1.45],
          ]
        : [
            [1.75, 15.7, 1.25],
            [1.45, 16.4, 1.45],
          ];
    for (const [x, z, h] of stands) {
      candle(-x, z, h, 0.26, 0.035);
      candle(x, z, h, 0.26, 0.035);
    }
  }
  if (o.bier) {
    casket(0, 15.2);
  }
  // the day through the great window
  light3([0, 4, apse - 1.2], "window");
};

const cathedral: Room = () => {
  lens(540);
  nave({ mourning: false, bier: false, candles: "altar" });
};

const funeral: Room = () => {
  lens(540);
  nave({ mourning: true, bier: true, candles: "bier" });
};

/** The coffin up close: the funeral's nave, the lens a few paces from the bier and a little above the lid. */
const coffin: Room = () => {
  nave({ mourning: true, bier: true, candles: "close" });
  light3([0, 2.3, 12.6], "fill");
  lens(540, 0, 0, 10.4, 1.75);
};

// ---------------------------------------------------------------- the ward

/** Night through the ward's window: the town's lit windows, the moon. */
const wardNight = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "#1c2c50";
  g.fillRect(0, 0, w, h);
  const r = rng("ward-city");
  g.fillStyle = "#16223e";
  for (let i = 0; i < 8; i += 1) {
    const bw = w * (0.08 + r() * 0.12);
    const bx = r() * w;
    const bh = h * (0.25 + r() * 0.3);
    g.fillRect(bx, h - bh, bw, bh);
  }
  for (let i = 0; i < 26; i += 1) {
    g.fillStyle = r() > 0.4 ? "rgba(255,222,150,0.9)" : "rgba(160,200,255,0.7)";
    g.fillRect(w * 0.05 + r() * w * 0.88, h * 0.45 + r() * h * 0.5, w * 0.03, h * 0.035);
  }
  g.fillStyle = "#f4f0d8";
  g.beginPath();
  g.arc(w * 0.76, h * 0.2, w * 0.09, 0, TAU);
  g.fill();
};

/** A heart monitor's screen: the trace running green on black. */
const heartTrace = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "#10202c";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#5cf29a";
  g.lineWidth = Math.max(2, h * 0.03);
  g.beginPath();
  for (let i = 0; i <= 60; i += 1) {
    const k = i / 60;
    const beat = k > 0.55 && k < 0.65 ? Math.sin((k - 0.55) * Math.PI * 20) * h * 0.3 : 0;
    const x = w * (0.05 + k * 0.9);
    const y = h * 0.55 - beat;
    if (i === 0) {
      g.moveTo(x, y);
    } else {
      g.lineTo(x, y);
    }
  }
  g.stroke();
};

/** A hospital ward at night with the lights on low: pale teal walls, a dark window, a bed bay's curtain, a heart monitor. */
const ward: Room = () => {
  lens(540);
  const back = 6;
  const roof = 3.3;
  setMat("floor");
  level(-3.5, 3.5, -4, back, 0, "light");
  const win: Hole = { x0: 0.15, x1: 1.45, y0: 0.95, y1: 2.25 };
  setMat("wall");
  wallWithHoles(-3.5, 3.5, 0, roof, back, [win], "light");
  for (const s of [-1, 1]) {
    wallX(s * 3.5, -4, back, 0, roof, "light");
  }
  wallZ(-3.5, 3.5, 0, roof, -4, "light");
  reveal(win, back, 0.2, "light");
  setMat("glass");
  glassIn(win, back + 0.16, wardNight);
  setMat("frame");
  frameZ(win.x0, win.x1, win.y0, win.y1, back + 0.02, 0.06, 0.05);
  box([0.77, 0.83], [win.y0, win.y1], [back, back + 0.06], "paper");
  box([win.x0 - 0.15, win.x1 + 0.15], [win.y0 - 0.08, win.y0 - 0.02], [back - 0.12, back], "paper");
  setMat("skirting");
  box([-3.5, 3.5], [0, 0.12], [back - 0.02, back], "mid");
  for (const s of [-1, 1]) {
    box([Math.min(s * 3.5, s * 3.48), Math.max(s * 3.5, s * 3.48)], [0, 0.12], [-4, back], "mid");
  }
  setMat("ceiling");
  level(-3.5, 3.5, -4, back, roof, "light");
  setMat("strip");
  for (const x of [-0.85, 0.9]) {
    box([x - 0.12, x + 0.12], [roof - 0.04, roof], [0.4, 5.6], "paper");
    light3([x, roof - 0.2, 1.6], "strip");
    light3([x, roof - 0.2, 4.4], "strip");
  }
  // the bed bay's curtain on its rail
  setMat("rail");
  rod([-3.5, 2.55, 4.2], [-0.1, 2.55, 4.2], 2);
  rod([-0.1, 2.55, 4.2], [-0.1, roof, 4.2], 2);
  setMat("curtain");
  pleats(-3.5, -0.15, 4.2, 2.52, () => 0.22, 18, 0.1);
  // the monitor on its stand, the trace running
  setMat("stand");
  rod([0.75, 0, 4.6], [0.75, 1.06, 4.6], 2);
  box([0.5, 1.0], [0, 0.04], [4.55, 4.65], "mid");
  setMat("monitor");
  box([0.42, 1.08], [1.05, 1.5], [4.56, 4.66], "light");
  setMat("monitor.screen");
  decal([0.47, 1.45, 4.555], [0.56, 0, 0], [0, -0.35, 0], heartTrace, 400);
  light3([0.75, 1.25, 4.3], "monitor");
};

// ---------------------------------------------------------------- the voids

/** Gloom: a dark violet nowhere, a wet floor holding the little light there is. */
const gloom: Room = () => {
  lens(540);
  setMat("floor");
  level(-80, 80, -20, 300, 0, "dark");
};

/** Black: nothing at all. */
const black: Room = () => {
  lens(540);
  setMat("floor");
  level(-80, 80, -20, 300, 0, "ink");
};

export const MORE_ROOMS: Record<string, Room> = {
  ballroom,
  office,
  classroom,
  courtyard,
  cathedral,
  funeral,
  coffin,
  ward,
  gloom,
  black,
};
