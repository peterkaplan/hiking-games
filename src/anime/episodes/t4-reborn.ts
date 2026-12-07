/**
 * Tournament entry: an episode-one short. One Hour Before My Sister Poisons Me.
 *
 * Logline: a hated bride who dies of the wine her beloved little sister poured
 * wakes one hour earlier at the same toast and turns the cup back on her, only
 * for her own fiance to take the poisoned cup out of her hand, and to let slip,
 * as he raises it, that he remembers her death too.
 *
 * Beats, each joined to the next by "therefore" or "but":
 *   HOOK        Seraphina chokes and drops at her own engagement toast.
 *     therefore
 *   DOWN        she dies at the feet of the sister who poured it, who weeps for
 *               the court and whispers the truth; the court is glad she is gone.
 *     but
 *   REVEAL      she is back one hour earlier, and the same sister is holding
 *               out the same glass. This time she knows.
 *     therefore
 *   REVERSAL    she holds it back out: you poured it, you drink first. The
 *               smile breaks, and it is the court that asks why.
 *     but
 *   TWIST       the prince ends the scene by taking the cup from Seraphina's
 *               own hand. If he dies of it, the hated bride hangs.
 *     but
 *   CLIFFHANGER as he lifts it he murmurs that she died once: he remembers.
 *
 * The renderer draws no props, so the cup lives in the lines, one card and one
 * sound word. `SND:` lines are sound cues; `[...]` directs the voice actor.
 */
export const T4_REBORN = `TITLE: One Hour Before My Sister Poisons Me
EPISODE: 1
HANDLE: @onehourearlier
HOOKLINE: Poisoned by her sister. She woke one hour EARLIER
NEXT: He remembers her death. So why DRINK it?

CAST sera = Lady Seraphina, villainess
CAST mira = Mirelle, heroine
CAST alden = Prince Alden, prince

## HOOK
> ballroom | WS mira(smile, ohoho) + sera(panic>dead, reach>kneel) | shake, speedlines | 1.5
SND: sting
SND: gasp
BIG: POISONED!

> ballroom | CU sera(panic>dead, left) | rumble, dark
SND: heartbeat
TAG: Lady Seraphina. The bride everyone hates.
SERA (thought) [choking, fading, each word an effort]: My wine... my sister POURED it.

## DOWN
> ballroom | MS mira(cry>evil, weep>ohoho) + sera(dead, lying) | snap-zoom
TAG: Mirelle. The little sister everyone loves.
MIRA [a sweet whisper behind her hand, smiling]: Die quietly, sister. The prince is MINE.

> ballroom | WS crowd(smirk) | dark, whiteout
SND: quiet
SND: bell
CROWD [low murmur, pleased, no pity]: The WICKED lady, dead? Good riddance.

## REVEAL
> ballroom | ECU sera(out>shock) | flash, snap-zoom | 2.6
SND: gasp
SYSTEM: ONE HOUR EARLIER / THIS TIME, SHE KNOWS

> ballroom | MS mira(smile, idle>reach) + sera(shock>cold) | zoom-in
SND: dread
TAG: The same glass. The same smile.
MIRA [bright, sugary, playing to the room]: A toast, sister! I poured it MYSELF.

## REVERSAL
> ballroom | MS mira(smile>panic) + sera(cold>smirk, idle>reach) | impact
SND: drums
SERA [warm and clear, loud enough for the whole hall]: You poured it. YOU drink first.

> ballroom | CU mira(smile>panic, right) + crowd(shock) | snap-zoom, shake
CROWD [whispers spreading, suspicious]: Why won't sweet Mirelle DRINK?

## TWIST
> ballroom | MS alden(cold, reach) + sera(smirk>shock) | shake
SND: quiet
SND: sting
TAG: Prince Alden. Seraphina's fiance.
SFX: SNATCH!
ALDEN [calm, final, ending the scene]: Enough. I will drink my bride's cup.

> ballroom | CU sera(panic, left) | impact, speedlines
SND: heartbeat
SERA (thought) [racing, horrified]: From MY hand? If he dies, I hang!

## CLIFFHANGER
> ballroom | MS alden(cold>smile, idle>ohoho, right) | zoom-in, dark
TAG: The poisoned cup. At his lips.
ALDEN [a murmur meant only for her, gentle]: You died once. THIS time, I drink.

> ballroom | ECU sera(panic>shock) | snap-zoom, flash
SND: quiet
SND: sting
SERA (thought) [stunned, barely a breath]: He REMEMBERS my death?!

> black | end | 2.4
SND: quiet
`;
