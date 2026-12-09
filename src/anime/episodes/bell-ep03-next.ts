/**
 * "The Bell Heard It", the teaser for episode four, cut onto the end of
 * episode three's kept render (the producer, December 2026: "Keep that render
 * but add a teaser for the next!"). It is drawn and mixed on its own and
 * joined after episode three's last frame, so episode three is not drawn
 * again.
 *
 * Logline: her hands come off her mouth, and the next episode is the truth
 * she was holding.
 *
 * Beats:
 * NEXT  Episode three ends on her "I—" behind her fingers, THEREFORE she lowers
 *       her hands, Jasper gazing at her, and promises it in her own dry voice:
 *       "Next time... I tell him the TRUTH." BUT she dreads it: her hands slam
 *       back over her mouth, "Somebody STOP me." To be continued.
 *
 * It promises without answering: what her truth is stays the question episode
 * three ends on (src/anime/STORY.md, "Not decided yet"). Narration is not a
 * lie told to him, so nothing rings. The banner stays up from the first frame,
 * as it is at the end of episode three, so the join does not blink; there is
 * no NEXT: header for the same reason, and the end card's only words are its
 * "To be continued". The heartbeat bed carries on from episode three's end.
 */
export const BELL_EP03_NEXT = `TITLE: The Bell Heard It
EPISODE: 3
HANDLE: @thebellheardit
HOOKLINE: POV: his FAKE confession CURSED us. Now we can't LIE
STYLE: print

CAST tamsin = Tamsin, schoolgirl
CAST jasper = Jasper, schoolboy

## NEXT
> courtyard | MS jasper(love, pray, tremble) + tamsin(blush>panic@1.6, muffle@0>idle@0.4, left, tremble@1.6) + crowd(focus) | zoom-in
SND: heartbeat
TAMSIN (thought) [dry; dreading]: Next time... I tell him the TRUTH.

> courtyard | CU tamsin(panic, idle@0>muffle@0.3, left, hop@0.3) | punch-in
TAMSIN (thought) [muffled; panicked]: Somebody STOP me.

> courtyard | CU tamsin(panic, muffle, left, tremble) | end | 1.4
`;
