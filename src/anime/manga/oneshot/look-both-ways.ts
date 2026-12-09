/**
 * Look Both Ways: the name (rough storyboard) of the 32-page one-shot, in the
 * page format of src/anime/manga/PAGES.md. The proposal and plot it boards are
 * proposal.md and plot.md beside this file; the page numbers match the
 * hakogaki there.
 *
 *   node scripts/manga-pages.cjs look-both-ways --mode=name
 *
 * Screen direction: the `crossing` sets show Hello Mart on the right, so north
 * is screen right. Hamada stands on the left facing right, Kyoko on the right
 * facing left, in every two-shot: at the crossing, at the till and on the
 * kerb. The truck at the climax comes round to her side, the right. The `truck`
 * set is always a target's view: headlights coming at the lens. Crossing from
 * the shop is walking left (south); on p. 32, for the first time, the two of
 * them face the same way. The goddess's texts are always a phone on `black`,
 * in a panel of their own beside the face that reads them.
 *
 * The page turns after every odd page. The pulls that end the odd pages:
 * 1 headlights, 3 the shop at 02:14, 5 the printer, 7 her head turning into
 * the lights, 9 her eyes on his face, 11 him alone in the road, 13 him
 * watching her, 15 "...Mr Salmon.", 17 "...I said that?", 19 his smile
 * stopping, 21 his hand on his jaw, 23 the headlights behind him, 25 "Watch my
 * back." over his shut eyes, 27 the spread, 29 the buzz, 31 the card.
 *
 * The pp. 26-27 spread is two full-bleed halves that meet at the gutter: his
 * open eyes, lit, on the left; her, with the truck's grille and lights at her
 * back, on the right, her fist on his lapel reaching across the gutter.
 */
export const LOOK_BOTH_WAYS = `TITLE: Look Both Ways
EPISODE: One-shot

CAST hamada = Hamada Tetsuo, driver
CAST kyoko = Tanabe Kyoko, clerk
CAST young = Tanabe Kyoko at 26, officelady
CAST onebeer = One Beer, oldman
CAST salaryman = Salaryman, salaryman
CAST goddess = Goddess, goddess

=== PAGE 1
--- 78%
> truck | WS | | bleed
NARR: Every isekai starts with a truck.
BIG: LOOK BOTH WAYS
--- 22%
> cab | MS hamada(tired, wheel, front) | | bleed-lrb insert
NARR (@tr): Somebody has to drive it.

=== PAGE 2
--- 38%
> crossing | WS salaryman(tired, text, phone, left, walk, @c) | | bleed-t
NARR: Sakuragi. Monday, 1:50 a.m.
--- 30%
> cab | CU hamada(tired, wheel, front) | | 55%
TAG: Hamada Tetsuo, 48. Driver.
SFX (small): PIPPO PIPPO
> crossing | MS salaryman(neutral, text, phone, left) | | 45%
--- 32%
> crossing | WS salaryman(shock, text, phone, front) | beta
SFX: FWOOM

=== PAGE 3
--- 28%
> crossing | WS | | 42%
> crossing | MS hamada(bowed, deep-bow, cap, nocap, right) | | 58%
HAMADA: Sorry for the trouble.
--- 22%
> waiting-room | MS salaryman(shock, idle, right, @l) + goddess(happy, raise, left, @r) | sparkle | borderless
GODDESS: Welcome, Chosen One!
--- 34%
> cab | CU hamada(tired, text, phone, front) | | 36%
SND: buzz
> black | | | 64%
SYSTEM: From: Head Office / That's 1,040 for 1,040!! / You never even LOOK at them. / That's why you're my best!
--- 16%
> konbini-out | WS
NARR: 2:14 a.m.

=== PAGE 4
--- 40%
> konbini | WS hamada(tired, text, phone, right, @l) + kyoko(ache, cheek, left, @r) | | bleed-t clock=02:14@0.5,0.2
TAG: Tanabe Kyoko, 34. Night clerk.
--- 26%
> konbini | CU kyoko(ache, cheek, left) | | 45%
> konbini | CU hamada(tired, text, phone, right) | | 55%
HAMADA: No bag.
--- 34%
> konbini | MS kyoko(ache, cheek, left, @r) + hamada(tired, away, walk, fg)
KYOKO (whisper, small): ...wan... ...somewh...
SFX (big, over): PIN-PON

=== PAGE 5
--- 34%
> konbini-out | WS | | bleed-t
--- 30%
> cab | MS hamada(tired, eat, onigiri, front) | | 55%
> cab | CU hamada(squint, eat, onigiri, front) | | 45%
SFX (small): KRK
--- 36%
> cab | CU hamada(neutral, hold, paper, front) | | dashclock=03:00@0.8,0.9
NARR: 3:00 a.m.
SFX: JI-JI-JI-JI

=== PAGE 6
--- 46%
> cab | MS hamada(neutral, hold, folded, front) | | bleed-t
SYSTEM: REBIRTH ORDER / TANABE KYOKO, 34 / Reborn as: HERO / Usually found: Sakuragi crossing, 05:40 / Due: FRI 24:00
> white | CU kyoko(neutral, front) | | inset-tr 30%
--- 22%
> cab | CU hamada(tired, hold, folded, front) | | 40%
> cab | MS hamada(neutral, hold, folded, front) | | 60% insert
--- 32%
> crossing-dawn | WS kyoko(tired, coat, bag, left, walk, @r) + truck(dark, far, @0.3) | | bleed-b
NARR: 5:40 a.m.

=== PAGE 7
--- 26%
> crossing-dawn | MS kyoko(neutral, coat, bag, right, three-quarter) | | 50%
> crossing-dawn | MS kyoko(neutral, coat, bag, left, three-quarter) | | 50%
--- 30%
> cab | CU hamada(focus, wheel, front) | | 60%
SFX (small): PIPPO PIPPO
> cab | ECU hamada(focus, front) | | 40%
SFX: KACHI
--- 44%
> crossing-dawn | CU kyoko(shock, coat, right) + truck(lights, far, low, @0.86) | | bleed-b glare
SFX (big): VRRRM

=== PAGE 8
--- 56%
> crossing-dawn | WS kyoko(shock, coat, bag, front, @c) | beta | bleed-t
--- 20%
> crossing-dawn | WS kyoko(shock, coat, bag, left, @c)
--- 24%
> cab | CU hamada(shock, wheel, front) | | 60%
> cab | ECU hamada(dead, front) | | 40%

=== PAGE 9
--- 44%
> cab | CU hamada(shock, text, phone, front) | | 36%
SND: buzz
> black | | | 64%
SYSTEM: From: Head Office / MISSED?? / Miss Friday and at midnight the truck comes for YOU! / From wherever you're not looking! / Nobody ever sees it coming. / (Anyone in its way goes too!)
--- 24%
> cab | ECU hamada(dead, text, phone, front) | | 35%
> crossing-dawn | WS hamada(tired, cap, nocap, right, walk, @l) + kyoko(shock, coat, bag, left, @r) | | 65%
--- 32%
> crossing-dawn | ECU kyoko(shock, coat, left) | | bleed-rb

=== PAGE 10
--- 42%
> crossing-dawn | MS hamada(neutral, cap, nocap, right, fg) + kyoko(neutral, coat, bag, left) | | bleed-t
KYOKO: ...Salmon onigiri. Hot green tea.
KYOKO: No bag?
--- 24%
> crossing-dawn | CU hamada(shock, cap, nocap, right) | | 40%
> crossing-dawn | CU kyoko(neutral, coat, left) | | 60%
KYOKO: Every night. Two-fourteen. Eight years.
--- 34%
> crossing-dawn | MS hamada(neutral, cap, nocap, right) | | 28% insert=chest
> crossing-dawn | CU kyoko(neutral, coat, left, three-quarter) | | 36%
KYOKO: Is that... the isekai truck?
> crossing-dawn | CU hamada(tired, cap, nocap, right) | | 36%
HAMADA: ...Yes. Sorry for the trouble.

=== PAGE 11
--- 28%
> crossing-dawn | CU kyoko(neutral, coat, hold, folded, left)
SYSTEM: Reborn as: HERO
--- 22%
> crossing-dawn | ECU kyoko(blush, coat, left) | | 34%
> footbridge | WS | | 33%
> crossing-dawn | CU kyoko(ache, cheek, coat, left) | | 33%
--- 26%
> crossing-dawn | CU kyoko(neutral, coat, left) | | 50%
KYOKO: I have a dentist appointment.
KYOKO: Saturday. Ten o'clock.
> crossing-dawn | CU hamada(tired, cap, nocap, right) | | 50%
HAMADA: It's due Friday.
KYOKO (off-r): I waited three months for it.
--- 24%
> crossing-dawn | WS hamada(tired, cap, nocap, hold, folded, right, @c, near) + kyoko(neutral, coat, bag, away, walk, far) | | bleed-b

=== PAGE 12
--- 30%
> konbini | MS hamada(tired, right, @l) + kyoko(ache, cheek, left, @r) | | 40%
NARR: Tuesday, 2:14 a.m.
> konbini | CU kyoko(neutral, left) | | 30%
KYOKO: No bag?
> konbini | CU hamada(tired, right) | | 30%
HAMADA: ...No bag.
--- 32%
> konbini | MS onebeer(tired, idle, right, @l) + kyoko(neutral, left, @r) | | 55% can@0.49,0.99*1.2 can@0.56,1*1.2
NARR: 3:00 a.m.
SFX (small): KON
> konbini | CU kyoko(shock, left) | | 45%
SFX (small): ...KON
KYOKO: ...Welcome.
--- 38%
> truck | WS kyoko(neutral, coat, front, @c) + onebeer(tired, front, @l)
> cab | CU hamada(tired, wheel, front) | | inset-br 34%
SFX (small): DORORORO

=== PAGE 13
--- 30%
> crossing-dawn | MS kyoko(smile, coat, kneeling, left) | | 45% cat@0.22,1*1.3
SFX (small): mew
> crossing-dawn | WS kyoko(smile, coat, bag, reach, left, @r) + truck(dark, far, @l) | | 55%
NARR: 5:40 a.m.
--- 40%
> footbridge | WS kyoko(ache, coat, cup, tea, right, @c) | | bleed-lr
--- 30%
> cab | MS hamada(tired, eat, onigiri, front) | | 55%
> cab | CU hamada(neutral, eat, onigiri, front) | | 45%

=== PAGE 14
--- 24%
> konbini-out | WS hamada(tired, right, @l) + kyoko(neutral, coat, offer, tea, left, @r) | | bleed-t
NARR: Wednesday, 4:00 a.m.
--- 28%
> konbini-out | CU kyoko(neutral, coat, cup, tea, left) | | 40%
KYOKO: Did I ask to go?
> konbini-out | CU hamada(tired, hold, folded, right) | | 60%
HAMADA: They all said it out loud. Nobody answered.
--- 32%
> konbini-out | MS hamada(tired, hold, folded, right, @l) + kyoko(neutral, coat, reach, left, @r) | | 45%
HAMADA: The bottom half isn't the driver's business.
> black | | | 55%
SYSTEM: From: Head Office / Miss Friday and at midnight the truck comes for YOU! / From wherever you're not looking! / Nobody ever sees it coming.
--- 16%
> konbini-out | MS kyoko(neutral, coat, text, phone, right, three-quarter) | | 50%
> konbini-out | MS kyoko(smile, coat, text, phone, left, three-quarter) | | 50%
KYOKO: I do.

=== PAGE 15
--- 30%
> konbini-out | MS hamada(tired, right, @l) + kyoko(neutral, coat, cup, tea, left, @r) | | 62%
KYOKO: If it's so nice over there, why haven't you gone?
> konbini-out | CU hamada(tired, cheek, right) | | 38%
--- 30%
> konbini-out | CU kyoko(cold, coat, cup, tea, three-quarter, left) | | 50%
KYOKO: What people do isn't my business.
> konbini-out | CU hamada(neutral, right) | | 50%
HAMADA: ...What's good about it? Here.
--- 40%
> lift | WS young(tired, floor, front) | | borderless 30%
> konbini-out | MS kyoko(smile, coat, count, left) | | 38%
KYOKO: Gum Taxi. One Beer.
KYOKO: Exam Girl. The cat.
> konbini-out | CU kyoko(smile, coat, count, left) | | 32% bleed-rb
KYOKO: ...Mr Salmon.

=== PAGE 16
--- 36%
> cab | MS hamada(neutral, show, onigiri, front) | | bleed-t
--- 30%
> konbini | MS hamada(neutral, right, @l) + kyoko(ache, cheek, left, @r) | | 50%
NARR: Thursday, 2:14 a.m.
> konbini | MS kyoko(ache, cheek, left) | | 50% insert=chest
--- 34%
> konbini | CU hamada(neutral, right) | | 50%
HAMADA: ...Good evening, Tanabe-san.
> konbini | CU kyoko(blush, left) | | 50%
SFX (small): CHARIN
KYOKO: ...Welcome.

=== PAGE 17
--- 26%
> crossing-dawn | MS hamada(neutral, hold, folded, right, @l) + kyoko(neutral, coat, bag, left, @r) | | 45%
NARR: Thursday, 5:40 a.m.
> crossing-dawn | CU kyoko(neutral, coat, left) | | 55%
KYOKO: Show me the bottom half.
KYOKO: I want to know what I said.
--- 24%
> crossing-dawn | MS hamada(neutral, hold, paper, right) | | insert
--- 26%
> crossing-dawn | CU hamada(neutral, hold, paper, front)
SYSTEM: I want to go somewhere it doesn't hurt.
--- 24%
> crossing-dawn | CU hamada(sad, hold, paper, right) | | 45%
> crossing-dawn | CU kyoko(neutral, coat, left) | | 55%
KYOKO: ...I said that?

=== PAGE 18
--- 44%
> crossing-dawn | MS kyoko(happy, cheek, coat, left) | | bleed-t
KYOKO (shout): My TOOTH.
KYOKO: That was my TOOTH.
--- 28%
> crossing-dawn | CU kyoko(happy, cheek, coat, left) | | 55%
KYOKO: Three nights, no sleep. A face like a melon.
> crossing-dawn | CU kyoko(smile, coat, left) | | 45%
KYOKO: A whole other world. For a molar.
--- 28%
> crossing-dawn | CU hamada(smile, hold, paper, right)

=== PAGE 19
--- 34%
> crossing-dawn | MS hamada(smile, hold, paper, right, @l) + kyoko(happy, cheek, coat, left, @r)
KYOKO: Ow. Ow.
--- 30%
> crossing-dawn | MS hamada(smile, hold, paper, front) | | insert
--- 36%
> crossing-dawn | CU hamada(shock, hold, paper, front) | | bleed-rb
SYSTEM: Said: Mon 02:14 —

=== PAGE 20
--- 14%
> crossing-dawn | ECU hamada(shock, front) | | bleed-t
SYSTEM: Hello Mart Sakuragi, Register 1. / Answered by: —
--- 40%
> konbini | MS kyoko(ache, cheek, left, @r) + hamada(tired, text, phone, fg) | | borderless
KYOKO (whisper): ...I want to go somewhere it doesn't hurt.
HAMADA: No bag.
--- 22%
> crossing-dawn | CU kyoko(neutral, coat, left) | | 50%
KYOKO: ...You were buying salmon.
> crossing-dawn | CU hamada(dead, right) | | 50%
HAMADA: I was right there.
--- 24%
> crossing-dawn | WS kyoko(shock, coat, bag, left, @r) | | bleed-b
KYOKO (shout): It was just a TOOTH!

=== PAGE 21
--- 30%
> flat | WS hamada(tired, nocap, seiza, hold, paper, right, @l) | | bleed-t calendar=2019@0.78,0.3 shoebox=open@hamada papers=24@0.62,0.97
NARR: Friday. Dawn.
--- 36%
> flat | MS hamada(tired, nocap, seiza, hold, paper, right) | | 34% insert papers=60@0.5,1
SYSTEM: I want to go somewhere nobody's disappointed in me. / Answered by: —
> flat | MS hamada(tired, nocap, seiza, hold, paper, right) | | 33% insert papers=90@0.5,1
SYSTEM: Somewhere nobody knows me. / Answered by: —
> flat | MS hamada(sad, nocap, seiza, hold, paper, right) | | 33% insert papers=120@0.5,1
SYSTEM: Somewhere I'm good at something. / Answered by: —
--- 34%
> flat | WS hamada(sad, nocap, floor, cheek, right, @c) | | bleed-b papers=160@hamada calendar=2019@0.84,0.28

=== PAGE 22
--- 30%
> crossing-dawn | WS kyoko(neutral, coat, bag, away, @c) | | bleed-t
NARR: Friday, 5:40 a.m.
--- 26%
> konbini | MS kyoko(neutral, look-back, left) | | 55%
NARR: 11:30 p.m.
> konbini | MS hamada(neutral, right, @l) + kyoko(shock, left, @r) | | 45%
SFX (small): PIN-PON
KYOKO: You're early.
--- 22%
> konbini | MS hamada(neutral, right) | | 45%
HAMADA: Tanabe-san.
> konbini | CU hamada(neutral, right) | | 55%
HAMADA: Does it hurt?
--- 22%
> konbini | CU kyoko(sad, left) | | 34%
> konbini | CU kyoko(sad, left) | | 33%
KYOKO: ...Yes.
> konbini | CU hamada(neutral, right) | | 33%
HAMADA: After ten tomorrow, it won't.

=== PAGE 23
--- 24%
> konbini | MS hamada(neutral, deep-bow, cap, nocap, right) | | 50%
> konbini | MS kyoko(neutral, hold, onigiri, left) | | 50%
--- 36%
> crossing | WS hamada(tired, right, @c) + truck(dark, far, @l) | | bleed-lr
HAMADA (thought): Somewhere it doesn't hurt.
--- 14%
> crossing | CU hamada(tired, cheek, right) | | clock=23:59@0.86,0.2
NARR: 11:59 p.m.
--- 26%
> crossing | WS hamada(tired, cheek, right, @c) + truck(lights, far, @l) | | bleed-b beam glare shadow=hamada
NARR: 12:00 a.m.
SFX: KACHIN

=== PAGE 24
--- 22%
> cab | WS | | bleed-t
SFX: DRRRN
--- 30%
> konbini | WS kyoko(shock, hold, onigiri, left, near) + hamada(silhouette, far) | | light=0.61,0.3 beam glare shadow=hamada shade=kyoko
--- 20%
> crossing | CU hamada(squint, shade, right) | | light=r glare
--- 28%
> konbini | WS kyoko(panic, hold, onigiri, left, run) | | 50% light=far shade=kyoko
> konbini | | | 50%
SFX (huge): PIN-PON

=== PAGE 25
--- 24%
> crossing | MS hamada(squint, right, @l) + kyoko(focus, collar, left, @r)
--- 24%
> crossing | ECU kyoko(focus, left) | | 34%
> crossing | WS | dark | 33%
> crossing | MS kyoko(shock, collar, front, @c) + hamada(fg) + truck(lights, far, low, @kyoko) | | 33% glare shade=hamada
--- 26%
> crossing | CU hamada(squint, right, @l) + kyoko(focus, collar, left, @r) | | light=r shade=hamada
KYOKO: Hamada-san.
HAMADA: Go back, Tanabe-san. ...It's not your business.
--- 26%
> crossing | ECU hamada(squint, right) | dark | bleed-rb light=r shade=hamada
KYOKO (off-r, @r): Watch my back.

=== SPREAD 26-27
--- 100%
> crossing | MS hamada(focus, right, three-quarter, @l) + kyoko(focus, collar, left, three-quarter, @r) + truck(lights, far, low, @kyoko) | | bleed beam glare through

=== PAGE 28
--- 40%
> crossing | WS hamada(shock, right, @l) + kyoko(shock, collar, left, @r) | | bleed-t
NARR: 12:01 a.m.
--- 24%
> crossing | MS hamada(sad, right, @l) + kyoko(sad, idle, left, @r)
--- 36%
> crossing | CU hamada(sad, right) | | 55%
HAMADA: ...Sorry for the trouble.
> crossing | CU kyoko(sad, left) | | 45%
KYOKO: ...Mm.

=== PAGE 29
--- 40%
> konbini-out | WS hamada(tired, rest, kerb, right, @l) + kyoko(neutral, offer, onigiri, kerb, left, @r) | | bleed-t
KYOKO: You left this.
--- 28%
> konbini-out | CU hamada(squint, eat, onigiri, right)
--- 32%
> konbini-out | WS hamada(tired, eat, onigiri, kerb, right, @l) + kyoko(neutral, rest, kerb, left, @r) | | 55%
> konbini-out | MS hamada(shock, eat, onigiri, kerb, right) | | 45% bleed-rb
SND: buzz
SFX: BZZT

=== PAGE 30
--- 44%
> black | | | 62% bleed-t
SYSTEM: From: Head Office / You LOOKED?? / A driver who looks is no use to me. / No wish on file for you, so: retired! / Thanks for 20 yrs! / (Pension paid in your next life!)
> konbini-out | CU hamada(shock, text, phone, right) | | 38% bleed-t
--- 22%
> konbini-out | MS hamada(dead, text, phone, kerb, right, @l) + kyoko(neutral, rest, kerb, left, @r)
HAMADA: ...I'm unemployed.
--- 34%
> konbini-out | CU hamada(squint, eat, onigiri, right) | | 45%
> konbini-out | CU kyoko(smile, left) | | 55%
KYOKO: Dentist's open Saturdays.

=== PAGE 31
--- 30%
> dentist | WS hamada(neutral, nocap, coat, seat, right, @c) | | bleed-t 62%
NARR: Saturday, 10:00 a.m.
> dentist | CU kyoko(panic, seat, left) | | 38% chair@kyoko
SFX: KYUIIIN
--- 36%
> dentist | MS hamada(neutral, nocap, coat, seat, hold, paper, right) | | 40%
> dentist | MS hamada(neutral, nocap, coat, seat, hold, paper, right) | | 60% insert
SYSTEM: NEW PATIENT / Name: Hamada Tetsuo / Reason for visit: It hurts.
--- 34%
> dentist | CU hamada(neutral, nocap, hold, folded, front) | | 60%
SYSTEM: Next available: / March 3, 10:00
> dentist | ECU hamada(neutral, nocap, front) | | 40% bleed-rb

=== PAGE 32
--- 30%
> crossing-dawn | WS kyoko(smile, coat, cup, tea, left, @c) + hamada(neutral, nocap, vest, coat, cup, tea, left, three-quarter, @r) | nosign | bleed-t
NARR: Monday, 5:40 a.m.
--- 14%
> crossing-dawn | CU kyoko(neutral, coat, right, three-quarter) | | 50%
> crossing-dawn | CU kyoko(neutral, coat, left, three-quarter) | | 50%
--- 14%
> crossing-dawn | CU hamada(focus, nocap, coat, right, three-quarter) | | 25%
> crossing-dawn | CU hamada(focus, nocap, coat, left, three-quarter) | | 25%
> crossing-dawn | CU hamada(focus, nocap, coat, right, three-quarter) | | 25%
> crossing-dawn | CU hamada(focus, nocap, coat, left, three-quarter) | | 25%
--- 18%
> crossing-dawn | MS kyoko(smile, coat, left, look-back, walk) | nosign
KYOKO: Hamada-san. It's green.
--- 24%
> crossing-dawn | WS kyoko(smile, coat, walk, left, @l) + hamada(smile, nocap, vest, coat, walk, left, @c) | nosign | bleed-lb zoom=0.7
`;
