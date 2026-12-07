/**
 * The Widow Gets Nothing, episode one. A full episode: 75 to 90 seconds.
 *
 * Logline: at her billionaire husband's funeral the waitress he married is
 * slapped, stripped of his ring and his name, and told to sign away everything
 * before the noon cremation; but the dead man texts her that he is not in the
 * coffin, and when she demands it opened something inside knocks, so the
 * family who swore he was dead move the burning up to NOW.
 *
 * Beats, each joined to the one before:
 * HOOK        Madam Vale slaps Rin at the coffin and calls her Julian's killer
 *             in front of the mourners.
 * HUMILIATION THEREFORE the room is against her and Madam strips her in public:
 *             the ring torn off, the name taken, sent to stand with the staff.
 * DOWN        THEREFORE the lawyer names the price of staying: sign the waiver
 *             before the noon cremation or she does not say goodbye. She
 *             reaches to sign.
 * REVERSAL    BUT her phone buzzes: Julian. Don't sign. I'm NOT in the coffin.
 *             She takes it that he is alive and the coffin is empty.
 * TURN        THEREFORE she refuses and, as his wife, demands the coffin
 *             opened; the mourners side with her and even the lawyer has to
 *             admit the law does (her partial win).
 * CRUSH       BUT Madam turns the room back (a burned body, a ghoul's request)
 *             and Crane shows her the door: ask a judge, after noon.
 * REVEAL      BUT the coffin knocks from inside. THEREFORE the mourners run
 *             and Rin, who has the text, knows it cannot be Julian.
 * ESCALATION  THEREFORE Madam rides the panic and clears the church, and only
 *             then, alone with Crane, gives herself away (he PROMISED he was
 *             dead). THEREFORE Crane plants himself in front of the coffin:
 *             forget noon, it burns NOW. THEREFORE Rin runs at it shouting
 *             that someone in there is alive, BUT Crane does not move
 *             ("Not for long, Mrs Vale").
 * CLIFFHANGER THEREFORE she turns to the one ally she has and texts Julian
 *             that the coffin is knocking, BUT Crane takes the phone as it
 *             sends: her proof and her lifeline are in his hand, the knocking
 *             goes on, two hours have been stolen, and she is left with one
 *             question, asked here for the first time: if it is not Julian,
 *             who are they burning?
 *
 * What each of them knows: Rin has the text and was told to tell no one; the villains
 * believe it is Julian knocking; everybody in the church hears the knock.
 * The renderer cannot draw a phone, a ring or a paper: the phone and the
 * waiver are SYSTEM windows (a clock time in one titles it "Message"), the
 * ring is a line and a sound word. The coffin
 * is drawn: `funeral` has it before the altar, `coffin` is the close view
 * whose lid jumps to `SND: knock`, so every `coffin` shot carries that cue
 * and runs at least 2.3 s. Screen direction is fixed: Madam Vale on the left,
 * Rin on the right. `[...]` directs the voice actor; the offline engine
 * ignores it and breaks a line into phrases at "...".
 */
export const T7_FUNERAL = `TITLE: The Widow Gets Nothing
EPISODE: 1
HANDLE: @notinthecoffin
HOOKLINE: My dead husband texted me. At his own FUNERAL
NEXT: It burns NOW, not at noon. WHO is in the coffin?
STYLE: print

CAST rin = Rin, widow
CAST madam = Madam Vale, matriarch
CAST lawyer = Mr Crane, lawyer

## HOOK
> funeral | MS madam(angry, strike) + rin(shock) | impact, shake | 1.1
SND: choir
SND: slap
SFX: SLAP!

> funeral | CU madam(angry>cold, strike>point) | snap-zoom
TAG: Madam Vale. Her mother-in-law.
MADAM [screaming it across the nave, grief curdled into hate]: You KILLED my son!

> funeral | WS | zoom-in | 2.0
SND: bell
TAG: Julian Vale. Her billionaire husband.

> funeral | MS rin(shock>cry, idle>pray, left)
TAG: Rin. The waitress he married.
RIN [barely a whisper, stunned, close to tears]: I... I LOVED him.

## HUMILIATION
> funeral | WS crowd(shock) | pan-left
SND: gasp
CROWD [a hiss of whispers behind gloved hands]: The WAITRESS? She married him for money.

> funeral | MS madam(cold>angry, idle>reach) + rin(cry>shock)
MADAM [low and vicious, already reaching for her hand]: That RING belongs to a Vale.
SFX: YANK!
SND: thump

> funeral | CU rin(shock>cry, left) | zoom-in
RIN (thought) [inner voice, small and hurt]: He put that ring on me... three weeks ago.

> funeral | CU madam(cold>smirk, idle>point) | snap-zoom
MADAM [slow and icy, performing for every mourner]: You are NO Vale. Go stand with the STAFF.

## DOWN
> funeral | MS lawyer(cold, idle>point)
TAG: Mr Crane. The Vale family lawyer.
LAWYER [flat and bored, a man reading out a timetable]: The cremation is at NOON.
SND: bell

> funeral | CU lawyer(cold>smirk) | snap-zoom
LAWYER [soft, reasonable, a knife in a napkin]: Sign first... or you don't say GOODBYE.

> funeral | MS rin(cry>sad, idle>reach, left) | zoom-in | 3.6
SND: quiet
SYSTEM: WAIVER OF INHERITANCE / I give up ALL claim. / Sign here: ______
RIN (thought) [inner voice, hollow, giving up]: Julian is gone... let them have it ALL.

## REVERSAL
> funeral | CU rin(sad>shock, left) | shake | 1.1
SND: buzz
SFX: BZZT!

> funeral | ECU rin(shock) | zoom-in, dark | 3.8
SND: heartbeat
SND: gasp +1.7
SYSTEM: From: Julian / Don't sign. Tell NOBODY. / I'm NOT in the coffin.

> funeral | WS | zoom-in
RIN (thought) [inner voice, breathless, daring to hope]: He's ALIVE? Then that coffin... is EMPTY.

## TURN
> funeral | MS madam(cold>shock) + rin(sad>cold) | snap-zoom
SND: drums
RIN [quiet and level, steady for the first time]: No... I WON'T sign.

> funeral | MS rin(cold, idle>point, left)
RIN [clear, carrying to the back row, a wife claiming her right]: I am his WIFE. Open that coffin... let me SEE him.

> funeral | WS crowd(shock) | pan-right
CROWD [murmur turning, one voice then many]: She IS his wife... let her SEE him!

> funeral | CU lawyer(cold>panic) | snap-zoom
LAWYER [under his breath to Madam, rattled for the first time]: Madam... by law she CAN ask.

## CRUSH
> funeral | MS madam(panic>angry, idle>point) | snap-zoom
SND: dread
MADAM [a wounded mother, playing the room, voice breaking on purpose]: The crash RUINED his face... and she wants to STARE?

> funeral | WS crowd(shock>angry) | pan-left
CROWD [disgust, the room turning back on her]: Shameless... get her OUT!

> funeral | MS lawyer(cold, idle>point) + rin(cold>cry) | snap-zoom
LAWYER [pleasant, showing her the door]: Ask a JUDGE, waitress... AFTER noon.

## REVEAL
> coffin | | shake, zoom-in | 2.65
SND: quiet
SND: knock
SFX: KNOCK KNOCK KNOCK

> funeral | WS crowd(shock) | impact, shake
SND: gasp
CROWD [a shriek, the pews emptying]: It came from INSIDE... RUN!

> funeral | ECU rin(shock>focus) | snap-zoom
RIN (thought) [inner voice, racing, ice-cold dread]: He TEXTED me... that CAN'T be him!

## ESCALATION
> funeral | MS madam(shock>angry, idle>point) | impact
SND: drums
MADAM [shrill, driving the panic toward the doors]: The service is OVER... everybody OUT!

> funeral | MS madam(angry>panic, idle>cling) + lawyer(cold>shock) | snap-zoom, rumble
SND: dread
MADAM [a strangled hiss through her teeth, the church empty now, meant for the lawyer alone]: You PROMISED me he was dead!

> coffin | MS lawyer(shock>cold, idle>hips) | 2.7
SND: knock
LAWYER [calm again, the calm of a man with a plan]: Forget noon... it burns NOW.

> funeral | MS rin(shock>grit, idle>reach, left) | impact, speedlines
RIN [a raw shout, running at him]: STOP... someone is ALIVE in there!

> funeral | CU lawyer(cold>evil) | snap-zoom
LAWYER [almost kind, for her ears only]: Not for long, Mrs Vale.

## CLIFFHANGER
> funeral | ECU rin(grit>focus) | zoom-in | 2.8
SYSTEM: REPLY TO: Julian - 10:04 AM / The coffin is KNOCKING! / Sending...

> funeral | MS lawyer(cold, reach) + rin(focus>shock) | shake
LAWYER [amused, already taking it]: Texting a DEAD man? Give me that.
SFX: SNATCH!
SND: thump

> coffin | | dark, zoom-in | 2.25
SND: knock
SFX: KNOCK... KNOCK...

> funeral | ECU rin(shock>grit) | impact, zoom-in
SND: sting
RIN (thought) [inner voice, frantic, counting seconds]: It ISN'T Julian... so WHO are they BURNING?

> black | end | 2.4
SND: quiet
`;
