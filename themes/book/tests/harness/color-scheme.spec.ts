import { test, expect, type Browser, type Page } from '@playwright/test';

/**
 * The shared colour-scheme toggle with Auto turned on, which the book's
 * toggle does not do: tests/harness/serve.mjs renders app.tsx on the server and hydrates it,
 * with the real loader, hook and toggle from packages/common. Auto is offered
 * only where the site default is system, so the three-way cases run with
 * `?default=system`. The book's own two-way toggle and storage rule are
 * tested on the fixture book (tests/e2e/book.spec.ts); the loader's every
 * state, in tests/unit of packages/common.
 */

/** What `myst:theme` holds when the page opens, or storage blocked. */
type Stored = 'light' | 'dark' | 'blocked' | undefined;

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
    localStorage.setItem('myst:theme', stored);
  }
}

async function open(
  browser: Browser,
  os: 'light' | 'dark',
  stored: Stored,
  query = '',
  prepare?: (page: Page) => Promise<void>,
) {
  const ctx = await browser.newContext({ colorScheme: os });
  await ctx.addInitScript(setStorage, stored);
  await ctx.addInitScript(recordScheme);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await prepare?.(page);
  await page.goto(`/${query}`);
  return { ctx, page, errors };
}

/** Serves the page's HTML through `edit`, headers included. */
function rewritePage(edit: (html: string, headers: Record<string, string>) => string) {
  return async (page: Page) => {
    await page.route(
      (url) => url.pathname === '/',
      async (route) => {
        const response = await route.fetch();
        const headers = response.headers();
        const body = edit(await response.text(), headers);
        await route.fulfill({ response, body, headers });
      },
    );
  };
}

/** Everything in storage: the choice under `myst:theme`, and nothing else. */
const stored = (page: Page) =>
  page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));

const CASES: { name: string; query: string; os: 'light' | 'dark'; stored: Stored; cls: string; shown: string; label: string }[] = [
  { name: 'default light, no choice, OS dark', query: '?default=light', os: 'dark', stored: undefined, cls: 'light', shown: 'light', label: 'light' },
  { name: 'default light, choice dark', query: '?default=light', os: 'light', stored: 'dark', cls: 'dark', shown: 'dark', label: 'dark' },
  { name: 'default system, no choice, OS light', query: '?default=system', os: 'light', stored: undefined, cls: 'light', shown: 'auto', label: 'Auto, following the system' },
  { name: 'default system, no choice, OS dark', query: '?default=system', os: 'dark', stored: undefined, cls: 'dark', shown: 'auto', label: 'Auto, following the system' },
  { name: 'default system, choice light, OS dark', query: '?default=system', os: 'dark', stored: 'light', cls: 'light', shown: 'light', label: 'light' },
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
    const page = await ctx.newPage();
    await page.route('**/client.js', (route) => route.abort());
    await page.goto('/?default=system');
    await expect(page.locator('html')).toHaveClass('dark');
    await expect(page.getByRole('button')).toHaveAccessibleName('Colour scheme: Auto, following the system');
    await ctx.close();
  });

  test('one button, by keyboard: light, dark, Auto, with the state named and announced', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'light', 'light', '?default=system');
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
    expect(await stored(page)).toEqual({ 'myst:theme': 'dark' });

    await page.keyboard.press('Space');
    await expect(html).toHaveClass('light'); // Auto, and the OS is light
    await expect(html).toHaveAttribute('data-color-scheme', 'auto');
    await expect(button).toHaveAccessibleName('Colour scheme: Auto, following the system');
    await expect(status).toHaveText('Colour scheme: Auto, following the system');
    // Auto is stored as no value: the key goes.
    expect(await stored(page)).toEqual({});

    await page.keyboard.press('Enter');
    await expect(html).toHaveClass('light');
    await expect(html).toHaveAttribute('data-color-scheme', 'light');
    await expect(button).toHaveAccessibleName('Colour scheme: light');
    expect(await stored(page)).toEqual({ 'myst:theme': 'light' });
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('Auto follows an OS switch while it is on show, and only then', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'dark', undefined, '?default=system');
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
    const { ctx, page, errors } = await open(browser, 'light', 'blocked', '?default=system');
    await page.locator('body[data-hydrated]').waitFor();
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-color-scheme', 'auto');
    await page.getByRole('button').click();
    await expect(html).toHaveAttribute('data-color-scheme', 'light');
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

  test('with JavaScript off, one state shows and the button has a name', async ({ browser }) => {
    // No loader and no hydration: <html> has no scheme class, and the page is
    // drawn in its light styles.
    const ctx = await browser.newContext({ colorScheme: 'dark', javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/?default=dark');
    await expect(page.locator('html')).not.toHaveClass(/\b(light|dark)\b/);
    await expect(page.locator('.quantecon-color-scheme__state:visible')).toHaveCount(1);
    await expect(page.getByRole('button')).toHaveAccessibleName('Colour scheme: light');
    await ctx.close();
  });

  test('with the loader blocked by a content security policy, hydration sets the state', async ({
    browser,
  }) => {
    const { ctx, page, errors } = await open(
      browser,
      'light',
      undefined,
      '?default=dark',
      async (page) => {
        await page.addInitScript(() => {
          const refused: string[] = [];
          (window as any).__refused = refused;
          document.addEventListener('securitypolicyviolation', (e) => refused.push(e.effectiveDirective));
        });
        // Scripts from the page's own origin only: the inline loader is refused.
        await rewritePage((html, headers) => {
          headers['content-security-policy'] = "script-src 'self'";
          return html;
        })(page);
      },
    );
    await page.locator('body[data-hydrated]').waitFor();
    // The browser refused the loader, and nothing else went wrong.
    expect(await page.evaluate(() => (window as any).__refused), JSON.stringify(errors)).toEqual([
      'script-src-elem',
    ]);
    expect(errors.filter((e) => !/Content Security Policy/.test(e))).toEqual([]);
    // The site's dark default applies, the toggle has a name, and it works.
    const html = page.locator('html');
    const button = page.getByRole('button');
    await expect(html).toHaveClass('dark');
    await expect(html).toHaveAttribute('data-color-scheme', 'dark');
    await expect(button).toHaveAccessibleName('Colour scheme: dark');
    await button.click(); // dark -> light: with a dark default, two-way
    await expect(html).toHaveClass('light');
    await expect(html).toHaveAttribute('data-color-scheme', 'light');
    await expect(button).toHaveAccessibleName('Colour scheme: light');
    expect(await stored(page)).toEqual({ 'myst:theme': 'light' });
    await ctx.close();
  });

  test('a scheme class already on <html>: the loader leaves it, and the toggle takes it up', async ({
    browser,
  }) => {
    // As a server or a rewrite of the built page would put it there.
    const withClass = rewritePage((html) => html.replace('<html lang="en">', '<html lang="en" class="dark">'));
    // Before any script but the loader: no `data-color-scheme`, and the
    // class's state on show.
    const first = await open(browser, 'light', undefined, '?default=system', async (page) => {
      await withClass(page);
      await page.route('**/client.js', (route) => route.abort());
    });
    await expect(first.page.locator('html')).toHaveClass('dark');
    await expect(first.page.locator('html')).not.toHaveAttribute('data-color-scheme');
    await expect(first.page.getByRole('button')).toHaveAccessibleName('Colour scheme: dark');
    await first.ctx.close();

    // Hydrated: the class stays, and the toggle shows it and steps on from it.
    const { ctx, page, errors } = await open(browser, 'light', undefined, '?default=system', withClass);
    await page.locator('body[data-hydrated]').waitFor();
    const html = page.locator('html');
    const button = page.getByRole('button');
    await expect(html).toHaveAttribute('data-color-scheme', 'dark');
    await expect(html).toHaveClass('dark');
    await expect(button).toHaveAccessibleName('Colour scheme: dark');
    await button.click(); // dark -> Auto, and the OS is light
    await expect(html).toHaveClass('light');
    await expect(html).toHaveAttribute('data-color-scheme', 'auto');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('a choice made in another tab reaches this one, which stops following the OS', async ({
    browser,
  }) => {
    // Tab A on Auto (the site default is system, and no choice is stored).
    const { ctx, page: a, errors } = await open(browser, 'light', undefined, '?default=system');
    await a.locator('body[data-hydrated]').waitFor();
    const html = a.locator('html');
    await expect(html).toHaveAttribute('data-color-scheme', 'auto');
    await a.emulateMedia({ colorScheme: 'dark' });
    await expect(html).toHaveClass('dark');

    // Tab B chooses light: A takes it, whatever its OS says.
    const b = await ctx.newPage();
    await b.goto('/?default=system');
    await b.locator('body[data-hydrated]').waitFor();
    await b.getByRole('button').click(); // Auto -> light
    await expect(html).toHaveAttribute('data-color-scheme', 'light');
    await expect(html).toHaveClass('light');
    await expect(a.getByRole('button')).toHaveAccessibleName('Colour scheme: light');
    await a.emulateMedia({ colorScheme: 'light' });
    await a.emulateMedia({ colorScheme: 'dark' });
    await expect(html).toHaveClass('light');
    await expect(html).toHaveAttribute('data-color-scheme', 'light');

    // B chooses dark, then Auto: A takes each, and on Auto follows its OS again.
    await b.getByRole('button').click(); // light -> dark
    await expect(html).toHaveAttribute('data-color-scheme', 'dark');
    await expect(html).toHaveClass('dark');
    await a.emulateMedia({ colorScheme: 'light' });
    await b.getByRole('button').click(); // dark -> Auto
    await expect(html).toHaveAttribute('data-color-scheme', 'auto');
    await expect(html).toHaveClass('light');
    await a.emulateMedia({ colorScheme: 'dark' });
    await expect(html).toHaveClass('dark');

    // Upstream's toggle, on a lecture page in B, say, stores light: A takes it
    // as a choice. Then B's storage is cleared: A is back on the default, Auto.
    await b.evaluate(() => localStorage.setItem('myst:theme', 'light'));
    await expect(html).toHaveAttribute('data-color-scheme', 'light');
    await expect(html).toHaveClass('light');
    await b.evaluate(() => localStorage.clear());
    await expect(html).toHaveAttribute('data-color-scheme', 'auto');
    await expect(html).toHaveClass('dark');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('with no site default, a press on upstream\'s path is announced too', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'light', undefined, '?default=light&upstream=1');
    await page.locator('body[data-hydrated]').waitFor();
    const html = page.locator('html');
    const button = page.getByRole('button');
    const status = page.getByRole('status');
    await expect(button).toHaveAccessibleName('Colour scheme: light');
    await expect(status).toHaveText('');
    await button.click();
    await expect(html).toHaveClass('dark');
    await expect(button).toHaveAccessibleName('Colour scheme: dark');
    await expect(status).toHaveText('Colour scheme: dark');
    await button.click();
    await expect(html).toHaveClass('light');
    await expect(status).toHaveText('Colour scheme: light');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("a translated edition's labels name the button and are announced", async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'light', undefined, '?default=system&labels=fr');
    await page.locator('body[data-hydrated]').waitFor();
    const button = page.getByRole('button');
    await expect(button).toHaveAccessibleName('Thème : automatique, selon le système');
    await button.click();
    await expect(button).toHaveAccessibleName('Thème : clair');
    await expect(page.getByRole('status')).toHaveText('Thème : clair');
    await button.click();
    await expect(button).toHaveAccessibleName('Thème : sombre');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  for (const defaultScheme of ['light', 'dark'] as const) {
    test(`with a ${defaultScheme} default, Auto is not offered: the toggle stays two-way`, async ({ browser }) => {
      // Auto is stored as no value, so the next page would open in the
      // default, not follow the OS. The OS is set against the default, so a
      // step to Auto would show.
      const other = defaultScheme === 'light' ? 'dark' : 'light';
      const { ctx, page, errors } = await open(browser, other, undefined, `?default=${defaultScheme}`);
      await page.locator('body[data-hydrated]').waitFor();
      const html = page.locator('html');
      const button = page.getByRole('button');
      await expect(button.locator('.quantecon-color-scheme__state')).toHaveCount(2);
      await expect(button).toHaveAccessibleName(`Colour scheme: ${defaultScheme}`);
      for (const next of [other, defaultScheme, other]) {
        await button.click();
        await expect(html).toHaveClass(next);
        await expect(html).toHaveAttribute('data-color-scheme', next);
        await expect(button).toHaveAccessibleName(`Colour scheme: ${next}`);
        expect(await stored(page)).toEqual({ 'myst:theme': next });
      }
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
});
