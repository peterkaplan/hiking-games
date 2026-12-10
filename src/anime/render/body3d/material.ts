/**
 * What each modelled piece is made of, so the print can ink it the way a manga
 * artist inks that stuff: cloth gets folds and soft two-step shadow, metal gets the
 * sword's treatment (bevel lines, a hard glint, a reflected band), leather a duller
 * sheen with stitching, fur a broken edge.
 *
 * outfit.ts registers its pieces here (`MATERIALS.set(ID.breastplate, "metal")`);
 * the print in gl.ts asks `materialOf(id)`. A piece nobody registered is cloth.
 */
export type Material = "cloth" | "metal" | "leather" | "fur" | "skin";

export const MATERIALS = new Map<number, Material>();

export const materialOf = (id: number): Material => MATERIALS.get(id) ?? "cloth";
