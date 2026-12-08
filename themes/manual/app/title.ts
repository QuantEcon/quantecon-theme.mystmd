/**
 * The document title (`<title>`, og:title): the page's name in the contents,
 * then the manual's, as "Reviewing on GitHub · QuantEcon Translation Manual".
 *
 * The page's name is its `short_title` when it has one, else its `title`: the
 * contents may call the index page "Welcome" while its heading is longer. A
 * page with no title, or one named as the manual is, gets a single name.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */
export function documentTitle(
  page?: { title?: string; short_title?: string },
  siteTitle?: string,
): string {
  const name = (page?.short_title || page?.title || '').trim();
  const site = (siteTitle ?? '').trim();
  if (!name) return site;
  if (!site || name === site) return name;
  return `${name} · ${site}`;
}
