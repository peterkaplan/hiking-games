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
NEXT: Who poisons a prince in front of a SAINT?

CAST hana = Holy Maiden, saintess
CAST nurse = Hana, nurse
CAST leo = Prince Leo, prince
CAST priest = High Priest Aurel, priest
CAST knight = Captain Rhys, knight

## HOOK
> cathedral | CU priest(sad>panic, raise, right) | snap-zoom, shake | 3.0
SND: choir
SND: bell
PRIEST [old priest crying out to the whole cathedral, desperate, voice breaking]: Holy Maiden! SAVE our prince! @2.22~079767660787746650000000009999fi960048765000

## ACCUSED
> cathedral | CU leo(out, lying, child) | zoom-in
TAG: Prince Leo, 9. He is not breathing.

> cathedral | WS hana(shock, pray) + leo(out, lying, child) | zoom-in
NARR [hushed, grave storyteller]: The whole kingdom waits for her miracle. @3.06~03664d34fi888980326998ec004c054650000000344545780997654032345

> cathedral | CU hana(shock>panic, pray, left) | zoom-in
SND: heartbeat
TAG: The Holy Maiden. Or so they think.
HANA (thought) [panicked inner voice, fast, anime heroine freaking out]: A miracle?! I don't HAVE one! @2.25~0689997733554000000000049997766996246h7665000

## TURN
> ward | CU nurse(tired) | fade
SND: quiet
SND: monitor
NARR [hushed, grave storyteller]: An hour ago she was Hana. A nurse, twenty night shifts deep. @4.65~02588hh765444d43443d3400433454320000000079997f543000000002bi99803699988750345550000003432000
TAG: Hana, 26. Who she really is.

> ward | ECU nurse(tired>out) | dark, whiteout
SND: flatline
NARR [hushed, grave storyteller]: She closed her eyes for one second. @3.03~034550525h9997002494478654420000664ccf99978740000087c0344330

> cathedral | ECU hana(out>shock) | flash
SND: choir
SND: gasp +0.2
NARR [hushed, grave storyteller]: And opened them here. In a stranger's body. At a stranger's altar. @6.19~0478850000069920036652445073000000000687543200000004999203056676575000i9443330000000984263002038999875533330000058653023446

## DOWN
> cathedral | WS crowd(shock) | pan-right
CROWD [frightened murmur rising, many voices]: Why does the light not come? @2.14~00e6667ce5000653345564057gf7300336hi0009776

> cathedral | MS knight(glare, guard, left) | tilt, dark
TAG: Captain Rhys. Sworn to the prince's life.
KNIGHT [low, dangerous, fierce young knight holding back fury]: Holy Maiden. He is DYING. @2.66~00445799664446000043400000000358578300009999985420000

> cathedral | CU priest(panic, pray, right) | rumble
PRIEST [pleading, frantic]: Pray, child! Pray HARDER! @2.30~0058999725778776630000000368988764369999687766

## REVERSAL
> cathedral | CU leo(out, lying, child) | zoom-in
SND: quiet
SND: heartbeat
HANA (thought) [the panic stops; quiet, focused, a professional noticing]: No breath. No pulse. ...Wait. @2.61~07998289800000000089g3200fd00000000000g9860200000000

> cathedral | ECU hana(panic>focus) | flash, zoom-in
HANA (thought) [realising, voice hardening with resolve]: I can't pray. But I KNOW this. @2.59~05760339883000358765420000000778999hi986267540000000

> cathedral | WS hana(focus, pump) + leo(out, lying, child) | shake, speedlines
SND: drums
SND: thump
BIG: PUSH!
HANA [shouting orders, breathless, counting hard on each push]: One! Two! Three! FOUR! @3.40~02599764d530000000007hffefb2000000037777653300000000089iiihig532000

> cathedral | MS knight(shock>angry, guard>strike, left) | snap-zoom
SND: sword
KNIGHT [roaring, furious, sword drawn]: Take your HANDS off the prince! @2.30~0498602h964438998766430000c9920880005988740000

> cathedral | CU hana(focus>angry, left) | impact, rumble
SND: thump
HANA [yelling back without stopping, fierce, out of breath]: If I stop, he DIES! @2.35~05700575300477hg000000004654200499899975543003

> cathedral | WS hana(focus, pump) + leo(out, lying, child) | rumble
SND: thump
HANA (thought) [desperate inner voice, begging]: Come on. Come ON. Breathe! @3.53~023044cdee5444300000000034655000efiii876666540000000004678999867334300

## REVEAL
> cathedral | CU leo(out>shock, lying, child) | impact, flash
SND: quiet
SND: cough
BIG: KOFF!

> cathedral | CU hana(shock>smile, left) | godrays, sparkle, zoom-in
SND: miracle
HANA [whisper, tearful relief, laughing breath]: ...there you are. @1.49~036665430000000399999i7776643

> cathedral | WS crowd(shock) | godrays, pan-left
SND: cheer
CROWD [awed gasp swelling into a shout of joy]: He breathes... A MIRACLE! @2.01~0045005555555000000000889009978983057764

> cathedral | MS knight(shock>cry, guard>bow, left) | godrays
KNIGHT [shaken, humbled, voice thick]: Forgive me... Holy Maiden. @1.85~0556379559964b00000000060777778966d34

> cathedral | CU priest(cry>happy, raise, right) | godrays, sparkle
PRIEST [weeping with joy, crying out to heaven]: The goddess has ANSWERED us! @1.65~0843i886760350007997d007377ed0000

> cathedral | CU hana(smile>tired, left) | godrays
HANA (thought) [deadpan inner voice, exhausted, dry comedy]: That was not a miracle. That was CPR. @2.72~0885g8349i997900877443666520000000597e7200753360006667

## CLIFFHANGER
> cathedral | CU leo(tired, lying, child) | zoom-in, dark
SND: quiet
SND: dread
HANA (thought) [slow, a chill creeping in, noticing something wrong]: Blue lips. And his breath smells of bitter almonds. @3.63~0378999768865000000000000000376850249997000068774660008978836770gg666300

> cathedral | ECU hana(tired>shock) | impact, flash
SND: sting
HANA (thought) [horrified whisper]: This was never a curse. It's POISON. @3.16~00650b67289966852606ef876400000000000056200000000cgi99960gi8777

> cathedral | MS priest(smile, right) + hana(shock, left) | dark, zoom-in
PRIEST [warm, gentle, fatherly]: Truly, child. You are blessed. @1.99~02599h652466665430000000cf89980887540000
HANA (thought) [cold dread, barely breathing]: And whoever did it is still in this room. @3.37~00899d2ce89976995399787300000003620000687763058985760024eghh0077530

> black | end | 3.4
SND: quiet
SND: sting
`;
