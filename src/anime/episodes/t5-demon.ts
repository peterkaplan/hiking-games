/**
 * Tournament entry: an episode-one short. The Demon King's Sacrifice.
 *
 * Logline: an orphan dragged to the altar as this year's sacrifice only wants
 * to live through midnight, but the Demon King the village feeds every year
 * kneels and calls her his queen, because she is the one who killed him.
 *
 * Beats: the High Priest drags Wren to the altar in front of the village
 * (hook), THEREFORE she begs the crowd and nobody moves: one orphan is a fair
 * price for one harvest (down), BUT the midnight bell rings and the Demon King
 * walks in (entrance), THEREFORE the priest serves her up as his feast, BUT
 * the Demon King kneels to her and makes the priest kneel too (reversal), BUT
 * she has never seen him before, THEREFORE he tells her why he knows her: she
 * killed him (cliffhanger).
 *
 * `SND:` lines are sound cues; `[...]` after a name directs the voice actor.
 */
export const T5_DEMON = `TITLE: The Demon King's Sacrifice
EPISODE: 1
HANDLE: @demonkingsbride
HOOKLINE: They SACRIFICED her to the Demon King. He knelt.
NEXT: She KILLED him. So why does he call her queen?

CAST wren = Wren, bride
CAST priest = High Priest Malcar, priest
CAST king = Demon King Vael, duke

## HOOK
> cathedral | MS wren(panic>cry, cling, right) + priest(evil, reach, left) | shake, speedlines | 1.9
SND: drums
SND: thump
SFX: DRAGGED!
PRIEST [barking it over her struggling, cruel, loud enough for the whole hall]: To the altar, ORPHAN!

## DOWN
> cathedral | CU priest(smirk>evil, idle>point) | snap-zoom
TAG: High Priest Malcar. He picks who dies.
PRIEST [gloating, slow, enjoying every word]: One orphan buys us one HARVEST.

> cathedral | CU wren(cry, idle>reach) | rumble
TAG: Wren. Orphan. This year's sacrifice.
WREN [begging the crowd, voice breaking]: Please... somebody HELP me!

> cathedral | WS crowd(shock) | shake, pan-right | 2.0
SND: quiet
SND: bell
CROWD [a frightened mutter, eyes down]: Better HER than us.
BIG: MIDNIGHT

## ENTRANCE
> doors | WS king(cold, silhouette, front) | flash, shake, thunder | 1.7
SND: thump
SND: dread
SFX: BOOM!
BIG: DEMON KING

> cathedral | MS king(cold, right) + priest(smirk, idle>bow, left) | zoom-in, dark
TAG: Demon King Vael. He eats the sacrifice.
PRIEST [oily, bowing low, proud of his offering]: Great King! Your feast is SERVED.

## REVERSAL
> cathedral | MS king(cold, idle>kneel, right) + wren(panic>shock, left) | impact, flash, shake | 1.8
SND: quiet
SND: gasp
SFX: HE KNELT

> cathedral | CU king(cold>smile, kneel>bow) | sparkle, zoom-in
SND: heartbeat
KING [low, reverent, three centuries of longing in it]: My QUEEN. Three hundred years I waited.

> cathedral | CU king(cold>glare, right) + priest(smirk>panic, left) | snap-zoom, shake
PRIEST [voice cracking, a shriek]: Queen?! She is NOTHING!
KING [ice cold, not even turning his head]: Then kneel to NOTHING.

## CLIFFHANGER
> cathedral | CU wren(shock>sad, idle>pray) | zoom-in
SND: quiet
WREN [a trembling whisper]: I... I don't KNOW you.

> cathedral | CU king(smile>evil) | zoom-in, dark
SND: dread
KING [soft, smiling, almost fond]: You will. You are the one who KILLED me.

> cathedral | ECU wren(shock) | impact, flash, snap-zoom | 1.5
SND: sting
WREN (thought) [stunned inner voice, barely a breath]: I... KILLED him?!

> black | end | 2.4
SND: quiet
SND: sting
`;
