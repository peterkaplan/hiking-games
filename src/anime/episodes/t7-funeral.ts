/**
 * The Widow Gets Nothing, episode one. Tournament entry: a 22 to 36 second short.
 *
 * Logline: at her billionaire husband's funeral a waitress-turned-widow is
 * slapped and ordered to sign away everything before the coffin burns at noon,
 * but the dead man texts her that he is not in it, and then the coffin knocks.
 *
 * Beats: his mother slaps her and calls her his killer in front of the
 * mourners (hook), THEREFORE she is on her knees with the family lawyer
 * ordering her to sign it all away before the noon cremation (down), BUT her
 * phone buzzes with a text from her husband: don't sign, I'm not in the coffin
 * (reversal), THEREFORE she stands and refuses, BUT something knocks from
 * inside the coffin and the mother gives herself away to the lawyer (reveal),
 * THEREFORE Rin, the only one who knows it is not him, is left asking who is
 * in there (cliffhanger).
 *
 * The renderer cannot draw a phone or a coffin: the phone is the SYSTEM
 * window, the coffin is a TAG card over the altar. Screen direction is fixed:
 * Madam Vale on the left, Rin on the right. `SND:` lines are sound cues
 * (slap, buzz and knock are new names); `[...]` directs the voice actor.
 */
export const T7_FUNERAL = `TITLE: The Widow Gets Nothing
EPISODE: 1
HANDLE: @notinthecoffin
HOOKLINE: My dead husband texted me. At his own FUNERAL
NEXT: The coffin burns at noon. WHO is inside it?

CAST rin = Rin, widow
CAST madam = Madam Vale, matriarch
CAST lawyer = Mr. Crane, lawyer

## HOOK
> cathedral | MS madam(angry, strike) + rin(shock) | impact, shake | 1.2
SND: choir
SND: slap
SFX: SLAP!

> cathedral | CU madam(angry>glare, strike>point) | snap-zoom
TAG: Madam Vale. Her mother-in-law.
MADAM [screaming it across the nave, grief curdled into hate]: You KILLED my son!

> cathedral | CU rin(shock>cry, right)
TAG: Rin. The waitress he married.
RIN [barely a whisper, stunned, close to tears]: I... I LOVED him.

## DOWN
> cathedral | WS madam(cold, point) + rin(cry, idle>kneel) + crowd(shock) | pan-left
SND: gasp
MADAM [slow and icy, performing for every mourner]: A waitress wants my son's BILLIONS?
MADAM [a whip crack]: You get NOTHING.

> cathedral | MS lawyer(cold, idle>point) | snap-zoom
SND: bell
TAG: Mr. Crane. The family lawyer.
LAWYER [flat and bored, a man reading out a parking fine]: Sign it ALL away. He burns at noon.

## REVERSAL
> cathedral | CU rin(cry>shock, right) | shake | 1.1
SND: quiet
SND: buzz
SFX: BZZT!

> cathedral | ECU rin(shock) | zoom-in, dark
SND: heartbeat
SYSTEM: NEW TEXT: Julian (husband) / Don't sign. / I'm NOT in the coffin.

> cathedral | MS madam(glare>angry, idle>strike) + rin(shock>cold, kneel>idle) | zoom-in
RIN [quiet and level, getting to her feet, steady for the first time]: No. I WON'T sign.

## REVEAL
> cathedral | WS crowd(shock) | impact, shake, dark | 1.7
SND: quiet
SND: knock
SFX: KNOCK KNOCK
TAG: The coffin. Knocking. From INSIDE.

> cathedral | MS madam(angry>panic, strike>cling) + lawyer(cold>shock) | snap-zoom, rumble
SND: dread
MADAM [a strangled hiss through her teeth, meant for the lawyer alone]: You PROMISED me he was dead!

## CLIFFHANGER
> cathedral | ECU rin(shock>focus) | impact, zoom-in
SND: sting
RIN (thought) [inner voice, racing, ice-cold dread]: He just TEXTED me. So who is in there?

> black | end | 2.4
SND: quiet
`;
