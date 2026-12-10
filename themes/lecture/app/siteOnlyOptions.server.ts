/**
 * Template options that take effect only from myst.yml's `site.options`.
 *
 * mystmd checks a page's `site:` front matter against the same option list as
 * `site.options`, and a template option cannot be marked site-wide only, so
 * `site: {persistent_sidebar: true}` on a page passes `myst build` and then
 * does nothing: the theme reads these options from the site manifest, which a
 * page's front matter never reaches. The route loaders call
 * `warnSiteOnlyPageOptions` so that the author hears about it on the console
 * of `myst start` or `myst build --html`. Plain TypeScript with no imports, so
 * it runs under `node --test` with type stripping.
 *
 * Like every option, these have no `default` in template.yml
 * (docs/configuration.md): mystmd writes a default into every page's `site:`
 * as well, and every page would then warn.
 */
export const SITE_ONLY_OPTIONS = ['persistent_sidebar'] as const;

/** The site-only options a page's front matter sets, whatever their values. */
export function siteOnlyOptionsOnPage(frontmatter: unknown): string[] {
  const site = (frontmatter as { site?: unknown } | null | undefined)?.site;
  if (!site || typeof site !== 'object') return [];
  return SITE_ONLY_OPTIONS.filter((id) => (site as Record<string, unknown>)[id] !== undefined);
}

export function siteOnlyOptionWarning(page: string, option: string): string {
  return (
    `[quantecon-theme] ${page}: \`site: ${option}\` in a page's front matter is ignored. ` +
    `${option} is a site-wide option only: set it under \`site.options\` in myst.yml.`
  );
}

type PageLike = { location?: string; slug?: string; frontmatter?: unknown };

/**
 * Returns a function that warns, through `warn`, about the site-only options
 * a page sets: once per page for as long as the returned function lives, so a
 * server that renders the page on every request warns only on the first.
 */
export function siteOnlyOptionWarner(warn: (message: string) => void) {
  const warned = new Set<string>();
  return (page: PageLike | undefined) => {
    if (!page) return;
    // `location` is the source file, which is what the author edits.
    const name = page.location || page.slug || 'a page';
    if (warned.has(name)) return;
    const options = siteOnlyOptionsOnPage(page.frontmatter);
    if (!options.length) return;
    warned.add(name);
    for (const option of options) warn(siteOnlyOptionWarning(name, option));
  };
}

/**
 * One per server process. On stderr, which myst prints as an error: under
 * `myst build --html` it shows the renderer's stdout only with `--debug`.
 */
export const warnSiteOnlyPageOptions = siteOnlyOptionWarner((message) => console.warn(message));
