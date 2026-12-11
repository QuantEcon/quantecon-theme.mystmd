import { test, expect, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { BASE_NOINDEX, BASE_PATH, BASE_SITE, ORDER, PAGES, SITE, SITE_URL } from './sites';

/**
 * The fixture built for a base URL (`BASE_URL=/some/base myst build --html`,
 * as the preview is) and served under it (tests/serve.sh). The links the
 * shell draws to the manual's pages, in the header, the contents rail, the
 * pager and the footer, carry the base URL once and lead to their pages.
 *
 * A static build follows its links with a full page load, which the client
 * hydrates and then draws, so the links are checked on every page the tests
 * reach by following one, and again after opening the drawer, which draws
 * the header and the rail again on the client.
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

const rail = (page: Page) => page.getByRole('navigation', { name: 'Manual contents', includeHidden: true });
const pager = (page: Page) => page.getByRole('navigation', { name: 'Previous and next pages' });

/**
 * The hrefs of the shell's links to the manual's pages: the brand, the rail's
 * pages, the pager and the footer's links into the site. Links out of the
 * site (the rail's toc `url:` entry, the footer's) are left out.
 */
async function shellHrefs(page: Page) {
  const hrefs = await page
    .locator('header.qm-header a, nav.qm-rail a, nav.qm-pager a, footer.qm-footer a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
  return hrefs.filter((href) => !/^[a-z]+:/i.test(href) && !href.startsWith('#'));
}

/**
 * Every link from the shell to a page starts with the base URL once, and
 * names a page of the manual. The brand, the rail and the pager are there.
 */
async function expectLinksUnderBase(page: Page, path: string) {
  const hrefs = await shellHrefs(page);
  const pages = new Set(ORDER.map((p) => p.path));
  for (const href of hrefs) {
    expect(href.startsWith(`${BASE_PATH}/`), `${href} on ${path}`).toBe(true);
    expect(href.slice(BASE_PATH.length).startsWith(`${BASE_PATH}/`), `${href} on ${path}`).toBe(false);
    expect(pages.has(below(href)), `${href} on ${path} names a page`).toBe(true);
  }
  // The brand, the rail's pages, then the pager's one or two links.
  const pagerLinks = path === ORDER[0].path || path === ORDER[ORDER.length - 1].path ? 1 : 2;
  expect(hrefs.length).toBeGreaterThanOrEqual(1 + ORDER.length + pagerLinks);
  const brand = await page.getByRole('banner').getByRole('link', { name: /Translation Manual/ }).getAttribute('href');
  expect(below(brand!)).toBe('/');
}

/** After a page load: the page at `path` has hydrated without errors, with its entry marked in the rail. */
async function expectAt(page: Page, path: string, errors: string[]) {
  await expect.poll(() => below(page.url())).toBe(path);
  await hydrated(page);
  const name = ORDER.find((p) => p.path === path)!.name;
  await expect(rail(page).locator('[aria-current="page"]')).toHaveText(name);
  expect(errors).toEqual([]);
}

/** The page's icon links' hrefs. */
const icons = (page: Page) =>
  page.locator('link[rel="icon"]').evaluateAll((ls) => ls.map((l) => l.getAttribute('href') ?? ''));

test.describe('the icon', () => {
  test('under a base URL, the one icon link carries the base and is served', async ({ page }) => {
    for (const { path } of [ORDER[0], ORDER[ORDER.length - 1]]) {
      await page.goto(at(path));
      const hrefs = await icons(page);
      expect(hrefs, `icon links on ${path}`).toEqual([`${BASE_PATH}/favicon.ico`]);
      expect((await page.request.get(new URL(hrefs[0], BASE_SITE).href)).status()).toBe(200);
    }
  });

  test('without a base URL, the one icon link is at the root and is served', async ({ page }) => {
    await page.goto(`${SITE}${ORDER[1].path}`);
    const hrefs = await icons(page);
    expect(hrefs).toEqual(['/favicon.ico']);
    expect((await page.request.get(new URL(hrefs[0], SITE).href)).status()).toBe(200);
  });
});

test.describe('under a base URL', () => {
  test('every page: the header, rail and pager links carry the base URL once', async ({ page }) => {
    const errors = watchErrors(page);
    for (const { path } of ORDER) {
      await page.goto(at(path));
      await expectAt(page, path, errors);
      await expectLinksUnderBase(page, path);
    }
  });

  test('the next links lead through every page, and the brand back to the first', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(at(ORDER[0].path));
    await expectAt(page, ORDER[0].path, errors);
    for (const { path } of ORDER.slice(1)) {
      await pager(page).getByRole('link', { name: /^Next/ }).click();
      await expectAt(page, path, errors);
      await expectLinksUnderBase(page, path);
    }
    await pager(page).getByRole('link', { name: /^Previous/ }).click();
    await expectAt(page, ORDER[ORDER.length - 2].path, errors);
    await page.getByRole('banner').getByRole('link', { name: /Translation Manual/ }).click();
    await expectAt(page, ORDER[0].path, errors);
    await expectLinksUnderBase(page, ORDER[0].path);
  });

  test('each page in the rail leads to that page', async ({ page }) => {
    const errors = watchErrors(page);
    const last = ORDER[ORDER.length - 1].path;
    await page.goto(at(last));
    await expectAt(page, last, errors);
    // From the last page to the first, then on to each next one.
    for (const { path, name } of ORDER) {
      await rail(page).getByRole('link', { name, exact: true }).click();
      await expectAt(page, path, errors);
      await expectLinksUnderBase(page, path);
    }
  });

  test.describe('at 390px', () => {
    test.use({ viewport: { width: 390, height: 900 } });

    test('the drawer, drawn on the client, links under the base URL once, to its pages', async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(at('/review-round/'));
      await expectAt(page, '/review-round/', errors);
      await page.getByRole('banner').getByRole('button', { name: 'Contents' }).click();
      await expect(rail(page)).toBeVisible();
      await expectLinksUnderBase(page, '/review-round/');
      await rail(page).getByRole('link', { name: 'Vocabulary', exact: true }).click();
      await expectAt(page, '/vocabulary/', errors);
      await expectLinksUnderBase(page, '/vocabulary/');
    });
  });
});

/**
 * sitemap.xml and robots.txt name each page as a reader reaches it: under
 * `site_url` and the base URL, in the trailing-slash form, as the lecture and
 * book themes do. Without `site_url` a static build would name the renderer's
 * placeholder host, and without the base URL every entry would be a 404.
 * BASE_SITE leaves out its one `noindex` page (BASE_NOINDEX).
 */
test.describe('sitemap.xml and robots.txt under a base URL and site_url', () => {
  const root = `${SITE_URL}${BASE_PATH}`;

  test('sitemap.xml lists every indexed page under site_url and the base URL', async ({ request }) => {
    const sitemap = await (await request.get(at('/sitemap.xml'))).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const expected = PAGES.filter((path) => path !== BASE_NOINDEX.path).map((path) => `${root}${path}`);
    expect(locs.sort()).toEqual(expected.sort());
    expect(sitemap).toContain(`href="${root}/sitemap_style.xsl"`);
  });

  test('every path the sitemap names is served without a redirect', async ({ request }) => {
    const sitemap = await (await request.get(at('/sitemap.xml'))).text();
    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of [...paths, `${BASE_PATH}/sitemap_style.xsl`]) {
      const response = await request.get(`${BASE_SITE}${path}`, { maxRedirects: 0 });
      expect(response.status(), `${path} must load without a redirect`).toBe(200);
    }
  });

  test("robots.txt names the sitemap under the same root", async ({ request }) => {
    const robots = await (await request.get(at('/robots.txt'))).text();
    expect(robots.match(/^Sitemap: (\S+)$/m)?.[1]).toBe(`${root}/sitemap.xml`);
  });
});
