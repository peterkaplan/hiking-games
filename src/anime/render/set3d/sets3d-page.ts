import "../../fonts.css";
import { parseScript } from "../../engine/parse";
import type { Shot } from "../../engine/types";
import { EPISODES } from "../../episodes/index";
import { drawBackground } from "../backgrounds";
import { loadFonts } from "../index";
import { cameraFor, canPort, type PortedSet, type PrintTiming, portLocation, printPorted, type View } from "./port";
import { hasRig, rigFor } from "./port-sets";
import { debugView } from "./toon";

/**
 * Browser half of `node scripts/sets3d.cjs`: each location's 2D set, and its
 * 3D port through the set's own lens and from high and low.
 */

const W = 1080;
const H = 1920;
const deg = Math.PI / 180;

export const VIEWS: Record<string, View> = {
  eye: {},
  high: { eye: 3.2, pitch: -22 * deg },
  low: { eye: 0.45, pitch: 12 * deg },
};

const canvas = () => {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) {
    throw new Error("no 2D context");
  }
  return { c, ctx };
};

const shotOf = (location: string, fx: string[]): Shot => ({
  index: 0,
  beat: "",
  location,
  framing: "WS",
  subjects: [],
  fx,
  fxAt: {},
  start: 0,
  duration: 2,
  fixedDuration: true,
  lines: [],
  src: 0,
});

const built = new Map<string, PortedSet>();

const ported = (location: string, fx: string[], fresh: boolean) => {
  const key = `${location}|${fx.join(",")}`;
  let set = built.get(key);
  if (!set || fresh) {
    set = portLocation(location, rigFor(location), fx);
    built.set(key, set);
  }
  return set;
};

type FrameOpts = { fx?: string[]; png?: boolean; scale?: number; rebuild?: boolean; nudge?: number; debug?: number; time?: number };

/** Every location any episode shoots in, with the episodes that use it. */
const locations = () => {
  const out: Record<string, string[]> = {};
  for (const [name, text] of Object.entries(EPISODES)) {
    for (const shot of parseScript(text).shots) {
      const list = out[shot.location] ?? [];
      if (!list.includes(name)) {
        list.push(name);
      }
      out[shot.location] = list;
    }
  }
  return out;
};

/** Pictures side by side under their labels, each at `scale`. */
const sheet = async (pngs: string[], labels: string[], scale: number, title: string) => {
  const imgs = await Promise.all(
    pngs.map(
      (src) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error("image did not load"));
          im.src = src;
        })
    )
  );
  const w = Math.round(W * scale);
  const h = Math.round(H * scale);
  const gap = 8;
  const head = 56;
  const c = document.createElement("canvas");
  c.width = imgs.length * (w + gap) + gap;
  c.height = h + head + gap;
  const ctx = c.getContext("2d");
  if (!ctx) {
    throw new Error("no 2D context");
  }
  ctx.fillStyle = "#1b1b1f";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(title, gap, 24);
  ctx.font = "18px sans-serif";
  for (const [i, im] of imgs.entries()) {
    const x = gap + i * (w + gap);
    ctx.drawImage(im, x, head, w, h);
    ctx.fillStyle = "#cfcfd8";
    ctx.fillText(labels[i] ?? "", x, 48);
  }
  return c.toDataURL("image/png");
};

type Api = {
  locations: () => Record<string, string[]>;
  sheet: (pngs: string[], labels: string[], scale: number, title: string) => Promise<string>;
  can: (location: string) => boolean;
  rigged: (location: string) => boolean;
  flat: (location: string, fx: string[]) => Promise<string>;
  frame: (location: string, view: string | View, opts: FrameOpts) => Promise<{ png: string; timing: PrintTiming; stats: PortedSet["stats"] }>;
};

const api: Api = {
  locations,
  sheet,
  can: canPort,
  rigged: hasRig,
  flat: async (location, fx) => {
    await loadFonts();
    const { c, ctx } = canvas();
    drawBackground(ctx, shotOf(location, fx), 0.9, 0.9);
    return c.toDataURL("image/png");
  },
  frame: async (location, view, opts) => {
    await loadFonts();
    const set = ported(location, opts.fx ?? [], Boolean(opts.rebuild));
    const v = typeof view === "string" ? (VIEWS[view] ?? {}) : view;
    const at: [number, number] = v.at ?? [set.lens.ox, set.lens.oz];
    const cam = cameraFor(set.lens, { ...v, at: [at[0] + (opts.nudge ?? 0), at[1] + (opts.nudge ?? 0) * 0.5] });
    const { c, ctx } = canvas();
    debugView(opts.debug ?? 0);
    const timing = printPorted(set, cam, ctx, opts.scale ?? 1, 0, opts.time ?? 0);
    return { png: opts.png === false ? "" : c.toDataURL("image/png"), timing, stats: set.stats };
  },
};

(window as unknown as { sets3d: Api }).sets3d = api;
