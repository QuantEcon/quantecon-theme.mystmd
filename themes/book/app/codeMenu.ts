/**
 * The Code menu's data: the links a book lists in its `code` site part, and
 * the row for its website's source (`project.github`). Pure TypeScript with
 * no imports at run time, so tests/unit/code-menu.test.mjs runs it under
 * `node --test` with type stripping.
 *
 * The part is a markdown list, one link per item, with the description after
 * it, which mystmd gives the theme as mdast (`config.parts.code.mdast`):
 *
 *   - [Jupyter notebooks](https://github.com/…/ipynb): The book's code, on GitHub
 *   - [Python package](https://pypi.org/project/quantecon-book-networks/): `quantecon-book-networks`
 *
 * An item's link text is the row's title, its URL the target, and the text
 * after it, less a leading colon or dash, the description; inline code in
 * the description stays code. A link in bold or italics counts, and so does
 * a link to a DOI that mystmd has made a citation (`cite`), which it does
 * whenever doi.org answers during the build. An item that does not start
 * with a link to an http(s) URL is skipped, and so is a list inside an item:
 * the menu has one level.
 */

/** A run of a row's description: plain text, or inline code (drawn in the mono face). */
export type CodeText = { value: string; code?: boolean };

/** The icon a row shows: by the link's host, or `source` for the website's source. */
export type CodeIcon = 'notebook' | 'github' | 'package' | 'link' | 'source';

/** One row of the Code menu (app/components/CodeMenu.tsx). */
export type CodeLink = {
  /** The row's title: the link's text. */
  title: string;
  /** The link's URL, absolute http(s). */
  url: string;
  /** The text after the link, as runs; empty when there is none. */
  description: CodeText[];
  icon: CodeIcon;
};

/** An mdast node, as far as this module reads one. */
type Node = { type: string; value?: string; url?: string; children?: Node[] };

/** The plain text of a node and its children. */
function textOf(node: Node): string {
  if (typeof node.value === 'string') return node.value;
  if (node.type === 'break') return ' ';
  return (node.children ?? []).map(textOf).join('');
}

/** The URL if it is absolute http(s), else undefined. */
function httpUrl(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A row's icon, from its URL: a package for PyPI, a notebook for a link to
 * notebooks (`ipynb` or `notebook` in its path, on any host), the GitHub mark
 * for any other github.com link, and a plain link otherwise.
 */
export function linkIcon(url: string): CodeIcon {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'link';
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host === 'pypi.org' || host.endsWith('.pypi.org')) return 'package';
  if (/ipynb|notebook/i.test(parsed.pathname)) return 'notebook';
  if (host === 'github.com') return 'github';
  return 'link';
}

/**
 * A description's runs from the nodes after the link: inline code stays code,
 * also inside emphasis, bold or a link (`*`pip install x`*`), and anything
 * else is its plain text. Whitespace runs collapse to one space, one leading
 * separator (a colon, or a dash of one or two characters) and the spaces
 * around it go, and so do trailing spaces: `: --help shows usage` keeps its
 * `--help`.
 */
function describe(nodes: Node[]): CodeText[] {
  const runs: CodeText[] = [];
  const add = (run: CodeText) => {
    if (!run.code) run.value = run.value.replace(/\s+/g, ' ');
    const last = runs[runs.length - 1];
    if (last && !last.code && !run.code) last.value += run.value;
    else runs.push(run);
  };
  // Formatting is flattened, all the way down, around any code it holds.
  const walk = (node: Node) => {
    if (node.type === 'inlineCode') add({ value: node.value ?? '', code: true });
    else if (typeof node.value === 'string' || !node.children) add({ value: textOf(node) });
    else node.children.forEach(walk);
  };
  nodes.forEach(walk);
  // The separator between the link and its description: `: `, ` - `, ` -- `,
  // ` — `. Text runs are merged, so the first is all the text before any code.
  if (runs.length && !runs[0].code) {
    runs[0].value = runs[0].value.replace(/^\s*(?::|[-–—]{1,2})\s*/, '').trimStart();
    if (!runs[0].value) runs.shift();
  }
  while (runs.length && !runs[runs.length - 1].code) {
    const last = runs[runs.length - 1];
    last.value = last.value.trimEnd();
    if (last.value) break;
    runs.pop();
  }
  return runs.filter((run) => run.value);
}

/**
 * The DOI a URL names, as `doi:10.5281/zenodo.123`, or undefined: the title
 * of a link to a DOI that has no text of its own.
 */
function doiOf(url: string): string | undefined {
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    // Not percent-encoded as a whole: read it as it is.
  }
  const match = /10\.\d{4,9}\/[^\s?#]+/i.exec(decoded);
  return match ? `doi:${match[0]}` : undefined;
}

/**
 * The link a node is: a `link`, or a `cite` that mystmd made of a link to a
 * DOI (it keeps the `url`), unwrapped from bold or italics that hold it
 * alone. Undefined for anything else.
 */
function linkNode(node?: Node): Node | undefined {
  while (node && (node.type === 'strong' || node.type === 'emphasis') && node.children?.length === 1) {
    node = node.children[0];
  }
  return node && (node.type === 'link' || node.type === 'cite') ? node : undefined;
}

/** The row a list item gives, or undefined when it does not start with a link. */
function itemLink(item: Node): CodeLink | undefined {
  // A list item holds a paragraph; take its inline content.
  const first = item.children?.[0];
  const inline = first?.type === 'paragraph' ? (first.children ?? []) : (item.children ?? []);
  const start = inline.findIndex((n) => !(n.type === 'text' && !(n.value ?? '').trim()));
  const link = linkNode(inline[start]);
  if (!link) return undefined;
  const url = httpUrl(link.url);
  if (!url) return undefined;
  // A citation's text: the link's own, or, where that only repeated the DOI,
  // the narrative citation mystmd renders in its place ("Author (year)",
  // transformCitations' addCitationChildren). Empty only when that rendering
  // failed: then the DOI.
  const title = textOf(link).replace(/\s+/g, ' ').trim() || doiOf(url) || url;
  return { title, url, description: describe(inline.slice(start + 1)), icon: linkIcon(url) };
}

/**
 * The Code menu's rows from the `code` part's mdast, in order: one per item of
 * each list in it, a list inside an item left out. None for no part, an empty
 * one, or one without a list.
 */
export function codeLinks(mdast?: unknown): CodeLink[] {
  const links: CodeLink[] = [];
  const walk = (node: Node) => {
    if (node.type === 'list') {
      for (const item of node.children ?? []) {
        const link = item.type === 'listItem' ? itemLink(item) : undefined;
        if (link) links.push(link);
      }
      return;
    }
    node.children?.forEach(walk);
  };
  if (mdast && typeof mdast === 'object') walk(mdast as Node);
  return links;
}

/**
 * The name of a code host, for the source row: GitHub, else the host itself.
 * mystmd accepts only a `project.github` that names GitHub.
 */
function hostName(host: string): string {
  return host === 'github.com' ? 'GitHub' : host;
}

/**
 * The source row's description, from the repository's URL:
 * `https://github.com/QuantEcon/book-networks.myst` is "book-networks.myst,
 * on GitHub". The repository is the path's second segment (`owner/repo`),
 * else its only one; with neither, "On GitHub". Empty for a URL that does not
 * parse.
 */
export function sourceDescription(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return '';
  }
  const host = hostName(parsed.hostname.toLowerCase().replace(/^www\./, ''));
  const segments = parsed.pathname.split('/').filter(Boolean);
  const repo = (segments[1] ?? segments[0])?.replace(/\.git$/, '');
  return repo ? `${repo}, on ${host}` : `On ${host}`;
}

/**
 * The website's source, `project.github`, as the menu's last row: "This
 * website’s source", described by its repository. Undefined without one.
 */
export function sourceLink(github?: string): CodeLink | undefined {
  if (!github) return undefined;
  const description = sourceDescription(github);
  return {
    title: 'This website’s source',
    url: github,
    description: description ? [{ value: description }] : [],
    icon: 'source',
  };
}
