/**
 * "My Skill Is Only [Repair]?!", the Skill Orb story in the pacing of the "In this town, everyone ...
 * except me" meme videos: the rule on the first frame, four examples, then one deadpan narrator in short
 * plain sentences, each with its own picture, ending on his face with a deadpan button. The banner carries
 * the isekai premise ("Died at my desk. Woke up in a world of magic.").
 *
 * Logline: in a world where everyone gets an awesome skill, Kaito Mizuno begs Miss Sarah's Skill Orb for
 * one and gets [Repair], Rank F, good for a pot; but the list keeps going until the Orb cracks, and while
 * everyone panics he mends it, and it finishes the list with a castle. He is still Rank F.
 *
 * Beats:
 *   everyone here gets an awesome skill (a swordsman's slash, an archer who never misses, a healer's
 *   holy light, Takeru Kurogane the Hero, Rank S), THEREFORE he
 *   holds the Skill Orb (he died at his desk to get here), "Please be awesome...", BUT except him: Repair,
 *   Rank F, a pot, and they laugh, BUT the list keeps going until the Orb cracks, and they panic, except
 *   Kaito: "I fix things." Nobody's laughing now. "REPAIR!!", good as new, it finishes the list with a castle, BUT still Rank F.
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
CAST hea = Healer, priest
CAST tak = Takeru, takeru

## HOOK: EVERYONE
> guild-hall | MS man(determined>proud@1.3, brandish>cut@0.9, sword, right, @0.28) | slash@0.9 | 2.4
SND: murmur
KAI (v.o.) [dry; deadpan]: In this world, everyone gets an awesome skill. @3.21~057899344999ii5430000000008983433b003300430365c00c02000653000000

> guild-hall | MS elo(cold>proud@0.4, hold>brandish@0.4, longbow, left, @0.74) | sparkle | 1.2
KAI (v.o.) [dry; deadpan]: She never misses. @1.59~04798999899853550030043200200000

> guild-hall | MS hea(smile>proud@0.4, idle>offer@0.3, front, @0.5) | magic-circle-air, sparkle | 1.4
KAI (v.o.) [dry; deadpan]: He heals with holy light. @1.80~0795338998633420232g7665555430000000

> guild-hall | MS tak(proud>smirk@1.2, idle, sword, left, @0.66) | snap-zoom, sparkle | 2.4
SYSTEM (status): Status / Takeru Kurogane / Skill: [Hero] / Rank: S
KAI (v.o.) [dry; deadpan]: Takeru Kurogane got Hero. Rank S. @2.64~028949997c379if86432443000454300000000003665233440000

## SETUP: THE SKILL ORB
> guild-hall | MS kai(determined>focus@1.2, idle, right, @0.42, near) + sar(smile, cup>proffer@0.2, crystal-old, left, far, @0.62) | whip | 2.2
SND: whoosh
KAI (v.o.) [dry; deadpan]: Miss Sarah's Skill Orb shows you yours. @2.56~000840009999620002799744d0000343fe323d4456520000000

> guild-hall | MS kai(focus>squint@0.3, cup, crystal-old, right, @0.42, tremble@0.3) | punch-in | 1.4
KAI (v.o.) [dry; deadpan]: I died at my desk to get here. Please be awesome... @3.45~0595299998956602399532003c98433544430000000000000540304765c34e0432000

## DOWN: EXCEPT ME
> guild-hall | CU kai(squint>dead@0.15, idle, crystal-old, right, @0.42) | snap-zoom, speedlines | 2.5
SYSTEM (status): Status / Kaito Mizuno / Skill: [Repair] / Rank: F
KAI (v.o.) [dry; deadpan]: Everyone gets an awesome skill. Except me. Repair. Rank F. @4.94~03999885e4445403530376530c032236533220000000222009340055300000000893099964000000059995300008840000

> guild-hall | MS kai(dead>wince@1.1, cup, crystal-old, right, @0.42) | shake@1.1 | 1.9
SYSTEM (status): Status / Can mend: a pot
KAI (v.o.) [dry; deadpan]: I can fix... a pot. @2.06~03895799329933202220000000004005770000000

> guild-hall | MS man(laugh, idle, front, @0.28, tremble) + elo(smirk>laugh@0.2, hold, longbow, front, @0.74, tremble@0.2) + tak(smirk>laugh@0.3, idle, sword, front, @0.5, tremble@0.3) | | 1.2
SND: laughter
KAI (v.o.) [dry; deadpan]: Everyone laughs. @1.36~0999678hh766432332000000000

## TURN: CRACK
> guild-hall | CU kai(sad>shock@0.6>panic@2.0, idle, crystal-old, right, @0.42, tremble@2.0) | handheld | 2.7
SYSTEM (status): Status / Can mend: a pot / a sword / a cas—
KAI (v.o.) [dry; deadpan]: But the list keeps going. A sword. A cas— @3.60~0040005457630034520246676c200000000000423379999if53200000002023498830000

> guild-hall | CU | impact, shake | object=crystal:old:cracked time=day | 2.4
SND: crash
SND: dread
KAI (v.o.) [dry; deadpan]: The Skill Orb can't keep up. It cracks. @3.00~00034223269987g000435533350599e00000000000006309959844030000

> guild-hall | CU sar(shock>cry@0.3, idle>cheek@0.3, left, @0.62, tremble) | punch-in@1.2 | 1.9
SAR [shrieking; horrified]: It's worth more than this BUILDING! @2.95~0677633443300000360033ii80030i99476685000000i97539874244000

> guild-hall | MS man(panic, idle, front, @0.28, recoil@0.1) + elo(shock>panic@0.1, hold, longbow, front, @0.74, back@0.1) + tak(shock>panic@0.1, idle, sword, front, @0.5, recoil@0.1) | shake | 1.2
SND: murmur
KAI (v.o.) [dry; deadpan]: Everyone panics. @1.41~4995998i86050075300330020000

## ACTION: EXCEPT ME
> guild-hall | CU kai(tired>determined@0.6, cup, crystal-old-cracked, right, @0.42, nod@1.2) | | 2.3
KAI (v.o.) [dry; deadpan]: Except me. I fix things. @2.14~0674390579750000000000008950059330033200000

> guild-hall | MS kai(determined>squint@0.1, show, crystal-old-cracked, right, @0.42, recoil@0.2) | repair@0.02 | 1.6
SND: vwoom
SND: miracle
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.99~9623000997788653000
SFX: VWOOOM

## REVEAL: GOOD AS NEW
> guild-hall | CU | sparkle | object=crystal:clear time=day | 1.4
SND: shine
KAI (v.o.) [dry; deadpan]: Good as new. @0.99~03e788548996dc200000

> guild-hall | MS kai(shock, cup, crystal-clear, right, @0.42, chin-up, tremble) | sparkle | 2.1
SYSTEM (status): Status / Can mend: a pot / a sword / a castle
KAI (v.o.) [dry; deadpan]: It finishes the list. A castle. @2.53~095225999868520977832000023000000000526697400320000

> guild-hall | MS man(shock, idle, front, @0.28) + elo(shock, hold, longbow, front, @0.74) + tak(shock, idle, sword, front, @0.5) | | 1.3
KAI (v.o.) [dry; deadpan]: Nobody's laughing now. @1.54~04fh0g9994378962588899heddc0000

## CLIFFHANGER: STILL RANK F
> guild-hall | CU kai(shock>tired@0.3, idle, front, @0.42) | | 1.5
SYSTEM (status): Status / Kaito Mizuno / Rank: F
KAI (v.o.) [dry; deadpan]: Still Rank F, though. @1.65~0000899868985403775200033cc200000
`;
