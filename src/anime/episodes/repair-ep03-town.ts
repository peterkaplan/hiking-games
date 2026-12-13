/**
 * "My Skill Is Only [Repair]?!", chapter 3, "Can I Repair... People?", told in the "In this world, everyone ...
 * except" format of repair-ep02-town: the rule on the first frame, a few examples that get sillier, one deadpan
 * narrator in short flat sentences, and the rule turned round at the end.
 *
 * Logline: in a world where even the Hero runs when goblins attack, Kaito Mizuno, Rank F and the fastest runner
 * of them all, finds his legs taking him back to the one cat girl who didn't run, Mimi, with nothing but a skill
 * that fixes pots; it turns out to fix cat girls too, so she can't be kept down, and the Hero ends up in his
 * repair queue, behind a pot.
 *
 * Want: to save the one who stayed.
 * Twist: [Repair] works on a person, and a fighter who is repaired every time she is hit cannot lose.
 * First frame: the Hero, Rank S, sprinting away, "In this world, when goblins attack, even the Hero runs."
 * Last line: "Still Rank F. The Hero's in my queue. Behind a pot."
 *
 * Beats, as the `##` headers:
 * HOOK         when goblins attack even the Hero runs; the slime outruns the Hero; Kaito outruns the slime.
 *   BUT
 * DOWN         one cat girl doesn't run. She gets one goblin; there are two. She goes down; nobody runs back.
 *   BUT
 * TURN         Kaito's legs turn round. No healer, no Hero, just a Rank F who fixes pots. She is not a pot. "REPAIR!!"
 *   THEREFORE
 * REVEAL       it works on pots, swords and cat girls: hit, repair, hit, repair. "SHE WON'T STAY BROKEN!" Now the
 *              goblins run.
 *   THEREFORE
 * CLIFFHANGER  Mimi calls him Master (that is not how repairs work), and the Hero runs back with the sword he
 *              broke running. Still Rank F; the Hero is in his queue, behind a pot.
 *
 * Kept from the chapter: the goblin attack on the wagon, Mimi hurt protecting it, [Repair] tried on a person for
 * the first time and its window, "Master!", "nya". No window opens on the dead: Mimi is plainly alive when mended.
 * Cut: Elowen and her jealousy, taming the slime (it is one of the runners), the royal messenger, the merchant.
 * The first cut of this version ran 64 s with five runners; two cold readers would have swiped during them.
 *
 * Stand-ins and engine notes:
 * - The [Repair] flash, with nothing in a hand, centres on the first figure in the shot who is not `fg`, so Mimi
 *   is written first in the REPAIR shot and Kaito kneels beside her; both kneel, or the two-shot lens cuts his head.
 * - On the forest road a higher mark is drawn further LEFT. Marks: Kaito 0.75, Mimi 0.55, the goblins 0.28 and
 *   0.12. Everyone flees off the left edge; the goblins are on the right and leave that way.
 * - `red-sky` and `dark` hang over the road from her fall to the flash, and lift with it.
 *
 * Timing: under `PACE: tight` the recorded takes set the shot lengths.
 */
export const REPAIR_EP03_TOWN = `TITLE: My Skill Is Only [Repair]?!
EPISODE: 3
HANDLE: @gachascope
HOOKLINE: When goblins attack, everyone runs.
STYLE: cel
OPEN: hot
PACE: tight
SUBS: reel

CAST kai = Kaito, kaito
CAST mim = Mimi, mimi
CAST gob = Goblin, goblin
CAST gb2 = Goblin, goblin
CAST tak = Takeru, takeru
CAST slm = Slime, slime

## HOOK: EVEN THE HERO RUNS
> forest-road | MS tak(panic>terror@0.8, idle, sword, left, run) | follow, speedlines, sparkle | 3.0
TAG: Takeru [Hero] Rank S
SND: drums
KAI (v.o.) [dry; deadpan]: When goblins attack, even the Hero runs. @2.51~06979989369847407864000000796886089999859864320000

> forest-road | WS slm(panic, idle, left, far, @0.5, hop@0.2, run, exit-l@1.2) | | 1.9
KAI (v.o.) [dry; deadpan]: The slime outruns the Hero. Somehow. @2.46~0660099778768704987607569877540000004976464330000

> forest-road | MS kai(panic>proud@1.0, idle>fist-pump@1.2, left, run) | follow, speedlines | 2.4
TAG: Kaito Mizuno [Rank F]
KAI (v.o.) [dry; deadpan]: I outrun the slime. I'm Rank F. I practise. @3.50~0597687049978600897754320000000598899877467864000000009982997605963000

## DOWN: EXCEPT ONE CAT GIRL
> forest-road | WS mim(determined>fury@0.8, idle>brandish@0.3, daggers, right, @0.55, advance) | zoom-in | 1.4
TAG: Mimi [Wagon Guard]
KAI (v.o.) [dry; deadpan]: Except one cat girl. @1.44~08603960579886087500797542000

> forest-road | MS mim(fury, brandish>cut@1.4, daggers, right, @0.55, lunge@1.2) + gob(evil>terror@1.5, brandish>cut@1.3, club, left, @0.28, recoil@1.6) | slash@1.4, impact@1.55, shake@1.55 | 2.3
SND: sword +1.4
MIM [shouting; fierce]: Nobody touches this wagon, nya! @2.06~05999596730060053052045542432007864300000

> forest-road | MS gob(terror>fury@0.2, brandish>cut@0.8, club, left, @0.28, lunge@0.6) + mim(fury>wince@0.85, cut, daggers, right, @0.55, stagger@0.85) | impact@0.85, shake@0.85 | 2.0
SND: thump +0.8
KAI (v.o.) [dry; deadpan]: She gets one goblin. There are two. @2.61~0087499300898859878457643000000007999840289976530000

> forest-road | MS mim(wince>tired@0.6, drops-daggers@0.1, belly, left, floor, @0.55, chin-down, pant) | impact, dark, gloomlines, red-sky | 2.0
SND: heartbeat
KAI (v.o.) [dry; deadpan]: She goes down. Nobody runs back. @2.40~048499963097655432000000079966866587664048532000

## TURN: MY LEGS TURN AROUND
> forest-road | MS kai(panic>shock@0.5>determined@1.5, idle, left, run, turn@0.9) | follow, dark, red-sky | 2.4
KAI (v.o.) [dry; deadpan]: My legs turn around. I didn't ask them to. @2.80~05998899730039979887644400000000898899886008882288640000

> forest-road | MS mim(tired>sad@1.0, belly, left, floor, @0.55, pant) + kai(sad, idle, right, fg, @0.75, pant) | zoom-in, dark, gloomlines, red-sky | 1.6
KAI (v.o.) [dry; deadpan]: No healer. No Hero. @2.01~0599983378776430000000599883288876543000

> forest-road | CU kai(sad>determined@0.6, idle, right, kneeling, @0.75, nod@1.0) | punch-in, dark, red-sky | 1.9
KAI (v.o.) [dry; deadpan]: Just a Rank F who fixes pots. @1.75~09840979775359732840920563058643000

> forest-road | CU mim(tired>wince@0.6, belly, left, floor, @0.55, chin-down, pant) | zoom-in, dark, gloomlines, red-sky | 1.3
SND: heartbeat
KAI (v.o.) [dry; deadpan]: She is not a pot. @1.04~048984998860686542000

> forest-road | MS mim(wince>squint@0.3>happy@1.4, belly>fist-pump@1.4, left, kneeling, @0.55) + kai(focus>squint@0.2, idle>thrust@0.1, right, kneeling, @0.75) | repair@0.2 | 1.6
SND: vwoom
SND: miracle
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000
SFX: VWOOOM

## REVEAL: SHE WON'T STAY BROKEN
> forest-road | CU mim(shock>happy@1.3, idle>fist-pump@1.3, front, @0.55, hop@1.3) | sparkle, godrays | 2.8
SND: shine
SYSTEM (status): Status / [Repair] works on: / pots / swords / cat girls
KAI (v.o.) [dry; deadpan]: It works on pots. Swords. And cat girls. @2.85~078699308775377650000009986543000000006962797434998653000

> forest-road | MS mim(fury, brandish>cut@0.7, daggers, right, @0.55, lunge@0.5) + gob(evil>terror@0.8, brandish, club, left, @0.28, recoil@0.9) | speedlines, slash@0.7, impact@0.85, shake@0.85 | 1.4
SND: sword +0.7
MIM [shouting; delighted]: Good as new, nya! @0.97~0798609989754333000

> forest-road | MS gob(fury, brandish>cut@0.3, club, left, @0.28, lunge@0.15) + mim(fury>wince@0.35, cut, daggers, right, @0.55, stagger@0.35) | impact@0.35, shake@0.35 | 0.9
SND: thump +0.3
KAI (v.o.) [dry; deadpan]: She gets hit. @0.89~076597403697500000

> forest-road | CU mim(wince>fury@0.3, cut, daggers, right, @0.55) | repair@0.05 | 0.8
SND: vwoom
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000

> forest-road | CU mim(fury>wince@0.12, cut, daggers, right, @0.55, recoil@0.1) | impact@0.1, shake@0.1, tilt | 0.5
SND: thump +0.1
KAI (v.o.) [dry; deadpan]: Hit. @0.50~0397600000

> forest-road | CU kai(focus>squint@0.15, idle>thrust@0.05, right, @0.75) | flash, speedlines | 0.8
SND: vwoom
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000

> forest-road | MS gob(panic>terror@0.3, idle, left, @0.28, cower@0.3, tremble) | speedlines, zoom-in, impact@0.3 | 2.0
GOB [shrieking; terrified]: SHE WON'T STAY BROKEN! @1.41~0008798500088836997046543000

> forest-road | MS gob(terror, drops-club@0.1, right, @0.28, run, exit-r@0.5) + gb2(panic>terror@0.2, drops-club@0.2, right, @0.12, run, exit-r@0.6) | handheld | 1.6
SND: clatter +0.2
KAI (v.o.) [dry; deadpan]: Now the goblins run. @1.41~0697786639777477623985430000

## CLIFFHANGER: BEHIND A POT
> forest-road | MS mim(happy>love@0.3, idle>cling@0.4, right, @0.55, turn@0.3, lunge@0.4) + kai(shock>dead@2.0, idle, right, @0.75) | sparkle | 3.4
MIM [squealing; adoring]: You fixed Mimi! MASTER, nya! @2.27~089608000699864330000000499720064337754320000
KAI (v.o.) [dry; deadpan]: That's not how repairs work. @1.49~795039974578887058884369963000

> forest-road | MS tak(sad>blush@1.2, hold>show@0.6, sword-broken, right) | zoom-in, impact@0.6 | 3.0
SND: clatter +0.6
KAI (v.o.) [dry; deadpan]: Then the Hero runs back. He broke his sword. Running. @3.29~079872899898758866405854200000006849980770059988833000599775430000

> forest-road | CU kai(tired>smirk@0.8, idle, front, @0.75, nod@1.2) | | 3.0
SND: coins +1.0
SYSTEM (status): Status / Repair queue / 1. A pot / 2. The Hero
KAI (v.o.) [dry; deadpan]: Still Rank F. The Hero's in my queue. Behind a pot. @3.63~0999799776468843000000068369989887458777400377432000000098888940787642000
`;
