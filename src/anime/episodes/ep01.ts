/** Episode 1. Edit freely: the studio re-parses on every keystroke. */
export const EP01 = `TITLE: I Died at My Desk and Woke Up as the Villainess
EP: 1
HANDLE: @villainess.exe
HOOKLINE: She died reading a villainess novel. Now she IS the villainess
NEXT: How does he know her REAL name?

CAST sera = Seraphina, villainess
CAST mika = Mika, officelady
CAST cedric = Prince Cedric, prince
CAST lilia = Lilia, heroine
CAST kael = Duke Kael, duke

## HOOK
> ballroom | CU cedric(angry, point) | snap-zoom, shake
CEDRIC: Seraphina! Our engagement is OVER!

> ballroom | CU cedric(glare) | tilt, dark, impact | 2.2
CEDRIC: Now KNEEL.

## READER
> office | CU mika(tired) | fade
TAG: Mika, 27. Reading a villainess novel at her desk. At 3am.
MIKA: And she just KNEELS?! I'd have slapped him.

> office | CU mika(dead) | dark, whiteout | 2.6
SFX: thump
MIKA (thought): Hour 96 at work... my chest...

## REBIRTH
> ballroom | CU cedric(angry, point) | flash, shake
CEDRIC: Are you LISTENING, Seraphina?!

> ballroom | CU sera(shock) | zoom-in
SERA (thought): Seraphina? Why is the prince from my novel yelling at ME?

> ballroom | CU sera(shock) | mirror, zoom-in | 3.2
SERA (thought): Silver curls. Crimson eyes. That is NOT my face.

> ballroom | ECU sera(panic) | shake
SERA (thought): It's HERS. I'm the villainess!
SYSTEM: ROLE: Villainess / EXECUTION: at dawn

## HUMILIATION
> ballroom | MS cedric(angry) + lilia(cry, weep) | pan-left
CEDRIC: You pushed sweet Lilia down the stairs!

> ballroom | WS crowd(shock) | pan-right | 2.0
CROWD: Wicked!
CROWD: Shameless!

> gloom | CU sera(sad) | zoom-in, dark
SERA (thought): I know this chapter. Next, he says...

> ballroom | CU cedric(glare) | tilt, dark, impact | 2.0
CEDRIC: KNEEL.

> gloom | ECU sera(sad) | zoom-in
SERA (thought): She kneels. And at dawn, she dies.

## REVERSAL
> roses | ECU sera(smirk) | snap-zoom, sparkle
SERA (thought): ...but I said I'd SLAP him.

> ballroom | CU cedric(shock) | impact, shake | 1.6
BIG: SLAP

> ballroom | WS crowd(shock) | pan-left | 1.8
CROWD: She STRUCK the prince?!

> ballroom | MS sera(smirk, ohoho) | roses, sparkle
SERA: Annulment? ACCEPTED.
SFX: OHOHOHO!

> ballroom | CU cedric(grit, point) | shake
CEDRIC: GUARDS! Seize her!

> gloom | CU sera(panic) | zoom-in
SERA (thought): Oh no. THIS part wasn't in the book.

## ENTRANCE
> doors | shake, flash | 1.4
SFX: BOOM

> doors | MS kael(cold, silhouette) | zoom-in | 2.6
KAEL: Who dares touch her?

> roses | CU kael(cold) | snap-zoom, sparkle
TAG: Duke Kael. Tyrant of the North. The final boss.

> ballroom | CU sera(shock) | shake
SERA (thought): He doesn't show up until chapter 200!

## KNEEL
> ballroom | WS crowd(shock) | pan-left, impact | 1.8
CROWD: The Tyrant... is KNEELING?!

> roses | MS kael(smile, kneel) + sera(blush) | petals | 4.0
KAEL: At last. Someone finally hit him.

## CLIFFHANGER
> sky | ECU kael(love) | zoom-in, sparkle | 3.6
KAEL: I've been waiting for you... Mika.

> ballroom | ECU sera(shock) | impact | 2.8
SERA (thought): That's my REAL name. Nobody here knows it!

> black | end | 3.0
`;
