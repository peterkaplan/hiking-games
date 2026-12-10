/**
 * Look Both Ways (short): the same story in ten pages, two people and one
 * rule. The truck sends people to another world, and its driver works to a
 * quota for a goddess. Nothing else is explained.
 *
 *   node scripts/manga-pages.cjs look-both-ways-short --mode=final
 *
 * Built against the producer's model page: one idea a panel, the face doing
 * the work, a set only where a place is first shown, and close-ups on white,
 * black or lines. Kyoko is always on the left of the frame, facing right, in
 * her ponytail and Hello Mart vest; Hamada is always on the right, facing
 * left, in his cap (off only on p. 6, in his hand).
 *
 * Page 1 is a right-hand page and the reader turns after every odd page:
 * 1 ends on "Somebody has to drive it.", 3 on her smile he never sees, 5 on
 * his face as he sees hers for the first time, 7 on "I have a dentist
 * appointment", 9 on him walking away from the empty truck. The even pages
 * open on the job, the order printing, the brakes, the goddess's text and
 * the week after.
 *
 * Where it leaves the outline: the brakes open p. 6 (the reveal after the
 * turn) and p. 5 ends on his face; on p. 6 he bows to her face, cap in hand,
 * as he bowed to the empty road on p. 2; on p. 10 "It's green, Mr Salmon."
 * is said as they cross, so the page keeps to six panels. The goddess is
 * never drawn: a voice from above on p. 2 and a sender on p. 8. The STAFF
 * WANTED sign beside Kyoko on p. 8 is gone from the window on p. 10.
 *
 * The cap in his hand, the torn order (`cup` + `torn`) and the big windows
 * (`SYSTEM (huge)`) are drawn as PAGES.md describes; what had to be boarded
 * around is in LIMITS.md under "short".
 */
export const LOOK_BOTH_WAYS_SHORT = `TITLE: Look Both Ways
EPISODE: Short

CAST hamada = Hamada, driver
CAST kyoko = Kyoko, clerk
CAST salaryman = Salaryman, salaryman
CAST goddess = Goddess, goddess

=== PAGE 1
--- 72%
> truck | WS | | bleed
NARR: Every isekai starts with a truck.
BIG: LOOK BOTH WAYS
--- 28%
> black | MS hamada(tired, wheel, front) | | 50% bleed-lb insert zoom=1.8
> black | CU hamada(tired, front) | | 50% bleed-rb
NARR (@tl): Somebody has to drive it.

=== PAGE 2
--- 34%
> crossing | WS salaryman(neutral, text, phone, right, walk, @l) + truck(lights, mid, @0.74) | | bleed-t beam
--- 40%
> crossing | WS salaryman(shock, text, phone, front) | beta | 60%
SFX (huge): FWOOM
> white | CU salaryman(shock, front) | sparkle | 40%
GODDESS (off-t): Welcome, Chosen One!
--- 26%
> crossing | WS | | 40%
> black | CU hamada(bowed, bow, left) | | 60%
HAMADA: Sorry for the trouble.

=== PAGE 3
--- 30%
> konbini-out | WS | | bleed-t zoom=0.3
NARR: 2 a.m.
--- 28%
> white | MS kyoko(smile, offer, onigiri, right) | | 45% insert zoom=1.5
> white | CU hamada(tired, text, phone, left) | | 55%
HAMADA: No bag.
--- 42%
> white | CU kyoko(smile, right, three-quarter) + hamada(tired, fg) | | bleed-b

=== PAGE 4
--- 30%
> cab | MS hamada(tired, eat, onigiri, front) | | bleed-t
SFX: JI-JI-JI
--- 22%
> black | CU hamada(tired, hold, folded, left) | |
--- 48%
> white | MS hamada(neutral, hold, folded, front) | | insert zoom=2.4 bleed-b
SYSTEM (huge): REBIRTH ORDER / TANABE KYOKO
> white | CU kyoko(smile, right, three-quarter) | | inset-tr 40%

=== PAGE 5
--- 28%
> crossing-dawn | WS kyoko(neutral, walk, right, @l) + truck(lights, far, @0.75) | | bleed-t
NARR: Dawn.
--- 26%
> crossing-dawn | MS kyoko(neutral, fg) + truck(lights, mid, @0.66) | | 50% beam
> black | CU hamada(tired, wheel, front) | speed | 50%
--- 46%
> white | MS kyoko(smile, raise, front) | sparkle | 50% bleed-lb
KYOKO: Morning, Mr Salmon!
> white | CU hamada(shock, front) | focus | 50% bleed-rb

=== PAGE 6
--- 30%
> crossing-dawn | WS kyoko(shock, away, @l) + truck(lights, near, @0.6) | | bleed-t glare
SFX (huge): KIIIII
--- 26%
> white | WS kyoko(neutral, right, @l) + hamada(sad, nocap, deep-bow, cap, left, @r) | | zoom=1.3
--- 44%
> white | CU kyoko(smile, right, three-quarter) | | 60% bleed-lb
KYOKO (@0.3,0.16): Salmon onigiri. Hot green tea. No bag.
KYOKO (@0.76,0.42): Every night for eight years.
> white | CU hamada(sad, nocap, left) | gloomlines | 40% bleed-rb

=== PAGE 7
--- 36%
> white | MS kyoko(neutral, hold, folded, right) + hamada(sad, left) | | bleed-t
KYOKO: Reborn as... a HERO?
--- 22%
> white | CU kyoko(neutral, right, three-quarter) | | 50% zoom=1.3
> white | CU hamada(sad, left, three-quarter) | | 50% zoom=1.3
--- 42%
> white | CU kyoko(smile, right, three-quarter) | | bleed-b
KYOKO: Can't.
KYOKO: I have a dentist appointment on Saturday.

=== PAGE 8
--- 40%
> black | | | 60% bleed-lt
SND: buzz
SYSTEM (big): From: Goddess / Finish the job or you're FIRED ✨
> white | CU hamada(dead, text, phone, left) | gloomlines | 40% bleed-rt
--- 60%
> white | MS hamada(neutral, hold, folded, front) | | 40% insert zoom=2.4 bleed-lb
> konbini-out | WS kyoko(smile, right, @l) + hamada(neutral, fg) | | 60% bleed-rb

=== PAGE 9
--- 22%
> white | ECU hamada(focus, left) | |
--- 52%
> white | MS hamada(grit, cup, torn, front) | focus |
SFX (huge): RIIIP
--- 26%
> crossing-dawn | WS hamada(neutral, walk, left, @r) + truck(dark, far, @0.84) | | bleed-b

=== PAGE 10
--- 32%
> crossing-dawn | WS kyoko(neutral, right, @l) + hamada(neutral, vest, right, @c) | nosign | bleed-t
NARR: A week later.
--- 18%
> white | CU hamada(focus, vest, left, profile) | | 25%
> white | CU hamada(focus, vest, right, profile) | | 25%
> white | CU hamada(focus, vest, left, profile) | | 25%
> white | CU hamada(focus, vest, right, profile) | | 25%
--- 50%
> crossing-dawn | WS kyoko(smile, walk, right, @l) + hamada(smile, vest, walk, right, @c) | nosign | bleed-b
KYOKO: It's green, Mr Salmon.
`;
