import type { Metadata } from "next";
import { RecipePage } from "@/components/shop/recipe";
import { pageMetadata } from "@/content/seo";
import { padThai, pandanChicken } from "@/content/thai-cooking-class";

export const metadata: Metadata = pageMetadata({
  title: padThai.metaTitle,
  titleIsComplete: true,
  description: padThai.metaDescription,
  path: padThai.path,
  shareTitle: padThai.title,
  shareImage: {
    url: padThai.images[2],
    width: 1200,
    height: 675,
    alt: padThai.photo.alt,
  },
});

const PadThaiPage = () => <RecipePage other={pandanChicken} recipe={padThai} />;

export default PadThaiPage;
