# Project Context
Ultracite enforces strict type safety, accessibility standards, and consistent code quality for JavaScript/TypeScript projects using Biome's lightning-fast formatter and linter.

## Key Principles
- Zero configuration required
- Subsecond performance
- Maximum type safety
- AI-friendly code generation

## Before Writing Code
1. Analyze existing patterns in the codebase
2. Consider edge cases and error scenarios
3. Follow the rules below strictly
4. Validate accessibility requirements

## Rules

### Accessibility (a11y)
- Don't use `accessKey` attribute on any HTML element.
- Don't set `aria-hidden="true"` on focusable elements.
- Don't add ARIA roles, states, and properties to elements that don't support them.
- Don't use distracting elements like `<marquee>` or `<blink>`.
- Only use the `scope` prop on `<th>` elements.
- Don't assign non-interactive ARIA roles to interactive HTML elements.
- Make sure label elements have text content and are associated with an input.
- Don't assign interactive ARIA roles to non-interactive HTML elements.
- Don't assign `tabIndex` to non-interactive HTML elements.
- Don't use positive integers for `tabIndex` property.
- Don't include "image", "picture", or "photo" in img alt prop.
- Don't use explicit role property that's the same as the implicit/default role.
- Make static elements with click handlers use a valid role attribute.
- Always include a `title` element for SVG elements.
- Give all elements requiring alt text meaningful information for screen readers.
- Make sure anchors have content that's accessible to screen readers.
- Assign `tabIndex` to non-interactive HTML elements with `aria-activedescendant`.
- Include all required ARIA attributes for elements with ARIA roles.
- Make sure ARIA properties are valid for the element's supported roles.
- Always include a `type` attribute for button elements.
- Make elements with interactive roles and handlers focusable.
- Give heading elements content that's accessible to screen readers (not hidden with `aria-hidden`).
- Always include a `lang` attribute on the html element.
- Always include a `title` attribute for iframe elements.
- Accompany `onClick` with at least one of: `onKeyUp`, `onKeyDown`, or `onKeyPress`.
- Accompany `onMouseOver`/`onMouseOut` with `onFocus`/`onBlur`.
- Include caption tracks for audio and video elements.
- Use semantic elements instead of role attributes in JSX.
- Make sure all anchors are valid and navigable.
- Ensure all ARIA properties (`aria-*`) are valid.
- Use valid, non-abstract ARIA roles for elements with ARIA roles.
- Use valid ARIA state and property values.
- Use valid values for the `autocomplete` attribute on input elements.
- Use correct ISO language/country codes for the `lang` attribute.

### Code Complexity and Quality
- Don't use consecutive spaces in regular expression literals.
- Don't use the `arguments` object.
- Don't use primitive type aliases or misleading types.
- Don't use the comma operator.
- Don't use empty type parameters in type aliases and interfaces.
- Don't write functions that exceed a given Cognitive Complexity score.
- Don't nest describe() blocks too deeply in test files.
- Don't use unnecessary boolean casts.
- Don't use unnecessary callbacks with flatMap.
- Use for...of statements instead of Array.forEach.
- Don't create classes that only have static members (like a static namespace).
- Don't use this and super in static contexts.
- Don't use unnecessary catch clauses.
- Don't use unnecessary constructors.
- Don't use unnecessary continue statements.
- Don't export empty modules that don't change anything.
- Don't use unnecessary escape sequences in regular expression literals.
- Don't use unnecessary fragments.
- Don't use unnecessary labels.
- Don't use unnecessary nested block statements.
- Don't rename imports, exports, and destructured assignments to the same name.
- Don't use unnecessary string or template literal concatenation.
- Don't use String.raw in template literals when there are no escape sequences.
- Don't use useless case statements in switch statements.
- Don't use ternary operators when simpler alternatives exist.
- Don't use useless `this` aliasing.
- Don't use any or unknown as type constraints.
- Don't initialize variables to undefined.
- Don't use the void operators (they're not familiar).
- Use arrow functions instead of function expressions.
- Use Date.now() to get milliseconds since the Unix Epoch.
- Use .flatMap() instead of map().flat() when possible.
- Use literal property access instead of computed property access.
- Don't use parseInt() or Number.parseInt() when binary, octal, or hexadecimal literals work.
- Use concise optional chaining instead of chained logical expressions.
- Use regular expression literals instead of the RegExp constructor when possible.
- Don't use number literal object member names that aren't base 10 or use underscore separators.
- Remove redundant terms from logical expressions.
- Use while loops instead of for loops when you don't need initializer and update expressions.
- Don't pass children as props.
- Don't reassign const variables.
- Don't use constant expressions in conditions.
- Don't use `Math.min` and `Math.max` to clamp values when the result is constant.
- Don't return a value from a constructor.
- Don't use empty character classes in regular expression literals.
- Don't use empty destructuring patterns.
- Don't call global object properties as functions.
- Don't declare functions and vars that are accessible outside their block.
- Make sure builtins are correctly instantiated.
- Don't use super() incorrectly inside classes. Also check that super() is called in classes that extend other constructors.
- Don't use variables and function parameters before they're declared.
- Don't use 8 and 9 escape sequences in string literals.
- Don't use literal numbers that lose precision.

### React and JSX Best Practices
- Don't use the return value of React.render.
- Make sure all dependencies are correctly specified in React hooks.
- Make sure all React hooks are called from the top level of component functions.
- Don't forget key props in iterators and collection literals.
- Don't destructure props inside JSX components in Solid projects.
- Don't define React components inside other components.
- Don't use event handlers on non-interactive elements.
- Don't assign to React component props.
- Don't use both `children` and `dangerouslySetInnerHTML` props on the same element.
- Don't use dangerous JSX props.
- Don't use Array index in keys.
- Don't insert comments as text nodes.
- Don't assign JSX properties multiple times.
- Don't add extra closing tags for components without children.
- Use `<>...</>` instead of `<Fragment>...</Fragment>`.
- Watch out for possible "wrong" semicolons inside JSX elements.

### Correctness and Safety
- Don't assign a value to itself.
- Don't return a value from a setter.
- Don't compare expressions that modify string case with non-compliant values.
- Don't use lexical declarations in switch clauses.
- Don't use variables that haven't been declared in the document.
- Don't write unreachable code.
- Make sure super() is called exactly once on every code path in a class constructor before this is accessed if the class has a superclass.
- Don't use control flow statements in finally blocks.
- Don't use optional chaining where undefined values aren't allowed.
- Don't have unused function parameters.
- Don't have unused imports.
- Don't have unused labels.
- Don't have unused private class members.
- Don't have unused variables.
- Make sure void (self-closing) elements don't have children.
- Don't return a value from a function with the return type 'void'
- Use isNaN() when checking for NaN.
- Make sure "for" loop update clauses move the counter in the right direction.
- Make sure typeof expressions are compared to valid values.
- Make sure generator functions contain yield.
- Don't use await inside loops.
- Don't use bitwise operators.
- Don't use expressions where the operation doesn't change the value.
- Make sure Promise-like statements are handled appropriately.
- Don't use __dirname and __filename in the global scope.
- Prevent import cycles.
- Don't use configured elements.
- Don't hardcode sensitive data like API keys and tokens.
- Don't let variable declarations shadow variables from outer scopes.
- Don't use the TypeScript directive @ts-ignore.
- Prevent duplicate polyfills from Polyfill.io.
- Don't use useless backreferences in regular expressions that always match empty strings.
- Don't use unnecessary escapes in string literals.
- Don't use useless undefined.
- Make sure getters and setters for the same property are next to each other in class and object definitions.
- Make sure object literals are declared consistently (defaults to explicit definitions).
- Use static Response methods instead of new Response() constructor when possible.
- Make sure switch-case statements are exhaustive.
- Make sure the `preconnect` attribute is used when using Google Fonts.
- Use `Array#{indexOf,lastIndexOf}()` instead of `Array#{findIndex,findLastIndex}()` when looking for the index of an item.
- Make sure iterable callbacks return consistent values.
- Use `with { type: "json" }` for JSON module imports.
- Use numeric separators in numeric literals.
- Use object spread instead of `Object.assign()` when constructing new objects.
- Always use the radix argument when using `parseInt()`.
- Make sure JSDoc comment lines start with a single asterisk, except for the first one.
- Include a description parameter for `Symbol()`.
- Don't use spread (`...`) syntax on accumulators.
- Don't use the `delete` operator.
- Don't access namespace imports dynamically.
- Don't use namespace imports.
- Declare regex literals at the top level.
- Don't use `target="_blank"` without `rel="noopener"`.

### TypeScript Best Practices
- Don't use TypeScript enums.
- Don't export imported variables.
- Don't add type annotations to variables, parameters, and class properties that are initialized with literal expressions.
- Don't use TypeScript namespaces.
- Don't use non-null assertions with the `!` postfix operator.
- Don't use parameter properties in class constructors.
- Don't use user-defined types.
- Use `as const` instead of literal types and type annotations.
- Use either `T[]` or `Array<T>` consistently.
- Initialize each enum member value explicitly.
- Use `export type` for types.
- Use `import type` for types.
- Make sure all enum members are literal values.
- Don't use TypeScript const enum.
- Don't declare empty interfaces.
- Don't let variables evolve into any type through reassignments.
- Don't use the any type.
- Don't misuse the non-null assertion operator (!) in TypeScript files.
- Don't use implicit any type on variable declarations.
- Don't merge interfaces and classes unsafely.
- Don't use overload signatures that aren't next to each other.
- Use the namespace keyword instead of the module keyword to declare TypeScript namespaces.

### Style and Consistency
- Don't use global `eval()`.
- Don't use callbacks in asynchronous tests and hooks.
- Don't use negation in `if` statements that have `else` clauses.
- Don't use nested ternary expressions.
- Don't reassign function parameters.
- This rule lets you specify global variable names you don't want to use in your application.
- Don't use specified modules when loaded by import or require.
- Don't use constants whose value is the upper-case version of their name.
- Use `String.slice()` instead of `String.substr()` and `String.substring()`.
- Don't use template literals if you don't need interpolation or special-character handling.
- Don't use `else` blocks when the `if` block breaks early.
- Don't use yoda expressions.
- Don't use Array constructors.
- Use `at()` instead of integer index access.
- Follow curly brace conventions.
- Use `else if` instead of nested `if` statements in `else` clauses.
- Use single `if` statements instead of nested `if` clauses.
- Use `new` for all builtins except `String`, `Number`, and `Boolean`.
- Use consistent accessibility modifiers on class properties and methods.
- Use `const` declarations for variables that are only assigned once.
- Put default function parameters and optional function parameters last.
- Include a `default` clause in switch statements.
- Use the `**` operator instead of `Math.pow`.
- Use `for-of` loops when you need the index to extract an item from the iterated array.
- Use `node:assert/strict` over `node:assert`.
- Use the `node:` protocol for Node.js builtin modules.
- Use Number properties instead of global ones.
- Use assignment operator shorthand where possible.
- Use function types instead of object types with call signatures.
- Use template literals over string concatenation.
- Use `new` when throwing an error.
- Don't throw non-Error values.
- Use `String.trimStart()` and `String.trimEnd()` over `String.trimLeft()` and `String.trimRight()`.
- Use standard constants instead of approximated literals.
- Don't assign values in expressions.
- Don't use async functions as Promise executors.
- Don't reassign exceptions in catch clauses.
- Don't reassign class members.
- Don't compare against -0.
- Don't use labeled statements that aren't loops.
- Don't use void type outside of generic or return types.
- Don't use console.
- Don't use control characters and escape sequences that match control characters in regular expression literals.
- Don't use debugger.
- Don't assign directly to document.cookie.
- Use `===` and `!==`.
- Don't use duplicate case labels.
- Don't use duplicate class members.
- Don't use duplicate conditions in if-else-if chains.
- Don't use two keys with the same name inside objects.
- Don't use duplicate function parameter names.
- Don't have duplicate hooks in describe blocks.
- Don't use empty block statements and static blocks.
- Don't let switch clauses fall through.
- Don't reassign function declarations.
- Don't allow assignments to native objects and read-only global variables.
- Use Number.isFinite instead of global isFinite.
- Use Number.isNaN instead of global isNaN.
- Don't assign to imported bindings.
- Don't use irregular whitespace characters.
- Don't use labels that share a name with a variable.
- Don't use characters made with multiple code points in character class syntax.
- Make sure to use new and constructor properly.
- Don't use shorthand assign when the variable appears on both sides.
- Don't use octal escape sequences in string literals.
- Don't use Object.prototype builtins directly.
- Don't redeclare variables, functions, classes, and types in the same scope.
- Don't have redundant "use strict".
- Don't compare things where both sides are exactly the same.
- Don't let identifiers shadow restricted names.
- Don't use sparse arrays (arrays with holes).
- Don't use template literal placeholder syntax in regular strings.
- Don't use the then property.
- Don't use unsafe negation.
- Don't use var.
- Don't use with statements in non-strict contexts.
- Make sure async functions actually use await.
- Make sure default clauses in switch statements come last.
- Make sure to pass a message value when creating a built-in error.
- Make sure get methods always return a value.
- Use a recommended display strategy with Google Fonts.
- Make sure for-in loops include an if statement.
- Use Array.isArray() instead of instanceof Array.
- Make sure to use the digits argument with Number#toFixed().
- Make sure to use the "use strict" directive in script files.

### Next.js Specific Rules
- Don't use `<img>` elements in Next.js projects.
- Don't use `<head>` elements in Next.js projects.
- Don't import next/document outside of pages/_document.jsx in Next.js projects.
- Don't use the next/head module in pages/_document.js on Next.js projects.

### Testing Best Practices
- Don't use export or module.exports in test files.
- Don't use focused tests.
- Make sure the assertion function, like expect, is placed inside an it() function call.
- Don't use disabled tests.

## Common Tasks
- `npx ultracite init` - Initialize Ultracite in your project
- `npx ultracite format` - Format and fix code automatically
- `npx ultracite lint` - Check for issues without fixing

## Example: Error Handling
```typescript
// ✅ Good: Comprehensive error handling
try {
  const result = await fetchData();
  return { success: true, data: result };
} catch (error) {
  console.error('API call failed:', error);
  return { success: false, error: error.message };
}

// ❌ Bad: Swallowing errors
try {
  return await fetchData();
} catch (e) {
  console.log(e);
}
```
# Anime episodes: measured against the hits, judged by the producer

The producer's decision of 13 December 2026, after three rewrites of episode 3 steered by subagents playing first-time viewers still sounded terrible: the reader concept is gone. Nobody plays the audience, a reader or a judge of the story. A story is written on the structure the hit videos share, measured against their numbers by a tool, and judged by one person, the producer: first on the text, which takes a minute to read, then on the cut. Any new or changed script under `src/anime/episodes/` goes through the steps below in order, and the final message says which ran and what they found. The structure, the numbers and where they come from are in `src/anime/FORMAT.md`. What is true in each series lives in `src/anime/STORY.md`, kept short (see the rules after the steps).

**The format is a told story.** The hero tells it in the first person (`KAI (v.o.): ...`, his mouth shut) the way the hit videos are told: a storyteller who does not stop, 3.5 to 4.7 words a second, in whole sentences with names and exact numbers, not clipped fragments and quips. It opens on the world's rule said as if normal ("In this world, ..."), shows how the rule works with a number, puts the hero outside it ("Except me."), gives him a problem and tries that fail, and ends by flipping the first sentence, on a question. The other characters' lines are said aloud, short, in their own voices. Every sentence is one picture changing: a cut, a move or a new pose. A video runs 60 to 120 seconds, opens on one person big in the frame with the first line already up (`OPEN: hot`), and is written with `PACE: tight`, `SUBS: reel` and `JUICE: on`.

**Say everything that happens** (the producer's note of 12 December 2026): nothing happens on screen that nobody says. Before someone does a thing, a character asks for it or says what it is for ("Please put your hand on the Skill Orb. It will measure your skill."). A window that comes up is read out in full by whoever sees it, in their own words ("My skill is... Repair? Rank F?!"). An instruction or a reason is said whole, never in shorthand ("Go sign up as an adventurer", not "Go get ranked"). A crack, a flash or a cut to the past is named by a line as it happens or just before. People, places and things are called by their full names when they first matter in each video (Miss Sarah, the guild receptionist; the Adventurers' Guild; the Skill Orb), and a window uses the same name as the lines; never assume the viewer saw an earlier video.

1. **Story** (the writer, 20 minutes): the whole video as plain text in `src/anime/stories/<name>.txt`, one sentence a line, a line in quotes for anything said aloud, on the eight steps in FORMAT.md. Written only from what the engine already draws (the sets, looks, props, moves and effects in the reference below and in `src/anime/engine/vocab.ts`); if a sentence can't be shown, change the sentence. A hero and one or two partners, two or three places, one big effect.
2. **Measure the text** (free, seconds): `node scripts/story-meter.cjs --text=src/anime/stories/<name>.txt`. Clear every MISS or say why it stays.
3. **The producer's yes.** Show the story text in the conversation, with its length, its places and faces, and the details planted early that come back. Nothing is recorded, staged or rendered before the yes, unless the producer has said to go straight through for this video.
4. **Script** (30 minutes): cut the shots to the sentences, one line a shot, in the script language. Big shock faces are kept for the two or three turns; people share the frame in a quarter to a half of the shots; a close-up is for the face that pays a moment off.
5. **Timed cut** (20 minutes, free): `VOICE_ENGINE=local node scripts/voice.cjs record` (`VOICE_SPEED=1.3` or so brings the offline voice up to the hits' pace), `node scripts/lint-episode.cjs`, `npm run staging-check`, `npm run render`, `voice.cjs mix` with the sounds already in `out/sound/`, then `EPISODE=<name> node scripts/story-meter.cjs` on the cut. Clear every MISS and every lint warning or say why it stays.
6. **Look at it** (20 minutes): frames from the finished file, every shot, by eye (`npm run flip` for the shots that move). A broken picture is fixed in the script.
7. **The producer watches the free local-voice cut.** Only after that, and with their sign-off for the spend, are the voices recorded on ElevenLabs; then `voice.cjs mix` and `voice.cjs report`, which must print MIX OK (every line at least 10 dB over the music, about -14 LUFS, no clipping, no dead air).
8. Tell the user plainly what was checked by eye, what was only measured, and what was not checked. Nobody in this pipeline can hear: say so every time, and never describe how the mix or a voice sounds.

ElevenLabs credits are spent only with the producer's sign-off for that spend, asked for and given in the conversation with the cost shown first (`node scripts/voice.cjs cost`); an old or general go-ahead does not count. `voice.cjs` refuses to call ElevenLabs unless run with `ELEVENLABS_SIGNED_OFF=1`; set that only after the sign-off. How voices are recorded there is what the producer picked from the auditions (`scripts/audition.cjs`, which also needs `AUDITION_CAP=<credits>`; `node scripts/audition.cjs page` writes `out/audition/index.html` and `reel.mp4`): the `eleven_v4` model at stability 0.5, directions written as tags (`[shouting; furious]`, with `| words as sent | stability` for a run-up, pushed punctuation or a looser take), and `voice.cjs adopt "<words of the line>" take.mp3` keeps a take the producer chose. An episode can carry its own recipe in `RECIPES` in `scripts/voice.cjs` (who voices whom, a playback speed, narration read plain with no tags): `repair-ep03-town` is the producer's recipe from the hit videos, the Adam voice for the narration, played 1.3 times as fast with the pitch rising with it (`VOICE_TEMPO` changes it without recording again). A recipe's `music` (or `MUSIC=name` for one mix) lays one track under the whole video in place of the script's own music beds, the single sounds staying: `numbers` is the track the "In this town" videos use ("Numbers" by TEMPOREX, instrumental), a file the producer brings to `out/sound/numbers.mp3`, never generated and never committed; without the file the script's beds play. `MUSIC=none` mixes with no music, for a post that takes its sound in the app. Two takes of one send differ, so a line that disappoints is worth one more take before its direction is rewritten. What the account's key allows (December 2026): `eleven_v4` answers; designing a voice, reading the credit balance and listing models are refused.

Rules for the process:
- **No subagent plays a viewer, a reader, an editor or a judge of the story.** The meter counts, and the producer judges. The `art-director` still checks a change of look (`npm run lookdev`; `npm run charsheet -- --looks=a,b` for a costume), and consultants advise when asked.
- **The meter gives no opinion.** A row is a count beside the range the hits sit in. Passing every row does not make a story good; missing one is a known difference from what works, so it is fixed or explained.
- **The engine is frozen while a video is being made.** Drawing, staging and sets are not touched during steps 1 to 7, except for a defect seen in the finished frames that only the engine can fix; then fix that one thing.
- **No new permanent rule for every defect.** A defect is fixed in the script. A note goes into STORY.md only if it will matter to every later video, and adding one means removing one: STORY.md stays at about a page per series.
- No manga chapter drawn before its episode, no new set for one video (reuse a set), and consultants only when planning an arc or adding a character.
- Choosing between ideas: write each as a story text (step 1), measure each (step 2), and show the producer the texts side by side. The producer picks.

Consultants (also in `.claude/agents/`) advise; they are not steps and never edit story files unless asked: `series-composer` (arcs, and where each episode ends), `lore-keeper` (skill and world rules, and the rules ledger), `adaptation-supervisor` (page to screen), `character-designer` (telling the cast apart, appeal), `franchise-producer` (hook, retention, where the effort and credits go). Their recommendations are collected in `src/anime/consult/recommendations.md`; how they speak for the Slime team is in `src/anime/consult/playbook.md`.


Every tool takes `EPISODE=name` (names are in `src/anime/episodes/index.ts`; the default is `ep01`), for example `EPISODE=ep01-short npm run storyboard`. Anything but `ep01` writes its sheets into `out/<name>/` and its video to `out/<name>-voiced.mp4`. Before rewording any spoken line run `node scripts/voice.cjs cost`: each take costs credits and the account can run out mid-episode.

The house style for commits, secrets and pushes elsewhere in this file still applies.

The finish is separate from the drawing: a script's `STYLE:` header picks one of `cel`, `print`, `ink` or `wash` (`src/anime/render/style.ts`), which reprints the same shapes with different inks. `cel` is the house finish, the producer's decision of December 2026: full colour, figures shaded in two tones with a fine coloured line, composited on the GPU, standing in painted 3D sets (`src/anime/render/set3d/`). Every set of every episode is a 3D set. `print` (the set in one ink the colour of the scene's mood, figures in indigo and cream, red only as a spot) stays for episodes already finished in it, until they are next reworked. A change of finish is a change of look, so it goes back to the art director.

## Engine reference

What the script language and the renderer already do. Write from it; do not extend it while a video is being made.

Staging is part of the script, and a figure on the centre line is a choice, not the default. A lone figure sits off-centre with the open frame in front of it (`front` centres it on purpose), and in a room set a closer framing shows the piece of room where that figure stands: someone facing right stands at the left of the room. Subject flags place people: `@l`, `@c`, `@r` are marks across the room (a wide shot stands the figure on its mark); `near` and `far` stage a shot of two or more in depth on one floor; `fg` is a figure seen from behind in a bottom corner, darkened, that the shot is seen past. Shots where hands must meet (a slap, a grab) stay flat two-shots. `crowd(panic, reach)` is a crowd running for the door. The code is `placeSubjects` and `setViewOf` in `src/anime/engine/layout.ts`; the fix pass judges it.

In the cel finish the same flags stand people in the room before any lens is chosen (`src/anime/engine/blocking.ts`): each figure gets a place on the set's floor in metres, as far from the next as their bodies need (each look's width measured from its 3D costume: sleeves, gown, cape, hair) plus the air of people talking, and keeps that place from shot to shot of a scene until a move carries it. The marks place whoever is new to the scene; after that the scene's blocking wins. A grab or a collar stands the grabber at arm's length; `lunge`, `loom` and `advance` travel toward the other and stop at their body; `recoil`, `back`, `stagger` and `cower` step away. The lens (`src/anime/engine/camera.ts`) then frames them: a two-shot as near as the framing's size and the tall frame allow, over where their moves take them; a `fg` shoulder from behind it, the shoulder cheated toward the lens for that shot only; a wide shot that looks down the line two people stand on turns them, for that shot only, to stand across it, and a wide from the other end of the room keeps the marks' left-to-right order the same way; someone written `near` or `far` who already stands in the scene is moved along the lens's line, for that shot only, to that depth. A group seen past a shoulder stands clear of it. A figure alone keeps the 2D staging's frame. `npm run staging-check` (with `EPISODE=`, `--shots=`) prints, shot by shot, where everyone stands, the clear gap between every two bodies in px (negative is overlap), whether contact is meant, each jump across a cut, every cheat, and how far a grabbing hand is from where it should land; run it after any change to staging. `STAGING=old` with any tool draws the cel finish with the lens stood for the 2D layout as before. Target points on a placed figure (head, collar, chest, shoulders, hands, waist), in the world and the frame, with its depth, come from `targetsOf` in `camera.ts`.

Movement is part of the script too. A subject is a chain of faces and gestures of any length (`rin(shock>focus>cry, idle>reach>text)`), moves from `MOVES` in `src/anime/engine/vocab.ts` (`enter-l`, `exit-r`, `run`, `lunge`, `recoil`, `stagger`, `advance`, `back`, `loom`, `cower`, `hop`, `nod`, `turn`, `tremble`, `struggle`, `pant`, `flee`, `approach`, `away`), and things in its hands from `PROPS` (`phone`, `ring`, `paper`, `letter`; `takes-phone` on one figure and `loses-phone` on another hands it across; `drops-`). A stage of a chain, a move and an effect that lands at a moment can each be given its second: `cold@1.2`, `lunge@1.2`, `impact@1.2`, `shut@0.4`. Without one, a two-stage chain and the moves marked (turn) land on the shot's last spoken line. A first gesture written `raise@0` is already struck at the cut, for one carried over from the shot before; a thing already in a hand stays where it was across a cut without being told. A figure with a free hand gestures as it speaks, and a fast move smears; neither is written. Camera moves beyond the old ones: `handheld`, `punch-in`, `rise`, `follow`, `whip`. On the `doors` set, `shut@t` slams them, `closed` keeps them shut and `ajar` leaves a gap someone in `silhouette` is seen through, fingers on the leaf. The code is `stageAt`, `propsAt` and `cameraOf` in `src/anime/engine/stage.ts`, which both renderers draw from; held things are drawn in `src/anime/render/props.ts`.

Hands land where they are aimed, in the cel finish's 3D sets. `collar`, `grab` and `push` put the hand on the figure it plays to (the collar, the upper arm, the chest, or the shoulders of someone on the floor, the trunk bowing and the knees bending to reach), and someone taken by the collar is pulled toward the hand. A `point` aims the finger at the face, and thrown with a `lunge` it puts the fingertip on the brow while the brow is within reach: the one lunging follows the one who backs off it, by a step and a lean, so the finger stays on. A hand going for someone goes out on a bent arm and straightens as the gesture lands. A `push` at someone on the floor bows over one arm, the other swung back; the hand lands on a bent arm and straightens as the one shoved is thrown. In the cel finish a `loom` leans the trunk over the other one, chin down. A thing let go (`drops-`, `loses-`) that someone `takes-` in the next shot falls on out of the frame, and drops into their hand there. There is nothing new to write. The code is `src/anime/engine/reach.ts`, and `npm run staging-check` prints how far each hand is from where it should land.

The cel finish also acts the blocking out, with nothing new to write. Two who play to each other turn their bodies to each other (cheated at most about 20 degrees to the lens), their heads further and their eyes onto the other's face; someone whose partner stands behind them as the lens sees it turns their back (but someone at the end of a row or an arc, playing to the one beside them a little upstage, is cheated out to three-quarter instead), except someone held from behind (a `grab`, a `collar`), who pulls away from the grip facing the way they faced, and someone `fg`. A hand thrown with a `lunge` is drawn back by the ribs while the body winds back and goes out with the drive, landing as the feet do; a `collar` or a `grab` hauls back once it has hold, and the one held is pulled in (a `collar` taken with a `lunge` yanks them a stumbling step in, so the hold is face to face; a `grab` takes the arm on the side the hand comes from); a `push` lands, then throws the one shoved half a metre and more back in under a third of a second while the one who threw it steps after it and straightens; a `recoil` gives at the waist and the knees; a held figure that `struggle`s twists its chest from side to side. Someone in a doorway pushed out of it is shoved through the gap, and doors with `shut@t` are driven shut by the hands of the one in `silhouette`. Three or more stand in a shallow arc, staggered in depth, and a court beside a throne keeps clear of whoever sits on it. A `near` pair seen past by the lens frames the far speaker small between them, and that speaker's balloon sits beside his own head. A thing let go in one shot (`drops-`, or thrown from a `reach`, `offer` or `thrust`) leaves the frame the way it was thrown and comes into the next one falling, into a hand that `takes-` it or onto the floor at the feet of whoever it was thrown at; whoever `takes-` it later in the scene bends (or, kneeling, bows over a hand braced on the thigh) and picks it up where it lies. A figure leaving the frame turns behind the cut, not in it, and a fast move smears for one or two opaque frames. In the wireframe, a cel shot in a 3D set is drawn from where the blocking stands everyone, with a red tick at each figure's hips for the way it faces. `npm run staging-check` also fails a hand that lands on an arm straighter than 150 degrees at the elbow, an eye line more than 10 degrees off the other's face, and a figure that jumps more than half a metre across a cut with no move to carry it.

More of the same, also unwritten, in the cel finish only. A two-shot of two who play to each other with no hands meeting and no `lunge` is slanted 20 to 35 degrees off square to their line, so that one stands about half a metre nearer the lens: the one not heard last, or on the reverse of the pair's last shot together in the scene (a slant, `near`/`far`, or a shoulder seen past), the other one. Two who play to each other off the scene's line (a shove out of a doorway) get a lens square to the line through them, so the one written `right` is on the left facing in; whoever shoves someone out of a doorway stands just inside it, the one shoved a step out and to the side their mark gives (a shove at someone on the floor stops at their feet), and the shoving arm falls to hang once the blow has landed. A `reach` goes out toward the other's face and stops short of it. A finger driven onto the brow snaps the head back. Someone taken by the `collar` goes for the fist with both hands and wrenches at it. A `recoil` is a half step, eased in and out over six frames. The lens pans after a cast that lunges or is driven back and keeps every head within 15-85% of the width. A finger that stops short stays clear of the face by 2.2 times that figure's head radius or twice the pointer's own, whichever is more, so a point at someone small and far reads as a point across the room. A guard who `grab`s stands beside and a little behind the one he holds, square to him and not cheated to the lens, one hand on the upper arm and one round the forearm; the one held has his arms pinned at his sides, a little back, and `struggle` drives them against the grips through the shoulders while the chest twists and the trunk heaves. Someone staged `fg` with no posture written keeps the one they had in the shot before (on the floor, kneeling, sat), and a shoulder seen past sitting or kneeling puts the lens down at their head, looking up; past a court in a wide shot that shoulder's head stands well in from the frame's side, so its crown reads. Someone staged `far` stands whole inside the feeds' side crop. A foot down on the floor stands flat on a blunt shoe, and each sole has a hard dark shadow of its own. A thing thrown down lands clear of everyone's feet (a seated figure's feet stand out in front of the seat), in front of whoever it lies near and whole in the frame of the shot it falls in and of the shot where it is taken up; whoever `takes-` it then goes to it, on their feet or their knees, until it is within reach, bows (on the knees deep, the weight forward) and turns the chest toward it as the hand goes down. In a shot whose doors `shut@t`, the one in `silhouette` who drives them shut is his own posed figure against the light (a guard's helmet reads), drawn in the middle of the gap with his palms flat on the leaves' edges until they meet; the storyboard and lookdev take the still just before they shut, and once they are shut he is hidden by the doors. `npm run staging-check` also measures the drawn picture (the pixel test: each hand held on someone against the other's drawn body, failing past 4 px; `--no-pixels` skips it, `--pixel-crops=dir` saves what it measured) and, where someone lunges or is driven back, prints a `frame` line for how far across the frame each head goes.

A storyboard frame cannot show a move. `npm run flip` prints each shot in which a figure moves as a row of frames (`-- --shots=20-25 --frames=8 --scale=0.4 --mode=wire`, or `--text=file` for a script that is not an episode yet) into `out/<name>/flip-N.png`; look at the strips with the storyboard. The wireframe draws a red arrow where a figure travels and lists each figure's moves along the bottom. The lint counts shots in which a figure holds one drawing: clear that warning by giving the figure something to do, not by adding a camera move.

The fantasy series' magic moves on video too (`src/anime/render/spell.ts`, drawn from the manga page's own `src/anime/page/magic.ts` and `object.ts`). `magic-circle` is a ring of runes on the floor under the figures, turning slowly, with a pillar of light standing on it; `magic-circle@t` lights it at t, the rings drawing outward and the pillar shooting up, and the figures fade in inside it, so a summoning is one word. `magic-circle-air` stands the ring behind the lead's head. `repair` (or `repair@t`; untimed it strikes 0.35 s in) is the [Repair] flash, centred on the sword in the lead's hand: a white strike, rays, rings and sparkles, and at 1.15 s a second flash out of which a `sword-broken` in that hand is a `sword-legendary`. `slash@t` sweeps a white crescent across the frame; `red-sky` turns the sky of an outdoor set red. A shot can be an object insert, one thing on a surface framed big with a slow push in, written as the page writes it in its own `|` part: `> alley-rain | CU | repair@0.4 | object=sword-broken on=junk time=night` (the kinds and surfaces are PAGES.md's; `sword-broken:whole` frames the whole broken sword). With `repair` the flash strikes at the break, its light spreads from there and runs up the blade to the point, and the sword comes out legendary. A plain `SYSTEM:` on an insert is written on the thing; `SYSTEM (status): Title / row / row` is the game's status window, a black title bar over ruled rows, popping in with a scale-up and a glint, kept off faces, and `voice.cjs mix` cues a DING under it by itself (`ding`, made on this machine). `npm run flip` also prints every shot in which one of these plays.

The open country and its monsters (the producer's brief for episode 4, December 2026, which lifted the freeze to build them). Two sets, `meadow` (the slime meadow under the town wall: grass and flowers, a worn track, a fence, the SLIME MEADOW sign) and `dragon-road` (the mountain road: a ledge under a cliff, a rope rail over a sea of cloud, pines, the range all round; `cracked` breaks the road and `burning` scorches and lights it, both written as effects), built in `src/anime/render/set3d/wilds.ts`. The dragon is not one of the cast: it is written in a shot's effects and stands behind whoever is in the shot (`src/anime/engine/dragon.ts` acts it, `src/anime/render/dragon.ts` draws it). `dragon` stands it there at the framing's size (a wide shot shows all of it at the right, a medium shot or a close one with someone in it brings its head down over them from the right, a close shot of nobody is its face); `dragon-whole`, `dragon-loom`, `dragon-face` and `dragon-below` (its head coming up from the bottom of the frame at someone in the air) say which. What it does is timed like any effect: `dragon-lands@t`, `dragon-roar@t`, `dragon-flinch@t`, `dragon-tail@t` (its tail across the whole frame, in front of everyone), `dragon-fire@t` (at the lead, or the ground with nobody there), `fire-cut@t` (the fire parts either side of the lead), `dragon-jaws@t`, `dragon-falls@t`, `dragon-down`, `dragon-meek` (sorry for itself, a plaster on one wing, beside whoever it has come to), and `sky-cut@t`, one cut across the whole sky that the dragon comes apart along. `nodragon` is the mountain road without it; under `red-sky` it is near black with a rim of fire. A slime (the look `slime`) is a blob with a face, acted in `src/anime/engine/slime.ts`: `tackle@t` leaps into the chest of whoever it plays to, `perch@t` lands on their head and stays (`perch` alone sits there from the cut), and a thing it `takes-` is swallowed and seen dissolving inside it. The look `ogre` is half as big again as a man. Three moves for a fight: `leap@t` (springs up and on, still rising at the cut), `aloft` (in the air for the whole shot, legs split) and `flung@t` (thrown back across the frame). A slime beside someone is framed as if it stood as tall as they do.

A fight on the ground (episode 4, the producer's notes of 13 and 14 December 2026: "facing each other", "not so close", "he needs to punch actually"). It is a wide shot, the hunter written `right` at about `@0.3`, the monster `left` at about `@0.7`; a medium shot slants the lens and shows a back. `ready` is the fighting stance (knees bent, weight forward, the weapon up between the two), and whoever stands `ready` stands a fighting distance (1.5 m of air) from whoever they face; a `cut` or `smash` thrown from it with a `lunge` stops at blade's reach. `punch` and `smash` are blows: written in a chain (`idle>punch@0.9`, `ready>smash@1.0`) they wind up by themselves and land at their second, and at a slime the fist lands on it, the slime denting under it. `floored@t` knocks a figure flat on its back with a bounce; `flung@t` goes over backwards as it flies. A third wild set, `goblin-wood`, is a clearing in old forest with the goblins' camp. The looks `goblin` and `ogre` read as monsters (green or red skin, bald round heads, leaf ears or bone horns, tusks, bare chests: the extras `roundhead`, `bare`, `tusks`, `goblin-ears`, `ogre-horns`, the hair cut `bald`), and a `huge` look is drawn half as big again. Four hunters for the hook: `rookie`, `huntress`, `slayer`, `mage`. A thing lost or dropped in a shot is written only as `loses-club@t` or `drops-club-big@t`; the plain prop as well draws it twice.

`JUICE: on` in a script's header is the finish of the whole frame (`src/anime/render/juice.ts`, and `livingCamera` in `src/anime/engine/stage.ts`); a script without it renders as before. Every cut lands 5% closer and settles in five frames, and a shot with no camera move written pushes in slowly and drifts, so no picture is still. The finished picture is then graded (richer colour, darker darks), given things in the air (dust indoors, pollen and leaves outdoors by day, embers in a `dark` or `red-sky` shot, none across a face), a red and cyan split for four frames when an `impact`, `slash`, `repair` or `flash` lands, a glow off the brights, a vignette and grain. Reel subtitles bounce in, tilt a little, and the word being said is coloured (yellow for narration, the speaker's colour for a line said aloud). The pinned banner is a title card: a dark rounded plate with the episode's number on a red tile, the series' name (`TITLE`) small in gold capitals and the episode's own title (`HOOKLINE`, a different one for every episode) big in white on two even lines, its numbers and `[bracketed]` words in gold. `BANNER: 10` in the header keeps the card up for that many seconds from the start, then fades it away and leaves the picture clear (the producer's note of 14 December 2026: the card covers too much); without it the card is pinned for the whole video. The camera moves the finished picture, not the lens, so there is no parallax. Nothing new is written in a shot.

Bodies and costumes are drawn in `src/anime/render/figure.ts` from pieces made with `src/anime/render/cel.ts` (flat fill, a hard shadow cut from the piece's own shape, a light-aware ink line). A new costume is a new `Costume` there; a new character is usually a recolour of an existing look in `LOOK_TABLE` (`src/anime/render/looks.ts`). An object that matters to the story is held in a hand (a prop above); what is written on it is carried by a `SYSTEM:` window, and a window with a `From:` row is drawn as a text thread on a phone.

