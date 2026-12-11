import "../../fonts.css";
import { type Mesh, PerspectiveCamera, Vector3 } from "three";
import { H, W } from "../../engine/layout";
import { parseScript } from "../../engine/parse";
import { EPISODES } from "../../episodes/index";
import { setBodyMode } from "../body-mode";
import { loadFonts } from "../index";
import { DEFOCUS, focusOf, SETUPS } from "./setups";
import { type DrawOpts, drawSetupFrame, type FrameTiming, type Lens, shadowsFor } from "./shot";
import { PAINTED } from "./textures";
import { LIBRARY_LIGHT, librarySheet } from "./library";
import { debugView, prepareSet, renderSet, renderShadow, setLens, type Timing } from "./toon";
import { standIn, THRONE_LIGHT, throneRoom } from "./throne";

/**
 * Browser half of `node scripts/spike-3d.cjs`: builds the throne room once and
 * draws its set-ups, timing every pass; also the set alone (the plate), and a
 * check that painting the same frame twice gives the same bytes.
 */

const episode = parseScript(EPISODES["repair-ep01"] ?? "");
setBodyMode("3d");
const t0 = performance.now();
const scene = throneRoom();
const build = performance.now() - t0;
const canvas = document.createElement("canvas");
canvas.width = 1080;
canvas.height = 1920;

/** The lens as shot.ts makes it (kept in step with lensOf there). */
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
    const p = new Vector3(...lens.to).project(cam);
    const sx = ((p.x + 1) / 2) * W;
    const sy = ((1 - p.y) / 2) * H;
    cam.setViewOffset(W, H, sx - lens.frameAt[0], sy - lens.frameAt[1], W, H);
    cam.updateProjectionMatrix();
  }
  return cam;
};

type FrameOpts = DrawOpts & { png?: boolean; debug?: number; plate?: boolean };
type Prep = { build: number; painted: number; textures: number; upload: number; compile: number; fills: number; meshes: number; triangles: number };

type Api = {
  names: () => string[];
  frame: (name: string, opts: FrameOpts) => Promise<{ png: string; timing: FrameTiming | Timing; shadow: number; prep: Prep | null }>;
  repeat: (name: string) => Promise<{ same: boolean; a: number; b: number }>;
  /** the material library on one sheet, labelled */
  library: () => Promise<{ png: string; timing: Timing }>;
  /** where world points fall in a set-up's frame (pixels), to check by eye where a shadow or a pool should be */
  project: (name: string, points: [number, number, number][]) => [number, number][];
};

let lastShadow = "";
let prepared: Prep | null = null;

const ready = async (name: string) => {
  await loadFonts();
  const setup = SETUPS.find((s) => s.name === name);
  if (!setup) {
    throw new Error(`no set-up ${name}`);
  }
  let prep: Prep | null = null;
  if (!prepared) {
    const p = prepareSet(scene, lensOf(setup.lens), THRONE_LIGHT);
    let meshes = 0;
    let triangles = 0;
    scene.traverse((o) => {
      const g = (o as Mesh).geometry;
      if ((o as Mesh).isMesh && g) {
        meshes += 1;
        triangles += (g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3;
      }
    });
    prepared = { build, painted: Math.round(PAINTED.ms), textures: PAINTED.count, upload: Math.round(p.upload), compile: Math.round(p.compile), fills: Math.round(p.fills), meshes, triangles: Math.round(triangles) };
    prep = prepared;
  }
  let shadow = 0;
  if (lastShadow !== name) {
    shadow = shadowsFor(scene, THRONE_LIGHT, setup, standIn);
    lastShadow = name;
  }
  setLens({ focus: focusOf(setup), blur: DEFOCUS[name] ?? 0 });
  return { setup, prep, shadow };
};

const hashOf = (ctx: CanvasRenderingContext2D) => {
  const d = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
  let h = 0;
  for (let i = 0; i < d.length; i += 1) {
    h = (h * 31 + (d[i] ?? 0)) % 2_147_483_647;
  }
  return h;
};

const api: Api = {
  names: () => SETUPS.map((s) => s.name),
  frame: async (name, opts) => {
    const { setup, prep, shadow } = await ready(name);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("no 2D context");
    }
    debugView(opts.debug ?? 0);
    if (opts.plate) {
      const timing = renderSet(scene, lensOf(setup.lens), THRONE_LIGHT, ctx, opts.scale ?? 1, setup.shot);
      return { png: opts.png === false ? "" : canvas.toDataURL("image/png"), timing, shadow, prep };
    }
    const timing = drawSetupFrame(ctx, episode, setup, scene, THRONE_LIGHT, opts);
    return { png: opts.png === false ? "" : canvas.toDataURL("image/png"), timing, shadow, prep };
  },
  repeat: async (name) => {
    const { setup } = await ready(name);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("no 2D context");
    }
    renderSet(scene, lensOf(setup.lens), THRONE_LIGHT, ctx, 1, setup.shot);
    const a = hashOf(ctx);
    // something else in between, then the same again
    const other = SETUPS.find((s) => s.name !== name) ?? setup;
    renderSet(scene, lensOf(other.lens), THRONE_LIGHT, ctx, 1, other.shot);
    renderSet(scene, lensOf(setup.lens), THRONE_LIGHT, ctx, 1, setup.shot);
    const b = hashOf(ctx);
    return { same: a === b, a, b };
  },
  library: async () => {
    await loadFonts();
    const sheet = librarySheet();
    const out = document.createElement("canvas");
    out.width = 1920;
    out.height = 1080;
    const ctx = out.getContext("2d");
    if (!ctx) {
      throw new Error("no 2D context");
    }
    renderShadow(sheet.scene, LIBRARY_LIGHT);
    lastShadow = "";
    const timing = renderSet(sheet.scene, sheet.camera, LIBRARY_LIGHT, ctx, 1, 0, { blur: 0 });
    ctx.font = "600 26px sans-serif";
    ctx.textAlign = "center";
    for (const l of sheet.labels) {
      const v = l.at.clone().project(sheet.camera);
      const x = ((v.x + 1) / 2) * out.width;
      const y = ((1 - v.y) / 2) * out.height + 30;
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.fillRect(x - 70, y - 24, 140, 32);
      ctx.fillStyle = "#222";
      ctx.fillText(l.kind, x, y);
    }
    return { png: out.toDataURL("image/png"), timing };
  },
  project: (name, points) => {
    const setup = SETUPS.find((s) => s.name === name) ?? SETUPS[0];
    if (!setup) {
      return [];
    }
    const cam = lensOf(setup.lens);
    return points.map((p) => {
      const v = new Vector3(...p).project(cam);
      return [Math.round(((v.x + 1) / 2) * W), Math.round(((1 - v.y) / 2) * H)];
    });
  },
};

(window as unknown as { spike: Api }).spike = api;
