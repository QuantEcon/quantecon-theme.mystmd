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
    expect(await page.evaluate(() => localStorage.getItem('myst:theme'))).toBe('light');
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test.describe('masthead search', () => {
  /** A computed style of the first match. */
  const css = (page: Page, selector: string, prop: string) =>
    page.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
  /** A theme token's computed value, as a colour the browser reports. */
  const token = (page: Page, name: string) =>
    page.evaluate((n) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${n})`;
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, name);
  const trigger = '.qb-masthead__search .myst-search-bar';

  test('a field with a / hint on a wide screen, and / opens the dialog', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    const field = page.locator(trigger);
    // As chapter.html draws `.masthead__search`: 34px high, at least 180px
    // wide, the word "Search" and a `/` key.
    await expect(field).toBeVisible();
    await expect(field.locator('.myst-search-bar__label')).toHaveText('Search');
    await expect(field.locator('.myst-search-bar__key')).toHaveText('/');
    await expect(field.locator('.myst-search-bar__key')).toBeVisible();
    const box = (await field.boundingBox())!;
    expect(box.height).toBe(34);
    expect(box.width).toBeGreaterThanOrEqual(180);
    expect(await css(page, trigger, 'font-size')).toBe('13px');
    // The label and the key in `muted`: `faint` is under AA for text.
    expect(await css(page, `${trigger} .myst-search-bar__label`, 'color')).toBe(await token(page, '--qb-muted'));
    expect(await css(page, `${trigger} .myst-search-bar__key`, 'color')).toBe(await token(page, '--qb-muted'));
    await expect(field).toHaveAttribute('aria-label', 'Search');
    await expect(field).toHaveAttribute('aria-keyshortcuts', '/');

    // `/` opens the dialog once the page has hydrated, with the input focused
    // and empty: the key does not type itself into it.
    const dialog = page.locator('.myst-search-dialog');
    const input = dialog.locator('.myst-search-input');
    await expect(async () => {
      await page.locator('body').press('/');
      await expect(dialog).toBeVisible({ timeout: 500 });
    }).toPass();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');
    // In the dialog's input, `/` is text.
    await input.press('/');
    await expect(input).toHaveValue('/');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // The field opens it too, and Ctrl/⌘ K still does.
    await field.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    expect(errors).toEqual([]);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`the label passes WCAG AA at rest and hovered (${scheme})`, async ({ browser }) => {
      const ctx = await browser.newContext();
      await ctx.addInitScript((s) => localStorage.setItem('myst:theme', s), scheme);
      const page = await ctx.newPage();
      await page.goto('/ch-one/');
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
      /** The label's contrast on the field's ground, as WCAG computes it. */
      const ratio = () =>
        page.locator(trigger).evaluate((field) => {
          const label = field.querySelector('.myst-search-bar__label')!;
          const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
          const lum = (c: string) => {
            const [r, g, b] = rgb(c).map((v) => {
              const s = v / 255;
              return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const [hi, lo] = [lum(getComputedStyle(label).color), lum(getComputedStyle(field).backgroundColor)].sort(
            (x, y) => y - x,
          );
          return (hi + 0.05) / (lo + 0.05);
        });
      expect(await ratio()).toBeGreaterThanOrEqual(4.5);
      const rest = await css(page, trigger, 'background-color');
      await page.locator(trigger).hover();
      // Hovered, the ground darkens to `paper-3` and the label to `ink-soft`.
      await expect.poll(() => css(page, trigger, 'background-color')).not.toBe(rest);
      expect(await css(page, trigger, 'background-color')).toBe(await token(page, '--qb-paper-3'));
      expect(await css(page, `${trigger} .myst-search-bar__label`, 'color')).toBe(await token(page, '--qb-ink-soft'));
      expect(await ratio()).toBeGreaterThanOrEqual(4.5);
      await ctx.close();
    });
  }

  test('/ in a text field types, and does not open the dialog', async ({ page }) => {
    await page.goto('/ch-one/');
    const dialog = page.locator('.myst-search-dialog');
    // Wait for hydration: the field opens the dialog once it has.
    await expect(async () => {
      await page.locator(trigger).click();
      await expect(dialog).toBeVisible({ timeout: 500 });
    }).toPass();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.evaluate(() => {
      const input = document.createElement('input');
      input.id = 'probe';
      document.body.prepend(input);
    });
    await page.locator('#probe').press('/');
    await expect(page.locator('#probe')).toHaveValue('/');
    await expect(dialog).toBeHidden();
  });

  test('below 980px the field falls back to the masthead icon', async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 900, height: 900 });
    await page.goto('/ch-one/');
    const icon = page.locator(trigger);
    await expect(icon).toBeVisible();
    await expect(icon.locator('.myst-search-bar__label')).toBeHidden();
    await expect(icon.locator('.myst-search-bar__key')).toBeHidden();
    const box = (await icon.boundingBox())!;
    expect(box.width).toBe(34);
    expect(box.height).toBe(34);
    // The same size and ground as the theme toggle beside it.
    expect(await css(page, trigger, 'background-color')).toBe(
      await css(page, '.qb-masthead .qb-icon', 'background-color'),
    );
    const dialog = page.locator('.myst-search-dialog');
    await expect(async () => {
      await icon.click();
      await expect(dialog).toBeVisible({ timeout: 500 });
    }).toPass();
    await page.keyboard.press('Escape');
    // And on a phone.
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(icon).toBeVisible();
    expect((await icon.boundingBox())!.width).toBe(34);
    expect(errors).toEqual([]);
  });
});
