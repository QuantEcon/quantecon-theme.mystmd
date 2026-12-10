/**
 * The `noindex` site option: the site paths whose pages search engines are
 * asked to leave out, for sections still in development. A page under one
 * carries `NOINDEX_META` in its head (app/components/ManualPage.tsx) and is
 * left out of sitemap.xml (app/routes/[sitemap.xml].tsx). Both ask
 * `noindexMatcher`, so the two cannot disagree. When the prefixes cover
 * every page, the shell also shows an "In development" chip; it asks
 * `noindexCoversSite`, which asks `noindexMatcher` too.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

/** The robots tag of a page under a `noindex` prefix, as a route's `meta` returns it. */
export const NOINDEX_META = { name: 'robots', content: 'noindex' };

/** `/drafts/intro/` and `drafts/intro` are both `['drafts', 'intro']`; `/` is `[]`. */
function segmentsOf(path: string): string[] {
  return path.split('/').filter((segment) => segment !== '');
}

/**
 * A prefix without the base URL's segments in front, so that one written as
 * the address bar shows it (`/manual/drafts/` under the base URL `/manual`)
 * names the same pages as one written below the base (`drafts/`). The base
 * is removed only where it is a real prefix, with a segment after it, and
 * never on an exact match, as `pageUrl` in packages/common/seo.ts does: a
 * prefix that is just the base (`/manual/`) names the site's own `manual/`
 * folder, not the whole site, which is `/`.
 */
function belowBase(prefix: string[], base: string[]): string[] {
  if (!base.length || prefix.length <= base.length) return prefix;
  return base.every((segment, i) => prefix[i] === segment) ? prefix.slice(base.length) : prefix;
}

/**
 * Whether a page is under one of the option's prefixes, as a function of the
 * page's path below the site's base URL (`/drafts/intro/`, `/drafts/intro`,
 * or `/` or `''` for the index), as the router and sitemap.xml give it.
 *
 * - `option` is the option's value: a list of prefixes. The CLI turns a
 *   single string into a list of one, and a bare string here counts as one
 *   prefix too. Blank items and items that are not strings are skipped, so
 *   an empty list, or no option, matches nothing.
 * - A prefix matches whole path segments: `drafts` matches `/drafts/` and
 *   `/drafts/intro/`, but not `/drafts-old/`. Matching is case-sensitive,
 *   as URL paths are.
 * - Leading and trailing slashes count for nothing on either side.
 * - A prefix may start with the base URL `baseurl` (see `belowBase`). The
 *   page's path is matched as it is: it is already below the base, so a
 *   first folder named as the base is a folder like any other.
 * - `/` matches every page, the index included.
 */
export function noindexMatcher(option: unknown, baseurl?: string): (path: string) => boolean {
  const base = segmentsOf((baseurl ?? '').trim());
  const items = typeof option === 'string' ? [option] : Array.isArray(option) ? option : [];
  const prefixes = items
    .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    .map((item) => belowBase(segmentsOf(item.trim()), base));
  if (!prefixes.length) return () => false;
  return (path) => {
    const page = segmentsOf(path ?? '');
    return prefixes.some(
      (prefix) => prefix.length <= page.length && prefix.every((segment, i) => page[i] === segment),
    );
  };
}

/**
 * Whether the option keeps the whole site out of search engines: whether
 * one of its prefixes matches the index page. Only `/` does, and `/`
 * matches every page. A prefix such as `elements/` covers some pages only,
 * and so does the base URL on its own, which names the site's folder of
 * that name (see `belowBase`). The shell then shows the "In development"
 * chip (app/components/StatusChip.tsx).
 */
export function noindexCoversSite(option: unknown, baseurl?: string): boolean {
  return noindexMatcher(option, baseurl)('/');
}
