import type { Shot } from "../engine/types";

/**
 * The weather in the air of a set, drawn on video in two passes: `far` after
 * the set and before the cast, `near` after the cast, so rain falls in front
 * of the figures. `figureAlpha`, when given, is the cast's layer: what lands
 * on a figure (splashes on the shoulders) is drawn along its top edge.
 */
export const drawWeather = (_ctx: CanvasRenderingContext2D, _shot: Shot, _localT: number, _pass: "far" | "near", _figureAlpha?: HTMLCanvasElement) => {
  // the seam: no weather yet (rain is still painted into the alley set)
};
