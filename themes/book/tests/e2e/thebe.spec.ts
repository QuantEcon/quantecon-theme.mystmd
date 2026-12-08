import { test, expect, type Page } from '@playwright/test';

/**
 * Thebe's assets ship with the book theme (`npm run build:thebe`, as in the
 * lecture theme's build), so no page asks for a file the site does not have,
 * and a stored HTML output is drawn.
 *
 * `@myst-theme/jupyter` 2.1.1 asks Thebe's loader for thebe-core.min.js on
 * every page that renders an article. The article's `ExecuteScopeProvider`
 * always renders `ServerMonitor`, compute off or not, and that calls the
 * loader's `load()` as it mounts. An output that carries text/html is drawn
 * through thebe-core's rendermime once thebe-core has loaded.
 */

/** Every page of the fixture book, in toc order. */
const PAGES = ['/', '/contents/', '/preface/', '/ch-one/', '/ch-two/', '/notebook/'];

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
      // The page with a stored HTML output needs thebe-core to draw it.
      if (path === '/notebook/') expect(thebe.length, `thebe-core.min.js on ${path}`).toBeGreaterThan(0);
      page.removeAllListeners('response');
    }
  });

  test('a stored HTML output draws its table', async ({ page }) => {
    // The fixture's `sim-table` cell stores a table as text/html with a
    // text/plain fallback, as pandas stores a DataFrame.
    const errors = watchErrors(page);
    await page.goto('/notebook/');
    await hydrated(page);
    const output = page.locator('#sim-table [data-name="outputs-container"]');
    const table = output.locator('table');
    await expect(table).toBeVisible();
    await expect(table.locator('tbody tr')).toHaveCount(3);
    await expect(table.locator('tbody td')).toHaveText(['0.2', '0.5', '0.8']);
    await expect(output).not.toContainText('Loading');
    expect((await output.boundingBox())!.height).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});
