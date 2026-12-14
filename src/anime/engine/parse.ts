import type {
  Beat,
  CastMember,
  Diagnostic,
  Episode,
  Framing,
  Line,
  LineKind,
  Shot,
  ShotVehicle,
  Subject,
} from "./types";
import { wordCount } from "./util";
import {
  EXPRESSIONS,
  FRAMINGS,
  FX,
  LOCATIONS,
  MOVES,
  POSES,
  propOfMove,
  SPECIAL_SPEAKERS,
  SUBJECT_FLAGS,
} from "./vocab";

const META_RE = /^(TITLE|EP|EPISODE|HANDLE|HOOKLINE|NEXT|STYLE|OPEN|PACE|SUBS|JUICE|BANNER)\s*:\s*(.*)$/i;
// (a look's name may run on with hyphens: `elowen-child`)
const CAST_RE = /^CAST\s+(\w+)\s*=\s*([^,]+?)\s*(?:,\s*(\w+(?:-\w+)*)\s*)?$/i;
const BEAT_RE = /^##\s*(.+)$/;
const LINE_RE = /^([A-Za-z][\w .'-]*?)\s*(?:\(([^)]*)\))?\s*(?:\[([^\]]*)\])?\s*:\s*(.+)$/;
const SOUND_AT_RE = /\s([+-]\d+(?:\.\d+)?)$/;
const DURATION_RE = /^(\d+(?:\.\d+)?)\s*s?$/i;
const SUBJECT_RE = /^(\w+)\s*(?:\(([^)]*)\))?$/;
const THOUGHT_RE = /th|inner|v\.?o/i;
const FREE_THOUGHT_RE = /thought|think|inner|free/i;
const SUBJECT_SPLIT_RE = /[+,](?![^(]*\))/;
const LIST_SPLIT_RE = /[,\s]+/;
/** An object insert's words, as the manga page reads them: `object=sword-broken`, `on=junk`, `view=low`, `time=night` */
const OBJECT_RE = /^object=([a-z]+(?:-[a-z]+)*)((?::[a-z]+)*)$/;
const SURFACE_RE = /^on=(road|zebra|counter|table|floor|bed|junk|ground|bar|hands)$/;
const VIEW_RE = /^view=(top|low)$/;
const TIME_RE = /^time=(night|day|dawn)$/;
/** A vehicle among a shot's subjects, as the manga page writes it: `truck(lights, mid, @0.62)` */
const VEHICLE_RE = /^(truck)\s*(?:\(([^)]*)\))?$/i;
const AT_X_RE = /^@(\d*\.?\d+)$/;
const MARK_X: Record<string, number> = { "@l": 250 / 1080, "@c": 0.5, "@r": 830 / 1080 };
const isObjectWord = (w: string) => OBJECT_RE.test(w) || SURFACE_RE.test(w) || VIEW_RE.test(w) || TIME_RE.test(w);

/** Seconds a viewer needs to read a caption at short-drama pace. */
export const readTime = (text: string) =>
  Math.max(0.75, 0.35 + wordCount(text) * 0.27);

const VOICE_RE = /\s@(\d+(?:\.\d+)?)(?:~([0-9a-i]+))?$/;
const MIN_SHOT = 1.1;
const POP_TIME = 0.9;

type Ctx = {
  diagnostics: Diagnostic[];
  cast: Record<string, CastMember>;
};

const TIMED_RE = /^(.+?)@(\d+(?:\.\d+)?)$/;

/** `cold@1.2` is the name and the second it lands on; a bare name has no time. */
const timed = (word: string): Beat => {
  const m = TIMED_RE.exec(word);
  return m ? { name: m[1] ?? "", at: Number(m[2]) } : { name: word };
};

/** Is this a move, or a prop held, taken, lost or dropped? */
const isMove = (name: string) => {
  return name in MOVES || propOfMove(name) !== null;
};

/** `shock>cold>cry@2.1`: each face or gesture takes over from the one before. */
const readChain = (subject: Subject, word: string): boolean => {
  const beats = word.split(">").map(timed);
  const [first, second] = beats;
  if (!(first && second)) {
    return false;
  }
  if (beats.every((b) => b.name in EXPRESSIONS)) {
    subject.expr = first.name;
    subject.expr2 = second.name;
    subject.exprs = beats;
    return true;
  }
  if (beats.every((b) => b.name in POSES)) {
    subject.pose = first.name;
    subject.pose2 = second.name;
    subject.poses = beats;
    return true;
  }
  return false;
};

const readWord = (subject: Subject, w: string): boolean => {
  if (SUBJECT_FLAGS.includes(w)) {
    subject.flags.push(w);
    return true;
  }
  const across = AT_X_RE.exec(w);
  if (across && Number(across[1]) <= 1) {
    // a mark at a fraction across (`@0.62`), as a truck takes: on the page, across the panel; on video, across the room
    subject.flags.push(w);
    return true;
  }
  if (w.includes(">")) {
    return readChain(subject, w);
  }
  if (w in EXPRESSIONS) {
    subject.expr = w;
    return true;
  }
  if (w in POSES) {
    subject.pose = w;
    return true;
  }
  const move = timed(w);
  if (isMove(move.name)) {
    subject.moves = [...(subject.moves ?? []), { verb: move.name, ...(move.at === undefined ? {} : { at: move.at }) }];
    return true;
  }
  return false;
};

const parseSubject = (raw: string, src: number, ctx: Ctx): Subject | null => {
  const m = SUBJECT_RE.exec(raw.trim());
  if (!m) {
    ctx.diagnostics.push({
      level: "error",
      line: src,
      message: `Can't read subject "${raw.trim()}". Write it like sera(smirk, point).`,
    });
    return null;
  }
  const id = (m[1] ?? "").toLowerCase();
  const subject: Subject = { id, expr: "neutral", pose: "idle", flags: [] };
  const words = (m[2] ?? "").split(LIST_SPLIT_RE).filter(Boolean);
  for (const word of words) {
    if (!readWord(subject, word.toLowerCase())) {
      ctx.diagnostics.push({
        level: "warn",
        line: src,
        message: `"${word}" is not an expression, pose, move or flag I know. It will be ignored.`,
      });
    }
  }
  if (id !== "crowd" && !(id in ctx.cast)) {
    ctx.diagnostics.push({
      level: "warn",
      line: src,
      message: `"${id}" is not in the cast. Add a line like: CAST ${id} = Name, look`,
    });
  }
  return subject;
};

/** `truck(lights, near, low, @r)` or `@0.62`: a vehicle stood in the set. A driver and his door are the page's only. */
const parseVehicle = (words: string, src: number, ctx: Ctx): ShotVehicle => {
  const v: ShotVehicle = { kind: "truck", lights: false, depth: "mid", low: false, x: 0.5 };
  for (const raw of words.split(LIST_SPLIT_RE).filter(Boolean)) {
    const w = raw.toLowerCase();
    const x = AT_X_RE.exec(w);
    if (w === "lights" || w === "on") {
      v.lights = true;
    } else if (w === "dark" || w === "off") {
      v.lights = false;
    } else if (w === "near" || w === "mid" || w === "far") {
      v.depth = w;
    } else if (w === "low") {
      v.low = true;
    } else if (w in MARK_X) {
      v.x = MARK_X[w] ?? 0.5;
    } else if (x) {
      v.across = Number(x[1]);
    } else {
      ctx.diagnostics.push({
        level: "warn",
        line: src,
        message: `"${raw}" is not a word the video knows for a truck (lights or dark, near, mid or far, low, @l @c @r, @0.3). It will be ignored.`,
      });
    }
  }
  return v;
};

/** `impact` lands as the shot opens; `impact@1.2` lands 1.2 seconds in. */
const addFx = (shot: Shot, word: string) => {
  const fx = timed(word.toLowerCase());
  shot.fx.push(fx.name);
  if (fx.at !== undefined) {
    shot.fxAt = { ...shot.fxAt, [fx.name]: fx.at };
  }
};

const parseShotHeader = (
  raw: string,
  src: number,
  beat: string,
  ctx: Ctx
): Shot => {
  const shot: Shot = {
    index: 0,
    beat,
    location: "black",
    framing: "CU",
    subjects: [],
    fx: [],
    start: 0,
    duration: 0,
    fixedDuration: false,
    lines: [],
    src,
  };
  const parts = raw
    .slice(1)
    .split("|")
    .map((p) => p.trim());
  shot.location = (parts[0] ?? "black").toLowerCase() || "black";
  if (!(shot.location in LOCATIONS)) {
    ctx.diagnostics.push({
      level: "warn",
      line: src,
      message: `No artwork for location "${shot.location}" yet. It renders as a plain backdrop.`,
    });
  }
  for (const part of parts.slice(1)) {
    const dur = DURATION_RE.exec(part);
    if (dur) {
      shot.duration = Number(dur[1]);
      shot.fixedDuration = true;
    } else if (part) {
      readShotPart(part, shot, ctx);
    }
  }
  return shot;
};

/** `object=sword-broken on=junk time=night`: the shot becomes an object insert. */
const readObject = (words: string[], shot: Shot) => {
  const obj = shot.object ?? { kind: "phone", states: [], view: "top" };
  for (const w of words) {
    const o = OBJECT_RE.exec(w);
    if (o) {
      obj.kind = o[1] ?? "phone";
      obj.states = (o[2] ?? "").split(":").filter(Boolean);
    }
    obj.on = SURFACE_RE.exec(w)?.[1] ?? obj.on;
    const view = VIEW_RE.exec(w)?.[1];
    if (view === "top" || view === "low") {
      obj.view = view;
    }
    const time = TIME_RE.exec(w)?.[1];
    if (time === "night" || time === "day" || time === "dawn") {
      obj.time = time;
    }
  }
  shot.object = obj;
};

const readShotPart = (part: string, shot: Shot, ctx: Ctx) => {
  const all = part.split(/\s+/).filter(Boolean);
  if (all.length > 0 && all.every(isObjectWord)) {
    readObject(all, shot);
    return;
  }
  const first = part.split(/\s+/)[0] ?? "";
  const upper = first.toUpperCase() as Framing;
  const isFraming = FRAMINGS.includes(upper);
  const words = part.split(LIST_SPLIT_RE).filter(Boolean);
  const isFx = words.length > 0 && words.every((w) => timed(w.toLowerCase()).name in FX);
  if (isFx && !isFraming) {
    for (const w of words) {
      addFx(shot, w);
    }
    return;
  }
  let rest = part;
  if (isFraming) {
    shot.framing = upper;
    rest = part.slice(first.length);
  }
  const subjects = rest.split(SUBJECT_SPLIT_RE).filter((s) => s.trim());
  const looksLikeFx = !isFraming && subjects.every((s) => !s.includes("("));
  if (looksLikeFx && subjects.some((s) => !(s.trim().toLowerCase() in ctx.cast))) {
    for (const w of words) {
      if (timed(w.toLowerCase()).name in FX) {
        addFx(shot, w);
      } else {
        ctx.diagnostics.push({
          level: "warn",
          line: shot.src,
          message: `"${w}" is not an effect I know. It will be ignored.`,
        });
      }
    }
    return;
  }
  for (const raw of subjects) {
    const vehicle = VEHICLE_RE.exec(raw.trim());
    if (vehicle && !((vehicle[1] ?? "").toLowerCase() in ctx.cast)) {
      shot.vehicles = [...(shot.vehicles ?? []), parseVehicle(vehicle[2] ?? "", shot.src, ctx)];
      continue;
    }
    const subject = parseSubject(raw, shot.src, ctx);
    if (subject) {
      shot.subjects.push(subject);
    }
  }
};

const resolveSpeaker = (name: string, cast: Record<string, CastMember>) => {
  const key = name.trim().toLowerCase();
  if (key in cast) {
    return key;
  }
  for (const member of Object.values(cast)) {
    const full = member.name.toLowerCase();
    if (full === key || full.split(" ").includes(key)) {
      return member.id;
    }
  }
  return null;
};

const parseLine = (m: RegExpExecArray, src: number, ctx: Ctx): Line => {
  const speaker = (m[1] ?? "").trim();
  const paren = m[2] ?? "";
  // a recorded line carries its spoken length and mouth track: `KAEL: Leaving so soon? @1.84~0358c6…`
  const raw = (m[4] ?? "").trim();
  const voiced = VOICE_RE.exec(raw);
  const text = voiced ? raw.slice(0, voiced.index).trim() : raw;
  const special = SPECIAL_SPEAKERS[speaker.toUpperCase()] as
    | LineKind
    | undefined;
  let kind: LineKind = special ?? "say";
  if (!special && THOUGHT_RE.test(paren)) {
    kind = "think";
  }
  const speakerId = special ? null : resolveSpeaker(speaker, ctx.cast);
  const line: Line = { kind, speaker, speakerId, text, start: 0, end: 0, src };
  // a thought (`thought`, `think`, `inner`, `free`) is lettered free; a voice-over (`v.o.`) keeps its narration box
  if (kind === "think" && FREE_THOUGHT_RE.test(paren)) {
    line.free = true;
  }
  const form = paren.trim().toLowerCase();
  if (kind === "system" && form === "status") {
    line.form = "status";
  } else if (kind === "system" && (form === "sign" || form === "board")) {
    line.form = "sign";
  }
  if (m[3]) {
    line.direction = m[3].trim();
  }
  if (voiced) {
    line.voice = Number(voiced[1]);
    if (voiced[2]) {
      line.mouth = voiced[2];
    }
  }
  return line;
};

/** Where a shot's first line starts: a beat in, so the cut lands before the words; at once in a hot open. */
const LEAD_IN = 0.12;
/** `PACE: tight`: the breath between two recorded lines in one shot, and the cut after the last. */
const TIGHT_BREATH = 0.12;
const TIGHT_TAIL = 0.1;

/**
 * Lay the lines of one shot out in time and settle the shot's length. `hot` (the episode's first shot under
 * `OPEN: hot`): the first spoken line starts at 0 and is marked `hot`, so its balloon is up on frame 0.
 */
const timeShot = (shot: Shot, hot = false, tightPace = false) => {
  let cursor = hot ? 0 : LEAD_IN;
  let needed = MIN_SHOT;
  // `PACE: tight` times a recorded shot by its voices alone (see Episode.pace)
  const tight = tightPace && shot.lines.some((l) => l.voice);
  const first = hot ? shot.lines.find((l) => l.kind === "say" || l.kind === "think" || l.kind === "narr") : undefined;
  if (first) {
    first.hot = true;
  }
  for (const line of shot.lines) {
    if (line.kind === "say" || line.kind === "think" || line.kind === "narr") {
      line.start = cursor;
      // a voiced line lasts as long as its recording, plus a breath
      if (tight) {
        cursor += (line.voice ?? readTime(line.text)) + TIGHT_BREATH;
      } else {
        cursor += line.voice ? Math.max(line.voice + 0.3, readTime(line.text) * 0.8) : readTime(line.text);
      }
      line.end = cursor;
      // the cut can come right on the heels of a recorded line
      needed = Math.max(needed, line.voice ? line.start + line.voice + (tight ? TIGHT_TAIL : 0.18) : cursor + 0.2);
    } else if (line.kind === "snd") {
      // a sound cue falls where it is written, nudged by `SND: bell +0.4`; it takes no screen time
      const nudge = SOUND_AT_RE.exec(line.text);
      if (nudge) {
        line.text = line.text.slice(0, nudge.index).trim();
      }
      line.start = Math.max(0, (cursor > LEAD_IN ? cursor - 0.2 : 0) + Number(nudge?.[1] ?? 0));
      line.end = line.start;
    } else if (line.kind === "big" || line.kind === "sfx") {
      line.start = Math.max(0, cursor - 0.1);
      // over an empty set the sound word is the whole event, so it stays for the shot
      line.end = line.kind === "sfx" && shot.subjects.length === 0 ? Number.POSITIVE_INFINITY : line.start + POP_TIME;
      needed = Math.max(needed, line.start + POP_TIME);
    } else {
      line.start = line.kind === "tag" ? 0.2 : 0.1;
      line.end = Number.POSITIVE_INFINITY;
      // a tight shot is read under its voices: words on screen get no time of their own
      if (!tight) {
        needed = Math.max(needed, line.start + readTime(line.text) + 0.5);
      }
    }
  }
  const voicedShot = shot.lines.some((l) => l.voice);
  if (tight) {
    // as long as its voices, longer or shorter than written
    shot.duration = Math.round(needed * 10) / 10;
  } else if (shot.fixedDuration && voicedShot && needed > shot.duration) {
    // recorded speech is never squeezed: the shot grows to hold it
    shot.duration = Math.round(needed * 10) / 10;
  } else if (shot.fixedDuration) {
    const spoken = Math.max(cursor, 0.001);
    const squeeze = Math.min(1, Math.max(0.2, shot.duration - 0.1) / spoken);
    for (const line of shot.lines) {
      if (Number.isFinite(line.end)) {
        line.start *= squeeze;
        line.end *= squeeze;
      }
    }
  } else {
    shot.duration = Math.round(needed * 10) / 10;
  }
  for (const line of shot.lines) {
    if (!Number.isFinite(line.end)) {
      line.end = shot.duration;
    }
  }
  // the last words stay up until the cut; on a long hold they also arrive late,
  // so the face plays first and the line lands on it
  const spokenLines = shot.lines.filter((l) => l.kind === "say" || l.kind === "think" || l.kind === "narr");
  const last = spokenLines.at(-1);
  if (last) {
    const slack = shot.duration - last.end;
    // (a hot open's line is up on the first frame: it never arrives late)
    if (spokenLines.length === 1 && slack > 1 && !last.hot && !tight) {
      last.start += Math.min(1, slack * 0.35);
    }
    last.end = shot.duration;
  }
};

/** Flags that sit or kneel someone down, which a shot seen past them from behind carries over from the one before. */
const SAT_FLAGS = ["floor", "seat", "kerb", "kneeling", "seiza"];

/** A script that names the cel finish for itself in its header (a manga page's shots name none, and only default to it). */
const CEL_HEADER = /^STYLE:\s*cel\s*$/im;

/**
 * In the cel finish, someone seen past from behind (`fg`) with no posture written is as they were in the shot before in
 * the same place: on the floor, kneeling, sat. (Nothing of their front is seen to say otherwise, and nothing has got
 * them up.) Only for a script whose header names the cel finish: the manga pages parse their panels as shots too.
 */
const carryPostures = (episode: Episode, source: string) => {
  if (!(episode.style === "cel" && CEL_HEADER.test(source))) {
    return;
  }
  for (const [k, shot] of episode.shots.entries()) {
    const before = episode.shots[k - 1];
    if (!before || before.location !== shot.location) {
      continue;
    }
    for (const subject of shot.subjects) {
      if (!subject.flags.includes("fg") || subject.flags.some((f) => SAT_FLAGS.includes(f) || f === "lying")) {
        continue;
      }
      const was = before.subjects.find((x) => x.id === subject.id)?.flags.find((f) => SAT_FLAGS.includes(f));
      if (was) {
        subject.flags = [...subject.flags, was];
      }
    }
  }
};

export const parseScript = (source: string): Episode => {
  const episode: Episode = {
    title: "Untitled",
    episode: "1",
    handle: "",
    hookline: "",
    next: "",
    style: "cel",
    cast: {},
    shots: [],
    duration: 0,
    diagnostics: [],
  };
  const ctx: Ctx = { diagnostics: episode.diagnostics, cast: episode.cast };
  let beat = "";
  let current: Shot | null = null;

  const rows = source.split("\n");
  for (const [i, row] of rows.entries()) {
    const src = i + 1;
    const text = row.trim();
    if (!text || text.startsWith("#!") || text.startsWith("//")) {
      continue;
    }
    const beatMatch = BEAT_RE.exec(text);
    if (beatMatch) {
      beat = (beatMatch[1] ?? "").trim().toUpperCase();
      continue;
    }
    if (text.startsWith("#")) {
      continue;
    }
    if (text.startsWith(">")) {
      current = parseShotHeader(text, src, beat, ctx);
      current.index = episode.shots.length;
      episode.shots.push(current);
      continue;
    }
    const cast = CAST_RE.exec(text);
    if (cast) {
      const id = (cast[1] ?? "").toLowerCase();
      episode.cast[id] = {
        id,
        name: (cast[2] ?? id).trim(),
        look: (cast[3] ?? id).toLowerCase(),
      };
      continue;
    }
    const meta = current ? null : META_RE.exec(text);
    if (meta) {
      applyMeta(episode, (meta[1] ?? "").toUpperCase(), (meta[2] ?? "").trim());
      continue;
    }
    const line = LINE_RE.exec(text);
    if (line && current) {
      current.lines.push(parseLine(line, src, ctx));
      continue;
    }
    episode.diagnostics.push({
      level: "error",
      line: src,
      message: current
        ? `Can't read this line. Dialogue looks like NAME: words. Shots start with ">".`
        : `This line comes before the first shot. Start a shot with "> location | CU who(expression)".`,
    });
  }

  carryPostures(episode, source);
  let clock = 0;
  for (const [i, shot] of episode.shots.entries()) {
    timeShot(shot, i === 0 && episode.open === "hot", episode.pace === "tight");
    shot.start = clock;
    clock += shot.duration;
  }
  const opener = episode.shots[0];
  if (episode.open === "hot" && opener && !opener.lines.some((l) => l.hot)) {
    episode.diagnostics.push({
      level: "warn",
      line: opener.src,
      message: "OPEN: hot, but the first shot has no spoken line to have up on the first frame. Give it one, or drop the header.",
    });
  }
  episode.duration = Math.round(clock * 100) / 100;
  return episode;
};

const applyMeta = (episode: Episode, key: string, value: string) => {
  if (key === "TITLE") {
    episode.title = value;
  } else if (key === "EP" || key === "EPISODE") {
    episode.episode = value;
  } else if (key === "HANDLE") {
    episode.handle = value;
  } else if (key === "HOOKLINE") {
    episode.hookline = value;
  } else if (key === "NEXT") {
    episode.next = value;
  } else if (key === "STYLE") {
    episode.style = value.toLowerCase();
  } else if (key === "OPEN") {
    if (value.toLowerCase() === "hot") {
      episode.open = "hot";
    } else {
      episode.diagnostics.push({ level: "warn", message: `OPEN: ${value} is not an opening I know (only OPEN: hot). It will be ignored.` });
    }
  } else if (key === "SUBS") {
    if (value.toLowerCase() === "reel") {
      episode.subs = "reel";
    } else {
      episode.diagnostics.push({ level: "warn", message: `SUBS: ${value} is not a subtitle style I know (only SUBS: reel). It will be ignored.` });
    }
  } else if (key === "BANNER") {
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds > 0) {
      episode.bannerFor = seconds;
    } else {
      episode.diagnostics.push({ level: "warn", message: `BANNER: ${value} is not a number of seconds. It will be ignored.` });
    }
  } else if (key === "JUICE") {
    if (value.toLowerCase() === "on") {
      episode.juice = "on";
    } else {
      episode.diagnostics.push({ level: "warn", message: `JUICE: ${value} is not a setting I know (only JUICE: on). It will be ignored.` });
    }
  } else if (key === "PACE") {
    if (value.toLowerCase() === "tight") {
      episode.pace = "tight";
    } else {
      episode.diagnostics.push({ level: "warn", message: `PACE: ${value} is not a pace I know (only PACE: tight). It will be ignored.` });
    }
  }
};

/** The shot on screen at time t, clamped to the episode. */
export const shotAt = (episode: Episode, t: number): Shot | null => {
  const { shots } = episode;
  if (shots.length === 0) {
    return null;
  }
  let lo = 0;
  let hi = shots.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const shot = shots[mid];
    if (shot && shot.start <= t) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return shots[lo] ?? null;
};

const MOUTH_HZ = 20;

/** How the mouth of a recorded line stands t seconds into it: opening 0..1, and whether the lips are rounded. */
export const mouthAt = (track: string, t: number) => {
  const at = t * MOUTH_HZ - 0.5;
  const read = (i: number) => {
    const ch = track.charAt(Math.max(0, Math.min(track.length - 1, i)));
    const round = ch >= "a";
    return { open: (round ? ch.charCodeAt(0) - 96 : Number(ch)) / 9, round };
  };
  if (at < -1 || at > track.length) {
    return { open: 0, round: false };
  }
  const a = read(Math.floor(at));
  const b = read(Math.floor(at) + 1);
  const k = at - Math.floor(at);
  return { open: a.open + (b.open - a.open) * k, round: k < 0.5 ? a.round : b.round };
};
