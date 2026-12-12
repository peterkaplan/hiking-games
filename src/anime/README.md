# Shoujo Reel Studio

One-minute vertical anime episodes, drawn entirely in JavaScript (Canvas 2D).
One text script drives three steps:

1. **Script** – write beats, shots and lines. Re-parsed on every keystroke, with
   a retention check (hook time, cut pace, beat turns, cliffhanger).
2. **Wireframe** – the same timeline as mannequins and boxes: storyboard grid
   plus a playable animatic. Instant.
3. **Render** – the same timeline with final art. Preview in the studio, then
   export an MP4.

```bash
npm run dev            # studio at http://localhost:3000/studio
npm run studio:build   # the studio as one HTML file: out/studio.html
npm run render         # out/ep01-final.mp4 (1080x1920, 30fps, H.264)
npm run render -- --script my.txt        # a script copied out of the studio
npm run render -- --wire --scale 0.5     # quick animatic
npm run render -- --from 20 --to 30      # one slice
```

`npm run render` needs `ffmpeg` and Playwright's Chromium
(`npm i -D playwright && npx playwright install chromium`). The video has no
audio track: add sound in the Instagram editor.

## Script format

```
TITLE: I Died at My Desk and Woke Up as the Villainess
EP: 1
HANDLE: @yourhandle
HOOKLINE: pinned on screen the whole time
NEXT: teaser shown on the end card
OPEN: hot                                optional: the first line starts at 0, its balloon up on frame 0

CAST sera = Seraphina, villainess        id = display name, look

## REVERSAL                              a beat (used by the retention check)
> ballroom | CU sera(smirk, ohoho) | snap-zoom, sparkle | 2.0
SERA: Annulment? ACCEPTED.               speech (CAPITALS are highlighted)
SERA (thought): ...                      inner voice
TAG: Name. Gossip line.                  character card
SYSTEM: ROW ONE / ROW TWO                game window
BIG: FACE SLAP                           slam text
SFX: BOOM                                sound word
```

A shot is `> place | framing who(expression, pose) | effects | seconds`.
Everything after the place is optional; without seconds a shot is timed from
its words. The full vocabulary is in `engine/vocab.ts` and in the studio's
"How to write a script" panel.

## Layout

- `engine/` – parser, timing, camera and layout, retention lint. No drawing.
- `render/` – `wire.ts` (wireframe) and `final.ts` (characters, sets, effects,
  captions). `drawFrame(ctx, episode, t)` is a pure function of time, which is
  what makes scrubbing and parallel rendering work.
- `studio/` – the React UI. `episodes/` – scripts.
- New character look: add to `LOOK_TABLE` in `render/looks.ts`. Heads are
  drawn in `render/head.ts` with the tools in `render/pen.ts`: splines through
  hand-placed points, pressure-tapered pen strokes and flat cel fills.
  New set: add to `render/backgrounds.ts` and `LOCATIONS`.
