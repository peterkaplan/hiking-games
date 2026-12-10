# How a manga page makes sense

These rules come from two published pages the producer gave as the standard. Both are from a harem-isekai first chapter, in which the hero's companions dismiss him from the party. Page 2 of 45 sets up the hook and page 4 fills in the backstory. Every book has to meet these rules before the producer sees it.

## What the two pages do

**Page 2, the hook.** Five panels and about 25 words.
1. A wide establishing shot of the town and the castle, with one caption: "In front of the Demon Lord's castle..." It tells you where we are.
2. The hero, cheerful, in mid-sentence ("If this is about the strategy for fighting the Demon Lord—").
3. The hero from behind, facing his three companions, who stand together. It tells you who stands where and who is against whom.
4. The three, with their eyes hidden in shadow. One cuts him off: "Jin." The mood turns.
5. The biggest panel: his white-eyed shock on the left, the three of them on the right, and "I hereby kick you out of the party." That line is the premise.

**Page 4, the backfill.** It only comes once the reader already wants to know why.
- **First-person narration in rectangular boxes**, one narrator. "I am Jin Geist" sits beside his own smiling portrait.
- **Each companion is introduced by a caption next to her picture**, with her role in brackets: "my childhood friend Reki, who received the [Hero] blessing", "[Saint] Yuuri", "Ryushika [Sage]". No one is named without being shown, and no one is shown without being named once.
- **The portraits float without backgrounds or borders.** That marks a summary or memory, not a scene.
- **The time jump back to now has a caption and an establishing shot:** "And finally, we reached the day of the decisive battle", over the castle in lightning.
- **The present scene is shot over his shoulder.** He is dark in the foreground, and the three are grouped across from him. Reki asks: "Do you remember our promise?"
- **His reaction is a close-up.** His eyes are shadowed and he sweats. His thought is set in bold free lettering with no balloon ("I knew this day would come eventually..."); his spoken words are in a small balloon ("...yes, of course").
- **The question is answered on the same page, with a picture.** A flashback panel, darker and toned, shows him kneeling before a priest. Its caption: "When we set out on our journey, we made a pact with a priest." It quotes the promise: "If I become a hindrance, I'll leave the party."

## The rules

1. **Hook first, explanation after.** Page 1 or 2 shows the moment that defines the premise. The backstory comes once the reader wants it.
2. **One narrator, in boxes.** Rectangular captions in one character's voice, in the first person. Narration carries what a picture can't: names, roles, time, the rule of the world. Pictures carry what narration shouldn't: feeling.
3. **Name everyone once, beside their face, with a role.** "I am Hamada Tetsuo. I drive the isekai truck." A character who matters is never only a face.
4. **Three kinds of text that never mix.** Speech goes in ovals with a tail, thought in bold free lettering or a cloud, and narration in boxes. A reader always knows who is talking and whether it is out loud.
5. **Mark every jump in time or place.** A caption ("Dawn. Sakuragi crossing.") plus an establishing shot. Flashbacks look different: darker tone and black gutters. Summaries and introductions float without borders.
6. **Show where everyone is.** Use over-the-shoulder shots and two-shots for who faces whom. Put a person and the place they are in (the driver and his truck, the clerk and her counter) together in one panel before cutting closer. Never leave position to inference.
7. **Answer on the page.** A question a line raises is answered on the same page or the next, and with a picture.
8. **Feeling lives in big faces.** Turning points get close-ups: shadowed eyes for dread, white eyes for shock, sweat for strain. The biggest panel on a page is its most important beat.
9. **Few words per panel, one idea per panel.** A page can carry 90 words if every caption sits beside the picture it explains. It can't carry 20 words that explain nothing in the picture.
10. **The test is a glance.** Look at each page once at phone size and say who, where and what. If you can't, the page is broken, whatever a careful reader could work out.
11. **If it isn't on the page, it doesn't exist.** The reader has only the pages, so the plot, the proposal, the script and the notes count for nothing. A reason that was cut is gone, so cut every line that leans on it too, or move the reason somewhere else. Whoever wrote the book or read its plot can't check whether it makes sense: they fill the gaps without noticing.

## Dialogue economy

Use the fewest words that carry the most story, subtext and feeling, and let the art carry the weight. The producer set this standard.

12. **Let the art speak first.** Cut every line that only describes an action, a feeling or a place the panel already shows: "I picked up the sword" over a picture of him picking it up, or "I was shocked" over white eyes.
13. **The balloon budget.** At most 3 balloons in a panel, and at most about 15 words in a balloon or caption. No text walls, and no balloons overlapping.
14. **Leave dead space.** Compose each panel with an empty area planned for its balloons, so they never cover a face, a hand or the thing the panel is about.
15. **Use silence for pacing.** Replace explanation with a reaction shot, a place, or a beat with no words. At least a fifth of a chapter's panels carry no words at all; sound effects don't count as words.
16. **Subtext over statement.** Characters talk around what they feel, and their face and body say the true thing. "It's not like I'm grateful!" beside a blush says more than "Thank you."
17. **Split across panels.** An explanation that needs more than one balloon is broken over several panels, a beat each, never piled into one frame.
18. **Sound effects in English.** Every sound effect is an English word for a real sound the reader can name at once, placed at its source. Never romanized Japanese. Cut one the picture makes plain.

**This rule and the ledger work together.** When the ledger finds a gap, close it with a picture first: a reaction, an insert of an object, an establishing shot. Use words only where no picture can do it. A gap closed with a caption that explains is a second defect.

`node scripts/lint-pages.cjs <book.ts>` checks the countable parts: balloons per panel, words per balloon and per page, and the share of wordless panels. Clear every warning, or say why it stays. Whether a line only restates the art is the editor's call.

## The reader ledger pass

Run this pass on every book, and again after every cut or rewrite, before the producer sees it. It is not the editor's job and not the writer's. The checker opens only the rendered page images, in order, and no other file about the story.

**What the reader brings: genre tropes and manga grammar, nothing else.** Name each trope the moment you lean on it. For example:
- A truck hitting someone sends them to another world.
- A goddess greets the arrivals.
- They are reborn as a hero or "Chosen One".
- A boss can fire you.
- Boxes are narration, ovals are speech, and bold free lettering is thought.
- White eyes mean shock, and sweat means strain.
- Black gutters and a darker tone mean the past.

Anything that is not a named trope has to be drawn or lettered.

**Walk the book panel by panel and keep four lists**, citing page.panel for every entry:
- **KNOWS:** each new fact, stated as literally as the panel shows it. "A man in a cap sits at a truck's wheel; the box says he is Hamada and drives the isekai truck (2.1)." Never "he feels guilty" unless a panel shows or says it.
- **ASKS:** each question a panel raises, such as "why does he never look at their faces? (3.2)". It stays open until a later panel answers it, and then you mark the panel that did.
- **GUESSED:** anything you had to infer that is neither shown nor a named trope. Each one is a defect.
- **CONTRADICTS:** each place where a picture says one thing and the words say another. Each one is a defect.

**Pass condition:**
- GUESSED and CONTRADICTS are both empty.
- Every ASKS is answered by the last page, except the ones the writer marks as left open on purpose.
- At each turning point, the KNOWS list holds every fact the turn needs. The writer lists those facts before the pass, so the ledger can be checked against them.
