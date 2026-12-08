/**
 * The on-page outline's entries: the page's level-2 headings, in order, with
 * the id the heading renderer gives each (app/renderers.tsx) and its plain
 * text. Read from the page's AST, so the outline is in the server render and
 * matches the page before any script runs.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

export type OutlineEntry = { id: string; title: string };

type Node = {
  type?: string;
  depth?: number;
  value?: string;
  html_id?: string;
  identifier?: string;
  key?: string;
  children?: Node[];
};

/** The outline is shown only when it has at least this many entries. */
const MIN_OUTLINE_ENTRIES = 2;

/** Whether a page with these entries shows the outline. */
export const showsOutline = (entries: OutlineEntry[]) => entries.length >= MIN_OUTLINE_ENTRIES;

/** A node's text, as myst-common's `toText` gives it. */
function textOf(node: Node): string {
  if (typeof node.value === 'string') return node.value;
  return (node.children ?? []).map(textOf).join('');
}

export function outlineOf(tree?: Node | null): OutlineEntry[] {
  const out: OutlineEntry[] = [];
  const walk = (node: Node) => {
    if (node.type === 'heading') {
      const id = node.html_id || node.identifier || node.key;
      if (node.depth === 2 && id) out.push({ id, title: textOf(node).trim() });
      return;
    }
    node.children?.forEach(walk);
  };
  if (tree) walk(tree);
  return out;
}
