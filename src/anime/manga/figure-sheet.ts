/**
 * The figure model sheet, as printed pages: every pose, hold and view the
 * page format has for a body (PAGES.md, "Bodies"), drawn for Goro (janitor,
 * a man in everyday clothes) and Mina (officelady, a blouse and a pencil
 * skirt) in the manga finish, on plain paper so nothing hides a joint.
 *
 *   node scripts/manga-pages.cjs figure-sheet
 *
 * Pages 1-3 Goro, 4-6 Mina: postures (kerb, floor, deep bow, kneeling), the
 * run and the walk, the wheel, the hand to a swollen cheek, eating, a cup in
 * both hands, looking back, shading the eyes, head bowed, pointing, counting,
 * a folded paper held up, hands in pockets, a shopping bag. Pages 7-8: front,
 * three-quarter, profile, back, look-back, seiza, a low and a high lens.
 * Pages 9-10: one face held in another's hands, both ways round, and the
 * hands close up.
 */
export const FIGURE_SHEET = `TITLE: Figure model sheet
EPISODE: Model sheet

CAST goro = Goro, janitor
CAST mina = Mina Oda, officelady

=== PAGE
--- 34%
> white | WS goro(tired, rest, kerb, right) | | 50%
NARR: kerb: rest
> white | WS goro(sad, hug, floor, right) | | 50%
NARR: floor: hug
--- 33%
> white | WS goro(neutral, deep-bow, cap, right) | | 50%
NARR: deep-bow, cap
> white | WS goro(sad, idle, kneeling, right) | | 50%
NARR: kneeling
--- 33%
> white | WS goro(panic, idle, right, run) | | 50%
NARR: run
> white | WS goro(neutral, idle, right, walk) | | 50%
NARR: walk

=== PAGE
--- 34%
> white | WS goro(focus, wheel, right) | | 50%
NARR: wheel
> white | MS goro(ache, cheek, right) | | 50%
NARR: ache, cheek
--- 33%
> white | MS goro(happy, eat, onigiri, right) | | 50%
NARR: eat, onigiri
> white | MS goro(smile, cup, tea, right) | | 50%
NARR: cup, tea
--- 33%
> white | MS goro(neutral, idle, look-back, right) | | 50%
NARR: look-back
> white | MS goro(squint, shade, right) | | 50%
NARR: squint, shade

=== PAGE
--- 34%
> white | MS goro(bowed, idle, right) | | 50%
NARR: bowed
> white | MS goro(angry, point, right) | | 50%
NARR: point
--- 33%
> white | MS goro(focus, count, right) | | 50%
NARR: count
> white | MS goro(neutral, hold, folded, right) | | 50%
NARR: hold, folded
--- 33%
> white | WS goro(tired, pockets, right) | | 50%
NARR: pockets
> white | WS goro(neutral, idle, bag, right, walk) | | 50%
NARR: bag, walk

=== PAGE
--- 34%
> white | WS mina(tired, rest, kerb, left) | | 50%
NARR: kerb: rest
> white | WS mina(sad, hug, floor, left) | | 50%
NARR: floor: hug
--- 33%
> white | WS mina(neutral, deep-bow, cap, left) | | 50%
NARR: deep-bow, cap
> white | WS mina(sad, idle, kneeling, left) | | 50%
NARR: kneeling
--- 33%
> white | WS mina(panic, idle, left, run) | | 50%
NARR: run
> white | WS mina(neutral, idle, left, walk) | | 50%
NARR: walk

=== PAGE
--- 34%
> white | WS mina(focus, wheel, left) | | 50%
NARR: wheel
> white | MS mina(ache, cheek, left) | | 50%
NARR: ache, cheek
--- 33%
> white | MS mina(happy, eat, onigiri, left) | | 50%
NARR: eat, onigiri
> white | MS mina(smile, cup, tea, left) | | 50%
NARR: cup, tea
--- 33%
> white | MS mina(neutral, idle, look-back, left) | | 50%
NARR: look-back
> white | MS mina(squint, shade, left) | | 50%
NARR: squint, shade

=== PAGE
--- 34%
> white | MS mina(bowed, idle, left) | | 50%
NARR: bowed
> white | MS mina(angry, point, left) | | 50%
NARR: point
--- 33%
> white | MS mina(focus, count, left) | | 50%
NARR: count
> white | MS mina(neutral, hold, folded, left) | | 50%
NARR: hold, folded
--- 33%
> white | WS mina(tired, pockets, left) | | 50%
NARR: pockets
> white | WS mina(neutral, idle, bag, left, walk) | | 50%
NARR: bag, walk

=== PAGE
--- 34%
> white | WS goro(neutral, idle, front) | | 34%
NARR: front
> white | WS goro(neutral, idle, right, three-quarter) | | 33%
NARR: three-quarter
> white | WS goro(neutral, idle, right, profile) | | 33%
NARR: profile
--- 33%
> white | WS goro(neutral, idle, right, away) | | 34%
NARR: back (away)
> white | WS goro(neutral, idle, left, look-back) | | 33%
NARR: look-back
> white | WS goro(neutral, idle, left, seiza) | | 33%
NARR: seiza
--- 33%
> white | WS goro(neutral, idle, right, low) | | 50%
NARR: low
> white | WS goro(neutral, idle, right, high) | | 50%
NARR: high

=== PAGE
--- 34%
> white | WS mina(neutral, idle, front) | | 34%
NARR: front
> white | WS mina(neutral, idle, right, three-quarter) | | 33%
NARR: three-quarter
> white | WS mina(neutral, idle, right, profile) | | 33%
NARR: profile
--- 33%
> white | WS mina(neutral, idle, right, away) | | 34%
NARR: back (away)
> white | WS mina(neutral, idle, left, look-back) | | 33%
NARR: look-back
> white | WS mina(neutral, idle, left, seiza) | | 33%
NARR: seiza
--- 33%
> white | WS mina(neutral, idle, right, low) | | 50%
NARR: low
> white | WS mina(neutral, idle, right, high) | | 50%
NARR: high

=== PAGE
--- 50%
> white | MS goro(sad, cradle, right) + mina(cry, idle, left) | | 100%
NARR: cradle: his hands hold her face
--- 50%
> white | CU goro(sad, cradle, right) + mina(cry, idle, left) | | 50%
NARR: cradle, close
> white | CU mina(focus, count, left) | | 50%
NARR: hands, close: count

=== PAGE
--- 50%
> white | CU goro(neutral, hold, folded, right) | | 50%
NARR: hands, close: folded
> white | CU mina(smile, cup, tea, left) | | 50%
NARR: hands, close: cup
--- 50%
> white | MS mina(sad, cradle, right) + goro(shock, idle, left) | | 50%
NARR: cradle, the other way
> white | WS mina(neutral, idle, left, away, walk) + goro(neutral, idle, right, away) | | 50%
NARR: backs: walk, stand
`;
