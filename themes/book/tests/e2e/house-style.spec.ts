import { test, expect, type Page, type Locator } from '@playwright/test';

/**
 * House defaults for QuantEcon's books (#297), settled by the first web/PDF
 * read-through: centred figure and table captions, and an epigraph style.
 * The fixture's preface opens with a plain epigraph, which takes the rule by
 * default, its second chapter with one that opts out of it (`no-rule`), then
 * a captioned figure and table.
 */

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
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
  test('figure and table captions are centred', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-two/');
    const figure = page.locator('.qb-article figure#fig-cover > figcaption');
    const table = page.locator('.qb-article figure#tbl-double > figcaption');
    await expect(figure).toContainText('cover art');
    await expect(table).toContainText('Doubling a number');
    expect(await css(figure, 'text-align')).toBe('center');
    expect(await css(table, 'text-align')).toBe('center');
    // By kind: an epigraph's attribution is not a caption to centre.
    expect(await css(page.locator('.qb-article figure.epigraph > figcaption'), 'text-align')).toBe('right');
    expect(errors).toEqual([]);
  });

  test('an epigraph: a narrow block set right, italic, its attribution beneath a rule', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/preface/');
    const epigraph = page.locator('.qb-article figure.fig-quote.epigraph');
    await expect(epigraph).toHaveCount(1);
    await expect(epigraph.locator('blockquote')).toHaveText('Relations are the fundamental fabric of reality.');
    // mystmd moves the `-- name` line into the caption and drops the dash;
    // the dash is drawn back before the name.
    const attribution = epigraph.locator('figcaption');
    await expect(attribution).toHaveText('Michele Coscia');
    expect(await css(attribution.locator('p'), 'content', '::before')).toBe('"—"');
    expect(await css(attribution, 'text-align')).toBe('right');
    expect(await css(attribution, 'font-style')).toBe('normal');

    const quote = epigraph.locator('blockquote');
    expect(await css(quote, 'font-style')).toBe('italic');
    // Not the article's blockquote: no bar down its left.
    expect(await css(quote, 'border-left-width')).toBe('0px');

    // Set flush right in the text column, and narrower than it.
    const box = (await epigraph.boundingBox())!;
    const column = (await page.locator('.qb-article p', { hasText: 'A preface, numbered' }).boundingBox())!;
    expect(Math.abs(box.x + box.width - (column.x + column.width))).toBeLessThanOrEqual(1);
    expect(box.width).toBeLessThan(column.width * 0.75);
    // A hairline between quotation and attribution by default, as LaTeX's
    // epigraph package draws one.
    expect(await css(attribution, 'border-top-style')).toBe('solid');
    expect(await css(attribution, 'border-top-width')).toBe('1px');
    expect(await css(attribution, 'border-top-color')).toBe(await token(page, '--qb-rule'));
    expect(errors).toEqual([]);
  });

  test('an epigraph with `:class: no-rule` has no hairline over its attribution', async ({ page }) => {
    await page.goto('/ch-two/');
    const attribution = page.locator('.qb-article figure.epigraph.no-rule > figcaption');
    await expect(attribution).toHaveText('Richard Hamming');
    expect(await css(attribution, 'border-top-width')).toBe('0px');
    expect(await css(attribution, 'padding-top')).toBe('0px');
    // Still an epigraph: set right, upright, after the em dash.
    expect(await css(attribution, 'text-align')).toBe('right');
  });
});
