import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * The printed book: a card under the cover's buttons, from the fixture's
 * `print_edition` part (tests/fixture/myst.yml.in), as Economic Networks
 * will have it (QuantEcon/book-networks.myst#23). Its label is the theme's,
 * "The printed book", since the fixture sets no `print_edition_label`; the
 * option, and a book with no part, are covered by the unit tests
 * (tests/unit/print-edition.test.mjs).
 */

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/**
 * Resolves once the page has hydrated and React has reported any hydration
 * error, so that `watchErrors` has seen it. React Router's
 * `<ScrollRestoration>` sets `history.scrollRestoration` in an effect, and
 * React 19 runs effects only after it reports hydration errors.
 */
async function hydrated(page: Page) {
  await page.waitForFunction(() => history.scrollRestoration === 'manual');
}

/** A computed style of an element. */
const style = (l: Locator, prop: string) => l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

/** A theme token's computed value, as a colour the browser reports. */
function token(page: Page, name: string) {
  return page.evaluate((n) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${n})`;
    document.body.appendChild(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);
}

/** WCAG contrast between two `rgb(…)` colours. */
function contrast(a: string, b: string) {
  const lum = (c: string) => {
    const [r, g, bl] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
      const s = Number(v) / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The card, a region named by its label. */
const card = (page: Page) => page.getByRole('region', { name: 'The printed book', exact: true });

/** The fixture's buy links, in order: the list at the part's end. */
const BUY = [
  { name: 'Buy from the publisher', url: 'https://example.org/buy/publisher' },
  { name: 'Buy from a bookshop', url: 'https://example.org/buy/bookshop' },
];

/** A buy button by its accessible name: it opens a new tab, and says so. */
const buy = (scope: Locator, name: string) =>
  scope.getByRole('link', { name: `${name} (opens in a new tab)`, exact: true });

test.describe('the printed book', () => {
  test('on the cover, under the buttons: the label, the prose as written, and the buy buttons', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await hydrated(page);
    const region = card(page);
    await expect(region).toBeVisible();

    // Directly under the cover's buttons, in their column, and above the
    // strip of facts and the About text.
    await expect(page.locator('.qb-hero__meta .qb-print')).toHaveCount(1);
    const actions = (await page.locator('.qb-hero__actions').boundingBox())!;
    const box = (await region.boundingBox())!;
    expect(box.y).toBeGreaterThan(actions.y + actions.height);
    expect(Math.abs(box.x - actions.x)).toBeLessThan(1);
    expect(box.y + box.height).toBeLessThan((await page.locator('.qb-metastrip').boundingBox())!.y);

    // With the card, the strip of facts drops its "Print edition" cell, the
    // project's `doi` (Matt, 2026-12-17: "Hide it with the card"); the DOI
    // stays in the citation meta. Without the part the cell stays: the unit
    // test of showsPrintEditionCell.
    const strip = page.locator('.qb-metastrip');
    await expect(strip.locator('dt')).not.toHaveCount(0);
    await expect(strip.locator('dt', { hasText: 'Print edition' })).toHaveCount(0);
    await expect(strip).not.toContainText('10.0000/fixture');
    await expect(page.locator('meta[name="citation_doi"]')).toHaveAttribute('content', '10.0000/fixture');

    // The raised paper, a rule-coloured hairline, a 10px radius.
    expect(await style(region, 'background-color')).toBe(await token(page, '--qb-paper-2'));
    expect(await style(region, 'border-top-color')).toBe(await token(page, '--qb-rule'));
    expect(await style(region, 'border-top-width')).toBe('1px');
    expect(await style(region, 'border-top-left-radius')).toBe('10px');

    // The label is the card's heading, in the eyebrow's muted mono capitals.
    const label = region.getByRole('heading', { name: 'The printed book', exact: true });
    await expect(label).toBeVisible();
    expect(await style(label, 'font-family')).toMatch(/IBM Plex Mono/);
    expect(await style(label, 'text-transform')).toBe('uppercase');
    expect(await style(label, 'color')).toBe(await token(page, '--qb-muted'));

    // The prose as written: the publisher and year in bold, then the series
    // and the DOI, linked.
    await expect(region.locator('strong')).toHaveText('Example University Press, 2024');
    await expect(region).toContainText('Examples in Theory and Practice ·');
    const doi = region.getByRole('link', { name: 'doi:10.0000/fixture' });
    await expect(doi).toHaveAttribute('href', 'https://example.org/doi/10.0000/fixture');
    expect(await style(doi, 'color')).toBe(await token(page, '--qb-link'));

    // The list at the end is the buttons, still a list: the first filled in
    // ink, the second outlined, each leaving the book in a new tab with the
    // cover buttons' hit area.
    await expect(region.getByRole('list').getByRole('listitem')).toHaveCount(2);
    await expect(region.locator('ul:not(.qb-print__buy)')).toHaveCount(0);
    const read = (await page.locator('.qb-hero__actions').getByRole('link', { name: 'Read online' }).boundingBox())!;
    const [ink, paper, rule] = await Promise.all(['--qb-ink', '--qb-paper', '--qb-rule'].map((t) => token(page, t)));
    for (const [i, b] of BUY.entries()) {
      const link = buy(region, b.name);
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', b.url);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/);
      await expect(link).toHaveClass(/\bqb-btn\b/);
      // "(opens in a new tab)" is hidden text; the arrow out of a box is decoration.
      expect((await link.locator('.sr-only').boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);
      await expect(link.locator('svg[aria-hidden="true"]')).toHaveCount(1);
      expect((await link.boundingBox())!.height).toBeCloseTo(read.height, 0);
      if (i === 0) {
        expect(await style(link, 'background-color'), b.name).toBe(ink);
        expect(await style(link, 'color'), b.name).toBe(paper);
      } else {
        expect(await style(link, 'background-color'), b.name).toBe(paper);
        expect(await style(link, 'color'), b.name).toBe(ink);
        expect(await style(link, 'border-top-color'), b.name).toBe(rule);
      }
    }
    // On one line at this width, in order.
    const [first, second] = await Promise.all(BUY.map(async (b) => (await buy(region, b.name).boundingBox())!));
    expect(first.y).toBe(second.y);
    expect(first.x).toBeLessThan(second.x);

    // The keyboard reaches the DOI and the buttons after the cover's own
    // buttons, each with the focus ring. The row's last control may be a
    // link (Source) or a menu's button (Code ▾), whose closed panel's links
    // are hidden: start from the last one a reader can reach.
    await page.locator('.qb-hero__actions').locator('a:visible, button:visible').last().focus();
    for (const link of [doi, ...BUY.map((b) => buy(region, b.name))]) {
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      expect(await style(link, 'outline-style')).toBe('solid');
    }
    expect(errors).toEqual([]);
  });

  test('only on the cover', async ({ page }) => {
    for (const path of ['/contents/', '/preface/', '/ch-one/']) {
      await page.goto(path);
      await expect(page.locator('.qb-print'), path).toHaveCount(0);
      await expect(page.locator(`a[href="${BUY[0].url}"]`), path).toHaveCount(0);
    }
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`in ${scheme} the card takes the scheme's tokens, and its text passes WCAG AA`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: 1360, height: 900 } });
      await context.addInitScript((s) => localStorage.setItem('myst:theme', s), scheme);
      const page = await context.newPage();
      await page.goto('/');
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
      const region = card(page);
      const ground = await style(region, 'background-color');
      expect(ground).toBe(await token(page, '--qb-paper-2'));
      // The design's light raised paper, #f3efe6, is the light scheme's only.
      expect(ground === 'rgb(243, 239, 230)').toBe(scheme === 'light');
      const filled = buy(region, BUY[0].name);
      const outlined = buy(region, BUY[1].name);
      expect(await style(filled, 'background-color')).toBe(await token(page, '--qb-ink'));
      expect(await style(filled, 'color')).toBe(await token(page, '--qb-paper'));
      expect(await style(outlined, 'background-color')).toBe(await token(page, '--qb-paper'));
      // Text on its ground: the label, the prose, the DOI and both buttons.
      const pairs: [string, Locator, string][] = [
        ['label', region.getByRole('heading'), ground],
        ['series line', region.locator('.qb-print__text p').nth(1), ground],
        ['DOI', region.getByRole('link', { name: 'doi:10.0000/fixture' }), ground],
        ['filled button', filled, await style(filled, 'background-color')],
        ['outlined button', outlined, await style(outlined, 'background-color')],
      ];
      for (const [what, l, bg] of pairs) {
        expect(contrast(await style(l, 'color'), bg), what).toBeGreaterThanOrEqual(4.5);
      }
      await context.close();
    });
  }

  for (const width of [390, 320]) {
    test(`at ${width}px the buttons wrap inside the card, and the page does not scroll sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await hydrated(page);
      const region = card(page);
      await expect(region).toBeVisible();
      // Still under the cover's buttons.
      const actions = (await page.locator('.qb-hero__actions').boundingBox())!;
      const box = (await region.boundingBox())!;
      expect(box.y).toBeGreaterThan(actions.y + actions.height);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      // The second button on a line of its own, each inside the card.
      const [first, second] = await Promise.all(BUY.map(async (b) => (await buy(region, b.name).boundingBox())!));
      expect(second.y).toBeGreaterThan(first.y + first.height - 1);
      for (const b of [first, second]) {
        expect(b.x).toBeGreaterThanOrEqual(box.x);
        expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }

  test('in a right-to-left edition the buttons mirror and keep their order', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    // As `htmlDir` sets it for an RTL edition (app/root.tsx).
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    const region = card(page);
    const [first, second] = await Promise.all(BUY.map(async (b) => (await buy(region, b.name).boundingBox())!));
    // Read from the right: the filled button first.
    expect(first.x).toBeGreaterThan(second.x);
    // The label's words start at the card's right, inside its padding.
    const words = await region.getByRole('heading').evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      return { left: r.left, right: r.right };
    });
    const box = (await region.boundingBox())!;
    expect(box.x + box.width - words.right).toBeLessThan(30);
    expect(words.left - box.x).toBeGreaterThan(box.width / 2);
  });
});
