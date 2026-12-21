import { test, expect, type Page, type Locator } from '@playwright/test';

/**
 * House defaults for QuantEcon's books: centred figure and table captions,
 * as in the books' PDFs, an epigraph style after LaTeX's package, and a
 * theorem environment's label run on into its first paragraph, as in print,
 * but set on a line of its own over anything else.
 * The fixture's preface opens with a plain epigraph, which takes the rule by
 * default, and has a captioned code block; it ends with an algorithm over a
 * numbered list and an assumption over a bulleted one. Its first chapter's
 * theorem opens with a paragraph, and the chapter ends with a numbered
 * sub-subsection, the level the books' PDFs set bold and upright. Its second
 * chapter opens with an epigraph that opts out of the rule (`no-rule`), then
 * a captioned figure and table.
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

type Box = { left: number; right: number; top: number; bottom: number };

/**
 * A theorem environment's layout, read at once: whether the renderer marked
 * it to run on, its label's box, and the box of the first character of its
 * body's text (the first line's). When the body opens with a list, the first
 * item's box too, and the first character's of the list's last item, whose
 * line starts where every item's does that nothing pushes aside.
 */
function envLayout(page: Page, id: string) {
  return page.evaluate((envId) => {
    const box = (target: Element | Range): Box => {
      const r = target.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    /** A range over the first character of `root`'s text. */
    const firstChar = (root: Element) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
      });
      const text = walker.nextNode() as Text;
      const at = text.data.search(/\S/);
      const range = document.createRange();
      range.setStart(text, at);
      range.setEnd(text, at + 1);
      return range;
    };
    const env = document.getElementById(envId)!;
    const body = env.querySelector(':scope > .qb-env__body')!;
    const list = body.firstElementChild?.matches('ol, ul') ? body.firstElementChild : null;
    const items = list ? Array.from(list.querySelectorAll(':scope > li')) : [];
    return {
      runIn: env.classList.contains('qb-env--runin'),
      nested: list ? list.querySelectorAll(':scope > li > ol').length : 0,
      label: box(env.querySelector(':scope > .qb-env__label')!),
      line: box(firstChar(body)),
      item: items.length ? box(items[0]) : null,
      lastLine: items.length ? box(firstChar(items[items.length - 1])) : null,
    };
  }, id);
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

  test("an environment's label runs on into a first paragraph, and takes a line of its own over a list", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await hydrated(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // "Theorem … (Banach). A contraction on …": the paragraph's first
    // line is the label's, and starts after it.
    const theorem = await envLayout(page, 'thm-banach');
    expect(theorem.runIn).toBe(true);
    const middle = (theorem.line.top + theorem.line.bottom) / 2;
    expect(middle, "the theorem's first line on the label's").toBeGreaterThan(theorem.label.top);
    expect(middle, "the theorem's first line on the label's").toBeLessThan(theorem.label.bottom);
    expect(theorem.line.left, "the theorem's first line after the label").toBeGreaterThanOrEqual(theorem.label.right);

    await page.goto('/preface/');
    await hydrated(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // An algorithm, its steps a numbered list with one nested in it, and an
    // assumption over a bulleted list: the first item starts below the
    // label, and its first line, and so its marker, starts where the last
    // item's does, not pushed along the label's line onto the label.
    for (const id of ['alg-least', 'asm-space']) {
      const env = await envLayout(page, id);
      expect(env.runIn, `${id} not marked to run on`).toBe(false);
      expect(env.item, `${id} opens with a list`).not.toBeNull();
      expect(env.item!.top, `${id}'s first item below its label`).toBeGreaterThanOrEqual(env.label.bottom);
      expect(env.line.top, `${id}'s first line below its label`).toBeGreaterThanOrEqual(env.label.bottom);
      expect(Math.abs(env.line.left - env.lastLine!.left), `${id}'s first line where its last item's starts`).toBeLessThanOrEqual(1);
    }
    expect((await envLayout(page, 'alg-least')).nested, 'the algorithm has a nested list').toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});
