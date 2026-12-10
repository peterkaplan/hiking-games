/**
 * The fantasy sets and effects of "My Skill Is Only [Repair]?!"
 * (src/anime/manga/harem/plan.md) on printed pages: each set once wide with
 * nobody in it and once at a medium framing with figures in it, then the
 * magic circle, the [Repair] flash, the status window, the red sky and the
 * slash.
 *
 *   node scripts/manga-pages.cjs fantasy-sheet
 */
export const FANTASY_SHEET = `TITLE: Fantasy set sheet
EPISODE: My Skill Is Only [Repair]?!

CAST kaito = Kaito Mizuno, salaryman
CAST king = King Albrecht III, duke
CAST sarah = Miss Sarah, officelady
CAST goddess = Goddess Aria, goddess

=== PAGE 1
--- 24%
> throne-room | WS | | 100% zoom=0.45
TAG: throne-room
--- 26%
> throne-room | MS king(smirk, right, @l) + kaito(shock, left, @r) | | 60%
> throne-room | MS kaito(shock, left) | | 40%
--- 24%
> alley-rain | WS | | 100% zoom=0.45
TAG: alley-rain
--- 26%
> alley-rain | WS kaito(sad, right, @l) | | 60%
> alley-rain | MS kaito(sad, right) | | 40%

=== PAGE 2
--- 24%
> town-street | WS | | 100% zoom=0.45
TAG: town-street
--- 26%
> town-street | WS kaito(neutral, left, @r) | | 60%
> town-street | MS kaito(neutral, left) | | 40%
--- 24%
> guild-hall | WS | | 100% zoom=0.45
TAG: guild-hall
--- 26%
> guild-hall | MS kaito(neutral, right, @l) + sarah(smile, left, far, @r) | | 60%
> guild-hall | MS sarah(shock, left, far) | | 40%

=== PAGE 3
--- 24%
> forest-road | WS | | 100% zoom=0.45
TAG: forest-road
--- 26%
> forest-road | WS kaito(neutral, right, @l) | | 60%
> forest-road | MS kaito(neutral, right) | nowagon | 40%
--- 22%
> forest-road | MS kaito(angry, lunge, right) | slash, nowagon | 50%
TAG: slash
> town-street | WS | red-sky | 50% zoom=0.5
TAG: red-sky

=== PAGE 4
--- 34%
> throne-room | WS kaito(shock, front, @c) | magic-circle | 100% zoom=0.6
TAG: magic-circle
--- 33%
> alley-rain | MS kaito(focus, reach, right, @l) | repair | 55%
TAG: repair
SFX (big): FLASH!!
> white | MS goddess(happy, raise, left) | magic-circle-air | 45%
TAG: magic-circle-air
--- 33%
> alley-rain | MS kaito(shock, right, @l) | | 100%
SYSTEM (status): Status / Name: Kaito Mizuno / Skill: [Repair] Rank F / Lv. 1   HP 12   MP 3

=== PAGE 5
--- 30%
> mansion-ruin | WS | | 100% zoom=0.45
TAG: mansion-ruin
--- 30%
> mansion | WS | | 100% zoom=0.45
TAG: mansion
--- 40%
> mansion-ruin | WS kaito(focus, reach, right, @l) | repair | 55%
> mansion | MS kaito(happy, right, @l) | sparkle | 45%
`;
