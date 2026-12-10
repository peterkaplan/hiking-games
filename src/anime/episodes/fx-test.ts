/**
 * A test card, not a story: one shot for each of the fantasy effects ported
 * from the manga page to video (render/spell.ts), so `npm run storyboard`
 * and `npm run flip` can show them. Not for release; it skips the gates.
 */
export const FX_TEST = `TITLE: FX test
EPISODE: 0
HANDLE: @gachascope
HOOKLINE: Every fantasy effect, once
STYLE: print

CAST kai = Kaito, kaito
CAST tkb = Takeru, heartthrob
CAST tak = Takeru, takeru
CAST srv = Servant, servant
CAST g1 = Guard, guard
CAST g2 = Guard, guard
CAST g3 = Guard, guard

## SUMMON
> white | WS kai(shock, front, @c) | magic-circle@0.3 | 3
SFX: FWOOOM

> throne-room | WS kai(shock, front, @l) + tkb(shock, front, @r) | magic-circle | 2.5

## SWORD
> alley-rain | CU | | object=sword-broken on=junk time=night | 2.4
SFX: CLATTER

> alley-rain | MS kai(dead, hold, sword-broken, kneeling, right) | | 3
SYSTEM (status): [Repair] / Broken sword (junk) / Repair? YES / NO

> alley-rain | CU | repair@0.4 | object=sword-broken on=junk time=night | 3.2
SFX: VWOOOOM

> alley-rain | MS kai(dead, hold, sword-broken, right) | repair@0.3 | 2.8
SYSTEM (status): Repair complete. / Dragonslayer Gram / Rank: LEGENDARY

## FIGHT
> town-street | WS kai(focus, sword-legendary, right, @l) | red-sky, slash@0.6 | 2.2

> white | CU kai(focus, front) | magic-circle-air | 2

## CAST AND HANDS
> throne-room | MS tak(laugh, idle>raise@0.2, front) | | 1.6

> throne-room | WS g1(cold, left, @l) + kai(shock, front, @c) + g2(cold, right, @r) | | 1.6

> throne-room | MS g3(cold, push, right, @l) + srv(neutral, left, @r) | | 1.6

> alley-rain | MS srv(shock, idle>push@0.1, sword-broken, drops-sword-broken@0.3, left) | | 1.6

> alley-rain | MS kai(neutral, idle>offer@0.1, coins, right) | | 1.6

> alley-rain | MS kai(shock, idle>offer@0.1, sword-legendary, right) | | 1.6

> alley-rain | CU | | object=helmet on=junk time=night | 1.6

> alley-rain | CU | | object=helmet-split on=junk time=night | 1.6

> town-street | MS kai(tired, idle>hold@0.3, coins, right) | | 1.6
SYSTEM (sign): Bakery / BREAD — 5 copper

> white | MS kai(shock, chin-down, right) | | 2.4
KAI (thought): ...I'll be late for the meeting.

> white | MS kai(shock, right) | | 2.4
KAI (v.o.): I'm Kaito Mizuno. Office worker.

> doors | WS kai(terror, reach, fg, @l) + g1(cold, push, front, silhouette) | shut@1.3 | 2
`;
