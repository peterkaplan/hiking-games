import { isAnimated } from "./stage";
import type { Diagnostic, Episode } from "./types";
import { wordCount } from "./util";

/**
 * Retention checks borrowed from minute-long vertical dramas: open on the
 * conflict, cut fast, flip the power dynamic often, end on a cliffhanger.
 */

export type BeatSpan = { beat: string; start: number; duration: number };

export const beatSpans = (episode: Episode): BeatSpan[] => {
  const spans: BeatSpan[] = [];
  for (const shot of episode.shots) {
    const last = spans.at(-1);
    if (last && last.beat === shot.beat) {
      last.duration += shot.duration;
    } else {
      spans.push({
        beat: shot.beat,
        start: shot.start,
        duration: shot.duration,
      });
    }
  }
  return spans;
};

const FORMULA: [string, RegExp, string][] = [
  ["Hook", /HOOK|COLD/, "open on the most dramatic moment"],
  ["Humiliation", /HUMILI|ACCUS|BULLY|DOWN/, "let them grind her down first"],
  ["Reversal", /REVERS|SLAP|PAYBACK|TURN/, "the face-slap comeback"],
  ["Reveal", /REVEAL|IDENTITY|ENTRANCE|TWIST/, "a hidden identity or new power"],
  ["Cliffhanger", /CLIFF/, "cut off mid-question"],
];

const checkHook = (episode: Episode, out: Diagnostic[]) => {
  const first = episode.shots[0];
  if (!first) {
    return;
  }
  const firstLine = first.lines.find((l) => l.kind !== "tag" && l.kind !== "snd");
  if (!firstLine || firstLine.start > 0.6) {
    out.push({
      level: "error",
      shot: 0,
      line: first.src,
      message:
        "The first shot has no words in the first half second. Open mid-conflict with a line.",
    });
  } else if (first.duration > 3) {
    out.push({
      level: "warn",
      shot: 0,
      line: first.src,
      message: `The hook shot runs ${first.duration.toFixed(1)}s. Land it inside 3s.`,
    });
  } else {
    out.push({
      level: "ok",
      message: `Hook lands in ${first.duration.toFixed(1)}s with a line on screen${firstLine.hot ? ", up on the first frame (OPEN: hot)" : ""}.`,
    });
  }
  if (first.object || first.subjects.length === 0) {
    out.push({
      level: "warn",
      shot: 0,
      line: first.src,
      message:
        "The first frame is a thing or an empty set. Open on a face in the middle of the action: viewers decide in the first second.",
    });
  }
  if (!episode.hookline) {
    out.push({
      level: "warn",
      message:
        "No HOOKLINE. Add one: it stays pinned on screen so late scrollers know the premise.",
    });
  }
};

const checkPace = (episode: Episode, out: Diagnostic[]) => {
  const { shots, duration } = episode;
  // two formats: a short (one gag, one twist, loops) and a full episode
  const short = duration < 45;
  if (short && duration < 15) {
    out.push({
      level: "warn",
      message: `Runtime is ${duration.toFixed(1)}s. A short wants 15 to 40s.`,
    });
  } else if (!short && (duration < 60 || duration > 120)) {
    out.push({
      level: "warn",
      message: `Runtime is ${duration.toFixed(1)}s. The hit videos run 56 to 180s (see src/anime/FORMAT.md): aim for 60 to 120s.`,
    });
  } else {
    out.push({ level: "ok", message: `Runtime ${duration.toFixed(1)}s.` });
  }
  const avg = duration / Math.max(1, shots.length);
  out.push({
    level: avg > 3.2 ? "warn" : "ok",
    message: `Average shot is ${avg.toFixed(1)}s across ${shots.length} shots${avg > 3.2 ? ". Cut faster: under 3s." : "."}`,
  });
  for (const shot of shots) {
    if (shot.duration > 5.5) {
      out.push({
        level: "warn",
        shot: shot.index,
        line: shot.src,
        message: `Shot ${shot.index + 1} holds for ${shot.duration.toFixed(1)}s. Split it or cut to a reaction.`,
      });
    }
    const hasWords = shot.lines.some((l) => l.kind !== "snd");
    if (!hasWords && shot.duration > 2 && !shot.fx.includes("end")) {
      out.push({
        level: "warn",
        shot: shot.index,
        line: shot.src,
        message: `Shot ${shot.index + 1} is ${shot.duration.toFixed(1)}s with nothing to read. Add a line or trim it.`,
      });
    }
    for (const line of shot.lines) {
      if (wordCount(line.text) > 13) {
        out.push({
          level: "warn",
          shot: shot.index,
          line: line.src,
          message: `A ${wordCount(line.text)}-word caption is too long to read at a glance. Split it in two.`,
        });
      }
    }
  }
};

/** Spoken line kinds: a voice is heard while one of these plays. */
const SPOKEN = new Set(["say", "think", "narr"]);
/** The longest stretch without a voice an episode may hold (the producer's rule: a voice at all times). */
const VOICE_GAP = 1.5;

const checkVoice = (episode: Episode, out: Diagnostic[]) => {
  const spans = episode.shots
    .flatMap((shot) => shot.lines.filter((l) => SPOKEN.has(l.kind)).map((l) => ({ from: shot.start + l.start, to: shot.start + l.end })))
    .sort((a, b) => a.from - b.from);
  let heard = 0;
  let gaps = 0;
  for (const span of [...spans, { from: episode.duration, to: episode.duration }]) {
    if (span.from - heard > VOICE_GAP) {
      gaps += 1;
      out.push({
        level: "warn",
        message: `No voice for ${(span.from - heard).toFixed(1)}s from ${heard.toFixed(1)}s. Keep a voice going: at most ${VOICE_GAP}s without one.`,
      });
    }
    heard = Math.max(heard, span.to);
  }
  if (gaps === 0) {
    out.push({ level: "ok", message: `A voice is heard throughout (no gap over ${VOICE_GAP}s).` });
  }
};

const checkBeats = (episode: Episode, out: Diagnostic[]) => {
  const spans = beatSpans(episode);
  for (const span of spans) {
    if (span.duration > 14) {
      out.push({
        level: "warn",
        message: `The ${span.beat || "opening"} beat runs ${span.duration.toFixed(0)}s without a turn. Flip the power dynamic every 8 to 12s.`,
      });
    }
  }
  const names = spans.map((s) => s.beat).join(" | ");
  const missing = FORMULA.filter(([, re]) => !re.test(names));
  if (missing.length === 0) {
    out.push({
      level: "ok",
      message: "All five formula beats are present.",
    });
  }
  for (const [name, , why] of missing) {
    out.push({
      level: "warn",
      message: `No ${name} beat (${why}). Mark one with "## ${name.toUpperCase()}".`,
    });
  }
  const last = spans.at(-1);
  if (last && !/CLIFF/.test(last.beat)) {
    out.push({
      level: "warn",
      message: "The episode does not end on the cliffhanger beat.",
    });
  }
};

const checkTexture = (episode: Episode, out: Diagnostic[]) => {
  const { shots } = episode;
  if (shots.length === 0) {
    return;
  }
  const faces = shots.filter(
    (s) => s.subjects.length > 0 && s.framing !== "WS"
  ).length;
  const share = faces / shots.length;
  out.push({
    level: share < 0.6 ? "warn" : "ok",
    message: `${Math.round(share * 100)}% of shots are on a face${share < 0.6 ? ". Vertical video wants 60% or more." : "."}`,
  });
  let lastPop = 0;
  let worstGap = 0;
  for (const shot of shots) {
    const pops =
      shot.lines.some((l) => l.kind === "big" || l.kind === "sfx") ||
      shot.fx.some((f) =>
        ["snap-zoom", "impact", "flash", "shake", "thunder"].includes(f)
      );
    if (pops) {
      worstGap = Math.max(worstGap, shot.start - lastPop);
      lastPop = shot.start + shot.duration;
    }
  }
  worstGap = Math.max(worstGap, episode.duration - lastPop);
  out.push({
    level: worstGap > 12 ? "warn" : "ok",
    message:
      worstGap > 12
        ? `${worstGap.toFixed(0)}s pass with no pattern interrupt. Add a BIG, SFX, snap-zoom or impact.`
        : "A pattern interrupt lands at least every 12s.",
  });
};

const JOLTS = ["snap-zoom", "impact", "flash", "shake", "thunder", "speedlines"];

/** A face and a line, and nothing else happening: no action, no jolt, no big letters. */
const isTalkOnly = (shot: Episode["shots"][number]) => {
  const speaks = shot.lines.some((l) => l.kind === "say" || l.kind === "think" || l.kind === "narr");
  const pops = shot.lines.some((l) => l.kind === "big" || l.kind === "sfx") || shot.fx.some((f) => JOLTS.includes(f));
  // a held pose is still a held drawing: only a gesture made inside the shot counts as action
  const acts = shot.subjects.some((sub) => Boolean(sub.pose2) || sub.pose === "pump" || (sub.moves ?? []).length > 0);
  return speaks && !pops && !acts && shot.subjects.length <= 1;
};

/** Viewers scroll past people taking turns to speak. Count the shots that are only that. */
const checkTalk = (episode: Episode, out: Diagnostic[]) => {
  const { shots } = episode;
  let run = 0;
  let worst = 0;
  let total = 0;
  for (const shot of shots) {
    if (isTalkOnly(shot)) {
      run += 1;
      total += 1;
      worst = Math.max(worst, run);
    } else {
      run = 0;
    }
  }
  const share = total / Math.max(1, shots.length);
  const bad = worst >= 3 || share > 0.35;
  out.push({
    level: bad ? "warn" : "ok",
    message: bad
      ? `${total} of ${shots.length} shots are only a face and a line (${worst} in a row). Give them something to do, cut them, or let a narrator carry it over action.`
      : `${total} of ${shots.length} shots are only a face and a line (at most ${worst} in a row).`,
  });
};

/** A figure that holds one drawing for a whole shot is a still with a camera move on it. Count them. */
const checkMotion = (episode: Episode, out: Diagnostic[]) => {
  const drawn = episode.shots.filter((shot) => shot.subjects.some((sub) => sub.id !== "crowd" && !sub.flags.includes("fg")));
  const held = drawn.filter(
    (shot) => shot.duration > 1.4 && !shot.subjects.some((sub) => isAnimated(sub) || sub.pose === "pump" || sub.pose === "strike")
  );
  const moving = drawn.filter((shot) => shot.subjects.some((sub) => (sub.moves ?? []).some((m) => m.verb !== "away"))).length;
  const share = held.length / Math.max(1, drawn.length);
  const list = held.map((shot) => shot.index + 1).join(", ");
  out.push({
    level: share > 0.15 ? "warn" : "ok",
    message:
      held.length > 0
        ? `${held.length} of ${drawn.length} shots with a figure hold one drawing (shots ${list}). Give each a change of face, a gesture or a move.`
        : `Every shot with a figure has something change in it; ${moving} of ${drawn.length} have a body move.`,
  });
};

export const lintEpisode = (episode: Episode): Diagnostic[] => {
  const out: Diagnostic[] = [];
  if (episode.shots.length === 0) {
    out.push({
      level: "error",
      message: 'No shots yet. Start one with "> ballroom | CU sera(shock)".',
    });
    return out;
  }
  checkHook(episode, out);
  checkPace(episode, out);
  checkVoice(episode, out);
  checkBeats(episode, out);
  checkTexture(episode, out);
  checkTalk(episode, out);
  checkMotion(episode, out);
  const order = { error: 0, warn: 1, ok: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
};
