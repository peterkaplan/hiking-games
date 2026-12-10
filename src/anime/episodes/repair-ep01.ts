/**
 * "My Skill Is Only [Repair]?!", episode 1: chapter 1, "Killed by Mistake, and
 * My Skill Is [Repair]?", in anime form. A faithful adaptation of the agreed
 * book `repair-ch01` (src/anime/manga/harem/ch01.ts, its panel script
 * ch01-script.md, the pages in out/manga/repair-ch01/pages/): every beat in
 * order, every line, caption and window word for word, the king's "Throw him
 * out." The producer's note and the series' screen direction are in
 * src/anime/STORY.md.
 *
 * NOT YET ON VIDEO. Names used here as the manga page writes them that the
 * video DSL does not take yet:
 * - `flashback` (the copier memory, 17.1): the video parser warns and ignores
 *   it; the shot carries the video's own `dark` meanwhile.
 * - `beta` (Takeru's armor, 8.4) and `gloomlines` (2.3, 11.3): read by the
 *   parser, drawn only on the page.
 * - `godrays` (the last shot): drawn on video only on the `cathedral` set.
 * - The page's bakery board (15.1, a plain `SYSTEM:` on the set): video
 *   draws a plain window and plaques it "Status" by its rows.
 * - The page's truck is a vehicle on `crossing` (`truck(lights, mid, @0.62)`),
 *   which video cannot place; the hook uses the video's `truck` set, whose
 *   truck comes down the lane at the lens.
 * Sounds cued here that scripts/voice.cjs has no entry for yet (each needs a
 * line in its SOUNDS table, made locally or bought with the producer's
 * sign-off): horn, brakes, gasp-man, flip, gulp, whoosh, murmur, shine, blip,
 * snicker, laughter, coins, clank, rain (a bed), stomach, clatter, tap, vwoom,
 * tink. The mix also lays its own DING under every `SYSTEM (status)` window,
 * Kaito's F-rank one included, where the page has only "blip"; a script cannot
 * stop that yet.
 *
 * Logline: Office worker Kaito Mizuno is killed by a goddess's mistake and
 * summoned to a royal court, where all he wants is a place; but his one skill,
 * [Repair], is ranked F, and the king throws him out like junk. The irony: on
 * the castle's own junk heap he finds that [Repair] restores anything, so the
 * thing the castle threw away was the strongest man in the room.
 *
 * Beats (the chapter's own, ch01-script.md):
 * HOOK         At 2 a.m., on his way back to fix the office copier, Kaito is
 *              hit by a truck.
 *   BUT
 * PRESSURE     he wakes in a white void, and the goddess Aria's list says he
 *              was due to die of old age at 82. To hush it up she gives him a
 *              cheat skill and drops him through a summoning circle; he lands
 *              in a throne room beside a high-school boy, and the king summoned
 *              only one hero.
 *   THEREFORE
 * TURN         the two are appraised: Takeru is [Hero] Rank S, Kaito only
 *              [Repair] Rank F. The court laughs, the king throws him out with
 *              three copper coins, the doors slam, and bread costs five.
 *   THEREFORE
 * ACTION       broke and soaked by the castle's junk heap, he does what he has
 *              always done: a broken sword lands at his feet, he lays his hand
 *              on the break, and he presses YES on [Repair].
 *   BUT
 * PAYOFF       the junk becomes Dragonslayer Gram, Rank LEGENDARY, and a tap
 *              with it splits iron.
 *   THEREFORE
 * CLIFFHANGER  he opens his skill and reads that [Repair] restores ANYTHING to
 *              its original state, walks out of the alley, and asks the castle
 *              that threw him away: "...Anything?"
 *
 * How it was adapted. Narration boxes are Kaito's voice-over (`KAI (v.o.)`);
 * his free-lettered thought is `KAI (thought)`. Every sound word is a `SND:`
 * cue; only seven are also lettered, where a viewer with the sound off would
 * miss the event without it: HONNNK (the hook's first words), CRASH, GULP!!,
 * HAHAHAHA, GRRRUMBLE, VWOOOOM and SHING!!. Silent panels are silent shots.
 * The CRASH is its own half-second shot on the truck's lights before the
 * phone: lettered over the insert it covered the boss's message.
 * Time is compressed as anime adaptations do it: panels that follow on in one
 * place are played as one shot, the action carried by chains of faces and
 * gestures. Merged this way: 1.1 and 1.2 (a punch-in on the turn); 2.2 and
 * 2.3; 3.1 and 3.2 (a two-shot, the scroll lifted as he speaks); 4.3 and 4.4
 * (a two-shot: her fingertip is seen giving the skill, a house rule); 7.2 and
 * 8.1 (both the king's lines); 13.1 and 13.2; 15.1 and 15.2 (the coins in his
 * hand under the bakery's board); 15.4 and 15.5; 16.3 and 16.4; 20.3 and 20.4.
 *
 * Where the engine made the staging differ:
 * - The floor circle spans every standing figure, and a timed circle fades
 *   every figure in. So in the void Kaito stands in it alone (5.3) and Aria's
 *   "Bye-bye!" is her own shot, burning out to white; in the throne room the
 *   wide holds the two men and the court, the circle lights and they come into
 *   being in its pillar, and the king, who would have stood inside the ring,
 *   is first seen in his own shot ("...Two?").
 * - The doors slam with a guard seen in silhouette through the gap shutting
 *   them (house rule: a door that shuts has someone seen shutting it).
 * - There is no hand insert on video: the coins are held in a hand in medium
 *   shot (12.3, 15.2, 23.1), and so are the sword's hand panels (17.2, 18.1,
 *   23.2).
 * - A seated or crouched figure (`floor`, `seat`, and `hug`, which crouches)
 *   drops out of a medium shot on video, and a kneeling `fg` figure out of
 *   the frame: the medium shots of 2.3, 9.3, 14.3, 21.4 and 22.2 stand him
 *   (14.3 is a close-up), and the slam (13.3) is over his standing shoulder.
 * - The phone and the list are inserts seen `view=low`: seen from above they
 *   fill the frame and their first rows sit under the title band.
 * - `takes-sword-broken` is read by stage.ts as taking a plain `sword` (it
 *   splits the name at its first hyphen), so the broken sword is already in
 *   his hand at the cut of 16.3.
 * - The house limits (three named characters, one location) give way to the
 *   producer's "re-create that exactly".
 *
 * Screen direction, as the chapter's: in the void Kaito left, Aria right; in
 * the throne room the circle left and the throne right, Kaito and Takeru
 * facing right toward the king, Takeru on Kaito's right; outside, the doors
 * and the junk heap are on the right and Kaito faces right toward them.
 */
export const REPAIR_EP01 = `TITLE: My Skill Is Only [Repair]?!
EPISODE: 1
HANDLE: @gachascope
HOOKLINE: Killed by Mistake, and My Skill Is [Repair]?
STYLE: print

CAST kai = Kaito, kaito
CAST ari = Aria, goddess
CAST kng = King Albrecht, king
CAST tkb = Takeru, heartthrob
CAST tak = Takeru, takeru
CAST nob = Noble, duke
CAST lady = Lady, villainess
CAST grd = Guard, knight
CAST gd2 = Guard, knight
CAST srv = Servant, janitor

## HOOK
> truck | WS kai(neutral>shock@0.35, text, phone, front, @l, hop@0.35, tremble@0.6) | shake@0.35, punch-in@0.9 | 2.0
SND: horn
SND: brakes +0.6
SFX: HONNNK
KAI (v.o.) [flat; weary]: I'm Kaito Mizuno. Office worker.

> truck | CU | flash, impact, shake | 0.5
SND: crash
SFX: CRASH

> crossing | CU | shake | object=phone:thread:cracked on=road view=low time=night | 2.4
SYSTEM: From: Chief / 02:07
SYSTEM: Copier's jammed again. Fix it before the 7:00 meeting.

## PRESSURE
> white | WS kai(out>shock@0.4, floor, right, @l, hop@0.4) | zoom-in | 1.0
SND: gasp-man +0.4

> white | MS kai(shock>grief@0.5, clutch>idle@0.5, chin-down, right) | gloomlines | 2.0
KAI (thought) [mumbling; deadpan]: ...I'll be late for the meeting.

> white | MS ari(smile>laugh@0.3, idle>raise@0.3, left, @r, hop@0.3) + kai(neutral, fg, @l) | sparkle | 2.4
TAG: Aria [Goddess]
ARI [bubbly; beaming]: Welcome, Grandpa! What a long, full life!

> white | MS kai(neutral>cold@0.2, idle>point@0.25, right, @l) + ari(laugh>smile@0.85, raise>read@0.85, paper, left, @r) | | 1.4
SND: flip +0.85
KAI [flat; deadpan]: ...I'm 28.

> white | CU | | object=sheet on=floor view=low | 1.8
SYSTEM: Souls Due Today / Kaito Mizuno, 82 / Cause: old age

> white | CU ari(smile>dead@0.1, read, paper, left, hop@0.1) | snap-zoom@0.1 | 0.9
SND: gulp
SFX: GULP!!

## PRESSURE: OOPSIE
> white | MS ari(dead>laugh@0.15, read>raise@0.15, left, @r, hop@0.15) + kai(cold, fg, @l) | sparkle | 1.1
ARI [giggly; airy]: Oopsie!

> white | MS kai(cold>fury@0.1, idle>collar@0.2, right, lunge@0.1) + ari(laugh>terror@0.25, left, struggle@0.3) | shake@0.3 | 1.1
SND: shove +0.3
KAI [shouting; outraged | OOPSIE?!?!]: OOPSIE?!

> white | MS ari(terror>panic@0.1>smile@1.15, shield>point@1.15, left, @r, tremble, lunge@1.15) + kai(fury>shock@1.3, right, @l, recoil@1.3) | sparkle | 1.8
SND: ding +1.3
ARI [stammering; panicked]: I c-can fix this!

> white | MS ari(smile>happy@0.3, idle>pray@0.2, left, hop@0.3) | sparkle | 2.4
ARI [sweet; wheedling]: A cheat skill! Just... keep this between us?

> white | MS kai(shock>cold@0.2, idle>proffer@0.4, right) | | 1.9
KAI [deadpan; businesslike]: Can I get that in writing—

> white | WS kai(cold>shock@0.1>terror@0.4, proffer>reach@0.4, right, @c, hop@0.1, struggle@0.5) | magic-circle, shake@0.1 | 1.0
SND: whoosh +0.1

> white | MS ari(happy>laugh@0.2, pray>wave@0.2, left) | sparkle, whiteout | 1.3
ARI [cheery; relieved]: Perfect timing! Bye-bye!

## PRESSURE: TWIST, TWO SUMMONED
> throne-room | WS kai(shock, front, @l, tremble@1.4) + tkb(shock>laugh@1.8, front, @c) + crowd(shock) | magic-circle@0.1, flash | 2.1
SND: murmur
KAI (v.o.) [dry; flat]: I wasn't the only one summoned.

> throne-room | MS kai(shock, right, @l) + tkb(shock>laugh@0.2, idle>pump@0.3, left, @r, hop@0.3) + crowd(shock) | magic-circle | 1.3
TKB [ecstatic; shouting | No way... ISEKAI!!!]: No way... ISEKAI!!

> throne-room | MS kng(shock>laugh@0.85, idle>count@0.2>point@0.85, left) | | 2.8
TAG: King Albrecht III [King]
KNG [baffled; slow]: ...Two?
KNG [booming; greedy]: Well? Which of you is my hero?

## TURN: APPRAISAL
> throne-room | MS tkb(laugh, idle>raise@0.3, right) | | 1.0
TKB [cocky; shouting]: Status, OPEN!

> throne-room | MS tkb(laugh>happy@0.4, raise, right) | sparkle | 1.6
SYSTEM (status): Status / Takeru Kurogane, 17 / [Hero] Rank S

> throne-room | MS tak(happy>laugh@0.2, idle>raise@0.2, front, hop@0.2) | beta, sparkle, flash | 0.8
SND: shine

> throne-room | WS nob(happy, idle>raise@0.1, @l) + tak(laugh, idle>strike@0.1, @c) + lady(happy, idle>wave@0.1, @r) | | 0.8
SND: cheer

> throne-room | MS kng(laugh, idle>cup@0.1, left) | | 0.6

> throne-room | MS kai(sad, right, @l) + tak(smirk, idle>point@0.3, left, @r) | | 1.5
TAK [smug; mocking]: Your turn, old man.

> throne-room | MS kai(sad>panic@0.1, idle>raise@0.3, right) | | 1.1
KAI [hesitant; awkward]: ...Status... open?

> throne-room | MS kai(panic>neutral@0.3, raise, right) | | 1.6
SND: blip
SYSTEM (status): Status / Kaito Mizuno, 28 / [Repair] Rank F

> throne-room | WS nob(happy>shock@0.15, @l) + kng(laugh>shock@0.15, left, @c) + lady(happy>shock@0.15, @r) | | 0.6

> throne-room | MS kai(neutral>dead@0.2, raise>show@0.2, front) | | 0.6

> throne-room | MS tak(smirk>laugh@0.1, idle>muffle@0.1, left, tremble) | | 0.6
SND: snicker

## TURN: DOWN, THROWN OUT
> throne-room | WS nob(laugh, idle>point@0.1, @l) + tak(laugh, @c, tremble) + lady(laugh, idle>ohoho@0.2, @r) | shake | 2.3
SND: laughter
SFX: HAHAHAHA
NOB [jeering; loud]: A tinker!
LADY [shrill; mocking]: Fix my chamber pot!

> throne-room | MS kng(laugh, idle>strike@0.1, left) | shake@0.2 | 0.7
SND: thump

> throne-room | CU kai(dead>grief@0.2, chin-down, right) | gloomlines | 0.7

> throne-room | MS kng(laugh>smirk@0.2, strike>wave@0.3, left) | | 1.3
KNG [lazy; dismissive]: Throw him out.

> throne-room | MS kai(grief>neutral@0.2, idle>raise@0.3, right) | | 1.6
KAI [polite; deadpan]: ...Is there severance pay?

> throne-room | MS kng(smirk>laugh@0.2, idle>offer@0.15, drops-coins@0.45, left) | | 0.7

> throne-room | MS kai(neutral>shock@0.2, idle>hold@0.1, takes-coins@0.2, right) | | 0.7
SND: coins

> throne-room | MS kai(sad, hold, coins, right, @l) + tak(laugh, left, @r, loom@0.4) | | 1.9
TAK [mocking; sing-song]: Go fix yourself a new life.

> throne-room | MS grd(cold, idle>grab@0.1, right, @l) + kai(terror, @c, struggle) + gd2(cold, idle>grab@0.1, left, @r) | shake | 0.8
SND: clank

## TURN: DOWN, THE RAIN
> doors | WS kai(terror, floor, idle>reach@0.5, right, @l, cower@0.15) + grd(cold, idle>push@0.05, left, @r, lunge@0.05) | | 1.4
SND: rain
SND: shove +0.1
KAI [shouting; desperate]: W-wait—!

> doors | WS kai(terror, reach, fg, @l) + grd(cold, push, front, silhouette) | shut@0.4, shake@0.4 | 1.1
SND: slam +0.4

> doors | WS kai(terror>grief@0.3, reach>hug@0.3, floor, @c) | closed, zoom-out | 0.9

> throne-room | WS nob(happy>laugh@0.1, idle>raise@0.1, @l) + tak(laugh, idle>raise@0.1, @c) + lady(happy>laugh@0.1, idle>raise@0.1, @r) | | 1.3
SND: cheer
NOB [toasting; roaring]: To the HERO!

> doors | CU kai(sad>grief@0.3, chin-down) | closed | 0.7

> town-street | MS kai(tired>sad@0.4, idle>hold@0.5, coins, right) | | 1.6
SYSTEM: Bakery / BREAD — 5 copper

> town-street | MS kai(sad>wince@0.15, hold>clutch@0.15, right, tremble@0.2) | shake@0.15 | 0.9
SND: stomach
SFX: GRRRUMBLE

> alley-rain | WS kai(grief>shock@0.55, seat, right, @l) | | 1.0
SND: creak +0.5

## ACTION
> alley-rain | WS kai(shock>terror@0.2, idle>shield@0.2, seat, right, @l) + srv(neutral, idle>push@0.1, left, @r, lunge@0.1) | shake@0.2 | 0.9
SND: crash

> alley-rain | CU | | object=sword-broken on=junk time=night | 0.8
SND: clatter

> alley-rain | MS kai(terror>focus@0.3>squint@0.7, shield>hold@0.3, sword-broken, kneeling, right) | | 1.1
SND: slam +0.1

> office | MS kai(squint, idle>reach@0.2, kneeling, right) | dark | flashback | 0.8

> alley-rain | MS kai(squint>focus@0.2, hold>reach@0.2, sword-broken, kneeling, right) | | 0.7

> alley-rain | MS kai(focus>dead@0.2, hold, sword-broken, kneeling, right) | | 1.8
SYSTEM (status): [Repair] / Broken sword (junk) / Repair? YES / NO

## PAYOFF
> alley-rain | MS kai(dead>focus@0.1, hold>reach@0.2, sword-broken, kneeling, right) | | 0.9
SND: tap +0.25
SYSTEM (status): YES

> alley-rain | CU kai(focus>shock@0.1, front, recoil@0.1) | | 0.6

> alley-rain | CU | repair@0.1 | object=sword-broken on=junk time=night | 1.5
SND: vwoom
SND: miracle
SFX: VWOOOOM

> alley-rain | CU | sparkle | object=sword-legendary on=junk time=night | 0.8

> alley-rain | MS kai(shock>dead@0.2, hold>show@0.5, sword-legendary, right) | | 1.6
SYSTEM (status): Repair complete. / Dragonslayer Gram / Rank: LEGENDARY

> alley-rain | MS kai(dead>focus@0.5, idle>show@0.5, right, hop@0.1) | | 0.9

> alley-rain | MS kai(focus, idle>strike@0.2, sword-legendary, right) | | 0.7
SND: tink +0.3

> alley-rain | WS kai(focus>shock@0.3, strike>idle@0.05, sword-legendary, right, @l, recoil@0.3) | slash@0.05, impact, shake | 1.0
SND: sword
SFX: SHING!!

> alley-rain | MS kai(shock>terror@0.1, idle>offer@0.1, sword-legendary, right, back, tremble) | | 0.7

> alley-rain | MS kai(terror>tired@0.2, idle>raise@0.3, right) | | 1.1
KAI [weary; flat]: ...Status, open.

## CLIFFHANGER
> alley-rain | MS kai(tired>focus@0.1, raise>point@0.2, right) | | 1.3
SYSTEM (status): Status / [Repair] Rank F

> alley-rain | MS kai(focus>dead@0.4, sword-legendary, chin-up, right) | snap-zoom@0.4 | 2.2
SYSTEM (status): [Repair] / Restores ANYTHING to its original state.

> alley-rain | WS kai(shock, fg, @l) | zoom-out | 0.9

> alley-rain | MS kai(neutral>determined@0.2, hold>clutch@0.2, coins, right) | | 0.6

> alley-rain | MS kai(determined, idle>hold@0.15, sword-legendary, right) | | 0.6

> alley-rain | WS kai(determined, sword-legendary, walk, away, @c) | zoom-in | 1.2

> town-street | WS kai(determined, sword-legendary, fg, @l) | godrays, zoom-in | 1.6
KAI [whispers; awed]: ...Anything?
`;
