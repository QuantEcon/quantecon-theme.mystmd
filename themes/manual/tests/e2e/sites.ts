/**
 * The fixture sites playwright.config.ts starts (tests/serve.sh):
 *
 *   SITE                 the fixture as it is, served by `myst start`
 *   DARK_SITE            the fixture with `default_color_scheme: dark`, built
 *                        by `myst build --html` (the theme's static renderer)
 *                        and served as a static host serves it
 *   NOINDEX_SITE         the fixture with `folders: true` and the `noindex`
 *                        prefixes below, served by `myst start`
 *   NOINDEX_STATIC_SITE  the same, built by `myst build --html` and served as
 *                        a static host serves it
 */
export const PORT = process.env.PORT || '3131';
export const DARK_PORT = process.env.DARK_PORT || '3132';
export const NOINDEX_PORT = process.env.NOINDEX_PORT || '3133';
export const NOINDEX_STATIC_PORT = process.env.NOINDEX_STATIC_PORT || '3134';
export const SITE = `http://localhost:${PORT}`;
export const DARK_SITE = `http://localhost:${DARK_PORT}`;
export const NOINDEX_SITE = `http://localhost:${NOINDEX_PORT}`;
export const NOINDEX_STATIC_SITE = `http://localhost:${NOINDEX_STATIC_PORT}`;

/**
 * The noindex sites' `noindex` option, as YAML. With `folders: true` the
 * element pages are served under /elements/, so `elements/` is a folder of
 * four pages; `/vocabulary` is one page; `/review` starts the string
 * `/review-round/` but is not one of its path segments, so it lists nothing.
 */
export const NOINDEX = '[elements/, /vocabulary, /review]';

/** The noindex sites' pages under a `noindex` prefix. */
export const NOINDEX_LISTED = [
  '/elements/callouts/',
  '/elements/steps/',
  '/elements/reference/',
  '/elements/diagrams/',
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
 * The fixture manual's contents (tests/fixture/myst.yml.in), as the contents
 * rail shows them: the index first with no group title, then each toc group's
 * title and pages, each page by its path and its name in the contents.
 */
export const CONTENTS: { group?: string; pages: { path: string; name: string }[] }[] = [
  { pages: [{ path: '/', name: 'Welcome' }] },
  { group: 'Start here', pages: [{ path: '/how-it-works/', name: 'How an edition is built' }] },
  { group: 'Getting started', pages: [{ path: '/getting-started/', name: 'Access and set-up' }] },
  {
    group: 'Reviewing a lecture',
    pages: [
      { path: '/review-round/', name: 'How a review round works' },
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
  // mystmd serves elements/callouts.md at /callouts/, and so on.
  {
    group: 'Elements',
    pages: [
      { path: '/callouts/', name: 'Callouts' },
      { path: '/steps/', name: 'Step lists' },
      { path: '/reference/', name: 'Reference blocks' },
      { path: '/diagrams/', name: 'Diagrams' },
    ],
  },
];

/** Every page of the fixture manual, in toc order. */
export const PAGES = CONTENTS.flatMap((g) => g.pages.map((p) => p.path));
