/**
 * "My Skill Is Only [Repair]?!", chapter 3, "Can I Repair... People?", told in the "In this world, everyone ...
 * except me" format of repair-ep02-town. The rule this time is the series' own: in this world, everyone throws
 * away what's broken. The examples are quick and get worse (a cracked crown, a snapped sword, a hero who rolled
 * Rank F: the narrator), and then the rule lands on a person.
 *
 * Logline: Kaito Mizuno, the Rank F repairman the king threw out, watches a merchant throw away his wagon guard,
 * the cat girl Mimi, the moment a goblin breaks her; he can't fight, he has only ever fixed things, and the goblins
 * are still coming, so he tries [Repair] on a person. The irony: Repair returns a thing to its original state,
 * and the guard everyone threw away was Rank S.
 *
 * Want: to save the one who was thrown away, as he was (and to live through the next minute).
 * Twist: her original state is Rank S. One cut and the goblins run; the merchant wants her back and can't have her.
 * First frame: Kaito hauled off by two palace guards, "In this world, everyone throws away what's broken." on screen.
 * Last line: "Dead at my desk. ...Never mind.", when he asks what his own original state is. It pays off the
 * banner pinned over the whole reel ("Died at my desk."), and it is why he never uses [Repair] on himself.
 *
 * Beats, as the `##` headers:
 * HOOK         In this world everyone throws away what's broken: a cracked crown, a snapped sword, a hero who
 *              rolled Rank F ("Hi.").
 *   THEREFORE
 * DOWN         when a goblin's club breaks Mimi, the merchant's wagon guard, the merchant throws her away too
 *              ("She's broken! Leave her!") and runs. She can't fight. Neither can Kaito. The goblins come on.
 *   BUT
 * TURN         everyone throws away what's broken, except him: he fixes things. Never a person, though. "REPAIR!!"
 *   THEREFORE
 * REVEAL       Repair returns a thing to its original state, and hers is Rank S. One cut. Now the goblins run.
 *              The merchant wants his guard back; "You threw Mimi away, nya! Mimi is MASTER's now!"
 *   BUT
 * BUTTON       so what is HIS original state? The window: dead at his desk. Never mind.
 *
 * Kept from the chapter: the goblin attack on the wagon, Mimi hurt protecting it, [Repair] tried on a person for
 * the first time, "Master!", "nya". The series rule holds: no window opens on the dead (she speaks before she is
 * mended; his own window is a living man's, and what it says is why he stops).
 * Changed, and why: the chapter's window says "[Repair] works on the living"; here it says what Repair did, in the
 * words chapter 1 gave it (anything goes back to its original state), because that is the turn a stranger can
 * repeat to a friend. Elowen, the slime Pururu and the royal messenger are cut: three more faces in 45 seconds.
 *
 * Stand-ins and engine notes:
 * - The [Repair] flash, with nothing in a hand, centres on the first figure in the shot who is not `fg`, so Mimi
 *   is written first in the REPAIR shot and Kaito kneels beside her. She is on her knees there, not `floor`: a
 *   kneeling Kaito beside a floor-sitter has his head cut off by the two-shot lens.
 * - On the forest road a higher mark is drawn further LEFT (the set is seen from the far side). Marks: the
 *   merchant 0.9, Kaito 0.75, Mimi 0.55, the goblins 0.28 and 0.12. The goblins are on the right and leave that
 *   way; the merchant runs off the left edge and comes back from it.
 * - `red-sky` and `dark` hang over the road from the club to the flash, and lift with it.
 *
 * Timing: under `PACE: tight` the recorded takes set the shot lengths.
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
CAST gob = Goblin, goblin
CAST gb2 = Goblin, goblin
CAST mer = Merchant, servant
CAST grd = Guard, guard
CAST gd2 = Guard, guard
CAST kng = The King, king

## HOOK: EVERYONE THROWS IT AWAY
> throne-room | MS grd(cold, idle>grab@0.1, right, @l) + kai(terror>panic@1.5, @c, struggle) + gd2(cold, idle>grab@0.1, left, @r) | handheld, shake | 3.0
SND: drums
KAI (v.o.) [dry; deadpan]: In this world, everyone throws away what's broken. @2.90~5999304998750000894976876403997628768875557200078720330000

> throne-room | MS kng(cold>laugh@1.0, hold>shoo@0.7, crown-cracked, left, low, drops-crown-cracked@0.7) | snap-zoom | 1.8
SND: clatter +0.9
KAI (v.o.) [dry; deadpan]: A cracked crown? Trash. @1.44~08628965000497667339754300000

> alley-rain | MS gd2(cold>smirk@0.9, hold>shoo@0.6, sword-broken, right, drops-sword-broken@0.6) | whip | 1.8
SND: clank +0.8
KAI (v.o.) [dry; deadpan]: A snapped sword? Trash. @1.44~07808976000599884007964300000

> doors | WS kai(terror, floor, idle>reach@0.45, right, @l, cower@0.15) + grd(cold, idle>push@0.05, left, @r, lunge@0.05) | whip | 1.9
SND: shove
KAI (v.o.) [dry; deadpan]: A hero who rolled Rank F? @1.65~076089989874866987449764006640000

> doors | MS kai(shock>dead@0.25, floor, front, @c) | shut@0.1, shake@0.1 | 1.0
TAG: Kaito Mizuno [Repair] Rank F
SND: slam +0.1
KAI (v.o.) [dry; deadpan]: Hi. @0.65~0299888640000

## DOWN: EVEN PEOPLE
> forest-road | WS mim(determined>fury@0.8, idle>brandish@0.3, daggers, right, @0.55, advance) | zoom-in | 1.4
TAG: Mimi [Wagon Guard]
KAI (v.o.) [dry; deadpan]: Then I met Mimi. @1.20~059887779750587665420000

> forest-road | MS mim(fury, brandish>cut@1.4, daggers, right, @0.55, lunge@1.2) + gob(evil>terror@1.5, brandish>cut@1.3, club, left, @0.28, recoil@1.6) | slash@1.4, impact@1.55, shake@1.55 | 2.3
SND: sword +1.4
MIM [shouting; fierce]: Nobody touches my boss's wagon, nya! @2.51~05999789750054045087537550253045550420007964300000

> forest-road | MS gob(terror>fury@0.2, brandish>cut@0.8, club, left, @0.28, lunge@0.6) + mim(fury>wince@0.85, cut, daggers, right, @0.55, stagger@0.85) | impact@0.85, shake@0.85 | 1.6
SND: thump +0.8
KAI (v.o.) [dry; deadpan]: She takes a club for him. @1.36~007749930823996339776543000

> forest-road | MS mer(panic>angry@0.3, idle>point@0.3, right, @0.9, turn@1.2, run, exit-l@1.3) | handheld | 2.0
MER [shouting; panicked]: She's broken! Leave her! @1.41~0069500999077545799604754000

> forest-road | CU kai(dead, idle, front, @0.75) | snap-zoom | 0.8
KAI (v.o.) [dry; deadpan]: See? @0.60~099766530000

> forest-road | MS mim(wince>tired@0.8, drops-daggers@0.1, belly, left, floor, @0.55, chin-down, pant) | dark, gloomlines, red-sky | 2.4
SND: heartbeat
MIM [weak; breathless]: Mimi can still fight, nya... @1.78~079999707500650045430000487632000000

> forest-road | MS gob(evil, brandish, club, left, @0.28, advance) + gb2(evil, brandish, club, left, @0.12, advance) | dark, red-sky, zoom-in | 2.0
SND: dread
KAI (v.o.) [dry; deadpan]: She can't. Neither can I. @2.06~06938988743400000000499969608865775442000

## TURN: EXCEPT ME
> forest-road | MS mim(tired>sad@1.2, belly, left, floor, @0.55, pant) + kai(sad, idle, right, fg, @0.75, pant) | zoom-in, dark, gloomlines, red-sky | 2.6
KAI (v.o.) [dry; deadpan]: Everyone throws away what's broken. @2.14~4968978876006998628769876476000498600420000

> forest-road | CU kai(sad>determined@0.4>focus@2.3, idle, right, kneeling, @0.75, nod@1.3) | punch-in, dark, red-sky | 3.4
KAI (v.o.) [dry; deadpan]: Except me. I fix things. @2.12~086009830698764200000069702970008976663000
KAI (v.o.) [dry; deadpan]: Never a person, though. @1.31~05997698028850666775540000

> forest-road | MS mim(wince>squint@0.3>happy@1.4, belly>fist-pump@1.4, left, kneeling, @0.55) + kai(focus>squint@0.2, idle>thrust@0.1, right, kneeling, @0.75) | repair@0.2 | 1.6
SND: vwoom
SND: miracle
KAI [shouting; heroic | REPAIR!!!]: REPAIR!! @0.81~0692597766420000
SFX: VWOOOM

## REVEAL: ORIGINAL STATE
> forest-road | MS mim(shock>happy@1.3, idle>fist-pump@1.3, left, @0.55, hop@1.3) | sparkle, godrays | 2.8
SND: shine
SYSTEM (status): Status / Mimi / Restored to: original state / Rank: S
KAI (v.o.) [dry; deadpan]: Repair returns a thing to its original state. @2.53~492499988593078774830597750676087794366640009730000

> forest-road | CU kai(focus>shock@0.2, idle, right, kneeling, @0.75, recoil@0.2) | snap-zoom@0.2 | 1.6
KAI (v.o.) [dry; deadpan]: Hers is... Rank S?! @1.59~09988639875300000039978489864000

> forest-road | MS mim(fury, brandish>cut@0.9, daggers, right, @0.55, lunge@0.7) | speedlines, slash@0.9, impact@1.0, shake@1.0 | 2.2
SND: sword +0.9
MIM [shouting; delighted]: Mimi feels BRAND NEW, nya! @1.67~069998405664003655555666543200000

> forest-road | MS gob(terror, drops-club@0.1, right, @0.28, run, exit-r@0.5) + gb2(panic>terror@0.2, drops-club@0.2, right, @0.12, run, exit-r@0.6) | handheld | 2.0
SND: clatter +0.2
KAI (v.o.) [dry; deadpan]: One cut. Now the goblins run. @2.30~0699873897500000000497784739778477633985330000

> forest-road | MS mer(happy>shock@1.4, idle>reach@0.5, right, @0.9, enter-l, run) | handheld | 1.8
MER [shouting; greedy]: My guard! Come back! @1.23~0598649787202776486540000

> forest-road | MS mim(angry>fury@0.4, idle>point@0.2, left, @0.55) | snap-zoom@0.2 | 1.8
MIM [shouting; furious]: You threw Mimi away, nya! @1.57~0693068999866455430000675420000

> forest-road | MS mim(angry>love@0.3, idle>cling@0.4, right, @0.55, turn@0.3, lunge@0.4) + kai(shock, idle, right, @0.75) | sparkle | 1.8
MIM [squealing; adoring]: Mimi is MASTER's now! @1.41~0499998762365530043045300000

## CLIFFHANGER: MY ORIGINAL STATE
> forest-road | CU kai(shock>focus@0.5, idle>tentative@0.6, front, @0.75) | zoom-in | 2.0
KAI (v.o.) [dry; deadpan]: Wait. What's MY original state? @2.19~28987630000000796028987897994477640078530000

> forest-road | CU kai(focus>dead@0.3, tentative>idle@1.2, front, @0.75) | snap-zoom@0.3 | 2.6
SND: sting +0.2
SYSTEM (status): Status / Kaito Mizuno / Original state: dead at his desk
KAI (v.o.) [dry; deadpan]: Dead at my desk. ...Never mind. @1.99~3987866885697530000000899497877655530000
`;
