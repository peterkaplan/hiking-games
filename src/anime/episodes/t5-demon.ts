/**
 * Tournament entry: an episode-one short. The Sacrifice He Knelt To.
 *
 * Logline: an orphan dragged to the altar as this year's sacrifice only wants
 * to live through midnight, but the Demon King the village feeds every year
 * kneels and calls her his queen, because she is the one who killed him.
 *
 * Beats: the village lord shoves Wren to the altar in front of everyone
 * (hook), THEREFORE she begs the crowd and nobody moves: one orphan is a fair
 * price for one harvest (down), BUT the midnight bell rings and the Demon King
 * walks in (entrance), THEREFORE the lord serves her up as his feast and she
 * is sure she will be eaten, BUT the Demon King kneels to her and tells the
 * lord to kneel to the girl he called nothing (reversal), BUT she has never
 * seen him before, THEREFORE he tells her why he knows her: she killed him
 * (cliffhanger).
 *
 * The lord wears the knight look, not the priest's: the priest is white-haired
 * and robed in white, and beside the white-haired girl in her white dress the
 * two read as one person in the opening shot.
 *
 * `SND:` lines are sound cues; `[...]` after a name directs the voice actor.
 */
export const T5_DEMON = `TITLE: The Sacrifice He Knelt To
EPISODE: 1
HANDLE: @demonkingsbride
HOOKLINE: They SACRIFICED her to the Demon King. He knelt.
NEXT: She KILLED him. So why does he call her queen?

CAST wren = Wren, bride
CAST lord = Lord Malcar, knight
CAST king = Demon King Vael, duke

## HOOK
> cathedral | MS lord(evil, point, right) + wren(panic>cry, cling, right) | shake, speedlines | 1.9
SND: drums
SND: thump
SFX: SHOVE!
LORD [barking it over her struggling, cruel, loud enough for the whole hall]: To the altar, ORPHAN!

## DOWN
> cathedral | CU lord(smirk>evil, idle>point) | snap-zoom
TAG: Lord Malcar. He picks who dies.
LORD [gloating, slow, enjoying every word]: One orphan buys us one HARVEST.

> cathedral | CU wren(cry, idle>reach) | rumble
TAG: Wren. Orphan. This year's sacrifice.
WREN [begging the crowd, voice breaking]: Please... somebody HELP me!

> cathedral | WS crowd(shock) | shake, pan-right | 2.0
SND: quiet
CROWD [a frightened mutter, eyes down]: Better HER than us.
SND: bell
BIG: MIDNIGHT

## ENTRANCE
> doors | WS king(cold, silhouette, front) | flash, shake, thunder | 1.7
SND: sting
SND: dread
SFX: BOOM!
BIG: DEMON KING

> cathedral | MS king(cold, right) + lord(smirk, idle>bow, left) | zoom-in, dark
TAG: Demon King Vael. He eats the sacrifice.
LORD [oily, bowing low, proud of his offering]: Great King! Your feast is SERVED.

## REVERSAL
> cathedral | MS king(cold, idle>kneel, right) + wren(panic>shock, left) | impact, shake
SND: quiet
SND: heartbeat
WREN (thought) [terrified inner voice, fast, sure she is about to die]: He's going to EAT me.
SND: gasp
SFX: HE KNELT

> cathedral | CU king(cold>smile, kneel>bow) | sparkle, zoom-in
KING [low, reverent, three centuries of longing in it]: My QUEEN. Three hundred years I waited.

> cathedral | CU king(cold>glare, right) + lord(smirk>panic, left) | snap-zoom, shake
LORD [voice cracking, a shriek]: Queen?! She is NOTHING!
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
`;
