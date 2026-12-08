/**
 * A page's name in the contents: its `short_title` when it has one, else its
 * `title`. The contents may call the index page "Welcome" while its heading
 * is longer. The contents rail, the previous and next links and the document
 * title all use it.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */
export function pageName(page?: { title?: string; short_title?: string }): string {
  return (page?.short_title || page?.title || '').trim();
}

/**
 * The document title (`<title>`, og:title): the page's name in the contents
 * (pageName), then the manual's, as "Reviewing on GitHub · QuantEcon
 * Translation Manual". A page with no title, or one named as the manual is,
 * gets a single name.
 */
export function documentTitle(
  page?: { title?: string; short_title?: string },
  siteTitle?: string,
): string {
  const name = pageName(page);
  const site = (siteTitle ?? '').trim();
  if (!name) return site;
  if (!site || name === site) return name;
  return `${name} · ${site}`;
}

/**
 * The header's brand: the organisation, "QuantEcon", then the manual's
 * name, which is the project title less a leading "QuantEcon" ("QuantEcon
 * Translation Manual" is "QuantEcon" and "Translation Manual"). A title that
 * does not start with it is the name as it stands; a title that is only
 * "QuantEcon" is the name alone.
 */
export function brandOf(projectTitle?: string): { org?: string; name: string } {
  const title = (projectTitle ?? '').trim();
  if (title === 'QuantEcon') return { name: title };
  return { org: 'QuantEcon', name: title.replace(/^QuantEcon\s+/, '') };
}
