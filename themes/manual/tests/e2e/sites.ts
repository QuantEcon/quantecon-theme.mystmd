/**
 * The two fixture sites playwright.config.ts starts (tests/serve.sh):
 *
 *   SITE       the fixture as it is, served by `myst start`
 *   DARK_SITE  the fixture with `default_color_scheme: dark`, built by
 *              `myst build --html` (the theme's static renderer) and served
 *              as a static host serves it
 */
export const PORT = process.env.PORT || '3131';
export const DARK_PORT = process.env.DARK_PORT || '3132';
export const SITE = `http://localhost:${PORT}`;
export const DARK_SITE = `http://localhost:${DARK_PORT}`;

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
