import { slugToUrl } from 'myst-common';

/**
 * The "Report an error" link's address (app/components/ReportError.tsx), from
 * the `report_error_url` site option: a URL with the placeholders `{url}`, the
 * page's public URL, and `{title}`, the page's title. For Economic Networks
 *
 *   https://github.com/QuantEcon/book-networks.myst/issues/new?template=erratum.yml&page={url}&title=Error:%20{title}
 *
 * opens the book's GitHub issue form with the page filled in.
 *
 * Each value is encoded with `encodeURIComponent` before it goes in, since a
 * page URL can hold `#` and a title `&` or `:`, which would otherwise end the
 * query parameter or start a fragment. Every occurrence of a placeholder is
 * filled; the rest of the template, already-encoded parts such as `%20`
 * included, is left as it is. An unknown value fills its placeholder with
 * nothing.
 *
 * No template (unset, empty or blank), no link: undefined.
 *
 * Pure TypeScript with no React; tests/unit/report-error.test.mjs runs it and
 * `pagePath` below.
 */
export function reportErrorHref(
  template: string | undefined,
  values: { url?: string; title?: string },
): string | undefined {
  const t = template?.trim();
  if (!t) return undefined;
  // A replacer function, not a replacement string: a `$` in a title is text.
  return t.replace(/\{(url|title)\}/g, (_, key: 'url' | 'title') => encodeURIComponent(values[key] ?? ''));
}

/**
 * The page's path below the base URL, from its slug, for `pageUrl`
 * (packages/common/seo.ts), which makes it the page's public URL: `ch-one`
 * is `/ch-one`, and `pageUrl` adds the origin, the base URL and the trailing
 * slash, and makes the index page's slug the project's root. Taken from the
 * slug, not the browser's address, so a reader who arrived at `/ch-one`,
 * `/ch-one/` or `/ch-one/index.html` reports the same page, and the server
 * and the browser build the same path.
 */
export function pagePath(slug?: string, projectSlug?: string): string {
  return `/${[projectSlug, slug ? slugToUrl(slug) : ''].filter(Boolean).join('/')}`;
}
