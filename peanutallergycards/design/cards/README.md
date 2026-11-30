# Card design mockups

What the printed cards and the phone images should look like. These are
drawings to agree a design with the owner. Nothing here is on the site yet,
and nothing here is a print file.

## Draw them

```bash
node design/cards/make.mjs 9
```

That writes `renders/v09.png` (every card on one sheet) and `renders/v09.pdf`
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
| `v12.mjs` | **The chosen design.** Version 9 with the two photos changed to different kinds of thing: shelled peanuts and peanut sauce                                                                                                                           |

Each version is one file with its own layout and styles. `lib.mjs` holds what
they share (loading the wording, fitting text to the card, writing the files)
and `sign.mjs` the no-peanut sign.

## The pictures

| File                             | What                                    | Where from                                                                                                    | May we sell cards with it?                           |
| -------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `assets/peanuts-in-shell.jpg`    | Peanuts in their shells                 | Cut from "ARS peanuts.jpg", Jack Dykinga, USDA Agricultural Research Service, on Wikimedia Commons            | Listed as public domain. Check the page again first. |
| `assets/peanuts-shelled.jpg`     | Shelled peanuts                         | Cut from "K7236-3 (8455835573).jpg", USDA, on Wikimedia Commons. The cut has none of the branded packs in it. | Listed as public domain. Check the page again first. |
| `assets/peanut-sauce.jpg`        | Peanut sauce                            | Cut from `src/images/hiding-satay.webp`, one of the owner's own illustrations                                 | Yes, it is the owner's.                              |
| `assets/mortar-with-peanuts.jpg` | A mortar with peanuts (version 11 only) | Cut from `src/images/mortar.webp`, one of the owner's own illustrations                                       | Yes, it is the owner's.                              |
| the drawn sign (`sign.mjs`)      | No-peanut sign                          | Drawn here to match the sign on the owner's laminated card                                                    | Yes, it is ours.                                     |
| `assets/sign-from-owner.jpg`     | The sign the owner prefers              | Sent by the owner on 2026-11-28. Source not known; it looks like a stock illustration.                        | **Not until we know its licence.**                   |

### The owner's sign is not in git

This repository is public, and we don't yet know whether we may publish or
sell the sign picture the owner chose. So:

- `assets/sign-from-owner.jpg` is ignored by git. Put the file there (as the
  owner sent it, 588 × 321) and every version uses it.
- Drawings made with it go to `renders/with-owner-sign/`, also ignored.
- Without the file, or with `--drawn-sign`, the drawn sign is used. Those are
  the drawings kept in git.

To settle it: find where the picture came from and buy its licence (then use
the full-size file), or redraw ours to match it more closely.

## The shop's card pictures

The owner chose version 9 on 2026-11-30, asking only that no two pictures be
of the same kind. That is `v12.mjs`, and the shop's card pictures are made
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

It draws the sign from `sign.mjs` unless you pass `--owner-sign`. Only
publish pictures made with `--owner-sign` once the owner's picture is
licensed.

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

- Which sign goes on what is sold (see above).
- Bank-card size is what every version assumes. On the chef card that gives
  body text of about 6.5 pt in Thai and 6 pt in English.
- A Japanese chef card: there is none yet, so Japan's set shows the chef
  card's English side.
- The print-ready PDF and the phone images for buyers, made from the same
  design.
