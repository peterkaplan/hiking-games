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
 *   everyone at the office went home, except Kaito, who fixed the copier, THEREFORE he died at his desk
 *   and woke up in a world of swords and magic, where everyone gets an awesome skill, BUT his is [Repair],
 *   Rank F, a pot, BUT the list keeps going and the Skill Orb cracks; everyone panics, except Kaito,
 *   THEREFORE "REPAIR!!", good as new, and the list reads a castle and something it can't name.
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
> office | MS chf(fury, idle>point@0, right, @l) + kai(terror>tired@1.8, pray, kneeling, left, @r, cower@0.2) | handheld | 3.0
KAI (v.o.) [dry; deadpan]: Everyone at my office went home. Except me. @2.95~59679799866775686306206853787533000000005920697048997530000

> office | CU chf(fury, point@0>point, right, @l, tremble) | punch-in@0.1 | 2.5
CHF [barking; furious]: MIZUNO! Copier's broken! FIX IT! @3.13~049987798888766640000000398388877669888559887620009620496400000

> office | CU kai(tired>sad@1.6>dead@2.6, idle, left, @r) | | 3.4
SND: flatline +2.4
KAI (v.o.) [dry; deadpan]: I fixed the copier every night. Until I died at my desk. @3.24~05970880056389850886696798997430000000993999963987877366738853000

## SETUP: SWORDS AND MAGIC
> guild-hall | WS kai(shock>smile@1.6, idle, right, @0.42, enter-l) + sar(smile, cup, crystal-old, left, far, @0.62) | whip, flash | 2.8
SND: whoosh
SND: murmur
KAI (v.o.) [dry; amazed]: And woke up in a world of swords and magic. @2.25~049899649558868998470008987652476787650240000

> guild-hall | WS man(laugh, idle>toast@0.3, tankard, near, @l) + kai(smile, idle, right, @0.42) + sar(smile, cup, crystal-old, left, far, @0.62) + elo(cold, hold, longbow, left, near, @0.9) | zoom-out | 2.6
SND: laughter
KAI (v.o.) [dry; deadpan]: Here, everyone gets an awesome skill. @2.04~08999606957979764960486684076400078532000

> guild-hall | MS kai(determined>focus@1.9, idle>proffer@1.8>cup@2.3, takes-crystal-old@2.3, right, @0.42, near) + sar(smile, cup>proffer@0.3, loses-crystal-old@2.3, left, far, @0.62) | | 4.0
SAR [polite; bright]: Put your hand on the Skill Orb, please. @1.80~063886999998800598656540000684320000
SAR [polite; helpful]: It will measure your skill. @1.23~0778996546440002530000000

## PRESSURE: RANK F
> guild-hall | CU kai(shock>panic@1.0, cup, crystal-old, right, @0.42, tremble@1.0) | speedlines, handheld | 2.4
SYSTEM (status): Status / Kaito Mizuno / Skill: [Repair] / Rank: F
KAI [shouting; horrified]: My skill is... REPAIR?! Rank F?! @2.25~069850079878664000000009807988778763458640000

> guild-hall | MS kai(panic>dead@1.3, cup, crystal-old, right, @0.42) | shake@1.6 | 2.1
SYSTEM (status): Status / Can mend: a pot
KAI [deflating; disbelieving]: I can mend... a POT?! @1.67~068509678876400000000963897765000

> guild-hall | CU kai(dead>wince@0.2>shock@1.5, cup, crystal-old, right, @0.42, tremble@1.5) | handheld | 2.2
SYSTEM (status): Status / Can mend: a pot / a sword / a cas—
KAI [puzzled; rising]: It keeps going— a sword? A CAS— @2.01~0670694006998777600999873200570088543000

## DOWN: CRACK
> guild-hall | MS kai(shock>terror@0.1, cup, crystal-old-cracked, right, @0.42, recoil@0.1) | impact, shake | 1.7
SND: crash
SND: dread
SFX: CRACK!!
KAI [yelping; horrified]: The Skill Orb... CRACKED?! @1.85~0580039764788764300000000399765000000

> guild-hall | CU sar(shock>cry@0.3>terror@1.2, idle>cheek@0.3>pray@1.2, left, @0.62, tremble) | punch-in@1.2 | 1.9
SAR [shrieking; horrified]: It's worth more than this BUILDING! @1.57~0960369850898578640066523200000

## TURN: EXCEPT ME
> guild-hall | CU kai(terror>sad@0.3>determined@2.0, cup, crystal-old-cracked, right, @0.42, nod@2.0) | | 3.3
KAI (v.o.) [dry; deadpan]: Everyone panicked. Except me. I fix things. @3.45~079689898773267664300000008600993079876420000000994099200498766500000

## REVEAL: GOOD AS NEW
> guild-hall | MS kai(determined>squint@0.1, cup, crystal-old-cracked, right, @0.42, recoil@0.2) | repair@0.02 | 1.0
SND: vwoom
SND: miracle
SFX: VWOOOM
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000

> guild-hall | CU sar(terror>shock@0.1>cry@1.3, pray>cheek@0.4, left, @0.62, tremble@1.3) | sparkle | 2.4
SAR [breathless; disbelieving]: Good as NEW?! It's still reading you! @2.14~0597845997433000000087000598868868654320000

## CLIFFHANGER
> guild-hall | CU kai(shock>word@0.2, cup, crystal-clear, right, @0.42, chin-up, tremble@0.2) | sparkle, punch-in@0.3 | 2.6
SND: shine +0.2
SYSTEM (status): Status / Can mend: a castle / a ?????
KAI [baffled; slow]: A castle?! And something it can't NAME?! @2.66~08808977408875200000004970098459893029872379865430000
`;
