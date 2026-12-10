import { test, expect, type Page } from '@playwright/test';

/** Collects uncaught errors, including React hydration errors (#418/#423). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/**
 * Waits until React has hydrated the page, so that `errors` holds any
 * hydration error. `page.goto` returns at `load`, before hydration: the client
 * entry is a dynamic import and hydrates in a transition. React Router's
 * <ScrollRestoration> (in the shared Document) sets `history.scrollRestoration`
 * to "manual" in an effect, and React runs effects only after it has committed
 * the hydrated tree and reported any mismatch. A `__reactFiber$` key on an
 * element comes too early: React adds it while rendering, before that report.
 */
async function hydrated(page: Page) {
  await page.waitForFunction(() => history.scrollRestoration === 'manual');
}

test('the index page: its title, heading and body, hydrated without errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page).toHaveTitle('Welcome · QuantEcon Translation Manual');
  await expect(page.locator('h1')).toHaveText('Translating QuantEcon lectures');
  await expect(page.locator('main')).toContainText(
    'QuantEcon writes its lecture series in English and publishes them in other languages too.',
  );
  // Light until the reader chooses otherwise.
  await expect(page.locator('html')).toHaveClass(/\blight\b/);
  await hydrated(page);
  expect(errors).toEqual([]);
});

test('a page in a group: its title and body, hydrated without errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/review-round/');
  await expect(page).toHaveTitle('How a review round works · QuantEcon Translation Manual');
  await expect(page.locator('h1')).toHaveText('How a review round works');
  await expect(page.locator('main')).toContainText('A round covers a single lecture.');
  await hydrated(page);
  expect(errors).toEqual([]);
});

test('a hydration error is caught: the served heading differs from the rendered one', async ({ page }) => {
  const errors = watchErrors(page);
  await page.route(
    (url) => url.pathname === '/',
    async (route) => {
      const response = await route.fetch();
      const html = (await response.text()).replace(/(<h1[^>]*>)[^<]*/, '$1Not the heading React renders');
      await route.fulfill({ response, body: html });
    },
  );
  await page.goto('/');
  await hydrated(page);
  expect(errors.join('\n')).toMatch(/error #418|Hydration failed/);
});
