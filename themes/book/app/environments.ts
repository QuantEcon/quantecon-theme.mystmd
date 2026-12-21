import type { GenericNode } from 'myst-common';

/**
 * Whether a theorem environment's label runs on into its body, as in print:
 *
 *   Theorem 2.3.1 (Banach).  A contraction on a complete metric space …
 *
 * It does when the body opens with a paragraph. Over anything else, a list,
 * display maths or code, the label takes a line of its own, since a list's
 * first marker or a block set beside it would collide with it. An algorithm
 * always takes its title on a line of its own, as an algorithm's caption
 * does in print. A comment renders nothing, so it is passed over.
 *
 * `body` is the environment's children after its title. The renderer marks
 * an environment whose label runs on `qb-env--runin` (styles/book.css).
 */
export function labelRunsIn(kind: string | undefined, body: GenericNode[] | undefined): boolean {
  if (kind === 'algorithm') return false;
  const first = body?.find((node) => node.type !== 'comment');
  return first?.type === 'paragraph';
}
