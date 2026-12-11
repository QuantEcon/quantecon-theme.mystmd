import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import {
  BASE_NOINDEX,
  BASE_PATH,
  BASE_SITE,
  DARK_SITE,
  NOINDEX_LISTED,
  NOINDEX_SITE,
  NOINDEX_STATIC_SITE,
  NOINDEX_UNLISTED,
  PAGES,
  SITE,
  SYSTEM_SITE,
} from './sites';

/**
 * The `noindex` site option (app/noindex.ts): a page under one of its
 * prefixes carries one `<meta name="robots" content="noindex">`, in the HTML
 * a crawler fetches and in the page once React has hydrated it, and is left
 * out of sitemap.xml; every other page carries no robots tag and is listed.
 * On the noindex sites (tests/e2e/sites.ts), under `myst start` and as a
 * static export; on BASE_SITE, whose prefix starts with its base URL; and
 * on the main fixture, which sets no `noindex`.
 *
 * When `noindex` covers every page, as SYSTEM_SITE's `[/]` does, the shell
 * also shows the "In development" chip (app/components/StatusChip.tsx); with
 * any other value it shows none.
 */

/** A robots tag that says `noindex`, as served. */
const NOINDEX_TAG = expect.stringMatching(/\bcontent=["']noindex["']/);

/** The chip's tooltip (app/components/StatusChip.tsx). */
const CHIP_TITLE = 'This manual is being developed. Pages change as the process settles.';

const NOINDEX_SITES = [
  { name: 'myst start', site: NOINDEX_SITE },
  { name: 'static export', site: NOINDEX_STATIC_SITE },
] as const;

/** A page's HTML as served. */
async function served(request: APIRequestContext, url: string): Promise<string> {
  const response = await request.get(url);
  expect(response.ok(), url).toBe(true);
  return response.text();
}

/** Every `<meta>` tag named `robots` in a page's HTML as served. */
async function robotsTagsServed(request: APIRequestContext, url: string): Promise<string[]> {
  return (await served(request, url)).match(/<meta\b[^>]*\bname=["']robots["'][^>]*>/gi) ?? [];
}

/** Every element with the chip's class in a page's HTML as served. */
async function chipsServed(request: APIRequestContext, url: string): Promise<string[]> {
  return (await served(request, url)).match(/<[a-z]+\b[^>]*\bclass="[^"]*\bqm-status-chip\b[^>]*>[^<]*/gi) ?? [];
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
        expect(await robotsTagsServed(request, url), url).toEqual([NOINDEX_TAG]);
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

    test('no page shows the "In development" chip: the prefixes cover some pages only', async ({ page, request }) => {
      for (const path of [...NOINDEX_LISTED, ...NOINDEX_UNLISTED]) {
        expect(await chipsServed(request, `${site}${path}`), path).toEqual([]);
      }
      for (const path of [NOINDEX_LISTED[0], '/']) {
        await open(page, `${site}${path}`);
        await expect(page.locator('.qm-status-chip'), path).toHaveCount(0);
      }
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
      expect(await robotsTagsServed(request, url), url).toEqual([NOINDEX_TAG]);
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
        expect(await chipsServed(request, url), url).toEqual([]);
      }
      expect(await sitemapPaths(request, site)).toEqual(PAGES.map(withoutSlash).sort());
    });
  }
});

test.describe('noindex under a base URL', () => {
  // BASE_SITE's one prefix starts with its base URL, as the address bar
  // shows the page. The page routes' `meta` take the base from the root
  // route's loader data, and sitemap.xml from BASE_URL.
  const at = (path: string) => `${BASE_SITE}${BASE_PATH}${path}`;

  test('a prefix written with the base URL in front lists its page, and no other', async ({ page, request }) => {
    for (const path of PAGES) {
      const listed = path === BASE_NOINDEX.path;
      expect(await robotsTagsServed(request, at(path)), path).toEqual(listed ? [NOINDEX_TAG] : []);
      expect(await chipsServed(request, at(path)), path).toEqual([]);
    }
    for (const path of [BASE_NOINDEX.path, '/review-round/']) {
      await open(page, at(path));
      await expect(page.locator('meta[name="robots"]'), path).toHaveCount(path === BASE_NOINDEX.path ? 1 : 0);
      await expect(page.locator('.qm-status-chip'), path).toHaveCount(0);
    }
  });

  test('sitemap.xml leaves that page out', async ({ request }) => {
    // Its entries carry the base URL (sitemapPaths reads them without it, as
    // the pages' paths below the base); the same pages either way.
    const paths = (await sitemapPaths(request, `${BASE_SITE}${BASE_PATH}`)).map((path) =>
      path.startsWith(`${BASE_PATH}/`) ? path.slice(BASE_PATH.length) : path === BASE_PATH ? '/' : path,
    );
    expect(paths.sort()).toEqual(PAGES.filter((path) => path !== BASE_NOINDEX.path).map(withoutSlash).sort());
  });
});

test.describe('the "In development" chip, on a site with noindex: [/]', () => {
  /** Each `--qm-*` token's colour in the page's current mode, as a computed style gives it. */
  function tokens(page: Page, names: string[]) {
    return page.evaluate((names) => {
      const probe = document.createElement('span');
      document.body.append(probe);
      const out: Record<string, string> = {};
      for (const name of names) {
        probe.style.color = `var(--qm-${name})`;
        out[name] = getComputedStyle(probe).color;
      }
      probe.remove();
      return out;
    }, names);
  }

  const headerChip = (page: Page) => page.getByRole('banner').locator('.qm-status-chip');
  const mainChip = (page: Page) => page.locator('main .qm-status-chip');

  test('every page carries one noindex robots tag, and sitemap.xml lists none', async ({ page, request }) => {
    for (const path of PAGES) {
      expect(await robotsTagsServed(request, `${SYSTEM_SITE}${path}`), path).toEqual([NOINDEX_TAG]);
    }
    expect(await sitemapPaths(request, SYSTEM_SITE)).toEqual([]);
    await open(page, `${SYSTEM_SITE}/`);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  });

  test('every page has the chip in the HTML as served: after the brand, and in the main column', async ({ request }) => {
    for (const path of PAGES) {
      const html = await served(request, `${SYSTEM_SITE}${path}`);
      const chips = await chipsServed(request, `${SYSTEM_SITE}${path}`);
      expect(chips, path).toEqual([
        `<span class="qm-status-chip qm-status-chip--header" title="${CHIP_TITLE}">In development`,
        `<span class="qm-status-chip qm-status-chip--main" title="${CHIP_TITLE}">In development`,
      ]);
      // The header's straight after the brand link; the main column's first in it.
      expect(html, path).toMatch(/<\/a><span class="qm-status-chip qm-status-chip--header"/);
      expect(html, path).toMatch(/<main\b[^>]*><span class="qm-status-chip qm-status-chip--main"/);
    }
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`from 900px wide, the header shows it once hydrated, in the caution colours (${scheme})`, async ({
      browser,
    }) => {
      // SYSTEM_SITE follows the OS's scheme.
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 1280, height: 900 } });
      const page = await ctx.newPage();
      const errors = watchErrors(page);
      await page.goto(`${SYSTEM_SITE}/review-round/`);
      await hydrated(page);
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
      const chip = headerChip(page);
      await expect(chip).toBeVisible();
      await expect(chip).toHaveText('In development');
      await expect(chip).toHaveAttribute('title', CHIP_TITLE);
      expect(await chip.evaluate((el) => el.previousElementSibling?.classList.contains('qm-brand'))).toBe(true);
      await expect(mainChip(page)).toBeHidden();
      const t = await tokens(page, ['caution', 'caution-soft', 'caution-rule']);
      await expect(chip).toHaveCSS('color', t.caution);
      await expect(chip).toHaveCSS('background-color', t['caution-soft']);
      await expect(chip).toHaveCSS('border-top-color', t['caution-rule']);
      await expect(chip).toHaveCSS('border-top-left-radius', '999px');
      await expect(chip).toHaveCSS('font-size', '12px');
      await expect(chip).toHaveCSS('font-weight', '700');
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test('at 900px, the brand keeps its whole name beside the chip', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${SYSTEM_SITE}/review-round/`);
    await hydrated(page);
    await expect(headerChip(page)).toBeVisible();
    const name = page.getByRole('banner').locator('.qm-brand__name');
    expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await ctx.close();
  });

  test('below 900px wide, the main column shows it instead, above the page', async ({ browser }) => {
    for (const width of [899, 390]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await ctx.newPage();
      const errors = watchErrors(page);
      await page.goto(`${SYSTEM_SITE}/review-round/`);
      await hydrated(page);
      await expect(headerChip(page), `${width}px`).toBeHidden();
      const chip = mainChip(page);
      await expect(chip, `${width}px`).toBeVisible();
      await expect(chip).toHaveText('In development');
      await expect(chip).toHaveAttribute('title', CHIP_TITLE);
      const [chipBox, titleBox] = [await chip.boundingBox(), await page.locator('main h1').boundingBox()];
      expect(chipBox!.y + chipBox!.height, `${width}px`).toBeLessThan(titleBox!.y);
      // Nothing wider than the window, and the brand's name whole.
      const [scrollWidth, windowWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(scrollWidth, `${width}px`).toBeLessThanOrEqual(windowWidth);
      const name = page.getByRole('banner').locator('.qm-brand__name');
      expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth), `${width}px`).toBe(true);
      expect(errors).toEqual([]);
      await ctx.close();
    }
  });
});
