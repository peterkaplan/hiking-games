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
`;
