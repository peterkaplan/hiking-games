import type { Diagnostic, Episode, Line, Shot } from "../engine/types";

/** A side of a panel or of the page. */
export type Side = "t" | "b" | "l" | "r";

export type Corner = "tl" | "tr" | "bl" | "br";

/**
 * What a line becomes on the page. Speech, thought, shout and whisper are
 * balloons with a tail or a trail to whoever says them; `off` is speech from
 * someone outside the panel; narration is a box in a corner; a tag is a name
 * card; a system line is a window or a phone; SFX and BIG are lettered into
 * the art.
 */
export type LetterKind = "speech" | "thought" | "shout" | "whisper" | "narr" | "tag" | "system" | "sfx" | "big";

export type LetterSpec = {
  kind: LetterKind;
  line: Line;
  /** speech from outside the panel: the side its tail leaves by, or "auto" to work it out */
  off?: Side | "auto";
  /** where the writer wants it, as fractions of the panel's box: may run past 0..1 to sit across a gutter */
  at?: { x: number; y: number };
  /** an SFX or BIG word drawn bigger or smaller than its panel would make it */
  scale: number;
  src: number;
};

export type Inset = { corner: Corner; w: number; h?: number };

export type PanelSpec = {
  shot: Shot;
  /** share of its row's width, 0..1, when the writer gave one */
  width?: number;
  /** share of its column's height, for a panel stacked under the one before it */
  height?: number;
  /** stacked under the panel before it, in the same column of the row */
  under: boolean;
  /** sides to run off the page edge; `bleed` alone runs off every side that meets the live area's edge */
  bleed: Side[];
  bleedAll: boolean;
  /** no frame line: the picture sits on the paper and fades into it */
  borderless: boolean;
  /** a small panel laid over a corner of the panel before it */
  inset?: Inset;
  /** closer (above 1) or wider (below 1) than the automatic framing */
  zoom?: number;
  /** what the framing centres on: a cast id, or a point as fractions of the automatic view */
  focus?: string | { x: number; y: number };
  /** the second of the shot the still is taken at */
  at?: number;
  letters: LetterSpec[];
  src: number;
};

export type RowSpec = {
  /** share of the page's live height, 0..1, when the writer gave one */
  height?: number;
  /** the gutters between this row's panels lean: -1 like `/`, 1 like `\`, 0 upright */
  lean: number;
  /** the gutter under this row runs at a slant: -1 rising to the right like `/`, 1 falling like `\` */
  slope: number;
  panels: PanelSpec[];
  src: number;
};

export type PageSpec = {
  /** 1-based; odd pages are right-hand pages in a left-to-right book */
  number: number;
  rows: RowSpec[];
  src: number;
};

export type Book = {
  episode: Episode;
  pages: PageSpec[];
  diagnostics: Diagnostic[];
};
