type Ctx2D = CanvasRenderingContext2D;

export const FONT_CAPTION = '"Nunito", "Arial Rounded MT Bold", sans-serif';
export const FONT_COMIC = '"Comic Neue", "Comic Sans MS", sans-serif';
export const FONT_IMPACT = '"Dela Gothic One", "Arial Black", sans-serif';
export const FONT_SERIF = '"Playfair Display", Georgia, serif';
export const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export type Word = { text: string; loud: boolean; x: number; w: number };
export type WrappedLine = { words: Word[]; width: number };

const LOUD_RE = /[A-Z]{2,}/;
const STRIP_RE = /^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g;

/** A word shouted in capitals gets the highlight colour. */
export const isLoud = (word: string) => {
  const core = word.replace(STRIP_RE, "");
  return core.length >= 2 && core === core.toUpperCase() && LOUD_RE.test(core);
};

/** Greedy wrap using the context's current font. */
export const wrapWords = (
  ctx: Ctx2D,
  text: string,
  maxWidth: number
): WrappedLine[] => {
  const space = ctx.measureText(" ").width;
  const lines: WrappedLine[] = [];
  let current: WrappedLine = { words: [], width: 0 };
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    const w = ctx.measureText(raw).width;
    const next = current.words.length > 0 ? current.width + space + w : w;
    if (next > maxWidth && current.words.length > 0) {
      lines.push(current);
      current = { words: [], width: 0 };
    }
    const x = current.words.length > 0 ? current.width + space : 0;
    current.words.push({ text: raw, loud: isLoud(raw), x, w });
    current.width = x + w;
  }
  if (current.words.length > 0) {
    lines.push(current);
  }
  return lines;
};

export const roundRect = (
  ctx: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
};
