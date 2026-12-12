/**
 * "My Skill Is Only [Repair]?!", the narrated short of episode 2's Skill Orb half. Pipeline step 2 draft.
 *
 * Logline: Kaito Mizuno, reborn from an office job into a world of swords and magic with only [Repair],
 * needs an adventurer's card to work, cracks the Adventurers' Guild's priceless Skill Orb while it lists
 * what he can mend, and mends it good as new; the list never ended at "a pot".
 *
 * Beats (told from the hook, then "Let me back up"):
 *   HOOK      the Skill Orb reads him: [Repair], Rank F, can mend... a pot.
 *   (how he got there: no Adventurers' Guild card, no work, THEREFORE he signs up, THEREFORE Miss Sarah
 *   has him put his hands on the Skill Orb, which reads Rank F, a pot)
 *   BUT       the list keeps going: a sword, a CAS-
 *   THEREFORE the Skill Orb cracks in his hands; Sarah: worth more than this building, the guildmaster
 *             will skin her.
 *   BUT       he wore that face for his old boss at the office ("MIZUNO! You broke the copier AGAIN?!"),
 *             and he always fixed it.
 *   THEREFORE "Leave it to me": [Repair], the flash, "Good as NEW?!", and the mended orb finishes its
 *             list: a castle... a ?????  "A castle... and a WHAT?"
 *
 * Kaito narrates (`KAI (v.o.)`, the narration plate, mouth shut); every action is asked for or named aloud
 * before or as it happens, every window is read aloud by whoever it concerns, and the orb is "the Skill
 * Orb" everywhere. Shots and staging are repair-ep02's (lines 237-300, 355-372). Durations are estimates
 * at about 2.85 words a second; `PACE: tight` retimes every shot from the takes once they are recorded.
 */
export const REPAIR_EP02_SHORT = `TITLE: My Skill Is Only [Repair]?!
EPISODE: 2
HANDLE: @gachascope
HOOKLINE: They ranked my skill F. Then I CRACKED their Skill Orb.
STYLE: cel
OPEN: hot
PACE: tight

CAST kai = Kaito, kaito
CAST sar = Sarah, sarah
CAST chf = Chief, boss

## HOOK
> guild-hall | CU kai(shock>panic@1.0, cup, crystal-old, right, @0.42, tremble@1.0) | speedlines, handheld | 2.2
SND: murmur
KAI [shouting; horrified]: My skill is... REPAIR?! Rank F?! @2.25~069850079878664000000009807988778763458640000
SYSTEM (status): Status / Kaito Mizuno / Skill: [Repair] / Rank: F

> guild-hall | MS kai(panic>dead@1.3, cup, crystal-old, right, @0.42) | shake@1.6 | 2.1
SYSTEM (status): Status / Can mend: a pot
KAI [deflating; disbelieving]: I can mend... a POT?! @1.67~068509678876400000000963897765000

> guild-hall | CU kai(dead, cup, crystal-old, right, @0.42) | freeze | 2.2
TAG: Kaito Mizuno [Office Worker, Reborn]
KAI (v.o.) [dry; deadpan]: Kaito Mizuno. Let me back up. @2.25~007878798787349876442000000069769798635974000

## SETUP: THE ADVENTURERS' GUILD
> guild-hall | WS kai(dead>determined@2.2, idle, right, @0.42, enter-l) + sar(smile, cup, crystal-old, left, far, @0.62) | whip, flash | 2.8
SND: whoosh
SND: murmur
KAI (v.o.) [dry; matter-of-fact]: Died at my office desk. Reborn here. @2.40~297788668777850730496400000002984998876466542000

> guild-hall | MS kai(dead>determined@3.1, idle>ask@3.2, right, @0.42) | | 5.1
SYSTEM (sign): Adventurers' Guild
KAI (v.o.) [dry; flat]: No Adventurers' Guild card? No work. @2.64~49999964397624777500686402775430000000069888699753000
KAI [eager; brisk]: Sign me up as an adventurer! @1.54~6977889850765884489752465430000

## SETUP: THE SKILL ORB
> guild-hall | MS kai(determined>focus@1.6, idle>proffer@1.6>cup@2.9, takes-crystal-old@2.9, right, @0.42, near) + sar(smile, cup>proffer@0.3, loses-crystal-old@2.9, left, far, @0.62) | | 3.6
SAR [polite; bright]: Hands on the Skill Orb, please. @1.57~0599977897004864454300045320000
SAR [polite; helpful]: It measures your skill. @1.23~0969997497064003642020000

> guild-hall | CU sar(smile>panic@1.9, idle>cheek@1.9, left, @0.62, tremble@1.9) | snap-zoom@1.9 | 2.8
TAG: Miss Sarah [Guild Receptionist]
KAI (v.o.) [dry; wry]: Miss Sarah, the receptionist. The Skill Orb? Priceless. @3.53~06960098898497960982048654000000007900398789997643000000029998449972000

## PRESSURE: IT KEEPS GOING
> guild-hall | CU kai(dead>wince@0.2>shock@1.5, cup, crystal-old, right, @0.42, tremble@1.5) | handheld | 2.2
SYSTEM (status): Status / Can mend: a pot / a sword / a cas—
KAI [puzzled; rising]: It keeps going— a sword? A CAS— @2.01~0670694006998777600999873200570088543000

## DOWN: CRACK
> guild-hall | MS kai(shock>terror@0.1, cup, crystal-old-cracked, right, @0.42, recoil@0.1) | flash, impact, shake | 1.7
SND: crash
SND: dread
SFX: CRACK!!
KAI [yelping; horrified]: The Skill Orb... CRACKED?! @1.85~0580039764788764300000000399765000000

> guild-hall | CU sar(shock>cry@0.3>terror@1.9, idle>cheek@0.3>pray@1.9, left, @0.62, tremble) | punch-in@1.9 | 3.7
SAR [shrieking; horrified]: It's worth more than this BUILDING! @1.57~0960369850898578640066523200000

## TURN: THAT FACE
> guild-hall | CU kai(terror>sad@0.3, cup, crystal-old-cracked, right, @0.42, nod@1.0) | | 2.8
KAI (v.o.) [quiet; wry]: That face... I wore it for my old boss. @2.35~05983049886500000000787999820778779763288532000

> office | MS chf(fury, idle>point@0.1, right, @l) + kai(panic>terror@0.3>tired@3.0, idle>pray@0.3, kneeling, left, @r, cower@0.3) | flash | 4.7
CHF [barking; furious]: MIZUNO! You broke the copier AGAIN?! @3.13~049987798888766642000000499899863067048736988740288898755530000
KAI (v.o.) [quiet; dry]: And I always fixed it. @1.31~06998889979840095002640000

> guild-hall | CU kai(sad>determined@0.3, cup, crystal-old-cracked, right, @0.42, nod@2.9) | | 3.4
SND: tap +2.9
SYSTEM (status): [Repair] / Skill Orb (cracked) / Repair?   YES   NO
KAI [gentle; steady]: Leave it to me. @0.99~05988593077886542000
KAI [quiet; firm]: Repair the Skill Orb? ...Yes. @2.01~0870998673009877897542000000005999860000

## REVEAL: GOOD AS NEW
> guild-hall | MS kai(determined>squint@0.1, cup, crystal-old-cracked, right, @0.42, recoil@0.2) | repair@0.02 | 1.0
SND: vwoom
SND: miracle
SFX: VWOOOM
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000

> guild-hall | CU sar(terror>shock@0.1>cry@1.3, pray>cheek@0.4, left, @0.62, tremble@1.3) | flash, sparkle | 2.5
SYSTEM (status): Repair complete. / Skill Orb / Good as new
SAR [breathless; disbelieving]: Repair complete?! Skill Orb... good as NEW?! @2.85~099278732960275300000000597757653420000000797836986323000

## CLIFFHANGER
> guild-hall | CU kai(shock>word@0.2, cup, crystal-clear, right, @0.42, chin-up, tremble@0.2) | sparkle, punch-in@0.3 | 2.0
SND: shine +0.2
SYSTEM (status): Status / Can mend: a castle / a ?????
KAI [baffled; slow]: A castle... and a WHAT? @1.75~08707976407763000000007998699752000
`;
