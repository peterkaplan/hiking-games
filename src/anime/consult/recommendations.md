# Consultants' recommendations

Simulated consultation (in the manner of the Slime team; not the company's own words). The agents and their rules are in `.claude/agents/` and `src/anime/consult/playbook.md`.

## Round 1: 10 December 2026, "My Skill Is Only [Repair]?!" chapter 1 and episode 1

Five consultants were asked; two reported. The adaptation supervisor, character designer and lore keeper stopped at the account's weekly usage limit (it resets at 04:00 UTC). Resume them then: their work so far is saved.

### Agreed by both who reported

1. **Lead with a short of about 25 s, built only from existing shots.**
   - Why: the first [Repair] flash lands at 72 s of 89.6 s, and "Restores ANYTHING" at 83 s. Our earlier Reels lost half their strangers by 14 s.
   - The short runs: S-rank window, F-rank window under the laughter, "Throw him out.", coins, slam, rain, the sword falls, YES, VWOOOOM by about 6 s, LEGENDARY, SHING!!, the ANYTHING window, "...Anything?".
   - Record its 7 or so lines (about 250 credits) first. Post the full episode unchanged only once the short earns it.
   - "Each step adapted a version that had already found its readers."
2. **A hook line that sells the twist, not the truck.** "Killed by Mistake…" promises the most familiar opening in the genre. Instead, the producer: "They laughed at my Rank F skill. It fixes ANYTHING."; the composer: "POV: they threw me out for a USELESS skill". The title stays.
3. **[Repair]'s window is the recurring voice.** Fix its wording ("Repair? YES / NO", "Repair complete.") and its sound, make it once, and reuse it in every episode, so viewers learn to wait for it.
4. **Spin-off shorts between episodes.** A goddess "Oopsie" short is cheap: the `white` set and her lines already exist.

### Series composer

5. **Put the castle in the last image.**
   - The editor raised the same point (round 1, D3).
   - No set draws a castle, so "...Anything?" points at an empty street, and the obvious answer is yes. Said toward the castle's lit feast window, it is a threat.
   - This changes the source, so it is the producer's decision.
6. **Plant "original state" in chapter 4.** The mansion's curse is removed: "Curse: not original. Removed." Chapter 6's armor turning to plain iron is then the second use and chapter 7's crown the third. As planned, chapters 6 and 7 win by a trick nothing has set up.
7. **Keep chapter 7's reveal for chapter 7.** Chapter 6's "Her crown is broken" gives away that the Demon Lord is a girl. Use "The crown... is broken." over a black shard.
8. **One royal hook, not two.** Chapters 3 and 4 end on the same hook. End chapter 3 on a cracked crown pulsing on a huge shadow, no face.
9. **Chapter 2 is a plateau** after a legendary sword. Cut the brawl. Open on the crystal ball cracking (the castle ranked him wrong). End on Takeru's holy sword cracking, which sets up chapter 5.
10. **Chapter 7 ends with everything settled.** End on a reversal instead: bells proclaim that the HERO slew the Demon Lord. Takeru takes the credit, and chapter 8 strips it from him.
11. **One short per chapter**, each opening on something breaking. Cut the hot spring and all but one move of the duel. Move Pururu to chapter 4, since chapter 3 already brings in Mimi.

### Franchise producer

12. **Where viewers swipe away in the full cut.**
    - 0–6 s: a name and job in narration, then a phone text to read.
    - 14–27 s: the white void, with no skill seen yet.
    - 54–70 s: doors, toast, bakery, alley and flashback all say the same thing.

    The manga stays word for word; the video may reorder.
13. **A numbered ladder.** End each post on the next broken thing (the crystal ball cracking in the `guild-hall` set) and number the hooks: "Repair #2".
14. **Stop** building sets, monsters and looks for chapters 3–8 until one short is posted.
15. **Gate 5 (three cold readers) costs the most and finds the least.**
    - It needs three fresh readers each round, and a trope-built story passes the retell easily. `src/anime/manga/LIMITS.md` records readers passing a book the producer found unintelligible.
    - Use one reader at real speed, marking the second they'd leave.
    - Add a lint warning when the payoff starts more than 5 s in.
    - Log each posted retention curve in `src/anime/STORY.md`.

## The producer's answer (10 December 2026)

"Worry less about views on Instagram, instead make a GOOD HIGH QUALITY reel."

- **Set aside:** the view-driven items, which are 1 (short first), 2 (hook line), 12 to 14 (swipe points, numbered ladder, stop building) and the retention log in 15.
- **The work now:**
  - the full episode, faithful to the chapter, through every gate;
  - the quality items: 3 ([Repair]'s fixed window wording and sound), and the adaptation, character-design and lore notes once those consultants report.
- **Still open:** 5 (the castle in the last image) changes the source, so it stays as the pages draw it unless the producer says otherwise.

## Open decisions for the producer (before the answer above)

- Short first: make `repair-ep01-short` and record it (about 250 credits) before the full episode (about 1,100)?
- Move the last line to face the castle (a source change, also for the manga's page 24)?
- Take the plan changes for chapters 2–8 (items 6 to 11)?
- Change gate 5 as in item 15?

## Round 2: 10 December 2026, "Is the engine what limits us?"

Asked after the arm fix. Simulated consultation (in the manner of the Slime team; not the company's own words).

### Agreed by both who reported
1. The engine limits the picture, but it is not what holds episode 1 back most. The adaptation supervisor puts it at about 40% engine and 60% adaptation.
2. The script asks the engine for what it does worst. 61 of 74 shots are medium or wide shots of whole figures, and 24 shots are 0.8 s or shorter, too short for a gesture to read: the king's pound is on screen for 0.7 s.
3. Stop hand-coding gestures. Each new one buys less, and the arm session fixed broken drawing rather than acting.
4. Move toward limited animation, the way TV anime spend a budget: dialogue on held close-ups and inserts, camera moves, impact frames, sound words on screen, and real movement saved for a few beats.
5. Not now: rigged VRM models with recorded movement. A large build that fixes neither camera angles nor timing. Decide later, and only for the shots that still fail.
6. Keep the scripts, the gates, the voices, the mix, the windows and effects, and the manga engine.

### Franchise producer
- Restage episode 1 as limited animation in the engine as it is, with no new gesture code. Every dialogue shot becomes a held CU, MCU or insert. Whole figures appear in at most ten shots, each with one big pose. Tighten toward 90 s with the takes already recorded (the voiced cut runs 112 s against a storyboard timed at 89.6 s).
- Get two quotes for a hand-animated [Repair] moment of 3 to 4 s. A human animator is the only option that raises the ceiling.
- AI image-to-video: at most a shot of a place, never of a person.

### Adaptation supervisor
- Teach the page renderer to output each panel at 9:16, in layers (set, figures, effects, balloons, sound words), and cut a motion-manga of chapter 1 from them. Balloons come on in reading order and are held long enough to read.
- Keep the 3D engine for five action beats: the collar grab, the guards dragging him, the shove, the servant dropping the sword, and the cut through the helmet.
- Before any work on recorded movement, add three things to the engine: camera height and angle on figure shots, close-ups of hands, and sitting and kneeling. (Page 1 looks up at the truck, page 6 down on the circle; the screen can't do either.)
- Show both cuts to three cold readers and five simulated viewers, and pick by their rankings.

### Open decisions for the producer
- Which cut to make: the restage in the current engine, the motion-manga from the pages, or both, then let the viewers choose?
- Get quotes for a hand-animated [Repair] moment?

## Round 3: 10 December 2026, "Should we render differently?"

Three prototypes were built and judged against the reference frames: A, compositing on the GPU in WebGL2 shaders; B, the throne room as a three.js 3D set with toon shading; C, Blender (headless, CPU) as the body renderer. Comparison sheets: `out/compare/`.

### Art director
- B moves the frame furthest toward TV anime: a real room, real high and low angles, depth staging. Still pale toon CG until painted.
- A is a small real gain: no white halo round figures, figures take the set's colour, real defocus in front, the doorway backlights.
- C barely changes the picture at viewing size and is 10 to 30 times slower. Reject.
- The gap that remains is in the drawing: painted sets, bodies, faces, line.

### Franchise producer
Simulated consultation (in the manner of the Slime team; not the company's own words).
- Now: a browser per render worker (1.3 to 1.8 times faster, no change on screen) and GPU compositing.
- Later and narrowly: 3D sets for the throne room only. Never: Blender as the renderer.
- Spend the hours on faces and hair, painted set detail and a warmer grade per set, and line weight.

### Decision (the producer, 10 December 2026)
- Every set, in every episode, is 3D from now on: three.js scenes painted with code-made textures, designed light and the background's own line. This goes further than the consultant's advice to limit 3D to the throne room.
- GPU compositing becomes the standard for the cel finish.
- No Blender.
- In parallel: figure shading and line, and anime faces, rebuilt; each stream must pass the art director before it merges.

## Round 4: 11 December 2026, "Is the pacing right? It shouldn't be 1:1"

### Adaptation supervisor
Simulated consultation (in the manner of the Slime team; not the company's own words). Full report, shot list and script: `adaptation-ep01.md`, `repair-ep01-adapted.script.txt`, `repair-ep01-adapted.timing.txt`.
- Verdict: the cut is a transcription. 79 panels became 74 shots in page order; shot length follows word count, so every panel weighs the same. 17 silent beats flash by in under 0.8 s while talk shots run 3 to 4.5 s, and 8 SYSTEM windows leave before they can be read.
- Recommended: about 128 s, 68 shots. The added time goes to reading, holds and reactions; speech drops from 52.1 s to 47.5 s. More than that would be padding or new story.
- The three changes that matter most: the climax (rain out on the YES, a second of silence, a 3 s flash ending on the legendary sword, the window held 3 s); the F rank (a deadpan hold, a frozen court, one snicker in the right voice, then the laugh); reading time for every window.
- Also: the truck hits at 1.0 s; cut the two voice-overs that describe the picture; the tap gets a silence before the SHING; night continuity, ending on the closed castle doors.
- Lines: 0 credits as planned (every spoken line is an existing take). Options: a new line "...I only TAPPED it." (39 credits); the snicker re-made in Takeru's voice (25 credits).
- Engine gaps: a SYSTEM window cannot be delayed within a shot; no hard cut to silence, J-cut or pre-lap; no muffled sound through doors; no super-deformed reactions; no hand inserts; no castle exterior; no truck driving at the lens; no title card, eye-catch or next-episode card.

### Open decisions for the producer
- Move the ending from the daylight street to the closed castle doors at night, and the bakery from a dry daylight street into the rainy alley? Both change the source for continuity.
- The snicker: the Lady's existing take (free), or re-made in Takeru's voice (25 credits)?
- Add the line "...I only TAPPED it." (39 credits)?
