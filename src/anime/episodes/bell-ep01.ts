/**
 * The Bell Heard It, episode one. A full episode: 55 to 90 seconds.
 *
 * Logline: at an academy where a confession under the clock tower always
 * comes true, a proud class president sets out to turn down, in front of
 * everyone, the boy she hates, who has just confessed to her as a dare; but
 * the bell that never rings has tolled, neither of them can lie to the other
 * any more, and the first truth it drags out is hers, so the only revenge
 * left to her is to ask the one question he was counting on never answering.
 *
 * The rule (the whole of it is in src/anime/STORY.md): a confession is the
 * words said aloud, face to face, under the tower; the bell hears, it does not
 * read, so the letter held out in the first shot does nothing and the toll
 * comes on "I like you". From the toll on, a false sentence said by one of
 * the two to the other cannot be finished: it breaks off, the bell gives one
 * small chime, and the true thing it was hiding comes out instead. True
 * things come out as usual ("It was a dare"), lies to anybody else come out
 * as usual ("I'm fine. Never better."), and a hand over the mouth holds the
 * truth back for a breath, no longer.
 *
 * Beats, each joined to the one before:
 * HOOK        Under the clock tower Jasper thrusts a love letter at Tamsin,
 *             his friends smirking behind him, and says it: I like you, go
 *             out with me. Her narration has told us what a confession here
 *             does, and that this one is a dare.
 * BELL        THEREFORE the bell, which never rings, tolls over their heads,
 *             and the courtyard says what it means: it heard him. THEREFORE
 *             Tamsin, who will not be paired off by a bell, tells them all to
 *             watch her turn him down.
 * DOWN        THEREFORE she snatches the letter and starts the sentence: I
 *             hate. BUT the bell chimes, and what comes out is that she likes
 *             his face. THEREFORE the courtyard shrieks that it is coming
 *             true, and she is left behind the letter with both hands over
 *             her mouth.
 * PAYBACK     THEREFORE Jasper, delighted, leans in to enjoy it: relax, it
 *             was a dare. That is true and comes out. BUT "it didn't mean" is
 *             not, and what comes out is that he wrote the letter four times.
 *             THEREFORE his own friends howl at him.
 * RUN         THEREFORE she runs. In the classroom she makes a plan, never to
 *             speak to him again, and tells a classmate she is fine: the lie
 *             comes out whole. BUT his desk is next to hers, and he walks in.
 * TWIST       THEREFORE, when he asks if she is okay, she starts the same lie
 *             and it breaks on the chime: perfectly mortified. THEREFORE she
 *             knows the shape of it: anyone but him.
 * REVERSAL    THEREFORE she looks at the letter he wrote four times and sees
 *             the other half: he cannot lie to her either. THEREFORE she
 *             walks him backwards, smiling, and asks why he took the dare.
 * CLIFFHANGER THEREFORE he tries a lie, the bell chimes, he claps his hands
 *             over his mouth and turns to run. BUT she has him by the blazer,
 *             and the true answer starts to come: because they were going to.
 *
 * Told to be heard. A viewer said the last episode was too much reading, so
 * this one can be followed with eyes shut: Tamsin narrates in her own voice
 * (the `(thought)` lines) and the narration and the dialogue carry every
 * turn. There are two name cards and no windows; Jasper's card is his name
 * alone, and both names and her label are also said aloud ("Tamsin. I like
 * you.", "Jasper. I hate", "Prez"). The sound words each sit on a sound: DONG on `bell`, DING
 * on `chime`, SNATCH on `shove`. The narration says only what she has just
 * been shown, never ahead of the picture.
 *
 * The first three narration lines open every episode of the series, word for
 * word and with the same directions, so their takes are recorded once.
 *
 * Who knows what, and how. Everyone at the school knows the legend, and
 * nobody has ever heard the bell; everyone in the courtyard hears the toll
 * and both slips. Tamsin learns the rule by doing: her lie breaks twice on
 * Jasper and holds on a classmate, and she heard his break on "four times".
 * Jasper knows his mouth has betrayed him; he has not said why he took the
 * dare, and nobody in the episode knows. Only the two of them hear the
 * chime: nobody else reacts to it.
 *
 * Things in hands. The letter (`paper`): Jasper holds it out, pulls it to his
 * chest when the bell tolls, loses it to Tamsin in the flat two-shot; she
 * jabs it at him, hides behind it, runs with it, reads it at the reversal and
 * holds it up beside her face to ask the question.
 *
 * Staging. Two sets, because she runs: the courtyard, then the classroom she
 * runs to. The courtyard opens on the thrust and its second shot is the
 * belfry alone; the classroom opens on her running in past the class. Screen direction is
 * fixed for the series: Jasper on the left looking right, Tamsin on the right
 * looking left, the tower over and between them; his friends are the crowd
 * behind him. Her singles carry `left`. Her name card waits for her first
 * single: the hook cannot carry two cards, and she is the "I" of the
 * narration from the first second. The
 * toll is a wide shot so the bell swings over their two heads; the first
 * chime cuts away to the bell alone, so the viewer sees once what the sound
 * is, and the later chimes stay on the faces. The snatch and the grab are
 * flat medium two-shots, where hands meet. Bodies travel: he thrusts, she
 * recoils, both jump at the toll, he looks round at his friends, she marches
 * and lunges, he leans in, she runs out of the courtyard, he walks into the
 * classroom, she walks him backwards, he turns to bolt and is hauled back.
 * Hands over the mouth are `muffle`: the series wants a pose of its own for it.
 *
 * Timing. Seconds written with `@` were set against the unrecorded script; a
 * shot grows to hold a recorded line, so they want one more look once takes
 * exist. The first line has to come in under 2.8 s or the hook shot outgrows
 * its three seconds.
 */
export const BELL_EP01 = `TITLE: The Bell Heard It
EPISODE: 1
HANDLE: @thebellheardit
HOOKLINE: The boy I HATE confessed to me as a DARE
NEXT: WHY did you take the dare?
STYLE: print

CAST tamsin = Tamsin, schoolgirl
CAST jasper = Jasper, schoolboy

## HOOK
> courtyard | WS jasper(smirk, offer, letter, lunge@0.15, @l) + tamsin(cold>shock@0.45, recoil@0.45) | zoom-in | 3.0
SND: caper
TAMSIN (thought) [wry; confiding]: At my school, a confession under the clock tower...

> courtyard | | zoom-in | 1.7
TAMSIN (thought) [wry; ominous | At my school, a confession under the clock tower always comes TRUE.]: ...always comes TRUE.

> courtyard | MS jasper(focus>smirk, show, letter) + crowd(smirk) | snap-zoom
TAG: Jasper
TAMSIN (thought) [flat; disgusted]: The boy I HATE confessed to me as a DARE.

> courtyard | MS jasper(smirk, proffer, letter, loom) + tamsin(cold>glare, idle>hips)
JASPER [loud; showing off]: Tamsin. A LETTER, for you. I LIKE you. Go OUT with me.

## BELL
> courtyard | WS crowd(smirk>shock@0.2) + jasper(smirk>shock@0.2, offer>clutch@0.4, letter, hop@0.15) + tamsin(glare>shock@0.2, hips@0>shield@0.3, hop@0.15) | toll, shake, flash | 2.2
SND: quiet
SND: bell
SFX: DONG!

> courtyard | MS crowd(shock) + jasper(shock>panic, clutch, letter, turn)
SND: gasp
CROWD [gasping; awed]: That bell NEVER rings... It HEARD him!

> courtyard | MS tamsin(shock>glare, idle>hips, left) | snap-zoom
SND: caper
TAG: Tamsin. Class president.
TAMSIN [icy; proud]: It's a BELL. Watch me turn him DOWN.

## DOWN
> courtyard | MS jasper(panic, clutch, recoil@1.2, loses-letter) + tamsin(glare>angry, hips@0>grab@0.6>show@1.5, takes-letter@1.2) | impact@1.2 | 2.1
TAMSIN [clipped; furious]: Give me that LETTER.
SND: shove
SFX: SNATCH!

> courtyard | MS tamsin(angry, show, letter, left, loom@0.2) | 1.6
TAMSIN [shouting; furious]: Jasper. I HATE—

> courtyard | | chime | 1.1
SND: quiet
SND: chime
SFX: DING

> courtyard | MS jasper(panic>shock, hop) + tamsin(shock>panic, clutch@0>muffle@1.5, letter) | 2.0
TAMSIN [blurting; horrified | Jasper. I HATE— I LIKE your FACE?!]: —I LIKE your FACE?!

> courtyard | MS crowd(happy) | impact
CROWD [shrieking; gleeful]: It's coming TRUE!

> courtyard | CU tamsin(panic>blush, muffle, letter, left, cower) | zoom-in
TAMSIN (thought) [deadpan; mortified]: My mouth had ONE job.

## PAYBACK
> courtyard | MS jasper(shock>smirk, idle>hips, loom)
SND: caper
JASPER [smug; teasing]: My FACE? Relax, Prez. It was a DARE.

> courtyard | MS jasper(smirk>panic, hips@0>muffle@3.2) + tamsin(blush>shock, muffle@0>text@2.4, letter) | 3.9
JASPER [airy; careless]: It didn't MEAN—
SND: chime
SFX: DING
JASPER [blurting; voice cracking | It didn't mean— I wrote that letter FOUR times!]: —I wrote that letter FOUR times!

> courtyard | MS crowd(happy) | shake
CROWD [howling; laughing]: FOUR times?!

## RUN
> courtyard | WS crowd(happy) + jasper(panic>sad, muffle@0>reach@1.0, tremble) + tamsin(panic, clutch, letter, exit-r@1.0, run)
TAMSIN (thought) [dry; brisk]: So I did the dignified thing. I RAN.

> classroom | WS crowd(shock) + tamsin(panic>cold, clutch>hips, letter, enter-l, run, @r)
TAMSIN (thought) [brisk; determined]: New plan. Never SPEAK to him again.

> classroom | MS tamsin(panic>smile, clutch>hips, letter, left) + crowd(shock) | punch-in
CROWD [worried; gentle]: Tamsin? Are you OKAY?
TAMSIN [bright; breezy]: I'm FINE. Never better.

> classroom | WS crowd(shock) + jasper(sad, enter-l, @c) + tamsin(smile>shock, hips@0>clutch, letter, @r, hop) | shake@1.4
TAMSIN (thought) [flat; doomed]: Of COURSE his desk is next to mine.

## TWIST
> classroom | MS jasper(sad>shock, cower) + tamsin(shock>cold@1.2>panic, clutch@0>hips@1.2>muffle@4.1, letter) | 4.6
JASPER [quiet; awkward]: Prez... you okay?
TAMSIN [haughty; clipped]: I'm perfectly—
SND: chime
SFX: DING
TAMSIN [blurting; mortified | I'm perfectly— MORTIFIED! Thanks to YOU!]: —MORTIFIED! Thanks to YOU!

> classroom | MS tamsin(panic>focus, muffle@0>clutch@1.6, letter, left, tremble)
SND: quiet
TAMSIN (thought) [slow; dawning]: I can lie to ANYONE. Just not to HIM.

## REVERSAL
> classroom | CU tamsin(focus>smirk, clutch@0>show@0.5, letter, left) | punch-in
TAMSIN (thought) [slow; delighted]: FOUR times. So HE can't lie to ME.

> classroom | WS crowd(shock) + jasper(focus>panic, back) + tamsin(smirk>smile, show@0>hips, letter, advance)
SND: heartbeat
TAMSIN [sweet; dangerous]: Jasper.
JASPER [nervous; too fast]: Why are you SMILING?

> classroom | MS tamsin(smile>glare, hips@0>show, letter, left, loom) | snap-zoom
TAMSIN [low; relishing]: WHY did you take the dare?

## CLIFFHANGER
> classroom | CU jasper(smirk>panic@2.0, idle>muffle@2.2, tremble@2.0) | 3.0
JASPER [breezy; too fast]: Because I had nothing BETTER to—
SND: chime
SFX: DING

> classroom | MS jasper(panic, muffle@0>reach@1.0, turn@0.3, struggle@1.0) + tamsin(glare>angry, hips@0>grab@0.5) | impact@1.0 | 2.4
JASPER [muffled; panicking]: BYE—
SND: shove +0.9
TAMSIN [gleeful; fierce]: Oh no you DON'T.

> classroom | CU jasper(panic>grit, tremble) | zoom-in | 2.2
JASPER [strangled; helpless]: Because... because THEY were going to—

> black | end | 2.4
SND: quiet
`;
