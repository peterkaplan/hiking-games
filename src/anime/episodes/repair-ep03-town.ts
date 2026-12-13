/**
 * "My Skill Is Only [Repair]?!", chapter 3, "Can I Repair... People?", told in the "In this world, everyone ...
 * except" format of repair-ep02-town, pushed further: the rule on the first frame, fast examples that get sillier
 * (the merchant, the guards and the healer, a slime, Kaito's partner Elowen the elf archer, the narrator himself),
 * one deadpan narrator in short flat sentences, and the refrain used twice as the spine: "In this world... Except
 * one cat girl" for Mimi, then "In this world, nobody stays to heal her. Except me" for Kaito.
 *
 * Logline: Kaito Mizuno, a Rank F repairman who ran from the goblins like everyone else, wants to save the one
 * cat girl who didn't, Mimi, as she lies dying by the wagon she saved, but [Repair] has only ever fixed things,
 * never a person; the irony is that the skill everyone ranks lowest is the only cure on the road, and fixing one
 * girl leaves him with another one broken.
 *
 * Want: to save Mimi (under it: for once, not to be the one who ran).
 * Twist: [Repair] works on the living. She is alive, so it mends her, good as new, and she swears to follow him.
 * First frame: Kaito running, a goblin's club coming down behind him, "In this world, goblins attack." on screen.
 * Last line: "I fixed one girl. Can I fix the other one?", on Kaito, with Mimi clinging to him and Elowen fuming.
 *
 * Beats, as the `##` headers:
 * HOOK         In this world, goblins attack and everyone runs: the merchant (ditching his wagon), the guards
 *              and the healer, a slime ("Somehow."), his partner Elowen ("It's TACTICAL!"), and Kaito.
 *   BUT
 * DOWN         Kaito runs too ("Me too. I'm Rank F."), but one cat girl doesn't run: Mimi stands by the wagon ("Nobody touches this wagon, nya!"), cuts one
 *              goblin down and takes the other's club to the gut; the goblins run. She wins. Then she falls over.
 *   THEREFORE
 * TURN         Kaito runs back anyway. She asks if the wagon is okay; the wagon's fine, she's dying.
 *              In this world nobody stays to heal her. Except Kaito: he fixes things. Never a person, though.
 *   BUT
 * REVEAL       he tries anyway, "REPAIR!!", and she's good as new: still Rank F, but [Repair] works on the living.
 *   THEREFORE
 * CLIFFHANGER  Mimi swears to follow her Master forever, BUT Elowen is back ("KAITO! Where did y— M-MASTER?!"),
 *              and Kaito, who fixed one girl, wonders if he can fix the other.
 *
 * Kept from the chapter: the goblin attack on the wagon, Mimi hurt protecting it and about to die, [Repair] tried
 * on a person for the first time, the window that says it works on the living, "Master!", "nya", Elowen jealous.
 * The series rule from the chapter 2 sign-off holds: no window opens on the dead. Mimi is plainly alive when she
 * is mended (she speaks, she pants, her eyes stay open), and the line says "the living" in so many words.
 * Cut, and why:
 * - Elowen seeing a window fail to open on a dead goblin: it pays off her mother's bow from chapter 2, which a
 *   stranger has not seen, and it is a second mechanism in a 50-second short. The book chapter keeps it.
 * - Taming Pururu: the slime is one of the runners, unnamed. A fourth named character and its taming will not fit.
 * - The royal messenger: a new character for the last 3 seconds; the jealousy button ends it on the three faces
 *   the viewer already has.
 *
 * Stand-ins and engine notes:
 * - The [Repair] flash, with nothing in a hand, centres on the first figure in the shot who is not `fg`, so Mimi
 *   is written first in the REPAIR shot and Kaito kneels beside her, his face in frame for his shout. She sits on
 *   the road (`floor`), not `lying`: lying, she would be staged under a standing Kaito and the flash would centre
 *   on him, and a kneel with arms locked onto her chest (`pump`) is drawn as chest compressions, which would read
 *   as bringing back the dead.
 * - Her wound is the club's `impact` with her wince, then `belly` (a hand on her gut), `dark` and `gloomlines`
 *   until the flash; inside it she goes to a grin and a fist pump.
 * - On the forest road a higher mark is drawn further LEFT (the set is seen from the far side), so the marks
 *   below read right to left on screen. Every runner runs with `run`, and `follow` trucks the lens after them.
 *
 * Screen direction: everyone flees off the left edge; the goblins are on the right and go back that way; Mimi
 * stands before the wagon facing right, at the goblins; after she falls she faces left, to Kaito, who comes back
 * in off the left edge and kneels on her left facing right; Elowen comes back on the left, behind him. Marks:
 * Elowen 0.9, Kaito 0.75, Mimi 0.55, the goblins 0.28 and 0.12.
 *
 * Timing: under `PACE: tight` the recorded takes set the shot lengths; timed faces, gestures and moves are set
 * from the takes. "REPAIR!!" and "Except me. I fix things." are word for word, with the same directions, as in
 * repair-ep02-town, so their existing takes are reused.
 */
export const REPAIR_EP03_TOWN = `TITLE: My Skill Is Only [Repair]?!
EPISODE: 3
HANDLE: @gachascope
HOOKLINE: Died at my desk. Reborn as a Rank F repairman.
STYLE: cel
OPEN: hot
PACE: tight
SUBS: reel

CAST kai = Kaito, kaito
CAST mim = Mimi, mimi
CAST elo = Elowen, elowen
CAST gob = Goblin, goblin
CAST gb2 = Goblin, goblin
CAST mer = Merchant, servant
CAST gd1 = Guard, guard
CAST gd2 = Guard, guard
CAST hea = Healer, priest
CAST slm = Slime, slime

## HOOK: EVERYONE RUNS
> forest-road | MS kai(panic>terror@0.6, idle>raise@0.6, right, @0.65, recoil@0.75) + gob(evil>fury@0.3, brandish>cut@0.7, club, left, @0.3, lunge@0.6) | speedlines, impact@0.8, shake@0.8 | 1.9
TAG: Kaito Mizuno [Repair]
SND: drums
SND: whoosh +0.6
KAI (v.o.) [dry; deadpan]: In this world, goblins attack. @1.75~04999305998763239676476545037530000

> forest-road | MS mer(panic>terror@1.2, idle>raise@0.2, left, run, exit-l@2.6) | follow | 2.6
KAI (v.o.) [dry; deadpan]: Everyone runs. The merchant ditches his wagon. @3.00~069669788766986543000000008999950287600392064673598662532000

> forest-road | MS gd1(terror, idle>shield@0.2, left, run, exit-l@1.7) + gd2(panic>terror@0.4, idle, left, far, run, exit-l@1.9) + hea(panic>terror@0.2, idle>raise@0.2, left, near, run, exit-l@1.0) | follow | 2.0
KAI (v.o.) [dry; deadpan]: The healer outruns the guards. @1.65~058499798357604966603638764330000

> forest-road | WS slm(panic, idle, left, far, @0.5, hop@0.2, run, exit-l@1.2) | | 1.9
KAI (v.o.) [dry; deadpan]: The slime runs. Somehow. @1.59~07600997787899766400597545433000

> forest-road | MS elo(panic>angry@2.0, idle>clutch@2.0, longbow, left, run) | handheld, snap-zoom@2.3 | 3.1
TAG: Elowen [Elf Archer]
KAI (v.o.) [dry; deadpan]: Even my partner, Elowen, runs. @1.91~29798877028740676277899875559764330000
ELO [shouting; indignant | It's TACTICAL!!]: It's TACTICAL! @1.07~059400699408289865000

## DOWN: ME TOO. EXCEPT ONE CAT GIRL
> forest-road | MS kai(panic>dead@0.9, idle, left, run, turn@1.6) | follow | 2.0
KAI (v.o.) [dry; deadpan]: Me too. I'm Rank F. @2.01~0699602998764300000005988898774579740000

> forest-road | WS mim(determined>fury@1.5, idle>brandish@0.5, daggers, right, @0.55, advance) | zoom-in | 2.8
TAG: Mimi [Beastkin Warrior]
KAI (v.o.) [dry; deadpan]: Except one cat girl. She doesn't run. @2.61~0860396057988608750079754200000000679959659976542000

> forest-road | MS mim(fury, brandish>cut@1.4, daggers, right, @0.55, lunge@1.2) + gob(evil>terror@1.5, brandish>cut@1.3, club, left, @0.28, recoil@1.6) | slash@1.4, impact@1.55, shake@1.55 | 2.3
SND: sword +1.4
MIM [shouting; fierce]: Nobody touches this wagon, nya! @2.06~05999596730060053052045542432007864300000

> forest-road | MS gob(terror>fury@0.2, brandish>cut@0.8, club, left, @0.28, lunge@0.6) + mim(fury>wince@0.85, cut, daggers, right, @0.55, stagger@0.85) | impact@0.85, shake@0.85 | 1.6
SND: thump +0.8
KAI (v.o.) [dry; deadpan]: She takes a club to the gut. @1.36~077398307328984475649742000

> forest-road | MS gob(terror, drops-club@0.1, right, @0.28, run, exit-r@0.5) + gb2(panic>terror@0.2, drops-club@0.2, right, @0.12, run, exit-r@0.6) | handheld | 1.6
SND: clatter +0.2
KAI (v.o.) [dry; deadpan]: Now the goblins run. @1.41~0697786639777477623985430000

> forest-road | MS mim(wince>tired@0.8, drops-daggers@0.1, belly, left, floor, @0.55, chin-down, pant) | impact, dark, gloomlines | 2.4
SND: heartbeat
KAI (v.o.) [dry; deadpan]: She wins. Then she falls over. @2.19~06979987763300000000984583088885589845542000

## TURN: EXCEPT ME
> forest-road | MS mim(tired>sad@3.2, belly, left, floor, @0.55, pant) + kai(panic>shock@1.4, idle, right, fg, @0.75, pant) | dark, gloomlines | 3.9
KAI (v.o.) [dry; deadpan]: I run back anyway. @1.36~059879887696405888675430000
MIM [weak; breathless]: Is the wagon... okay, nya? @1.96~098259776534332000000099504788755432000

> forest-road | WS kai(shock>sad@1.0, idle>reach@1.0, right, kneeling, @0.75) + mim(tired, belly, left, floor, @0.55, pant) | zoom-in, dark, gloomlines | 2.2
KAI (v.o.) [dry; deadpan]: The wagon's fine. She's dying. @2.35~07979774875009766443000000000796369777764430000

> forest-road | CU mim(tired>wince@1.4, belly, left, floor, @0.55, chin-down, pant) | zoom-in, dark, gloomlines | 2.6
SND: heartbeat
SFX: ba-dump
KAI (v.o.) [dry; deadpan]: In this world, nobody stays to heal her. @2.25~049994049987620599848663007750053068750442000

> forest-road | CU kai(sad>determined@0.4>focus@2.3, idle, right, kneeling, @0.75, nod@1.3) | punch-in, dark, gloomlines | 3.9
KAI (v.o.) [dry; deadpan]: Except me. I fix things. @2.12~086009830698764200000069702970008976663000
KAI (v.o.) [dry; deadpan]: Never a person, though. @1.31~05997698028850666775540000

## REVEAL: THE LIVING
> forest-road | MS mim(wince>squint@0.3>happy@1.4, belly>fist-pump@1.4, left, kneeling, @0.55) + kai(focus>squint@0.2, idle>thrust@0.1, right, kneeling, @0.75) | repair@0.2 | 2.7
SND: vwoom
SND: miracle
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000
SFX: VWOOOM
KAI (v.o.) [dry; deadpan]: She's good as new. @1.15~00795339898379986542000

> forest-road | CU kai(squint>focus@0.3, idle, right, kneeling, @0.75, tremble) | sparkle | 3.1
SND: shine
SYSTEM (status): Status / [Repair] Rank F / Works on: the living
KAI (v.o.) [dry; deadpan]: Still Rank F. But Repair works on the living. @2.74~0999799776368843000000077693069788588400877768936330000

## CLIFFHANGER: MASTER?!
> forest-road | MS mim(shock>love@0.2, idle>cling@0.5, left, kneeling, @0.55, lunge@0.4) + kai(focus>shock@0.5, idle, right, kneeling, @0.75) | sparkle | 2.6
MIM [squealing; adoring]: MASTER! Mimi follows you forever, nya! @2.85~069864004432000000099999700656554043043540000005743200000

> forest-road | MS elo(panic>shock@1.4>fury@1.9, idle>clutch@1.9, longbow, right, @0.9, enter-l, run, hop@1.5) | snap-zoom@1.5 | 2.8
SND: quiet
ELO [shrieking; jealous]: KAITO! Where did y— M-MASTER?! @2.56~004999799765300000000998559787640007998764026642000

> forest-road | MS kai(shock>dead@1.0, idle, right, kneeling, @0.75, near, turn@1.1) + mim(love, cling, left, kneeling, @0.55) + elo(fury>cry@1.5, clutch, longbow, right, @0.9, tremble) | | 3.3
KAI (v.o.) [dry; deadpan]: I fixed one girl. Can I fix the other one? @2.90~0686049600259877599754200000008998700880003878969765432000
`;
