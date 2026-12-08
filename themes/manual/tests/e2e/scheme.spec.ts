import { test, expect, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { DARK_SITE } from './sites';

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
