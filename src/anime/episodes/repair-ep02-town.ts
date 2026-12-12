/**
 * "My Skill Is Only [Repair]?!", the Skill Orb story in the pacing of the "In this town, everyone ...
 * except me" meme videos: the rule on the first frame, an example, then one deadpan narrator in short
 * plain sentences, each with its own picture, ending on his face with a deadpan button. The banner carries
 * the isekai premise ("Died at my desk. Woke up in a world of magic.").
 *
 * Logline: in a world where everyone gets an awesome skill, Kaito Mizuno begs Miss Sarah's Skill Orb for
 * one and gets [Repair], Rank F, good for a pot; but the list keeps going until the Orb cracks, and while
 * everyone panics he mends it, and it finishes the list with a castle. He is still Rank F.
 *
 * Beats:
 *   everyone here gets an awesome skill (a swordsman's slash, an archer who never misses), THEREFORE he
 *   holds the Skill Orb, "Please be awesome...", BUT except him: Repair, Rank F, a pot, and the big man
 *   laughs, BUT the list keeps going until the Orb cracks, and the big man panics, except Kaito: "I fix
 *   things." "REPAIR!!", good as new, it finishes the list with a castle, BUT still Rank F.
 */
export const REPAIR_EP02_TOWN = `TITLE: My Skill Is Only [Repair]?!
EPISODE: 2
HANDLE: @gachascope
HOOKLINE: Died at my desk. Woke up in a world of magic.
STYLE: cel
OPEN: hot
PACE: tight

CAST kai = Kaito, kaito
CAST sar = Sarah, sarah
CAST man = Big man, bigman
CAST elo = Elowen, elowen

## HOOK: EVERYONE
> guild-hall | MS man(determined>proud@1.3, brandish>cut@0.9, sword, right, @l) | slash@0.9 | 2.4
SND: murmur
KAI (v.o.) [dry; deadpan]: In this world, everyone gets an awesome skill. @2.40~599930699874005957968764850575486046500048632000

> guild-hall | MS elo(cold>proud@0.4, hold, longbow, left, @0.9) | | 1.2
KAI (v.o.) [dry; deadpan]: She never misses. @1.04~049899789898037540000

## SETUP: THE SKILL ORB
> guild-hall | MS kai(determined>focus@1.2, idle>proffer@0.8>cup@1.3, takes-crystal-old@1.3, right, @0.42, near) + sar(smile, cup>proffer@0.2, loses-crystal-old@1.3, left, far, @0.62) | whip | 2.2
SND: whoosh
KAI (v.o.) [dry; deadpan]: Miss Sarah's Skill Orb shows you yours. @1.96~077059897000797569963049762666997430000

> guild-hall | MS kai(focus>squint@0.3, cup, crystal-old, right, @0.42, tremble@0.3) | punch-in | 1.4
KAI (v.o.) [dry; deadpan]: Please be awesome... @1.15~07987437876986007542000

## DOWN: EXCEPT ME
> guild-hall | CU kai(squint>dead@0.15, idle, crystal-old, right, @0.42) | speedlines, handheld | 2.5
SYSTEM (status): Status / Kaito Mizuno / Skill: [Repair] / Rank: F
KAI (v.o.) [dry; deadpan]: Except me. Mine is Repair. Rank F. @3.19~0860099306988642000000499777785278038875430000000099885789750000

> guild-hall | MS kai(dead>wince@1.1, cup, crystal-old, right, @0.42) | shake@1.1 | 1.9
SYSTEM (status): Status / Can mend: a pot
KAI (v.o.) [dry; deadpan]: I can fix... a pot. @1.59~07860986079720000000972887653000

> guild-hall | CU man(laugh, idle, right, @l, tremble) | | 1.2
SND: laughter
KAI (v.o.) [dry; deadpan]: Everyone laughs. @1.04~069669788767876430000

## TURN: CRACK
> guild-hall | CU kai(sad>shock@0.6>panic@2.0, idle, crystal-old, right, @0.42, tremble@2.0) | handheld | 2.7
SYSTEM (status): Status / Can mend: a pot / a sword / a cas—
KAI (v.o.) [dry; deadpan]: But the list keeps going. A sword. A cas— @2.90~0676889700068500099875420007405997653000000006932987653000

> guild-hall | CU | impact, shake | object=crystal:old:cracked on=hands time=day | 2.4
SND: crash
SND: dread
SFX: CRACK!!
KAI (v.o.) [dry; deadpan]: The Skill Orb can't keep up. It cracks. @2.32~0660089866997405864047258530000000982499765200

> guild-hall | CU sar(shock>cry@0.3>terror@1.2, idle>cheek@0.3>pray@1.2, left, @0.62, tremble) | punch-in@1.2 | 1.9
SAR [shrieking; horrified]: It's worth more than this BUILDING! @1.57~0960369850898578640066523200000

> guild-hall | CU man(terror, idle, right, @l, recoil@0.1) | shake | 1.2
SND: murmur
KAI (v.o.) [dry; deadpan]: Everyone panics. @1.10~0696898997734776540000

## ACTION: EXCEPT ME
> guild-hall | CU kai(tired>determined@0.6, cup, crystal-old-cracked, right, @0.42, nod@1.2) | | 2.3
KAI (v.o.) [dry; deadpan]: Except me. I fix things. @2.12~086009830698764200000069702970008976663000

> guild-hall | MS kai(determined>squint@0.1, show, crystal-old-cracked, right, @0.42, recoil@0.2) | repair@0.02 | 1.6
SND: vwoom
SND: miracle
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000
SFX: VWOOOM

## REVEAL: GOOD AS NEW
> guild-hall | MS kai(squint>shock@0.2, show, crystal-clear, right, @0.42, near) + sar(terror>love@0.4, pray, left, far, @0.62) | sparkle | 1.4
SND: shine
KAI (v.o.) [dry; deadpan]: Good as new. @0.89~089798449987543000

> guild-hall | MS kai(shock, cup, crystal-clear, right, @0.42, chin-up, tremble) | sparkle | 2.1
SYSTEM (status): Status / Can mend: a pot / a sword / a castle
KAI (v.o.) [dry; deadpan]: It finishes the list. A castle. @2.01~0880499838855979983000000752987307530000

## CLIFFHANGER: STILL RANK F
> guild-hall | CU kai(shock>tired@0.3, cup, crystal-clear, front, @0.42) | | 1.5
SYSTEM (status): Status / Kaito Mizuno / Rank: F
KAI (v.o.) [dry; deadpan]: Still Rank F, though. @1.25~0998697750786005855530000
`;
