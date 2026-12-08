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

/** Every page of the fixture manual (tests/fixture/myst.yml.in). */
export const PAGES = [
  '/',
  '/how-it-works/',
  '/getting-started/',
  '/review-round/',
  '/reviewing-on-github/',
  '/vocabulary/',
  '/changes/',
];
