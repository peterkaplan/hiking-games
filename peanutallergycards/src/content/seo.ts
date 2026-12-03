/**
 * What search engines and link previews are told about each page: the
 * address to index, the preview card, and structured data (schema.org).
 *
 * Nothing here is card text. Keep it true: no ratings or reviews until there
 * are real ones, and a price is only published once `isReady()` says the
 * destination's cards can be sold.
 */

import type { Metadata } from "next";
import type { Destination } from "./cards";
import { isReady } from "./cards";
import { productPath } from "./catalogue";
import type { FaqItem } from "./faq";
import type { Format } from "./pricing";
import { formats } from "./pricing";
import { DISPATCH_DAYS, REFUND_DAYS } from "./shipping";

export const SITE_URL = "https://peanutallergycards.com";
export const SITE_NAME = "Peanut Allergy Cards";

export interface ShareImage {
  alt: string;
  height: number;
  url: string;
  width: number;
}

/**
 * The picture shown when a page is shared (1200 × 630, in public/). It is
 * a photo with no words on it: the title and the web address already appear
 * beside it in a message, so words in the picture only repeat them. Give a
 * changed picture a new file name: apps keep the old one by its address.
 */
const SHARE_IMAGE: ShareImage = {
  url: "/share.jpg",
  width: 1200,
  height: 630,
  alt: "A laminated Japanese peanut allergy card on a restaurant counter, beside a bowl of ramen",
};

/** For the Thai cooking class journal: the ingredients on the table. */
export const THAI_CLASS_SHARE_IMAGE: ShareImage = {
  url: "/share-thai-class.jpg",
  width: 1200,
  height: 630,
  alt: "Pandan leaves, garlic chives and bean sprouts laid out for a Thai cooking class",
};

/** For the Tokyo restaurants page. */
export const TOKYO_SHARE_IMAGE: ShareImage = {
  url: "/share-tokyo.jpg",
  width: 1200,
  height: 630,
  alt: "A wood-fired marinara pizza with tomato, garlic and basil",
};

const absolute = (path: string): string => `${SITE_URL}${path}`;

/**
 * Metadata for one page. `path` is the page's address on the site ("/" or
 * "/our-story"); it becomes the canonical URL, so the same page reached another
 * way (www, a trailing slash, the workers.dev address) counts as this one.
 *
 * A shared link shows the picture, a title and the web address together, so
 * the share title never repeats the site's name, and `shareTitle` and
 * `shareDescription` let a page say something there that the search title
 * doesn't already say.
 */
export const pageMetadata = ({
  description,
  path,
  shareDescription = description,
  shareImage = SHARE_IMAGE,
  shareTitle,
  title,
  titleIsComplete = false,
}: {
  description: string;
  path: string;
  /** The line under the title in a shared link. Defaults to `description`. */
  shareDescription?: string;
  shareImage?: ShareImage;
  /** The title in a shared link. Defaults to `title`. */
  shareTitle?: string;
  title: string;
  /** True when the title already reads well without the site name after it. */
  titleIsComplete?: boolean;
}): Metadata => {
  const shared = {
    title: shareTitle ?? title,
    description: shareDescription,
    images: [shareImage],
  };
  return {
    title: titleIsComplete ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      url: path,
      ...shared,
    },
    twitter: { card: "summary_large_image", ...shared },
  };
};

/* Structured data --------------------------------------------------------- */

export type StructuredData = Record<string, unknown>;

const ORGANIZATION_ID = absolute("/#organization");

export const organizationData: StructuredData = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: SITE_NAME,
  url: absolute("/"),
  logo: absolute("/apple-icon.png"),
};

/**
 * Us, as the author or publisher of a page. The full entry is only on the
 * homepage, so every other page gives the name and address with the link.
 */
const organizationRef = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: SITE_NAME,
  url: absolute("/"),
};

export const websiteData: StructuredData = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": absolute("/#website"),
  name: SITE_NAME,
  url: absolute("/"),
  inLanguage: "en",
  publisher: { "@id": ORGANIZATION_ID },
};

export const faqData = (items: readonly FaqItem[]): StructuredData => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
});

/** A guide or story we wrote, with the date it was last true. */
export const articleData = ({
  about = [],
  author,
  description,
  image = SHARE_IMAGE.url,
  path,
  published,
  title,
  updated,
}: {
  /** What it is about, each tied to a well-known page such as Wikipedia's. */
  about?: readonly { name: string; sameAs: string }[];
  /** A named person, where the page shows one. Otherwise it is ours. */
  author?: { name: string; path: string };
  description: string;
  /** The page's own picture, as a path in public/. */
  image?: string;
  path: string;
  /** ISO dates, e.g. "2026-11-24". */
  published: string;
  title: string;
  updated: string;
}): StructuredData => ({
  "@context": "https://schema.org",
  "@type": "Article",
  "@id": absolute(`${path}#article`),
  headline: title,
  description,
  url: absolute(path),
  image: absolute(image),
  datePublished: published,
  dateModified: updated,
  inLanguage: "en",
  author: author
    ? {
        "@type": "Person",
        "@id": absolute(`${author.path}#author`),
        name: author.name,
        url: absolute(author.path),
        worksFor: { "@id": ORGANIZATION_ID },
      }
    : organizationRef,
  publisher: organizationRef,
  ...(about.length > 0
    ? {
        about: about.map((topic) => ({
          "@type": "Thing",
          name: topic.name,
          sameAs: topic.sameAs,
        })),
      }
    : {}),
});

/**
 * A recipe, for Google's recipe results. The author is the site: we wrote
 * the recipes. No ratings, reviews or nutrition figures, because we have
 * none that are real.
 */
export const recipeData = ({
  category,
  description,
  images,
  ingredients,
  keywords,
  path,
  published,
  steps,
  times,
  title,
  updated,
  yield: makes,
}: {
  category: string;
  description: string;
  /** Paths in public/: the same photo at 1:1, 4:3 and 16:9. */
  images: readonly string[];
  ingredients: readonly string[];
  keywords: readonly string[];
  path: string;
  published: string;
  steps: readonly { name: string; text: string }[];
  /** ISO 8601 durations, e.g. "PT1H15M". */
  times: { cook: string; prep: string; total: string };
  title: string;
  updated: string;
  yield: { count: number; text: string };
}): StructuredData => ({
  "@context": "https://schema.org",
  "@type": "Recipe",
  "@id": absolute(`${path}#recipe`),
  name: title,
  description,
  url: absolute(path),
  image: images.map(absolute),
  author: organizationRef,
  publisher: organizationRef,
  datePublished: published,
  dateModified: updated,
  inLanguage: "en",
  prepTime: times.prep,
  cookTime: times.cook,
  totalTime: times.total,
  recipeYield: [String(makes.count), makes.text],
  recipeCategory: category,
  recipeCuisine: "Thai",
  keywords: keywords.join(", "),
  recipeIngredient: ingredients,
  recipeInstructions: steps.map((step, index) => ({
    "@type": "HowToStep",
    name: step.name,
    text: step.text,
    url: absolute(`${path}#step-${index + 1}`),
  })),
});

/** A named list on a page, such as the dishes in a table. */
export const itemListData = (
  name: string,
  items: readonly string[]
): StructuredData => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  name,
  numberOfItems: items.length,
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item,
  })),
});

/** The trail of pages above this one, e.g. Home › Japan. */
export const breadcrumbData = (
  trail: readonly { name: string; path: string }[]
): StructuredData => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: trail.map((step, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: step.name,
    item: absolute(step.path),
  })),
});

/** Refunds on any order within REFUND_DAYS (src/content/shipping.ts). */
const returnPolicy: StructuredData = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "US",
  returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
  merchantReturnDays: REFUND_DAYS,
  refundType: "https://schema.org/FullRefund",
};

/** Laminated cards: free postage within the United States. */
const usShipping: StructuredData = {
  "@type": "OfferShippingDetails",
  shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "USD" },
  shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
  deliveryTime: {
    "@type": "ShippingDeliveryTime",
    handlingTime: {
      "@type": "QuantitativeValue",
      minValue: 0,
      maxValue: DISPATCH_DAYS,
      unitCode: "DAY",
    },
  },
};

const offerFor = (format: Format, path: string): StructuredData => ({
  "@type": "Offer",
  name: format.name,
  price: format.priceUsd,
  priceCurrency: "USD",
  availability: "https://schema.org/InStock",
  itemCondition: "https://schema.org/NewCondition",
  url: absolute(path),
  hasMerchantReturnPolicy: returnPolicy,
  ...(format.id === "printed" ? { shippingDetails: usShipping } : {}),
});

/**
 * A destination's set as a product, in the shape Google's product snippets
 * and merchant listings ask for: a price, stock, shipping and returns.
 *
 * Null until `isReady()` says the cards can really be sold. Google treats a
 * product with no price, review or rating as an error, and we have no
 * reviews and no price we can honestly publish before then, so the page
 * leaves product data out rather than publish a broken or untrue one.
 */
export const productData = ({
  description,
  destination,
  language,
}: {
  description: string;
  destination: Destination;
  language: string;
}): StructuredData | null => {
  if (!isReady(destination)) {
    return null;
  }
  const path = productPath(destination.slug);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": absolute(`${path}#product`),
    name: `${language} Peanut Allergy Cards for ${destination.country}`,
    description,
    url: absolute(path),
    image: absolute(SHARE_IMAGE.url),
    brand: { "@type": "Brand", name: SITE_NAME },
    offers: formats.map((format) => offerFor(format, path)),
  };
};
