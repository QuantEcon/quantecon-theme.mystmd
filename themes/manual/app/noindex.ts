/**
 * The `noindex` site option: the site paths whose pages search engines are
 * asked to leave out, for sections still in development. A page under one
 * carries `NOINDEX_META` in its head (app/components/ManualPage.tsx) and is
 * left out of sitemap.xml (app/routes/[sitemap.xml].tsx). Both ask
 * `noindexMatcher`, so the two cannot disagree.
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
 * `path` without the base URL's segments in front. The base is removed only
 * where it is a real prefix, with a segment after it, and never on an exact
 * match, as `pageUrl` in packages/common/seo.ts does: the router hands over
 * paths below the base already, and a site whose first folder is named as
 * its base would otherwise have that folder read as the whole site.
 */
function belowBase(path: string[], base: string[]): string[] {
  if (!base.length || path.length <= base.length) return path;
  return base.every((segment, i) => path[i] === segment) ? path.slice(base.length) : path;
}

/**
 * Whether a page is under one of the option's prefixes, as a function of the
 * page's path (`/drafts/intro/`, `/drafts/intro`, or `/` or `''` for the
 * index).
 *
 * - `option` is the option's value: a list of prefixes. The CLI turns a
 *   single string into a list of one, and a bare string here counts as one
 *   prefix too. Blank items and items that are not strings are skipped, so
 *   an empty list, or no option, matches nothing.
 * - A prefix matches whole path segments: `drafts` matches `/drafts/` and
 *   `/drafts/intro/`, but not `/drafts-old/`. Matching is case-sensitive,
 *   as URL paths are.
 * - Leading and trailing slashes count for nothing on either side, nor does
 *   the base URL at the front of either (see `belowBase`).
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
    const page = belowBase(segmentsOf(path ?? ''), base);
    return prefixes.some(
      (prefix) => prefix.length <= page.length && prefix.every((segment, i) => page[i] === segment),
    );
  };
}
