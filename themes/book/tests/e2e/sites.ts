/**
 * The fixture sites playwright.config.ts starts (tests/serve.sh):
 *
 *   SITE          the fixture built by `myst build --html` and served from
 *                 the host's root
 *   BASE_SITE     the same, built for the base URL BASE_PATH, as the
 *                 previews are, and served under it
 *   NO_CODE_SITE  the fixture without its `code` site part (NO_CODE),
 *                 served from the host's root: a book whose cover and
 *                 masthead keep the Source button and the GitHub icon
 *   ONE_PDF_SITE  the fixture with one PDF in its downloads (ONE_PDF),
 *                 served from the host's root: a book whose Download PDF is
 *                 a direct link
 *
 * BASE_SITE sets one option more: `citation_bib`, the book's own BibTeX file
 * (tests/fixture/citation.bib; CITATION_BIB in tests/serve.sh).
 *
 * BASE_PORT defaults to PORT + 2: PORT + 1 is the colour-scheme harness's
 * (HARNESS_PORT in playwright.config.ts). NO_CODE_PORT defaults to PORT + 3
 * and ONE_PDF_PORT to PORT + 4.
 */
export const PORT = process.env.PORT || '3121';
export const BASE_PORT = process.env.BASE_PORT || String(Number(PORT) + 2);
export const SITE = `http://localhost:${PORT}`;
export const BASE_SITE = `http://localhost:${BASE_PORT}`;
export const NO_CODE_PORT = process.env.NO_CODE_PORT || String(Number(PORT) + 3);
export const NO_CODE_SITE = `http://localhost:${NO_CODE_PORT}`;
/** The base URL BASE_SITE is built for: every page is under it. */
export const BASE_PATH = '/some/base';
/**
 * The fixture with one PDF in its downloads (ONE_PDF in tests/serve.sh),
 * served from the host's root: a book whose Download PDF is a direct link,
 * as every book was before the PDF menu. ONE_PDF_PORT defaults to PORT + 4.
 */
export const ONE_PDF_PORT = process.env.ONE_PDF_PORT || String(Number(PORT) + 4);
export const ONE_PDF_SITE = `http://localhost:${ONE_PDF_PORT}`;

/** Every page of the fixture book, in toc order (tests/fixture/myst.yml.in). */
export const PAGES = ['/', '/contents/', '/preface/', '/ch-one/', '/ch-two/', '/notebook/'];
