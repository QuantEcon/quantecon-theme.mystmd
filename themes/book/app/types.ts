import type { SiteLoader } from '@myst-theme/common';

/**
 * The site options the book theme reads. Every key is declared in
 * template.yml: the MyST CLI drops any `site.options` key the template does
 * not declare, so keep the two in step.
 */
export interface BookOptions {
  /** `light` (the default), `dark` or `system`: the scheme a reader sees before choosing one. */
  default_color_scheme?: string;
  /** Short title for the masthead; defaults to the project title before any colon. */
  masthead_title?: string;
  /** Upstream book-theme's logo options, shown in the masthead. */
  logo?: string;
  logo_dark?: string;
  logo_alt?: string;
  logo_text?: string;
  /** Series line above the title on the cover; defaults to the venue title. */
  series?: string;
  /** Licence line for the cover and colophon, when the project sets none. */
  license_label?: string;
  /** The label above the cover's print-edition card (the `print_edition` part); "The printed book" when unset. */
  print_edition_label?: string;
  // Meta / SEO and analytics, as in the lecture theme.
  twitter?: string;
  site_url?: string;
  og_logo_url?: string;
  twitter_logo_url?: string;
  favicon?: string;
  analytics_google?: string;
  analytics_plausible?: string;
  hide_search?: boolean;
  /** Citations as numbers, `[1]`; the references list is numbered to match. */
  numbered_references?: boolean;
  // The Cite menu (app/components/CiteMenu.tsx).
  /** The book's publisher, for the citation and citation_publisher; defaults to the venue title. */
  publisher?: string;
  /** A ready-made BibTeX file: its path among the site's public files. Its text is CITATION_BIB below. */
  citation_bib?: string;
  /**
   * Where "Report it" leads (app/reportError.ts): a URL with `{url}` (the
   * page's public URL) and `{title}` (the page's title), each URL-encoded.
   * Unset, no page shows the link.
   */
  report_error_url?: string;
}

/** The root loader's data (app/root.tsx): the site, and the book's own BibTeX, read on the server. */
export type BookSiteLoader = SiteLoader & {
  /** The text of the `citation_bib` file, when the book sets one and it could be read. */
  CITATION_BIB?: string;
};
