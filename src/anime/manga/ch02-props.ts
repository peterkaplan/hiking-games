/**
 * Chapter 2's new art ("My Skill Is Only [Repair]?!", harem/ch02-story.md) as printed pages:
 *
 *   node scripts/manga-pages.cjs ch02-props
 *
 * Page 1, the new looks in line-up against the cast they stand beside: the big man by Kaito and Sarah, young
 * Elowen and her mother by Elowen, front, three-quarter and profile. Page 2, each new look large. Page 3, the held
 * things: the guild's ball old, cracked and clear, on one palm and in both hands; the broken bow in the hand and
 * slung on the back; the tankard. Page 4, the ball as object inserts on the guild's counter (`bar`) in its three
 * states and under the repair, the band that springs off it, and the ball stood on the counter under Kaito's palm.
 * Page 5, the bow as inserts, broken, under the repair and whole, the cord off it, and the bow on the counter by
 * Elowen. Page 6, the bow's grip close: worn, carved, and new, with the thumbs and the hands. Page 7, the status
 * window with its row of light, and a figure stood at a fraction across the panel.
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

=== PAGE
--- 34%
> guild-hall | CU | | 34% object=crystal:old
NARR: crystal:old
> guild-hall | CU | | 33% object=crystal:old:cracked
NARR: crystal:old:cracked
> guild-hall | CU | | 33% object=crystal:clear
NARR: crystal:clear
--- 33%
> guild-hall | CU | repair | 60% object=crystal:old:cracked
NARR: + repair
> guild-hall | CU | | 40% object=band
NARR: band
--- 33%
> guild-hall | MS kad(focus, reach, right) | | 50% crystal=old@kad
NARR: crystal=old@kad
> guild-hall | MS kad(shock, reach, right) | | 50% crystal=old-cracked@kad
NARR: crystal=old-cracked@kad

=== PAGE
--- 33%
> guild-hall | CU | | 50% object=longbow-broken
NARR: longbow-broken
> guild-hall | CU | repair | 50% object=longbow-broken
NARR: + repair
--- 33%
> guild-hall | CU | | 50% object=longbow
NARR: longbow
> guild-hall | CU | | 50% object=cord
NARR: cord
--- 34%
> guild-hall | MS elo(angry, idle, left) | | 50% longbow-broken@elo
NARR: longbow-broken@elo
> guild-hall | MS sar(happy, reach, left) | | 50% crystal=clear@sar
NARR: crystal=clear@sar

=== PAGE
--- 25%
> guild-hall | CU | | 50% object=bow-grip:worn
NARR: bow-grip:worn
> guild-hall | CU | | 50% object=bow-grip:worn:nothumb on=bar
NARR: :nothumb on=bar
--- 25%
> guild-hall | CU | | 100% object=bow-grip:carved on=bar
NARR: bow-grip:carved on=bar
SYSTEM: To whoever mends this bow: / She'll never say thank you. So: thank you. / Look after her. I can't. \u2014 Her mother
--- 25%
> guild-hall | CU | | 100% object=bow-grip:carved:thumb on=hands
NARR: bow-grip:carved:thumb on=hands
SYSTEM: To whoever mends this bow: / She'll never say thank you. So: thank you. / Look after her. I can't. \u2014 Her mother
--- 25%
> white | CU | | 50% object=bow-grip:fresh
NARR: bow-grip:fresh
> guild-hall | CU | | 50% object=bow-grip:carved on=hands
NARR: carved on=hands

=== PAGE
--- 55%
> guild-hall | MS kad(shock, idle, front) | | 100%
SYSTEM (status): Status / Kaito Mizuno, 28 / [Repair] Rank F / Can mend: a pot / a sword / a castle / (light)
--- 45%
> guild-hall | MS kad(neutral, idle, right) + sar(happy, idle, far, front, @0.5) + elo(angry, idle, left) | | 100%
NARR: sar(far, @0.5)
`;
