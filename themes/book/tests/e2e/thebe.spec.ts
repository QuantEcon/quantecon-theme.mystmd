import { test, expect, type Page } from '@playwright/test';

/**
 * What happens today with Thebe's assets: the book bundle does not ship
 * them, yet `@myst-theme/jupyter` asks Thebe's loader for them. These tests
 * record that behaviour rather than a choice. Whether to ship the assets or
 * keep Thebe out is an open decision
 * (QuantEcon/quantecon-theme.mystmd#324), and either answer changes what
 * these tests see:
 *
 * - Ship the Thebe assets: the 404s go, and the HTML output is drawn.
 * - Keep Thebe out: the 404s go, and the HTML output is knowingly left
 *   undrawn, with what the reader sees instead written down.
 *
 * Whichever is chosen, rewrite these two tests to assert it.
 */

/** Every request on the page that came back 404, by path. */
function watch404s(page: Page) {
  const missing: string[] = [];
  page.on('response', (r) => {
    if (r.status() === 404) missing.push(new URL(r.url()).pathname);
  });
  return missing;
}

test.describe('Thebe assets, as they are today', () => {
  test('which pages request a file the bundle does not ship', async ({ page }, info) => {
    // Today: every page that renders an article asks for thebe-core.min.js
    // (thebe-react adds the script tag after hydration); the contents page,
    // which has no article, does not.
    const today: Record<string, string[]> = {
      '/': ['/thebe-core.min.js'],
      '/contents/': [],
      '/preface/': ['/thebe-core.min.js'],
      '/ch-one/': ['/thebe-core.min.js'],
      '/ch-two/': ['/thebe-core.min.js'],
      '/notebook/': ['/thebe-core.min.js'],
    };
    for (const [path, expected] of Object.entries(today)) {
      const missing = watch404s(page);
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await expect.poll(() => [...new Set(missing)], { message: `404s on ${path}` }).toEqual(expected);
      info.annotations.push({ type: '404s', description: `${path}: ${missing.join(', ') || 'none'}` });
      page.removeAllListeners('response');
    }
  });

  test('what a reader sees for a stored HTML output', async ({ page, browser }, info) => {
    // The fixture's `sim-table` cell stores a table as text/html with a
    // text/plain fallback, as pandas does. Upstream renders only images,
    // plain text and streams without thebe-core; anything else waits for it.
    const outputs = '#sim-table [data-name="outputs-container"]';

    // Before hydration, and with JavaScript off: upstream's placeholder.
    const noScript = await browser.newContext({ javaScriptEnabled: false });
    const plain = await noScript.newPage();
    await plain.goto('/notebook/');
    await expect(plain.locator(outputs)).toHaveText('Loading...');
    await noScript.close();

    // Hydrated: the placeholder goes, and nothing takes its place, since
    // thebe-core never loads. Neither the table nor its fallback is drawn.
    await page.goto('/notebook/');
    await page.waitForLoadState('networkidle');
    const output = page.locator(outputs);
    await expect(output).not.toContainText('Loading');
    await expect(output.locator('table')).toHaveCount(0);
    await expect(output).toHaveText('');
    const box = (await output.boundingBox())!;
    info.annotations.push({ type: 'reader sees', description: `an empty output, ${box.height}px high` });
    expect(box.height).toBe(0);
  });
});
