# What we wanted to do but couldn't

A running list kept while making the manga. Each entry says what we wanted, why we couldn't, and what we did instead. It covers the writer, the page engine, the figures, the sets, and the checking. Anyone who works on the manga adds to it as they go. When something gets fixed, move it to **Fixed** and keep it there.

Entry format: `- **area**: wanted ... / couldn't because ... / instead ...`

## Open

### Figures
- **bow, run**: wanted a smooth hip in the deep bow and a back arm that swings clear in the run. / The shirt's hem stands off the seat in the bow, leaving a step at the back of the hips; in the run the back arm now swings behind the trunk, where the far arm is hidden. / The bow reads side on; board the run from the side the pumping arm is on.
- **camera angles**: wanted true low and high angles. / The figures are posed models with a foreshortening scale, not drawn in perspective, so raised arms can sit slightly off under a `low` or `high` lens. / Used sparingly.
- **acting**: wanted the subtle acting a mangaka draws by hand (a mouth caught mid-word, the weight of a slump, fingers curling). / Figures are built from a fixed set of poses and faces, and a new nuance means adding a new named pose. / The writer boards around it with framing, silence and props.
- **name badge** (p. 16): wanted her TANABE badge to read in the insert of her chest. / The badge is on the near side of the vest, and with `cheek` her near forearm still crosses it on its way to the jaw. / It prints clear in a medium shot or a close-up (figure sheet p. 14); for the insert, board her without `cheek` or with the hand already down.
- **words on clothes**: wanted HAMADA, TANABE, TRAINEE and the shop's name printed into the cloth, following its folds. / The modelled clothes carry colour only; words are printed on flat cards at the patch, squeezed as the body turns and left out once it is turned more than about 55 degrees. / They read from the front and three-quarter, and vanish side on.
- **the neck side on**: wanted a throat line from under the jaw to the collar in a profile close-up. / The head's upper neck is a flat column under the jaw, joined to the modelled neck below, with its edges inked but no throat. / It reads as a neck at CU; at ECU it is plain.
- **a tail seen from the front**: wanted Kyoko's low tail to show from the front. / The tail hangs straight down behind the neck, so square on she reads as short-haired; the tie shows from three-quarter round. / Use three-quarter or profile when the tail matters.
- **cradle from the front**: wanted the hands round a face to read from any side. / From the front the two hands frame the face as two palms, which reads as holding only half the time. / Side on (both in `profile`) it reads clearly; board it that way.
- **one coat for everyone**: wanted each character's own outdoor coat. / `coat` is one knee-length coat, one cut and one colour, with a seam at the waist, and is not put over the goddess's robe. / They are told apart by their heads.
- **held things over the body**: wanted the umbrella in the far hand to hang behind the near leg. / Props are drawn over the figures, so a thing in the far hand is drawn in front of the body. / The umbrella goes in the leading hand unless that one holds something.
- **radiance**: wanted the goddess's light to light the room. / Her glow is paper left white round her and rays behind her head; it lights nothing else. / Her room is white already.
- **grown faces**: wanted Kyoko at 34 and Hamada at 42 to read their ages. / The house face is a big-eyed manga face; grown faces get narrower eyes, smaller irises, longer jaws, stubble and lines, but square on they still read young. / Profile and three-quarter read older than square on.

### Page engine
- **room for words**: wanted a close-up to stay a close-up when it carries a balloon. / Making room for the words can pull a CU back to a medium shot. / Open.
- **phone reading**: wanted page swipe and tap checked on a real phone, and the spread's pan (swipe across it, then the turn). / Only a headless browser is available here. / Checked at phone width in that browser only.
- **light on real surfaces**: wanted his shadow to run along the road and climb the shop glass onto her, and glare to bounce off the window. / The page has no surfaces in depth: a cast shadow is the figure's own shape skewed along the panel's floor, `shade` is a band of tone across a figure, and glare is a burst at a point. / The shadow on the glass is `shade` on her and a backlit silhouette of him (p. 24); the bounce is `light=r glare` beside his squint.
- **see-through light**: wanted light passing through two people as through glass, still reading as solid people. / `through` lets a little of the set show through and washes them toward paper, which reads as lit but also a little faded. / Used once, on the spread, with the rays going on through them.
- **trucks from any side**: wanted the truck turning a corner, seen from the side or behind, and rolling. / The truck is drawn head on only (its side runs back in perspective), standing still, one kind of vehicle. / Every truck in the book faces the lens or the figure it is coming for.
- **objects in a close-up**: wanted the dentist's chair under her in a close-up of her face. / An object placed `@name` goes where it stands beside a full figure (a chair at the hips, a cat at the feet), so a close framing shows only what reaches up into it (the chair's lamp). / Close framings place things at a point of the panel (`cat@0.22,1`) instead.
- **spread render time**: wanted a spread as quick to draw as a page. / It is a sheet twice the size, with its figures drawn twice more for light and shade. / About 40 s against 5 s for a page; draw the name first.
- **inserts**: wanted a close-up of a printed order showing her photo. / The order paper can carry text in a SYSTEM window, but there's no way to put a face on a prop. / The text of the order is shown, and the face appears in the next panel.

### Sets
- **truck at night**: wanted a truck that reads as a truck in black and white. / It printed murky (dark on dark). / Being rebuilt now.
- **the dash clock** (p. 24): wanted the empty cab at midnight. / The `cab` set's dash clock always reads 02:14. / Left; a `dashclock=00:00` could be set over it by hand.
- **steering wheel**: wanted the wheel visible in the first cab panel. / The rim is drawn behind the figure. / The `wheel` gesture with a seated driver now draws one; still to be checked in the cab set.

### Checking
- **real art direction**: wanted the art-director gate to compare our pages with real manga pages. / The reference frames in `out/refs/` are anime stills, not manga pages, and none of us can fetch published pages to compare against. / Judged by eye against the house rules.
- **real readers**: wanted real first-time readers. / The cold readers are simulated: they read the rendered pages but are not people. / Fresh simulated readers every round, given only the pages.
- **hand-drawn line**: wanted a hand-drawn line with pressure and wobble. / Everything is drawn by code. / A clean, even line, kept consistent.

### Writing and boarding
- **eight lines on one page** (p. 15): wanted the whole kerb scene after "I do." on one page with nine panels. / Long balloons beside two-shots ran out of room and the lettering left lines out. / Her "I do." glances moved to the foot of p. 14, and her count of regulars split into two balloons.
- **costume and sign flags** (pp. 9–32): wanted Hamada with his cap off (`nocap`), Kyoko in her coat (`coat`), his Hello Mart vest with a TRAINEE tag on p. 32 (`vest`) and the STAFF WANTED sign gone (`nosign`). / Not yet known to the parser, so they are ignored. / Boarded as written; they will draw once they exist.

## Fixed

- **one image per screen** (Dec 2026): the first manga was one vertical video frame per panel with a caption banner. A real page engine now does multi-panel pages, lettering, screentone and spreads.
- **stiff standing figures** (Dec 2026): a run was a standing pose. Sitting, kerb, bowing, kneeling, running, walking, driving, eating, cup, shading the eyes and look-back poses now exist.

- **double-page spread** (Dec 2026, pp. 26–27): `=== SPREAD` lays one sheet across both pages. A panel across the spine is one picture with the gutter through it, the frame puts the gutter between two faces, and no word crosses it. The reader shows it whole on a wide screen and pans it half by half on a phone held upright. Was: two full-bleed pages meeting at the gutter.
- **sound over a balloon** (Dec 2026, p. 4): `SFX (big, over): PIN-PON` letters the chime across about half of the whispered words. Was: the whisper beside the chime. (The whisper is still the fragments "...wan... ...somewh..."; the whole line could now go under the chime, which is the writer's call.)
- **truck in the crossing** (Dec 2026, pp. 6–7, 13, 23–27): a truck is a subject of the shot, `truck(dark, far, @l)` or `truck(lights, far, low, @kyoko)`, drawn in the set's lens with a grille and two headlights, lit or dark. Was: the `truck` set standing in.
- **small story objects** (Dec 2026, pp. 12, 13, 21, 31): `can`, `cat`, `calendar=2019`, `shoebox=open`, `papers=160` and the dentist's `chair` are set in a panel at a point or beside a figure, in the page's own line. Was: the cans and the cat only heard, p. 21's wishes on empty panels, the chair only a drill's sound.
- **clocks** (Dec 2026, pp. 4, 5, 23): `clock=02:14` (a wall clock) and `dashclock=03:00`. Was: narration captions alone (they stay, as the words).
- **aimed light and shadow** (Dec 2026, pp. 23–27): `light=`, `beam`, `glare`, `shadow=`, `shade=` and `through=` on a panel; lit headlights are a light of their own. Was: squint and shade faces, `dark` and `beta`. See "light on real surfaces" and "see-through light" above for what it still can't do.
- **seated poses in the name** (Dec 2026): the name's mannequin takes the real pose (wheel, kerb, floor, seiza, seat, deep bow, kneeling) with its seat roughed in, so heads frame as in the finished page. Was: a standing mannequin at a seated figure's framing.
- **hand inserts** (Dec 2026, pp. 1, 6, 10, 16, 17, 19, 21, 31): `insert` frames the hands and what they hold, `insert=chest` the patch or badge, and the frame is pushed off a face instead of pulling back to it. Was: an MS with `zoom=2.2` aimed at the hands.
- **phone texts beside a face** (Dec 2026, pp. 21, 31): a SYSTEM window is held up over the hand and the paper or phone it is in, never over a face; failing that it is set smaller, moved, or framed on a sub-panel of its own; if nothing fits the page fails with an `error:` naming the page and panel. Nothing is dropped silently any more. pp. 3, 9, 14 and 30 keep the goddess's texts as panels of their own on `black`, which is how the book is boarded, not a workaround.
- **who speaks first in a two-shot** (Dec 2026, p. 25): reading order wins; when the right-hand figure speaks first the balloons take places across the top in the order said, tails crossing; `(stay)` and `(cross)` override a line. Was: the scene split into single shots.
- **head turn** (Dec 2026): the head is built in the round on a page and drawn from wherever the lens is: square on, three-quarter, true profile (nose, lips, chin and jaw in line, one eye side on, the ear in place), the back of the head as hair alone, chin up and down, and the face turned back in `look-back`; every expression in every view, caps and hair turning with it. Was: one three-quarter face in every view.
- **hands meeting** (Dec 2026): `cradle` side on lays the near hand along the near cheek and puts the far one behind the face, so the forearms run side by side; from the front the forearms open like a V. Two faces in `profile` facing each other stand apart. Was: forearms crossed in an X.
- **solid blacks** (Dec 2026): the pencil skirt, the work trousers and every shoe print as tones. Was: black slabs.
- **pockets, toothache** (Dec 2026): `pockets` bows the elbows out and back with the wrists in at the top of the thighs; `ache` + `cheek` cups the jaw with the swelling and its throb marks above the fingers. Was: arms hanging straight; the swelling under the hand.
- **a chair that isn't a cab** (Dec 2026, p. 31): `seat` without `wheel` sits on a bench and draws no wheel. Was: a steering wheel in front of every seated figure.
- **costumes when posed** (Dec 2026): `driver`, `clerk`, `oldman`, `salaryman` and `goddess` are modelled in every pose, with `coat`, `nocap` (`cap` in hand), `vest` (TRAINEE) and `umbrella`. Was: plain clothes when posed.
