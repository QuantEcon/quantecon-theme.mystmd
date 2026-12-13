/**
 * What the manual's list and table renderers (app/renderers.tsx) read from
 * the mdast nodes mystmd writes:
 *
 *   - where an ordered list's numbering starts, so a step list that
 *     continues a procedure (`4.` after a note) numbers its markers from
 *     there;
 *   - whether a list item opens with bold text, which a step list sets on a
 *     line of its own as the step's title;
 *   - which of a table's rows are its header, which go in a <thead>;
 *   - whether a table cell holds text, whose column keeps a minimum width
 *     on a phone, or a short value, whose column keeps its own.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

export type BlockNode = {
  type?: string;
  children?: BlockNode[];
  [field: string]: unknown;
};

/**
 * The number an ordered list starts at: its `start` (mystmd writes the
 * number of the list's first item, 1 for a list written from `1.`), or 1.
 */
export function listStart(list: BlockNode): number {
  const { start } = list;
  return typeof start === 'number' && Number.isInteger(start) ? start : 1;
}

/**
 * True when a list item's first paragraph starts with bold text, as a step
 * written `1. **Open the invitation.** Use the link …` does. Bold text after
 * other text (`1. Click **Approve**.`) does not count.
 */
export function opensWithStrong(item: BlockNode): boolean {
  const first = item.children?.[0];
  return first?.type === 'paragraph' && first.children?.[0]?.type === 'strong';
}

/**
 * A table's rows split into its header (the rows at its top whose cells are
 * all header cells: a pipe table's first row, a `{list-table}`'s
 * `:header-rows:`) and its body. A table with no other rows keeps them all
 * in its body.
 */
export function tableSections(table: BlockNode): { head: BlockNode[]; body: BlockNode[] } {
  const rows = table.children ?? [];
  let n = 0;
  while (n < rows.length && isHeaderRow(rows[n])) n++;
  if (n === rows.length) return { head: [], body: rows };
  return { head: rows.slice(0, n), body: rows.slice(n) };
}

function isHeaderRow(row: BlockNode): boolean {
  const cells = row.children ?? [];
  return row.type === 'tableRow' && cells.length > 0 && cells.every((cell) => cell.header === true);
}

/**
 * True when a table cell holds text rather than a short value: more than
 * ten letters outside its inline code, keys and maths. On a phone a text
 * cell's column keeps a minimum width (styles/blocks.css), and a column of
 * numbers, dates, keys, code or a word or two keeps its own: digits and
 * punctuation are not letters, and ten letters make a word or two, which
 * the minimum would leave mostly empty. A Chinese, Japanese or Korean
 * character counts as two, as it is about twice as wide as a Latin letter.
 */
export function holdsText(cell: BlockNode): boolean {
  return letters(cell) > 10;
}

// By Script_Extensions, so the long-vowel mark ー, which hiragana and
// katakana share, counts as wide.
const WIDE = /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Hangul}]/u;

/**
 * The letters in a node's text, a wide character counting as two. Inline
 * code and maths carry their text in `value`, not in text nodes, so they
 * count for nothing; a key's text is in a text node, so it is skipped.
 */
function letters(node: BlockNode): number {
  if (node.type === 'keyboard') return 0;
  if (node.type === 'text' && typeof node.value === 'string') {
    let n = 0;
    for (const letter of node.value.match(/\p{L}/gu) ?? []) n += WIDE.test(letter) ? 2 : 1;
    return n;
  }
  return (node.children ?? []).reduce((sum, child) => sum + letters(child), 0);
}
