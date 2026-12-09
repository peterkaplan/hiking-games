/**
 * The sets of "Look Both Ways" (src/anime/render/town.ts) on printed pages,
 * in the manga finish: each set once as a wide establishing panel with nobody
 * in it and once with figures in it, the second panel narrow so the set is
 * seen in a portrait frame too. The clerk behind the counter at Hello Mart
 * and the receptionist at the dentist's stand back (`far`), so the counter is
 * drawn in front of them. `nosign` takes the STAFF WANTED sign down. The last
 * page is the truck, the cab and the road as the page inks them.
 *
 *   node scripts/manga-pages.cjs set-sheet
 */
export const SET_SHEET = `TITLE: Set sheet
EPISODE: Look Both Ways

CAST kyoko = Tanabe Kyoko, clerk
CAST hamada = Hamada Tetsuo, driver
CAST young = Tanabe Kyoko at 26, officelady
CAST salaryman = Salaryman, salaryman
CAST goddess = Goddess, goddess

=== PAGE 1
--- 22%
> konbini | WS | | 100% zoom=0.45
TAG: konbini
--- 28%
> konbini | MS hamada(tired, right, @l) + kyoko(neutral, left, far, @r) | | 60%
> konbini | CU kyoko(neutral, left) | | 40%
--- 22%
> konbini-out | WS | | 100% zoom=0.5 focus=0.5,0.3
TAG: konbini-out
--- 28%
> konbini-out | WS hamada(tired, kerb, right, @l) + kyoko(neutral, coat, rest, kerb, left, @r) | | 60%
> konbini-out | MS kyoko(smile, coat, left) | | 40%

=== PAGE 2
--- 22%
> konbini | WS | nosign | 100% zoom=0.6
TAG: konbini, nosign
--- 28%
> konbini-out | WS | nosign | 60% zoom=0.7 focus=0.5,0.38
TAG: konbini-out, nosign
> konbini | WS kyoko(neutral, left, far, @c) | nosign | 40%
--- 22%
> crossing | WS | | 100% zoom=0.45
TAG: crossing
--- 28%
> crossing | WS kyoko(neutral, coat, left, @r) + hamada(tired, right, @l) | | 60%
> crossing | MS kyoko(neutral, coat, left) | | 40%

=== PAGE 3
--- 22%
> crossing-dawn | WS | | 100% zoom=0.45
TAG: crossing-dawn
--- 28%
> crossing-dawn | WS kyoko(smile, coat, left, @r) | | 60%
> crossing-dawn | CU kyoko(neutral, coat, left) | | 40%
--- 22%
> footbridge | WS | | 100% zoom=0.45
TAG: footbridge
--- 28%
> footbridge | WS kyoko(neutral, coat, cup, tea, right, @c) | | 60%
> footbridge | MS kyoko(neutral, coat, cup, tea, right) | | 40%

=== PAGE 4
--- 22%
> flat | WS | | 100% zoom=0.5
TAG: flat
--- 28%
> flat | WS hamada(tired, nocap, seiza, right, @l) | orders | 60%
> flat | MS hamada(sad, nocap, floor, right) | | 40%
--- 22%
> lift | WS | | 100% zoom=0.4
TAG: lift
--- 28%
> lift | WS young(tired, floor, front) | | 40%
> lift | MS young(tired, front, @c) | | 60%

=== PAGE 5
--- 22%
> dentist | WS | | 100% zoom=0.45
TAG: dentist
--- 28%
> dentist | WS hamada(neutral, rest, nocap, coat, seat, right, @c) | | 60%
> dentist | MS kyoko(neutral, left, far, @l) | | 40%
--- 22%
> waiting-room | WS | | 100% zoom=0.5 focus=0.5,0.38
TAG: waiting-room
--- 28%
> waiting-room | MS salaryman(shock, idle, right, @l) + goddess(happy, raise, left, @r) | sparkle | 60%
> waiting-room | CU salaryman(shock, right) | | 40%

=== PAGE 6
--- 22%
> truck | WS | | 100% zoom=0.5
TAG: truck
--- 28%
> truck | WS kyoko(neutral, coat, front, @c) | | 60%
> truck | MS hamada(tired, front) | | 40%
--- 22%
> road | WS | | 100% zoom=0.5
TAG: road
--- 28%
> cab | WS | | 40%
TAG: cab
> cab | CU hamada(tired, front) | | 60%
`;
