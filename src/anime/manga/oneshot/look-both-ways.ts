/**
 * Look Both Ways: the name (rough storyboard) of the 32-page one-shot, in the
 * page format of src/anime/manga/PAGES.md. The proposal and plot it boards are
 * proposal.md and plot.md beside this file; the page numbers match the
 * hakogaki there.
 *
 *   node scripts/manga-pages.cjs look-both-ways --mode=name
 *
 * Screen direction follows the built sets. `crossing` and `crossing-dawn` look
 * east down Sakuragi-dori with Hello Mart on the left, so north is screen left
 * and the side street is off to the right. Outdoors (the crossing and the kerb
 * outside the shop) Kyoko stands on the left facing right and Hamada on the
 * right facing left, in every two-shot and on both pages of the spread; an
 * over-the-shoulder past him puts his back bottom right, past her bottom left.
 * Crossing from the shop is walking right. Inside the shop the till keeps its
 * own line: Hamada, the customer, on the left; Kyoko behind the counter on the
 * right. Where a single close-up of him has to sit before one of her, he
 * faces the lens rather than out of the page.
 *
 * The truck is in the scene: dark down the road on p. 6, coming at her on
 * p. 7, parked down the side street on p. 13, behind him at midnight on p. 23,
 * and on p. 25 gone from the side street and low in the near lane behind her.
 * Wherever someone looks into its lights they are seen from behind, with the
 * lights in front of them. The `truck` set (headlights at the lens, behind
 * whoever stands there) is kept for the title splash. On p. 12 it stands
 * still while Kyoko walks One Beer across in front of it (she is seen to
 * look at it first, then says "Look both ways, Mr One Beer."), so nobody is
 * seen walking into its lights but her (p. 7) and him (p. 23). P. 24 opens
 * on the whole crossing: the lit shop on the left, him small in the middle,
 * the truck's lights down the road behind him.
 *
 * His toothache is drawn the same way both times before p. 29 (pp. 5, 13):
 * a three-quarter close-up, `ache`, hand to the jaw, and a THROB; on p. 5
 * the bite before it gets the KRK.
 *
 * The goddess is Head Office: on p. 3 she thumbs a phone as she greets the
 * salaryman, and every text is signed "Head Office (Goddess)". Her texts are
 * always a phone on `black`, in a panel of their own beside the face that
 * reads them. The rule of the miss is hers and is stated once, on p. 9: if
 * they SEE it coming, it can't take them.
 *
 * The cab set's own dash clock always reads 02:14, so every cab close-up that
 * shows it lays a `dashclock=` over it with the hour of the scene. The spot
 * and size are measured from the panel's view (the built clock sits at world
 * x W*0.56, y 1224 and is 160 x 64): re-measure them if a cab panel's size or
 * words change. Cab shots through the windscreen hide it behind him.
 *
 * The page turns after every odd page. The pulls that end the odd pages:
 * 1 headlights, 3 the shop at 02:14, 5 the printer, 7 her back to us, facing
 * the lights, 9 her eyes on his face, 11 her walking away from him ("I waited
 * three months for it."), 13 him watching her, wincing, 15 "...Mr Salmon.",
 * 17 "...I said that?", 19 his smile stopping, 21 her order on top of the
 * pile, 23 the headlights behind him, 25 his shut eyes beside her "Watch my
 * back.", 27 the spread, 29 the buzz, 31 the card.
 *
 * The pp. 26-27 spread is two reverse over-the-shoulder shots that meet at the
 * gutter, both eyelines crossing it. P. 26: past his shoulder (his back bottom
 * right, by the gutter), her face, facing right, with the truck's grille and
 * lights low behind her. P. 27: past her shoulder (her back bottom left, by
 * the gutter), him facing left, eyes open. Both halves are drawn as the
 * miss on p. 8 was (`through`): the light pours through them both. There is
 * no beta burst, which on p. 2 took the salaryman.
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
> crossing | WS salaryman(tired, text, phone, right, walk, @l) + truck(lights, far, @0.7) | | bleed-t
NARR: Sakuragi. Monday, 1:50 a.m.
--- 30%
> cab | CU hamada(tired, wheel, front) | | 55% dashclock=01:50@0.462,0.231*0.18
TAG: Hamada Tetsuo, 48. Driver.
SFX (small): PIPPO PIPPO
> crossing | MS salaryman(neutral, text, phone, right) | | 45%
--- 32%
> crossing | WS salaryman(shock, text, phone, front) | beta
SFX: FWOOM

=== PAGE 3
--- 28%
> crossing | WS | | 42%
> crossing | MS hamada(bowed, bow, left) | | 58%
HAMADA: Sorry for the trouble.
--- 22%
> waiting-room | MS salaryman(shock, idle, right, @l) + goddess(happy, text, phone, left, @r) | sparkle | borderless
GODDESS: Welcome, Chosen One!
--- 34%
> cab | CU hamada(tired, text, phone, front) | | 36%
SND: buzz
> black | | | 64%
SYSTEM: From: Head Office (Goddess) / That's 1,040 for 1,040!! / You never even LOOK at them. / That's why you're my best!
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
> konbini | MS hamada(tired, away, walk, fg) + kyoko(ache, cheek, left)
KYOKO (whisper, small, @0.26,0.22): ...I want to go somewhere it doesn't hurt.
SFX (small, over, @0.27,0.245): PIN-PON

=== PAGE 5
--- 34%
> konbini-out | WS | | bleed-t
--- 30%
> cab | MS hamada(tired, eat, onigiri, front) | | 45%
SFX (small): KRK
> cab | CU hamada(ache, cheek, left, three-quarter) | | 55%
SFX (small, @0.22,0.2): THROB
--- 36%
> cab | CU hamada(neutral, hold, paper, front) | | dashclock=03:00@0.8,0.9
NARR: 3:00 a.m.
SFX: JI-JI-JI-JI

=== PAGE 6
--- 46%
> cab | MS hamada(neutral, hold, folded, front) | | bleed-t
SYSTEM: REBIRTH ORDER / TANABE KYOKO, 34 / Reborn as: HERO / Usually found: Sakuragi crossing, 05:40 / Due: FRI 24:00 / - - - - - - - - - - - - - - - - / THE WISH:
> white | CU kyoko(neutral, front) | | inset-tr 30%
--- 22%
> cab | CU hamada(tired, hold, folded, front) | | 40%
> cab | MS hamada(neutral, hold, folded, front) | | 60% insert
--- 32%
> crossing-dawn | WS kyoko(tired, coat, bag, right, walk, @l) + truck(dark, far, @0.62) | | bleed-b
NARR: 5:40 a.m.

=== PAGE 7
--- 26%
> crossing-dawn | MS kyoko(neutral, coat, bag, right, three-quarter) | | 50%
> crossing-dawn | MS kyoko(neutral, coat, bag, left, three-quarter) | | 50%
--- 30%
> cab | CU hamada(focus, wheel, front) | | 60% dashclock=05:40@0.465,0.231*0.18
SFX (small): PIPPO PIPPO
> cab | ECU hamada(focus, front) | | 40%
SFX: KACHI
--- 44%
> crossing-dawn | MS kyoko(shock, coat, bag, away) + truck(lights, mid, @kyoko) | | bleed-b beam glare
SFX (@tr): VRRRM

=== PAGE 8
--- 56%
> crossing-dawn | WS kyoko(shock, coat, bag, away, @c) + truck(lights, near, @kyoko) | | bleed-t beam glare through=kyoko
--- 20%
> crossing-dawn | WS kyoko(shock, coat, bag, front, @l)
--- 24%
> cab | CU hamada(shock, wheel, front) | | 60% dashclock=05:41@0.472,0.231*0.18
> cab | ECU hamada(dead, front) | | 40%

=== PAGE 9
--- 44%
> cab | CU hamada(shock, text, phone, front) | | 36%
SND: buzz
> black | | | 64%
SYSTEM: From: Head Office (Goddess) / MISSED?? / If they SEE it coming, it can't take them! / Miss Friday and at midnight the truck comes for YOU! / From wherever you're not looking! / Nobody ever sees it coming. / (Anyone in its way goes too!)
--- 24%
> cab | ECU hamada(dead, text, phone, front) | | 35%
> crossing-dawn | WS kyoko(shock, coat, bag, right, @l) + hamada(tired, left, walk, @r) | | 65%
--- 32%
> crossing-dawn | ECU kyoko(shock, coat, right) | | bleed-rb

=== PAGE 10
--- 42%
> crossing-dawn | MS kyoko(neutral, coat, bag, right) + hamada(neutral, left, fg) | | bleed-t
KYOKO: ...Salmon onigiri. Hot green tea. No bag?
--- 24%
> crossing-dawn | CU hamada(shock, front) | | 40%
> crossing-dawn | CU kyoko(neutral, coat, right) | | 60%
KYOKO: Every night. Two-fourteen. Eight years.
--- 34%
> crossing-dawn | MS hamada(neutral, front) | | 30% insert=chest zoom=1.8
> crossing-dawn | CU kyoko(neutral, coat, right, three-quarter) | | 35%
KYOKO: Is that... the isekai truck?
> crossing-dawn | MS hamada(bowed, bow, left) | | 35%
HAMADA: ...Yes. Sorry for the trouble.

=== PAGE 11
--- 24%
> crossing-dawn | CU kyoko(neutral, coat, hold, folded, right)
SYSTEM: Reborn as: HERO
--- 22%
> crossing-dawn | ECU kyoko(blush, coat, right) | | 34%
> footbridge | WS | | 33%
> crossing-dawn | CU kyoko(ache, cheek, coat, right) | | 33%
--- 30%
> crossing-dawn | CU kyoko(neutral, coat, right) | | 50%
KYOKO: I have a dentist appointment.
KYOKO: Saturday. Ten o'clock.
> crossing-dawn | CU hamada(tired, left) | | 50%
HAMADA: It's due Friday.
--- 24%
> crossing-dawn | WS hamada(tired, hold, folded, right, three-quarter, @c, near) + kyoko(neutral, coat, bag, right, walk, far, @r) | | bleed-b
KYOKO: I waited three months for it.

=== PAGE 12
--- 26%
> konbini | MS onebeer(tired, idle, right, @l) + kyoko(neutral, left, @r) | | 55% can@0.49,0.99*1.2 can@0.56,1*1.2
NARR: Tuesday, 3:00 a.m.
TAG: One Beer. One can, every night.
SFX (small): KON
> konbini | CU kyoko(shock, left) | | 45%
SFX (small, @tl): ...KON
KYOKO (@tr): ...Welcome.
--- 26%
> crossing | MS kyoko(neutral, right, fg) + truck(lights, mid, @0.7) | | 42% beam
SFX (small): DORORORO
> crossing | MS kyoko(neutral, collar, right, three-quarter) + onebeer(tired, right, three-quarter) | | 58%
KYOKO: Look both ways, Mr One Beer.
--- 26%
> crossing | WS kyoko(neutral, collar, right, three-quarter, walk, @l) + onebeer(tired, right, walk, @c) + truck(lights, mid, @0.8) | | bleed-lr
--- 22%
> crossing | CU kyoko(cold, right, three-quarter) | | 58%
> cab | CU hamada(tired, wheel, front) | | 42% dashclock=03:00@0.464,0.231*0.18
SFX (small): DORORORO

=== PAGE 13
--- 30%
> crossing-dawn | MS kyoko(smile, coat, kneeling, left) | | 45% cat@0.22,1*1.3
SFX (small): mew
> crossing-dawn | WS kyoko(smile, coat, raise, right, @l) + truck(dark, far, @r) | | 55%
NARR: 5:40 a.m.
KYOKO (@0.42,0.86): Morning!
--- 40%
> footbridge | WS kyoko(ache, coat, cup, tea, right, @c) | | bleed-lr
--- 30%
> cab | CU hamada(ache, cheek, left, three-quarter) | | bleed-b
SFX (small, @0.2,0.25): THROB

=== PAGE 14
--- 18%
> konbini-out | WS kyoko(neutral, coat, cup, tea, right, @l) + hamada(tired, left, @r) | | bleed-t
NARR: Wednesday, 4:00 a.m.
--- 26%
> konbini-out | CU kyoko(neutral, coat, cup, tea, right) | | 40%
KYOKO: Did I ask to go?
> konbini-out | CU hamada(tired, hold, folded, left) | | 60%
HAMADA: They all said it out loud. Nobody answered.
--- 32%
> konbini-out | MS kyoko(neutral, coat, reach, right) + hamada(tired, hold, folded, left) | | 45%
HAMADA: The bottom half isn't the driver's business.
> black | | | 55%
SYSTEM: From: Head Office (Goddess) / Miss Friday and at midnight the truck comes for YOU! / From wherever you're not looking!
--- 24%
> konbini-out | CU hamada(tired, left) | | 40%
HAMADA: ...Nobody ever sees it coming.
> konbini-out | MS kyoko(neutral, coat, cup, tea, right, three-quarter) | | 28%
> konbini-out | MS kyoko(smile, coat, cup, tea, left, three-quarter) | | 32%
KYOKO: I do.

=== PAGE 15
--- 26%
> konbini-out | MS kyoko(neutral, coat, cup, tea, right) + hamada(tired, left) | | 62%
KYOKO: If it's so nice over there, why haven't you gone?
> konbini-out | CU hamada(tired, cheek, left) | | 38%
--- 28%
> konbini-out | CU kyoko(cold, coat, cup, tea, right, three-quarter) | | 50%
KYOKO: What people do isn't my business.
> konbini-out | CU hamada(neutral, left) | | 50%
HAMADA: ...What's good about it? Here.
--- 22%
> lift | WS young(tired, floor, front) | | borderless 36%
> konbini-out | MS kyoko(smile, coat, count, right) | | 64%
KYOKO: ...My regulars.
KYOKO: Gum Taxi. One Beer.
> konbini | CU onebeer(smile, idle, right) | | inset-tr 28%
--- 24%
> konbini-out | MS kyoko(smile, coat, count, right) | | 45%
KYOKO: Exam Girl. The cat.
> konbini-out | MS kyoko(smile, coat, count, right) | | 55% bleed-rb zoom=0.8
KYOKO: ...Mr Salmon.

=== PAGE 16
--- 36%
> konbini | MS hamada(neutral, right, @l) + kyoko(ache, cheek, left, @r) | | bleed-t
NARR: Thursday, 2:14 a.m.
--- 30%
> konbini | MS kyoko(neutral, front) | | 45% insert=chest
> konbini | CU kyoko(ache, cheek, left) | | 55%
--- 34%
> konbini | CU hamada(neutral, right) | | 50%
HAMADA: ...Good evening, Tanabe-san.
> konbini | CU kyoko(blush, left) | | 50%
SFX (small, @tl): CHARIN
KYOKO (@0.68,0.15): ...Welcome.

=== PAGE 17
--- 26%
> crossing-dawn | MS kyoko(neutral, coat, bag, right) + hamada(neutral, hold, folded, left) | | 45%
NARR: Thursday, 5:40 a.m.
> crossing-dawn | CU kyoko(neutral, coat, right) | | 55%
KYOKO: Show me the bottom half.
KYOKO: I want to know what I said.
--- 24%
> crossing-dawn | MS hamada(neutral, hold, paper, left) | | insert
--- 26%
> crossing-dawn | CU hamada(neutral, hold, paper, front)
SYSTEM: THE WISH: / I want to go somewhere it doesn't hurt.
--- 24%
> crossing-dawn | CU hamada(sad, hold, paper, front) | | 45%
> crossing-dawn | CU kyoko(neutral, coat, right) | | 55%
KYOKO: ...I said that?

=== PAGE 18
--- 44%
> crossing-dawn | MS kyoko(happy, cheek, coat, right) | | bleed-t
KYOKO (shout): My TOOTH.
KYOKO: That was my TOOTH.
--- 28%
> crossing-dawn | CU kyoko(happy, cheek, coat, right) | | 55%
KYOKO: Three nights, no sleep. A face like a melon.
> crossing-dawn | CU kyoko(smile, coat, right) | | 45%
KYOKO: A whole other world. For a molar.
--- 28%
> crossing-dawn | CU hamada(smile, hold, paper, left)

=== PAGE 19
--- 34%
> crossing-dawn | MS kyoko(happy, cheek, coat, right) + hamada(smile, hold, paper, left)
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
--- 38%
> konbini | MS hamada(tired, text, phone, fg) + kyoko(ache, cheek, left) | | borderless
HAMADA (@tl): No bag.
KYOKO (whisper): ...I want to go somewhere it doesn't hurt.
--- 24%
> crossing-dawn | CU kyoko(neutral, coat, right) | | 50%
KYOKO: ...You were buying salmon.
> crossing-dawn | CU hamada(dead, left) | | 50%
HAMADA: I was right there.
--- 24%
> crossing-dawn | WS kyoko(shock, coat, bag, right, @l) + hamada(tired, away, walk, far, @r) | | bleed-b
KYOKO (shout, @tl): It was just a TOOTH!

=== PAGE 21
--- 24%
> flat | WS hamada(tired, nocap, seiza, hold, paper, right, @l) | | bleed-t shoebox=open@hamada papers=24@0.62,0.97
NARR: Friday. Dawn.
--- 22%
> flat | MS hamada(tired, nocap, seiza, hold, paper, right) | | 34% insert papers=60@0.5,1
SYSTEM: I want to go somewhere nobody's disappointed in me. / Answered by: —
> flat | MS hamada(tired, nocap, seiza, hold, paper, right) | | 33% insert papers=90@0.5,1
SYSTEM: Somewhere nobody knows me. / Answered by: —
> flat | MS hamada(sad, nocap, seiza, hold, paper, right) | | 33% insert papers=120@0.5,1
SYSTEM: Somewhere I'm good at something. / Answered by: —
--- 13%
> white | | |
SYSTEM: Somewhere quiet. / Answered by: —
> white | | |
SYSTEM: Anywhere but here. / Answered by: —
> white | | |
SYSTEM: Somewhere warm. / Answered by: —
> white | | |
SYSTEM: Somewhere I can sleep. / Answered by: —
> white | | |
SYSTEM: Somewhere I matter. / Answered by: —
> white | | |
SYSTEM: Somewhere with Mum. / Answered by: —
--- 15%
> white | | |
SYSTEM: Answered by: —
> white | | | under
SYSTEM: Answered by: —
> white | | |
SYSTEM: Answered by: —
> white | | | under
SYSTEM: Answered by: —
> white | | |
SYSTEM: Answered by: —
> white | | | under
SYSTEM: Answered by: —
> white | | |
SYSTEM: Answered by: —
> white | | | under
SYSTEM: Answered by: —
> white | | |
SYSTEM: Answered by: —
> white | | | under
SYSTEM: Answered by: —
> white | | |
SYSTEM: Answered by: —
> white | | | under
SYSTEM: Answered by: —
--- 26%
> flat | WS hamada(sad, nocap, floor, cheek, right, @c) | | bleed-b papers=160@hamada
SYSTEM: I want to go somewhere it doesn't hurt. / Answered by: —

=== PAGE 22
--- 26%
> crossing-dawn | WS kyoko(neutral, coat, bag, away, @l) | | bleed-t
NARR: Friday, 5:40 a.m.
--- 24%
> konbini | MS kyoko(neutral, look-back, left) | | 55%
NARR: 11:30 p.m.
SFX (small, @r): PIN-PON
> konbini | MS hamada(neutral, right, @l) + kyoko(shock, left, @r) | | 45%
KYOKO: You're early.
--- 22%
> konbini | MS hamada(neutral, right) | | 45%
HAMADA: Tanabe-san.
> konbini | CU hamada(neutral, right) | | 55%
HAMADA: Does it hurt?
--- 28%
> konbini | CU kyoko(sad, left) | | 50%
KYOKO: ...Yes.
> konbini | CU hamada(neutral, right) | | 50%
HAMADA: After ten tomorrow, it won't.

=== PAGE 23
--- 22%
> konbini | MS hamada(neutral, deep-bow, cap, nocap, right) | | 50%
> konbini | CU kyoko(neutral, show, onigiri, left) | | 50%
--- 32%
> crossing | WS hamada(tired, left, @c) + truck(dark, far, @r) | | bleed-lr
HAMADA (thought): Somewhere it doesn't hurt.
--- 20%
> konbini | MS kyoko(neutral, hold, onigiri, away) | | 40% clock=23:59@0.8,0.25
NARR: 11:59 p.m.
> crossing | CU hamada(tired, cheek, left) | | 60%
HAMADA (thought): ...I just won't look.
--- 26%
> crossing | WS hamada(tired, cheek, left, @c) + truck(lights, far, @r) | | bleed-b beam glare shadow=hamada
NARR: 12:00 a.m.
SFX: KACHIN

=== PAGE 24
--- 22%
> cab | WS | | bleed-t dashclock=00:00@0.535,0.925*2.2
SFX: DRRRN
--- 30%
> crossing | WS hamada(tired, left, @c) + truck(lights, far, @0.85) | | zoom=0.6 beam
--- 20%
> crossing | CU hamada(squint, left) | | light=r glare
--- 28%
> konbini | WS kyoko(panic, onigiri, right, three-quarter, run) | | 50%
> konbini | | | 50%
SFX (huge): PIN-PON

=== PAGE 25
--- 22%
> crossing | MS kyoko(focus, collar, right, profile) + hamada(squint, left, profile)
--- 24%
> crossing | MS kyoko(fg) + hamada(squint, front) + truck(lights, far, @0.85) | | 30% light=far beam glare
> crossing | MS kyoko(fg) + hamada(squint, front) | dark | 30%
> crossing | MS kyoko(focus, collar, right, three-quarter) + hamada(fg) + truck(lights, near, low, @kyoko) | | 40% beam glare
--- 28%
> crossing | CU kyoko(focus, collar, right) | | 40%
KYOKO: Hamada-san.
> crossing | CU hamada(squint, left) | | 60% shade=hamada
HAMADA: Go back, Tanabe-san. ...It's not your business.
--- 26%
> crossing | ECU kyoko(focus, right) | | 40%
KYOKO: Watch my back.
> crossing | ECU hamada(squint, left) | dark | 60% bleed-rb shade=hamada

=== SPREAD 26-27
--- 100%
> crossing | MS kyoko(focus, collar, right, three-quarter) + hamada(fg) + truck(lights, near, low, @kyoko) | | 50% bleed beam glare through
> crossing | MS kyoko(focus, right, fg) + hamada(focus, left, three-quarter) | | 50% bleed light=b beam through

=== PAGE 28
--- 40%
> crossing | WS kyoko(shock, collar, right, @l) + hamada(shock, left, @r) | | bleed-t
NARR: 12:01 a.m.
--- 24%
> crossing | MS kyoko(sad, idle, right) + hamada(sad, left)
--- 36%
> crossing | CU hamada(sad, front) | | 55%
HAMADA: ...Sorry for the trouble.
> crossing | CU kyoko(sad, right) | | 45%
KYOKO: ...Mm.

=== PAGE 29
--- 40%
> konbini-out | WS kyoko(neutral, offer, onigiri, right, @l) + hamada(tired, rest, kerb, left, @r) | | bleed-t
KYOKO: You left this.
--- 28%
> konbini-out | CU hamada(squint, eat, onigiri, left)
--- 32%
> konbini-out | WS kyoko(neutral, rest, kerb, right, @l) + hamada(tired, eat, onigiri, kerb, left, @r) | | 55%
> konbini-out | MS hamada(shock, eat, onigiri, kerb, left) | | 45% bleed-rb
SND: buzz
SFX: BZZT

=== PAGE 30
--- 44%
> black | | | 62% bleed-t
SYSTEM: From: Head Office (Goddess) / You LOOKED at her?? / A driver who looks is no use to me. / No wish on file for you, so: retired! / Thanks for 20 yrs! / (Pension paid in your next life!)
> konbini-out | CU hamada(shock, text, phone, left) | | 38% bleed-t
--- 22%
> konbini-out | MS kyoko(neutral, rest, kerb, right) + hamada(dead, text, phone, kerb, left)
HAMADA: ...I'm unemployed.
--- 34%
> konbini-out | CU hamada(squint, eat, onigiri, front) | | 45%
> konbini-out | CU kyoko(smile, right) | | 55%
KYOKO: Dentist's open Saturdays.

=== PAGE 31
--- 30%
> dentist | WS hamada(neutral, coat, seat, right, @c) | | bleed-t 62%
NARR: Saturday, 10:00 a.m.
> dentist | CU kyoko(panic, seat, left) | | 38% chair@kyoko
SFX: KYUIIIN
--- 36%
> dentist | MS hamada(neutral, coat, seat, hold, paper, right) | | 40%
> dentist | MS hamada(neutral, coat, seat, hold, paper, right) | | 60% insert
SYSTEM: NEW PATIENT / Name: Hamada Tetsuo / Reason for visit: It hurts.
--- 34%
> dentist | CU hamada(neutral, hold, folded, front) | | 60%
SYSTEM: Next available: / March 3, 10:00
> dentist | ECU hamada(neutral, front) | | 40% bleed-rb

=== PAGE 32
--- 28%
> crossing-dawn | WS kyoko(smile, coat, cup, tea, right, @l) + hamada(neutral, nocap, vest, cup, tea, right, three-quarter, @c) | nosign | bleed-t
NARR: Monday, 5:40 a.m.
--- 16%
> crossing-dawn | MS hamada(neutral, nocap, vest, front) | | 34% insert=chest
SYSTEM: HAMADA (TRAINEE)
> crossing-dawn | CU kyoko(neutral, coat, right, three-quarter) | | 33%
> crossing-dawn | CU kyoko(neutral, coat, left, three-quarter) | | 33%
--- 14%
> crossing-dawn | CU hamada(focus, nocap, vest, right, three-quarter) | | 25%
> crossing-dawn | CU hamada(focus, nocap, vest, left, three-quarter) | | 25%
> crossing-dawn | CU hamada(focus, nocap, vest, right, three-quarter) | | 25%
> crossing-dawn | CU hamada(focus, nocap, vest, left, three-quarter) | | 25%
--- 18%
> crossing-dawn | MS kyoko(smile, coat, right, look-back, walk) | nosign
KYOKO: Hamada-san. It's green.
--- 24%
> crossing-dawn | WS hamada(smile, nocap, vest, walk, right, @l) + kyoko(smile, coat, walk, right, @c) | nosign | bleed-lb zoom=0.7
`;
