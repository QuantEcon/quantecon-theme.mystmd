import { test, expect, type Page, type Locator } from '@playwright/test';

/**
 * House defaults for QuantEcon's books: centred figure and table captions,
 * as in the books' PDFs, and an epigraph style after LaTeX's package.
 * The fixture's preface opens with a plain epigraph, which takes the rule by
 * default, and ends with a captioned code block; its second chapter opens
 * with an epigraph that opts out of the rule (`no-rule`), then a captioned
 * figure and table. Its first chapter ends with a numbered sub-subsection,
 * the level the books' PDFs set bold and upright.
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

/** A computed style of the first match, or of its pseudo-element. */
function css(loc: Locator, prop: string, pseudo?: string) {
  return loc
    .first()
    .evaluate((el, [p, ps]) => getComputedStyle(el, ps || null).getPropertyValue(p), [prop, pseudo ?? ''] as const);
}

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

test.describe('house style', () => {
  test('figure and table captions are centred, by kind', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-two/');
    await hydrated(page);
    const figure = page.locator('.qb-article figure#fig-cover > figcaption');
    const table = page.locator('.qb-article figure#tbl-double > figcaption');
    await expect(figure).toContainText('cover art');
    await expect(table).toContainText('Doubling a number');
    expect(await css(figure, 'text-align')).toBe('center');
    expect(await css(table, 'text-align')).toBe('center');
    // By kind: an epigraph's attribution is not a caption to centre, and
    // nor is a code block's.
    expect(await css(page.locator('.qb-article figure.epigraph > figcaption'), 'text-align')).toBe('end');
    await page.goto('/preface/');
    await hydrated(page);
    const code = page.locator('.qb-article figure.fig-code#code-double > figcaption');
    await expect(code).toContainText('Doubling a number, in Python.');
    expect(await css(code, 'text-align')).toBe('start');
    expect(errors).toEqual([]);
  });

  test('an epigraph: a narrow block set right, italic, its attribution beneath a rule', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/preface/');
    await hydrated(page);
    const epigraph = page.locator('.qb-article figure.fig-quote.epigraph');
    await expect(epigraph).toHaveCount(1);
    await expect(epigraph.locator('blockquote')).toHaveText('Relations are the fundamental fabric of reality.');
    // mystmd moves the `-- name` line into the caption and drops the dash;
    // the dash is drawn back before the name.
    const attribution = epigraph.locator('figcaption');
    await expect(attribution).toHaveText('Michele Coscia');
    expect(await css(attribution.locator('p'), 'content', '::before')).toBe('"—"');
    // `end`: right in this left-to-right book.
    expect(await css(attribution, 'text-align')).toBe('end');
    expect(await css(attribution, 'font-style')).toBe('normal');

    const quote = epigraph.locator('blockquote');
    expect(await css(quote, 'font-style')).toBe('italic');
    // Not the article's blockquote: no bar down its left.
    expect(await css(quote, 'border-left-width')).toBe('0px');

    // Set flush right in the text column, and narrower than it.
    const paragraph = page.locator('.qb-article p', { hasText: 'A preface, numbered' });
    const box = (await epigraph.boundingBox())!;
    const column = (await paragraph.boundingBox())!;
    expect(Math.abs(box.x + box.width - (column.x + column.width))).toBeLessThanOrEqual(1);
    expect(box.width).toBeLessThan(column.width * 0.75);
    // A hairline between quotation and attribution by default, as LaTeX's
    // epigraph package draws one.
    expect(await css(attribution, 'border-top-style')).toBe('solid');
    expect(await css(attribution, 'border-top-width')).toBe('1px');
    expect(await css(attribution, 'border-top-color')).toBe(await token(page, '--qb-rule'));

    // In a right-to-left book the block moves to the left, the line's end.
    await page.evaluate(() => (document.documentElement.dir = 'rtl'));
    const rtl = (await epigraph.boundingBox())!;
    const rtlColumn = (await paragraph.boundingBox())!;
    expect(Math.abs(rtl.x - rtlColumn.x)).toBeLessThanOrEqual(1);
    await page.evaluate(() => (document.documentElement.dir = 'ltr'));

    // On a phone it takes the column's full width.
    await page.setViewportSize({ width: 390, height: 800 });
    const narrow = (await epigraph.boundingBox())!;
    const narrowColumn = (await paragraph.boundingBox())!;
    expect(Math.abs(narrow.width - narrowColumn.width)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('an epigraph with `:class: no-rule` has no hairline over its attribution', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-two/');
    await hydrated(page);
    const attribution = page.locator('.qb-article figure.epigraph.no-rule > figcaption');
    await expect(attribution).toHaveText('Richard Hamming');
    expect(await css(attribution, 'border-top-width')).toBe('0px');
    expect(await css(attribution, 'padding-top')).toBe('0px');
    // Still an epigraph: set right, upright, after the em dash.
    expect(await css(attribution, 'text-align')).toBe('end');
    expect(await css(attribution, 'font-style')).toBe('normal');
    expect(await css(attribution.locator('p'), 'content', '::before')).toBe('"—"');
    expect(errors).toEqual([]);
  });

  test('a fourth-level heading is bold and upright, as the PDFs set it', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await hydrated(page);
    const heading = page.locator('.qb-article h4');
    await expect(heading).toHaveCount(1);
    await expect(heading.locator('.heading-text')).toHaveText('The geometric rate');
    // LaTeX's \subsubsection: bold and upright. Italic at 600 is this theme's
    // label style (theorem labels, admonition and aside titles).
    expect(await css(heading, 'font-style')).toBe('normal');
    expect(await css(heading, 'font-weight')).toBe('600');
    // Numbered, as the books number it (`numbering: {headings: true}`), and
    // the number upright too, in the 500 weight the h2 and h3 numbers take:
    // IBM Plex Mono is loaded in no 500 italic (app/links.ts).
    const num = heading.locator('.qb-secnum');
    await expect(num).toHaveCount(1);
    expect(await css(num, 'font-style')).toBe('normal');
    expect(await css(num, 'font-weight')).toBe(await css(page.locator('.qb-article h3 .qb-secnum'), 'font-weight'));
    expect(errors).toEqual([]);
  });
});
