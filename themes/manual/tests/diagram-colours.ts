/**
 * The tokens a diagram is drawn with (styles/diagrams.css): each `d-*`
 * class's fill and stroke, and what a diagram's text and lines sit on.
 *
 * tests/unit/contrast.test.mjs checks every text class against every
 * background in DIAGRAM_BACKGROUNDS at 4.5:1, and every mark (a line, an
 * arrowhead, a point) at 3:1, in both colour modes; tests/e2e/diagrams.spec.ts
 * checks the rendered diagrams against the same tokens.
 *
 * Plain TypeScript with no imports, so tests/unit reads it under
 * `node --test`.
 */

export type DiagramPaint = {
  /** The fill, as a token, or `none`. */
  fill: string;
  /** The stroke, as a token, where the class sets one. */
  stroke?: string;
  /** What the class draws: text (4.5:1), a mark the reader must see (3:1), or a shape. */
  role: 'text' | 'mark' | 'shape';
};

export const DIAGRAM_CLASSES = {
  'd-node': { fill: 'bg', stroke: 'rule', role: 'shape' },
  'd-node-accent': { fill: 'accent-soft', stroke: 'accent', role: 'shape' },
  'd-node-quiet': { fill: 'surface-2', stroke: 'rule', role: 'shape' },
  'd-band': { fill: 'surface-2', role: 'shape' },
  'd-band-label': { fill: 'muted', role: 'text' },
  'd-label': { fill: 'fg', role: 'text' },
  'd-sub': { fill: 'muted', role: 'text' },
  'd-mono': { fill: 'muted', role: 'text' },
  'd-edge': { fill: 'none', stroke: 'muted', role: 'mark' },
  'd-flow': { fill: 'none', stroke: 'accent', role: 'mark' },
  'd-flow-dash': { fill: 'none', stroke: 'accent', role: 'mark' },
  'd-edge-label': { fill: 'muted', role: 'text' },
  'd-flow-label': { fill: 'accent-strong', role: 'text' },
  'd-arrow': { fill: 'muted', role: 'mark' },
  'd-arrow-accent': { fill: 'accent', role: 'mark' },
  'd-dot': { fill: 'accent', role: 'mark' },
  'd-num': { fill: 'accent-strong', role: 'text' },
} satisfies Record<string, DiagramPaint>;

/**
 * Everything a diagram's text or marks can sit on: the frame, and the fill
 * of each shape (a node, the reader's node, a quiet node or a band). Text of
 * any class may stand on any of them.
 */
export const DIAGRAM_BACKGROUNDS = ['surface', 'bg', 'accent-soft', 'surface-2'];

/** The figure's frame, and its caption on the frame's background. */
export const DIAGRAM_FRAME = { background: 'surface', border: 'rule', caption: 'muted' };
