import { test, expect, type Locator, type Page } from '@playwright/test';
import { BASE_PATH, BASE_SITE, PAGES } from './sites';

/**
 * "Report an error", with the `report_error_url` option the fixture sets
 * (tests/fixture/myst.yml.in), a GitHub issue form's address as Economic
 * Networks has it: at the end of every chapter, before previous / next, and
 * of the contents page, a quiet box, "Spotted an error on this page? Report
 * it"; on the cover, one line under the About text, "Spotted an error? Report
 * it". The link fills the form's `page` with the page's public URL (the
 * fixture's `site_url` origin, the base URL and the page's path) and its
 * title with the page's title (the book's on the cover), each encoded, and
 * opens it in a new tab.
 *
 * That a site without the option shows no link is the URL builder's unit test
 * (tests/unit/report-error.test.mjs): a second fixture config would need
 * another server.
 */

/** The fixture's form, before its query. */
const FORM = 'https://github.com/example/fixture-book/issues/new';
/** The link the fixture's template gives for a page's public URL and title, as written out. */
const ON_CH_ONE = `${FORM}?template=erratum.yml&page=https%3A%2F%2Fexample.org%2Fch-one%2F&title=Error:%20Operators`;
const ON_COVER = `${FORM}?template=erratum.yml&page=https%3A%2F%2Fexample.org%2F&title=Error:%20A%20Fixture%20Book%3A%20Theory%20and%20Practice`;

/** The "Report it" link in a part of the page, by its accessible name. */
const reportIn = (scope: Locator | Page) =>
  scope.getByRole('link', { name: 'Report it (opens in a new tab)', exact: true });

/** The form's address and its query, as the form reads them. */
function asForm(href: string): Record<string, string> {
  const url = new URL(href);
  return { form: `${url.origin}${url.pathname}`, hash: url.hash, ...Object.fromEntries(url.searchParams) };
}

/** Fails the test on any uncaught error, including React hydration errors. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/** Resolves once the page has hydrated (`<ScrollRestoration>`'s effect has run). */
async function hydrated(page: Page) {
  await page.waitForFunction(() => history.scrollRestoration === 'manual');
}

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

/** A computed style of an element. */
const style = (l: Locator, prop: string) => l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

/** The chapter's box: the article's own child, not something in its text. */
const boxOf = (page: Page) => page.locator('.qb-article > .qb-report');

test.describe('report an error', () => {
  test('a chapter: the box ends the chapter, before previous / next, and links the form for the page', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await hydrated(page);
    const box = boxOf(page);
    await expect(box).toHaveCount(1);
    await expect(box).toBeVisible();
    await expect(box.locator('.qb-report__line')).toContainText('Spotted an error on this page? Report it');
    await expect(box.locator('.qb-report__note')).toHaveText('Opens a form with this page already filled in.');

    // The page's public URL and title, encoded into the template.
    const link = reportIn(box);
    await expect(link).toHaveAttribute('href', ON_CH_ONE);
    expect(asForm(ON_CH_ONE)).toEqual({
      form: FORM,
      hash: '',
      template: 'erratum.yml',
      page: 'https://example.org/ch-one/',
      title: 'Error: Operators',
    });
    // It leaves the book: a new tab, and its name says so in hidden text.
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/);
    expect((await link.locator('.sr-only').boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);

    // After the text and the notes, directly before previous / next.
    expect(await box.evaluate((el) => el.nextElementSibling?.matches('nav.qb-chap-nav'))).toBe(true);
    const [boxBox, navBox, textBox] = await Promise.all(
      [box, page.locator('.qb-chap-nav'), page.locator('.qb-article > p').last()].map(async (l) => (await l.boundingBox())!),
    );
    expect(boxBox.y).toBeGreaterThan(textBox.y + textBox.height);
    expect(navBox.y).toBeGreaterThan(boxBox.y + boxBox.height);
    // In the text column.
    expect(boxBox.x).toBeCloseTo(textBox.x, 0);
    expect(boxBox.width).toBeCloseTo(textBox.width, 0);

    // The raised ground, a hairline and a 9px radius, from the tokens.
    expect(await style(box, 'background-color')).toBe(await token(page, '--qb-paper-2'));
    expect(await style(box, 'border-top-width')).toBe('1px');
    expect(await style(box, 'border-top-color')).toBe(await token(page, '--qb-rule'));
    expect(await style(box, 'border-top-left-radius')).toBe('9px');
    // A flag, hidden from assistive technology, before the words.
    const icon = box.locator('svg.qb-report__icon');
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect((await icon.boundingBox())!.x).toBeLessThan((await box.locator('.qb-report__line').boundingBox())!.x);
    // The note smaller and muted; the link in the link colour.
    const note = box.locator('.qb-report__note');
    expect(parseFloat(await style(note, 'font-size'))).toBeLessThan(
      parseFloat(await style(box.locator('.qb-report__line'), 'font-size')),
    );
    expect(await style(note, 'color')).toBe(await token(page, '--qb-muted'));
    expect(await style(link, 'color')).toBe(await token(page, '--qb-link'));

    // A pointer target of 24px or more (WCAG 2.5.8), and the keyboard
    // reaches it just before previous / next, with the focus ring.
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    await page.locator('.qb-chap-nav__prev').focus();
    await page.keyboard.press('Shift+Tab');
    await expect(link).toBeFocused();
    expect(await style(link, 'outline-style')).toBe('solid');
    expect(errors).toEqual([]);
  });

  test('the server writes the whole link when the site sets site_url: no script needed', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/ch-one/');
    await expect(reportIn(boxOf(page))).toHaveAttribute('href', ON_CH_ONE);
    await page.goto('/');
    await expect(reportIn(page.locator('.qb-about'))).toHaveAttribute('href', ON_COVER);
    await ctx.close();
  });

  test("the cover: one line under the About text, with the cover's URL and the book's title", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await hydrated(page);
    const about = page.locator('.qb-about');
    const line = about.locator('.qb-report-line');
    await expect(line).toHaveCount(1);
    await expect(line).toContainText('Spotted an error? Report it');
    const link = reportIn(line);
    await expect(link).toHaveAttribute('href', ON_COVER);
    expect(asForm(ON_COVER).page).toBe('https://example.org/');
    expect(asForm(ON_COVER).title).toBe('Error: A Fixture Book: Theory and Practice');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/);
    // Under the About text, quiet: muted, smaller than the text, no box.
    const text = (await about.locator('.qb-article > p').last().boundingBox())!;
    expect((await line.boundingBox())!.y).toBeGreaterThanOrEqual(text.y + text.height);
    expect(await style(line, 'color')).toBe(await token(page, '--qb-muted'));
    expect(parseFloat(await style(line, 'font-size'))).toBeLessThan(
      parseFloat(await style(about.locator('.qb-article > p').last(), 'font-size')),
    );
    await expect(page.locator('.qb-report')).toHaveCount(0);
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    expect(errors).toEqual([]);
  });

  test('the contents page ends with the box, after the list', async ({ page }) => {
    await page.goto('/contents/');
    await hydrated(page);
    const box = page.locator('main > .qb-report');
    await expect(box).toHaveCount(1);
    // Directly under the list's box, whose padding keeps it clear of the
    // last chapter's line.
    const [toc, last, b] = await Promise.all(
      [page.locator('.qb-toc'), page.locator('.qb-toc__item').last(), box].map(async (l) => (await l.boundingBox())!),
    );
    expect(b.y).toBeGreaterThanOrEqual(toc.y + toc.height);
    expect(b.y).toBeGreaterThan(last.y + last.height + 24);
    const href = (await reportIn(box).getAttribute('href'))!;
    expect(asForm(href)).toMatchObject({ form: FORM, page: 'https://example.org/contents/', title: 'Error: Contents' });
  });

  test('every page has one Report it link, for itself', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      await hydrated(page);
      const link = reportIn(page.locator('main'));
      await expect(link, path).toHaveCount(1);
      expect(asForm((await link.getAttribute('href'))!).page, path).toBe(`https://example.org${path}`);
    }
  });

  test('in dark mode the box takes the dark tokens, and the page hydrates cleanly', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    await ctx.addInitScript(() => localStorage.setItem('myst:theme', 'dark'));
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await hydrated(page);
    const box = boxOf(page);
    expect(await style(box, 'background-color')).toBe(await token(page, '--qb-paper-2'));
    expect(await style(box, 'border-top-color')).toBe(await token(page, '--qb-rule'));
    expect(await style(box.locator('.qb-report__note'), 'color')).toBe(await token(page, '--qb-muted'));
    expect(await style(reportIn(box), 'color')).toBe(await token(page, '--qb-link'));
    // The ground is the dark one, not the light page's.
    expect(await style(box, 'background-color')).not.toBe('rgb(243, 239, 230)');
    await page.goto('/');
    await expect(reportIn(page.locator('.qb-about'))).toHaveCSS('color', await token(page, '--qb-link'));
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('on a phone the box fits the column, before previous / next, and nothing scrolls sideways', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await hydrated(page);
    const box = boxOf(page);
    await expect(box).toBeVisible();
    const [b, nav] = await Promise.all([box, page.locator('.qb-chap-nav')].map(async (l) => (await l.boundingBox())!));
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(390);
    expect(nav.y).toBeGreaterThan(b.y + b.height);
    // The note wraps inside the box.
    const note = (await box.locator('.qb-report__note').boundingBox())!;
    expect(note.x + note.width).toBeLessThanOrEqual(b.x + b.width);
    expect((await reportIn(box).boundingBox())!.height).toBeGreaterThanOrEqual(24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.goto('/');
    await expect(reportIn(page.locator('.qb-about'))).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('in a right-to-left edition the box mirrors: the flag at the right', async ({ page }) => {
    await page.goto('/ch-one/');
    await hydrated(page);
    // As `htmlDir` sets it for an RTL edition (app/root.tsx).
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    const box = boxOf(page);
    const icon = (await box.locator('svg.qb-report__icon').boundingBox())!;
    const line = (await box.locator('.qb-report__line').boundingBox())!;
    expect(icon.x).toBeGreaterThan(line.x + line.width - 1);
  });

  test('under a base URL the page URL carries it', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`${BASE_SITE}${BASE_PATH}/ch-one/`);
    await hydrated(page);
    const chapter = asForm((await reportIn(boxOf(page)).getAttribute('href'))!);
    expect(chapter).toMatchObject({ form: FORM, page: `https://example.org${BASE_PATH}/ch-one/`, title: 'Error: Operators' });
    await page.goto(`${BASE_SITE}${BASE_PATH}/`);
    await hydrated(page);
    const cover = asForm((await reportIn(page.locator('.qb-about')).getAttribute('href'))!);
    expect(cover.page).toBe(`https://example.org${BASE_PATH}/`);
    expect(errors).toEqual([]);
  });
});
