/**
 * The Thai cooking class: a short journal page and two recipes.
 *
 * What the owners told us (2026-12-03): in Thailand, on the November 2026
 * trip, they took a cooking class and made pandan chicken and pad thai
 * without peanuts. They sent three photos: the finished pad thai, the
 * ingredients laid out, and pandan parcels frying in a wok. Everything the
 * journal says comes from that sentence or from what the photos show.
 * Later the same day the owner added: the class was at the Ritz-Carlton's
 * Phulay Bay, and they showed the card. (The hotel's full name is "Phulay
 * Bay, a Ritz-Carlton Reserve"; it is in Krabi.)
 * And then: "We gave [it to] the chef and they flipped both sides and got
 * it. Removed the peanuts from it all." So the page says the chef read
 * both sides, understood, and took the peanuts out of everything.
 * Still not known, so not said: whether Julia had her own wok and oil, and
 * anything the chef said. Add them when the owners say.
 * We have no connection to the hotel, and the page says so.
 *
 * The recipes were written by us at the owner's request ("make up recipes
 * for these, peanut-free version"). They are standard versions of the two
 * dishes with no peanuts in them. They are not the hotel's recipes and
 * nobody has cooked them from this page yet, so the page calls them "our
 * version" and never says they were tested or taught. Their author in the
 * page data is the site, not Julia.
 *
 * Keep it true: "no peanuts in the recipe" is a statement about the
 * ingredient list. Never call a dish, a school or a kitchen safe. No
 * medical advice. No ratings or reviews. This is not card text.
 */

import type { FaqItem } from "./faq";

/** When the class was. */
export const CLASS_WHEN = "November 2026";

/** Where the class was, as the owner told us. */
export const classPlace = {
  name: "Phulay Bay, a Ritz-Carlton Reserve",
  short: "Phulay Bay",
  town: "Krabi",
  country: "Thailand",
} as const;

export const PUBLISHED = "2026-12-03";
export const UPDATED = "2026-12-03";

export const CLASS_PATH = "/thai-cooking-class-peanut-allergy";

export type ClassPhotoId = "ingredients" | "pad-thai" | "pandan-wok";

export interface ClassPhoto {
  alt: string;
  caption: string;
  id: ClassPhotoId;
}

/* The journal ------------------------------------------------------------- */

export const classTitle = "We took a Thai cooking class with a peanut allergy";

export const classDescription =
  "A Thai cooking class with a peanut allergy, at Phulay Bay in Krabi. We gave the chef our card and made pad thai and pandan chicken with no peanuts.";

/** What happened with the card, in a line. The owners' own account. */
export const classCardResult =
  "Gave the chef the card. They read both sides and took the peanuts out of everything.";

/** The first lines. The last paragraph must stay. */
export const classOpening: readonly string[] = [
  "In November 2026 we took a cooking class at Phulay Bay, a Ritz-Carlton Reserve, in Krabi, Thailand. Julia has had a peanut allergy her whole life, so we gave the chef her Thai chef card.",
  "They flipped it over, read both sides and got it. The peanuts came out of everything, and we cooked pad thai and pandan chicken without them.",
  "Quick note before the food: this was one class on one day, and a hotel kitchen is a kitchen like any other. Bring your own card, ask before you book, and ask again when you arrive.",
];

export interface ClassMoment {
  heading: string;
  id: string;
  /** A link to our own page that carries on from here. */
  link?: { href: string; label: string };
  paragraphs: readonly string[];
  photo: ClassPhoto;
}

export const classMoments: readonly ClassMoment[] = [
  {
    id: "the-table",
    heading: "The table before we started",
    photo: {
      id: "ingredients",
      alt: "Ingredients for a Thai cooking class on banana leaves: tall pandan leaves in a clay pot, garlic chives, bean sprouts, lemongrass, chillies, shallots, tomatoes and mushrooms",
      caption: "Everything laid out before the class",
    },
    paragraphs: [
      "Everything was laid out on banana leaves: tall pandan leaves standing in a clay pot, garlic chives, bean sprouts, lemongrass, chillies, shallots, tomatoes, mushrooms, limes, eggs and a block of tofu.",
      "In a restaurant you get a plate. In a class you see what goes into the wok.",
    ],
  },
  {
    id: "pad-thai",
    heading: "Pad thai, no peanuts",
    photo: {
      id: "pad-thai",
      alt: "Pad thai without peanuts: rice noodles with chicken, tofu, egg, bean sprouts and garlic chives, and a squeezed lime at the side",
      caption: "The pad thai we made. No peanuts.",
    },
    paragraphs: [
      "Ours had rice noodles, chicken, tofu, egg, bean sprouts and garlic chives, and a lime to squeeze over it.",
      "Pad thai usually comes with crushed peanuts on top or at the side of the plate. Ours had none.",
    ],
    link: {
      href: "/pad-thai-without-peanuts",
      label: "Pad thai without peanuts: the recipe",
    },
  },
  {
    id: "pandan-chicken",
    heading: "Pandan chicken",
    photo: {
      id: "pandan-wok",
      alt: "Chicken tied in green pandan leaves, frying in oil in a wok",
      caption: "Pandan chicken parcels in the wok",
    },
    paragraphs: [
      "Pandan chicken is gai hor bai toey: marinated chicken tied up in pandan leaves and deep-fried. The parcels went into a wok of hot oil.",
      "You unwrap each one to eat it. The leaf stays on the plate.",
    ],
    link: {
      href: "/pandan-chicken-recipe",
      label: "Pandan chicken: the recipe",
    },
  },
];

/** Our own list, not medical advice. */
export const classQuestions = {
  heading: "What to ask a cooking school",
  intro:
    "Send these before you book, and ask them again on the day. We gave the chef our card at the class, the same as we do in a restaurant.",
  questions: [
    "Do you use peanuts in the class, and in which dishes?",
    "Can my dishes be made without them?",
    "Will I have my own wok, spoon and oil?",
    "What oil do you fry in, and what else has been fried in it?",
    "Has the mortar been used for peanuts?",
  ],
} as const;

export const classFaq: readonly FaqItem[] = [
  {
    question: "Can you take a Thai cooking class with a peanut allergy?",
    answer:
      "We did, in November 2026, at Phulay Bay in Krabi. We gave the chef our Thai chef card. They read both sides, took the peanuts out of everything, and we cooked pad thai and pandan chicken without them. That was one class on one day. Ask the school before you book, and again when you arrive.",
  },
  {
    question: "Where was the cooking class?",
    answer:
      "At Phulay Bay, a Ritz-Carlton Reserve, in Krabi, Thailand, in November 2026. We have no connection to the hotel and can only speak for the class we took.",
  },
  {
    question: "What should I ask a Thai cooking school about peanuts?",
    answer:
      "Whether peanuts are used in the class and in which dishes, whether your dishes can be made without them, whether you get your own wok, spoon and oil, what the frying oil is, and whether the mortar has been used for peanuts.",
  },
  {
    question: "Can pad thai be made without peanuts?",
    answer:
      "Yes. The crushed peanuts usually go on top or at the side of the plate, so the noodles cook the same way without them. Ours was made that way in the class.",
  },
  {
    question: "Does pandan chicken have peanuts?",
    answer:
      "Our recipe has none: it is chicken, a garlic and soy marinade, and pandan leaves. In a restaurant, ask what oil it is fried in and what else goes into that oil.",
  },
];

/* The recipes ------------------------------------------------------------- */

export interface IngredientGroup {
  heading: string;
  items: readonly string[];
}

export interface RecipeStep {
  /** A few words naming the step, e.g. "Soak the noodles". */
  name: string;
  text: string;
}

export interface Recipe {
  /** A few words for the link card, e.g. "serves 2". */
  cardLine: string;
  /** e.g. "Main course". */
  category: string;
  faq: readonly FaqItem[];
  faqHeading: string;
  /** The same photo cut to 1:1, 4:3 and 16:9, in public/recipes/. */
  images: readonly [square: string, standard: string, wide: string];
  ingredients: readonly IngredientGroup[];
  intro: string;
  keywords: readonly string[];
  metaDescription: string;
  metaTitle: string;
  /** What leaving the peanuts out means for this dish. */
  notes: {
    heading: string;
    items: readonly string[];
    link?: { href: string; label: string };
  };
  path: string;
  photo: ClassPhoto;
  /** The few numbers shown under the title. */
  quickFacts: readonly { label: string; value: string }[];
  steps: readonly RecipeStep[];
  /** ISO 8601 durations for search engines, e.g. "PT1H15M". */
  times: { cook: string; prep: string; total: string };
  tips: readonly string[];
  title: string;
  /** How many it feeds, as a number and in words. */
  yield: { count: number; text: string };
}

/** Shown on both recipes. A statement about the list, not about your plate. */
export const recipeNote =
  "No peanuts go into this recipe. Read the label on every bottle and packet you buy for it: some are made in factories that also handle peanuts. This is a recipe, not medical advice.";

const NEUTRAL_OIL = "such as rice bran, sunflower or canola (not peanut oil)";

export const padThai: Recipe = {
  path: "/pad-thai-without-peanuts",
  title: "Pad thai without peanuts",
  metaTitle: "Pad Thai Without Peanuts: A Peanut-Free Recipe",
  metaDescription:
    "Pad thai with no peanuts: rice noodles, chicken, tofu and egg in a tamarind sauce. Our version of the one we cooked in a Thai cooking class. Serves 2.",
  intro:
    "Pad thai doesn't need peanuts. In Thailand they go on top or at the side of the plate, so you can leave them off and cook it the same way. This is our version of the one we made in a cooking class in Krabi, Thailand: rice noodles, chicken, tofu and egg in a tamarind sauce.",
  category: "Main course",
  cardLine: "serves 2",
  keywords: [
    "pad thai without peanuts",
    "peanut-free pad thai",
    "pad thai no peanuts",
    "peanut allergy pad thai recipe",
  ],
  yield: { count: 2, text: "2 servings" },
  times: { prep: "PT1H5M", cook: "PT10M", total: "PT1H15M" },
  quickFacts: [
    { label: "Serves", value: "2" },
    { label: "Hands-on", value: "20 minutes" },
    { label: "Soaking", value: "45 minutes" },
    { label: "In the wok", value: "10 minutes" },
  ],
  photo: {
    id: "pad-thai",
    alt: "Pad thai without peanuts: rice noodles with chicken, tofu, egg, bean sprouts and garlic chives, and a squeezed lime at the side",
    caption: "The pad thai we made in class, Krabi, November 2026",
  },
  images: [
    "/recipes/pad-thai-without-peanuts-1x1.jpg",
    "/recipes/pad-thai-without-peanuts-4x3.jpg",
    "/recipes/pad-thai-without-peanuts-16x9.jpg",
  ],
  ingredients: [
    {
      heading: "For the sauce",
      items: [
        "3 tablespoons Thai tamarind paste (the pourable kind)",
        "2 tablespoons fish sauce",
        "2 tablespoons palm sugar, chopped (or light brown sugar)",
        "2 tablespoons water",
      ],
    },
    {
      heading: "For the noodles",
      items: [
        "120 g (4 oz) dried flat rice noodles, about 3 mm wide",
        `3 tablespoons neutral oil, ${NEUTRAL_OIL}`,
        "150 g (5 oz) chicken breast or thigh, thinly sliced",
        "100 g (3½ oz) firm tofu, cut into small cubes",
        "2 small shallots, finely chopped",
        "2 cloves garlic, finely chopped",
        "1 tablespoon sweet preserved radish, chopped (optional)",
        "2 eggs",
        "100 g (3½ oz) bean sprouts, plus a handful to serve",
        "A small bunch of garlic chives, cut into 4 cm (1½ in) lengths (or 3 spring onions)",
      ],
    },
    {
      heading: "To serve",
      items: ["Lime wedges", "Chilli flakes"],
    },
  ],
  steps: [
    {
      name: "Soak the noodles",
      text: "Cover the noodles with room-temperature water and leave them for 45 minutes to 1 hour, until they bend easily but are still firm. Drain.",
    },
    {
      name: "Make the sauce",
      text: "Stir the tamarind paste, fish sauce, palm sugar and water in a small pan over a low heat until the sugar melts. Take it off the heat.",
    },
    {
      name: "Cook the chicken",
      text: "Heat a wok or large frying pan over a high heat. Add 2 tablespoons of the oil, then the chicken. Stir-fry for 2 to 3 minutes until it is cooked through. Lift it out onto a plate.",
    },
    {
      name: "Fry the tofu and shallots",
      text: "Add the tofu to the wok and fry for a minute until it colours. Add the shallots, garlic and preserved radish and stir for 30 seconds.",
    },
    {
      name: "Add the noodles and sauce",
      text: "Add the drained noodles and the sauce. Toss for 2 to 3 minutes until the noodles are soft and have soaked up the sauce. If they are still firm, add a splash of water and keep tossing.",
    },
    {
      name: "Scramble the eggs",
      text: "Push the noodles to one side. Pour the last tablespoon of oil into the gap, crack in the eggs and scramble them until just set. Toss them through the noodles.",
    },
    {
      name: "Finish",
      text: "Put the chicken back in. Add the bean sprouts and garlic chives and toss for 30 seconds.",
    },
    {
      name: "Serve",
      text: "Serve at once with lime wedges, chilli flakes and a handful of raw bean sprouts.",
    },
  ],
  tips: [
    "Tamarind paste varies a lot. Taste the sauce before it goes in: sour first, then salty, then sweet. Add a little sugar or tamarind to fix it.",
    "Soak the noodles, don't boil them. Boiled noodles break up in the wok.",
    "Cook one or two portions at a time. A crowded wok steams the noodles.",
  ],
  notes: {
    heading: "Without the peanuts",
    items: [
      "The peanuts on pad thai are a topping. This recipe leaves them off and changes nothing else.",
      "For crunch, scatter crisp fried shallots on top. Check the label if you buy them.",
      "Fry in an oil you chose yourself. Peanut oil is also sold as groundnut oil.",
      "Ordering pad thai out is different. The wok, the spoon and the tub of ground peanuts are shared.",
    ],
    link: {
      href: "/thai-dishes-with-peanuts",
      label: "Thai dishes that usually contain peanuts",
    },
  },
  faqHeading: "Questions about pad thai and peanuts",
  faq: [
    {
      question: "Does pad thai need peanuts?",
      answer:
        "No. The crushed peanuts go on top or at the side of the plate. The noodles get their flavour from the sauce, which in this recipe is tamarind, fish sauce and palm sugar.",
    },
    {
      question: "What can I put on pad thai instead of peanuts?",
      answer:
        "Crisp fried shallots give the crunch. Or leave the top plain and squeeze a lime over it, which is how we had ours.",
    },
    {
      question: "Is pad thai sauce made with peanuts?",
      answer:
        "Not in this recipe: it is tamarind paste, fish sauce and palm sugar. Bottled pad thai sauces vary, so read the label.",
    },
    {
      question: "Can I order pad thai without peanuts in a restaurant?",
      answer:
        "You can ask, and that takes the peanuts off the top. It doesn't change the wok it was fried in or the spoon that served it. Ask about those too.",
    },
  ],
};

export const pandanChicken: Recipe = {
  path: "/pandan-chicken-recipe",
  title: "Pandan chicken (gai hor bai toey)",
  metaTitle: "Pandan Chicken Recipe (Gai Hor Bai Toey), No Peanuts",
  metaDescription:
    "Thai pandan chicken: marinated chicken tied in pandan leaves and fried, with a sweet soy dip. No peanuts in the recipe. Makes 16 parcels.",
  intro:
    "Gai hor bai toey is marinated chicken tied up in pandan leaves and deep-fried. The leaf keeps the chicken juicy and gives it a sweet, grassy smell, and you unwrap it at the table. There are no peanuts in this recipe, and you choose the frying oil.",
  category: "Starter",
  cardLine: "makes 16 parcels",
  keywords: [
    "pandan chicken recipe",
    "gai hor bai toey",
    "Thai pandan chicken",
    "peanut-free Thai recipe",
  ],
  yield: { count: 4, text: "16 parcels (serves 4 as a starter)" },
  times: { prep: "PT1H30M", cook: "PT15M", total: "PT1H45M" },
  quickFacts: [
    { label: "Makes", value: "16 parcels" },
    { label: "Hands-on", value: "30 minutes" },
    { label: "Marinating", value: "1 hour" },
    { label: "Frying", value: "15 minutes" },
  ],
  photo: {
    id: "pandan-wok",
    alt: "Chicken tied in green pandan leaves, frying in oil in a wok",
    caption: "Pandan chicken in the wok at our class, Krabi, November 2026",
  },
  images: [
    "/recipes/pandan-chicken-1x1.jpg",
    "/recipes/pandan-chicken-4x3.jpg",
    "/recipes/pandan-chicken-16x9.jpg",
  ],
  ingredients: [
    {
      heading: "For the chicken",
      items: [
        "500 g (1 lb 2 oz) boneless, skinless chicken thighs, cut into about 16 pieces",
        "3 cloves garlic",
        "2 coriander roots (or 1 tablespoon chopped coriander stems)",
        "½ teaspoon white peppercorns (or ground white pepper)",
        "2 tablespoons oyster sauce",
        "1 tablespoon light soy sauce",
        "1 tablespoon palm sugar, chopped (or light brown sugar)",
        "1 teaspoon sesame oil (optional)",
      ],
    },
    {
      heading: "To wrap and fry",
      items: [
        "16 to 20 long pandan leaves, fresh, or frozen and thawed",
        `About 750 ml (3 cups) neutral oil for frying, ${NEUTRAL_OIL}`,
      ],
    },
    {
      heading: "For the dipping sauce",
      items: [
        "3 tablespoons sweet soy sauce (Thai sweet soy or kecap manis)",
        "1 tablespoon rice vinegar or lime juice",
        "1 teaspoon toasted sesame seeds (optional)",
      ],
    },
  ],
  steps: [
    {
      name: "Make the marinade",
      text: "Pound the garlic, coriander roots and peppercorns to a rough paste, or chop them very finely. Mix with the oyster sauce, soy sauce, sugar and sesame oil.",
    },
    {
      name: "Marinate the chicken",
      text: "Stir the chicken into the marinade. Cover and chill for at least 1 hour, or overnight.",
    },
    {
      name: "Wrap the parcels",
      text: "Wipe the pandan leaves dry. Lay a piece of chicken on a leaf about a third of the way along. Cross the two ends over the chicken, tuck the long end through the loop and pull it snug, like tying a loose knot. Most of the chicken should be covered. Trim any long tails.",
    },
    {
      name: "Heat the oil",
      text: "Pour the oil into a wok or deep pan, no more than a third full. Heat it to 170°C (340°F). Without a thermometer, drop in a scrap of pandan leaf: it should sizzle steadily straight away.",
    },
    {
      name: "Fry",
      text: "Pat the parcels dry. Fry them in two or three batches for 5 to 6 minutes, turning once, until the leaves darken and the chicken is cooked through (74°C or 165°F in the middle). Drain on kitchen paper.",
    },
    {
      name: "Make the sauce and serve",
      text: "Stir the sweet soy sauce, vinegar and sesame seeds together. Serve the parcels hot with the sauce. Unwrap them to eat. The leaf stays on the plate.",
    },
  ],
  tips: [
    "Use thigh. It stays juicier than breast.",
    "Frozen pandan leaves work. Thaw them and wipe them dry.",
    "Dry parcels matter: wet leaves make hot oil spit.",
    "No deep pan? Use 2 cm (¾ in) of oil in a frying pan and turn the parcels halfway.",
  ],
  notes: {
    heading: "Without the peanuts",
    items: [
      "There are no peanuts in this recipe: chicken, a garlic and soy marinade, pandan leaves and a sweet soy dip.",
      "The choice that matters at home is the frying oil. Peanut oil is also sold as groundnut oil.",
      "In a restaurant, ask what oil it is fried in and what else has been fried in that oil.",
      "The sesame oil and sesame seeds are optional. Leave them out if you don't eat sesame.",
    ],
    link: {
      href: "/peanut-allergy-thailand",
      label: "Peanut allergy in Thailand: the guide",
    },
  },
  faqHeading: "Questions about pandan chicken",
  faq: [
    {
      question: "What is pandan chicken?",
      answer:
        "Gai hor bai toey: pieces of marinated chicken tied in pandan leaves and deep-fried. The leaf scents the chicken and keeps it juicy.",
    },
    {
      question: "Do you eat the pandan leaf?",
      answer: "No. Unwrap the parcel, eat the chicken and leave the leaf.",
    },
    {
      question: "Does pandan chicken have peanuts?",
      answer:
        "This recipe has none. If you order it in a restaurant, ask what oil it is fried in and what else goes into that oil.",
    },
    {
      question: "Where can I buy pandan leaves?",
      answer:
        "Asian supermarkets sell them fresh or frozen. Frozen leaves work once they are thawed and wiped dry.",
    },
  ],
};

export const recipes: readonly Recipe[] = [padThai, pandanChicken];
