/**
 * "The Bell Heard It", the teaser for episode four, cut onto the end of
 * episode three's kept render (the producer, December 2026: "Keep that render
 * but add a teaser for the next!"). It is drawn and mixed on its own and
 * joined after episode three's last frame, so episode three is not drawn
 * again.
 *
 * WHAT IS USED: the end card, as episode two's. The producer, after the
 * spoken tag below was set aside for the post text: "No, it should say
 * something like the black screen again or it's like next time on blah". So
 * the tag is the black card, "Next time: Her TRUE answer.", with its "To be
 * continued" and "Episode 4", cut on after episode three's last frame. Then
 * "Maybe a CTA or something to comment": the card asks "YES or NO? COMMENT
 * your guess!", a one-word answer being the easiest comment to leave, and
 * holds 3.4 s to be read. No
 * voice, so no credits. The spoken draft below (four rounds of cold readers,
 * never recorded) is kept in BELL_EP03_NEXT_SPOKEN for the record.
 *
 * Logline: her hands come off her mouth, and the next episode is the truth
 * she was holding.
 *
 * Beats:
 * NEXT  Episode three ends on her "I—" behind her fingers, THEREFORE, in her
 *       own dry voice over her close-up, she says what the page means for her:
 *       "Next episode... my TRUE answer ends the curse." BUT he heard her NO
 *       ring false: his close-up, hushed and hopeful, "Go on. SAY it."
 *
 * Round 1 had "Next episode... I tell him the TRUTH." / "Somebody STOP me."
 * Three cold readers, all three: it promised what the DONG had already told
 * them (her no is a lie), so it let the air out of "I—", two would swipe
 * there, and the question every one of them wanted asked was the other one:
 * does her truth break the curse he begged to keep? A two-shot also stood
 * Jasper up again after the kneel; close-ups do not show it.
 *
 * It promises without answering: what her truth is stays the question episode
 * three ends on (src/anime/STORY.md, "Not decided yet"). "My TRUE answer ends
 * the curse" is the page read aloud in episode three, in her words; round 2's
 * "one TRUE word" was cut by the editor: it told the plain yes-or-no condition
 * nobody knows yet, and after her false NO it could only mean yes. Neither line is a lie told to the other, so nothing rings: hers
 * is a thought, his a plea. "Next episode", not "next time": the editor found
 * "next time" reads as her thought in the scene, putting the truth off. Her
 * hands start down, as episode three leaves them. No end card (the dark card
 * is against the series notes), so it ends on his face and loops to the page
 * in his hand at the top of episode three. The banner stays up from the first
 * frame, so the join does not blink.
 *
 * Round 3 ended on his "Don't you DARE.": all three cold readers took it as
 * an answer to a thought he cannot hear, and two asked why he would dread her
 * true answer when her NO has just rung false, which wins him the girl. They
 * were right. "Go on. SAY it." answers her "I—", heard aloud, and wants what
 * the DONG promised him; what it costs her is her pride.
 */
export const BELL_EP03_NEXT_SPOKEN = `TITLE: The Bell Heard It
EPISODE: 3
HANDLE: @thebellheardit
HOOKLINE: POV: his FAKE confession CURSED us. Now we can't LIE
STYLE: print

CAST tamsin = Tamsin, schoolgirl
CAST jasper = Jasper, schoolboy

## NEXT
> courtyard | CU tamsin(blush>focus@0.9, idle>clutch@0.4, left, tremble@0.9) | zoom-in
SND: heartbeat
TAMSIN (thought) [dry; dreading]: Next episode... my TRUE answer ends the curse.

> courtyard | CU jasper(shock>love@0.3, pray, hop@0.3) | punch-in
JASPER [hushed; hopeful]: Go on. SAY it.
`;

/** The tag that is used: episode two's black end card, after "I—". */
export const BELL_EP03_NEXT = `TITLE: The Bell Heard It
EPISODE: 3
HANDLE: @thebellheardit
HOOKLINE: POV: his FAKE confession CURSED us. Now we can't LIE
NEXT: Next time: Her TRUE answer. YES or NO? COMMENT your guess!
STYLE: print

CAST tamsin = Tamsin, schoolgirl

## NEXT
> black | end | 3.4
SND: sting
`;
