import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  type Material,
  Matrix4,
  Mesh,
  Path,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { css, mixRgb, painting, pictureTexture, type Rgb, rand, rgbOf, shadeOf, tone, vary } from "./textures";
import { LAYER, type Lighting, type Paint, type PointLight, paint } from "./toon";

/**
 * The throne room of "My Skill Is Only [Repair]?!" built in metres, the same
 * hall the 2D set draws (fantasy.ts, HALL): 13 m across, 24 m from the doors
 * to the back wall, pillars every 4 m down both sides 4.4 m out, a crimson
 * carpet up the middle to a dais of three steps and the throne. Built for a
 * lens that can stand anywhere: the near end has the great doors under the
 * kingdom's arms, the side walls tall arched windows with tracery and a border
 * of stained glass that the sun comes in by, the roof a coffered vault.
 *
 * Painted as an anime background is: every surface in its own material and
 * colour from the library (ashlar walls over a panelled marble dado, polished
 * flags with a rose border and inlays, white fluted marble with gilded
 * capitals, a woven runner, royal blue banners and hanging with gold crests,
 * folds and fringe, a carved gilt throne in tufted velvet under a canopy), and
 * lit by design: the sun through the windows in warm pools carrying the
 * tracery and the glass's colours, a cool lilac shade, daylight from every
 * window falling off into the corners, darker up into the vault, candles.
 *
 * x runs across the hall (+x is the sunny side), y up, z from the doors (0)
 * to the back wall (24).
 */

/**
 * The pillars stand half a metre further from the doors than the round 4 m
 * bays: so the sun through the third window falls on Kaito's mark clear of the
 * pillar beside it and of the mullion's shadow, and his own shadow lies in the pool.
 */
export const HALL = { half: 6.5, back: 24, wall: 9.5, pillarX: 4.4, pillars: [4.5, 8.5, 12.5, 16.5, 20.5], windows: [2, 6, 10, 14, 18, 22], bays: [4, 8, 12, 16, 20], dais: 0.84 };

/** Toward the sun: the scene-light table's throne-room key (−0.62, 0.70, −0.35) in town.ts's frame, x flipped into this one. */
const SUN: [number, number, number] = [0.62, 0.7, -0.35];

/**
 * Daylight a window gives the room, as a soft fill. The wall a window is in faces away from it, so the fill
 * stands out in the room, where that window's light goes, and the window wall is left the darker wall with
 * bright openings in it (the contre-jour a painter keeps). On the sunny side it is the warm bounce off the
 * pools the sun lays on the floor (low, a few metres in and on toward the dais, where the pools fall); on
 * the far side the cooler sky through the openings, lighting the wall that faces them. Lighter low on each
 * wall, where it sees the bright floor, falling off up into the vault and into the corners.
 */
const windowLight = (side: number, z: number): PointLight =>
  side > 0
    ? { pos: [HALL.half - 2.6, 2.4, z + 1.6], color: [0.34, 0.32, 0.28], radius: 6.5 }
    : { pos: [-(HALL.half - 1.8), 3.2, z], color: [0.22, 0.24, 0.28], radius: 6.5 };

export const THRONE_LIGHT: Lighting = {
  sun: SUN,
  sunColor: [1.0, 0.95, 0.85],
  // the set's shade leans a cool blue-teal against the warm sun (the figures keep the table's lilac): the light
  // ratio is a painter's, a strong key over a lower ambient, so lit cream reaches near white and shade is a colour
  shade: [0.72, 0.78, 0.88],
  // indoors the "sky" over a surface is the cream vault and the walls, not the blue: near neutral, a breath cool;
  // the bounce off the floor and the carpet only a little warm
  sky: [0.99, 1.0, 1.03],
  bounce: [1.03, 1.0, 0.95],
  haze: [0xea / 255, 0xdf / 255, 0xcf / 255],
  hazeDensity: 1 / 80,
  hazeDistance: 80,
  shafts: 0.05,
  shaftTop: 11,
  centre: [0, 6, 12],
  half: 17,
  sunStrength: 0.7,
  ambient: 0.6,
  // the shade takes enough of its blue-teal to read as a colour; shadows keep their own colour under it
  shadeChroma: 1,
  shadeSat: 0.5,
  knee: 0.9,
  // the polish is a painted one, not a mirror: the room is seen in it at a quarter of its strength at most (the
  // floors' 0.3 times 0.8, a little under that looking down at it), the foot of a pillar or the dais and not its top
  reflect: 0.8,
  mirrorFade: 1.6,
  // the sunlit floor lights the foot of every wall and pillar near white, a breath warm, fading as they rise
  wallBounce: { color: [0.46, 0.45, 0.42], height: 8 },
  rise: { from: 3, to: 16, amount: 0.3 },
  points: [
    ...HALL.windows.map((z) => windowLight(1, z)),
    ...HALL.windows.map((z) => windowLight(-1, z)),
    { pos: [2.9, 2.62, 20.6], color: [0.75, 0.45, 0.2], radius: 3.4, glow: 0.22 },
    { pos: [-2.9, 2.62, 20.6], color: [0.75, 0.45, 0.2], radius: 3.4, glow: 0.22 },
    { pos: [0, 6.9, 6], color: [0.4, 0.26, 0.12], radius: 5, glow: 0.55 },
    { pos: [0, 6.9, 14], color: [0.4, 0.26, 0.12], radius: 5, glow: 0.55 },
  ],
};

// the hall's palette: what each thing really is
const STONE = "#ebe3d5";
const MORTAR = "#f6efe2";
const MARBLE = "#f2eee6";
const VEIN = "#cdbfb8";
// the border marble: a slate blue-grey that sits with the royal blue, and keeps the cream from going pink in the shade
const SLATE = "#76819a";
const ROSSO = "#9a4c4a";
const DADO = "#a75e55";
const GOLD = "#d4ad5a";
const CRIMSON = "#ad4a52";
// the runner: a warmer red than the velvet, so the sun on it goes scarlet-orange, never pink
const CARPET = "#b0403e";
const ROYAL = "#4a64a0";
const OAK = "#7a5236";
// the curtains: a deep royal blue velvet, a shade deeper than the banners
const DRAPE_BLUE = "#34508e";

type Put = Paint | Material;

const put = (scene: Scene, geo: BufferGeometry, p: Put, layer: number = LAYER.solid) => {
  const m = new Mesh(geo, "isMaterial" in p ? p : paint(p));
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

/** A band round an arched opening: from the outer arch (half width `outer`) in to the inner (`inner`), standing on y0. */
const archBand = (inner: number, outer: number, y0: number, spring: number) => {
  const s = new Shape();
  s.moveTo(-outer, y0);
  s.lineTo(-inner, y0);
  s.lineTo(-inner, spring);
  s.absarc(0, spring, inner, Math.PI, 0, true);
  s.lineTo(inner, y0);
  s.lineTo(outer, y0);
  s.lineTo(outer, spring);
  s.absarc(0, spring, outer, 0, Math.PI, false);
  s.lineTo(-outer, y0);
  return s;
};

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

/** A cloth hung from its top edge, in folds that deepen toward its foot. Built in x (across) and y (down from 0), facing +z. */
const clothGeo = (w: number, h: number, folds: number, depth: number, segX = 48, segY = 8) => {
  const g = new PlaneGeometry(w, h, segX, segY);
  g.translate(0, -h / 2, 0);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const deep = 0.45 + 0.55 * (-y / h);
    const u = (x / w + 0.5) * folds * Math.PI * 2;
    pos.setZ(i, (Math.sin(u) * 0.5 + Math.sin(u * 2.1 + 1.3) * 0.18) * depth * deep);
  }
  g.computeVertexNormals();
  return g;
};

// ------------------------------------------------------------------ pictures

const ink = (c: Rgb, a = 1) => css(c, a);

/**
 * A window's glass as the room sees it, 1.8 by 4.8 m (284 px a metre): what lies outside painted behind it (a
 * blue sky with soft cumulus, a far blue ridge with the kingdom's tower on it, the palace garden's treetops in
 * three greens rising to the sill), seen through pale blue-green quarries in lead, 0.15 m diamonds, each pane a
 * breath its own tint, two soft glints of the room on the glass; a border of coloured panes all round and the
 * crown in a roundel at the head. With `view` false, the glass alone (what the sun takes in with it: its
 * tint, lead and border, not the garden).
 */
const windowPicture = (seed: number, view = true) =>
  pictureTexture(
    512,
    1360,
    (c, r) => {
      const W = 512;
      const H = 1360;
      const k = W / 1.8;
      const glass: Rgb = [226, 240, 236];
      if (view) {
        // the sky, deeper at the top
        const g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, ink([128, 168, 216]));
        g.addColorStop(0.45, ink([176, 204, 232]));
        g.addColorStop(0.7, ink([214, 230, 238]));
        g.addColorStop(1, ink([226, 236, 236]));
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
        // cumulus, lit from above, lilac-grey bellies
        for (let i = 0; i < 4; i += 1) {
          const cx = r() * W;
          const cy = H * (0.22 + r() * 0.34);
          const w = W * (0.25 + r() * 0.2);
          for (let j = 0; j < 9; j += 1) {
            const x = cx + (r() - 0.5) * w * 1.6;
            const y = cy - r() * w * 0.3;
            const rad = w * (0.22 + r() * 0.22);
            painting.blotch(c, W, H, x, y + rad * 0.35, rad, [198, 200, 222], 0.45, false);
            painting.blotch(c, W, H, x - rad * 0.12, y - rad * 0.1, rad * 0.8, [250, 250, 252], 0.7, false);
          }
        }
        // the far ridge, blue with the distance, the kingdom's tower on it
        const ridge = H * 0.72;
        c.fillStyle = ink([150, 172, 198]);
        c.beginPath();
        c.moveTo(0, H);
        for (let x = 0; x <= W; x += 8) {
          c.lineTo(x, ridge + Math.sin(x * 0.011 + seed) * 18 + Math.sin(x * 0.031 + 2) * 7);
        }
        c.lineTo(W, H);
        c.closePath();
        c.fill();
        const tx = W * (0.3 + (seed % 3) * 0.2);
        c.fillStyle = ink([168, 186, 208]);
        c.fillRect(tx - 9, ridge - 70, 18, 80);
        c.beginPath();
        c.moveTo(tx - 13, ridge - 68);
        c.lineTo(tx, ridge - 98);
        c.lineTo(tx + 13, ridge - 68);
        c.closePath();
        c.fill();
        // the garden's treetops rising to the sill: clumps of leaf dabs, shadow, mid, lit crown
        const tiers: Rgb[] = [
          [62, 107, 84],
          [104, 156, 96],
          [170, 206, 116],
        ];
        for (let i = 0; i < 7; i += 1) {
          const cx = (i / 6) * W + (r() - 0.5) * 50;
          const cy = H * (0.84 + r() * 0.08);
          const rad = W * (0.13 + r() * 0.07);
          for (const [t, col] of tiers.entries()) {
            const ox = -t * rad * 0.18;
            const oy = -t * rad * 0.28;
            const rr = rad * (1 - t * 0.22);
            for (let n = 0; n < 150; n += 1) {
              const a = r() * Math.PI * 2;
              const d = Math.sqrt(r()) * rr;
              const x = cx + ox + Math.cos(a) * d;
              const y = cy + oy + Math.sin(a) * d * 0.8;
              const len = 5 + r() * 6;
              const ang = r() * Math.PI;
              painting.stroke(c, x - Math.cos(ang) * len, y - Math.sin(ang) * len, x + Math.cos(ang) * len, y + Math.sin(ang) * len, len * 0.9, vary(col, (r() - 0.5) * 0.12, (r() - 0.5) * 0.1), 0.9);
            }
          }
        }
        // seen through glass: a pale blue-green over it all
        c.fillStyle = ink([200, 232, 226], 0.16);
        c.fillRect(0, 0, W, H);
      } else {
        c.fillStyle = ink(glass);
        c.fillRect(0, 0, W, H);
      }
      // quarries, 0.15 m diamonds, each its own breath of tint, lighter at the top left
      const q = 0.15 * k;
      for (let y = -1; y < H / (q / 2) + 1; y += 1) {
        for (let x = -1; x < W / q + 1; x += 1) {
          const cx = (x + (y % 2 === 0 ? 0 : 0.5)) * q;
          const cy = (y * q) / 2;
          const t = vary(glass, (r() - 0.5) * 0.12, (r() - 0.5) * 0.2);
          const gq = c.createLinearGradient(cx - q / 2, cy - q / 2, cx + q / 2, cy + q / 2);
          gq.addColorStop(0, ink(tone(t, 1.06), view ? 0.14 : 0.6));
          gq.addColorStop(1, ink(tone(t, 0.9), view ? 0.14 : 0.6));
          c.fillStyle = gq;
          c.beginPath();
          c.moveTo(cx, cy - q / 2);
          c.lineTo(cx + q / 2, cy);
          c.lineTo(cx, cy + q / 2);
          c.lineTo(cx - q / 2, cy);
          c.closePath();
          c.fill();
        }
      }
      const lead: Rgb = [78, 88, 106];
      c.strokeStyle = ink(lead, 0.85);
      c.lineWidth = 2.6;
      for (let i = -24; i < 24; i += 1) {
        c.beginPath();
        c.moveTo(i * q + q / 2, 0);
        c.lineTo(i * q + q / 2 + H, H);
        c.moveTo(i * q + q / 2 + W, 0);
        c.lineTo(i * q + q / 2 + W - H, H);
        c.stroke();
      }
      if (view) {
        // the room's light caught on the glass: two soft diagonal glints
        for (const [x0, w0, a0] of [
          [W * 0.18, 70, 0.2],
          [W * 0.5, 30, 0.16],
        ] as [number, number, number][]) {
          const gg = c.createLinearGradient(x0 - w0, 0, x0 + w0, 0);
          gg.addColorStop(0, ink([255, 255, 255], 0));
          gg.addColorStop(0.5, ink([255, 255, 255], a0));
          gg.addColorStop(1, ink([255, 255, 255], 0));
          c.save();
          c.translate(0, H * 0.35);
          c.transform(1, 0, -0.55, 1, 0, 0);
          c.fillStyle = gg;
          c.fillRect(x0 - w0, 0, w0 * 2, H * 0.5);
          c.restore();
        }
      }
      // the border: coloured panes all round, 0.13 m wide (in the light they cast, a soft tint of each: the sun
      // through the head lands on the runner, and a deep blue there would turn its pool pink)
      const b = 0.13 * k;
      const jewel = (c0: Rgb): Rgb => (view ? c0 : mixRgb(c0, glass, 0.7));
      const colours: Rgb[] = [jewel([64, 104, 196]), jewel([196, 58, 74]), jewel([226, 180, 82]), jewel([74, 150, 108])];
      const pane = 0.3 * k;
      let i = seed;
      for (let y = H; y > -pane; y -= pane) {
        for (const x of [0, W - b]) {
          const col = colours[i % 4] ?? [64, 104, 196];
          const pg = c.createLinearGradient(x, y - pane, x + b, y);
          pg.addColorStop(0, ink(mixRgb(col, [255, 250, 235], 0.3)));
          pg.addColorStop(1, ink(col));
          c.fillStyle = pg;
          c.fillRect(x, y - pane, b, pane);
          i += 1;
        }
      }
      // across the arch head the border follows the round
      const spring = H - (6.9 - 3.0) * k;
      c.save();
      c.beginPath();
      c.arc(W / 2, spring, W / 2, Math.PI, 0);
      c.arc(W / 2, spring, W / 2 - b, 0, Math.PI, true);
      c.closePath();
      c.clip();
      for (let a = 0; a < 10; a += 1) {
        c.fillStyle = ink(colours[(a + seed) % 4] ?? [64, 104, 196]);
        c.beginPath();
        c.moveTo(W / 2, spring);
        c.arc(W / 2, spring, W, Math.PI + (a * Math.PI) / 10, Math.PI + ((a + 1) * Math.PI) / 10);
        c.closePath();
        c.fill();
      }
      c.restore();
      c.strokeStyle = ink(lead);
      c.lineWidth = 4;
      c.strokeRect(b, -10, W - 2 * b, H + 20);
      for (let y = H; y > 0; y -= pane) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(b, y);
        c.moveTo(W - b, y);
        c.lineTo(W, y);
        c.stroke();
      }
      // the roundel in the head: the crown on blue
      const ry = spring;
      c.fillStyle = ink(jewel([58, 92, 178]));
      c.beginPath();
      c.arc(W / 2, ry, 0.36 * k, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = ink(jewel([238, 196, 96]));
      c.beginPath();
      const s = 0.2 * k;
      c.moveTo(W / 2 - s, ry + s * 0.6);
      c.lineTo(W / 2 - s, ry - s * 0.4);
      c.lineTo(W / 2 - s * 0.5, ry);
      c.lineTo(W / 2, ry - s * 0.8);
      c.lineTo(W / 2 + s * 0.5, ry);
      c.lineTo(W / 2 + s, ry - s * 0.4);
      c.lineTo(W / 2 + s, ry + s * 0.6);
      c.closePath();
      c.fill();
      c.strokeStyle = ink(lead);
      c.lineWidth = 5;
      c.beginPath();
      c.arc(W / 2, ry, 0.36 * k, 0, Math.PI * 2);
      c.stroke();
    },
    `throne:window:${seed}:${view ? "view" : "glass"}`,
    seed,
  );

/**
 * The rose window as it is seen from inside: the stone tracery a dark silhouette against the light, the glass
 * jewel-deep and broken into small panes. Twelve pointed lights round a six-foiled heart, a ring of
 * roundels outside them; blue is the ground, ruby and gold the accents, a little green.
 */
const rosePicture = () =>
  pictureTexture(
    1024,
    1024,
    (c) => {
      const R = 512;
      const r = rand(77);
      c.translate(R, R);
      const stone = ink([96, 90, 108]);
      const BLUE: Rgb = [46, 78, 160];
      const RUBY: Rgb = [168, 44, 66];
      const GOLDG: Rgb = [226, 176, 76];
      const GREEN: Rgb = [62, 128, 104];
      // panes: a field of small quarries each its own depth of colour, leaded
      const panes = (col: Rgb, clip: () => void, cell: number) => {
        c.save();
        clip();
        c.clip();
        for (let y = -R; y < R; y += cell) {
          for (let x = -R; x < R; x += cell) {
            c.fillStyle = ink(vary(col, (r() - 0.5) * 0.36, (r() - 0.5) * 0.3));
            c.fillRect(x, y, cell + 1, cell + 1);
          }
        }
        c.strokeStyle = ink(tone(col, 0.62));
        c.lineWidth = 2;
        for (let y = -R; y < R; y += cell) {
          c.beginPath();
          c.moveTo(-R, y);
          c.lineTo(R, y);
          c.stroke();
        }
        for (let x = -R; x < R; x += cell) {
          c.beginPath();
          c.moveTo(x, -R);
          c.lineTo(x, R);
          c.stroke();
        }
        c.restore();
      };
      const disc = (x: number, y: number, rad: number) => () => {
        c.beginPath();
        c.arc(x, y, rad, 0, Math.PI * 2);
      };
      // the stone ground the lights are cut in
      c.fillStyle = stone;
      c.beginPath();
      c.arc(0, 0, R, 0, Math.PI * 2);
      c.fill();
      // twelve pointed lights, each a lancet with its foot at the heart
      const lancet = (i: number) => () => {
        c.save();
        c.rotate((i * Math.PI) / 6);
        const w = R * 0.088;
        c.beginPath();
        c.moveTo(-w, -R * 0.3);
        c.lineTo(-w, -R * 0.6);
        c.quadraticCurveTo(-w, -R * 0.76, 0, -R * 0.8);
        c.quadraticCurveTo(w, -R * 0.76, w, -R * 0.6);
        c.lineTo(w, -R * 0.3);
        c.closePath();
        c.restore();
      };
      for (let i = 0; i < 12; i += 1) {
        panes(BLUE, lancet(i), 38);
        // a medallion in each light, ruby and gold in turn
        const a = (i * Math.PI) / 6 - Math.PI / 2;
        const mx = Math.cos(a) * R * 0.55;
        const my = Math.sin(a) * R * 0.55;
        panes(i % 2 === 0 ? RUBY : GOLDG, disc(mx, my, R * 0.07), 24);
        c.strokeStyle = stone;
        c.lineWidth = 7;
        c.beginPath();
        c.arc(mx, my, R * 0.07, 0, Math.PI * 2);
        c.stroke();
        // a small trefoil of green above it
        panes(GREEN, disc(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7, R * 0.035), 40);
      }
      // the ring of roundels between the lights' heads
      for (let i = 0; i < 24; i += 1) {
        const a = ((i + 0.5) * Math.PI) / 12;
        const x = Math.cos(a) * R * 0.895;
        const y = Math.sin(a) * R * 0.895;
        panes(i % 2 === 0 ? RUBY : BLUE, disc(x, y, R * 0.078), 28);
        panes(GOLDG, disc(x, y, R * 0.028), 40);
      }
      // the heart: six foils of gold and ruby round a blue eye
      const foils = () => {
        c.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (i * Math.PI) / 3;
          c.moveTo(Math.cos(a) * R * 0.14 + R * 0.105, Math.sin(a) * R * 0.14);
          c.arc(Math.cos(a) * R * 0.14, Math.sin(a) * R * 0.14, R * 0.105, 0, Math.PI * 2);
        }
      };
      panes(RUBY, foils, 30);
      panes(GOLDG, disc(0, 0, R * 0.12), 26);
      panes(BLUE, disc(0, 0, R * 0.05), 40);
      c.strokeStyle = stone;
      c.lineWidth = 10;
      foils();
      c.stroke();
      c.lineWidth = 8;
      c.beginPath();
      c.arc(0, 0, R * 0.12, 0, Math.PI * 2);
      c.stroke();
      // the moulded rim
      c.lineWidth = 22;
      c.beginPath();
      c.arc(0, 0, R - 11, 0, Math.PI * 2);
      c.stroke();
    },
    "throne:rose",
  );

/** A banner: royal blue, a gold border, the crest, gold lozenges, a swallowtail foot with a gold fringe (cut out where clear). */
const bannerPicture = (crest: "crown" | "lion") =>
  pictureTexture(
    256,
    1400,
    (c, r) => {
      const W = 256;
      const H = 1400;
      const royal = rgbOf(ROYAL);
      const gold = rgbOf(GOLD);
      const foot = H - 150;
      // the cloth, its swallowtail cut, painted in vertical strokes of the weave
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(W, 0);
      c.lineTo(W, foot);
      c.lineTo(W / 2, foot - 90);
      c.lineTo(0, foot);
      c.closePath();
      c.save();
      c.clip();
      const g = c.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, ink(tone(royal, 0.9)));
      g.addColorStop(0.5, ink(tone(royal, 1.05)));
      g.addColorStop(1, ink(tone(royal, 0.9)));
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      painting.wash(c, W, H, royal, r, 30, 90, 0.05);
      for (let i = 0; i < 60; i += 1) {
        const x = r() * W;
        painting.stroke(c, x, r() * H * 0.3, x + (r() - 0.5) * 6, H * (0.4 + r() * 0.6), 2 + r() * 3, vary(royal, (r() - 0.5) * 0.12), 0.2);
      }
      // border: a gold band and a fine gold line inside it
      c.strokeStyle = ink(gold);
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(14, 0);
      c.lineTo(14, foot - 6);
      c.lineTo(W / 2, foot - 84);
      c.lineTo(W - 14, foot - 6);
      c.lineTo(W - 14, 0);
      c.stroke();
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(32, 30);
      c.lineTo(32, foot - 30);
      c.lineTo(W / 2, foot - 100);
      c.lineTo(W - 32, foot - 30);
      c.lineTo(W - 32, 30);
      c.closePath();
      c.stroke();
      // the crest
      c.save();
      c.translate(W / 2, 420);
      c.fillStyle = ink(tone(gold, 1.05));
      c.strokeStyle = ink(shadeOf(gold, 0.6));
      c.lineWidth = 4;
      if (crest === "crown") {
        c.beginPath();
        c.moveTo(-72, 50);
        c.lineTo(-72, -36);
        c.lineTo(-36, 6);
        c.lineTo(0, -66);
        c.lineTo(36, 6);
        c.lineTo(72, -36);
        c.lineTo(72, 50);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillRect(-78, 62, 156, 22);
        c.strokeRect(-78, 62, 156, 22);
        for (const x of [-72, 0, 72]) {
          c.beginPath();
          c.arc(x, x === 0 ? -76 : -46, 12, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
        c.fillStyle = ink([196, 58, 74]);
        c.beginPath();
        c.arc(0, 20, 12, 0, Math.PI * 2);
        c.fill();
      } else {
        // a shield with a lion rampant in silhouette
        c.beginPath();
        c.moveTo(-80, -90);
        c.lineTo(80, -90);
        c.lineTo(80, 10);
        c.quadraticCurveTo(80, 80, 0, 110);
        c.quadraticCurveTo(-80, 80, -80, 10);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillStyle = ink([196, 58, 74]);
        c.beginPath();
        c.moveTo(-30, 70);
        c.lineTo(-18, 10);
        c.lineTo(-40, -20);
        c.lineTo(-20, -60);
        c.lineTo(10, -50);
        c.lineTo(20, -70);
        c.lineTo(34, -40);
        c.lineTo(18, -10);
        c.lineTo(40, 20);
        c.lineTo(26, 70);
        c.lineTo(8, 30);
        c.closePath();
        c.fill();
      }
      c.restore();
      // gold lozenges in a band toward the foot
      c.fillStyle = ink(gold);
      for (let i = 0; i < 4; i += 1) {
        const x = 52 + i * 50;
        c.beginPath();
        c.moveTo(x - 18, 920);
        c.lineTo(x, 896);
        c.lineTo(x + 18, 920);
        c.lineTo(x, 944);
        c.closePath();
        c.fill();
      }
      c.restore();
      // the fringe: gold strands hanging from the cut foot
      for (let x = 2; x < W; x += 5) {
        const top = x < W / 2 ? foot - (x / (W / 2)) * 90 : foot - ((W - x) / (W / 2)) * 90;
        const len = 46 + r() * 10;
        c.strokeStyle = ink(vary(gold, (r() - 0.5) * 0.2));
        c.lineWidth = 3.2;
        c.beginPath();
        c.moveTo(x, top - 2);
        c.lineTo(x + (r() - 0.5) * 3, top + len);
        c.stroke();
      }
    },
    `throne:banner:${crest}`,
  );

/** A fleur-de-lis woven in gold: a tall middle petal, two petals curling out and down, a band, a small foot; `k` scales it (1: 26 px tall). */
const fleur = (c: CanvasRenderingContext2D, x: number, y: number, k: number, col: Rgb, under: Rgb) => {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  // a faint darker weave under it, so it sits in the cloth
  c.fillStyle = ink(under, 0.35);
  c.beginPath();
  c.ellipse(1, 2, 11, 14, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = ink(col);
  c.beginPath();
  // the middle petal
  c.moveTo(0, -13);
  c.quadraticCurveTo(6, -6, 2.5, 2);
  c.lineTo(-2.5, 2);
  c.quadraticCurveTo(-6, -6, 0, -13);
  c.fill();
  for (const sx of [-1, 1]) {
    // a side petal: out from the band, up and over, its tip curling down
    c.beginPath();
    c.moveTo(sx * 2, 2);
    c.quadraticCurveTo(sx * 4, -7, sx * 9, -6);
    c.quadraticCurveTo(sx * 12.5, -4.5, sx * 10, 0.5);
    c.quadraticCurveTo(sx * 8, -3, sx * 6, -1);
    c.quadraticCurveTo(sx * 4.5, 1.5, sx * 4, 3);
    c.closePath();
    c.fill();
  }
  // the band, and the foot below it
  c.fillRect(-6, 2, 12, 2.6);
  c.beginPath();
  c.moveTo(-1.8, 4.6);
  c.lineTo(1.8, 4.6);
  c.lineTo(0, 10);
  c.closePath();
  c.fill();
  for (const sx of [-1, 1]) {
    c.beginPath();
    c.ellipse(sx * 4, 6.5, 2.2, 1.6, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
};

/** The great hanging behind the throne: royal blue tapestry, a broad gold border, the kingdom's crown over its shield, a field of fleurs, a fringe. */
const hangingPicture = () =>
  pictureTexture(
    640,
    840,
    (c, r) => {
      const W = 640;
      const H = 840;
      const royal = rgbOf("#34508f");
      const gold = rgbOf(GOLD);
      const foot = H - 46;
      c.fillStyle = ink(royal);
      c.fillRect(0, 0, W, foot);
      painting.wash(c, W, foot, royal, r, 50, 120, 0.06);
      // the woven field: fleurs-de-lis in a half-drop
      for (let y = 140; y < foot - 60; y += 64) {
        for (let x = 90; x < W - 60; x += 72) {
          const xx = x + ((y / 64) % 2 === 0 ? 0 : 36);
          if (xx > W - 80) {
            continue;
          }
          fleur(c, xx, y, 1, gold, shadeOf(royal, 0.75));
        }
      }
      // the arms in the middle: a shield, the crown over it
      c.save();
      c.translate(W / 2, 400);
      c.fillStyle = ink(rgbOf("#b23f4b"));
      c.strokeStyle = ink(gold);
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(-120, -110);
      c.lineTo(120, -110);
      c.lineTo(120, 20);
      c.quadraticCurveTo(120, 120, 0, 170);
      c.quadraticCurveTo(-120, 120, -120, 20);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = ink(gold);
      c.fillRect(-12, -100, 24, 250);
      c.fillRect(-110, -20, 220, 24);
      c.beginPath();
      c.moveTo(-110, -150);
      c.lineTo(-110, -230);
      c.lineTo(-55, -185);
      c.lineTo(0, -270);
      c.lineTo(55, -185);
      c.lineTo(110, -230);
      c.lineTo(110, -150);
      c.closePath();
      c.fill();
      c.fillRect(-118, -146, 236, 26);
      c.restore();
      // the border: a gold band woven with a running chain of blue lozenges and gold-centred roundels between them
      c.strokeStyle = ink(gold);
      c.lineWidth = 36;
      c.strokeRect(18, 18, W - 36, foot - 18);
      const deep = shadeOf(royal, 0.8);
      const lozenges = (x0: number, y0: number, x1: number, y1: number) => {
        const len = Math.hypot(x1 - x0, y1 - y0);
        const n = Math.round(len / 30);
        for (let i = 0; i < n; i += 1) {
          const t = (i + 0.5) / n;
          const x = x0 + (x1 - x0) * t;
          const y = y0 + (y1 - y0) * t;
          const along = Math.atan2(y1 - y0, x1 - x0);
          c.save();
          c.translate(x, y);
          c.rotate(along);
          c.fillStyle = ink(deep);
          c.beginPath();
          c.moveTo(-10, 0);
          c.lineTo(0, -9);
          c.lineTo(10, 0);
          c.lineTo(0, 9);
          c.closePath();
          c.fill();
          c.fillStyle = ink(tone(gold, 1.12));
          c.beginPath();
          c.arc(0, 0, 2.6, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = ink(deep);
          c.beginPath();
          c.arc(15, 0, 2.4, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      };
      lozenges(18, 18, W - 18, 18);
      lozenges(18, foot, W - 18, foot);
      lozenges(18, 18, 18, foot);
      lozenges(W - 18, 18, W - 18, foot);
      c.strokeStyle = ink(gold);
      c.lineWidth = 4;
      c.strokeRect(54, 54, W - 108, foot - 90);
      // fringe
      for (let x = 2; x < W; x += 5) {
        c.strokeStyle = ink(vary(gold, (r() - 0.5) * 0.2));
        c.lineWidth = 3.4;
        c.beginPath();
        c.moveTo(x, foot - 2);
        c.lineTo(x + (r() - 0.5) * 3, foot + 40 + r() * 6);
        c.stroke();
      }
    },
    "throne:hanging",
  );

/** The kingdom's arms over the doors: a quartered shield, a crown, laurel. */
const armsPicture = () =>
  pictureTexture(
    512,
    600,
    (c) => {
      const gold = rgbOf(GOLD);
      c.translate(256, 330);
      // laurel
      c.strokeStyle = ink([96, 140, 90]);
      c.fillStyle = ink([110, 156, 100]);
      c.lineWidth = 6;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(0, 30, 200, Math.PI * (s < 0 ? 0.62 : 0.38), Math.PI * (s < 0 ? 1.05 : -0.05), s > 0);
        c.stroke();
        for (let i = 0; i < 9; i += 1) {
          const a = Math.PI * (s < 0 ? 0.65 + i * 0.045 : 0.35 - i * 0.045);
          const x = Math.cos(a) * 200;
          const y = 30 + Math.sin(a) * 200;
          c.beginPath();
          c.ellipse(x, y, 10, 24, a + (s < 0 ? 0.6 : -0.6), 0, Math.PI * 2);
          c.fill();
        }
      }
      // shield, quartered blue and crimson, a gold cross
      c.save();
      c.beginPath();
      c.moveTo(-140, -120);
      c.lineTo(140, -120);
      c.lineTo(140, 20);
      c.quadraticCurveTo(140, 130, 0, 200);
      c.quadraticCurveTo(-140, 130, -140, 20);
      c.closePath();
      c.clip();
      c.fillStyle = ink(rgbOf(ROYAL));
      c.fillRect(-140, -120, 140, 160);
      c.fillRect(0, 40, 140, 160);
      c.fillStyle = ink(rgbOf(CRIMSON));
      c.fillRect(0, -120, 140, 160);
      c.fillRect(-140, 40, 140, 160);
      c.fillStyle = ink(gold);
      c.fillRect(-14, -120, 28, 320);
      c.fillRect(-140, 26, 280, 28);
      c.restore();
      c.strokeStyle = ink(gold);
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(-140, -120);
      c.lineTo(140, -120);
      c.lineTo(140, 20);
      c.quadraticCurveTo(140, 130, 0, 200);
      c.quadraticCurveTo(-140, 130, -140, 20);
      c.closePath();
      c.stroke();
      // the crown
      c.fillStyle = ink(tone(gold, 1.06));
      c.strokeStyle = ink(shadeOf(gold, 0.6));
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-110, -150);
      c.lineTo(-110, -230);
      c.lineTo(-55, -185);
      c.lineTo(0, -280);
      c.lineTo(55, -185);
      c.lineTo(110, -230);
      c.lineTo(110, -150);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillRect(-118, -150, 236, 26);
      c.strokeRect(-118, -150, 236, 26);
      for (const [x, col] of [
        [-60, [196, 58, 74]],
        [0, [64, 104, 196]],
        [60, [196, 58, 74]],
      ] as [number, Rgb][]) {
        c.fillStyle = ink(col);
        c.beginPath();
        c.arc(x, -137, 8, 0, Math.PI * 2);
        c.fill();
      }
    },
    "throne:arms",
  );

/** The dado: panels of rose marble in cream frames, a fine gold line round each. Tile: 1.6 m along, 1.3 m high. */
const dadoPicture = () =>
  pictureTexture(
    512,
    416,
    (c, r) => {
      const W = 512;
      const H = 416;
      const cream = rgbOf("#ece2d2");
      // rose marble, the carpet's kin a shade browner: the hall's lower wall carries colour into every close shot
      const rose = rgbOf(DADO);
      c.fillStyle = ink(cream);
      c.fillRect(0, 0, W, H);
      painting.wash(c, W, H, cream, r, 14, 80, 0.04);
      const x0 = 34;
      const y0 = 60;
      const pw = W - 68;
      const ph = H - 110;
      c.fillStyle = ink(rose);
      c.fillRect(x0, y0, pw, ph);
      c.save();
      c.beginPath();
      c.rect(x0, y0, pw, ph);
      c.clip();
      // the rose marble: a cloudy drift and three broad feathered veins, lighter than the stone
      painting.drift(c, x0, y0, pw, ph, rose, r, 0.05, false);
      for (let i = 0; i < 3; i += 1) {
        c.save();
        c.translate(x0, y0);
        painting.featherVein(c, pw, ph, r, mixRgb(rose, [246, 226, 214], 0.55), 0.1 + r() * 0.04, 8 + r() * 6, 10, 40);
        c.restore();
      }
      c.restore();
      // the moulding round the panel: a lit upper edge, a shaded lower one, a gold bead
      c.strokeStyle = ink(shadeOf(cream, 0.8));
      c.lineWidth = 6;
      c.strokeRect(x0 - 6, y0 - 6, pw + 12, ph + 12);
      c.strokeStyle = ink(tone(cream, 1.06));
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x0 - 9, y0 + ph + 9);
      c.lineTo(x0 - 9, y0 - 9);
      c.lineTo(x0 + pw + 9, y0 - 9);
      c.stroke();
      c.strokeStyle = ink(rgbOf(GOLD));
      c.lineWidth = 3;
      c.strokeRect(x0 + 6, y0 + 6, pw - 12, ph - 12);
      // a plinth at the foot, a little darker
      c.fillStyle = ink(shadeOf(cream, 0.9));
      c.fillRect(0, H - 26, W, 26);
    },
    "throne:dado",
    1,
    true,
  );

/** One coffer of the vault: a stepped cream frame round a soft blue panel, a gilt rosette in it. */
const cofferPicture = () =>
  pictureTexture(
    256,
    256,
    (c, r) => {
      const S = 256;
      const cream = rgbOf("#efe6d6");
      const blue = rgbOf("#9aaed4");
      c.fillStyle = ink(cream);
      c.fillRect(0, 0, S, S);
      painting.wash(c, S, S, cream, r, 8, 60, 0.03);
      // two steps down into the coffer: the upper and left faces lit, the lower and right in shade
      const steps: [number, Rgb][] = [
        [26, tone(cream, 0.93)],
        [44, tone(cream, 0.86)],
      ];
      for (const [inset, col] of steps) {
        c.fillStyle = ink(col);
        c.fillRect(inset, inset, S - inset * 2, S - inset * 2);
        c.fillStyle = ink(tone(cream, 1.03));
        c.beginPath();
        c.moveTo(inset, inset);
        c.lineTo(S - inset, inset);
        c.lineTo(S - inset - 10, inset + 10);
        c.lineTo(inset + 10, inset + 10);
        c.lineTo(inset + 10, S - inset - 10);
        c.lineTo(inset, S - inset);
        c.closePath();
        c.fill();
      }
      c.fillStyle = ink(blue);
      c.fillRect(62, 62, S - 124, S - 124);
      painting.wash(c, S, S, blue, r, 6, 40, 0.05);
      c.strokeStyle = ink(rgbOf(GOLD));
      c.lineWidth = 3;
      c.strokeRect(68, 68, S - 136, S - 136);
      // the rosette
      c.translate(S / 2, S / 2);
      c.fillStyle = ink(rgbOf(GOLD));
      for (let i = 0; i < 8; i += 1) {
        c.rotate(Math.PI / 4);
        c.beginPath();
        c.ellipse(0, -18, 7, 16, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = ink(tone(rgbOf(GOLD), 1.15));
      c.beginPath();
      c.arc(0, 0, 9, 0, Math.PI * 2);
      c.fill();
    },
    "throne:coffer",
    1,
    true,
  );

/** The great doors: two leaves of oak planks, iron straps and gold studs. Picture of the whole doorway, 3.4 by 6.1 m. */
const doorPicture = () =>
  pictureTexture(
    512,
    920,
    (c, r) => {
      const W = 512;
      const H = 920;
      const oak = rgbOf(OAK);
      const planks = 8;
      const pw = W / planks;
      for (let i = 0; i < planks; i += 1) {
        const col = vary(oak, (r() - 0.5) * 0.12, (r() - 0.5) * 0.08);
        c.fillStyle = ink(col);
        c.fillRect(i * pw, 0, pw, H);
        for (let k = 0; k < 16; k += 1) {
          const x = i * pw + r() * pw;
          painting.stroke(c, x, r() * H, x + (r() - 0.5) * 8, r() * H, 1.5 + r() * 2, vary(col, (r() - 0.6) * 0.25), 0.4);
        }
        c.fillStyle = ink(shadeOf(col, 0.6));
        c.fillRect(i * pw, 0, 2.5, H);
      }
      // the meeting of the leaves
      c.fillStyle = ink(shadeOf(oak, 0.45));
      c.fillRect(W / 2 - 3, 0, 6, H);
      // iron straps with gold studs
      const iron = rgbOf("#4c5466");
      for (const y of [0.16, 0.5, 0.82]) {
        const yy = H * y;
        c.fillStyle = ink(iron);
        c.fillRect(10, yy - 12, W / 2 - 24, 24);
        c.fillRect(W / 2 + 14, yy - 12, W / 2 - 24, 24);
        c.fillStyle = ink(tone(iron, 1.3));
        c.fillRect(10, yy - 12, W / 2 - 24, 4);
        c.fillRect(W / 2 + 14, yy - 12, W / 2 - 24, 4);
        for (let x = 24; x < W - 10; x += 34) {
          if (Math.abs(x - W / 2) < 18) {
            continue;
          }
          c.fillStyle = ink(rgbOf(GOLD));
          c.beginPath();
          c.arc(x, yy, 6, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = ink([255, 240, 200], 0.8);
          c.beginPath();
          c.arc(x - 2, yy - 2, 2, 0, Math.PI * 2);
          c.fill();
        }
      }
      // ring handles
      c.strokeStyle = ink(rgbOf(GOLD));
      c.lineWidth = 7;
      for (const x of [W / 2 - 40, W / 2 + 40]) {
        c.beginPath();
        c.arc(x, H * 0.62, 22, 0, Math.PI * 2);
        c.stroke();
      }
    },
    "throne:doors",
  );

/** An inlay set in the floor: an eight-pointed star of rose and cream marble in a ring. Cut out round it. */
const inlayPicture = () =>
  pictureTexture(
    512,
    512,
    (c, r) => {
      const R = 256;
      const rose = rgbOf(ROSSO);
      const cream = rgbOf("#f1e9dc");
      const grey = rgbOf(SLATE);
      // the ring's colour out to the corners, so the disc's edge never samples an empty (black) texel
      c.fillStyle = ink(rose);
      c.fillRect(0, 0, R * 2, R * 2);
      c.translate(R, R);
      c.fillStyle = ink(cream);
      c.beginPath();
      c.arc(0, 0, R - 26, 0, Math.PI * 2);
      c.fill();
      for (const [rad, col, rot] of [
        [R - 40, rose, 0],
        [R - 80, grey, Math.PI / 8],
      ] as [number, Rgb, number][]) {
        c.fillStyle = ink(col);
        c.beginPath();
        for (let i = 0; i < 16; i += 1) {
          const a = rot + (i * Math.PI) / 8;
          const rr = i % 2 === 0 ? rad : rad * 0.42;
          c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.closePath();
        c.fill();
      }
      c.fillStyle = ink(rgbOf(GOLD));
      c.beginPath();
      c.arc(0, 0, 26, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 0.5;
      for (let i = 0; i < 5; i += 1) {
        painting.vein(c, R, R, r, tone(cream, 1.08), 0.3, 1.5, 10, 20);
      }
      c.globalAlpha = 1;
    },
    "throne:inlay",
  );

/** The canopy's valance: crimson velvet scallops with a gold fringe, cut out below. */
const valancePicture = () =>
  pictureTexture(
    512,
    128,
    (c, r) => {
      const crimson = rgbOf(CRIMSON);
      const gold = rgbOf(GOLD);
      c.fillStyle = ink(crimson);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(512, 0);
      c.lineTo(512, 70);
      for (let i = 8; i >= 0; i -= 1) {
        c.quadraticCurveTo(i * 64 + 32, 104, i * 64, 70);
      }
      c.closePath();
      c.fill();
      c.fillStyle = ink(gold);
      c.fillRect(0, 8, 512, 10);
      for (let x = 0; x < 512; x += 4) {
        const p = (x % 64) / 64;
        const top = 70 + Math.sin(p * Math.PI) * 26;
        c.strokeStyle = ink(vary(gold, (r() - 0.5) * 0.2));
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(x, top - 3);
        c.lineTo(x, top + 18 + r() * 4);
        c.stroke();
      }
    },
    "throne:valance",
  );

/**
 * A curtain's velvet, 256 by 1024 across its width and down its 8.3 m drop (the rod at the top): deep royal blue,
 * its nap in long strokes down the cloth, a gold braid down the leading edge (u = 0) and a gold fringe at the hem.
 */
const drapePicture = () =>
  pictureTexture(
    256,
    1024,
    (c, r) => {
      const W = 256;
      const H = 1024;
      const blue = rgbOf(DRAPE_BLUE);
      const gold = rgbOf(GOLD);
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, ink(tone(blue, 0.94)));
      g.addColorStop(0.5, ink(blue));
      g.addColorStop(1, ink(tone(blue, 1.04)));
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      painting.wash(c, W, H, blue, r, 24, 120, 0.05);
      // the nap: long strokes down the drop, a little lighter or deeper
      for (let i = 0; i < 140; i += 1) {
        const x = r() * W;
        const y = r() * H;
        painting.stroke(c, x, y, x + (r() - 0.5) * 4, y + 120 + r() * 300, 2 + r() * 5, vary(blue, (r() - 0.5) * 0.16, (r() - 0.5) * 0.08), 0.22);
      }
      // the folds' light and shade, painted on as a background painter lays them: each crest lit on its window side,
      // each trough a deeper blue (in step with drapeGeo's folds, DRAPE.folds across the width)
      const img = c.getImageData(0, 0, W, H);
      for (let x = 0; x < W; x += 1) {
        const ph = (x / W) * DRAPE.folds * Math.PI * 2;
        const k = 1 + 0.2 * Math.sin(ph + 0.45) + 0.06 * Math.sin(ph * 2.13 + 1.3);
        for (let y = 0; y < H; y += 1) {
          const o = (y * W + x) * 4;
          img.data[o] = Math.min(255, (img.data[o] ?? 0) * k);
          img.data[o + 1] = Math.min(255, (img.data[o + 1] ?? 0) * k);
          img.data[o + 2] = Math.min(255, (img.data[o + 2] ?? 0) * (0.97 + 0.03 * k) * k);
        }
      }
      c.putImageData(img, 0, 0);
      // the braid down the leading edge: a gold band with a darker twist in it
      c.fillStyle = ink(gold);
      c.fillRect(0, 0, 14, H);
      c.fillStyle = ink(shadeOf(gold, 0.7), 0.8);
      for (let y = 0; y < H; y += 10) {
        c.beginPath();
        c.moveTo(2, y);
        c.lineTo(12, y + 5);
        c.lineTo(12, y + 8);
        c.lineTo(2, y + 3);
        c.closePath();
        c.fill();
      }
      c.fillStyle = ink(tone(gold, 1.12), 0.7);
      c.fillRect(0, 0, 2, H);
      // the hem: a braid, then the fringe
      c.fillStyle = ink(gold);
      c.fillRect(0, H - 34, W, 8);
      for (let x = 1; x < W; x += 3) {
        c.strokeStyle = ink(vary(gold, (r() - 0.5) * 0.22));
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(x, H - 27);
        c.lineTo(x + (r() - 0.5) * 2, H - 4 - r() * 4);
        c.stroke();
      }
    },
    "throne:drape",
  );

/** A curtain drawn back to one side of a window and tied: in metres, in the window's frame (x along the wall from its centre, y up, z out into the room). */
const DRAPE = { top: 8.32, tie: 3.05, out: 1.62, leadTop: 0.6, leadTie: 1.18, leadFoot: 0.72, folds: 9, wall: 0.26 };

/**
 * One curtain: hung in pleats from the rod, its leading edge swept aside in a curve to the tie-back and gathered
 * there (the folds crowd and deepen), then falling and flaring to the floor. `flip` -1 is its twin on the
 * window's other side. u runs across from the leading edge, v up the drop.
 */
const drapeGeo = (flip: number) => {
  const segU = 30;
  const segV = 22;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const leadAt = (y: number) => {
    if (y >= DRAPE.tie) {
      const t = (DRAPE.top - y) / (DRAPE.top - DRAPE.tie);
      return DRAPE.leadTop + (DRAPE.leadTie - DRAPE.leadTop) * Math.sin((t * Math.PI) / 2) ** 1.4;
    }
    const t = (DRAPE.tie - y) / DRAPE.tie;
    return DRAPE.leadTie + (DRAPE.leadFoot - DRAPE.leadTie) * t * t * (3 - 2 * t);
  };
  for (let j = 0; j <= segV; j += 1) {
    // rows closer together round the tie, where the cloth turns
    const tv = j / segV;
    const y = DRAPE.top * (1 - tv);
    const lead = leadAt(y);
    const w = DRAPE.out - lead;
    const gather = Math.min(1, Math.max(0, (1.0 - w) / 0.58));
    const amp = 0.045 + 0.07 * gather;
    // pulled in to the wall at the tie, and the hem standing out a little where it meets the floor
    const pull = 0.07 * Math.exp(-((y - DRAPE.tie) ** 2) / 0.5);
    const flare = 0.05 * Math.max(0, 1 - y / 0.6);
    for (let i = 0; i <= segU; i += 1) {
      const u = i / segU;
      // the folds run straight down the drop, so the light and shade painted on the velvet (drapePicture) lie on them
      const ph = u * DRAPE.folds * Math.PI * 2;
      const z = DRAPE.wall - pull + flare + amp * (Math.sin(ph) * 0.72 + Math.sin(ph * 2.13 + 1.3) * 0.22) * (0.35 + 0.65 * Math.min(1, u * 6));
      pos.push((lead + u * w) * flip, y, z);
      uv.push(u, 1 - tv);
    }
  }
  for (let j = 0; j < segV; j += 1) {
    for (let i = 0; i < segU; i += 1) {
      const a = j * (segU + 1) + i;
      const b = a + 1;
      const c2 = a + segU + 1;
      const d = c2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

/** The gilt of a curtained bay: the rod with its finials and brackets, and each curtain's tie-back cord, tassel and wall rosette. */
const drapeGilt = () => {
  const out: BufferGeometry[] = [];
  const rodY = DRAPE.top + 0.05;
  out.push(new CylinderGeometry(0.032, 0.032, DRAPE.out * 2 + 0.3, 10).rotateZ(Math.PI / 2).translate(0, rodY, DRAPE.wall + 0.02));
  for (const s of [-1, 1]) {
    out.push(new SphereGeometry(0.07, 12, 8).translate(s * (DRAPE.out + 0.17), rodY, DRAPE.wall + 0.02));
    out.push(new BoxGeometry(0.05, 0.05, DRAPE.wall + 0.02).translate(s * (DRAPE.out - 0.05), rodY, (DRAPE.wall + 0.02) / 2));
    const cx = s * ((DRAPE.leadTie + DRAPE.out) / 2);
    out.push(new TorusGeometry(0.24, 0.022, 6, 28).rotateX(Math.PI / 2).scale(1, 1, 0.62).translate(cx, DRAPE.tie, DRAPE.wall - 0.06));
    // the tassel hangs at the front of the gathered cloth
    const tx = s * (DRAPE.leadTie + 0.05);
    out.push(new SphereGeometry(0.045, 10, 8).translate(tx, DRAPE.tie - 0.04, DRAPE.wall + 0.1));
    out.push(new CylinderGeometry(0.022, 0.065, 0.26, 12).translate(tx, DRAPE.tie - 0.21, DRAPE.wall + 0.1));
    out.push(new SphereGeometry(0.075, 12, 8).scale(1, 1, 0.4).translate(s * (DRAPE.out + 0.08), DRAPE.tie, 0.03));
  }
  return out;
};

/**
 * The mouldings that run along a wall, in the wall's own frame (x along it from `x0` to `x1`, y up, z out into the
 * room): the skirting, the dado's cap (a moulded shelf over an ovolo and a gold bead), the string course under
 * the sills, and the cornice in three steps (a bed moulding, dentils under a gold band and an ovolo, the corona).
 */
const wallMouldings = (x0: number, x1: number, o: { course?: boolean; dado?: boolean; cornice?: boolean }) => {
  const len = x1 - x0;
  const mid = (x0 + x1) / 2;
  const marble: BufferGeometry[] = [];
  const gilt: BufferGeometry[] = [];
  const band = (depth: number, h: number, y: number) => new BoxGeometry(len, h, depth).translate(mid, y, depth / 2);
  const rod = (r: number, y: number, z: number) => new CylinderGeometry(r, r, len, 10, 1).rotateZ(Math.PI / 2).translate(mid, y, z);
  if (o.dado !== false) {
    marble.push(band(0.1, 0.16, 0.08));
    marble.push(rod(0.024, 0.17, 0.09));
    marble.push(band(0.17, 0.06, 1.37));
    marble.push(rod(0.038, 1.3, 0.075));
    gilt.push(rod(0.017, 1.248, 0.074));
  }
  if (o.course) {
    marble.push(band(0.12, 0.16, 2.72));
    marble.push(rod(0.03, 2.62, 0.07));
  }
  if (o.cornice !== false) {
    marble.push(band(0.14, 0.12, 8.86));
    for (let x = x0 + 0.1; x < x1; x += 0.2) {
      marble.push(new BoxGeometry(0.1, 0.12, 0.2).translate(x, 8.98, 0.1));
    }
    gilt.push(band(0.3, 0.08, 9.08));
    marble.push(rod(0.07, 9.19, 0.28));
    marble.push(band(0.48, 0.24, 9.37));
    gilt.push(band(0.5, 0.03, 9.49));
  }
  return { marble, gilt };
};

// ------------------------------------------------------------------ the hall

const WINDOW = { half: 0.9, sill: 3.0, spring: 6.9 };
const THICK = 0.8;

/** Many small pieces of one material as one mesh. */
const merged = (scene: Scene, geos: BufferGeometry[], p: Put, layer: number = LAYER.solid) => {
  const g = mergeGeometries(geos.map((x) => (x.index ? x.toNonIndexed() : x)));
  return g ? put(scene, g, p, layer) : null;
};

/** Turn a piece built facing +z with x across into a wall's frame: its face toward the hall on side `side`, at z. */
const ontoSideWall = (geo: BufferGeometry, side: number, x: number, z: number) =>
  geo.applyMatrix4(new Matrix4().makeRotationY(side > 0 ? -Math.PI / 2 : Math.PI / 2)).translate(x, 0, z);

const P = {
  ashlar: { kind: "ashlar", albedo: STONE, albedo2: MORTAR } as Paint,
  marble: { kind: "marble", albedo: MARBLE, albedo2: VEIN } as Paint,
  gold: { kind: "gold", albedo: GOLD } as Paint,
  plainGold: { kind: "gold", albedo: GOLD, scale: [0.3, 0.3] } as Paint,
};

/** A side wall with its windows cut through, extruded outward from the inside face at x = side * half, and everything on it. */
const sideWall = (scene: Scene, side: number) => {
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
  put(scene, geo, P.ashlar);
  const x = side * HALL.half;
  const frames: BufferGeometry[] = [];
  const beads: BufferGeometry[] = [];
  const tracery: BufferGeometry[] = [];
  for (const [i, z] of HALL.windows.entries()) {
    // the glass, set back in the wall
    const pane = fitUv(new ShapeGeometry(archPath(new Shape(), 0, WINDOW.half, WINDOW.sill, WINDOW.spring), 16));
    pane.applyMatrix4(new Matrix4().set(0, 0, side, side * (HALL.half + THICK * 0.72), 0, 1, 0, 0, 1, 0, 0, z, 0, 0, 0, 1));
    put(scene, pane, { kind: "stained", albedo: "#e4eef6", picture: windowPicture(i % 3), through: windowPicture(i % 3, false), glow: 1.0, line: 0.5 }, LAYER.glass);
    // the moulded frame round the opening, proud of the wall, and a gold bead inside it
    const frame = archBand(WINDOW.half, WINDOW.half + 0.2, WINDOW.sill - 0.05, WINDOW.spring);
    frames.push(ontoSideWall(new ExtrudeGeometry(frame, { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 20 }), side, x - side * 0.08, z));
    const bead = archBand(WINDOW.half - 0.02, WINDOW.half + 0.02, WINDOW.sill - 0.04, WINDOW.spring);
    beads.push(ontoSideWall(new ExtrudeGeometry(bead, { depth: 0.14, bevelEnabled: false, curveSegments: 20 }), side, x - side * 0.1, z));
    // tracery in the opening: a transom and a ring in the head (with the leads, they print on the floor with the
    // light); no mullion, whose line on the floor would run beside a figure's own shadow and read as one
    const mid = side * (HALL.half + THICK * 0.6);
    tracery.push(new BoxGeometry(0.12, 0.08, WINDOW.half * 2).translate(mid, 5.0, z));
    tracery.push(new TorusGeometry(0.42, 0.04, 6, 28).rotateY(Math.PI / 2).translate(mid, WINDOW.spring + 0.05, z));
    // the sill: a moulded marble shelf
    put(scene, at(new BoxGeometry(0.34, 0.12, WINDOW.half * 2 + 0.5), x - side * 0.12, WINDOW.sill - 0.11, z), P.marble);
  }
  merged(scene, frames, P.marble);
  merged(scene, beads, P.plainGold);
  merged(scene, tracery, { kind: "metal", albedo: "#8d93a3", line: 0.6 });
  // each window a curtained bay: velvet drawn back to either side and tied, on a gilt rod (a mesh a bay, so a lens
  // that sees one bay paints only that one)
  const velvet: Paint = { kind: "picture", albedo: DRAPE_BLUE, picture: drapePicture(), sheen: 0.5, line: 0.6, ao: 0.8 };
  for (const z of HALL.windows) {
    merged(scene, [ontoSideWall(drapeGeo(1), side, x, z), ontoSideWall(drapeGeo(-1), side, x, z)], velvet);
    merged(
      scene,
      drapeGilt().map((g) => ontoSideWall(g, side, x, z)),
      P.gold,
    );
  }
  // pilasters between the bays, each midway between two windows
  for (const z of HALL.bays) {
    put(scene, at(new BoxGeometry(0.16, 7.4, 0.72), x - side * 0.08, 1.35 + 3.7, z), { ...P.marble, flute: 0 });
    put(scene, at(new BoxGeometry(0.22, 0.32, 0.84), x - side * 0.11, 8.9, z), P.gold);
    put(scene, at(new BoxGeometry(0.22, 0.18, 0.84), x - side * 0.11, 1.48, z), P.marble);
  }
  // the dado: rose marble panels in cream frames, under its moulded cap
  const dado = new BoxGeometry(0.06, 1.3, HALL.back);
  put(scene, at(dado, x - side * 0.03, 0.65, HALL.back / 2), { kind: "marble", albedo: "#ece2d2", texture: dadoPicture(), map: "world", scale: [1.6, 1.3], line: 0.7 });
  // the skirting, the dado's cap, the string course under the sills, the cornice the vault springs from
  const m = wallMouldings(-HALL.back / 2 - 0.4, HALL.back / 2 + 0.4, { course: true });
  merged(scene, m.marble.map((g) => ontoSideWall(g, side, x, HALL.back / 2)), P.marble);
  merged(scene, m.gilt.map((g) => ontoSideWall(g, side, x, HALL.back / 2)), P.plainGold);
};

/** An end wall: the rectangle and the half round of the vault over it, with an opening cut through. */
const endWall = (scene: Scene, z: number, out: number, hole: Path | null, door: boolean) => {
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
  put(scene, geo, P.ashlar);
  // dado and rail along it (in two runs either side of a door)
  const face = z - out * 0.03;
  const runs: [number, number][] = door
    ? [
        [-HALL.half, -2.05],
        [2.05, HALL.half],
      ]
    : [[-HALL.half, HALL.half]];
  // the wall's own frame (x along it, z out into the room) turned onto it
  const onto = (g: BufferGeometry) => (out > 0 ? g.rotateY(Math.PI) : g).translate(0, 0, z);
  const marble: BufferGeometry[] = [];
  const gilt: BufferGeometry[] = [];
  for (const [x0, x1] of runs) {
    put(scene, at(new BoxGeometry(x1 - x0, 1.3, 0.06), (x0 + x1) / 2, 0.65, face), { kind: "marble", albedo: "#ece2d2", texture: dadoPicture(), map: "world", scale: [1.6, 1.3], line: 0.7 });
    const m = wallMouldings(x0, x1, { cornice: false });
    marble.push(...m.marble);
    gilt.push(...m.gilt);
  }
  const c = wallMouldings(-HALL.half - 0.4, HALL.half + 0.4, { dado: false });
  marble.push(...c.marble);
  gilt.push(...c.gilt);
  merged(scene, marble.map(onto), P.marble);
  merged(scene, gilt.map(onto), P.plainGold);
  // pilasters at the corners and either side of the middle
  for (const px of [-5.9, -2.9, 2.9, 5.9]) {
    put(scene, at(new BoxGeometry(0.72, 7.4, 0.16), px, 1.35 + 3.7, z - out * 0.08), P.marble);
    put(scene, at(new BoxGeometry(0.84, 0.32, 0.22), px, 8.9, z - out * 0.11), P.gold);
  }
};

/** Points round a half circle from angle a0 to a1 (radians) about (cr, cy): a moulding's round in a lathe profile. */
const round = (cr: number, cy: number, rad: number, a0: number, a1: number, n = 8): Vector2[] => {
  const pts: Vector2[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push(new Vector2(cr + rad * Math.cos(a), cy + rad * Math.sin(a)));
  }
  return pts;
};

/**
 * An Attic base turned on the lathe, from the plinth's top (y 0.3) to the shaft (radius 0.45 at y 0.75): a
 * broad lower torus, a fillet, the scotia's hollow, a fillet, a smaller upper torus, and the apophyge sweeping
 * into the shaft.
 */
const atticBase = () => {
  const pts: Vector2[] = [new Vector2(0, 0.3), new Vector2(0.57, 0.3)];
  pts.push(...round(0.52, 0.385, 0.085, -Math.PI / 2, Math.PI / 2, 7));
  pts.push(new Vector2(0.5, 0.47));
  for (let i = 0; i <= 5; i += 1) {
    const t = i / 5;
    pts.push(new Vector2(0.5 - 0.045 * Math.sin(Math.PI * t), 0.475 + 0.1 * t));
  }
  pts.push(new Vector2(0.49, 0.58));
  pts.push(...round(0.455, 0.63, 0.05, -Math.PI / 2, Math.PI / 2, 6));
  pts.push(new Vector2(0.462, 0.69), new Vector2(0.462, 0.705));
  for (let i = 1; i <= 2; i += 1) {
    const t = i / 2;
    pts.push(new Vector2(0.45 + 0.012 * (1 - t) ** 2, 0.705 + 0.045 * t));
  }
  pts.push(new Vector2(0, 0.75));
  return new LatheGeometry(pts, 32);
};

/** A fluted column of white marble on an Attic base and a square plinth, under a gilt capital and its abacus. */
const pillar = (scene: Scene, x: number, z: number, parts: Record<string, BufferGeometry[]>) => {
  parts.base?.push(new BoxGeometry(1.15, 0.3, 1.15).translate(x, 0.15, z));
  parts.base?.push(atticBase().translate(x, 0, z));
  parts.shaft?.push(new CylinderGeometry(0.42, 0.45, 7.95, 40, 1, true).translate(x, 0.75 + 3.975, z));
  parts.gilt?.push(new TorusGeometry(0.44, 0.045, 8, 32).rotateX(Math.PI / 2).translate(x, 8.72, z));
  parts.gilt?.push(new CylinderGeometry(0.64, 0.44, 0.48, 32).translate(x, 9.0, z));
  parts.gilt?.push(new TorusGeometry(0.62, 0.06, 8, 32).rotateX(Math.PI / 2).translate(x, 9.22, z));
  parts.base?.push(new BoxGeometry(1.36, 0.22, 1.36).translate(x, 9.36, z));
};

/** The throne: a carved gilt frame with a tall pointed back, tufted crimson velvet, lion finials, the crown on its crest. */
const throne = (scene: Scene) => {
  const y = HALL.dais;
  const z = 23.25;
  const gilt: Paint = { kind: "gold", albedo: GOLD, scale: [0.35, 0.35] };
  const velvet: Paint = { kind: "tufted", albedo: CRIMSON, scale: [0.5, 0.5] };
  const back = new Shape();
  back.moveTo(-0.8, 0);
  back.lineTo(0.8, 0);
  back.lineTo(0.8, 1.95);
  back.quadraticCurveTo(0.8, 2.3, 0.45, 2.42);
  back.quadraticCurveTo(0.12, 2.5, 0, 2.85);
  back.quadraticCurveTo(-0.12, 2.5, -0.45, 2.42);
  back.quadraticCurveTo(-0.8, 2.3, -0.8, 1.95);
  back.lineTo(-0.8, 0);
  put(scene, at(new ExtrudeGeometry(back, { depth: 0.18, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 16 }), 0, y, z + 0.2), gilt);
  const panel = new Shape();
  panel.moveTo(-0.58, 0.72);
  panel.lineTo(0.58, 0.72);
  panel.lineTo(0.58, 1.9);
  panel.quadraticCurveTo(0.58, 2.2, 0.3, 2.26);
  panel.quadraticCurveTo(0.08, 2.3, 0, 2.5);
  panel.quadraticCurveTo(-0.08, 2.3, -0.3, 2.26);
  panel.quadraticCurveTo(-0.58, 2.2, -0.58, 1.9);
  panel.lineTo(-0.58, 0.72);
  put(scene, at(new ExtrudeGeometry(panel, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 12 }), 0, y, z + 0.12), velvet);
  // the seat: a gilt box with a rolled edge, a tufted velvet cushion
  put(scene, at(new BoxGeometry(1.5, 0.52, 0.95), 0, y + 0.26, z - 0.28), gilt);
  put(scene, at(new CylinderGeometry(0.035, 0.035, 1.52, 12).rotateZ(Math.PI / 2), 0, y + 0.5, z - 0.76), gilt);
  put(scene, at(new BoxGeometry(1.3, 0.16, 0.86), 0, y + 0.6, z - 0.3), velvet);
  // the arms, carved: a rail sweeping forward from the back to a scroll that curls down over the front post, an
  // arched opening under the rail
  const arm = new Shape();
  arm.moveTo(0, 0);
  arm.lineTo(0, 0.56);
  arm.quadraticCurveTo(0.36, 0.62, 0.7, 0.575);
  arm.absarc(0.78, 0.44, 0.14, Math.PI * 0.56, -Math.PI * 0.62, true);
  arm.quadraticCurveTo(0.7, 0.26, 0.69, 0.2);
  arm.quadraticCurveTo(0.7, 0.06, 0.78, 0);
  arm.lineTo(0.58, 0);
  arm.quadraticCurveTo(0.6, 0.3, 0.46, 0.38);
  arm.quadraticCurveTo(0.26, 0.44, 0.14, 0.34);
  arm.quadraticCurveTo(0.1, 0.2, 0.1, 0);
  arm.closePath();
  for (const s of [-1, 1]) {
    const g = new ExtrudeGeometry(arm, { depth: 0.1, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 18 });
    put(scene, at(g.rotateY(Math.PI / 2), s * 0.78 - 0.05, y + 0.52, z + 0.16), gilt);
    // the scroll's eye, a turned boss through the arm, and the curl round it on each face
    const eyeY = y + 0.52 + 0.44;
    const eyeZ = z + 0.16 - 0.78;
    put(scene, at(new CylinderGeometry(0.05, 0.05, 0.2, 18).rotateZ(Math.PI / 2), s * 0.78, eyeY, eyeZ), gilt);
    for (const f of [-1, 1]) {
      put(scene, at(new TorusGeometry(0.09, 0.02, 8, 28, Math.PI * 1.6).rotateZ(-Math.PI * 0.35).rotateY(Math.PI / 2), s * 0.78 + f * 0.078, eyeY, eyeZ), gilt);
    }
    put(scene, at(finial(0.34), s * 0.72, y + 1.98, z + 0.3), gilt);
    // bun feet
    put(scene, at(new SphereGeometry(0.1, 14, 8).scale(1, 0.62, 1), s * 0.68, y + 0.06, z - 0.7), gilt);
    put(scene, at(new SphereGeometry(0.1, 14, 8).scale(1, 0.62, 1), s * 0.68, y + 0.06, z + 0.1), gilt);
  }
  // the crest, carved: an oval cartouche with a jewel, a C-scroll curling out on either side, the crown above
  const crest = new Shape();
  crest.absellipse(0, 0, 0.12, 0.15, 0, Math.PI * 2, false, 0);
  put(scene, at(new ExtrudeGeometry(crest, { depth: 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 24 }), 0, y + 2.98, z + 0.24), gilt);
  for (const s of [-1, 1]) {
    const c = new TorusGeometry(0.09, 0.026, 8, 20, Math.PI * 1.35).rotateZ(s > 0 ? -Math.PI * 0.55 : Math.PI * 0.2);
    put(scene, at(c, s * 0.2, y + 2.9, z + 0.28), gilt);
    put(scene, at(new SphereGeometry(0.03, 10, 8), s * 0.27, y + 2.82, z + 0.28), gilt);
  }
  // the crown on the crest
  const crown = new Shape();
  crown.moveTo(-0.2, 0);
  crown.lineTo(0.2, 0);
  crown.lineTo(0.2, 0.18);
  crown.lineTo(0.1, 0.1);
  crown.lineTo(0, 0.24);
  crown.lineTo(-0.1, 0.1);
  crown.lineTo(-0.2, 0.18);
  crown.closePath();
  put(scene, at(new ExtrudeGeometry(crown, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), 0, y + 3.13, z + 0.26), gilt);
  put(scene, at(new SphereGeometry(0.055, 12, 10).scale(1, 1.2, 0.6), 0, y + 2.98, z + 0.21), { kind: "plain", albedo: "#c23a4a", gloss: 30, spec: 0.5 });
};

/** A turned finial `h` high: a collar, a swelling urn, a neck and a knob, from its foot at the origin. */
const finial = (h: number) => {
  const prof: [number, number][] = [
    [0, 0],
    [0.05, 0],
    [0.06, 0.04],
    [0.035, 0.08],
    [0.065, 0.16],
    [0.075, 0.26],
    [0.055, 0.38],
    [0.022, 0.46],
    [0.03, 0.52],
    [0.045, 0.62],
    [0.035, 0.74],
    [0.012, 0.8],
    [0.014, 0.86],
    [0, 1],
  ];
  return new LatheGeometry(
    prof.map(([r, v]) => new Vector2(r * h * 3.2, v * h)),
    18,
  );
};

/** A tall gilt candle stand: foot, knopped stem, a dish of three candles, flames. */
const candleStand = (scene: Scene, x: number, z: number) => {
  const geos: BufferGeometry[] = [
    new CylinderGeometry(0.3, 0.38, 0.12, 24).translate(x, 0.06, z),
    new CylinderGeometry(0.12, 0.26, 0.2, 24).translate(x, 0.22, z),
    new CylinderGeometry(0.045, 0.06, 2.0, 12).translate(x, 1.3, z),
    new SphereGeometry(0.1, 14, 10).translate(x, 0.9, z),
    new SphereGeometry(0.08, 14, 10).translate(x, 1.6, z),
    new CylinderGeometry(0.36, 0.1, 0.16, 24).translate(x, 2.34, z),
  ];
  merged(scene, geos, P.gold);
  for (const [dx, dz] of [
    [0, 0],
    [0.22, 0],
    [-0.22, 0],
  ]) {
    put(scene, at(new CylinderGeometry(0.035, 0.035, 0.2, 10), x + (dx ?? 0), 2.52, z + (dz ?? 0)), { kind: "plain", albedo: "#f4efe4" });
    put(scene, at(new SphereGeometry(0.035, 10, 8).scale(1, 2, 1), x + (dx ?? 0), 2.68, z + (dz ?? 0)), { kind: "flame", albedo: "#ffcf7a", glow: 1.3 }, LAYER.glass);
  }
};

/** A gilt chandelier hung on a chain from the vault: a ring of candles. */
const chandelier = (scene: Scene, z: number) => {
  const y = 6.9;
  const geos: BufferGeometry[] = [
    new TorusGeometry(0.85, 0.05, 8, 40).rotateX(Math.PI / 2).translate(0, y, z),
    new TorusGeometry(0.5, 0.035, 8, 32).rotateX(Math.PI / 2).translate(0, y + 0.35, z),
    new CylinderGeometry(0.03, 0.03, HALL.wall + HALL.half - y - 0.2, 6).translate(0, (y + HALL.wall + HALL.half - 0.2) / 2, z),
    new SphereGeometry(0.14, 12, 10).translate(0, y - 0.1, z),
  ];
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    geos.push(new CylinderGeometry(0.05, 0.03, 0.06, 10).translate(Math.cos(a) * 0.85, y + 0.05, z + Math.sin(a) * 0.85));
  }
  merged(scene, geos, P.gold);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const cx = Math.cos(a) * 0.85;
    const cz = z + Math.sin(a) * 0.85;
    put(scene, at(new CylinderGeometry(0.025, 0.025, 0.16, 8), cx, y + 0.16, cz), { kind: "plain", albedo: "#f4efe4" });
    put(scene, at(new SphereGeometry(0.03, 8, 6).scale(1, 2, 1), cx, y + 0.3, cz), { kind: "flame", albedo: "#ffcf7a", glow: 1.3 }, LAYER.glass);
  }
};

/** Build the hall. */
export const throneRoom = (): Scene => {
  const scene = new Scene();

  // THE FLOOR: polished flags laid on the diagonal down the nave, a rose marble border, straight flags in the aisles, inlays between the pillars
  // cream and a cool blue-grey marble: the floor's checker is the cool the warm walls and carpet play against
  const nave: Paint = { kind: "floor", albedo: "#ebe2d2", albedo2: "#b3b9c6", reflect: 0.3 };
  const aisle: Paint = { kind: "stone", albedo: "#e8dfd0", albedo2: "#d6c8b6", scale: [2.4, 2.4], reflect: 0.25 };
  const rose: Paint = { kind: "marble", albedo: SLATE, albedo2: "#aab2c4", scale: [1.2, 1.2], reflect: 0.3, gloss: 40, spec: 0.2 };
  const flat = (w: number, d: number, x: number, z: number, p: Paint) => put(scene, at(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), x, 0, z), p, LAYER.mirror);
  flat(7.1, HALL.back, 0, HALL.back / 2, nave);
  for (const s of [-1, 1]) {
    flat(0.4, HALL.back, s * 3.75, HALL.back / 2, rose);
    flat(2.55, HALL.back, s * 5.225, HALL.back / 2, aisle);
  }
  flat(7.1, 0.4, 0, 19.6, rose);
  flat(7.1, 0.4, 0, 0.4, rose);
  for (const z of HALL.pillars.map((p) => p - 2)) {
    for (const s of [-1, 1]) {
      put(scene, at(new CircleGeometry(0.62, 40).rotateX(-Math.PI / 2), s * 2.45, 0.004, z), { kind: "picture", albedo: "#ffffff", picture: inlayPicture(), reflect: 0.3, gloss: 40, spec: 0.2, line: 0.4 }, LAYER.mirror);
    }
  }
  // THE CARPET up the middle: a woven runner, lying in a few soft ripples, its ends fringed
  const runLen = 19.2;
  const run = new PlaneGeometry(2.3, runLen, 4, 160).rotateX(-Math.PI / 2);
  const rp = run.getAttribute("position");
  for (let i = 0; i < rp.count; i += 1) {
    const zz = rp.getZ(i);
    const ripple = Math.max(0, Math.sin(zz * 0.9 + 1.2)) ** 6 * 0.035 + Math.max(0, Math.sin(zz * 0.37 - 0.4)) ** 8 * 0.03;
    const edge = Math.abs(rp.getX(i)) > 1.14 ? -0.01 : 0;
    rp.setY(i, 0.018 + ripple + edge);
  }
  run.computeVertexNormals();
  const carpet: Paint = { kind: "carpet", albedo: CARPET, albedo2: GOLD, scale: [1, runLen / 4.6] };
  put(scene, at(run, 0, 0, 0.8 + runLen / 2), carpet, LAYER.mirror);

  // WALLS, end walls, the vault and its ribs
  for (const side of [-1, 1]) {
    sideWall(scene, side);
  }
  const roseHole = new Path();
  roseHole.absarc(0, 10.4, 1.7, 0, Math.PI * 2, false);
  endWall(scene, HALL.back, 1, roseHole, false);
  put(scene, fitUv(at(new CircleGeometry(1.7, 48), 0, 10.4, HALL.back + THICK * 0.7)), { kind: "stained", albedo: "#ffffff", picture: rosePicture(), glow: 0.95, line: 0.5 }, LAYER.glass);
  put(scene, at(new TorusGeometry(1.78, 0.12, 10, 64), 0, 10.4, HALL.back - 0.04), P.gold);
  put(scene, at(new TorusGeometry(2.0, 0.14, 10, 64), 0, 10.4, HALL.back - 0.02), P.marble);
  endWall(scene, 0, -1, null, true);
  // the great doors, set back in the opening, and their gilt frame; the kingdom's arms over them
  const doorShape = archPath(new Shape(), 0, 1.7, 0, 4.4);
  put(scene, fitUv(at(new ShapeGeometry(doorShape, 24), 0, 0, -0.42)), { kind: "picture", albedo: OAK, picture: doorPicture(), gloss: 16, spec: 0.08 });
  const frame = archBand(1.7, 2.05, 0, 4.4);
  put(scene, at(new ExtrudeGeometry(frame, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 24 }), 0, 0, 0.0), P.gold);
  put(scene, fitUv(at(new PlaneGeometry(2.6, 3.05), 0, 7.6, 0.06)), { kind: "picture", albedo: GOLD, picture: armsPicture(), alphaTest: true, line: 0.7 });

  const vault = new CylinderGeometry(HALL.half, HALL.half, HALL.back + 0.8, 64, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2);
  put(scene, at(vault, 0, HALL.wall, HALL.back / 2), { kind: "vault", albedo: "#e9e1d2", picture: cofferPicture(), scale: [16, 20], line: 0.5 });
  const ribs: BufferGeometry[] = [];
  for (const z of [0.4, ...HALL.pillars, HALL.back - 0.4]) {
    ribs.push(new TorusGeometry(HALL.half - 0.1, 0.16, 8, 64, Math.PI).translate(0, HALL.wall, z));
  }
  merged(scene, ribs, P.gold);

  // THE PILLARS, the architrave along each row, a banner on each pillar's face toward the carpet
  const parts: Record<string, BufferGeometry[]> = { base: [], shaft: [], gilt: [] };
  for (const z of HALL.pillars) {
    for (const side of [-1, 1]) {
      pillar(scene, side * HALL.pillarX, z, parts);
    }
  }
  merged(scene, parts.base ?? [], P.marble);
  for (const g of parts.shaft ?? []) {
    put(scene, g, { ...P.marble, flute: 18 });
  }
  merged(scene, parts.gilt ?? [], P.gold);
  for (const side of [-1, 1]) {
    put(scene, at(new BoxGeometry(0.95, 0.5, HALL.back + 0.8), side * HALL.pillarX, 9.72, HALL.back / 2), P.marble);
    put(scene, at(new BoxGeometry(1.0, 0.1, HALL.back + 0.8), side * HALL.pillarX, 9.42, HALL.back / 2), P.gold);
  }
  const rods: BufferGeometry[] = [];
  for (const [bay, z] of HALL.pillars.entries()) {
    for (const side of [-1, 1]) {
      const x = side * HALL.pillarX;
      const banner = fitUv(clothGeo(0.84, 4.7, 3, 0.05, 24, 4));
      banner.rotateY(side < 0 ? Math.PI / 2 : -Math.PI / 2);
      put(scene, at(banner, x - side * 0.5, 7.68, z), { kind: "picture", albedo: ROYAL, picture: bannerPicture(bay % 2 === 1 ? "crown" : "lion"), alphaTest: true, sheen: 0.2, line: 0.8 });
      rods.push(new CylinderGeometry(0.035, 0.035, 1.05, 8).rotateX(Math.PI / 2).translate(x - side * 0.5, 7.72, z));
      for (const e of [-0.52, 0.52]) {
        rods.push(new SphereGeometry(0.05, 8, 6).translate(x - side * 0.5, 7.72, z + e));
      }
    }
  }
  merged(scene, rods, P.gold);

  // THE DAIS: three steps of marble, each tread's edge a rounded bullnose over a gold bead, the carpet running up
  // them and falling over each nosing
  const steps: [number, number, number][] = [
    [7.2, 0, 20],
    [5.6, 0.28, 20.7],
    [4.0, 0.56, 21.4],
  ];
  const stair = { ...carpet, scale: [1, 0.8] as [number, number] };
  const treads: BufferGeometry[] = [];
  const beads: BufferGeometry[] = [];
  for (const [w, y, z] of steps) {
    const d = HALL.back - z;
    treads.push(new BoxGeometry(w, 0.28, d).translate(0, y + 0.14, z + d / 2));
    treads.push(new CylinderGeometry(0.055, 0.055, w, 20).rotateZ(Math.PI / 2).translate(0, y + 0.225, z));
    beads.push(new CylinderGeometry(0.016, 0.016, w, 8).rotateZ(Math.PI / 2).translate(0, y + 0.152, z - 0.008));
    put(scene, at(new BoxGeometry(2.3, 0.02, d + 0.02), 0, y + 0.29, z + d / 2 - 0.01), stair);
    put(scene, at(new CylinderGeometry(0.066, 0.066, 2.3, 20, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), 0, y + 0.225, z), stair);
    put(scene, at(new BoxGeometry(2.3, 0.23, 0.012), 0, y + 0.11, z - 0.06), stair);
  }
  merged(scene, treads, P.marble);
  merged(scene, beads, P.gold);
  // THE GREAT HANGING behind the throne, in folds, on its gilt rod; the canopy over it
  const hang = fitUv(clothGeo(3.6, 4.9, 5, 0.06, 40, 6)).rotateY(Math.PI);
  put(scene, at(hang, 0, 6.82, HALL.back - 0.12), { kind: "picture", albedo: ROYAL, picture: hangingPicture(), alphaTest: true, sheen: 0.2, line: 0.8 });
  put(scene, at(new CylinderGeometry(0.05, 0.05, 4.1, 10).rotateZ(Math.PI / 2), 0, 6.86, HALL.back - 0.14), P.gold);
  for (const e of [-2.08, 2.08]) {
    put(scene, at(new SphereGeometry(0.09, 10, 8), e, 6.86, HALL.back - 0.14), P.gold);
  }
  // canopy: a velvet tester projecting from the wall, a gilt cornice, a scalloped valance
  put(scene, at(new BoxGeometry(4.2, 0.12, 1.4), 0, 7.6, HALL.back - 0.7), { kind: "velvet", albedo: CRIMSON, scale: [0.8, 0.8] });
  put(scene, at(new BoxGeometry(4.3, 0.16, 0.08), 0, 7.72, HALL.back - 1.42), P.gold);
  for (const s of [-1, 1]) {
    put(scene, at(new BoxGeometry(0.08, 0.16, 1.45), s * 2.15, 7.72, HALL.back - 0.72), P.gold);
  }
  const valance = fitUv(new PlaneGeometry(4.3, 0.62)).rotateY(Math.PI);
  put(scene, at(valance, 0, 7.32, HALL.back - 1.43), { kind: "picture", albedo: CRIMSON, picture: valancePicture(), alphaTest: true, sheen: 0.4, line: 0.6 });
  for (const s of [-1, 1]) {
    const side = fitUv(new PlaneGeometry(1.42, 0.62)).rotateY(Math.PI / 2);
    put(scene, at(side, s * 2.16, 7.32, HALL.back - 0.72), { kind: "picture", albedo: CRIMSON, picture: valancePicture(), alphaTest: true, sheen: 0.4, line: 0.6 });
  }
  throne(scene);
  candleStand(scene, 2.9, 20.6);
  candleStand(scene, -2.9, 20.6);
  chandelier(scene, 6);
  chandelier(scene, 14);
  scene.traverse((o) => {
    o.updateMatrix();
    o.updateMatrixWorld();
  });
  return scene;
};

/** A stand-in for a drawn figure: it casts the figure's shadow into the set, and is never painted. */
export const standIn = (scene: Scene, x: number, y: number, z: number, height: number) => {
  // a person's shape, so the shadow on the floor reads as one: legs, a body with its arms, shoulders, a head
  const k = height / 1.62;
  const parts = [
    new CylinderGeometry(0.075, 0.06, 0.8, 8).translate(-0.1, 0.4, 0),
    new CylinderGeometry(0.075, 0.06, 0.8, 8).translate(0.1, 0.4, 0),
    new CylinderGeometry(0.2, 0.16, 0.62, 10).translate(0, 1.08, 0),
    new CylinderGeometry(0.05, 0.045, 0.62, 6).translate(-0.25, 1.06, 0),
    new CylinderGeometry(0.05, 0.045, 0.62, 6).translate(0.25, 1.06, 0),
    new SphereGeometry(0.2, 10, 6).scale(1.15, 0.4, 0.7).translate(0, 1.36, 0),
    new SphereGeometry(0.115, 10, 8).scale(1, 1.15, 1).translate(0, 1.5, 0),
  ].map((g) => g.scale(k, k, k).translate(x, y, z));
  return merged(scene, parts, { kind: "plain", albedo: "#000000" }, LAYER.caster) ?? put(scene, new CylinderGeometry(0.2, 0.17, height, 12).translate(x, y + height / 2, z), { kind: "plain", albedo: "#000000" }, LAYER.caster);
};

