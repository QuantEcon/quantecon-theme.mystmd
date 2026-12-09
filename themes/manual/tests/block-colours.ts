/**
 * The tokens the procedure and reference blocks are drawn with
 * (styles/blocks.css): each block's text, the background it sits on, and
 * its border or line, where it has one.
 *
 * tests/unit/contrast.test.mjs checks every text colour against its
 * background, both mixed with the block's tint where it has one;
 * tests/e2e/blocks.spec.ts checks the rendered blocks against the same
 * tokens, in both colour modes.
 *
 * Plain TypeScript with no imports, so tests/unit reads it under
 * `node --test`.
 */

export type BlockColours = {
  /** What the block's text is drawn in, where the block sets it. */
  text?: string;
  /** What the block, or its text, sits on. */
  background: string;
  /** Its border, rule or line. */
  border?: string;
  /**
   * A colour laid over the block, its text included, at an opacity: the
   * text and the background are each seen mixed with it.
   */
  tint?: { colour: string; opacity: number };
};

export const BLOCK_COLOURS = {
  /** A step's number, in its round marker. */
  stepMarker: { text: 'accent-strong', background: 'accent-soft', border: 'accent-rule' },
  /** The line that joins one step's marker to the next. */
  stepLine: { background: 'bg', border: 'rule' },
  /** A table's frame, and the rules between its rows. */
  table: { background: 'bg', border: 'rule' },
  /** A table's header row. */
  tableHeader: { text: 'muted', background: 'surface' },
  /** A table's caption, above its frame. */
  tableCaption: { text: 'muted', background: 'bg' },
  /** A definition list's term. */
  term: { text: 'fg', background: 'bg' },
  /** A code block: its frame and its code. */
  code: { text: 'fg', background: 'code-bg', border: 'rule' },
  /** A code block's line numbers (`:linenos:`). */
  lineNumber: { text: 'muted', background: 'code-bg' },
  /**
   * An emphasised line's number (`:emphasize-lines:`), under the accent at
   * 10% opacity, which covers the whole line.
   */
  emphasisedLineNumber: { text: 'muted', background: 'code-bg', tint: { colour: 'accent', opacity: 0.1 } },
  /** An emphasised line's code, under the same tint. */
  emphasisedLine: { text: 'fg', background: 'code-bg', tint: { colour: 'accent', opacity: 0.1 } },
  /** A code block's file name (`:filename:`), in the bar above the code. */
  filename: { text: 'muted', background: 'surface', border: 'rule' },
  /** Inline code. */
  inlineCode: { text: 'fg', background: 'code-bg', border: 'rule' },
  /** Inline code inside a link, in the link's colour. */
  linkedCode: { text: 'accent', background: 'code-bg', border: 'rule' },
  /** A key (`{kbd}`). */
  kbd: { text: 'fg', background: 'surface', border: 'rule' },
  /** A block quote: its text, and the rule at its start. */
  quote: { text: 'muted', background: 'bg', border: 'rule' },
  /** An `{epigraph}`'s attribution, under its quotation, which is drawn as a block quote. */
  attribution: { text: 'muted', background: 'bg' },
  /** A thematic break. */
  break: { background: 'bg', border: 'rule' },
} satisfies Record<string, BlockColours>;
