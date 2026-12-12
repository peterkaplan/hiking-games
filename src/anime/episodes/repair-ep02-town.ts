/**
 * "My Skill Is Only [Repair]?!", the Skill Orb story told in the shape of the "In this town, everyone ...
 * except me" meme: the rule on the first frame, two examples, a hard cut to "Except me." on his face, then the
 * story in order, one short deadpan sentence a shot, each shot showing what its sentence says. Kaito narrates
 * every line but two: his "REPAIR!!" and Sarah's shriek. The office is one flashback shot, named by its line.
 *
 * Logline: In a world where everyone gets an awesome skill, Kaito Mizuno, who got there by dying at his desk,
 * begs the guild's Skill Orb for one and gets [Repair], Rank F, good for a pot; but the list it reads keeps
 * growing until the Orb cracks, and while everyone panics he mends it, only to find that a skill that can fix
 * a castle is still Rank F.
 *
 * Beats:
 *   HOOK: in this world everyone gets an awesome skill (he can lift a horse, she never misses), except Kaito,
 *   who got here by dying at his desk;
 *   THEREFORE (pressure) he holds the Skill Orb to get his and begs it to be awesome,
 *   BUT it reads Repair, Rank F, the lowest: he can fix a pot, and everyone laughs;
 *   BUT (turn) the list keeps going, a sword, a cas—, until the Orb can't keep up and cracks;
 *   THEREFORE (action) Sarah shrieks and everyone panics, except Kaito, who fixes things: "REPAIR!!";
 *   THEREFORE (payoff) the Orb is good as new and now says he can fix a castle,
 *   BUT (cliffhanger) he is still Rank F.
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
> guild-hall | WS man(smile>laugh@0.8, idle, tankard, near, @l, tremble@0.8) + sar(smile, cup, crystal-old, left, far, @0.62) + elo(cold, hold, longbow, left, near, @0.9) | zoom-out | 2.4
SND: murmur
KAI (v.o.) [dry; deadpan]: In this world, everyone gets an awesome skill. @2.40~599930699874005957968764850575486046500048632000

> guild-hall | MS man(laugh, idle>toast@0.2, tankard, right, @l, tremble@0.4) | | 1.5
KAI (v.o.) [dry; deadpan]: He can lift a horse. @1.20~059379889920873898540000

> guild-hall | MS elo(cold>proud@0.4, hold, longbow, left, @0.9) | | 1.2
KAI (v.o.) [dry; deadpan]: She never misses. @1.04~049899789898037540000

> guild-hall | CU kai(neutral>tired@0.3, idle, front, @0.42) | | 1.0
KAI (v.o.) [dry; deadpan]: Except me. @0.94~0860098306987642000

## SETUP: THE SKILL ORB
> office | MS kai(tired>dead@1.2, idle, left, @c, cower@1.2) | flashback, flash, punch-in@1.2 | 2.2
SND: flatline +1.0
KAI (v.o.) [dry; deadpan]: I got here by dying at my desk. @1.75~48498639994877359777774467439630000

> guild-hall | MS kai(determined>focus@1.7, idle>proffer@1.2>cup@1.7, takes-crystal-old@1.7, right, @0.42, near) + sar(smile, cup>proffer@0.2, loses-crystal-old@1.7, left, far, @0.62) | whip | 2.6
SND: whoosh
KAI (v.o.) [dry; deadpan]: To get your skill, you hold the Skill Orb. @1.99~0779458300797642695897470009877986530000

> guild-hall | MS kai(focus>squint@0.3, cup, crystal-old, right, @0.42, tremble@0.3) | punch-in | 1.4
KAI (v.o.) [dry; deadpan]: Please be awesome... @1.15~07987437876986007542000

## DOWN: RANK F
> guild-hall | CU kai(squint>shock@0.15>dead@2.0, cup, crystal-old, right, @0.42) | speedlines, handheld | 2.8
SYSTEM (status): Status / Kaito Mizuno / Skill: [Repair] / Rank: F
KAI (v.o.) [dry; deadpan]: Mine is Repair. Rank F. The lowest. @3.06~0598777684377038864430000000009978478875000000005979988763000

> guild-hall | MS kai(dead>wince@1.1, cup, crystal-old, right, @0.42) | shake@1.1 | 1.9
SYSTEM (status): Status / Can mend: a pot
KAI (v.o.) [dry; deadpan]: I can fix... a pot. @1.59~07860986079720000000972887653000

> guild-hall | WS man(laugh, idle, tankard, near, @l, tremble) + kai(wince>sad@0.4, cup, crystal-old, right, @0.42, cower@0.4) + sar(smile>laugh@0.2, idle, left, far, @0.62) + elo(cold>smirk@0.3, hold, longbow, left, near, @0.9) + crowd(laugh) | | 1.2
SND: laughter
KAI (v.o.) [dry; deadpan]: Everyone laughs. @1.04~069669788767876430000

## TURN: CRACK
> guild-hall | CU kai(sad>shock@0.6>panic@2.0, cup, crystal-old, right, @0.42, tremble@2.0) | handheld | 2.7
SYSTEM (status): Status / Can mend: a pot / a sword / a cas—
KAI (v.o.) [dry; deadpan]: But the list keeps going. A sword. A cas— @2.90~0676889700068500099875420007405997653000000006932987653000

> guild-hall | CU | impact, shake | object=crystal:old:cracked on=hands time=day | 2.4
SND: crash
SND: dread
SFX: CRACK!!
KAI (v.o.) [dry; deadpan]: The Skill Orb can't keep up. It cracks. @2.32~0660089866997405864047258530000000982499765200

> guild-hall | CU sar(shock>cry@0.3>terror@1.2, idle>cheek@0.3>pray@1.2, left, @0.62, tremble) | punch-in@1.2 | 1.9
SAR [shrieking; horrified]: It's worth more than this BUILDING! @1.57~0960369850898578640066523200000

> guild-hall | WS man(shock, idle, tankard, near, @l, stagger@0.1) + kai(shock>tired@0.4, cup, crystal-old-cracked, right, @0.42) + sar(terror, pray, left, far, @0.62, tremble) + elo(shock, hold, longbow, left, near, @0.9, back@0.1) + crowd(panic, reach) | shake | 1.2
SND: murmur
KAI (v.o.) [dry; deadpan]: Everyone panics. @1.10~0696898997734776540000

## ACTION: EXCEPT ME
> guild-hall | CU kai(tired>determined@0.6, cup, crystal-old-cracked, right, @0.42, nod@1.2) | | 2.3
KAI (v.o.) [dry; deadpan]: Except me. I fix things. @2.12~086009830698764200000069702970008976663000

> guild-hall | MS kai(determined>squint@0.1, cup, crystal-old-cracked, right, @0.42, recoil@0.2) | repair@0.02 | 1.6
SND: vwoom
SND: miracle
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000
SFX: VWOOOM

## REVEAL: GOOD AS NEW
> guild-hall | CU | sparkle | object=crystal:clear on=hands time=day | 1.1
SND: shine
KAI (v.o.) [dry; deadpan]: Good as new. @0.89~089798449987543000

> guild-hall | MS kai(squint>shock@0.2, cup, crystal-clear, right, @0.42, chin-up, tremble@0.2) | sparkle | 2.1
SYSTEM (status): Status / Can mend: a castle
KAI (v.o.) [dry; deadpan]: Now it says I can fix a castle. @1.85~0598992099778827750870450686403530000

## CLIFFHANGER: STILL RANK F
> guild-hall | MS kai(shock>tired@0.3, cup, crystal-clear, front, @0.42) | | 1.5
SYSTEM (status): Status / Kaito Mizuno / Rank: F
KAI (v.o.) [dry; deadpan]: Still Rank F, though. @1.25~0998697750786005855530000
`;
