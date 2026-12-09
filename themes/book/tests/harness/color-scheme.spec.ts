import { test, expect, type Browser, type Page } from '@playwright/test';

/**
 * The shared colour-scheme toggle with Auto turned on, which no theme does
 * yet: tests/harness/serve.mjs renders app.tsx on the server and hydrates it,
 * with the real loader, hook and toggle from packages/common. The book's own
 * two-way toggle and storage rule are tested on the fixture book
 * (tests/e2e/book.spec.ts); the loader's every state, in tests/unit of
 * packages/common.
 */

type Stored = 'light' | 'dark' | 'auto' | 'blocked' | undefined;

/** Records every change to <html>'s scheme class and `data-color-scheme`. */
function recordScheme() {
  const log: { t: number; cls: string; shown: string | null }[] = [];
  (window as any).__schemeLog = log;
  new MutationObserver((records) => {
    const root = document.documentElement;
    if (!records.some((r) => r.target === root)) return;
    log.push({ t: performance.now(), cls: root.className, shown: root.getAttribute('data-color-scheme') });
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class', 'data-color-scheme'] });
}

function setStorage(stored: Stored) {
  if (stored === 'blocked') {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('storage is blocked', 'SecurityError');
      },
    });
  } else if (stored) {
    localStorage.setItem('quantecon:color-scheme', stored);
  }
}

async function open(browser: Browser, os: 'light' | 'dark', stored: Stored, query = '') {
  const ctx = await browser.newContext({ colorScheme: os });
  await ctx.addInitScript(setStorage, stored);
  await ctx.addInitScript(recordScheme);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`/${query}`);
  return { ctx, page, errors };
}

const stored = (page: Page) =>
  page.evaluate(() => [localStorage.getItem('quantecon:color-scheme'), localStorage.getItem('myst:theme')]);

const CASES: { name: string; query: string; os: 'light' | 'dark'; stored: Stored; cls: string; shown: string; label: string }[] = [
  { name: 'default light, no choice, OS dark', query: '?default=light', os: 'dark', stored: undefined, cls: 'light', shown: 'light', label: 'light' },
  { name: 'choice dark', query: '?default=light', os: 'light', stored: 'dark', cls: 'dark', shown: 'dark', label: 'dark' },
  { name: 'choice Auto, OS dark', query: '?default=light', os: 'dark', stored: 'auto', cls: 'dark', shown: 'auto', label: 'Auto, following the system' },
  { name: 'default system, no choice, OS light', query: '?default=system', os: 'light', stored: undefined, cls: 'light', shown: 'auto', label: 'Auto, following the system' },
  { name: 'storage blocked', query: '?default=light', os: 'dark', stored: 'blocked', cls: 'light', shown: 'light', label: 'light' },
];

test.describe('three-way colour-scheme toggle', () => {
  for (const c of CASES) {
    test(`first paint and hydration: ${c.name}`, async ({ browser }) => {
      const { ctx, page, errors } = await open(browser, c.os, c.stored, c.query);
      await page.locator('body[data-hydrated]').waitFor();
      const { log, paint } = await page.evaluate(() => ({
        log: (window as any).__schemeLog,
        paint: performance.getEntriesByType('paint').find((e) => e.name === 'first-paint')?.startTime,
      }));
      // Set once, by the loader, before the first paint; hydration changes nothing.
      expect(log.length).toBeGreaterThan(0);
      for (const entry of log) expect(entry).toMatchObject({ cls: c.cls, shown: c.shown });
      expect(paint).toBeDefined();
      expect(log[0].t).toBeLessThan(paint!);
      await expect(page.getByRole('button')).toHaveAccessibleName(`Colour scheme: ${c.label}`);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test('the state is shown before any script runs', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    await ctx.addInitScript(setStorage, 'auto' as Stored);
    const page = await ctx.newPage();
    await page.route('**/client.js', (route) => route.abort());
    await page.goto('/?default=light');
    await expect(page.locator('html')).toHaveClass('dark');
    await expect(page.getByRole('button')).toHaveAccessibleName('Colour scheme: Auto, following the system');
    await ctx.close();
  });

  test('one button, by keyboard: light, dark, Auto, with the state named and announced', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'light', undefined, '?default=light');
    await page.locator('body[data-hydrated]').waitFor();
    const html = page.locator('html');
    const button = page.getByRole('button');
    const status = page.getByRole('status');
    await expect(page.locator('main')).toMatchAriaSnapshot(`
      - main:
        - paragraph: A page with the shared colour-scheme toggle.
        - 'button "Colour scheme: light"'
        - status
    `);

    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(html).toHaveClass('dark');
    await expect(html).toHaveAttribute('data-color-scheme', 'dark');
    await expect(button).toHaveAccessibleName('Colour scheme: dark');
    await expect(status).toHaveText('Colour scheme: dark');
    expect(await stored(page)).toEqual(['dark', 'dark']);

    await page.keyboard.press('Space');
    await expect(html).toHaveClass('light'); // Auto, and the OS is light
    await expect(html).toHaveAttribute('data-color-scheme', 'auto');
    await expect(button).toHaveAccessibleName('Colour scheme: Auto, following the system');
    await expect(status).toHaveText('Colour scheme: Auto, following the system');
    // Auto removes upstream's key, so pages on its hook follow the OS too.
    expect(await stored(page)).toEqual(['auto', null]);

    await page.keyboard.press('Enter');
    await expect(html).toHaveClass('light');
    await expect(html).toHaveAttribute('data-color-scheme', 'light');
    await expect(button).toHaveAccessibleName('Colour scheme: light');
    expect(await stored(page)).toEqual(['light', 'light']);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('Auto follows an OS switch while it is on show, and only then', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'dark', 'auto', '?default=light');
    await page.locator('body[data-hydrated]').waitFor();
    const html = page.locator('html');
    await expect(html).toHaveClass('dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).toHaveClass('light');
    await page.getByRole('button').click(); // Auto -> light
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(html).toHaveAttribute('data-color-scheme', 'light');
    await expect(html).toHaveClass('light');
    await ctx.close();
  });

  test('with storage blocked the toggle still works on the page, Auto included', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'light', 'blocked', '?default=light');
    await page.locator('body[data-hydrated]').waitFor();
    const html = page.locator('html');
    await page.getByRole('button').click();
    await expect(html).toHaveClass('dark');
    await expect(page.getByRole('button')).toHaveAccessibleName('Colour scheme: dark');
    await page.getByRole('button').click(); // Auto, and the OS is light
    await expect(html).toHaveAttribute('data-color-scheme', 'auto');
    await expect(html).toHaveClass('light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(html).toHaveClass('dark');
    expect(errors).toEqual([]);
    await ctx.close();
  });
});
