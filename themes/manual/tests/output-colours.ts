/**
 * The tokens a notebook cell's outputs are drawn with (styles/outputs.css):
 * each kind of output's frame, by the class it takes (`qm-output--` and the
 * kind, app/outputs.ts), with its text and its border; and the colours of the
 * runs that ANSI escape codes mark in a stream or a traceback (ANSI_COLOURS).
 *
 * tests/unit/contrast.test.mjs checks every text colour here on its
 * background, and each ANSI colour on the background of each frame that can
 * hold one; tests/unit/outputs.test.mjs checks styles/outputs.css's ANSI
 * palette against ANSI_COLOURS; tests/e2e/outputs.spec.ts checks the
 * fixture's rendered outputs against the same tokens, in both colour modes.
 *
 * Plain TypeScript with no imports, so tests/unit reads it under
 * `node --test`.
 */

export type OutputColours = {
  /** What the output's text is drawn in, where the theme sets it. */
  text?: string;
  /** What the output sits on. */
  background: string;
  /** Its frame's border, where it has one. */
  border?: string;
};

export const OUTPUT_COLOURS = {
  /** A result shown as plain text, such as a number. */
  text: { text: 'fg', background: 'bg', border: 'rule' },
  /** What a cell printed. */
  stream: { text: 'fg', background: 'bg', border: 'rule' },
  /** What a cell printed on its error stream, as a warning is. */
  stderr: { text: 'fg', background: 'caution-soft', border: 'caution-rule' },
  /** A traceback. */
  error: { text: 'fg', background: 'caution-soft', border: 'caution-rule' },
  /** A PNG, JPEG, GIF or BMP image, in its own colours. */
  image: { background: 'bg', border: 'rule' },
  /** An SVG image, in its own colours. */
  svg: { background: 'bg', border: 'rule' },
  /** HTML, such as a pandas table: its text and a table's cells. */
  html: { text: 'fg', background: 'bg', border: 'rule' },
  /** A table's header row, in HTML. */
  htmlHeader: { text: 'fg', background: 'surface' },
  /** A Plotly chart, in the figure's own colours. */
  plotly: { background: 'bg', border: 'rule' },
  /** What an output that is loading, or failed to load, shows. */
  note: { text: 'muted', background: 'bg' },
} satisfies Record<string, OutputColours>;

/** The frames whose text can carry ANSI colours. */
export const ANSI_FRAMES = ['stream', 'stderr', 'error'] satisfies (keyof typeof OUTPUT_COLOURS)[];

/**
 * Each of the sixteen ANSI colours, as @myst-theme/styles names it
 * (`--ansi-red`, `--ansi-bright-red`), and the token it is drawn in. The
 * 256-colour palette's colours are each one of these, in @myst-theme/styles'
 * restricted palette.
 */
export const ANSI_COLOURS = {
  black: 'fg',
  red: 'caution',
  green: 'code-keyword',
  yellow: 'caution',
  blue: 'accent-strong',
  magenta: 'accent-strong',
  cyan: 'code-string',
  white: 'muted',
  'bright-black': 'muted',
  'bright-red': 'caution',
  'bright-green': 'code-keyword',
  'bright-yellow': 'caution',
  'bright-blue': 'accent-strong',
  'bright-magenta': 'accent-strong',
  'bright-cyan': 'code-string',
  'bright-white': 'muted',
} satisfies Record<string, string>;
