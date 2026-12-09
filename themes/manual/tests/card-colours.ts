/**
 * The tokens cards and reading paths are drawn with (styles/cards.css):
 * each part's text, the background it sits on, and its border, where it
 * has one.
 *
 * tests/unit/contrast.test.mjs checks every text colour against its
 * background; tests/e2e/cards.spec.ts checks the rendered cards on the
 * home page and the cards page against the same tokens, in both colour
 * modes.
 *
 * Plain TypeScript with no imports, so tests/unit reads it under
 * `node --test`.
 */

export type CardColours = {
  /** What the part's text is drawn in, where it sets it. */
  text?: string;
  /** What the part sits on. */
  background: string;
  /** Its border, where it has one. */
  border?: string;
};

export const CARD_COLOURS = {
  /** A card: its frame, and the text colour it sets. */
  card: { text: 'fg', background: 'bg', border: 'rule' },
  /** A card's title: a language's own name, a step's title. */
  title: { text: 'fg', background: 'bg' },
  /** A line of bold text alone: a language's English name. */
  name: { text: 'fg', background: 'bg' },
  /** The rest of a card's text: a language's phase, a step's description. */
  text: { text: 'muted', background: 'bg' },
  /** A step's "Step 1" label. */
  stepLabel: { text: 'accent', background: 'bg' },
  /** The arrow after the title of a card that opens in a new tab. */
  arrow: { text: 'muted', background: 'bg' },
  /** A card that is a link, under the pointer: its border. */
  hover: { background: 'bg', border: 'accent' },
  /** A card's header and footer, ruled off from its body. */
  band: { text: 'muted', background: 'surface', border: 'rule' },
} satisfies Record<string, CardColours>;
