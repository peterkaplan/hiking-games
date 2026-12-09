# Page scripts: printed manga pages

A page script is the shot script (`src/anime/episodes/`) with page breaks and
panel layout added. Every shot line is a panel; its lines are its lettering.
The pages are 1200 x 1697 (B5 proportions), black and white, and read left to
right: page 1 is a right-hand page, then each even page faces the odd page
after it, so **the reader turns the page after every odd page**. End a
right-hand page on the panel that makes them turn.

```
node scripts/manga-pages.cjs truck-test --mode=name    # the rough: boxes, mannequins, balloons, page turns
node scripts/manga-pages.cjs truck-test                # finished pages, manga finish
node scripts/manga-pages.cjs my-oneshot.txt --pages=5-8
node scripts/manga-reader.cjs                          # out/manga/site/: phone page by page, spreads on a wide screen
```

Named scripts live in `src/anime/manga/books.ts` (`truck-test`, and
`figure-sheet`, the model sheet of every body pose); a path to a text file works
too. Pages go to `out/manga/<id>/pages/pNN.jpg` (names to `name/`). Problems
are printed as `warn:` lines: a line that found no room, a word not understood.

## Markup

```
=== PAGE                                   a new page (the number is counted)
--- 40%                                    a new row, 40% of the live area high
--- 35% /                                  its column gutters lean like / (or \)
--- 30% bottom\                            the gutter under it slants like \ (or bottom/)
> road | WS mina(tired, call, phone) | rain | 60% bleed-t zoom=1.2
```

A row's height and a panel's width are shares; any left out split what is
left. Panel words go after the last `|` of the shot line:

| word | what it does |
|---|---|
| `55%` | width in its row (after `under`: height in its column) |
| `under` | stacks this panel under the one before, in the same column |
| `inset-br 33%` | a small panel set into the one before, in a corner (`tl tr bl br`), as a share of it |
| `bleed`, `bleed-t`, `bleed-lr` ... | runs off the page edge on every side, or the named sides |
| `borderless` | no frame; the set fades into the paper |
| `zoom=1.4` / `zoom=0.8` | closer / wider than the framing chooses |
| `focus=mina` / `focus=0.3,0.4` | centre on a figure, or a point of the world |
| `at=1.2` | the still's moment, in seconds into the shot (default: the end of its last line) |

The framing word (`ECU CU MS WS`) promises how much of each figure shows; the
view is cropped to the panel's shape with heads clear of the frame, room left
over the heads for the panel's balloons, and a bleeding top kept clear of the
trim. A panel is a still: a chain (`shock>cry`) shows its last stage.

Effects that only the page knows: `focus` or `speedlines` (focus lines),
`speed` (speed lines), `beta` or `flash` (beta flash), `gloomlines`,
`sparkle`. They take the place of the set, except sparkle.

## Bodies: poses, holds and views

A subject is `name(expression, gesture, prop, flags, moves)` in any order
after the name, as in the shot scripts. These are drawn in depth (a posed,
modelled body), so they read in a still. `node scripts/manga-pages.cjs
figure-sheet` prints every one of them for two of the cast.

| to show | write | notes |
|---|---|---|
| sat on a kerb, forearms on the knees | `rest` (or any gesture + `kerb`) | a kerbstone is drawn under the seat |
| sat on the floor, hugging the knees | `hug` (or any gesture + `floor`) | back upright, as against a wall (the wall is the set's) |
| sat on a seat | `seat` | a plain bench is drawn under it |
| driving, both hands on the wheel | `wheel` | sits; the wheel and a car seat are drawn |
| kneeling up | `kneeling` (the old `kneel` gesture also kneels) | |
| kneeling, sat back on the heels | `seiza` | |
| a deep bow from the waist | `deep-bow`, with `cap` for the cap in hand | seen side on |
| a run: lean, stride, arms pumping | move `run` | a still holds the drive: front knee high, back leg pushing off |
| a walk | move `walk` | a still holds the contact: heel ahead, toe behind |
| a hand pressed to a swollen cheek | expression `ache` + `cheek` | the swelling and its throb marks are drawn |
| eating a rice ball | `eat` + `onigiri` | |
| a cup in both hands | `cup` + `tea` | |
| one face held in another's hands | `cradle` on the holder, `a(…, cradle) + b(…)` | the holder steps to arm's length; their hands meet round the other's jaw |
| looking back over the shoulder | `look-back` | the body from behind, the face turned to us |
| eyes screwed shut, shading them | expression `squint` + `shade` | |
| head bowed, eyes closed | expression `bowed` | |
| pointing | `point` | the framing keeps the hand in |
| counting on the fingers | `count` | |
| a folded paper held up to be read | `hold` + `folded` | |
| hands in the pockets | `pockets` | |
| carrying a shopping bag | `bag` (with any gesture or none; `walk` to carry it walking) | |

Views: `front` (square on), `left`/`right` (turned a little, the default),
`three-quarter` (turned well round), `profile` (side on), move `away` (from
behind), `look-back` (the near shoulder cuts across the jaw), and a lens
`low` (looking up: feet large, head small) or `high` (looking down). A pose
that only reads side on (a bow, a run, the wheel) turns the figure toward
profile by itself; `front` keeps it as placed. The head is always the
drawn three-quarter face, so in `profile` and `look-back` the body turns
further than the face does.

Words are kept off hands and off what they hold, as off faces.

Every outfit with modelled clothes (`school`, `blouse`, `plain`) is drawn
modelled on a page. A posed figure in any other outfit is drawn in plain
everyday clothes until its costume is modelled (`src/anime/render/body3d/outfit.ts`).

## Lettering

```
GORO: Ma'am.                       speech balloon, tail to his mouth
GORO (thought): Another quota.     cloud with a trail of bubbles
GORO (shout): WAIT!                spiky burst
MINA (whisper): I'll hold.         dashed balloon
GORO (off-l): HEY!                 speech from outside the panel, tail to the left edge (off-r/t/b; off = where he was last seen)
NARR: Route 9.                     narration box, tucked into a corner
TAG: Goro, 42. Night driver.       name card by the person
SYSTEM: From: Goddess / Text       a phone thread (with From:), else a window; / breaks lines
SFX: HONK HONK!!                   a sound word in the art, may break the frame; (small) (big) (huge)
SND: buzz                          video only: not lettered
MINA (@tr): ... / (@0.04,0.13): ...    put it there (@tl @t @tr @l @c @r @bl @b @br, or a point of the panel box)
```

Dialogue is set in capitals. Placement is automatic: in reading order (left
to right, then down, first speaker first), off every face, near and above the
speaker, on open set before a body; a balloon may sit over a gutter. If a
line cannot be placed it is left out with a warning: shorten it, give the
panel more room, or place it by hand.

## A worked example: two pages of a one-shot

```
TITLE: Overtime
EPISODE: One-shot
CAST mina = Mina Oda, officelady
CAST goro = Goro, janitor

=== PAGE 1
--- 45%
> road | WS mina(tired, call, phone, left, @r) | | bleed
NARR: Route 9. Two in the morning.
MINA (whisper): Yes. I'll hold.
--- 25%
> cab | CU goro(tired, front) | | 40% borderless
GORO (thought): Another night.
> cab | MS goro(focus, reach, left) | focus
SFX: HONK!!
--- 30%
> truck | WS mina(neutral, call, phone, front, @c)
GORO (off-l): HEY! LADY!

=== PAGE 2
--- 100%
> truck | CU mina(cold, call, phone, left) | speed | bleed
MINA (shout): I'm ON HOLD.
```

Page 1 is a right-hand page: it opens wide (bleed), cuts in, and ends on the
shout from off panel, the hook for the turn. Page 2 is the left of the next
spread, so its splash is the first thing seen after the turn.

## Planning 32 pages

Write the name first (`--mode=name`): it shows each page's side, panel
numbers, and a red box on the last panel of every right-hand page.

- 32 pages = page 1 alone, 15 spreads, page 32 alone on the left.
- 5 to 7 panels a page on average; 1 to 3 for a page that must land.
- Splashes and half pages on the left page of a spread (even numbers), seen
  right after a turn: 2, 10, 18, 26 or so.
- A right-hand page (odd) ends on a question, a door, a reveal half seen.
- Two to three lines a panel; four is a crowd. A line over about 12 words
  will not fit a small panel: split it across panels.
- Vary rows: one slanted gutter (`/`, `bottom\`) a page at most, for action.
