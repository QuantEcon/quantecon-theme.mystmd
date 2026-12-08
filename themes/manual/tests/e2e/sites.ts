/**
 * The fixture sites playwright.config.ts starts (tests/serve.sh):
 *
 *   SITE           the fixture as it is, served by `myst start`
 *   DARK_SITE      the fixture with `default_color_scheme: dark`, built by
 *                  `myst build --html` (the theme's static renderer) and
 *                  served as a static host serves it
 *   SYSTEM_SITE    the same, with `default_color_scheme: system`
 *   MISSPELT_SITE  the same, with a misspelt `default_color_scheme`
 */
export const PORT = process.env.PORT || '3131';
export const DARK_PORT = process.env.DARK_PORT || '3132';
export const SYSTEM_PORT = process.env.SYSTEM_PORT || '3133';
export const MISSPELT_PORT = process.env.MISSPELT_PORT || '3134';
export const SITE = `http://localhost:${PORT}`;
export const DARK_SITE = `http://localhost:${DARK_PORT}`;
export const SYSTEM_SITE = `http://localhost:${SYSTEM_PORT}`;
export const MISSPELT_SITE = `http://localhost:${MISSPELT_PORT}`;
/** The misspelt value MISSPELT_SITE is built with. */
export const MISSPELT_SCHEME = 'ligth';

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
];

/** Every page of the fixture manual, in toc order. */
export const PAGES = CONTENTS.flatMap((g) => g.pages.map((p) => p.path));
