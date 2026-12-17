import type { GenericNode, GenericParent } from 'myst-common';

/**
 * The printed book, a card under the cover's buttons
 * (app/components/PrintEdition.tsx), from the site part `print_edition`:
 *
 *   site:
 *     parts:
 *       print_edition: |
 *         **Cambridge University Press, 2024**
 *
 *         Structural Analysis in the Social Sciences · [doi:10.1017/9781009456340](https://doi.org/10.1017/9781009456340)
 *
 *         - [Buy from Cambridge](https://www.cambridge.org/…)
 *         - [Buy on Amazon](https://www.amazon.com/…)
 *
 * The part's prose shows as written. A list at its end whose every item is a
 * single link becomes the card's buy buttons, the first filled; a list that
 * is not all links stays a list. No part, no card.
 *
 * Plain data in, plain data out, so it is unit-tested without React
 * (tests/unit/print-edition.test.mjs).
 */

/** The card's label when the site sets no `print_edition_label`. */
export const PRINT_EDITION_LABEL = 'The printed book';

/** A buy button: the link's URL and its text, as mdast. */
export type BuyLink = { url: string; children: GenericNode[] };

/** The card's content: the prose, as mdast, and the buy buttons. */
export type PrintEdition = { prose: GenericNode[]; links: BuyLink[] };

/** The card's label: the site's `print_edition_label`, else the theme's. */
export function printEditionLabel(option?: unknown): string {
  return typeof option === 'string' && option.trim() ? option.trim() : PRINT_EDITION_LABEL;
}

/** Whitespace a parser can leave between nodes. */
const blank = (node: GenericNode) => node.type === 'text' && !String(node.value ?? '').trim();

/** A list item's one link, alone or as its paragraph's whole content; else undefined. */
function soleLink(item: GenericNode): GenericNode | undefined {
  let nodes = (item.children ?? []).filter((n) => !blank(n));
  if (nodes.length === 1 && nodes[0].type === 'paragraph') {
    nodes = (nodes[0].children ?? []).filter((n) => !blank(n));
  }
  const [link] = nodes;
  return nodes.length === 1 && link.type === 'link' && link.url ? link : undefined;
}

/**
 * A link to doi.org, as written, where mystmd has made it a citation.
 *
 * When doi.org knows a linked DOI, mystmd turns the link into a narrative
 * `cite` (myst-cli's `transformLinkedDOIs`), keeping its `url`. If the
 * link's text was itself a DOI, as in "doi:10.1017/9781009456340", it drops
 * the text and fills in the citation's, "Sargent & Stachurski (2024)"
 * (`transformCitations`). A part has no references for the citation to
 * resolve against, so it would show that text with no link. The card shows
 * the link instead: the author's own text when mystmd kept it (text from the
 * source has a `position`; text mystmd makes up has none), else `doi:` and
 * the DOI.
 */
function asWritten(node: GenericNode): GenericNode {
  if (node.type === 'cite' && typeof node.url === 'string') {
    const own = (node.children ?? []).some((n) => n.position);
    let doi = '';
    try {
      doi = decodeURIComponent(new URL(node.url).pathname.replace(/^\//, ''));
    } catch {
      // Not a URL: keep the text mystmd gave it.
    }
    const children = own || !doi ? (node.children ?? []) : [{ type: 'text', value: `doi:${doi}` }];
    return { type: 'link', url: node.url, children };
  }
  return node.children ? { ...node, children: node.children.map(asWritten) } : node;
}

/**
 * The card's prose and buy buttons from the part's mdast (`config.parts
 * .print_edition.mdast`), or undefined when the part is missing or empty.
 * mystmd gives a part as a root holding one block (`data.part`) of its
 * content; the input is not changed.
 */
export function splitPrintEdition(mdast?: GenericParent | GenericNode): PrintEdition | undefined {
  let nodes = mdast?.children ?? [];
  if (nodes.length === 1 && nodes[0].type === 'block') nodes = nodes[0].children ?? [];
  nodes = nodes.filter((n) => !blank(n)).map(asWritten);
  if (nodes.length === 0) return undefined;
  const last = nodes[nodes.length - 1];
  const links = last.type === 'list' ? (last.children ?? []).map(soleLink) : [];
  if (links.length > 0 && links.every(Boolean)) {
    return {
      prose: nodes.slice(0, -1),
      links: (links as GenericNode[]).map((l) => ({ url: l.url as string, children: l.children ?? [] })),
    };
  }
  return { prose: nodes, links: [] };
}
