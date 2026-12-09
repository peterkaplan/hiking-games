/**
 * Truck-kun's Shift, chapters 1 to 3: the first arc, read as a vertical-scroll
 * manga, one panel per shot, each frozen on its last line.
 *
 * Logline: Goro, the night driver whose truck sends people to other worlds,
 * has to make his weekly number for the goddess who runs the rebirths or be
 * sent himself, but his target, an overworked office lady with a dentist
 * appointment, will not step into the road; and the only thing she wants from
 * the gods is his job.
 *
 * What is true in this series, whatever anyone believes:
 * - The job. Goro drives the truck at night. A rebirth order (the `paper`)
 *   names each target. When the headlights reach them there is a flash and a
 *   DING, and they pop up whole and unhurt in the goddess's waiting room
 *   (`void`), where they are offered a new life. Nobody is hurt or dies on the
 *   page.
 * - The number. One send a week, due Friday. It shows as the series' status
 *   windows (`SYSTEM: QUOTA: 0/1 — DUE FRIDAY`), and a failed send is a red
 *   ERROR window. A driver who misses it is sent himself.
 * - Heroes get infinite mana and no benefits. Drivers get a pension and full
 *   dental.
 * - Goro, 42 (`janitor`): twenty years at the wheel and never missed; tired,
 *   polite, wants his pension, does not want to be a hero. His phone has his
 *   manager saved as "Goddess".
 * - Celestine (`saintess`): the goddess of rebirth, Goro's manager. Radiant in
 *   person, curt by text. She knows who arrives in her waiting room, and who
 *   does not.
 * - Mina Oda, 29 (`officelady`): nine years of overtime, zero sick days, no
 *   dental plan; she waited four months for a dentist slot. His target in
 *   chapters 1 and 2. In chapter 3 she is the new driver, and Goro is her
 *   first order.
 *
 * Who knows what, and how. Mina knows what Goro wants from the order he holds
 * out (ch1), and learns that drivers get dental from his own wail (ch2). She
 * asks for the driver job in the waiting room, where the gods are. Celestine
 * decides to make room. Goro learns his fate from an order with his own name on
 * it (ch3).
 *
 * Screen direction, in every set: Goro on the left facing right, Mina on the
 * right facing left. In the waiting room Celestine stands where Goro would; in
 * the depot she stands between them. Whoever drives is seen through the
 * windscreen: a CU on `black`, `front`, engine `rumble`. The `truck` set is
 * always the target's side of it. A hit is an SFX-only panel of 0.7 s with
 * `flash@0.2`, so the frozen frame has the headlights huge and the glare on.
 *
 * Wanted set (drawn with `black` meanwhile): `cab`, the truck's cab at night
 * from the passenger seat, the wheel across the bottom of the frame, dash glow
 * from below, rain on the windscreen and the street ahead in the headlights.
 *
 * Chapter 1, "Dentist" (13 panels)
 * HOOK        Mina stands in the road on hold, the headlights on her back.
 *             THEREFORE Goro leans on the horn and reads her order: "Nothing
 *             personal." BUT she steps aside without looking up ("Sorry.
 *             Someone's honking.").
 * PRESSURE    THEREFORE he reverses (BEEP BEEP BEEP) and comes again, BUT she
 *             ducks, still on hold.
 * TURN        THEREFORE he gets out and holds out the order: "Sign here, then
 *             step into the road." BUT "I have a dentist appointment."
 * ACTION      THEREFORE he pleads, "It's ANOTHER WORLD!", BUT she turns her
 *             back: "I waited four MONTHS for this slot."
 * PAYOFF      THEREFORE the send fails (ERROR window, QUOTA 0/1, due Friday),
 *             THEREFORE the goddess texts: "Miss Friday and YOU'RE next."
 * CLIFFHANGER THEREFORE Goro, dead-eyed: "Heroes don't get pensions." Will he
 *             make Friday?
 *
 * Chapter 2, "Terms" (14 panels)
 * HOOK        Friday night: Goro on his knees in the road, holding out the
 *             order: "PLEASE. One step into the road!" BUT Mina has terms:
 *             infinite mana, no dragons, full DENTAL.
 * PRESSURE    THEREFORE he texts the goddess, BUT heroes don't get dental,
 *             THEREFORE Mina walks: "Then no deal." (QUOTA 0/1, due tonight).
 * TURN        BUT Goro wails he will lose his pension and his dental,
 *             THEREFORE she turns back, starry-eyed: "Your job has DENTAL?"
 * ACTION      THEREFORE she steps into the road, "Deal. Send me.", THEREFORE he
 *             floors it in tears of joy, THEREFORE DING.
 * PAYOFF      THEREFORE she pops up in the waiting room, where Celestine
 *             welcomes the Chosen One, BUT Mina passes: she is there about the
 *             DRIVER job, and bows: nine years of overtime, zero sick days.
 *             BUT on the road Goro cheers his number made (QUOTA 1/1).
 * CLIFFHANGER BUT Celestine smiles: "Funny. One's about to open." What happens
 *             to Goro?
 *
 * Chapter 3, "Promoted" (15 panels)
 * HOOK        At the depot at 3am Goro reads a rebirth order with his own name
 *             on it, BUT Celestine beams: he is PROMOTED.
 * PRESSURE    THEREFORE he protests, "But I made my NUMBER!", BUT she turns to
 *             the door: "Meet your replacement."
 * TURN        THEREFORE Mina walks in jingling the keys, THEREFORE Goro: "You
 *             were my TARGET!", BUT she has her reason: "Full dental."
 * ACTION      THEREFORE she gives him a ten-second head start, THEREFORE he
 *             runs into the road, BUT the headlights come up behind him: Mina at
 *             the wheel, "Nothing personal." THEREFORE he dodges as she did,
 *             BUT she reverses (BEEP BEEP BEEP).
 * PAYOFF      THEREFORE he tries her own excuse: "I have a dentist
 *             appointment!"
 * CLIFFHANGER BUT "So did I." HONK, the flash, and the DING cut off: DIN—. Is
 *             he sent, and where?
 *
 * What changes for good: ch1, Goro is on notice and Mina knows what he does;
 * ch2, Goro made his number, Mina reached the gods and asked for his job; ch3,
 * she has it, and he is the target.
 */
export const TRUCK_CH1 = `TITLE: Truck-kun's Shift
EPISODE: 1
STYLE: print

CAST goro = Goro, janitor
CAST mina = Mina Oda, officelady

## HOOK
> truck | WS mina(tired>neutral, text>call, phone, front, @c) | zoom-in
TAG: Mina Oda, 29. Tonight's target.
MINA [flat; bored]: Yes. I'll hold.

> black | CU goro(tired>focus@0.1, idle>reach@0.1, front) | rumble, speedlines, snap-zoom
TAG: Goro, 42. Night driver.
SFX: HONK HONK!!

> black | MS goro(focus>grit, show, paper, front) | rumble, zoom-in
SYSTEM: REBIRTH ORDER / Mina Oda / Reborn as: HERO / Sign here: ____
GORO (thought) [flat; weary]: Sorry, lady. Nothing personal.

> truck | WS mina(tired>neutral, call, phone, left, @r) | speedlines, shake
SFX: WHOOSH!
MINA [flat; into the phone]: Sorry. Someone's honking.

## PRESSURE
> black | CU goro(shock>grit, reach, front) | rumble, shake
SFX: BEEP BEEP BEEP
GORO (thought) [grim; tired]: ...Again.

> truck | WS mina(tired>neutral, call, phone, front, @l, cower) | speedlines, shake
SFX: WHOOSH!
MINA [flat; into the phone]: No, I'm still holding.

## TURN
> truck | MS goro(tired, proffer, paper, enter-l) + mina(neutral>cold, call, phone)
GORO [polite; weary]: Ma'am. Sign here, then step into the road.

> truck | CU mina(cold, call, phone, left, nod)
MINA [flat; final]: I have a dentist appointment.

## ACTION
> truck | CU goro(shock>panic, proffer>show, paper, right, lunge) | snap-zoom
GORO [pleading; cracking]: It's ANOTHER WORLD!

> truck | MS goro(panic>cry, show>reach, paper) + mina(cold, call, phone, turn)
MINA [flat; unimpressed]: I waited four MONTHS for this slot.

## PAYOFF
> truck | WS goro(cry>tired, reach>idle, drops-paper, right) | zoom-out
SYSTEM: ERROR: SEND FAILED / QUOTA: 0/1 — DUE FRIDAY

> truck | CU goro(tired>shock, text, phone, right)
SND: buzz
SYSTEM: From: Goddess / Where is she?? / Miss Friday and YOU'RE next.

## CLIFFHANGER
> truck | ECU goro(shock>dead) | zoom-in, dark
GORO (thought) [hollow; deadpan]: Heroes don't get pensions.
`;

export const TRUCK_CH2 = `TITLE: Truck-kun's Shift
EPISODE: 2
STYLE: print

CAST goro = Goro, janitor
CAST mina = Mina Oda, officelady
CAST celestine = Celestine, saintess

## HOOK
> truck | WS goro(cry, kneel, paper, tremble, @l, right) + mina(tired>cold, hips, @r, left) | handheld
TAG: Goro, 42. Night driver.
GORO [begging; desperate]: PLEASE. One step into the road!

> truck | CU mina(cold>smirk, hips>point, left)
TAG: Mina Oda, 29. His target.
MINA [crisp; businesslike]: Fine. Infinite mana. No dragons. Full DENTAL.

## PRESSURE
> truck | CU goro(cry>shock, text, phone, right)
SND: buzz
SYSTEM: From: Goddess / Heroes don't GET dental. / Clock's ticking, Goro.

> truck | MS goro(shock>panic, text, phone) + mina(smirk>cold, point>idle, turn)
SYSTEM: QUOTA: 0/1 — DUE TONIGHT
MINA [flat; final]: Then no deal.

## TURN
> truck | CU goro(panic>cry, text>reach, phone, right, lunge) | snap-zoom
GORO [wailing; desperate]: WAIT! I'll lose my pension! My DENTAL!

> truck | CU mina(cold>love, idle, right, turn) | sparkle, punch-in
MINA [hushed; awed]: ...Your job has DENTAL?

## ACTION
> truck | WS mina(love>smirk, idle>raise, front, @c) | zoom-in
MINA [brisk; decided]: Deal. Send me.

> black | CU goro(cry>happy, reach, front) | rumble, speedlines, zoom-in
SFX: VRRROOOM!
GORO (thought) [tearful; grateful]: Thank you, lady.

> truck | WS mina(smirk, raise, front, @c) | flash@0.2, speedlines, shake | 0.7
SFX: DING!

## PAYOFF
> void | WS celestine(happy, idle>raise, @l, right) + mina(shock, idle, hop, @r, left) | sparkle
TAG: Celestine. Goddess. Goro's boss.
CELESTINE [radiant; sing-song]: Welcome, Chosen One! Your new life awaits!

> void | CU mina(shock>cold, idle>hips, left)
MINA [flat; firm]: Pass. I'm here about the DRIVER job.

> void | MS celestine(shock>love, idle>pray) + mina(cold, idle>bow)
MINA [formal; crisp]: Nine years of overtime. Zero sick days.

> black | MS goro(cry>happy, idle>raise, front) | rumble, sparkle
SYSTEM: QUOTA: 1/1 — MET
GORO (thought) [giddy; tearful]: Pension. SAVED.

## CLIFFHANGER
> void | CU celestine(love>evil, idle>ohoho, right) | zoom-in, dark
CELESTINE [sweet; sinister]: Funny. One's about to open.
`;

export const TRUCK_CH3 = `TITLE: Truck-kun's Shift
EPISODE: 3
STYLE: print

CAST goro = Goro, janitor
CAST mina = Mina Oda, officelady
CAST celestine = Celestine, saintess

## HOOK
> office | CU goro(tired>shock, text, paper, right) | snap-zoom
TAG: Goro, 42. Night driver.
SYSTEM: REBIRTH ORDER / Goro, 42 / Reborn as: HERO / Sign here: ____

> office | MS goro(shock, text, paper) + celestine(happy, idle>raise) | sparkle
TAG: Celestine. Goddess. His boss.
CELESTINE [beaming; sing-song]: Congratulations, Goro! You're PROMOTED!

## PRESSURE
> office | CU goro(shock>angry, text>raise, paper, right, stagger) | shake
GORO [outraged; cracking]: But I made my NUMBER!

> office | CU celestine(smile>smirk, idle>point, left, turn) | zoom-in
CELESTINE [sweet; brisk]: Meet your replacement.

## TURN
> office | MS mina(cold>smirk, idle>show, enter-r, left)
TAG: Mina Oda, 29. Driver, day one.
SFX: JINGLE
MINA [flat; pleasant]: Evening.

> office | CU goro(angry>shock, idle>point, paper, right, recoil) | snap-zoom
GORO [sputtering; outraged]: YOU?! You were my TARGET!

> office | CU mina(smirk, show, left, nod)
MINA [deadpan; smug]: Full dental.

## ACTION
> office | WS goro(panic, idle, drops-paper, flee, run, @l) + celestine(happy, ohoho, @c) + mina(smirk, show, @r, left)
SFX: TMP TMP TMP
MINA [flat; cheerful]: Ten-second head start.

> truck | WS goro(panic, idle, approach, run, pant, front) | handheld
SFX: VRRRMMM
GORO (thought) [panting; numb]: Twenty years. Never seen it from THIS side.

> black | CU mina(cold>smirk, reach, front) | rumble, speedlines, zoom-in
SFX: HONK HONK!!
MINA (thought) [calm; flat]: Sorry, Goro. Nothing personal.

> truck | WS goro(panic>smirk, idle>hips, front, @r, hop) | speedlines, shake
SFX: WHOOSH!
GORO [smug; breathless]: HA! Missed me!

> black | CU mina(smirk>cold, reach, front) | rumble, shake
SFX: BEEP BEEP BEEP
MINA (thought) [amused; flat]: Cute.

## PAYOFF
> truck | CU goro(smirk>panic, hips>pray, right, tremble) | snap-zoom
GORO [pleading; frantic]: WAIT! I have a dentist appointment!

## CLIFFHANGER
> black | CU mina(cold>smile, reach, front) | rumble, speedlines, punch-in
SFX: HONK!!
MINA [sweet; deadpan]: So did I.

> truck | WS goro(panic, shield, away, silhouette, @c) | flash@0.2, speedlines, shake | 0.7
SFX: DIN—
`;
