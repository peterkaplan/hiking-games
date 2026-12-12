/**
 * Chapter 2's new art ("My Skill Is Only [Repair]?!", harem/ch02-story.md) as printed pages:
 *
 *   node scripts/manga-pages.cjs ch02-props
 *
 * Page 1, the new looks in line-up against the cast they stand beside: the big man by Kaito and Sarah, young
 * Elowen and her mother by Elowen, front, three-quarter and profile. Page 2, each new look large. Page 3, the held
 * things: the guild's ball old, cracked and clear, on one palm and in both hands; the broken bow in the hand and
 * slung on the back; the tankard. Pages 4 and 5, the object inserts on the guild's counter: the ball in its three
 * states and under the repair, the band that springs off it, the bow broken, under the repair and whole, and the
 * bow's grip worn, carved and new. Page 6, the status window with its row of light.
 */
export const CH02_PROPS = `TITLE: Chapter 2 model sheet
EPISODE: Model sheet

CAST kad = Kaito, adventurer
CAST sar = Sarah, sarah
CAST elo = Elowen, elowen
CAST big = Big man, bigman
CAST ech = Young Elowen, elowen-child
CAST emo = Her mother, elowen-mother

=== PAGE
--- 33%
> white | WS kad(neutral, idle, front) + big(neutral, idle, front) + sar(neutral, idle, front) | | 50%
> white | WS elo(neutral, idle, front) + ech(neutral, idle, front) + emo(neutral, idle, front) | | 50%
--- 33%
> white | WS kad(neutral, idle, right, three-quarter) + big(neutral, idle, right, three-quarter) + sar(neutral, idle, right, three-quarter) | | 50%
> white | WS elo(neutral, idle, right, three-quarter) + ech(neutral, idle, right, three-quarter) + emo(neutral, idle, right, three-quarter) | | 50%
--- 34%
> white | WS kad(neutral, idle, right, profile) + big(neutral, idle, right, profile) + sar(neutral, idle, right, profile) | | 50%
> white | WS elo(neutral, idle, right, profile) + ech(neutral, idle, right, profile) + emo(neutral, idle, right, profile) | | 50%

=== PAGE
--- 33%
> white | WS big(neutral, idle, tankard, front) | | 34%
NARR: bigman
> white | WS big(angry, idle, tankard, right, three-quarter) | | 33%
> white | MS big(angry, toast, tankard, right, three-quarter) | | 33%
--- 33%
> white | WS ech(neutral, idle, front) | | 34%
NARR: elowen-child
> white | WS ech(happy, idle, right, three-quarter) | | 33%
> white | WS ech(neutral, idle, right, profile) | | 33%
--- 34%
> white | WS emo(neutral, idle, front) | | 34%
NARR: elowen-mother
> white | WS emo(sad, idle, right, three-quarter) | | 33%
> white | WS emo(neutral, idle, right, away) | | 33%

=== PAGE
--- 33%
> white | MS sar(neutral, hold, crystal-old, right) | | 34%
NARR: crystal-old
> white | MS sar(shock, cup, crystal-old-cracked, front) | | 33%
NARR: crystal-old-cracked (cup)
> white | MS sar(happy, cup, crystal-clear, front) | | 33%
NARR: crystal-clear (cup)
--- 34%
> white | WS elo(angry, idle, longbow-broken, right, three-quarter) | | 25%
NARR: longbow-broken
> white | WS elo(neutral, idle, longbow-broken, slung, front) | | 25%
NARR: slung
> white | WS elo(neutral, idle, longbow-broken, slung, right, three-quarter) | | 25%
> white | WS elo(neutral, idle, longbow-broken, slung, right, away) | | 25%
--- 33%
> white | MS elo(angry, hold, longbow-broken, right) | | 34%
NARR: CU longbow-broken
> white | MS big(happy, hold, tankard, right) | | 33%
NARR: tankard
> white | MS big(shock, hold, tankard, left) | | 33%
`;
