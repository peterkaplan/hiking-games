/**
 * The Widow Gets Nothing, episode one. A full episode: 55 to 90 seconds.
 *
 * Logline: at her billionaire husband's funeral a waitress who only wants to
 * see him one last time is slapped, stripped of his ring and told to sign
 * everything away before the noon cremation, but the "dead" man is at the
 * church doors texting her that it is not him in the coffin, and the family
 * who shut her in to burn it find out they do not know who they boxed.
 *
 * Beats, each joined to the one before:
 * HOOK        Madam Vale slaps Rin at the coffin and calls her Julian's killer
 *             in front of the mourners. Rin clasps his ring.
 * HUMILIATION THEREFORE the room is against her, and Madam lunges, tears the
 *             ring off her hand and holds it up.
 * DOWN        THEREFORE, with nobody on her side, the lawyer walks in holding
 *             out a waiver: sign before the noon cremation or the police hear
 *             she killed him. She reaches to sign.
 * REVERSAL    BUT the phone in her pocket buzzes. From Julian: don't sign,
 *             that is not me in there. At the doors, a man in the gap with a
 *             lit phone, still typing. The next text lands: they think I'm
 *             dead, let them. Her face does the rest.
 * TURN        THEREFORE she hides the screen against her chest, refuses, and
 *             as his wife walks at the coffin and demands it opened.
 * CRUSH       BUT Madam turns the room on her: the crash ruined his face, and
 *             she wants to stare. Seen past Rin's shoulder.
 * REVEAL      BUT the coffin knocks from inside. THEREFORE the mourners run,
 *             and Madam, who thinks it is her son knocking, lets it slip to
 *             Crane: you swore he was dead. Crane hushes her, not in front of
 *             her, and both look round at Rin, who heard. THEREFORE Rin backs
 *             off dialling: she is calling the police, and never gets to.
 * ESCALATION  THEREFORE Madam orders the doors shut and Crane is seen to slam
 *             them and plant himself in front of them. THEREFORE he walks Rin
 *             down while she backs away: she wanted to see him, she will go
 *             in with him.
 * SNATCH      BUT the phone buzzes in her hand, she looks, he sees her look,
 *             and he lunges and takes it.
 * EXPOSED     THEREFORE he and Madam read it: I heard every word, I'm right
 *             outside. THEREFORE Crane says the thing neither of them can
 *             answer: then who did we put in that box?
 * CLIFFHANGER BUT the box answers with another knock. THEREFORE Rin, who has
 *             just heard Crane say "outside", runs for the doors screaming
 *             his name. BUT they creak open in front of her on a man's shape
 *             against the light. The card asks the one
 *             thing nobody in the church can answer.
 *
 * Who knows what, and how. Rin: the first texts tell her it is not Julian in
 * the coffin and that he wants to be thought dead, so she never says he is
 * alive; she hears Madam's slip; she never reads the last text, she hears
 * Crane read it out. Madam and Crane: they believe it is Julian knocking, not
 * quite dead, until Crane reads her phone. Julian: he is outside the doors,
 * watching through the gap (the `ajar` shot, between his texts), so his texts
 * answer what he can see and hear. Nobody knows who is in the box. Nobody
 * announces any of this: the plot is carried by a slip, a hush, a look and
 * three things in hands.
 *
 * Things in hands. The ring: clasped by Rin, torn off in the wide two-shot,
 * held up beside Madam's face. The paper: Crane walks in holding it out. The
 * phone: Rin pulls it out when it buzzes, hides it against her chest, dials
 * on it, loses it to Crane, who reads it and lets it fall. A text is a
 * `SYSTEM:` window with a `From:` row, drawn as a thread on a handset; a
 * thread shot does not also carry the `phone` prop.
 *
 * Staging. Screen direction is fixed: Madam Vale on the left, Rin on the
 * right, Crane and the coffin between them, the doors behind the lens. Rin's
 * singles carry `left`; Madam's and Crane's look right. The two grabs are
 * flat wide two-shots, where hands meet; everything else with two people is
 * a medium shot. Madam's slip is a flat two-shot of her and Crane; the hush
 * is staged in depth, the two of them back by the wall and Rin near the lens,
 * so she is plainly in earshot and Crane is seen to turn and find her there.
 * Bodies travel: Crane walks in with the paper, Madam lunges, Rin walks at
 * the coffin, backs off with the phone, backs away from Crane as he comes on,
 * and runs at the doors. Four `doors` shots: ajar with the watcher, slammed
 * by Crane (his back to the lens, then turned and barring them), `closed` as
 * Rin runs at them, and opening on the silhouette with Rin in front of them,
 * her back to the lens, falling back a step. The coffin is
 * drawn: `funeral` has it before the altar, `coffin` is the close view whose
 * lid jumps to `SND: knock`, so every `coffin` shot carries that cue and runs
 * at least 2.3 s.
 *
 * Voices. A recorded line ends in ` @seconds~mouthtrack`. scripts/voice.cjs
 * keys a take on the direction and the words together, so on those lines
 * neither the `[...]` nor the words may change. Lines without the suffix are
 * new and have no take. The offline engine ignores `[...]` and breaks a line
 * into phrases at "...".
 */
export const T7_FUNERAL = `TITLE: The Widow Gets Nothing
EPISODE: 1
HANDLE: @notinthecoffin
HOOKLINE: My mother-in-law slapped me at my husband's FUNERAL
NEXT: WHO is knocking inside the coffin?
STYLE: print

CAST rin = Rin, widow
CAST madam = Madam Vale, matriarch
CAST lawyer = Mr Crane, lawyer
CAST julian = Julian, ceo

## HOOK
> funeral | MS madam(angry, strike) + rin(shock, recoil@0.4) | impact, shake | 1.1
SND: choir
SND: slap
SFX: SLAP!

> funeral | MS madam(angry, strike>point, loom) | snap-zoom
TAG: Madam Vale. The dead man's mother.
MADAM [shouting; furious | How DARE you stand at his coffin and WEEP! You have no right to be here! You KILLED my son!!]: You KILLED my son! @1.67~49g000308998533675000009894300000

> funeral | WS | zoom-in | 2.2
SND: bell
TAG: Julian Vale. The dead man. A billionaire.

> funeral | MS rin(shock>cry, idle>pray, left, ring, tremble)
TAG: Rin. The waitress he married.
RIN [whispers; tearful]: I... I LOVED him. @2.04~067964300000000775fcb25679555955999760000

## HUMILIATION
> funeral | MS crowd(shock) + rin(cry, fg, @r) | pan-left
SND: gasp
CROWD [whispering; scandalised]: The WAITRESS? She married him for money. @3.29~363000dh66457899720002000000034856557085585569707ii75400g985020000

> funeral | WS madam(cold>angry@1.7, idle>reach@0.9, lunge@1.75, takes-ring@1.95) + rin(cry>shock@1.9, pray, cower@0.9, recoil@1.95, loses-ring) | impact@1.95 | 2.9
MADAM [low, vicious]: That RING belongs to a Vale. @2.98~0044499820456799986544530000855f653234556433257554333232000
SFX: YANK!
SND: shove

> funeral | MS madam(angry>smirk@0.6, reach>show@0.3, ring) | zoom-in | 1.4

## DOWN
> funeral | MS lawyer(cold>smirk, idle>show@1.0, enter-l, loom, paper, @c) | zoom-in
TAG: Mr Crane. The Vale family lawyer.
SND: bell
LAWYER [soft, silky, threatening]: Sign before the NOON cremation... or the POLICE hear you KILLED him. @4.13~0399997030b776799iih75336600654522000000000006554030f566420020265442003425543000000

> funeral | MS rin(cry>sad@1.2, idle>reach@2.8, left, tremble, cower@2.8) | zoom-in | 3.6
SND: quiet
SYSTEM: WAIVER / I give up ALL claim. / Sign: ______
RIN (thought) [inner voice, hollow, giving up]: Julian is gone... let them have it ALL. @3.08~0455i99998774333668hi98753200000000076206786559948676554440000

## REVERSAL
> funeral | CU rin(sad>shock@0.2, reach>text@0.45, left, hop@0.1, takes-phone@0.4) | shake | 1.3
SND: buzz
SFX: BZZT!

> funeral | ECU rin(shock>focus@0.5>shock@1.6, left) | zoom-in, dark | 3.2
SND: heartbeat
SND: gasp +1.6
SYSTEM: From: Julian / Don't SIGN. / That is NOT me in there.

> doors | WS julian(cold, silhouette, front, text, phone, cower@1.5) | ajar | 2.0

> funeral | CU rin(shock>cry@1.0>focus@2.1, left, tremble) | zoom-in | 2.8
SND: buzz
SYSTEM: From: Julian / They think I'm DEAD. / Let them.

## TURN
> funeral | MS madam(cold>shock, far, recoil) + rin(sad>focus, text>clutch, near, phone) | impact
SND: drums
RIN [quiet; steady]: No... I WON'T sign. @1.93~039986ecc00000002995ei85020045443220000

> funeral | WS rin(cold, clutch>point, left, advance@1.3) | zoom-in
RIN [firm; raising her voice]: I am his WIFE. @1.44~599986634804256002022g964000
RIN [firm; determined]: Open that coffin... let me SEE him. @2.69~09id088994044i5006554000000004659946980000354323000000

## CRUSH
> funeral | MS madam(shock>cry@0.3>angry, weep>point) + rin(fg) | zoom-in
SND: dread
MADAM [theatrical; voice breaking]: The crash RUINED his face... and she wants to STARE? @4.08~0500454357433020037ii9987466000004365320000000778333986i7400099000000996767740000

## REVEAL
> coffin | | shake, zoom-in | 2.65
SND: quiet
SND: knock
SFX: KNOCK KNOCK KNOCK

> funeral | WS crowd(panic, reach) | impact, shake
SND: gasp
CROWD [screaming; terrified]: It came from INSIDE... RUN! @3.53~0079899999997540000000025003570407f777000768765400000223299966gd552000

> funeral | MS madam(shock>panic@0.4, idle>cling@0.4, loom@0.4) + lawyer(shock>panic, cower@0.5) | shake, handheld
SND: dread
MADAM [panicked; hissing]: Crane... you SWORE he was DEAD! @3.60~0022220000003333477567464000000000355000004ccii9995474850000677897543000

> funeral | MS madam(panic>shock, cling>idle, far) + lawyer(panic>cold@0.3, reach>idle, far, left, turn) + rin(shock>focus, clutch, near, front, phone)
LAWYER [low, through clenched teeth]: Not in front of HER. @2.46~00457875000000337eg80074200003g78c345799996752000

> funeral | MS rin(shock>focus, clutch>text@0.4, left, phone, back) | handheld, follow | 2.0
SND: drums
RIN [voice shaking; loud]: I'm calling the POLICE. @1.80~043997003688879437400860d48988700000

## ESCALATION
> funeral | MS madam(panic>cold, idle>point@0.5) | snap-zoom
MADAM [cold; commanding]: Crane. The DOORS. @1.91~0034999643200000000008720069giff530000

> doors | WS lawyer(cold>smirk, bar>hips@1.25, away, front, turn@1.0) | shut@0.35, shake@0.35 | 2.0
SND: slam +0.35
SFX: SLAM!

> funeral | WS lawyer(cold>smirk>evil, enter-l, advance, @l) + rin(focus>panic, text, phone, back@1.2) | handheld
SND: dread
LAWYER [soft, amused, unhurried]: You wanted to SEE him? @2.04~00000099987400000076hi74075002f7989650000
LAWYER [low murmur, threatening]: You'll go IN with him. @1.65~0098h9964874e03687753033440200000

## SNATCH
> funeral | CU rin(panic>shock@0.2, text, left, phone, tremble, hop@0.1) | shake | 1.2
SND: buzz
SFX: BZZT!

> funeral | WS lawyer(smirk>cold@2.9>focus@3.5, idle>reach@1.9>text@3.3, lunge@2.85, takes-phone@3.05, @l) + rin(shock>panic@1.3, text>clutch@1.3>shield@3.2, cower@1.3, recoil@3.05, loses-phone) | impact@3.05 | 4.1
LAWYER [low, silky, threatening | Who is TEXTING you?... Give me that.]: Who is TEXTING you? Give me that. @2.64~00bh975000043463302648665332b000000049990034554230000
SFX: SNATCH!
SND: shove

## EXPOSED
> funeral | MS madam(angry>shock@1.6, enter-l, recoil@1.7) + lawyer(smirk>focus@0.6>shock@1.6, text, phone, tremble@1.6) | handheld | 3.3
SND: heartbeat
SYSTEM: From: Julian / I HEARD every word. / I'm right OUTSIDE.

> funeral | CU lawyer(shock>panic, text, left, tremble, drops-phone@3.4) | snap-zoom
LAWYER [stunned; barely breathing]: He's OUTSIDE?... Then who did we put in that BOX? @3.74~023385200006gec02024568864200000058730003c8i69359f030899996007000ecb3000000

## CLIFFHANGER
> coffin | | rumble, zoom-in | 2.3
SND: quiet
SND: knock
SFX: KNOCK... KNOCK...

> funeral | CU rin(panic>focus, left, hop@0.05) | snap-zoom | 1.1
SND: sting

> doors | WS rin(panic, idle>raise, flee, run) | closed, handheld | 1.8
SND: drums
RIN [screaming; desperate | JULIAN!!! | 0]: JULIAN! @1.10~0hig968776766663330000

> doors | WS julian(cold, silhouette, front, bar>idle@1.5, @c, far) + rin(panic>shock, raise@0>shield@0.3, away, stagger@0.2, @l, near) | zoom-in | 2.4
SND: creak
SFX: CREAK...

> black | end | 2.4
SND: quiet
SND: knock +0.2
`;
