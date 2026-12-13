# The format: what the hit "In this town" videos do

The producer's decision of 13 December 2026: scripts are no longer steered by anyone playing the audience. A story is
written on the structure the hit videos share, measured against their numbers with `scripts/story-meter.cjs`, and
judged by the producer: first on the text, then on the cut. The steps are in `.claude/CLAUDE.md`.

## Where the numbers come from

A public study of the format, the notes of the `laSenu/roblox-in-this-town` project on GitHub (read 13 December 2026):
12 hit videos (0.2 to 5.6 million likes) against 5 weak ones (2 to 40 thousand likes). Its author calls them "strong
tendencies, not laws", the sample is small, and its measure is likes, not views. The format changes every few weeks.

Not pulled: the word-for-word script of the original ("In this town, everybody goes out partying except me", a Roblox
character dribbling a basketball, posted by @larpniverse in November 2026). The sites that print it (meme.com,
meme.fandom.com, oimi.ai, oakgen.ai) are outside this session's network. If the producer pastes a transcript, add it
here and measure it with the meter's `--text`.

## The story, in order

A hit is a whole story, not a moment or a list of odd things. One rule, one hero, escalation, a payoff:

1. **The rule, in the first sentence, said as if normal.** "In this town, ..." or "In this world, ...". Never "this is a story about".
2. **How it works:** one concrete example, with a number.
3. **The stakes:** a small case of the rule and a huge one.
4. **Life under the rule.**
5. **"Except me":** the hero's place in it.
6. **A person we will meet again,** with two or three details that return later.
7. **The problem,** then tries that fail (three is classic), then the last chance.
8. **The big moment, then the twist:** an ending that flips the first sentence or shows what the planted details meant.

It ends on something that asks for a comment or a part two. Names and exact numbers beat vague words. People say
things aloud, in quotes. Every sentence can be shown; one that can't is rewritten or given an insert.

## The numbers

| | Hits | Weak videos |
|---|---|---|
| Length | 56 to 180 s, median about 100 | too short to land, or long with no escalation |
| Narration | 3.5 to 4.7 words a second, a lively storyteller | |
| Longest pause | 0.8 s | |
| First frame | one person big and readable by 1.5 s (11 of 12) | 0 of 5: an empty place, a dark frame, tiny people, an object |
| Shot length | median 1.4 to 2.6 s; no picture still over 3 s | still stretches over 3 s, or cuts for no reason |
| Places | 49 to 83% of cuts stay in the same place | 18 to 33%: a new place almost every cut |
| Close-ups | 10 to 15%, about a third in drama | one face in close-up, sentence after sentence |
| Two or more people in frame | 25 to 60% | one person alone |
| Big shock faces | about 2 a video, kept for the turns | all the time (59% felt "far too traumatic") |
| Faces | a hero with one look, and 1 or 2 partners | 15 new faces in 50 shots |
| Captions | 1 to 3 bold words, low in the frame | |
| Voice level | about -14 to -16 LUFS, music 8 to 12 dB under | |

**The music.** One track runs under the whole video. Looked up on 13 December 2026: the one most of these videos use is
"Numbers" by TEMPOREX, instrumental (the meme wiki names it for the original clip, and YouTube Shorts in the format
credit it); "Pesadillas" by saztt is named under some of the biggest ones by a site that sells a generator, so with
less weight. Neither was heard or fetched here. It is a commercial track: in the mix it is a file the producer brings
(`out/sound/numbers.mp3`, the recipe's `music`), or the post takes it as its sound in the app (`MUSIC=none`).

One visible change per sentence: a cut, a move or a new pose, landing on the word that names it. Hold about a second
after a punchline before cutting. A wide shot sets up a joke; the close-up is for the face that pays it off.

## How our cuts measured (13 December 2026)

| | Words a second | Shots with a shock face | Length |
|---|---|---|---|
| `repair-ep02-town` | 2.1 | 6 of 19 | 50 s |
| `repair-ep03-town` (third rewrite) | 2.4 | 11 of 23 | 52 s |

Both say about half as much per second as the hits, in clipped fragments ("No healer. No Hero."), and neither ends on
a question. That is the measured gap; it is not proof of why a cut failed.
