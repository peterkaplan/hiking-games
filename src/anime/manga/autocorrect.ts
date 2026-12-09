/**
 * Autocorrect Magic, chapters 1 to 3: the first arc. A vertical-scroll manga:
 * every shot is one panel, frozen at the moment of its last line.
 *
 * Logline: Summoned into a magic kingdom with nothing but her work phone,
 * office temp June only wants to survive, but every spell she types
 * autocorrects into nonsense, and the nonsense works: it makes her a saint,
 * then the fiancée of the duke who wants her dead, until the battery runs out
 * on the one spell she needed.
 *
 * What is true in this series, whatever anyone believes:
 * - June (look `officelady`): an office temp from our world, summoned into the
 *   kingdom's cathedral still in her work blouse and lanyard, holding her
 *   company phone. Nothing else came with her.
 * - The magic, exactly: a word sent from that phone happens to whoever or
 *   whatever the phone is aimed at. What happens is the word as it was SENT,
 *   after autocorrect, never the word that was typed, and there is no taking it
 *   back. Anyone holding the phone can cast (the Duke does, in chapter 3). A
 *   spell lasts until its word is done, a minute at most. Each spell is drawn
 *   the same way, the house look of the series: a phone thread headed "June"
 *   (her own phone) whose bubble reads "Typed → SENT", the sent word in
 *   capitals so it prints red. Older spells stay in the thread above the new one.
 * - Autocorrect cannot be turned off: it is a work phone and IT locked the
 *   setting ("Managed by your organization", chapter 2).
 * - There is no charger in this world. The phone dies at 1% on the last spell
 *   of chapter 3. Whether that spell went out before the screen died is the
 *   question chapter 4 answers.
 * - Nobody here has seen a phone. They call it her "stone".
 * - Duke Morrow (look `duke`): he did not want a hero, called June a fake and
 *   ordered her cut down. Once the crowd took her for a saint he could not kill
 *   her in public, so he wants her stone. He knows the stone is her power
 *   because he watched her tap it before both miracles in chapter 1. He learns
 *   that it changes words in chapter 3, reading "Execute → Exercise" off it.
 *   The court calls him the Ice Duke: he never smiles.
 * - Sir Bram (look `knight`): the cathedral knight ordered to kill June. Her
 *   "Sheep" made him bleat for the rest of the trial, and he knelt to her when
 *   the light fell on her. He has been her knight since. He saw the Duke lead
 *   her away from the ball (end of chapter 2), followed, and heard her through
 *   the doors (chapter 3).
 * - The crowd: the congregation in chapter 1, the court in chapter 2. They see
 *   miracles; they never see the screen.
 *
 * Staging. June stands at the right looking left, the Duke at the left looking
 * right, in every set; Bram comes in from the left. A spell takes two panels,
 * three at most: June types; the screen, seen over the shoulder of whoever the
 * phone is aimed at; what the sent word does. A panel with the phone thread
 * carries no balloon, because the handset covers it.
 *
 * CHAPTER 1, cathedral. The trial.
 * HOOK        Duke Morrow mocks the summoned "hero" whose fireball came out a
 *             furball and orders Sir Bram to cut her down.
 * PRESSURE    THEREFORE June, backing away, types something safe at the knight,
 *             Sleep, BUT it sends as Sheep.
 * TURN        THEREFORE Bram stops mid-stride and bleats "...Baa." The rule is
 *             set by the fourth panel, and nobody has said it.
 * ACTION      BUT the Duke cries witchcraft and comes at her himself,
 *             THEREFORE she types Lightning at him, BUT it sends as Lighting.
 * PAYOFF      THEREFORE a stage spotlight falls on her through the glass,
 *             THEREFORE the congregation takes it for holy light and hails a
 *             saint, Bram kneels at her feet (still bleating) and the Duke has
 *             to bow.
 * CLIFFHANGER BUT the Duke saw what she tapped both times: he rises, hand out,
 *             and asks to hold her pretty stone. Will she let him near it?
 *
 * CHAPTER 2, ballroom. The Saint's ball.
 * HOOK        The Duke sweeps June into a dance in front of the court, and his
 *             hand goes for her stone.
 * PRESSURE    THEREFORE she types Smite at him, BUT it sends as Smile.
 * TURN        THEREFORE the Ice Duke beams at her against his will,
 *             THEREFORE the court swoons ("It's LOVE!"), THEREFORE she tries
 *             to turn autocorrect off, BUT her organization manages it.
 * ACTION      BUT the Duke turns the rumour on her: he kneels with a ring
 *             before the whole court. THEREFORE she types Begone at him, BUT it
 *             sends as Begonia.
 * PAYOFF      THEREFORE flowers rain on the proposal, THEREFORE the court
 *             cheers a yes, THEREFORE the ring goes into her hand: she is
 *             engaged to the man who wants her dead.
 * CLIFFHANGER BUT he leads her off "somewhere PRIVATE", and only Bram sees
 *             them go. What does he mean to do with her alone?
 *
 * CHAPTER 3, the great doors of the ballroom. The arc ends.
 * HOOK        The Duke holds the doors shut on June: alone at last.
 * PRESSURE    THEREFORE he demands the stone, THEREFORE she types Paralyze at
 *             him, BUT it sends as Apologize.
 * TURN        THEREFORE he bows and apologizes, BUT "...for THIS.": he snatches
 *             the phone. THEREFORE he types Execute at her, one letter at a
 *             time, BUT it sends as Exercise, THEREFORE she does jumping jacks
 *             and he reads the screen: the stone changes words.
 * ACTION      THEREFORE the HUP! HUP! carries through the doors, THEREFORE Bram
 *             bursts in and knocks the phone out of the Duke's hand, THEREFORE
 *             June grabs it back, BUT it is at 1%.
 * CLIFFHANGER BUT the Duke beats Bram down to one knee and lunges at her,
 *             THEREFORE she aims the phone and sends her last spell, Fireball,
 *             BUT the screen goes black. Did it send? And what did autocorrect
 *             make of it?
 *
 * What changes for good: chapter 1, the crowd believes she is a saint and Bram
 * is hers; chapter 2, she is engaged to the Duke in front of the court;
 * chapter 3, the Duke knows the stone's secret, and the stone is dead.
 */
export const AUTOCORRECT_CH1 = `TITLE: Autocorrect Magic
EPISODE: 1
STYLE: print

CAST june = June, officelady
CAST morrow = Duke Morrow, duke
CAST bram = Sir Bram, knight

## HOOK
> cathedral | WS morrow(cold, point, @l, right) + bram(glare, guard>reach, advance, @c, right) + june(panic, text, phone, back, @r, left) + crowd(shock) | shake
TAG: Duke Morrow. Her accuser.
MORROW [cold; mocking]: She summoned a FURBALL. Cut the fake DOWN.

## PRESSURE
> cathedral | CU june(panic>focus, text, phone, left, cower)
TAG: June. Office temp.
JUNE (thought) [frantic; whispered]: Something SOFT this time. Something SAFE.

> cathedral | MS bram(glare, reach, advance, right) | | 2.8
SYSTEM: From: June / Fireball → Furball / Sleep → SHEEP

## TURN
> cathedral | MS bram(glare>dead@0.2, reach, recoil@0.2, right) + june(panic>shock@0.3, text, phone, cower@0.3, left)
TAG: Sir Bram. Her executioner.
BRAM [blank; bleating]: ...Baa.

> cathedral | CU june(shock>dead@0.4, text, phone, left)
JUNE (thought) [flat]: That is NOT what I typed.

## ACTION
> cathedral | WS morrow(angry, point>reach@0.5, advance, @l, right) + bram(dead, reach, @c, right) + june(dead>panic@0.4, text, phone, back, @r, left) + crowd(shock)
MORROW [roaring]: WITCHCRAFT! Then I'll do it MYSELF.

> cathedral | CU june(panic>angry@0.3, text, phone, left, loom@0.3) | snap-zoom
JUNE [shouting; furious]: You want MAGIC? FINE!

> cathedral | MS morrow(angry, reach, advance, right) | | 2.8
SYSTEM: From: June / Sleep → Sheep / Lightning → LIGHTING

## PAYOFF
> spotlight | MS june(shock, text, phone, front) | godrays, sparkle
SFX: SHIIIN

> cathedral | WS crowd(shock>love@0.3) + morrow(angry>shock@0.2, reach, recoil@0.2, @l, right) + june(shock, text, phone, @r, front) | godrays, sparkle
CROWD [awed]: A holy LIGHT! She's a SAINT!

> cathedral | WS bram(dead>love@0.3, kneel, @c, right) + june(shock>blush@0.4, text, phone, @r, left) | godrays
BRAM [devoted; bleating]: Baa.

> cathedral | MS morrow(grit, bow, right) | godrays
MORROW [through his teeth]: Welcome... SAINT.

> cathedral | CU june(blush>smile@0.3, clutch, phone, left) | sparkle
JUNE (thought) [dazed; smug]: A saint. By TYPO.

## CLIFFHANGER
> cathedral | MS morrow(smile>evil@0.4, bow>grab@0.5, loom@0.5, right) + june(smile>shock@0.6, clutch, phone, cower@0.7, left)
MORROW [low, silky]: Such a pretty STONE, Saint. May I HOLD it?
`;

export const AUTOCORRECT_CH2 = `TITLE: Autocorrect Magic
EPISODE: 2
STYLE: print

CAST june = June, officelady
CAST morrow = Duke Morrow, duke
CAST bram = Sir Bram, knight

## HOOK
> ballroom | MS morrow(smirk, grab, lunge@0.3, right) + june(shock, text, phone, stagger@0.4, left) + crowd(shock)
TAG: Duke Morrow. Still wants her dead.
MORROW [low, silky]: One dance, Saint. Then your STONE is mine.

## PRESSURE
> ballroom | MS morrow(smirk, cling, right) + june(panic, show, phone, left, recoil)
TAG: June. Saint, by accident.
JUNE (thought) [deadpan]: Slow dance with my would-be MURDERER. Cute.

> ballroom | CU morrow(smirk, grab, right) | | 2.8
SYSTEM: From: June / Smite → SMILE

## TURN
> ballroom | CU morrow(smirk>happy@0.2, grab, recoil@0.2, right) | sparkle, snap-zoom
MORROW [strained; through a grin]: Why is my FACE doing this?
SFX: GRIIIN

> ballroom | WS crowd(shock>love@0.3) + morrow(happy, idle, @l, right) + june(dead, text, phone, @r, left) | hearts
CROWD [swooning]: The Ice Duke SMILED! It's LOVE!

> ballroom | MS june(dead, text, phone, left) | | 2.8
SYSTEM: Auto-Correction: ON / Managed by your organization

## ACTION
> ballroom | WS morrow(happy>smirk@0.2, kneel, ring, @l, right) + june(dead>shock@0.3, text, phone, hop@0.3, @r, left) + crowd(love)
MORROW [loud; gallant]: Saint June. Will you MARRY me?

> ballroom | CU june(shock>panic@0.3, text, phone, left, back)
JUNE (thought) [panicked]: Nope. Get him AWAY from me.

> ballroom | CU morrow(smirk, idle, right) | | 2.8
SYSTEM: From: June / Smite → Smile / Begone → BEGONIA

## PAYOFF
> ballroom | WS crowd(shock>happy@0.3) + morrow(smirk, kneel, ring, @l, right) + june(shock, text, phone, @r, left) | petals, hearts
CROWD [cheering]: Flowers from HEAVEN! She said YES!

> ballroom | MS morrow(smirk>evil@0.5, proffer, loses-ring@1.0, right) + june(shock>dead@1.3, reach@0>clutch@1.4, takes-ring@1.0, left)
MORROW [low; falsely tender]: Till death do us part, my love.

> ballroom | CU june(dead, show, ring, left)
JUNE (thought) [flat]: Engaged. By TYPO.

## CLIFFHANGER
> ballroom | WS bram(shock>glare@0.4, guard, @l, right) + morrow(evil, idle, advance, @c, right) + june(dead, clutch, ring, advance, @r, right)
TAG: Sir Bram. Her knight now.
MORROW [low, silky]: Come, my bride. Somewhere PRIVATE.
`;

export const AUTOCORRECT_CH3 = `TITLE: Autocorrect Magic
EPISODE: 3
STYLE: print

CAST june = June, officelady
CAST morrow = Duke Morrow, duke
CAST bram = Sir Bram, knight

## HOOK
> doors | WS morrow(evil, bar, away, @c) + june(panic, clutch, phone, back, @r, left) | shut
MORROW [low, silky]: Alone at LAST, my bride.
SFX: SLAM

> doors | CU june(panic>dead@0.5, clutch, phone, left, back) | closed
TAG: June. Engaged. Unwillingly.
JUNE (thought) [deadpan]: Engaged six hours. Already being MURDERED.

## PRESSURE
> doors | MS morrow(evil, idle>grab@0.4, advance, right) | closed
TAG: Duke Morrow. Her fiancé.
MORROW [silky; menacing]: Your STONE, darling. Hand it OVER.

> doors | MS morrow(evil, grab, advance, right) | closed | 2.8
SYSTEM: From: June / Paralyze → APOLOGIZE

## TURN
> doors | MS morrow(evil>shock@0.1, grab>bow@0.2, right) | closed
MORROW [strangled; formal]: I... deeply... APOLOGIZE.

> doors | MS morrow(shock>evil@0.2, bow@0>grab@0.3>show@0.9, takes-phone@0.6, lunge@0.3, right) + june(smile>shock@0.6, show>grab@0.8, loses-phone@0.6, recoil@0.7, left) | closed, shake@0.6 | 2.0
MORROW [vicious]: ...for THIS.

> doors | CU morrow(evil, text, phone, right) | closed
MORROW [savoring each letter]: E... X... E... C... U... T... E.

> doors | MS june(shock, idle, back, left) | closed | 3.4
SYSTEM: From: June / Paralyze → Apologize / Execute → EXERCISE

> doors | WS morrow(evil>shock@0.3, text, phone, @l, right) + june(dead, raise, pant, @r, left) | closed
MORROW [baffled]: ...EXERCISE?
SFX: HUP! HUP! HUP!

## ACTION
> doors | WS bram(silhouette, push) | ajar
SFX: HUP! HUP!

> doors | MS bram(angry, strike, lunge@1.2, right) + morrow(evil>shock@1.4, text, drops-phone@1.5, stagger@1.4, left) | shake@1.4
TAG: Sir Bram. Her knight.
BRAM [shouting; furious]: Get AWAY from her, Morrow!

> doors | MS june(focus, grab@0>clutch@0.8, takes-phone@0.3, lunge@0.2, left)
JUNE (thought) [fierce]: MINE.

> doors | MS june(focus>dead@0.4, text, phone, left) | | 2.8
SYSTEM: Low Battery / 1% battery remaining

## CLIFFHANGER
> doors | WS bram(grit, kneel, pant, @l, right) + morrow(glare, grab, lunge@0.2, @c, right) + june(angry, proffer, phone, @r, left) | speedlines
JUNE [screaming; desperate]: FIREBALL!

> black | | | 1.6
SFX: bzzt.
JUNE (thought) [whispered; dread]: ...Did it SEND?
`;
