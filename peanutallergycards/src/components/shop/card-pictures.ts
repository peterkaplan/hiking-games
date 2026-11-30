import type { StaticImageData } from "next/image";
import japanChefBack from "@/images/card-japan-chef-back.webp";
import japanEmergencyBack from "@/images/card-japan-emergency-back.webp";
import japanEmergencyFront from "@/images/card-japan-emergency-front.webp";
import japanPhone from "@/images/card-japan-phone.webp";
import thailandChefBack from "@/images/card-thailand-chef-back.webp";
import thailandChefFront from "@/images/card-thailand-chef-front.webp";
import thailandEmergencyBack from "@/images/card-thailand-emergency-back.webp";
import thailandEmergencyFront from "@/images/card-thailand-emergency-front.webp";
import thailandPhone from "@/images/card-thailand-phone.webp";

/**
 * The pictures of one destination's cards, drawn from its wording by
 * `npm run cards` (design/cards/site-pictures.mjs). A front is missing
 * until that card is translated. When a destination or a translation is
 * added, add its pictures here: the drawing step stops if one is left out.
 */
export interface CardPictures {
  chefBack: StaticImageData;
  chefFront?: StaticImageData;
  emergencyBack: StaticImageData;
  emergencyFront?: StaticImageData;
  /** The card as it fills a phone screen. */
  phone: StaticImageData;
}

const pictures: Record<string, CardPictures | undefined> = {
  japan: {
    chefBack: japanChefBack,
    emergencyBack: japanEmergencyBack,
    emergencyFront: japanEmergencyFront,
    phone: japanPhone,
  },
  thailand: {
    chefBack: thailandChefBack,
    chefFront: thailandChefFront,
    emergencyBack: thailandEmergencyBack,
    emergencyFront: thailandEmergencyFront,
    phone: thailandPhone,
  },
};

export const cardPictures = (slug: string): CardPictures | undefined =>
  pictures[slug];
