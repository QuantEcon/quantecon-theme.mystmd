/**
 * What the manual's card and grid renderers (app/renderers.tsx) read from
 * the mdast nodes mystmd writes for `{card}` and `{grid}`:
 *
 *   - a card's parts: its header (`^^^` or `:header:`), its body (the title
 *     and the text) and its footer (`+++` or `:footer:`);
 *   - whether a paragraph in a card is bold text alone, as a card's second
 *     name is written (`**Japanese**`), which the card sets at the text
 *     size in the text colour, where the card's other text is small and
 *     muted;
 *   - whether a card's link opens in a new tab, as the stock card's does
 *     for an external address or a file;
 *   - whether a grid is a reading path (`:class: path`), whose cards are
 *     steps in order;
 *   - the column classes the stock grid renderer gives a grid's column
 *     counts (`{grid} 1 2 2 2`), for a path, which is drawn as a list.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

export type CardNode = {
  type?: string;
  value?: unknown;
  children?: CardNode[];
  [field: string]: unknown;
};

/**
 * A card's children split as the stock card renderer splits them: a
 * `header` first and a `footer` last, if the card has them, and the rest,
 * its title included, as its body.
 */
export function cardParts(card: CardNode): { header?: CardNode; body: CardNode[]; footer?: CardNode } {
  const body = [...(card.children ?? [])];
  const header = body[0]?.type === 'header' ? body.shift() : undefined;
  const footer = body[body.length - 1]?.type === 'footer' ? body.pop() : undefined;
  return { header, body, footer };
}

/**
 * True when a paragraph is bold text and nothing else, spaces aside:
 * `**Japanese**`. A paragraph with other text beside the bold
 * (`**French**, published`) does not count.
 */
export function isBoldLine(node: CardNode): boolean {
  if (node.type !== 'paragraph') return false;
  const parts = (node.children ?? []).filter(
    (child) => !(child.type === 'text' && typeof child.value === 'string' && child.value.trim() === ''),
  );
  return parts.length === 1 && parts[0].type === 'strong';
}

/**
 * True when a card has a `:link:` that opens in a new tab, as in the stock
 * card renderer: an address that starts with `http`, or a file
 * (`static`), which mystmd resolves to the file's own address. A page of
 * the site opens in place, through the router.
 */
export function opensInNewTab(card: CardNode): boolean {
  if (typeof card.url !== 'string' || !card.url) return false;
  return card.url.startsWith('http') || !!card.static;
}

/** The classes of a node's `:class:` option. */
function classesOf(node: CardNode): string[] {
  return typeof node.class === 'string' ? node.class.split(/\s+/).filter(Boolean) : [];
}

/** True for a grid with the class `path`: a reading path, whose cards are steps in order. */
export function isPathGrid(node: CardNode): boolean {
  return node.type === 'grid' && classesOf(node).includes('path');
}

const BREAKPOINTS = ['', 'md:', 'lg:', 'xl:'];

/**
 * The stock grid renderer's column classes (myst-to-react's grid.js): four
 * counts are the columns on a phone, then at Tailwind's `md`, `lg` and `xl`
 * widths (768, 1024 and 1280px); any other number of counts sets the first
 * at every width. A count that is not a whole number from 1 to 12 is 3,
 * the stock default (mystmd already writes only 1 to 12).
 */
export function gridColumnClasses(columns: unknown): string {
  const counts = Array.isArray(columns) ? columns : [];
  const count = (n: unknown) => (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 12 ? n : 3);
  if (counts.length !== 4) return `grid-cols-${count(counts[0])}`;
  return counts.map((n, i) => `${BREAKPOINTS[i]}grid-cols-${count(n)}`).join(' ');
}
