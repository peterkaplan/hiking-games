/**
 * Truck-kun's Shift as printed pages: a four-page test of the page format
 * (src/anime/manga/PAGES.md) with the cast and sets of truck.ts. Between them
 * the pages use every layout the format has (rows of any size, a bleed, a
 * borderless panel, an inset, leaning and slanted gutters, a stack, a half
 * page and a splash), every kind of lettering, and every effect background.
 *
 *   node scripts/manga-pages.cjs truck-test --mode=name
 *   node scripts/manga-pages.cjs truck-test
 *
 * Page 1 (right-hand): the road at night; Goro in his cab; the horn; Mina in
 * the headlights, on hold. Page 2 (left): he asks her politely; she reads the
 * order and for a moment wants to be a hero; then the dentist. Page 3 (right):
 * she walks; the goddess texts; Friday, she changes her mind, and the truck
 * sends her. Page 4 (left): the splash, the goddess's waiting room.
 */
export const TRUCK_PAGES = `TITLE: Truck-kun's Shift
EPISODE: Pages test

CAST goro = Goro, janitor
CAST mina = Mina Oda, officelady
CAST celestine = Celestine, saintess

=== PAGE 1
--- 41%
> road | WS mina(tired, call, phone, left, @r) | | bleed
NARR: Route 9. Two in the morning.
NARR: Every isekai starts with a truck.
MINA (whisper): Yes. I'll hold.

--- 29%
> cab | CU goro(tired, front) | rumble | 43% borderless
TAG: Goro, 42. Night driver.
GORO (thought): Another night. Another quota.
> cab | MS goro(focus, reach, left) | focus | 57%
SFX: HONK HONK!!

--- 30%
> truck | WS mina(neutral, call, phone, front, @c)
GORO (off-l): HEY! LADY! You're standing in the road!
MINA (whisper): Sorry. Someone's honking.

=== PAGE 2
--- 33% /
> truck | MS goro(tired, proffer, paper) + mina(neutral, call, phone) | | 58%
GORO: Ma'am. Please stand in front of my truck.
> truck | CU mina(cold, call, phone, left) | | 42%
MINA (@0.04,0.13): ...Why would I do that?

--- 37% bottom\\
> truck | MS mina(blush, show, paper, front) | sparkle
SYSTEM: REBIRTH ORDER / Mina Oda, 29 / Reborn as: HERO
MINA (thought): Reborn as... a HERO?
> truck | ECU mina(blush, front) | sparkle | inset-br 33%

--- 30%
> truck | CU mina(cold, call, phone, left) | | 46%
MINA: I have a dentist appointment.
> truck | CU goro(panic, show, paper, right, lunge) | focus | 54%
GORO (shout): It's ANOTHER WORLD!

=== PAGE 3
--- 48%
> road | WS mina(tired, call, phone, right, exit-r, run) | speed | bleed-lr at=0.9
MINA: I waited four MONTHS for this slot.
SFX (small): TAK TAK TAK

--- 52%
> cab | CU goro(dead, text, phone, right) | gloomlines | 54%
SND: buzz
SYSTEM: From: Goddess / Miss Friday and YOU'RE next.
GORO (thought): Heroes don't get pensions.
> road | MS mina(smirk, raise, paper, front) | | 46%
NARR: Friday.
MINA: Deal. Send me.
> road | | beta | under
SFX (big): DING!

=== PAGE 4
--- 100%
> void | WS celestine(happy, raise, @l, right) + mina(shock, idle, @r, left) | sparkle | bleed
TAG: Celestine. Goddess of rebirth.
CELESTINE: Welcome, Chosen One! Your new life awaits!
MINA: Pass. I'm here about the DRIVER job.
`;
