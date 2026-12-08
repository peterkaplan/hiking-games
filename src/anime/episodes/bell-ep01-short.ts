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
 * HOOK        Jasper thrusts a letter at her: I like you, go out with me.
 * BELL        THEREFORE the bell tolls and his friends gasp that it heard him.
 * DOWN        THEREFORE she starts to turn him down, "I HATE", BUT the bell
 *             chimes and out comes "I like your FACE". His friends shriek.
 * TWIST       THEREFORE he gloats: relax, it was a dare. BUT "it didn't
 *             mean" breaks on the chime too: he wrote the letter four times.
 * REVERSAL    THEREFORE she smiles: he cannot lie to her either, and she asks
 *             why he took the dare.
 * CLIFFHANGER BUT his dodge breaks on the chime, "because THEY", and the cut
 *             whips to his friends, caught mid-laugh. Why did he?
 *
 * Every spoken line is a take recorded for the full episode. Four are cut
 * down from a longer take of the same direction ("I LIKE you. Go OUT with
 * me.", "It HEARD him!", "Relax, Prez. It was a DARE.", "FOUR times?!") and
 * put in place with `voice.cjs adopt`; the rest are the same lines, word for
 * word, so they cost nothing.
 *
 * Screen direction as in the episode: Jasper on the left looking right,
 * Tamsin on the right looking left, her singles `left`. The crowd is his
 * friends. The first chime cuts to the bell for a moment, so the viewer sees
 * what the DING is; the others stay on the faces.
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
> courtyard | MS jasper(smirk, proffer, letter, lunge@0.2) + tamsin(cold>shock@0.9, idle, recoil@0.9) | punch-in
JASPER [loud; showing off]: I LIKE you. Go OUT with me. @2.04~59644458940044c0000000339h8ii73550400000

## BELL
> courtyard | WS crowd(smirk>shock@0.2) + jasper(smirk>shock@0.2, proffer>clutch@0.3, letter, hop@0.15, @l) + tamsin(shock, idle>shield@0.3, hop@0.15, @r) | toll, shake, flash | 1.2
SND: bell
SFX: DONG!

> courtyard | MS crowd(shock) | punch-in
SND: gasp
CROWD [gasping; awed]: It HEARD him! @1.23~596833469885768960040000

## DOWN
> courtyard | MS tamsin(angry, point, left, loom@0.2) | snap-zoom
TAMSIN [shouting; furious]: Jasper. I HATE— @1.80~079750000742000000039998532239985000

> courtyard | | chime | 0.7
SND: quiet
SND: chime
SFX: DING

> courtyard | MS jasper(panic>shock, clutch, letter, hop) + tamsin(shock>panic, point@0>muffle@1.2)
TAMSIN [blurting; horrified | Jasper. I HATE— I LIKE your FACE?!]: —I LIKE your FACE?! @1.54~778554598970259g00008889743000

> courtyard | MS crowd(happy) | impact
CROWD [shrieking; gleeful]: It's coming TRUE! @2.01~0266665404950057974f300438998hii78730000

## TWIST
> courtyard | MS jasper(shock>smirk, clutch>hips, letter, loom) + crowd(smirk)
JASPER [smug; teasing]: Relax, Prez. It was a DARE. @2.69~23555599999700000079987420000003366673304645667532000

> courtyard | MS jasper(smirk>panic, hips@0>muffle@1.9, letter) + tamsin(panic>shock, muffle@0>idle@0.6)
JASPER [airy; careless]: It didn't MEAN— @1.59~00223470068676356089998888873000
SND: chime
SFX: DING
JASPER [blurting; voice cracking | It didn't mean— I wrote that letter FOUR times!]: —I wrote that letter FOUR times! @2.09~366c8h509732976400008gh996000488700030000

> courtyard | MS crowd(happy) | shake
CROWD [laughing; howling]: FOUR times?! @1.10~07ieig8400087780030000

## REVERSAL
> courtyard | CU tamsin(shock>smirk@0.3, idle, left) | punch-in | 0.8
SND: heartbeat

> courtyard | MS tamsin(smirk>glare, hips, left, loom) | snap-zoom
TAMSIN [low; relishing]: WHY did you take the dare? @2.06~02269998882796d65622573045878866655420000

## CLIFFHANGER
> courtyard | CU jasper(smirk>panic@1.6, idle>muffle@2.6, tremble@1.6)
JASPER [breezy; too fast]: Because I had nothing BETTER to— @1.41~0628949989869645540665464000
SND: chime
SFX: DING
JASPER [blurting; strangled | Because I had nothing better to— because THEY—]: —because THEY— @1.12~0024g94220799977652000

> courtyard | MS crowd(happy>panic@0.3) | whip | 1.0

> black | end | 1.6
`;
