/**
 * "My Skill Is Only [Repair]?!", the narrated short of episode 2's Skill Orb half. Pipeline step 5 fixes applied.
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
 *   THEREFORE "Repair the Skill Orb? ...Yes": [Repair], the flash, "Good as NEW?!", and the mended orb finishes its
 *             list: a castle... a ?????  "A castle?! And something it can't NAME?!"
 *
 * Kaito narrates (`KAI (v.o.)`, the narration plate, mouth shut); every action is asked for or named aloud
 * before or as it happens, every window is read aloud by whoever it concerns, and the orb is "the Skill
 * Orb" everywhere. Shots and staging are repair-ep02's (lines 237-300, 355-372). Durations are estimates
 * at about 2.85 words a second; `PACE: tight` retimes every shot from the takes once they are recorded.
 */
export const REPAIR_EP02_SHORT = `TITLE: My Skill Is Only [Repair]?!
EPISODE: 2
HANDLE: @gachascope
HOOKLINE: They ranked my skill F. Then the list KEPT GOING.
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

> guild-hall | MS kai(determined, idle>ask@0.6, right, @0.42) | | 3.0
SYSTEM (sign): Adventurers' Guild
KAI [eager; brisk]: The Adventurers' Guild! Sign me up— I need work! @2.69~599744976248886003986440000000697788970267785569953000

## SETUP: THE SKILL ORB
> guild-hall | MS kai(determined>focus@1.6, idle>proffer@1.6>cup@2.9, takes-crystal-old@2.9, right, @0.42, near) + sar(smile, cup>proffer@0.3, loses-crystal-old@2.9, left, far, @0.62) | | 3.6
SAR [polite; bright]: Hands on the Skill Orb, please. @1.57~0599977897004864454300045320000
SAR [polite; helpful]: It measures your skill. @1.23~0969997497064003642020000

> guild-hall | CU sar(panic, idle>cheek@0.2, left, @0.62, tremble@0.2) | snap-zoom@0.1 | 3.2
TAG: Miss Sarah [Guild Receptionist]
SAR [alarmed; sharp]: Careful! It's PRICELESS! @1.80~008994074550000000990206999304430000
KAI (v.o.) [dry; wry]: Miss Sarah, the guild receptionist. @1.80~059500988887374398747608800465430000

## PRESSURE: IT KEEPS GOING
> guild-hall | CU kai(dead>wince@1.6>shock@2.9, cup, crystal-old, right, @0.42, tremble@2.9) | whip, handheld | 3.6
SYSTEM (status): Status / Can mend: a pot / a sword / a cas—
KAI (v.o.) [dry; deadpan]: Back to the pot. @0.99~04976008780798653000
KAI [puzzled; rising]: It keeps going— a sword? A CAS— @2.01~0670694006998777600999873200570088543000

## DOWN: CRACK
> guild-hall | MS kai(shock>terror@0.1, cup, crystal-old-cracked, right, @0.42, recoil@0.1) | impact, shake | 1.7
SND: crash
SND: dread
SFX: CRACK!!
KAI [yelping; horrified]: The list won't fit— the Skill Orb CRACKED?! @2.19~07999405986400885000046007986799420686530000

> guild-hall | CU sar(shock>cry@0.3>terror@1.8, idle>cheek@0.3>pray@1.8, left, @0.62, tremble) | punch-in@1.8 | 3.7
SAR [shrieking; horrified]: It's worth more than this BUILDING! @1.57~0960369850898578640066523200000
SAR [wailing; terrified]: The guildmaster will skin me! @1.49~086998599702755500069964300000

## TURN: THAT FACE
> guild-hall | CU kai(terror>sad@0.3, cup, crystal-old-cracked, right, @0.42, nod@1.0) | | 2.8
KAI (v.o.) [quiet; wry]: That face... I wore it for my old boss. @2.35~05983049886500000000787999820778779763288532000

> office | MS chf(fury, idle>point@0.1, right, @l) + kai(panic>terror@0.3>tired@3.0, idle>pray@0.3, kneeling, left, @r, cower@0.3) | flash | 4.7
CHF [barking; furious]: MIZUNO! You broke the copier AGAIN?! @3.13~049987798888766642000000499899863067048736988740288898755530000
KAI (v.o.) [quiet; dry]: And I always fixed it. @1.31~06998889979840095002640000

> guild-hall | MS kai(sad>determined@0.3, cup, crystal-old-cracked, right, @0.42, nod@1.9) | whip | 2.4
SND: tap +1.9
SYSTEM (status): [Repair] / Skill Orb (cracked) / Repair?   YES   NO
KAI [quiet; firm]: Repair the Skill Orb? ...Yes. @2.01~0870998673009877897542000000005999860000

## REVEAL: GOOD AS NEW
> guild-hall | MS kai(determined>squint@0.1, cup, crystal-old-cracked, right, @0.42, recoil@0.2) | repair@0.02 | 1.0
SND: vwoom
SND: miracle
SFX: VWOOOM
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000

> guild-hall | MS kai(squint>shock@0.1, cup>idle@0.4, loses-crystal-clear@0.4, right, @0.42, near) + sar(terror>shock@0.4>cry@1.2, pray>cup@0.4, takes-crystal-clear@0.4, left, far, @0.62) | sparkle | 3.0
SYSTEM (status): Skill Orb / Good as new
SAR [breathless; disbelieving]: Good as NEW?! It's still reading you! @2.14~0597845997433000000087000598868868654320000

## CLIFFHANGER
> guild-hall | CU kai(shock>word@0.2, idle, right, @0.42, chin-up, tremble@0.2) | sparkle, punch-in@0.3 | 2.6
SND: shine +0.2
SYSTEM (status): Status / Can mend: a castle / a ?????
KAI [baffled; slow]: A castle?! And something it can't NAME?! @2.66~08808977408875200000004970098459893029872379865430000
`;
