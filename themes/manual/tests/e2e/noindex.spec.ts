import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import {
  DARK_SITE,
  NOINDEX_LISTED,
  NOINDEX_SITE,
  NOINDEX_STATIC_SITE,
  NOINDEX_UNLISTED,
  PAGES,
  SITE,
} from './sites';

/**
 * The `noindex` site option (app/noindex.ts): a page under one of its
 * prefixes carries one `<meta name="robots" content="noindex">`, in the HTML
 * a crawler fetches and in the page once React has hydrated it, and is left
 * out of sitemap.xml; every other page carries no robots tag and is listed.
 * On the noindex sites (tests/e2e/sites.ts), under `myst start` and as a
 * static export, and on the main fixture, which sets no `noindex`.
 */

const NOINDEX_SITES = [
  { name: 'myst start', site: NOINDEX_SITE },
  { name: 'static export', site: NOINDEX_STATIC_SITE },
] as const;

/** Every `<meta>` tag named `robots` in a page's HTML as served. */
async function robotsTagsServed(request: APIRequestContext, url: string): Promise<string[]> {
  const response = await request.get(url);
  expect(response.ok(), url).toBe(true);
  const html = await response.text();
  return html.match(/<meta\b[^>]*\bname=["']robots["'][^>]*>/gi) ?? [];
}

/** Opens a page and waits for React to hydrate it. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForFunction(() => {
    const link = document.querySelector('.qm-skip-link');
    return !!link && Object.keys(link).some((k) => k.startsWith('__reactProps'));
  });
}

/** sitemap.xml's entries, each as a path with no trailing slash (the site root as `/`). */
async function sitemapPaths(request: APIRequestContext, site: string): Promise<string[]> {
  const response = await request.get(`${site}/sitemap.xml`);
  expect(response.ok()).toBe(true);
  const xml = await response.text();
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  return locs.map((loc) => withoutSlash(new URL(loc).pathname)).sort();
}

/** `/a/b/` as `/a/b`; `/` stays `/`. */
function withoutSlash(path: string): string {
  return path.replace(/(.)\/+$/, '$1');
}

for (const { name, site } of NOINDEX_SITES) {
  test.describe(`noindex, ${name}`, () => {
    test('a page under a listed prefix carries one noindex robots tag', async ({ page, request }) => {
      for (const path of NOINDEX_LISTED) {
        const url = `${site}${path}`;
        expect(await robotsTagsServed(request, url), url).toEqual([
          expect.stringMatching(/\bcontent=["']noindex["']/),
        ]);
        await open(page, url);
        const robots = page.locator('meta[name="robots"]');
        await expect(robots, url).toHaveCount(1);
        await expect(robots, url).toHaveAttribute('content', 'noindex');
      }
    });

    test('a page under no listed prefix carries no robots tag', async ({ page, request }) => {
      for (const path of NOINDEX_UNLISTED) {
        const url = `${site}${path}`;
        expect(await robotsTagsServed(request, url), url).toEqual([]);
        await open(page, url);
        await expect(page.locator('meta[name="robots"]'), url).toHaveCount(0);
      }
    });

    test('sitemap.xml lists the unlisted pages and none of the listed', async ({ request }) => {
      expect(await sitemapPaths(request, site)).toEqual(NOINDEX_UNLISTED.map(withoutSlash).sort());
    });

    test('robots.txt disallows nothing, so a crawler can read the tag', async ({ request }) => {
      const response = await request.get(`${site}/robots.txt`);
      expect(response.ok()).toBe(true);
      expect(await response.text()).not.toMatch(/^\s*Disallow:\s*\S/im);
    });
  });
}

test.describe('noindex, myst start', () => {
  test('the slashless path that mystmd links by carries the tag too', async ({ request }) => {
    for (const path of NOINDEX_LISTED) {
      const url = `${NOINDEX_SITE}${withoutSlash(path)}`;
      expect(await robotsTagsServed(request, url), url).toHaveLength(1);
    }
    expect(await robotsTagsServed(request, `${NOINDEX_SITE}/review-round`)).toEqual([]);
  });

  test('a page in a folder carries the tag at its dotted path too (/elements.callouts)', async ({ page, request }) => {
    // elements/callouts.md's slug is `elements.callouts`, so `myst start`
    // also serves the page at /elements.callouts.
    for (const path of NOINDEX_LISTED.filter((p) => p.startsWith('/elements/'))) {
      const url = `${NOINDEX_SITE}${withoutSlash(path).replace('/elements/', '/elements.')}`;
      expect(await robotsTagsServed(request, url), url).toEqual([expect.stringMatching(/\bcontent=["']noindex["']/)]);
    }
    await open(page, `${NOINDEX_SITE}/elements.callouts`);
    await expect(page.locator('main h1')).toHaveText('Callouts');
    await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  });

  test('the tag follows the page through client-side navigation', async ({ page }) => {
    await open(page, `${NOINDEX_SITE}/changes/`);
    const robots = page.locator('meta[name="robots"]');
    await expect(robots).toHaveCount(0);
    // The previous link on "What's changed" is "Vocabulary", which is listed.
    await page.locator('.qm-pager').getByRole('link', { name: /Vocabulary/ }).click();
    await expect(page).toHaveURL(/\/vocabulary\/?$/);
    await expect(robots).toHaveCount(1);
    await expect(robots).toHaveAttribute('content', 'noindex');
    await page.goBack();
    await expect(page).toHaveURL(/\/changes\/?$/);
    await expect(robots).toHaveCount(0);
  });
});

test.describe('the main fixture, which sets no noindex', () => {
  for (const { name, site } of [
    { name: 'myst start', site: SITE },
    { name: 'static export', site: DARK_SITE },
  ]) {
    test(`no page carries a robots tag, and sitemap.xml lists every page (${name})`, async ({ request }) => {
      for (const path of PAGES) {
        const url = `${site}${path}`;
        expect(await robotsTagsServed(request, url), url).toEqual([]);
      }
      expect(await sitemapPaths(request, site)).toEqual(PAGES.map(withoutSlash).sort());
    });
  }
});
