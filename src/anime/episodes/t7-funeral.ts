/**
 * The Widow Gets Nothing, episode one. A full episode: 55 to 90 seconds.
 *
 * Logline: at her billionaire husband's funeral the waitress he married is
 * slapped, stripped of his ring, and told to sign away everything
 * before the noon cremation; but the dead man texts her that he is not in the
 * coffin, and when she demands it opened something inside knocks, so the
 * family who paid to have him dead send it to the fire at once, until a
 * second text tells the lawyer that Julian is outside, that he does not know
 * who is in the box either, and the doors begin to open.
 *
 * Beats, each joined to the one before:
 * HOOK        Madam Vale slaps Rin at the coffin and calls her Julian's killer
 *             in front of the mourners.
 * HUMILIATION THEREFORE the room is against her and Madam strips her in public:
 *             the ring torn off her hand.
 * DOWN        THEREFORE the lawyer names the price: sign away the fortune
 *             before the noon cremation or they call the police on the woman
 *             Madam has just called his killer. She reaches to
 *             sign.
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
 * ESCALATION  THEREFORE the doors slam behind the mourners (a shot of the
 *             doors alone) and, with no witnesses left, Madam drops the
 *             grief: he cut the family off for the waitress, now she dies
 *             with him.
 * CONFESSION  THEREFORE she no longer hides anything from the
 *             widow and turns on Crane by name: she paid him to kill her son,
 *             and he is to finish it. THEREFORE Crane goes to the coffin:
 *             forget noon, it burns now, and the widow goes in with it.
 * SNATCH      BUT as he comes for her the phone buzzes a second time, in front
 *             of them, and Crane takes it out of her hand.
 * EXPOSED     THEREFORE he and Madam see the new text: don't let them burn
 *             it, I'm outside. THEREFORE the villains learn what Rin knew and
 *             more: Julian is not in the box, he is at the door, and they do
 *             not know who they put in it.
 * CLIFFHANGER It knocks again. Rin is left with the consequence: the man she
 *             wanted to see must not walk in, because the two people in the
 *             room want him dead. BUT the doors creak open on a man's shape
 *             against the light (a grown man in an open coat, no face, his shadow
 *             down the floor). The card promises what comes next and asks who climbs
 *             out of the coffin.
 *
 * What each of them knows: Rin has the first text and was told to trust
 * nobody; the villains believe it is Julian knocking, not quite dead, until
 * Crane reads the second text off her phone in the last shots and learns he
 * was never in the box and is outside; everybody in the church hears the knock.
 * The renderer cannot draw a phone, a ring or a paper: the phone and the
 * waiver are SYSTEM windows ("From:" or a clock time titles one "Message"), the
 * ring is a line and a sound word. The coffin
 * is drawn: `funeral` has it before the altar, `coffin` is the close view
 * whose lid jumps to `SND: knock`, so every `coffin` shot carries that cue
 * and runs at least 2.3 s. Screen direction is fixed: Madam Vale on the left,
 * Rin on the right, Crane at the coffin between them. Staging: singles sit
 * off-centre against their own side of the nave; Rin claims the coffin from
 * her mark in a wide shot; the crowd and Madam's answer are seen past Rin's
 * shoulder (`fg`); two shots have nobody in them but the doors (`doors`, with
 * `shut` to slam them, and a `silhouette` for them to open on), so the room is
 * seen to be sealed and the end has a picture of its own; the two grabs are wide, where the hands meet;
 * the confession is staged in depth, the two of them back by the wall and Rin
 * near the lens, so that she is plainly in earshot. `[...]` directs the voice actor; the offline engine
 * ignores it and breaks a line into phrases at "...".
 */
export const T7_FUNERAL = `TITLE: The Widow Gets Nothing
EPISODE: 1
HANDLE: @notinthecoffin
HOOKLINE: My mother-in-law slapped me at my husband's FUNERAL
NEXT: He walks IN. The coffin OPENS. Who climbs OUT?
STYLE: print

CAST rin = Rin, widow
CAST madam = Madam Vale, matriarch
CAST lawyer = Mr Crane, lawyer
CAST julian = Julian, ceo

## HOOK
> funeral | MS madam(angry, strike) + rin(shock) | impact, shake | 1.1
SND: choir
SND: slap
SFX: SLAP!

> funeral | MS madam(angry, strike>point) | snap-zoom
TAG: Madam Vale. The dead man's mother.
MADAM [screaming it across the nave, grief curdled into hate]: You KILLED my son! @1.31~07823999389886008876640000

> funeral | WS | zoom-in | 2.0
SND: bell
TAG: Julian Vale. The billionaire. Killed in a car crash.

> funeral | MS rin(shock>cry, idle>pray, left)
TAG: Rin. The waitress he married.
RIN [barely a whisper, stunned, close to tears]: I... I LOVED him. @1.57~0976755300000008999976004433000

## HUMILIATION
> funeral | WS crowd(shock) + rin(cry, fg, @r) | pan-left
SND: gasp
CROWD [a hiss of whispers behind gloved hands]: The WAITRESS? She married him for money. @2.56~249969982067530000000000089998775376406677654433000

> funeral | WS madam(cold>angry, idle>reach) + rin(cry>shock)
MADAM [low and vicious, already reaching for her hand]: That RING belongs to a Vale. @1.65~068404989839898762007608776543000
SFX: YANK!
SND: thump

## DOWN
> funeral | MS lawyer(cold>smirk, idle>point, @c) | zoom-in | 4.2
TAG: Mr Crane. The Vale family lawyer.
SND: bell
LAWYER [soft, reasonable, a knife in a napkin]: Sign before the NOON cremation... or the POLICE hear you KILLED him. @4.75~09877777685068877500007999877762698877434644300000000598953988773000029887667873069886675443000

> funeral | MS rin(cry>sad, idle>reach, left) | zoom-in | 3.6
SND: quiet
SYSTEM: WAIVER OF INHERITANCE / I give up ALL claim. / Sign here: ______
RIN (thought) [inner voice, hollow, giving up]: Julian is gone... let them have it ALL. @2.48~00987998730475430000000003994099837737545542200000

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
RIN (thought) [inner voice, breathless, daring to hope]: He's ALIVE? Then that coffin... is EMPTY. @3.06~0595887654320000000049999860005400320000000009934887004333000

## TURN
> funeral | MS madam(cold>shock, far) + rin(sad>focus, near) | impact
SND: drums
RIN [quiet and level, steady for the first time]: No... I WON'T sign. @1.70~0797653320000000897973036543230000

> funeral | WS rin(cold, idle>point, left, @r)
RIN [clear, carrying to the back row, a wife claiming her right]: I am his WIFE. @0.91~089989980364420000
RIN [the same level voice, pointing at it]: Open that coffin... let me SEE him. @2.22~08950799500055203320000000984990056553330000

## CRUSH
> funeral | MS madam(shock>angry, idle>point) + rin(fg) | zoom-in
SND: dread
MADAM [a wounded mother, playing the room, voice breaking on purpose]: The crash RUINED his face... and she wants to STARE? @2.95~07239986334898875450068650000000069936869940054008987653000

## REVEAL
> coffin | | shake, zoom-in | 2.65
SND: quiet
SND: knock
SFX: KNOCK KNOCK KNOCK

> funeral | WS crowd(panic, reach) | impact, shake
SND: gasp
CROWD [a shriek, the pews emptying]: It came from INSIDE... RUN! @2.38~088000999907877740086654440000000035998767750000

> funeral | CU rin(focus>shock, left) | snap-zoom
RIN (thought) [inner voice, racing, ice-cold dread]: Julian is NOT in there... someone ELSE is! @2.40~008768876353276546863300000000059999865034320000

## ESCALATION
> doors | | shut, shake | 1.6
SND: slam
SFX: SLAM!

> funeral | CU madam(shock>cold) | zoom-in
SND: drums
MADAM [ice cold now the witnesses are gone, not a tear left]: Nobody's WATCHING now. He cut us OFF for HER... she dies WITH him. @4.26~0899939678405940346676665530000000953892760795007767765300000000285999996075377763000

## CONFESSION
> funeral | MS madam(angry, far) + lawyer(cold>shock, far, left) + rin(focus>shock, near, front) | impact, rumble
SND: dread
MADAM [a furious hiss, past caring that the widow can hear]: Crane! I PAID you to KILL my son... now FINISH him! @3.76~029999777400000000697059974705026987776006866520000000799982299732587652000

> coffin | MS lawyer(shock>cold, idle>reach) | 3.4
SND: knock
LAWYER [calm again, the calm of a man with a plan]: Forget noon... the coffin BURNS now. And she goes IN with it. @4.81~089898309999898776540000000095489607988884099888875997765540000000089769799889757989997486300000

## SNATCH
> funeral | WS lawyer(cold>smirk, idle>reach) + rin(focus>shock) | shake | 4.2
SND: buzz
SFX: BZZT!
LAWYER [amused, already taking it]: Who is TEXTING you? Give me that. @2.74~0996787402983200888888765430000000089889898887642000000
SFX: SNATCH!
SND: thump

## EXPOSED
> funeral | MS madam(angry>shock) + lawyer(smirk>shock) | | 3.4
SND: heartbeat
SYSTEM: From: Julian / Don't let them BURN it. / I'm OUTSIDE.

> funeral | CU lawyer(shock>panic, left) | snap-zoom
LAWYER [the smirk gone, staring at her phone, barely breathing]: He's OUTSIDE?... Then who did we put in that BOX? @3.76~099987784008888767543000000006987899686884298620000079987634649777888654000

## CLIFFHANGER
> coffin | | rumble, zoom-in | 2.3
SND: knock
SFX: KNOCK... KNOCK...

> funeral | CU rin(panic>cry, left) | impact, zoom-in
SND: sting
RIN (thought) [inner voice, the floor gone from under her]: Julian... don't come IN. They want you DEAD. @2.82~05977854330000000009962279754430000000999972483654320000

> doors | WS julian(cold, silhouette, front) | zoom-in | 2.4
SND: creak
SFX: CREAK...

> black | end | 2.4
SND: quiet
SND: knock +0.2
`;
