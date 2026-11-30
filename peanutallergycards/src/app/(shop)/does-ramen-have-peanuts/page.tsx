import type { Metadata } from "next";
import { PeanutGuidePage } from "@/components/shop/peanut-guide";
import { ramenPage } from "@/content/question-pages";
import { pageMetadata } from "@/content/seo";

export const metadata: Metadata = pageMetadata({
  title: ramenPage.metaTitle,
  titleIsComplete: true,
  description: ramenPage.metaDescription,
  path: ramenPage.path,
});

const RamenPage = () => <PeanutGuidePage guide={ramenPage} />;

export default RamenPage;
