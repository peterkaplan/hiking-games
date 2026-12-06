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
CEDRIC: Seraphina. Our engagement is OVER.

## ACCUSED
> ballroom | WS cedric(angry) + sera(shock) | zoom-in | 3.2
NARR: The royal ball. In front of everyone.

> ballroom | CU sera(cold, left) | zoom-in
TAG: Lady Seraphina. The prince's fiancee.
SERA: On what grounds?

> ballroom | MS cedric(glare) + lilia(cry, weep) | pan-left
TAG: Lilia. The girl on his arm.
CEDRIC: You tormented Lilia. She told me everything.

> ballroom | CU sera(angry, left) | zoom-in | 2.2
SERA: That is a LIE.

## DOWN
> ballroom | MS cedric(angry, strike, right) | tilt, dark | 2.2
CEDRIC: Silence!

> ballroom | CU sera(shock, left) | impact, shake | 1.8
BIG: SLAP

> ballroom | ECU sera(shock) | flash, zoom-in | 2.0

## TURN
> office | CU mika(tired) | fade, freeze | 3.6
NARR: The blow shakes a memory loose. Another life.
TAG: Mika, 27. Who she was before.

> office | CU mika(happy) | freeze | 3.4
NARR: Every night, Mika read the same novel. Set at THIS ball.

> ballroom | ECU sera(panic) | flash, shake
SERA (thought): I was MIKA. And I have READ this night.

## DOOM
> gloom | CU sera(sad) | zoom-in, dark
SERA (thought): I am its villainess. Here, she begs. Then attacks Lilia.

> gloom | ECU sera(panic) | impact, thunder
SERA (thought): At dawn, she is executed for it.

## REVERSAL
> gloom | ECU sera(cold) | zoom-in | 2.4
SERA (thought): So I will NOT beg.

> ballroom | CU sera(smile, left) | sparkle
SERA: Then it is over. Goodbye, Your Highness.

> ballroom | MS cedric(shock) + lilia(shock) | shake | 2.0
CEDRIC: ...what?

> ballroom | WS crowd(shock) | pan-right | 2.2
CROWD: She is just... LEAVING?

> doors | MS sera(smirk, right) | zoom-in
SERA (thought): Leave the story. Stay alive.

## ENTRANCE
> doors | MS kael(cold, silhouette, left) | shake, flash, zoom-in | 4.4
SFX: BOOM
TAG: Duke Kael. In the novel, her executioner.

> gloom | CU sera(shock, right) | shake
SERA (thought): He is NOT in this scene!

## CLIFFHANGER
> doors | CU kael(smile, left) | flash, zoom-in | 3.6
KAEL: Leaving so soon... Mika?

> ballroom | ECU sera(shock) | impact | 3.0
SERA (thought): That name. From my LAST life.

> black | end | 3.0
`;
