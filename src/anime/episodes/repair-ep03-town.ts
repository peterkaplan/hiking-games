/**
 * "My Skill Is Only [Repair]?!", chapter 3, "Can I Repair... People?", as a told story on the structure the hit
 * "In this town" videos share (src/anime/FORMAT.md). The story text the producer approved is
 * src/anime/stories/repair-ep03.txt; this is that text cut into shots, one sentence a shot.
 *
 * The rule: in this world nobody can afford to get hurt (a healer charges one hundred gold for a scraped knee), so
 * everybody is careful. Except Kaito, Rank F, who owns three copper coins and a skill that fixes pots. Mimi the cat
 * girl guards the pot wagon and pays him one fish a pot. Goblins jump the wagon and she goes down. The healer wants
 * ten thousand gold; Kaito's coins, his fish and a lifetime of pot-fixing get the door shut on him. He has one
 * skill and Mimi is not a pot, and he tries it anyway. It works, she pays one fish, and by the next morning the
 * whole town is in his line, the healer last, with a bad knee.
 *
 * Planted early and back at the end: one hundred gold, the knee, one fish, "nobody runs", arguing with goblins.
 *
 * Engine notes:
 * - The engine draws three copper coins and no shoes, so the text's four coins are three and he offers his fish.
 * - On the forest road a higher mark is drawn further LEFT. Marks: Kaito 0.75, Mimi 0.55, goblins 0.28.
 * - The [Repair] flash, with nothing in a hand, centres on the first figure in the shot who is not `fg`, so Mimi is
 *   written first in the REPAIR shot; both kneel, or the two-shot lens cuts his head.
 * - Big shock faces are kept for three turns: Kaito's run to the healer, the window, and the goblin argued with.
 *
 * Timing: under `PACE: tight` the recorded takes set the shot lengths.
 */
export const REPAIR_EP03_TOWN = `TITLE: My Skill Is Only [Repair]?!
EPISODE: 3
HANDLE: @gachascope
HOOKLINE: The Healer Wanted 10,000 Gold, So I Used [Repair] on a Cat Girl
STYLE: cel
OPEN: hot
PACE: tight
SUBS: reel
JUICE: on

CAST kai = Kaito, kaito
CAST mim = Mimi, mimi
CAST hea = Healer, priest
CAST man = Townsman, bigman
CAST gob = Goblin, goblin
CAST gb2 = Goblin, goblin
CAST gb3 = Goblin, goblin

## HOOK: NOBODY CAN AFFORD TO GET HURT
> town-street | MS hea(smirk>proud@1.2, idle>offer@0.4, front, @0.5) | zoom-in | 2.6
TAG: The Healer [100 gold a knee]
SND: drums
KAI (v.o.): In this world, nobody can afford to get hurt. @1.96~089703899840079878650770089644752563000

> town-street | MS man(wince>cry@1.6, idle, right, @0.35) | | 3.0
SYSTEM (status): Healer's bill / Scraped knee / 100 gold
KAI (v.o.): A healer charges one hundred gold coins for a scraped knee. @2.59~0799980398637448778574399730397654007420794006530000

> town-street | CU man(cry>dead@0.6, idle, front, @0.35) | snap-zoom@0.5 | 2.0
SYSTEM (status): Healer's bill / Broken arm / 1,000 gold
KAI (v.o.): A broken arm costs one thousand. @1.59~05993998887349600698509765042000

> town-street | WS man(squint, idle, right, @0.3, advance) + hea(smirk, idle, left, @0.7) | zoom-in | 2.4
KAI (v.o.): So everybody here is very, very careful. @2.01~0799877976648875503997763697502862030000

> town-street | MS man(neutral>squint@0.3, idle, right, @0.3, tremble) | | 1.0
KAI (v.o.): Nobody runs. @0.89~099878776976442000

> town-street | MS man(squint>wince@0.4, idle, front, @0.3, chin-up) | rise | 1.0
KAI (v.o.): Nobody climbs. @0.94~0998797604976543000

> town-street | MS man(smile, idle, right, @0.35, nod@0.5) + gob(evil>smirk@0.8, brandish, club, left, @0.65) | | 1.8
KAI (v.o.): Nobody argues with goblins. @1.41~0997977588637455077734532000

## SETUP: EXCEPT ME
> town-street | MS kai(determined>proud@0.5, idle>fist-pump@0.5, left, run) | follow, speedlines, impact@0.15 | 1.0
TAG: Kaito Mizuno [Rank F]
SND: whoosh
KAI (v.o.): Except me. @0.76~050694798640000

> town-street | MS kai(smile>proud@1.2, idle>offer@0.3, coins, right) | zoom-in | 2.6
KAI (v.o.): My name is Kaito, and I own three copper coins. @2.30~0689995049787750003899986069426843603975320000

> town-street | CU kai(proud>neutral@1.4, idle, front) | | 2.4
SYSTEM (status): Status / Kaito Mizuno / Skill: [Repair] / Rank: F
KAI (v.o.): I also own one skill, called Repair. @1.65~089808998897002996408857067430000

> town-street | MS kai(neutral>dead@1.3, hold>show@0.4, pot, right) | punch-in@1.3, impact@1.3 | 2.6
KAI (v.o.): It fixes pots, which is why I am Rank F. @1.96~003903740698630048075999888889862853000

## SETUP: MIMI
> forest-road | WS mim(determined>proud@0.8, idle>brandish@0.4, daggers, right, @0.55) | zoom-in | 2.4
TAG: Mimi [Wagon Guard]
KAI (v.o.): Mimi the cat girl guards the pot wagon. @1.85~0999760985009984598607338633875232000

> forest-road | MS mim(blush>smile@1.0, idle>offer@0.3, pot-cracked, right, @0.55) + kai(tired, idle, left, @0.75) | | 2.4
KAI (v.o.): She breaks a lot of pots, and I fix them. @1.65~278946998850587630587726700542000

> forest-road | MS mim(smile>happy@0.6, idle>offer@0.2, fish, right, @0.55) + kai(tired>dead@0.9, idle, left, @0.75) | | 2.0
KAI (v.o.): She pays me one fish per pot. @1.41~3589749889870793008407742000

## DOWN: THREE GOBLINS
> forest-road | WS mim(determined>fury@0.8, idle>brandish@0.9, daggers, right, @0.55) + gob(evil, brandish, club, left, @0.28, advance) + gb2(evil, brandish, club, right, @0.12, advance) | zoom-in, shake@0.3 | 2.4
SND: drums
KAI (v.o.): Then one morning, three goblins jump the wagon. @2.04~08998999765002863887637760059407786423000

> forest-road | MS mim(fury, brandish>cut@1.4, daggers, right, @0.55, lunge@1.2) + gob(evil>cry@1.5, brandish>cut@1.3, club, left, @0.28, recoil@1.6) | slash@1.4, impact@1.55, shake@1.55 | 2.3
SND: sword +1.4
MIM [shouting; fierce]: Nobody touches these pots, nya! @1.54~0999885070460630055300453200000

> forest-road | MS gob(cry, drops-club@0.1, right, @0.28, run, exit-r@1.0) | handheld | 1.4
SND: clatter +0.2
KAI (v.o.): Mimi beats the first goblin. @1.41~3999769407259830497735530000

> forest-road | MS mim(fury, brandish>cut@0.6, daggers, left, @0.55, lunge@0.4) + gb2(evil>cry@0.7, brandish, club, right, @0.28, recoil@0.8) | speedlines, slash@0.6, impact@0.75, shake@0.75 | 1.5
SND: sword +0.6
KAI (v.o.): Mimi beats the second goblin. @1.44~09996496005309557578763530000

> forest-road | MS mim(fury>wince@1.7, cut, daggers, right, @0.55, stagger@1.7) + gb3(evil>fury@0.9, brandish>cut@1.6, club-big, left, @0.28, lunge@1.4) | impact@1.7, shake@1.7 | 2.3
SND: thump +1.7
KAI (v.o.): The third goblin brought a much bigger club. @1.91~22899539877488857987785008674059530000

> forest-road | MS mim(wince>tired@0.8, drops-daggers@0.1, belly, left, floor, @0.55, chin-down, pant) | impact, dark, gloomlines, red-sky | 2.4
SND: heartbeat
KAI (v.o.): Mimi goes down, and she does not get up. @1.70~3898399730986654542557287307540000

## HUMILIATION: THREE TRIES
> town-street | MS kai(panic>determined@0.8, idle, right, run) | follow, speedlines | 1.6
SND: whoosh
KAI (v.o.): I run to the healer's door. @1.31~09798745572896850397530000

> town-street | MS kai(sad, idle, right, @0.35) + hea(cold>smirk@1.2, idle>offer@0.6, left, @0.65) | | 2.4
HEA [flat; bored]: A wound like that is ten thousand gold. @2.25~089998875289840000793039886788889959865430000

> town-street | MS kai(sad>smile@0.4, idle>offer@0.2, coins, right, @0.35) + hea(cold>laugh@1.6, idle, left, @0.65, tremble@1.6) | | 2.6
SND: laughter +1.6
KAI (v.o.): I offer him my three copper coins, and he laughs. @2.04~07992799888607603870630797650576778852000

> town-street | MS kai(determined, idle>offer@0.2, fish, right, @0.35) + hea(laugh, idle, left, @0.65, tremble) | punch-in@1.2 | 2.4
KAI (v.o.): I offer him my fish, and he laughs harder. @1.91~09990799887705962000678797500388430000

> town-street | MS kai(cry, idle>reach@0.3, right, kneeling, @0.35) + hea(cold, idle, left, @0.65) | | 2.0
KAI (v.o.): I offer to fix his pots for life. @1.44~09994977290660487008888640000

> town-street | MS kai(sad>dead@0.5, idle, right, kneeling, @0.35) | impact@0.45, shake@0.45 | 1.2
SND: slam +0.4
SFX: SLAM
KAI (v.o.): He shuts the door. @0.94~0463884049699853000

## TURN: LAST CHANCE
> forest-road | CU mim(tired>sad@0.8, belly, left, floor, @0.55, chin-down, pant) | zoom-in, dark, gloomlines, red-sky | 2.0
SND: heartbeat
KAI (v.o.): Back on the road, Mimi has gone quiet. @1.59~09558979998559888724875049532000

> forest-road | CU kai(sad>determined@1.0, idle, right, kneeling, @0.75, nod@1.2) | punch-in, dark, red-sky | 2.0
KAI (v.o.): I have one skill, and it fixes pots. @1.59~07959860079877874076055007742000

> forest-road | MS mim(tired>sad@0.5, belly, left, floor, @0.55, pant) + kai(sad, idle, right, fg, @0.75, pant) | zoom-in, dark, gloomlines, red-sky | 1.4
KAI (v.o.): Mimi is not a pot. @1.10~0998878639877037530000

> forest-road | CU kai(determined>focus@0.3, idle, right, kneeling, @0.75) | punch-in@0.3, dark, red-sky | 1.2
KAI (v.o.): I try it anyway. @0.99~04706988798978542000

> forest-road | MS mim(wince>squint@0.3>happy@1.4, belly>fist-pump@1.4, left, kneeling, @0.55) + kai(focus>squint@0.2, idle>thrust@0.1, right, kneeling, @0.75) | repair@0.2 | 1.6
SND: vwoom
SND: miracle
KAI [shouting; heroic | REPAIR!!!]: REPAIR! @0.65~0886999750000
SFX: VWOOOM

## REVERSAL: IT WORKS
> forest-road | CU mim(squint>neutral@0.6>smile@1.5, idle, left, kneeling, @0.55) | sparkle, godrays, zoom-in | 2.2
SND: shine
KAI (v.o.): The wound closes like a crack in a bowl. @1.80~379997009884546835007750675287430000

> forest-road | MS mim(happy, idle>fist-pump@0.3, left, @0.55, hop@0.3) | sparkle, godrays | 1.8
MIM [squealing; delighted]: Mimi feels brand new, nya! @1.25~4997036630065567643200000

## REVEAL: POTS, SWORDS AND CAT GIRLS
> forest-road | CU kai(shock>smirk@1.4, idle, front, @0.75) | | 2.6
SYSTEM (status): Status / [Repair] fixes: / pots / swords / cat girls
KAI (v.o.): So it fixes pots, swords, and cat girls. @2.01~0993860760687630005999848760874066430000

> forest-road | MS kai(smile>dead@0.6, hold>show@0.2, fish, right, @0.75) | sparkle, punch-in@0.6, impact@0.6 | 1.6
KAI (v.o.): She pays me one fish. @1.15~46598748879760495200000

> town-street | WS kai(tired>dead@1.2, idle, left, @0.72) + man(smile>happy@0.8, idle, right, @0.5, hop@0.8) + mim(happy, idle, right, @0.3, nod@0.5) | zoom-in | 2.6
KAI (v.o.): By the next morning, there is a line outside my door. @2.19~06988006999864006849798777765008747543640000

> town-street | MS kai(smirk, hold>show@0.3, fish, front) | punch-in@1.6 | 3.0
SYSTEM (sign): Kaito's Repairs / Any wound: 1 fish
KAI (v.o.): The healer charges one hundred gold, and I charge one fish. @2.90~0479998028883563786877638986400000698603987238763075000000

> town-street | MS man(happy, idle>fist-pump@1.0, left, @0.5, enter-r, hop@1.2) | speedlines | 2.2
KAI (v.o.): Now everybody runs, and everybody climbs. @1.96~079998789787798764027996789670078532000

> town-street | MS man(angry>fury@0.4, idle>point@0.3, right, @0.35, lunge@0.4) + gob(evil>panic@0.5, idle, left, @0.65, recoil@0.6) | shake@0.5 | 2.0
KAI (v.o.): Somebody even argued with a goblin. @1.70~0896977468873798347556627865242000

## CLIFFHANGER: THE HEALER'S KNEE
> town-street | MS hea(blush>sad@1.0, idle, right, @0.4, enter-l) | zoom-in | 2.4
TAG: The Healer [last in line]
KAI (v.o.): Today the last man in my line is the healer. @1.91~03996989863068778788787654405337630000

> town-street | CU hea(wince>blush@0.6, idle, right, @0.4, tremble@0.6) | punch-in@0.6 | 1.4
KAI (v.o.): He says it is his knee. @1.15~36099586945844886430000

> town-street | CU kai(neutral>smirk@0.5, idle, front) | | 2.4
SND: coins +0.6
SYSTEM (status): Bill / The healer's knee / ??? fish
KAI (v.o.): What should I charge him? @1.15~05806998327988336540000
`;
