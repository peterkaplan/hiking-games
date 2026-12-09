/**
 * The Holy Maiden Has No Magic, episode one.
 *
 * Built in this order: logline, beats, then shots. Logline: a night nurse wakes
 * in the body of a kingdom's Holy Maiden at the moment she must heal the dying
 * prince by miracle; she has no magic, so she saves him with CPR, and everyone
 * takes it for a miracle. Only she can see what it really was: poison.
 *
 * Every beat follows from the one before ("therefore" or "but", never "and
 * then"), and nothing is shown that a first-time viewer has not been told.
 * `SND:` lines are sound cues; `[...]` after a name directs the voice actor.
 */
export const EP01_SHORT = `TITLE: The Holy Maiden Has No Magic
EPISODE: 1
HANDLE: @gachascope
HOOKLINE: They begged her for a miracle. She only knows MEDICINE
NEXT: The poison is still in him. WHO did it?

CAST hana = Holy Maiden, saintess
CAST nurse = Hana, nurse
CAST leo = Prince Leo, prince
CAST priest = High Priest Aurel, priest
CAST knight = Captain Rhys, knight

## HOOK
> cathedral | WS hana(focus, pump) + leo(out, lying, child) | shake, speedlines | 1.3
SND: drums
SND: thump
BIG: PUSH!

> cathedral | CU hana(focus, left) | rumble
TAG: The Holy Maiden. They want a miracle.
HANA [shouting the count, breathless, hard on each number]: One! Two! Three! FOUR! @3.13~04988643300000000268hgfec000000000058987643000000699iihih530000

## DOWN
> cathedral | MS knight(angry, guard>point, right) | snap-zoom
SND: sword
KNIGHT [roaring, furious, sword drawn]: Take your HANDS off the prince! @2.30~0498602h964438998766430000c9920880005988740000

## REVERSAL
> cathedral | CU hana(focus>grit, left) | impact, rumble
SND: thump
HANA [yelling back without stopping, fierce, out of breath]: If I stop, he DIES! @2.35~05700575300477hg000000004654200499899975543003

> cathedral | ECU hana(panic) | snap-zoom, shake
HANA (thought) [panicked inner voice, fast, anime heroine freaking out]: A miracle?! I'm just a NURSE! @2.17~037766884350640000000005073g5005999h9974000

## REVEAL
> cathedral | CU leo(out>shock, lying, child) | impact, flash, shake | 1.6
SND: quiet
SND: cough
BIG: KOFF!

> cathedral | WS crowd(shock>happy) | godrays, flash, pan-left
SND: miracle
SND: cheer
CROWD [awed gasp swelling into a shout of joy]: He breathes... A MIRACLE! @2.01~0045005555555000000000889009978983057764

> cathedral | CU hana(smile>tired, left) | zoom-in
HANA (thought) [deadpan inner voice, exhausted, dry comedy]: That was not a miracle. That was CPR. @2.72~0885g8349i997900877443666520000000597e7200753360006667

## CLIFFHANGER
> cathedral | MS leo(tired, lying, child) | zoom-in, dark
SND: quiet
SND: dread
TAG: Bitter almonds. On the boy's breath.

> cathedral | ECU hana(tired>shock) | impact, flash, zoom-in
SND: sting
HANA (thought) [horrified whisper]: I know that smell. Not a curse. POISON. @3.58~045678hi88688400000988874000000069998444gh760000000bcei999720h888500000

> black | end | 2.4
SND: quiet
SND: sting
`;
