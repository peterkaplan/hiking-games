/**
 * Tournament entry: an episode-one short. The Surgeon Who Mops the Floor.
 *
 * Logline: a night janitor, shoved off a dying VIP by the chief of surgery,
 * is the only one in the room who can restart the man's heart, because he is
 * the star surgeon who vanished five years ago; and the face he has just
 * saved is the face of the man who killed his wife.
 *
 * Beats, each joined to the next by "therefore" or "but":
 * HOOK the chief shoves the janitor off his patient; therefore DOWN all Ren
 * can do is say what he sees (one side of the chest is not moving) and be told
 * he mops floors; but the patient flatlines and the chief does not know why;
 * therefore REVERSAL Ren shoves him aside and lets the trapped air out, and the
 * heart comes back; therefore REVEAL the chief knows the only hands that fast,
 * Doctor Ren, gone five years, and bows to beg him to operate; but CLIFFHANGER
 * Ren looks at the face for the first time: the man who killed his wife.
 *
 * `SND:` lines are sound cues; `[...]` after a name directs the voice actor.
 */
export const T6_JANITOR = `TITLE: The Surgeon Who Mops the Floor
EPISODE: 1
HANDLE: @mopboysurgeon
HOOKLINE: They call him mop boy. He was the best SURGEON alive
NEXT: Save his wife's killer... or let him DIE?

CAST voss = Dr. Voss, doctor
CAST ren = Ren, janitor
CAST chair = The Chairman, boss

## HOOK
> ward | MS voss(angry, reach) + ren(shock) | shake, impact, speedlines | 1.9
SND: drums
SFX: SHOVE!
VOSS [snarling, pure contempt, spitting the last two words]: Hands OFF my patient, mop boy!

## DOWN
> ward | CU ren(sad>focus, idle>point, left)
TAG: Ren. Night janitor.
REN [low, urgent, not backing down]: Sir, one side of his chest isn't MOVING.

> ward | CU voss(angry>smirk, hips, right) | snap-zoom
TAG: Doctor Voss. Chief of Surgery.
VOSS [sneering, slow, enjoying it]: You mop floors. I save LIVES.

> ward | MS chair(out, lying) | flash, shake | 2.2
SND: quiet
SND: flatline
TAG: The Chairman. He OWNS this hospital.
SFX: BEEEEEEP

## REVERSAL
> ward | MS ren(focus, idle>reach) + voss(shock>panic) | rumble
SND: heartbeat
VOSS [voice cracking, frozen, hands shaking]: Flatline?! I... I don't know WHY!
REN [flat, absolute, a surgeon giving an order]: MOVE. It's his lung.

> ward | WS ren(focus, strike>pump) + chair(out, lying) | speedlines, impact, shake
SND: drums
SND: thump
REN [calm, exact, hands already working]: Trapped air. Let it OUT.
BIG: HSSSSS!

> ward | MS chair(out>tired, lying) | flash | 2.0
SND: quiet
SND: monitor
SFX: BEEP. BEEP.
SYSTEM: PULSE: RESTORED / HEART RATE: 74

## REVEAL
> ward | CU voss(shock, idle>point, right) | snap-zoom, impact
VOSS [stunned whisper, working it out aloud]: Only ONE surgeon is that fast...

> ward | CU ren(focus>cold, left) | flash, zoom-in | 2.4
SND: bell
TAG: Doctor Ren. Genius surgeon. Vanished 5 years ago.

> ward | MS voss(panic>cry, idle>bow) + ren(cold) | shake
VOSS [begging, all the pride gone]: Doctor Ren! Without surgery he DIES. Only you can!

## CLIFFHANGER
> ward | CU chair(out, lying) | zoom-in, dark | 1.6
SND: quiet
SND: dread
REN (thought) [breath stopping, barely a whisper]: ...Wait. This FACE.

> ward | ECU ren(shock>glare) | impact, flash, zoom-in
SND: sting
REN (thought) [ice cold, each word a nail]: Five years ago. He KILLED my wife.

> black | end | 2.4
SND: quiet
SND: sting
`;
