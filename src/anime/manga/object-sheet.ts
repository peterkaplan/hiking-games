/**
 * Object inserts (src/anime/page/object.ts) on printed pages: each object on
 * a surface, top-down and low, at night, by day and at dawn, with the words on
 * it big enough to read on a page 540 px wide. The last panel of page 1 is an
 * object insert laid as a small inset over a bigger panel.
 *
 *   node scripts/manga-pages.cjs object-sheet
 */
export const OBJECT_SHEET = `TITLE: Object sheet
EPISODE: Look Both Ways

CAST hamada = Hamada Tetsuo, driver
CAST kyoko = Tanabe Kyoko, clerk

=== PAGE 1
--- 40%
> crossing | CU | | 55% object=phone:ring on=zebra view=top time=night
SYSTEM: From: Home / Daddy, are you coming home?
SFX: BZZZ
> konbini | CU | | 45% object=sheet:photo on=counter view=top time=day
SYSTEM: Rebirth Order / Tanabe Kyoko / Night clerk, Hello Mart / Reborn as: HERO / Due: Friday, dawn
--- 30%
> konbini | CU | | 50% object=keys on=table view=low time=night
SYSTEM: ROOM 3
> crossing-dawn | CU | | 50% object=cap on=road view=low time=dawn
SYSTEM: HAMADA
--- 30%
> crossing | WS hamada(tired, right, @l) | | 100%
> crossing | CU | | inset-br 34% object=phone:thread:cracked on=zebra time=night
SYSTEM: From: Home / Daddy, are you coming home?

=== PAGE 2
--- 34%
> konbini | CU | | 34% object=onigiri on=counter time=day
SYSTEM: Tuna mayo
> konbini | CU | | 33% object=can on=counter view=low time=night
SYSTEM: ONE BEER
> konbini | CU | | 33% object=cup on=table time=dawn
SYSTEM: For you
--- 33%
> crossing | CU | | 50% object=umbrella on=road time=night
> konbini | CU | | 50% object=frame on=bed view=low time=day
SYSTEM: Mai, 6
--- 33%
> crossing | CU | | 50% object=phone:off:cracked on=road view=low time=dawn
> konbini | CU | | 50% object=photo on=floor time=night
SYSTEM: Summer, Enoshima
`;
