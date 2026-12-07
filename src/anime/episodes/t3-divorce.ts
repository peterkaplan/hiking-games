/**
 * Tournament entry: an episode-one short. "Divorced at 9:00, His Boss by 9:05."
 *
 * Logline: a "penniless" housewife wants one thing from her CEO husband, a
 * divorce in which neither takes anything of the other's, and he hands it to
 * her laughing with his mistress on his arm; but the paper that leaves her
 * with nothing is what frees her to buy his company five minutes later, and
 * her win lasts until her own phone says the "K" on the money has woken up.
 *
 * Beats, each joined to the last by "therefore" or "but":
 *   HOOK        He slams the divorce papers down: sign, you leave with nothing.
 *   therefore   DOWN: she asks only that he take nothing of hers; he and the
 *               mistress laugh (a housewife owns nothing) and he agrees.
 *   therefore   she signs, calmly, at 9:00.
 *   but         REVERSAL: at 9:05 his phone says his company is sold to K Holdings.
 *   therefore   REVEAL: the mistress reads the new chairwoman's name off his
 *               screen. Aiko. His own clause now keeps him out of her money.
 *   therefore   PAYBACK: the mistress drops the arm of a man with no company.
 *   but         CLIFFHANGER: her phone buzzes too. Her FIRST husband just woke
 *               up, and K is his letter, not hers.
 *
 * The renderer draws no props: the papers, the pen and both phones are carried
 * by SFX words and SYSTEM windows. `SND:` cues `slam`, `pen` and `buzz` are new
 * and need a line each in the sound table before the mix.
 */
export const T3_DIVORCE = `TITLE: Divorced at 9:00, His Boss by 9:05
EPISODE: 1
HANDLE: @madamchairwoman
HOOKLINE: He dumped his "penniless" wife. She OWNS his company
NEXT: K is awake. Whose EMPIRE is it now?

CAST aiko = Aiko, wife
CAST ren = Ren, ceo
CAST rina = Rina, mistress

## HOOK
> office | MS ren(angry, strike>point, right) + aiko(sad, left) | shake, impact
SND: slam
SND: dread
SFX: SLAM!
TAG: Ren. CEO. Her husband.
REN [barking, contempt, throwing the papers down]: Sign the DIVORCE papers, Aiko.

## DOWN
> office | MS rina(smirk, cling, right) + ren(smirk, hips, right) | zoom-in
TAG: Rina. His mistress.
REN [amused, cruel, savouring every word]: You came with nothing. You LEAVE with nothing.

> office | CU aiko(sad>cold, left) | zoom-in
TAG: Aiko. His wife. A housewife.
AIKO [quiet, level, no tremor at all]: And you take nothing of MINE?

> office | MS rina(happy, cling>ohoho, right) + ren(smirk>happy, right) | shake
REN [laughing out loud]: Of yours? DEAL. You own nothing!

> office | MS aiko(cold, reach>idle, left) | impact
SND: quiet
SND: pen
SFX: SCRATCH
SYSTEM: 9:00 PM / DIVORCE: SIGNED

## REVERSAL
> office | CU ren(smirk>shock, right) | snap-zoom, shake
SND: buzz
SND: heartbeat
SYSTEM: 9:05 PM / YOUR COMPANY: SOLD / BUYER: K HOLDINGS
REN [choking on it]: SOLD?! Who is K?!

## REVEAL
> office | MS rina(smirk>shock, cling>point, right) + ren(shock, right) | impact
SND: gasp
RINA [reading his screen, voice cracking]: New chairwoman... AIKO?!

> office | CU ren(shock>panic, right) | shake
REN [strangled, the floor gone from under him]: My wife... is my BOSS?!

> office | CU aiko(cold>smirk, left) | snap-zoom, sparkle
SND: sting
SFX: CLICK
AIKO [soft, pleasant, final, capping her pen]: EX-wife. Nothing of mine is YOURS.

## PAYBACK
> office | MS rina(shock>cold, cling>idle, left) + ren(panic, idle>kneel, right) | tilt
RINA [flat, already leaving]: You're BROKE? Let go of me.

## CLIFFHANGER
> office | ECU aiko(smirk>shock) | impact, flash, zoom-in
SND: quiet
SND: buzz
SYSTEM: MADAM CHAIRWOMAN, / YOUR FIRST HUSBAND / JUST WOKE UP.
AIKO (thought) [breath caught, the ice gone]: K... is AWAKE?!

> black | end | 2.4
SND: sting
`;
