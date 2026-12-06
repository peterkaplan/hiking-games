import "../fonts.css";
import { parseScript } from "../engine/parse";
import type { Episode, RenderMode } from "../engine/types";
import { EP01 } from "../episodes/ep01";
import { drawFrame, loadFonts } from "./index";

/**
 * Browser-side half of `npm run render`. The Node script loads this bundle in
 * headless Chromium and asks for frames by number.
 */

type RenderApi = {
  init: (script: string | null, width: number, height: number) => Promise<{
    duration: number;
    shots: number;
    title: string;
    episode: string;
  }>;
  frame: (index: number, fps: number, mode: RenderMode) => Promise<string>;
};

let episode: Episode | null = null;
let canvas: HTMLCanvasElement | null = null;

const api: RenderApi = {
  init: async (script, width, height) => {
    await loadFonts();
    episode = parseScript(script ?? EP01);
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return {
      duration: episode.duration,
      shots: episode.shots.length,
      title: episode.title,
      episode: episode.episode,
    };
  },
  frame: (index, fps, mode) =>
    new Promise((resolve, reject) => {
      const ctx = canvas?.getContext("2d");
      if (!(ctx && canvas && episode)) {
        reject(new Error("init() was not called"));
        return;
      }
      drawFrame(ctx, episode, index / fps, { mode, guides: false });
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("could not encode frame"));
            return;
          }
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
          reader.readAsDataURL(blob);
        },
        "image/jpeg",
        0.96
      );
    }),
};

(window as unknown as { anime: RenderApi }).anime = api;
