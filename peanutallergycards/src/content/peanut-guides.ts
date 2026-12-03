/**
 * Country guides: eating out with a peanut allergy in Japan and Thailand.
 * The "local peanut guide" the store promises, as a free page for readers
 * and search engines.
 *
 * Every fact here has a source in `sources`, and the research behind them is
 * in docs/research/2026-11-28-peanut-guides-japan-thailand.md. Keep it true:
 * no kitchen is called peanut-free, no medical advice, and rules that change
 * (medicine imports, labels) point to the official page instead of
 * promising an answer. This is not card text; card wording lives only in
 * src/content/cards/.
 */

import type { FaqItem } from "./faq";

export type GuideCountry = "japan" | "thailand";

/** The pixel scene shown beside a section (src/components/pixel/vignettes.tsx). */
export type GuideScene =
  | "answer"
  | "arrival"
  | "eat"
  | "help"
  | "hunt"
  | "label"
  | "show";

export interface GuideLink {
  href: string;
  label: string;
}

/** A table in a section. The first cell of each row names the row. */
export interface GuideTable {
  /** Read out by screen readers; not shown. */
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
  /**
   * Where each row's facts come from, one per row and in the same order.
   * Shown as a last column, so the claim and its source sit side by side.
   */
  sources?: readonly GuideLink[];
}

/** A thing the page is about, tied to its Wikipedia entry for search engines. */
export interface GuideTopic {
  name: string;
  sameAs: string;
}

export const PEANUT_ALLERGY_TOPIC: GuideTopic = {
  name: "Peanut allergy",
  sameAs: "https://en.wikipedia.org/wiki/Peanut_allergy",
};

/** One of the owners' own photos (the list is in peanut-guide.tsx). */
export interface GuidePhoto {
  alt: string;
  caption: string;
  id: "ramen-with-card" | "thai-class-pad-thai" | "tokyo-kyushu-jangara";
}

export interface GuideSection {
  heading: string;
  id: string;
  /** A link to our own page that carries on from this section. */
  link?: GuideLink;
  list?: readonly string[];
  paragraphs: readonly string[];
  /** A real photo beside the section. It takes the place of the scene. */
  photo?: GuidePhoto;
  scene?: GuideScene;
  table?: GuideTable;
}

export interface QuickFact {
  label: string;
  value: string;
}

export interface CountryGuide {
  country: GuideCountry;
  /** The country's name in sentences, e.g. "Japan". */
  countryName: string;
  faq: readonly FaqItem[];
  /** Over the questions. Left out, it asks about the country. */
  faqHeading?: string;
  intro: string;
  metaDescription: string;
  metaTitle: string;
  /** The guide this page belongs under, for a page about one question. */
  parent?: GuideLink;
  path: string;
  published: string;
  /** The answers people look for first, shown in a box at the top. */
  quickFacts: readonly QuickFact[];
  sections: readonly GuideSection[];
  sources: readonly GuideLink[];
  /**
   * The day the sources were last read, when that is earlier than
   * `updated` (a photo or a link was added since). Left out, it is `updated`.
   */
  sourcesChecked?: string;
  title: string;
  /** What the page is about, for the structured data. */
  topics?: readonly GuideTopic[];
  updated: string;
}

/**
 * The guides' author, shown under each title and named in the page data.
 * The owner asked for Julia to be named, as "Julia Chin" (2026-11-30).
 * Keep the line to what is true and already said on the Our story page.
 */
export const guideAuthor = {
  name: "Julia Chin",
  /** Where a reader finds out who she is. */
  path: "/our-story",
  about:
    "who has been allergic to peanuts her whole life and took these cards to Thailand and Japan in November 2026",
} as const;

export const guideWarning =
  "This is a traveller's guide, not medical advice. Kitchens differ and rules change. Carry your prescribed medication, follow your doctor's allergy plan, and check the official pages linked at the bottom before you go.";

const CHEF_CARD_GUIDE: GuideLink = {
  href: "/how-to-use-a-chef-card",
  label: "How to use a chef card, step by step",
};

export const japanGuide: CountryGuide = {
  country: "japan",
  countryName: "Japan",
  topics: [
    PEANUT_ALLERGY_TOPIC,
    {
      name: "Japanese cuisine",
      sameAs: "https://en.wikipedia.org/wiki/Japanese_cuisine",
    },
  ],
  path: "/peanut-allergy-japan",
  published: "2026-11-28",
  updated: "2026-11-28",
  title: "Peanut allergy in Japan: a guide to eating out",
  metaTitle: "Peanut Allergy in Japan: A Guide to Eating Out",
  metaDescription:
    "Eating in Japan with a peanut allergy: where peanuts hide, peanut oil, reading food labels, what to say in restaurants, and the ambulance number.",
  intro:
    "Japan is one of the easier places to travel with a peanut allergy. Peanuts aren't a big part of everyday Japanese cooking, and packaged food has to say when it contains them. The risk sits where nobody thinks to mention it: frying oil, snacks and sweets, and restaurant food, which carries no label at all. Here's what to know before you go, from our own trip and from other travellers.",
  quickFacts: [
    { label: "Ambulance", value: "119" },
    {
      label: "Peanut in Japanese",
      value: "ピーナッツ (pīnattsu) or 落花生 (rakkasei)",
    },
    { label: "On packaged food", value: "Peanuts must be declared" },
    { label: "In restaurants", value: "No label: ask every time" },
  ],
  sections: [
    {
      id: "is-japan-safe",
      heading: "Is Japan safe with a peanut allergy?",
      scene: "arrival",
      paragraphs: [
        "Many people with a peanut allergy eat well in Japan. Peanuts turn up far less in everyday Japanese dishes than in Thai or Chinese food.",
        "The catch is that restaurants don't have to tell you what's in a dish. Japan's allergen labelling rules cover packaged food, not meals served in restaurants. So the only way to know is to ask, clearly, in Japanese, every time.",
      ],
    },
    {
      id: "where-peanuts-hide",
      heading: "Where peanuts hide in Japan",
      scene: "hunt",
      paragraphs: [],
      list: [
        "Frying oil. Asked whether a dish has peanuts, staff may say no because none are visible, without thinking of the oil. Ask about the oil as a separate question, especially at Chinese and other Asian restaurants.",
        "Rice-cracker snacks. Kaki no tane, the little chilli rice crackers, are often sold mixed with peanuts as kakipi.",
        "Sweets, chocolates and snacks. Peanuts are more common in snacks and confectionery than in main meals.",
        "Jimami tofu. Okinawa's “peanut tofu” is made from peanuts, not soybeans, despite the name. A similar dish is served in parts of Kyushu.",
        "Busy kitchens. Places with long menus cook many dishes side by side, so ask about shared pans and oil, not just ingredients.",
      ],
      link: {
        href: "/does-ramen-have-peanuts",
        label: "Does ramen have peanuts? The bowl to watch",
      },
    },
    {
      id: "labels",
      heading: "Reading food labels in Japan",
      scene: "label",
      paragraphs: [
        "Peanuts are on Japan's list of allergens that must be declared on packaged food, with egg, milk, wheat, buckwheat, shrimp, crab and walnut. The list grows from time to time, so a label may show more.",
        "On the label, look for 落花生 (rakkasei) or ピーナッツ (pīnattsu). Both mean peanut.",
        "The rules cover packaged and processed food. Restaurant meals, and food made fresh in delis, don't have to be labelled, so ask.",
      ],
    },
    {
      id: "what-to-say",
      heading: "What to say in a restaurant",
      scene: "show",
      paragraphs: [
        "Hand over a chef card in Japanese before you order, and ask for it to go to the kitchen. A card says the same thing every time, and the chef reads the whole message, not a rushed translation.",
        "Peanut oil is ピーナッツオイル (pīnattsu oiru): worth pointing to on its own. Chain restaurants often have an allergen menu you can ask for.",
        "Some restaurants will politely say no. That's the card doing its job: thank them and try the next place.",
      ],
      link: CHEF_CARD_GUIDE,
    },
    {
      id: "where-we-ate",
      heading: "Where we ate",
      scene: "eat",
      paragraphs: [
        "In November 2026 we showed Julia's card before every meal in Tokyo and Kyoto. We wrote up the places that said yes, with what we ordered. None of them are peanut-free kitchens, so show your own card every time.",
      ],
      link: {
        href: "/peanut-free-restaurants-tokyo",
        label: "The best peanut-free restaurants in Tokyo",
      },
    },
    {
      id: "emergency",
      heading: "In an emergency",
      scene: "help",
      paragraphs: [
        "Call 119 for an ambulance. It's the same number as for fire.",
        "Keep your epinephrine on you, not in a checked suitcase, and keep your emergency card with it so anyone helping can show it to the ambulance crew. Food allergy groups suggest carrying two auto-injectors, in case a second dose is needed.",
        "Bringing an auto-injector into Japan: depending on the type and amount of medicine, Japan may ask for an import certificate called a Yunyu Kakunin-sho. Check the Japanese embassy's page on bringing medication at least two weeks before you fly.",
      ],
    },
  ],
  faq: [
    {
      question: "Is Japan safe for someone with a peanut allergy?",
      answer:
        "Many people with a peanut allergy eat well in Japan, because peanuts are less common in everyday Japanese cooking. Restaurants don't have to label allergens, though, so show a chef card in Japanese and ask about peanuts and peanut oil before every meal.",
    },
    {
      question: "Do Japanese restaurants use peanut oil?",
      answer:
        "Some do, especially Chinese and other Asian restaurants. Staff often answer about visible peanuts only, so ask about the frying oil as a separate question.",
    },
    {
      question: "How do you say peanut in Japanese?",
      answer:
        "ピーナッツ (pīnattsu) or 落花生 (rakkasei). Peanut oil is ピーナッツオイル (pīnattsu oiru). On packaged food, look for 落花生 in the allergen list.",
    },
    {
      question: "Does food in Japan have to say if it contains peanuts?",
      answer:
        "Packaged food does: peanuts are on Japan's list of allergens that must be declared. Restaurant meals and food made fresh in delis don't have to be labelled.",
    },
    {
      question: "What is the emergency number in Japan?",
      answer: "119, for an ambulance or fire.",
    },
    {
      question: "Can I bring an EpiPen to Japan?",
      answer:
        "Travellers do, but depending on the type and amount of medicine you may need an import certificate (Yunyu Kakunin-sho). Check the Japanese embassy's page on bringing medication at least two weeks before you travel, and carry it in your hand luggage.",
    },
  ],
  sources: [
    {
      label: "Tokyo Metropolitan Government: food allergen labelling",
      href: "https://www.fukushihoken.metro.tokyo.lg.jp/shokuhin/eng/allergy/index.html",
    },
    {
      label:
        "FoodNavigator: Japan moves to bolster food allergen controls (2026)",
      href: "https://www.foodnavigator.com/Article/2026/01/28/japan-moves-to-bolster-food-allergen-controls-after-nut-cases-spike/",
    },
    {
      label: "Embassy of Japan in the USA: bringing medications into Japan",
      href: "https://www.us.emb-japan.go.jp/itpr_en/bringing-medications-to-japan.html",
    },
    {
      label: "FARE: traveling to Japan with food allergies (PDF)",
      href: "https://www.foodallergy.org/media/640/download",
    },
    {
      label: "Tokyo Cheapo community: anaphylaxis to peanuts in Japan",
      href: "https://community.tokyocheapo.com/t/anaphylaxis-to-peanuts-in-japan/556",
    },
    {
      label: "Sakuraco: peanuts in Japan",
      href: "https://sakura.co/blog/peanuts-in-japan-everything-you-need-to-know",
    },
    {
      label: "Kokoro Care Packages: jimami tofu",
      href: "https://kokorocares.com/blogs/blog/nuts-about-jimami-tofu-the-low-down-on-okinawa-s-unique-tofu",
    },
  ],
};

export const thailandGuide: CountryGuide = {
  country: "thailand",
  countryName: "Thailand",
  topics: [
    PEANUT_ALLERGY_TOPIC,
    {
      name: "Thai cuisine",
      sameAs: "https://en.wikipedia.org/wiki/Thai_cuisine",
    },
  ],
  path: "/peanut-allergy-thailand",
  published: "2026-11-28",
  updated: "2026-12-03",
  sourcesChecked: "2026-11-30",
  title: "Peanut allergy in Thailand: a guide to eating out",
  metaTitle: "Peanut Allergy in Thailand: A Guide to Eating Out",
  metaDescription:
    "Eating in Thailand with a peanut allergy: the dishes that usually contain peanuts, what to ask about oil and sauces, what to say, and the ambulance number.",
  intro:
    "Thailand takes more care than Japan. Peanuts are an everyday ingredient: crushed on top of pad thai, pounded into papaya salad, cooked into curries and satay sauce. People with a peanut allergy still travel there and eat well. It means knowing which dishes to skip, asking every time, and being ready to walk away.",
  quickFacts: [
    { label: "Ambulance", value: "1669" },
    { label: "Peanut in Thai", value: "ถั่วลิสง (thùa lí-sǒng)" },
    { label: "Tourist police (English)", value: "1155" },
    {
      label: "Usually has peanuts",
      value: "Pad thai, som tam, satay, massaman",
    },
  ],
  sections: [
    {
      id: "is-thailand-safe",
      heading: "Is Thailand safe with a peanut allergy?",
      scene: "arrival",
      paragraphs: [
        "Peanuts are common in Thai food, often as a garnish or in a sauce, so you can't assume a dish is safe because you can't see any.",
        "Travellers with a peanut allergy say sit-down restaurants are easier than street stalls, where there's less time to talk to the cook, and that it pays to learn the names of the dishes to avoid before you arrive.",
      ],
    },
    {
      id: "dishes",
      heading: "Thai dishes that usually contain peanuts",
      scene: "hunt",
      paragraphs: [],
      list: [
        "Pad thai (ผัดไทย): usually served with crushed peanuts, often on the side of the plate.",
        "Som tam (ส้มตำ), green papaya salad: peanuts are pounded in with the dressing.",
        "Satay (สะเต๊ะ): grilled skewers served with peanut sauce.",
        "Massaman curry (แกงมัสมั่น): peanuts are cooked into the curry.",
        "Panang curry (พะแนง): ground peanuts often go into the paste or the sauce.",
        "Yam (ยำ), Thai salads: often finished with peanuts.",
      ],
      link: {
        href: "/thai-dishes-with-peanuts",
        label: "All sixteen dishes, and where the peanut is in each",
      },
    },
    {
      id: "oil-and-sauces",
      heading: "Ask about oil, sauces and shared pans",
      scene: "label",
      paragraphs: [
        "Leaving the peanuts off the top isn't enough. Some Thai cooks use peanut oil, and the same wok, pestle or sauce may have been used for a dish that had peanuts in it.",
        "Ask about the oil and any sauce or paste, not just what's on the plate. If the answer is a shrug, eat somewhere else.",
      ],
    },
    {
      id: "what-to-say",
      heading: "What to say in a restaurant",
      scene: "show",
      paragraphs: [
        "Peanut in Thai is ถั่วลิสง (thùa lí-sǒng). ถั่ว (thùa) on its own means beans or nuts in general, so use the full word.",
        "Hand over a chef card in Thai before you order, and ask for it to go to the cook. A card says the same thing every time, and it works without wifi.",
        "Many travellers fall back on Japanese restaurants and shabu-shabu chains, which use far fewer peanuts. Show your card there too.",
      ],
      link: CHEF_CARD_GUIDE,
    },
    {
      id: "cooking-class",
      heading: "We cooked it ourselves",
      photo: {
        id: "thai-class-pad-thai",
        alt: "Pad thai without peanuts: rice noodles with chicken, tofu, egg and a squeezed lime at the side",
        caption: "Pad thai from our cooking class, made without peanuts",
      },
      paragraphs: [
        "In November 2026 we took a cooking class in Krabi. We gave the chef Julia's card. They read both sides, took the peanuts out of everything, and we made pad thai and pandan chicken.",
        "That was one class on one day. We wrote up what we made, what to ask a cooking school, and both recipes.",
      ],
      link: {
        href: "/thai-cooking-class-peanut-allergy",
        label: "Our Thai cooking class, and the two recipes",
      },
    },
    {
      id: "emergency",
      heading: "In an emergency",
      scene: "help",
      paragraphs: [
        "Call 1669 for an ambulance. It's Thailand's national medical emergency number.",
        "The tourist police (1155) speak English and can help you communicate, but they can't send an ambulance.",
        "Keep your epinephrine on you and your emergency card with it, so anyone helping can show it to the ambulance crew.",
        "Bringing an auto-injector into Thailand: Thailand's Food and Drug Administration allows medicine for your own use, up to 90 days' supply, and controlled drugs have stricter rules. Carry a doctor's letter or prescription, keep it in its original packaging, and check the Thai FDA's page before you fly.",
      ],
    },
  ],
  faq: [
    {
      question: "Is Thailand safe for someone with a peanut allergy?",
      answer:
        "It takes more care than many countries, because peanuts are common in Thai cooking, often as a garnish or in sauces. Learn which dishes usually contain peanuts, show a chef card in Thai before every meal, and ask about oil and shared pans.",
    },
    {
      question: "Which Thai dishes contain peanuts?",
      answer:
        "Pad thai, som tam (green papaya salad), satay with peanut sauce and massaman curry usually do. Panang curry often does, and many yam (Thai salads) are topped with peanuts.",
    },
    {
      question: "How do you say peanut in Thai?",
      answer:
        "ถั่วลิสง (thùa lí-sǒng). ถั่ว (thùa) on its own means beans or nuts in general, so use the full word.",
    },
    {
      question: "Can I ask for pad thai without peanuts?",
      answer:
        "You can, but leaving them off the top isn't enough if the dish shares a wok, oil or sauce with peanuts. Show a chef card and let the kitchen say whether it can make it safely.",
    },
    {
      question: "What is the emergency number in Thailand?",
      answer:
        "1669 for an ambulance. The tourist police, on 1155, speak English but can't send an ambulance.",
    },
    {
      question: "Can I bring an EpiPen to Thailand?",
      answer:
        "Thailand's Food and Drug Administration allows medicine for your own use, up to 90 days' supply. Carry a doctor's letter or prescription, keep it in its original packaging, and check the Thai FDA's page before you travel.",
    },
  ],
  sources: [
    {
      label: "GOV.UK: healthcare and medical services in Thailand",
      href: "https://www.gov.uk/guidance/healthcare-and-medical-services-in-thailand",
    },
    {
      label: "Thai FDA: bringing health products into Thailand",
      href: "https://en.fda.moph.go.th/import-inspection-service/bringing-of-health-products-02",
    },
    {
      label: "InsureandGo: travelling Thailand with allergies",
      href: "https://insureandgo.com.au/travel-hub/travelling-thailand-with-allergies/",
    },
    {
      label:
        "Southeast Asia Backpacker: surviving Southeast Asia with a peanut allergy",
      href: "https://southeastasiabackpacker.com/peanut-allergy-asia/",
    },
    {
      label: "Tasting Table: traditional Thai dishes",
      href: "https://www.tastingtable.com/1190585/traditional-thai-dishes-you-should-know-about/",
    },
    {
      label: "Wikipedia: massaman curry",
      href: "https://en.wikipedia.org/wiki/Massaman_curry",
    },
    {
      label: "ThaiPod101: peanut in Thai",
      href: "https://www.thaipod101.com/blog/?p=1089",
    },
  ],
};

export const countryGuides: readonly CountryGuide[] = [
  japanGuide,
  thailandGuide,
];

/** The guide for a destination, if there is one. */
export const guideFor = (slug: string): CountryGuide | undefined =>
  countryGuides.find((guide) => guide.country === slug);
