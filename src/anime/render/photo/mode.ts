/**
 * Whether the cel finish's photography (compositing) runs on the GPU
 * (photo/compositor.ts, the default) or as Canvas 2D passes in final.ts, the
 * escape hatch: `PHOTO=2d npm run lookdev` (also render, flip, storyboard), or
 * `drawFrame(..., { photo: false })`.
 */

let on = true;

export const setPhoto = (value: boolean | string | undefined) => {
  on = !(value === false || value === "2d" || value === "0" || value === "off");
};

export const photoOn = () => on;
