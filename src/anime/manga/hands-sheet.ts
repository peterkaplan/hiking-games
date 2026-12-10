/**
 * The hands model sheet: a phone read and a phone at the ear in every view and framing, and the things a hand
 * holds up, printed so a change to the hands can be judged before and after.
 *
 *   node scripts/manga-pages.cjs hands-sheet
 *
 * Page 1, `text` (reading): front, three-quarter, profile and back, close and medium, then the same for `call`.
 * Page 2, the phone lowered, held out, read in the dark and over the shoulder; things held up (onigiri, cup), a
 * sheet in both hands, the one-hand wave, and the hand shapes.
 */
export const HANDS_SHEET = `TITLE: Hands model sheet
EPISODE: Model sheet

CAST sal = Salaryman, salaryman
CAST kyo = Kyoko, clerk

=== PAGE
--- 25%
> white | CU sal(neutral, text, phone, front) | | 25%
NARR: text, front
> white | CU sal(neutral, text, phone, right, three-quarter) | | 25%
NARR: text, 3/4
> white | CU sal(neutral, text, phone, right, profile) | | 25%
NARR: text, profile
> white | CU sal(neutral, text, phone, right, away) | | 25%
NARR: text, back
--- 25%
> white | MS kyo(neutral, text, phone, front) | | 25%
NARR: text, front
> white | MS kyo(neutral, text, phone, left, three-quarter) | | 25%
NARR: text, 3/4
> white | MS kyo(neutral, text, phone, left, profile) | | 25%
NARR: text, profile
> white | MS kyo(neutral, text, phone, left, away) | | 25%
NARR: text, back
--- 25%
> white | CU sal(neutral, call, phone, front) | | 25%
NARR: call, front
> white | CU sal(neutral, call, phone, right, three-quarter) | | 25%
NARR: call, 3/4
> white | CU sal(neutral, call, phone, right, profile) | | 25%
NARR: call, profile
> white | CU sal(neutral, call, phone, right, away) | | 25%
NARR: call, back
--- 25%
> white | MS kyo(neutral, call, phone, front) | | 25%
NARR: call, front
> white | MS kyo(neutral, call, phone, left, three-quarter) | | 25%
NARR: call, 3/4
> white | MS kyo(neutral, call, phone, left, profile) | | 25%
NARR: call, profile
> white | MS kyo(neutral, call, phone, left, away) | | 25%
NARR: call, back

=== PAGE
--- 25%
> white | MS sal(tired, idle, phone, right, three-quarter) | | 25%
NARR: phone lowered
> white | MS kyo(neutral, offer, phone, left, three-quarter) | | 25%
NARR: offer, phone
> black | MS sal(tired, text, phone, right, three-quarter) | | 25%
NARR: text, in the dark
> white | CU sal(neutral, text, phone, fg) + kyo(neutral, idle, left, front) | | 25%
NARR: over the shoulder
--- 25%
> white | MS kyo(smile, show, onigiri, left, three-quarter) | | 25%
NARR: show, onigiri
> white | MS kyo(smile, hold, onigiri, left, three-quarter) | | 25%
NARR: hold, onigiri
> white | MS kyo(smile, cup, tea, front) | | 25%
NARR: cup, tea
> white | MS sal(neutral, read, order, right, three-quarter) | | 25%
NARR: read, order (both hands)
--- 25%
> white | MS kyo(smile, wave, left, three-quarter) | | 25%
NARR: wave
> white | WS kyo(smile, wave, left, front) | | 25%
NARR: wave, wide
> white | WS sal(neutral, text, phone, right, three-quarter) | | 25%
NARR: text, wide
> white | WS sal(neutral, call, phone, right, three-quarter) | | 25%
NARR: call, wide
--- 25%
> white | CU sal(angry, point, right, three-quarter) | | 25%
NARR: point
> white | CU sal(angry, hips, front) | | 25%
NARR: fist (hips)
> white | CU kyo(neutral, reach, left, three-quarter) | | 25%
NARR: open (reach)
> white | CU kyo(neutral, hold, folded, left, three-quarter) | | 25%
NARR: pinch (folded)
`;
