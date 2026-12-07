/**
 * Tournament entry: an episode-one short. "My Boss Has Nine Seconds to Live".
 *
 * Logline: an intern who can see how long everyone has left to live spends her
 * boss's last nine seconds being fired by him for trying to warn him, saves him
 * anyway, and then sees in the dark window that her own sixty years have become
 * fifty-nine seconds.
 *
 * Beats, each joined to the last by "therefore" or "but":
 *  1. HOOK: Director Hale hurls intern Mina's report in her face, and over him
 *     she alone sees his clock: nine seconds.
 *  2. THEREFORE she warns him: move, you have eight seconds.
 *  3. BUT he hears an intern giving orders and fires her on the spot.
 *  4. THEREFORE all she can do is count and hunt for the cause; he takes the
 *     counting for insolence; BUT a creak overhead shows her the ceiling light.
 *  5. THEREFORE at one second she shoves the man who just fired her, and the
 *     light comes down where he stood.
 *  6. THEREFORE his clock jumps to forty years, and the CEO, who saw it all,
 *     says out loud what she is now: the fired intern who saved the director.
 *  7. BUT in the dark window she sees her own clock: sixty years this morning,
 *     fifty-nine seconds now.
 *
 * The renderer draws no props: the thrown report, the clocks and the falling
 * light are carried by SFX, SYSTEM windows and one caption card.
 */
export const T8_TIMER = `TITLE: My Boss Has Nine Seconds to Live
EPISODE: 1
HANDLE: @nineseconds
HOOKLINE: She can SEE how long everyone has left to live
NEXT: 59 seconds. Did saving him cost her EVERYTHING?

CAST mina = Mina, officelady
CAST boss = Director Hale, boss
CAST cross = Adrian Cross, ceo

## HOOK
> office | MS boss(angry, strike) + mina(tired>shock) | shake, speedlines
SND: drums
SND: slap
SFX: WHAP!
SYSTEM: HIS LIFE LEFT: 00:00:09
BOSS [roaring, right in her face]: Your report is TRASH, intern!

## DOWN
> office | CU mina(shock>focus, idle>reach, left) | rumble | 2.4
TAG: Mina. Intern. Only she sees the clocks.
MINA [urgent, fast, pleading]: Sir, MOVE! You have eight seconds!

> office | CU boss(angry, idle>point, right) | snap-zoom | 2.3
TAG: Director Hale. Her boss. Fires interns weekly.
BOSS [sneering, then barking the last word]: Eight seconds? You're FIRED!

> office | MS boss(angry, point>hips) + mina(focus>grit) | rumble
SYSTEM: HIS LIFE LEFT: 00:00:04
MINA [flat, under her breath, eyes hunting the room]: Four. Three.
BOSS [outraged, voice cracking]: Are you COUNTING at me?!

> office | CU mina(focus>shock, left) | snap-zoom
SND: creak
SFX: CREAK
SYSTEM: HIS LIFE LEFT: 00:00:02
MINA (thought) [fast, the answer hitting her]: Above him. The ceiling LIGHT!

## REVERSAL
> office | MS mina(grit, reach>cling) + boss(angry>shock) | speedlines, shake | 1.4
SYSTEM: 00:00:01
MINA [screaming, full voice]: MOVE!
SND: shove

> office | impact, flash, shake, thunder | 1.7
SND: quiet
SND: crash
BIG: CRASH!
TAG: The ceiling light. Right where he stood.

> office | MS mina(grit>tired) + boss(shock, bow) | zoom-in, flash
SYSTEM: HIS LIFE LEFT: 40 YEARS
BOSS [hoarse, hand on his chest, barely a whisper]: You COUNTED it. To the second.

## REVEAL
> office | CU cross(cold, idle>point, left) | snap-zoom
TAG: Adrian Cross. The CEO. Saw everything.
CROSS [quiet, ice cold, to Hale]: The intern you FIRED just saved your life.

## CLIFFHANGER
> office | CU mina(tired>shock, left) | zoom-in, dark
SND: heartbeat
SYSTEM: HER LIFE LEFT: 00:00:59
MINA (thought) [slow, dawning horror]: The dark window. My REFLECTION.

> office | ECU mina(shock>panic) | snap-zoom, impact
SND: sting
SYSTEM: HER LIFE LEFT: 00:00:57
MINA (thought) [horrified whisper]: This morning it said SIXTY YEARS.

> black | end | 2.4
SND: quiet
SND: sting
`;
