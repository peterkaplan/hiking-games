/** Episode 1. Edit freely: the studio re-parses on every keystroke. */
export const VILLAINESS_EP01 = `TITLE: I Died at My Desk and Woke Up as the Villainess
EP: 1
HANDLE: @villainess.exe
HOOKLINE: Dumped at the royal ball. Then she changed the SCRIPT
NEXT: What does her executioner WANT?

CAST sera = Seraphina, villainess
CAST mika = Mika, officelady
CAST cedric = Prince Cedric, prince
CAST lilia = Lilia, heroine
CAST kael = Duke Kael, duke

## HOOK
> ballroom | CU cedric(angry, point, right) | snap-zoom, shake | 3.0
TAG: Prince Cedric. Seraphina's fiance.
CEDRIC: Seraphina! Our engagement is OVER! @2.80~04990000555530000000f975552370225530026640000e997435420

## ACCUSED
> ballroom | WS cedric(angry) + sera(shock) | zoom-in | 3.2
NARR: The royal ball. In front of everyone. @3.34~097633f89998897004787666530000000099864007864d9700007996259gd776554

> ballroom | CU sera(cold, left) | zoom-in
TAG: Lady Seraphina. The prince's fiancee.
SERA: On what grounds? @1.83~0699h9hg5799402002457iihged322220000

> ballroom | MS cedric(glare) + lilia(cry, weep) | pan-left
TAG: Lilia. The girl on his arm.
CEDRIC: You tormented Lilia. She told me everything. @3.00~005860cb9909865053456543320000000003573c99909860384452002020

> ballroom | CU sera(angry, left) | snap-zoom | 2.2
SERA: That is a LIE. @1.85~0598760000000000377258655479977643000

## DOWN
> ballroom | MS cedric(angry, strike, right) | tilt, dark | 2.2
CEDRIC: Silence! @0.65~0799666640000

> ballroom | CU sera(shock, left) | impact, shake | 1.8
BIG: SLAP

> ballroom | ECU sera(shock) | flash, zoom-in | 2.0

## TURN
> office | CU mika(tired) | fade, freeze | 3.6
NARR: The blow shakes a memory loose. Another life. @3.37~0770079iiig643399400590570f677656hige300000000986996897658998642000
TAG: Mika, 27. Who she was before.

> office | CU mika(happy) | freeze | 3.4
NARR: Every night, Mika read the same novel. Set at THIS ball. @4.91~099937899887630000006984269669700840008087666g8627980000000000699600778830000329995000009987640000

> ballroom | ECU sera(panic) | flash, shake
SERA (thought): I was MIKA. And I have READ this night. @4.26~0588776640000005736909930334330000000079449998338504545886540000000306500066544200000

## DOOM
> gloom | CU sera(sad) | zoom-in, dark
SERA (thought): I am its villainess. Here, she begs. Then attacks Lilia. @4.31~00443320000024043200000035333320000000079974334400043030000000799800349800206997754300

> gloom | ECU sera(panic) | impact, thunder
SERA (thought): At dawn, she is executed for it. @2.30~0370599ii974420000025578385405cd56365036665020

## REVERSAL
> gloom | ECU sera(cold) | zoom-in | 2.4
SERA (thought): So I will NOT beg. @2.51~04de4004677fd565540003699iie0000000000000684430420

> ballroom | CU sera(smile, left) | sparkle
SERA: Then it is over. Goodbye, Your Highness. @2.27~069994063h77524430000000e9009986e654666667000

> ballroom | MS cedric(shock) + lilia(shock) | shake | 2.0
CEDRIC: ...what? @1.46~0355420000000366hi89987600000

> ballroom | WS crowd(shock) | pan-right, shake | 2.2
CROWD: She is just... LEAVING? @2.72~0054000000000445589568300df750000000044498979966532000

> doors | MS sera(smirk, right) | zoom-in
SERA (thought): Leave the story. Stay alive. @3.45~05999875630000004500059hh7665400000003998876640000046889999887654300

## ENTRANCE
> doors | MS kael(cold, silhouette, left) | shake, flash, zoom-in | 4.4
SFX: BOOM
TAG: Duke Kael. In the novel, her executioner.

> gloom | CU sera(shock, right) | shake
SERA (thought): He is NOT in this scene! @3.29~023254054304778899ige000000003888888602086530000000678999875433000

## CLIFFHANGER
> doors | CU kael(smile, left) | flash, zoom-in | 3.6
KAEL: Leaving so soon... Mika? @2.46~0389985777532ef532023ffghfe5543000000003099536654

> ballroom | ECU sera(shock) | impact | 3.0
SERA (thought): That name. From my LAST life. @3.84~04565200000000354035568999644200000000799977665569999730000000000458787420000

> black | end | 3.0
`;
