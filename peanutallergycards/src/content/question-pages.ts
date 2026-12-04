/**
 * Pages that answer one question a traveller types into a search engine.
 * Each sits under a country guide (src/content/peanut-guides.ts) and uses
 * the same page layout.
 *
 * Every fact here has a source in `sources`, and the research behind them
 * is in docs/research/2026-11-30-question-pages-thai-dishes-ramen.md, which
 * also lists what we looked for and could not support. Keep it true:
 *
 * - Never say a dish is safe or peanut-free. Say where peanuts are commonly
 *   found and how commonly ("usually", "often", "sometimes"), as the
 *   sources do.
 * - No medical advice.
 * - Thai and Japanese names were copied from the sources and have not been
 *   checked by a native speaker yet.
 *
 * This is not card text; card wording lives only in src/content/cards/.
 */

import type { CountryGuide, GuideLink } from "./peanut-guides";
import { PEANUT_ALLERGY_TOPIC } from "./peanut-guides";

const CHEF_CARD_GUIDE: GuideLink = {
  href: "/how-to-use-a-chef-card",
  label: "How to use a chef card, step by step",
};

export const thaiDishesPage: CountryGuide = {
  country: "thailand",
  countryName: "Thailand",
  parent: {
    href: "/peanut-allergy-thailand",
    label: "Peanut allergy in Thailand",
  },
  path: "/thai-dishes-with-peanuts",
  topics: [
    PEANUT_ALLERGY_TOPIC,
    {
      name: "Thai cuisine",
      sameAs: "https://en.wikipedia.org/wiki/Thai_cuisine",
    },
  ],
  published: "2026-11-30",
  updated: "2026-12-04",
  sourcesChecked: "2026-11-30",
  title: "Thai food that usually contains peanuts",
  metaTitle: "Thai Food With Peanuts: 16 Dishes to Check (With Sources)",
  metaDescription:
    "Thai food with peanuts: sixteen dishes that usually or often contain them, and where the peanut is in each: on top, in the dip, in the curry paste or pounded in the mortar.",
  intro:
    "Pad thai, satay, som tam and massaman curry usually come with peanuts. So do a dozen dishes most visitors have never heard of. Here is each one and where the peanut is: on top, in the dip, or cooked in where you can't see it.",
  quickFacts: [
    { label: "Peanut in Thai", value: "ถั่วลิสง (thua lisong)" },
    {
      label: "Usually has peanuts",
      value: "Pad thai, satay, som tam, massaman",
    },
    {
      label: "Hardest to spot",
      value: "Curry pastes, dips, dumpling fillings",
    },
    { label: "Ambulance", value: "1669" },
  ],
  sections: [
    {
      id: "the-dishes",
      heading: "Which Thai food has peanuts?",
      paragraphs: [
        "“Usually” and “often” are how recipes and Thai food writers describe each dish. A cook can always do it differently, in either direction, so ask every time.",
      ],
      table: {
        caption: "Thai food that commonly contains peanuts",
        columns: ["Dish", "Thai name", "Where the peanut is", "How often"],
        rows: [
          [
            "Pad thai",
            "phat thai · ผัดไทย",
            "Crushed roasted peanuts on top, or in a pile at the side of the plate",
            "Usually",
          ],
          [
            "Satay",
            "sate · สะเต๊ะ",
            "The dipping sauce is made from ground roasted peanuts",
            "Usually",
          ],
          [
            "Papaya salad, Thai style",
            "som tam thai · ส้มตำไทย",
            "Roasted peanuts are pounded in the mortar with the papaya",
            "Usually",
          ],
          [
            "Massaman curry",
            "kaeng matsaman · แกงมัสมั่น",
            "Peanuts are cooked in the curry, and some pastes have them too",
            "Usually",
          ],
          [
            "Panang curry",
            "phanaeng · พะแนง",
            "Ground into the curry paste or the sauce",
            "Often",
          ],
          [
            "Tom yum noodle soup",
            "kuaitiao tom yam",
            "Ground peanuts are stirred into each bowl at the stall",
            "Usually",
          ],
          [
            "Sukhothai noodles",
            "kuaitiao sukhothai · ก๋วยเตี๋ยวสุโขทัย",
            "Ground roasted peanuts on top",
            "Usually",
          ],
          [
            "Rice noodles with nam phrik sauce",
            "khanom chin nam phrik · ขนมจีนน้ำพริก",
            "In the sauce poured over the noodles",
            "Usually",
          ],
          [
            "Pomelo salad",
            "yam som-o · ยำส้มโอ",
            "Roasted peanuts tossed through the salad",
            "Usually",
          ],
          [
            "Leaf-wrapped snack",
            "miang kham · เมี่ยงคำ",
            "One of the fillings on the platter (sometimes cashews instead)",
            "Often",
          ],
          [
            "Fish cakes",
            "thot man pla · ทอดมันปลา",
            "Crushed peanuts in the sweet chilli dip",
            "Usually",
          ],
          [
            "Fried tofu",
            "tao hu thot · เต้าหู้ทอด",
            "Crushed roasted peanuts in the sweet and sour dip",
            "Usually",
          ],
          [
            "Tapioca dumplings",
            "sakhu sai mu · สาคูไส้หมู",
            "Ground roasted peanuts inside the pork filling",
            "Usually",
          ],
          [
            "Northern pork curry",
            "kaeng hang le",
            "Peanuts simmered in the curry",
            "Often",
          ],
          [
            "Coconut ice cream from a cart",
            "ai-tim kathi",
            "Roasted peanuts sprinkled on top",
            "Usually",
          ],
          [
            "Peanut brittle",
            "thua tat · ถั่วตัด",
            "It is made of peanuts",
            "Always",
          ],
        ],
        sources: [
          {
            href: "https://en.wikipedia.org/wiki/Pad_thai",
            label: "Wikipedia",
          },
          { href: "https://en.wikipedia.org/wiki/Satay", label: "Wikipedia" },
          {
            href: "https://en.wikipedia.org/wiki/Thai_cuisine",
            label: "Wikipedia",
          },
          {
            href: "https://en.wikipedia.org/wiki/Massaman_curry",
            label: "Wikipedia",
          },
          {
            href: "https://hot-thai-kitchen.com/panang-curry",
            label: "Hot Thai Kitchen",
          },
          {
            href: "https://hot-thai-kitchen.com/tom-yum-noodle/",
            label: "Hot Thai Kitchen",
          },
          {
            href: "https://en.wikipedia.org/wiki/Sukhothai_rice_noodles",
            label: "Wikipedia",
          },
          {
            href: "https://en.wikipedia.org/wiki/Khanom_chin",
            label: "Wikipedia",
          },
          {
            href: "https://commons.wikimedia.org/wiki/File:Yam_som-o.JPG",
            label: "Wikimedia Commons",
          },
          {
            href: "https://en.wikipedia.org/wiki/Miang_kham",
            label: "Wikipedia",
          },
          {
            href: "https://commons.wikimedia.org/wiki/File:Thanin_market_tod_man_pla.jpg",
            label: "Wikimedia Commons",
          },
          {
            href: "https://messyvegancook.com/thai-fried-tofu-with-sweet-peanut-dipping-sauce/",
            label: "Messy Vegan Cook",
          },
          {
            href: "https://en.wikipedia.org/wiki/Sakhu_sai_mu",
            label: "Wikipedia",
          },
          {
            href: "https://en.wikipedia.org/wiki/Kaeng_hang_le",
            label: "Wikipedia",
          },
          {
            href: "https://guide.michelin.com/th/en/article/dining-in/recipe-how-to-make-coconut-milk-ice-cream",
            label: "Michelin Guide",
          },
          {
            href: "https://www.thaicookbook.tv/thai-recipes/desserts/spicy-peanut-brittle-candy/",
            label: "Thai Cookbook",
          },
        ],
      },
    },
    {
      id: "on-top-or-cooked-in",
      heading: "On top, in the dip, or cooked in",
      photo: {
        id: "thai-class-pad-thai",
        alt: "Pad thai without peanuts: rice noodles with chicken, tofu, egg and a squeezed lime at the side",
        caption: "Pad thai from our cooking class, made without peanuts",
      },
      link: {
        href: "/pad-thai-without-peanuts",
        label: "Pad thai without peanuts: our recipe",
      },
      paragraphs: ["Where the peanut is decides what asking can do."],
      list: [
        "On top: pad thai, Sukhothai noodles, coconut ice cream. The cook can leave it off. That takes the peanuts off your plate, not out of the wok or off the spoon.",
        "In the dip or sauce: satay, fish cakes, fried tofu, nam phrik noodles. The dip comes beside the food, made with peanuts.",
        "Cooked in: massaman, panang, the northern pork curry, tapioca dumplings. You can't see it and nobody can take it out.",
      ],
    },
    {
      id: "shared-tools",
      heading: "The mortar, the wok and the spoon",
      scene: "eat",
      paragraphs: [
        "Som tam is pounded to order, one after another, in the same mortar. A Thai study of ten som tam stalls found allergen traces in every mortar before it was washed, and none after.",
        "Woks are the same story. In a 2020 lab study, woks and pans used for peanut sauce still held up to 20 mg of peanut protein after a rinse with water.",
        "Noodle and pad thai stalls keep a tub of ground peanuts to hand and add it bowl by bowl.",
      ],
      link: {
        href: "/peanut-allergy-thailand",
        label: "Peanut allergy in Thailand: the full guide",
      },
    },
    {
      id: "not-peanuts",
      heading: "What looks like peanuts but isn't",
      scene: "label",
      paragraphs: [
        "These are facts about ingredients, not a green light. The same kitchens make the dishes above.",
      ],
      list: [
        "Cashew chicken (kai phat met mamuang himmaphan) is made with cashews. Cashews are a tree nut, a different allergy from peanut, and cooks swap the two in some dishes, massaman paste and miang kham among them.",
        "The gritty, nutty powder on larb and nam tok is toasted ground rice (khao khua).",
        "The crunchy yellow bits on mango sticky rice are usually roasted mung beans.",
        "Factory-made panang paste sometimes has mung beans where the peanuts would be. The name of a curry doesn't tell you what is in the paste.",
        "The word ถั่ว (thua) is in the names of beans too: yardlong beans are ถั่วฝักยาว and bean sprouts are ถั่วงอก. Peanut is ถั่วลิสง.",
      ],
    },
    {
      id: "peanut-oil",
      heading: "Is Thai food cooked in peanut oil?",
      paragraphs: [
        "Palm oil is about 60% of the cooking oil used in Thailand, and soybean oil is the other everyday oil. Some cooks use peanut oil. We found no figure for how many.",
        "So ask which oil is in the wok, and what else has been fried in it.",
      ],
    },
    {
      id: "what-to-ask",
      heading: "What to ask before you order",
      scene: "show",
      paragraphs: [
        "A yes to “no peanuts?” isn't enough. Ask about the places peanuts hide:",
      ],
      list: [
        "Is there peanut in the dish, the dip or the curry paste?",
        "Can you cook it in a clean wok with fresh oil?",
        "Has this mortar been used for peanuts?",
      ],
      link: CHEF_CARD_GUIDE,
    },
  ],
  faqHeading: "Questions people ask about Thai food and peanuts",
  faq: [
    {
      question: "Does pad thai have peanuts?",
      answer:
        "Usually. Crushed roasted peanuts go on top or in a pile at the side of the plate. Asking for it without takes the peanuts off your plate, not out of the wok it was fried in.",
    },
    {
      question: "Does Thai curry have peanuts?",
      answer:
        "Massaman usually does: peanuts are cooked into the curry. Panang often has peanuts ground into the paste. For any other curry, ask what is in the paste.",
    },
    {
      question: "Does som tam have peanuts?",
      answer:
        "The Thai-style version, som tam thai, usually does: roasted peanuts are pounded in the mortar with the papaya. Other versions are pounded in the same mortar.",
    },
    {
      question: "Is satay sauce made of peanuts?",
      answer:
        "Yes. Thai satay usually comes with a dipping sauce made from ground roasted peanuts.",
    },
    {
      question: "Is Thai food cooked in peanut oil?",
      answer:
        "Palm oil is about 60% of the cooking oil used in Thailand and soybean oil is the other everyday oil. Some cooks use peanut oil and nobody publishes how many, so ask.",
    },
    {
      question: "Is Thai cashew chicken made with peanuts?",
      answer:
        "It is made with cashews. Cashews are a tree nut, a different allergy from peanut, and some cooks swap one nut for the other. Ask which nut is in the wok.",
    },
    {
      question: "Does mango sticky rice have peanuts?",
      answer:
        "The crunchy yellow topping is usually roasted mung beans, not peanuts. Toppings vary from stall to stall, so ask.",
    },
    {
      question: "Can I just ask for no peanuts?",
      answer:
        "That takes the peanuts off the top. It doesn't change a curry paste, a dumpling filling, or a shared wok, mortar or pot of oil. Ask about those too.",
    },
  ],
  sources: [
    {
      href: "https://en.wikipedia.org/wiki/Pad_thai",
      label: "Wikipedia: Pad thai",
    },
    { href: "https://en.wikipedia.org/wiki/Satay", label: "Wikipedia: Satay" },
    {
      href: "https://en.wikipedia.org/wiki/Thai_cuisine",
      label: "Wikipedia: Thai cuisine (som tam, kaeng hang le)",
    },
    {
      href: "https://en.wikipedia.org/wiki/Massaman_curry",
      label: "Wikipedia: Massaman curry",
    },
    {
      href: "https://hot-thai-kitchen.com/panang-curry",
      label: "Hot Thai Kitchen: panang curry and its paste",
    },
    {
      href: "https://hot-thai-kitchen.com/tom-yum-noodle/",
      label: "Hot Thai Kitchen: tom yum noodle soup",
    },
    {
      href: "https://en.wikipedia.org/wiki/Sukhothai_rice_noodles",
      label: "Wikipedia: Sukhothai rice noodles",
    },
    {
      href: "https://en.wikipedia.org/wiki/Khanom_chin",
      label: "Wikipedia: Khanom chin",
    },
    {
      href: "https://commons.wikimedia.org/wiki/File:Yam_som-o.JPG",
      label: "Wikimedia Commons: yam som-o (pomelo salad)",
    },
    {
      href: "https://en.wikipedia.org/wiki/Miang_kham",
      label: "Wikipedia: Miang kham",
    },
    {
      href: "https://commons.wikimedia.org/wiki/File:Thanin_market_tod_man_pla.jpg",
      label: "Wikimedia Commons: thot man pla (fish cakes) and their dip",
    },
    {
      href: "https://messyvegancook.com/thai-fried-tofu-with-sweet-peanut-dipping-sauce/",
      label: "Messy Vegan Cook: Thai fried tofu with peanut dipping sauce",
    },
    {
      href: "https://en.wikipedia.org/wiki/Sakhu_sai_mu",
      label: "Wikipedia: Sakhu sai mu (tapioca dumplings)",
    },
    {
      href: "https://en.wikipedia.org/wiki/Kaeng_hang_le",
      label: "Wikipedia: Kaeng hang le",
    },
    {
      href: "https://guide.michelin.com/th/en/article/dining-in/recipe-how-to-make-coconut-milk-ice-cream",
      label: "Michelin Guide Thailand: coconut milk ice cream",
    },
    {
      href: "https://www.thaicookbook.tv/thai-recipes/desserts/spicy-peanut-brittle-candy/",
      label: "Thai Cookbook: thua tat (peanut brittle)",
    },
    {
      href: "https://he03.tci-thaijo.org/index.php/scintc/article/view/1080",
      label: "Thai study of allergen traces in som tam mortars",
    },
    {
      href: "https://publications.tno.nl/publication/34637078/m4GUis/remington-2020-risk.pdf",
      label:
        "Remington and others, 2020: peanut left on shared woks and utensils",
    },
    {
      href: "https://commons.wikimedia.org/wiki/File:Kai_phat_met_mamuang_himaphan.JPG",
      label: "Wikimedia Commons: Thai cashew chicken",
    },
    {
      href: "https://en.wikipedia.org/wiki/Khao_khua",
      label: "Wikipedia: Khao khua (toasted rice powder)",
    },
    {
      href: "https://en.wikipedia.org/wiki/Mango_sticky_rice",
      label: "Wikipedia: Mango sticky rice",
    },
    {
      href: "https://www.fas.usda.gov/data/thailand-thai-government-increased-domestic-palm-oil-availability",
      label: "US Department of Agriculture: palm oil in Thailand",
    },
    {
      href: "https://www.anaphylaxis.org.uk/wp-content/uploads/2022/10/Peanuts-and-tree-nuts-V12.pdf",
      label: "Anaphylaxis UK: peanuts and tree nuts factsheet",
    },
    {
      href: "https://foodallergycanada.ca/allergies/peanut/",
      label: "Food Allergy Canada: peanut",
    },
  ],
};

export const ramenPage: CountryGuide = {
  country: "japan",
  countryName: "Japan",
  parent: { href: "/peanut-allergy-japan", label: "Peanut allergy in Japan" },
  path: "/does-ramen-have-peanuts",
  topics: [
    PEANUT_ALLERGY_TOPIC,
    { name: "Ramen", sameAs: "https://en.wikipedia.org/wiki/Ramen" },
  ],
  published: "2026-11-30",
  updated: "2026-12-04",
  sourcesChecked: "2026-11-30",
  title: "Does ramen have peanuts? What to ask in Japan",
  metaTitle: "Does Ramen Have Peanuts? What to Ask in Japan",
  metaDescription:
    "Peanuts aren't listed in classic shoyu, shio or tonkotsu ramen. Tan tan ramen (tantanmen) often has peanut butter or chopped peanuts. What to ask.",
  intro:
    "It depends on the bowl. Peanuts aren't an ingredient in the classic styles (shoyu, shio, tonkotsu) as recipes and the big chains' allergen charts describe them. Tan tan ramen (tantanmen) is the one to watch: peanut butter or chopped peanuts often go in with the sesame. And no ramen shop has to tell you what is in the bowl, so ask every time.",
  quickFacts: [
    { label: "The bowl to watch", value: "Tantanmen (担々麺)" },
    { label: "Peanut on a chart", value: "落花生 or ピーナッツ" },
    { label: "In ramen shops", value: "No label required: ask" },
    { label: "Ambulance", value: "119" },
  ],
  sections: [
    {
      id: "by-bowl",
      heading: "Which ramen has peanuts?",
      paragraphs: [
        "This is what recipes and chain charts say goes into each style. A shop can add anything, and every chart warns that the kitchen shares its equipment.",
      ],
      table: {
        caption: "Ramen styles and what sources say about peanuts in each",
        columns: ["Bowl", "Peanuts", "What we found"],
        rows: [
          [
            "Shoyu, shio, tonkotsu",
            "Not listed",
            "Recipes name stock, soy sauce, salt and pork bones, not peanuts. Ichiran, Tenkaippin and Hidakaya mark no peanuts on their standard bowls.",
          ],
          [
            "Miso ramen",
            "Not listed",
            "We found no shop in Japan putting peanuts in miso ramen. Kourakuen's miso bowl marks milk and wheat, not peanuts.",
          ],
          [
            "Tantanmen (担々麺)",
            "Often",
            "The soup is sesame paste and chilli oil, and some makers add peanut butter, peanut paste or chopped peanuts. Kourakuen marks peanuts on its tantanmen. Nissin's packet tantanmen lists peanut butter.",
          ],
          [
            "Cold tantanmen (冷し担担麺)",
            "Sometimes",
            "Kourakuen's seasonal cold bowl is topped with peanuts.",
          ],
          [
            "Soupless tantanmen (汁なし担々麺)",
            "Sometimes",
            "Packaged versions list peanuts. For shops we found nothing either way.",
          ],
        ],
        sources: [
          {
            href: "https://en.ichiran.com/ramen/allergie.html",
            label: "Ichiran chart",
          },
          {
            href: "https://stores.kourakuen.co.jp/grandmenu/info.html?id=15466",
            label: "Kourakuen",
          },
          {
            href: "https://www.kourakuen.co.jp/upload/pdf/allergy.pdf",
            label: "Kourakuen chart",
          },
          {
            href: "https://stores.kourakuen.co.jp/grandmenu/info.html?id=17082",
            label: "Kourakuen",
          },
          {
            href: "https://www.nissin.com/jp/product/items/13891/",
            label: "Nissin",
          },
        ],
      },
    },
    {
      id: "tantanmen",
      heading: "Why tan tan ramen is the one to watch",
      scene: "hunt",
      paragraphs: [
        "Tan tan ramen, written tantanmen on most menus, is Japan's take on Sichuan dan dan noodles: a spicy soup built on sesame paste and chilli oil. Peanut butter stands in for sesame paste in some recipes, and some bowls are topped with chopped peanuts.",
        "It isn't only the specialist shops. Kourakuen, a big chain, marks peanuts on both of its tantanmen. T's Tantan, the vegan ramen shop in Tokyo Station, has peanuts in its soups, according to press reviews.",
        "A sesame smell doesn't tell you either way. Ask.",
      ],
    },
    {
      id: "charts",
      heading: "The big chains publish allergen charts",
      scene: "label",
      paragraphs: [
        "Look for アレルギー情報 (allergy information) on the chain's website or ask for it at the counter. Find the column headed 落花生. A ● means peanuts are in the dish. A ― means they aren't listed.",
        "Charts change, and each one says the kitchen shares pots and tools. Read the current chart, then still show your card.",
      ],
      list: [
        "Ichiran: a chart in English and Japanese, with a peanut column.",
        "Tenkaippin: one chart for each region.",
        "Kourakuen: a chart, and a page for every dish.",
        "Hidakaya: a chart with an English page.",
        "Kagetsu Arashi and Ippudo publish charts too.",
      ],
    },
    {
      id: "no-rule",
      heading: "Do ramen shops have to list allergens?",
      scene: "show",
      paragraphs: [
        "Japan's allergen rule covers packaged food. Nine allergens must be declared on the packet, and peanuts (落花生) are one of them.",
        "Restaurants and takeaways are left to decide for themselves. An independent ramen shop usually has no chart, and nobody is required to warn you. So the question has to come from you.",
      ],
      link: {
        href: "/peanut-allergy-japan",
        label: "Peanut allergy in Japan: the full guide",
      },
    },
    {
      id: "peanut-oil",
      heading: "Do ramen shops use peanut oil?",
      paragraphs: [
        "We found no figure for how often restaurants in Japan cook with peanut oil. Rapeseed, palm and soybean oil make up over 80% of the oil Japan uses, and peanut oil isn't on the industry's list of common oils.",
        "That describes the country, not the shop in front of you. Ask.",
      ],
    },
    {
      id: "what-to-ask",
      heading: "What to ask at a ramen shop",
      photo: {
        id: "ramen-with-card",
        alt: "A bowl of ramen on a restaurant counter in Japan, with a laminated Japanese peanut allergy card beside it",
        caption: "The card on the tray, Japan, November 2026",
      },
      paragraphs: ["Three questions cover it:"],
      list: [
        "Is there peanut, peanut butter or peanut paste in the soup or on top?",
        "Do you make tantanmen in the same pots?",
        "Can I see your allergy information?",
      ],
      link: CHEF_CARD_GUIDE,
    },
    {
      id: "when-we-asked",
      heading: "What happened when we asked",
      photo: {
        id: "tokyo-kyushu-jangara",
        alt: "A bowl of spicy red ramen with pork, a soft-boiled egg and wood-ear mushrooms",
        caption: "The spicy ramen at Kyushu Jangara, Ginza",
      },
      paragraphs: [
        "We wanted ramen in Tokyo in November 2026. At Kyushu Jangara in Ginza the card went over first, before we ordered. The kitchen said yes, and we ate the spicy ramen.",
        "That was one kitchen on one day. A yes at one shop tells you nothing about the next, so the card goes over every time.",
      ],
      link: {
        href: "/peanut-free-restaurants-tokyo",
        label: "Where we ate in Tokyo, and what each kitchen said",
      },
    },
  ],
  faqHeading: "Questions people ask about ramen and peanuts",
  faq: [
    {
      question: "Does ramen have peanuts?",
      answer:
        "Peanuts aren't an ingredient in the classic bowls (shoyu, shio, tonkotsu) in the recipes and chain charts we read. Tantanmen often has peanut butter or chopped peanuts. Ramen shops don't have to label allergens, so ask every time.",
    },
    {
      question: "Does tan tan ramen have peanuts?",
      answer:
        "Often. Tan tan ramen (tantanmen) is built on sesame paste and chilli oil, and some makers add peanut butter, peanut paste or chopped peanuts. Kourakuen marks peanuts on both of its tantanmen.",
    },
    {
      question: "Does tonkotsu ramen have peanuts?",
      answer:
        "Peanuts aren't part of tonkotsu broth as recipes describe it, and Ichiran's chart marks no peanuts on its classic tonkotsu. The same kitchen may make other bowls, so ask.",
    },
    {
      question: "Does shoyu ramen have peanuts?",
      answer:
        "Peanuts aren't part of shoyu ramen as recipes describe it: the soup is stock seasoned with soy sauce. Hidakaya's chart lists no peanuts for its soy-sauce ramen. Ask at each shop.",
    },
    {
      question: "Does miso ramen have peanuts?",
      answer:
        "We found no shop in Japan that puts peanuts in miso ramen, and Kourakuen's miso bowl marks none. A shop can add anything, so ask.",
    },
    {
      question: "Do restaurants in Japan have to list allergens?",
      answer:
        "No. The labelling rule covers packaged food. Restaurants and takeaways decide for themselves, though the big ramen chains publish charts.",
    },
    {
      question: "How do I say peanut in Japanese?",
      answer:
        "ピーナッツ (pīnattsu) or 落花生 (rakkasei). 落花生 is the word on allergen charts and food labels.",
    },
  ],
  sources: [
    { href: "https://en.wikipedia.org/wiki/Ramen", label: "Wikipedia: Ramen" },
    {
      href: "https://en.wikipedia.org/wiki/Dandan_noodles",
      label: "Wikipedia: Dandan noodles",
    },
    {
      href: "https://www.kourakuen.co.jp/upload/pdf/allergy.pdf",
      label: "Kourakuen: allergen chart (in Japanese)",
    },
    {
      href: "https://www.nissin.com/jp/products/items/10581",
      label: "Nissin: packet tantanmen ingredients (in Japanese)",
    },
    {
      href: "https://www.tokyoweekender.com/?p=231047",
      label: "Tokyo Weekender on T's Tantan",
    },
    {
      href: "https://en.ichiran.com/ramen/allergie.html",
      label: "Ichiran: allergen chart",
    },
    {
      href: "https://www.tenkaippin.co.jp/allergy101/",
      label: "Tenkaippin: allergen charts (in Japanese)",
    },
    {
      href: "https://hidakaya.hiday.co.jp/hits/en/menu/allergy.html",
      label: "Hidakaya: allergen chart",
    },
    {
      href: "https://www.kagetsu.co.jp/menu/allergen/",
      label: "Kagetsu Arashi: allergen charts (in Japanese)",
    },
    {
      href: "https://www.ippudo.com/menu/",
      label: "Ippudo: menu and allergen list (in Japanese)",
    },
    {
      href: "https://www.gov-online.go.jp/tokusyu/allergy/",
      label: "Government of Japan: food allergy and labelling (in Japanese)",
    },
    {
      href: "https://www.pref.aichi.jp/eiseiken/5f/allergy.html",
      label:
        "Aichi Prefecture: the nine allergens that must be declared (in Japanese)",
    },
    {
      href: "https://www.oil.or.jp/trends/vol1_1.html",
      label:
        "Japan Oilseed Processors Association: the oils Japan uses (in Japanese)",
    },
  ],
};
