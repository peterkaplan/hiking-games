import type { Metadata } from "next";
import { PeanutGuidePage } from "@/components/shop/peanut-guide";
import { japanGuide } from "@/content/peanut-guides";
import { pageMetadata } from "@/content/seo";

export const metadata: Metadata = pageMetadata({
  title: japanGuide.metaTitle,
  titleIsComplete: true,
  description: japanGuide.metaDescription,
  path: japanGuide.path,
});

const JapanGuidePage = () => <PeanutGuidePage guide={japanGuide} />;

export default JapanGuidePage;
