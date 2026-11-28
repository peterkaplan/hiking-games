import type { Metadata } from "next";
import { PeanutGuidePage } from "@/components/shop/peanut-guide";
import { thailandGuide } from "@/content/peanut-guides";
import { pageMetadata } from "@/content/seo";

export const metadata: Metadata = pageMetadata({
  title: thailandGuide.metaTitle,
  titleIsComplete: true,
  description: thailandGuide.metaDescription,
  path: thailandGuide.path,
});

const ThailandGuidePage = () => <PeanutGuidePage guide={thailandGuide} />;

export default ThailandGuidePage;
