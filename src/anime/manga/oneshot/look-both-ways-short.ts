/**
 * Look Both Ways (short): eleven pages, told by Hamada in the first person.
 *
 *   node scripts/manga-pages.cjs look-both-ways-short --mode=final
 *
 * Built to src/anime/manga/CRAFT.md: the hook first (p. 1), the backstory as
 * a montage once the reader wants it (pp. 2-5, drawn as memories: black
 * gutters, a darker, softer tone; the two introductions float on the paper
 * with no border), then back to the crossing at dawn with a caption and an
 * establishing shot (p. 6). One narrator in boxes, speech in ovals, and his
 * one thought in bold free lettering (p. 7). Everyone who matters is named
 * once beside their face: Hamada and the Goddess in their portraits (p. 2),
 * Kyoko on her badge (p. 4) and the order with her photo (p. 5).
 *
 * Page 1 is a right-hand page and the reader turns after every odd page:
 * 1 ends on "This one, I couldn't.", 3 on him bowing to the empty road, 5 on
 * "I didn't know the name.", 7 on his thought, 9 on her in the shop window
 * past his shoulder.
 *
 * Where everyone is, panel by panel: where each person stands or sits, what
 * they hold, whom they look at, and what in the picture shows it. A close-up
 * holds the place of the wider panel just before it on the page; no panel's
 * place is left to the story alone.
 *
 * p1.1  Hamada: driver's seat, gloves on the wheel, looking out at Kyoko. Shown by the cab's
 *       roof, pillars and dash framing the panel, his cap and shoulders from behind in the
 *       right corner, a glove on the rim. Kyoko: in the road ahead, in the headlight beam,
 *       arms up, looking at the truck. Shown by the beam's cone and the glass between them.
 * p1.2  Hamada: driver's seat, gloves on the wheel, white-eyed. Shown by the truck's front and
 *       windscreen round him, the glare across the glass. (Kyoko is the brakes' reason, off panel.)
 * p2.1  Hamada (introduction, no place): seated, gloves on a wheel. Shown by the seat and wheel
 *       drawn under him, floating on the paper with his caption.
 * p2.2  The Goddess (introduction, no place): her phone in her hand. Shown by her radiance and the phone.
 * p2.3  Salaryman: on the zebra at night, walking right, eyes on his phone. Hamada: at the wheel of
 *       the truck coming down the road, beams on the man. Shown by the zebra under the man and
 *       Hamada behind the windscreen.
 * p2.4  Salaryman: the same spot, in the white flash, phone in hand. Shown by the flash round him.
 * p2.5  Salaryman: close, sparkling, looking up; the Goddess above, off panel. Shown by her
 *       balloon's tail leaving by the top.
 * p3.1  Hamada: in the road beside his truck, the driver's door open behind him, cap in hand,
 *       eyes down. Shown by the open door leaf and the truck's front at his back.
 * p3.2  Hamada: bent double on the empty zebra, eyes shut, cap in hand. Shown by the stripes
 *       under him and nobody else in the road.
 * p4.1  Nobody: Hello Mart from the street, at night.
 * p4.2  Kyoko: behind the counter, left, holding an onigiri out to him, looking at him. Hamada:
 *       in front of the counter, right, eyes on the phone in his hand. Shown by the counter
 *       between them and the HOT case on it.
 * p4.3  Kyoko: behind the counter, smiling toward where he stood. Shown by the counter at her
 *       waist and the STAFF WANTED sign; the inset is her TANABE badge.
 * p5.1  Hamada: driver's seat, eating the onigiri, the order printing on the dash. Shown by the
 *       headrest and side window behind him, the wheel's rim and the printer in front of him.
 * p5.2  Hamada's hands (no place): holding the order; the inset is her photo on it.
 * p5.3  Hamada: driver's seat, gloves on the wheel, looking ahead. Shown by headrest, rim, gloves.
 * p6.1  Kyoko: on the zebra at dawn, back to us, arms up to the truck. Hamada: at the wheel of the
 *       truck stopped in the road beyond her, white-eyed. Shown by the stripes under her and him
 *       behind the windscreen.
 * p6.2  Kyoko: on the zebra, left, looking at him. Hamada: in the road beside the truck's open
 *       door, right, cap in hand, looking at her. Shown by the door leaf open behind him.
 * p7.1  Kyoko: on the crossing, talking to him. Hamada: facing her, bareheaded. Shown by the
 *       back of his head in the right corner, over whose shoulder we see her.
 * p7.2  Hamada: close, eyes in shadow, sweating; he has not moved since 7.1.
 * p8.1  Kyoko: left, holding the order, reading it. Hamada: right, beside her, looking at her.
 *       Shown by the two of them in one frame with the dawn street behind, the paper in her hands.
 * p8.2  Kyoko: close, laughing, the dawn street behind her.
 * p9.1  Hamada: in the street at dawn, cap back on, his phone in his hand, white-eyed. Shown by
 *       the text held up at his hands and the street behind him.
 * p9.2  Hamada: outside Hello Mart, back to us in the right corner, cap on, looking at the window.
 *       Kyoko: inside, behind the cabinet by the door. Shown by the glass's glints and mullions
 *       over her and the STAFF WANTED sign on it.
 * p10.1 Hamada: close on his eyes; he has not moved since 9.2.
 * p10.2 Hamada: the order torn in his two fists. Shown by the halves in his hands.
 * p10.3 Hamada: walking toward us down the road, away from his truck, parked with its lights out.
 *       Shown by the dark truck behind him.
 * p11.1 Kyoko (left) and Hamada (centre): at the crossing, both in the Hello Mart vest, he in his
 *       cap. Shown by the zebra and the street; the inset is his TRAINEE badge.
 * p11.2-5 Hamada: close, in profile, looking left, right, left, right (the kerb of p11.1).
 * p11.6 Kyoko and Hamada: walking across the zebra side by side, to the right. Shown by the stripes.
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
NARR: The orders come from the [Goddess].
--- 36%
> crossing | WS salaryman(neutral, text, phone, right, walk, @l) + truck(lights, mid, driver=hamada, tired, @0.74) | | flashback beam
--- 30%
> crossing | WS salaryman(shock, text, phone, front) | beta | 50% flashback
SFX (huge): FWOOM
> white | CU salaryman(shock, front) | sparkle | 50% flashback
GODDESS (off-t): Welcome, Chosen One!

=== PAGE 3
--- 40%
> crossing | WS hamada(tired, nocap, cap, left, @l) + truck(lights, near, door, @hamada) | | flashback zoom=0.8
NARR: Twenty years.
--- 60%
> crossing | WS hamada(bowed, nocap, deep-bow, cap, left, @r) | | flashback zoom=1.2
NARR: I never once looked at their faces.
HAMADA: Sorry for the trouble.

=== PAGE 4
--- 30%
> konbini-out | WS | | flashback zoom=0.3
NARR: Every night at 2 a.m., the same shop.
--- 36%
> konbini | MS kyoko(smile, offer, onigiri, right, far, @l) + hamada(tired, text, phone, left, @r) | | flashback
HAMADA: No bag.
--- 34%
> konbini | MS kyoko(smile, right, three-quarter, far, @l) | | flashback
NARR (@0.74,0.3): I never looked at hers either.
> white | MS kyoko(smile, right) | | inset-br 38% insert=chest zoom=3 focus=0.45,0.35 flashback

=== PAGE 5
--- 36%
> cab-in | MS hamada(tired, eat, onigiri, left) | | flashback
NARR: Then, Monday's order.
SFX: JI-JI-JI
--- 40%
> white | MS hamada(neutral, hold, folded, front) | | flashback insert zoom=2.4
SYSTEM (huge): REBIRTH ORDER / TANABE KYOKO / Night clerk, Hello Mart
> white | CU kyoko(smile, right, three-quarter) | | inset-tr 34% flashback
--- 24%
> cab-in | CU hamada(neutral, wheel, left) | | flashback
NARR: I didn't know the name.

=== PAGE 6
--- 44%
> crossing-dawn | WS kyoko(neutral, raise, away, @l) + truck(lights, mid, driver=hamada, dead, @0.85) | | bleed-t glare
NARR: Dawn. Sakuragi crossing.
--- 56%
> crossing-dawn | WS kyoko(neutral, right, @l) + hamada(sad, nocap, cap, left, @r) + truck(lights, near, door, @hamada) | | bleed-b

=== PAGE 7
--- 46%
> crossing-dawn | MS kyoko(smile, right, @l) + hamada(sad, nocap, fg) | | bleed-t
KYOKO (@0.2,0.2): Salmon onigiri. Hot green tea. No bag.
KYOKO (@0.8,0.22): Every night for eight years.
--- 54%
> crossing-dawn | CU hamada(panic, nocap, left) | gloomlines | bleed-b shade=hamada
HAMADA (free): Eight years... and I never looked.

=== PAGE 8
--- 42%
> crossing-dawn | MS kyoko(neutral, hold, folded, right, @l) + hamada(sad, nocap, cap, left, @r) | | bleed-t
KYOKO: Reborn as... a HERO?
--- 58%
> crossing-dawn | CU kyoko(happy, right, three-quarter) | | bleed-b
KYOKO: Can't.
KYOKO: I have a dentist appointment on Saturday.

=== PAGE 9
--- 50%
> crossing-dawn | MS hamada(dead, text, phone, left) | | bleed-t
SND: buzz
SYSTEM (huge): From: Goddess / Finish the job or you're FIRED ✨
NARR: Head Office doesn't miss.
--- 50%
> konbini-out | WS kyoko(smile, right, far, @l) + hamada(neutral, fg, @r) | | bleed-b zoom=0.36

=== PAGE 10
--- 20%
> white | ECU hamada(focus, left) | |
--- 56%
> white | MS hamada(grit, cup, torn, front) | focus |
SFX (huge): RIIIP
NARR: For the first time in twenty years, I looked.
--- 24%
> crossing-dawn | WS hamada(neutral, walk, front, @c) + truck(dark, mid, @0.5) | | bleed-b

=== PAGE 11
--- 34%
> crossing-dawn | WS kyoko(neutral, right, @l) + hamada(neutral, vest, right, @c) | nosign | bleed-t
NARR: A week later.
> white | MS hamada(neutral, vest, front) | | inset-br 38% insert=chest zoom=3 focus=0.45,0.35
--- 18%
> white | CU hamada(focus, vest, left, profile) | | 25%
> white | CU hamada(focus, vest, right, profile) | | 25%
> white | CU hamada(focus, vest, left, profile) | | 25%
> white | CU hamada(focus, vest, right, profile) | | 25%
--- 48%
> crossing-dawn | WS kyoko(smile, walk, right, @l) + hamada(smile, vest, walk, right, @c) | nosign | bleed-b
KYOKO: It's green, Mr Salmon.
NARR: I'm still learning to look both ways.
`;
