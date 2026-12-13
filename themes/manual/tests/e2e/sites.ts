/**
 * The fixture sites playwright.config.ts starts (tests/serve.sh):
 *
 *   SITE                 the fixture as it is, served by `myst start`
 *   DARK_SITE            the fixture with `default_color_scheme: dark`, built
 *                        by `myst build --html` (the theme's static renderer)
 *                        and served as a static host serves it
 *   SYSTEM_SITE          the same, with `default_color_scheme: system`, and
 *                        with `noindex: [/]` (SYSTEM_NOINDEX), which keeps
 *                        every page out of search engines and shows the
 *                        "In development" chip
 *   MISSPELT_SITE        the same, with a misspelt `default_color_scheme`,
 *                        and with no project `date`, NO_LEDE's page
 *                        without its `subtitle`, and UNGROUPED's page in no
 *                        toc group
 *   BASE_SITE            the fixture built by `myst build --html` for the
 *                        base URL BASE_PATH, as the preview is, and served
 *                        under it, with one `noindex` prefix written with the
 *                        base URL in front (BASE_NOINDEX), and `site_url`
 *                        set to SITE_URL
 *   NOINDEX_SITE         the fixture with `folders: true` and the `noindex`
 *                        prefixes NOINDEX, served by `myst start`
 *   NOINDEX_STATIC_SITE  the same, built by `myst build --html` and served as
 *                        a static host serves it, with the `favicon` option
 *                        FAVICON
 *   CONTENTS_SITE        the fixture with the `contents_open` groups
 *                        CONTENTS_OPEN, served by `myst start`, where the
 *                        router moves the reader between pages (a static
 *                        build's moves are new page loads)
 *
 * SITE, DARK_SITE and MISSPELT_SITE set no `noindex`. Only CONTENTS_SITE sets
 * `contents_open`, so every other site's groups all start open.
 *
 * The fixture sets QuantEcon's logo at the foot of the contents, with a
 * dark-scheme logo, alt text and a link (LOGO), and every site keeps it but
 * three: SYSTEM_SITE drops its dark logo and its link (LOGO_ONLY), BASE_SITE
 * its alt text (LOGO_NO_ALT), and MISSPELT_SITE all four options (NO_LOGO),
 * so it shows no logo.
 */
export const PORT = process.env.PORT || '3131';
export const DARK_PORT = process.env.DARK_PORT || '3132';
export const SYSTEM_PORT = process.env.SYSTEM_PORT || '3133';
export const MISSPELT_PORT = process.env.MISSPELT_PORT || '3134';
export const BASE_PORT = process.env.BASE_PORT || '3135';
export const NOINDEX_PORT = process.env.NOINDEX_PORT || '3136';
export const NOINDEX_STATIC_PORT = process.env.NOINDEX_STATIC_PORT || '3137';
export const CONTENTS_PORT = process.env.CONTENTS_PORT || '3138';
export const SITE = `http://localhost:${PORT}`;
export const DARK_SITE = `http://localhost:${DARK_PORT}`;
export const SYSTEM_SITE = `http://localhost:${SYSTEM_PORT}`;
export const MISSPELT_SITE = `http://localhost:${MISSPELT_PORT}`;
export const BASE_SITE = `http://localhost:${BASE_PORT}`;
export const NOINDEX_SITE = `http://localhost:${NOINDEX_PORT}`;
export const NOINDEX_STATIC_SITE = `http://localhost:${NOINDEX_STATIC_PORT}`;
export const CONTENTS_SITE = `http://localhost:${CONTENTS_PORT}`;
/** The base URL BASE_SITE is built for: every page is under it. */
export const BASE_PATH = '/some/base';
/** BASE_SITE's `site_url`: sitemap.xml and robots.txt name its pages under it. */
export const SITE_URL = 'https://manual.example.org';
/** SYSTEM_SITE's `noindex` option, as YAML: `/` covers every page. */
export const SYSTEM_NOINDEX = '[/]';
/**
 * BASE_SITE's `noindex` option, as YAML: one page, named as the address bar
 * shows it, with the base URL in front; and that page's path below the base
 * URL, as the router and sitemap.xml give it.
 */
export const BASE_NOINDEX = { option: `[${BASE_PATH}/vocabulary/]`, path: '/vocabulary/' };
/** The misspelt value MISSPELT_SITE is built with. */
export const MISSPELT_SCHEME = 'ligth';
/**
 * The page MISSPELT_SITE is built without the `subtitle` of: a page with a
 * `date` of its own whose header has no lede.
 */
export const NO_LEDE = { file: 'vocabulary.md', path: '/vocabulary/' };
/**
 * The page MISSPELT_SITE lists outside every toc group, after the index page
 * at the top of the contents: a page in no group, whose header has no
 * eyebrow, by its file, its path and its title.
 */
export const UNGROUPED = { file: 'changes.md', path: '/changes/', title: "What's changed" };

/**
 * The noindex sites' `noindex` option, as YAML. With `folders: true` the
 * element pages are served under /elements/, so `elements/` is a folder of
 * six pages; `/vocabulary` is one page; `/review` starts the string
 * `/review-round/` but is not one of its path segments, so it lists nothing.
 */
export const NOINDEX = '[elements/, /vocabulary, /review]';

/** The noindex sites' pages under a `noindex` prefix. */
export const NOINDEX_LISTED = [
  '/elements/callouts/',
  '/elements/steps/',
  '/elements/reference/',
  '/elements/diagrams/',
  '/elements/cards/',
  '/elements/outputs/',
  '/vocabulary/',
];

/** The noindex sites' other pages. */
export const NOINDEX_UNLISTED = [
  '/',
  '/how-it-works/',
  '/getting-started/',
  '/review-round/',
  '/reviewing-on-github/',
  '/changes/',
];

/**
 * CONTENTS_SITE's `contents_open` option, as YAML: one group as its title is
 * written, one in another case.
 */
export const CONTENTS_OPEN = '[Start here, reference]';

/**
 * The fixture's logo options (tests/fixture/myst.yml.in): the files, by the
 * name the CLI copies each one to (it may add a hash before the extension),
 * its alt text and its link.
 */
export const LOGO = {
  light: /\/qe-menubar-logo[^/]*\.svg$/,
  dark: /\/qe-logo-large[^/]*\.png$/,
  alt: 'QuantEcon',
  url: 'https://quantecon.org',
  /** The link's href: the URL as the parser reads it (app/railLogo.ts). */
  href: 'https://quantecon.org/',
  /** The link's host, which names it when the logo has no alt text. */
  host: 'quantecon.org',
};
/** The logo options SYSTEM_SITE leaves out (tests/serve.sh DROP_OPTIONS): it shows `logo` in both schemes, not linked. */
export const LOGO_ONLY = 'logo_dark logo_url';
/** The logo option BASE_SITE leaves out: its logo is a link with no alt text. */
export const LOGO_NO_ALT = 'logo_alt';
/** The logo options MISSPELT_SITE leaves out: all of them, so it has no logo. */
export const NO_LOGO = 'logo logo_dark logo_alt logo_url';

/**
 * NOINDEX_STATIC_SITE's `favicon` option, a file of the fixture's: every
 * other site sets none, so it is served the theme's own favicon.
 */
export const FAVICON = 'logos/qe-logo-large.png';

/**
 * The fixture's one notebook, saved with its cells' outputs: its file and
 * its path. Every other page is a Markdown file.
 */
export const NOTEBOOK = { file: 'elements/outputs.ipynb', path: '/outputs/' };

/** The repository the fixture names as the project's `github` (tests/fixture/myst.yml.in). */
export const GITHUB = 'https://github.com/QuantEcon/quantecon-theme.mystmd';
/**
 * The fixture's one page with an edit URL, which it sets in its frontmatter
 * over the project's `edit_url: null`, and that URL.
 */
export const EDITED = {
  path: '/review-round/',
  url: `${GITHUB}/edit/main/themes/manual/tests/fixture/review-round.md`,
};

/** A page in the contents, by its path and its name there. */
export type ContentsPage = { path: string; name: string };
/** A toc `url:` entry in the contents, by its URL and its name there. */
export type ContentsLink = { url: string; name: string };

/**
 * The fixture manual's contents (tests/fixture/myst.yml.in), as the contents
 * rail shows them: the index first with no group title, then each toc group's
 * title and entries: its pages, and a link out of the site.
 */
export const CONTENTS: { group?: string; pages: (ContentsPage | ContentsLink)[] }[] = [
  { pages: [{ path: '/', name: 'Welcome' }] },
  { group: 'Start here', pages: [{ path: '/how-it-works/', name: 'How an edition is built' }] },
  { group: 'Getting started', pages: [{ path: '/getting-started/', name: 'Access and set-up' }] },
  {
    group: 'Reviewing a lecture',
    pages: [
      { path: '/review-round/', name: 'How a review round works' },
      { url: 'https://quantecon.github.io/project-translation/reading-a-pr.html', name: 'Reading a review pull request' },
      { path: '/reviewing-on-github/', name: 'Reviewing on GitHub' },
    ],
  },
  {
    group: 'Reference',
    pages: [
      { path: '/vocabulary/', name: 'Vocabulary' },
      { path: '/changes/', name: "What's changed" },
    ],
  },
  // mystmd serves elements/callouts.md at /callouts/, and so on, and the
  // notebook elements/outputs.ipynb at /outputs/.
  {
    group: 'Elements',
    pages: [
      { path: '/callouts/', name: 'Callouts' },
      { path: '/steps/', name: 'Step lists' },
      { path: '/reference/', name: 'Reference blocks' },
      { path: '/diagrams/', name: 'Diagrams' },
      { path: '/cards/', name: 'Cards' },
      { path: '/outputs/', name: 'Cell outputs' },
    ],
  },
];

/** Every page of the fixture manual, in toc order, by its path and its name in the contents. */
export const ORDER = CONTENTS.flatMap((g) => g.pages.filter((p): p is ContentsPage => 'path' in p));

/** Every page of the fixture manual, in toc order. */
export const PAGES = ORDER.map((p) => p.path);
