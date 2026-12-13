import type { SiteLoader } from '@myst-theme/common';

/**
 * The site options the manual theme reads. Every key is declared in
 * template.yml: the MyST CLI drops any `site.options` key the template does
 * not declare, so keep the two in step.
 */
export interface ManualOptions {
  /** `light` (the default), `dark` or `system`: the scheme a reader sees before choosing one. */
  default_color_scheme?: string;
  favicon?: string;
  analytics_google?: string;
  analytics_plausible?: string;
  /**
   * Site paths kept out of search engines (app/noindex.ts). The CLI gives a
   * list, also for a single path.
   */
  noindex?: string[] | string;
  /**
   * The manual's public URL: its origin, then the base URL, names the pages in
   * sitemap.xml and robots.txt (siteRoot in @quantecon/theme-common).
   */
  site_url?: string;
  /**
   * The toc group titles whose contents start open in the rail (openGroups in
   * app/nav.ts); without it every group is open. The CLI gives a list, also
   * for a single title.
   */
  contents_open?: string[] | string;
}

/**
 * The root route's loader data: the site manifest and serving details, and
 * the index page's name in the contents. The manifest names every page but
 * the index, so the root loader reads it from the index page.
 */
export type ManualSiteLoader = SiteLoader & { INDEX_TITLE?: string };
