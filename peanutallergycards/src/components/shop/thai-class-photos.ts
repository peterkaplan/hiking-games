import type { StaticImageData } from "next/image";
import type { ClassPhotoId } from "@/content/thai-cooking-class";
import ingredients from "@/images/thai-class-ingredients.webp";
import padThai from "@/images/thai-class-pad-thai.webp";
import pandanWok from "@/images/thai-class-pandan-wok.webp";

/** The owners' photos from the Thai cooking class, November 2026. */
export const classPhotos: Record<ClassPhotoId, StaticImageData> = {
  ingredients,
  "pad-thai": padThai,
  "pandan-wok": pandanWok,
};
