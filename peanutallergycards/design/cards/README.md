# Card design mockups

What the printed cards and the phone images should look like. These are
drawings to agree a design with the owner. Nothing here is on the site yet,
and nothing here is a print file.

## Draw them

```bash
node design/cards/make.mjs 12
```

That writes `renders/v12.png` (every card on one sheet) and `renders/v12.pdf`
(the same sheet on Letter paper; printed at 100% the cards are real size,
85.6 × 54 mm). It needs Playwright with Chromium on the machine and a
connection for the fonts.

The wording is read from `src/content/cards/` each time, so the drawings
always show the current card text.

## Versions

| File      | What it is                                                                                                                                                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `v09.mjs` | Where the design stood on 2026-11-28 after nine rounds with the owner                                                                                                                                                                                |
| `v10.mjs` | Rebuilt in three bands: red says what this is, white gives the rules, yellow asks the question. Red crosses and green ticks on the lines, the word for peanut in red, the ambulance number in a white band                                           |
| `v11.mjs` | Version 10 made easier to read: bold statements with smaller detail, the kitchen lines in their own panel, a question mark on the yellow band, a mortar picture for Thailand, a roomier phone layout, and the set shown on the shop's green backdrop |
| `v12.mjs` | **The chosen design.** Version 9 with one photo instead of two: a whole peanut in the sign, shelled peanuts beneath it                                                                                                                               |

Each version is one file with its own layout and styles. `lib.mjs` holds what
they share (loading the wording, fitting text to the card, writing the files)
and `sign.mjs` the no-peanut sign.

## The pictures

| File                             | What                                            | Where from                                                                                                    | May we sell cards with it?                                       |
| -------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `assets/peanuts-in-shell.jpg`    | Peanuts in their shells (versions 9 to 11 only) | Cut from "ARS peanuts.jpg", Jack Dykinga, USDA Agricultural Research Service, on Wikimedia Commons            | Listed as public domain. Check the page again first.             |
| `assets/peanuts-shelled.jpg`     | Shelled peanuts                                 | Cut from "K7236-3 (8455835573).jpg", USDA, on Wikimedia Commons. The cut has none of the branded packs in it. | Listed as public domain. Check the page again first.             |
| `assets/mortar-with-peanuts.jpg` | A mortar with peanuts (version 11 only)         | Cut from `src/images/mortar.webp`, one of the owner's own illustrations                                       | Yes, it is the owner's.                                          |
| `assets/no-peanut-sign.jpg`      | The no-peanut sign                              | Supplied by the owner on 2026-11-28                                                                           | Yes: the owner confirmed on 2026-11-30 that it is theirs to use. |

The sign picture is small (588 × 321, the sign itself 287 across). It prints
fine at card size; a larger copy would look sharper on the phone version.
`sign.mjs` says how it is cropped.

## The shop's card pictures

The owner chose version 9 on 2026-11-30 and then cut the pictures down to
the sign and one photo. That is `v12.mjs`, and the shop's card pictures are made
from it:

```bash
npm run cards
```

writes `src/images/card-<destination>-<face>.webp` for every destination in
`src/content/cards/` and records a fingerprint of each destination's wording
in `src/content/cards/pictures.json`. The site build stops if a fingerprint
no longer matches the wording, so a picture can't show old text. Run it, and
commit the pictures, whenever card wording or this design changes (for a
design change, bump `PICTURE_DESIGN` in `src/content/cards/pictures.ts`).

## Mock-only Japanese text

Japan has no chef card in `src/content/cards/japan.ts` yet. So the design can
be seen with Japanese on it, `mock-japan-chef.mjs` holds the owner's laminated
card typed from the ramen photo; the end of its last line is a guess. It must
not be shipped. When the wording is settled it goes into `japan.ts` as a
draft and that file is deleted.

## What versions 10 and 11 assume

- The tick or cross beside each kitchen line goes by position: the first
  line is what to do, the rest what not to do. That is true of today's
  wording. Before either design is built, the card files should say which
  is which.
- Version 11 shows a mortar picture where a destination's `kitchenFocus`
  mentions the mortar (Thailand). The picture is cut from
  `src/images/mortar.webp`, one of the owner's own illustrations.

## Still to decide

- Bank-card size is what every version assumes. On the chef card that gives
  body text of about 6.5 pt in Thai and 6 pt in English.
- A Japanese chef card: there is none yet, so Japan's set shows the chef
  card's English side.
- The print-ready PDF and the phone images for buyers, made from the same
  design.
