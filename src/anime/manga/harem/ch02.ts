/**
 * "My Skill Is Only [Repair]?!", chapter 2: "The Crystal Ball Broke!"
 * First boarding of ch02-script.md, for the name.
 * The story, signed off 12 December 2026, is ch02-story.md; window wording follows ch01.ts.
 * After the producer read the first draw (STORY.md, "set it up before it fires"), pp. 1-2 are new
 * (the job paper, the guild, Elowen, Sarah explaining the crystal) and pp. 3-5 are the script's
 * pp. 1-3 reworked; from p. 6 on, page N here is the script's page N-2 (the notes below use the
 * script's numbers).
 *
 *   node scripts/manga-pages.cjs repair-ch02 --mode=name
 *
 * Written in before the art lands (each warns, or is drawn as a stand-in, until it does):
 * looks `bigman` (always holding `tankard`), `elowen-child`, `elowen-mother`;
 * held `crystal-old-cracked`, `crystal-clear` (Sarah's), `longbow-broken`,
 * `tankard`; the ball standing on the counter under Kaito's reaching hand,
 * `crystal=old|old-cracked|clear@kai:front` (1.1, 1.2, 1.5, 15.1, 15.3, 16.1; in front of the counter's face, which
 * would hide it; left out of the wide shots 2.1 and 13.5, where it stood in the air);
 * inserts `object=crystal:clear`, `band`, `longbow-broken`, `bow-grip:worn`
 * (thumb on) / `:carved` / `:carved:thumb` / `:fresh` (a small thumb on); the grip
 * held across a palm, `on=hands`; the `(light)` row of a status window; Sarah
 * on a mark of her own in 2.1, `@0.62`, between Kaito and Elowen.
 * The CAST line reads a look as one word (`CAST_RE` in engine/parse.ts), so until
 * it takes a hyphen the `elowen-child` and `elowen-mother` lines are a parse
 * error and the child and her mother are drawn as plain mannequins.
 * Every insert in the hall is `on=bar`, the guild counter (`on=counter` is the shop's, with a till)
 * or, where someone holds the bow, `on=hands`.
 *
 * The big man speaks as MAN: `BIG` is a reserved speaker (it letters a giant word).
 *
 * Stand-ins for what the story needs and the engine can't do:
 * - his palm on the crack (5.1): from 2.2 to 6.3 Sarah holds the ball, so on
 *   p. 5 it is in her arms and his reaching hand is laid by it.
 * - Elowen's broken bow slung on her back, and Gram's hilt in sacking over
 *   Kaito's shoulder: nothing is worn on the back. She carries the bow in her
 *   hand; Gram is not drawn (it does nothing this chapter). His road dust is not drawn.
 * - one thing in a hand at a time: where she grabs his wrist (15.1, 15.3,
 *   16.1), scrubs her eyes (13.1) or points (14.5) the bow is not drawn, and in
 *   16.2 she holds the bow with his wrist out of frame. Her thumb back on the
 *   grip out of habit (14.3) is not seen at MS.
 * - her eyes sliding to the guildmaster's door (3.5): eyes are not aimed apart
 *   from the head; the doorway behind the counter is in the set, and her line names him.
 * - pushing up his jacket sleeves (4.4): no such gesture; he reaches across the counter.
 * - the boss's shadow over him at the copier (4.3): the boss as a dark shoulder
 *   seen past (`fg`), since a shade over Kaito hid the face the caption is about;
 *   `office` stands in for the copier, as in ch01.ts, and the clock says 2 a.m.
 * - the band springing off (5.4): the flash, then the band lying on the counter
 *   (5.5, an inset). Sarah's glasses flashing: the flash lights the panel, no glint.
 * - the ale running down the big man's beard (6.4): the beard is one shape over
 *   the mouth (LIMITS.md, the beard); the tankard tipped at his lips, and GLUG GLUG.
 * - her eyes wet at the rims as she glares (7.4): one face at a time; `glare`.
 * - his tie in her fist (8.3): `collar` closes on his lapel, both side on.
 * - the cord unwinding and dropping away (p. 9): nothing draws a loose cord, only
 *   the binding of `longbow-broken`, so the cord reads by being there on pp. 7-8
 *   and gone from the whole bow on p. 10.
 * - the letters coming back stroke by stroke (10.3): `bow-grip:carved` is drawn
 *   cut and finished; the light is in the panels before it.
 * - the flashback in one frame (11.4): an object insert holds no hand and no
 *   face, so 11.4 is the child laughing with the bow in her arms and her mother
 *   beside her, the mother's hand just lifted off it (`offer`), and 11.5 the fresh
 *   grip under the small thumb, set into the corner under the mother's robe.
 * - her tears falling on the wood (12.1): not on the grip; on her face in 12.2.
 * - scarlet and shouting (13.2, 14.5): `blush` is the only face with a
 *   full blush, and its mouth is small.
 * - her head bowed over the bow (12.4, 16.1, 16.2): `chin-down` at this size
 *   shows the crown of her hair as a white dome, so her face stays level and
 *   `grief` carries it. Kaito's `chin-down` (10.4, 12.2, 14.2) draws well.
 * - scrubbing her eyes with her wrist (13.1): `weep`, both hands to the face.
 * - Sarah diving flat behind the counter and peeking over it (15.2, 15.4):
 *   `cower` behind the counter; nobody drops below it.
 * - the guild by day: `time=day` on every insert in the hall.
 */
export const REPAIR_CH02 = `TITLE: My Skill Is Only [Repair]?!
EPISODE: Chapter 2

CAST kai = Kaito, kaito
CAST sar = Sarah, sarah
CAST elo = Elowen, elowen
CAST man = Big man, bigman
CAST kid = Young Elowen, elowen-child
CAST mom = Mother, elowen-mother
CAST chf = Chief, boss

=== PAGE 1
--- 34%
> guild-hall | MS kai(shock, read, paper, right, @l) | | 62%
KAI (shout): FIFTY SILVER to fix ONE bow?!
> guild-hall | CU | | 38% object=paper on=hands time=day
SYSTEM: MEND MY BOW. / 50 SILVER.
--- 40%
> guild-hall | WS man(laugh, toast, tankard, seat, near, @0.12) + kai(determined, hold, paper, right, @0.3) + sar(neutral, left, far, @0.62) + elo(cold, hold, longbow-broken, left, near, @0.9) | | zoom=0.6
NARR (@tl): Fernwick, a frontier town. The Adventurers' Guild.
--- 26%
> guild-hall | CU kai(determined, hold, paper, right) | |
NARR: Thrown out of a castle. Three coppers left. Bread costs five.
KAI: I can fix ANYTHING. This job is MINE!

=== PAGE 2
--- 30%
> guild-hall | MS kai(neutral, hold, paper, right) + elo(cold, hold, longbow-broken, left) | |
TAG: Elowen [Elf Archer]
ELO: That's MY bow. And that job is for guild members.
--- 24%
> guild-hall | MS kai(determined, hold, paper, right) | | 55%
KAI: Then I'll join! My skill is [Repair]!
> guild-hall | CU elo(cold, left) | | 45%
ELO: Every tinker in town has [Repair].
--- 26%
> guild-hall | MS kai(determined, right) + sar(smile, left, far) | | crystal=old@kai:front
TAG: Miss Sarah [Guild Receptionist]
SAR: To join, put a hand on the crystal! It reads your skill.
--- 20%
> guild-hall | CU | | 45% object=crystal:old on=bar time=day
> guild-hall | CU sar(smile, left, far) | | 55%
SAR: Gently... it's older than my grandma.

=== PAGE 3
--- 32%
> guild-hall | MS kai(panic, reach, right, @0.4) + sar(neutral, left, far, @0.78) | | zoom=0.75 crystal=old@kai:front
SYSTEM (status): Status / Kaito Mizuno, 28 / [Repair] Rank F
SFX (small, @l): HAHAHA
NARR (@bl): Rank F. Same as the castle said.
--- 23%
> guild-hall | CU kai(focus, reach, right) | | 40% crystal=old@kai:front
NARR: Laugh all you like.
> guild-hall | MS sar(word, left, far) | | 60%
SYSTEM (status): Status / Kaito Mizuno, 28 / [Repair] Rank F / Can mend: a pot
SAR: Can mend... a pot.
--- 45%
> guild-hall | MS man(laugh, toast, tankard, seat, right) | | 34%
MAN (shout): A POT!
> guild-hall | MS kai(shock, reach, right) + sar(shock, left, far) | | 66% bleed-b crystal=old-cracked@kai:front
SYSTEM (status): Status / Kaito Mizuno, 28 / [Repair] Rank F / Can mend: a pot / a sword / a cas—
SAR: A sword? A CAS—
SFX (huge): CRACK!!

=== PAGE 4
--- 46%
> guild-hall | WS man(shock, toast, tankard, seat, near, @0.12) + kai(shock, ask, right, @0.36) + sar(shock, left, far, @0.6) + elo(cold, hold, longbow-broken, left, near, @0.9) | | bleed-t
--- 30%
> guild-hall | MS sar(shock, hold, crystal-old-cracked, left, far) | | 55%
SAR: The guild's crystal ball...
> guild-hall | CU sar(cry, hold, crystal-old-cracked, left, far) | | 45%
SAR (shout): It's worth more than this BUILDING!
--- 24%
> guild-hall | ECU kai(shock, right) | |

=== PAGE 5
--- 28%
> guild-hall | MS kai(sad, hold, coins, right) | | 40% insert
> guild-hall | MS kai(wince, belly, right) | | 60%
SFX: GRRRUMBLE
KAI (free): ...Not even bread money.
--- 34%
> guild-hall | MS kai(shock, right) + elo(cold, hold, longbow-broken, left) | |
ELO: Rank F, and he breaks things. Of course.
--- 38%
> guild-hall | MS sar(panic, clutch, crystal-old-cracked, left, far) | |
SAR (whisper): The guildmaster will skin me...

=== PAGE 6
--- 30%
> guild-hall | MS sar(panic, clutch, crystal-old-cracked, left, far) + kai(fg, @l) | | 60%
NARR: I knew that face.
> guild-hall | CU kai(sad, right) | | 40%
--- 28%
> office | MS kai(panic, reach, kneeling, right) + chf(fg, @l) | | flashback clock=02:00@0.84,0.22
NARR: I wore it every time the copier jammed.
--- 42%
> guild-hall | MS kai(tender, reach, right) + sar(panic, clutch, crystal-old-cracked, left, far) | | 58%
KAI: May I?
> guild-hall | CU sar(shock, clutch, crystal-old-cracked, left, far) | | 42%
SAR: D-don't touch it! It's already—

=== PAGE 7
--- 36%
> guild-hall | MS kai(focus, reach, right) + sar(shock, clutch, crystal-old-cracked, left, far) | |
SYSTEM (status): [Repair] / Crystal ball (cracked) / Repair? YES / NO
SFX: DING
--- 22%
> guild-hall | MS kai(focus, reach, right) | | 55% insert
SYSTEM (status): YES
SFX: TAP
> guild-hall | CU sar(shock, clutch, crystal-old-cracked, left, far) | | 45% light=l
--- 42%
> guild-hall | MS kai(squint, reach, right) + sar(squint, clutch, crystal-old-cracked, left, far) | repair | bleed-b
SFX (huge): VWOOOM
> guild-hall | CU | | inset-br 32% object=band on=bar time=day
SFX (small): clink

=== PAGE 8
--- 40%
> guild-hall | CU | | bleed-t object=crystal:clear on=bar time=day
--- 32%
> guild-hall | MS sar(cry, show, crystal-clear, left, far) | | 58%
SYSTEM (status): Repair complete. / Guild Reading Crystal / Rank: RARE
SAR: Th-this is impossible!
> guild-hall | CU sar(cry, show, crystal-clear, left, far) | | 42%
SAR: It hasn't shone like this since Grandma's day!
--- 28%
> guild-hall | MS man(shock, toast, tankard, seat, right) | | 50%
SFX: GLUG GLUG
> guild-hall | MS elo(shock, clutch, longbow-broken, left) | | 50%

=== PAGE 9
--- 30% /
> guild-hall | MS kai(shock, recoil, right) + elo(fury, pound, longbow-broken, left) | | 58%
SFX: SLAM
ELO: My mother's bow.
> guild-hall | CU | | 42% object=longbow-broken on=bar time=day
--- 22%
> guild-hall | CU | | object=bow-grip:worn on=bar time=day
--- 48%
> guild-hall | MS elo(glare, chin-up, loom, left) + kai(fg, @l) | | bleed-b
ELO: Forty smiths. All with [Repair]. All failed.
ELO: Go on. Fail.

=== PAGE 10
--- 34%
> guild-hall | MS kai(focus, hold, longbow-broken, right) | | 40% insert
> guild-hall | MS kai(determined, hold, longbow-broken, right) | | 60%
SYSTEM (status): [Repair] / Elven longbow (broken) / Repair? YES / NO
--- 36%
> guild-hall | MS kai(dead, hold, longbow-broken, profile, right) + elo(fury, collar, profile, left) | |
ELO: Make it worse and I'll shoot you.
--- 30%
> guild-hall | CU kai(tired, right) | | 50%
KAI (free): ...With what?
> guild-hall | MS kai(focus, reach, right) | | 50% insert
SYSTEM (status): YES
SFX: TAP

=== PAGE 11
--- 56%
> guild-hall | MS kai(squint, hold, longbow, low, right) | repair | bleed-t
SFX (huge): VWOOOOM
SFX (small): twang
--- 44%
> guild-hall | CU elo(shock, muffle, left) | | light=l beam

=== PAGE 12
--- 42%
> guild-hall | MS kai(shock, hold, longbow, right) | | 55%
SYSTEM (status): Repair complete. / Larkspur / Rank: LEGENDARY
> guild-hall | MS kai(neutral, proffer, longbow, right) + elo(shock, muffle, left) | | 45%
KAI: Here you—
--- 22%
> guild-hall | CU | | object=bow-grip:carved on=hands time=day
SYSTEM: To whoever mends this bow:
--- 36%
> guild-hall | CU kai(word, hold, longbow, chin-down, right) | |
KAI: To whoever mends this bow... Hm?

=== PAGE 13
--- 26%
> guild-hall | CU | | 45% object=bow-grip:carved on=hands time=day
SYSTEM: She'll never say thank you. / So: thank you.
> guild-hall | CU elo(shock, left) | | 55%
--- 26%
> guild-hall | MS kai(shock, loses-longbow, right) + elo(panic, grab, takes-longbow, left) | |
ELO: Give me that!
--- 48%
> forest-road | MS mom(tender, offer, right, @l) + kid(happy, clutch, longbow, left, @r) | nowagon | flashback
> forest-road | CU | | inset-bl 38% flashback object=bow-grip:fresh on=hands time=day

=== PAGE 14
--- 18%
> guild-hall | CU | | object=bow-grip:carved on=hands time=day
SYSTEM: Look after her. I can't. / — Her mother
--- 62%
> guild-hall | MS kai(sad, chin-down, left, @l) + elo(cry, clutch, longbow, front, near, @r) | | bleed-lr
ELO (whisper): ...Look after her.
--- 20%
> guild-hall | MS sar(cry, muffle, left, far) | | 45%
> guild-hall | CU elo(grief, clutch, longbow, left) | | 55%
ELO (whisper, small): ...Mother.

=== PAGE 15
--- 32%
> guild-hall | MS elo(cry, weep, left) | | 38%
> guild-hall | MS kai(neutral, right) + elo(blush, clutch, longbow, left) | | 62%
ELO (shout): It's n-not like I'm grateful!
--- 28%
> guild-hall | MS kai(tired, point, right) + elo(blush, clutch, longbow, left) | |
KAI: ...Your mother called it.
> guild-hall | CU | | inset-br 34% object=bow-grip:carved on=hands time=day
SYSTEM: She'll never say thank you.
--- 40%
> guild-hall | WS man(shock, tankard, seat, near, @0.1) + kai(shock, recoil, right, @0.36) + elo(fury, clutch, longbow, left, @0.7) | | bleed-b zoom=0.7
ELO (shout, big): SHUT UP!!

=== PAGE 16
--- 28%
> guild-hall | MS kai(shock, recoil, right) + elo(cold, push, pouch, left) | | 60%
ELO: Your fee. Fifty silver. Don't let it go to your head.
> guild-hall | MS kai(shock, hold, pouch, chin-down, right) | | 40%
KAI: ...Bread.
SFX: GRRRUMBLE
--- 26%
> guild-hall | MS kai(neutral, hold, pouch, right) + elo(proud, clutch, longbow, chin-up, left) | |
ELO: And I'm coming with you.
--- 46%
> guild-hall | MS kai(neutral, right) + elo(blush, clutch, longbow, left) | | 50%
KAI: Because your mother said to look after—
> guild-hall | CU elo(blush, point, left) | | 50%
ELO (shout): I'm three HUNDRED years old!
ELO (shout): Only to keep an eye on YOU!

=== PAGE 17
--- 30%
> guild-hall | MS kai(shock, reach, right) + elo(smirk, grab, left) | | 60% crystal=clear@kai:front
ELO: So. Let's see what I'm keeping an eye on.
> guild-hall | MS sar(panic, shield, cower, left, far) | | 40%
SAR (shout): NOT THE BALL!!
--- 38%
> guild-hall | MS kai(shock, reach, right) + elo(cold, grab, left) | | crystal=clear@kai:front
SYSTEM (status): Status / Kaito Mizuno, 28 / [Repair] Rank F / Can mend: a pot / a sword / a castle
--- 32%
> guild-hall | MS sar(shock, cower, left, far) | | 45%
SAR: It's... HOLDING?!
> guild-hall | MS man(shock, tankard, right) | | 55%
MAN (shout): A... CASTLE?!

=== PAGE 18
--- 56%
> guild-hall | MS kai(focus, reach, chin-up, right) + elo(grief, grab, left) + sar(shock, left, far) | | bleed-t crystal=clear@kai:front
SYSTEM (status): Status / Kaito Mizuno, 28 / [Repair] Rank F / Can mend: a pot / a sword / a castle / (light)
SFX: HMMMMMM
--- 44%
> guild-hall | CU elo(grief, clutch, longbow, left) | | bleed-b
ELO (whisper, small): ...Could you mend—
> guild-hall | CU | | inset-bl 36% object=bow-grip:carved:thumb on=hands time=day
SYSTEM: Look after her. I can't. / — Her mother
`;
