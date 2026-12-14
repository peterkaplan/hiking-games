export type Framing = "ECU" | "CU" | "MS" | "WS";

export type LineKind =
  | "say"
  | "think"
  | "narr"
  | "snd"
  | "tag"
  | "system"
  | "big"
  | "sfx";

/** One stage of a chain of faces or gestures, `shock>cold@1.2>cry`: its name and, if given, the second it lands on. */
export type Beat = { name: string; at?: number };

/** A move a figure makes in the shot, `lunge@1.2`: the verb and, if given, the second it starts. */
export type Move = { verb: string; at?: number };

export type Subject = {
  id: string;
  expr: string;
  pose: string;
  /** what the face and gesture change to partway through the shot: `sera(shock>cold)` */
  expr2?: string;
  pose2?: string;
  /** the whole chain when a face or gesture changes more than once, or at a stated second */
  exprs?: Beat[];
  poses?: Beat[];
  /** what the body does: walks in, lunges, recoils, hands something over; see MOVES in vocab.ts */
  moves?: Move[];
  flags: string[];
};

export type Line = {
  kind: LineKind;
  speaker: string;
  speakerId: string | null;
  text: string;
  /** length of the recorded voice for this line, if it has one */
  /** how the line is to be performed, from `NAME [direction]: words` */
  direction?: string;
  /** `SYSTEM (status):` a game's status window, popped in with a DING, not the otome menu; `SYSTEM (sign):` (or `board`) a plain sign or board, with no title plaque */
  form?: "status" | "sign";
  /** `KAI (thought):` a thought lettered free, with no box, as the page letters it; `(v.o.)` stays a narration box */
  free?: boolean;
  voice?: number;
  /** mouth track of the recording, one character per 1/20s: 0-9 open, a-i open and rounded */
  mouth?: string;
  /** seconds, relative to the start of the shot */
  start: number;
  end: number;
  src: number;
  /** the episode's first spoken line under `OPEN: hot`: it starts at 0 and its balloon is already up on the first frame */
  hot?: boolean;
};

/**
 * An object insert, `object=sword-broken on=junk time=night`: the shot is one
 * thing lying on a surface, framed big, drawn by the manga page's own code
 * (page/object.ts). The names are checked against page/parse.ts's.
 */
export type ShotObject = {
  kind: string;
  states: string[];
  on?: string;
  view: "top" | "low";
  time?: "night" | "day" | "dawn";
};

/**
 * A vehicle set down in the shot as a figure is, as the manga page writes it:
 * `truck(lights, mid, @0.62)` among the subjects (page/vehicle.ts draws it).
 * A driver and an open door are the page's only.
 */
export type ShotVehicle = {
  kind: "truck";
  /** headlights on */
  lights: boolean;
  /** how far back it stands */
  depth: "near" | "mid" | "far";
  /** sat low in the frame, its lights below the figures' shoulders */
  low: boolean;
  /** across the wide shot, 0 to 1 (`@l @c @r`) */
  x: number;
  /** across the frame, 0 to 1, however close the framing (`@0.62`) */
  across?: number;
};

export type Shot = {
  index: number;
  beat: string;
  location: string;
  framing: Framing;
  subjects: Subject[];
  fx: string[];
  /** the second an effect lands, for those given one: `impact@1.2` */
  fxAt?: Record<string, number>;
  /** the shot is an object insert: one thing on a surface, framed big */
  object?: ShotObject;
  /** vehicles standing in the set: `+ truck(lights, mid, @0.62)` */
  vehicles?: ShotVehicle[];
  start: number;
  duration: number;
  fixedDuration: boolean;
  lines: Line[];
  src: number;
};

export type CastMember = {
  id: string;
  name: string;
  look: string;
};

export type DiagnosticLevel = "error" | "warn" | "ok";

export type Diagnostic = {
  level: DiagnosticLevel;
  message: string;
  /** 1-based line in the script source */
  line?: number;
  shot?: number;
};

export type Episode = {
  title: string;
  episode: string;
  handle: string;
  hookline: string;
  next: string;
  /** the finish the episode is printed in; see render/style.ts */
  style: string;
  /**
   * `OPEN: hot`: the reel's first frame has words on it. The first shot's first spoken line starts at 0 (not 0.12 s
   * in) and its balloon is drawn fully up from frame 0, with no pop-in. Voice, lint and render all read it from here.
   */
  open?: "hot";
  /**
   * `PACE: tight`: no dead air between voices. A shot with a recorded line lasts as long as its voices and no
   * longer (a window, sign or name card on it gets no reading time of its own), lines in one shot follow each
   * other after a short breath, and a lone line never arrives late on a long hold.
   */
  pace?: "tight";
  /**
   * `SUBS: reel`: every spoken line is lettered as a reel's subtitles, not in balloons and plates: two or three
   * words at a time in heavy white capitals-and-lowercase with a thick black edge, low in the middle of the frame,
   * each chunk up as its words are said (timed off the take's mouth track). Dialogue takes the speaker's colour.
   */
  subs?: "reel";
  /**
   * `BANNER: 10`: the pinned title card is up for this many seconds from the start, then fades away and leaves the
   * picture clear. Without it the card is pinned for the whole video.
   */
  bannerFor?: number;
  /**
   * `JUICE: on`: the whole video is drawn richer and moves more, with nothing else about it changed. The camera
   * lives (engine/stage.ts `livingCamera`: every cut lands with a small punch, and a shot with no move of its own
   * pushes slowly in and sways); the finished picture is graded deeper, its highlights glow, it has a soft vignette
   * and a little grain, and a blow that lands (`impact`, `slash`, `repair`, `flash`) splits its colours for a few
   * frames (render/juice.ts); dust, pollen, leaves or embers hang in the air; and the `SUBS: reel` subtitles bounce
   * in and light the word being said. Without the header a video is drawn exactly as it was.
   */
  juice?: "on";
  cast: Record<string, CastMember>;
  shots: Shot[];
  duration: number;
  diagnostics: Diagnostic[];
};

export type RenderMode = "wire" | "final";

export type RenderOptions = {
  mode: RenderMode;
  /** draw Instagram safe-area guides and the shot slate */
  guides: boolean;
  /** print in this finish instead of the episode's own */
  style?: string;
  /** photograph the cel finish on the GPU (render/photo/) instead of with the 2D passes */
  photo?: boolean;
};
