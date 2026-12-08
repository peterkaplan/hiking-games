/**
 * The Bell Heard It, the short of episode one: 15 to 40 seconds.
 *
 * Cut after a viewer called the full episode too long, too much reading and
 * thinking, and "almost makes too much sense": faster, louder, less
 * explained. One set, no narration, no name cards, no letter changing hands.
 * The hook line on screen states the rule so that nobody has to work it out:
 * the bell makes you tell the truth.
 *
 * Logline: a boy confesses to the girl who hates him as a dare, the bell
 * that never rings tolls, and from then on every lie either of them starts
 * turns into the truth, so she asks him the one question he cannot dodge.
 *
 * Beats:
 * HOOK        Jasper thrusts a letter at her, his friends smirking behind him:
 *             I like you, go out with me.
 * DOWN        THEREFORE she starts to turn him down, "I HATE", BUT the bell
 *             chimes and out comes "I like your FACE".
 * TWIST       THEREFORE he gloats: relax, it was a dare. BUT "it didn't
 *             mean" breaks on the chime too: he wrote the letter four times.
 * REVERSAL    THEREFORE she smiles: he cannot lie to her either, and she asks
 *             why he took the dare.
 * CLIFFHANGER BUT his dodge breaks on the chime, "because THEY", he claps a
 *             hand over his mouth, and the cut whips to his friends, whose
 *             laugh dies. Why did he?
 *
 * Every spoken line is a take recorded for the full episode. Three are cut
 * down from a longer take of the same direction ("I LIKE you. Go OUT with
 * me.", "It was a DARE.", "FOUR times?!") and
 * put in place with `voice.cjs adopt`; the rest are the same lines, word for
 * word, so they cost nothing.
 *
 * Screen direction as in the episode: Jasper on the left looking right,
 * Tamsin on the right looking left, her singles `left`. The crowd is his
 * friends. Two things first-time readers kept stopping on are cut: the toll
 * after his confession (a true sentence, so why did it ring?) and a last
 * shot seen past the back of his head at his friends (a dark blob). The bell
 * first rings on her lie, in a wide shot where it swings over everyone's
 * heads and they all jump, so the viewer sees the bell and that everyone
 * heard it. One bell, one sound, one sound word: every lie-break is the toll
 * (`bell`) under DONG, as STORY.md has it (first-time readers took a DING for
 * a second bell, and a cut to the tower for the clock striking). The crowd does
 * not say "It's coming TRUE!" or "It HEARD him!": readers took the first for
 * a second rule and asked what the bell had heard. "Prez" is cut from "It was
 * a DARE." because nothing on screen sets it up.
 */
export const BELL_EP01_SHORT = `TITLE: The Bell Heard It
EPISODE: 1
HANDLE: @thebellheardit
HOOKLINE: POV: the bell makes you tell the TRUTH
NEXT: WHY did you take the dare?
STYLE: print

CAST tamsin = Tamsin, schoolgirl
CAST jasper = Jasper, schoolboy

## HOOK
> courtyard | MS jasper(smirk, proffer, letter, lunge@0.2) + tamsin(cold>shock@0.9, idle, hop@0.9) + crowd(smirk) | punch-in
JASPER [loud; showing off]: I LIKE you. Go OUT with me. @2.04~59644458940044c0000000339h8ii73550400000

## DOWN
> courtyard | MS tamsin(grit, point, left, loom@0.2) | snap-zoom
TAMSIN [shouting; furious]: Jasper. I HATE— @1.80~079750000742000000039998532239985000

> courtyard | WS crowd(smirk>shock@0.1) + jasper(smirk>shock@0.1, proffer>clutch@0.2, letter, hop@0.1, @l) + tamsin(grit>shock@0.1, point, hop@0.1, @r) | toll, shake, flash | 0.9
SND: bell
SFX: DONG!

> courtyard | MS jasper(panic>shock, clutch, letter, hop) + tamsin(shock>panic, point@0>muffle@1.2)
TAMSIN [blurting; horrified | Jasper. I HATE— I LIKE your FACE?!]: —I LIKE your FACE?! @1.54~778554598970259g00008889743000

## TWIST
> courtyard | MS jasper(shock>smirk, clutch>show, letter, loom) + crowd(smirk)
JASPER [smug; teasing]: It was a DARE. @1.18~04569694325967779753000

> courtyard | MS jasper(smirk>panic, show@0>muffle@3.2, letter) + tamsin(panic>shock, muffle@0>idle@0.6) | punch-in, shake@1.85
JASPER [airy; careless]: It didn't MEAN— @1.59~00223470068676356089998888873000
SND: bell
SFX: DONG
JASPER [blurting; voice cracking | It didn't mean— I wrote that letter FOUR times!]: —I wrote that letter FOUR times! @2.09~366c8h509732976400008gh996000488700030000

> courtyard | MS crowd(happy) | shake
CROWD [laughing; howling]: FOUR times?! @1.10~07ieig8400087780030000

## REVERSAL
> courtyard | MS tamsin(shock>smirk@0.3, hips, left, loom) | snap-zoom
SND: heartbeat
TAMSIN [low; relishing]: WHY did you take the dare? @2.06~02269998882796d65622573045878866655420000

## CLIFFHANGER
> courtyard | CU jasper(smirk>panic@1.6, idle>muffle@2.6, tremble@1.6) | snap-zoom@1.65
JASPER [breezy; too fast]: Because I had nothing BETTER to— @1.41~0628949989869645540665464000
SND: bell
SFX: DONG
JASPER [blurting; strangled | Because I had nothing better to— because THEY—]: —because THEY— @1.12~0024g94220799977652000

> courtyard | MS crowd(happy>panic@0.25) | whip | 1.0

> black | end | 1.6
`;
