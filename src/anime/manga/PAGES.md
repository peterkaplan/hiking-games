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
too. Pages go to `out/manga/<id>/pages/pNN.jpg` (names to `name/`); a
double-page spread also goes whole to `sNN-MM.jpg`. Problems are printed as
`warn:` lines: a line set smaller or moved, a word not understood. A phone
thread or window that found no room anywhere is an `error:` naming the page
and panel, and the script exits 1.

## Markup

```
=== PAGE                                   a new page (the number is counted)
=== SPREAD                                 a double-page spread: one sheet two pages wide, on an even (left-hand) page
--- 40%                                    a new row, 40% of the live area high
--- 35% /                                  its column gutters lean like / (or \)
--- 30% bottom\                            the gutter under it slants like \ (or bottom/)
> road | WS mina(tired, call, phone) | rain | 60% bleed-t zoom=1.2
```

`CAST mina = Mina Oda, officelady` names the cast: a short name, the name to
show, and a look from `LOOK_TABLE` (a look's name may run on with hyphens:
`CAST ech = Young Elowen, elowen-child`).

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
| `insert` | a close-up of the hands and what they hold, with no face in it: the frame never pulls back to a head |
| `insert=chest`, `insert=kyoko:chest` | the same, on the breast of the jacket, where a name badge or a patch is; with `zoom=3 focus=0.45,0.35` closer on a point of it (a badge) |
| `windscreen` | seen from the driver's seat: the cab's roof, visor, mirror, pillars and dash are laid round the panel, everyone else is out beyond the glass, and `fg` posed `wheel` is the driver from behind, his glove on the rim |
| `flashback` | a memory: black gutters round it, the picture a tone darker toward its edges and a little soft; a page whose panels are all flashbacks goes black to the trim, its number printed white |
| `can@0.5,0.7`, `clock=02:14@0.8,0.2` ... | a thing set in the scene (see below) |
| `light=r beam glare shadow=goro` ... | aimed light (see below) |

The framing word (`ECU CU MS WS`) promises how much of each figure shows; the
view is cropped to the panel's shape with heads clear of the frame, room left
over the heads for the panel's balloons, and a bleeding top kept clear of the
trim. A panel is a still: a chain (`shock>cry`) shows its last stage.

Effects that only the page knows: `focus` or `speedlines` (focus lines),
`speed` (speed lines), `beta` or `flash` (beta flash), `gloomlines`,
`sparkle`. They take the place of the set, except sparkle.

**Fantasy sets and effects** (for "My Skill Is Only [Repair]?!",
`src/anime/render/fantasy.ts` and `src/anime/page/magic.ts`; the test book is
`node scripts/manga-pages.cjs fantasy-sets`). The sets, inked like the
one-shot's, in the same lens:

| set | what says where we are |
|---|---|
| `throne-room` | pillars with banners down both sides, the dark carpet up three steps to a pointed throne, a crowned hanging behind it; open floor at the sides for a court |
| `alley-rain` | a narrow timber alley at night in rain, wet cobbles, a lantern; the junk heap of barrels, a shield and broken blades against the right wall (about x 1.1, z 5) |
| `town-street` | timber-framed gables down both sides, a tavern sign, cobbles, the well just right of the middle, the palisade gate at the far end |
| `guild-hall` | the counter at the right under the ADVENTURERS' GUILD sign (`far` stands behind it), the QUEST BOARD papered over at the left, tables with tankards |
| `mansion-ruin` | the cursed manor from its gate: broken and boarded windows, a hole in the roof, the door off its hinge, cracks and ivy, a dead tree, railings fallen |
| `mansion` | the same manor restored, from the same spot: glazed windows with shutters, the roof whole, hedges and flowers, the fence upright, a clear sky; cut from one to the other with `repair` between |
| `forest-road` | big trunks, the canopy dark overhead, a dirt road with ruts, a covered wagon across it (`nowagon` leaves it out) |

Effects, written in the fx field, drawn over the set and under or over the
cast:

| fx | what it draws |
|---|---|
| `magic-circle` | a ring of runes with a six-pointed star lying on the floor round the lead's feet (the middle of the panel if nobody is in it), a dark tone under it, white blades of light rising from its rim: the summoning circle |
| `magic-circle-air` | the same circle standing upright behind the lead's face |
| `repair` | the [Repair] flash: the panel goes dark tone and white rays blaze out of the thing in the lead's hand (else the hand reaching furthest out, else the middle), with a ring of light, sparkles and rising motes over it in front of the figure |
| `slash` | a sword's white crescent across the panel, trails inside it, sparks at its tip |
| `red-sky` | above the horizon of an outdoor set, darkened to blood red (a dark tone on the page) with torn bands of cloud |

**Introductions float.** `borderless` on the `white` set is a figure on the
paper with no frame and no set, the CRAFT.md mark of a summary or an
introduction; its narration box is set beside the figure's face, on the
open side, not in a corner.

**A shoulder seen past** (`fg`) sits in the near corner of whatever the frame
holds: if the frame leaves it outside, too big (a fifth of the frame) or near
the middle of a wide frame, it is brought into the corner at a size the panel
holds. `@l` or `@r` on it picks the corner.

**A double-page spread** is `=== SPREAD` in place of `=== PAGE`, on an even
page; it counts as two pages. Its rows and panels are laid out across both
pages, and a panel that crosses the spine is one picture with the gutter
through it: the frame puts the gutter between two faces (one on each page,
coming in a little if they stand close), and no word crosses it. The reader
shows a spread whole on a wide screen or a phone held sideways, and pans it
half by half on a phone held upright before the page turns.

## Things in the scene: objects, vehicles, light

**An object insert** is one thing as the subject of a panel, big, lying on a
surface that says where we are, its words readable on a page 540 px wide:

    > crossing | CU | | 55% object=phone:ring on=zebra view=top time=night
    SYSTEM: From: Home / Daddy, are you coming home?

| word | what it does |
|---|---|
| `object=kind[:state...]` | `phone` (`ring` call screen, `thread` text thread (the default), `off` dark screen, `cracked` over any of them), `sheet` / `paper` / `order` (`:photo` clips a photo on), `photo`, `frame`, `onigiri`, `cup`, `can`, `keys`, `umbrella`, `cap`, `helmet` (an iron kettle helmet), `helmet-split` (the same helmet cut clean in two, the halves fallen apart), `sword-broken` / `sword` / `sword-legendary` (Gram, below), and chapter 2's `crystal`, `band`, `cord`, `longbow-broken` / `longbow`, `bow-grip` (below) |
| `on=surface` | `zebra` (the crossing's bars), `road`, `counter` (its front edge, the till and coin tray), `table` (boards), `floor` (tiles), `bed` (a sheet in folds), `junk` (wet cobbles, a heap of split crates, spear shafts, a shield and broken blades round the edges, rain over it all), `ground` (pale worn cobbles), `bar` (the guild's counter: broad old boards, a knot, its thick front edge at the foot; in a low view the timber back wall with a shelf of tankards and bottles), `hands` (no surface: a soft dim ground; the bow's grip lies across a palm); without it, from the set (`crossing` is the zebra, `konbini` the counter, an `alley` set the junk, a sword elsewhere the ground; chapter 2's things in a `guild` set the `bar`, the grip `hands`) |

**Gram, the sword** (`src/anime/render/sword.ts`), as an insert, lies along
the panel's diagonal, point to the top right, big enough to hold a full page.
`object=sword-broken` alone is framed close on what is left of it (the break,
the wing guard, the grip coming unwound; `sword-broken:whole` frames the whole
of it instead); `sword` and `sword-legendary` are
framed on the whole sword. With `repair` in the panel's effects, the insert is
framed on the whole sword whatever its state, the flash is centred on the
break, and light pours along the blade from it: over `sword-broken` the
missing two thirds stand in white light, outlined, so the pair reads as
before and after:

    > alley-rain | CU | | 50% object=sword-broken on=junk time=night
    > alley-rain | CU | repair | 50% object=sword-broken on=junk time=night

`node scripts/manga-pages.cjs sword-sheet` prints Gram's model sheet.

**Chapter 2's things** (`src/anime/render/crystal.ts`, `bow.ts`, `grip.ts`) are
inserts the same way. In a `guild` set they lie on its counter (`bar`) unless
`on=` says otherwise, and they are lit as by day unless the shot is `dark` or
says `time=`:

- `crystal:old`, `crystal:old:cracked` (or `crystal:cracked`), `crystal:clear`:
  the guild's reading ball standing on its stand on the counter, seen from the
  side over a low view of the boards, whatever `view=` says. Old: cloudy,
  chipped, a brass band clamped round it over an old crack, the crest on the
  stand's plaque worn to a smudge. Cracked: the same, a new crack forking out
  from under the band across the glass, light spitting from it. Clear: clear
  as water, no band, the crest sharp, sparkles off the rim. With `repair` the
  flash is centred on the crack, light runs across the glass from it, and the
  band springs off, flying up and to the right.
- `band`: the brass band lying on the counter where it fell, on its side.
- `cord`: the cord cut off the bow, lying in loose loops, its ends frayed.
- `longbow-broken`: Elowen's bow along the diagonal, snapped at the grip and
  bound with wound cord, its upper half bent off true; with `repair` the flash
  is on the break, the whole bow stands over it in light and its string is
  drawn in. `longbow`: the bow mended, strung, the leather grip.
- `bow-grip:worn` / `:carved` / `:fresh`: the grip close, across the panel,
  the leather either side and the limbs running out of the frame. Worn: old
  wood, a pale patch rubbed by a thumb, the words worn to ghosts in it, the
  cord over the break past the wood on one side; a grown woman's thumb lies on
  the patch (`:nothumb` takes it off). Carved: the words cut sharp; `:thumb`
  rests her thumb just after the last line and clear of the line above, never
  over a word. Fresh (the flashback): new darker wood, the words just cut and
  pale, a child's thumb over them, and a woman's hand letting go above.
  `on=hands` (the default for the grip) lays it across a palm, the fingers
  closed round it over its top edge and the thumb as above (a carved grip in
  the hands has the thumb beside the words); `on=bar` or `on=table` lays it
  down with its shadow. The words are the panel's `SYSTEM:` rows, cut into the
  wood (no window), at least 20 page px; without them, her mother's three
  lines. A warning names a grip whose words do not fit.

```
> guild-hall | CU | | 34% object=crystal:old
> guild-hall | CU | repair | 60% object=crystal:old:cracked
> guild-hall | CU | | 100% object=bow-grip:carved:thumb on=hands
SYSTEM: To whoever mends this bow: / She'll never say thank you. So: thank you. / Look after her. I can't. — Her mother
```

The repair on video animates only on the sword; a ball or bow insert on video
is the page's drawing without the flash. `node scripts/manga-pages.cjs
ch02-props` prints all of chapter 2's art.
| `view=top` / `view=low` | straight down on it (the default), or low and three-quarter: the surface runs to a horizon, with the street, the sky or a wall above it |
| `time=night` / `day` / `dawn` | night sinks the surface and a lit phone throws a pool of glow; dawn slants light and a long shadow; without it, from the set (`-dawn`) or night |

The panel's `SYSTEM:` rows (split by ` / `) are written on the object, not in
a window: `From:` names the caller or the thread, the rest are the messages;
on a sheet the first row is its title band and the rest its lines; on a photo
a caption; on anything else a label (the keys' tag, the can's label, the
cap's badge). Words never go below 20 page px (9 px at 540); a thing in a
small panel is drawn larger than the panel and runs off it, its top kept in,
so the words stay readable and only the end of a long message is lost. Other
letters (SFX, narration) keep clear of the object. With `inset-br 34%` an
object insert sits as a small inset over the panel before it.

Words painted into the art of any other panel (signs, name tags, labels) that
come out under 9 px on a 540 px page are listed as a warning when the page
renders, naming the page, panel and size. The page number sits in a margin
clear of every picture and letter (outer foot, else outer head, else beside
the spine, else in the outer side margin at the foot of the live area); a page
with no clear margin prints none.

**Objects** are panel words, `kind@x,y`: the foot of the thing (the middle of
a wall thing) at a fraction of the panel, or `kind@name` beside a figure where
that thing goes (a chair under them, a cat at their feet, a shoebox behind
them). `=value` sets what it shows, `*1.5` scales it, `:front` / `:back`
puts it in front of or behind the figures. They are drawn in the page's own
line and tone.

| kind | value | notes |
|---|---|---|
| `can` | | a beer can; in front by default, so it stands on a counter |
| `cat` | `=r` faces right | one ear and a torn stub |
| `calendar` | `=2019` the year | a wall calendar with crossed-off days |
| `shoebox` | `=open` lid off, papers in it | |
| `papers` | `=120` how many | folded sheets scattered over the floor; `papers=160@goro` all round him |
| `chair` | `=r` faces right | a dentist's chair, its lamp over it |
| `clock` | `=02:14` | a wall clock with its hands set |
| `dashclock` (`dash`, `digital`) | `=03:00` | a seven-segment clock, as on a dashboard |
| `signal` | `=green` (default) or `=red` | a pedestrian signal on its pole, placed by the middle of its box: the one who waits above, the walker below; the lit one white on black with rays |
| `phone` | `=ring` buzzing | a phone lying face up on the road where it fell, its screen lit, a shadow under it; placed by its middle |
| `onigiri` | `=SALMON` the filling | a rice ball in its wrapper on a counter, its filling's name on a card big enough to read (`*1.5` in a two-shot); in front by default |
| `bottle` | `=GREEN_TEA` the label (`_` is a space) | a plastic bottle of tea, its label's words big; in front by default |
| `crystal` | `=old`, `=old-cracked` (or `=cracked`), `=clear` | the guild's ball on its stand, standing on the counter; `crystal=old@kaito` stands it under a hand held out ahead of him (`reach`), so the palm lies on top of the ball, else on the counter beside him on the side he faces. Behind the figure by default, so the palm is over it; `:front` brings it forward |
| `longbow-broken` | `=r` points it the other way | Elowen's broken bow lying along the counter; `longbow-broken@elowen` lies on the side she faces, its bound middle clear of her; behind by default |

**A vehicle** is a subject of the shot, written like a figure:
`> crossing | WS goro(tired, right, @c) + truck(dark, far, @l)`. Words:
`lights` or `dark`; `near` (just behind the figures), `mid` (the middle of the
road) or `far` (fifty metres down the street); `low` (in a close framing its
grille and headlights go low in the frame, behind whoever stands before it);
where: a mark `@l @c @r` as a figure's, `@0.8` a fraction across the panel, or
`@mina` square behind her. The truck is a box truck seen head on, drawn in the
set's own lens. Lit headlights are a light: they glare, and pour at the figures.

Who drives it: `driver=hamada` seats that one of the cast behind the
windscreen, cap, shoulders and gloves on the top of the wheel, behind glass
with a glare across it, the wheel on the right as in Japan (so on our left as
we face the truck). Face words in the truck's brackets go to him (`shock`,
`dead` for white eyes, `chin-down`, `left`, `nocap`). He is drawn a third
larger than life so his face reads; to see it, frame the windscreen:
`truck(lights, mid, driver=hamada, dead) | | zoom=3.2 focus=0.45,0.42`.
`door` opens the driver's door (on our left), with the dark doorway and the
step; with `@hamada` the truck stands so the open door is behind him: a man
just climbed down. On the `truck` set a truck written in the shot is the
set's own, and its driver sits in it. Words are kept off a driver's face as
off any face.

**The cab from inside.** `cab-in` (and `cab-in-dawn`) is the cab seen from the
dash on the passenger side, looking at the driver: the seat and headrest
behind him, the side window with the street going by (night: lamps
streaking; dawn: pale sky), the roof liner, and in front of him the wheel's
rim, his gloves on it at ten to two, the dash with a phone cradle and the
order printer with paper curling out of it. `MS hamada(tired, wheel, left)`
or `CU` both read; `eat` + `onigiri` takes one hand off the wheel. Over the
driver's shoulder is `cab` (or any set with `windscreen`) with `hamada(fg,
wheel)`. On video `cab-in` is a plain backdrop.

**Someone in the shop.** On `konbini-out` a figure that is `far` is inside
Hello Mart: a metre behind the glass, seen through its mullions and glints
over the rack and the cabinet by the door, in the middle of the nearest pane
so no mullion or the STAFF WANTED sign falls over the face (the sign is always
drawn there, `nosign` or not).

**Aimed light**, as panel words:

| word | what it does |
|---|---|
| `light=l` (`r t b`), `light=far`, `light=0.6,0.3` | where it comes from: off a side, from far behind the scene toward the lens, or a point of the panel. Lit headlights are the light when there is no `light=` |
| `beam` | the light's cone: the rest of the panel sinks a tone, the cone lifts toward paper, with rays |
| `glare` (`glare=0.9,0.4`) | a white burst where the light is: on each lit headlight, at the edge a light comes in by, or at a point |
| `shadow=goro` (`shadow` alone: everyone) | a long shadow thrown across the floor, away from the light |
| `shade=goro` | a shadow falling across them: over the eyes in a close-up, head and shoulders further out |
| `through=goro` (`through`: everyone) | the light pours through them: washed toward paper, outlined, the rays going on through |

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
| a hand pressed to a swollen cheek | expression `ache` + `cheek` | the hand cups the jaw; the swelling and its throb marks show above it |
| eating a rice ball | `eat` + `onigiri` | |
| a cup in both hands | `cup` + `tea` | |
| one face held in another's hands | `cradle` on the holder, `a(…, cradle) + b(…)` | the holder steps to arm's length; their hands meet round the other's jaw. With both in `profile` the near hand lies along the near cheek and the far one is behind the face |
| looking back over the shoulder | `look-back` | the body from behind, the face turned to us |
| eyes screwed shut, shading them | expression `squint` + `shade` | |
| head bowed, eyes closed | expression `bowed` | |
| pointing | `point` | the framing keeps the hand in |
| counting on the fingers | `count` | |
| a folded paper held up to be read | `hold` + `folded` | |
| the rebirth order held up, or held out | `hold` + `order`, `offer` + `order` | one sheet the size of a page, a black band at its head, a photo at the top right, rows of print: the same sheet as `torn` and as `SYSTEM (sheet):` |
| a sheet torn in two | `cup` + `torn` | the order torn: a half in each fist, the rip between them, the halves falling away |
| hands in the pockets | `pockets` | |
| carrying a shopping bag | `bag` (with any gesture or none; `walk` to carry it walking) | |
| a furled umbrella hanging from the hand | `umbrella` | in the other hand when the leading one holds something (`phone`) |
| the cap off, held | `nocap` + `cap` | the driver's work cap by its peak |

Where a figure stands: a wide shot stands it on its mark (`@l @c @r`), and
`@0.62` stands it at that fraction across the panel, in any framing: once the
panel is framed on everyone its face is put on that line, with what it holds
(on video, a mark that far across the room). `sarah(happy, far, @0.5)` puts her
between two others, behind the counter. A child's build (`elowen-child`) is
stood on the floor the others stand on.

Views: `front` (square on), `left`/`right` (turned a little, the default),
`three-quarter` (turned well round), `profile` (side on), move `away` (from
behind), `look-back` (the near shoulder cuts across the jaw), and a lens
`low` (looking up: feet large, head small) or `high` (looking down). A pose
that only reads side on (a bow, a run, the wheel) turns the figure toward
profile by itself; `front` keeps it as placed.

The head turns with the view: on a page it is built in the round
(`src/anime/render/turnhead.ts`) and drawn from wherever the lens is, from
square on through three-quarter to a true profile (nose, lips, chin and jaw
in line, one eye seen from the side, the ear where it belongs) and round to
the back of the head, which is hair alone. Every expression is drawn in
every view. The head follows the body unless told otherwise: `front` and
`profile` set it square on or side on whatever the body does; in
`look-back` the body is seen from behind and the face is turned back to the
lens; `chin-up` and `chin-down` tip the head alone. Two figures in `profile`
facing each other in one shot stand a little apart, so their faces do not
meet; with `near`/`far` or `fg` one is seen past the other.

Words are kept off hands and off what they hold, as off faces.

Every outfit with modelled clothes (`school`, `blouse`, `plain`, `suit`,
`work`, `mart`, `cardigan`, `robe`) is drawn modelled on a page. A posed
figure in any other outfit is drawn in plain everyday clothes until its
costume is modelled (`src/anime/render/body3d/outfit.ts`).

## The one-shot's cast

Looks for "Look Both Ways" (`src/anime/render/looks.ts`, `CAST`). Each reads
apart from the others in black and white by its outline: cap, ponytail,
flat cap, side parting and umbrella, long hair in light.

| look | who | drawn as |
|---|---|---|
| `driver` | Hamada Tetsuo, 42, night truck driver | short black hair under a grey-blue work cap, stubble, tired eyes; navy zip work jacket with a white HAMADA patch, lighter work trousers, white cotton gloves |
| `clerk` | Tanabe Kyoko, 34, night clerk | black hair combed back into a tail tied at the back of the crown (square on it shows beside her neck), a short fringe swept off the forehead to one temple; white shirt under the green Hello Mart vest with its orange stripe, a TANABE badge and the shop's name |
| `oldman` | "One Beer" | silver hair thinning under a flat cap, an old man's face; buttoned cardigan over a shirt, grey trousers |
| `salaryman` | a salaryman | chestnut hair with a side parting; grey suit, white shirt, red tie; give him `phone` and `umbrella` |
| `goddess` | the goddess | long pale hair parted in the middle, a white robe to the floor with a gold sash, and a radiance behind her: the paper left white round her and fine rays |

Flags that change dress, on any of them:

| flag | does |
|---|---|
| `coat` | a knee-length outdoor coat over the costume (not over the goddess's robe) |
| `nocap` | the driver bareheaded; add `cap` to have it in his hand |
| `vest` | the Hello Mart vest over the costume, with a TRAINEE badge (the driver's first shift) |

The young Kyoko of the flashbacks is `officelady`.

## The fantasy cast and its parts

Looks for "My Skill Is Only [Repair]?!" (`harem/plan.md`), told apart by
outline: `node scripts/manga-pages.cjs fantasy-sheet` prints them all front,
three-quarter and profile, then the held things and the creatures.

| look | who | drawn as |
|---|---|---|
| `kaito` | Kaito Mizuno, 28, before | messy black hair, tired eyes, grey office suit and tie |
| `adventurer` | Kaito in the other world | the same head; brown tunic and trousers, a travelling cloak to the calf, a belt with a hammer at the hip, knee boots |
| `takeru` | Takeru, the Hero | spiky blond hair; steel plate (pauldrons, trousers) and a long red cape |
| `king` | King Albrecht III | grey hair and beard, a crown; red robe to the floor, a dark mantle behind |
| `elowen` | the elf archer | long straight pale hair, pointed ears; green tunic and skirt, short green cape, quiver, knee boots; give her `longbow` |
| `mimi` | the beastkin | short dark hair, cat ears, a tail; orange tunic and skirt, knee boots; give her `daggers` |
| `lenore` | the princess knight | blonde ponytail; steel plate and a blue cape; give her `sword` |
| `lilith` | the Demon Lord | small; long black hair, curled horns, a black robe and a cape too big for her, red inside |
| `sarah` | the guild receptionist | chestnut bob, glasses; white blouse, pencil skirt, lanyard |
| `slime` | Pururu | no body: a blue blob with two dot eyes, a smile when `happy` |
| `goblin` | a goblin | small, green-skinned, pointed ears, ragged brown clothes; give it `club` |
| `demon` | one of the demon horde | near black all over, horns, a wide black cape: several in a panel make a dark rank (the face stays paper in print) |
| `bigman` | the big adventurer drinking in the guild hall | taller than Kaito and half again as broad, heavy face, short brown hair and a full beard down the jaw; plain brown shirt, trousers, boots; give him `tankard` |
| `elowen-child` | Elowen at eight or nine (the flashback) | Elowen's long straight pale hair and pointed ears on a child's body: short, narrow, the head big on it; a plain cream tunic to the shin, boots |
| `elowen-mother` | Elowen's mother | a grown elf: pale hair pulled back off the face, centre-parted, in a long braid down the back (never loose, as Elowen's is), pointed ears; a long grey-blue dress and a travelling cloak |

Parts any look can take, as `extras` in `LOOK_TABLE`: `elf-ears`, `cat-ears`,
`tail`, `horns`, `crown` (`crown-cracked`), `beard`, `fullbeard` (a full beard
down the jaw and chin, a moustache), `plate` (pauldrons, and
trousers under a `plain` outfit), `trousers`, `boots`, `cape` (long, in the
look's trim colour), `cloak` (brown, to the calf), `capelet` (short),
`bigcape` (black, to the floor and wide), `quiver`, `hammer` (a belt with a
hammer), `small` (drawn at four fifths), `slime` (the blob in place of a body).

Held things (`PROPS`): `sword-broken`, `sword`, `sword-legendary` (Gram, the
same drawing as its insert: snapped and rusted, clean steel, or with its runes
lit in a halo of rays; `repair` centres on the break), `longbow` (not `bow`, which is a bow from the waist), `daggers`,
`crystal`, `crystal-cracked`, `pouch`, `coins` (three on the palm), `crown`,
`crown-cracked`, `bucket`, `club`. Use `hold` to bring the hand up with it.
Chapter 2's: `crystal-old`, `crystal-old-cracked`, `crystal-clear` (the guild's
ball on its stand, the same drawing as its insert, its plinth on the palm; with
`cup` held up in both hands by the plinth), `longbow-broken` (the broken bow
held upright by the lower limb, so the cord and the bend stand clear above the
fist), `tankard` (a big wooden tankard, iron hoops, foam; `toast` raises it).
`slung` carries a bow on the back instead of in the hand: `elowen(idle,
longbow-broken, slung)`, one limb up past the shoulder, the other out past the
hip (`longbow` slung is the bow whole and strung). Not `back`, which is a move.

## Lettering

```
GORO: Ma'am.                       speech balloon, tail to his mouth
GORO (thought): Another quota.     cloud with a trail of bubbles
GORO (free): Another quota.        thought in bold free lettering: no balloon, heavy rounded capitals in a white edge, on the art beside his face
GORO (shout): WAIT!                spiky burst
MINA (whisper): I'll hold.         dashed balloon
GORO (off-l): HEY!                 speech from outside the panel, tail to the left edge (off-r/t/b; off = where he was last seen)
NARR: Route 9.                     narration box, tucked into a corner
TAG: Goro, 42. Night driver.       name card by the person
SYSTEM: From: Goddess / Text       a phone thread (with From:), else a window; / breaks lines; (big) or (huge) sets it larger
SYSTEM (ground): From: Home / ...  the phone thread lying on the ground: turned a little, a shadow under it, buzzing; pin it (@0.4,0.5)
SYSTEM (sheet): Title / Name / Label: value / ...
SYSTEM (status): Status / Name: Kaito Mizuno / Skill: [Repair] Rank F
                                   a game's status window: the first row in white on a black title bar, the rest set left under it, a hard shadow and corner brackets;
                                   a row written exactly (light) is a row of white light: a bar with a glow of tone and fine rays, no letters
                                   a printed page over the whole panel (see below)
SFX: HONK HONK!!                   a sound word in the art, may break the frame; (small) (big) (huge)
SND: buzz                          video only: not lettered
MINA (@tr): ... / (@0.04,0.13): ...    put it there (@tl @t @tr @l @c @r @bl @b @br, or a point of the panel box)
```

Dialogue is set in capitals. Placement is automatic: in reading order (left
to right, then down, first speaker first), off every face, near and above the
speaker, on open set before a body; a balloon may sit over a gutter. If a
line cannot be placed it is left out with a warning: shorten it, give the
panel more room, or place it by hand.

Reading order wins over sides: in a two-shot where the figure on the right
speaks first, the balloons take places across the top in the order they are
said and their tails cross. `(stay)` on a line keeps it by its speaker;
`(cross)` puts it in that order even when the speakers do not cross.

`SFX (big, over): PIN-PON` letters the sound over the balloon before it in the
panel, across about half of its words, so it can't quite be read.

**A printed page** (`SYSTEM (sheet):`) covers its panel: the page held up
in the dark with two gloved thumbs at its foot, a black band across its head
with the first row in white, and the other rows down the page, a row written
`Label: value` as a small grey label over its value. Where the panel's face
is, a framed hole is cut through the page, so the face under it is the photo
on it: frame that face where the photo should be (top right, a head about a
third of the page wide), e.g. `MS kyoko(neutral, right, three-quarter) | |
62% zoom=0.62 focus=0.15,0.74`. The type is set as large as the page holds.

A phone thread or window (`SYSTEM:`) is never left out. It is held up where
the phone or paper is, over the hand holding it but never over a face (so a
text can sit in the close-up of whoever reads it); failing that it is set
smaller; then moved anywhere open in the panel; then put on a sub-panel of its
own, framed in a corner. If none of that fits, the page fails with an
`error:` naming the page and panel.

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
numbers, and a red box on the last panel of every right-hand page. Its
mannequins take the real pose (seated, on a kerb or the floor, kneeling,
bowing, at the wheel, with the seat, kerb or wheel roughed in), so a head is
framed where the finished page frames it; inserts, objects, trucks and light
are roughed in and noted over each panel. A spread is drawn as one sheet with
the gutter marked.

- 32 pages = page 1 alone, 15 spreads, page 32 alone on the left.
- 5 to 7 panels a page on average; 1 to 3 for a page that must land.
- Splashes and half pages on the left page of a spread (even numbers), seen
  right after a turn: 2, 10, 18, 26 or so.
- A right-hand page (odd) ends on a question, a door, a reveal half seen.
- Two to three lines a panel; four is a crowd. A line over about 12 words
  will not fit a small panel: split it across panels.
- Vary rows: one slanted gutter (`/`, `bottom\`) a page at most, for action.
