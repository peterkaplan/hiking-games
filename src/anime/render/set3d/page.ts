import "../../fonts.css";
import { parseScript } from "../../engine/parse";
import { EPISODES } from "../../episodes/index";
import { setBodyMode } from "../body-mode";
import { loadFonts } from "../index";
import { SETUPS } from "./setups";
import { type DrawOpts, drawSetupFrame, type FrameTiming, shadowsFor } from "./shot";
import { debugView } from "./toon";
import { standIn, THRONE_LIGHT, throneRoom } from "./throne";

/**
 * Browser half of `node scripts/spike-3d.cjs`: builds the throne room once and
 * draws the spike's set-ups, timing every pass.
 */

const episode = parseScript(EPISODES["repair-ep01"] ?? "");
setBodyMode("3d");
const scene = throneRoom();
const canvas = document.createElement("canvas");
canvas.width = 1080;
canvas.height = 1920;

type Api = {
  names: () => string[];
  frame: (name: string, opts: DrawOpts & { png?: boolean; debug?: number }) => Promise<{ png: string; timing: FrameTiming; shadow: number }>;
};

let lastShadow = "";

const api: Api = {
  names: () => SETUPS.map((s) => s.name),
  frame: async (name, opts) => {
    await loadFonts();
    const setup = SETUPS.find((s) => s.name === name);
    if (!setup) {
      throw new Error(`no set-up ${name}`);
    }
    let shadow = 0;
    if (lastShadow !== name) {
      shadow = shadowsFor(scene, THRONE_LIGHT, setup, standIn);
      lastShadow = name;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("no 2D context");
    }
    debugView(opts.debug ?? 0);
    const timing = drawSetupFrame(ctx, episode, setup, scene, THRONE_LIGHT, opts);
    return { png: opts.png === false ? "" : canvas.toDataURL("image/png"), timing, shadow };
  },
};

(window as unknown as { spike: Api }).spike = api;
