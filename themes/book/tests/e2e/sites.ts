/**
 * The fixture sites playwright.config.ts starts (tests/serve.sh):
 *
 *   SITE        the fixture built by `myst build --html` and served from the
 *               host's root
 *   BASE_SITE   the same, built for the base URL BASE_PATH, as the previews
 *               are, and served under it, with one option more: the book's
 *               own BibTeX file, `citation_bib` (tests/fixture/citation.bib)
 *
 * BASE_PORT defaults to PORT + 2: PORT + 1 is the colour-scheme harness's
 * (HARNESS_PORT in playwright.config.ts).
 */
export const PORT = process.env.PORT || '3121';
export const BASE_PORT = process.env.BASE_PORT || String(Number(PORT) + 2);
export const SITE = `http://localhost:${PORT}`;
export const BASE_SITE = `http://localhost:${BASE_PORT}`;
/** The base URL BASE_SITE is built for: every page is under it. */
export const BASE_PATH = '/some/base';

/** Every page of the fixture book, in toc order (tests/fixture/myst.yml.in). */
export const PAGES = ['/', '/contents/', '/preface/', '/ch-one/', '/ch-two/', '/notebook/'];
