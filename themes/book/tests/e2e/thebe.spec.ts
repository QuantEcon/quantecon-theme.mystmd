import { test, expect, type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

/**
 * Thebe's assets ship with the book theme (`npm run build:thebe`, as in the
 * lecture theme's build), with their licence notices, so no page asks for a
 * file the site does not have, and a stored HTML output is drawn, in
 * JupyterLab's styles (thebe-core.css), legibly in either scheme. A stored
 * Plotly chart is drawn by the plotly.js the theme bundles.
 *
 * `@myst-theme/jupyter` 2.1.1 asks Thebe's loader for thebe-core.min.js on
 * every page that renders an article. The article's `ExecuteScopeProvider`
 * always renders `ServerMonitor`, compute off or not, and that calls the
 * loader's `load()` as it mounts. An output that carries text/html is drawn
 * through thebe-core's rendermime once thebe-core has loaded.
 */

/** Every page of the fixture book, in toc order. */
const PAGES = ['/', '/contents/', '/preface/', '/ch-one/', '/ch-two/', '/notebook/'];

/**
 * The pages that fetch thebe-core.min.js (1.31 MB): every page that renders an
 * article, with outputs or without. The fixture's contents page has no body,
 * so it renders no article. Loading thebe-core only for pages with outputs
 * would leave only the notebook here.
 */
const FETCH_THEBE = ['/', '/preface/', '/ch-one/', '/ch-two/', '/notebook/'];

/** The stored outputs of the fixture's `sim-table` cell. */
const SIM_TABLE = '#sim-table [data-name="outputs-container"]';

/** The stored outputs of the fixture's `sim-chart` cell, a Plotly chart. */
const SIM_CHART = '#sim-chart [data-name="outputs-container"]';

/** The licence notices in Thebe's packages, beside the bundles that point to them. */
function notices() {
  const require = createRequire(import.meta.url);
  const folders = [
    resolve(dirname(require.resolve('thebe-core')), '..', 'lib'),
    dirname(require.resolve('thebe-lite')),
  ];
  return folders.flatMap((folder) => readdirSync(folder).filter((f) => f.endsWith('.LICENSE.txt')));
}

/** An `rgb()` / `rgba()` colour as [r, g, b, a]. */
type RGBA = [number, number, number, number];

/** WCAG contrast of two opaque colours. */
function contrast(a: RGBA, b: RGBA) {
  const lum = ([r, g, b]: RGBA) => {
    const [R, G, B] = [r, g, b].map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Every response on the page, as `<status> <path>`. */
function watchResponses(page: Page) {
  const seen: string[] = [];
  page.on('response', (r) => seen.push(`${r.status()} ${new URL(r.url()).pathname}`));
  return seen;
}

/** Collects uncaught errors, React's hydration errors among them. */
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

test.describe('Thebe assets', () => {
  test('no page requests a file the site does not have, and Thebe is served', async ({ page }) => {
    for (const path of PAGES) {
      const seen = watchResponses(page);
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      expect(
        seen.filter((s) => s.startsWith('404 ')),
        `404s on ${path}`,
      ).toEqual([]);
      const thebe = seen.filter((s) => s.endsWith('/thebe-core.min.js'));
      for (const s of thebe) expect(s, `on ${path}`).toBe('200 /thebe-core.min.js');
      expect(thebe.length > 0, `${path} fetches thebe-core.min.js`).toBe(FETCH_THEBE.includes(path));
      page.removeAllListeners('response');
    }
  });

  test("the licence notices go with the bundles, and the bundles' pointers name them", async ({ request }) => {
    const shipped = notices();
    expect(shipped.length).toBeGreaterThan(0);
    for (const notice of shipped) {
      const res = await request.get(`/${notice}`);
      expect(res.status(), notice).toBe(200);
      expect((await res.text()).length, notice).toBeGreaterThan(0);
    }
    for (const bundle of ['thebe-core.min.js', 'thebe-lite.min.js']) {
      const head = (await (await request.get(`/${bundle}`)).text()).slice(0, 512);
      expect(shipped, `the notice ${bundle} points to`).toContain(/please see (\S+\.LICENSE\.txt)/.exec(head)?.[1]);
    }
  });

  test('with JavaScript off, a stored HTML output is a placeholder', async ({ browser }) => {
    // What a static build serves before hydration, and all that a reader
    // without JavaScript, or a crawler, gets: upstream's placeholder, not the
    // table nor the text/plain fallback the cell also stores. thebe-core draws
    // the table in the browser only.
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/notebook/');
    await expect(page.locator(SIM_TABLE)).toHaveText('Loading...');
    await context.close();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`a stored HTML output draws its table, legibly, in ${scheme}`, async ({ page }) => {
      // The fixture's `sim-table` cell stores a table as text/html with a
      // text/plain fallback, as pandas stores a DataFrame.
      await page.addInitScript((s) => localStorage.setItem('myst:theme', s), scheme);
      const errors = watchErrors(page);
      await page.goto('/notebook/');
      await hydrated(page);
      const output = page.locator(SIM_TABLE);
      const table = output.locator('table');
      await expect(table).toBeVisible();
      await expect(table.locator('tbody tr')).toHaveCount(3);
      await expect(table.locator('tbody td')).toHaveText(['0.2', '0.5', '0.8']);
      await expect(output).not.toContainText('Loading');
      expect((await output.boundingBox())!.height).toBeGreaterThan(0);
      expect(errors).toEqual([]);
      // Each cell's text against the ground it is drawn on: its own and its
      // ancestors' backgrounds, composited from the page down.
      const cells = await table.locator('th, td').evaluateAll((els) => {
        const rgba = (c: string) => {
          const m = /^rgba?\(([^)]*)\)$/.exec(c);
          if (!m) throw new Error(`not an rgb() colour: ${c}`);
          const [r, g, b, a = 1] = m[1]
            .split(/[\s,/]+/)
            .filter(Boolean)
            .map(Number);
          return [r, g, b, a] as [number, number, number, number];
        };
        const over = (top: number[], under: number[]) =>
          [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
        return els.map((el) => {
          const grounds: string[] = [];
          for (let n: Element | null = el; n; n = n.parentElement) grounds.push(getComputedStyle(n).backgroundColor);
          const ground = grounds.reverse().reduce((under, c) => over(rgba(c), under), [255, 255, 255, 1]);
          return { text: el.textContent, ink: over(rgba(getComputedStyle(el).color), ground), ground };
        });
      });
      expect(cells.length).toBeGreaterThan(0);
      for (const c of cells) {
        const ratio = contrast(c.ink as RGBA, c.ground as RGBA);
        expect(ratio, `"${c.text}" in ${scheme}: ${c.ink} on ${c.ground}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  test('a stored Plotly chart is drawn', async ({ page }) => {
    // The fixture's `sim-chart` cell stores a `px.line` chart of two paths as
    // plotly.py 6 stores `fig.show()` in a notebook: Plotly's JSON
    // (`application/vnd.plotly.v1+json`), its arrays packed as `bdata`, with
    // the figure's template and no PNG. `@myst-theme/jupyter` hands it to
    // jupyterlab-plotly's renderer, which loads the plotly.js chunk the theme
    // bundles and draws the chart as the page loads (given a PNG too, it
    // would show that and draw only on mouseenter). Live compute's Run
    // registers the same renderer and loads the same chunk.
    const errors = watchErrors(page);
    await page.goto('/notebook/');
    await hydrated(page);
    const output = page.locator(SIM_CHART);
    await expect(output).toHaveCount(1);
    const chart = output.locator('.js-plotly-plot');
    // The chunk is several megabytes, loaded only once the output asks for it.
    await expect(chart.locator('.main-svg').first()).toBeVisible({ timeout: 30_000 });
    // One trace per path, each with its line drawn.
    const traces = chart.locator('.scatterlayer .trace');
    await expect(traces).toHaveCount(2);
    const lines = await traces.evaluateAll((els) =>
      els.map((el) => el.querySelector('path.js-line')?.getAttribute('d') ?? ''),
    );
    for (const d of lines) expect(d, 'each line is drawn').toMatch(/^M[^L]+L/);
    // The mode bar has its buttons, and none that sends the chart to the
    // figure's `plotlyServerURL` (https://plot.ly, as plotly.py sets it):
    // "Share chart..." in plotly.js 4, which shows it unless `showSendToCloud`
    // is false, or "Edit in Chart Studio" in plotly.js 2, which did not.
    expect(await chart.locator('.modebar .modebar-btn').count(), 'the mode bar has its buttons').toBeGreaterThan(0);
    for (const title of ['Share chart...', 'Edit in Chart Studio']) {
      await expect(chart.locator(`.modebar-btn[data-title="${title}"]`), title).toHaveCount(0);
    }
    // thebe-core's output area catches a renderer's failure and prints it in
    // the output as "Javascript Error", not to the console. The renderer's
    // last steps run once the chart is drawn: give a failure there a moment.
    await page.waitForTimeout(1000);
    await expect(output).not.toContainText('Javascript Error');
    expect(errors).toEqual([]);
  });
});
