import type { Metadata } from "next";
import { RecipePage } from "@/components/shop/recipe";
import { pageMetadata } from "@/content/seo";
import { padThai, pandanChicken } from "@/content/thai-cooking-class";

export const metadata: Metadata = pageMetadata({
  title: pandanChicken.metaTitle,
  titleIsComplete: true,
  description: pandanChicken.metaDescription,
  path: pandanChicken.path,
  shareTitle: pandanChicken.title,
  shareImage: {
    url: pandanChicken.images[2],
    width: 1200,
    height: 675,
    alt: pandanChicken.photo.alt,
  },
});

const PandanChickenPage = () => (
  <RecipePage other={padThai} recipe={pandanChicken} />
);

export default PandanChickenPage;
