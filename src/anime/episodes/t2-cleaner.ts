/**
 * Tournament entry 2: Fired From the Hotel I Own, as a 30-second short.
 *
 * Logline: a night cleaner is fired in front of the whole lobby one minute
 * before midnight, when her dead father's will makes her the owner of the
 * hotel; but the order to throw her out was texted from her father's own
 * phone, which she herself laid in his coffin.
 *
 * Beats, each joined to the last by "therefore" or "but":
 *   HOOK        Manager Kwan rips the name tag off night cleaner Mei and fires
 *               her before the guests: the old chairman is dead, so nobody
 *               protects her.
 *   but         DOWN: Mei could end it with one sentence and does not: her
 *               father made her promise to tell no one until midnight.
 *   therefore   Kwan takes her silence for weakness and sends her out by the
 *               back door "like the trash" while the guests laugh.
 *   but         REVEAL: midnight strikes, the will opens, and the late
 *               chairman's butler walks in and bows to her: the hotel is hers.
 *   therefore   REVERSAL: the guests gasp, and Kwan drops to his knees and
 *               blurts that he was only following orders.
 *   therefore   Mei, now the owner, does not fire him: she asks whose orders.
 *   but         CLIFFHANGER: his phone answers for him: "Is the cleaner gone
 *               yet?", sent from the chairman's phone, the one Mei put in his
 *               coffin. Who is holding it?
 *
 * The renderer draws no props, so the name tag is carried by the line and the
 * sound word, and the phone by a SYSTEM window. `SND:` cues use only sounds
 * that already exist in scripts/voice.cjs.
 */
export const T2_CLEANER = `TITLE: Fired From the Hotel I Own
EPISODE: 1
HANDLE: @midnightheiress
HOOKLINE: He fired the cleaner. She's the dead chairman's DAUGHTER
NEXT: That phone is in a COFFIN. Who is texting?

CAST kwan = Manager Kwan, manager
CAST mei = Mei Liang, cleaner
CAST wen = Butler Wen, butler

## HOOK
> ballroom | MS kwan(angry, reach>strike) + mei(shock) | shake, impact, speedlines | 2.2
SND: drums
SFX: RIP!
KWAN [barking, loud enough for the whole lobby]: Name tag OFF. You're FIRED, cleaner!

> ballroom | CU kwan(smirk>evil) | snap-zoom
TAG: Manager Kwan. Runs this five-star hotel.
KWAN [low, gloating, enjoying every word]: The old chairman is DEAD. Nobody protects you.

## DOWN
> ballroom | CU mei(sad>cold) | zoom-in
TAG: Mei. Night cleaner. Lowest rank here.
MEI (thought) [steady, swallowing it, a promise she is keeping]: Father said: tell NO ONE. Until midnight.

> ballroom | MS kwan(evil, hips>point) + crowd(happy) | pan-right
KWAN [mocking, playing to the guests]: Back door, girl. Like the TRASH.

## REVEAL
> doors | WS wen(cold, front) | flash, impact | 1.3
SND: quiet
SND: bell
BIG: MIDNIGHT

> ballroom | MS wen(neutral, idle>bow) + mei(cold) | zoom-in
TAG: Butler Wen. Served the late chairman.
WEN [formal, clear, carrying across the lobby]: Midnight, Miss Mei. The will is OPEN.
WEN [bowing low, warm, proud of her]: Your father's hotel is YOURS.

## REVERSAL
> ballroom | WS crowd(shock) | shake, flash | 1.4
SND: gasp
CROWD [a shocked ripple through the guests]: The chairman's DAUGHTER?!

> ballroom | MS kwan(shock>panic, idle>kneel) | snap-zoom, shake
SFX: THUD
KWAN [voice cracking, grovelling]: Miss! I only followed ORDERS!

> ballroom | CU mei(cold>glare) | impact
TAG: Mei Liang. Owner of this hotel.
MEI [ice-quiet, no anger, one beat]: WHOSE orders?

## CLIFFHANGER
> ballroom | MS kwan(panic, kneel) | shake, dark
SND: dread
SFX: BZZT!
SYSTEM: KWAN'S PHONE / FROM: THE CHAIRMAN / Is the cleaner gone yet?

> ballroom | ECU mei(cold>shock) | impact, flash, zoom-in
SND: sting
MEI (thought) [horrified whisper, the floor dropping away]: Father's phone? I put it in his COFFIN.

> black | end | 2.4
SND: quiet
SND: sting
`;
