/**
 * What the manual's list and table renderers (app/renderers.tsx) read from
 * the mdast nodes mystmd writes:
 *
 *   - where an ordered list's numbering starts, so a step list that
 *     continues a procedure (`4.` after a note) numbers its markers from
 *     there;
 *   - whether a list item opens with bold text, which a step list sets on a
 *     line of its own as the step's title;
 *   - which of a table's rows are its header, which go in a <thead>.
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
export function tableSections<Row extends BlockNode>(table: { children?: Row[] }): { head: Row[]; body: Row[] } {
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
