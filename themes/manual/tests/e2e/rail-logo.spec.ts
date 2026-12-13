import { test, expect, type Locator, type Page, type Request } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { BASE_PATH, BASE_SITE, DARK_SITE, LOGO, MISSPELT_SITE, SITE, SYSTEM_SITE } from './sites';

/**
 * The site's logo at the foot of the contents rail
 * (app/components/RailLogo.tsx), from the `logo`, `logo_dark`, `logo_alt`
 * and `logo_url` options. The fixture sets all four (LOGO); SYSTEM_SITE
 * drops the dark logo and the link, BASE_SITE the alt text, and
 * MISSPELT_SITE every one, so it has no logo (tests/e2e/sites.ts).
 */

const rail = (page: Page) => page.getByRole('navigation', { name: 'Manual contents', includeHidden: true });
const foot = (page: Page) => rail(page).locator('.qm-rail__logo');
const menuButton = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Contents' });
/** The fixture's logo, by its link's accessible name: its alt text, and that it opens a new tab. */
const logoLink = (page: Page) =>
  rail(page).getByRole('link', { name: `${LOGO.alt} (opens in a new tab)`, exact: true });

/** The logo's height in px (styles/shell.css). */
const HEIGHT = 28;

async function open(page: Page, url: string) {
  await page.goto(url);
  await hydrated(page);
}

/** The image has loaded from its file. */
async function expectLoaded(img: Locator) {
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
}

/** The bottom edge of the last list of contents, in px from the top of the window. */
async function contentsEnd(page: Page) {
  const box = (await rail(page).getByRole('list', { includeHidden: true }).last().boundingBox())!;
  return box.y + box.height;
}

/**
 * The logo's row is as wide as the contents' lists, with the image centred
 * in it, and the contents end above it: at once when they fit, or once the
 * rail is scrolled to its end when they pass behind it. The rail's scroll is
 * put back after. A drawer is measured once it has slid into place.
 */
async function expectCentredAtFoot(page: Page, img: Locator) {
  const nav = rail(page);
  await expect.poll(async () => (await nav.boundingBox())!.x).toBeGreaterThanOrEqual(0);
  const [row, list, image] = [
    (await foot(page).boundingBox())!,
    (await nav.getByRole('list').first().boundingBox())!,
    (await img.boundingBox())!,
  ];
  expect(row.x).toBeCloseTo(list.x, 0);
  expect(row.width).toBeCloseTo(list.width, 0);
  expect(image.x + image.width / 2).toBeCloseTo(row.x + row.width / 2, 0);
  const scrolled = await nav.evaluate((el) => el.scrollTop);
  await nav.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  expect(await contentsEnd(page)).toBeLessThanOrEqual((await foot(page).boundingBox())!.y);
  await nav.evaluate((el, top) => el.scrollTo(0, top), scrolled);
}

test.describe('the logo at the foot of the contents', () => {
  test.describe('on a desktop window', () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test("is QuantEcon's logo, with its alt text, linking to quantecon.org in a new tab", async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${SITE}/`);
      const link = logoLink(page);
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', LOGO.href);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noreferrer');
      // The words about the new tab are not shown.
      expect((await link.locator('.qm-visually-hidden').boundingBox())!.width).toBeLessThanOrEqual(1);
      const img = link.getByRole('img', { name: LOGO.alt, exact: true });
      await expect(img).toBeVisible();
      await expect(img).toHaveAttribute('src', LOGO.light);
      await expectLoaded(img);
      expect((await img.boundingBox())!.height).toBe(HEIGHT);
      // In the light scheme the dark logo is in the page and not shown.
      const dark = rail(page).locator('.qm-rail__logo-img--dark');
      await expect(dark).toHaveAttribute('src', LOGO.dark);
      await expect(dark).toBeHidden();
      // One link and one image: the dark one is out of the accessibility tree.
      await expect(foot(page).getByRole('link')).toHaveCount(1);
      await expect(foot(page).getByRole('img')).toHaveCount(1);
      expect(errors).toEqual([]);
    });

    test('sits centred at the foot of the rail, in sight on the front page without scrolling', async ({ page }) => {
      await open(page, `${SITE}/`);
      const img = logoLink(page).getByRole('img');
      // Nothing scrolled: not the page, not the rail.
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      expect(await rail(page).evaluate((el) => el.scrollTop)).toBe(0);
      // At the foot of the rail, which is as tall as the window below the
      // header: the row ends at the window's foot (1px lower while the
      // header's border is above the rail), whatever the list's length.
      const row = (await foot(page).boundingBox())!;
      expect(row.y + row.height).toBeGreaterThanOrEqual(799);
      expect(row.y + row.height).toBeLessThanOrEqual(801);
      const box = (await img.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(800);
      // Under a rule, on the page's colour.
      await expect(foot(page)).toHaveCSS('border-top-style', 'solid');
      await expect(foot(page)).toHaveCSS('background-color', 'rgb(251, 252, 253)');
      await expectCentredAtFoot(page, img);
    });

    test('stays in sight at the foot of a window shorter than the contents, which scroll above it', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 480 });
      await open(page, `${SITE}/`);
      const nav = rail(page);
      const img = logoLink(page).getByRole('img');
      const [height, scrollHeight] = await nav.evaluate((el) => [el.clientHeight, el.scrollHeight]);
      expect(scrollHeight, 'the contents are taller than the rail').toBeGreaterThan(height);
      const before = (await img.boundingBox())!;
      expect(before.y + before.height).toBeLessThanOrEqual(480);
      // The entries pass behind it as the rail scrolls; it does not move.
      await nav.evaluate((el) => el.scrollTo(0, el.scrollHeight / 2));
      expect(await nav.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      expect((await img.boundingBox())!.y).toBeCloseTo(before.y, 0);
      // At the end, the last entry is above it, not hidden behind it.
      await nav.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      expect((await img.boundingBox())!.y).toBeCloseTo(before.y, 0);
      const last = (await nav.getByRole('link', { name: 'Cards', exact: true }).boundingBox())!;
      expect(last.y + last.height).toBeLessThanOrEqual((await foot(page).boundingBox())!.y);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });

    test('in a short window, keyboard focus in the contents is never hidden under the logo, forwards or back', async ({
      page,
    }) => {
      // WCAG 2.4.11: the rail scrolls each entry the keyboard moves to, with
      // its focus ring, clear of the logo's band, and of the rail's top.
      await page.setViewportSize({ width: 1280, height: 420 });
      await open(page, `${SITE}/`);
      const nav = rail(page);
      const [height, scrollHeight] = await nav.evaluate((el) => [el.clientHeight, el.scrollHeight]);
      expect(scrollHeight, 'the contents are taller than the rail').toBeGreaterThan(height);
      /** Where focus is, and its box with its focus ring, against the logo's band and the rail's top. */
      const focused = () =>
        page.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          const nav = document.querySelector('.qm-rail')!;
          const band = nav.querySelector('.qm-rail__logo')!;
          const style = getComputedStyle(el);
          const ring = style.outlineStyle === 'none' ? 0 : parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
          const box = el.getBoundingClientRect();
          return {
            where: band.contains(el) ? 'logo' : nav.contains(el) ? 'contents' : 'elsewhere',
            name: (el.textContent ?? '').trim(),
            top: box.top - ring,
            bottom: box.bottom + ring,
            railTop: nav.getBoundingClientRect().top,
            bandTop: band.getBoundingClientRect().top,
          };
        });
      type Focus = Awaited<ReturnType<typeof focused>>;
      const expectClear = (f: Focus, key: string) => {
        expect(f.where, `${key} to ${f.name}`).toBe('contents');
        expect(f.bottom, `${key} to ${f.name}: the foot of its ring, against the logo's band`).toBeLessThanOrEqual(
          f.bandTop,
        );
        expect(f.top, `${key} to ${f.name}: the top of its ring, against the rail's`).toBeGreaterThanOrEqual(f.railTop);
      };

      // Forwards, from the first entry to the logo's link.
      await nav.getByRole('link', { name: 'Welcome', exact: true }).focus();
      const passed: string[] = [];
      for (let i = 0; i < 40 && (await focused()).where !== 'logo'; i++) {
        const f = await focused();
        expectClear(f, 'Tab');
        passed.push(f.name);
        await page.keyboard.press('Tab');
      }
      expect((await focused()).where).toBe('logo');
      expect(passed).toContain('Cards');
      expect(await nav.evaluate((el) => el.scrollTop), 'the rail scrolled to the last entries').toBeGreaterThan(0);

      // And back, from the logo to the first entry.
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Shift+Tab');
        const f = await focused();
        expectClear(f, 'Shift+Tab');
        if (f.name === 'Welcome') break;
      }
      expect((await focused()).name).toBe('Welcome');
    });
  });

  test('in the dark scheme, the dark logo; in the light, the logo', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, `${DARK_SITE}/review-round/`);
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    const link = logoLink(page);
    const shown = link.getByRole('img', { name: LOGO.alt, exact: true });
    await expect(shown).toHaveAttribute('src', LOGO.dark);
    await expect(shown).toBeVisible();
    await expectLoaded(shown);
    expect((await shown.boundingBox())!.height).toBe(HEIGHT);
    await expect(rail(page).locator('.qm-rail__logo-img--light')).toBeHidden();
    await expect(foot(page)).toHaveCSS('background-color', 'rgb(14, 20, 26)');

    await page.getByRole('button', { name: /^Colour theme/ }).click();
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    await expect(link.getByRole('img', { name: LOGO.alt, exact: true })).toHaveAttribute('src', LOGO.light);
    await expect(rail(page).locator('.qm-rail__logo-img--dark')).toBeHidden();
  });

  test('without a dark logo, the logo is shown in both schemes; without a link, it is an image alone', async ({
    browser,
  }) => {
    for (const colorScheme of ['dark', 'light'] as const) {
      const ctx = await browser.newContext({ colorScheme, viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      await open(page, `${SYSTEM_SITE}/review-round/`);
      const img = foot(page).getByRole('img', { name: LOGO.alt, exact: true });
      await expect(img).toHaveAttribute('src', LOGO.light);
      await expect(img).toBeVisible();
      await expectLoaded(img);
      await expect(foot(page).locator('img')).toHaveCount(1);
      await expect(foot(page).locator('a')).toHaveCount(0);
      await expectCentredAtFoot(page, img);
      await ctx.close();
    }
  });

  test('without alt text, the image is decorative and the link is named by where it leads', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, `${BASE_SITE}${BASE_PATH}/review-round/`);
    const link = rail(page).getByRole('link', { name: `${LOGO.host} (opens in a new tab)`, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', LOGO.href);
    const img = link.locator('img').filter({ visible: true });
    await expect(img).toHaveAttribute('alt', '');
    await expect(foot(page).getByRole('img')).toHaveCount(0);
    // The site's own copy, under its base URL.
    expect(await img.getAttribute('src')).toMatch(new RegExp(`^${BASE_PATH}/`));
    await expect(img).toHaveAttribute('src', LOGO.light);
    await expectLoaded(img);
  });

  test('a site with no logo has none, and its rail is as it was', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, `${MISSPELT_SITE}/review-round/`);
    await expect(rail(page)).toBeVisible();
    await expect(foot(page)).toHaveCount(0);
    await expect(rail(page).locator('img')).toHaveCount(0);
    await expect(rail(page)).not.toHaveClass(/qm-rail--logo/);
    // As tall as its contents, with its own space below them.
    await expect(rail(page)).toHaveCSS('display', 'block');
    await expect(rail(page)).toHaveCSS('padding-bottom', '48px');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 900 } });

    test('sits at the foot of the drawer', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${SITE}/review-round/`);
      await expect(logoLink(page)).toBeHidden();
      await menuButton(page).click();
      await expect(rail(page)).toBeVisible();
      const img = logoLink(page).getByRole('img', { name: LOGO.alt, exact: true });
      await expect(img).toBeVisible();
      await expectCentredAtFoot(page, img);
      // The drawer reaches the window's foot, and so does the logo's row.
      const row = (await foot(page).boundingBox())!;
      expect(row.y + row.height).toBeCloseTo(900, 0);
      expect((await img.boundingBox())!.y + HEIGHT).toBeLessThanOrEqual(900);
      expect(errors).toEqual([]);
    });

    test('without scripts, it follows the contents under the text', async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, javaScriptEnabled: false });
      const page = await ctx.newPage();
      await page.goto(`${SITE}/review-round/`);
      const img = logoLink(page).getByRole('img', { name: LOGO.alt, exact: true });
      await expect(img).toBeVisible();
      await expectCentredAtFoot(page, img);
      const main = (await page.locator('main').boundingBox())!;
      expect((await img.boundingBox())!.y).toBeGreaterThan(main.y + main.height);
      // The page is no wider than the window.
      const [scrollWidth, innerWidth] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
      ]);
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
      await ctx.close();
    });
  });

  test.describe('requests', () => {
    /** The page's requests for the logo's files. */
    async function logoRequests(page: Page, url: string) {
      const requests: Request[] = [];
      page.on('request', (r) => requests.push(r));
      await page.goto(url, { waitUntil: 'load' });
      const isLogo = (url: string) => [LOGO.light, LOGO.dark].some((file) => file.test(new URL(url).pathname));
      return requests.filter((r) => isLogo(r.url()));
    }

    test("a static build serves the logo from the site's own origin", async ({ page }) => {
      for (const site of [DARK_SITE, `${BASE_SITE}${BASE_PATH}`]) {
        const requests = await logoRequests(page, `${site}/`);
        expect(requests.length, site).toBeGreaterThan(0);
        for (const r of requests) {
          expect(new URL(r.url()).origin, r.url()).toBe(new URL(site).origin);
          expect((await r.response())?.status(), r.url()).toBe(200);
        }
      }
    });

    test('under myst start, the logo comes from the machine', async ({ page }) => {
      // mystmd serves a site's files from a content server on another local port.
      const requests = await logoRequests(page, `${SITE}/`);
      expect(requests.length).toBeGreaterThan(0);
      for (const r of requests) {
        expect(new URL(r.url()).hostname, r.url()).toBe('localhost');
        expect((await r.response())?.status(), r.url()).toBe(200);
      }
    });
  });
});
