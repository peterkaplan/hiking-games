/**
 * The Holy Maiden Has No Magic, episode one.
 *
 * Built in this order: logline, beats, then shots. Logline: a night nurse wakes
 * in the body of a kingdom's Holy Maiden at the moment she must heal the dying
 * prince by miracle; she has no magic, so she saves him with CPR, and everyone
 * takes it for a miracle. Only she can see what it really was: poison.
 *
 * Every beat follows from the one before ("therefore" or "but", never "and
 * then"), and nothing is shown that a first-time viewer has not been told.
 * `SND:` lines are sound cues; `[...]` after a name directs the voice actor.
 */
export const EP01 = `TITLE: The Holy Maiden Has No Magic
EPISODE: 1
HANDLE: @nomiracles
HOOKLINE: They begged her for a miracle. She only knows MEDICINE
NEXT: The poison is still in him. WHO did it?

CAST hana = Holy Maiden, saintess
CAST nurse = Hana, nurse
CAST leo = Prince Leo, prince
CAST priest = High Priest Aurel, priest
CAST knight = Captain Rhys, knight

## HOOK
> cathedral | MS priest(sad>panic, raise, right) | snap-zoom, shake | 3.0
SND: choir
SND: bell
TAG: High Priest Aurel. He believes in her.
PRIEST [priest crying out to the whole cathedral, desperate, voice breaking]: Holy Maiden! Break the CURSE! @2.59~0567766606654243420000000797620406700064hhi999984000

## ACCUSED
> cathedral | CU leo(out, lying, child) | zoom-in
TAG: Prince Leo, 9. He is not breathing.

> cathedral | WS hana(shock, pray) + leo(out, lying, child) | tilt
NARR [hushed, grave storyteller]: The whole kingdom waits for her miracle. @3.06~03664d34fi888980326998ec004c054650000000344545780997654032345

> cathedral | CU hana(shock>panic, pray, front) | zoom-in
SND: heartbeat
TAG: The Holy Maiden.
HANA (thought) [panicked inner voice, fast, anime heroine freaking out]: A miracle?! I'm just a NURSE! @2.17~037766884350640000000005073g5005999h9974000

## TURN
> ward | WS nurse(tired>out) | fade, zoom-in
SND: quiet
SND: monitor
TAG: Hana, 26. Night nurse.
NARR [hushed, grave storyteller]: A moment ago she was Hana, asleep on her feet at work. @3.84~0280i0999904034cb2233d35003245542000000004000267000565530054300200bee32000000

> cathedral | MS hana(out>shock, front) | flash, zoom-in
SND: choir
SND: gasp +0.2
NARR [hushed, grave storyteller]: She woke up here. In someone else's body. @3.92~02335556efh99807gi002003577533200000000038984000ff9999904565400353000ffi343003

## DOWN
> cathedral | WS crowd(shock) | pan-right
CROWD [frightened murmur rising, many voices]: Why does the light not come? @2.14~00e6667ce5000653345564057gf7300336hi0009776

> cathedral | MS knight(glare, guard, right) | impact, tilt
TAG: Captain Rhys. Sworn to the prince's life.
KNIGHT [low, dangerous, fierce young knight holding back fury]: Fail him, and you answer to ME. @3.11~0032399999633300000000000240cg850677g034887300c343300004332000

## REVERSAL
> cathedral | CU leo(out, lying, child) | zoom-in
SND: quiet
SND: heartbeat
HANA (thought) [the panic stops; quiet, focused, a nurse reading a patient]: No breath. No pulse. ...I've SEEN this. @3.37~03997288786000000000gh700f76500000000000067632000399999988762000000

> cathedral | ECU hana(panic>focus) | flash, zoom-in
HANA (thought) [realising, voice hardening with resolve]: I can't pray. But I can do THIS. @2.27~049824598303087764000000078986449h47746865200

> cathedral | WS hana(focus, pump) + leo(out, lying, child) | shake, speedlines | 2.4
SND: drums
SND: thump
BIG: PUSH!

> cathedral | CU hana(focus, left) | rumble
HANA [shouting the count, breathless, hard on each number]: One! Two! Three! FOUR! @3.13~04988643300000000268hgfec000000000058987643000000699iihih530000

## PAYBACK
> cathedral | WS knight(shock>angry, guard>strike, right) | snap-zoom
SND: sword
KNIGHT [roaring, furious, sword drawn]: Take your HANDS off the prince! @2.30~0498602h964438998766430000c9920880005988740000

> cathedral | CU hana(focus>angry, left) | impact, rumble
SND: thump
HANA [yelling back without stopping, fierce, out of breath]: If I stop, he DIES! @2.35~05700575300477hg000000004654200499899975543003

> cathedral | CU priest(panic, pray, right) | shake
PRIEST [commanding shout, urgent, an old man finding his authority]: Captain, HOLD! Let her work! @2.06~00587006666699996f530000000684775fhgg6000

> cathedral | CU knight(angry>shock, right) | zoom-in
KNIGHT [through his teeth]: ...One minute. No more. @1.99~00445679076e3302200000000eh9900hi977545

## BREATHE
> cathedral | WS hana(focus, pump) + leo(out, lying, child) | rumble | 2.4
SND: thump
BIG: PUSH!

> cathedral | ECU hana(focus>cry) | rumble
HANA (thought) [desperate inner voice, begging]: Come on. Come ON. Breathe! @3.53~023044cdee5444300000000034655000efiii876666540000000004678999867334300

## REVEAL
> cathedral | CU leo(out>shock, lying, child) | impact, flash, shake | 1.6
SND: quiet
SND: cough
BIG: KOFF!

> cathedral | CU hana(shock>smile, left) | zoom-in
SND: miracle
HANA [whisper, tearful relief, laughing breath]: ...there you are. @1.49~036665430000000399999i7776643

> cathedral | WS crowd(shock>happy) | godrays, flash, pan-left
SND: cheer
CROWD [awed gasp swelling into a shout of joy]: He breathes... A MIRACLE! @2.01~0045005555555000000000889009978983057764

> cathedral | MS knight(shock>cry, guard>bow, right) | godrays
KNIGHT [shaken, humbled, voice thick]: Forgive me... Holy Maiden. @1.85~0556379559964b00000000060777778966d34

> cathedral | CU priest(cry>happy, raise, right) | godrays
PRIEST [weeping with joy, crying out to heaven]: The goddess has ANSWERED us! @1.65~0843i886760350007997d007377ed0000

> cathedral | CU hana(smile>tired, left) | zoom-in
HANA (thought) [deadpan inner voice, exhausted, dry comedy]: That was not a miracle. That was CPR. @2.72~0885g8349i997900877443666520000000597e7200753360006667

## AFTERTASTE
> cathedral | WS hana(tired, bow) + leo(tired, lying, child) | zoom-in
SND: quiet
SND: dread
HANA (thought) [slow, a chill creeping in, noticing something wrong]: Wait. His breath. It smells of bitter ALMONDS. @4.18~027997d000000054206998730000000400007099885000ef4000088677654000000049999900f6663000

> cathedral | ECU hana(tired>shock) | impact, flash, zoom-in
SND: sting
HANA (thought) [horrified whisper]: I know that smell. Not a curse. POISON. @3.58~045678hi88688400000988874000000069998444gh760000000bcei999720h888500000

## CLIFFHANGER
> cathedral | WS priest(happy, raise) + knight(smile) + crowd(happy) | godrays, pan-right
HANA (thought) [cold dread, barely breathing]: Someone poisoned this child. WHO? @3.37~008990i88700000004ii98405888520037500053666665300000000cbgiihh74000

> black | end | 3.4
SND: quiet
SND: sting
`;
