import type { TemplateOptions } from './types';

/** The layout options NavigationAndArticleWrapper reads. */
export type LayoutOptions = Pick<TemplateOptions, 'hide_toc' | 'hide_search'>;

/**
 * The layout options a page renders with: a page's own `site:` frontmatter
 * block over the site-wide `site.options`, key by key, so a page can turn an
 * option off (`hide_toc: false`) on a site that turns it on. With no page --
 * the not-found page -- the site-wide values apply.
 *
 * NavigationAndArticleWrapper is the one caller, so every page built on it
 * gets the same rule. Pure, for tests/unit/layout-options.test.mjs.
 */
export function layoutOptions(
  site?: TemplateOptions | null,
  page?: TemplateOptions | null,
): LayoutOptions {
  const { hide_toc, hide_search } = { ...site, ...page };
  return { hide_toc, hide_search };
}
