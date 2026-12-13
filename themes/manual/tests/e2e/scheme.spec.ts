import { test, expect, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { DARK_SITE, MISSPELT_SCHEME, MISSPELT_SITE, SYSTEM_SITE } from './sites';

/** The page background and link colour of each scheme (styles/tokens.css). */
const LIGHT = { bg: 'rgb(251, 252, 253)', link: 'rgb(0, 114, 188)' };
const DARK = { bg: 'rgb(14, 20, 26)', link: 'rgb(93, 171, 222)' };

/** The toggle's states (app/components/ThemeToggle.tsx): its accessible name and the word it draws. */
const STATES = {
  light: { name: 'Colour theme: Light', word: 'Light' },
  dark: { name: 'Colour theme: Dark', word: 'Dark' },
  auto: { name: 'Colour theme: Auto, following the system', word: 'Auto' },
} as const;
type Shown = keyof typeof STATES;

const toggle = (page: Page) => page.getByRole('banner').getByRole('button', { name: /^Colour theme:/ });
/** The status region beside the toggle, which announces each new state. */
const announced = (page: Page) => page.getByRole('banner').getByRole('status');

/**
 * The scheme the page shows: the class on <html>, the tokens' colours, and
 * the toggle's state: `data-color-scheme` on <html>, the button's accessible
 * name and the one word it draws. The state is the scheme itself unless the
 * page is following the OS, when it is Auto.
 */
async function expectScheme(page: Page, scheme: 'light' | 'dark', shown: Shown = scheme) {
  const colours = scheme === 'light' ? LIGHT : DARK;
  const html = page.locator('html');
  await expect(html).toHaveClass(new RegExp(`\\b${scheme}\\b`));
  await expect(html).toHaveAttribute('data-color-scheme', shown);
  await expect(page.locator('body')).toHaveCSS('background-color', colours.bg);
  await expect(page.locator('main a.link').first()).toHaveCSS('color', colours.link);
  await expect(toggle(page)).toHaveAccessibleName(STATES[shown].name);
  await expect(toggle(page).locator('.qm-theme-toggle__word').filter({ visible: true })).toHaveText(STATES[shown].word);
}

/** Everything in storage: the reader's choice under `myst:theme`, and nothing else. */
function storage(page: Page) {
  return page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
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
    await toggle(page).click();
    await expectScheme(page, 'dark');
    expect(await storage(page)).toEqual({ 'myst:theme': 'dark' });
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

  test('the toggle switches between light and dark, with no Auto', async ({ browser }) => {
    // Auto is stored as no choice, so on a site with a fixed default the
    // next page would open in that default, not follow the OS.
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/review-round/');
    await hydrated(page);
    await expect(toggle(page).locator('[data-scheme]')).toHaveCount(2);
    await expect(toggle(page).locator('[data-scheme="auto"]')).toHaveCount(0);
    for (const next of ['dark', 'light', 'dark'] as const) {
      await toggle(page).click();
      await expectScheme(page, next);
      await expect(announced(page)).toHaveText(STATES[next].name);
      expect(await storage(page)).toEqual({ 'myst:theme': next });
    }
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
    await expect(toggle(page).locator('[data-scheme="auto"]')).toHaveCount(0);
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
    await toggle(page).click();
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
    test(`a first visit shows Auto and follows the OS when it prefers ${os}`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: os });
      const page = await ctx.newPage();
      const errors = watchErrors(page);
      await page.goto(`${SYSTEM_SITE}/`);
      await hydrated(page);
      await expectScheme(page, os, 'auto');
      expect(await storage(page)).toEqual({});
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test('Auto follows the OS both ways, live; Light or Dark holds until the reader picks Auto again', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${SYSTEM_SITE}/review-round/`);
    await hydrated(page);
    await expectScheme(page, 'light', 'auto');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectScheme(page, 'dark', 'auto');
    await page.emulateMedia({ colorScheme: 'light' });
    await expectScheme(page, 'light', 'auto');
    // What the OS picks is never stored.
    expect(await storage(page)).toEqual({});

    await toggle(page).click();
    await expectScheme(page, 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectScheme(page, 'light');
    await toggle(page).click();
    await expectScheme(page, 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expectScheme(page, 'dark');

    // Auto again: the page takes the OS's scheme at once, and follows it.
    await toggle(page).click();
    await expectScheme(page, 'light', 'auto');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectScheme(page, 'dark', 'auto');
    await page.emulateMedia({ colorScheme: 'light' });
    await expectScheme(page, 'light', 'auto');
    expect(await storage(page)).toEqual({});
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("each of the reader's choices survives a reload and the next page", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${SYSTEM_SITE}/review-round/`);
    await hydrated(page);
    await expectScheme(page, 'dark', 'auto');
    // Auto steps to Light, Light to Dark, Dark to Auto. Light and Dark are
    // stored under upstream's key; Auto removes it.
    for (const [next, scheme, stored] of [
      ['light', 'light', { 'myst:theme': 'light' }],
      ['dark', 'dark', { 'myst:theme': 'dark' }],
      ['auto', 'dark', {}],
    ] as const) {
      await toggle(page).click();
      await expectScheme(page, scheme, next);
      expect(await storage(page)).toEqual(stored);
      await page.reload();
      await hydrated(page);
      await expectScheme(page, scheme, next);
      await page.goto(`${SYSTEM_SITE}/vocabulary/`);
      await hydrated(page);
      await expectScheme(page, scheme, next);
    }
    // After the reload, Auto still follows the OS.
    await page.emulateMedia({ colorScheme: 'light' });
    await expectScheme(page, 'light', 'auto');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("the toggle's accessible name names the state, and a press announces the next", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${SYSTEM_SITE}/review-round/`);
    await hydrated(page);
    await expect(toggle(page)).toHaveAccessibleName(STATES.auto.name);
    // One button: each state's icon and word are hidden from assistive
    // technology, and the state's label names it.
    await expect(page.getByRole('banner').getByRole('button', { name: /Colour theme/ })).toHaveCount(1);
    await expect(announced(page)).toHaveText('');
    for (const next of ['light', 'dark', 'auto', 'light'] as const) {
      await toggle(page).click();
      await expect(toggle(page)).toHaveAccessibleName(STATES[next].name);
      await expect(announced(page)).toHaveText(STATES[next].name);
    }
    // Enter and Space press it too.
    await toggle(page).focus();
    await page.keyboard.press('Enter');
    await expect(toggle(page)).toHaveAccessibleName(STATES.dark.name);
    await page.keyboard.press('Space');
    await expect(toggle(page)).toHaveAccessibleName(STATES.auto.name);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  for (const width of [360, 479]) {
    test(`at ${width}px the toggle draws its icon alone, and its name keeps the word`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width, height: 800 } });
      const page = await ctx.newPage();
      const errors = watchErrors(page);
      await page.goto(`${SYSTEM_SITE}/review-round/`);
      await hydrated(page);
      const button = toggle(page);
      const menu = page.getByRole('banner').getByRole('button', { name: 'Contents' });
      const name = page.getByRole('banner').locator('.qm-brand__name');
      for (const state of ['auto', 'light', 'dark'] as const) {
        await expect(button).toHaveAccessibleName(STATES[state].name);
        await expect(button.locator('.qm-theme-toggle__word').filter({ visible: true })).toHaveCount(0);
        const icon = button.locator('svg').filter({ visible: true });
        await expect(icon).toHaveCount(1);
        // Auto's screen, or the half-filled circle of Light and Dark.
        await expect(icon.locator(state === 'auto' ? 'rect' : 'circle')).toHaveCount(1);
        // As tall as the menu button beside it, and the manual's name is
        // not cut short.
        expect((await button.boundingBox())!.height).toBeCloseTo((await menu.boundingBox())!.height, 0);
        expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        await button.click();
      }
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test('from 480px the toggle draws its word, and stays as tall as the search button', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 480, height: 800 } });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${SYSTEM_SITE}/review-round/`);
    await hydrated(page);
    const button = toggle(page);
    const search = page.getByRole('banner').getByRole('button', { name: 'Search' });
    for (const state of ['auto', 'light', 'dark'] as const) {
      await expect(button.locator('.qm-theme-toggle__word').filter({ visible: true })).toHaveText(STATES[state].word);
      expect((await button.boundingBox())!.height).toBeCloseTo((await search.boundingBox())!.height, 0);
      await button.click();
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });

  for (const [label, os, setup, scheme, shown] of [
    ['Auto, the OS light', 'light', () => {}, 'light', 'auto'],
    ['Auto, the OS dark', 'dark', () => {}, 'dark', 'auto'],
    ['a choice of light, the OS dark', 'dark', () => localStorage.setItem('myst:theme', 'light'), 'light', 'light'],
  ] as const) {
    test(`no flash: the scheme and the toggle's state are on <html> before first paint, and stay (${label})`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({ colorScheme: os });
      await ctx.addInitScript(setup);
      // Every change to <html>'s class or `data-color-scheme`, with when it happened.
      await ctx.addInitScript(() => {
        const log: { t: number; cls: string; shown: string | null }[] = [];
        (window as any).__schemeLog = log;
        new MutationObserver((records) => {
          const root = document.documentElement;
          if (!records.some((r) => r.target === root)) return;
          log.push({ t: performance.now(), cls: root.className, shown: root.getAttribute('data-color-scheme') });
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class', 'data-color-scheme'] });
      });
      const page = await ctx.newPage();
      const errors = watchErrors(page);
      await page.goto(`${SYSTEM_SITE}/review-round/`, { waitUntil: 'networkidle' });
      await hydrated(page);
      const { log, paint } = await page.evaluate(() => ({
        log: (window as any).__schemeLog as { t: number; cls: string; shown: string | null }[],
        paint: performance.getEntriesByType('paint').find((e) => e.name === 'first-paint')?.startTime,
      }));
      // Set by the loader before the first paint, and never changed after:
      // hydration agrees with it.
      expect(log.map(({ cls, shown }) => ({ cls, shown }))).toEqual([{ cls: scheme, shown }]);
      expect(paint).toBeDefined();
      expect(log[0].t).toBeLessThan(paint!);
      await expectScheme(page, scheme, shown);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test('with scripts off the toggle shows Light, as the page is drawn', async ({ browser }) => {
    // With no class on <html> the light tokens apply, so the light state is the true one.
    const ctx = await browser.newContext({ colorScheme: 'dark', javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`${SYSTEM_SITE}/review-round/`);
    await expect(page.locator('html')).not.toHaveClass(/\b(light|dark)\b/);
    await expect(page.locator('body')).toHaveCSS('background-color', LIGHT.bg);
    await expect(toggle(page)).toHaveAccessibleName(STATES.light.name);
    await expect(toggle(page).locator('.qm-theme-toggle__word').filter({ visible: true })).toHaveText('Light');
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
    await expect(toggle(page).locator('[data-scheme="auto"]')).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test.describe('the colour-scheme toggle', () => {
  test('keeps its own corners inside the focus ring, as a link gets rounded ones', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const button = toggle(page);
    await expect(button).toHaveCSS('border-top-left-radius', '8px');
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
    await expect(button).toBeFocused();
    expect(await button.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    await expect(button).toHaveCSS('outline-style', 'solid');
    await expect(button).toHaveCSS('border-top-left-radius', '8px');
  });
});
