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
CEDRIC: Seraphina. Our engagement is OVER. @2.69

## ACCUSED
> ballroom | WS cedric(angry) + sera(shock) | zoom-in | 3.2
NARR: The royal ball. In front of everyone. @2.59

> ballroom | CU sera(cold, left) | zoom-in
TAG: Lady Seraphina. The prince's fiancee.
SERA: On what grounds? @1.15

> ballroom | MS cedric(glare) + lilia(cry, weep) | pan-left
TAG: Lilia. The girl on his arm.
CEDRIC: You tormented Lilia. She told me everything. @2.59

> ballroom | CU sera(angry, left) | snap-zoom | 2.2
SERA: That is a LIE. @1.20

## DOWN
> ballroom | MS cedric(angry, strike, right) | tilt, dark | 2.2
CEDRIC: Silence! @0.84

> ballroom | CU sera(shock, left) | impact, shake | 1.8
BIG: SLAP

> ballroom | ECU sera(shock) | flash, zoom-in | 2.0

## TURN
> office | CU mika(tired) | fade, freeze | 3.6
NARR: The blow shakes a memory loose. Another life. @2.87
TAG: Mika, 27. Who she was before.

> office | CU mika(happy) | freeze | 3.4
NARR: Every night, Mika read the same novel. Set at THIS ball. @3.89

> ballroom | ECU sera(panic) | flash, shake
SERA (thought): I was MIKA. And I have READ this night. @2.40

## DOOM
> gloom | CU sera(sad) | zoom-in, dark
SERA (thought): I am its villainess. Here, she begs. Then attacks Lilia. @3.71

> gloom | ECU sera(panic) | impact, thunder
SERA (thought): At dawn, she is executed for it. @2.09

## REVERSAL
> gloom | ECU sera(cold) | zoom-in | 2.4
SERA (thought): So I will NOT beg. @1.38

> ballroom | CU sera(smile, left) | sparkle
SERA: Then it is over. Goodbye, Your Highness. @2.74

> ballroom | MS cedric(shock) + lilia(shock) | shake | 2.0
CEDRIC: ...what? @1.07

> ballroom | WS crowd(shock) | pan-right, shake | 2.2
CROWD: She is just... LEAVING? @1.67

> doors | MS sera(smirk, right) | zoom-in
SERA (thought): Leave the story. Stay alive. @1.62

## ENTRANCE
> doors | MS kael(cold, silhouette, left) | shake, flash, zoom-in | 4.4
SFX: BOOM
TAG: Duke Kael. In the novel, her executioner.

> gloom | CU sera(shock, right) | shake
SERA (thought): He is NOT in this scene! @1.62

## CLIFFHANGER
> doors | CU kael(smile, left) | flash, zoom-in | 3.6
KAEL: Leaving so soon... Mika? @2.12

> ballroom | ECU sera(shock) | impact | 3.0
SERA (thought): That name. From my LAST life. @2.12

> black | end | 3.0
`;
