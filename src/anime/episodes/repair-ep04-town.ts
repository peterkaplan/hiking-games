/**
 * "My Skill Is Only [Repair]?!", chapter 4, "I Can't Beat a Slime, So I Fixed the Sword That Killed a Dragon", as a
 * told story on the structure the hit "In this town" videos share (src/anime/FORMAT.md). The story text the producer
 * approved is src/anime/stories/repair-ep04.txt; this is that text cut into shots, one sentence a shot.
 *
 * The rule: in this town everybody hunts monsters (beginners slimes, pros goblins, S ranks ogres). Except Kaito,
 * Rank F, level one, who has never killed a slime: Pururu the slime beats him three mornings running. Then a Rank A
 * dragon lands on the mountain road, a whole party (Princess Lenore, Nico the Mage, Mimi) goes down one by one,
 * Lenore's sword snaps on its scales, and the one thing Kaito can do is fix it. The sword comes back better than new;
 * she cuts the fire, the dragon and the red sky in half. He is promoted to Rank E, and by the next morning everybody
 * wants a weapon that is better than new, the dragon last in the line, with its wing.
 *
 * Planted early and back at the end: the three hunters of the hook (Poppy the beginner, Sable the pro, Old Garrick
 * the S rank, who each hunt one size bigger at the end), never killed a slime, Pururu on his head, the dragon.
 *
 * Engine notes:
 * - Standing beside the slime Kaito is written in a wide shot: a medium two-shot frames between his head and the
 *   slime's eyes and loses his head under the title card. Kneeling (the `beg`), a medium shot holds both.
 * - A fight is a wide shot: the hunter written `right` at about @0.3, the monster `left` at about @0.7, both `ready`
 *   (squared off at fighting distance), the blow thrown with a `lunge`. A medium shot slants the lens and shows a back.
 * - A thing lost or dropped in a shot is written only as `loses-`/`drops-` (it is in the hand until then): the plain
 *   prop as well draws it twice.
 * - The dragon faces left and stands at the right, so everyone who faces it faces right from the left of the road.
 * - Three people down on the road are written as a close shot: a medium or a wide one stands the lens so far back
 *   that they are specks.
 * - The leap is a short shot of its own with no line; the line it belongs to is on the strike.
 * - The [Repair] shot is written long enough for the second flash (1.15 s after the first) to turn the sword.
 *
 * Timing: under `PACE: tight` the recorded takes set the shot lengths.
 */
export const REPAIR_EP04_TOWN = `TITLE: My Skill Is Only [Repair]?!
EPISODE: 4
HANDLE: @gachascope
HOOKLINE: I Can't Beat a Slime, So I Fixed the Sword That Killed a Dragon
STYLE: cel
OPEN: hot
PACE: tight
SUBS: reel
JUICE: on
BANNER: 10

CAST kai = Kaito, kaito
CAST pur = Pururu, slime
CAST len = Princess Lenore, lenore
CAST sar = Miss Sarah, sarah
CAST nic = Nico, mage
CAST mim = Mimi, mimi
CAST pop = Poppy, rookie
CAST sab = Sable, huntress
CAST gar = Garrick, slayer
CAST gob = Goblin, goblin
CAST ogr = Ogre, ogre
CAST sl2 = Slime, slime

## HOOK: EVERYBODY HUNTS MONSTERS
> town-street | MS gar(proud>smirk@1.0, idle>brandish@0.4, sword, front, @0.5) | zoom-in | 2.4
SND: drums
KAI (v.o.): In this town, everybody hunts monsters. @2.04~07998006877664759598675387305987500330000

> meadow | WS pop(determined>happy@1.0, ready>smash@0.7, club, right, @0.3, lunge@0.55) + sl2(neutral>cry@0.72, idle, left, @0.7) | impact@0.72, shake@0.72 | 1.4
SND: thump +0.7
TAG: Poppy [beginner]
KAI (v.o.): The beginners hunt slimes. @1.36~079769899527850079764430000

> goblin-wood | WS sab(fury, ready>cut@0.75, daggers, right, @0.3, lunge@0.6) + gob(evil>shock@0.5>cry@0.8, ready, club, left, @0.7, flung@0.8) | slash@0.75, impact@0.8, shake@0.8 | 1.5
SND: sword +0.75
TAG: Sable [pro]
KAI (v.o.): The pros hunt goblins. @1.36~070799995249740887646533000

> dragon-road | WS gar(proud>fury@0.4, ready>cut@0.8, sword, right, @0.3, lunge@0.65) + ogr(fury>shock@0.6>cry@0.9, ready, left, @0.7, floored@0.88, drops-club-big@0.88) | nodragon, slash@0.8, impact@0.88, shake@0.88 | 1.9
SND: sword +0.8
SND: thump +1.2
TAG: Old Garrick [Rank S]
KAI (v.o.): The S ranks hunt ogres. @1.31~08898603975038757983543000

> town-street | MS pop(proud>smirk@0.8, hips, front, @0.5) | punch-in@0.8 | 2.4
SYSTEM (status): Poppy, age 9 / Slimes killed: 40
KAI (v.o.): Even nine-year-old Poppy has killed forty slimes. @2.59~0679899877899899730377405563006974007966305864300000

## SETUP: EXCEPT ME
> meadow | WS kai(panic, idle, left, @0.4, run) + pur(evil, idle, left, @0.72, hop@0.2) | follow, speedlines, impact@0.15 | 1.0
TAG: Kaito [Rank F]
SND: whoosh
KAI (v.o.): Except me. @0.81~0560993698753000

> meadow | MS kai(neutral>dead@1.3, idle, right, @0.4) | punch-in@1.3 | 2.6
SYSTEM (status): Skill / [Repair] / Rank: F
KAI (v.o.): I am Kaito, and my only skill is Repair, Rank F. @2.56~059982598887400699899887000987538307876448740752000

> town-street | MS kai(smile>happy@0.6, idle>fist-pump@0.6, front) | sparkle, godrays, zoom-in | 1.8
KAI (v.o.): My dream is to become an adventurer. @1.96~079738999864700657079799843986236530000

> guild-hall | MS kai(happy>dead@1.6, idle, right, @0.42, near) + sar(smile>sad@1.2, idle>bar@1.0, left, far, @0.62) | | 2.8
TAG: Miss Sarah [Guild Receptionist]
SYSTEM (status): Adventurers' Guild / Hunters wanted / Level 2 and up
KAI (v.o.): But the Adventurers' Guild only takes hunters at level two. @2.80~04399569852798307987548887039700059627607458363008730000

> guild-hall | CU kai(tired>dead@0.7, idle, right, @0.42) | punch-in@0.7 | 1.6
SYSTEM (status): Status / Kaito Mizuno / Level: 1
KAI (v.o.): I am level one. @1.10~0799888984875986430000

> town-street | MS kai(dead>cry@0.9, idle, front, @0.5) | zoom-in | 2.0
SYSTEM (status): Status / Kaito Mizuno / Slimes killed: 0
KAI (v.o.): I have never killed a slime. @1.44~07978994830797460068754320000

## SETUP: PURURU
> meadow | WS kai(determined, idle, right, @0.3, enter-l) + pur(neutral, idle, left, @0.7) | zoom-in | 2.6
KAI (v.o.): Every morning I walk to the meadow to fight one slime. @2.59~0876989998877887960058799685040087630576500586420000

> meadow | CU pur(neutral>happy@0.7, idle, front, hop@0.7) | | 1.6
TAG: Pururu [Slime]
KAI (v.o.): The slime is named Pururu. @1.65~072089887786398775003997774540000

## HUMILIATION: THREE TRIES
> meadow | WS kai(determined>fury@0.5>shock@1.2>panic@1.8>out@2.4, idle>punch@0.9>idle@1.5, right, @0.35, floored@1.9, lunge@0.9) + pur(neutral>shock@0.9>evil@1.3, idle, left, @0.65, tackle@1.8) | impact@0.9, shake@1.8 | 3.0
SND: thump +0.9
SND: thump +1.8
KAI (v.o.): On Monday I punch Pururu, and Pururu punches back. @2.95~06999888987870387300599887664000058329988850586045308630000

> meadow | WS kai(proud>shock@1.3>dead@2.1, ready>smash@1.0>idle@1.7, right, @0.3, lunge@0.85, loses-club@1.05) + pur(neutral>happy@1.5, idle, left, @0.7, takes-club@1.05) | | 2.8
SND: gulp +1.2
KAI (v.o.): On Tuesday I bring a club, and Pururu eats the club. @2.69~079349960998877885059863000560499898883660025068530000

> meadow | WS kai(smile>shock@1.9, idle>beg@0.3, right, @0.35) + pur(neutral>happy@1.9, idle, left, @0.65, perch@1.7) | | 3.0
SND: thump +1.9
KAI (v.o.): On Wednesday I ask nicely, and Pururu sits on my face. @3.06~0698998739988877630287750353000006822998878308358676504740000

> meadow | MS kai(dead, beg, front, @0.5) + pur(happy, idle, right, @0.3, perch) | zoom-in | 1.6
SYSTEM (status): Status / Kaito Mizuno / Level: 1
KAI (v.o.): I am still level one. @1.36~079984009977984875985430000

## DOWN: THE DRAGON
> meadow | MS kai(tired>shock@0.6, idle, right, @0.4, chin-up) | red-sky, shake@0.5, impact@0.5 | 1.8
SND: dread
KAI (v.o.): Then one morning the sky turns red. @1.80~088998899776550077650277662387430000

> dragon-road | WS | dragon-lands@0.9, red-sky, shake@0.9 | 2.4
SND: crash +0.9
SYSTEM (status): Dragon / Rank: A
KAI (v.o.): A Rank A dragon lands on the mountain road. @2.14~0789828439873877898763888788760566799530000

> dragon-road | WS | dragon-roar@0.4, red-sky, cracked, shake@0.4 | 2.2
SFX: GRAAAH
KAI (v.o.): Its roar cracks the road under its feet. @1.91~05047999950087500058699867566000563000

## TURN: THE PARTY
> dragon-road | WS len(determined, idle, sword, right, @0.3, enter-l, run) + nic(fury, idle, right, @0.16, enter-l, run) + mim(fury, idle, daggers, right, @0.44, enter-l, run) | dragon, red-sky, cracked, speedlines | 2.8
TAG: The Party [Lenore, Nico, Mimi]
KAI (v.o.): Princess Lenore, Nico the Mage and Mimi charge it together. @3.06~5962850798999730000397089788987652577877730388725304276020000

> dragon-road | MS len(fury, idle>point@0.3, sword, right, @0.3) | dragon, red-sky, cracked | 2.0
TAG: Princess Lenore [Knight Captain]
LEN [shouting; fearless]: Stand back! This dragon is ours! @1.91~05999955320000000850078766863555300000

## DOWN: ONE BY ONE
> dragon-road | WS nic(fury>shock@0.6, thrust, right, @0.45, flung@0.75) | dragon, dragon-tail@0.65, red-sky, cracked, impact@0.75, shake@0.75 | 2.6
SND: crash +0.75
KAI (v.o.): The dragon's tail sends Nico the Mage flying across the road. @3.16~063998648600498750497639930986888764020079776650485006689630000

> dragon-road | WS mim(fury>terror@0.4, brandish, daggers, right, @0.3, flung@0.9) | dragon-fire@0.4, red-sky, cracked, burning, shake@0.4 | 2.6
SFX: FWOOOSH
KAI (v.o.): Its fire knocks Mimi flat, and the whole road burns. @2.74~0200978978874004988603885300006994798669986428975320000

> dragon-road | WS len(fury, brandish, sword, right, @0.25, leap@0.12) | dragon, red-sky, cracked, burning, speedlines | 0.6
SND: whoosh

> dragon-road | MS len(fury, brandish>cut@1.1, sword, right, @0.3, aloft) | dragon, dragon-flinch@1.25, red-sky, speedlines, slash@1.1, impact@1.25 | 2.4
SND: sword +1.1
KAI (v.o.): Princess Lenore leaps ten meters high and strikes its neck. @2.80~07838825999999857600039778877027875444320786005005850000

> dragon-road | MS len(shock, idle>show@0.2, sword-broken, right, @0.3, aloft) | dragon, red-sky, impact@0.1, shake@0.1 | 2.2
SND: tink +0.1
SFX: SNAP
KAI (v.o.): The sword snaps in half on the dragon's scales. @2.19~05089983009860077677447845977476400585330000

## HUMILIATION: THE WHOLE PARTY IS DOWN
> dragon-road | CU nic(out, idle, right, floor, @0.3) + mim(tired, belly, right, floor, @0.48, chin-down, pant) + len(wince, idle, sword-broken, right, kneeling, @0.66, pant) | dragon, red-sky, cracked, burning, zoom-in | 2.2
SND: dread
KAI (v.o.): Now the whole party is down. @1.54~0888694996038886667406965432000

> dragon-road | MS len(wince>cry@1.2, idle>show@0.3, sword-broken, right, kneeling, @0.62, pant) | nodragon, red-sky, burning | 3.0
LEN [desperate; breaking]: My sword is broken! Without a sword, this town is finished! @3.21~0999048988204884043200000000889894068754000078008999700585320000

> dragon-road | CU | dragon-jaws@0.1, red-sky, zoom-in | 2.0
KAI (v.o.): The dragon opens its jaws to finish them. @2.19~07499765872895376560002998764044087520430000

> dragon-road | MS kai(terror, idle, right, @0.3, tremble) | nodragon, red-sky, burning | 2.2
KAI (v.o.): Nobody can fight a dragon without a sword. @2.14~0699789650774058767439874667577530397430000

> dragon-road | MS kai(terror>panic@0.5, idle, right, @0.3, cower@0.5) | dragon, red-sky | 1.6
KAI (v.o.): I cannot fight a dragon at all. @1.70~0627998600587574497647776886430000

> meadow | MS kai(dead, beg, front, @0.5) + pur(happy, idle, right, @0.3, perch) | punch-in@0.3 | 1.4
KAI (v.o.): I cannot even fight a slime. @1.59~07279998685970098754009864330000

## TURN: ONE SKILL
> dragon-road | CU kai(tired>determined@0.8, idle, right, @0.3) | nodragon, red-sky, burning, punch-in@0.8 | 2.2
KAI (v.o.): But I have one skill, and it fixes things. @2.01~0898896589880029976578407802620796330000

> dragon-road | WS kai(determined, idle, right, @0.4, enter-l, run) | nodragon, red-sky, burning, speedlines | 1.6
SND: whoosh
KAI (v.o.): So I run straight through the fire. @1.54~0799798750039850057560865432000

> dragon-road | MS kai(determined, idle>reach@0.2, right, kneeling, @0.4, takes-sword-broken@0.7) + len(shock, idle>offer@0.4, left, kneeling, @0.62, loses-sword-broken@0.7) | nodragon, red-sky, burning | 1.8
KAI [shouting; urgent]: Give me the broken sword! @1.36~078796945997057500787552000

> dragon-road | MS kai(fury>squint@0.3, idle>thrust@0.1, sword-broken, right, @0.4) | nodragon, red-sky, burning, repair@0.2 | 1.7
SND: vwoom
SND: miracle
KAI [shouting; heroic | REPAIR!!!]: REPAIR! @0.71~39359776530000
SFX: VWOOOM

## REVERSAL: BETTER THAN NEW
> dragon-road | MS kai(squint>shock@0.5, hold>show@0.2, sword-legendary, right, @0.4) | nodragon, red-sky, sparkle, godrays, zoom-in | 2.6
SND: shine
KAI (v.o.): The blade grows back, whiter and longer than before. @2.69~074998733997209853000002997768657789887684755008742000

> dragon-road | MS len(shock>happy@1.0, idle, left, @0.62, takes-sword-legendary@0.3) + kai(tired, idle>offer@0.1, right, @0.35, loses-sword-legendary@0.3) | nodragon, red-sky, burning, sparkle | 2.0
LEN [astonished]: It is better than new?! @1.10~0999208879588786320000

## REVERSAL: ONE SWING
> dragon-road | WS len(fury, brandish>cut@0.9, sword-legendary, right, @0.25) | dragon-fire@0, fire-cut@0.9, red-sky, cracked, burning, slash@0.9, flash@0.9 | 2.8
SND: sword +0.9
KAI (v.o.): The dragon breathes fire, and she cuts the fire in half. @2.85~074997769856987500097765300005836529700470977886546420000

> dragon-road | WS len(fury, brandish, sword-legendary, right, @0.3, aloft) | dragon-below, red-sky, speedlines | 2.0
SND: whoosh
KAI (v.o.): She leaps higher than the dragon's head. @1.80~009898000487887678628976475037540000

> dragon-road | WS | dragon, sky-cut@0.5, red-sky, slash@0.4, flash@0.5, shake@0.5 | 2.8
SND: sword +0.4
SND: miracle +0.6
KAI (v.o.): One swing cuts the dragon and the red sky in half. @2.51~07986028977258300644977465667869840008766534530000

> dragon-road | WS | dragon-falls@0.3, cracked, shake@0.9 | 2.8
SND: crash +0.9
KAI (v.o.): The Rank A dragon falls, and the whole mountain shakes. @2.51~07897484598747640897543000089739977876435522753000

## REVEAL: RANK E
> town-street | WS kai(blush>happy@1.0, idle, front, @0.5) + pop(happy, idle>fist-pump@0.3, right, @0.25, hop@0.5) + sab(happy, idle>fist-pump@0.5, left, @0.75, hop@0.8) | sparkle, zoom-in | 2.4
SND: cheer
KAI (v.o.): Back home, the whole town cheers my name. @2.04~09850499865946982088666025995287767530000

> town-street | MS sar(smile, idle>offer@0.3, left, @0.62, loses-paper@1.2) + kai(shock>happy@1.4, idle>reach@0.9, right, @0.38, takes-paper@1.2) | | 2.8
TAG: Miss Sarah [Adventurers' Guild]
KAI (v.o.): Miss Sarah from the Adventurers' Guild hands me a new card. @2.64~07405999807878944972278500897500077607777870267430000

> town-street | MS sar(happy, idle>fist-pump@0.8, front, @0.5) | sparkle, punch-in@0.8 | 2.6
SYSTEM (status): Adventurer card / Kaito Mizuno / Rank: E
SAR [cheerful; announcing]: Kaito is promoted to Rank E adventurer! @2.17~0899895460057888740456776000789377524642000

## REVEAL: BETTER THAN NEW
> town-street | WS kai(tired>dead@1.2, idle, left, @0.72) + pop(smile>happy@0.8, idle, club, right, @0.5, hop@0.8) + gar(proud, idle, sword, right, @0.3, nod@0.5) | zoom-in | 2.6
KAI (v.o.): By the next morning, there is a line outside my door. @2.56~067989500699976400059976979877777500875666427530000

> town-street | MS pop(happy, idle>brandish@0.4, sword-legendary, front, @0.5) | sparkle, godrays | 2.4
KAI (v.o.): Everybody wants a weapon that is better than new. @2.30~0878949867688607698407647663009867386678730000

> goblin-wood | WS pop(fury, ready>cut@0.75, sword-legendary, right, @0.3, lunge@0.6) + gob(evil>shock@0.5>cry@0.8, ready, club, left, @0.7, flung@0.8) | slash@0.75, impact@0.8, shake@0.8 | 1.6
SND: sword +0.75
KAI (v.o.): Now the beginners hunt goblins. @1.65~089969965989850298404988356430000

> dragon-road | WS sab(fury, ready>cut@0.8, daggers, right, @0.3, lunge@0.65) + ogr(fury>shock@0.6>cry@0.9, ready, left, @0.7, floored@0.88, drops-club-big@0.88) | nodragon, slash@0.8, impact@0.88, shake@0.88 | 1.9
SND: sword +0.8
SND: thump +1.2
KAI (v.o.): The pros hunt ogres. @1.25~0707988850487458954540000

> town-street | MS gar(proud, idle>shade@0.6, sword-legendary, right, @0.3) | zoom-in | 2.2
KAI (v.o.): And the S ranks went looking for a dragon. @1.96~078998306965006944940770487359763332000

> meadow | MS kai(dead, beg, front, @0.5) + pur(happy, idle, right, @0.3, perch) | | 2.2
SYSTEM (status): Status / Kaito Mizuno / Rank: E / Slimes killed: 0
KAI (v.o.): I have still never killed a slime. @1.70~0696006987998760098655038864320000

## CLIFFHANGER: THE DRAGON'S WING
> town-street | WS kai(tired>shock@0.8, idle, right, @0.22) | dragon-meek, zoom-in | 2.4
TAG: The Dragon [last in line]
KAI (v.o.): Today the last one in my line is the dragon. @2.25~075998597986400798787868876534306339752320000

> town-street | WS | dragon-meek, punch-in@0.6 | 1.6
KAI (v.o.): It says it is its wing. @1.25~3600995869474035986430000

> town-street | CU kai(neutral>smirk@0.5, idle, front) | | 2.4
SND: coins +0.6
SYSTEM (status): Repair job / One dragon wing / ???
KAI (v.o.): Should I fix it? @0.94~0599782088006730000
`;
