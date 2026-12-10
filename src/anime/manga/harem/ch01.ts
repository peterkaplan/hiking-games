/**
 * "My Skill Is Only [Repair]?!", chapter 1: "Killed by Mistake, and My Skill Is [Repair]?"
 * Very rough first boarding of ch01-script.md (same page and panel numbers), for the name.
 *
 *   node scripts/manga-pages.cjs repair-ch01 --mode=name
 *
 * Stand-ins still in it: `doors` for the castle gate, `town-street` for the
 * market and for the castle seen from the alley's mouth (no castle-on-a-hill
 * set), `office` for the copier flashback, `heartthrob` for Takeru before his
 * armor. The bread board is a window, not a painted sign.
 */
export const REPAIR_CH01 = `TITLE: My Skill Is Only [Repair]?!
EPISODE: Chapter 1

CAST kai = Kaito, kaito
CAST ari = Aria, goddess
CAST kng = King Albrecht, king
CAST tkb = Takeru, heartthrob
CAST tak = Takeru, takeru
CAST nob = Noble, duke
CAST lady = Lady, villainess
CAST grd = Guard, knight
CAST gd2 = Guard, knight
CAST srv = Servant, janitor

=== PAGE 1
--- 62%
> crossing | WS kai(shock, text, phone, left, @l) + truck(lights, mid, @0.62) | | bleed-t glare
SFX (huge): PAAAAAAN
SFX: KIIIII
--- 38%
> crossing | CU kai(dead, front) | | 50% light=r glare
NARR: I'm Kaito Mizuno. Office worker.
> crossing | CU | | 50% bleed-b object=phone:thread:cracked on=road view=top time=night
SYSTEM: From: Chief / 02:07 / Copier's jammed again. Fix it before the 7:00 meeting.
SFX (huge): DOGOOON

=== PAGE 2
--- 40%
> white | WS kai(tired, lying, right, @l) | | borderless zoom=0.6
--- 28%
> white | MS kai(dead, clutch, front) | | 50%
SFX: GABA!
> white | MS kai(grief, floor, chin-down, right) | gloomlines | 50%
KAI (free): ...I'll be late for the meeting.
--- 32%
> white | MS ari(laugh, raise, left, @r) + kai(neutral, fg, @l) | sparkle |
TAG: Aria [Goddess]
ARI: Welcome, Grandpa! What a long, full life!

=== PAGE 3
--- 32%
> white | MS kai(cold, point, right) | | 50%
KAI: ...I'm 28.
> white | MS ari(smile, read, paper, left) | | 50%
SFX (small): PERA
--- 28%
> white | CU | | object=sheet on=floor view=top
SYSTEM: Souls Due Today / Kaito Mizuno, 82 / Cause: old age
--- 40%
> white | CU ari(dead, read, paper, left) | | bleed-b
SFX (huge): GIKU!!

=== PAGE 4
--- 44%
> white | MS ari(laugh, raise, left, @r) + kai(dead, fg, @l) | sparkle |
ARI: Oopsie!
SFX: KOTSUN
--- 30%
> white | MS kai(fury, collar, right) + ari(terror, left) | | 55%
KAI (shout): OOPSIE?!
SFX: GAKU GAKU
> white | MS ari(panic, shield, left) | | 45%
ARI: I c-can fix this!
--- 26%
> white | CU kai(shock, front) | sparkle |
SFX: PING

=== PAGE 5
--- 30%
> white | MS ari(happy, pray, left) | sparkle | 55%
ARI: A cheat skill! Just... keep this between us?
> white | MS kai(cold, offer, right) | | 45%
KAI: Can I get that in writing—
--- 24%
> white | WS kai(shock, front, @c) | magic-circle | zoom=0.8
SFX: GOGOGOGO
--- 46%
> white | WS kai(terror, reach, @l) + ari(laugh, wave, @r) | magic-circle | bleed-b
ARI: Perfect timing! Bye-bye!
SFX (huge): FWOOOOM

=== SPREAD
--- 62%
> throne-room | WS kai(dead, floor, right, @l) + tkb(laugh, pump, right, @c) + kng(shock, left, @r) | magic-circle | bleed zoom=0.6
TKB: No way... ISEKAI!!
SFX: ZAWA ZAWA
--- 38%
> throne-room | CU kai(dead, floor, right) | | 50%
> throne-room | MS kng(shock, count, left) | | 50%
TAG: King Albrecht III [King]
KNG: ...Two?

=== PAGE 8
--- 28%
> throne-room | MS kng(laugh, point, left) | | 50%
KNG: Well? Which of you is my hero?
> throne-room | MS tkb(laugh, raise, right) | | 50%
TKB: Status, OPEN!
SFX: PIRON
--- 44%
> throne-room | MS tkb(happy, raise, right) | |
SYSTEM (status): Status / Takeru Kurogane, 17 / [Hero] Rank S
--- 28%
> throne-room | MS tak(laugh, pump, front) | beta, sparkle |
SFX: KIRAAAN

=== PAGE 9
--- 40%
> throne-room | WS nob(happy, raise, @l) + tak(laugh, pump, @c) + lady(happy, wave, @r) | |
SFX (huge): WOOOOOH!!
--- 30%
> throne-room | MS kng(laugh, cup, left) | | 45%
> throne-room | MS kai(sad, floor, right, @l) + tak(smirk, point, left, @r) | | 55%
TAK: Your turn, old man.
--- 30%
> throne-room | MS kai(panic, raise, right) | |
KAI: ...Status... open?
SFX (small): pirori

=== PAGE 10
--- 42%
> throne-room | MS kai(neutral, raise, right) | |
SYSTEM (status): Status / Kaito Mizuno, 28 / [Repair] Rank F
--- 30%
> throne-room | WS nob(shock, @l) + kng(shock, left, @c) + lady(shock, @r) | | zoom=0.6
SFX: SHIIIIN
--- 28%
> throne-room | MS kai(dead, show, front) | | 50%
> throne-room | MS tak(laugh, muffle, left) | | 50%
SFX: PFFT—

=== PAGE 11
--- 44%
> throne-room | WS nob(laugh, point, @l) + tak(laugh, @c) + lady(laugh, ohoho, @r) | |
NOB: A tinker!
LADY: Fix my chamber pot!
SFX (big): BWAHAHAHA
--- 30%
> throne-room | MS kng(laugh, strike, left) | | 50%
SFX: BAN BAN
> throne-room | CU kai(grief, chin-down, right) | gloomlines | 50%
--- 26%
> throne-room | MS kng(smirk, wave, left) | |
KNG: Throw it out.

=== PAGE 12
--- 30%
> throne-room | MS kai(neutral, raise, right) | |
KAI: ...Is there severance pay?
--- 30%
> throne-room | MS kng(laugh, offer, coins, left) | | 50%
SFX: PIN
> throne-room | MS kai(shock, hold, coins, right) | | 50% insert
SFX: CHARIN CHARIN CHARIN
--- 40%
> throne-room | MS kai(sad, hold, coins, right, @l) + tak(laugh, left, @r) | | 55%
TAK: Go fix yourself a new life.
> throne-room | MS grd(cold, grab, right, @l) + kai(terror, @c) + gd2(cold, grab, left, @r) | | 45%
SFX: GASHI

=== PAGE 13
--- 36%
> doors | WS kai(terror, floor, right, @l) + grd(cold, push, left, @r) | closed |
SFX: ZAAAAA
SFX: DOSA
--- 24%
> doors | MS kai(terror, reach, kneeling, right) | closed |
KAI (shout): W-wait—!
--- 40%
> doors | WS kai(terror, reach, kneeling, fg, @l) | closed | bleed-b
SFX (huge): BAAAAN!!

=== PAGE 14
--- 50%
> doors | WS kai(grief, hug, @c) | closed | zoom=0.5
SFX: ZAAAAA
--- 25%
> throne-room | WS nob(laugh, raise, @l) + tak(laugh, raise, @c) + lady(laugh, raise, @r) | |
NOB: To the HERO!
--- 25%
> doors | MS kai(grief, hug, chin-down) | closed |

=== PAGE 15
--- 34%
> town-street | MS kai(sad, right) | |
SYSTEM: Bakery / BREAD — 5 copper
--- 26%
> town-street | MS kai(sad, hold, coins) | | 50% insert
> town-street | MS kai(wince, clutch, right) | | 50%
SFX: GURURURU
--- 40%
> alley-rain | WS kai(grief, seat, chin-down, right, @l) | | 65%
SFX: ZAAAA
> alley-rain | MS kai(shock, seat, chin-up, right) | | 35% light=t
SFX: GIIII

=== PAGE 16
--- 40%
> alley-rain | WS kai(terror, shield, seat, right, @l) + srv(neutral, push, left, @r) | |
SFX: GASHAAAN
--- 26%
> alley-rain | MS kai(shock, hold, sword-broken, kneeling) | | insert
SFX: KARAN
--- 34%
> alley-rain | MS kai(focus, hold, sword-broken, kneeling, right) | | 50%
SFX: BATAN
> alley-rain | CU kai(squint, hold, sword-broken, right) | | 50%

=== PAGE 17
--- 34%
> office | MS kai(squint, reach, kneeling, right) | | flashback
--- 24%
> alley-rain | MS kai(focus, reach, sword-broken, kneeling) | | insert
--- 42%
> alley-rain | MS kai(dead, hold, sword-broken, kneeling, right) | |
SYSTEM (status): [Repair] / Broken sword (junk) / Repair? YES / NO
SFX: PIRON

=== SPREAD
--- 24%
> alley-rain | MS kai(focus, reach, sword-broken, kneeling) | | 50% insert
SYSTEM (status): YES
SFX: PI
> alley-rain | CU kai(dead, front) | | 50%
--- 76%
> alley-rain | WS kai(shock, raise, sword-legendary, kneeling, @c) | repair | bleed
SFX (huge): KYUIIIIIN

=== PAGE 20
--- 46%
> alley-rain | MS kai(dead, hold, sword-legendary, kneeling) | sparkle |
SFX: SHUUUU
--- 24%
> alley-rain | MS kai(dead, hold, sword-legendary, right) | |
SYSTEM (status): Repair complete. / Dragonslayer Gram / Rank: LEGENDARY
--- 30%
> alley-rain | CU kai(dead, front) | | 50%
> alley-rain | MS kai(focus, show, right) | | 50%

=== PAGE 21
--- 28%
> alley-rain | MS kai(focus, strike, sword-legendary, right) | |
SFX (small): chin
--- 42%
> alley-rain | WS kai(shock, sword-legendary, right, @l) | slash |
SFX (huge): SUPAAAN
--- 30%
> alley-rain | MS kai(terror, offer, sword-legendary, right) | | 50%
> alley-rain | MS kai(tired, raise, seat, right) | | 50%
KAI: ...Status, open.
SFX: PIRON

=== PAGE 22
--- 24%
> alley-rain | MS kai(focus, point, right) | |
SYSTEM (status): Status / [Repair] Rank F
--- 50%
> alley-rain | MS kai(dead, seat, sword-legendary, chin-up, right) | |
SYSTEM (status): [Repair] / Restores ANYTHING to its original state.
--- 26%
> alley-rain | WS kai(shock, seat, fg, @l) | | zoom=0.6

=== PAGE 23
--- 30%
> alley-rain | MS kai(neutral, hold, coins) | | 50% insert
> alley-rain | MS kai(neutral, hold, sword-legendary) | | 50% insert
--- 70%
> alley-rain | WS kai(neutral, sword-legendary, walk, away, @c) | | bleed-b

=== PAGE 24
--- 100%
> town-street | WS kai(neutral, sword-legendary, fg, @l) | godrays | bleed
KAI (whisper): ...Anything?
`;
