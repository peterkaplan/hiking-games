/**
 * Which body the figures are drawn with. `2d` is the drawn body in figure.ts;
 * `3d` models the body and its clothes, poses them from the rig and prints
 * them back in the cel look (body3d/). The scripts pass `BODY=3d` through to
 * their pages the way they pass `EPISODE`.
 */

export const BODY_MODES = ["2d", "3d"] as const;
export type BodyMode = (typeof BODY_MODES)[number];

let current: BodyMode = "2d";

export const setBodyMode = (name: string | undefined) => {
  current = BODY_MODES.find((m) => m === name) ?? "2d";
};

export const bodyMode = () => current;
