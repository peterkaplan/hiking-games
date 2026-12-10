import { type Object3D, PerspectiveCamera, Raycaster, type Scene, Vector3 } from "three";
import { H, W } from "../../engine/layout";
import { FEMALE, MALE } from "../../engine/rig";
import { type Staged, stageAt } from "../../engine/stage";
import type { Episode, Shot } from "../../engine/types";
import { setKeyLight } from "../body3d/gl";
import { drawChrome, drawLines } from "../captions";
import { drawCast, drawGlow } from "../final";
import { drawVignette } from "../fx";
import { LOOK_TABLE } from "../looks";
import { setStyle } from "../style";
import { LAYER, type Lighting, renderSet, renderShadow, type Timing } from "./toon";

/**
 * A shot in a set built in 3D: one lens for the set and the figures. The set
 * is painted by the toon renderer (toon.ts); each figure is drawn exactly as
 * the 2D engine draws it (drawCast: the modelled body, the drawn head), but
 * where the lens says it stands: its size from its distance, its place from
 * the projection of its hips, its lean from the converging verticals, the
 * body tipped by the lens's real angle above or below it, lit from where the
 * set's sun really is, and washed into the shade when the set says the sun
 * does not reach it.
 */

/** A drawn figure's head radius, in metres (town.ts: head radius 60 px at 4 m through a 2380 px lens). */
export const HEAD_R = 0.1;

export type Lens = {
  /** where the lens is and what it looks at, metres */
  from: [number, number, number];
  to: [number, number, number];
  /** vertical field of view, degrees */
  fov: number;
  /** keep the lens level and shift the picture instead of tipping (an eye-level shot's straight verticals) */
  level?: boolean;
  /** where on the frame `to` lands, in frame pixels, by shifting the picture */
  frameAt?: [number, number];
};

export type CastMark = {
  id: string;
  /** where the feet are, metres */
  at: [number, number, number];
  /** which way the figure faces: radians from +z toward +x */
  face: number;
  /** seen past from behind, in the foreground */
  fg?: boolean;
  /** out of focus, frame pixels of blur */
  blur?: number;
  /** extra flags for the figure (chin-down, ...) */
  flags?: string[];
};

export type Setup = {
  name: string;
  /** the episode's shot whose acting, lines and timing this frame takes (1-based) */
  shot: number;
  /** seconds into the shot */
  at: number;
  lens: Lens;
  cast: CastMark[];
  /** how soft the set is behind the figures, frame pixels */
  setBlur: number;
};

export type FrameTiming = Timing & { cached: boolean; figures: number; post: number; total: number };

const LAYOUT_FLAGS = new Set(["@l", "@c", "@r", "near", "far", "front", "left", "right", "fg", "low", "high"]);

const lensOf = (lens: Lens) => {
  const cam = new PerspectiveCamera(lens.fov, W / H, 0.1, 120);
  cam.position.set(...lens.from);
  if (lens.level) {
    cam.lookAt(lens.to[0], lens.from[1], lens.to[2]);
  } else {
    cam.lookAt(...lens.to);
  }
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  if (lens.frameAt) {
    // shift the picture so `to` lands where it is asked to
    const p = new Vector3(...lens.to).project(cam);
    const sx = ((p.x + 1) / 2) * W;
    const sy = ((1 - p.y) / 2) * H;
    cam.setViewOffset(W, H, sx - lens.frameAt[0], sy - lens.frameAt[1], W, H);
    cam.updateProjectionMatrix();
  }
  return cam;
};

const onFrame = (cam: PerspectiveCamera, p: Vector3) => {
  const q = p.clone().project(cam);
  return { x: ((q.x + 1) / 2) * W, y: ((1 - q.y) / 2) * H };
};

const male = (episode: Episode, id: string) => Boolean(LOOK_TABLE[episode.cast[id]?.look ?? ""]?.male);

let probe: Raycaster | null = null;

/** How much of the figure the sun reaches: rays toward the sun from its head, chest and hips. */
const sunOn = (scene: Scene, light: Lighting, feet: Vector3, tall: number) => {
  if (!probe) {
    probe = new Raycaster();
  }
  probe.layers.set(LAYER.solid);
  const dir = new Vector3(...light.sun).normalize();
  const solids: Object3D[] = scene.children.filter((o) => o.layers.isEnabled(LAYER.solid));
  let lit = 0;
  const heights = [0.95, 0.7, 0.45];
  for (const k of heights) {
    probe.set(feet.clone().add(new Vector3(0, tall * k, 0)), dir);
    probe.far = 60;
    lit += probe.intersectObjects(solids, false).length === 0 ? 1 : 0;
  }
  return lit / heights.length;
};

type Placed = {
  staged: Staged;
  depth: number;
  turnAt: { x: number; y: number; angle: number };
  mark: CastMark;
  lit: number;
  key: [number, number, number];
  /** the soft shadow under the feet, as the lens sees a disc on the floor */
  pool: { x: number; y: number }[];
};

/** A disc on the floor round the feet, through the lens. */
const poolOf = (cam: PerspectiveCamera, feet: Vector3, r: number) => {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    out.push(onFrame(cam, feet.clone().add(new Vector3(Math.cos(a) * r, 0.005, Math.sin(a) * r * 0.8))));
  }
  return out;
};

/** Where each figure lands under the lens, and how it is turned, tipped and lit. */
const place = (episode: Episode, shot: Shot, drawnT: number, setup: Setup, cam: PerspectiveCamera, scene: Scene, light: Lighting): Placed[] => {
  const staged = stageAt(shot, drawnT);
  const focal = H / 2 / Math.tan(((cam.fov * Math.PI) / 180) / 2);
  const camRight = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
  const sunCam = new Vector3(...light.sun).normalize().transformDirection(cam.matrixWorldInverse);
  const out: Placed[] = [];
  for (const mark of setup.cast) {
    const st = staged.find((s) => s.subject.id === mark.id);
    if (!st) {
      continue;
    }
    const build = male(episode, mark.id) ? MALE : FEMALE;
    const feet = new Vector3(...mark.at);
    const head = feet.clone().add(new Vector3(0, build.floorY * HEAD_R, 0));
    const hips = head.clone().add(new Vector3(0, -6 * HEAD_R, 0));
    const depth = -hips.clone().applyMatrix4(cam.matrixWorldInverse).z;
    const u = (HEAD_R * focal) / depth;
    const at = onFrame(cam, hips);
    const up = onFrame(cam, hips.clone().add(new Vector3(0, 0.5, 0)));
    const angle = Math.atan2(up.x - at.x, at.y - up.y);
    const chest = hips.clone().add(new Vector3(0, 3 * HEAD_R, 0));
    const toCam = cam.position.clone().sub(chest);
    const flat = Math.hypot(toCam.x, toCam.z);
    const pitch = Math.atan2(toCam.y, flat);
    const persp = HEAD_R / toCam.length();
    const facing = new Vector3(Math.sin(mark.face), 0, Math.cos(mark.face));
    const toward = new Vector3(toCam.x, 0, toCam.z).normalize();
    const yaw = Math.acos(Math.max(-1, Math.min(1, facing.dot(toward))));
    const side = facing.dot(camRight) < 0 ? -1 : 1;
    const turn = side * Math.max(0, Math.min(1, (yaw - 0.24) / 0.62));
    const flags = [
      ...st.subject.flags.filter((f) => !LAYOUT_FLAGS.has(f)),
      ...(mark.flags ?? []),
      ...(mark.fg ? ["fg"] : []),
      "set3d",
      `pitch:${pitch.toFixed(4)}`,
      `persp:${persp.toFixed(5)}`,
    ];
    const subject = { ...st.subject, flags };
    // seen past from behind: a little turned, the way the shoulder leads
    let drawnTurn = turn === 0 ? side * 0.01 : turn;
    if (mark.fg) {
      drawnTurn = -side * 0.3;
    }
    const placed: Staged = { ...st, subject, x: at.x, y: at.y - 6 * u, u, turn: drawnTurn, away: Boolean(mark.fg) };
    // the sun in the figure's own space: x the way it faces on the screen, z toward the lens
    const key: [number, number, number] = [sunCam.x * side, sunCam.y, sunCam.z];
    out.push({ staged: placed, depth, turnAt: { ...at, angle }, mark, lit: sunOn(scene, light, feet, build.floorY * HEAD_R), key, pool: poolOf(cam, feet, 0.3) });
  }
  // far ones first
  return out.sort((a, b) => b.depth - a.depth);
};

let setCanvas: HTMLCanvasElement | null = null;
let setKey = "";
let layer: HTMLCanvasElement | null = null;

const canvasLike = (ctx: CanvasRenderingContext2D, c: HTMLCanvasElement | null) => {
  const out = c ?? document.createElement("canvas");
  if (out.width !== ctx.canvas.width || out.height !== ctx.canvas.height) {
    out.width = ctx.canvas.width;
    out.height = ctx.canvas.height;
  }
  return out;
};

export type DrawOpts = {
  /** paint the set again even when the lens has not moved (a moving lens) */
  fresh?: boolean;
  /** the set's resolution against the frame's */
  scale?: number;
  /** light the figures from the set's sun; off keeps the house light */
  matchLight?: boolean;
  /** the episode's chrome and captions */
  captions?: boolean;
};

/**
 * Draw one frame of a setup: the set under its lens, the figures where the
 * lens puts them, the finish over all. Returns where the time went.
 */
export const drawSetupFrame = (ctx: CanvasRenderingContext2D, episode: Episode, setup: Setup, scene: Scene, light: Lighting, opts: DrawOpts = {}): FrameTiming => {
  const t0 = performance.now();
  setStyle("cel");
  const shot = episode.shots[setup.shot - 1];
  if (!shot) {
    throw new Error(`no shot ${setup.shot}`);
  }
  const localT = Math.min(setup.at, shot.duration - 0.05);
  const time = shot.start + localT;
  const drawnT = Math.floor(localT * 12) / 12;
  const cam = lensOf(setup.lens);
  const { width, height } = ctx.canvas;
  ctx.setTransform(width / W, 0, 0, height / H, 0, 0);
  const pixel = width / W;
  // the set: painted once per lens and kept, unless the lens moves
  setCanvas = canvasLike(ctx, setCanvas);
  const sctx = setCanvas.getContext("2d");
  if (!sctx) {
    throw new Error("no 2D context");
  }
  const key = `${setup.name}|${opts.scale ?? 1}`;
  let timing: Timing = { shadow: 0, paint: 0, air: 0, finish: 0, read: 0 };
  const cached = !opts.fresh && key === setKey;
  if (!cached) {
    timing = renderSet(scene, cam, light, sctx, opts.scale ?? 1, setup.shot);
    setKey = key;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (setup.setBlur > 0) {
    ctx.filter = `blur(${setup.setBlur * pixel}px)`;
  }
  ctx.drawImage(setCanvas, 0, 0);
  ctx.filter = "none";
  ctx.restore();
  const tf = performance.now();
  // the figures
  layer = canvasLike(ctx, layer);
  const lctx = layer.getContext("2d");
  if (!lctx) {
    throw new Error("no 2D context");
  }
  const placed = place(episode, shot, drawnT, setup, cam, scene, light);
  for (const p of placed) {
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.setTransform(width / W, 0, 0, height / H, 0, 0);
    // the figure stands along the lens's vertical where it is, not the frame's
    lctx.translate(p.turnAt.x, p.turnAt.y);
    lctx.rotate(p.turnAt.angle);
    lctx.translate(-p.turnAt.x, -p.turnAt.y);
    if (!p.mark.fg) {
      // the shadow pooled under the feet, laid on the set's floor
      lctx.save();
      lctx.setTransform(width / W, 0, 0, height / H, 0, 0);
      lctx.filter = `blur(${(6 * pixel).toFixed(1)}px)`;
      lctx.fillStyle = "rgba(70,50,110,0.34)";
      lctx.beginPath();
      for (const [i, q] of p.pool.entries()) {
        if (i === 0) {
          lctx.moveTo(q.x, q.y);
        } else {
          lctx.lineTo(q.x, q.y);
        }
      }
      lctx.closePath();
      lctx.fill();
      lctx.restore();
    }
    setKeyLight(opts.matchLight === false ? null : p.key);
    drawCast(lctx, episode, shot, [p.staged], localT, time, drawnT);
    setKeyLight(null);
    // out of the sun: the set's shade over the figure
    if (p.lit < 0.99 && !p.mark.fg) {
      lctx.save();
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalCompositeOperation = "source-atop";
      lctx.fillStyle = `rgba(70,64,120,${(0.2 * (1 - p.lit)).toFixed(3)})`;
      lctx.fillRect(0, 0, layer.width, layer.height);
      lctx.restore();
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (p.mark.blur) {
      ctx.filter = `blur(${p.mark.blur * pixel}px)`;
    }
    ctx.drawImage(layer, 0, 0);
    ctx.filter = "none";
    ctx.restore();
  }
  const figures = performance.now() - tf;
  const tp = performance.now();
  drawGlow(ctx, shot);
  drawVignette(ctx, 0.3);
  if (opts.captions !== false) {
    drawLines(ctx, episode, shot, localT, time, placed.map((p) => p.staged));
    drawChrome(ctx, episode, time);
  }
  const post = performance.now() - tp;
  return { ...timing, cached, figures, post, total: performance.now() - t0 };
};

/** Cast the figures' shadows into the set from where they stand: the sun's depth is rendered again. */
export const shadowsFor = (scene: Scene, light: Lighting, setup: Setup, standIn: (s: Scene, x: number, y: number, z: number, h: number) => Object3D) => {
  for (const o of [...scene.children]) {
    if (o.userData.standIn) {
      scene.remove(o);
    }
  }
  for (const m of setup.cast) {
    const o = standIn(scene, m.at[0], m.at[1], m.at[2], 1.62);
    o.userData.standIn = true;
    o.updateMatrix();
    o.updateMatrixWorld();
  }
  return renderShadow(scene, light);
};
