/**
 * Look Both Ways (short): eleven pages, told by Hamada in the first person.
 *
 *   node scripts/manga-pages.cjs look-both-ways-short --mode=final
 *
 * Built to src/anime/manga/CRAFT.md: the hook first (p. 1), the backstory once
 * the reader wants it (pp. 2-5, drawn as memories: black gutters, a darker,
 * softer tone; the two introductions float on the paper with no border), then
 * back to the crossing at dawn with a caption and the hook's own moment again
 * (p. 6). One narrator in boxes, speech in ovals, his one thought in bold free
 * lettering (p. 7). Everyone who matters is named once beside their face:
 * Hamada and the Goddess (Head Office) in their portraits (p. 2), Kyoko on her
 * badge (p. 4) and on the order with her photo (p. 5).
 *
 * Page 1 is a right-hand page and the reader turns after every odd page: 1 ends
 * on "This one, I couldn't.", 3 on "So for twenty years, I never looked.", 5 on
 * "I'd never looked at the face.", 7 on his thought, 9 on her face past his
 * shoulder with the rule from p. 3.
 *
 * What the reader must know at each turn (CRAFT.md, the reader ledger pass).
 * Only genre tropes are assumed: a truck sends people to other worlds, a goddess
 * greets them, they are reborn as heroes, a boss can fire you, the manga's
 * kinds of text, white eyes and sweat, a memory's black gutters.
 *
 * Before p. 6 (the crossing at dawn):
 *   - Hamada drives the isekai truck; the orders come from Head Office, which is
 *     a Goddess (2.1, 2.2).
 *   - The man who climbs down from the truck is Hamada: cap, stubble, HAMADA
 *     patch, the truck's door open behind him (3.1, 3.2).
 *   - He never looks at the faces of the people he sends (3.4 caption).
 *   - Why: "If you look at their faces, you can't do the job." (3.4 caption).
 *   - The cost: the man he sent left his phone ringing on the road, a text from
 *     home, "Daddy, are you coming home?" (3.3); Hamada bows to that spot with
 *     his eyes shut, "Sorry for the trouble." (3.4).
 *   - Every night at 2 a.m. he buys a salmon onigiri and green tea at Hello Mart;
 *     his truck stands outside (4.1, 4.2).
 *   - The clerk calls him "Mr Salmon" for it; he answers with his eyes on his
 *     phone (4.2). She has toothache: a hand to a swollen cheek (4.2, 4.3).
 *   - Her badge says TANABE (4.4, the inset).
 *   - The orders print in his cab (5.1). This one is for Tanabe Kyoko, night
 *     clerk at Hello Mart, with her photo: reborn as a hero, her wish "somewhere
 *     it doesn't hurt", due Friday at dawn at Sakuragi crossing (5.2).
 *   - He didn't know her name and had never looked at her face (5.3, 5.4).
 *
 * Before p. 10 (the tear):
 *   - At the crossing she knew his truck and waved; he stopped a step short of
 *     her (6.1, 6.2), climbed down and, for the first time in twenty years,
 *     looked at one of their faces (6.3, 6.4).
 *   - She knows his order by heart, every night for eight years (7.1); he never
 *     looked (7.2).
 *   - He gave her the order (8.1); she read it and laughed: the wish was about
 *     her tooth, and she has a dentist on Saturday (8.2-8.4).
 *   - Head Office texts him: finish the job or be fired (9.1). He has looked at
 *     her face, and the rule says you can't do the job then (9.2).
 *
 * At the end:
 *   - He tears up the order (10.1); Head Office cancels it and fires him (10.2).
 *   - A week later she is alive and well, and he works with her at Hello Mart,
 *     a trainee (11.1); at the crossing he looks left, right, left, and at her
 *     face (11.2-11.5), and they cross on the green (11.6).
 *
 * Left open on purpose: nothing.
 *
 * Where everyone is, panel by panel, and what in the picture shows it. A
 * close-up holds the place of the wider panel just before it on the page.
 *
 * p1.1  Hamada: driver's seat, from behind, glove on the wheel. Kyoko: in the road beyond the glass, in the beam.
 * p1.2  Hamada: behind the windscreen, white-eyed.
 * p2.1  Hamada and p2.2 the Goddess: introductions, floating, no place.
 * p2.3  Salaryman: on the zebra at night, eyes on his phone; the truck coming, Hamada at the wheel.
 * p2.4  Salaryman: the same spot, in the flash. p2.5 him, sparkling: the Goddess's welcome from above.
 * p3.1  Hamada: in the road, the truck's driver's door open behind him, cap on, looking down at the road.
 * p3.2  Hamada: closer, the same place (cap, stubble, HAMADA patch), looking down.
 * p3.3  The salaryman's phone, lying on the zebra, buzzing (what he looks at).
 * p3.4  Hamada: bowed double on the zebra, cap on, eyes shut, toward the phone at his feet.
 * p4.1  Hello Mart from the street at night, his truck parked at the kerb.
 * p4.2  Kyoko: behind the counter, left, hand to her cheek. Hamada: in front of it, right, eyes on his phone.
 *       The onigiri and the tea on the counter between them.
 * p4.3  Kyoko: behind the counter, hand to her cheek, THROB. p4.4 (inset) her TANABE badge.
 * p5.1  Hamada: driver's seat, eating, the order coming up out of the printer on the dash.
 * p5.2  The order, held up in his gloves in the dark cab; her face is the photo on it.
 * p5.3  Hamada: driver's seat, holding the order. p5.4 his face, close.
 * p6.1  Kyoko: on the zebra at dawn, back to us, arms up, waving at the truck coming down the road.
 * p6.2  The same, the truck stopped a step from her.
 * p6.3  Kyoko: on the zebra, left. Hamada: right, by the open door, cap in hand, looking at her.
 * p6.4  Hamada: close, looking at her (left).
 * p7.1  Kyoko past the back of his head. p7.2 him, close.
 * p8.1  Kyoko left, reaching; Hamada right, holding out the order.
 * p8.2  Kyoko holding the order, reading. p8.3 her, close, laughing, hand to her cheek. p8.4 her, close.
 * p9.1  Hamada: in the street, cap back on, phone in hand, white-eyed.
 * p9.2  Kyoko: in the street before him, smiling at him; his back (cap) in the corner.
 * p10.1 Hamada: the order torn in his fists. p10.2 him, smiling, phone in hand.
 * p11.1 Hamada: medium close, the HELLO MART vest and TRAINEE badge with his face. p11.2-11.4 his head
 *       turning left, right, left. p11.5 Kyoko left, Hamada right, looking at her; she smiles.
 * p11.6 Kyoko and Hamada crossing the zebra side by side, the signal green.
 */
export const LOOK_BOTH_WAYS_SHORT = `TITLE: Look Both Ways
EPISODE: Short

CAST hamada = Hamada, driver
CAST kyoko = Kyoko, clerk
CAST salaryman = Salaryman, salaryman
CAST goddess = Goddess, goddess

=== PAGE 1
--- 64%
> crossing-dawn | WS kyoko(smile, raise, front, @c) + hamada(fg, wheel) | | bleed-t windscreen light=b beam
NARR: I've sent 1,040 people to other worlds.
KYOKO: Morning, Mr Salmon!
--- 36%
> crossing-dawn | MS + truck(lights, mid, driver=hamada, dead) | | bleed-b zoom=3.2 focus=0.45,0.42
SFX (huge): KIIIII
NARR: This one, I couldn't.

=== PAGE 2
--- 34%
> white | MS hamada(tired, wheel, right) | | 50% borderless
NARR: I am Hamada Tetsuo. I drive the isekai truck.
> white | MS goddess(smile, text, phone, left) | | 50% borderless
NARR: The orders come from Head Office: a [Goddess].
--- 36%
> crossing | WS salaryman(neutral, text, phone, right, walk, @l) + truck(lights, mid, driver=hamada, tired, @0.74) | | flashback beam
--- 30%
> crossing | WS salaryman(shock, text, phone, front) | beta | 50% flashback
SFX (huge): FWOOM
> white | CU salaryman(shock, front) | sparkle | 50% flashback
GODDESS (off-t): Welcome, Chosen One!

=== PAGE 3
--- 36%
> crossing | WS hamada(sad, chin-down, right, @l) + truck(lights, near, door, @hamada) | | flashback 55%
> crossing | MS hamada(sad, chin-down, left) | | flashback 45% zoom=1.3
--- 26%
> crossing | WS | | flashback zoom=2.6 focus=0.5,0.9
SFX (@0.8,0.32): BRRR
SYSTEM (ground, @0.42,0.52): From: Home / Daddy, are you coming home?
--- 38%
> crossing | WS hamada(bowed, deep-bow, right, @l) | | flashback zoom=1.3 phone=ring@0.68,0.9*2.4
HAMADA: Sorry for the trouble.
NARR: If you look at their faces, you can't do the job.
NARR: So for twenty years, I never looked.

=== PAGE 4
--- 30%
> konbini-out | WS + truck(dark, near, @0.8) | | flashback zoom=0.3
NARR: Every night at 2 a.m., the same shop.
--- 40%
> konbini | MS kyoko(ache, cheek, right, far, @l) + hamada(tired, text, phone, chin-down, left, @r) | | flashback onigiri=SALMON@0.4,0.8 bottle=GREEN_TEA@0.49,0.8
KYOKO: Salmon and green tea, Mr Salmon?
HAMADA: No bag.
--- 30%
> konbini | CU kyoko(ache, cheek, right, three-quarter) | | flashback
NARR: I never looked at her either.
SFX (small, @0.62,0.3): THROB
> white | MS kyoko(smile, right) | | inset-br 38% insert=chest zoom=3 focus=0.45,0.35 flashback

=== PAGE 5
--- 28%
> cab-in | MS hamada(tired, eat, onigiri, left) | | flashback
NARR: The orders print in my cab.
SFX: JI-JI-JI
--- 72%
> white | MS kyoko(neutral, right, three-quarter) | | 62% flashback zoom=0.62 focus=0.15,0.74
SYSTEM (sheet): Rebirth Order / Tanabe Kyoko / Night clerk, Hello Mart / Reborn as: HERO / Wish: "I want to go somewhere it doesn't hurt." / Due: Friday, dawn, Sakuragi crossing
> cab-in | MS hamada(neutral, hold, order, left) | | flashback
NARR: I didn't know the name.
> cab-in | CU hamada(sad, left) | | under flashback
NARR: I'd never looked at the face.

=== PAGE 6
--- 34%
> crossing-dawn | WS kyoko(smile, raise, away, @l) + truck(lights, far, driver=hamada, @0.45) | | bleed-t glare
NARR: Friday. Dawn. Sakuragi crossing.
KYOKO: Morning, Mr Salmon!
--- 30%
> crossing-dawn | WS kyoko(shock, raise, away, @l) + truck(lights, near, driver=hamada, dead, @0.45) | | zoom=0.7
SFX (@0.74,0.74): KIIIII
--- 36%
> crossing-dawn | WS kyoko(neutral, right, @l) + hamada(sad, nocap, cap, left, @r) + truck(lights, near, door, @hamada) | | 55% bleed-b
> crossing-dawn | CU hamada(sad, nocap, left) | | 45% bleed-b
NARR: For the first time in twenty years, I looked at one of their faces.

=== PAGE 7
--- 46%
> crossing-dawn | MS kyoko(smile, right, @l) + hamada(sad, nocap, fg) | | bleed-t
KYOKO (@0.2,0.2): Salmon onigiri. Hot green tea. No bag.
KYOKO (@0.8,0.22): Every night for eight years.
--- 54%
> crossing-dawn | CU hamada(panic, nocap, left) | gloomlines | bleed-b shade=hamada
HAMADA (free): Eight years... and I never looked.

=== PAGE 8
--- 32%
> crossing-dawn | WS kyoko(neutral, reach, right, @l) + hamada(sad, nocap, offer, order, left, @r) | | bleed-t zoom=1.5
--- 30%
> crossing-dawn | MS kyoko(neutral, hold, order, right) | | zoom=1.1
KYOKO: Reborn as... a HERO?
KYOKO: Wish: "Somewhere it doesn't hurt"...?
--- 38%
> crossing-dawn | CU kyoko(happy, cheek, right, three-quarter) | | 50% bleed-b
KYOKO: Ha! That was my TOOTH!
> crossing-dawn | CU kyoko(smile, right, three-quarter) | | 50% bleed-b
KYOKO (@0.3,0.14): Can't.
KYOKO (@0.62,0.3): I have a dentist appointment on Saturday.

=== PAGE 9
--- 50%
> crossing-dawn | MS hamada(dead, text, phone, left) | | bleed-t
SND: buzz
SYSTEM (huge): From: Goddess (Head Office) / Finish the job or you're FIRED ✨
--- 50%
> crossing-dawn | MS kyoko(smile, right, @l) + hamada(neutral, fg, @r) | | bleed-b
NARR: If you look at their faces, you can't do the job.

=== PAGE 10
--- 60%
> white | MS hamada(grit, cup, torn, front) | focus |
SFX (huge): RIIIP
--- 40%
> crossing-dawn | MS hamada(smile, text, phone, left) | | bleed-b
SND: buzz
SYSTEM (huge): From: Goddess (Head Office) / ORDER CANCELLED?! / You're FIRED 💢

=== PAGE 11
--- 36%
> crossing-dawn | MS hamada(smile, vest, front) | | bleed-t zoom=1.5 focus=0.5,0.45
NARR: A week later. New job.
--- 22%
> white | CU hamada(focus, vest, left, profile) | | 22%
> white | CU hamada(focus, vest, right, profile) | | 22%
> white | CU hamada(focus, vest, left, profile) | | 22%
> crossing-dawn | MS kyoko(happy, right, @l) + hamada(neutral, vest, left, @r) | | 34% zoom=1.4 focus=0.5,0.3
--- 42%
> crossing-dawn | WS kyoko(smile, walk, right, @l) + hamada(smile, vest, walk, right, @c) | nosign | bleed-b signal=green@0.86,0.3
KYOKO: It's green, Mr Salmon.
NARR: Left, right... and the face in front of me. I'm still learning to look both ways.
`;
