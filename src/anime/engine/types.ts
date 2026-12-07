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

export type Subject = {
  id: string;
  expr: string;
  pose: string;
  /** what the face and gesture change to partway through the shot: `sera(shock>cold)` */
  expr2?: string;
  pose2?: string;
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
  voice?: number;
  /** mouth track of the recording, one character per 1/20s: 0-9 open, a-i open and rounded */
  mouth?: string;
  /** seconds, relative to the start of the shot */
  start: number;
  end: number;
  src: number;
};

export type Shot = {
  index: number;
  beat: string;
  location: string;
  framing: Framing;
  subjects: Subject[];
  fx: string[];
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
};
