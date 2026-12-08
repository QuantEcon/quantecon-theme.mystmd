import { test, expect, type Page } from '@playwright/test';

/** Fails the test on any uncaught error, including React hydration errors (#418/#423). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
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
  expect(errors).toEqual([]);
});

test('a page in a group: its title and body', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/review-round/');
  await expect(page).toHaveTitle('How a review round works · QuantEcon Translation Manual');
  await expect(page.locator('h1')).toHaveText('How a review round works');
  await expect(page.locator('main')).toContainText('A round covers a single lecture.');
  expect(errors).toEqual([]);
});
