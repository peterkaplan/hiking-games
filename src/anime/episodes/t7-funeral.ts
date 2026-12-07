/**
 * The Widow Gets Nothing, episode one. A full episode: 55 to 90 seconds.
 *
 * Logline: at her billionaire husband's funeral the waitress he married is
 * slapped, stripped of his ring, and told to sign away everything
 * before the noon cremation; but the dead man texts her that he is not in the
 * coffin, and when she demands it opened something inside knocks, so the
 * family who paid to have him dead send it to the fire at once, until the
 * lawyer reads her phone and finds he does not know who is in the box either.
 *
 * Beats, each joined to the one before:
 * HOOK        Madam Vale slaps Rin at the coffin and calls her Julian's killer
 *             in front of the mourners.
 * HUMILIATION THEREFORE the room is against her and Madam strips her in public:
 *             the ring torn off her hand.
 * DOWN        THEREFORE the lawyer names the price of staying: sign away the
 *             fortune before the noon cremation or be thrown out. She
 *             reaches to sign.
 * REVERSAL    BUT her phone buzzes: Julian. Sign nothing, trust nobody, I'm NOT
 *             in the coffin.
 *             She takes it that he is alive and the coffin is empty.
 * TURN        THEREFORE she refuses and, as his wife, demands the coffin
 *             opened.
 * CRUSH       BUT Madam turns the room on her (his face is ruined, and she
 *             wants to stare). Seen past Rin's shoulder.
 * REVEAL      BUT the coffin knocks from inside, cutting Madam off. THEREFORE
 *             the mourners run and Rin, who has the text, knows it cannot be
 *             Julian.
 * ESCALATION  THEREFORE, with no witnesses left, Madam drops the grief: lock
 *             the doors, she stays. THEREFORE she no longer hides anything
 *             from the widow and turns on Crane: she paid him to kill her
 *             son, so finish it. THEREFORE Crane plants himself at the
 *             coffin: forget noon, it burns now.
 * STANDOFF    THEREFORE Rin, who heard, runs at it shouting that someone in
 *             there is alive, BUT Crane blocks her, the mask off ("one more
 *             step and you join him").
 * SNATCH      THEREFORE she turns to the one ally she has and texts Julian
 *             that the coffin is knocking, BUT Crane takes the phone as it
 *             sends.
 * CLIFFHANGER THEREFORE he reads what she read and asks the question himself:
 *             if Julian is alive, who is in the box? It knocks again. Rin is
 *             left with the consequence, not the question: she was told to
 *             trust nobody, and now the people who paid to kill Julian know
 *             he is alive and hold the phone he texts. The card asks who is
 *             in the coffin, once.
 *
 * What each of them knows: Rin has the text and was told to trust nobody; the villains
 * believe it is Julian knocking until Crane reads her phone in the last
 * shots; everybody in the church hears the knock.
 * The renderer cannot draw a phone, a ring or a paper: the phone and the
 * waiver are SYSTEM windows ("From:" or a clock time titles one "Message"), the
 * ring is a line and a sound word. The coffin
 * is drawn: `funeral` has it before the altar, `coffin` is the close view
 * whose lid jumps to `SND: knock`, so every `coffin` shot carries that cue
 * and runs at least 2.3 s. Screen direction is fixed: Madam Vale on the left,
 * Rin on the right, Crane at the coffin between them. Staging: singles sit
 * off-centre against their own side of the nave; Rin claims the coffin from
 * her mark in a wide shot; the crowd and Madam's answer are seen past Rin's
 * shoulder (`fg`); the two grabs are wide, where the hands meet;
 * the confession is staged in depth, the two of them back by the wall and Rin
 * near the lens, so that she is plainly in earshot. `[...]` directs the voice actor; the offline engine
 * ignores it and breaks a line into phrases at "...".
 */
export const T7_FUNERAL = `TITLE: The Widow Gets Nothing
EPISODE: 1
HANDLE: @notinthecoffin
HOOKLINE: My mother-in-law slapped me at my husband's FUNERAL
NEXT: The fire is WAITING. WHO is in the coffin?
STYLE: print

CAST rin = Rin, widow
CAST madam = Madam Vale, matriarch
CAST lawyer = Mr Crane, lawyer

## HOOK
> funeral | MS madam(angry, strike) + rin(shock) | impact, shake | 1.1
SND: choir
SND: slap
SFX: SLAP!

> funeral | MS madam(angry, strike>point) | snap-zoom
TAG: Madam Vale. The dead man's mother.
MADAM [screaming it across the nave, grief curdled into hate]: You KILLED my son!

> funeral | WS | zoom-in | 2.0
SND: bell
TAG: Julian Vale. The billionaire. Killed in a car crash.

> funeral | MS rin(shock>cry, idle>pray, left)
TAG: Rin. The waitress he married.
RIN [barely a whisper, stunned, close to tears]: I... I LOVED him.

## HUMILIATION
> funeral | WS crowd(shock) + rin(cry, fg, @r) | pan-left
SND: gasp
CROWD [a hiss of whispers behind gloved hands]: The WAITRESS? She married him for money.

> funeral | WS madam(cold>angry, idle>reach) + rin(cry>shock)
MADAM [low and vicious, already reaching for her hand]: That RING belongs to a Vale.
SFX: YANK!
SND: thump

## DOWN
> funeral | MS lawyer(cold, idle>point, @c)
TAG: Mr Crane. The Vale family lawyer.
LAWYER [flat and bored, a man reading out a timetable]: The cremation is at NOON.
SND: bell

> funeral | CU lawyer(cold>smirk, @c) | snap-zoom
LAWYER [soft, reasonable, a knife in a napkin]: Sign away his fortune... or you are thrown OUT.

> funeral | MS rin(cry>sad, idle>reach, left) | zoom-in | 3.6
SND: quiet
SYSTEM: WAIVER OF INHERITANCE / I give up ALL claim. / Sign here: ______
RIN (thought) [inner voice, hollow, giving up]: Julian is gone... let them have it ALL.

## REVERSAL
> funeral | CU rin(sad>shock, left) | shake | 1.1
SND: buzz
SFX: BZZT!

> funeral | ECU rin(shock, left) | zoom-in, dark | 3.8
SND: heartbeat
SND: gasp +1.7
SYSTEM: From: Julian / Sign NOTHING. Trust NOBODY. / I'm NOT in the coffin.

> funeral | WS | zoom-in | 1.3
SND: heartbeat

> funeral | CU rin(shock>focus, left) | zoom-in
RIN (thought) [inner voice, breathless, daring to hope]: He's ALIVE? Then that coffin... is EMPTY.

## TURN
> funeral | MS madam(cold>shock, far) + rin(sad>cold, near) | impact
SND: drums
RIN [quiet and level, steady for the first time]: No... I WON'T sign.

> funeral | WS rin(cold, idle>point, left, @r) | zoom-in
RIN [clear, carrying to the back row, a wife claiming her right]: I am his WIFE. Open that coffin... let me SEE him.

## CRUSH
> funeral | MS madam(shock>angry, idle>point) + rin(fg) | zoom-in
SND: dread
MADAM [a wounded mother, playing the room, voice breaking on purpose]: The crash RUINED his face... and she wants to STARE?

## REVEAL
> coffin | | shake, zoom-in | 2.65
SND: quiet
SND: knock
SFX: KNOCK KNOCK KNOCK

> funeral | WS crowd(panic, reach) | impact, shake
SND: gasp
CROWD [a shriek, the pews emptying]: It came from INSIDE... RUN!

> funeral | CU rin(shock>focus, left) | snap-zoom
RIN (thought) [inner voice, racing, ice-cold dread]: Julian is NOT in there... someone ELSE is!

## ESCALATION
> funeral | CU madam(shock>angry) | impact
SND: drums
MADAM [ice cold now the witnesses are gone, not a tear left]: Let them RUN... LOCK the doors. SHE stays.

> funeral | MS madam(angry, idle>point, far) + lawyer(cold>shock, far, left) + rin(focus>shock, near, front) | rumble
SND: slam
SND: dread
MADAM [a furious hiss, past caring that the widow can hear]: Crane... I PAID you to KILL my son. So FINISH him!

> coffin | MS lawyer(shock>cold, idle>reach) | 2.7
SND: knock
LAWYER [calm again, the calm of a man with a plan]: Forget noon... it goes in the FURNACE now.

## STANDOFF
> funeral | MS rin(shock>grit, idle>reach, left) | impact, speedlines
RIN [she heard every word; a raw shout, running at him]: You tried to KILL him?... STOP! Someone is ALIVE in there!

> funeral | CU lawyer(cold>evil, front) | snap-zoom
LAWYER [almost kind, the mask off, blocking her path]: Not for long, widow... one more STEP and you join him.

## SNATCH
> funeral | ECU rin(grit>focus, left) | zoom-in | 2.8
SYSTEM: REPLY TO: Julian - 10:04 AM / The coffin is KNOCKING! / Sending...

> funeral | WS lawyer(cold>smirk, idle>reach) + rin(focus>shock) | shake
LAWYER [amused, already taking it]: Who are you TEXTING? Give me that.
SFX: SNATCH!
SND: thump

## CLIFFHANGER
> funeral | CU lawyer(smirk>shock, front) | zoom-in, dark | 4.2
SND: heartbeat
SYSTEM: From: Julian / Sign NOTHING. Trust NOBODY. / I'm NOT in the coffin.
LAWYER [the smirk gone, reading it off her phone, barely breathing]: He's ALIVE?... Then WHO is in that box?

> coffin | | rumble, zoom-in | 2.25
SND: knock
SFX: KNOCK... KNOCK...

> funeral | ECU rin(shock>grit, left) | impact, zoom-in
SND: sting
RIN (thought) [inner voice, the floor gone from under her]: Trust NOBODY... and now his KILLERS know he's alive.

> black | end | 2.4
SND: quiet
`;
