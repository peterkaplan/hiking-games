/**
 * Gram's model sheet ("My Skill Is Only [Repair]?!"): the sword in its three states and everywhere it appears.
 *
 *   node scripts/manga-pages.cjs sword-sheet
 *
 * Page 1: the three states as big object inserts (broken in the junk heap in the rain, whole and legendary on the
 * ground). Page 2: the repair before and after as inserts, the sword held in close-up and medium, and the
 * [Repair] flash on it in his hand.
 */
export const SWORD_SHEET = `TITLE: Sword model sheet
EPISODE: Model sheet

CAST kad = Kaito, adventurer

=== PAGE
--- 50%
> alley-rain | CU | | 100% object=sword-broken on=junk view=top time=night
NARR: sword-broken on=junk
--- 50%
> white | CU | | 50% object=sword on=ground view=top time=day
NARR: sword on=ground
> white | CU | | 50% object=sword-legendary on=ground view=top time=day
NARR: sword-legendary

=== PAGE
--- 36%
> alley-rain | CU | | 50% object=sword-broken on=junk view=top time=night
NARR: before
> alley-rain | CU | repair | 50% object=sword-broken on=junk view=top time=night
NARR: repair
--- 32%
> alley-rain | CU kad(focus, hold, sword-legendary, right) | | 50%
NARR: CU sword-legendary
> alley-rain | MS kad(neutral, hold, sword, right) | | 50%
NARR: MS sword
--- 32%
> alley-rain | MS kad(focus, hold, sword-broken, kneeling, right) | repair | 50%
NARR: MS repair
> alley-rain | WS kad(shock, raise, sword-legendary, kneeling, @c) | | 50%
NARR: WS raised
`;
