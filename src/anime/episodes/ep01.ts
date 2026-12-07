/** Episode 1. Edit freely: the studio re-parses on every keystroke. */
export const EP01 = `TITLE: I Died at My Desk and Woke Up as the Villainess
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
CEDRIC: Seraphina. Our engagement is OVER. @2.30~00778873000776530000478875300000iiiiigc2552000

## ACCUSED
> ballroom | WS cedric(angry) + sera(shock) | zoom-in | 3.2
NARR: The royal ball. In front of everyone. @3.24~009763cf89988890002787666530000099764007854d9600007996259gc776454

> ballroom | CU sera(cold, left) | zoom-in
TAG: Lady Seraphina. The prince's fiancee.
SERA: On what grounds? @1.80~0699h9hg5799402002457iihged322220000

> ballroom | MS cedric(glare) + lilia(cry, weep) | pan-left
TAG: Lilia. The girl on his arm.
CEDRIC: You tormented Lilia. She told me everything. @3.53~004ehh77330h86059960474479666432000000035503e99830040499425420232000000

> ballroom | CU sera(angry, left) | snap-zoom | 2.2
SERA: That is a LIE. @1.67~004987600000057328754449977743000

## DOWN
> ballroom | MS cedric(angry, strike, right) | tilt, dark | 2.2
CEDRIC: Silence! @0.71~00003998653000

> ballroom | CU sera(shock, left) | impact, shake | 1.8
BIG: SLAP

> ballroom | ECU sera(shock) | flash, zoom-in | 2.0

## TURN
> office | CU mika(tired) | fade, freeze | 3.6
NARR: The blow shakes a memory loose. Another life. @3.27~00770079iihg643388500490570f767656hig5400000986995887659998642000
TAG: Mika, 27. Who she was before.

> office | CU mika(happy) | freeze | 3.4
NARR: Every night, Mika read the same novel. Set at THIS ball. @4.62~00899367897865300006983068568700830000087666g86279700000099730677850000335996200009997652000

> ballroom | ECU sera(panic) | flash, shake
SERA (thought): I was MIKA. And I have READ this night. @4.15~00488776640000004736009940334330000079449997338404545986530000000327400066544000000

## DOOM
> gloom | CU sera(sad) | zoom-in, dark
SERA (thought): I am its villainess. Here, she begs. Then attacks Lilia. @4.08~000433320000020043200000035333320000029975323420044220000399920038930204898754300

> gloom | ECU sera(panic) | impact, thunder
SERA (thought): At dawn, she is executed for it. @2.35~00270499ii9844200000046783864050d56265036665020

## REVERSAL
> gloom | ECU sera(cold) | zoom-in | 2.4
SERA (thought): So I will NOT beg. @2.40~004de5004677fd57654000369iiie0000000000774430420

> ballroom | CU sera(smile, left) | sparkle
SERA: Then it is over. Goodbye, Your Highness. @2.19~0069994063h76524430000c860999ge654566666500

> ballroom | MS cedric(shock) + lilia(shock) | shake | 2.0
CEDRIC: ...what? @1.02~00000000035689900000

> ballroom | WS crowd(shock) | pan-right, shake | 2.2
CROWD: She is just... LEAVING? @2.46~00054000000445589578300ef740000244698979866430000

> doors | MS sera(smirk, right) | zoom-in
SERA (thought): Leave the story. Stay alive. @3.34~004999875630000004500059hh7665400004988876640000056888999887644200

## ENTRANCE
> doors | MS kael(cold, silhouette, left) | shake, flash, zoom-in | 4.4
SFX: BOOM
TAG: Duke Kael. In the novel, her executioner.

> gloom | CU sera(shock, right) | shake
SERA (thought): He is NOT in this scene! @3.19~0022254054304777899ige000000002888888602076530000678999875432000

## CLIFFHANGER
> doors | CU kael(smile, left) | flash, zoom-in | 3.6
KAEL: Leaving so soon... Mika? @2.30~00389995777532ef542223fgghf555430000499954765

> ballroom | ECU sera(shock) | impact | 3.0
SERA (thought): That name. From my LAST life. @3.63~00456530000005e0055579998543000003899877665569999630000000000568787400000

> black | end | 3.0
`;
