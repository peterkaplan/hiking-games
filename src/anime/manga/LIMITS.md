# What we wanted to do but couldn't

A running list kept while making the manga. Each entry says what we wanted, why we couldn't, and what we did instead. It covers the writer, the page engine, the figures, the sets, and the checking. Anyone who works on the manga adds to it as they go. When something gets fixed, move it to **Fixed** and keep it there.

Entry format: `- **area**: wanted ... / couldn't because ... / instead ...`

## Open

### Figures
- **head turn**: wanted faces that turn with the head (profile, back, up/down). / Every view draws the same three-quarter face, so in profile the body turns and the face doesn't. / Being rebuilt now.
- **hands meeting**: wanted one person's hands holding another's face, seen from the side. / The `cradle` forearms cross in an X in side view. / Being fixed now.
- **solid blacks**: wanted the pencil skirt and kneeling shoes to read as shapes. / They print as black slabs in the manga finish. / Being fixed now.
- **bow, run, pockets, toothache**: wanted a smooth hip in the deep bow, a back fist that swings clear in the run, hands-in-pockets that reads, and a swollen cheek you can see. / Each falls short (sharp hip corner, fist on buttock, weak pockets, cheek hidden under the hand). / Being fixed now.
- **camera angles**: wanted true low and high angles. / The figures are posed models with a foreshortening scale, not drawn in perspective, so raised arms can sit slightly off under a `low` or `high` lens. / Used sparingly.
- **acting**: wanted the subtle acting a mangaka draws by hand (a mouth caught mid-word, the weight of a slump, fingers curling). / Figures are built from a fixed set of poses and faces, and a new nuance means adding a new named pose. / The writer boards around it with framing, silence and props.
- **costumes when posed**: wanted every costume in every pose. / Costumes that aren't modelled yet are drawn in plain clothes when posed. / Building the one-shot's costumes now.

### Page engine
- **room for words**: wanted a close-up to stay a close-up when it carries a balloon. / Making room for the words can pull a CU back to a medium shot. / Open.
- **phone reading**: wanted page swipe and tap checked on a real phone. / Only a headless browser is available here. / Checked at phone width in that browser only.
- **inserts**: wanted a close-up of a printed order showing her photo. / The order paper can carry text in a SYSTEM window, but there's no way to put a face on a prop. / The text of the order is shown, and the face appears in the next panel.

### Sets
- **truck at night**: wanted a truck that reads as a truck in black and white. / It printed murky (dark on dark). / Being rebuilt now.
- **steering wheel**: wanted the wheel visible in the first cab panel. / The rim is drawn behind the figure. / The `wheel` gesture with a seated driver now draws one; still to be checked in the cab set.

### Checking
- **real art direction**: wanted the art-director gate to compare our pages with real manga pages. / The reference frames in `out/refs/` are anime stills, not manga pages, and none of us can fetch published pages to compare against. / Judged by eye against the house rules.
- **real readers**: wanted real first-time readers. / The cold readers are simulated: they read the rendered pages but are not people. / Fresh simulated readers every round, given only the pages.
- **hand-drawn line**: wanted a hand-drawn line with pressure and wobble. / Everything is drawn by code. / A clean, even line, kept consistent.

### Writing and boarding
- **double-page spread** (Look Both Ways, pp. 26–27): wanted one panel across the gutter, her fist on his lapel crossing it. / The page format has no spread panel; it only notes "SPREAD WITH P.N". / Two full-bleed pages that meet at the gutter: his lit face on p. 26, her with the truck behind her on p. 27.
- **sound over a balloon** (p. 4): wanted the door chime's PIN-PON to half-bury her whispered wish, so the reader can't quite read it until p. 20. / Sound effects are lettered under balloons, never over them. / Her whisper is lettered as fragments ("...wan... ...somewh...") beside the chime; p. 20 gives the whole line.
- **truck in the crossing** (pp. 6–7, 23–27): wanted the truck drawn inside the crossing: parked dark down the side street, and low in the near lane between her back and the shop glass. / The crossing sets have no truck, and a vehicle can't be placed as a subject. / The `truck` set (headlights at the lens) stands in, with the figure in front of it.
- **small story objects** (pp. 12, 13, 21, 31): wanted One Beer's second can on the counter, the one-eared cat, the flat's floor going white with twenty years of orders, the 2019 calendar and the shoebox, the dentist's chair. / No can, cat, calendar or chair, and props are only ever held in a hand, one at a time. / The cans are heard (KON, ...KON), the cat is a "mew", p. 21 shows three wishes as windows on empty panels, the chair is the drill's KYUIIIN.
- **clocks** (pp. 4, 5, 23): wanted the wall clock and dash clock showing 02:14, 03:00, 23:59. / No clock that can be set to a time. / Times are narration captions.
- **aimed light and shadow** (pp. 24–27): wanted his long shadow across the shop window onto her, glare off the glass into his eyes, her shadow across his shut eyes, light pouring through both of them. / Light can't be aimed or cast: `beta` replaces the set with a flash and `dark` only darkens. / Carried by faces (squint, shade) and by `dark` and `beta` on the panel.
- **seated poses in the name**: wanted the name to show the wheel, kerb, floor, seiza, seat, deep bow and kneeling. / The name draws a standing mannequin at a seated figure's framing, so heads crop out of the top of the panel. / Checked those panels in the finished render, where they frame correctly (pp. 7–8).
- **hand inserts** (pp. 1, 6, 10, 16, 17, 19): wanted close inserts of hands with no face: gloves on the wheel, folding the order, the HAMADA patch, her name badge. / A zoom whose top edge crosses a face is pulled back to take in the whole head, so a zoomed CU shows the face again. / Written as an MS with `zoom=2.2` aimed at the hands, which clears the head.
- **phone texts beside a face** (pp. 3, 9, 14, 30, 31): wanted each of the goddess's texts held up in the close-up of whoever reads it, and p. 31's patient form in his hands. / A phone or window too tall for the room beside a face is dropped without a trace. / Each text is a panel of its own (a phone on `black`, the form on `white`) next to the face that reads it.
- **who speaks first in a two-shot** (pp. 10, 17, 22, 25): wanted two-shots where the right-hand figure speaks first (Kyoko always stands on the right). / Balloons go to the speaker's side, so her line can land right of or below his reply and read second. / Split into single shots so the order is never in doubt.
- **eight lines on one page** (p. 15): wanted the whole kerb scene after "I do." on one page with nine panels. / Long balloons beside two-shots ran out of room and the lettering left lines out. / Her "I do." glances moved to the foot of p. 14, and her count of regulars split into two balloons.
- **costume and sign flags** (pp. 9–32): wanted Hamada with his cap off (`nocap`), Kyoko in her coat (`coat`), his Hello Mart vest with a TRAINEE tag on p. 32 (`vest`) and the STAFF WANTED sign gone (`nosign`). / Not yet known to the parser, so they are ignored. / Boarded as written; they will draw once they exist.

## Fixed

- **one image per screen** (Dec 2026): the first manga was one vertical video frame per panel with a caption banner. A real page engine now does multi-panel pages, lettering, screentone and spreads.
- **stiff standing figures** (Dec 2026): a run was a standing pose. Sitting, kerb, bowing, kneeling, running, walking, driving, eating, cup, shading the eyes and look-back poses now exist.
