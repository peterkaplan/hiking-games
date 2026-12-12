/**
 * "My Skill Is Only [Repair]?!", the Skill Orb story retold in the shape of the "In this town, everybody
 * ... except me" meme (a deadpan first-person voice, one rule, a few beats that build, a punchline), for a
 * viewer who told the producer the narrated short didn't make sense. It is told in order, start to end:
 * no "let me back up", no jump in time. Three "everyone ... except me" beats carry it.
 *
 * Logline: Kaito Mizuno, the office worker who stayed late every night fixing the copier, dies at his desk
 * and wakes up in a world of swords and magic, where everyone gets an awesome skill except him: his is
 * [Repair], Rank F. When the guild's priceless Skill Orb cracks reading him, everyone panics except him.
 *
 * Beats:
 *   everyone at the office went home, except Kaito (and his boss), who fixed the copier every night,
 *   THEREFORE he died at his desk and woke up in a world of swords and magic, where everyone gets an awesome
 *   skill; he begs the Skill Orb to be awesome, BUT his is [Repair], Rank F, a pot, BUT the list keeps going
 *   until his reading cracks the Orb; everyone panics, except Kaito, THEREFORE "REPAIR!!", good as new,
 *   and the list reads a castle and something it can't name.
 *
 * Stranger read 1 (fixed once): the crack had no cause, the setup no want, the repair lasted a second and
 * the orb was never seen big broken or mended (now two orb inserts); "everyone went home" with the boss in
 * the room; "everyone panicked" over one face.
 */
export const REPAIR_EP02_TOWN = `TITLE: My Skill Is Only [Repair]?!
EPISODE: 2
HANDLE: @gachascope
HOOKLINE: Everyone here gets an awesome skill. Except me.
STYLE: cel
OPEN: hot
PACE: tight

CAST kai = Kaito, kaito
CAST sar = Sarah, sarah
CAST chf = Chief, boss
CAST man = Big man, bigman
CAST elo = Elowen, elowen

## HOOK: EXCEPT ME
> office | MS kai(tired>sad@1.8, idle, left, @c, tremble) | handheld | 3.0
KAI (v.o.) [dry; deadpan]: Everyone at my office went home. Except me. @2.95~59679799866775686306206853787533000000005920697048997530000

> office | CU chf(fury, idle>point@1.0, right, @l, tremble@1.0) | punch-in@1.0 | 2.5
KAI (v.o.) [dry; deadpan]: And my boss. @0.86~06999784987540000
CHF [barking; furious]: MIZUNO! Fix the copier! @2.48~03998779788876664000000009953226963896399766650000

> office | MS kai(tired>sad@1.6>dead@2.6, idle, left, @c, cower@2.6) | punch-in@2.6 | 3.4
SND: flatline +2.4
KAI (v.o.) [dry; deadpan]: I fixed that copier every night. Until I died at my desk. @3.29~049509500974049870786595687986430000000993999863977867366628853000

## SETUP: SWORDS AND MAGIC
> guild-hall | WS kai(shock>smile@1.6, idle, right, @0.42, enter-l) + sar(smile, cup, crystal-old, left, far, @0.62) | whip, flash | 2.8
SND: whoosh
SND: murmur
KAI (v.o.) [dry; amazed]: And woke up in a world of swords and magic. @2.25~049899649558868998470008987652476787650240000

> guild-hall | WS man(laugh, idle>toast@0.3, tankard, near, @l) + kai(smile, idle, right, @0.42) + sar(smile, cup, crystal-old, left, far, @0.62) + elo(cold, hold, longbow, left, near, @0.9) | zoom-out | 2.6
SND: laughter
KAI (v.o.) [dry; deadpan]: Here, everyone gets an awesome skill. @2.04~08999606957979764960486684076400078532000

> guild-hall | MS kai(determined>focus@1.9, idle>proffer@1.8>cup@2.3, takes-crystal-old@2.3, right, @0.42, near) + sar(smile, cup>proffer@0.3, loses-crystal-old@2.3, left, far, @0.62) | | 4.0
SAR [polite; bright]: Please hold the Skill Orb. @1.36~049995298666007865665333000
SAR [polite; helpful]: It will measure your skill. @1.23~0778996546440002530000000

> guild-hall | MS kai(focus>squint@0.4, cup, crystal-old, right, @0.42, tremble@0.4) | punch-in | 1.6
KAI (v.o.) [whispering; hopeful]: Please be awesome... @1.15~07987437876986007542000

## PRESSURE: RANK F
> guild-hall | CU kai(shock>panic@1.0, cup, crystal-old, right, @0.42, tremble@1.0) | speedlines, handheld | 2.4
SYSTEM (status): Status / Kaito Mizuno / Skill: [Repair] / Rank: F
KAI [shouting; horrified]: My skill is... REPAIR?! Rank F?! @2.25~069850079878664000000009807988778763458640000

> guild-hall | MS kai(panic>wince@1.3, cup, crystal-old, right, @0.42) | shake@1.6 | 2.1
SYSTEM (status): Status / Can mend: a pot
KAI [deflating; disbelieving]: I can mend... a POT?! @1.67~068509678876400000000963897765000

> guild-hall | CU kai(wince>shock@1.5, cup, crystal-old, right, @0.42, tremble@1.5) | handheld | 2.2
SYSTEM (status): Status / Can mend: a pot / a sword / a cas—
KAI [puzzled; rising]: It keeps going— a sword? A CAS— @2.01~0670694006998777600999873200570088543000

## DOWN: CRACK
> guild-hall | CU | impact, shake | object=crystal:old:cracked on=hands time=day | 1.9
SND: crash
SND: dread
SFX: CRACK!!
KAI (v.o.) [panicking; horrified]: My skill was too much for it. It CRACKED! @2.09~078820699794079898020688600004822897540000

> guild-hall | CU sar(shock>cry@0.3>terror@1.2, idle>cheek@0.3>pray@1.2, left, @0.62, tremble) | punch-in@1.2 | 1.9
SAR [shrieking; horrified]: It's worth more than this BUILDING! @1.57~0960369850898578640066523200000

## TURN: EXCEPT ME
> guild-hall | WS man(shock, idle, tankard, near, @l, stagger@0.1) + kai(terror, cup, crystal-old-cracked, right, @0.42) + sar(terror, pray, left, far, @0.62, tremble) + elo(shock, hold, longbow, left, near, @0.9, back@0.1) + crowd(panic, reach) | shake | 1.4
SND: murmur
KAI (v.o.) [dry; deadpan]: Everyone panicked. @1.10~0796898997732676653000

> guild-hall | CU kai(sad>determined@0.6, cup, crystal-old-cracked, right, @0.42, nod@1.2) | | 2.0
KAI (v.o.) [dry; deadpan]: Except me. I fix things. @2.12~086009830698764200000069702970008976663000

## REVEAL: GOOD AS NEW
> guild-hall | MS kai(determined>squint@0.1, cup, crystal-old-cracked, right, @0.42, recoil@0.2) | repair@0.02 | 1.6
SND: vwoom
SND: miracle
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000
SFX: VWOOOM

> guild-hall | CU | sparkle | object=crystal:clear on=hands time=day | 1.4
SND: shine
KAI (v.o.) [dry; pleased]: Good as new. @0.89~089798449987543000

> guild-hall | CU sar(terror>shock@0.1>cry@1.0, pray>cheek@0.4, left, @0.62, tremble@1.0) | sparkle | 1.8
SAR [breathless; disbelieving]: It's still reading you! @1.20~097000699879878654330000

## CLIFFHANGER
> guild-hall | CU kai(shock>word@0.2, cup, crystal-clear, right, @0.42, chin-up, tremble@0.2) | sparkle, punch-in@0.3 | 2.6
SND: shine +0.2
SYSTEM (status): Status / Can mend: a castle / a ?????
KAI [baffled; slow]: Rank F?! It can't even NAME what I can fix! @2.64~07988759996300000008209976869889987779887047500983000
`;
