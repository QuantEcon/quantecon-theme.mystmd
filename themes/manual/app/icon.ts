/**
 * The manual icon, the header's mark (app/components/ManualIcon.tsx): a
 * bound book seen from the front, with its pages' edge along the foot and a
 * bookmark ribbon at the head. It marks every site built on the theme as a
 * manual, and names no one: the footer's credit says whose theme it is.
 *
 * Drawn on a 24-unit grid in 2-unit strokes with round ends and joins, so
 * it holds at 16px, where a stroke is 1.33px. It has no fill and no text,
 * and is stroked in `currentColor`, so the stylesheet gives it one colour,
 * a `--qm-*` token, in each mode (styles/shell.css).
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

/** The grid. */
export const ICON_VIEWBOX = '0 0 24 24';

/** The stroke's width, in grid units. */
export const ICON_STROKE = 2;

/**
 * The outlines, in drawing order: the cover, from the foot of the spine up
 * and round to the pages' edge, then the ribbon, from the head down to its
 * notch and back.
 */
export const ICON_PATHS: readonly string[] = [
  'M5 19V5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1 0-4h12',
  'M12 3v7l2-1.5 2 1.5V3',
];
