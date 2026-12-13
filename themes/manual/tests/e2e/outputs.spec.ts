import { test, expect, type Locator, type Page } from '@playwright/test';
import { ANSI_COLOURS, OUTPUT_COLOURS, type OutputColours } from '../output-colours';
import { hydrated, watchErrors } from './hydrated';
import { DARK_SITE, NOTEBOOK, SITE } from './sites';

/**
 * A notebook cell's outputs (app/outputs.ts, app/components/Output.tsx,
 * styles/outputs.css) on the fixture's notebook, elements/outputs.ipynb,
 * saved with its outputs: in light (the fixture under `myst start`) and in
 * dark (its dark-default static build, `myst build --html`), at 390 and
 * 1280px:
 *
 *   - each output is drawn in its frame under its code, in the tokens of
 *     tests/output-colours.ts: a result, printed text, a warning, a wide
 *     line, a traceback and its colours, a PNG and an SVG image, a pandas
 *     table, and two Plotly charts, one saved as Plotly's JSON and one as
 *     the HTML of `renderer="notebook_connected"`;
 *   - an output wider than the column scrolls in its frame, which is then a
 *     named region in the tab order, and the page does not;
 *   - images are scaled down to the column;
 *   - no script of an output's runs, so nothing is loaded from Plotly's or
 *     MathJax's sites, and the page hydrates without an error.
 *
 * tests/e2e/requests.spec.ts checks that the page asks no other site for
 * anything.
 */

const OUTPUTS = NOTEBOOK.path;

const SCHEMES = [
  { scheme: 'light', site: SITE },
  { scheme: 'dark', site: DARK_SITE },
] as const;

const WIDTHS = [390, 1280] as const;

/** The page's outputs, in page order, by the kind their frame names (`qm-output--` and the kind). */
const KINDS = [
  'text',
  'stream',
  'stderr',
  'stream',
  'error',
  'image',
  'svg',
  'html',
  'plotly',
  'plotly',
  'plotly',
] as const;

/**
 * The page's Plotly charts: one saved as Plotly's JSON, one as the HTML of
 * `renderer="notebook_connected"`, and a map, with a title, saved as JSON.
 */
const CHARTS = [
  { height: 450, points: 5 },
  { height: 525, points: 5 },
  { height: 450, title: 'Where the reviewers are' },
];

const COLOURS: Record<string, OutputColours> = OUTPUT_COLOURS;
const MONO = /^"?IBM Plex Mono"?,/;

/** Opens the outputs page in the given mode, waits for React to hydrate it, and returns its errors. */
async function open(page: Page, site: string, scheme: string) {
  const errors = watchErrors(page);
  await page.goto(`${site}${OUTPUTS}`);
  await hydrated(page);
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
  return errors;
}

/** Each `--qm-*` token the outputs use, as a computed colour in the page's current mode. */
function tokens(page: Page) {
  const names = [
    ...new Set([
      ...Object.values(COLOURS).flatMap((c) => [c.text, c.background, c.border].filter((n): n is string => !!n)),
      ...Object.values(ANSI_COLOURS),
    ]),
  ];
  return page.evaluate((names) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const out: Record<string, string> = {};
    for (const name of names) {
      probe.style.color = `var(--qm-${name})`;
      out[name] = getComputedStyle(probe).color;
    }
    probe.remove();
    return out;
  }, names);
}

const frames = (page: Page) => page.locator('main .qm-output');

/** Waits until every Plotly chart is drawn: plotly.js puts its SVG in each. */
async function chartsDrawn(page: Page) {
  const charts = page.locator('main .qm-output--plotly .qm-output__chart');
  await expect(charts).toHaveCount(CHARTS.length);
  for (const chart of await charts.all()) {
    await expect(chart.locator('.main-svg').first()).toBeVisible({ timeout: 30_000 });
  }
  return charts;
}

/** Where a frame sits: whether it follows its cell's code, the gap between them, and its edges and the column's. */
function placement(frame: Locator) {
  return frame.evaluate((el) => {
    const container = el.closest('[data-name="outputs-container"]')!;
    const code = container.previousElementSibling;
    const column = el.closest('.qm-doc-body')!.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return {
      afterCode: !!code?.classList.contains('qm-code'),
      gap: code ? Math.round(container.getBoundingClientRect().top - code.getBoundingClientRect().bottom) : NaN,
      left: box.left - column.left,
      right: column.right - box.right,
    };
  });
}

/** True while an element is wider than its box and scrolls. */
const overflows = (el: Locator) => el.evaluate((e) => e.scrollWidth > e.clientWidth + 1);

for (const { scheme, site } of SCHEMES) {
  for (const width of WIDTHS) {
    test.describe(`cell outputs in ${scheme} mode at ${width}px`, () => {
      test.use({ viewport: { width, height: 900 } });

      test('each output is drawn in its frame under its code, in its tokens', async ({ page }) => {
        const errors = await open(page, site, scheme);
        await chartsDrawn(page);
        const t = await tokens(page);
        const all = frames(page);
        await expect(all).toHaveCount(KINDS.length);
        for (const [i, kind] of KINDS.entries()) {
          const frame = all.nth(i);
          await expect(frame, `output ${i + 1}`).toHaveClass(new RegExp(`\\bqm-output--${kind}\\b`));
          await expect(frame).toBeVisible();
          const where = await placement(frame);
          expect(where.afterCode, `${kind} follows its code`).toBe(true);
          expect(where.gap, `${kind}: 0.5rem under its code`).toBe(8);
          expect(where.left, `${kind} starts at the column's edge`).toBeGreaterThanOrEqual(0);
          expect(where.right, `${kind} ends inside the column`).toBeGreaterThanOrEqual(-0.5);
          const c = COLOURS[kind];
          await expect(frame).toHaveCSS('background-color', t[c.background]);
          await expect(frame).toHaveCSS('border-top', `1px solid ${t[c.border!]}`);
          await expect(frame).toHaveCSS('border-radius', '10px');
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        expect(errors).toEqual([]);
      });

      test('text, streams and a traceback are set as code is, in the text colour', async ({ page }) => {
        await open(page, site, scheme);
        const t = await tokens(page);
        for (const [kind, text] of [
          ['text', /^24$/],
          ['stream', /^index\.md\nelements\nmyst\.yml\n?$/],
          ['stderr', /UserWarning: The glossary has changed since this lecture was translated\./],
          ['error', /ValueError: invalid literal for int\(\) with base 10: 'seven'/],
        ] as const) {
          const body = page.locator(`main .qm-output--${kind}`).first().locator('pre, .myst-jp-safe-output-text');
          await expect(body).toHaveText(text);
          await expect(body).toHaveCSS('font-family', MONO);
          await expect(body).toHaveCSS('font-size', '14.4px');
          await expect(body).toHaveCSS('font-weight', '400');
          await expect(body).toHaveCSS('color', t[COLOURS[kind].text!]);
          await expect(body).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
          await expect(body).toHaveCSS('white-space', 'pre');
        }
        // A result's plain text is not drawn as inline code.
        const code = page.locator('main .qm-output--text code');
        await expect(code).toHaveCSS('border-top-width', '0px');
        await expect(code).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      });

      test("a traceback's colours are the manual's tokens", async ({ page }) => {
        await open(page, site, scheme);
        const t = await tokens(page);
        const error = page.locator('main .qm-output--error');
        // IPython marks the exception's name and the rule above it bright
        // red, the cell bright cyan, its number green and the arrow bright
        // green, and the failing expression black on yellow, which the
        // restricted palette draws in yellow.
        for (const [selector, colour] of [
          ['.ansi-bright-red-fg', 'bright-red'],
          ['.ansi-bright-cyan-fg', 'bright-cyan'],
          ['.ansi-green-fg', 'green'],
          ['.ansi-bright-green-fg', 'bright-green'],
          ['.ansi-yellow-bg', 'yellow'],
        ] as const) {
          const spans = error.locator(selector);
          expect(await spans.count(), selector).toBeGreaterThan(0);
          await expect(spans.first(), selector).toHaveCSS('color', t[ANSI_COLOURS[colour]]);
        }
        await expect(error.locator('.ansi-bright-red-fg').filter({ hasText: 'ValueError' }).first()).toBeVisible();
      });

      test('a wide output scrolls in its frame, which is a named region, and the page does not', async ({ page }) => {
        await open(page, site, scheme);
        const wide = page.locator('main .qm-output--stream').nth(1);
        await expect(wide).toContainText('  1   2   3');
        await expect.poll(() => overflows(wide)).toBe(true);
        await expect(wide).toHaveAttribute('role', 'region');
        await expect(wide).toHaveAttribute('tabindex', '0');
        await expect(wide).toHaveAttribute('aria-label', 'Scrollable output');
        // The frame scrolls, not the text inside it, nor the page.
        expect(await overflows(wide.locator('pre'))).toBe(false);
        await wide.evaluate((el) => el.scrollTo({ left: 400 }));
        expect(await wide.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        // An output that fits is not a region.
        const narrow = page.locator('main .qm-output--stream').first();
        expect(await overflows(narrow)).toBe(false);
        await expect(narrow).not.toHaveAttribute('role', 'region');
        await expect(narrow).not.toHaveAttribute('tabindex', /./);
      });

      test('images are scaled down to the column', async ({ page }) => {
        await open(page, site, scheme);
        for (const kind of ['image', 'svg']) {
          const frame = page.locator(`main .qm-output--${kind}`);
          const img = frame.locator('img');
          await expect(img).toBeVisible();
          const size = await img.evaluate(async (el: HTMLImageElement) => {
            await el.decode();
            const frame = el.closest('.qm-output')!;
            const style = getComputedStyle(frame);
            const inner = frame.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
            return { natural: el.naturalWidth, shown: el.getBoundingClientRect().width, inner };
          });
          expect(size.natural, `${kind} loaded`).toBeGreaterThan(0);
          expect(size.shown, `${kind} fits its frame`).toBeLessThanOrEqual(size.inner + 0.5);
          // The PNG, from an 8-inch figure at 100 dpi (687px once trimmed),
          // is wider than a phone's column, so there it is drawn narrower
          // than it is.
          if (kind === 'image' && width === 390) {
            expect(size.natural, 'the PNG is wider than its frame').toBeGreaterThan(size.inner);
          }
          if (size.natural > size.inner) expect(size.shown, `${kind} is scaled down`).toBeLessThan(size.natural);
          expect(await overflows(frame)).toBe(false);
        }
        await expect(page.locator('main .qm-output--svg img')).toHaveAttribute('src', /^data:image\/svg\+xml;/);
        // Their plain text is matplotlib's repr (`<Figure size 800x300 with
        // 1 Axes>`), which describes nothing: their alt text is empty.
        for (const kind of ['image', 'svg']) {
          await expect(page.locator(`main .qm-output--${kind} img`)).toHaveAttribute('alt', '');
        }
      });

      test("a pandas table is drawn in the page's colours, and scrolls in its frame where it is wider", async ({
        page,
      }) => {
        await open(page, site, scheme);
        const t = await tokens(page);
        const frame = page.locator('main .qm-output--html');
        // The frame contains its paint, so nothing in the HTML can be placed outside it.
        await expect(frame).toHaveCSS('contain', 'paint');
        const table = frame.locator('table.dataframe');
        await expect(table.locator('tbody tr')).toHaveCount(3);
        await expect(table.locator('thead th')).toHaveText([
          '',
          'edition',
          'code',
          'lectures',
          'reviewed',
          'glossary terms',
        ]);
        await expect(table).toHaveCSS('color', t[COLOURS.html.text!]);
        for (const cell of [table.locator('td').first(), table.locator('tbody th').first()]) {
          await expect(cell).toHaveCSS('color', t[COLOURS.html.text!]);
          await expect(cell).toHaveCSS('text-align', 'right');
        }
        await expect(table.locator('thead th').nth(1)).toHaveCSS('background-color', t[COLOURS.htmlHeader.background]);
        await expect(table.locator('thead th').nth(1)).toHaveCSS('color', t[COLOURS.htmlHeader.text!]);
        if (await overflows(frame)) {
          await expect(frame).toHaveAttribute('role', 'region');
          await expect(frame).toHaveAttribute('aria-label', 'Scrollable output');
        }
        if (width === 390) expect(await overflows(frame), 'the table is wider than a phone').toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      });

      test('the Plotly charts are drawn the width of the column, with no script of their own', async ({ page }) => {
        const errors = await open(page, site, scheme);
        const charts = await chartsDrawn(page);
        for (const [i, { height, points, title }] of CHARTS.entries()) {
          const chart = charts.nth(i);
          // Drawn by the site's plotly.js: a scatter's points, and a map's
          // coasts, from the topojson files the site serves.
          if (points) await expect(chart.locator('.scatterlayer .point')).toHaveCount(points);
          else {
            const drawnFromTopojson = () =>
              chart
                .locator('g.layer.land path, g.layer.coastlines path')
                .evaluateAll((paths) => paths.filter((p) => (p.getAttribute('d') ?? '').length > 100).length);
            await expect.poll(drawnFromTopojson, { timeout: 30_000 }).toBeGreaterThan(0);
          }
          const box = await chart.evaluate((el) => {
            const frame = el.closest('.qm-output')!;
            const { width, height } = el.getBoundingClientRect();
            return { width, frame: frame.clientWidth, height: Math.round(height) };
          });
          expect(Math.abs(box.width - box.frame), `chart ${i + 1} fills its frame`).toBeLessThanOrEqual(1);
          expect(box.height, `chart ${i + 1}'s height`).toBe(height);
          expect(await overflows(chart.locator('..'))).toBe(false);
          // A chart with a title is an image named by it; one without is not an image.
          if (title) {
            await expect(chart).toHaveAttribute('role', 'img');
            await expect(chart).toHaveAttribute('aria-label', title);
          } else {
            await expect(chart).not.toHaveAttribute('role', /./);
            await expect(chart).not.toHaveAttribute('aria-label', /./);
          }
        }
        // The output that loads Plotly's library from its site, before the
        // second chart, shows nothing and has no plain text, so it is left
        // out; no output's script ran or was put in the page.
        await expect(page.locator('main .qm-output--html')).toHaveCount(1);
        expect(await page.locator('script[src*="cdn.plot.ly"], script[src*="mathjax" i]').count()).toBe(0);
        expect(await page.locator('main .qm-output script').count()).toBe(0);
        expect(await page.evaluate(() => 'MathJax' in window || 'PlotlyConfig' in window)).toBe(false);
        expect(errors).toEqual([]);
      });
    });
  }
}

test.describe('a notebook page', () => {
  test("its cells' blocks are the body's own, so its headings are spaced as on any page", async ({ page }) => {
    await open(page, SITE, 'light');
    const heading = page.locator('main h2#a-result');
    await expect(heading).toBeVisible();
    expect(await heading.evaluate((el) => el.parentElement?.classList.contains('qm-doc-body'))).toBe(true);
    await expect(heading).toHaveCSS('margin-top', '44px');
    // A cell's id is on an empty anchor before its blocks, which takes no room.
    const anchor = page.locator('main #cell-02');
    await expect(anchor).toHaveClass('qm-cell-anchor');
    expect(await anchor.evaluate((el) => el.getBoundingClientRect().height)).toBe(0);
    expect(await anchor.evaluate((el) => el.nextElementSibling?.classList.contains('qm-code'))).toBe(true);
    // The block after a cell's outputs stands 1.5rem below them.
    const gap = await page
      .locator('main .qm-output--stream')
      .first()
      .evaluate((el) => {
        const container = el.closest('[data-name="outputs-container"]')!;
        let next = container.nextElementSibling;
        while (next && next.getBoundingClientRect().height === 0) next = next.nextElementSibling;
        return Math.round(next!.getBoundingClientRect().top - container.getBoundingClientRect().bottom);
      });
    expect(gap).toBe(24);
    // A Markdown cell that ends in a heading: the next cell's first block, a
    // code block or a paragraph, stands 0.7rem below it, as after any
    // heading, past the anchor between them.
    for (const [id, next] of [
      ['a-table', 'qm-code'],
      ['charts', 'P'],
    ] as const) {
      const below = await page.locator(`main h2#${id}`).evaluate((el) => {
        const anchor = el.nextElementSibling!;
        const block = anchor.nextElementSibling!;
        return {
          anchor: anchor.classList.contains('qm-cell-anchor'),
          block: block.classList.contains('qm-code') ? 'qm-code' : block.tagName,
          gap: block.getBoundingClientRect().top - el.getBoundingClientRect().bottom,
        };
      });
      expect(below.anchor, `${id}: an anchor follows the heading`).toBe(true);
      expect(below.block, id).toBe(next);
      expect(Math.abs(below.gap - 11.2), `${id}: ${below.gap}px below the heading`).toBeLessThan(0.5);
    }
  });
});
