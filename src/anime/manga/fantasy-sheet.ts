/**
 * The fantasy cast's model sheet ("My Skill Is Only [Repair]?!", harem/plan.md), as printed pages:
 *
 *   node scripts/manga-pages.cjs fantasy-sheet
 *
 * Page 1, the line-up: all nine looks front, three-quarter and profile, three to a panel, the size a phone
 * shows them, to be named by outline alone. Pages 2-4, each look large in the three views. Page 5, the held
 * things: the sword broken, whole and legendary, the bow, the daggers, the crystal ball whole and cracked, the
 * coin pouch and three coins, the crown whole and cracked, the bucket. Page 6, the creatures: the slime, a
 * pack of goblins and a rank of the demon horde.
 */
export const FANTASY_SHEET = `TITLE: Fantasy model sheet
EPISODE: Model sheet

CAST kai = Kaito, kaito
CAST kad = Kaito, adventurer
CAST tak = Takeru, takeru
CAST kng = King, king
CAST elo = Elowen, elowen
CAST mim = Mimi, mimi
CAST len = Lenore, lenore
CAST lil = Lilith, lilith
CAST sar = Sarah, sarah
CAST slm = Pururu, slime
CAST gb1 = Goblin, goblin
CAST gb2 = Goblin, goblin
CAST gb3 = Goblin, goblin
CAST dm1 = Demon, demon
CAST dm2 = Demon, demon
CAST dm3 = Demon, demon
CAST dm4 = Demon, demon

=== PAGE
--- 33%
> white | WS kai(neutral, idle, front) + kad(neutral, idle, front) + tak(neutral, idle, front) | | 34%
> white | WS kng(neutral, idle, front) + elo(neutral, idle, front) + mim(neutral, idle, front) | | 33%
> white | WS len(neutral, idle, front) + lil(neutral, idle, front) + sar(neutral, idle, front) | | 33%
--- 33%
> white | WS kai(neutral, idle, right, three-quarter) + kad(neutral, idle, right, three-quarter) + tak(neutral, idle, right, three-quarter) | | 34%
> white | WS kng(neutral, idle, right, three-quarter) + elo(neutral, idle, right, three-quarter) + mim(neutral, idle, right, three-quarter) | | 33%
> white | WS len(neutral, idle, right, three-quarter) + lil(neutral, idle, right, three-quarter) + sar(neutral, idle, right, three-quarter) | | 33%
--- 34%
> white | WS kai(neutral, idle, right, profile) + kad(neutral, idle, right, profile) + tak(neutral, idle, right, profile) | | 34%
> white | WS kng(neutral, idle, right, profile) + elo(neutral, idle, right, profile) + mim(neutral, idle, right, profile) | | 33%
> white | WS len(neutral, idle, right, profile) + lil(neutral, idle, right, profile) + sar(neutral, idle, right, profile) | | 33%

=== PAGE
--- 33%
> white | WS kai(neutral, idle, front) | | 34%
NARR: kaito
> white | WS kai(neutral, idle, right, three-quarter) | | 33%
> white | WS kai(neutral, idle, right, profile) | | 33%
--- 33%
> white | WS kad(neutral, idle, front) | | 34%
NARR: adventurer (Kaito)
> white | WS kad(neutral, idle, right, three-quarter) | | 33%
> white | WS kad(neutral, idle, right, profile) | | 33%
--- 34%
> white | WS tak(smirk, idle, front) | | 34%
NARR: takeru
> white | WS tak(smirk, idle, right, three-quarter) | | 33%
> white | WS tak(smirk, idle, right, profile) | | 33%

=== PAGE
--- 33%
> white | WS kng(neutral, idle, front) | | 34%
NARR: king
> white | WS kng(neutral, idle, right, three-quarter) | | 33%
> white | WS kng(neutral, idle, right, profile) | | 33%
--- 33%
> white | WS elo(neutral, idle, longbow, front) | | 34%
NARR: elowen
> white | WS elo(neutral, idle, longbow, right, three-quarter) | | 33%
> white | WS elo(neutral, idle, longbow, right, profile) | | 33%
--- 34%
> white | WS mim(happy, idle, daggers, front) | | 34%
NARR: mimi
> white | WS mim(happy, idle, daggers, right, three-quarter) | | 33%
> white | WS mim(happy, idle, daggers, right, profile) | | 33%

=== PAGE
--- 33%
> white | WS len(neutral, idle, sword, front) | | 34%
NARR: lenore
> white | WS len(neutral, idle, sword, right, three-quarter) | | 33%
> white | WS len(neutral, idle, sword, right, profile) | | 33%
--- 33%
> white | WS lil(neutral, idle, front) | | 34%
NARR: lilith
> white | WS lil(neutral, idle, right, three-quarter) | | 33%
> white | WS lil(neutral, idle, right, profile) | | 33%
--- 34%
> white | WS sar(neutral, idle, front) | | 34%
NARR: sarah
> white | WS sar(neutral, idle, right, three-quarter) | | 33%
> white | WS sar(neutral, idle, right, profile) | | 33%

=== PAGE
--- 33%
> white | MS kad(neutral, hold, sword-broken, right) | | 34%
NARR: sword-broken
> white | MS kad(neutral, hold, sword, right) | | 33%
NARR: sword
> white | MS kad(neutral, hold, sword-legendary, right) | | 33%
NARR: sword-legendary
--- 33%
> white | MS elo(neutral, idle, longbow, right) | | 25%
NARR: longbow
> white | MS mim(neutral, idle, daggers, right) | | 25%
NARR: daggers
> white | MS sar(neutral, hold, crystal, right) | | 25%
NARR: crystal
> white | MS sar(shock, hold, crystal-cracked, right) | | 25%
NARR: crystal-cracked
--- 34%
> white | MS kng(neutral, hold, pouch, right) | | 25%
NARR: pouch
> white | MS kai(sad, hold, coins, right) | | 25%
NARR: coins
> white | MS kng(neutral, hold, crown, right) | | 25%
NARR: crown / crown-cracked
> white | MS kad(neutral, idle, bucket, right) | | 25%
NARR: bucket

=== PAGE
--- 50%
> white | WS slm(happy, idle, front) + kad(neutral, idle, left) | | 50%
NARR: slime
> white | WS kng(angry, idle, crown-cracked, right, profile) | | 50%
NARR: crown-cracked
--- 25%
> white | WS gb1(angry, idle, club, front) + gb2(angry, idle, club, right) + gb3(angry, idle, club, left) | |
NARR: goblin
--- 25%
> white | WS dm1(angry, idle, front) + dm2(angry, idle, right) + dm3(angry, idle, left) + dm4(angry, idle, front) | |
NARR: demon

=== PAGE
--- 50%
> white | WS kai(neutral, raise, front) + kad(neutral, raise, right, three-quarter) + tak(smirk, raise, front) | | 34%
> white | WS kng(neutral, raise, right, three-quarter) + elo(neutral, raise, front) + mim(happy, raise, right, three-quarter) | | 33%
> white | WS len(neutral, raise, front) + lil(neutral, raise, right, three-quarter) + sar(neutral, raise, front) | | 33%
--- 50%
> white | WS tak(smirk, idle, left, back) + len(neutral, idle, left, back) + kng(neutral, idle, left, back) | | 50%
NARR: striding
> white | WS lil(neutral, idle, left, back) + kad(neutral, idle, left, back) + elo(neutral, idle, left, back) | | 50%
`;
