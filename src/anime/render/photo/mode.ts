/**
 * Whether the cel finish's photography (compositing) runs on the GPU
 * (photo/compositor.ts) or as the old Canvas 2D passes in final.ts. Off by
 * default. `PHOTO=gl npm run lookdev` (also render) turns it on, or
 * `drawFrame(..., { photo: true })`.
 */

let on = false;

export const setPhoto = (value: boolean | string | undefined) => {
  on = value === true || value === "gl" || value === "1";
};

export const photoOn = () => on;
