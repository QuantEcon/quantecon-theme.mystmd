import type { GenericNode, GenericParent } from 'myst-common';

/**
 * The printed book, a card under the cover's buttons
 * (app/components/PrintEdition.tsx), from the site part `print_edition`,
 * written in myst.yml as markdown. For Economic Networks: a bold line
 * "Cambridge University Press, 2024"; a line "Structural Analysis in the
 * Social Sciences · doi:10.1017/9781009456340", the DOI linked to doi.org;
 * then a list of two links, "Buy from Cambridge" and "Buy on Amazon" (the
 * book's README has the markdown).
 *
 * The part's prose shows as written. A list at its end whose every item is a
 * single link to an absolute http(s) URL becomes the card's buy buttons, the
 * first filled; any other list stays a list. Comments and blank text around
 * it do not count. No part, no card.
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

/** Nodes that show nothing: whitespace a parser leaves between nodes, and `%` comments. */
const silent = (node: GenericNode) =>
  node.type === 'comment' || (node.type === 'text' && !String(node.value ?? '').trim());

/** A buy button's URL: absolute and on the web, so it can open in a new tab as written. */
const WEB_URL = /^https?:\/\//i;

/** A list item's one link to a web URL, alone or as its paragraph's whole content; else undefined. */
function soleLink(item: GenericNode): GenericNode | undefined {
  let nodes = (item.children ?? []).filter((n) => !silent(n));
  if (nodes.length === 1 && nodes[0].type === 'paragraph') {
    nodes = (nodes[0].children ?? []).filter((n) => !silent(n));
  }
  const [link] = nodes;
  return nodes.length === 1 && link.type === 'link' && WEB_URL.test(String(link.url ?? '')) ? link : undefined;
}

/**
 * A DOI in a URL, as doi.org's path or a publisher's page has it, matched in
 * the URL as written: its slash may be escaped (`%2F`), and a query or a
 * fragment ends it. Only the match is decoded, so an escaped `?` or `#` in
 * the DOI itself (`%3F`, `%23`) stays part of it.
 */
const DOI_IN_URL = /10\.\d{4,9}(?:\/|%2F)[^\s?#]+/i;

/**
 * A link to a DOI, as written, where mystmd has made it a citation.
 *
 * When doi.org knows a linked DOI, mystmd turns the link into a narrative
 * `cite` (myst-cli's `transformLinkedDOIs`), keeping its `url`. If the
 * link's text was itself a DOI, as in "doi:10.1017/9781009456340", it drops
 * the text and fills in the citation's, "Sargent & Stachurski (2024)"
 * (`transformCitations`). A part has no references for the citation to
 * resolve against, so it would show that text with no link. The card shows
 * the link instead: the author's own text when mystmd kept it, else `doi:`
 * and the DOI in its URL, else (no DOI to be found in the URL) mystmd's
 * text. Text from the source is told by its `position`, which text mystmd
 * makes up lacks; so does a link written as raw HTML, whose words mystmd's
 * HTML conversion leaves without one, and which then shows its DOI.
 */
function asWritten(node: GenericNode): GenericNode {
  if (node.type === 'cite' && typeof node.url === 'string') {
    const children = node.children ?? [];
    const own = children.some((n) => n.position);
    let doi: string | undefined;
    try {
      const found = node.url.match(DOI_IN_URL)?.[0];
      doi = found && decodeURIComponent(found);
    } catch {
      // A malformed escape: keep mystmd's text.
    }
    const key = node.key;
    const text = doi && !own ? [{ type: 'text', value: `doi:${doi}`, ...(key ? { key: `${key}-doi` } : {}) }] : children;
    return { type: 'link', url: node.url, children: text, ...(key ? { key } : {}) };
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
  nodes = nodes.filter((n) => !silent(n)).map(asWritten);
  if (nodes.length === 0) return undefined;
  const last = nodes[nodes.length - 1];
  const links = last.type === 'list' ? (last.children ?? []).filter((n) => !silent(n)).map(soleLink) : [];
  if (links.length > 0 && links.every(Boolean)) {
    return {
      prose: nodes.slice(0, -1),
      links: (links as GenericNode[]).map((l) => ({ url: l.url as string, children: l.children ?? [] })),
    };
  }
  return { prose: nodes, links: [] };
}

/**
 * Whether the cover's strip of facts shows the project's `doi` as its
 * "Print edition" cell: not when the card shows the printed book, which
 * carries the edition itself (Matt, 2026-12-17: "Hide it with the card").
 * `project.doi` is used as before everywhere else, `citation_doi` included.
 */
export function showsPrintEditionCell(doi: unknown, part?: GenericParent | GenericNode): boolean {
  return !!doi && !splitPrintEdition(part);
}
