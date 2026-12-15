import { test, expect, type Page } from '@playwright/test';
import { BASE_PATH, BASE_SITE, PAGES } from './sites';

/**
 * The fixture built for a base URL (`BASE_URL=/some/base myst build --html`,
 * as the previews are) and served under it (tests/serve.sh). The theme's
 * links to the book's pages carry the base URL once and lead to their pages.
 * Those are the links in the masthead, the breadcrumb's menus, the drawer,
 * the contents, the cover and previous / next, and the search's results.
 * The book's PDF, which the cover, the masthead and the drawer link, is
 * linked under the base URL, and it is served there. The shared Document
 * links the icon under the base URL, and it is served.
 *
 * A static build follows its links with a full page load, which the client
 * hydrates and then draws, so the links are checked after hydration on every
 * page the tests reach by following one.
 */

/** A page's URL on BASE_SITE, from its path below the base URL. */
const at = (path: string) => `${BASE_SITE}${BASE_PATH}${path}`;

/** A page's path below the base URL, with a trailing slash, from a link's href or a page URL. */
function below(href: string) {
  const path = new URL(href, BASE_SITE).pathname;
  expect(path.startsWith(`${BASE_PATH}/`), `${href} is under ${BASE_PATH}/`).toBe(true);
  const rest = path.slice(BASE_PATH.length);
  return rest.endsWith('/') ? rest : `${rest}/`;
}

/** Collects uncaught errors, React's hydration errors among them. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/**
 * Resolves once the page has hydrated and React has reported any hydration
 * error, so that `watchErrors` has seen it. React Router's
 * `<ScrollRestoration>` sets `history.scrollRestoration` in an effect, and
 * React 19 runs effects only after it reports hydration errors.
 */
async function hydrated(page: Page) {
  await page.waitForFunction(() => history.scrollRestoration === 'manual');
}

/** The theme's own links: to the book's pages, and to its PDF (`a[download]`, expectPdfUnderBase). */
const SHELL = '.qb-masthead a, #qb-drawer a, .qb-chap-nav a, .qb-toc a, .qb-hero__actions a, .qb-ov-card';

/**
 * Every root-relative link on the page starts with the base URL once, and
 * each of the theme's own links names a page of the book. The masthead's
 * title leads to the cover and the drawer's first link to the contents page.
 */
async function expectLinksUnderBase(page: Page, path: string) {
  const all = await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
  for (const href of all) {
    expect(href.startsWith(`${BASE_PATH}/`), `${href} on ${path}`).toBe(true);
    expect(href.slice(BASE_PATH.length).startsWith(`${BASE_PATH}/`), `${href} on ${path}`).toBe(false);
  }
  const shell = await page
    .locator(SHELL)
    .evaluateAll((as) => as.filter((a) => !a.hasAttribute('download')).map((a) => a.getAttribute('href') ?? ''));
  const internal = shell.filter((href) => !/^[a-z]+:/i.test(href) && !href.startsWith('#'));
  expect(internal.length, `the theme's links on ${path}`).toBeGreaterThan(2);
  for (const href of internal) expect(PAGES, `${href} on ${path} names a page`).toContain(below(href));
  expect(below((await page.locator('.qb-masthead__title').getAttribute('href'))!)).toBe('/');
  expect(below((await page.locator('#qb-drawer a.qb-drawer__contents').getAttribute('href'))!)).toBe('/contents/');
  await expectPdfUnderBase(page, path);
}

/**
 * The book's PDF: every page links it from the masthead and the drawer (and
 * the cover from its button too), under the base URL once, and the server
 * has it there.
 */
async function expectPdfUnderBase(page: Page, path: string) {
  const hrefs = await page
    .locator('.qb-masthead a[download], #qb-drawer a[download], .qb-hero__actions a[download]')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
  expect(hrefs.length, `PDF links on ${path}`).toBeGreaterThanOrEqual(2);
  for (const href of new Set(hrefs)) {
    expect(href.startsWith(`${BASE_PATH}/`), `${href} on ${path}`).toBe(true);
    expect(href.slice(BASE_PATH.length).startsWith(`${BASE_PATH}/`), `${href} on ${path}`).toBe(false);
    expect((await page.request.get(new URL(href, page.url()).href)).status(), `PDF ${href}`).toBe(200);
  }
}

/** The page links the icon under the base URL, and the server has it there. */
async function expectIconUnderBase(page: Page, path: string) {
  const href = `${BASE_PATH}/favicon.ico`;
  const icons = await page.locator('link[rel="icon"]').evaluateAll((ls) => ls.map((l) => l.getAttribute('href')));
  expect(icons, `icon links on ${path}`).toContain(href);
  expect((await page.request.get(new URL(href, page.url()).href)).status(), `icon ${href}`).toBe(200);
}

/** After a page load: the page at `path` has hydrated without errors. */
async function expectAt(page: Page, path: string, errors: string[]) {
  await expect.poll(() => below(page.url())).toBe(path);
  await hydrated(page);
  expect(errors).toEqual([]);
}

test.describe('under a base URL', () => {
  test("every page: the theme's links carry the base URL once, and the icon is under it", async ({ page }) => {
    const errors = watchErrors(page);
    for (const path of PAGES) {
      await page.goto(at(path));
      await expectAt(page, path, errors);
      await expectLinksUnderBase(page, path);
      await expectIconUnderBase(page, path);
    }
  });

  test('the cover leads to the contents, the contents to the first page, and next through the rest', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto(at('/'));
    await expectAt(page, '/', errors);
    await page.getByRole('link', { name: 'Read online' }).click();
    await expectAt(page, '/contents/', errors);
    await expectLinksUnderBase(page, '/contents/');
    await page.locator('.qb-toc__item').filter({ hasText: 'Preface' }).click();
    await expectAt(page, '/preface/', errors);
    for (const path of PAGES.slice(PAGES.indexOf('/preface/') + 1)) {
      await page.locator('.qb-chap-nav__next').click();
      await expectAt(page, path, errors);
      await expectLinksUnderBase(page, path);
    }
    await page.locator('.qb-chap-nav__prev').click();
    await expectAt(page, PAGES[PAGES.length - 2], errors);
    await page.locator('.qb-masthead__title').click();
    await expectAt(page, '/', errors);
  });

  test("the drawer, the breadcrumb and the drawer's contents link lead to their pages", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(at('/ch-one/'));
    await expectAt(page, '/ch-one/', errors);
    await page.locator('.qb-burger').click();
    await expect(page.locator('#qb-drawer')).toHaveAttribute('data-open', '');
    await page.locator('#qb-drawer a').filter({ hasText: 'Computation' }).click();
    await expectAt(page, '/ch-two/', errors);
    await page.locator('.qb-crumb--chap .qb-crumb__btn').click();
    const menu = page.locator('#qb-crumb-chap');
    await expect(menu).toBeVisible();
    for (const href of await menu.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))) {
      if (!href.startsWith('#')) expect(PAGES).toContain(below(href));
    }
    await menu.locator('a').filter({ hasText: 'Simulation' }).click();
    await expectAt(page, '/notebook/', errors);
    await page.locator('.qb-burger').click();
    await expect(page.locator('#qb-drawer')).toHaveAttribute('data-open', '');
    await page.locator('#qb-drawer a.qb-drawer__contents').click();
    await expectAt(page, '/contents/', errors);
  });

  test("a search result's link, and Enter on it, lead to its page", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(at('/ch-one/'));
    await expectAt(page, '/ch-one/', errors);
    await page.locator('.qb-masthead button[aria-label="Search"]').click();
    // The word is the notebook's title, and on no other page.
    await page.getByRole('dialog').getByPlaceholder('Search').fill('Simulation');
    const first = page.locator('[role="listbox"][aria-label="Search results"] a').first();
    await expect(first).toBeVisible();
    // The results are drawn on the client, so their links are checked with the rest.
    await expectLinksUnderBase(page, '/ch-one/');
    expect(below((await first.getAttribute('href'))!)).toBe('/notebook/');
    // Enter goes by the Document's navigate, not by the link.
    await page.keyboard.press('Enter');
    await expectAt(page, '/notebook/', errors);
  });
});
