import { test, expect, type Page } from '@playwright/test';

/** Fails the test on any uncaught error, including React hydration errors (#418/#423). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

test.describe('cover', () => {
  test('title, authors, actions and citation meta', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await expect(page.locator('.qb-hero h1')).toContainText('A Fixture Book');
    await expect(page.locator('.qb-hero__vol')).toHaveText('Theory and Practice');
    await expect(page.locator('.qb-hero__author')).toContainText('Example University');
    await expect(page.getByRole('link', { name: 'Read online' })).toHaveAttribute('href', /\/contents\/?$/);
    await expect(page.getByRole('link', { name: 'Source' })).toBeVisible();
    // No PDF in the fixture's downloads: no button.
    await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(0);
    await expect(page.locator('meta[name="citation_title"]')).toHaveAttribute('content', /A Fixture Book/);
    await expect(page.locator('meta[name="citation_doi"]')).toHaveAttribute('content', '10.0000/fixture');
    expect(errors).toEqual([]);
  });

  test('cover art: the project thumbnail on the drawn book', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    const art = page.locator('.qb-bookcover__art img');
    await expect(art).toHaveCount(1);
    // Loaded, not a broken image: the URL is used as mystmd gives it.
    await expect.poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

test.describe('head links', () => {
  // The shared Document emits the icon and the consumer's stylesheet under the
  // base URL. A route's `links()` cannot see the base, so an icon declared
  // there sat beside the Document's on every page and 404ed on a book served
  // under a sub-path (#235).
  test('one icon and one consumer stylesheet, and both load', async ({ page }) => {
    for (const path of ['/', '/contents/', '/ch-one/']) {
      await page.goto(path);
      const icon = page.locator('head link[rel~="icon"]');
      await expect(icon, `${path}: exactly one icon link`).toHaveCount(1);
      await expect(icon).toHaveAttribute('href', '/favicon.ico');
      const css = page.locator('head link[rel="stylesheet"][href$="/myst-theme.css"]');
      await expect(css, `${path}: exactly one consumer stylesheet`).toHaveCount(1);
      for (const link of [icon, css]) {
        const url = await link.evaluate((el: HTMLLinkElement) => el.href);
        expect((await page.request.get(url)).status(), url).toBe(200);
      }
    }
  });
});

test.describe('contents', () => {
  test('front matter in roman numerals, parts, glosses, and not itself', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/contents/');
    const items = page.locator('.qb-toc__item');
    await expect(items).toHaveCount(4);
    await expect(items.nth(0)).toContainText('i');
    await expect(items.nth(0)).toContainText('Preface');
    await expect(page.locator('.qb-toc__part-label')).toContainText(['Front Matter', 'Foundations', 'Applications']);
    await expect(page.locator('.qb-toc__desc')).toHaveText('Metric spaces and contractions.');
    await expect(page.locator('.qb-toc')).not.toContainText('Contents');
    expect(errors).toEqual([]);
  });
});

test.describe('chapter', () => {
  test('opener, breadcrumb and its menus', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await expect(page.locator('.qb-chapter-head h1')).toContainText('Operators');
    await expect(page.locator('.qb-chapter-head .qb-eyebrow')).toHaveText('Part I · Foundations');
    await expect(page.locator('.qb-lede')).toHaveText('Metric spaces and contractions.');
    const chap = page.locator('.qb-crumb--chap .qb-crumb__btn');
    await expect(chap).toContainText('Operators');
    await page.locator('.qb-crumb--part .qb-crumb__btn').click();
    const partMenu = page.locator('#qb-crumb-part');
    await expect(partMenu).toBeVisible();
    await expect(partMenu).toContainText('Applications');
    await page.keyboard.press('Escape');
    await expect(partMenu).toBeHidden();
    await page.locator('.qb-crumb--sec .qb-crumb__btn').click();
    await expect(page.locator('#qb-crumb-sec')).toContainText('Lists');
    expect(errors).toEqual([]);
  });

  test('theorem environments take the numbering template', async ({ page }) => {
    await page.goto('/ch-one/');
    const theorem = page.locator('.qb-env[data-kind="theorem"]');
    await expect(theorem.locator('.qb-env__tag')).toContainText('Theorem');
    await expect(theorem.locator('.qb-env__name')).toContainText('Banach');
    // `numbering: {proof:property: {template: 'Fact %s'}}` heads it "Fact".
    await expect(page.locator('.qb-env[data-kind="property"] .qb-env__tag')).toContainText('Fact');
    await expect(page.locator('.qb-env[data-kind="proof"] .qb-env__tag')).toContainText('Proof');
  });

  test('code cards name the language and copy', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/ch-two/');
    const cards = page.locator('.qb-codecard');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0).locator('.qb-codecard__lang')).toHaveText('Python');
    await expect(cards.nth(1).locator('.qb-codecard__lang')).toHaveText('Julia');
    await expect(cards.nth(0).locator('.hljs-keyword').first()).toHaveText('def');
    await cards.nth(0).locator('.qb-codecard__copy').click();
    await expect(cards.nth(0).locator('.qb-codecard__copy')).toHaveText('copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('return 2 * x');
  });

  test('drawer, and previous / next', async ({ page }) => {
    await page.goto('/ch-one/');
    const drawer = page.locator('#qb-drawer');
    await expect(drawer).not.toHaveAttribute('data-open', '');
    // Closed, the drawer is off-canvas and out of the tab order.
    await expect(drawer).toHaveAttribute('inert', '');
    await page.locator('.qb-burger').click();
    await expect(drawer).not.toHaveAttribute('inert', '');
    await expect(drawer).toHaveAttribute('data-open', '');
    await expect(drawer.locator('[aria-current="page"]')).toContainText('Operators');
    await page.keyboard.press('Escape');
    await expect(drawer).not.toHaveAttribute('data-open', '');
    await expect(page.locator('.qb-chap-nav__prev')).toContainText('Preface');
    await expect(page.locator('.qb-chap-nav__next')).toContainText('Computation');
  });
});

test.describe('notebook', () => {
  test('a chapter with stored outputs renders them, and a figure embeds one', async ({ page }) => {
    const errors = watchErrors(page);
    // A page with outputs once failed to render at all (no execution scope).
    const response = await page.goto('/notebook/');
    expect(response?.status()).toBe(200);
    await expect(page.locator('.qb-chapter-head h1')).toContainText('Simulation');
    await expect(page.locator('[data-name="outputs-container"]').first()).toContainText('mean 0.5');
    const plot = page.locator('[data-name="outputs-container"] img').first();
    await expect(plot).toBeVisible();
    await expect(page.locator('figure#fig-sim img')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('colour scheme', () => {
  test('light by default, even when the OS prefers dark', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    await page.goto('/ch-one/');
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await ctx.close();
  });

  test("the reader's choice wins, and hydrates cleanly", async ({ browser }) => {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => localStorage.setItem('myst:theme', 'dark'));
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await page.getByRole('button', { name: 'Toggle dark mode' }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'light');
    // The choice under upstream's key, and nothing else.
    expect(await storage(page)).toEqual({ 'myst:theme': 'light' });
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("a myst:theme stored by upstream's toggle is the reader's choice, and wins over the default", async ({
    browser,
  }) => {
    // As a reader of a lecture site on the same origin, whose theme runs
    // upstream's code, left it (#373). The OS agrees with the book's default,
    // so only the stored choice can make the page dark.
    const ctx = await browser.newContext({ colorScheme: 'light' });
    await ctx.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('myst:theme', 'dark');
      }
    });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'dark');
    // A new choice with the toggle replaces it, and the next page keeps it.
    await page.getByRole('button', { name: 'Toggle dark mode' }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(await storage(page)).toEqual({ 'myst:theme': 'light' });
    await page.goto('/ch-two/');
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('with the inline loader not run, the page takes its scheme when it hydrates', async ({ browser }) => {
    // As where a content security policy refuses inline scripts: the loader's
    // element is there, but it does nothing, so the page arrives with no
    // scheme on <html>, and Document puts it there.
    const ctx = await browser.newContext({ colorScheme: 'light' });
    await ctx.addInitScript(() => localStorage.setItem('myst:theme', 'dark'));
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    let disabled = 0;
    await page.route('**/ch-one/', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        '<script>(function(){var d=document.documentElement',
        () => {
          disabled++;
          return '<script>if(0)(function(){var d=document.documentElement';
        },
      );
      await route.fulfill({ response, body });
    });
    await page.goto('/ch-one/');
    expect(disabled).toBe(1);
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'dark');
    await page.getByRole('button', { name: 'Toggle dark mode' }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('a myst:theme that is not light or dark is no choice: the default applies', async ({ browser }) => {
    // Auto is stored as no value, so not even `auto` counts.
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    await ctx.addInitScript(() => localStorage.setItem('myst:theme', 'auto'));
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'light');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  for (const [name, setup, scheme] of [
    ['no choice', () => {}, 'light'],
    ['a choice of dark', () => localStorage.setItem('myst:theme', 'dark'), 'dark'],
    [
      'storage blocked',
      () =>
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('storage is blocked', 'SecurityError');
          },
        }),
      'light',
    ],
  ] as const) {
    test(`no flash: the scheme is on <html> before first paint, and stays (${name})`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: 'dark' });
      await ctx.addInitScript(setup);
      // Every change to <html>'s class, with when it happened.
      await ctx.addInitScript(() => {
        const log: { t: number; cls: string }[] = [];
        (window as any).__schemeLog = log;
        new MutationObserver((records) => {
          for (const r of records) {
            if (r.target === document.documentElement) {
              log.push({ t: performance.now(), cls: document.documentElement.className });
            }
          }
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
      });
      const page = await ctx.newPage();
      const errors = watchErrors(page);
      await page.goto('/ch-one/', { waitUntil: 'networkidle' });
      const { log, paint } = await page.evaluate(() => ({
        log: (window as any).__schemeLog as { t: number; cls: string }[],
        paint: performance.getEntriesByType('paint').find((e) => e.name === 'first-paint')?.startTime,
      }));
      // Set by the loader before the first paint, and never changed after:
      // hydration agrees with it.
      expect(log.map((e) => e.cls)).toEqual([scheme]);
      expect(paint).toBeDefined();
      expect(log[0].t).toBeLessThan(paint!);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
});

/** Everything in storage: the reader's choice under `myst:theme`, and nothing else. */
function storage(page: Page) {
  return page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
}
