import type { MetadataRoute } from "next";
import { catalogue, productPath } from "@/content/catalogue";
import { SITE_URL } from "@/content/seo";

export const dynamic = "force-static";

/**
 * Every page and the day its content last changed. Search engines only
 * trust these dates while they are true, so change a page's date when you
 * change what the page says, and not otherwise.
 */
const pages: readonly (readonly [path: string, changed: string])[] = [
  ["", "2026-11-30"],
  ["/trip-pack", "2026-11-30"],
  ["/our-story", "2026-11-30"],
  ["/peanut-free-restaurants-tokyo", "2026-11-25"],
  ["/how-to-use-a-chef-card", "2026-11-24"],
  ["/peanut-allergy-japan", "2026-11-28"],
  ["/peanut-allergy-thailand", "2026-12-03"],
  ["/thai-dishes-with-peanuts", "2026-12-04"],
  ["/thai-cooking-class-peanut-allergy", "2026-12-03"],
  ["/pad-thai-without-peanuts", "2026-12-03"],
  ["/pandan-chicken-recipe", "2026-12-03"],
  ["/does-ramen-have-peanuts", "2026-12-04"],
  ["/equal-eats-alternative", "2026-11-30"],
  ["/shipping", "2026-11-24"],
  ["/privacy", "2026-12-03"],
  ["/terms", "2026-11-24"],
];

/** The card pages change together, whenever the cards or their pictures do. */
const CARD_PAGES_CHANGED = "2026-11-30";

const sitemap = (): MetadataRoute.Sitemap =>
  [
    ...pages,
    ...catalogue.map(
      ({ slug }) => [productPath(slug), CARD_PAGES_CHANGED] as const
    ),
  ].map(([path, changed]) => ({
    url: `${SITE_URL}${path}`,
    lastModified: changed,
  }));

export default sitemap;
