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
 *
 * Pages 11-16, the head turnaround for the one-shot's two leads, Hamada (driver, 11-13) and Kyoko (clerk,
 * 14-16): front, three-quarter and profile both ways, the back of the head, chin up and down and looking
 * back, in close-up and in a medium shot; then the expressions the book leans on (ache, squint, bowed, cry,
 * shock...) turned to three-quarter and profile. Pages 17-18, the one-shot's cast in their own clothes and
 * with `coat`, and what the flags change (`nocap` with the cap in hand, `vest`, a phone and an umbrella).
 * Pages 19-20, close two-shots in profile: one face held in the other's hands, both ways round; the climax,
 * face to face and each watching past the other's shoulder; and each lead's profile in extreme close-up.
 */
export const FIGURE_SHEET = `TITLE: Figure model sheet
EPISODE: Model sheet

CAST goro = Goro, janitor
CAST mina = Mina Oda, officelady
CAST ham = Hamada, driver
CAST kyo = Kyoko, clerk
CAST one = One Beer, oldman
CAST sal = Salaryman, salaryman
CAST god = Goddess, goddess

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

=== PAGE
--- 34%
> white | CU ham(tired, idle, front) | | 34%
NARR: front: tired
> white | CU ham(tired, idle, right, three-quarter) | | 33%
NARR: 3/4 right: tired
> white | CU ham(tired, idle, right, profile) | | 33%
NARR: profile right: tired
--- 33%
> white | CU ham(neutral, idle, left, three-quarter) | | 34%
NARR: 3/4 left: neutral
> white | CU ham(neutral, idle, left, profile) | | 33%
NARR: profile left: neutral
> white | CU ham(neutral, idle, right, away) | | 33%
NARR: back: neutral
--- 33%
> white | CU ham(focus, idle, right, chin-up) | | 34%
NARR: chin up: focus
> white | CU ham(sad, idle, left, chin-down) | | 33%
NARR: chin down: sad
> white | CU ham(neutral, idle, left, look-back) | | 33%
NARR: look-back: neutral

=== PAGE
--- 34%
> white | MS ham(tired, idle, front) | | 34%
NARR: front: tired
> white | MS ham(tired, idle, right, three-quarter) | | 33%
NARR: 3/4 right: tired
> white | MS ham(tired, idle, right, profile) | | 33%
NARR: profile right: tired
--- 33%
> white | MS ham(neutral, idle, left, three-quarter) | | 34%
NARR: 3/4 left: neutral
> white | MS ham(neutral, idle, left, profile) | | 33%
NARR: profile left: neutral
> white | MS ham(neutral, idle, right, away) | | 33%
NARR: back: neutral
--- 33%
> white | MS ham(focus, idle, right, chin-up) | | 34%
NARR: chin up: focus
> white | MS ham(sad, idle, left, chin-down) | | 33%
NARR: chin down: sad
> white | MS ham(neutral, idle, left, look-back) | | 33%
NARR: look-back: neutral

=== PAGE
--- 34%
> white | CU ham(ache, idle, right, three-quarter) | | 34%
NARR: ache, three-quarter
> white | CU ham(squint, idle, right, three-quarter) | | 33%
NARR: squint, three-quarter
> white | CU ham(bowed, idle, right, three-quarter) | | 33%
NARR: bowed, three-quarter
--- 33%
> white | CU ham(cry, idle, left, profile) | | 34%
NARR: cry, profile
> white | CU ham(shock, idle, left, profile) | | 33%
NARR: shock, profile
> white | CU ham(angry, idle, left, profile) | | 33%
NARR: angry, profile
--- 33%
> white | CU ham(tired, idle, right, profile) | | 34%
NARR: tired, profile
> white | CU ham(smile, idle, right, profile) | | 33%
NARR: smile, profile
> white | CU ham(sad, idle, right, profile) | | 33%
NARR: sad, profile

=== PAGE
--- 34%
> white | CU kyo(smile, idle, front) | | 34%
NARR: front: smile
> white | CU kyo(neutral, idle, right, three-quarter) | | 33%
NARR: 3/4 right: neutral
> white | CU kyo(neutral, idle, right, profile) | | 33%
NARR: profile right: neutral
--- 33%
> white | CU kyo(neutral, idle, left, three-quarter) | | 34%
NARR: 3/4 left: neutral
> white | CU kyo(neutral, idle, left, profile) | | 33%
NARR: profile left: neutral
> white | CU kyo(neutral, idle, right, away) | | 33%
NARR: back: neutral
--- 33%
> white | CU kyo(focus, idle, right, chin-up) | | 34%
NARR: chin up: focus
> white | CU kyo(sad, idle, left, chin-down) | | 33%
NARR: chin down: sad
> white | CU kyo(smile, idle, left, look-back) | | 33%
NARR: look-back: smile

=== PAGE
--- 34%
> white | MS kyo(smile, idle, front) | | 34%
NARR: front: smile
> white | MS kyo(neutral, idle, right, three-quarter) | | 33%
NARR: 3/4 right: neutral
> white | MS kyo(neutral, idle, right, profile) | | 33%
NARR: profile right: neutral
--- 33%
> white | MS kyo(neutral, idle, left, three-quarter) | | 34%
NARR: 3/4 left: neutral
> white | MS kyo(neutral, idle, left, profile) | | 33%
NARR: profile left: neutral
> white | MS kyo(neutral, idle, right, away) | | 33%
NARR: back: neutral
--- 33%
> white | MS kyo(focus, idle, right, chin-up) | | 34%
NARR: chin up: focus
> white | MS kyo(sad, idle, left, chin-down) | | 33%
NARR: chin down: sad
> white | MS kyo(smile, idle, left, look-back) | | 33%
NARR: look-back: smile

=== PAGE
--- 34%
> white | CU kyo(ache, idle, left, three-quarter) | | 34%
NARR: ache, three-quarter
> white | CU kyo(squint, idle, left, three-quarter) | | 33%
NARR: squint, three-quarter
> white | CU kyo(bowed, idle, left, three-quarter) | | 33%
NARR: bowed, three-quarter
--- 33%
> white | CU kyo(cry, idle, right, profile) | | 34%
NARR: cry, profile
> white | CU kyo(shock, idle, right, profile) | | 33%
NARR: shock, profile
> white | CU kyo(angry, idle, right, profile) | | 33%
NARR: angry, profile
--- 33%
> white | CU kyo(tired, idle, left, profile) | | 34%
NARR: tired, profile
> white | CU kyo(smile, idle, left, profile) | | 33%
NARR: smile, profile
> white | CU kyo(sad, idle, left, profile) | | 33%
NARR: sad, profile

=== PAGE
--- 50%
> white | WS ham(tired, idle, right) | | 20%
NARR: driver
> white | WS kyo(smile, idle, left) | | 20%
NARR: clerk
> white | WS one(neutral, idle, right) | | 20%
NARR: oldman
> white | WS sal(tired, idle, left, umbrella) | | 20%
NARR: salaryman
> white | WS god(smile, idle, front) | | 20%
NARR: goddess
--- 50%
> white | WS ham(tired, idle, right, coat) | | 20%
NARR: coat
> white | WS kyo(neutral, idle, left, coat) | | 20%
NARR: coat
> white | WS one(neutral, idle, right, coat) | | 20%
NARR: coat
> white | WS sal(neutral, idle, left, coat, phone, umbrella) | | 20%
NARR: coat, phone
> white | WS god(smile, idle, front, coat) | | 20%
NARR: (no coat on a robe)

=== PAGE
--- 50%
> white | MS ham(tired, idle, right, nocap, cap) | | 34%
NARR: nocap, cap in hand
> white | MS ham(neutral, idle, left, vest, nocap) | | 33%
NARR: vest (trainee)
> white | MS kyo(smile, idle, left, coat) | | 33%
NARR: clerk, coat
--- 50%
> white | MS one(smile, idle, right, profile) | | 34%
NARR: oldman, profile
> white | MS sal(tired, idle, left, three-quarter, phone) | | 33%
NARR: salaryman, phone
> white | MS god(smile, idle, right, three-quarter) | | 33%
NARR: goddess, 3/4

=== PAGE
--- 50%
> white | MS ham(sad, cradle, right, profile) + kyo(cry, idle, left, profile) | | 50%
NARR: cradle, profile
> white | CU kyo(sad, cradle, right, profile) + ham(cry, idle, left, profile, nocap) | | 50%
NARR: cradle, close, the other way
--- 50%
> white | CU ham(focus, idle, right, profile, nocap) + kyo(focus, idle, left, profile) | | 100%
NARR: face to face

=== PAGE
--- 50%
> white | CU ham(focus, idle, fg) + kyo(focus, idle, left, front) | | 50%
NARR: past his shoulder
> white | CU kyo(focus, idle, fg) + ham(focus, idle, right, front) | | 50%
NARR: past hers
--- 50%
> white | ECU ham(tired, idle, right, profile) | | 50%
NARR: ECU, profile
> white | ECU kyo(cry, idle, left, profile) | | 50%
NARR: ECU, profile
`;
