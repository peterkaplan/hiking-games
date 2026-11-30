import type { Metadata } from "next";
import { PeanutGuidePage } from "@/components/shop/peanut-guide";
import { thaiDishesPage } from "@/content/question-pages";
import { pageMetadata } from "@/content/seo";

export const metadata: Metadata = pageMetadata({
  title: thaiDishesPage.metaTitle,
  titleIsComplete: true,
  description: thaiDishesPage.metaDescription,
  path: thaiDishesPage.path,
});

const ThaiDishesPage = () => <PeanutGuidePage guide={thaiDishesPage} />;

export default ThaiDishesPage;
