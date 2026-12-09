/**
 * Which body the figures are drawn with. `3d` (the default) models the body
 * and its clothes, poses them from the rig and prints them back in the cel
 * look (body3d/); `2d` is the drawn body in figure.ts, kept so a shot can be
 * rendered the old way for comparison. The scripts pass `BODY=2d` through to
 * their pages the way they pass `EPISODE`.
 */

export const BODY_MODES = ["2d", "3d"] as const;
export type BodyMode = (typeof BODY_MODES)[number];

const DEFAULT: BodyMode = "3d";

let current: BodyMode = DEFAULT;

export const setBodyMode = (name: string | undefined) => {
  current = BODY_MODES.find((m) => m === name) ?? DEFAULT;
};

export const bodyMode = () => current;
