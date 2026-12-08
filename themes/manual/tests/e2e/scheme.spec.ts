import { test, expect, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { DARK_SITE, MISSPELT_SCHEME, MISSPELT_SITE, SYSTEM_SITE } from './sites';

/** The page background and link colour of each scheme (styles/tokens.css). */
const LIGHT = { bg: 'rgb(251, 252, 253)', link: 'rgb(0, 114, 188)' };
const DARK = { bg: 'rgb(14, 20, 26)', link: 'rgb(93, 171, 222)' };

/** The scheme the page shows: the class on <html>, the tokens' colours and the toggle's label. */
async function expectScheme(page: Page, scheme: 'light' | 'dark') {
  const colours = scheme === 'light' ? LIGHT : DARK;
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
  await expect(page.locator('body')).toHaveCSS('background-color', colours.bg);
  await expect(page.locator('main a.link').first()).toHaveCSS('color', colours.link);
  const label = scheme === 'light' ? 'Light' : 'Dark';
  await expect(page.getByRole('button', { name: `Colour theme: ${label}` })).toBeVisible();
}

// Each navigation waits for hydration: before it the toggle has no handler,
// and a hydration error has not been reported yet.

test.describe('colour scheme: a site with no default_color_scheme', () => {
  test('a first visit opens in light, even when the OS prefers dark', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/');
    await hydrated(page);
    await expectScheme(page, 'light');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("the reader's choice of dark survives a reload", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/review-round/');
    await hydrated(page);
    await expectScheme(page, 'light');
    await page.getByRole('button', { name: 'Colour theme: Light' }).click();
    await expectScheme(page, 'dark');
    expect(await page.evaluate(() => localStorage.getItem('myst:theme'))).toBe('dark');
    await page.reload();
    await hydrated(page);
    await expectScheme(page, 'dark');
    // And on the next page of the visit.
    await page.goto('/vocabulary/');
    await hydrated(page);
    await expectScheme(page, 'dark');
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test.describe('colour scheme: a site with default_color_scheme: dark', () => {
  test('a first visit opens in dark, even when the OS prefers light', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${DARK_SITE}/`);
    await hydrated(page);
    await expectScheme(page, 'dark');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("the reader's choice of light survives a reload", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${DARK_SITE}/review-round/`);
    await hydrated(page);
    await expectScheme(page, 'dark');
    await page.getByRole('button', { name: 'Colour theme: Dark' }).click();
    await expectScheme(page, 'light');
    await page.reload();
    await hydrated(page);
    await expectScheme(page, 'light');
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test.describe('colour scheme: a site with default_color_scheme: system', () => {
  for (const os of ['light', 'dark'] as const) {
    test(`a first visit follows the OS when it prefers ${os}`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: os });
      const page = await ctx.newPage();
      const errors = watchErrors(page);
      await page.goto(`${SYSTEM_SITE}/`);
      await hydrated(page);
      await expectScheme(page, os);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test('the page follows the OS when it switches, until the reader chooses', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${SYSTEM_SITE}/review-round/`);
    await hydrated(page);
    await expectScheme(page, 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectScheme(page, 'dark');
    await page.getByRole('button', { name: 'Colour theme: Dark' }).click();
    await expectScheme(page, 'light');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectScheme(page, 'light');
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test.describe(`colour scheme: a site with default_color_scheme: ${MISSPELT_SCHEME}`, () => {
  test('a first visit opens in light, the default, even when the OS prefers dark', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${MISSPELT_SITE}/`);
    await hydrated(page);
    await expectScheme(page, 'light');
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test.describe('the colour-scheme toggle', () => {
  test('keeps its own corners inside the focus ring, as a link gets rounded ones', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const toggle = page.getByRole('button', { name: /^Colour theme:/ });
    await expect(toggle).toHaveCSS('border-top-left-radius', '8px');
    // The tab order starts with the skip link, then the header: the brand,
    // the search button and the toggle. The brand is a link with no corners
    // of its own.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const link = page.getByRole('banner').getByRole('link', { name: /Translation Manual/ });
    await expect(link).toBeFocused();
    expect(await link.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    await expect(link).toHaveCSS('outline-style', 'solid');
    await expect(link).toHaveCSS('border-top-left-radius', '4px');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(toggle).toBeFocused();
    expect(await toggle.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    await expect(toggle).toHaveCSS('outline-style', 'solid');
    await expect(toggle).toHaveCSS('border-top-left-radius', '8px');
  });
});
