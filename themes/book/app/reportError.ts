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
 * Pure TypeScript with no React; tests/unit/report-error.test.mjs runs it.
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
