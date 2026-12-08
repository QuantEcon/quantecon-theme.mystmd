import { test, expect, type Page } from '@playwright/test';

/**
 * Full-page pixel snapshots of the fixture book: the four page types, light
 * and dark, so that a visual change to the theme fails CI as one to the
 * lecture theme does. The budget (1% of pixels) and the settings follow the
 * lecture theme's tests/visual/theme.spec.ts, with one difference: a pixel
 * counts as changed at a much smaller colour difference (`threshold` 0.02,
 * not Playwright's 0.2). The book's palette is a set of close warm greys,
 * and at 0.2 a change to a token such as `--qb-paper` (#faf8f3 to #f4efe4)
 * changes no pixel by enough to count.
 *
 * The baselines are platform-suffixed (`chromium-linux`): font rendering
 * differs across systems, so CI (ubuntu-24.04) compares against pixels it
 * rendered itself. Commenting `/update-snapshots` on a pull request refreshes
 * them (.github/workflows/update-snapshots.yml). A local run on another
 * platform writes its own `chromium-<platform>` set, which is not committed.
 */

const pages = [
  { name: 'cover', path: '/' },
  { name: 'contents', path: '/contents/' },
  { name: 'chapter', path: '/ch-one/' },
  { name: 'chapter-code', path: '/ch-two/' },
];

/** Waits until fonts, images and code highlighting have settled. */
async function settle(page: Page) {
  await page.waitForLoadState('load');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete));
  // Code is highlighted on the client, after hydration.
  if (await page.locator('.qb-codecard').count()) {
    await expect(page.locator('.qb-codecard .hljs-keyword').first()).toBeVisible();
  }
  await page.waitForTimeout(500);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`pixels, ${scheme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((s) => localStorage.setItem('myst:theme', s), scheme);
    });

    for (const p of pages) {
      test(p.name, async ({ page }) => {
        await page.goto(p.path);
        await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
        await settle(page);
        await expect(page).toHaveScreenshot(`${p.name}-${scheme}.png`, {
          fullPage: true,
          maxDiffPixelRatio: 0.01,
          threshold: 0.02,
          animations: 'disabled',
        });
      });
    }
  });
}
